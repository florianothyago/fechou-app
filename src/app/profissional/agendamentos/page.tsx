'use client'

import { useCallback, useEffect, useState } from 'react'
import { ProfissionalNav } from '@/components/profissional-nav'
import { AgendamentoProfissional, formatarMoeda, PortalState, StatusBadge } from '@/components/profissional/portal-ui'

const civilHoje = () => new Date().toISOString().slice(0, 10)
const deslocarDias = (data: string, dias: number) => {
  const date = new Date(`${data}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + dias)
  return date.toISOString().slice(0, 10)
}

export default function ProfissionalAgendamentosPage() {
  const [agendamentos, setAgendamentos] = useState<AgendamentoProfissional[]>([])
  const [inicio, setInicio] = useState(() => deslocarDias(civilHoje(), -29))
  const [fim, setFim] = useState(civilHoje)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [erro, setErro] = useState('')

  const fetchAgenda = useCallback(async () => {
    if (!inicio || !fim || inicio > fim) {
      setErro('A data final deve ser igual ou posterior a data inicial.')
      setState('error')
      return
    }
    setState('loading')
    try {
      const res = await fetch(`/api/profissional/agenda?inicio=${inicio}&fim=${fim}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.erro || 'Falha ao carregar o historico')
      setAgendamentos(json.agendamentos || [])
      setState('ready')
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Falha ao carregar o historico')
      setState('error')
    }
  }, [inicio, fim])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- filtros devem recarregar a consulta
    void fetchAgenda()
  }, [fetchAgenda])

  return (
    <main className="min-h-screen bg-[#FAF9F6] pb-[calc(5rem+env(safe-area-inset-bottom))] text-gray-900">
      <header className="border-b border-gray-200 bg-white px-4 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <div className="mx-auto max-w-5xl">
          <h1 className="text-xl font-bold">Historico</h1>
          <p className="mt-1 text-sm text-gray-500">Atendimentos no periodo selecionado</p>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6">
        <fieldset className="grid grid-cols-1 gap-3 border-0 sm:grid-cols-2">
          <legend className="sr-only">Periodo do historico</legend>
          <label className="text-xs font-semibold text-gray-600">Data inicial
            <input aria-label="Data inicial" type="date" value={inicio} max={fim} onChange={e => setInicio(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-sm" />
          </label>
          <label className="text-xs font-semibold text-gray-600">Data final
            <input aria-label="Data final" type="date" value={fim} min={inicio} onChange={e => setFim(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-sm" />
          </label>
        </fieldset>

        {state === 'loading' && <PortalState kind="loading" title="Carregando historico" />}
        {state === 'error' && <PortalState kind="error" title="Erro ao carregar historico" description={erro} onRetry={fetchAgenda} />}
        {state === 'ready' && agendamentos.length === 0 && <PortalState kind="empty" title="Nenhum atendimento no periodo" description="Altere as datas para consultar outro intervalo." />}
        {state === 'ready' && agendamentos.length > 0 && (
          <ul className="mt-4 grid gap-3 md:grid-cols-2" aria-label="Agendamentos do periodo">
            {agendamentos.map(item => (
              <li key={item.id} className="rounded-md border border-gray-200 bg-white p-4">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#A7474E]">{item.data} as {item.horario}</p>
                    <p className="mt-1 truncate text-sm font-semibold">{item.cliente}</p>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
                <p className="mt-2 text-sm text-gray-600">{item.status === 'bloqueado' ? (item.observacoes || 'Bloqueio de Horario') : item.servico}</p>
                {item.duracaoMinutos && <p className="mt-1 text-xs text-gray-400">{item.duracaoMinutos} min</p>}
                {item.adicionais.length > 0 && <p className="mt-1 text-xs text-gray-500">Adicionais: {item.adicionais.map(a => a.nome).join(', ')}</p>}
                <p className="mt-2 text-sm font-bold">{formatarMoeda(item.preco)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ProfissionalNav />
    </main>
  )
}
