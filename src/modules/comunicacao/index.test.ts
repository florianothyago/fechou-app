import { afterEach, expect, it, vi } from 'vitest'

vi.mock('./infrastructure/EvolutionWhatsAppGateway', { spy: true })
vi.mock('./infrastructure/WhatsAppGatewayMemoria', { spy: true })
vi.mock('./infrastructure/HttpWebhookMessagingGateway', { spy: true })

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

it.each(['false', 'true'])('compõe o serviço padrão sem Evolution com webhook=%s', async enabled => {
  vi.resetModules()
  vi.stubEnv('FECHOU_WEBHOOK_DELIVERY_ENABLED', enabled)

  const { EvolutionWhatsAppGateway } = await import('./infrastructure/EvolutionWhatsAppGateway')
  const { WhatsAppGatewayMemoria } = await import('./infrastructure/WhatsAppGatewayMemoria')
  const { HttpWebhookMessagingGateway } = await import('./infrastructure/HttpWebhookMessagingGateway')
  const { comunicacao } = await import('./index')

  expect(comunicacao).toBeDefined()
  expect(EvolutionWhatsAppGateway).not.toHaveBeenCalled()
  const gateway = enabled === 'true' ? HttpWebhookMessagingGateway : WhatsAppGatewayMemoria
  expect(gateway).toHaveBeenCalledTimes(1)
})
