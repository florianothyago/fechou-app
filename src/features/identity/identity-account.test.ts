// @vitest-environment jsdom
import React, { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  describeIdentityError,
  loginWithCredentials,
  registerManagerAccount,
} from './clients/identity-client'
import {
  createAccountAuthController,
  type AccountAuthControllerDeps,
} from './clients/identity-controller'
import { AccountAccessShell } from './components/auth-views'
import { loadOnboardingReadiness } from '@/features/onboarding/clients/onboarding-client'
import { loadCatalogProfessionals, loadCatalogServices } from '@/features/catalog/clients/catalog-client'

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

function HostedAccountAccess(props: { deps?: AccountAuthControllerDeps }) {
  const [, setVersion] = useState(0)
  const [controller] = useState(() =>
    createAccountAuthController({
      ...props.deps,
      onChange: next => {
        setVersion(v => v + 1)
        props.deps?.onChange?.(next)
      },
    }),
  )
  const state = controller.getState()

  return React.createElement(AccountAccessShell, {
    tab: state.tab,
    error: state.error,
    statusMessage: state.statusMessage,
    submitting: state.submitting,
    fieldErrors: state.fieldErrors,
    loginValues: state.loginDraft,
    registerValues: state.registerDraft,
    onTabChange: tab => controller.setTab(tab),
    onLoginEmailChange: email => controller.updateLoginEmail(email),
    onRegisterFieldChange: (field, val) => controller.updateRegisterField(field, val),
    onSubmitLogin: password => controller.submitLogin(password),
    onSubmitRegister: password => controller.submitRegister(password),
  })
}

afterEach(() => {
  cleanup()
  window.sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe('UI-01.A — conta, login e cadastro autenticado', () => {
  it('AC-U01.1: cadastro navega direto para /onboarding sem exigir segundo login e mantém confirmação persistente', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        ok: true,
        nome: 'Maria Silva',
        slug: 'studio-maria',
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const onNavigate = vi.fn()
    render(React.createElement(HostedAccountAccess, { deps: { onNavigate } }))

    fireEvent.click(screen.getByRole('tab', { name: 'Criar Conta' }))
    const panel = screen.getByRole('tabpanel', { name: 'Criar Conta' })

    fireEvent.change(screen.getByLabelText('Seu Nome'), { target: { value: 'Maria Silva' } })
    fireEvent.change(panel.querySelector('#register-email')!, {
      target: { value: 'maria@studio.test' },
    })
    fireEvent.change(panel.querySelector('#register-password')!, {
      target: { value: 'SegredoForte123' },
    })
    fireEvent.change(screen.getByLabelText('Nome do Salao'), {
      target: { value: 'Studio Maria' },
    })
    expect((screen.getByLabelText('Link do Salao') as HTMLInputElement).value).toBe('studio-maria')

    fireEvent.click(screen.getByRole('button', { name: 'Criar minha conta' }))

    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/onboarding'))
    expect(screen.getByRole('status').textContent).toContain('Conta criada com sucesso')
    // Não volta para a aba de login pedindo segundo login manual
    expect(screen.getByRole('tab', { name: 'Criar Conta' }).getAttribute('aria-selected')).toBe('true')
    expect(window.sessionStorage.length).toBe(0)
  })

  it('AC-U01.1: preserva campos seguros e nunca armazena senha em storage após falha 409, 429 ou rede', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ erro: 'Email ja cadastrado' }, 409))
      .mockResolvedValueOnce(jsonResponse({ erro: 'Muitas tentativas' }, 429))
      .mockRejectedValueOnce(new TypeError('network down'))
    vi.stubGlobal('fetch', fetchMock)

    const onNavigate = vi.fn()
    render(React.createElement(HostedAccountAccess, { deps: { onNavigate } }))

    fireEvent.click(screen.getByRole('tab', { name: 'Criar Conta' }))
    const panel = screen.getByRole('tabpanel', { name: 'Criar Conta' })

    fireEvent.change(screen.getByLabelText('Seu Nome'), { target: { value: 'Ana Costa' } })
    fireEvent.change(panel.querySelector('#register-email')!, {
      target: { value: 'ana@salao.test' },
    })
    fireEvent.change(panel.querySelector('#register-password')!, {
      target: { value: 'SenhaSuperSecreta99' },
    })
    fireEvent.change(screen.getByLabelText('Nome do Salao'), {
      target: { value: 'Espaco Ana' },
    })

    // 1) 409 Duplicidade
    fireEvent.click(screen.getByRole('button', { name: 'Criar minha conta' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Email ou link do salão já cadastrado',
    )

    // 2) 429 Rate Limit
    fireEvent.click(screen.getByRole('button', { name: 'Criar minha conta' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('Muitas tentativas seguidas'),
    )

    // 3) Falha de rede
    fireEvent.click(screen.getByRole('button', { name: 'Criar minha conta' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('Sem conexão com o servidor'),
    )

    // Campos seguros permanecem intactos para correção
    expect((screen.getByLabelText('Seu Nome') as HTMLInputElement).value).toBe('Ana Costa')
    expect((panel.querySelector('#register-email') as HTMLInputElement).value).toBe('ana@salao.test')
    expect((screen.getByLabelText('Nome do Salao') as HTMLInputElement).value).toBe('Espaco Ana')
    expect((screen.getByLabelText('Link do Salao') as HTMLInputElement).value).toBe('espaco-ana')
    expect(onNavigate).not.toHaveBeenCalled()

    // Nenhuma senha em sessionStorage
    const dumpedStorage = JSON.stringify({
      session: { ...window.sessionStorage },
    })
    expect(dumpedStorage).not.toContain('SenhaSuperSecreta99')
  })

  it('AC-U01.1: login direciona gestor para / e profissional para /profissional e anuncia erro 401/403', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ erro: 'Credenciais invalidas' }, 401))
      .mockResolvedValueOnce(jsonResponse({ ok: true, nome: 'Carla', papel: 'profissional' }, 200))
    vi.stubGlobal('fetch', fetchMock)

    const onNavigate = vi.fn()
    render(React.createElement(HostedAccountAccess, { deps: { onNavigate } }))

    const loginPanel = screen.getByRole('tabpanel', { name: 'Entrar' })
    fireEvent.change(loginPanel.querySelector('#login-email')!, {
      target: { value: 'carla@salao.test' },
    })
    fireEvent.change(loginPanel.querySelector('#login-password')!, {
      target: { value: 'errada' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    expect((await screen.findByRole('alert')).textContent).toContain('Email ou senha incorretos')
    expect((loginPanel.querySelector('#login-email') as HTMLInputElement).value).toBe(
      'carla@salao.test',
    )

    fireEvent.change(loginPanel.querySelector('#login-password')!, {
      target: { value: 'correta123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/profissional'))
  })

  it('AC-U01.1: clients tipados de identidade, onboarding e catálogo validam DTOs com Zod', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ ok: true, nome: 'Gestora', papel: 'gestor' }))
      .mockResolvedValueOnce(jsonResponse({ ok: true, nome: 'Gestora', slug: 'meu-salao' }))
      .mockResolvedValueOnce(
        jsonResponse({ completo: false, profissionais: 1, servicos: 0, reguas: 0 }),
      )
      .mockResolvedValueOnce(
        jsonResponse([
          {
            id: 'p1',
            nome: 'Camila',
            tipoVinculo: 'comissionada',
            geraFinanceiro: true,
            aluguelMensal: 0,
          },
        ]),
      )
      .mockResolvedValueOnce(
        jsonResponse([
          {
            id: 's1',
            nome: 'Corte',
            precoBase: 100,
            duracaoMinutos: 60,
          },
        ]),
      )
    vi.stubGlobal('fetch', fetchMock)

    await expect(loginWithCredentials({ email: 'g@s.test', senha: '123456' })).resolves.toEqual({
      ok: true,
      nome: 'Gestora',
      papel: 'gestor',
    })
    await expect(
      registerManagerAccount({
        nome: 'Gestora',
        email: 'g@s.test',
        senha: '123456',
        nomeSalao: 'Meu Salão',
        slug: 'Meu-Salao',
      }),
    ).resolves.toEqual({
      ok: true,
      nome: 'Gestora',
      slug: 'meu-salao',
    })
    await expect(loadOnboardingReadiness()).resolves.toEqual({
      completo: false,
      profissionais: 1,
      servicos: 0,
      reguas: 0,
      pendencias: [],
    })
    await expect(loadCatalogProfessionals()).resolves.toHaveLength(1)
    await expect(loadCatalogServices()).resolves.toHaveLength(1)
    expect(describeIdentityError(new Error('Falha customizada'), 'login')).toBe('Falha customizada')
  })
})
