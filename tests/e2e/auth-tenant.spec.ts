import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const baseURL = process.env.APP_URL ?? 'http://127.0.0.1:3101'
const runId = process.env.FECHOU_E2E_RUN_ID
if (!runId || process.env.FECHOU_E2E_GUARD !== 'verified') {
  throw new Error('E2E fixtures can only run through the verified local runner.')
}

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } })
const testPassword = 'E2E-local-only-2026!'

type ManagerAccount = {
  name: string
  email: string
  password: string
  salonName: string
  slug: string
  userId: string
  salonId: string
}

function uniqueTag() {
  return `${runId}-${randomUUID().replaceAll('-', '').slice(0, 8)}`
}

async function registerManager(page: Page, label: string): Promise<ManagerAccount> {
  const tag = uniqueTag()
  const account: Omit<ManagerAccount, 'userId' | 'salonId'> = {
    name: `Gestora ${label}`,
    email: `${label}-${tag}@example.test`,
    password: testPassword,
    salonName: `Salao ${label} ${tag}`,
    slug: `e2e-${label}-${tag}`,
  }

  await page.goto('/login')
  await page.getByRole('tab', { name: 'Criar Conta' }).click()
  const registration = page.getByRole('tabpanel', { name: 'Criar Conta' })
  await registration.getByLabel('Seu Nome').fill(account.name)
  await registration.getByLabel('Email').fill(account.email)
  await registration.getByLabel('Senha').fill(account.password)
  await registration.getByLabel('Nome do Salao').fill(account.salonName)
  await registration.getByLabel('Link do Salao').fill(account.slug)

  const responsePromise = page.waitForResponse(response =>
    response.url().endsWith('/api/auth/register') && response.request().method() === 'POST')
  await registration.getByRole('button', { name: 'Criar minha conta' }).click()
  const response = await responsePromise
  expect(response.status()).toBe(200)
  await expect(page.getByRole('status')).toContainText('Conta criada com sucesso')

  const user = await prisma.usuario.findUnique({
    where: { email: account.email },
    include: { salon: true },
  })
  expect(user).not.toBeNull()
  expect(user?.senha).not.toBe(account.password)
  expect(await bcrypt.compare(account.password, user!.senha)).toBe(true)
  expect(user?.salon.slug).toBe(account.slug)

  // The registration response currently issues a cookie; clear it so every
  // authenticated journey proves the separate UI login flow.
  await page.context().clearCookies()
  await page.getByRole('tab', { name: 'Entrar' }).click()

  return { ...account, userId: user!.id, salonId: user!.salonId }
}

async function login(page: Page, email: string, password: string, destination: '/' | '/profissional' = '/') {
  if (!page.url().endsWith('/login')) await page.goto('/login')
  const form = page.getByRole('tabpanel', { name: 'Entrar' })
  await form.getByLabel('Email').fill(email)
  await form.getByLabel('Senha').fill(password)
  const responsePromise = page.waitForResponse(response =>
    response.url().endsWith('/api/auth/login') && response.request().method() === 'POST')
  await form.getByRole('button', { name: 'Entrar' }).click()
  const response = await responsePromise
  expect(response.status()).toBe(200)
  await expect(page).toHaveURL(`${baseURL}${destination}`)
  expect((await page.context().cookies(baseURL)).some(cookie => cookie.name === 'fechou-session')).toBe(true)
}

async function seedOnboarding(salonId: string) {
  const professional = await prisma.profissional.create({
    data: { salonId, nome: `Profissional E2E ${uniqueTag()}` },
  })
  const service = await prisma.servico.create({
    data: { salonId, nome: `Servico E2E ${uniqueTag()}`, precoBase: 120, duracaoMinutos: 60 },
  })
  const regua = await prisma.reguaComissao.create({
    data: { salonId, servicoId: service.id, nome: 'Padrao E2E', percentualA: 2000, percentualB: 2000, percentualC: 6000 },
  })
  // Onboarding v3 só fecha com régua vinculada ao serviço e horário de funcionamento.
  await prisma.reguaServico.create({ data: { salonId, reguaId: regua.id, servicoId: service.id } })
  // COR-01: prontidão exige vínculo explícito profissional↔serviço.
  await prisma.profissionalServico.create({ data: { salonId, profissionalId: professional.id, servicoId: service.id } })
  await prisma.horarioFuncionamento.create({ data: { salonId, diaSemana: 1, abreMin: 540, fechaMin: 1080 } })
  return professional
}

async function browserJson<T>(page: Page, path: string): Promise<{ status: number; body: T }> {
  return page.evaluate(async url => {
    const response = await fetch(url, { credentials: 'same-origin' })
    return { status: response.status, body: await response.json() }
  }, path)
}

test.afterAll(async () => {
  try {
    const salons = await prisma.salon.findMany({
      where: { AND: [{ slug: { startsWith: 'e2e-' } }, { slug: { contains: runId } }] },
      select: { id: true },
    })
    const salonIds = salons.map(salon => salon.id)
    if (salonIds.length) {
      await prisma.$transaction([
        prisma.usuario.deleteMany({ where: { salonId: { in: salonIds } } }),
        prisma.cliente.deleteMany({ where: { salonId: { in: salonIds } } }),
        prisma.horarioFuncionamento.deleteMany({ where: { salonId: { in: salonIds } } }),
        prisma.profissionalServico.deleteMany({ where: { salonId: { in: salonIds } } }),
        prisma.reguaComissao.deleteMany({ where: { OR: [{ salonId: { in: salonIds } }, { servico: { salonId: { in: salonIds } } }] } }),
        prisma.servico.deleteMany({ where: { salonId: { in: salonIds } } }),
        prisma.profissional.deleteMany({ where: { salonId: { in: salonIds } } }),
        prisma.salon.deleteMany({ where: { id: { in: salonIds } } }),
      ])
    }
    console.log(`Removed E2E fixtures for this run only (${salonIds.length} salons).`)
  } finally {
    await prisma.$disconnect()
  }
})

test('login e cadastro funcionam por teclado em mobile sem violações automatizadas graves', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/login')

  const loginTab = page.getByRole('tab', { name: 'Entrar' })
  const registrationTab = page.getByRole('tab', { name: 'Criar Conta' })
  await expect(loginTab).toHaveAttribute('aria-selected', 'true')
  await loginTab.focus()
  await page.keyboard.press('ArrowRight')
  await expect(registrationTab).toBeFocused()
  await expect(registrationTab).toHaveAttribute('aria-selected', 'true')
  const registration = page.getByRole('tabpanel', { name: 'Criar Conta' })
  await expect(registration.getByLabel('Seu Nome')).toBeVisible()

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow).toBe(false)
  for (const tab of [registrationTab, loginTab]) {
    await tab.click()
    const violations = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    const serious = violations.violations.filter(item => item.impact === 'critical' || item.impact === 'serious')
    expect(serious, JSON.stringify(serious.map(item => ({ id: item.id, impact: item.impact, help: item.help, nodes: item.nodes.map(node => node.target) })))).toEqual([])
  }
})

test('cadastro, login e logout do gestor pela interface', async ({ page }) => {
  const manager = await registerManager(page, 'ciclo')
  await seedOnboarding(manager.salonId)

  const loginForm = page.getByRole('tabpanel', { name: 'Entrar' })
  await expect(loginForm.getByLabel('Email')).toBeVisible()
  await login(page, manager.email, manager.password)
  await expect(page.getByRole('navigation')).toBeVisible()

  const session = await browserJson<{ papel: string; salao: { nome: string; slug: string } }>(page, '/api/auth/me')
  expect(session.status).toBe(200)
  expect(session.body).toMatchObject({ papel: 'gestor', salao: { slug: manager.slug } })

  await page.getByRole('button', { name: /^Conta de / }).first().click()
  await page.getByRole('button', { name: 'Sair da conta' }).click()
  await expect(page).toHaveURL(`${baseURL}/login`)
  expect((await page.context().cookies(baseURL)).some(cookie => cookie.name === 'fechou-session')).toBe(false)
  const afterLogout = await browserJson<{ erro: string }>(page, '/api/auth/me')
  expect(afterLogout.status).toBe(401)
})

test('credencial incorreta anuncia o erro e não cria sessão', async ({ page }) => {
  await page.goto('/login')
  const form = page.getByRole('tabpanel', { name: 'Entrar' })
  await form.getByLabel('Email').fill(`ausente-${uniqueTag()}@example.test`)
  await form.getByLabel('Senha').fill('senha-incorreta')
  const responsePromise = page.waitForResponse(response =>
    response.url().endsWith('/api/auth/login') && response.request().method() === 'POST')
  await form.getByRole('button', { name: 'Entrar' }).click()
  const response = await responsePromise

  expect(response.status()).toBe(401)
  await expect(page.locator('#auth-error')).toContainText('Email ou senha incorretos')
  await expect(form.getByLabel('Senha')).toHaveAttribute('aria-describedby', 'auth-error')
  await expect(form.getByLabel('Senha')).toHaveAttribute('aria-invalid', 'true')
  await expect(page).toHaveURL(`${baseURL}/login`)
  expect((await page.context().cookies(baseURL)).some(cookie => cookie.name === 'fechou-session')).toBe(false)
  const violations = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const serious = violations.violations.filter(item => item.impact === 'critical' || item.impact === 'serious')
  expect(serious, JSON.stringify(serious.map(item => ({ id: item.id, impact: item.impact, help: item.help, nodes: item.nodes.map(node => node.target) })))).toEqual([])
})

test('dois tenants mantêm dados separados e o papel profissional não acessa API de gestor', async ({ browser }) => {
  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const contextProfessional = await browser.newContext()
  try {
    const pageA = await contextA.newPage()
    const pageB = await contextB.newPage()
    const managerA = await registerManager(pageA, 'tenant-a')
    const managerB = await registerManager(pageB, 'tenant-b')
    await seedOnboarding(managerA.salonId)
    const professional = await seedOnboarding(managerB.salonId)

    const clientA = await prisma.cliente.create({
      data: { salonId: managerA.salonId, nome: `Cliente A ${uniqueTag()}`, telefone: '5511990000101' },
    })
    const clientB = await prisma.cliente.create({
      data: { salonId: managerB.salonId, nome: `Cliente B ${uniqueTag()}`, telefone: '5511990000102' },
    })

    const professionalEmail = `prof-${uniqueTag()}@example.test`
    const professionalPassword = 'E2E-local-only-professional-2026!'
    await prisma.usuario.create({
      data: {
        email: professionalEmail,
        papel: 'profissional',
        nome: professional.nome,
        senha: await bcrypt.hash(professionalPassword, 10),
        salonId: managerB.salonId,
        profissionalId: professional.id,
      },
    })

    await login(pageA, managerA.email, managerA.password)
    await login(pageB, managerB.email, managerB.password)
    const listA = await browserJson<{ itens: Array<{ id: string; nome: string }> }>(pageA, '/api/clientes')
    const listB = await browserJson<{ itens: Array<{ id: string; nome: string }> }>(pageB, '/api/clientes')
    expect(listA.status).toBe(200)
    expect(listB.status).toBe(200)
    expect(listA.body.itens.map(client => client.id)).toContain(clientA.id)
    expect(listA.body.itens.map(client => client.id)).not.toContain(clientB.id)
    expect(listB.body.itens.map(client => client.id)).toContain(clientB.id)
    expect(listB.body.itens.map(client => client.id)).not.toContain(clientA.id)

    const foreignHistoryA = await browserJson<{ erro: string }>(pageA, `/api/clientes/${clientB.id}/historico`)
    const foreignHistoryB = await browserJson<{ erro: string }>(pageB, `/api/clientes/${clientA.id}/historico`)
    expect(foreignHistoryA.status).toBe(404)
    expect(foreignHistoryB.status).toBe(404)

    const professionalPage = await contextProfessional.newPage()
    await professionalPage.goto('/login')
    await login(professionalPage, professionalEmail, professionalPassword, '/profissional')
    const managerApi = await browserJson<{ erro: string }>(professionalPage, '/api/clientes')
    expect(managerApi.status).toBe(403)
  } finally {
    await Promise.all([contextA.close(), contextB.close(), contextProfessional.close()])
  }
})
