import { describe,expect,it,vi } from 'vitest'
import type { IAgendaReadRepository } from '../../ports/IAgendaReadRepository'
import { availability } from '../availability'
import { catalog } from '../catalog'
import { grid } from '../grid'
import { professionalAgenda } from '../professionalAgenda'
import { list } from '../list'
import { day } from '../day'
import { month } from '../month'

function repository(): IAgendaReadRepository {
 return {
  salonBySlug: vi.fn().mockResolvedValue({ id: 'resolved-tenant', nome: 'Studio', slug: 'studio', horaAbertura: 480, horaFechamento: 600 }),
  salonById: vi.fn().mockResolvedValue(null),
  professional: vi.fn().mockResolvedValue({ id: 'p', nome: 'Ana', tipoVinculo: 'comissionada' }),
  professionals: vi.fn().mockResolvedValue([{ id: 'p', nome: 'Ana', tipoVinculo: 'comissionada' }]),
  services: vi.fn().mockResolvedValue([]), appointments: vi.fn().mockResolvedValue([]), dates: vi.fn().mockResolvedValue([]),
  publicBookingById: vi.fn().mockResolvedValue(null),
 }
}
describe('Agenda reads through application ports', () => {
 it('keeps civil day, month and availability in salon wall time across UTC day boundaries', async () => {
  const repo = repository()
  const appointment = { id: 'a', clienteId: 'c', profissionalId: 'p', servicoId: 'svc', dataHora: new Date('2026-10-29T09:00:00Z'), status: 'agendado', observacoes: null, duracaoMinutos: 60, cliente: { nome: 'Cliente', telefone: '' }, profissional: { nome: 'Ana' }, servico: { id: 'svc', nome: 'Corte', precoBase: 0, duracaoMinutos: 60 }, adicionais: [] }
  vi.mocked(repo.salonBySlug).mockResolvedValue({ id: 's', nome: 'Studio', slug: 'studio', horaAbertura: 480, horaFechamento: 660, timeZone: 'America/Sao_Paulo' })
  vi.mocked(repo.appointments).mockResolvedValue([appointment])
  vi.mocked(repo.dates).mockResolvedValue([{ dataHora: appointment.dataHora }])
  const ctx = { salonId: 's', userId: 'u', role: 'gestor' as const, profissionalId: null }
  expect((await day(ctx, { data: '2026-10-29' }, repo)).agendamentos[0].horario).toBe('09:00')
  expect(repo.appointments).toHaveBeenLastCalledWith(expect.objectContaining({ start: new Date('2026-10-29T00:00:00Z'), end: new Date('2026-10-30T00:00:00Z') }))
  expect((await month(ctx, { inicio: '2026-10-01', fim: '2026-10-31' }, repo)).dias).toEqual([29])
  expect(repo.dates).toHaveBeenLastCalledWith(expect.objectContaining({ start: new Date('2026-10-01T00:00:00Z'), end: new Date('2026-11-01T00:00:00Z') }))
  expect((await availability(ctx, { slug: 'studio', profissionalId: 'p', data: '2026-10-29', duracaoServico: '60' }, repo)).slots).toEqual(['08:00', '10:00'])
 })
 it('uses the salon civil date for default grid and professional agenda', async () => {
  vi.useFakeTimers()
  try {
   vi.setSystemTime(new Date('2026-10-30T01:00:00Z'))
   const repo = repository()
   vi.mocked(repo.salonById).mockResolvedValue({ id: 's', nome: 'Studio', slug: 'studio', horaAbertura: 480, horaFechamento: 600, timeZone: 'America/Sao_Paulo' })
   const ctx = { salonId: 's', userId: 'u', role: 'profissional' as const, profissionalId: 'p' }
   const grade = await grid(ctx, {}, repo)
   const propria = await professionalAgenda(ctx, {}, repo)
   expect(grade.dataISO).toBe('2026-10-29')
   expect(propria.periodo).toEqual({ inicio: '2026-10-29', fim: '2026-10-29' })
   await list(ctx, {}, repo)
   expect(repo.appointments).toHaveBeenLastCalledWith(expect.objectContaining({ start: new Date('2026-10-29T00:00:00Z'), end: new Date('2026-10-30T00:00:00Z') }))
  } finally { vi.useRealTimers() }
 })
 it('keeps UTC legacy behavior without a salon timezone and distinguishes timezones', async () => {
  vi.useFakeTimers()
  try {
   vi.setSystemTime(new Date('2026-10-30T01:00:00Z'))
   const repo = repository()
   const salon = { id: 's', nome: 'Studio', slug: 'studio', horaAbertura: 480, horaFechamento: 600 }
   const ctx = { salonId: 's', userId: 'u', role: 'gestor' as const, profissionalId: null }
   vi.mocked(repo.salonById).mockResolvedValue({ ...salon, timeZone: null })
   expect((await grid(ctx, {}, repo)).dataISO).toBe('2026-10-30')
   vi.mocked(repo.salonById).mockResolvedValue({ ...salon, timeZone: 'America/Manaus' })
   expect((await grid(ctx, {}, repo)).dataISO).toBe('2026-10-29')
   vi.mocked(repo.salonById).mockResolvedValue({ ...salon, timeZone: 'Asia/Tokyo' })
   expect((await grid(ctx, {}, repo)).dataISO).toBe('2026-10-30')
  } finally { vi.useRealTimers() }
 })
 it('only exposes the customer telephone in the grid to managers and receptionists', async () => {
  const repo=repository()
  vi.mocked(repo.salonById).mockResolvedValue({id:'s',nome:'Studio',slug:'studio',horaAbertura:480,horaFechamento:600})
  vi.mocked(repo.appointments).mockResolvedValue([{id:'a',clienteId:'c',profissionalId:'p',servicoId:'svc',dataHora:new Date('2026-10-29T09:00:00Z'),status:'agendado',observacoes:null,duracaoMinutos:60,cliente:{nome:'Cliente',telefone:'11999999999'},profissional:{nome:'Ana'},servico:{id:'svc',nome:'Corte',precoBase:10,duracaoMinutos:60},adicionais:[]}])
  for(const role of ['gestor','recepcionista','profissional'] as const){
   const result=await grid({salonId:'s',userId:'u',role,profissionalId:role==='profissional'?'p':null},{data:'2026-10-29'},repo)
   const appointment=result.profissionais[0].agendamentos[0]
   if(role==='profissional'){expect(appointment).not.toHaveProperty('clienteTelefone');expect(appointment).not.toHaveProperty('clienteId')}
   else {expect(appointment).toHaveProperty('clienteTelefone','11999999999');expect(appointment).toHaveProperty('clienteId','c')}
  }
 })
 it('resolves the public tenant before consulting slots, ignoring private context', async () => {
  const repo = repository()
  const result = await availability({ salonId: 'forged', userId: 'u', role: 'gestor', profissionalId: null }, { slug: 'studio', profissionalId: 'p', data: '2026-10-26', duracaoServico: '60' }, repo)
  expect(result.slots).toEqual(['08:00', '08:30', '09:00'])
  expect(repo.professional).toHaveBeenCalledWith('resolved-tenant', 'p')
  expect(repo.appointments).toHaveBeenCalledWith(expect.objectContaining({ salonId: 'resolved-tenant', profissionalId: 'p', occupiedOnly: true }))
 })
 it('projects public fields without exposing the persistence read model', async () => {
  const result = await catalog(null, { slug: 'studio', profissional: 'p' }, repository())
  expect(result.profissionais).toEqual([{ id: 'p', nome: 'Ana' }])
  expect(result.profissionalDedicada).toEqual({ id: 'p', nome: 'Ana' })
 })
 it('propagates storage failure rather than reporting an empty successful catalog', async () => {
  const repo = repository()
  const failure = new Error('storage unavailable')
  vi.mocked(repo.services).mockRejectedValue(failure)
  await expect(catalog(null, { slug: 'studio' }, repo)).rejects.toBe(failure)
 })
})
