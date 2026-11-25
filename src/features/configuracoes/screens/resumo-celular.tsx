'use client'

import type { ReactNode } from 'react'
import { CalendarIcon, ClockIcon, CoinsIcon, EyeIcon, HomeIcon, LayersIcon, LinkIcon, UsersIcon } from 'lucide-react'

import { ReadStateView, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { ReadState } from '@/features/shared/feedback/read-state'
import { cn } from '@/lib/utils'
import type {
  ConfigAgendaOnline,
  ConfigDinheiro,
  ConfigHorarios,
  ConfigProfissional,
  ConfigSalao,
} from '../api/configuracoes-client'
import { resumoHorario } from '../model/format'
import { useEquipe, useSecao } from '../hooks/use-configuracoes'
import { juntarLeituras } from '../model/juntar-leituras'
import { BotaoCopiarLink, linkDoSalao } from './secao-salao'

interface Resumo {
  salao: ConfigSalao
  horarios: ConfigHorarios
  agenda: ConfigAgendaOnline
  dinheiro: ConfigDinheiro
  equipe: ConfigProfissional[]
}

function Linha({ icone, titulo, apoio }: { icone: ReactNode; titulo: string; apoio: string }) {
  return (
    <div className="flex items-center gap-3.5 border-b border-hair py-3 last:border-b-0">
      <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full bg-ink/6 text-ink-2 [&_svg]:size-[17px]">
        {icone}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block text-body-lg font-semibold text-ink">{titulo}</b>
        <span className="block text-label text-ink-3">{apoio}</span>
      </div>
    </div>
  )
}

function Titulo({ children }: { children: ReactNode }) {
  return <h2 className="mx-0.5 mt-6 mb-3 text-title font-medium tracking-[-0.015em] text-ink">{children}</h2>
}

/**
 * Celular: só o resumo, de leitura, com o aviso de que os ajustes completos ficam no computador (`BR-AUT-008`).
 * Nenhum formulário aqui: a gestora ajusta no computador e a tela do celular nunca grava configuração.
 */
export function ResumoCelular() {
  const salao = useSecao('salao')
  const horarios = useSecao('horarios')
  const agenda = useSecao('agenda-online')
  const dinheiro = useSecao('dinheiro')
  const equipe = useEquipe()

  const par1 = juntarLeituras(salao.estado, horarios.estado)
  const par2 = juntarLeituras(agenda.estado, dinheiro.estado)
  const par3 = juntarLeituras(par1, par2)
  const estado: ReadState<Resumo> = mapear(juntarLeituras(par3, equipe.estado))

  return (
    <main data-slot="cfg-resumo-celular" className="px-4 pt-4 pb-32">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink">Configurações</h1>
      <p className="text-body-sm text-ink-3">Resumo do salão</p>

      <div role="note" className="mt-3 flex items-center gap-3 rounded-[22px] bg-tile/80 px-3.5 py-3 shadow-soft ring-1 ring-inset ring-ink/7">
        <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full bg-amber-50 text-amber-ink">
          <LayersIcon className="size-[17px]" />
        </span>
        <div>
          <b className="block text-body-lg font-semibold text-ink">Ajustes completos no computador</b>
          <span className="text-label text-ink-2">Horários, regras, equipe, acessos e mensagens automáticas.</span>
        </div>
      </div>

      <div className="mt-4">
        <ReadStateView
          state={estado}
          onRetry={() => {
            void salao.consulta.refetch()
            void horarios.consulta.refetch()
            void agenda.consulta.refetch()
            void dinheiro.consulta.refetch()
            void equipe.consulta.refetch()
          }}
          rows={5}
          errorTitle="Não foi possível carregar o resumo"
        >
          {(r) => (
            <>
              <section className="glass-accent rounded-tile p-[18px] text-white" aria-label="Link de reserva do salão">
                <div className="flex items-center justify-between">
                  <span className="text-body-sm font-medium text-white/90">Link de reserva do salão</span>
                  <LinkIcon className="size-[18px] text-white/80" aria-hidden="true" />
                </div>
                <div className="mt-3 text-title font-semibold break-all text-white">{linkDoSalao(r.salao.slug)}</div>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  <BotaoCopiarLink
                    slug={r.salao.slug}
                    className="min-h-10 bg-white/20 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.3)] backdrop-blur-md hover:bg-white/30"
                  />
                  <a
                    href={`/${r.salao.slug}/agendar`}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      'inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/20 px-4 text-body-sm font-semibold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.3)] backdrop-blur-md hover:bg-white/30',
                      focusRing,
                    )}
                  >
                    <EyeIcon className="size-3.5" aria-hidden="true" />
                    Ver como cliente
                  </a>
                </div>
              </section>

              <Titulo>Salão</Titulo>
              <Tile variant="solid" className="px-[18px] py-1">
                <Linha icone={<HomeIcon />} titulo="Dados do salão" apoio={`${r.salao.nome} · /${r.salao.slug}`} />
                <Linha icone={<ClockIcon />} titulo="Horário de funcionamento" apoio={resumoHorario(r.horarios.horarios)} />
                <Linha icone={<CalendarIcon />} titulo="Agenda aberta para clientes" apoio={`Até ${r.agenda.janelaReservaDias} dias à frente`} />
                <Linha
                  icone={<UsersIcon />}
                  titulo="Equipe"
                  apoio={r.equipe.length === 1 ? '1 profissional' : `${r.equipe.length} profissionais`}
                />
              </Tile>

              <Titulo>Dinheiro</Titulo>
              <Tile variant="solid" className="px-[18px] py-1">
                <Linha icone={<CoinsIcon />} titulo="Troco inicial do caixa" apoio={formatBRL(r.dinheiro.trocoInicialCentavos / 100)} />
              </Tile>
            </>
          )}
        </ReadStateView>
      </div>
    </main>
  )
}

/** Desmonta o par aninhado de `juntarLeituras` no formato da tela. */
function mapear(
  e: ReadState<readonly [readonly [readonly [ConfigSalao, ConfigHorarios], readonly [ConfigAgendaOnline, ConfigDinheiro]], ConfigProfissional[]]>,
): ReadState<Resumo> {
  if (!('value' in e)) return e
  const [[[salao, horarios], [agenda, dinheiro]], equipe] = e.value
  const value: Resumo = { salao, horarios, agenda, dinheiro, equipe }
  if (e.status === 'stale') return { status: 'stale', value, updatedAt: e.updatedAt, error: e.error }
  return { status: e.status, value, updatedAt: e.updatedAt }
}
