import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { expect, test, type Page } from '@playwright/test'

const runId = process.env.FECHOU_E2E_RUN_ID
if (!runId || process.env.FECHOU_E2E_GUARD !== 'verified') {
  throw new Error('E2E fixtures can only run through the verified local runner.')
}

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } })
const password = 'E2E-local-only-2026!'
const uniqueTag = () => `${runId}-${randomUUID().replaceAll('-', '').slice(0, 8)}`
const baseURL = process.env.APP_URL ?? 'http://127.0.0.1:3101'

type Fixture = { salonId: string; userId: string; professionalId: string; slug: string; email: string }
let fixture: Fixture | null = null

async function createFixture(): Promise<Fixture> {
  const tag = uniqueTag()
  const salon = await prisma.salon.create({
    data: { nome: `Salao Repasse ${tag}`, slug: `e2e-repasse-${tag}` },
  })
  const professional = await prisma.profissional.create({
    data: { salonId: salon.id, nome: `Profissional Repasse ${tag}` },
  })
  const service = await prisma.servico.create({
    data: { salonId: salon.id, nome: `Servico Repasse ${tag}`, precoBase: 100, duracaoMinutos: 60 },
  })
  const regua = await prisma.reguaComissao.create({
    data: { salonId: salon.id, servicoId: service.id, nome: `Regua Repasse ${tag}`, percentualA: 2000, percentualB: 2000, percentualC: 6000 },
  })
  // Onboarding v3 só fecha com régua vinculada ao serviço e horário de funcionamento.
  await prisma.reguaServico.create({ data: { salonId: salon.id, reguaId: regua.id, servicoId: service.id } })
  await prisma.horarioFuncionamento.create({ data: { salonId: salon.id, diaSemana: 1, abreMin: 540, fechaMin: 1080 } })
  const user = await prisma.usuario.create({
    data: {
      salonId: salon.id,
      papel: 'gestor',
      nome: `Gestora Repasse ${tag}`,
      email: `gestora-${tag}@example.test`,
      senha: await bcrypt.hash(password, 10),
    },
  })
  // This column stores integer cents; avoid app-side money normalizers and make
  // the expected R$60.00 balance explicit in the disposable database fixture.
  await prisma.saldoProfissional.create({
    data: { salonId: salon.id, profissionalId: professional.id, saldoAPagar: 6000 },
  })
  return { salonId: salon.id, userId: user.id, professionalId: professional.id, slug: salon.slug, email: user.email }
}

async function login(page: Page, account: Fixture) {
  await page.goto('/login')
  const form = page.getByRole('tabpanel', { name: 'Entrar' })
  await form.getByLabel('Email').fill(account.email)
  await form.getByLabel('Senha').fill(password)
  const responsePromise = page.waitForResponse(response =>
    response.url().endsWith('/api/auth/login') && response.request().method() === 'POST')
  await form.getByRole('button', { name: 'Entrar' }).click()
  expect((await responsePromise).status()).toBe(200)
  await expect(page).toHaveURL(`${baseURL}/`)
}

async function cleanupFixture(account: Fixture) {
  // Only delete the exact fixture salon created by this test.
  await prisma.outboxConsumption.deleteMany({ where: { salonId: account.salonId } })
  await prisma.domainEventOutbox.deleteMany({ where: { salonId: account.salonId } })
  await prisma.idempotentOperation.deleteMany({ where: { salonId: account.salonId } })
  await prisma.ledger.deleteMany({ where: { salonId: account.salonId } })
  await prisma.saldoProfissional.deleteMany({ where: { salonId: account.salonId } })
  await prisma.horarioFuncionamento.deleteMany({ where: { salonId: account.salonId } })
  await prisma.reguaComissao.deleteMany({ where: { servico: { salonId: account.salonId } } })
  await prisma.servico.deleteMany({ where: { salonId: account.salonId } })
  await prisma.usuario.deleteMany({ where: { salonId: account.salonId } })
  await prisma.profissional.deleteMany({ where: { salonId: account.salonId } })
  await prisma.salon.delete({ where: { id: account.salonId } })
}

test.afterAll(async () => {
  try {
    if (fixture) await cleanupFixture(fixture)
  } finally {
    await prisma.$disconnect()
  }
})

test('retoma repasse incerto com mesma chave, confirma recibo e limpa só o escopo no logout', async ({ page }) => {
  fixture = await createFixture()
  await login(page, fixture)
  // A aba Repasses da v3 existe só no computador (o Financeiro do celular não a tem).
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/financeiro')
  await page.getByRole('radio', { name: 'Repasses' }).click()

  // Linha da profissional da fixture ("Profissional Repasse …" → primeiro nome "Profissional").
  const pagarLinha = page.getByRole('button', { name: 'Pagar Profissional', exact: true })
  await expect(pagarLinha).toBeVisible()
  await pagarLinha.click()
  const painel = page.getByRole('dialog', { name: 'Pagar Profissional' })
  const amount = painel.getByLabel('Valor do repasse')
  await expect(amount).toHaveValue('60,00')
  await amount.fill('20')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow).toBe(false)

  const requests: Array<{ key: string | undefined; body: unknown; status: number }> = []
  let failBalanceRefresh = false
  await page.route('**/api/saldos', async route => {
    if (failBalanceRefresh) {
      await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ erro: 'refresh indisponivel' }) })
      return
    }
    await route.continue()
  })
  await page.route('**/api/saldos/pagar', async route => {
    const actual = await route.fetch()
    const request = route.request()
    requests.push({ key: request.headers()['idempotency-key'], body: request.postDataJSON(), status: actual.status() })
    if (requests.length === 1) {
      await route.abort('failed')
      return
    }
    failBalanceRefresh = true
    await route.fulfill({ response: actual })
  })

  const pay = painel.getByRole('button', { name: 'Registrar repasse' })
  await pay.focus()
  await page.keyboard.press('Enter')
  await expect(painel.getByRole('alert')).toContainText('A resposta se perdeu')
  await expect.poll(() => requests.length).toBe(1)
  expect(requests[0]).toMatchObject({ body: { profissionalId: fixture.professionalId, valor: 20 }, status: 200 })

  await page.reload()
  await page.getByRole('radio', { name: 'Repasses' }).click()
  await page.getByRole('button', { name: 'Pagar Profissional', exact: true }).click()
  const painelRetomado = page.getByRole('dialog', { name: 'Pagar Profissional' })
  await expect(painelRetomado.getByRole('alert')).toContainText('A resposta se perdeu')
  await painelRetomado.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(page.getByText(/Repasse de R\$\s?20,00 para .* registrado/)).toBeVisible()

  expect(requests).toHaveLength(2)
  expect(requests[1].status).toBe(200)
  expect(requests[1].key).toBeTruthy()
  expect(requests[1].key).toBe(requests[0].key)
  expect(requests[1].body).toEqual(requests[0].body)

  const [balance, ledger, receipt] = await Promise.all([
    prisma.saldoProfissional.findFirst({ where: { salonId: fixture.salonId, profissionalId: fixture.professionalId } }),
    prisma.ledger.findMany({ where: { salonId: fixture.salonId, profissionalId: fixture.professionalId, tipoMovimento: 'pagamento_profissional' } }),
    prisma.idempotentOperation.findFirst({ where: { salonId: fixture.salonId, operationScope: `pagar:${fixture.professionalId}`, operationId: requests[0].key } }),
  ])
  expect(balance?.saldoAPagar).toBe(4000)
  expect(ledger).toHaveLength(1)
  expect(ledger[0].valor).toBe(-2000)
  expect(receipt?.result).toMatchObject({ valorRepasse: 2000, saldoRestante: 4000 })

  // Depois de confirmado, o painel fecha e a mesma tentativa não é oferecida de novo.
  await expect(page.getByRole('dialog', { name: 'Pagar Profissional' })).toHaveCount(0)

  await page.evaluate(({ salonId, userId }) => {
    sessionStorage.setItem(`fechou:command-intent:v1:${encodeURIComponent(salonId)}:${encodeURIComponent(userId)}:logout-probe`, 'opaque')
    sessionStorage.setItem('fechou:command-intent:v1:scopeB:accountB:synthetic-command', 'preserve')
  }, { salonId: fixture.salonId, userId: fixture.userId })
  await page.getByRole('button', { name: /^Conta de / }).first().click()
  await page.getByRole('button', { name: 'Sair da conta' }).click()
  await expect(page).toHaveURL(`${baseURL}/login`)
  const storageAfterLogout = await page.evaluate(() => ({
    current: sessionStorage.getItem('fechou:command-intent:v1:scopeB:accountB:synthetic-command'),
    keys: Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index)).filter(Boolean),
  }))
  expect(storageAfterLogout.current).toBe('preserve')
  expect(storageAfterLogout.keys.some(key => key?.startsWith(`fechou:command-intent:v1:${encodeURIComponent(fixture!.salonId)}:${encodeURIComponent(fixture!.userId)}:`))).toBe(false)
})
