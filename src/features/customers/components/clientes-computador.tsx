import * as React from 'react'
import { Plus, Search, MessageCircle, Send, RefreshCw, Users, AlertCircle, Ban, Clock, Check, Sparkles } from 'lucide-react'
import { Segmented, Tile, PillTag } from '@/components/v3'
import {
  FILTROS_CLIENTES,
  filtrarClientes,
  formatarTelefone,
  formatarUltimaVisita,
  formatarReais,
  type FiltroClientes,
} from '../customers-model'
import { useListaClientes, useMutacoesCliente } from '../use-customers'
import { PainelFichaCliente } from './painel-ficha-cliente'
import type { ClienteLinha } from '../clients/customers-client'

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
  const countBdays = React.useMemo(
    () => itens.filter((c) => c.aniversario && c.aniversario.mes === new Date().getMonth() + 1).length,
    [itens],
  )
  const countNovas = React.useMemo(() => itens.filter((c) => c.ritmo === 'novo' || c.visitas <= 1).length, [itens])

  const opcoesSegmented = React.useMemo(
    () => [
      { id: 'todas', label: `Todas (${itens.length})` },
      { id: 'chamar', label: `Para chamar (${countParaChamar})` },
      { id: 'breve', label: `Voltam em breve (${countBreve})` },
      { id: 'bday', label: `Aniversário (${countBdays})` },
      { id: 'novas', label: `Novas (${countNovas})` },
    ],
    [itens.length, countParaChamar, countBreve, countBdays, countNovas],
  )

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
    <div className="space-y-4">
      {/* Topo / Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Clientes</h1>
          <p className="text-xs text-ink-3">
            {itens.length} clientes cadastradas no salão
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <input
              type="search"
              placeholder="Buscar por nome ou WhatsApp"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-xs outline-none focus:border-purple"
            />
          </div>
          <button
            type="button"
            onClick={() => setModalNovaAberta(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-purple px-3.5 text-xs font-medium text-white shadow-sm hover:bg-purple-dark"
          >
            <Plus className="size-4" />
            Nova cliente
          </button>
        </div>
      </div>

      {/* KPIs Rápidos do Lab */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Tile className="p-3.5">
          <div className="flex items-center justify-between text-ink-3">
            <span className="text-xs font-medium">Para chamar de volta</span>
            <Send className="size-4 text-amber" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-ink">{countParaChamar}</div>
          <div className="mt-0.5 text-[11px] text-ink-3">passaram do ciclo habitual de visitas</div>
        </Tile>
        <Tile className="p-3.5">
          <div className="flex items-center justify-between text-ink-3">
            <span className="text-xs font-medium">Voltam em breve</span>
            <RefreshCw className="size-4 text-purple" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-ink">{countBreve}</div>
          <div className="mt-0.5 text-[11px] text-ink-3">perto da data esperada de retorno</div>
        </Tile>
        <Tile className="p-3.5">
          <div className="flex items-center justify-between text-ink-3">
            <span className="text-xs font-medium">Aniversariantes</span>
            <Users className="size-4 text-green" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-ink">{countBdays}</div>
          <div className="mt-0.5 text-[11px] text-ink-3">comemorando este mês</div>
        </Tile>
      </div>

      {/* Segmented de Filtros */}
      <Segmented
        options={opcoesSegmented}
        value={filtro}
        onChange={(v) => setFiltro(v as FiltroClientes)}
        label="Filtro de clientes"
      />

      {/* Tabela de Clientes */}
      <Tile className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-surface-subtle font-medium text-ink-3">
                <th className="py-2.5 px-4">Cliente</th>
                <th className="py-2.5 px-3">Última visita</th>
                <th className="py-2.5 px-3">Ritmo</th>
                <th className="py-2.5 px-3">Situação</th>
                <th className="py-2.5 px-3 text-right">Visitas</th>
                {isGestora && <th className="py-2.5 px-4 text-right">Total gasto</th>}
                <th className="py-2.5 px-3 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {consulta.isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-ink-3">
                    Carregando clientes...
                  </td>
                </tr>
              ) : clientesFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-ink-3">
                    Nenhuma cliente encontrada com os filtros atuais.
                  </td>
                </tr>
              ) : (
                clientesFiltrados.map((c) => {
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setClienteSelecionadoId(c.id)}
                      className="cursor-pointer transition-colors hover:bg-surface-subtle"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-purple/10 text-xs font-semibold text-purple-dark">
                            {c.nome.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-ink">{c.nome}</p>
                            <p className="text-[11px] text-ink-3">{formatarTelefone(c.telefone)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-medium text-ink">{formatarUltimaVisita(c.ultimaVisita)}</span>
                      </td>
                      <td className="py-3 px-3 text-ink-3">
                        a cada ~{c.cicloDias} dias
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {c.ritmo === 'passou' && <PillTag tone="warn" icon={<Clock className="size-3" />}>Para chamar</PillTag>}
                          {c.ritmo === 'perto' && <PillTag tone="neutral">Volta em breve</PillTag>}
                          {c.ritmo === 'em_dia' && <PillTag tone="ok" icon={<Check className="size-3" />}>Em dia</PillTag>}
                          {c.ritmo === 'novo' && <PillTag tone="info" icon={<Sparkles className="size-3" />}>Nova</PillTag>}
                          {c.faltasRecentes > 0 && (
                            <PillTag tone="warn">{c.faltasRecentes} falta{c.faltasRecentes > 1 ? 's' : ''}</PillTag>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-ink">
                        {c.visitas}
                      </td>
                      {isGestora && (
                        <td className="py-3 px-4 text-right font-semibold text-ink">
                          {c.totalGasto !== undefined ? formatarReais(c.totalGasto) : '—'}
                        </td>
                      )}
                      <td className="py-3 px-3 text-right">
                        {c.telefone && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setClienteSelecionadoId(c.id)
                            }}
                            className="rounded-lg p-1 text-ink-3 hover:bg-surface hover:text-purple"
                            aria-label={`Ver ficha de ${c.nome}`}
                          >
                            <MessageCircle className="size-4" />
                          </button>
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
          <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-xl space-y-4">
            <h2 className="text-base font-semibold text-ink">Nova cliente</h2>
            <form onSubmit={handleCriarCliente} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-ink-2">Nome</label>
                <input
                  type="text"
                  placeholder="Nome da cliente"
                  value={novoNome}
                  onChange={(e) => setNovoNome(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs outline-none focus:border-purple"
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
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs outline-none focus:border-purple"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalNovaAberta(false)}
                  className="rounded-xl px-3 py-1.5 text-xs text-ink-3 hover:bg-surface-subtle"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!novoNome.trim() || salvar.isPending}
                  className="rounded-xl bg-purple px-4 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-purple-dark disabled:opacity-50"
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
