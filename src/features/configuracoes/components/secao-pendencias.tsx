'use client'

import type { ReactNode } from 'react'
import { BriefcaseBusinessIcon, CalendarClockIcon, GlobeIcon, PercentIcon, ScissorsIcon, SparklesIcon } from 'lucide-react'

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { ConfigPendencia } from '../clients/configuracoes-client'
import { useProntidao } from '../use-configuracoes'
import { CabecalhoDaSecao, Cartao } from './pecas'
import type { SecaoId } from './secoes'

/** Quantos itens a prontidão do servidor confere hoje (`OnboardingResult.pendencias`). */
const TOTAL_DE_ITENS = 6

interface Descricao {
  icone: ReactNode
  titulo: string
  apoio: string
  /** Seção desta tela, ou rota de Cadastros. */
  ir: { tipo: 'secao'; id: SecaoId } | { tipo: 'rota'; href: string }
}

const ICONE = 'size-4'

function descrever(p: ConfigPendencia): Descricao {
  switch (p.code) {
    case 'TIME_ZONE':
      return {
        icone: <GlobeIcon className={ICONE} aria-hidden="true" />,
        titulo: 'Confirmar o fuso horário do salão',
        apoio: 'sem isso agenda, caixa e mensagens usam a regra antiga de horários',
        ir: { tipo: 'secao', id: 'salao' },
      }
    case 'SCHEDULE':
    case 'BUSINESS_HOURS':
      return {
        icone: <CalendarClockIcon className={ICONE} aria-hidden="true" />,
        titulo: 'Definir o horário de funcionamento por dia',
        apoio: 'a agenda online só abre dentro do horário do salão',
        ir: { tipo: 'secao', id: 'horarios' },
      }
    case 'ACTIVE_PROFESSIONAL':
      return {
        icone: <BriefcaseBusinessIcon className={ICONE} aria-hidden="true" />,
        titulo: 'Cadastrar uma profissional',
        apoio: 'sem profissional ativa não há agenda para marcar',
        ir: { tipo: 'rota', href: '/cadastros' },
      }
    case 'ACTIVE_SERVICE':
      return {
        icone: <ScissorsIcon className={ICONE} aria-hidden="true" />,
        titulo: 'Cadastrar um serviço',
        apoio: 'a cliente escolhe o serviço ao reservar',
        ir: { tipo: 'rota', href: '/cadastros' },
      }
    case 'APPLICABLE_COMMISSION_RULE':
      return {
        icone: <PercentIcon className={ICONE} aria-hidden="true" />,
        titulo: 'Definir a régua de comissão',
        apoio: 'sem régua não dá para calcular o repasse',
        ir: { tipo: 'rota', href: '/cadastros' },
      }
    default:
      return {
        icone: <SparklesIcon className={ICONE} aria-hidden="true" />,
        titulo: 'Ajuste pendente',
        apoio: 'confira Cadastros e Configurações',
        ir: { tipo: 'rota', href: '/cadastros' },
      }
  }
}

const botao = cn('inline-flex min-h-10 items-center rounded-full bg-tile-2 px-4 text-[13px] font-semibold text-ink', focusRing)

export function SecaoPendencias({ onIr }: { onIr: (secao: SecaoId) => void }) {
  const { consulta, estado } = useProntidao()
  return (
    <>
      <CabecalhoDaSecao titulo="O que falta configurar" descricao="O salão já funciona. Estes ajustes deixam tudo mais redondo." />
      <ReadStateView
        state={estado}
        onRetry={() => void consulta.refetch()}
        rows={3}
        errorTitle="Não foi possível conferir o que falta"
      >
        {(prontidao) => {
          const itens = prontidao.pendencias
          const pct = Math.max(0, Math.min(100, Math.round((1 - itens.length / TOTAL_DE_ITENS) * 100)))
          return (
            <Cartao>
              <div className="flex items-center gap-3.5 border-b border-hair pb-2.5">
                <span
                  role="img"
                  aria-label={`${pct}% configurado`}
                  className="relative grid size-[54px] flex-none place-items-center rounded-full"
                  style={{ background: `conic-gradient(var(--purple) ${pct}%, var(--tile-2) 0)` }}
                >
                  <span aria-hidden="true" className="absolute inset-1.5 rounded-full bg-white" />
                  <b aria-hidden="true" className="relative text-[13px] font-semibold">{pct}%</b>
                </span>
                <div>
                  <b className="block text-[15px] font-semibold text-ink">
                    {itens.length === 0 ? 'Tudo configurado' : pct >= 80 ? 'Configuração quase completa' : 'Configuração em andamento'}
                  </b>
                  <span className="text-[11.5px] text-ink-3">
                    {itens.length === 0 ? 'Nenhum item pendente' : `${itens.length} ${itens.length === 1 ? 'item pendente' : 'itens pendentes'}`}
                  </span>
                </div>
              </div>
              {itens.map((p, i) => {
                const d = descrever(p)
                return (
                  <div key={`${p.code}:${p.entityId ?? i}`} className="flex items-center gap-3 border-b border-hair py-2.5 last:border-b-0">
                    <span aria-hidden="true" className="grid size-[34px] flex-none place-items-center rounded-[11px] bg-amber-50 text-amber">
                      {d.icone}
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block text-[13.5px] font-semibold text-ink">{d.titulo}</b>
                      <span className="block text-[11.5px] text-ink-3">{d.apoio}</span>
                    </div>
                    {d.ir.tipo === 'secao' ? (
                      <button type="button" onClick={() => onIr((d.ir as { id: SecaoId }).id)} className={botao} aria-label={`Resolver: ${d.titulo}`}>
                        Resolver
                      </button>
                    ) : (
                      <a href={d.ir.href} className={botao} aria-label={`Resolver: ${d.titulo}`}>
                        Resolver
                      </a>
                    )}
                  </div>
                )
              })}
            </Cartao>
          )
        }}
      </ReadStateView>
    </>
  )
}
