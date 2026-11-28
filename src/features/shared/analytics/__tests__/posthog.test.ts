import { existsSync } from 'node:fs'
import posthog, { type CaptureResult, type PostHogConfig } from 'posthog-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const sdk = vi.hoisted(() => ({
  init: vi.fn<(token: string, config: Partial<PostHogConfig>) => void>(),
  identify: vi.fn(),
  capture: vi.fn(),
  captureException: vi.fn(),
  stopSessionRecording: vi.fn(),
  reset: vi.fn(),
}))
vi.mock('posthog-js', () => ({ default: sdk }))

const usuario = { id: 'equipe', salonId: 'salao', papel: 'profissional' } as const

describe('PostHog no navegador', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN', 'phc_teste')
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_HOST', 'https://us.i.posthog.com')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('separa a área logada das páginas públicas em documentos diferentes', () => {
    expect(existsSync('src/instrumentation-client.ts')).toBe(false)
    expect(existsSync('src/app/layout.tsx')).toBe(false)
    expect(existsSync('src/app/(logado)/layout.tsx')).toBe(true)
    expect(existsSync('src/app/(publico)/layout.tsx')).toBe(true)
    for (const pagina of ['[slug]/agendar', '[slug]/reagendar/[id]', '[slug]/[apelido]', 'login', 'aceitar-convite']) {
      expect(existsSync(`src/app/(publico)/${pagina}/page.tsx`)).toBe(true)
    }
  })

  it('importar a captura de erros global antes de autenticar não inicia nem envia ao SDK', async () => {
    const analytics = await import('../posthog')
    analytics.capturarErroCliente(new Error('erro público'))
    analytics.registrarEvento('appointment_created')
    expect(sdk.init).not.toHaveBeenCalled()
    expect(sdk.captureException).not.toHaveBeenCalled()
    expect(sdk.capture).not.toHaveBeenCalled()
  })

  it('inicia uma única vez no documento logado e identifica só por ids e papel', async () => {
    const analytics = await import('../posthog')
    analytics.iniciarPostHog(usuario, posthog)
    analytics.iniciarPostHog(usuario, posthog)
    analytics.registrarEvento('appointment_created')
    expect(sdk.init).toHaveBeenCalledOnce()
    expect(sdk.identify).toHaveBeenCalledExactlyOnceWith('equipe', { salon_id: 'salao', papel: 'profissional' })
    expect(sdk.capture).toHaveBeenCalledExactlyOnceWith('appointment_created', {})
    analytics.encerrarIdentificacao()
    expect(sdk.reset).toHaveBeenCalledOnce()
    expect(sdk.stopSessionRecording).toHaveBeenCalledOnce()
    analytics.capturarErroCliente(new Error('sessão encerrada'))
    expect(sdk.captureException).not.toHaveBeenCalled()
  })

  it('before_send mascara caminhos e remove consultas também nas propriedades iniciais da pessoa', async () => {
    const analytics = await import('../posthog')
    analytics.iniciarPostHog(usuario, posthog)
    const beforeSend = sdk.init.mock.calls[0][1].before_send
    if (typeof beforeSend !== 'function') throw new Error('before_send ausente')
    const evento: CaptureResult = {
      uuid: 'teste',
      event: '$pageview',
      properties: {
        $current_url: 'https://fechou.test/salao/reagendar/falso?token=falso',
        $pathname: '/salao/reagendar/falso/continuacao',
        $referrer: 'https://fechou.test/aceitar-convite?token=falso&c=falso',
        $initial_current_url: 'https://fechou.test/salao/reagendar/falso',
        $set_once: { $initial_current_url: 'https://fechou.test/salao/reagendar/falso' },
        $session_entry_url: 'https://fechou.test/salao/prefil?c=falso',
        papel: 'profissional',
      },
    }

    expect(beforeSend(evento)?.properties).toEqual({
      $current_url: 'https://fechou.test/salao/reagendar/[redigido]',
      $pathname: '/salao/reagendar/[redigido]',
      $referrer: 'https://fechou.test/aceitar-convite',
      $initial_current_url: 'https://fechou.test/salao/reagendar/[redigido]',
      $set_once: { $initial_current_url: 'https://fechou.test/salao/reagendar/[redigido]' },
      $session_entry_url: 'https://fechou.test/salao/prefil',
      papel: 'profissional',
    })
    analytics.encerrarIdentificacao()
    expect(beforeSend(evento)).toBeNull()
  })

  it('before_send remove a mensagem de toda exceção e mantém tipo e frames', async () => {
    const analytics = await import('../posthog')
    analytics.iniciarPostHog(usuario, posthog)
    const beforeSend = sdk.init.mock.calls[0][1].before_send
    if (typeof beforeSend !== 'function') throw new Error('before_send ausente')
    const stacktrace = { frames: [{ filename: 'agenda.tsx', lineno: 12, function: 'salvar' }] }
    const resultado = beforeSend({
      uuid: 'teste', event: '$exception',
      properties: { $exception_list: [
        { type: 'TypeError', value: 'Cliente fictícia', stacktrace },
        { type: 'Error', value: 'Telefone fictício' },
      ] },
    })
    expect(resultado?.properties.$exception_list).toEqual([
      { type: 'TypeError', value: '', stacktrace },
      { type: 'Error', value: '' },
    ])
  })

  it('carrega a captura do erro global apenas com import dinâmico', async () => {
    const { readFileSync } = await import('node:fs')
    const codigo = readFileSync('src/app/global-error.tsx', 'utf8')
    expect(codigo).toContain("import('@/features/shared/analytics/posthog')")
    expect(codigo).not.toContain("from '@/features/shared/analytics/posthog'")
    const moduloCompartilhado = readFileSync('src/features/shared/analytics/posthog.ts', 'utf8')
    expect(moduloCompartilhado).toContain("import type { CaptureResult, PostHog } from 'posthog-js'")
  })

  it('fixa a privacidade do replay no código e corta consultas e tokens das URLs de rede', async () => {
    const analytics = await import('../posthog')
    analytics.iniciarPostHog(usuario, posthog)
    const config = sdk.init.mock.calls[0][1]
    expect(config).toMatchObject({
      autocapture: false,
      mask_personal_data_properties: true,
      custom_personal_data_properties: ['token', 'c'],
      enable_recording_console_log: false,
      session_recording: {
        maskAllInputs: true, maskTextSelector: '*', blockSelector: 'img',
        recordBody: false, recordHeaders: false,
      },
    })

    const replay = config.session_recording!
    const entrada = {
      name: 'https://fechou.test/api/marcar-de-novo/falso?c=falso',
      duration: 3, entryType: 'resource', startTime: 1,
    }
    expect(replay.maskCapturedNetworkRequestFn?.(entrada)).toEqual({
      ...entrada, name: 'https://fechou.test/api/marcar-de-novo/[redigido]',
    })
    for (const atributo of ['aria-label', 'title', 'href', 'alt', 'placeholder']) {
      expect(replay.maskAttributeFn?.(atributo, 'Cliente fictícia')).toBe('[redigido]')
    }
    expect(replay.maskAttributeFn?.('class', 'botao')).toBe('botao')
  })

  it('deixa o token público vazio ao copiar o arquivo de exemplo', async () => {
    const { readFileSync } = await import('node:fs')
    expect(readFileSync('.env.example', 'utf8')).toMatch(/^NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=$/m)
  })
})
