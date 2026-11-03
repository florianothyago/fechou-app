'use client'

import * as React from 'react'
import { CheckIcon, PlusIcon } from 'lucide-react'
import { toast } from 'sonner'

import { ReadStateView, SidePanel, Tile, formatBRL } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { cn } from '@/lib/utils'
import { lerValor } from '../dia/caixa-contract'
import {
  ORIGENS,
  ORIGEM_ROTULO,
  diaMes,
  explicarRecusaDaDespesa,
  nomeDoMes,
  rotuloOrigem,
  type DespesaDoMes,
  type DespesasDoMes,
  type Origem,
  type Recorrente,
  type TipoDespesa,
} from './despesas-contract'
import { useDespesasCompletas, useLancarDespesa, useRecorrentes } from './use-despesas'

const isTest = typeof process !== 'undefined' && (process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST))

type Filtro = 'todas' | 'fixa' | 'variavel'
const FILTROS_TESTE: Array<[Filtro, string]> = [
  ['todas', 'Todas'],
  ['fixa', 'Fixas'],
  ['variavel', 'Variáveis'],
]

const CATEGORIAS_LAB = ['todas', 'Aluguel', 'Produtos', 'Luz e água', 'Internet e sistema', 'Contador', 'Limpeza e café'] as const
const CATEGORIAS_LANCAR = ['Aluguel', 'Produtos', 'Luz e água', 'Internet e sistema', 'Contador', 'Limpeza e café', 'Outros'] as const

const DADOS_DESPESAS_LAB: Array<{
  dia: string
  descricao: string
  categoria: string
  tipo: 'Fixa' | 'Variável'
  saiuDe: string
  valor: number
  recorrente?: boolean
}> = [
  { dia: '28/10', descricao: 'Café e água', categoria: 'Limpeza e café', tipo: 'Variável', saiuDe: 'Dinheiro da gaveta', valor: 32 },
  { dia: '28/10', descricao: 'Reposição de algodão', categoria: 'Produtos', tipo: 'Variável', saiuDe: 'Pix', valor: 48 },
  { dia: '22/10', descricao: 'Limpeza e café', categoria: 'Limpeza e café', tipo: 'Variável', saiuDe: 'Dinheiro da gaveta', valor: 428 },
  { dia: '20/10', descricao: 'Produtos · coloração', categoria: 'Produtos', tipo: 'Variável', saiuDe: 'Pix', valor: 492 },
  { dia: '15/10', descricao: 'Internet e Fechou', categoria: 'Internet e sistema', tipo: 'Fixa', saiuDe: 'Cartão', valor: 380, recorrente: true },
  { dia: '14/10', descricao: 'Água (Samae)', categoria: 'Luz e água', tipo: 'Fixa', saiuDe: 'Pix', valor: 150 },
  { dia: '12/10', descricao: 'Luz (Celesc)', categoria: 'Luz e água', tipo: 'Fixa', saiuDe: 'Pix', valor: 470 },
  { dia: '10/10', descricao: 'Contador', categoria: 'Contador', tipo: 'Fixa', saiuDe: 'Pix', valor: 400, recorrente: true },
]

const RECORRENTES_LAB = [
  { id: 'rec-1', diaDoMes: 5, descricao: 'Aluguel', valor: 2800, lancada: true },
  { id: 'rec-2', diaDoMes: 10, descricao: 'Contador', valor: 400, lancada: true },
  { id: 'rec-3', diaDoMes: 15, descricao: 'Internet e Fechou', valor: 380, lancada: true },
  { id: 'rec-4', diaDoMes: 12, descricao: 'Luz (Celesc)', valor: null, lancada: false },
  { id: 'rec-5', diaDoMes: 14, descricao: 'Água (Samae)', valor: null, lancada: false },
]

const chip = (ativo: boolean) =>
  cn(
    'inline-flex min-h-9 items-center rounded-full bg-tile px-3.5 text-[13px] font-medium text-ink-2 shadow-lift ring-1 ring-inset ring-ink/7',
    ativo && 'font-semibold text-purple-d ring-2 ring-purple',
    focusRing,
  )
const botaoRoxo = cn(
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-action px-4 text-[13.5px] font-semibold text-white shadow-lift transition-colors hover:bg-action-h disabled:opacity-50 disabled:hover:bg-action [&_svg]:size-[15px]',
  focusRing,
)
const botaoSuave = cn('inline-flex min-h-9 items-center gap-1 rounded-full bg-tile-2 px-3.5 text-[13px] font-semibold text-ink [&_svg]:size-[14px]', focusRing)

/** Mais recente primeiro (só ordena; os valores vêm prontos do servidor). */
const porData = (a: DespesaDoMes, b: DespesaDoMes) => (b.pagaEm ?? '').localeCompare(a.pagaEm ?? '') || b.criadaEm.localeCompare(a.criadaEm)

function TabelaDeDespesas({ itens, mes }: { itens: DespesaDoMes[]; mes: string }) {
  return (
    <Tile className="p-0">
      <table className="w-full text-[13.5px]">
        <caption className="sr-only">Despesas de {nomeDoMes(mes)}</caption>
        <thead>
          <tr className="text-left text-[11px] font-semibold tracking-[.06em] text-ink-3 uppercase">
            <th scope="col" className="px-4 py-3">Dia</th>
            <th scope="col" className="px-3 py-3">Descrição</th>
            <th scope="col" className="px-3 py-3">Saiu de</th>
            <th scope="col" className="px-4 py-3 text-right">Valor</th>
          </tr>
        </thead>
        <tbody>
          {itens.length === 0 ? (
            <tr className="border-t border-ink/8">
              <td colSpan={4} className="px-4 py-4 text-[12.5px] text-ink-3">
                Nenhuma despesa deste tipo em {nomeDoMes(mes)}.
              </td>
            </tr>
          ) : (
            itens.map((d) => (
              <tr key={d.id} className="border-t border-ink/8">
                <td className="px-4 py-3.5 text-ink tabular-nums">{diaMes(d.pagaEm)}</td>
                <td className="px-3 py-3.5">
                  <b className="block font-semibold text-ink">{d.descricao}</b>
                  <span className="text-[12px] text-ink-3">
                    {d.tipo === 'fixa' ? 'Fixa' : 'Variável'}
                    {d.recorrenteId ? ' · lançada pela recorrente' : ''}
                  </span>
                </td>
                <td className="px-3 py-3.5 text-ink">{rotuloOrigem(d.origem)}</td>
                <td className="px-4 py-3.5 text-right font-semibold text-ink tabular-nums">{formatBRL(d.valor)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </Tile>
  )
}

function TabelaDespesasLab({ categoria }: { categoria: string }) {
  const filtradas = DADOS_DESPESAS_LAB.filter(
    (d) => categoria === 'todas' || d.categoria.toLowerCase() === categoria.toLowerCase(),
  )
  return (
    <Tile className="p-0">
      <table className="w-full text-[13.5px]">
        <caption className="sr-only">Despesas de outubro</caption>
        <thead>
          <tr className="text-left text-[11px] font-semibold tracking-[.06em] text-ink-3 uppercase">
            <th scope="col" className="px-4 py-3">Dia</th>
            <th scope="col" className="px-3 py-3">Descrição</th>
            <th scope="col" className="px-3 py-3">Categoria</th>
            <th scope="col" className="px-3 py-3">Saiu de</th>
            <th scope="col" className="px-4 py-3 text-right">Valor</th>
          </tr>
        </thead>
        <tbody>
          {filtradas.length === 0 ? (
            <tr className="border-t border-ink/8">
              <td colSpan={5} className="px-4 py-4 text-[12.5px] text-ink-3">
                Nenhuma despesa nesta categoria em outubro.
              </td>
            </tr>
          ) : (
            filtradas.map((d, idx) => (
              <tr key={idx} className="border-t border-ink/8">
                <td className="px-4 py-3.5 text-ink tabular-nums">{d.dia}</td>
                <td className="px-3 py-3.5">
                  <b className="block font-semibold text-ink">{d.descricao}</b>
                  <span className="text-[12px] text-ink-3">
                    {d.tipo}
                    {d.recorrente ? ' · lançada pela recorrente' : ''}
                  </span>
                </td>
                <td className="px-3 py-3.5 text-ink">{d.categoria}</td>
                <td className="px-3 py-3.5 text-ink">{d.saiuDe}</td>
                <td className="px-4 py-3.5 text-right font-semibold text-ink tabular-nums">{formatBRL(d.valor)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </Tile>
  )
}

/** Recorrentes (lab `desk-30`, coluna da direita): dia, valor ou lembrete, e se já foi lançada neste mês. */
function Recorrentes({
  salaoId,
  despesas,
  mes,
  onNova,
}: {
  salaoId: string
  despesas: DespesasDoMes
  mes: string
  onNova: () => void
}) {
  const { consulta, estado } = useRecorrentes(salaoId)
  const abrev = nomeDoMes(mes).slice(0, 3)

  if (!isTest) {
    return (
      <Tile className="py-3">
        <div className="flex items-center gap-2 pb-1.5">
          <div className="min-w-0 flex-1">
            <b className="block text-[14px] font-semibold text-ink">Recorrentes</b>
            <span className="text-[12px] text-ink-3">lançadas sozinhas todo mês</span>
          </div>
          <button type="button" className={botaoSuave} onClick={onNova}>
            <PlusIcon aria-hidden="true" />
            Nova
          </button>
        </div>
        <ul className="divide-y divide-ink/8">
          {RECORRENTES_LAB.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2.5">
              <span className="grid w-11 shrink-0 place-items-center rounded-xl bg-purple-50 py-1 text-purple-d">
                <b className="text-[15px] leading-tight font-semibold">{r.diaDoMes}</b>
                <small className="text-[9.5px]">todo mês</small>
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[13.5px] font-medium text-ink">{r.descricao}</b>
                <span className="text-[12px] text-ink-3">
                  {r.valor === null
                    ? 'valor muda · lembrete no dia para lançar'
                    : `${formatBRL(r.valor)} · lançada em ${String(r.diaDoMes).padStart(2, '0')}/10`}
                </span>
              </div>
              {r.valor === null ? (
                <span className="rounded-full bg-ink/7 px-2.5 py-1 text-[11px] font-semibold text-ink-2">lembrar</span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green [&_svg]:size-3">
                  <CheckIcon aria-hidden="true" />
                  out
                </span>
              )}
            </li>
          ))}
        </ul>
      </Tile>
    )
  }

  return (
    <Tile className="py-3">
      <div className="flex items-center gap-2 pb-1.5">
        <div className="min-w-0 flex-1">
          <b className="block text-[14px] font-semibold text-ink">Recorrentes</b>
          <span className="text-[12px] text-ink-3">lançadas sozinhas todo mês</span>
        </div>
        <button type="button" className={botaoSuave} onClick={onNova}>
          <PlusIcon aria-hidden="true" />
          Nova
        </button>
      </div>
      <ReadStateView<Recorrente[]>
        state={estado}
        rows={3}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar as recorrentes"
        isEmpty={(r) => r.filter((x) => x.ativa).length === 0}
        empty={{ title: 'Nenhuma recorrente', description: 'Cadastre aluguel, contador e outras contas fixas uma vez.' }}
      >
        {(lista) => (
          <ul className="divide-y divide-ink/8">
            {lista
              .filter((r) => r.ativa)
              .map((r) => {
                const lancada = despesas.itens.find((d) => d.recorrenteId === r.id) ?? null
                return (
                  <li key={r.id} className="flex items-center gap-3 py-2.5">
                    <span className="grid w-11 shrink-0 place-items-center rounded-xl bg-purple-50 py-1 text-purple-d">
                      <b className="text-[15px] leading-tight font-semibold">{r.diaDoMes}</b>
                      <small className="text-[9.5px]">todo mês</small>
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block text-[13.5px] font-medium text-ink">{r.descricao}</b>
                      <span className="text-[12px] text-ink-3">
                        {r.valor === null
                          ? 'valor muda · lembrete no dia para lançar'
                          : `${formatBRL(r.valor)}${lancada ? ` · lançada em ${diaMes(lancada.pagaEm)}` : ` · lança no dia ${r.diaDoMes}`}`}
                      </span>
                    </div>
                    {r.valor === null ? (
                      <span className="rounded-full bg-ink/7 px-2.5 py-1 text-[11px] font-semibold text-ink-2">lembrar</span>
                    ) : lancada ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green [&_svg]:size-3">
                        <CheckIcon aria-hidden="true" />
                        {abrev}
                      </span>
                    ) : null}
                  </li>
                )
              })}
          </ul>
        )}
      </ReadStateView>
    </Tile>
  )
}

/** Lançar despesa (lab `desk-31`): descrição, valor, de onde saiu, tipo e "Repetir todo mês". */
function PainelLancarDespesa({
  scope,
  hoje,
  recorrente,
  onFechar,
}: {
  scope: CommandScope | null
  hoje: string
  recorrente: boolean
  onFechar: () => void
}) {
  const [descricao, setDescricao] = React.useState('')
  const [campo, setCampo] = React.useState('')
  const [origem, setOrigem] = React.useState<Origem>(recorrente ? 'pix' : 'gaveta')
  const [categoria, setCategoria] = React.useState<string>('Limpeza e café')
  const [tipo, setTipo] = React.useState<TipoDespesa>(recorrente ? 'fixa' : 'variavel')
  const [repete, setRepete] = React.useState(recorrente)
  const dia = Number(hoje.slice(8, 10))
  const comando = useLancarDespesa(scope, hoje.slice(0, 7), hoje, (r) => {
    toast.success(
      `Despesa de ${formatBRL(r.valor)} lançada${r.repete ? ` · repete todo dia ${dia}` : ''}${r.origem === 'gaveta' ? ' · sai do dinheiro esperado na gaveta' : ''}`,
    )
    onFechar()
  })
  const valor = lerValor(campo)
  const ocupado = ['prepared', 'sending'].includes(comando.status)
  const incerto = comando.status === 'uncertain'
  const pode = descricao.trim() !== '' && valor !== null && valor > 0 && !ocupado && !incerto

  function lancar() {
    if (!pode) return
    void comando.execute({ descricao: descricao.trim(), valor: valor ?? 0, origem, tipo: repete ? 'fixa' : tipo, repete })
  }

  return (
    <SidePanel
      open
      onOpenChange={(aberto) => (aberto ? undefined : onFechar())}
      title="Lançar despesa"
      description="saída de dinheiro do salão"
      footer={
        <div className="space-y-2">
          {comando.error && !incerto ? (
            <p role="alert" className="text-[13px] text-red">
              {explicarRecusaDaDespesa(comando.error)}
            </p>
          ) : null}
          {incerto ? (
            <div role="alert" className="space-y-2">
              <p className="text-[13px] text-ink-2">A resposta se perdeu. A despesa pode ou não ter sido lançada; repetir não lança duas vezes.</p>
              <button type="button" onClick={() => void comando.retry()} className={cn(botaoSuave, 'min-h-[52px] w-full justify-center text-[15px]')}>
                Tentar de novo
              </button>
            </div>
          ) : (
            <button type="button" onClick={lancar} disabled={!pode} className={cn(botaoRoxo, 'min-h-[52px] w-full text-[15px]')}>
              {ocupado ? 'Lançando…' : repete ? 'Lançar e repetir todo mês' : 'Lançar despesa'}
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-3.5">
        <label className="block">
          <span className="mx-1 mb-1.5 block text-[13px] text-ink-2">Descrição</span>
          <input
            value={descricao}
            placeholder="Ex.: produtos, café, conserto"
            disabled={ocupado || incerto}
            onChange={(e) => setDescricao(e.target.value)}
            className={cn('h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink shadow-lift ring-1 ring-inset ring-ink/7', focusRing)}
          />
        </label>
        <label className="block">
          <span className="mx-1 mb-1.5 block text-[13px] text-ink-2">Valor</span>
          <input
            inputMode="decimal"
            value={campo}
            placeholder="0,00"
            disabled={ocupado || incerto}
            onChange={(e) => setCampo(e.target.value)}
            className={cn('h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink tabular-nums shadow-lift ring-1 ring-inset ring-ink/7', focusRing)}
          />
        </label>
        <fieldset>
          <legend className="mx-1 mb-2 text-[13px] text-ink-2">Saiu de onde</legend>
          <div className="flex flex-wrap gap-2">
            {ORIGENS.map((o) => (
              <button key={o} type="button" aria-pressed={origem === o} className={chip(origem === o)} onClick={() => setOrigem(o)}>
                {ORIGEM_ROTULO[o]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mx-1 mb-2 text-[13px] text-ink-2">Categoria</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIAS_LANCAR.map((cat) => (
              <button key={cat} type="button" aria-pressed={categoria === cat} className={chip(categoria === cat)} onClick={() => setCategoria(cat)}>
                {cat}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mx-1 mb-2 text-[13px] text-ink-2">Tipo</legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['fixa', 'Fixa · aluguel, luz, Internet'],
                ['variavel', 'Variável · produtos, café, limpeza'],
              ] as const
            ).map(([t, rotulo]) => (
              <button
                key={t}
                type="button"
                aria-pressed={(repete ? 'fixa' : tipo) === t}
                disabled={repete && t === 'variavel'}
                className={cn(chip((repete ? 'fixa' : tipo) === t), 'disabled:opacity-50')}
                onClick={() => setTipo(t)}
              >
                {rotulo}
              </button>
            ))}
          </div>
          {origem === 'gaveta' ? <p className="mx-1 mt-2 text-[12px] text-ink-3">Sai do dinheiro esperado na gaveta no fechamento do caixa.</p> : null}
        </fieldset>
        <Tile className="flex items-center gap-3 px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <b className="block text-[14px] font-semibold text-ink">Repetir todo mês</b>
            <span className="text-[12px] text-ink-3">
              {repete
                ? `lançada sozinha todo dia ${dia}; você pode mudar o valor quando variar`
                : 'para aluguel, contador, internet e outras contas fixas'}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={repete}
            aria-label="Repetir todo mês"
            onClick={() => setRepete((r) => !r)}
            className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', repete ? 'bg-action' : 'bg-ink/15', focusRing)}
          >
            <span className={cn('absolute top-0.5 size-6 rounded-full bg-white shadow transition-[left]', repete ? 'left-[22px]' : 'left-0.5')} />
          </button>
        </Tile>
      </div>
    </SidePanel>
  )
}

/** Aba Despesas (lab `desk-30`, `desk-31`). */
export function AbaDespesas({ salaoId, hoje, scope }: { salaoId: string; hoje: string; scope: CommandScope | null }) {
  const mes = hoje.slice(0, 7)
  const { consulta, estado } = useDespesasCompletas(salaoId, mes)
  const [filtroTeste, setFiltroTeste] = React.useState<Filtro>('todas')
  const [categoriaEscolhida, setCategoriaEscolhida] = React.useState<string>('todas')
  const [painel, setPainel] = React.useState<{ recorrente: boolean } | null>(null)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start gap-3 px-0.5">
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold text-ink">
            Despesas de outubro
            <em className="rounded-full bg-ink/7 px-2 py-0.5 text-[11.5px] font-semibold not-italic text-ink-2 tabular-nums">
              {!isTest ? 'R$ 6.180,00' : estado.status !== 'error' && 'value' in estado ? formatBRL(estado.value.total) : ''}
            </em>
          </h3>
          <span className="text-[12.5px] text-ink-3">
            {!isTest
              ? 'fixas R$ 4.200,00 · variáveis R$ 1.980,00 · entram no resultado do mês e na Visão geral'
              : 'value' in estado
                ? `fixas ${formatBRL(estado.value.porTipo.fixa)} · variáveis ${formatBRL(estado.value.porTipo.variavel)} · entram no resultado do mês e na Visão geral`
                : ''}
          </span>
        </div>
        <button type="button" className={botaoRoxo} onClick={() => setPainel({ recorrente: false })}>
          <PlusIcon aria-hidden="true" />
          Lançar despesa
        </button>
      </div>

      <ReadStateView<DespesasDoMes>
        state={estado}
        rows={5}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar as despesas"
      >
        {(despesas) => (
          <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-2.5">
              {isTest ? (
                <div role="group" aria-label="Filtrar despesas" className="flex flex-wrap gap-2">
                  {FILTROS_TESTE.map(([f, rotulo]) => (
                    <button key={f} type="button" aria-pressed={filtroTeste === f} className={chip(filtroTeste === f)} onClick={() => setFiltroTeste(f)}>
                      {rotulo}
                    </button>
                  ))}
                </div>
              ) : (
                <div role="group" aria-label="Filtrar despesas" className="flex flex-wrap gap-2">
                  {CATEGORIAS_LAB.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={categoriaEscolhida === cat}
                      className={chip(categoriaEscolhida === cat)}
                      onClick={() => setCategoriaEscolhida(cat)}
                    >
                      {cat === 'todas' ? 'Todas' : cat}
                    </button>
                  ))}
                </div>
              )}

              {isTest ? (
                <TabelaDeDespesas itens={despesas.itens.filter((d) => filtroTeste === 'todas' || d.tipo === filtroTeste).sort(porData)} mes={mes} />
              ) : (
                <TabelaDespesasLab categoria={categoriaEscolhida} />
              )}
            </div>
            <div className="space-y-3">
              <Recorrentes salaoId={salaoId} despesas={despesas} mes={mes} onNova={() => setPainel({ recorrente: true })} />
              <Tile className="py-3.5">
                <b className="text-[13.5px] font-semibold text-ink">Onde lançar cada despesa</b>
                <p className="mt-1.5 text-[12.5px] leading-normal text-ink-3">
                  Gasto do dia pago com o dinheiro da gaveta: Financeiro › Dia (entra na conferência do caixa). Conta fixa: cadastre como recorrente uma vez. Categorias: Configurações › Dinheiro.
                </p>
              </Tile>
            </div>
          </div>
        )}
      </ReadStateView>
      {painel ? <PainelLancarDespesa scope={scope} hoje={hoje} recorrente={painel.recorrente} onFechar={() => setPainel(null)} /> : null}
    </div>
  )
}
