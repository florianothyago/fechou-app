'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ReadStateView, toastUndo } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import type { CommandPayload } from '@/features/shared/commands/command-intent'
import { STALE_TIME_CADASTRO_MS, qk, toReadState } from '@/features/shared/query'
import { useShellMe } from '@/features/shell/shell-session'
import { cn } from '@/lib/utils'
import {
  carregarEscala,
  ConfigApiError,
  salvarEscala,
  type ConfigEscala,
  type ConfigEscalaDia,
  type ConfigHorarioDia,
  type ConfigProfissional,
} from '../clients/configuracoes-client'
import { DIAS_CURTOS, DIAS_SEMANA } from '../format'
import { useEquipe, useSalaoId, useSecao } from '../use-configuracoes'
import { CabecalhoDaSecao, Cartao, EmBreve, Linha } from './pecas'
import { juntarLeituras } from './juntar-leituras'

/** `540` → `09`; `570` → `09:30` (como o lab: `09–18`). */
function horaCurta(min: number): string {
  const h = String(Math.floor(min / 60)).padStart(2, '0')
  return min % 60 ? `${h}:${String(min % 60).padStart(2, '0')}` : h
}

type Celula = { trabalha: true; abreMin: number; fechaMin: number } | { trabalha: false; salaoFechado: boolean }

/**
 * O que vale num dia, com a mesma regra da agenda (`expedienteProfissional`):
 * escala vazia segue o salão; com escala, dia ausente ou sem hora é folga.
 */
export function celulaDoDia(escala: readonly ConfigEscalaDia[], salao: ConfigHorarioDia | undefined): Celula {
  const salaoAberto = salao && salao.abreMin !== null && salao.fechaMin !== null ? salao : null
  if (!salaoAberto) return { trabalha: false, salaoFechado: true }
  if (escala.length === 0) return { trabalha: true, abreMin: salaoAberto.abreMin!, fechaMin: salaoAberto.fechaMin! }
  const dia = escala.find((d) => d.diaSemana === salaoAberto.diaSemana)
  if (!dia || dia.abreMin === null || dia.fechaMin === null) return { trabalha: false, salaoFechado: false }
  return { trabalha: true, abreMin: dia.abreMin, fechaMin: dia.fechaMin }
}

/**
 * Troca um dia entre trabalho e folga. A primeira troca de quem "segue o salão" grava a semana inteira
 * (todos os dias abertos com o horário do salão), para a folga valer só naquele dia.
 */
export function alternarDia(escala: readonly ConfigEscalaDia[], horarios: readonly ConfigHorarioDia[], diaSemana: number): ConfigEscalaDia[] {
  const abertos = horarios.filter((h) => h.abreMin !== null && h.fechaMin !== null)
  const base: ConfigEscalaDia[] =
    escala.length > 0 ? escala.map((d) => ({ ...d })) : abertos.map((h) => ({ diaSemana: h.diaSemana, abreMin: h.abreMin, fechaMin: h.fechaMin }))
  const salao = abertos.find((h) => h.diaSemana === diaSemana)
  const atual = base.find((d) => d.diaSemana === diaSemana)
  const trabalha = atual && atual.abreMin !== null && atual.fechaMin !== null
  const novo: ConfigEscalaDia = trabalha
    ? { diaSemana, abreMin: null, fechaMin: null }
    : { diaSemana, abreMin: salao?.abreMin ?? null, fechaMin: salao?.fechaMin ?? null }
  return [...base.filter((d) => d.diaSemana !== diaSemana), novo].sort((a, b) => a.diaSemana - b.diaSemana)
}

const CAMPOS = ['dias'] as const

function useEscala(profissionalId: string) {
  const salaoId = useSalaoId()
  const consulta = useQuery({
    queryKey: qk.configuracoes.escala(salaoId, profissionalId),
    queryFn: ({ signal }) => carregarEscala(profissionalId, signal),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_CADASTRO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/** Grava a escala de uma profissional pela base de comandos, com Desfazer (outro `PUT` com a escala anterior). */
function useSalvarEscala(profissional: ConfigProfissional) {
  const { data: me } = useShellMe()
  const queryClient = useQueryClient()
  const salaoId = me?.salonId ?? ''
  const scope = me ? { salonId: me.salonId, userId: me.id } : null
  const modo = React.useRef<{ desfazendo: boolean; anterior: ConfigEscalaDia[] }>({ desfazendo: false, anterior: [] })
  const executarRef = React.useRef<(payload: CommandPayload) => Promise<void>>(async () => {})
  const primeiro = profissional.nome.split(' ')[0]

  const comando = useCommandController<ConfigEscala>({
    scope,
    lane: `config:escala:${profissional.id}`,
    allowedFields: CAMPOS,
    send: (payload, _chave, signal) => salvarEscala(profissional.id, payload.dias as ConfigEscalaDia[], signal),
    onConfirmed: (recibo) => {
      queryClient.setQueryData(qk.configuracoes.escala(salaoId, profissional.id), recibo)
      void queryClient.invalidateQueries({ queryKey: qk.configuracoes.historico(salaoId) })
      const atual = modo.current
      if (atual.desfazendo) {
        toast(`Escala da ${primeiro}: voltou ao que era`)
        return
      }
      toastUndo(`Escala da ${primeiro} salva`, () => {
        modo.current = { desfazendo: true, anterior: [] }
        void executarRef.current({ dias: atual.anterior as unknown as CommandPayload['dias'] })
      })
    },
  })
  React.useEffect(() => {
    executarRef.current = comando.execute
  }, [comando.execute])

  const erro = comando.error
    ? comando.error instanceof ConfigApiError && comando.error.detalhe
      ? comando.error.detalhe
      : comando.error.message
    : null

  return {
    ocupado: ['prepared', 'sending', 'uncertain'].includes(comando.status),
    incerto: comando.status === 'uncertain',
    erro,
    salvar: (dias: ConfigEscalaDia[], anterior: ConfigEscalaDia[]) => {
      modo.current = { desfazendo: false, anterior }
      void comando.execute({ dias: dias as unknown as CommandPayload['dias'] })
    },
    tentarDeNovo: () => void comando.retry(),
  }
}

function LinhaDaEscala({ profissional, horarios, dias }: { profissional: ConfigProfissional; horarios: readonly ConfigHorarioDia[]; dias: readonly number[] }) {
  const { consulta, estado } = useEscala(profissional.id)
  const salvar = useSalvarEscala(profissional)
  const escala = 'value' in estado ? estado.value.dias : null
  const segueSalao = escala !== null && escala.length === 0

  return (
    <tr>
      <th scope="row" className="pr-2 text-left align-middle">
        <span className="flex items-center gap-2.5">
          <Avatar nome={profissional.nome} tamanho={32} />
          <span className="min-w-0">
            <b className="block truncate text-[14px] font-semibold text-ink">{profissional.nome.split(' ')[0]}</b>
            {segueSalao ? <span className="block text-[11px] font-normal text-ink-2">segue o salão</span> : null}
          </span>
        </span>
      </th>
      {escala === null ? (
        <td colSpan={dias.length}>
          {estado.status === 'error' ? (
            <button type="button" onClick={() => void consulta.refetch()} className={cn('min-h-10 rounded-xl px-3 text-[12.5px] font-semibold text-purple-d', focusRing)}>
              Não carregou · tentar de novo
            </button>
          ) : (
            <span className="block h-10 animate-pulse rounded-xl bg-tile-2 motion-reduce:animate-none" aria-label="Carregando escala" />
          )}
        </td>
      ) : (
        dias.map((diaSemana) => {
          const celula = celulaDoDia(escala, horarios.find((h) => h.diaSemana === diaSemana))
          const rotulo = celula.trabalha ? `${horaCurta(celula.abreMin)}–${horaCurta(celula.fechaMin)}` : 'folga'
          return (
            <td key={diaSemana}>
              <button
                type="button"
                aria-pressed={celula.trabalha}
                aria-label={`${profissional.nome} ${diaSemana === 0 || diaSemana === 6 ? 'no' : 'na'} ${DIAS_SEMANA[diaSemana].toLowerCase()}: ${celula.trabalha ? `trabalha ${rotulo}` : 'folga'}. Trocar`}
                disabled={salvar.ocupado}
                onClick={() => salvar.salvar(alternarDia(escala, horarios, diaSemana), [...escala])}
                className={cn(
                  'grid h-10 w-full min-w-16 place-items-center rounded-xl text-[12.5px] font-semibold tabular-nums transition-colors disabled:opacity-60',
                  celula.trabalha ? 'bg-purple-50 text-purple-d hover:bg-purple-100' : 'bg-tile-2 text-ink-2 hover:bg-ink/10',
                  focusRing,
                )}
              >
                {rotulo}
              </button>
            </td>
          )
        })
      )}
      {salvar.erro ? (
        <td className="pl-2">
          <span role="alert" className="flex items-center gap-2 text-[12px] text-red">
            {salvar.erro}
            {salvar.incerto ? (
              <button type="button" onClick={salvar.tentarDeNovo} className={cn('font-semibold underline', focusRing)}>
                Tentar de novo
              </button>
            ) : null}
          </span>
        </td>
      ) : null}
    </tr>
  )
}

/**
 * Escala da equipe (lab `desk-42`): profissional × dias em que o salão abre; tocar num dia troca entre trabalho e folga.
 * Horário diferente do salão e folgas/férias por data ainda não têm contrato.
 */
export function SecaoEscala() {
  const equipe = useEquipe()
  const horarios = useSecao('horarios')
  const estado = juntarLeituras(equipe.estado, horarios.estado)

  return (
    <>
      <CabecalhoDaSecao
        titulo="Escala da equipe"
        descricao="Onde cada profissional trabalha. Fora disso a agenda online não oferece horário. Toque num dia para trocar entre trabalho e folga."
      />
      <Cartao>
        <ReadStateView
          state={estado}
          onRetry={() => {
            void equipe.consulta.refetch()
            void horarios.consulta.refetch()
          }}
          rows={3}
          errorTitle="Não foi possível carregar a escala"
          isEmpty={([lista]) => lista.length === 0}
          empty={{ title: 'Nenhuma profissional cadastrada' }}
        >
          {([lista, config]) => {
            const abertos = config.horarios.filter((h) => h.abreMin !== null && h.fechaMin !== null).map((h) => h.diaSemana)
            if (abertos.length === 0) {
              return <p className="py-2 text-[13px] text-ink-2">O salão ainda não tem dia aberto. Defina os horários em Horários e feriados.</p>
            }
            // Segunda a domingo, como na agenda.
            const dias = [...abertos].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
            return (
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-1.5 text-[13px]" aria-label="Escala da equipe">
                  <thead>
                    <tr>
                      <th scope="col" className="w-[150px]">
                        <span className="sr-only">Profissional</span>
                      </th>
                      {dias.map((d) => (
                        <th key={d} scope="col" className="text-center text-[11px] font-semibold text-ink-2">
                          {DIAS_CURTOS[d]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((p) => (
                      <LinhaDaEscala key={p.id} profissional={p} horarios={config.horarios} dias={dias} />
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }}
        </ReadStateView>
      </Cartao>
      <Cartao titulo="Folgas e férias" className="mt-3">
        <Linha titulo="Folgas e férias por data" apoio="com aviso para as clientes que já têm horário marcado">
          <EmBreve />
        </Linha>
      </Cartao>
    </>
  )
}
