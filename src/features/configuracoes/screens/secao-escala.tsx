'use client'

import * as React from 'react'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ReadStateView, toastUndo } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Avatar } from '@/components/v3/avatar'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import type { CommandPayload } from '@/features/shared/commands/command-intent'
import { STALE_TIME_CADASTRO_MS, qk, toReadState } from '@/features/shared/query'
import { useShellMe } from '@/features/shell'
import { cn } from '@/lib/utils'
import {
  carregarEscala,
  ConfigApiError,
  salvarEscala,
  type ConfigEscala,
  type ConfigEscalaDia,
  type ConfigHorarioDia,
  type ConfigProfissional,
} from '../api/configuracoes-client'
import { DIAS_CURTOS, DIAS_SEMANA, minutosParaHora } from '../model/format'
import { useEquipe, useSalaoId, useSecao } from '../hooks/use-configuracoes'
import { CabecalhoDaSecao, Cartao, campoClasses } from '../components/pecas'
import { FolgasEFerias } from './folgas-e-ferias'
import { juntarLeituras } from '../model/juntar-leituras'

/** `540` → `09`; `570` → `09:30` (como o lab: `09–18`). */
function horaCurta(min: number): string {
  const h = String(Math.floor(min / 60)).padStart(2, '0')
  return min % 60 ? `${h}:${String(min % 60).padStart(2, '0')}` : h
}

export type Celula =
  | { trabalha: true; abreMin: number; fechaMin: number }
  | { trabalha: false; motivo: 'folga' | 'nao-trabalha' | 'salao-fechado' }

/**
 * O que vale num dia, com a mesma regra da agenda (`expedienteProfissional`): escala vazia segue o salão; com escala,
 * dia sem hora é "folga" e dia que nem aparece é "não trabalha" (lab `desk-42`). Os dois tiram a profissional da agenda.
 */
export function celulaDoDia(escala: readonly ConfigEscalaDia[], salao: ConfigHorarioDia | undefined): Celula {
  const salaoAberto = salao && salao.abreMin !== null && salao.fechaMin !== null ? salao : null
  if (!salaoAberto) return { trabalha: false, motivo: 'salao-fechado' }
  if (escala.length === 0) return { trabalha: true, abreMin: salaoAberto.abreMin!, fechaMin: salaoAberto.fechaMin! }
  const dia = escala.find((d) => d.diaSemana === salaoAberto.diaSemana)
  if (!dia) return { trabalha: false, motivo: 'nao-trabalha' }
  if (dia.abreMin === null || dia.fechaMin === null) return { trabalha: false, motivo: 'folga' }
  return { trabalha: true, abreMin: dia.abreMin, fechaMin: dia.fechaMin }
}

export function rotuloCelula(celula: Celula): string {
  if (celula.trabalha) return `${horaCurta(celula.abreMin)}–${horaCurta(celula.fechaMin)}`
  return celula.motivo === 'folga' ? 'folga' : 'não trabalha'
}

/**
 * Grava um dia com hora própria (`{ abreMin, fechaMin }`) ou folga (`null`). A primeira mudança de quem "segue o salão"
 * grava a semana inteira com o horário do salão, para a mudança valer só naquele dia.
 */
export function definirDia(
  escala: readonly ConfigEscalaDia[],
  horarios: readonly ConfigHorarioDia[],
  diaSemana: number,
  horario: { abreMin: number; fechaMin: number } | null,
): ConfigEscalaDia[] {
  const abertos = horarios.filter((h) => h.abreMin !== null && h.fechaMin !== null)
  const base: ConfigEscalaDia[] =
    escala.length > 0 ? escala.map((d) => ({ ...d })) : abertos.map((h) => ({ diaSemana: h.diaSemana, abreMin: h.abreMin, fechaMin: h.fechaMin }))
  const novo: ConfigEscalaDia = { diaSemana, abreMin: horario?.abreMin ?? null, fechaMin: horario?.fechaMin ?? null }
  return [...base.filter((d) => d.diaSemana !== diaSemana), novo].sort((a, b) => a.diaSemana - b.diaSemana)
}

/** Horários de 30 em 30 minutos dentro do expediente do salão no dia (o servidor recusa fora dele). */
export function opcoesDeHora(salao: ConfigHorarioDia): number[] {
  if (salao.abreMin === null || salao.fechaMin === null) return []
  const opcoes: number[] = []
  for (let m = salao.abreMin; m <= salao.fechaMin; m += 30) opcoes.push(m)
  if (opcoes[opcoes.length - 1] !== salao.fechaMin) opcoes.push(salao.fechaMin)
  return opcoes
}

const DIA_PLURAL = ['aos domingos', 'às segundas', 'às terças', 'às quartas', 'às quintas', 'às sextas', 'aos sábados'] as const

function juntarNomes(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? ''
  return `${nomes.slice(0, -1).join(', da ')} e da ${nomes[nomes.length - 1]}`
}

/**
 * "Efeito na agenda online" (lab `desk-42`): o primeiro dia aberto da semana em que alguém não atende e quem a cliente
 * vê nesse dia. `null` enquanto alguma escala não carregou.
 */
export function efeitoNaAgenda(
  equipe: readonly { nome: string; escala: readonly ConfigEscalaDia[] | null }[],
  horarios: readonly ConfigHorarioDia[],
  dias: readonly number[],
): { titulo: string; texto: string } | null {
  if (equipe.some((p) => p.escala === null)) return null
  for (const diaSemana of dias) {
    const salao = horarios.find((h) => h.diaSemana === diaSemana)
    const celulas = equipe.map((p) => ({ nome: p.nome.split(' ')[0], celula: celulaDoDia(p.escala!, salao) }))
    const fora = celulas.filter((c) => !c.celula.trabalha)
    if (fora.length === 0) continue
    const dentro = celulas.filter((c) => c.celula.trabalha).map((c) => c.nome)
    const quem = fora[0]
    const motivo = !quem.celula.trabalha && quem.celula.motivo === 'folga' ? `ela folga ${DIA_PLURAL[diaSemana]}` : `ela não trabalha ${DIA_PLURAL[diaSemana]}`
    const titulo = fora.length === 1 ? `${DIAS_SEMANA[diaSemana]} com a ${quem.nome}` : `${DIAS_SEMANA[diaSemana]} com ${fora.length} fora`
    const texto = dentro.length
      ? `${fora.length === 1 ? `Sem horário: ${motivo}.` : 'Sem horário para quem não trabalha nesse dia.'} A cliente vê os horários da ${juntarNomes(dentro)}.`
      : 'Ninguém atende nesse dia: a agenda online não oferece horário.'
    return { titulo, texto }
  }
  return { titulo: 'Toda a equipe nos dias abertos', texto: 'A cliente vê os horários de todas as profissionais em todos os dias em que o salão abre.' }
}

const CAMPOS = ['dias'] as const

function useEscala(profissionalId: string) {
  const salaoId = useSalaoId()
  const consulta = useQuery(opcoesEscala(salaoId, profissionalId))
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

const seletorHora = cn(campoClasses, 'h-10 w-full')

/**
 * Célula da escala: mostra `09–18`, `folga` ou `não trabalha` (lab `desk-42`). Tocar abre um editor pequeno com a hora
 * própria do dia (dentro do horário do salão) e o atalho de folga.
 */
function EditorDoDia({
  profissional,
  diaSemana,
  salao,
  escala,
  ocupado,
  onSalvar,
}: {
  profissional: ConfigProfissional
  diaSemana: number
  salao: ConfigHorarioDia | undefined
  escala: readonly ConfigEscalaDia[]
  ocupado: boolean
  onSalvar: (horario: { abreMin: number; fechaMin: number } | null) => void
}) {
  const celula = celulaDoDia(escala, salao)
  const rotulo = rotuloCelula(celula)
  const opcoes = salao ? opcoesDeHora(salao) : []
  const [aberto, setAberto] = React.useState(false)
  const [abre, setAbre] = React.useState<number | null>(null)
  const [fecha, setFecha] = React.useState<number | null>(null)
  const primeiro = profissional.nome.split(' ')[0]
  const nomeDoDia = DIAS_SEMANA[diaSemana].toLowerCase()
  const preposicao = diaSemana === 0 || diaSemana === 6 ? 'no' : 'na'
  const valorAbre = abre ?? (celula.trabalha ? celula.abreMin : opcoes[0])
  const valorFecha = fecha ?? (celula.trabalha ? celula.fechaMin : opcoes[opcoes.length - 1])
  const faixaOk = valorAbre !== undefined && valorFecha !== undefined && valorAbre < valorFecha

  return (
    <Popover
      open={aberto}
      onOpenChange={(v) => {
        setAberto(v)
        setAbre(null)
        setFecha(null)
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${profissional.nome} ${preposicao} ${nomeDoDia}: ${celula.trabalha ? `trabalha ${rotulo}` : rotulo}. Alterar`}
          disabled={ocupado || opcoes.length === 0}
          className={cn(
            'grid h-10 w-full min-w-16 place-items-center rounded-xl px-2 text-label font-semibold whitespace-nowrap tabular-nums transition-colors disabled:opacity-60',
            celula.trabalha ? 'bg-purple-50 text-purple-ink hover:bg-purple-100' : 'bg-tile-2 text-ink-2 hover:bg-ink/10',
            focusRing,
          )}
        >
          {rotulo}
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" className="w-64 rounded-card border-0 bg-white p-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
        <b className="block text-body-lg font-semibold text-ink">
          {primeiro} · {nomeDoDia}
        </b>
        <span className="block text-caption text-ink-3">
          salão: {salao && salao.abreMin !== null && salao.fechaMin !== null ? `${horaCurta(salao.abreMin)}–${horaCurta(salao.fechaMin)}` : 'fechado'}
        </span>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <label className="text-caption text-ink-2">
            Entra
            <select
              aria-label={`Entrada de ${primeiro} ${preposicao} ${nomeDoDia}`}
              value={valorAbre}
              onChange={(e) => setAbre(Number(e.target.value))}
              className={seletorHora}
            >
              {opcoes.slice(0, -1).map((m) => (
                <option key={m} value={m}>
                  {minutosParaHora(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-caption text-ink-2">
            Sai
            <select
              aria-label={`Saída de ${primeiro} ${preposicao} ${nomeDoDia}`}
              value={valorFecha}
              onChange={(e) => setFecha(Number(e.target.value))}
              className={seletorHora}
            >
              {opcoes.slice(1).map((m) => (
                <option key={m} value={m}>
                  {minutosParaHora(m)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!faixaOk ? <p className="mt-1.5 text-caption text-red-ink">A saída precisa ser depois da entrada.</p> : null}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={!celula.trabalha && celula.motivo === 'folga'}
            onClick={() => {
              setAberto(false)
              onSalvar(null)
            }}
            className={cn('min-h-10 flex-1 rounded-full bg-tile-2 px-3 text-body-sm font-semibold text-ink hover:bg-ink/10 disabled:opacity-50', focusRing)}
          >
            Folga
          </button>
          <button
            type="button"
            disabled={!faixaOk}
            onClick={() => {
              setAberto(false)
              onSalvar({ abreMin: valorAbre!, fechaMin: valorFecha! })
            }}
            className={cn('min-h-10 flex-1 rounded-full bg-action px-3 text-body-sm font-semibold text-white hover:bg-action-h disabled:opacity-50', focusRing)}
          >
            Trabalha
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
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
            <b className="block truncate text-body-lg font-semibold text-ink">{profissional.nome.split(' ')[0]}</b>
            {segueSalao ? <span className="block text-micro font-normal text-ink-2">segue o salão</span> : null}
          </span>
        </span>
      </th>
      {escala === null ? (
        <td colSpan={dias.length}>
          {estado.status === 'error' ? (
            <button type="button" onClick={() => void consulta.refetch()} className={cn('min-h-10 rounded-xl px-3 text-label font-semibold text-purple-ink', focusRing)}>
              Não carregou · tentar de novo
            </button>
          ) : (
            <span className="block h-10 animate-pulse rounded-xl bg-tile-2 motion-reduce:animate-none" aria-label="Carregando escala" />
          )}
        </td>
      ) : (
        dias.map((diaSemana) => (
          <td key={diaSemana}>
            <EditorDoDia
              profissional={profissional}
              diaSemana={diaSemana}
              salao={horarios.find((h) => h.diaSemana === diaSemana)}
              escala={escala}
              ocupado={salvar.ocupado}
              onSalvar={(horario) => salvar.salvar(definirDia(escala, horarios, diaSemana, horario), [...escala])}
            />
          </td>
        ))
      )}
      {salvar.erro ? (
        <td className="pl-2">
          <span role="alert" className="flex items-center gap-2 text-meta text-red-ink">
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

function opcoesEscala(salaoId: string, profissionalId: string) {
  return {
    queryKey: qk.configuracoes.escala(salaoId, profissionalId),
    queryFn: ({ signal }: { signal: AbortSignal }) => carregarEscala(profissionalId, signal),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_CADASTRO_MS,
  }
}

/** Dias em que o salão abre, de segunda a domingo como na agenda. */
function diasAbertos(horarios: readonly ConfigHorarioDia[]): number[] {
  return horarios
    .filter((h) => h.abreMin !== null && h.fechaMin !== null)
    .map((h) => h.diaSemana)
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
}

/** Prévia ao lado (lab `desk-42`): o que a cliente deixa de ver na agenda online por causa da escala. */
function EfeitoNaAgenda({ equipe, horarios, dias }: { equipe: readonly ConfigProfissional[]; horarios: readonly ConfigHorarioDia[]; dias: readonly number[] }) {
  const salaoId = useSalaoId()
  const escalas = useQueries({ queries: equipe.map((p) => opcoesEscala(salaoId, p.id)) })
  const efeito = efeitoNaAgenda(
    equipe.map((p, i) => ({ nome: p.nome, escala: escalas[i]?.data?.dias ?? null })),
    horarios,
    dias,
  )
  if (!efeito) return null
  return (
    <aside aria-label="Efeito na agenda online" data-slot="cfg-previa" className="lg:sticky lg:top-4">
      <div className="mb-2 text-label text-ink-2">Efeito na agenda online</div>
      <div className="rounded-[22px] bg-white/80 p-3.5 shadow-soft ring-1 ring-inset ring-ink/7">
        <b className="block text-body font-semibold text-ink">{efeito.titulo}</b>
        <p className="mt-1 text-meta leading-snug text-ink-2">{efeito.texto}</p>
      </div>
    </aside>
  )
}

/**
 * Escala da equipe (lab `desk-42`): profissional × dias em que o salão abre, cada dia com hora própria, folga ou
 * "não trabalha"; ao lado, o efeito na agenda online; embaixo, folgas e férias por data (FID-02).
 */
export function SecaoEscala() {
  const equipe = useEquipe()
  const horarios = useSecao('horarios')
  const estado = juntarLeituras(equipe.estado, horarios.estado)
  const valor = 'value' in estado ? estado.value : null
  const abertos = valor ? diasAbertos(valor[1].horarios) : []

  return (
    <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0">
        <CabecalhoDaSecao
          titulo="Escala da equipe"
          descricao="Onde cada profissional trabalha. Fora disso a agenda online não oferece horário. Toque num dia para mudar o horário ou dar folga."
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
              const dias = diasAbertos(config.horarios)
              if (dias.length === 0) {
                return <p className="py-2 text-body-sm text-ink-2">O salão ainda não tem dia aberto. Defina os horários em Horários e feriados.</p>
              }
              return (
                <div className="overflow-x-auto">
                  <table className="w-full border-separate border-spacing-1.5 text-body-sm" aria-label="Escala da equipe">
                    <thead>
                      <tr>
                        <th scope="col" className="w-[150px]">
                          <span className="sr-only">Profissional</span>
                        </th>
                        {dias.map((d) => (
                          <th key={d} scope="col" className="text-center text-micro font-semibold text-ink-2">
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
        {valor && valor[0].length > 0 ? <FolgasEFerias equipe={valor[0]} /> : null}
      </div>
      {valor && abertos.length > 0 ? <EfeitoNaAgenda equipe={valor[0]} horarios={valor[1].horarios} dias={abertos} /> : null}
    </div>
  )
}
