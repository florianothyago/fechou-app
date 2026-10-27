// @vitest-environment jsdom
import React, { useEffect, useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  describeRetentionBlockReason,
  loadCrmCustomers,
  loadCrmRetentionQueue,
  saveCrmCustomer,
} from './clients/crm-client'
import {
  createCustomersController,
  type CustomersControllerDeps,
} from './clients/customers-controller'
import { CustomerListView } from './components/customer-views'

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

function HostedCustomersView(props: { deps?: CustomersControllerDeps }) {
  const [, setVersion] = useState(0)
  const [controller] = useState(() =>
    createCustomersController({
      ...props.deps,
      onChange: next => {
        setVersion(v => v + 1)
        props.deps?.onChange?.(next)
      },
    }),
  )
  const state = controller.getState()

  useEffect(() => {
    void controller.refreshList()
  }, [controller])

  return React.createElement(CustomerListView, {
    listState: state.listState,
    searchQuery: state.searchQuery,
    formOpen: state.formOpen,
    formDraft: state.formDraft,
    saving: state.saving,
    formError: state.formError,
    statusBanner: state.statusBanner,
    onSearchChange: query => controller.setSearchQuery(query),
    onOpenNew: () => controller.openCreateForm(),
    onCloseForm: () => controller.closeForm(),
    onUpdateDraft: fields => controller.updateDraft(fields),
    onSubmitForm: () => controller.submitForm(),
    onRetryList: () => void controller.refreshList(),
    onDismissBanner: () => controller.dismissBanner(),
  })
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('UI-07.A — clientes: client, controller e views com feedback persistente', () => {
  it('AC-U07.1: cadastro com 400, 401, 500 ou offline exibe erro claro sem fechar o formulário nem apagar dados', async () => {
    const fetchMock = vi
      .fn()
      // 1. GET inicial de /api/clientes
      .mockResolvedValueOnce(
        jsonResponse([{ id: 'c1', nome: 'Beatriz', telefone: '5511999990001', optOutComunicacao: false }]),
      )
      // 2. POST -> 400 validation
      .mockResolvedValueOnce(jsonResponse({ erro: 'Telefone inválido' }, 400))
      // 3. POST -> 401 unauthenticated
      .mockResolvedValueOnce(jsonResponse({ erro: 'Sessao expirada' }, 401))
      // 4. POST -> 500 server error
      .mockResolvedValueOnce(jsonResponse({ erro: 'Erro interno' }, 500))
      // 5. POST -> network offline
      .mockRejectedValueOnce(new TypeError('network down'))
      // 6. POST -> 201 sucesso
      .mockResolvedValueOnce(
        jsonResponse(
          { id: 'c2', nome: 'Larissa Gomes', telefone: '5511988887777', optOutComunicacao: false },
          201,
        ),
      )
      // 7. GET refresh após sucesso
      .mockResolvedValueOnce(
        jsonResponse([
          { id: 'c1', nome: 'Beatriz', telefone: '5511999990001', optOutComunicacao: false },
          { id: 'c2', nome: 'Larissa Gomes', telefone: '5511988887777', optOutComunicacao: false },
        ]),
      )
    vi.stubGlobal('fetch', fetchMock)

    render(React.createElement(HostedCustomersView))

    expect(await screen.findByText('Beatriz')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Novo/i }))

    const nameInput = screen.getByLabelText('Nome completo *') as HTMLInputElement
    const phoneInput = screen.getByLabelText('WhatsApp (opcional)') as HTMLInputElement

    fireEvent.change(nameInput, { target: { value: 'Larissa Gomes' } })
    fireEvent.change(phoneInput, { target: { value: '11988887777' } })

    // 400
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar Cliente' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Confira o nome e o telefone informados',
    )
    expect((screen.getByLabelText('Nome completo *') as HTMLInputElement).value).toBe(
      'Larissa Gomes',
    )

    // 401
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar Cliente' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('Sua sessão expirou'),
    )
    expect((screen.getByLabelText('WhatsApp (opcional)') as HTMLInputElement).value).toBe(
      '11988887777',
    )

    // 500
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar Cliente' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'O servidor encontrou uma falha ao salvar o cliente',
      ),
    )

    // Offline
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar Cliente' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('Sem conexão com o servidor'),
    )
    expect((screen.getByLabelText('Nome completo *') as HTMLInputElement).value).toBe(
      'Larissa Gomes',
    )

    // Agora o envio tem sucesso: fecha o formulário, exibe confirmação persistente e recarrega a lista real
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar Cliente' }))
    expect((await screen.findByRole('status')).textContent).toContain(
      'Cliente "Larissa Gomes" salvo com sucesso.',
    )
    expect(await screen.findByText('Larissa Gomes')).toBeTruthy()
    expect(screen.queryByLabelText('Nome completo *')).toBeNull()
  })

  it('AC-U07.1: falha de leitura inicial não mostra lista vazia enganosa e preserva lista anterior em falha de refresh', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ erro: 'Falha' }, 500))
      .mockResolvedValueOnce(
        jsonResponse([{ id: 'c10', nome: 'Patricia', telefone: '5511977776666', optOutComunicacao: false }]),
      )
      .mockResolvedValueOnce(jsonResponse({ erro: 'Falha no refresh' }, 500))
    vi.stubGlobal('fetch', fetchMock)

    render(React.createElement(HostedCustomersView))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText(/Lista de clientes indisponível/)).toBeTruthy()
    expect(screen.queryByText(/Nenhum cliente cadastrado/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Patricia')).toBeTruthy()
  })

  it('AC-U07.1: clients de clientes e fila de reativação validam DTOs e descrevem motivos de bloqueio', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse([{ id: 'c1', nome: 'Helena', telefone: '5511999991111', optOutComunicacao: false }]),
      )
      .mockResolvedValueOnce(
        jsonResponse({ id: 'c2', nome: 'Nova', telefone: '', optOutComunicacao: false }, 201),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          clientes: [
            {
              id: 'c1',
              nome: 'Helena',
              telefone: '5511999991111',
              cicloEsperadoDias: 30,
              origemCiclo: 'MEDIA_HISTORICA',
              diasSemVir: 45,
              atrasadaParaRetorno: true,
              elegivelParaDisparoReativacao: true,
              elegivel: true,
            },
          ],
          bloqueados: [
            {
              id: 'c3',
              nome: 'Bloqueada',
              telefone: '',
              cicloEsperadoDias: 60,
              origemCiclo: 'DEFAULT_SALAO',
              diasSemVir: null,
              atrasadaParaRetorno: false,
              elegivelParaDisparoReativacao: false,
              elegivel: false,
              motivoBloqueio: 'SEM_TELEFONE',
            },
          ],
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    await expect(loadCrmCustomers()).resolves.toHaveLength(1)
    await expect(saveCrmCustomer({ nome: 'Nova' })).resolves.toMatchObject({ id: 'c2' })
    const queue = await loadCrmRetentionQueue()
    expect(queue.clientes).toHaveLength(1)
    expect(queue.bloqueados).toHaveLength(1)
    expect(describeRetentionBlockReason('SEM_TELEFONE').label).toBe('Sem telefone válido')
    expect(describeRetentionBlockReason('OPT_OUT').label).toBe('Opt-out ativo')
  })
})
