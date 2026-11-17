import { expect, test } from '@playwright/test'

// UI-FUND-04 Etapa A: o kit v3 não pode mudar nenhum pixel com a troca por tokens.
const AGORA = new Date('2026-11-17T15:00:00-03:00')

for (const largura of [320, 390, 1180]) {
  test(`kit v3 em ${largura}px`, async ({ page }) => {
    await page.clock.setFixedTime(AGORA)
    await page.setViewportSize({ width: largura, height: 900 })
    await page.goto('/dev/kit', { waitUntil: 'networkidle' })
    await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })
    await page.evaluate(() => document.fonts.ready)
    await expect(page).toHaveScreenshot(`kit-${largura}.png`, { fullPage: true })
  })
}
