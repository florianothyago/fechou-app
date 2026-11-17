// UI-FUND-04 A.4: codemod de tokens, casos T3–T7.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { mapaDeCores, rewriteTokens } from '../../../scripts/codemods/ui-tokens.mjs'

const cores = mapaDeCores(readFileSync('src/app/globals.css', 'utf8'))

describe('codemod ui-tokens', () => {
  it('exemplo da spec: escala, variantes, lado e fora da escala', () => {
    expect(rewriteTokens('sm:text-[12.5px] text-[9px] rounded-[18px] md:rounded-t-[24px] rounded-[14px]'))
      .toBe('sm:text-label text-[9px] rounded-card md:rounded-t-panel rounded-[14px]')
  })
  it('T3: template string e cn() condicional', () => {
    expect(rewriteTokens("cn('a', ok && 'text-[13px]', `x ${y} rounded-tl-[12px]`)")).toBe("cn('a', ok && 'text-body-sm', `x ${y} rounded-tl-chip`)")
  })
  it('T4: forma fora do padrão não troca', () => {
    expect(rewriteTokens('text-[12.50px] text-[ 13px ]')).toBe('text-[12.50px] text-[ 13px ]')
  })
  it('T5, T6: hex em qualquer caixa, com opacidade', () => {
    expect(rewriteTokens('text-[#907ad6] bg-[#2E9E6A]/12 bg-[#fff] border-[#123456]', cores))
      .toBe('text-purple bg-green/12 bg-white border-[#123456]')
  })
  it('T7: atributo de cor SVG vira var(--token)', () => {
    expect(rewriteTokens('<stop stopColor="#7A62C7" /><rect fill="#B9AAE6" />', cores))
      .toBe('<stop stopColor="var(--purple-d)" /><rect fill="#B9AAE6" />')
  })
  it('não toca em palavra parecida', () => {
    expect(rewriteTokens('context-[13px] data-rounded-[18px]')).toBe('context-[13px] data-rounded-[18px]')
  })
})
