import { afterEach, describe, expect, it, vi } from 'vitest'
import { EvolutionWhatsAppGateway } from './EvolutionWhatsAppGateway'

const config = {
  baseUrl: 'http://127.0.0.1:8085',
  instance: 'piloto-ficticio',
  apiKey: 'chave-ficticia',
  salonId: 'salao-1',
}

const input = {
  url: 'https://n8n.example.test/webhook',
  secret: 'segredo-do-webhook',
  key: 'confirmacao:1',
  payload: {
    canal: 'WHATSAPP_API',
    salonId: 'salao-1',
    destino: { telefoneE164: '5511900000000' },
    modelo: { nome: 'confirmacao' },
    texto: 'Sua reserva foi confirmada.',
  },
}

describe('EvolutionWhatsAppGateway', () => {
  afterEach(() => vi.unstubAllEnvs())

  it.each([undefined, 'false'])('mantém o transporte desligado com env %s', async enabled => {
    vi.stubEnv('FECHOU_WEBHOOK_DELIVERY_ENABLED', enabled)
    const fetcher = vi.fn<typeof fetch>()
    const gateway = new EvolutionWhatsAppGateway({ ...config, fetcher })

    await expect(gateway.send(input)).resolves.toEqual({
      ok: false,
      error: 'ENTREGA_EXTERNA_DESABILITADA',
    })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each([
    input.payload,
    { salonId: 'salao-1', telefone: '(11) 90000-0000', conteudo: 'Sua reserva foi confirmada.' },
  ])('envia apenas o texto renderizado ao destino fixo do salão', async payload => {
    vi.stubEnv('FECHOU_WEBHOOK_DELIVERY_ENABLED', 'true')
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ key: { id: 'wa-1' } }, { status: 201 }))
    const gateway = new EvolutionWhatsAppGateway({ ...config, fetcher })

    await expect(gateway.send({ ...input, payload })).resolves.toEqual({ ok: true })
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(
      'http://127.0.0.1:8085/message/sendText/piloto-ficticio',
      {
        method: 'POST',
        redirect: 'error',
        headers: { apikey: 'chave-ficticia', 'content-type': 'application/json' },
        body: JSON.stringify({ number: '5511900000000', text: 'Sua reserva foi confirmada.' }),
        signal: expect.any(AbortSignal),
      },
    )
  })

  it.each([
    { ...input.payload, salonId: 'outro-salao' },
    { ...input.payload, destino: { telefoneE164: '5511900000000@g.us' } },
    { ...input.payload, texto: ' ' },
  ])('rejeita payload fora do escopo ou inválido antes de acessar a rede', async payload => {
    vi.stubEnv('FECHOU_WEBHOOK_DELIVERY_ENABLED', 'true')
    const fetcher = vi.fn<typeof fetch>()
    const gateway = new EvolutionWhatsAppGateway({ ...config, fetcher })

    await expect(gateway.send({ ...input, payload })).resolves.toMatchObject({ ok: false })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each([
    { baseUrl: 'http://evolution.example.test' },
    { baseUrl: 'https://usuario@evolution.example.test' },
    { instance: '..' },
    { apiKey: '' },
  ])('rejeita configuração inválida antes de acessar a rede', async invalid => {
    vi.stubEnv('FECHOU_WEBHOOK_DELIVERY_ENABLED', 'true')
    const fetcher = vi.fn<typeof fetch>()
    const gateway = new EvolutionWhatsAppGateway({ ...config, ...invalid, fetcher })

    await expect(gateway.send(input)).resolves.toEqual({ ok: false, error: 'EVOLUTION_CONFIG_INVALIDA' })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each([400, 401, 403, 404, 408, 429, 500, 503])('classifica HTTP %s sem expor o corpo da resposta', async status => {
    vi.stubEnv('FECHOU_WEBHOOK_DELIVERY_ENABLED', 'true')
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response('dados privados', { status }))
    const gateway = new EvolutionWhatsAppGateway({ ...config, fetcher })

    await expect(gateway.send(input)).resolves.toEqual({
      ok: false,
      error: `EVOLUTION_HTTP_${status}`,
      ...([401, 403, 404].includes(status) ? {} : { uncertain: true }),
    })
  })

  it.each([() => Response.json({}), () => new Response('não é JSON')])('trata resposta sem recibo como resultado incerto', async response => {
    vi.stubEnv('FECHOU_WEBHOOK_DELIVERY_ENABLED', 'true')
    const gateway = new EvolutionWhatsAppGateway({ ...config, fetcher: vi.fn<typeof fetch>().mockResolvedValue(response()) })

    await expect(gateway.send(input)).resolves.toEqual({
      ok: false,
      error: 'EVOLUTION_RESPOSTA_INVALIDA',
      uncertain: true,
    })
  })

  it('trata falha de rede como resultado incerto e faz uma única tentativa', async () => {
    vi.stubEnv('FECHOU_WEBHOOK_DELIVERY_ENABLED', 'true')
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error('dados privados'))
    const gateway = new EvolutionWhatsAppGateway({ ...config, fetcher })

    await expect(gateway.send(input)).resolves.toEqual({
      ok: false,
      error: 'EVOLUTION_RESULTADO_INCERTO_REDE',
      uncertain: true,
    })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('aborta o transporte ao esgotar o tempo e devolve resultado incerto', async () => {
    vi.stubEnv('FECHOU_WEBHOOK_DELIVERY_ENABLED', 'true')
    const fetcher = vi.fn<typeof fetch>().mockImplementation((_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true })
      }),
    )
    const gateway = new EvolutionWhatsAppGateway({ ...config, fetcher, timeoutMs: 10 })

    await expect(gateway.send(input)).resolves.toEqual({
      ok: false,
      error: 'EVOLUTION_RESULTADO_INCERTO_TIMEOUT',
      uncertain: true,
    })
  })
})
