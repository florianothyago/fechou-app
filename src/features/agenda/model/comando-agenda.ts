import { HttpError } from '@/features/shared/http/request-json'

export function mensagemDeErro(error: Error | null): string {
  if (!error) return ''
  if (error instanceof HttpError) {
    if (error.kind === 'conflict') return 'O atendimento mudou enquanto você mexia. A lista foi atualizada.'
    if (error.kind === 'forbidden') return 'Você não tem permissão para esta ação.'
    if (error.kind === 'network') return 'Sem conexão. Nada foi perdido: tente de novo.'
  }
  return 'Não foi possível concluir. Confira a lista e tente de novo.'
}
