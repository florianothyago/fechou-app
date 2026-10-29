import { partialMatchKey } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { HttpError } from '../../http/http-error'
import { manterDadoDoMesmoRecurso } from '../keep-previous'
import { makeQueryClient, retryDeLeitura, STALE_TIME_PADRAO_MS } from '../query-client'
import { qk } from '../query-keys'

describe('qk', () => {
  it('salaoId é sempre o primeiro item', () => {
    const chaves = [
      qk.inicio.painel('s1'),
      qk.agenda.dia('s1', '2026-10-29'),
      qk.agenda.semana('s1', '2026-W44'),
      qk.clientes.lista('s1', { busca: 'ana' }),
      qk.clientes.ficha('s1', 'c1'),
      qk.financeiro.painel('s1', '2026-10'),
      qk.financeiro.dia('s1', '2026-10-29'),
      qk.financeiro.despesas('s1', '2026-10'),
      qk.financeiro.repasses('s1', '2026-10'),
      qk.ganhos.resumo('s1', '2026-10'),
      qk.mensagens.lista('s1', null),
      qk.notificacoes.lista('s1'),
    ]
    for (const chave of chaves) expect(chave[0]).toBe('s1')
  })

  it('monta [salao, dominio, recurso, ...parametros]', () => {
    expect(qk.agenda.dia('s1', '2026-10-29')).toEqual(['s1', 'agenda', 'dia', '2026-10-29'])
    expect(qk.financeiro.painel('s1', '2026-10')).toEqual(['s1', 'financeiro', 'painel', '2026-10'])
  })

  it('prefixos casam com as chaves completas do mesmo salão e só delas', () => {
    expect(partialMatchKey(qk.agenda.dia('s1', '2026-10-29'), qk.agenda.dia.prefixo('s1'))).toBe(true)
    expect(partialMatchKey(qk.agenda.dia('s1', '2026-10-29'), qk.agenda.todas('s1'))).toBe(true)
    expect(partialMatchKey(qk.agenda.dia('s1', '2026-10-29'), qk.agenda.semana.prefixo('s1'))).toBe(false)
    expect(partialMatchKey(qk.agenda.dia('s2', '2026-10-29'), qk.agenda.todas('s1'))).toBe(false)
  })
})

describe('makeQueryClient', () => {
  it('usa staleTime de 30 s e refetchOnWindowFocus ligado', () => {
    const queries = makeQueryClient().getDefaultOptions().queries
    expect(queries?.staleTime).toBe(30_000)
    expect(STALE_TIME_PADRAO_MS).toBe(30_000)
    expect(queries?.refetchOnWindowFocus).toBe(true)
  })
})

describe('retryDeLeitura', () => {
  it('não repete erro de sessão, permissão ou validação', () => {
    expect(retryDeLeitura(0, new HttpError('unauthenticated', 401))).toBe(false)
    expect(retryDeLeitura(0, new HttpError('forbidden', 403))).toBe(false)
    expect(retryDeLeitura(0, new HttpError('validation', 422))).toBe(false)
  })

  it('repete rede e servidor até 2 vezes', () => {
    expect(retryDeLeitura(0, new HttpError('network'))).toBe(true)
    expect(retryDeLeitura(1, new HttpError('server', 500))).toBe(true)
    expect(retryDeLeitura(2, new HttpError('server', 500))).toBe(false)
  })
})

describe('manterDadoDoMesmoRecurso', () => {
  const anterior = { queryKey: qk.agenda.dia('s1', '2026-10-28') }

  it('mantém o dado ao trocar de dia no mesmo salão e recurso', () => {
    expect(manterDadoDoMesmoRecurso<number[]>(qk.agenda.dia('s1', '2026-10-29'))([1], anterior)).toEqual([1])
  })

  it('descarta o dado ao trocar de salão ou de recurso', () => {
    expect(manterDadoDoMesmoRecurso<number[]>(qk.agenda.dia('s2', '2026-10-28'))([1], anterior)).toBeUndefined()
    expect(manterDadoDoMesmoRecurso<number[]>(qk.agenda.semana('s1', '2026-W44'))([1], anterior)).toBeUndefined()
  })

  it('sem consulta anterior não há o que manter', () => {
    expect(manterDadoDoMesmoRecurso<number[]>(qk.agenda.dia('s1', 'x'))(undefined, undefined)).toBeUndefined()
  })
})
