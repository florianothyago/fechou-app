import { z } from 'zod'

export type PeriodoParceria = 'dia' | 'semana' | 'mes'

export const parceriasSchema = z.object({
  periodo: z.object({ de: z.string(), ate: z.string() }).passthrough(),
  faturamento: z.number(),
  salao: z.number(),
  comissionadas: z.number(),
  sublocadas: z.number(),
})
export type Parcerias = z.infer<typeof parceriasSchema>
