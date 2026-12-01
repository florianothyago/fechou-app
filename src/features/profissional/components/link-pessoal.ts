import { toast } from 'sonner'

import { compartilharLink, copiarTexto } from '@/features/shared/compartilhar'

/** Link pessoal de reserva: o caminho vem pronto do servidor; a tela só acrescenta a origem. */
export function linkPessoal(origem: string, caminho: string): string {
  return `${origem}${caminho}`
}

/** Sem cópia automática, o aviso fica mais tempo na tela com o link para copiar à mão. */
function avisarSemCopia(link: string) {
  toast.error(`Não foi possível copiar. Seu link: ${link}`, { duration: 15_000 })
}

export async function copiarLinkPessoal(link: string) {
  if (await copiarTexto(link)) toast.success('Link copiado')
  else avisarSemCopia(link)
}

export async function compartilharLinkPessoal(link: string) {
  const resultado = await compartilharLink({ titulo: 'Reserve comigo', url: link })
  if (resultado === 'copiado') toast.success('Link copiado. Cole no WhatsApp ou no Instagram.')
  if (resultado === 'indisponivel') avisarSemCopia(link)
}
