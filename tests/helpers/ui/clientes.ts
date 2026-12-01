// Clientes de exemplo no formato de `GET /api/clientes`, em duas páginas de verdade (50 + 10). Não é um teste.
import type { Rotas } from './apoio'

export function linhaDeCliente(n: number, extra: Record<string, unknown> = {}) {
  const numero = String(n).padStart(3, '0')
  return {
    id: `c${numero}`,
    nome: `Cliente ${numero}`,
    telefone: `11987650${numero}`,
    ultimaVisita: '2026-01-15',
    visitas: 3,
    totalGasto: 300,
    ritmo: 'em_dia',
    cicloDias: 35,
    faltasRecentes: 0,
    aniversario: null,
    ...extra,
  }
}

/** Data local de hoje, `AAAA-MM-DD`. */
export function hojeLocal(deslocamentoEmDias = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + deslocamentoEmDias)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function duasPaginas(extraDaUltima: Record<string, unknown> = {}): Rotas {
  const primeira = Array.from({ length: 50 }, (_, i) => linhaDeCliente(i + 1))
  const segunda = Array.from({ length: 10 }, (_, i) => linhaDeCliente(i + 51, i === 9 ? { nome: 'Zuleica Prado', ...extraDaUltima } : {}))
  return {
    'GET /api/clientes': { status: 200, body: { itens: primeira, nextCursor: 'cur50' } },
    'GET /api/clientes?cursor=cur50': { status: 200, body: { itens: segunda, nextCursor: null } },
  }
}

export function fichaDeCliente(n: number, extra: Record<string, unknown> = {}) {
  return { ...linhaDeCliente(n), email: null, origem: null, optOutComunicacao: false, cuidados: [], anotacoes: [], historico: [], proximo: null, ...extra }
}
