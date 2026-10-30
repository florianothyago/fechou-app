import { chromium } from '@playwright/test'
import path from 'path'
import fs from 'fs'

const BASE_URL = 'http://localhost:3000'
const APP_SHOTS_DIR = path.resolve(process.cwd(), 'docs/prototypes/ui-exploration-20261028/app-shots')

async function snap(page, shotId) {
  const filename = `${shotId}.png`
  const outPath = path.join(APP_SHOTS_DIR, filename)
  await page.screenshot({ path: outPath })
  console.log(`[CAPTURED] ${shotId}`)
}

async function run() {
  const browser = await chromium.launch({ headless: true })

  // -------------------------------------------------------------------------
  // 1. ONB-07 CRIAR SENHA (390x844)
  // -------------------------------------------------------------------------
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })
    const p = await ctx.newPage()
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
    await ctx.close()
  } catch (e) { console.error('onb-07 error:', e) }

  // -------------------------------------------------------------------------
  // 2. CLIENTE COMPLETO: CLI-03 A CLI-14 (390x844)
  // -------------------------------------------------------------------------
  try {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      isMobile: true,
      hasTouch: true,
    })
    const p = await ctx.newPage()

    await p.goto(`${BASE_URL}/studio-exemplo/agendar`, { waitUntil: 'domcontentloaded' })
    await p.waitForTimeout(1000)

    // Abrir folha Coloração Completa
    await p.locator('button:has-text("Coloração Completa")').first().click()
    await p.waitForTimeout(800)

    // Clicar em "Escolher coloração completa"
    await p.locator('button:has-text("Escolher")').first().click()
    await p.waitForTimeout(800)

    // cli-03-adicionais
    const addBtn = p.locator('button:has-text("Tratamento Reconstrutor")').first()
    if (await addBtn.isVisible()) {
      await addBtn.click()
      await p.waitForTimeout(600)
      await snap(p, 'cli-03-adicionais')
      await p.locator('button:has-text("Continuar ·")').first().click()
      await p.waitForTimeout(600)
    }

    // cli-04-carrinho
    await snap(p, 'cli-04-carrinho')

    // cli-05-com-quem
    await p.locator('button:has-text("Escolher horário")').first().click()
    await p.waitForTimeout(800)
    await snap(p, 'cli-05-com-quem')

    // Escolher Bruna Hair
    await p.locator('button:has-text("Bruna Hair")').first().click()
    await p.waitForTimeout(800)

    // cli-06-quando
    await snap(p, 'cli-06-quando')

    // cli-07-quando-mes
    const btnMes = p.locator('button:has-text("Mês"), button[aria-label*="mês"]').first()
    if (await btnMes.isVisible()) {
      await btnMes.click()
      await p.waitForTimeout(600)
      await snap(p, 'cli-07-quando-mes')
      await p.locator('button:has-text("Semana")').first().click()
      await p.waitForTimeout(600)
    }

    // Escolher slot
    const slot = p.locator('button:has-text(":00"), button:has-text(":30")').first()
    if (await slot.isVisible()) {
      await slot.click()
      await p.waitForTimeout(600)

      await p.locator('button:has-text("Continuar"), button:has-text("Avançar")').first().click()
      await p.waitForTimeout(800)

      // cli-08-seus-dados
      await snap(p, 'cli-08-seus-dados')

      // Preencher campos
      await p.locator('input[placeholder*="Como podemos"]').fill('Renata Costa')
      await p.locator('input[placeholder*="90000"]').fill('47984509921')

      let token = null
      const [res] = await Promise.all([
        p.waitForResponse((r) => r.url().includes('/api/agendar/studio-exemplo') && r.status() === 201),
        p.locator('button:has-text("Confirmar")').first().click(),
      ])
      const resJson = await res.json()
      token = resJson.accessToken
      console.log('Got booking token:', token)

      await p.waitForTimeout(1000)

      // cli-09-confirmada
      await snap(p, 'cli-09-confirmada')

      // cli-10-completar-perfil
      const btnPerfil = p.locator('button:has-text("Completar")').first()
      if (await btnPerfil.isVisible()) {
        await btnPerfil.click()
        await p.waitForTimeout(800)
        await snap(p, 'cli-10-completar-perfil')
        await p.keyboard.press('Escape')
        await p.waitForTimeout(400)
      }

      if (token) {
        // cli-11-minha-reserva
        await p.goto(`${BASE_URL}/studio-exemplo/reagendar/${token}`, { waitUntil: 'domcontentloaded' })
        await p.waitForTimeout(1000)
        await snap(p, 'cli-11-minha-reserva')

        // cli-12-segurar-cancelamento
        const btnCancelar = p.locator('button:has-text("Cancelar")').first()
        if (await btnCancelar.isVisible()) {
          await btnCancelar.click()
          await p.waitForTimeout(800)
          await snap(p, 'cli-12-segurar-cancelamento')
          await p.locator('button:has-text("Voltar"), button:has-text("Não cancelar")').first().click()
          await p.waitForTimeout(400)
        }

        // cli-13-remarcar
        const btnRemarcar = p.locator('button:has-text("Remarcar")').first()
        if (await btnRemarcar.isVisible()) {
          await btnRemarcar.click()
          await p.waitForTimeout(800)
          await snap(p, 'cli-13-remarcar')
        }

        // cli-14-menos-de-24h
        await p.route('**/api/agenda/*/resumo-publico', async (route) => {
          const response = await route.fetch()
          const json = await response.json()
          json.podeAlterarAte = new Date(Date.now() - 3600000).toISOString()
          await route.fulfill({ json })
        })
        await p.goto(`${BASE_URL}/studio-exemplo/reagendar/${token}`, { waitUntil: 'domcontentloaded' })
        await p.waitForTimeout(1000)
        await snap(p, 'cli-14-menos-de-24h')
      }
    }

    await ctx.close()
  } catch (e) { console.error('client flow error:', e) }

  // -------------------------------------------------------------------------
  // 3. CLI-16 DIA LOTADO & CLI-17 LISTA DE ESPERA (390x844)
  // -------------------------------------------------------------------------
  try {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
      isMobile: true,
      hasTouch: true,
    })
    const p = await ctx.newPage()

    // Interceptar disponibilidade para forçar um dia com lotado e listaEspera: true
    await p.route('**/api/agenda/disponibilidade?*mes=*', async (route) => {
      const response = await route.fetch()
      const json = await response.json()
      if (json && json.dias) {
        json.dias.forEach((d) => {
          if (d.data === '2026-11-03') {
            d.nivel = 'lotado'
            d.listaEspera = true
          }
        })
      }
      await route.fulfill({ json })
    })

    await p.route('**/api/agenda/disponibilidade?*data=2026-11-03*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: '2026-11-03',
          nivel: 'lotado',
          listaEspera: true,
          fechado: false,
          horarios: [],
        }),
      })
    })

    await p.goto(`${BASE_URL}/studio-exemplo/agendar`, { waitUntil: 'domcontentloaded' })
    await p.waitForTimeout(1000)

    // Clicar em Corte Feminino
    await p.locator('button:has-text("Corte Feminino")').first().click()
    await p.waitForTimeout(600)
    await p.locator('button:has-text("Escolher")').first().click()
    await p.waitForTimeout(800)

    // Se tiver "Escolher horário" na vitrine
    const btnHorario = p.locator('button:has-text("Escolher horário")').first()
    if (await btnHorario.isVisible()) await btnHorario.click()
    await p.waitForTimeout(800)

    // Se tiver "Com quem"
    const btnBruna = p.locator('button:has-text("Bruna")').first()
    if (await btnBruna.isVisible()) await btnBruna.click()
    await p.waitForTimeout(800)

    // Abrir mês e clicar no dia 3 de novembro
    await p.locator('button:has-text("Mês"), button[aria-label*="mês"]').first().click()
    await p.waitForTimeout(600)

    const dia3 = p.locator('button[aria-label*="3 de novembro"]').first()
    if (await dia3.isVisible()) {
      await dia3.click()
      await p.waitForTimeout(800)

      // cli-16-dia-lotado
      await snap(p, 'cli-16-dia-lotado')

      // Clicar em Entrar na lista de espera
      const btnLista = p.locator('button:has-text("lista de espera")').first()
      if (await btnLista.isVisible()) {
        await btnLista.click()
        await p.waitForTimeout(800)

        // cli-17-lista-de-espera
        await snap(p, 'cli-17-lista-de-espera')
      }
    }

    await ctx.close()
  } catch (e) { console.error('cli-16/17 error:', e) }

  await browser.close()
  console.log('\n--- Finished all captures! ---')
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
