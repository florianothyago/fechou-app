import { describe,expect,it,vi } from 'vitest'
import type { IClientesRepository,RetentionCandidate } from '../../ports/IClientesRepository'
import { ClientesUseCases } from '../ClientesUseCases'

const ctx = { salonId: 's', userId: 'u', role: 'gestor' as const, profissionalId: null }
const now = new Date('2026-10-26T12:00:00Z')
function candidate(id: string, lastVisit: string, optOut = false): RetentionCandidate {
 return { id, nome: id, telefone: '11988887777', retention: { ativo: true, optOutComunicacao: optOut, telefone: '11988887777', datasVisitasFinalizadasUTC: [new Date(lastVisit)], temAgendamentoFuturoAtivo: false, dataUltimoDisparoPromoOuReativacaoUTC: null, hojeUTC: now } }
}
function repository(candidates: RetentionCandidate[]): IClientesRepository {
 const unexpected = (): never => { throw new Error('Unexpected operation') }
 return { list: unexpected, unitOfWork: unexpected, save: unexpected, historyData: unexpected, history: unexpected, retentionCandidates: vi.fn().mockResolvedValue(candidates) }
}
describe('Customer retention orchestration', () => {
 it('applies eligibility and ordering in application using domain policy', async () => {
  const repo = repository([candidate('recent', '2026-09-01'), candidate('late', '2026-07-01'), candidate('oldest', '2026-05-01'), candidate('opt-out', '2026-05-01', true)])
  const result = await new ClientesUseCases(repo).queue(ctx, now)
  expect(result.clientes.map(c => c.id)).toEqual(['oldest', 'late'])
  expect(result.bloqueados.map(c => c.motivoBloqueio)).toEqual(['DENTRO_DO_CICLO', 'OPT_OUT'])
  expect(repo.retentionCandidates).toHaveBeenCalledWith(ctx, now)
 })
 it('rejects a professional before loading private retention data', async () => {
  const repo = repository([])
  await expect(new ClientesUseCases(repo).queue({ ...ctx, role: 'profissional', profissionalId: 'p' }, now)).rejects.toThrow()
  expect(repo.retentionCandidates).not.toHaveBeenCalled()
 })
})
