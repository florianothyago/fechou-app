import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { qk } from '@/features/shared/query/query-keys'
import {
  buscarTodosOsClientes,
  buscarFichaCliente,
  salvarCliente,
  adicionarCuidadoCliente,
  removerCuidadosCliente,
  buscarOrigens,
  buscarReativacao,
  type SalvarClienteInput,
  type AdicionarCuidadoInput,
} from '../api/clientes-client'

export function useListaClientes(salaoId: string, params?: { q?: string; ritmo?: string }) {
  const query = useQuery({
    queryKey: qk.clientes.lista(salaoId, params ?? null),
    queryFn: ({ signal }) => buscarTodosOsClientes(params, signal),
  })

  return {
    consulta: query,
    itens: query.data?.itens ?? [],
  }
}

export function useFichaCliente(salaoId: string, clienteId: string | null) {
  const query = useQuery({
    queryKey: qk.clientes.ficha(salaoId, clienteId ?? ''),
    queryFn: ({ signal }) => (clienteId ? buscarFichaCliente(clienteId, signal) : Promise.reject(new Error('Sem ID'))),
    enabled: Boolean(clienteId),
  })

  return {
    consulta: query,
    ficha: query.data ?? null,
  }
}

export function useMutacoesCliente(salaoId: string) {
  const qc = useQueryClient()

  const mutacaoSalvar = useMutation({
    mutationFn: (input: SalvarClienteInput) => salvarCliente(input),
    onSuccess: (_, input) => {
      void qc.invalidateQueries({ queryKey: qk.clientes.todas(salaoId) })
      // A busca de "Marcar horário" guarda a lista por minutos: sem isto a cliente nova seria cadastrada de novo.
      void qc.invalidateQueries({ queryKey: qk.agenda.todas(salaoId) })
      if (input.id) {
        void qc.invalidateQueries({ queryKey: qk.clientes.ficha(salaoId, input.id) })
      }
    },
  })

  const mutacaoCuidado = useMutation({
    mutationFn: ({ clienteId, input }: { clienteId: string; input: AdicionarCuidadoInput }) =>
      adicionarCuidadoCliente(clienteId, input),
    onSuccess: (_, { clienteId }) => {
      void qc.invalidateQueries({ queryKey: qk.clientes.ficha(salaoId, clienteId) })
    },
  })

  const mutacaoRemoverCuidados = useMutation({
    mutationFn: (clienteId: string) => removerCuidadosCliente(clienteId),
    onSuccess: (_, clienteId) => {
      void qc.invalidateQueries({ queryKey: qk.clientes.ficha(salaoId, clienteId) })
    },
  })

  return {
    salvar: mutacaoSalvar,
    adicionarCuidado: mutacaoCuidado,
    removerCuidados: mutacaoRemoverCuidados,
  }
}

export function useOrigensClientes(salaoId: string) {
  return useQuery({
    queryKey: qk.clientes.lista(salaoId, 'origens'),
    queryFn: ({ signal }) => buscarOrigens(signal),
  })
}

export function useReativacaoClientes(salaoId: string, habilitado: boolean) {
  return useQuery({
    queryKey: qk.clientes.lista(salaoId, 'reativacao'),
    queryFn: ({ signal }) => buscarReativacao(signal),
    enabled: habilitado,
    retry: false,
  })
}
