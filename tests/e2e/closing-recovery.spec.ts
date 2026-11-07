import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { cleanupSalon } from '../helpers/postgres-fixtures'
import { db } from '@/lib/db'

const runId = process.env.FECHOU_E2E_RUN_ID
if (!runId || process.env.FECHOU_E2E_GUARD !== 'verified') {
  throw new Error('E2E fixtures can only run through the verified local runner.')
}

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } })
const password = 'E2E-local-only-2026!'
const baseURL = process.env.APP_URL ?? 'http://127.0.0.1:3101'
const uniqueTag = () => `${runId}-${randomUUID().replaceAll('-', '').slice(0, 8)}`

type Fixture = {
  salonId: string
  managerEmail: string
  professionalEmail: string
  professionalId: string
  appointmentId: string
  clientName: string
  serviceName: string
  serviceId: string
  tag: string
  /** Civil day the appointment lives on; gestor aligns it to the day the real /api/agenda returns. */
  agendaDay: string
}
type CloseAttempt = { key: string | undefined; body: unknown; status: number }
const fixtureSalonIds: string[] = []

function civilDate(offsetDays = 0) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date())
  const part = (type: string) => parts.find(item => item.type === type)!.value
  const current = new Date(Date.UTC(Number(part('year')), Number(part('month')) - 1, Number(part('day')) + offsetDays))
  return current.toISOString().slice(0, 10)
}

function shiftDay(day: string, offsetDays: number) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date + offsetDays)).toISOString().slice(0, 10)
}

// D-01 (civil-day owner for default /api/agenda) is undecided: the dashboard asks the server for its default day,
// which can differ from the Sao Paulo day near midnight. This helper does not hide that; it follows the endpoint.
async function alignAppointmentToAgendaDay(page: Page, fixture: Fixture) {
  const agenda = await page.evaluate(async () => {
    const response = await fetch('/api/agenda', { credentials: 'same-origin' })
    return { status: response.status, body: await response.json() }
  })
  expect(agenda.status).toBe(200)
  // Existing GET /api/agenda defaults to the UTC calendar day (D-01 remains open).
  // Its data field is a localized display label, not an ISO date.
  fixture.agendaDay = new Date().toISOString().slice(0, 10)
  expect(agenda.body.data).toBe(new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long',
  }).format(databaseCivilDate(fixture.agendaDay)))
  await prisma.agendamento.update({
    where: { id: fixture.appointmentId }, data: { dataHora: databaseCivilDate(fixture.agendaDay) },
  })
  const aligned = await page.evaluate(async () => (await (await fetch('/api/agenda', { credentials: 'same-origin' })).json()))
  expect(aligned.data).toBe(agenda.body.data)
  expect(aligned.agendamentos.map((item: { id: string }) => item.id)).toContain(fixture.appointmentId)
  await page.reload()
}

function databaseCivilDate(value: string) {
  // 15:00 UTC is noon in the app's Sao Paulo civil timezone.
  return new Date(`${value}T15:00:00.000Z`)
}

async function createFixture(label: string): Promise<Fixture> {
  const tag = uniqueTag()
  const salon = await prisma.salon.create({ data: { nome: `Salao Fechamento ${label} ${tag}`, slug: `e2e-fechamento-${tag}` } })
  fixtureSalonIds.push(salon.id)
  const professional = await prisma.profissional.create({ data: { salonId: salon.id, nome: `Profissional Fechamento ${tag}` } })
  const service = await prisma.servico.create({
    data: { salonId: salon.id, nome: `Servico Fechamento ${tag}`, precoBase: 20000, duracaoMinutos: 60 },
  })
  const regua = await prisma.reguaComissao.create({
    data: { salonId: salon.id, servicoId: service.id, nome: `Regua Fechamento ${tag}`, percentualA: 3000, percentualB: 2000, percentualC: 5000 },
  })
  // Onboarding v3 só fecha com régua vinculada ao serviço e horário de funcionamento.
  await prisma.reguaServico.create({ data: { salonId: salon.id, reguaId: regua.id, servicoId: service.id } })
  // COR-01: prontidão exige vínculo explícito profissional↔serviço.
  await prisma.profissionalServico.create({ data: { salonId: salon.id, profissionalId: professional.id, servicoId: service.id } })
  await prisma.horarioFuncionamento.create({ data: { salonId: salon.id, diaSemana: 1, abreMin: 540, fechaMin: 1080 } })
  const client = await prisma.cliente.create({
    data: { salonId: salon.id, nome: `Cliente Fechamento ${tag}`, telefone: '5511990000222' },
  })
  const managerEmail = `gestora-${tag}@example.test`
  const professionalEmail = `profissional-${tag}@example.test`
  await prisma.usuario.create({
    data: { salonId: salon.id, nome: `Gestora ${tag}`, email: managerEmail, senha: await bcrypt.hash(password, 10), papel: 'gestor' },
  })
  await prisma.usuario.create({
    data: {
      salonId: salon.id, nome: professional.nome, email: professionalEmail,
      senha: await bcrypt.hash(password, 10), profissionalId: professional.id, papel: 'profissional',
    },
  })
  const appointment = await prisma.agendamento.create({
    data: {
      salonId: salon.id, profissionalId: professional.id, clienteId: client.id,
      servicoId: service.id, dataHora: databaseCivilDate(civilDate()), status: 'em_atendimento', iniciadoEm: new Date(),
    },
  })
  const fixture = {
    salonId: salon.id, managerEmail, professionalEmail, professionalId: professional.id,
    appointmentId: appointment.id, clientName: client.nome, serviceName: service.nome,
    serviceId: service.id, tag, agendaDay: civilDate(),
  }
  return fixture
}

async function login(page: Page, email: string, destination: '/' | '/profissional') {
  await page.goto(`${baseURL}/login`)
  const form = page.getByRole('tabpanel', { name: 'Entrar' })
  await form.getByLabel('Email').fill(email)
  await form.getByLabel('Senha').fill(password)
  const responsePromise = page.waitForResponse(response =>
    response.url().endsWith('/api/auth/login') && response.request().method() === 'POST')
  await form.getByRole('button', { name: 'Entrar' }).click()
  expect((await responsePromise).status()).toBe(200)
  await expect(page).toHaveURL(`${baseURL}${destination}`)
  expect((await page.context().cookies(baseURL)).some(cookie => cookie.name === 'fechou-session')).toBe(true)
}

/** v3: gestora abre o atendimento na agenda e usa "Fechar comanda"; profissional usa o cartão "Em atendimento" do início. */
async function openCloseDialog(page: Page, actor: 'gestor' | 'profissional', fixture: Fixture) {
  if (actor === 'gestor') {
    await page.goto('/agenda')
    await page.getByRole('button', { name: new RegExp(fixture.clientName) }).click()
  }
  const button = page.getByRole('button', { name: 'Fechar comanda' })
  await expect(button).toBeVisible()
  await button.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('radiogroup', { name: 'Forma de pagamento' })).toBeVisible()
  // v3: no painel da gestora gorjeta, valor cobrado, régua, fornecedor e assistente ficam ocultos
  // (só a profissional escolhe gorjeta); a gestora fecha pelo valor de tabela, sem gorjeta.
  if (actor === 'profissional') {
    await dialog.getByRole('radiogroup', { name: 'Gorjeta' }).getByRole('radio', { name: /30/ }).click()
  }
  await dialog.getByRole('radio', { name: 'Pix' }).click()
  return dialog
}

async function checkNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow).toBe(false)
}

async function performInterruptedClose(page: Page, fixture: Fixture, actor: 'gestor' | 'profissional') {
  const attempts: CloseAttempt[] = []
  await page.route('**/api/atendimentos/fechar', async route => {
    const response = await route.fetch()
    const request = route.request()
    attempts.push({
      key: request.headers()['idempotency-key'],
      body: request.postDataJSON(),
      status: response.status(),
    })
    if (attempts.length === 1) {
      // The request reaches the real handler and commits; only the browser response is lost.
      await route.abort('failed')
      return
    }
    await route.fulfill({ response })
  })

  const dialog = await openCloseDialog(page, actor, fixture)
  await checkNoHorizontalOverflow(page)
  const confirm = dialog.getByRole('button', { name: /^Confirmar R\$/ })
  await expect(confirm).toBeEnabled()
  await confirm.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => attempts.length).toBe(1)
  expect(attempts[0].status).toBe(200)
  expect(attempts[0].key).toBeTruthy()
  await expect(page.getByRole('region', { name: 'Fechamento sem confirmação' })).toContainText('Não sabemos se gravou')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Move the committed appointment out of today's agenda; recovery must come from its scoped receipt context.
  await prisma.agendamento.update({
    where: { id: fixture.appointmentId }, data: { dataHora: databaseCivilDate(shiftDay(fixture.agendaDay, -1)) },
  })
  return attempts
}

type Expected = { total: number; tip: number; professionalTotal: number }
const WITH_TIP: Expected = { total: 23000, tip: 3000, professionalTotal: 13000 }
const NO_TIP: Expected = { total: 20000, tip: 0, professionalTotal: 10000 }

async function assertCommittedEffects(fixture: Fixture, attempt: CloseAttempt, expected: Expected = WITH_TIP) {
  const [payments, commissions, events, revenue, receiptRows] = await Promise.all([
    prisma.pagamento.findMany({ where: { agendamentoId: fixture.appointmentId } }),
    prisma.comissao.findMany({ where: { agendamentoId: fixture.appointmentId }, include: { beneficiarios: true } }),
    prisma.domainEventOutbox.findMany({
      where: { salonId: fixture.salonId, aggregateId: fixture.appointmentId, eventType: 'atendimento.concluido' },
    }),
    prisma.ledger.findMany({
      where: { salonId: fixture.salonId, agendamentoId: fixture.appointmentId, tipoMovimento: 'receita' },
    }),
    prisma.$queryRaw<Array<{ result: unknown }>>`
      SELECT result FROM idempotent_operations
      WHERE salon_id = ${fixture.salonId}
        AND operation_scope = ${`fechar:${fixture.appointmentId}`}
        AND operation_id = ${attempt.key ?? ''}
    `,
  ])

  expect(payments).toHaveLength(1)
  expect(payments[0]).toMatchObject({ valorTotal: expected.total, valorServicos: 20000, valorGorjeta: expected.tip })
  expect(commissions).toHaveLength(1)
  expect(commissions[0]).toMatchObject({ itemTipo: 'principal', valorItem: 20000, reguaNome: expect.stringContaining(fixture.tag) })
  expect(commissions[0].beneficiarios.reduce((sum, beneficiary) => sum + beneficiary.valor, 0)).toBe(20000)
  expect(events).toHaveLength(1)
  expect(events[0].payload).toMatchObject({ agendamentoId: fixture.appointmentId, valorTotal: expected.total, valorGorjeta: expected.tip })
  expect(revenue).toHaveLength(1)
  expect(revenue[0].valor).toBe(expected.total)
  expect(receiptRows).toHaveLength(1)
  expect(receiptRows[0].result).toMatchObject({
    agendamentoId: fixture.appointmentId,
    valorTotal: expected.total,
    gorjeta: expected.tip,
    comissao: { fatiaA: 10000, fatiaB: 0, fatiaC: 10000, totalProfissional: expected.professionalTotal, lucroSalao: 10000 },
  })
}

async function newBrowserPage(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    timezoneId: 'America/Sao_Paulo', viewport: { width: 360, height: 800 },
  })
  return { context, page: await context.newPage() }
}

test.afterAll(async () => {
  try {
    // Cleanup is bounded by the exact salon IDs created by this spec.
    for (const salonId of fixtureSalonIds) await cleanupSalon(salonId)
  } finally {
    await Promise.all([prisma.$disconnect(), db.$disconnect()])
  }
})

test('gestor retoma fechamento incerto com mesma chave e recibo, mesmo fora da agenda atual', async ({ browser }) => {
  // v3: a gestora fecha pela agenda do computador; o celular da gestora não tem fechamento.
  const context = await browser.newContext({ timezoneId: 'America/Sao_Paulo', viewport: { width: 1280, height: 800 } })
  const page = await context.newPage()
  try {
    const fixture = await createFixture('gestor')
    await login(page, fixture.managerEmail, '/')
    await checkNoHorizontalOverflow(page)

    const attempts = await performInterruptedClose(page, fixture, 'gestor')
    const recoveryResponsePromise = page.waitForResponse(response =>
      response.url().endsWith(`/api/atendimentos/${fixture.appointmentId}/fechamento`) && response.request().method() === 'GET')
    await page.goto('/')
    const recoveryResponse = await recoveryResponsePromise
    expect(recoveryResponse.status()).toBe(200)
    expect(await recoveryResponse.json()).toMatchObject({ id: fixture.appointmentId, status: 'finalizado', price: 200 })
    await checkNoHorizontalOverflow(page)
    await expect(page.getByRole('button', { name: 'Retomar fechamento' })).toBeVisible()
    await page.getByRole('button', { name: 'Retomar fechamento' }).click()

    const dialog = page.getByRole('dialog')
    await expect(page.getByRole('region', { name: 'Fechamento sem confirmação' })).toContainText('Não sabemos se gravou')
    await dialog.getByRole('button', { name: 'Verificar agora' }).click()
    await expect.poll(() => attempts.length).toBe(2)
    expect(attempts[1].status).toBe(200)
    expect(attempts[1].key).toBeTruthy()
    expect(attempts[1].key).toBe(attempts[0].key)
    expect(attempts[1].body).toEqual(attempts[0].body)
    expect(attempts[0].body).toMatchObject({
      agendamentoId: fixture.appointmentId, formaPagamento: 'pix',
      reguaNome: expect.stringContaining(fixture.tag),
    })
    await expect(page.getByRole('region', { name: 'Recibo do atendimento' })).toContainText('R$ 200,00')
    await expect(page.getByRole('region', { name: 'Recibo do atendimento' }).getByRole('heading', { name: 'Comanda fechada' })).toBeVisible()
    await expect(dialog.locator('dl[aria-label="Valores gravados"]')).toContainText('R$ 200,00')
    await assertCommittedEffects(fixture, attempts[0], NO_TIP)

    const other = await createFixture('foreign')
    const foreignContext = await page.evaluate(async id => {
      const response = await fetch(`/api/atendimentos/${encodeURIComponent(id)}/fechamento`, { credentials: 'same-origin' })
      return { status: response.status, body: await response.json() }
    }, other.appointmentId)
    expect(foreignContext.status).toBe(404)
  } finally {
    await context.close()
  }
})

test('profissional retoma fechamento com mesma chave e profissional inativo não pode repetir ou ler recibo', async ({ browser }) => {
  const { context, page } = await newBrowserPage(browser)
  try {
    const fixture = await createFixture('profissional')
    await login(page, fixture.professionalEmail, '/profissional')
    await page.setViewportSize({ width: 360, height: 800 })
    await checkNoHorizontalOverflow(page)
    await page.setViewportSize({ width: 320, height: 740 })
    await checkNoHorizontalOverflow(page)

    const attempts = await performInterruptedClose(page, fixture, 'profissional')
    const recoveryResponsePromise = page.waitForResponse(response =>
      response.url().endsWith(`/api/atendimentos/${fixture.appointmentId}/fechamento`) && response.request().method() === 'GET')
    await page.reload()
    const recoveryResponse = await recoveryResponsePromise
    expect(recoveryResponse.status()).toBe(200)
    expect(await recoveryResponse.json()).toMatchObject({ id: fixture.appointmentId, status: 'finalizado', price: 200 })
    await checkNoHorizontalOverflow(page)
    await expect(page.getByRole('button', { name: 'Retomar fechamento' })).toBeVisible()
    await page.getByRole('button', { name: 'Retomar fechamento' }).click()

    const dialog = page.getByRole('dialog')
    await expect(page.getByRole('region', { name: 'Fechamento sem confirmação' })).toContainText('Não sabemos se gravou')
    await dialog.getByRole('button', { name: 'Verificar agora' }).click()
    await expect.poll(() => attempts.length).toBe(2)
    expect(attempts[1].status).toBe(200)
    expect(attempts[1].key).toBeTruthy()
    expect(attempts[1].key).toBe(attempts[0].key)
    expect(attempts[1].body).toEqual(attempts[0].body)
    expect(attempts[0].body).toMatchObject({
      agendamentoId: fixture.appointmentId, formaPagamento: 'pix', valorGorjeta: 30,
    })
    // v3: a profissional vê a parte dela (130 = comissão 100 + gorjeta 30), não o total da comanda.
    await expect(page.getByRole('region', { name: 'Recibo do atendimento' })).toContainText('R$ 130,00')
    await assertCommittedEffects(fixture, attempts[0])

    await prisma.profissional.update({ where: { id: fixture.professionalId }, data: { ativo: false } })
    const deniedRetry = await page.evaluate(async ({ appointmentId, key, body }) => {
      const response = await fetch('/api/atendimentos/fechar', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify(body),
      })
      return { status: response.status, body: await response.json() }
    }, { appointmentId: fixture.appointmentId, key: attempts[0].key!, body: attempts[0].body })
    // Decisão 2026-11-07 (Thyago): profissional inativada perde a sessão (401), sem repetir nem ler recibo.
    expect(deniedRetry.status).toBe(401)

    const deniedContext = await page.evaluate(async id => {
      const response = await fetch(`/api/atendimentos/${encodeURIComponent(id)}/fechamento`, { credentials: 'same-origin' })
      return { status: response.status, body: await response.json() }
    }, fixture.appointmentId)
    expect(deniedContext.status).toBe(401)
    await assertCommittedEffects(fixture, attempts[0])
  } finally {
    await context.close()
  }
})


test('gestora fecha com fornecedor e assistente e reconcilia 230/60/40/115/15 em centavos', async ({ browser }) => {
  const { context, page } = await newBrowserPage(browser)
  try {
    const fixture = await createFixture('matriz')
    const supplier = await prisma.profissional.create({ data: { salonId: fixture.salonId, nome: `Fornecedora ${fixture.tag}` } })
    const assistant = await prisma.profissional.create({ data: { salonId: fixture.salonId, nome: `Assistente ${fixture.tag}` } })
    const inactive = await prisma.profissional.create({ data: { salonId: fixture.salonId, nome: `Inativa ${fixture.tag}`, ativo: false } })
    const foreign = await createFixture('matriz-foreign')
    await login(page, fixture.managerEmail, '/')
    await page.setViewportSize({ width: 1280, height: 800 })
    const dialog = await openCloseDialog(page, 'gestor', fixture)
    // v3: estes campos (cobrado, gorjeta, fornecedor, assistente, taxa) não aparecem no painel da gestora.
    await dialog.getByText('Gorjeta, desconto e divisão').click()
    await dialog.getByLabel('Valor cobrado (R$)').fill('200')
    await dialog.getByLabel('Gorjeta (R$)').fill('30')
    const supplierField = dialog.getByLabel('Fornecedor principal')
    await expect(supplierField).toBeVisible()
    await expect(supplierField.locator(`option[value="${inactive.id}"]`)).toHaveCount(0)
    await expect(supplierField.locator(`option[value="${foreign.professionalId}"]`)).toHaveCount(0)
    await supplierField.selectOption(supplier.id)
    await dialog.getByLabel('Assistente', { exact: true }).selectOption(assistant.id)
    await dialog.getByLabel('Taxa de assistência (R$)').fill('15')
    // v3: a prévia é calculada sozinha ao mudar os campos (sem botão "Calcular prévia").
    const resumo = dialog.locator('[aria-label="Resumo da prévia"]')
    for (const valor of ['R$ 60,00', 'R$ 40,00', 'R$ 115,00', 'R$ 15,00']) await expect(resumo).toContainText(valor)
    await expect(dialog.getByRole('button', { name: /^Confirmar R\$ 230,00/ })).toBeVisible()
    await checkNoHorizontalOverflow(page)
    const closingResponse = page.waitForResponse(response => response.url().endsWith('/api/atendimentos/fechar') && response.request().method() === 'POST')
    await dialog.getByRole('button', { name: /^Confirmar R\$/ }).click()
    const response = await closingResponse
    expect(response.status()).toBe(200)
    expect(response.request().postDataJSON()).toMatchObject({ fornecedorPrincipalId: supplier.id, assistenteId: assistant.id, taxaAssistente: 15, valorGorjeta: 30, expectedPreviewVersion: expect.any(String) })
    await expect(page.getByRole('region', { name: 'Recibo do atendimento' })).toContainText('R$ 230,00')
    const payment = await prisma.pagamento.findMany({ where: { agendamentoId: fixture.appointmentId } })
    expect(payment).toHaveLength(1)
    expect(payment[0]).toMatchObject({ valorTotal: 23000, valorServicos: 20000, valorGorjeta: 3000 })
    const balances = await prisma.saldoProfissional.findMany({ where: { salonId: fixture.salonId } })
    const balance = (id: string) => balances.find(row => row.profissionalId === id)?.saldoAPagar
    expect(balance(supplier.id)).toBe(4000)
    expect(balance(assistant.id)).toBe(1500)
    expect(balance(fixture.professionalId)).toBe(11500)
    const commissions = await prisma.comissao.findMany({ where: { agendamentoId: fixture.appointmentId }, include: { beneficiarios: true } })
    expect(commissions).toHaveLength(1)
    const salonAmount = commissions[0].beneficiarios.filter(row => row.profissionalId === null).reduce((sum, row) => sum + row.valor, 0)
    expect(salonAmount).toBe(6000)
    expect(salonAmount + balance(supplier.id)! + balance(assistant.id)! + balance(fixture.professionalId)!).toBe(payment[0].valorTotal)
    expect(await prisma.domainEventOutbox.count({ where: { salonId: fixture.salonId, aggregateId: fixture.appointmentId, eventType: 'atendimento.concluido' } })).toBe(1)
    expect(await prisma.idempotentOperation.count({ where: { salonId: fixture.salonId, operationScope: `fechar:${fixture.appointmentId}` } })).toBe(1)
  } finally {
    await context.close()
  }
})
