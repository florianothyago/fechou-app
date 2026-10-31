import { chromium } from '@playwright/test'
import path from 'path'
import fs from 'fs'

const BASE_URL = 'http://localhost:3003'
const APP_SHOTS_DIR = path.resolve(process.cwd(), 'docs/prototypes/ui-exploration-20261028/app-shots')

async function snap(page, shotId) {
  const filename = `${shotId}.png`
  const outPath = path.join(APP_SHOTS_DIR, filename)
  await page.screenshot({ path: outPath })
  console.log(`[CAPTURED] ${shotId}`)
}

async function getSessionToken(email, senha = 'Demo1234!') {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, senha }),
  })
  const cookie = res.headers.get('set-cookie') || ''
  const m = cookie.match(/fechou-session=([^;]+)/)
  return m ? m[1] : null
}

async function run() {
  const browser = await chromium.launch({ headless: true })

  // =========================================================================
  // BLOCO 1: GESTORA DESKTOP (1280x800)
  // Telas: desk-02, desk-03, desk-05, desk-26, desk-28, desk-29, desk-34, desk-36, desk-38
  // =========================================================================
  try {
    console.log('--- Iniciando Bloco 1: Gestora Desktop ---')
    const token = await getSessionToken('demo@fechou.local')
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
    })
    if (token) {
      await ctx.addCookies([{ name: 'fechou-session', value: token, domain: 'localhost', path: '/' }])
    }
    const p = await ctx.newPage()
    await p.goto(`${BASE_URL}/`)
    await p.evaluate(() => localStorage.setItem('fechou:onboarding-visto:cmvvgqrcd0000uvq4a8v9ku9q', '1'))
    await p.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' })
    await p.waitForTimeout(1000)

    // desk-02-notificacoes
    try {
      const sino = p.locator('button[aria-label*="Notifica" i]').first()
      if (await sino.isVisible()) {
        await sino.click()
        await p.waitForTimeout(600)
        await snap(p, 'desk-02-notificacoes')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(300)
      }
    } catch (e) { console.error('desk-02 error:', e) }

    // desk-03-busca
    try {
      const btnBusca = p.locator('button:has-text("Buscar cliente")').first()
      if (await btnBusca.isVisible()) {
        await btnBusca.click()
        await p.waitForTimeout(600)
        const input = p.locator('input[placeholder*="Buscar" i], [cmdk-input]').first()
        if (await input.isVisible()) await input.fill('Marina')
        await p.waitForTimeout(400)
        await snap(p, 'desk-03-busca')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(300)
      }
    } catch (e) { console.error('desk-03 error:', e) }

    // desk-05-fechar-comanda: abrir detalhe de atendimento e clicar Fechar comanda
    try {
      const cardAtend = p.locator('button:has-text("Juliana Prado"), button:has-text("Laura Pires")').first()
      if (await cardAtend.isVisible()) {
        await cardAtend.click()
        await p.waitForTimeout(800)
        const btnFechar = p.locator('[role="dialog"] button:has-text("Fechar comanda")').first()
        if (await btnFechar.isVisible()) {
          await btnFechar.click()
          await p.waitForTimeout(800)
          await snap(p, 'desk-05-fechar-comanda')
          await p.keyboard.press('Escape')
          await p.waitForTimeout(400)
          await p.keyboard.press('Escape')
        }
      }
    } catch (e) { console.error('desk-05 error:', e) }

    // desk-26-fechar-caixa: no financeiro
    try {
      await p.goto(`${BASE_URL}/financeiro`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)
      const btnFecharCaixa = p.locator('button:has-text("Fechar o caixa")').first()
      if (await btnFecharCaixa.isVisible()) {
        await btnFecharCaixa.click()
        await p.waitForTimeout(800)
        await snap(p, 'desk-26-fechar-caixa')
        await p.keyboard.press('Escape')
      }
    } catch (e) { console.error('desk-26 error:', e) }

    // desk-28-pagar-repasse & desk-29-extrato: na aba Repasses
    try {
      await p.goto(`${BASE_URL}/financeiro`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)
      const tabRepasses = p.locator('button:has-text("Repasses")').first()
      if (await tabRepasses.isVisible()) await tabRepasses.click()
      await p.waitForTimeout(800)
      const btnPagar = p.locator('button:has-text("Pagar")').first()
      if (await btnPagar.isVisible()) {
        await btnPagar.click()
        await p.waitForTimeout(800)
        await snap(p, 'desk-28-pagar-repasse')

        const btnExtrato = p.locator('button:has-text("Ver extrato")').first()
        if (await btnExtrato.isVisible()) {
          await btnExtrato.click()
          await p.waitForTimeout(800)
          await snap(p, 'desk-29-extrato')
          await p.keyboard.press('Escape')
        }
        await p.keyboard.press('Escape')
      }
    } catch (e) { console.error('desk-28/29 error:', e) }

    // desk-34-editar-servico: em /cadastros
    try {
      await p.goto(`${BASE_URL}/cadastros`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)
      const rowServico = p.locator('tr[aria-label*="Editar"]').first()
      if (await rowServico.isVisible()) {
        await rowServico.click()
        await p.waitForTimeout(800)
        await snap(p, 'desk-34-editar-servico')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(400)
      }
    } catch (e) { console.error('desk-34 error:', e) }

    // desk-36-editar-regua: em /cadastros aba Réguas
    try {
      await p.goto(`${BASE_URL}/cadastros`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)
      const tabReguas = p.locator('button:has-text("Réguas")').first()
      if (await tabReguas.isVisible()) await tabReguas.click()
      await p.waitForTimeout(800)
      const btnRegua = p.locator('button:has-text("Padrão Salão")').first()
      if (await btnRegua.isVisible()) {
        await btnRegua.click()
        await p.waitForTimeout(800)
        await snap(p, 'desk-36-editar-regua')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(400)
      }
    } catch (e) { console.error('desk-36 error:', e) }

    // desk-38-editar-profissional: em /cadastros aba Equipe
    try {
      await p.goto(`${BASE_URL}/cadastros`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)
      const tabEquipe = p.locator('button:has-text("Equipe")').first()
      if (await tabEquipe.isVisible()) await tabEquipe.click()
      await p.waitForTimeout(800)
      const rowPro = p.locator('tr[aria-label*="Editar"]').first()
      if (await rowPro.isVisible()) {
        await rowPro.click()
        await p.waitForTimeout(800)
        await snap(p, 'desk-38-editar-profissional')
        await p.keyboard.press('Escape')
      }
    } catch (e) { console.error('desk-38 error:', e) }

    await ctx.close()
  } catch (e) { console.error('Bloco 1 error:', e) }

  // =========================================================================
  // BLOCO 2: PASSOS DO ONBOARDING (390x844)
  // Telas: onb-02..05, onb-07, onb-08
  // =========================================================================
  try {
    console.log('--- Iniciando Bloco 2: Passos Onboarding ---')
    const token = await getSessionToken('demo@fechou.local')
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })
    if (token) {
      await ctx.addCookies([{ name: 'fechou-session', value: token, domain: 'localhost', path: '/' }])
    }
    const p = await ctx.newPage()

    // Passos 2 a 5
    try {
      await p.goto(`${BASE_URL}/onboarding`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)

      // onb-02: Horário (passo 2)
      const btnP2 = p.locator('button:has-text("2Horário"), button:has-text("Horário")').first()
      if (await btnP2.isVisible()) await btnP2.click()
      await p.waitForTimeout(600)
      await snap(p, 'onb-02-gestora-passo-2')

      // onb-03: Serviços (passo 3)
      const btnP3 = p.locator('button:has-text("3Serviços"), button:has-text("Serviços")').first()
      if (await btnP3.isVisible()) await btnP3.click()
      await p.waitForTimeout(600)
      await snap(p, 'onb-03-gestora-passo-3')

      // onb-04: Equipe (passo 4)
      const btnP4 = p.locator('button:has-text("4Equipe"), button:has-text("Equipe")').first()
      if (await btnP4.isVisible()) await btnP4.click()
      await p.waitForTimeout(600)
      await snap(p, 'onb-04-gestora-passo-4')

      // onb-05: Link pronto (passo 5)
      const btnP5 = p.locator('button:has-text("5Link pronto"), button:has-text("Link pronto")').first()
      if (await btnP5.isVisible()) await btnP5.click()
      await p.waitForTimeout(600)
      await snap(p, 'onb-05-gestora-passo-5')
    } catch (e) { console.error('onb steps error:', e) }

    // onb-07-criar-senha & onb-08-convite-expirado
    try {
      await p.route('**/api/auth/aceitar-convite?token=*', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            email: 'camila@fechou.local',
            salonNome: 'Studio Exemplo',
            profissionalNome: 'Camila Nail',
            profissionalId: 'pro-camila-id',
          }),
        })
      })
      await p.goto(`${BASE_URL}/aceitar-convite?token=fake-token`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(600)
      const btnComecar = p.locator('button:has-text("Criar senha"), button:has-text("Começar"), button:has-text("Aceitar")').first()
      if (await btnComecar.isVisible()) {
        await btnComecar.click()
        await p.waitForTimeout(600)
        await snap(p, 'onb-07-criar-senha')
      }
      await p.unroute('**/api/auth/aceitar-convite?token=*')

      await p.goto(`${BASE_URL}/aceitar-convite?token=token-expirado`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(600)
      await snap(p, 'onb-08-convite-expirado')
    } catch (e) { console.error('convite error:', e) }

    await ctx.close()
  } catch (e) { console.error('Bloco 2 error:', e) }

  // =========================================================================
  // BLOCO 3: PROFISSIONAL MOBILE (390x844)
  // Telas: pro-02, pro-03, pro-04, pro-05, pro-06, pro-07
  // =========================================================================
  try {
    console.log('--- Iniciando Bloco 3: Profissional Mobile ---')
    const token = await getSessionToken('bruna@fechou.local')
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })
    if (token) {
      await ctx.addCookies([{ name: 'fechou-session', value: token, domain: 'localhost', path: '/' }])
    }
    const p = await ctx.newPage()
    await p.goto(`${BASE_URL}/profissional`, { waitUntil: 'domcontentloaded' })
    await p.waitForTimeout(1000)

    // pro-02-notificacoes: sino
    try {
      const sino = p.locator('button[aria-label*="Notifica" i]').first()
      if (await sino.isVisible()) {
        await sino.click()
        await p.waitForTimeout(600)
        await snap(p, 'pro-02-notificacoes')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(300)
      }
    } catch (e) { console.error('pro-02 error:', e) }

    // pro-03: em atendimento
    try {
      await snap(p, 'pro-03-inicio-em-atendimento')

      // pro-04: abrir fechamento de comanda
      const btnFechar = p.locator('button:has-text("Fechar comanda")').first()
      if (await btnFechar.isVisible()) {
        await btnFechar.click()
        await p.waitForTimeout(800)
        await snap(p, 'pro-04-fechar-comanda')

        // pro-05: resultado do fechamento
        const methodPix = p.locator('button:has-text("Pix")').first()
        if (await methodPix.isVisible()) await methodPix.click()
        await p.waitForTimeout(400)
        const btnConf = p.locator('button:has-text("Fechar comanda")').last()
        if (await btnConf.isVisible()) {
          await btnConf.click()
          await p.waitForTimeout(1000)
          await snap(p, 'pro-05-resultado-fechamento')
        }
      }
    } catch (e) { console.error('pro-03/04/05 error:', e) }

    // pro-06 & pro-07: agenda
    try {
      await p.goto(`${BASE_URL}/profissional/agenda`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)
      const btnMarcar = p.locator('button:has-text("Marcar")').first()
      if (await btnMarcar.isVisible()) {
        await btnMarcar.click()
        await p.waitForTimeout(800)
        await snap(p, 'pro-06-marcar-horario')
        await p.keyboard.press('Escape')
      }
      const btnBloquear = p.locator('button:has-text("Bloquear")').first()
      if (await btnBloquear.isVisible()) {
        await btnBloquear.click()
        await p.waitForTimeout(800)
        await snap(p, 'pro-07-bloquear-horario')
        await p.keyboard.press('Escape')
      }
    } catch (e) { console.error('pro-06/07 error:', e) }

    await ctx.close()
  } catch (e) { console.error('Bloco 3 error:', e) }

  // =========================================================================
  // BLOCO 4: CLIENTE (cli-12, cli-13, cli-16, cli-17)
  // =========================================================================
  try {
    console.log('--- Iniciando Bloco 4: Cliente Faltantes ---')

    // Gera um agendamento novo para obter token de autoatendimento
    const initRes = await fetch(`${BASE_URL}/api/agendar/studio-exemplo`)
    const initCookie = initRes.headers.get('set-cookie') || ''
    const bookingRes = await fetch(`${BASE_URL}/api/agendar/studio-exemplo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: initCookie },
      body: JSON.stringify({
        servicoId: 'svc-corte-cmvvgqrcd0000uvq4a8v9ku9q',
        profissionalId: 'cmvvgrcsv0006uvc4encfx4io',
        dataHora: '2026-11-25T11:00:00',
        clienteNome: 'Mariana Teste',
        clienteTelefone: '47999998888',
        adicionais: [],
      }),
    })
    const bookingData = await bookingRes.json()
    const token = bookingData.accessToken

    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })
    const p = await ctx.newPage()

    if (token) {
      // cli-12-segurar-cancelamento
      await p.goto(`${BASE_URL}/studio-exemplo/reagendar/${token}`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)
      const btnCanc = p.locator('button:has-text("Cancelar")').first()
      if (await btnCanc.isVisible()) {
        await btnCanc.click()
        await p.waitForTimeout(800)
        await snap(p, 'cli-12-segurar-cancelamento')
      }

      // cli-13-remarcar
      await p.goto(`${BASE_URL}/studio-exemplo/reagendar/${token}`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)
      const btnRem = p.locator('button:has-text("Remarcar")').first()
      if (await btnRem.isVisible()) {
        await btnRem.click()
        await p.waitForTimeout(800)
        await snap(p, 'cli-13-remarcar')
      }
    }

    // cli-16 & cli-17: dia lotado e lista de espera
    try {
      const hojeStr = new Date().toISOString().slice(0, 10)
      await p.route('**/api/agenda/disponibilidade?*mes=*', async (route) => {
        const response = await route.fetch()
        const json = await response.json()
        if (json && json.dias) {
          const futuro = json.dias.find((d) => d.data >= hojeStr)
          if (futuro) {
            futuro.nivel = 'lotado'
            futuro.listaEspera = true
          }
        }
        await route.fulfill({ json })
      })

      await p.goto(`${BASE_URL}/studio-exemplo/agendar`, { waitUntil: 'domcontentloaded' })
      await p.waitForTimeout(1000)
      await p.locator('text=Coloração Completa').first().click()
      await p.waitForTimeout(400)
      await p.locator('button:has-text("Escolher")').first().click()
      await p.waitForTimeout(400)
      const btnC = p.locator('button:has-text("Continuar")').first()
      if (await btnC.isVisible()) await btnC.click()
      await p.waitForTimeout(400)
      await p.locator('button:has-text("Escolher horário")').first().click()
      await p.waitForTimeout(400)
      const btnProf = p.locator('button:has-text("Bruna"), button:has-text("Dani"), button:has-text("Sem preferência")').first()
      if (await btnProf.isVisible()) await btnProf.click()
      await p.waitForTimeout(500)

      const btnDiaEspera = p.locator('button[aria-label*="lista de espera"]').first()
      if (await btnDiaEspera.isVisible()) {
        await btnDiaEspera.click()
        await p.waitForTimeout(800)
        await snap(p, 'cli-16-dia-lotado')

        const btnEntrar = p.locator('button:has-text("Me avise se abrir vaga"), button:has-text("lista de espera")').first()
        if (await btnEntrar.isVisible()) {
          await btnEntrar.click()
          await p.waitForTimeout(800)
          await snap(p, 'cli-17-lista-de-espera')
        }
      }
    } catch (e) { console.error('cli-16/17 error:', e) }

    await ctx.close()
  } catch (e) { console.error('Bloco 4 error:', e) }

  await browser.close()
  console.log('\n=============================================')
  console.log('--- CAPTURAS DE TELAS POR CLIQUE FINALIZADAS ---')
  console.log('=============================================')
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
