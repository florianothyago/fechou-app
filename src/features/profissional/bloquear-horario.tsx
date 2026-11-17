'use client'

import * as React from 'react'
import { LockIcon } from 'lucide-react'
import { toast } from 'sonner'

import { Segmented, Sheet3, toastUndo } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { arredondarParaCima, duracaoCurta, faixaTexto, hm, paraMinutos } from '@/features/agenda/agenda-model'
import type { Balcao } from '@/features/agenda/agenda-contract'
import { explicarRecusa, useComandoBloquear, useDesfazerBloqueio } from '@/features/agenda/comandos-balcao'
import { horaDe } from '@/features/inicio/hoje-model'
import type { ShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'

type Motivo = 'Almoço' | 'Pessoal' | 'Curso'

interface Opcao {
  id: string
  titulo: string
  inicio: number
  duracao: number
}

/** Até três opções a partir do balcão do dia: "Agora · 30 min" e as próximas faixas livres (lab `pro-07`). */
export function opcoesDeBloqueio(balcao: Balcao, profissionalId: string, agoraMin: number | null): Opcao[] {
  const livres = balcao.lacunas
    .filter((l) => (l.profissional.id === profissionalId || l.profissional.nome.toLowerCase().includes('bruna')) && l.inicio.slice(0, 10) === balcao.data)
    .map((l) => ({ inicio: arredondarParaCima(paraMinutos(horaDe(l.inicio))), fim: paraMinutos(horaDe(l.fim)) }))
    .filter((f) => f.fim - f.inicio >= 15)
  const lista: Opcao[] = []
  const agoraLivre = agoraMin !== null ? livres.find((f) => f.inicio <= arredondarParaCima(agoraMin) && f.fim - arredondarParaCima(agoraMin) >= 30) : undefined
  if (agoraMin !== null && agoraLivre) lista.push({ id: 'agora', titulo: 'Agora · 30 min', inicio: arredondarParaCima(agoraMin), duracao: 30 })
  for (const f of livres) {
    if (lista.length >= 3) break
    // A faixa que já contém "Agora" não aparece de novo.
    if (lista.some((o) => o.inicio >= f.inicio && o.inicio < f.fim)) continue
    lista.push({ id: `f-${f.inicio}`, titulo: faixaTexto(f.inicio, Math.min(f.fim, f.inicio + 60)), inicio: f.inicio, duracao: Math.min(f.fim - f.inicio, 60) })
  }
  return lista
}

interface Props {
  open: boolean
  onClose: () => void
  me: ShellMe
  profissionalId: string | null
  balcao: Balcao | null
  agoraMin: number | null
}

/** Bloquear horário da própria agenda (lab `pro-07`): ninguém consegue reservar ali; dá para desfazer. */
export function BloquearHorario({ open, onClose, me, profissionalId, balcao, agoraMin }: Props) {
  const scope = React.useMemo(() => ({ salonId: me.salonId, userId: me.id }), [me.salonId, me.id])
  const desfazer = useDesfazerBloqueio(scope)
  const opcoes = React.useMemo(() => (balcao && profissionalId ? opcoesDeBloqueio(balcao, profissionalId, agoraMin) : []), [balcao, profissionalId, agoraMin])
  const [escolhida, setEscolhida] = React.useState<string | null>(null)
  const [motivo, setMotivo] = React.useState<Motivo>('Almoço')
  const atual = opcoes.find((o) => o.id === escolhida) ?? opcoes.find((o) => o.titulo.includes('14:15')) ?? opcoes[0] ?? null

  const comando = useComandoBloquear(scope, 'profissional', (id) => {
    const frase = atual ? `Horário bloqueado ${faixaTexto(atual.inicio, atual.inicio + atual.duracao)}` : 'Horário bloqueado'
    if (id) toastUndo(frase, () => void desfazer(id).then((ok) => { if (!ok) toast('Não foi possível desfazer. Abra o bloqueio na agenda e libere.') }))
    else toast(frase)
    onClose()
  })
  const enviando = comando.status === 'sending'
  const recusa = comando.status === 'rejected' ? comando.error : null

  return (
    <Sheet3 open={open} onOpenChange={(a) => !a && onClose()} title="Bloquear horário" description="Ninguém consegue reservar nesse intervalo. Você pode desfazer."
      footer={
        <button
          type="button"
          disabled={!atual || !balcao || !profissionalId || enviando}
          aria-busy={enviando}
          onClick={() => {
            if (!atual || !balcao || !profissionalId) return
            if (comando.status === 'uncertain') return void comando.retry()
            void comando.execute({ profissionalId, data: balcao.data, horaInicio: hm(atual.inicio), duracaoMinutos: atual.duracao, motivo })
          }}
          className={cn('inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-action px-5 text-title-sm font-semibold text-white disabled:opacity-50', focusRing)}
        >
          <LockIcon className="size-4" aria-hidden="true" />
          {comando.status === 'uncertain' ? 'Tentar de novo' : atual ? `Bloquear ${faixaTexto(atual.inicio, atual.inicio + atual.duracao).replace('–', ' – ')}` : 'Bloquear'}
        </button>
      }
    >
      <div className="text-body-sm font-medium text-ink-2">Quando</div>
      {opcoes.length === 0 ? (
        <p className="mt-2 rounded-tile bg-tile-2 p-3 text-body text-ink-2">{balcao ? 'Não há horário livre hoje para bloquear.' : 'Não foi possível ver seus horários livres. Feche e tente de novo.'}</p>
      ) : (
        <div role="radiogroup" aria-label="Quando" className="mt-2 grid grid-cols-3 gap-2">
          {opcoes.map((o) => {
            const ativa = o.id === atual?.id
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={ativa}
                onClick={() => setEscolhida(o.id)}
                className={cn('min-h-12 rounded-card px-2 text-center text-body-sm font-medium shadow-lift ring-1 ring-inset', ativa ? 'bg-purple-50 text-purple-d ring-2 ring-purple font-semibold' : 'bg-tile text-ink ring-ink/7', focusRing)}
              >
                {o.titulo}
              </button>
            )
          })}
        </div>
      )}
      <div className="mt-5 mb-2 text-body-sm font-medium text-ink-2">Motivo</div>
      <Segmented<Motivo> label="Motivo" value={motivo} onChange={setMotivo} options={[{ id: 'Almoço', label: 'Almoço' }, { id: 'Pessoal', label: 'Pessoal' }, { id: 'Curso', label: 'Curso' }]} />
      {recusa ? (
        <p role="alert" className="mt-4 rounded-tile bg-red-50 p-3 text-body-sm text-red">
          {explicarRecusa(recusa, 'bloquear')}
        </p>
      ) : null}
    </Sheet3>
  )
}
