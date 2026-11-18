import { z } from 'zod'

/** `GET /api/profissional/servicos` (BR-PRO-004): serviços habilitados e ativos, com execuções finalizadas. */
export const servicosProfissionalSchema = z.object({
  servicos: z.array(
    z.object({
      id: z.string().min(1),
      nome: z.string(),
      precoBase: z.number(),
      duracaoMinutos: z.number(),
      totalExecucoes: z.number().int().nonnegative(),
    }),
  ),
  totalServicosSalao: z.number().int().nonnegative(),
})

export type ServicosProfissional = z.infer<typeof servicosProfissionalSchema>
export const decodificarServicosProfissional = (v: unknown): ServicosProfissional => servicosProfissionalSchema.parse(v)
export const URL_SERVICOS_PROFISSIONAL = '/api/profissional/servicos'
