'use client'

import * as React from 'react'

import { ReadStateView, SidePanel, SkeletonRows } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/components/v3/avatar'
import { horaDe, primeiroNome } from '@/features/shared/formato'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import { duracaoCurta, paraMinutos, arredondarParaCima, hm } from '../model/agenda-model'
import type { Balcao } from '../api/agenda-contract'
import type { PedidoDeMarcar, ProfissionalRef } from './painel-marcar'
import { useCatalogoParaMarcar, useSessaoDaAgenda } from '../hooks/use-agenda-dados'

interface Props {
  open: boolean
  onClose: () => void
  salaoId: string
  profissionais: readonly ProfissionalRef[]
  /** Balcão de HOJE (a chegada sem horário é sempre hoje). */
  balcao: Balcao | null
  /** Os horários de hoje ainda estão chegando. */
  carregandoBalcao?: boolean
  /** Refaz a leitura dos horários de hoje. */
  onTentarDeNovo?: () => void
  agoraMin: number | null
  onEscolher: (pedido: PedidoDeMarcar) => void
}

/** Primeira faixa de cada profissional que ainda não passou, vinda do servidor (`lacunas`). */
function primeiraFaixa(balcao: Balcao, profissionalId: string, agoraMin: number | null) {
  for (const l of balcao.lacunas) {
    if (l.profissional.id !== profissionalId || l.inicio.slice(0, 10) !== balcao.data) continue
    const inicio = arredondarParaCima(paraMinutos(horaDe(l.inicio)))
    const fim = paraMinutos(horaDe(l.fim))
    if (agoraMin !== null && fim <= agoraMin) continue
    if (fim - inicio >= 15) return { inicio, fim }
  }
  return null
}

/**
 * Chegou sem horário (lab `desk-08`): quem pode atender agora ou logo, e que serviços cabem antes do próximo
 * atendimento dela. Escolher um serviço abre Marcar horário já com a profissional, o serviço e a hora.
 */
export function PainelChegouSemHorario({ open, onClose, salaoId, profissionais, balcao, carregandoBalcao, onTentarDeNovo, agoraMin, onEscolher }: Props) {
  const sessao = useSessaoDaAgenda()
  const catalogo = useCatalogoParaMarcar(salaoId, sessao.data?.slug ?? null, open)
  // Sem o catálogo não dá para dizer o que cabe: erro ou espera aparecem, nunca "nenhum serviço cabe".
  const estadoDaSessao = toReadState(sessao)
  const estadoDosServicos = estadoDaSessao.status === 'error' ? estadoDaSessao : catalogo.estado
  const recarregarServicos = () => void (sessao.isError ? sessao.refetch() : catalogo.consulta.refetch())
  const agora = agoraMin ?? 0

  return (
    <SidePanel open={open} onOpenChange={(a) => !a && onClose()} title="Chegou sem horário" description={agoraMin !== null ? `agora são ${hm(agoraMin)} · quem pode atender` : 'quem pode atender'}>
      <div data-slot="painel-chegou" className="flex flex-col gap-3">
        {!balcao && carregandoBalcao ? (
          <SkeletonRows rows={3} />
        ) : !balcao ? (
          <div role="alert" className="rounded-tile bg-tile p-4 text-body text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">
            <p>Não foi possível ver os horários livres de hoje. Tente de novo ou marque pela agenda.</p>
            {onTentarDeNovo ? (
              <button type="button" onClick={onTentarDeNovo} className={cn('mt-2 min-h-11 rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink', focusRing)}>
                Tentar de novo
              </button>
            ) : null}
          </div>
        ) : (
          <ReadStateView state={estadoDosServicos} onRetry={recarregarServicos} errorTitle="Não foi possível carregar os serviços" rows={3} className="flex flex-col gap-3">
            {({ servicos }) =>
              profissionais.map((p) => {
                const faixa = primeiraFaixa(balcao, p.id, agoraMin)
                const livreAgora = !!faixa && faixa.inicio <= arredondarParaCima(agora)
                const cabem = faixa ? servicos.filter((s) => s.duracaoMinutos <= faixa.fim - faixa.inicio) : []
                const espera = faixa && !livreAgora ? faixa.inicio - agora : 0
                return (
                  <section key={p.id} className="rounded-tile bg-white/90 p-4 shadow-lift ring-1 ring-inset ring-ink/7" aria-label={p.nome}>
                    <div className="flex items-center gap-3">
                      <Avatar nome={p.nome} tamanho={40} />
                      <div className="min-w-0 flex-1">
                        <b className="block text-button font-semibold text-ink">{primeiroNome(p.nome)}</b>
                        <span className="block text-meta text-ink-3">
                          {!faixa
                            ? 'sem horário livre hoje'
                            : livreAgora
                              ? `livre agora · até ${hm(faixa.fim)} (${duracaoCurta(faixa.fim - faixa.inicio)})`
                              : `livre às ${hm(faixa.inicio)} · espera de ${duracaoCurta(espera)} · até ${hm(faixa.fim)} (${duracaoCurta(faixa.fim - faixa.inicio)})`}
                        </span>
                      </div>
                    </div>
                    {faixa ? (
                      cabem.length === 0 ? (
                        <span className="mt-2.5 block text-meta text-ink-3">nenhum serviço cabe nesse tempo</span>
                      ) : (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {cabem.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => onEscolher({ profissionalId: p.id, data: balcao.data, hora: hm(faixa.inicio), servicoId: s.id, faixaMin: faixa.fim - faixa.inicio, chegouAgora: true, rotulo: `chegou sem horário · ${primeiroNome(p.nome)} às ${hm(faixa.inicio)}` })}
                              className={cn('rounded-chip bg-white px-3 py-1.5 text-label font-medium text-ink shadow-sm ring-1 ring-inset ring-ink/7 hover:bg-purple-50 transition', focusRing)}
                            >
                              {s.nome} · {duracaoCurta(s.duracaoMinutos)}
                            </button>
                          ))}
                        </div>
                      )
                    ) : null}
                  </section>
                )
              })
            }
          </ReadStateView>
        )}
        <div className="px-1 text-meta text-ink-3 leading-relaxed">
          Quem fica livre em até 45 minutos. Só aparecem serviços que cabem antes do próximo atendimento da profissional.
        </div>
      </div>
    </SidePanel>
  )
}
