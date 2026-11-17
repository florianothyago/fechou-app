import { z } from 'zod'

const minutoDoDia = z.number().int().min(0).max(1440)

/**
 * O que o Perfil usa de `GET /api/profissional/me` (M4.BE-GANHOS-LAB): link pessoal pronto (`/{slug}/{apelido}` ou,
 * sem apelido, `/{slug}/agendar?profissional=id`), especialidade e escala efetiva (própria dentro do horário do salão).
 * Saldo e vínculo ficam fora da tela (Ganhos mostra o saldo).
 */
const perfilSchema = z.object({
  profissional: z.object({ id: z.string().min(1), nome: z.string().min(1) }),
  salao: z.object({ nome: z.string() }),
  linkPessoal: z.string().startsWith('/'),
  especialidade: z.string().nullable(),
  escala: z.array(z.object({ diaSemana: z.number().int().min(0).max(6), abreMin: minutoDoDia.nullable(), fechaMin: minutoDoDia.nullable() })),
  resumo: z.object({ servicosVinculados: z.array(z.object({ id: z.string().min(1), nome: z.string() })) }),
})

export type PerfilDaProfissional = z.infer<typeof perfilSchema>

export function decodificarPerfil(entrada: unknown): PerfilDaProfissional {
  return perfilSchema.parse(entrada)
}
