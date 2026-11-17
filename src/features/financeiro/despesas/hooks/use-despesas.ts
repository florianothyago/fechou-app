'use client'

import { useQueryClient } from '@tanstack/react-query'

import type { CommandScope } from '@/features/shared/commands/command-intent'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import { requestJson } from '@/features/shared/http/request-json'
import { useLiveQuery } from '@/features/shared/live'
import { STALE_TIME_PADRAO_MS, qk, toReadState } from '@/features/shared/query'
import {
  decodificarCategorias,
  decodificarDespesasDoMes,
  decodificarRecorrentes,
  lancarDespesa,
  lancarRecorrente,
  type Origem,
  type TipoDespesa,
} from '../api/despesas-contract'

/**
 * Despesas do mês completas (itens, totais e lembretes). A chave usa `{ mes }` para não dividir o cache com a
 * lista simples da aba Dia (`qk.financeiro.despesas(salao, mes)`); `despesa.lancada` invalida as duas pelo prefixo.
 */
export function useDespesasCompletas(salaoId: string, mes: string) {
  const consulta = useLiveQuery({
    queryKey: qk.financeiro.despesas(salaoId, { mes }),
    queryFn: ({ signal }) => requestJson(`/api/financeiro/despesas?mes=${encodeURIComponent(mes)}`, decodificarDespesasDoMes, { signal, cache: 'no-store' }),
    enabled: salaoId !== '' && mes !== '',
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/** Categorias configuradas em Configurações › Dinheiro (`GET /api/configuracoes?secao=dinheiro`). */
export function useCategoriasDespesa(salaoId: string) {
  return useLiveQuery({
    queryKey: qk.configuracoes.secao(salaoId, 'dinheiro'),
    queryFn: ({ signal }) => requestJson('/api/configuracoes?secao=dinheiro', decodificarCategorias, { signal, cache: 'no-store' }),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_PADRAO_MS,
  })
}

export function useRecorrentes(salaoId: string) {
  const consulta = useLiveQuery({
    queryKey: qk.financeiro.despesas(salaoId, 'recorrentes'),
    queryFn: ({ signal }) => requestJson('/api/financeiro/despesas/recorrentes', decodificarRecorrentes, { signal, cache: 'no-store' }),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_PADRAO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

/** "Lançar despesa" (com ou sem "Repetir todo mês"); confirma e atualiza Dia, Despesas e Mês. */
export function useLancarDespesa(scope: CommandScope | null, competencia: string, pagaEm: string, aoConfirmar?: (p: { valor: number; repete: boolean; origem: string }) => void) {
  const queryClient = useQueryClient()
  const salaoId = scope?.salonId ?? ''
  return useCommandController<{ valor: number; repete: boolean; origem: string }>({
    scope,
    lane: 'financeiro:lancar-despesa',
    allowedFields: ['descricao', 'valor', 'origem', 'tipo', 'repete', 'categoria'],
    send: async (p, chave, signal) => {
      const base = {
        descricao: String(p.descricao),
        valor: Number(p.valor),
        origem: String(p.origem) as Origem,
        ...(typeof p.categoria === 'string' && p.categoria ? { categoria: p.categoria } : {}),
      }
      if (p.repete === true) {
        await lancarRecorrente({ ...base, diaDoMes: Number(pagaEm.slice(8, 10)) }, chave, signal)
        return { valor: base.valor, repete: true, origem: base.origem }
      }
      await lancarDespesa({ ...base, tipo: String(p.tipo) as TipoDespesa, competencia, pagaEm }, chave, signal)
      return { valor: base.valor, repete: false, origem: base.origem }
    },
    onConfirmed: async (r) => {
      aoConfirmar?.(r)
      if (!salaoId) return
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.financeiro.despesas.prefixo(salaoId) }),
        queryClient.invalidateQueries({ queryKey: qk.financeiro.dia.prefixo(salaoId) }),
        queryClient.invalidateQueries({ queryKey: qk.financeiro.mes.prefixo(salaoId) }),
      ])
    },
  })
}
