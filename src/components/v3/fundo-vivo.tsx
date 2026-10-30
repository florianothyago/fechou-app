import * as React from 'react'

/**
 * Fundo vivo do lab v3 (.amb): 3 manchas (#C9B8F2, #F7B9B3, #F6D9B8)
 * com blur de 46px, animação suave de 16s alternada e respeito a prefers-reduced-motion.
 */
export function FundoVivo() {
  return (
    <div aria-hidden="true" className="amb">
      <i />
      <i />
      <i />
    </div>
  )
}
