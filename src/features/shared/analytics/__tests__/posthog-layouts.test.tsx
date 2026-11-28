import type { ReactNode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { headers, iniciarPostHog } = vi.hoisted(() => ({
  headers: vi.fn(),
  iniciarPostHog: vi.fn(),
}))
vi.mock('next/headers', () => ({ headers }))
vi.mock('@/app/app-document', () => ({
  AppDocument: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('@/features/shell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('../posthog', () => ({ iniciarPostHog }))
vi.mock('posthog-js', () => ({ default: { init: vi.fn() } }))

import LayoutLogado from '@/app/(logado)/layout'
import LayoutPublico from '@/app/(publico)/layout'

describe('entrada da observabilidade por layout', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('o layout logado inicia com os ids da sessão validada pelo proxy', async () => {
    headers.mockResolvedValue(new Headers({
      'x-user-id': 'equipe',
      'x-user-role': 'gestor',
      'x-salon-id': 'salao',
      'x-session-version': '1',
    }))
    render(await LayoutLogado({ children: <main>Área de trabalho</main> }))
    expect(iniciarPostHog).toHaveBeenCalledExactlyOnceWith({ id: 'equipe', papel: 'gestor', salonId: 'salao' }, expect.objectContaining({ init: expect.any(Function) }))
  })

  it('o layout logado sem sessão da equipe não inicia o SDK', async () => {
    headers.mockResolvedValue(new Headers({ cookie: 'fechou-session=valor-nao-validado' }))
    render(await LayoutLogado({ children: <main>Área de trabalho</main> }))
    expect(iniciarPostHog).not.toHaveBeenCalled()
  })

  it('o layout público não consulta sessão nem inicia o SDK', () => {
    render(<LayoutPublico><main>Minha reserva</main></LayoutPublico>)
    expect(headers).not.toHaveBeenCalled()
    expect(iniciarPostHog).not.toHaveBeenCalled()
  })
})
