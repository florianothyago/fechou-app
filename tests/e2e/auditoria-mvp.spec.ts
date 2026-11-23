import { testSlot } from '../../scripts/e2e-slot.mjs'
import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { cleanupSalon } from '../helpers/postgres-fixtures'
import { db } from '@/lib/db'
import { auditProvenance } from '../helpers/audit-provenance'

// Audit data belongs exclusively to the verified disposable E2E database.
const runId = process.env.FECHOU_E2E_RUN_ID
const url = new URL(process.env.DATABASE_URL ?? 'http://invalid')
if (!runId || process.env.FECHOU_E2E_GUARD !== 'verified' || url.hostname !== '127.0.0.1' || url.port !== String(testSlot().port) || url.pathname !== '/fechou_e2e') throw new Error('Auditoria exige o runner E2E e banco exclusivo 55435.')
const prisma = new PrismaClient()
const password = 'Audit-local-only-2026!'
const root = resolve('..', 'auditoria-20261104', `execucao-${runId}`, `worker-${process.pid}`)
mkdirSync(root, { recursive: true })
const provenance = auditProvenance(process.cwd(), resolve('tests/e2e/auditoria-mvp.spec.ts'))
const observations: Array<Record<string, unknown>> = []
const ids: string[] = []
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const month = day.slice(0, 7)
const note = (entry: Record<string, unknown>) => { observations.push(entry); writeFileSync(resolve(root, 'evidencias.json'), JSON.stringify(observations, (key, value) => /token|grantPerfil|capability/i.test(key) ? '[oculto]' : value, 2)) }
const tag = `${runId}-${randomUUID().slice(0, 6)}`
let f: { salonId: string; slug: string; professionalId: string; otherProfessionalId: string; appointmentId: string; otherAppointmentId: string; openAppointmentId: string; clientId: string; otherClientId: string; serviceId: string; emails: Record<string, string> }
async function login(request: APIRequestContext, role: string) {
  const response = await request.post('/api/auth/login', { data: { email: f.emails[role], senha: password } })
  expect(response.status(), `login ${role}`).toBe(200)
}
async function screenshot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: resolve(root, `${name}.png`), fullPage: !(await page.getByRole('dialog').count()) })
}
function moneyKeys(value: unknown, path = ''): string[] {
  if (!value || typeof value !== 'object') return []
  return Object.entries(value).flatMap(([key, item]) => {
    const name = `${path}.${key}`
    const numeric = typeof item === 'number' || (typeof item === 'string' && /^-?\d+(\.\d+)?$/.test(item))
    return [...(numeric && /valor|preco|price|amount|discount|desconto|tip|faturamento|saldo|comiss|gorjeta|fatia|lucro|percentual|aluguel|custo|taxa/i.test(key) ? [name] : []), ...moneyKeys(item, name)]
  })
}
// BR-AUT-007 clarified by Thyago: collection amounts are allowed; financial management is not.
function receptionForbiddenMoney(path: string, fields: string[]): string[] {
  const route = path.split('?')[0]
  const allowed = route === '/api/agenda' || route === '/api/agenda/dia'
    ? /^\.agendamentos\.\d+\.preco$/
    : route === '/api/agenda-grid'
      ? /^\.profissionais\.\d+\.agendamentos\.\d+\.preco$/
      : /^\/api\/atendimentos\/[^/]+\/fechamento$/.test(route)
        ? /^(?:\.price|\.itens\.\d+\.valor)$/
        : /(?!)^/
  return fields.filter(field => !allowed.test(field))
}
// Não depende da hora do dia: à noite o dia de hoje não tem horário livre.
async function escolherHorario(panel: import('@playwright/test').Locator) {
  const horario = panel.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first()
  if (await horario.isVisible({ timeout: 3_000 }).catch(() => false)) return horario.click()
  await panel.getByRole('button', { name: /Próximo horário livre/ }).click()
  await expect(panel.getByRole('button', { name: /^Marcar ·/ })).toBeEnabled()
}

test.beforeAll(async () => {
  const salon = await prisma.salon.create({ data: { nome: 'Salão da Auditoria', slug: `e2e-audit-${tag}`, whatsapp: '11999990000', timeZone: 'America/Sao_Paulo' } }); ids.push(salon.id)
  const prof = await prisma.profissional.create({ data: { salonId: salon.id, nome: 'Ana Auditora' } })
  const other = await prisma.profissional.create({ data: { salonId: salon.id, nome: 'Bia Auditora' } })
  const service = await prisma.servico.create({ data: { salonId: salon.id, nome: 'Serviço de Auditoria', precoBase: 20000, duracaoMinutos: 60 } })
  await prisma.profissionalServico.createMany({ data: [prof.id, other.id].map(profissionalId => ({ salonId: salon.id, profissionalId, servicoId: service.id })) })
  const regua = await prisma.reguaComissao.create({ data: { salonId: salon.id, servicoId: service.id, nome: 'Régua Auditada', percentualA: 3000, percentualB: 2000, percentualC: 5000 } })
  await prisma.reguaServico.create({ data: { salonId: salon.id, reguaId: regua.id, servicoId: service.id } })
  for (let d = 0; d < 7; d++) await prisma.horarioFuncionamento.create({ data: { salonId: salon.id, diaSemana: d, abreMin: 480, fechaMin: 1320 } })
  const client = await prisma.cliente.create({ data: { salonId: salon.id, nome: 'Cliente Auditada', telefone: '5511990000321' } })
  const otherClient = await prisma.cliente.create({ data: { salonId: salon.id, nome: 'Cliente de Outra Profissional', telefone: '5511990000322' } })
  const appointment = await prisma.agendamento.create({ data: { salonId: salon.id, profissionalId: prof.id, clienteId: client.id, servicoId: service.id, dataHora: new Date(`${day}T12:00:00Z`), status: 'em_atendimento', iniciadoEm: new Date() } })
  const otherAppointment = await prisma.agendamento.create({ data: { salonId: salon.id, profissionalId: other.id, clienteId: otherClient.id, servicoId: service.id, dataHora: new Date(`${day}T13:00:00Z`), status: 'em_atendimento', iniciadoEm: new Date() } })
  const open = await prisma.agendamento.create({ data: { salonId: salon.id, profissionalId: prof.id, clienteId: client.id, servicoId: service.id, dataHora: new Date(`${day}T17:00:00Z`), status: 'agendado' } })
  const emails: Record<string, string> = {}
  const hash = await bcrypt.hash(password, 10)
  for (const role of ['gestor', 'recepcionista', 'profissional'] as const) {
    emails[role] = `${role}-${tag}@example.test`
    await prisma.usuario.create({ data: { salonId: salon.id, nome: `Auditoria ${role}`, email: emails[role], senha: hash, papel: role, ...(role === 'profissional' ? { profissionalId: prof.id } : {}) } })
  }
  f = { salonId: salon.id, slug: salon.slug, professionalId: prof.id, otherProfessionalId: other.id, appointmentId: appointment.id, otherAppointmentId: otherAppointment.id, openAppointmentId: open.id, clientId: client.id, otherClientId: otherClient.id, serviceId: service.id, emails }
  note({ kind: 'fixture', ...f, database: `127.0.0.1:${testSlot().port}/fechou_e2e`, ...provenance, day })
})
test.afterAll(async () => {
  try { for (const id of ids) await cleanupSalon(id) }
  finally { await Promise.all([prisma.$disconnect(), db.$disconnect()]); console.log(`AUDITORIA: evidências em ${root}`) }
})

test('AUD-API: matriz de acesso e recepção limitada aos valores de cobrança', async ({ browser }) => {
  test.setTimeout(180_000)
  const read = ['gestor', 'recepcionista']
  const entries: Array<[string, string[]]> = [
    ['/api/auth/me', ['gestor', 'recepcionista', 'profissional']],
    ['/api/agenda', read], ['/api/agenda/hoje', ['gestor', 'recepcionista', 'profissional']],
    [`/api/agenda-grid?data=${day}`, read], [`/api/agenda/semana?inicio=${day}`, read],
    [`/api/agenda/dia?data=${day}`, read], [`/api/agenda/mes?inicio=${month}-01&fim=${month}-28`, read],
    [`/api/atendimentos/${f.openAppointmentId}/fechamento`, ['gestor', 'recepcionista', 'profissional']],
    ['/api/clientes', read], [`/api/clientes/${f.clientId}`, ['gestor', 'recepcionista', 'profissional']],
    ['/api/servicos', ['gestor']], ['/api/profissionais', ['gestor']], ['/api/adicionais', ['gestor']], ['/api/reguas', ['gestor']],
    ['/api/resumo', ['gestor']], ['/api/saldos', ['gestor']], ['/api/historico', ['gestor']],
    [`/api/financeiro/dia?data=${day}`, ['gestor']], [`/api/financeiro/mes?mes=${month}`, ['gestor']],
    ['/api/financeiro/repasses', ['gestor']], ['/api/financeiro/movimentos', ['gestor']], [`/api/financeiro/visao-geral?periodo=mes&ref=${day}`, ['gestor']],
    ['/api/profissional/me', ['profissional']], ['/api/profissional/agenda', ['profissional']],
    [`/api/profissional/ganhos?periodo=dia&ref=${day}`, ['profissional']], ['/api/profissional/servicos', ['profissional']],
    ['/api/notificacoes', ['gestor', 'recepcionista', 'profissional']], ['/api/configuracoes', ['gestor']], ['/api/onboarding/status', ['gestor']],
  ]
  for (const role of ['anonimo', 'gestor', 'recepcionista', 'profissional']) {
    const context = await browser.newContext({ baseURL: process.env.APP_URL }); if (role !== 'anonimo') await login(context.request, role)
    for (const [path, allowed] of entries) {
      const res = await context.request.get(path, { maxRedirects: 0 }); const body = await res.json().catch(() => null)
      const fields = role === 'recepcionista' && res.ok() ? moneyKeys(body) : []
      const forbidden = receptionForbiddenMoney(path, fields)
      note({ kind: 'api', role, path, status: res.status(), allowed: allowed.includes(role), monetaryFields: fields, forbiddenMonetaryFields: forbidden, ...(fields.length ? { body } : {}) })
      const statuses = role === 'profissional' && path === `/api/clientes/${f.clientId}` ? [200, 404] : [allowed.includes(role) ? 200 : role === 'anonimo' ? 401 : 403]
      expect.soft(statuses, `${role} ${path}`).toContain(res.status())
      if (role === 'recepcionista') expect.soft(forbidden, `BR-AUT-007: só cobrança, sem gestão financeira: ${path}`).toEqual([])
    }
    await context.close()
  }
})

test('AUD-TELAS: desktop e celulares, incluindo isolamento das superfícies por papel', async ({ browser }) => {
  test.setTimeout(240_000)
  const screens: Record<string, string[]> = { gestor: ['/', '/agenda', '/clientes', '/cadastros', '/financeiro', '/configuracoes'], recepcionista: ['/', '/agenda', '/clientes'], profissional: ['/profissional', '/profissional/agenda', '/profissional/ganhos', '/profissional/perfil'] }
  for (const role of Object.keys(screens)) {
    const context = await browser.newContext({ baseURL: process.env.APP_URL, timezoneId: 'America/Sao_Paulo' }); await login(context.request, role)
    const page = await context.newPage(); const exceptions: string[] = []; page.on('pageerror', e => exceptions.push(e.message))
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 })
      for (const path of screens[role]) {
        const response = await page.goto(path, { waitUntil: 'domcontentloaded' })
        await expect(page.locator('main').first()).toBeVisible(); await page.evaluate(() => document.fonts.ready)
        await expect.poll(() => page.locator('[aria-label="Carregando"][aria-busy="true"]').count(), { timeout: 8000 }).toBe(0)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
        const filename = `${role}-${width}-${path.replaceAll('/', '_') || 'inicio'}`
        await screenshot(page, filename)
        note({ kind: 'screen', role, width, path, status: response?.status(), url: page.url(), overflow, exceptions: [...exceptions], screenshot: `${filename}.png` })
        if (role === 'gestor' && width === 390 && path === '/') {
          const receivedCard = await page.getByText('Recebido hoje', { exact: false }).count()
          note({ kind: 'gm01-lab-contract', receivedCard, reference: 'gm-01-inicio.jpg' })
          expect.soft(receivedCard, 'gm-01: a gestora no celular deve consultar o recebido do dia').toBeGreaterThan(0)
        }
        expect.soft(overflow, `${role} ${width} ${path}`).toBe(false)
        expect.soft(exceptions, `${role} ${path}`).toEqual([])
      }
    }
    if (role !== 'gestor') {
      for (const path of ['/financeiro', '/configuracoes', '/cadastros']) {
        const res = await context.request.get(path, { maxRedirects: 0 })
        note({ kind: 'page-denial', role, path, status: res.status(), location: res.headers().location }); expect.soft([403, 307]).toContain(res.status()); if (res.status() === 307) expect.soft(new URL(res.headers().location, process.env.APP_URL).pathname).toMatch(/^\/(?:profissional|login)(?:\?|$)/)
      }
    }
    await context.close()
  }
})

test('AUD-RECEPCAO: busca de cliente existente deve estar disponível ao marcar', async ({ page }) => {
  await login(page.request, 'recepcionista'); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/agenda')
  await page.getByRole('button', { name: /Marcar/ }).first().click()
  const panel = page.getByRole('dialog', { name: 'Marcar horário' })
  const search = panel.getByRole('searchbox', { name: 'Buscar cliente' })
  await expect(search).toBeVisible(); const disabled = await search.isDisabled(); const clientsStatus = (await page.request.get('/api/clientes')).status(); note({ kind: 'recepcao-busca', disabled, clientsApiStatus: clientsStatus }); await screenshot(page, 'recepcao-busca-cliente')
  expect(disabled, 'BR-AUT-007: recepção deve buscar cliente existente no balcão').toBe(false)
  await search.fill('Cliente Auditada')
  await panel.getByRole('button', { name: /Cliente Auditada/ }).click()
  await panel.getByRole('button', { name: /Serviço de Auditoria/ }).click()
  await escolherHorario(panel)
  const create = page.waitForResponse(r => r.url().endsWith('/api/agenda') && r.request().method() === 'POST')
  await panel.getByRole('button', { name: /^Marcar ·/ }).click()
  expect((await create).status()).toBe(201)
  expect(await prisma.cliente.count({ where: { salonId: f.salonId, nome: 'Cliente Auditada' } })).toBe(1)
})

test('AUD-DETALHE: não inventar observação nem preço se a leitura da comanda falhar', async ({ page }) => {
  await login(page.request, 'gestor'); await page.setViewportSize({ width: 1440, height: 900 })
  let failures = 0
  await page.route('**/api/atendimentos/*/fechamento', async route => { failures++; await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ erro: 'Falha de rede injetada pela auditoria' }) }) })
  await page.goto('/')
  const open = page.getByRole('button', { name: 'Fechar comanda', exact: true }).first()
  await expect(open).toBeVisible(); await open.click()
  const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible(); await expect.poll(() => failures).toBeGreaterThan(0)
  const text = await dialog.innerText(); const fictional = text.includes('Quer o tom um pouco mais claro que da última vez.')
  note({ kind: 'detalhe-fallback', fictionalObservation: fictional, shows170: /170,00/.test(text), storedPrice: 20000, text }); await screenshot(page, 'detalhe-comanda-sem-rede')
  expect.soft(fictional, 'Observação inexistente não pode ser atribuída à cliente').toBe(false)
  expect.soft(text, 'Leitura falha não pode produzir preço de R$ 170').not.toMatch(/170,00/)
  await page.unroute('**/api/atendimentos/*/fechamento')
  await dialog.getByRole('button', { name: 'Tentar de novo', exact: true }).click()
  await expect(dialog).toContainText('R$ 200,00')
  if (!(await dialog.count())) await open.click()
  const cancel = dialog.getByRole('button', { name: 'Cancelar', exact: true })
  if (await cancel.count()) {
    const mutations: string[] = []; page.on('request', req => { if (req.method() !== 'GET' && req.url().includes('/api/agenda')) mutations.push(req.url()) })
    await cancel.click(); await screenshot(page, 'detalhe-cancelar')
    note({ kind: 'cancelar-detalhe', text: await page.locator('body').innerText(), mutations })
    expect.soft(mutations, 'Abrir confirmação não pode mutar a agenda').toHaveLength(0)
    expect.soft(await dialog.getByText(/Cancelar.*atendimento|Confirmar cancelamento/).count(), 'Cancelar deve abrir confirmação operacional').toBeGreaterThan(0)
    await dialog.getByRole('button', { name: 'Voltar', exact: true }).click()
    expect.soft(mutations, 'Desistir não pode mutar a agenda').toHaveLength(0)
    await cancel.click()
    const cancelResp = page.waitForResponse(r => r.url().endsWith('/api/agenda/cancelar') && r.request().method() === 'PUT')
    await dialog.getByRole('button', { name: 'Confirmar cancelamento', exact: true }).click()
    expect((await cancelResp).status()).toBe(200)
    const canceledRow = await prisma.agendamento.findFirstOrThrow({ where: { salonId: f.salonId, status: 'cancelado' } })
    await prisma.agendamento.update({ where: { id: canceledRow.id }, data: { status: 'em_atendimento', iniciadoEm: new Date() } })
  }
})

test('AUD-NOVO-SALAO: cadastro e cinco passos até primeiro agendamento, comanda e repasse', async ({ page }) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/login'); await page.getByRole('tab', { name: 'Criar Conta' }).click()
  const form = page.getByRole('tabpanel', { name: 'Criar Conta' }); const email = `nova-${tag}@example.test`; const slug = `e2e-nova-${tag}`
  await form.getByLabel('Seu Nome').fill('Gestora Nova'); await form.getByLabel('Email').fill(email); await form.getByLabel('Senha').fill(password)
  await form.getByLabel('Nome do Salao').fill('Salão Novo Auditado'); await form.getByLabel('Link do Salao').fill(slug)
  const registered = page.waitForResponse(r => r.url().endsWith('/api/auth/register') && r.request().method() === 'POST'); await form.getByRole('button', { name: 'Criar minha conta' }).click(); expect((await registered).status()).toBe(200)
  const salon = await prisma.salon.findUniqueOrThrow({ where: { slug } }); ids.push(salon.id)
  await page.goto('/onboarding'); await expect(page.getByRole('heading', { name: 'Como se chama o salão?' })).toBeVisible()
  await page.getByLabel('WhatsApp do salão').fill('11988880000'); await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Quando o salão abre?' })).toBeVisible(); await screenshot(page, 'onb-horarios'); await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'O que o salão faz?' })).toBeVisible(); await page.getByLabel('Preço de Corte feminino', { exact: true }).fill('200')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Quem trabalha com você?' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Ana Nova'); await page.getByRole('textbox', { name: 'WhatsApp', exact: true }).fill('11977770000')
  await page.getByRole('checkbox', { name: 'Corte feminino para Ana Nova', exact: true }).check()
  await page.getByRole('button', { name: 'Continuar', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Seu salão já recebe reservas' })).toBeVisible()
  const readiness = await page.request.get('/api/onboarding/status'); note({ kind: 'onboarding', status: readiness.status(), body: await readiness.json(), salonId: salon.id }); await screenshot(page, 'onb-link-pronto')
  const showcaseResponse = await page.request.get(`/api/vitrine/${slug}`); const showcase = await showcaseResponse.json(); note({ kind: 'onboarding-public-readiness', status: showcaseResponse.status(), professionalsPerService: showcase.servicos?.map((s: {nome: string; profissionais: unknown[]}) => ({ nome: s.nome, profissionais: s.profissionais.length })) }); expect.soft(showcase.servicos?.some((s: {profissionais: unknown[]}) => s.profissionais.length > 0), 'Link pronto deve ter profissional habilitada para receber reserva pública').toBe(true)
  const firstService = await prisma.servico.findFirstOrThrow({ where: { salonId: salon.id, nome: 'Corte feminino' } })
  const available = await page.request.get(`/api/agenda/disponibilidade?slug=${slug}&servicoId=${firstService.id}&data=${day}`)
  note({ kind: 'onboarding-public-slots', status: available.status(), body: await available.json(), enabledRelations: await prisma.profissionalServico.count({ where: { salonId: salon.id } }) })
  await page.getByRole('button', { name: 'Ir para o Início' }).click(); await page.goto('/agenda'); await page.getByRole('button', { name: /Marcar/ }).first().click()
  const panel = page.getByRole('dialog', { name: 'Marcar horário' }); await panel.getByRole('button', { name: /Nova cliente/ }).click()
  await panel.getByRole('textbox', { name: 'Nome', exact: true }).fill('Primeira Cliente'); await panel.getByPlaceholder('(47) 90000-0000').fill('11966660000')
  await panel.getByRole('button', { name: /Corte feminino/ }).click()
  await escolherHorario(panel)
  const create = page.waitForResponse(r => r.url().endsWith('/api/agenda') && r.request().method() === 'POST'); await panel.getByRole('button', { name: /^Marcar ·/ }).click(); expect((await create).status()).toBe(201)
  const appointment = await prisma.agendamento.findFirstOrThrow({ where: { salonId: salon.id }, include: { profissional: true } })
  // À noite o horário livre cai noutro dia; o fluxo de comanda precisa do atendimento hoje.
  if (appointment.dataHora.toISOString().slice(0, 10) !== day) { await prisma.agendamento.update({ where: { id: appointment.id }, data: { dataHora: new Date(`${day}T12:00:00Z`) } }); await page.reload() }
  await page.getByRole('button', { name: /Primeira Cliente/ }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Chegou', exact: true }).click()
  await page.goto('/'); await page.getByRole('button', { name: 'Começar atendimento de Primeira Cliente', exact: true }).click()
  await expect.poll(async () => (await prisma.agendamento.findUniqueOrThrow({ where: { id: appointment.id } })).status).toBe('em_atendimento')
  await page.goto('/agenda'); await page.getByRole('button', { name: /Primeira Cliente/ }).first().click()
  const detail = page.getByRole('dialog'); const closeButton = detail.getByRole('button', { name: 'Fechar comanda', exact: true }); await expect(closeButton).toBeVisible(); await closeButton.click()
  const close = page.getByRole('dialog'); await close.getByRole('radio', { name: 'Pix', exact: true }).click(); await close.getByRole('button', { name: /^Confirmar R\$/ }).click()
  await expect(page.getByRole('region', { name: 'Recibo do atendimento' })).toContainText('Comanda fechada')
  await page.goto('/financeiro'); await page.getByRole('radio', { name: 'Repasses', exact: true }).click(); await page.getByRole('button', { name: 'Pagar Ana', exact: true }).click()
  const payout = page.getByRole('dialog', { name: 'Pagar Ana' }); await payout.getByLabel('Valor do repasse').fill('100'); await payout.getByRole('button', { name: 'Registrar repasse' }).click()
  await expect(page.getByText(/Repasse de R\$\s?100,00/)).toBeVisible()
  const payments = await prisma.pagamento.findMany({ where: { agendamentoId: appointment.id } }); const balances = await prisma.saldoProfissional.findMany({ where: { salonId: salon.id } }); const ledger = await prisma.ledger.findMany({ where: { salonId: salon.id } })
  note({ kind: 'money-sql', payments, balances, ledger }); expect(payments).toHaveLength(1); expect(payments[0].valorTotal).toBe(20000); expect(ledger.filter(l => l.tipoMovimento === 'pagamento_profissional')).toHaveLength(1)
  await screenshot(page, 'primeiro-repasse')
})

test('AUD-ESCOPO: profissional, recepção e outro salão, com dinheiro conferido em SQL', async ({ browser }) => {
  const pro = await browser.newContext({ baseURL: process.env.APP_URL }); await login(pro.request, 'profissional')
  const manager = await browser.newContext({ baseURL: process.env.APP_URL }); await login(manager.request, 'gestor')
  const reception = await browser.newContext({ baseURL: process.env.APP_URL }); await login(reception.request, 'recepcionista')
  const foreign = await prisma.salon.create({ data: { nome: 'Outro salão da auditoria', slug: `e2e-foreign-${tag}` } }); ids.push(foreign.id)
  const foreignClient = await prisma.cliente.create({ data: { salonId: foreign.id, nome: 'Cliente do salão separado', telefone: '5511990000323' } })
  for (const [role, request] of [['gestor', manager.request], ['profissional', pro.request], ['recepcionista', reception.request]] as const) {
    const response = await request.get(`/api/clientes/${foreignClient.id}`); note({ kind: 'cross-tenant', role, status: response.status() }); expect.soft([403, 404]).toContain(response.status())
  }
  const otherClient = await pro.request.get(`/api/clientes/${f.otherClientId}`); note({ kind: 'cross-professional-client', status: otherClient.status() }); expect.soft([403, 404]).toContain(otherClient.status())
  const unauthorized = await pro.request.post('/api/atendimentos/fechar', { headers: { 'Idempotency-Key': randomUUID() }, data: { agendamentoId: f.otherAppointmentId, formaPagamento: 'pix' } })
  note({ kind: 'cross-professional-closing', status: unauthorized.status() }); expect.soft([403, 404]).toContain(unauthorized.status())
  const own = await pro.request.post('/api/atendimentos/fechar', { headers: { 'Idempotency-Key': randomUUID() }, data: { agendamentoId: f.appointmentId, formaPagamento: 'pix', valorGorjeta: 30, fornecedorPrincipalId: f.otherProfessionalId } })
  const body = await own.json(); note({ kind: 'professional-receipt', status: own.status(), body }); expect(own.status()).toBe(200)
  const serialized = JSON.stringify(body); expect.soft(serialized).not.toMatch(/"(?:fatiaA|fatiaB|lucroSalao|taxaAssistente|totalSalao)"/)
  const payments = await prisma.pagamento.findMany({ where: { agendamentoId: f.appointmentId } }); const commissions = await prisma.comissao.findMany({ where: { agendamentoId: f.appointmentId }, include: { beneficiarios: true } })
  note({ kind: 'professional-sql', payments, commissions }); expect(payments).toHaveLength(1); expect(payments[0]).toMatchObject({ valorTotal: 23000, valorServicos: 20000, valorGorjeta: 3000 })
  expect(commissions.flatMap(c => c.beneficiarios).reduce((sum, b) => sum + b.valor, 0)).toBe(20000)
  const preview = await reception.request.post('/api/atendimentos/previa', { data: { agendamentoId: f.otherAppointmentId, formaPagamento: 'pix' } })
  const previewBody = await preview.json(); note({ kind: 'reception-preview', status: preview.status(), monetaryFields: moneyKeys(previewBody), body: previewBody })
  expect.soft(preview.status()).toBe(200)
  expect.soft(previewBody).toMatchObject({ agendamentoId: f.otherAppointmentId, unit: 'BRL', valorTotal: 200, descontoAplicado: 0, valorGorjeta: 0 })
  expect.soft(Object.keys(previewBody).sort(), 'DTO C permite cobrança, sem divisão, comissão ou saldo').toEqual(['agendamentoId', 'unit', 'valorTotal', 'descontoAplicado', 'valorGorjeta', 'previewVersion'].sort())
  await Promise.all([pro.close(), manager.close(), reception.close()])
})

test('AUD-CLIENTE: reserva pública, gestão pelo link e proteção contra enumeração', async ({ page, browser }) => {
  test.setTimeout(120_000); await page.setViewportSize({ width: 390, height: 844 }); await page.goto(`/${f.slug}/agendar`)
  await page.getByRole('button', { name: /^Serviço de Auditoria,/ }).click()
  await page.getByRole('button', { name: /Escolher serviço de auditoria/i }).click()
  await page.getByRole('button', { name: 'Escolher horário', exact: true }).click()
  await page.getByRole('radio', { name: /Ana Auditora/ }).click()
  await page.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first().click(); await screenshot(page, 'cliente-quando')
  await page.getByRole('button', { name: /^Continuar ·/ }).click()
  await page.getByPlaceholder('Como podemos te chamar').fill('Juliana Auditora'); await page.getByPlaceholder('(47) 90000-0000').fill('11955550000')
  const reservation = page.waitForResponse(r => r.url().endsWith(`/api/agendar/${f.slug}`) && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Confirmar reserva', exact: true }).click(); const response = await reservation; const body = await response.json(); note({ kind: 'public-booking', status: response.status(), body })
  expect(response.status()).toBe(201); await expect(page.getByRole('heading', { name: 'Reserva confirmada' })).toBeVisible(); await screenshot(page, 'cliente-confirmada')
  const booking = await prisma.agendamento.findFirstOrThrow({ where: { salonId: f.salonId, cliente: { telefone: { contains: '955550000' } } }, include: { cliente: true } })
  const anonymous = await browser.newContext({ baseURL: process.env.APP_URL })
  const denied = await anonymous.request.post(`/api/agenda/${booking.id}/resumo-publico`)
  note({ kind: 'public-enumeration', status: denied.status() }); expect.soft([401, 403, 404]).toContain(denied.status()); await anonymous.close()
  // The authenticated booking context may read only its capability-bound summary.
  const summary = await page.request.post(`/api/agenda/${booking.id}/resumo-publico`, { headers: { Authorization: `Bearer ${body.accessToken}` } }); const summaryBody = await summary.json()
  note({ kind: 'public-summary', status: summary.status(), body: summaryBody }); expect(summary.status()).toBe(200)
  const summaryText = JSON.stringify(summaryBody); expect.soft(summaryText, 'A-12: resumo público mostra primeiro nome').not.toContain('Juliana Auditora')
  await page.reload(); await screenshot(page, 'cliente-pos-reload')
})

test('AUD-VERDADE: ganhos e confirmação da profissional não podem ser fictícios', async ({ page }) => {
  await login(page.request, 'profissional'); await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/profissional')
  const response = await page.request.get(`/api/profissional/ganhos?periodo=dia&ref=${day}`); const earnings = await response.json()
  const hero = page.getByText('Seus ganhos hoje', { exact: true }).locator('..').locator('..')
  await expect(hero).toBeVisible(); note({ kind: 'professional-real-vs-ui', api: earnings, heroText: await hero.innerText(), paymentRows: await prisma.pagamento.count({ where: { agendamento: { salonId: f.salonId } } }) }); await screenshot(page, 'profissional-ganhos-reais-vs-tela')
  await expect.soft(hero, 'Ganhos apresentados precisam vir do servidor, não de R$ 40 fixos').toContainText(new RegExp(`R\\$\\s*${Number(earnings.total).toFixed(2).replace('.', '\\s*,')}`), { timeout: 1000 })
  await expect.soft(page.getByText('Coloração + Hidratação', { exact: true }), 'O serviço real é Serviço de Auditoria').toHaveCount(0, { timeout: 1000 })
  const gainsLoaded = page.waitForResponse(r => r.url().includes('/api/profissional/ganhos?') && r.ok()); await page.goto('/profissional/ganhos'); await gainsLoaded; await expect.poll(() => page.locator('[aria-label="Carregando"][aria-busy="true"]').count()).toBe(0)
  const fabricated = page.getByText(/Marina Alves/); const count = await fabricated.count(); note({ kind: 'fabricated-pending-closing', count })
  expect.soft(count, 'Nenhuma Marina foi criada nesta fixture').toBe(0)
  if (count) {
    const verificationRequests: string[] = []; page.on('request', r => { if (/\/api\/atendimentos\//.test(r.url())) verificationRequests.push(r.url()) })
    await page.getByRole('button', { name: 'Verificar', exact: true }).click()
    const message = page.getByText('Confirmado: o fechamento da Marina está gravado.', { exact: true })
    await expect(message).toBeVisible(); note({ kind: 'false-verified-closing', message: await message.innerText(), verificationRequests, paymentRows: await prisma.pagamento.count({ where: { agendamento: { salonId: f.salonId } } }) }); await screenshot(page, 'profissional-confirmacao-sem-api')
    expect.soft(verificationRequests.length, 'Não pode confirmar persistência sem consultar o servidor').toBeGreaterThan(0)
  }
})

test('AUD-BORDAS: entradas inválidas, conflito concorrente, repetição e isolamento de escrita', async ({ browser }) => {
  test.setTimeout(90_000)
  const context = await browser.newContext({ baseURL: process.env.APP_URL }); await login(context.request, 'gestor')
  const before = await prisma.agendamento.count({ where: { salonId: f.salonId } })
  for (const data of ['invalida', '2026-13-01', '2026-02-30']) {
    const response = await context.request.get(`/api/agenda/hoje?data=${data}`); note({ kind: 'invalid-date', data, status: response.status() }); expect.soft(response.status()).toBe(400)
  }
  // Isolamento: testes anteriores no mesmo worker creditam saldo; aqui o saldo precisa ser zero.
  await prisma.saldoProfissional.upsert({ where: { profissionalId: f.professionalId }, create: { profissionalId: f.professionalId, salonId: f.salonId, saldoAPagar: 0 }, update: { saldoAPagar: 0 } })
  for (const valor of [-1, 0, 1]) {
    const response = await context.request.post('/api/saldos/pagar', { headers: { 'Idempotency-Key': randomUUID() }, data: { profissionalId: f.professionalId, valor } })
    note({ kind: 'invalid-payment', valor, currentBalance: 0, status: response.status() }); expect.soft(response.status()).toBe(400)
  }
  const tomorrow = new Date(`${day}T00:00:00Z`); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  const payload = { profissionalId: f.professionalId, servicoId: f.serviceId, clienteId: f.clientId, dataHora: `${tomorrow.toISOString().slice(0,10)}T16:00:00` }
  const anonymous = await browser.newContext({ baseURL: process.env.APP_URL }); const noSession = await anonymous.request.post('/api/agenda', { data: payload }); expect.soft(noSession.status()).toBe(401); await anonymous.close()
  const invalidKey = await context.request.post('/api/agenda', { headers: { 'Idempotency-Key': 'invalid.key' }, data: payload }); expect.soft(invalidKey.status()).toBe(400)
  const keys = [randomUUID(), randomUUID()]
  const attempts = await Promise.all(keys.map(key => context.request.post('/api/agenda', { headers: { 'Idempotency-Key': key }, data: payload })))
  const statuses = attempts.map(r => r.status()); note({ kind: 'concurrent-booking', statuses, before, after: await prisma.agendamento.count({ where: { salonId: f.salonId } }) }); expect.soft([...statuses].sort()).toEqual([201, 409])
  const success = statuses.indexOf(201); expect(success).toBeGreaterThanOrEqual(0)
  const replay = await context.request.post('/api/agenda', { headers: { 'Idempotency-Key': keys[success] }, data: payload })
  note({ kind: 'booking-replay', status: replay.status(), count: await prisma.agendamento.count({ where: { salonId: f.salonId } }) }); expect(replay.status()).toBe(201); expect(await prisma.agendamento.count({ where: { salonId: f.salonId } })).toBe(before + 1)
  const differentBody = await context.request.post('/api/agenda', { headers: { 'Idempotency-Key': keys[success] }, data: { ...payload, dataHora: payload.dataHora.replace('16:00:00', '18:00:00') } })
  note({ kind: 'same-key-different-body', status: differentBody.status(), count: await prisma.agendamento.count({ where: { salonId: f.salonId } }) }); expect.soft(differentBody.status()).toBe(409); expect(await prisma.agendamento.count({ where: { salonId: f.salonId } })).toBe(before + 1)
  const foreign = await prisma.salon.create({ data: { nome: 'Escrita isolada', slug: `e2e-write-${tag}` } }); ids.push(foreign.id)
  const professional = await prisma.profissional.create({ data: { salonId: foreign.id, nome: 'Outra equipe' } })
  const cross = await context.request.post('/api/agenda', { headers: { 'Idempotency-Key': randomUUID() }, data: { ...payload, profissionalId: professional.id } })
  note({ kind: 'cross-tenant-write', status: cross.status(), foreignCount: await prisma.agendamento.count({ where: { salonId: foreign.id } }) }); expect.soft([400, 403, 404]).toContain(cross.status()); expect(await prisma.agendamento.count({ where: { salonId: foreign.id } })).toBe(0)
  expect(await prisma.agendamento.count({ where: { salonId: f.salonId } })).toBe(before + 1)
  await context.close()
})

test('AUD-SESSAO: troca de senha revoga sessão anterior, link usado e profissional inativa', async ({ browser }) => {
  test.setTimeout(60_000)
  const old = await browser.newContext({ baseURL: process.env.APP_URL }); await login(old.request, 'profissional')
  const manager = await browser.newContext({ baseURL: process.env.APP_URL }); await login(manager.request, 'gestor')
  const created = await manager.request.post('/api/profissionais/redefinir-senha', { data: { profissionalId: f.professionalId } }); expect(created.status()).toBe(201)
  const link = await created.json(); const token = new URL(link.conviteUrl, process.env.APP_URL).searchParams.get('token')
  // Avoid fake timers around Prisma and separate token issuance from reset to test the documented revocation path.
  const issuedSecond = Math.floor(Date.now() / 1000); await expect.poll(() => Math.floor(Date.now()/1000), { intervals: [100, 250] }).toBeGreaterThan(issuedSecond)
  const renewed = await browser.newContext({ baseURL: process.env.APP_URL }); const accepted = await renewed.request.post('/api/auth/aceitar-convite', { data: { token, senha: 'Audit-new-password-2026!' } }); expect(accepted.status()).toBe(201)
  await expect.poll(async () => (await old.request.get('/api/auth/me')).status(), { timeout: 20_000, intervals: [500, 1000, 2000] }).toBe(401)
  const oldPassword = await old.request.post('/api/auth/login', { data: { email: f.emails.profissional, senha: password } }); expect.soft(oldPassword.status()).toBe(401)
  const reused = await old.request.post('/api/auth/aceitar-convite', { data: { token, senha: 'Another-password-2026!' } }); expect.soft([400, 401]).toContain(reused.status())
  await prisma.profissional.update({ where: { id: f.professionalId }, data: { ativo: false } })
  // Decisão 2026-11-07 (Thyago): profissional inativada perde a sessão (401), coerente com COR-04.
  const inactive = await renewed.request.get('/api/profissional/agenda'); expect.soft(inactive.status()).toBe(401)
  const inactiveLogin = await old.request.post('/api/auth/login', { data: { email: f.emails.profissional, senha: 'Audit-new-password-2026!' } }); expect.soft(inactiveLogin.status()).toBe(403)
  note({ kind: 'session-boundaries', reset: accepted.status(), oldPassword: oldPassword.status(), reusedLink: reused.status(), inactiveRead: inactive.status(), inactiveLogin: inactiveLogin.status(), revocationWindowSeconds: 20 })
  await Promise.all([old.close(), manager.close(), renewed.close()])
})

test('AUD-VISAO-GERAL: faturamento igual ao Mês e tela só com dados da resposta (UI-FUND-03)', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: process.env.APP_URL, timezoneId: 'America/Sao_Paulo' }); await login(context.request, 'gestor')
  const visao = await (await context.request.get(`/api/financeiro/visao-geral?periodo=mes&ref=${day}`)).json()
  const mes = await (await context.request.get(`/api/financeiro/mes?mes=${month}`)).json()
  const centavos = (v: number) => Math.round(v * 100)
  note({ kind: 'visao-geral-vs-mes', visao: visao.indicadores.faturamento, mes: mes.faturamento })
  expect(centavos(visao.indicadores.faturamento), 'AC-03.4: Visão geral = Mês, em centavos').toBe(centavos(mes.faturamento))
  const page = await context.newPage()
  for (const width of [1180, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/financeiro?aba=painel', { waitUntil: 'networkidle' })
    await expect(page.getByRole('radiogroup', { name: 'Financeiro' }).getByRole('radio', { name: 'Visão geral' })).toBeChecked()
    await expect(page.getByText('Faturamento', { exact: true }).first()).toBeVisible()
    const texto = await page.locator('main').innerText()
    const valor = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(visao.indicadores.faturamento)
    expect(texto, 'faturamento da resposta na tela').toContain(`R$ ${valor}`)
    for (const falso of ['45.000', '38.420', '11.140', 'Voltam no ritmo', 'Divulgar horários livres', 'Criar campanha']) expect.soft(texto).not.toContain(falso)
    await screenshot(page, `visao-geral-mes-${width}`)
    const ano = page.getByRole('radiogroup', { name: 'Período da visão geral' }).getByRole('radio', { name: 'Ano' })
    await expect(async () => { await ano.click(); await expect(ano).toBeChecked({ timeout: 500 }) }).toPass({ timeout: 10_000 })
    await expect(page.getByText(/Faturamento por mês/)).toBeVisible()
    await expect(page.getByText(/^jan a dez \d{4}$/)).toBeVisible()
    await screenshot(page, `visao-geral-ano-${width}`)
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).include('main').analyze()
    const serious = axe.violations.filter(v => v.impact === 'critical' || v.impact === 'serious')
    expect.soft(serious, JSON.stringify(serious.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })))).toEqual([])
  }
  await context.close()
})

test('AUD-SERVICOS-PRO: serviços habilitados da profissional no v3 (UI-FUND-02)', async ({ browser }) => {
  // Conta própria: AUD-SESSAO troca a senha e inativa a profissional principal.
  const email = `servicos-${tag}@example.test`
  await prisma.profissional.update({ where: { id: f.otherProfessionalId }, data: { ativo: true } })
  await prisma.usuario.create({ data: { salonId: f.salonId, nome: 'Bia Serviços', email, senha: await bcrypt.hash(password, 10), papel: 'profissional', profissionalId: f.otherProfessionalId } })
  const context = await browser.newContext({ baseURL: process.env.APP_URL, timezoneId: 'America/Sao_Paulo' })
  expect((await context.request.post('/api/auth/login', { data: { email, senha: password } })).status(), 'login da profissional').toBe(200)
  const api = await (await context.request.get('/api/profissional/servicos')).json()
  const me = await (await context.request.get('/api/profissional/me')).json()
  note({ kind: 'servicos-profissional', servicos: api.servicos.length, total: api.totalServicosSalao, perfil: me.resumo.servicosVinculados.length })
  expect(me.resumo.servicosVinculados.map((s: { id: string }) => s.id), 'B17: Perfil = tela').toEqual(api.servicos.map((s: { id: string }) => s.id))
  const page = await context.newPage()
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/profissional/perfil', { waitUntil: 'networkidle' })
    await page.getByRole('link', { name: /Serviços que você faz/ }).focus(); await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Serviços que você faz' })).toBeVisible()
    await expect(page.getByText(`${api.servicos.length} de ${api.totalServicosSalao}`)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), `sem rolagem horizontal ${width}`).toBe(false)
    await page.waitForLoadState("networkidle"); await page.waitForTimeout(400)
    await screenshot(page, `servicos-profissional-${width}`)
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).include('main').analyze()
    const serious = axe.violations.filter(v => v.impact === 'critical' || v.impact === 'serious')
    expect.soft(serious, JSON.stringify(serious.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })))).toEqual([])
    await page.getByRole('link', { name: 'Voltar para o Perfil' }).focus(); await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/profissional\/perfil$/)
  }
  await context.close()
  const gestora = await browser.newContext({ baseURL: process.env.APP_URL }); await login(gestora.request, 'gestor')
  expect((await gestora.request.get('/api/profissional/servicos')).status(), 'B10: API nega gestora').toBe(403)
  const res = await gestora.request.get('/profissional/servicos', { maxRedirects: 0 })
  expect.soft([403, 307], 'B10: página nega gestora').toContain(res.status())
  await gestora.close()
})
