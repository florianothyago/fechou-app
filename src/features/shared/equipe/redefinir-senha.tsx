'use client'

import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { z } from 'zod'

import { focusRing } from '@/components/v3/focus'
import { requestJson } from '@/features/shared/http/request-json'
import { cn } from '@/lib/utils'

const respostaSchema = z.object({ conviteUrl: z.string().min(1) })

async function copiar(link: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(link)
    return true
  } catch {
    return false
  }
}

/** D-03: gera o link de nova senha; a gestora envia pelo WhatsApp e não fica sabendo a senha escolhida. */
export function RedefinirSenha({ alvo, nome }: { alvo: { usuarioId: string } | { profissionalId: string }; nome: string }) {
  const gerar = useMutation({
    mutationFn: () =>
      requestJson('/api/profissionais/redefinir-senha', (v) => respostaSchema.parse(v), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(alvo),
      }),
    onSuccess: async ({ conviteUrl }) => {
      const link = `${window.location.origin}${conviteUrl}`
      const copiado = await copiar(link)
      toast(copiado ? `Link copiado · vale por 48 horas. Envie pelo WhatsApp para ${nome.split(' ')[0]}.` : 'Link criado, mas não deu para copiar. Tente de novo.')
    },
    onError: () => toast('Não foi possível gerar o link. Tente de novo.'),
  })
  return (
    <button
      type="button"
      disabled={gerar.isPending}
      onClick={() => gerar.mutate()}
      className={cn('inline-flex min-h-10 items-center rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink', focusRing)}
    >
      Redefinir senha
    </button>
  )
}
