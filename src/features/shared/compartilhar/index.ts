export type ResultadoDoCompartilhar = 'compartilhado' | 'cancelado' | 'copiado' | 'indisponivel'

/** Copia o texto; `false` quando o navegador não deixa. */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (!navigator.clipboard) return false
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    return false
  }
}

/**
 * Abre o compartilhar do aparelho. Sem ele (ou se o navegador recusar), copia o link.
 * Desistir na janela de compartilhar não é erro e não copia nada.
 */
export async function compartilharLink({ titulo, url }: { titulo: string; url: string }): Promise<ResultadoDoCompartilhar> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: titulo, url })
      return 'compartilhado'
    } catch (erro) {
      if ((erro as { name?: string } | null)?.name === 'AbortError') return 'cancelado'
    }
  }
  return (await copiarTexto(url)) ? 'copiado' : 'indisponivel'
}
