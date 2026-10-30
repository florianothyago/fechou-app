'use client'

import * as React from 'react'

import { SidePanel } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { horaDe, primeiroNome } from '@/features/inicio/hoje-model'
import { cn } from '@/lib/utils'
import { duracaoCurta, paraMinutos, arredondarParaCima, hm } from './agenda-model'
import type { Balcao } from './agenda-contract'
import type { PedidoDeMarcar, ProfissionalRef } from './painel-marcar'
import { useCatalogoParaMarcar, useSessaoDaAgenda } from './use-agenda-dados'

interface Props {
  open: boolean
  onClose: () => void
  salaoId: string
  profissionais: readonly ProfissionalRef[]
  /** Balcão de HOJE (a chegada sem horário é sempre hoje). */
  balcao: Balcao | null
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
export function PainelChegouSemHorario({ open, onClose, salaoId, profissionais, balcao, agoraMin, onEscolher }: Props) {
  const sessao = useSessaoDaAgenda()
  const catalogo = useCatalogoParaMarcar(salaoId, sessao.data?.slug ?? null, open)
  const servicos = catalogo.consulta.data?.servicos ?? []
  const agora = agoraMin ?? 0

  return (
    <SidePanel open={open} onOpenChange={(a) => !a && onClose()} title="Chegou sem horário" description={agoraMin !== null ? `agora são ${hm(agoraMin)} · quem pode atender` : 'quem pode atender'}>
      <div data-slot="painel-chegou" className="flex flex-col gap-3">
        {!balcao ? (
          <p className="rounded-tile bg-tile p-4 text-[13.5px] text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7">Não foi possível ver os horários livres de hoje. Feche e abra de novo, ou marque pela agenda.</p>
        ) : (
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
                    <b className="block text-[14.5px] font-semibold text-ink">{primeiroNome(p.nome)}</b>
                    <span className="block text-[12px] text-ink-3">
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
                    <span className="mt-2.5 block text-[12px] text-ink-3">nenhum serviço cabe nesse tempo</span>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {cabem.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onEscolher({ profissionalId: p.id, data: balcao.data, hora: hm(faixa.inicio), servicoId: s.id, faixaMin: faixa.fim - faixa.inicio, chegouAgora: true, rotulo: `chegou sem horário · ${primeiroNome(p.nome)} às ${hm(faixa.inicio)}` })}
                          className={cn('rounded-[12px] bg-white px-3 py-1.5 text-[12.5px] font-medium text-ink shadow-sm ring-1 ring-inset ring-ink/7 hover:bg-purple-50 transition', focusRing)}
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
        )}
        <div className="px-1 text-[12px] text-ink-3 leading-relaxed">
          Quem fica livre em até 45 minutos. Só aparecem serviços que cabem antes do próximo atendimento da profissional.
        </div>
      </div>
    </SidePanel>
  )
}
