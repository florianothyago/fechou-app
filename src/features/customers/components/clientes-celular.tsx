import * as React from 'react'
import { Plus, Search, ChevronRight } from 'lucide-react'
import { PillTag } from '@/components/v3'
import {
  FILTROS_CLIENTES,
  filtrarClientes,
  formatarTelefone,
  formatarUltimaVisita,
  type FiltroClientes,
} from '../customers-model'
import { useListaClientes } from '../use-customers'
import { PainelFichaCliente } from './painel-ficha-cliente'

export interface ClientesCelularProps {
  salaoId: string
  papel: string
}

export function ClientesCelular({ salaoId, papel }: ClientesCelularProps) {
  const [filtro, setFiltro] = React.useState<FiltroClientes>('todas')
  const [busca, setBusca] = React.useState('')
  const [clienteSelecionadoId, setClienteSelecionadoId] = React.useState<string | null>(null)

  const { itens, consulta } = useListaClientes(salaoId)

  const clientesFiltrados = React.useMemo(() => {
    return filtrarClientes(itens, filtro, busca)
  }, [itens, filtro, busca])

  return (
    <div className="space-y-4 pb-20">
      {/* Cabeçalho Mobile */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Clientes</h1>
          <p className="text-xs text-ink-3">{itens.length} cadastradas</p>
        </div>
      </div>

      {/* Busca */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
        <input
          type="search"
          placeholder="Buscar por nome ou WhatsApp"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full rounded-2xl border border-line bg-surface py-2.5 pl-9 pr-3 text-xs outline-none focus:border-purple"
        />
      </div>

      {/* Filtros em Pílulas / Scroll Horizontal */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {FILTROS_CLIENTES.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFiltro(f.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              filtro === f.id
                ? 'bg-purple text-white shadow-sm'
                : 'border border-line bg-surface text-ink-2 hover:bg-surface-subtle'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Lista de Clientes */}
      <div className="space-y-2">
        {consulta.isLoading ? (
          <div className="p-8 text-center text-xs text-ink-3">Carregando clientes...</div>
        ) : clientesFiltrados.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center text-xs text-ink-3">
            Nenhuma cliente encontrada
          </div>
        ) : (
          clientesFiltrados.map((c) => (
            <div
              key={c.id}
              onClick={() => setClienteSelecionadoId(c.id)}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition-colors active:bg-surface-subtle"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-purple/10 text-sm font-bold text-purple-dark">
                {c.nome.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="truncate text-xs font-semibold text-ink">{c.nome}</h3>
                  <span className="text-[11px] font-medium text-ink-3">{formatarUltimaVisita(c.ultimaVisita)}</span>
                </div>
                <p className="text-[11px] text-ink-3">{formatarTelefone(c.telefone)}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {c.ritmo === 'passou' && <PillTag tone="warn">Para chamar</PillTag>}
                  {c.ritmo === 'perto' && <PillTag tone="neutral">Volta em breve</PillTag>}
                  {c.ritmo === 'em_dia' && <PillTag tone="ok">Em dia</PillTag>}
                  {c.ritmo === 'novo' && <PillTag tone="info">Nova</PillTag>}
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-ink-4" />
            </div>
          ))
        )}
      </div>

      {/* Ficha da Cliente */}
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
    </div>
  )
}
