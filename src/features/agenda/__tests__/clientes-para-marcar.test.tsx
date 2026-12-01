// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { definirTela, instalarRede, renderizar, SALAO } from '../../../../tests/helpers/ui/apoio'
import { duasPaginas } from '../../../../tests/helpers/ui/clientes'
import { ClientePicker } from '../screens/cliente-picker'

const tela = () => renderizar(<ClientePicker salaoId={SALAO} papel="recepcionista" valor={null} onChange={() => {}} />)
const buscar = (texto: string) => fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar cliente' }), { target: { value: texto } })

beforeEach(() => definirTela(true))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Cliente ao marcar horário (THY-59)', () => {
  it('encontra quem está depois da 50ª, sem convidar a cadastrar de novo', async () => {
    instalarRede(duasPaginas())
    tela()
    await screen.findByRole('button', { name: /Cliente 001/ })
    buscar('zuleica')
    expect(await screen.findByRole('button', { name: /Zuleica Prado/ })).toBeTruthy()
    expect(screen.queryByText('Ninguém com esse nome ou telefone.')).toBeNull()
  })

  it('resposta fora do formato é erro, não "ninguém com esse nome"', async () => {
    instalarRede({ 'GET /api/clientes': { status: 200, body: { erro: 'x' } } })
    tela()
    expect(await screen.findByText('Não foi possível buscar clientes')).toBeTruthy()
    expect(screen.queryByText('Ninguém com esse nome ou telefone.')).toBeNull()
  })
})
