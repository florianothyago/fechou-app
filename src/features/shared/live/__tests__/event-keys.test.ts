import { partialMatchKey } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { qk } from '../../query/query-keys'
import { chavesDoEvento, EVENTO_PARA_CHAVES, EVENTO_TIPOS, lerEventoAoVivo } from '../event-keys'

// Cópia literal dos tipos de EventoAoVivo em API-CONTRACTS § Canal ao vivo (BE-LIVE).
// Se o contrato mudar, este teste falha até o mapa ser atualizado.
const TIPOS_DO_CONTRATO = [
  'agendamento.criado',
  'agendamento.alterado',
  'agendamento.confirmado',
  'agendamento.nao-compareceu',
  'atendimento.chegada',
  'atendimento.iniciado',
  'atendimento.concluido',
  'caixa.fechado',
  'despesa.lancada',
  'repasse.registrado',
  'mensagem.status',
  'lista-espera.vaga',
  'notificacao.nova',
]

const S = 'salao-1'

/** Chaves reais de cada tela, montadas pela fábrica `qk`. */
const TELAS = {
  inicio: qk.inicio.painel(S),
  agenda: qk.agenda.dia(S, '2026-10-29'),
  agendaSemana: qk.agenda.semana(S, '2026-W44'),
  clientes: qk.clientes.lista(S, null),
  ficha: qk.clientes.ficha(S, 'c1'),
  financeiroDia: qk.financeiro.dia(S, '2026-10-29'),
  financeiroVisao: qk.financeiro.painel(S, '2026-10'),
  despesas: qk.financeiro.despesas(S, '2026-10'),
  repasses: qk.financeiro.repasses(S, '2026-10'),
  financeiroMes: qk.financeiro.mes(S, '2026-10'),
  ganhos: qk.ganhos.resumo(S, '2026-10'),
  mensagens: qk.mensagens.lista(S, null),
  notificacoes: qk.notificacoes.lista(S),
} as const

type Tela = keyof typeof TELAS

function atingidas(tipo: (typeof EVENTO_TIPOS)[number]): Tela[] {
  const prefixos = chavesDoEvento(tipo, S)
  return (Object.keys(TELAS) as Tela[]).filter((tela) => prefixos.some((prefixo) => partialMatchKey(TELAS[tela], prefixo)))
}

describe('mapa evento → chaves', () => {
  it('cobre exatamente os tipos do contrato', () => {
    expect([...EVENTO_TIPOS].sort()).toEqual([...TIPOS_DO_CONTRATO].sort())
    expect(Object.keys(EVENTO_PARA_CHAVES).sort()).toEqual([...TIPOS_DO_CONTRATO].sort())
  })

  it('todo tipo devolve ao menos uma chave, sempre começando pelo salão', () => {
    for (const tipo of EVENTO_TIPOS) {
      const chaves = chavesDoEvento(tipo, S)
      expect(chaves.length).toBeGreaterThan(0)
      for (const chave of chaves) expect(chave[0]).toBe(S)
    }
  })

  it('evento de um salão nunca atinge chave de outro', () => {
    for (const tipo of EVENTO_TIPOS) {
      const outro = qk.agenda.dia('outro-salao', '2026-10-29')
      expect(chavesDoEvento(tipo, S).some((prefixo) => partialMatchKey(outro, prefixo))).toBe(false)
    }
  })

  // Tabela do cartão dados-ao-vivo.md (as chaves reais da fábrica são o juiz).
  it.each([
    ['agendamento.criado', ['inicio', 'agenda', 'agendaSemana', 'clientes', 'ficha']],
    ['agendamento.alterado', ['inicio', 'agenda', 'agendaSemana', 'clientes', 'ficha']],
    ['agendamento.confirmado', ['inicio', 'agenda', 'agendaSemana']],
    ['atendimento.chegada', ['inicio', 'agenda', 'agendaSemana']],
    ['atendimento.concluido', ['inicio', 'agenda', 'agendaSemana', 'financeiroDia', 'financeiroVisao', 'financeiroMes', 'ganhos']],
    ['caixa.fechado', ['financeiroDia', 'financeiroVisao', 'despesas']],
    ['despesa.lancada', ['financeiroDia', 'financeiroVisao', 'financeiroMes', 'despesas']],
    ['repasse.registrado', ['repasses', 'financeiroMes', 'ganhos']],
    ['mensagem.status', ['ficha', 'mensagens']],
    ['lista-espera.vaga', ['agenda', 'agendaSemana', 'notificacoes']],
  ] as const)('%s atualiza %j', (tipo, esperado) => {
    expect(atingidas(tipo).sort()).toEqual([...esperado].sort())
  })

  it('tipos só do contrato seguem a família mais próxima', () => {
    expect(atingidas('agendamento.nao-compareceu').sort()).toEqual(['agenda', 'agendaSemana', 'clientes', 'ficha', 'inicio'])
    expect(atingidas('atendimento.iniciado').sort()).toEqual(['agenda', 'agendaSemana', 'inicio'])
    expect(atingidas('notificacao.nova')).toEqual(['notificacoes'])
  })

  it('evento financeiro não toca em agenda nem em clientes', () => {
    const tocadas = atingidas('caixa.fechado')
    expect(tocadas).not.toContain('agenda')
    expect(tocadas).not.toContain('clientes')
  })
})

describe('lerEventoAoVivo', () => {
  const valido = { id: '10', tipo: 'caixa.fechado', recurso: 'caixa', recursoId: 'cx1', ocorridoEm: '2026-10-29T12:00:00.000Z' }

  it('lê JSON válido', () => {
    expect(lerEventoAoVivo(JSON.stringify(valido))).toEqual(valido)
  })

  it('ignora JSON quebrado, tipo desconhecido e campos faltando', () => {
    expect(lerEventoAoVivo('{')).toBeNull()
    expect(lerEventoAoVivo(JSON.stringify({ ...valido, tipo: 'outro.coisa' }))).toBeNull()
    expect(lerEventoAoVivo(JSON.stringify({ ...valido, id: undefined }))).toBeNull()
    expect(lerEventoAoVivo(null)).toBeNull()
    expect(lerEventoAoVivo('42')).toBeNull()
  })

  it('descarta campos extras (o canal não deveria trazer dado pessoal, mas nada além do contrato passa)', () => {
    const lido = lerEventoAoVivo(JSON.stringify({ ...valido, nomeCliente: 'Ana' }))
    expect(lido).toEqual(valido)
  })
})
