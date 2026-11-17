import { expect, it } from 'vitest'
import { decodificarGrade } from '@/features/agenda/api/grade-contract'

it('preserva o identificador da cliente ao decodificar a grade', () => {
 const grade=decodificarGrade({dataISO:'2026-11-03',horaAbertura:'08:00',horaFechamento:'20:00',profissionais:[{profissionalId:'p',nome:'Ana',agendamentos:[{id:'a',clienteId:'c',cliente:'Bia',slotInicio:540,slotFim:600,servico:'Corte',adicionais:[],status:'agendado',duracaoMinutos:60,hora:'09:00'}]}]})
 expect(grade.profissionais[0].agendamentos[0].clienteId).toBe('c')
})
