'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { toastUndo } from '@/components/v3'
import { useCommandController } from '@/features/shared/commands/use-command-controller'
import type { CommandIntentStore, CommandPayload } from '@/features/shared/commands/command-intent'
import { STALE_TIME_CADASTRO_MS, qk, toReadState } from '@/features/shared/query'
import { useShellMe } from '@/features/shell/shell-session'
import {
  carregarEquipe,
  carregarHistorico,
  carregarProntidao,
  carregarSecao,
  ConfigApiError,
  salvarSecao,
  type ConfigDados,
  type ConfigPorSecao,
  type ConfigSecao,
} from './clients/configuracoes-client'

/** Salão da sessão (primeiro item de toda chave `qk`). Só existe depois que a moldura confirmou o papel. */
export function useSalaoId(): string {
  const { data } = useShellMe()
  return data?.salonId ?? ''
}

export function useSecao<S extends ConfigSecao>(secao: S) {
  const salaoId = useSalaoId()
  const consulta = useQuery({
    queryKey: qk.configuracoes.secao(salaoId, secao),
    queryFn: ({ signal }) => carregarSecao(secao, signal),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_CADASTRO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

export function useHistorico() {
  const salaoId = useSalaoId()
  const consulta = useQuery({
    queryKey: qk.configuracoes.historico(salaoId),
    queryFn: ({ signal }) => carregarHistorico(signal),
    enabled: salaoId !== '',
    staleTime: 30_000,
  })
  return { consulta, estado: toReadState(consulta) }
}

export function useProntidao() {
  const salaoId = useSalaoId()
  const consulta = useQuery({
    queryKey: qk.configuracoes.pendencias(salaoId),
    queryFn: ({ signal }) => carregarProntidao(signal),
    enabled: salaoId !== '',
    staleTime: 30_000,
  })
  return { consulta, estado: toReadState(consulta) }
}

export function useEquipe() {
  const salaoId = useSalaoId()
  const consulta = useQuery({
    queryKey: qk.configuracoes.equipe(salaoId),
    queryFn: ({ signal }) => carregarEquipe(signal),
    enabled: salaoId !== '',
    staleTime: STALE_TIME_CADASTRO_MS,
  })
  return { consulta, estado: toReadState(consulta) }
}

const CAMPOS_DO_COMANDO = ['secao', 'dados'] as const

export interface SalvarSecaoOpcoes {
  /** Seção do servidor que recebe o `PUT`. */
  secao: ConfigSecao
  /** Nome da faixa de gravação: uma intenção durável por faixa (ex.: `mensagens-ritmo`). */
  faixa: string
  /** Texto do aviso: "Agenda online salva". */
  rotulo: string
  /** Chamado quando o servidor confirma (também no Desfazer), para o formulário largar o rascunho. */
  aoConfirmar?: () => void
  /** Só para testes: armazenamento da intenção em memória. */
  store?: CommandIntentStore
}

export interface SalvarSecao {
  /** `true` enquanto a intenção está preparada, enviando ou incerta. */
  ocupado: boolean
  enviando: boolean
  /** A resposta se perdeu: o servidor pode ou não ter salvo. `tentarDeNovo` repete a MESMA tentativa. */
  incerto: boolean
  /** Mensagem do servidor ("Valor fora da faixa") ou texto padrão; `null` sem erro. */
  erro: string | null
  salvar(dados: ConfigDados, anterior: ConfigDados): void
  tentarDeNovo(): void
}

/**
 * Salva uma seção pela base de comandos (`useCommandController`) e confirma com "Desfazer" por 5 s,
 * que é outro comando (`PUT` com os valores anteriores), não só reverter a tela.
 */
export function useSalvarSecao({ secao, faixa, rotulo, aoConfirmar, store }: SalvarSecaoOpcoes): SalvarSecao {
  const { data: me } = useShellMe()
  const queryClient = useQueryClient()
  const salaoId = me?.salonId ?? ''
  const scope = me ? { salonId: me.salonId, userId: me.id } : null
  const modo = useRef<{ tipo: 'salvar' | 'desfazer'; anterior: ConfigDados }>({ tipo: 'salvar', anterior: {} })
  const executarRef = useRef<(payload: CommandPayload) => Promise<void>>(async () => {})

  const comando = useCommandController<ConfigPorSecao[ConfigSecao]>({
    scope,
    lane: `config:${faixa}`,
    allowedFields: CAMPOS_DO_COMANDO,
    store,
    send: (payload, _chave, signal) => salvarSecao(payload.secao as ConfigSecao, payload.dados as ConfigDados, signal),
    onConfirmed: (recibo) => {
      queryClient.setQueryData(qk.configuracoes.secao(salaoId, secao), recibo)
      void queryClient.invalidateQueries({ queryKey: qk.configuracoes.historico(salaoId) })
      void queryClient.invalidateQueries({ queryKey: qk.configuracoes.pendencias(salaoId) })
      aoConfirmar?.()
      const atual = modo.current
      if (atual.tipo === 'desfazer') {
        toast(`${rotulo}: voltou ao valor anterior`)
        return
      }
      toastUndo(`${rotulo} salvo`, () => {
        modo.current = { tipo: 'desfazer', anterior: {} }
        void executarRef.current({ secao, dados: atual.anterior as CommandPayload })
      })
    },
  })
  useEffect(() => {
    executarRef.current = comando.execute
  }, [comando.execute])

  const salvar = useCallback(
    (dados: ConfigDados, anterior: ConfigDados) => {
      modo.current = { tipo: 'salvar', anterior }
      void comando.execute({ secao, dados: dados as CommandPayload })
    },
    [comando.execute, secao],
  )
  const tentarDeNovo = useCallback(() => void comando.retry(), [comando.retry])

  const erro = comando.error
    ? comando.error instanceof ConfigApiError && comando.error.detalhe
      ? comando.error.detalhe
      : comando.error.message
    : null

  return {
    ocupado: ['prepared', 'sending', 'uncertain'].includes(comando.status),
    enviando: comando.status === 'sending',
    incerto: comando.status === 'uncertain',
    erro,
    salvar,
    tentarDeNovo,
  }
}
