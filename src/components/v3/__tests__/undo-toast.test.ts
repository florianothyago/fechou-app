// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { Toaster } from '@/components/ui/sonner'
import { UNDO_DURATION_MS, toastUndo } from '@/components/v3'

import { h, installDomStubs } from './harness'

beforeAll(installDomStubs)
afterEach(() => {
  vi.restoreAllMocks()
  act(() => {
    toast.dismiss()
  })
})

describe('toastUndo', () => {
  it('mostra a mensagem com Desfazer e chama o comando uma única vez', async () => {
    render(h(Toaster))
    const onUndo = vi.fn()
    act(() => {
      toastUndo('Carla marcada como não veio', onUndo)
    })
    expect(await screen.findByText('Carla marcada como não veio')).toBeTruthy()
    const undo = screen.getByRole('button', { name: /Desfazer/ })
    expect(undo.className).toContain('min-h-11')
    fireEvent.click(undo)
    expect(onUndo).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByText('Carla marcada como não veio')).toBeNull(), { timeout: 2000 })
  })

  it('dura 5 segundos', () => {
    expect(UNDO_DURATION_MS).toBe(5000)
    const spy = vi.spyOn(toast, 'custom')
    act(() => {
      toastUndo('msg', () => {})
    })
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0][1]).toMatchObject({ duration: 5000 })
  })
})
