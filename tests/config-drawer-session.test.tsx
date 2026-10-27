import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpError } from '@/features/shared/http/request-json'

const mocks = vi.hoisted(() => ({
  requestJson: vi.fn(),
  useSession: vi.fn(),
  clearSessionCommands: vi.fn(),
}))

vi.mock('@/features/shared/http/request-json', async () => {
  const actual = await vi.importActual<typeof import('@/features/shared/http/request-json')>('@/features/shared/http/request-json')
  return { ...actual, requestJson: mocks.requestJson }
})
vi.mock('@/hooks/useSession', () => ({ useSession: mocks.useSession }))
vi.mock('@/features/shared/commands/session-command-storage', () => ({ clearSessionCommands: mocks.clearSessionCommands }))

import { ConfigDrawer } from '@/components/config-drawer'

const account = {
  id: 'authenticated-user',
  salonId: 'authenticated-salon',
  role: 'gestor',
  profissionalId: null,
  nome: 'Gestora',
  email: 'gestora@example.test',
  salonNome: 'Salao',
  slug: 'public-slug',
}
const scope = { salonId: 'authenticated-salon', userId: 'authenticated-user' }

describe('ConfigDrawer session actions', () => {
  beforeEach(() => {
    mocks.requestJson.mockReset()
    mocks.useSession.mockReturnValue({ user: account, userName: account.nome, scope, loading: false, error: null, reload: vi.fn() })
    mocks.clearSessionCommands.mockReset()
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({}) })))
  })

  it('keeps the current account scope when logout HTTP fails', async () => {
    mocks.requestJson.mockRejectedValue(new HttpError('network'))
    render(<ConfigDrawer open onOpenChange={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível conectar ao servidor.')
    expect(mocks.clearSessionCommands).not.toHaveBeenCalled()
    expect(mocks.requestJson).toHaveBeenCalledWith('/api/auth/logout', expect.any(Function), { method: 'POST' })
  })

  it('clears exactly the authenticated account scope after successful logout', async () => {
    mocks.requestJson.mockResolvedValue(true)
    render(<ConfigDrawer open onOpenChange={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(mocks.clearSessionCommands).toHaveBeenCalledTimes(1))
    expect(mocks.clearSessionCommands).toHaveBeenCalledWith(scope)
  })
})
