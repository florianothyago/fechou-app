'use client'

import * as React from 'react'
import { BanknoteIcon, ClockIcon, LockIcon, PlusIcon, ReceiptTextIcon, SparklesIcon, TriangleAlertIcon, WalletIcon } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'

import { Money, ReadStateView, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { ClosingFlow } from '@/features/closing/closing-flow'
import type { ClosingAppointment } from '@/features/closing/closing-contract'
import { qk } from '@/features/shared/query'
import { PainelLancarDespesa } from '../despesas/aba-despesas'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import {
  FORMAS,
  FORMA_ROTULO,
  centavos,
  esperadoDe,
  origemDaDespesa,
  recebidoDoDia,
  type FinanceiroDia,
} from './caixa-contract'
import { PainelFecharCaixa } from './painel-fechar-caixa'
import { CirculoIcone, Faixa, IconeForma, diaHoraNoFuso, horaNoFuso } from './pecas'
import { useCaixaDoDia } from './use-caixa'

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

function Kpi({ icone, valor, rotulo, destaque = false }: { icone: React.ReactNode; valor: number; rotulo: string; destaque?: boolean }) {
  return (
    <div
      className={cn(
        'flex min-h-[120px] flex-col rounded-tile p-4',
        destaque ? 'glass-accent text-white' : 'bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7',
      )}
    >
      <CirculoIcone claro={destaque}>{icone}</CirculoIcone>
      <div className={cn('mt-auto pt-2.5 text-[28px] leading-none', destaque ? 'text-white' : 'text-ink')}>
        <Money value={valor} />
      </div>
      <div className={cn('mt-1.5 text-[13px]', destaque ? 'text-white/90' : 'text-ink-2')}>{rotulo}</div>
    </div>
  )
}

/** Faixa do caixa: aberto (com "Fechar o caixa") ou fechado, com hora, autora e diferença registradas. */
function FaixaDoCaixa({ dia, timeZone, onFechar }: { dia: FinanceiroDia; timeZone: string | null; onFechar: () => void }) {
  const f = dia.fechamento
  if (dia.fechado && f) {
    const dif = f.formas.reduce((t, x) => t + centavos(x.diferenca), 0) / 100
    const motivo = f.formas.find((x) => x.motivo)?.motivo ?? null
    return (
      <Faixa
        icone={dif ? <TriangleAlertIcon aria-hidden="true" /> : <LockIcon aria-hidden="true" />}
        tom={dif ? 'alerta' : 'ok'}
        titulo={`Caixa de hoje fechado às ${horaNoFuso(f.fechadoEm, timeZone)} por ${f.fechadoPor.nome}${
          dif ? ` · ${dif < 0 ? 'faltaram' : 'sobraram'} ${formatBRL(Math.abs(dif))}` : ' · tudo conferido'
        }`}
      >
        {motivo ? `Motivo: ${motivo}. ` : null}O registro não muda mais; correção vira ajuste.
      </Faixa>
    )
  }
  return (
    <Faixa
      icone={<BanknoteIcon aria-hidden="true" />}
      tom="roxo"
      titulo="Caixa de hoje aberto"
      acao={
        <button
          type="button"
          onClick={onFechar}
          className={cn('inline-flex min-h-10 shrink-0 items-center rounded-full bg-action px-4 text-[13.5px] font-semibold text-white hover:bg-action-h', focusRing)}
        >
          Fechar o caixa
        </button>
      }
    >
      No fim do dia, confira cada forma de pagamento e feche.
    </Faixa>
  )
}

/**
 * Tabela por forma: o que entrou, quantas comandas e o esperado no caixa; depois de fechado, também o que foi
 * informado e a diferença registrada (somente leitura).
 */
function TabelaPorForma({ dia }: { dia: FinanceiroDia }) {
  const fechadas = dia.fechamento?.formas ?? null
  return (
    <Tile className="p-0">
      <table className="w-full text-[13.5px]">
        <caption className="sr-only">Entradas do dia por forma de pagamento</caption>
        <thead>
          <tr className="text-left text-[11px] font-semibold tracking-[.06em] text-ink-3 uppercase">
            <th scope="col" className="px-4 py-3">Forma</th>
            <th scope="col" className="px-3 py-3 text-right">Comandas</th>
            <th scope="col" className="px-3 py-3 text-right">Recebido</th>
            <th scope="col" className="px-3 py-3 text-right">Esperado no caixa</th>
            {fechadas ? (
              <>
                <th scope="col" className="px-3 py-3 text-right">Informado</th>
                <th scope="col" className="px-4 py-3 text-right">Diferença</th>
              </>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {FORMAS.map((forma) => {
            const entrada = dia.entradas.find((e) => e.forma === forma)
            const conferida = fechadas?.find((x) => x.forma === forma) ?? null
            return (
              <tr key={forma} className="border-t border-ink/8">
                <th scope="row" className="px-4 py-3.5 text-left font-semibold text-ink">
                  <span className="inline-flex items-center gap-2 [&_svg]:size-[15px] [&_svg]:text-ink-2">
                    <IconeForma forma={forma} />
                    {FORMA_ROTULO[forma]}
                  </span>
                  {forma === 'dinheiro' ? (
                    <span className="block text-[12px] font-normal text-ink-3">troco inicial {formatBRL(dia.trocoInicial)}</span>
                  ) : null}
                </th>
                <td className="px-3 py-3.5 text-right text-ink-2 tabular-nums">{entrada?.quantidade ?? 0}</td>
                <td className="px-3 py-3.5 text-right text-ink tabular-nums">{formatBRL(entrada?.valor ?? 0)}</td>
                <td className="px-3 py-3.5 text-right text-ink tabular-nums">{formatBRL(esperadoDe(dia, forma))}</td>
                {fechadas ? (
                  <>
                    <td className="px-3 py-3.5 text-right text-ink tabular-nums">{conferida ? formatBRL(conferida.informado) : '—'}</td>
                    <td
                      className={cn(
                        'px-4 py-3.5 text-right font-semibold tabular-nums',
                        conferida && conferida.diferenca !== 0 ? 'text-coral-d' : 'text-green',
                      )}
                    >
                      {!conferida ? '—' : conferida.diferenca === 0 ? 'confere' : formatBRL(conferida.diferenca)}
                    </td>
                  </>
                ) : null}
              </tr>
            )
          })}
        </tbody>
      </table>
    </Tile>
  )
}

type ComandaAberta = FinanceiroDia['comandasAbertas'][number]

/**
 * Comandas do dia (lab `desk-25`): Hora · Cliente · Profissional · Forma · Valor · Gorjeta, vindas dos pagamentos do
 * servidor, mais as comandas sem fechamento com "Fechar agora".
 */
function TabelaComandas({
  dia,
  timeZone,
  onFecharAgora,
}: {
  dia: FinanceiroDia
  timeZone: string | null
  onFecharAgora: (c: ComandaAberta) => void
}) {
  const pagamentos = [...(dia.pagamentos ?? [])].sort((a, b) => a.ocorridoEm.localeCompare(b.ocorridoEm))
  return (
    <Tile className="p-0">
      <table className="w-full text-[13.5px]">
        <caption className="sr-only">Comandas do dia</caption>
        <thead>
          <tr className="text-left text-[11px] font-semibold tracking-[.06em] text-ink-3 uppercase">
            <th scope="col" className="px-4 py-3">Hora</th>
            <th scope="col" className="px-3 py-3">Cliente</th>
            <th scope="col" className="px-3 py-3">Profissional</th>
            <th scope="col" className="px-3 py-3">Forma</th>
            <th scope="col" className="px-3 py-3 text-right">Valor</th>
            <th scope="col" className="px-4 py-3 text-right">Gorjeta</th>
          </tr>
        </thead>
        <tbody>
          {pagamentos.map((p) => (
            <tr key={p.pagamentoId} className="border-t border-ink/8">
              <td className="px-4 py-3 text-ink-2 tabular-nums">{horaNoFuso(p.ocorridoEm, timeZone)}</td>
              <td className="px-3 py-3">
                <b className="block font-semibold text-ink">{p.cliente.nome}</b>
                <span className="text-[12px] text-ink-3">{p.servico.nome}</span>
              </td>
              <td className="px-3 py-3 text-ink-2">{p.profissional.nome.split(' ')[0]}</td>
              <td className="px-3 py-3 text-ink-2">{FORMA_ROTULO[p.forma]}</td>
              <td className="px-3 py-3 text-right text-ink tabular-nums">{formatBRL(p.valor)}</td>
              <td className="px-4 py-3 text-right text-ink-2 tabular-nums">{p.gorjeta > 0 ? formatBRL(p.gorjeta) : '—'}</td>
            </tr>
          ))}
          {dia.comandasAbertas.map((c) => (
            <tr key={c.agendamentoId} className="border-t border-ink/8 bg-coral-50/40">
              <td className="px-4 py-3 text-ink-2 tabular-nums">{c.horario ? c.horario.slice(11, 16) : '—'}</td>
              <td className="px-3 py-3">
                <b className="block font-semibold text-ink">{c.cliente.nome}</b>
                {c.servico ? <span className="text-[12px] text-ink-3">{c.servico.nome}</span> : null}
              </td>
              <td className="px-3 py-3 text-ink-2">{c.profissional.nome.split(' ')[0]}</td>
              <td colSpan={3} className="px-4 py-3 text-right">
                <span className="mr-2 rounded-full bg-coral-50 px-2.5 py-1 text-[11.5px] font-semibold text-coral-d">Sem fechamento</span>
                {c.servico && !dia.fechado ? (
                  <button
                    type="button"
                    onClick={() => onFecharAgora(c)}
                    className={cn('inline-flex min-h-8 items-center rounded-full bg-tile-2 px-3 text-[12.5px] font-semibold text-ink', focusRing)}
                  >
                    Fechar agora
                  </button>
                ) : null}
              </td>
            </tr>
          ))}
          {pagamentos.length === 0 && dia.comandasAbertas.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-[13px] text-ink-3">Nenhuma comanda hoje ainda.</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </Tile>
  )
}

/** "Por forma de pagamento": barra proporcional ao recebido do dia. */
function PorForma({ dia }: { dia: FinanceiroDia }) {
  const total = recebidoDoDia(dia).valor
  return (
    <Tile className="py-3.5">
      <div className="mb-2.5 text-[13px] font-medium text-ink-2">Por forma de pagamento</div>
      <ul className="space-y-2.5">
        {FORMAS.map((forma) => {
          const valor = dia.entradas.find((e) => e.forma === forma)?.valor ?? 0
          return (
            <li key={forma} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-[13.5px] [&_svg]:size-[15px] [&_svg]:text-ink-2">
              <span className="inline-flex items-center gap-2 text-ink">
                <IconeForma forma={forma} />
                {FORMA_ROTULO[forma]}
              </span>
              <b className="font-semibold text-ink tabular-nums">{formatBRL(valor)}</b>
              <i className="col-span-2 block h-1.5 overflow-hidden rounded-full bg-ink/6" aria-hidden="true">
                <em className="block h-full rounded-full bg-purple not-italic" style={{ width: `${total > 0 ? Math.min(100, (valor / total) * 100) : 0}%` }} />
              </i>
            </li>
          )
        })}
      </ul>
    </Tile>
  )
}

function DespesasDoDia({ dia, onLancar }: { dia: FinanceiroDia; onLancar: () => void }) {
  const itens = dia.despesasDia ?? []
  return (
    <Tile className="py-3">
      <div className="flex items-center gap-2 pb-1.5">
        <b className="flex-1 text-[14px] font-semibold text-ink">Despesas do dia</b>
        {!dia.fechado ? (
          <button
            type="button"
            onClick={onLancar}
            className={cn('inline-flex min-h-8 items-center gap-1 rounded-full bg-tile-2 px-3 text-[12.5px] font-semibold text-ink [&_svg]:size-3.5', focusRing)}
          >
            <PlusIcon aria-hidden="true" />
            Lançar
          </button>
        ) : null}
      </div>
      {itens.length === 0 ? (
        <p className="py-2 text-[12.5px] text-ink-3">Nenhuma despesa hoje. Gasto pago com o dinheiro da gaveta entra na conferência do caixa.</p>
      ) : (
        <ul className="divide-y divide-ink/8">
          {itens.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[13.5px] font-medium text-ink">{d.descricao}</b>
                <span className="text-[12px] text-ink-3">{origemDaDespesa(d.origem)}</span>
              </div>
              <span className="text-[14px] font-semibold text-ink tabular-nums">− {formatBRL(d.valor)}</span>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  )
}

/** Conteúdo da aba Dia (lab `desk-25`), já com o caixa carregado. */
export function DiaConteudo({
  dia,
  salaoId,
  timeZone,
  dataExtensa,
  scope,
}: {
  dia: FinanceiroDia
  salaoId: string
  timeZone: string | null
  dataExtensa: string
  scope: CommandScope | null
}) {
  const [fechando, setFechando] = React.useState(false)
  const [lancando, setLancando] = React.useState(false)
  const [comanda, setComanda] = React.useState<ClosingAppointment | null>(null)
  const [comandaAberta, setComandaAberta] = React.useState(false)
  const queryClient = useQueryClient()
  const recebido = recebidoDoDia(dia)
  const despesas = dia.despesasDia ? dia.despesasDia.reduce((t, d) => t + centavos(d.valor), 0) / 100 : dia.despesasGaveta

  const abrirComanda = (c: ComandaAberta) => {
    if (!c.servico) return
    setFechando(false)
    setComanda({
      id: c.agendamentoId,
      client: c.cliente.nome,
      service: c.servico.nome,
      serviceId: c.servico.id,
      price: c.valorPrevisto,
      additions: [],
      professional: c.profissional,
    })
    setComandaAberta(true)
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi destaque icone={<WalletIcon aria-hidden="true" />} valor={recebido.valor} rotulo={`Recebido hoje · ${plural(recebido.quantidade, 'comanda', 'comandas')}`} />
        <Kpi icone={<BanknoteIcon aria-hidden="true" />} valor={esperadoDe(dia, 'dinheiro')} rotulo="Dinheiro esperado na gaveta" />
        <Kpi icone={<ReceiptTextIcon aria-hidden="true" />} valor={despesas} rotulo="Despesas do dia" />
        <Kpi icone={<SparklesIcon aria-hidden="true" />} valor={dia.gorjetas ?? 0} rotulo="Gorjetas · 100% das profissionais" />
      </div>

      <FaixaDoCaixa dia={dia} timeZone={timeZone} onFechar={() => setFechando(true)} />

      {dia.tardios.map((t) => (
        <Faixa
          key={t.pagamentoId}
          icone={<ClockIcon aria-hidden="true" />}
          tom="alerta"
          titulo={`${FORMA_ROTULO[t.forma]} de ${formatBRL(t.valor)} lançado em ${diaHoraNoFuso(t.ocorridoEm, timeZone)}, depois do fechamento anterior`}
        >
          Entrou identificado neste caixa; o caixa anterior continua como foi fechado.
        </Faixa>
      ))}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          {dia.pagamentos || dia.comandasAbertas.length > 0 ? (
            <TabelaComandas dia={dia} timeZone={timeZone} onFecharAgora={abrirComanda} />
          ) : null}
          {dia.fechamento || !dia.pagamentos ? <TabelaPorForma dia={dia} /> : null}
        </div>
        <div className="space-y-3">
          <PorForma dia={dia} />
          <DespesasDoDia dia={dia} onLancar={() => setLancando(true)} />
          {dia.repasses > 0 ? (
            <Tile className="py-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <b className="block text-[14px] font-semibold text-ink">Repasse pago hoje</b>
                  <span className="text-[12px] text-ink-3">Pix · não sai da gaveta</span>
                </div>
                <span className="text-[14px] font-semibold text-ink tabular-nums">{formatBRL(dia.repasses)}</span>
              </div>
            </Tile>
          ) : null}
        </div>
      </div>

      {fechando && !dia.fechado ? (
        <PainelFecharCaixa
          dia={dia}
          dataExtensa={dataExtensa}
          scope={scope}
          open
          onOpenChange={setFechando}
          onFecharComanda={(id) => {
            const c = dia.comandasAbertas.find((x) => x.agendamentoId === id)
            if (c) abrirComanda(c)
          }}
        />
      ) : null}
      {lancando ? <PainelLancarDespesa scope={scope} hoje={dia.data} recorrente={false} onFechar={() => setLancando(false)} /> : null}
      {comanda ? (
        <ClosingFlow
          key={comanda.id}
          layout="panel"
          appointment={comanda}
          actor={{ role: 'gestor' }}
          scope={scope}
          open={comandaAberta}
          onOpenChange={setComandaAberta}
          loadAssignmentOptions
          onConfirmed={async () => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: qk.financeiro.todas(salaoId) }),
              queryClient.invalidateQueries({ queryKey: qk.inicio.todas(salaoId) }),
              queryClient.invalidateQueries({ queryKey: qk.agenda.todas(salaoId) }),
            ])
          }}
        />
      ) : null}
    </div>
  )
}

/** Aba Dia: lê o caixa do dia do salão e mostra carregando, erro (nunca R$ 0,00) ou o conteúdo. */
export function FinanceiroDiaAba({
  salaoId,
  data,
  timeZone,
  dataExtensa,
  scope,
}: {
  salaoId: string
  data: string
  timeZone: string | null
  dataExtensa: string
  scope: CommandScope | null
}) {
  const { consulta, estado } = useCaixaDoDia(salaoId, data)
  const legado = estado.status === 'error' && consulta.error && 'kind' in consulta.error && consulta.error.kind === 'conflict'
  return (
    <ReadStateView<FinanceiroDia>
      state={estado}
      rows={5}
      onRetry={legado ? undefined : () => void consulta.refetch()}
      errorTitle={legado ? 'Caixa fechado no sistema anterior' : 'Não foi possível carregar o caixa'}
      errorDescription={
        legado
          ? 'Este dia foi fechado antes da conferência por forma. O registro original continua guardado.'
          : 'Nada foi apagado. Confira a internet e tente de novo.'
      }
    >
      {(dia) => <DiaConteudo dia={dia} salaoId={salaoId} timeZone={timeZone} dataExtensa={dataExtensa} scope={scope} />}
    </ReadStateView>
  )
}
