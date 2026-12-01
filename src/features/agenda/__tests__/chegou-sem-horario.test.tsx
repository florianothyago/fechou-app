// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { corpoMe, definirTela, hojeBase, instalarRede, renderizar, SALAO } from '../../../../tests/helpers/ui/apoio'
import { decodificarBalcao } from '../api/agenda-contract'
import { PainelChegouSemHorario } from '../screens/painel-chegou-sem-horario'

const CATALOGO = 'GET /api/agenda/publica?slug=salao-teste'
const profissionais = [{ id: 'p-camila', nome: 'Camila Souza' }]
const tela = (extra: Partial<React.ComponentProps<typeof PainelChegouSemHorario>> = {}) =>
  renderizar(
    <PainelChegouSemHorario open onClose={() => {}} salaoId={SALAO} profissionais={profissionais} balcao={decodificarBalcao(hojeBase())} agoraMin={11 * 60} onEscolher={() => {}} {...extra} />,
  )
const catalogo = { status: 200, body: { servicos: [{ id: 's-esc', nome: 'Escova', precoBase: 60, duracaoMinutos: 45 }] } }

beforeEach(() => definirTela(true))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Chegou sem horário (THY-59)', () => {
  it('catálogo com erro não diz "nenhum serviço cabe"; tentar de novo mostra os serviços', async () => {
    let falhar = true
    instalarRede({ 'GET /api/auth/me': { status: 200, body: corpoMe() }, [CATALOGO]: () => (falhar ? { status: 403, body: { erro: 'x' } } : catalogo) })
    tela()
    expect(await screen.findByText('Não foi possível carregar os serviços')).toBeTruthy()
    expect(screen.queryByText('nenhum serviço cabe nesse tempo')).toBeNull()
    falhar = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: /Escova · 45 min/ })).toBeTruthy()
  })

  it('sessão com erro também aparece, em vez de carregar para sempre', async () => {
    let falhar = true
    instalarRede({ 'GET /api/auth/me': () => (falhar ? { status: 403, body: { erro: 'x' } } : { status: 200, body: corpoMe() }), [CATALOGO]: catalogo })
    tela()
    expect(await screen.findByText('Não foi possível carregar os serviços')).toBeTruthy()
    falhar = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: /Escova · 45 min/ })).toBeTruthy()
  })

  it('enquanto o catálogo carrega não afirma que nada cabe', async () => {
    instalarRede({ 'GET /api/auth/me': { status: 200, body: corpoMe() }, [CATALOGO]: () => new Promise<never>(() => {}) })
    tela()
    await screen.findByRole('dialog')
    expect(screen.queryByText('nenhum serviço cabe nesse tempo')).toBeNull()
  })

  it('sem os horários do dia oferece tentar de novo', async () => {
    const tentar = vi.fn()
    instalarRede({ 'GET /api/auth/me': { status: 200, body: corpoMe() }, [CATALOGO]: catalogo })
    tela({ balcao: null, onTentarDeNovo: tentar })
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(tentar).toHaveBeenCalledOnce()
  })
})
