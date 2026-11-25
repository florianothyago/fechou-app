import { chromium } from '@playwright/test'
import path from 'path'
import { SignJWT, decodeJwt } from 'jose'

const BASE = 'http://localhost:3001'
const OUT = path.resolve(process.cwd(), 'docs/prototypes/ui-exploration-20261028/app-shots')
const snap = async (p, id) => { await p.screenshot({ path: path.join(OUT, `${id}.png`) }); console.log('[OK]', id) }
async function login(email) {
  const r = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, senha: 'Demo1234!' }) })
  return (r.headers.get('set-cookie') || '').match(/fechou-session=([^;]+)/)?.[1]
}
const only = new Set(process.argv.slice(2))
const want = (b) => only.size === 0 || only.has(b)
const browser = await chromium.launch({ headless: true })
const ctxFor = async (email, mobile) => {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
  const t = await login(email)
  if (t) await ctx.addCookies([{ name: 'fechou-session', value: t, domain: 'localhost', path: '/' }])
  return ctx
}

if (want('desk')) {
  const ctx = await ctxFor('demo@fechou.local', false)
  const p = await ctx.newPage()
  await p.goto(`${BASE}/`); await p.waitForTimeout(2500)
  console.log('url inicio', p.url())
  await snap(p, 'desk-01-inicio')
  const card = p.locator('button:has-text("Juliana Prado"), button:has-text("Laura Pires")').first()
  if (await card.isVisible()) {
    await card.click(); await p.waitForTimeout(1000)
    const f = p.locator('[role="dialog"] button:has-text("Fechar comanda")').first()
    if (await f.isVisible()) { await f.click(); await p.waitForTimeout(1500); await snap(p, 'desk-05-fechar-comanda') }
  }
  await p.goto(`${BASE}/cadastros`); await p.waitForTimeout(2000)
  await snap(p, 'desk-33-cadastros-servicos')
  await p.locator('tr[aria-label*="Editar"]').first().click(); await p.waitForTimeout(1000)
  await snap(p, 'desk-34-editar-servico'); await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  await p.getByRole('radio', { name: 'Réguas' }).click(); await p.waitForTimeout(1000)
  await snap(p, 'desk-35-reguas')
  const reg = p.locator('button:has-text("usada em")').first()
  if (await reg.isVisible().catch(() => false)) { await reg.click(); await p.waitForTimeout(900); await snap(p, 'desk-36-editar-regua'); await p.keyboard.press('Escape'); await p.waitForTimeout(400) } else console.log('sem régua')
  await p.getByRole('radio', { name: 'Equipe' }).click(); await p.waitForTimeout(1000)
  await snap(p, 'desk-37-equipe')
  await p.locator('tr[aria-label*="Editar Dani"]').first().click(); await p.waitForTimeout(1000)
  await snap(p, 'desk-38-editar-profissional')
  await ctx.close()
}

if (want('onb')) {
  // onb-01..05 no lab são de computador (1180x780); o convite (onb-06..08) é de celular.
  const ctx = await ctxFor('demo@fechou.local', false)
  const p = await ctx.newPage()
  await p.goto(`${BASE}/onboarding`); await p.waitForTimeout(2000)
  await snap(p, 'onb-01-gestora-passo-1')
  for (const [n, nome, id] of [[2, 'Horário', 'onb-02-gestora-passo-2'], [3, 'Serviços', 'onb-03-gestora-passo-3'], [4, 'Equipe', 'onb-04-gestora-passo-4'], [5, 'Link pronto', 'onb-05-gestora-passo-5']]) {
    const b = p.locator(`nav button:has-text("${nome}")`).first()
    if (await b.isVisible()) await b.click()
    await p.waitForTimeout(700); await snap(p, id)
  }
  // convite real: gera token pelo servidor
  const tk = await login('demo@fechou.local')
  // Todas as profissionais do seed já têm acesso: cria uma nova só para gerar um convite real (o db:seed:demo desativa as profissionais fora do seed).
  const hdr = { cookie: `fechou-session=${tk}`, 'content-type': 'application/json' }
  const nova = await (await fetch(`${BASE}/api/profissionais`, { method: 'POST', headers: hdr, body: JSON.stringify({ nome: 'Bruna Convidada', whatsapp: '47991203344', tipoVinculo: 'comissionada', aluguelMensal: 0 }) })).json()
  const conv = await (await fetch(`${BASE}/api/profissionais/convite`, { method: 'POST', headers: hdr, body: JSON.stringify({ profissionalId: nova.id, email: `convite-${Date.now()}@fechou.local` }) })).json()
  const token = conv.token ?? new URL(conv.conviteUrl).searchParams.get('token')
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const q = await ctx2.newPage()
  await q.goto(`${BASE}/aceitar-convite?token=${token}`); await q.waitForTimeout(1500)
  await snap(q, 'onb-06-convite-boas-vindas')
  await q.locator('button:has-text("Começar")').first().click(); await q.waitForTimeout(800)
  await snap(q, 'onb-07-criar-senha')
  // Convite vencido de verdade: mesmo conteúdo do convite acima, assinado com validade no passado.
  // Um token inventado cai na tela de link quebrado, não na de convite expirado.
  const agora = Math.floor(Date.now() / 1000)
  const vencido = await new SignJWT(decodeJwt(token)).setProtectedHeader({ alg: 'HS256' }).setIssuedAt(agora - 3 * 86400).setExpirationTime(agora - 86400)
    .sign(new TextEncoder().encode(process.env.JWT_SECRET?.trim() || 'fechou-development-only-secret'))
  await q.goto(`${BASE}/aceitar-convite?token=${vencido}`); await q.waitForTimeout(1200)
  await snap(q, 'onb-08-convite-expirado')
  await ctx.close(); await ctx2.close()
}

if (want('pro')) {
  const ctx = await ctxFor('bruna@fechou.local', true)
  const p = await ctx.newPage()
  await p.goto(`${BASE}/profissional`); await p.waitForTimeout(2500)
  const f = p.locator('button:has-text("Fechar comanda")').first()
  if (await f.isVisible()) {
    await f.click(); await p.waitForTimeout(1500); await snap(p, 'pro-04-fechar-comanda')
    await p.locator('[role="radio"]:has-text("Pix"), button:has-text("Pix")').first().click(); await p.waitForTimeout(1200)
    await p.locator('button:has-text("Confirmar")').last().click(); await p.waitForTimeout(2500)
    await snap(p, 'pro-05-resultado-fechamento')
  } else console.log('sem Fechar comanda na pro')
  await ctx.close()
}
await browser.close()
