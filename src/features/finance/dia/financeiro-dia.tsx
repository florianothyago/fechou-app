'use client'

import * as React from 'react'
import { BanknoteIcon, ClockIcon, LockIcon, ReceiptTextIcon, SendIcon, TriangleAlertIcon, WalletIcon } from 'lucide-react'

import { Money, ReadStateView, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import {
  FORMAS,
  FORMA_ROTULO,
  centavos,
  esperadoDe,
  origemDaDespesa,
  recebidoDoDia,
  type Despesa,
  type FinanceiroDia,
} from './caixa-contract'
import { PainelFecharCaixa } from './painel-fechar-caixa'
import { CirculoIcone, Faixa, IconeForma, diaHoraNoFuso, horaNoFuso } from './pecas'
import { useCaixaDoDia, useDespesasDoMes } from './use-caixa'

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

function DespesasDoDia({ salaoId, data }: { salaoId: string; data: string }) {
  const { consulta, estado } = useDespesasDoMes(salaoId, data.slice(0, 7))
  return (
    <Tile className="py-3">
      <b className="block pb-1.5 text-[14px] font-semibold text-ink">Despesas do dia</b>
      <ReadStateView<Despesa[]>
        state={estado}
        rows={2}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar as despesas"
        isEmpty={(itens) => !itens.some((d) => d.pagaEm === data)}
        empty={{ title: 'Nenhuma despesa hoje', description: 'Gasto pago com o dinheiro da gaveta entra na conferência do caixa.' }}
      >
        {(itens) => (
          <ul className="divide-y divide-ink/8">
            {itens
              .filter((d) => d.pagaEm === data)
              .map((d) => (
                <li key={d.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[13.5px] font-medium text-ink">{d.descricao}</b>
                    <span className="text-[12px] text-ink-3">
                      {origemDaDespesa(d.origem)} · {d.tipo === 'fixa' ? 'fixa' : 'variável'}
                    </span>
                  </div>
                  <span className="text-[14px] font-semibold text-ink tabular-nums">− {formatBRL(d.valor)}</span>
                </li>
              ))}
          </ul>
        )}
      </ReadStateView>
    </Tile>
  )
}

function ComandasAbertas({ dia }: { dia: FinanceiroDia }) {
  if (dia.comandasAbertas.length === 0) return null
  return (
    <Tile className="py-3">
      <b className="block pb-1.5 text-[14px] font-semibold text-ink">Sem fechamento</b>
      <ul className="divide-y divide-ink/8">
        {dia.comandasAbertas.map((c) => (
          <li key={c.agendamentoId} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <b className="block truncate text-[13.5px] font-medium text-ink">{c.cliente.nome}</b>
              <span className="text-[12px] text-ink-3">{c.profissional.nome} · previsto {formatBRL(c.valorPrevisto)}</span>
            </div>
            <span className="rounded-full bg-coral-50 px-2.5 py-1 text-[11.5px] font-semibold text-coral-d">Sem fechamento</span>
          </li>
        ))}
      </ul>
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
  const recebido = recebidoDoDia(dia)
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi destaque icone={<WalletIcon aria-hidden="true" />} valor={recebido.valor} rotulo={`Recebido hoje · ${plural(recebido.quantidade, 'comanda', 'comandas')}`} />
        <Kpi icone={<BanknoteIcon aria-hidden="true" />} valor={esperadoDe(dia, 'dinheiro')} rotulo="Dinheiro esperado na gaveta" />
        <Kpi icone={<ReceiptTextIcon aria-hidden="true" />} valor={dia.despesasGaveta} rotulo="Despesas pagas com a gaveta" />
        <Kpi icone={<SendIcon aria-hidden="true" />} valor={dia.repasses} rotulo="Repasses pagos hoje · Pix, fora da gaveta" />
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
        <TabelaPorForma dia={dia} />
        <div className="space-y-3">
          <ComandasAbertas dia={dia} />
          <DespesasDoDia salaoId={salaoId} data={dia.data} />
        </div>
      </div>

      {fechando && !dia.fechado ? (
        <PainelFecharCaixa dia={dia} dataExtensa={dataExtensa} scope={scope} open onOpenChange={setFechando} />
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
