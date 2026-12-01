import { describe, expect, it } from 'vitest'
import { agoraCivil } from '@/features/shared/formato'
import { dataExtensa, diasDaSemana, duracaoTexto, linkWhatsApp, somarDias, somarMinutos } from '@/features/shared/formato'

import { decodificarHoje } from '@/features/agenda/api/hoje-contract'
import { chegadas, equipeDoDia, montarRotina, saudacao } from '../model/hoje-model'
import { hojeBase } from '../../../../tests/helpers/ui/apoio'

describe('datas civis do Início', () => {
  it('soma minutos e dias sem usar o relógio do navegador', () => {
    expect(somarMinutos('2026-10-28T13:30', 45)).toBe('2026-10-28T14:15')
    expect(somarMinutos('2026-10-28T23:30', 45)).toBe('2026-10-29T00:15')
    expect(somarDias('2026-10-31', 1)).toBe('2026-11-01')
  })

  it('monta a semana de segunda a domingo e escreve a data como o lab', () => {
    expect(diasDaSemana('2026-10-28')).toEqual(['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01'])
    expect(dataExtensa('2026-10-28')).toBe('Quarta, 28 de outubro')
    expect(duracaoTexto(930)).toBe('15h30')
    expect(duracaoTexto(45)).toBe('45 min')
  })

  it('o "agora" vem do servidor no fuso do salão; sem fuso vale a convenção legada (UTC)', () => {
    const hoje = hojeBase()
    expect(agoraCivil(hoje).slice(0, 16)).toBe('2026-10-28T10:20')
    expect(saudacao(hoje)).toBe('Bom dia')
    expect(agoraCivil({ ...hoje, timeZone: null }).slice(0, 16)).toBe('2026-10-28T13:20')
    expect(saudacao({ ...hoje, agora: '2026-10-28T21:00:00.000Z' })).toBe('Boa noite')
  })
})

describe('contrato de hoje', () => {
  it('aceita o formato fechado e ignora campo a mais', () => {
    expect(decodificarHoje({ ...hojeBase(), extra: 1 }).data).toBe('2026-10-28')
  })

  it('campo que falta é erro, não zero', () => {
    const { amanha: _amanha, ...semAmanha } = hojeBase()
    void _amanha
    expect(() => decodificarHoje(semAmanha)).toThrow()
  })
})

describe('rotina do dia', () => {
  it('marca o momento atual pela hora do salão e conta só o que espera a equipe', () => {
    const rotina = montarRotina(hojeBase())
    expect(rotina.secoes.map((s) => [s.id, s.atual])).toEqual([['abrir', false], ['durante', true], ['fechar', false]])
    // sem confirmar (1) + faltas recentes (1) + na espera (1) + horários livres (1); o fim do dia ainda não pesa às 10:20.
    expect(rotina.abertas).toBe(4)
  })

  it('dia sem pendência mostra tudo em dia', () => {
    const hoje = hojeBase()
    hoje.naEspera = []
    hoje.lacunas = []
    hoje.proximas = hoje.proximas.map((p) => ({ ...p, confirmacao: 'confirmada' as const, cliente: { ...p.cliente, faltasRecentes: 0 } }))
    hoje.resumoHoje.semConfirmar = 0
    expect(montarRotina(hoje).abertas).toBe(0)
  })

  it('conta chegadas e usa a equipe do servidor, com quem está de folga no fim', () => {
    const hoje = hojeBase()
    expect(chegadas(hoje)).toEqual({ chegaram: 3, esperadas: 9 })
    expect(equipeDoDia(hoje).map((m) => [m.nome, m.estado, m.texto])).toEqual([
      ['Bruna Lima', 'livre', 'Livre · Carla às 10:30'],
      ['Camila Souza', 'atendendo', 'Atendendo Gabi · até 11:00'],
      ['Dani Alves', 'livre', 'Livre · Kátia às 11:00'],
      ['Lia Rocha', 'folga', 'Folga hoje'],
    ])
  })

  it('"Quem vem hoje" cita primeira visita e o texto do cuidado (gestora e recepção)', () => {
    const quemVem = montarRotina(hojeBase()).secoes[0].itens[0]
    expect(quemVem.sub).toBe('2 primeira visita (Íris) · 1 com cuidado (Carla: couro cabeludo sensível)')
  })

  it('sem o texto do cuidado no servidor, cita só o nome', () => {
    const hoje = hojeBase()
    delete hoje.resumoHoje.comCuidado
    expect(montarRotina(hoje).secoes[0].itens[0].sub).toBe('2 primeira visita (Íris) · 1 com cuidado (Carla)')
  })

  it('"sem confirmar" usa a contagem do servidor e os nomes de quem ainda vem; WhatsApp só com telefone', () => {
    const item = montarRotina(hojeBase()).secoes[0].itens[1]
    expect(item.titulo).toBe('3 clientes de hoje sem confirmar')
    expect(item.acao).toMatchObject({ tipo: 'confirmar', agendamentoId: 'ag-3', clienteNome: 'Débora Souza' })
    const semTelefone = hojeBase()
    semTelefone.proximas[2].cliente.telefone = null
    expect(montarRotina(semTelefone).secoes[0].itens[1].acao).toMatchObject({ whatsapp: null })
    expect(linkWhatsApp('(47) 99999-0000', 'oi')).toBe('https://wa.me/5547999990000?text=oi')
    expect(linkWhatsApp('123', 'oi')).toBeNull()
    // THY-60: com ou sem DDI o 55 entra uma vez só; DDD 55 (RS) continua ganhando o DDI.
    expect(linkWhatsApp('5547999990000')).toBe('https://wa.me/5547999990000')
    expect(linkWhatsApp('+55 (47) 99999-0000')).toBe('https://wa.me/5547999990000')
    expect(linkWhatsApp('47999990000')).toBe('https://wa.me/5547999990000')
    expect(linkWhatsApp('55999990000')).toBe('https://wa.me/5555999990000')
  })
})
