'use client'

import * as React from 'react'
import { BanknoteIcon, ClockIcon, LockIcon, PlusIcon, ReceiptTextIcon, SparklesIcon, TriangleAlertIcon, WalletIcon } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'

import { KpiTile, ReadStateView, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { ClosingFlow, type ClosingAppointment } from '@/features/fechamento'
import { qk } from '@/features/shared/query'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import { PainelLancarDespesa } from '../../despesas/screens/aba-despesas'
import { FORMAS, FORMA_ROTULO, centavos, esperadoDe, origemDaDespesa, recebidoDoDia, type FinanceiroDia } from '../api/caixa-contract'
import { PainelFecharCaixa } from './painel-fechar-caixa'
import { Faixa, IconeForma, diaHoraNoFuso, horaNoFuso } from '../components/pecas'
import { useCaixaDoDia } from '../hooks/use-caixa'

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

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
        <button type="button" onClick={onFechar} className={cn('inline-flex min-h-10 shrink-0 items-center rounded-full bg-action px-4 text-body font-semibold text-white hover:bg-action-h', focusRing)}>
          Fechar o caixa
        </button>
      }
    >
      No fim do dia, confira cada forma de pagamento e feche.
    </Faixa>
  )
}

function TabelaPorForma({ dia }: { dia: FinanceiroDia }) {
  const fechadas = dia.fechamento?.formas ?? null
  return (
    <Tile className="p-0">
      <table className="w-full text-body">
        <caption className="sr-only">Entradas do dia por forma de pagamento</caption>
        <thead>
          <tr className="text-left text-micro font-semibold tracking-wider text-ink-3 uppercase">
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
              <tr key={forma} className="border-t border-hair">
                <th scope="row" className="px-4 py-3.5 text-left font-semibold text-ink">
                  <span className="inline-flex items-center gap-2 [&_svg]:size-4 [&_svg]:text-ink-2">
                    <IconeForma forma={forma} />
                    {FORMA_ROTULO[forma]}
                  </span>
                  {forma === 'dinheiro' ? <span className="block text-meta font-normal text-ink-3">troco inicial {formatBRL(dia.trocoInicial)}</span> : null}
                </th>
                <td className="px-3 py-3.5 text-right text-ink-2 tabular-nums">{entrada?.quantidade ?? 0}</td>
                <td className="px-3 py-3.5 text-right text-ink tabular-nums">{formatBRL(entrada?.valor ?? 0)}</td>
                <td className="px-3 py-3.5 text-right text-ink tabular-nums">{formatBRL(esperadoDe(dia, forma))}</td>
                {fechadas ? (
                  <>
                    <td className="px-3 py-3.5 text-right text-ink tabular-nums">{conferida ? formatBRL(conferida.informado) : '—'}</td>
                    <td className={cn('px-4 py-3.5 text-right font-semibold tabular-nums', conferida && conferida.diferenca !== 0 ? 'text-coral-ink' : 'text-green-ink')}>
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

function TabelaComandas({ dia, timeZone, onFecharAgora }: { dia: FinanceiroDia; timeZone: string | null; onFecharAgora: (c: ComandaAberta) => void }) {
  const pagamentos = [...(dia.pagamentos ?? [])].sort((a, b) => a.ocorridoEm.localeCompare(b.ocorridoEm))
  return (
    <Tile className="p-0">
      <table className="w-full text-body">
        <caption className="sr-only">Comandas do dia</caption>
        <thead>
          <tr className="text-left text-micro font-semibold tracking-wider text-ink-3 uppercase">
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
            <tr key={p.pagamentoId} className="border-t border-hair">
              <td className="px-4 py-3 text-ink-2 tabular-nums">{horaNoFuso(p.ocorridoEm, timeZone)}</td>
              <td className="px-3 py-3">
                <b className="block font-semibold text-ink">{p.cliente.nome}</b>
                <span className="text-meta text-ink-3">{p.servico.nome}</span>
              </td>
              <td className="px-3 py-3 text-ink-2">{p.profissional.nome.split(' ')[0]}</td>
              <td className="px-3 py-3 text-ink-2">{FORMA_ROTULO[p.forma]}</td>
              <td className="px-3 py-3 text-right text-ink tabular-nums">{formatBRL(p.valor)}</td>
              <td className="px-4 py-3 text-right text-ink-2 tabular-nums">{p.gorjeta > 0 ? formatBRL(p.gorjeta) : '—'}</td>
            </tr>
          ))}
          {dia.comandasAbertas.map((c) => (
            <tr key={c.agendamentoId} className="border-t border-hair bg-coral-50/40">
              <td className="px-4 py-3 text-ink-2 tabular-nums">{c.horario ? c.horario.slice(11, 16) : '—'}</td>
              <td className="px-3 py-3">
                <b className="block font-semibold text-ink">{c.cliente.nome}</b>
                {c.servico ? <span className="text-meta text-ink-3">{c.servico.nome}</span> : null}
              </td>
              <td className="px-3 py-3 text-ink-2">{c.profissional.nome.split(' ')[0]}</td>
              <td colSpan={3} className="px-4 py-3 text-right">
                <span className="mr-2 rounded-full bg-coral-50 px-2.5 py-1 text-caption font-semibold text-coral-ink">Sem fechamento</span>
                {c.servico && !dia.fechado ? (
                  <button type="button" onClick={() => onFecharAgora(c)} className={cn('inline-flex min-h-8 items-center rounded-full bg-tile-2 px-3 text-label font-semibold text-ink', focusRing)}>
                    Fechar agora
                  </button>
                ) : null}
              </td>
            </tr>
          ))}
          {pagamentos.length === 0 && dia.comandasAbertas.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-body-sm text-ink-3">Nenhuma comanda hoje ainda.</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </Tile>
  )
}

function PorForma({ dia }: { dia: FinanceiroDia }) {
  const total = recebidoDoDia(dia).valor
  return (
    <Tile className="py-3.5">
      <div className="mb-2.5 text-body-sm font-medium text-ink-2">Por forma de pagamento</div>
      <ul className="space-y-2.5">
        {FORMAS.map((forma) => {
          const valor = dia.entradas.find((e) => e.forma === forma)?.valor ?? 0
          return (
            <li key={forma} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-body [&_svg]:size-4 [&_svg]:text-ink-2">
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
        <b className="flex-1 text-body-lg font-semibold text-ink">Despesas do dia</b>
        {!dia.fechado ? (
          <button type="button" onClick={onLancar} className={cn('inline-flex min-h-8 items-center gap-1 rounded-full bg-tile-2 px-3 text-label font-semibold text-ink [&_svg]:size-3.5', focusRing)}>
            <PlusIcon aria-hidden="true" />
            Lançar
          </button>
        ) : null}
      </div>
      {itens.length === 0 ? (
        <p className="py-2 text-label text-ink-3">Nenhuma despesa hoje. Gasto pago com o dinheiro da gaveta entra na conferência do caixa.</p>
      ) : (
        <ul className="divide-y divide-hair">
          {itens.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <b className="block truncate text-body font-medium text-ink">{d.descricao}</b>
                <span className="text-meta text-ink-3">{origemDaDespesa(d.origem)}</span>
              </div>
              <span className="text-body-lg font-semibold text-ink tabular-nums">− {formatBRL(d.valor)}</span>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  )
}

export function DiaConteudo({ dia, salaoId, timeZone, dataExtensa, scope }: { dia: FinanceiroDia; salaoId: string; timeZone: string | null; dataExtensa: string; scope: CommandScope | null }) {
  const [fechando, setFechando] = React.useState(false)
  const [lancando, setLancando] = React.useState(false)
  const [comanda, setComanda] = React.useState<ClosingAppointment | null>(null)
  const [comandaAberta, setComandaAberta] = React.useState(false)
  const queryClient = useQueryClient()
  const recebido = recebidoDoDia(dia)
  const despesas = dia.despesasDia ? dia.despesasDia.reduce((t, d) => t + centavos(d.valor), 0) / 100 : dia.despesasGaveta
  const previstoAbertas = dia.comandasAbertas.reduce((t, c) => t + centavos(c.valorPrevisto), 0) / 100
  const totalPrevistoDia = (centavos(recebido.valor) + centavos(previstoAbertas)) / 100
  const dinheiroEntrada = dia.entradas.find((e) => e.forma === 'dinheiro')?.valor ?? 0
  const currentPct = totalPrevistoDia > 0 ? Math.round((recebido.valor / totalPrevistoDia) * 100) : 100

  const abrirComanda = (c: ComandaAberta) => {
    if (!c.servico) return
    setFechando(false)
    setComanda({ id: c.agendamentoId, client: c.cliente.nome, service: c.servico.nome, serviceId: c.servico.id, price: c.valorPrevisto, additions: [], professional: c.profissional })
    setComandaAberta(true)
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          variant="accent"
          icon={<WalletIcon />}
          label={`Recebido hoje · ${plural(recebido.quantidade, 'comanda', 'comandas')}`}
          moneyValue={recebido.valor}
          visual={
            previstoAbertas > 0
              ? {
                  kind: 'progress',
                  currentPct,
                  forecastPct: 100,
                  leftLabel: `Previsto do dia: ${formatBRL(totalPrevistoDia)}`,
                  rightLabel: `+${formatBRL(previstoAbertas)} abertas`,
                }
              : undefined
          }
        />
        <KpiTile
          icon={<BanknoteIcon />}
          label="Dinheiro esperado na gaveta"
          moneyValue={esperadoDe(dia, 'dinheiro')}
          subtitle={`Troco ${formatBRL(dia.trocoInicial)} + Dinheiro ${formatBRL(dinheiroEntrada)} − Saídas ${formatBRL(dia.despesasGaveta)}`}
        />
        <KpiTile icon={<ReceiptTextIcon />} label="Despesas do dia" moneyValue={despesas} />
        <KpiTile icon={<SparklesIcon />} label="Gorjetas · 100% das profissionais" moneyValue={dia.gorjetas ?? 0} />
      </div>

      <FaixaDoCaixa dia={dia} timeZone={timeZone} onFechar={() => setFechando(true)} />

      {dia.tardios.map((t) => (
        <Faixa key={t.pagamentoId} icone={<ClockIcon aria-hidden="true" />} tom="alerta" titulo={`${FORMA_ROTULO[t.forma]} de ${formatBRL(t.valor)} lançado em ${diaHoraNoFuso(t.ocorridoEm, timeZone)}, depois do fechamento anterior`}>
          Entrou identificado neste caixa; o caixa anterior continua como foi fechado.
        </Faixa>
      ))}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          {dia.pagamentos || dia.comandasAbertas.length > 0 ? <TabelaComandas dia={dia} timeZone={timeZone} onFecharAgora={abrirComanda} /> : null}
          {dia.fechamento || !dia.pagamentos ? <TabelaPorForma dia={dia} /> : null}
        </div>
        <div className="space-y-3">
          <PorForma dia={dia} />
          <DespesasDoDia dia={dia} onLancar={() => setLancando(true)} />
          {dia.repasses > 0 ? (
            <Tile className="py-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <b className="block text-body-lg font-semibold text-ink">Repasse pago hoje</b>
                  <span className="text-meta text-ink-3">Pix · não sai da gaveta</span>
                </div>
                <span className="text-body-lg font-semibold text-ink tabular-nums">{formatBRL(dia.repasses)}</span>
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

export function FinanceiroDiaAba({ salaoId, data, timeZone, dataExtensa, scope }: { salaoId: string; data: string; timeZone: string | null; dataExtensa: string; scope: CommandScope | null }) {
  const { consulta, estado } = useCaixaDoDia(salaoId, data)
  const legado = estado.status === 'error' && consulta.error && 'kind' in consulta.error && consulta.error.kind === 'conflict'
  return (
    <ReadStateView<FinanceiroDia>
      state={estado}
      rows={5}
      onRetry={legado ? undefined : () => void consulta.refetch()}
      errorTitle={legado ? 'Caixa fechado no sistema anterior' : 'Não foi possível carregar o caixa'}
      errorDescription={legado ? 'Este dia foi fechado antes da conferência por forma. O registro original continua guardado.' : 'Nada foi apagado. Confira a internet e tente de novo.'}
    >
      {(dia) => <DiaConteudo dia={dia} salaoId={salaoId} timeZone={timeZone} dataExtensa={dataExtensa} scope={scope} />}
    </ReadStateView>
  )
}
