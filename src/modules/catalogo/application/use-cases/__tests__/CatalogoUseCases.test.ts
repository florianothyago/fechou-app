import type { TenantRequestContext } from '@/shared/http/tenant-context'
import { describe,expect,it,vi } from 'vitest'
import type { ICatalogoRepository } from '../../ports/ICatalogoRepository'
import { CatalogoUseCases } from '../CatalogoUseCases'

const ctx: TenantRequestContext = { salonId: 'salon-a', userId: 'manager', role: 'gestor', profissionalId: null }
const unexpected = (): never => { throw new Error('Unexpected persistence operation') }
function repository(overrides: Partial<ICatalogoRepository> = {}): ICatalogoRepository {
 return {
  listarProfissionais: unexpected, criarProfissional: unexpected, atualizarProfissional: unexpected, removerProfissional: unexpected,
  listarServicos: unexpected, criarServico: unexpected, atualizarServico: unexpected, removerServico: unexpected,
  listarAdicionais: unexpected, criarAdicional: unexpected, atualizarAdicional: unexpected, removerAdicional: unexpected,
  listarReguas: unexpected, criarRegua: unexpected, atualizarRegua: unexpected, removerRegua: unexpected,
  vincularUpsell: unexpected, desvincularUpsell: unexpected, listarReguasServico: unexpected, listarServicosProfissional: unexpected,
  ...overrides,
 }
}

describe('Catalog commands before persistence', () => {
 it('rejects missing fields, invalid amounts and contract types before calling the repository', () => {
  const create = vi.fn<ICatalogoRepository['criarServico']>()
  const useCases = new CatalogoUseCases(repository({ criarServico: create }))
  expect(() => useCases.criarServico(ctx, { precoBase: 50, duracaoMinutos: 30 })).toThrow()
  expect(() => useCases.criarServico(ctx, { nome: 'Corte', precoBase: -1, duracaoMinutos: 30 })).toThrow()
  expect(create).not.toHaveBeenCalled()
  expect(() => new CatalogoUseCases(repository()).criarProfissional(ctx, { nome: 'Ana', tipoVinculo: 'invalid' })).toThrow()
 })
 it('validates percentage ranges and commission modes without requiring Prisma', () => {
  const useCases = new CatalogoUseCases(repository())
  expect(() => useCases.criarRegua(ctx, { tipo: 'servico', tipoId: 's', nome: 'Padrão', percentualA: -1, percentualB: 1, percentualC: 100 })).toThrow()
  expect(() => useCases.criarAdicional(ctx, { nome: 'Extra', preco: 10, modoComissao: 'fixo', valorFixo: 11 })).toThrow()
  expect(() => useCases.removerRegua(ctx, { id: 'r', tipo: 'invalid' })).toThrow()
 })
 it('authorizes each command before persistence and preserves professional-only reads', async () => {
  const list = vi.fn<ICatalogoRepository['listarServicosProfissional']>().mockResolvedValue({ servicos: [], totalServicosSalao: 0 })
  const useCases = new CatalogoUseCases(repository({ listarServicosProfissional: list }))
  const professional = { ...ctx, role: 'profissional' as const, profissionalId: 'p' }
  expect(() => useCases.criarServico(professional, { nome: 'Corte', precoBase: 50, duracaoMinutos: 30 })).toThrow()
  expect(() => useCases.listarServicosProfissional(ctx)).toThrow()
  await expect(useCases.listarServicosProfissional(professional)).resolves.toEqual({ servicos: [], totalServicosSalao: 0 })
  expect(list).toHaveBeenCalledWith(professional)
 })
 it('delegates a valid command through its typed operation and preserves the result', async () => {
  const result = { id: 's', nome: 'Corte', precoBase: 50, duracaoMinutos: 30 }
  const create = vi.fn<ICatalogoRepository['criarServico']>().mockResolvedValue(result)
  const useCases = new CatalogoUseCases(repository({ criarServico: create }))
  await expect(useCases.criarServico(ctx, result)).resolves.toBe(result)
  expect(create).toHaveBeenCalledWith(ctx, result)
 })
})
