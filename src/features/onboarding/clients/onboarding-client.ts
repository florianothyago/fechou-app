import { z } from 'zod'
import { requestJson } from '@/features/shared/http/request-json'

const nonNegativeCount = z.number().int().nonnegative()

const onboardingStatusSchema = z.object({
  completo: z.boolean(),
  profissionais: nonNegativeCount,
  servicos: nonNegativeCount,
  reguas: nonNegativeCount,
  pendencias: z.array(z.string()).optional(),
  fusoConfirmado: z.boolean().optional(),
})

export type OnboardingReadiness = z.infer<typeof onboardingStatusSchema>

export function loadOnboardingReadiness(signal?: AbortSignal): Promise<OnboardingReadiness> {
  return requestJson(
    '/api/onboarding/status',
    value => onboardingStatusSchema.parse(value),
    { signal },
  )
}
