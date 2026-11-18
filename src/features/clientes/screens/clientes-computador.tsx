import * as React from 'react'
import { Plus, Search, MessageCircle, Send, RefreshCw, Users, AlertCircle, Clock, Check, Sparkles, ArrowUpRight } from 'lucide-react'
import { Segmented, Tile, PillTag } from '@/components/v3'
import {
  FILTROS_CLIENTES,
  filtrarClientes,
  formatarTelefone,
  formatarUltimaVisita,
  formatarReais,
  type FiltroClientes,
} from '../model/clientes-model'
import { useListaClientes, useMutacoesCliente } from '../hooks/use-clientes'
import { PainelFichaCliente } from './painel-ficha-cliente'
import type { ClienteLinha } from '../api/clientes-client'

export interface ClientesComputadorProps {
  salaoId: string
  papel: string
  userName: string
}

export function ClientesComputador({ salaoId, papel }: ClientesComputadorProps) {
  const [filtro, setFiltro] = React.useState<FiltroClientes>('todas')
  const [busca, setBusca] = React.useState('')
  const [clienteSelecionadoId, setClienteSelecionadoId] = React.useState<string | null>(null)
  const [modalNovaAberta, setModalNovaAberta] = React.useState(false)
  const [novoNome, setNovoNome] = React.useState('')
  const [novoTelefone, setNovoTelefone] = React.useState('')

  const { itens, consulta } = useListaClientes(salaoId)
  const { salvar } = useMutacoesCliente(salaoId)
  const isGestora = papel === 'gestor'

  const clientesFiltrados = React.useMemo(() => {
    return filtrarClientes(itens, filtro, busca)
  }, [itens, filtro, busca])

  // Contadores para os KPIs e abas
  const countParaChamar = React.useMemo(() => itens.filter((c) => c.ritmo === 'passou').length, [itens])
  const countBreve = React.useMemo(() => itens.filter((c) => c.ritmo === 'perto').length, [itens])
  // Conta o mês (o filtro "Aniversário" usa o mês); o texto antigo dizia "nesta semana".
  const countBdays = React.useMemo(
    () => itens.filter((c) => c.aniversario && c.aniversario.mes === new Date().getMonth() + 1).length,
    [itens],
  )
  const countNovas = React.useMemo(() => itens.filter((c) => c.ritmo === 'novo' || c.visitas <= 1).length, [itens])

  // Contagem em bolinha, como o lab `desk-11`.
  const opcoesSegmented = React.useMemo(() => {
    const aba = (texto: string, n: number, ativa: boolean) => (
      <span className="inline-flex items-center gap-1.5">
        {texto}
        <span className={ativa ? 'rounded-full bg-purple px-1.5 text-micro font-semibold text-white tabular-nums' : 'rounded-full bg-ink/8 px-1.5 text-micro font-semibold text-ink-2 tabular-nums'}>{n}</span>
      </span>
    )
    return [
      { id: 'todas', label: aba('Todas', itens.length, filtro === 'todas') },
      { id: 'chamar', label: aba('Para chamar', countParaChamar, filtro === 'chamar') },
      { id: 'breve', label: aba('Voltam em breve', countBreve, filtro === 'breve') },
      { id: 'bday', label: aba('Aniversário', countBdays, filtro === 'bday') },
      { id: 'novas', label: aba('Novas', countNovas, filtro === 'novas') },
    ]
  }, [itens.length, countParaChamar, countBreve, countBdays, countNovas, filtro])

  const handleCriarCliente = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!novoNome.trim()) return
    await salvar.mutateAsync({
      nome: novoNome.trim(),
      telefone: novoTelefone.trim() || undefined,
    })
    setNovoNome('')
    setNovoTelefone('')
    setModalNovaAberta(false)
  }

  return (
    <div className="w-full space-y-4.5">
      {/* Topo / Cabeçalho desk-11 */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {/* Antes: "186 clientes ativas · N no exemplo", número fixo que não vinha do salão. */}
          <p className="text-label text-ink-2">
            {itens.length} {itens.length === 1 ? 'cliente' : 'clientes'}
          </p>
          <h1 className="text-heading font-semibold tracking-[-0.02em] text-ink">Clientes</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-72">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <input
              type="search"
              placeholder="Buscar por nome ou WhatsApp"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="h-10.5 w-full rounded-full border border-hair bg-tile/90 py-2 pl-10 pr-4 text-xs outline-none transition-colors focus:border-purple focus:bg-tile"
            />
          </div>
          <button
            type="button"
            onClick={() => setModalNovaAberta(true)}
            className="inline-flex h-10.5 items-center gap-2 rounded-full bg-purple px-5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-purple-d active:scale-[.98]"
          >
            <Plus className="size-4 stroke-[2.5]" />
            Nova cliente
          </button>
        </div>
      </div>

      {/* 3 Cartões em Linha (com o primeiro roxo em destaque desk-11) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {/* Cartão 1: Roxo em destaque */}
        <div
          onClick={() => setFiltro('chamar')}
          className="glass-accent group relative flex min-h-[108px] cursor-pointer flex-col justify-between rounded-tile p-4 text-white transition-transform active:scale-[.99]"
        >
          <div className="flex items-center justify-between">
            <div className="grid size-8 place-items-center rounded-full bg-white/20 text-white ring-1 ring-inset ring-white/40">
              <Send className="size-4" />
            </div>
            <ArrowUpRight className="size-4 text-white/85 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div>
            <div className="text-display-sm leading-tight font-light tracking-tight">{countParaChamar}</div>
            <div className="text-xs font-medium text-white/90">Para chamar de volta hoje</div>
          </div>
        </div>

        {/* Cartão 2 */}
        <Tile className="flex min-h-[108px] flex-col justify-between p-4">
          <div className="flex items-center justify-between">
            <div className="grid size-8 place-items-center rounded-full bg-ink/6 text-ink-2">
              <RefreshCw className="size-4 text-purple" />
            </div>
          </div>
          <div>
            {/* Antes: "{countBreve || 31}" com "Voltaram este mês · 9 depois de mensagem" fixo; não há dado de retorno. */}
            <div className="text-display-sm leading-tight font-light tracking-tight text-ink">{countBreve}</div>
            <div className="text-xs text-ink-2">Voltam em breve</div>
          </div>
        </Tile>

        {/* Cartão 3 */}
        <Tile className="flex min-h-[108px] flex-col justify-between p-4">
          <div className="flex items-center justify-between">
            <div className="grid size-8 place-items-center rounded-full bg-ink/6 text-ink-2">
              <Users className="size-4 text-green" />
            </div>
          </div>
          <div>
            <div className="text-display-sm leading-tight font-light tracking-tight text-ink">{countBdays}</div>
            <div className="text-xs text-ink-2">Aniversariantes este mês</div>
          </div>
        </Tile>
      </div>

      {/* Segmented de Filtros */}
      <Segmented
        options={opcoesSegmented}
        value={filtro}
        onChange={(v) => setFiltro(v as FiltroClientes)}
        label="Filtro de clientes"
        className="w-[860px] max-w-full"
      />

      {/* Tabela Larga de Clientes desk-11 */}
      <Tile className="overflow-hidden p-0 shadow-sm border border-hair/80">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-hair bg-tile-2/80 font-medium text-ink-3">
                <th className="py-3 px-4.5 font-semibold text-micro uppercase tracking-wider text-ink-3">Cliente</th>
                <th className="py-3 px-3.5 font-semibold text-micro uppercase tracking-wider text-ink-3">Última visita</th>
                <th className="py-3 px-3.5 font-semibold text-micro uppercase tracking-wider text-ink-3">Ritmo</th>
                <th className="py-3 px-3.5 font-semibold text-micro uppercase tracking-wider text-ink-3">Situação</th>
                <th className="py-3 px-3.5 text-right font-semibold text-micro uppercase tracking-wider text-ink-3">Visitas</th>
                {isGestora && <th className="py-3 px-4.5 text-right font-semibold text-micro uppercase tracking-wider text-ink-3">Total gasto</th>}
                <th className="py-3 px-3.5 text-right font-semibold text-micro uppercase tracking-wider text-ink-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hair/60">
              {consulta.isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-ink-3">
                    Carregando clientes...
                  </td>
                </tr>
              ) : clientesFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-ink-3">
                    Nenhuma cliente encontrada com os filtros atuais.
                  </td>
                </tr>
              ) : (
                clientesFiltrados.map((c) => {
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setClienteSelecionadoId(c.id)}
                      className="cursor-pointer transition-colors hover:bg-tile-2"
                    >
                      <td className="py-3.5 px-4.5">
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-purple/12 text-xs font-bold text-purple-d">
                            {c.nome.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-ink text-body-sm">{c.nome}</p>
                            <p className="text-caption text-ink-3">{formatarTelefone(c.telefone)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3.5">
                        <p className="font-semibold text-ink text-label">{formatarUltimaVisita(c.ultimaVisita)}</p>
                        {(c.ultimoServico || c.ultimoProfissional) && (
                          <p className="text-micro text-ink-3">
                            {c.ultimoServico ?? 'Serviço'}{c.ultimoProfissional ? ` · ${c.ultimoProfissional}` : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3.5 text-ink-3 text-meta">
                        a cada ~{c.cicloDias} dias
                      </td>
                      <td className="py-3.5 px-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {c.ritmo === 'passou' && <PillTag tone="warn" icon={<Clock className="size-3" />}>Para chamar</PillTag>}
                          {c.ritmo === 'perto' && <PillTag tone="neutral">Volta em breve</PillTag>}
                          {c.ritmo === 'em_dia' && <PillTag tone="ok" icon={<Check className="size-3" />}>Em dia</PillTag>}
                          {c.ritmo === 'novo' && <PillTag tone="info" icon={<Sparkles className="size-3" />}>Nova</PillTag>}
                          {c.faltasRecentes > 0 && (
                            <PillTag tone="warn" icon={<AlertCircle className="size-3" />}>
                              {c.faltasRecentes} falta{c.faltasRecentes > 1 ? 's' : ''}
                            </PillTag>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3.5 text-right font-semibold text-ink text-label">
                        {c.visitas}
                      </td>
                      {isGestora && (
                        <td className="py-3.5 px-4.5 text-right font-semibold text-ink text-label">
                          {c.totalGasto !== undefined ? formatarReais(c.totalGasto) : '—'}
                        </td>
                      )}
                      <td className="py-3.5 px-3.5 text-right">
                        {c.telefone ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              const telLimpo = c.telefone.replace(/\D/g, '')
                              if (telLimpo) {
                                window.open(`https://wa.me/55${telLimpo}`, '_blank', 'noopener,noreferrer')
                              }
                            }}
                            className="inline-flex size-9 items-center justify-center rounded-full bg-tile text-green shadow-lift ring-1 ring-inset ring-ink/7 hover:bg-green/12 transition-colors"
                            title={`Abrir WhatsApp de ${c.nome}`}
                            aria-label={`Abrir WhatsApp de ${c.nome}`}
                          >
                            <MessageCircle className="size-4" />
                          </button>
                        ) : (
                          <span className="text-xs text-ink-3" title="Sem WhatsApp">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Tile>

      {/* Painel Lateral da Ficha */}
      {clienteSelecionadoId && (
        <PainelFichaCliente
          salaoId={salaoId}
          clienteId={clienteSelecionadoId}
          papel={papel}
          onFechar={() => setClienteSelecionadoId(null)}
          onMandarMensagem={(c) => {
            const telLimpo = c.telefone.replace(/\D/g, '')
            if (telLimpo) {
              window.open(`https://wa.me/55${telLimpo}`, '_blank', 'noopener,noreferrer')
            }
          }}
        />
      )}

      {/* Modal / Formulário Nova Cliente Rápida */}
      {modalNovaAberta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-hair bg-tile p-5 shadow-xl space-y-4">
            <h2 className="text-base font-semibold text-ink">Nova cliente</h2>
            <form onSubmit={handleCriarCliente} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-ink-2">Nome</label>
                <input
                  type="text"
                  placeholder="Nome da cliente"
                  value={novoNome}
                  onChange={(e) => setNovoNome(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-hair bg-tile px-3 py-2 text-xs outline-none focus:border-purple"
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-medium text-ink-2">WhatsApp</label>
                <input
                  type="tel"
                  placeholder="(00) 00000-0000"
                  value={novoTelefone}
                  onChange={(e) => setNovoTelefone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-hair bg-tile px-3 py-2 text-xs outline-none focus:border-purple"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalNovaAberta(false)}
                  className="rounded-xl px-3 py-1.5 text-xs text-ink-3 hover:bg-tile-2"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!novoNome.trim() || salvar.isPending}
                  className="rounded-xl bg-purple px-4 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-purple-d disabled:opacity-50"
                >
                  {salvar.isPending ? 'Salvando...' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
