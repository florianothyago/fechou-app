// @vitest-environment jsdom
import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CommandIntentStore } from '@/features/shared/commands/command-intent'
import { ClosingFlow, type ClosingAppointment } from './closing-flow'
import { ClosingRecoveryPanel, pendingClosingAppointmentIds } from './closing-recovery-panel'

const appointment: ClosingAppointment = {
  id: 'appointment-1', client: 'Ana', service: 'Corte', serviceId: 'service-1', price: 100, additions: ['Escova'],
}

describe('ClosingFlow', () => {
  it('sends a decoded close input and keeps the backend receipt visible after closing', async () => {
    const receipt = {
      agendamentoId: 'appointment-1', status: 'fechado', valorTotal: 115, valorCheio: 120,
      descontoAplicado: 5, gorjeta: 15, formaPagamento: 'pix', reguaUsada: 'Padrão',
      comissao: { fatiaA: 50, fatiaB: 30, fatiaC: 20, totalProfissional: 50, lucroSalao: 50 },
    }
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json(receipt))
    vi.stubGlobal('fetch', fetchMock)
    const onConfirmed = vi.fn()
    const onOpenChange = vi.fn()
    render(React.createElement(ClosingFlow, { appointment, actor: { role: 'profissional', profissionalId: 'professional-1' }, scope: { salonId: 'salon-1', userId: 'user-1' }, open: true, onOpenChange, onConfirmed }))

    fireEvent.change(await screen.findByLabelText('Gorjeta (R$)'), { target: { value: '15' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar fechamento' }))

    await waitFor(() => expect(onConfirmed).toHaveBeenCalledWith(receipt))
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST' })
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({ agendamentoId: 'appointment-1', valorGorjeta: 15 })
    expect(await screen.findByText(/115,00/)).toBeTruthy()
    expect(screen.getByText('Gorjeta').parentElement?.textContent).toContain('15,00')
    expect(screen.getByText('Total profissional').parentElement?.textContent).toContain('50,00')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('shows field validation and does not send an invalid amount', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json([]))
    vi.stubGlobal('fetch', fetchMock)
    render(React.createElement(ClosingFlow, { appointment, actor: { role: 'gestor' }, scope: { salonId: 'salon-1', userId: 'user-1' }, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }))
    fireEvent.change(await screen.findByLabelText('Valor cobrado (R$)'), { target: { value: 'abc' } })
    await waitFor(() => expect((screen.getByRole('button', { name: 'Confirmar fechamento' }) as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar fechamento' }))
    expect(await screen.findByText('Informe um valor monetário válido.')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('recovers an uncertain close after remount and retries with the stored key', async () => {
    window.sessionStorage.clear()
    const recoverableAppointment = { ...appointment, id: 'recoverable-appointment' }
    const receipt = {
      agendamentoId: recoverableAppointment.id, status: 'fechado', valorTotal: 100, valorCheio: 100,
      descontoAplicado: 0, gorjeta: 0, formaPagamento: 'pix', reguaUsada: 'Padrão',
      comissao: { fatiaA: 50, fatiaB: 30, fatiaC: 20, totalProfissional: 50, lucroSalao: 50 },
    }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json([{ id: 'rule-1', nome: 'Padrão' }]))
      .mockRejectedValueOnce(new TypeError('connection lost'))
      .mockResolvedValueOnce(Response.json([{ id: 'rule-1', nome: 'Padrão' }]))
      .mockResolvedValueOnce(Response.json(receipt))
    vi.stubGlobal('fetch', fetchMock)
    const props = { appointment: recoverableAppointment, actor: { role: 'gestor' as const }, scope: { salonId: 'salon-1', userId: 'user-1' }, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn() }
    const first = render(React.createElement(ClosingFlow, props))
    fireEvent.change(await screen.findByLabelText('Valor cobrado (R$)'), { target: { value: '75' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar fechamento' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy())
    // A tentativa incerta não é enviada novamente até a pessoa acionar a recuperação.
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const firstKey = new Headers(fetchMock.mock.calls[1][1]?.headers).get('Idempotency-Key')
    first.unmount()

    render(React.createElement(ClosingFlow, { ...props, onConfirmed: vi.fn() }))
    const recoveredAmount = await screen.findByLabelText('Valor cobrado (R$)')
    expect((recoveredAmount as HTMLInputElement).value).toBe('75')
    expect((recoveredAmount as HTMLInputElement).disabled).toBe(true)
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar novamente' }))
    await screen.findByText('Fechamento confirmado')
    const retryKey = new Headers(fetchMock.mock.calls[3][1]?.headers).get('Idempotency-Key')
    expect(retryKey).toBe(firstKey)
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('keeps a confirmed receipt and hides submit when the refresh callback fails', async () => {
    window.sessionStorage.clear()
    const receipt = {
      agendamentoId: 'refresh-failure', status: 'fechado', valorTotal: 100, valorCheio: 100,
      descontoAplicado: 0, gorjeta: 0, formaPagamento: 'pix', reguaUsada: 'Padrão',
      comissao: { fatiaA: 50, fatiaB: 30, fatiaC: 20, totalProfissional: 50, lucroSalao: 50 },
    }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json([{ id: 'rule-1', nome: 'Padrão' }]))
      .mockResolvedValueOnce(Response.json(receipt))
    vi.stubGlobal('fetch', fetchMock)
    const props = {
      appointment: { ...appointment, id: 'refresh-failure' }, actor: { role: 'gestor' as const },
      scope: { salonId: 'salon-1', userId: 'user-1' }, open: true, onOpenChange: vi.fn(),
      onConfirmed: vi.fn().mockRejectedValue(new Error('agenda refresh failed')),
    }
    render(React.createElement(ClosingFlow, props))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar fechamento' }))
    expect(await screen.findByText('Fechamento confirmado')).toBeTruthy()
    expect(await screen.findByText(/agenda não atualizou/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Confirmar fechamento' })).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('does not keep a confirmed receipt visible after the authenticated scope changes', async () => {
    window.sessionStorage.clear()
    const receipt = {
      agendamentoId: 'scope-receipt', status: 'fechado', valorTotal: 100, valorCheio: 100,
      descontoAplicado: 0, gorjeta: 0, formaPagamento: 'pix', reguaUsada: 'Padrão',
      comissao: { fatiaA: 50, fatiaB: 30, fatiaC: 20, totalProfissional: 50, lucroSalao: 50 },
    }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json([{ id: 'rule-1', nome: 'Padrão' }]))
      .mockResolvedValueOnce(Response.json(receipt))
    vi.stubGlobal('fetch', fetchMock)
    const props = {
      appointment: { ...appointment, id: 'scope-receipt' }, actor: { role: 'gestor' as const },
      scope: { salonId: 'salon-1', userId: 'user-1' }, open: true, onOpenChange: vi.fn(), onConfirmed: vi.fn(),
    }
    const { rerender } = render(React.createElement(ClosingFlow, props))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar fechamento' }))
    expect(await screen.findByText('Fechamento confirmado')).toBeTruthy()
    rerender(React.createElement(ClosingFlow, { ...props, scope: { salonId: 'salon-2', userId: 'user-2' } }))
    await waitFor(() => expect(screen.queryByText('Fechamento confirmado')).toBeNull())
  })

  it('resumes a pending appointment outside the current list without reading another scope', async () => {
    window.sessionStorage.clear()
    const store = new CommandIntentStore(window.sessionStorage, () => 'pending-key')
    const allowed = ['agendamentoId', 'formaPagamento']
    store.prepare({ salonId: 'salon-a', userId: 'user-a' }, 'closing:older-appointment', { agendamentoId: 'older-appointment', formaPagamento: 'pix' }, allowed)
    store.prepare({ salonId: 'salon-b', userId: 'user-b' }, 'closing:other-appointment', { agendamentoId: 'other-appointment', formaPagamento: 'pix' }, allowed)
    const context = { id: 'older-appointment', client: 'Cliente atual', service: 'Serviço', serviceId: 'service-9', price: 85, additions: ['Hidratação'], status: 'fechado' }
    const fetchMock = vi.fn().mockResolvedValue(Response.json(context))
    vi.stubGlobal('fetch', fetchMock)
    const onResume = vi.fn()
    render(React.createElement(ClosingRecoveryPanel, { scope: { salonId: 'salon-a', userId: 'user-a' }, revision: 0, onResume }))

    fireEvent.click(await screen.findByRole('button', { name: 'Retomar fechamento' }))
    expect(onResume).toHaveBeenCalledWith({ id: context.id, client: context.client, service: context.service, serviceId: context.serviceId, price: context.price, additions: context.additions })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/atendimentos/older-appointment/fechamento')
  })

  it('keeps a pending lane when context lookup fails and offers an explicit recovery retry', async () => {
    window.sessionStorage.clear()
    const scope = { salonId: 'salon-retry', userId: 'user-retry' }
    new CommandIntentStore(window.sessionStorage, () => 'retry-key').prepare(scope, 'closing:missing-appointment', {
      agendamentoId: 'missing-appointment', formaPagamento: 'pix',
    }, ['agendamentoId', 'formaPagamento'])
    const context = { id: 'missing-appointment', client: 'Cliente', service: 'Corte', serviceId: 'service-1', price: 50, additions: [], status: 'agendado' }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json(context))
    vi.stubGlobal('fetch', fetchMock)
    render(React.createElement(ClosingRecoveryPanel, { scope, revision: 0, onResume: vi.fn() }))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(pendingClosingAppointmentIds(scope)).toEqual(['missing-appointment'])
    fireEvent.click(screen.getByRole('button', { name: 'Tentar recuperar' }))
    expect(await screen.findByRole('button', { name: 'Retomar fechamento' })).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('UI-05.C: loads server-authoritative preview, sends expectedPreviewVersion on close, and reloads preview on 409 PREVIEW_SUPERADA without charging stale values', async () => {
    window.sessionStorage.clear()
    const previewV1 = {
      agendamentoId: 'appointment-preview',
      unit: 'BRL',
      valorServicos: 200,
      valorGorjeta: 30,
      valorTotal: 230,
      descontoAplicado: 0,
      distribuicao: {
        salao: 60,
        profissionais: [
          { profissionalId: 'supplier-1', valor: 40 },
          { profissionalId: 'professional-1', valor: 115 },
          { profissionalId: 'assistant-1', valor: 15 },
        ],
      },
      previewVersion: 'v1-digest-hash',
    }
    const previewV2 = {
      ...previewV1,
      valorServicos: 220,
      valorTotal: 250,
      distribuicao: {
        salao: 66,
        profissionais: [
          { profissionalId: 'supplier-1', valor: 44 },
          { profissionalId: 'professional-1', valor: 125 },
          { profissionalId: 'assistant-1', valor: 15 },
        ],
      },
      previewVersion: 'v2-digest-hash',
    }
    const receiptV2 = {
      agendamentoId: 'appointment-preview',
      status: 'fechado',
      valorTotal: 250,
      valorCheio: 220,
      descontoAplicado: 0,
      gorjeta: 30,
      formaPagamento: 'pix',
      reguaUsada: 'Padrão',
      comissao: { fatiaA: 66, fatiaB: 44, fatiaC: 110, totalProfissional: 140, lucroSalao: 66 },
    }
    const fetchMock = vi.fn()
      // 1. POST /api/atendimentos/previa -> previewV1
      .mockResolvedValueOnce(Response.json(previewV1))
      // 2. POST /api/atendimentos/fechar with v1 -> 409 Conflict (PREVIEW_SUPERADA)
      .mockResolvedValueOnce(new Response(JSON.stringify({ erro: 'Prévia superada', code: 'PREVIEW_SUPERADA' }), { status: 409 }))
      // 3. Auto-reload POST /api/atendimentos/previa -> previewV2
      .mockResolvedValueOnce(Response.json(previewV2))
      // 4. POST /api/atendimentos/fechar with v2 -> 200 receiptV2
      .mockResolvedValueOnce(Response.json(receiptV2))
    vi.stubGlobal('fetch', fetchMock)

    const onConfirmed = vi.fn()
    render(
      React.createElement(ClosingFlow, {
        appointment: { ...appointment, id: 'appointment-preview', price: 200 },
        actor: { role: 'profissional', profissionalId: 'professional-1' },
        scope: { salonId: 'salon-1', userId: 'user-1' },
        open: true,
        onOpenChange: vi.fn(),
        onConfirmed,
      }),
    )

    fireEvent.change(await screen.findByLabelText('Gorjeta (R$)'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Calcular prévia' }))

    const previewRegion = await screen.findByLabelText('Resumo da prévia')
    expect(previewRegion.textContent).toContain('230,00')
    expect(previewRegion.textContent).toContain('60,00')
    expect(previewRegion.textContent).toContain('170,00')

    // Try to confirm with v1; server rejects with 409 and UI auto-reloads v2
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar fechamento' }))

    expect(await screen.findByText(/valores ou regras mudaram no servidor/i)).toBeTruthy()
    await waitFor(() => expect(screen.getByLabelText('Resumo da prévia').textContent).toContain('250,00'))

    const firstCloseBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body))
    expect(firstCloseBody).toMatchObject({
      agendamentoId: 'appointment-preview',
      valorGorjeta: 30,
      expectedPreviewVersion: 'v1-digest-hash',
    })

    // Confirm again with updated v2 preview
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar fechamento' }))
    await waitFor(() => expect(onConfirmed).toHaveBeenCalledWith(receiptV2))
    const secondCloseBody = JSON.parse(String(fetchMock.mock.calls[3][1]?.body))
    expect(secondCloseBody).toMatchObject({
      agendamentoId: 'appointment-preview',
      valorGorjeta: 30,
      expectedPreviewVersion: 'v2-digest-hash',
    })
  })

  it('UI-05.D: supports full closing financial matrix (supplier, assistant, assistant fee, discount, zero charged amount) and renders persistent breakdown', async () => {
    window.sessionStorage.clear()
    const matrixReceipt = {
      agendamentoId: 'appointment-matrix',
      status: 'finalizado',
      valorTotal: 230,
      valorCheio: 200,
      descontoAplicado: 0,
      gorjeta: 30,
      formaPagamento: 'pix',
      reguaUsada: 'Regua 30/20/50',
      comissao: {
        fatiaA: 60,
        fatiaB: 40,
        fatiaC: 100,
        totalProfissional: 170,
        lucroSalao: 60,
      },
    }
    const zeroReceipt = {
      agendamentoId: 'appointment-zero',
      status: 'finalizado',
      valorTotal: 0,
      valorCheio: 200,
      descontoAplicado: 200,
      gorjeta: 0,
      formaPagamento: 'dinheiro',
      reguaUsada: 'Regua 30/20/50',
      comissao: {
        fatiaA: 0,
        fatiaB: 0,
        fatiaC: 0,
        totalProfissional: 0,
        lucroSalao: 0,
      },
    }
    const fetchMock = vi.fn()
      // 1. Rules for manager
      .mockResolvedValueOnce(Response.json([{ id: 'r-302050', nome: 'Regua 30/20/50' }]))
      // 2. Close with R$200, supplier, assistant R$15, tip R$30
      .mockResolvedValueOnce(Response.json(matrixReceipt))
      // 3. Rules for second close (zero allowed)
      .mockResolvedValueOnce(Response.json([{ id: 'r-302050', nome: 'Regua 30/20/50' }]))
      // 4. Close with valorCobrado = 0
      .mockResolvedValueOnce(Response.json(zeroReceipt))
    vi.stubGlobal('fetch', fetchMock)

    const onConfirmed = vi.fn()
    const first = render(
      React.createElement(ClosingFlow, {
        appointment: { ...appointment, id: 'appointment-matrix', price: 200 },
        actor: { role: 'gestor' },
        scope: { salonId: 'salon-1', userId: 'user-1' },
        open: true,
        onOpenChange: vi.fn(),
        onConfirmed,
        assignmentOptions: {
          fornecedores: [{ id: 'prof-forn-1', nome: 'Fornecedora Paula' }],
          assistentes: [{ id: 'prof-assist-1', nome: 'Assistente Carla' }],
          allowTaxa: true,
        },
      }),
    )

    await screen.findByDisplayValue('Regua 30/20/50')
    fireEvent.change(screen.getByLabelText('Valor cobrado (R$)'), { target: { value: '200' } })
    fireEvent.change(screen.getByLabelText('Gorjeta (R$)'), { target: { value: '30' } })
    fireEvent.change(screen.getByLabelText('Fornecedor principal'), { target: { value: 'prof-forn-1' } })
    fireEvent.change(screen.getByLabelText('Assistente'), { target: { value: 'prof-assist-1' } })
    fireEvent.change(screen.getByLabelText('Taxa de assistência (R$)'), { target: { value: '15' } })

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar fechamento' }))
    await waitFor(() => expect(onConfirmed).toHaveBeenCalledWith(matrixReceipt))

    const sentPayload = JSON.parse(String(fetchMock.mock.calls[1][1]?.body))
    expect(sentPayload).toEqual({
      agendamentoId: 'appointment-matrix',
      formaPagamento: 'pix',
      reguaNome: 'Regua 30/20/50',
      valorCobrado: 200,
      valorGorjeta: 30,
      fornecedorPrincipalId: 'prof-forn-1',
      assistenteId: 'prof-assist-1',
      taxaAssistente: 15,
    })

    const receiptSection = await screen.findByLabelText('Recibo do atendimento')
    expect(receiptSection.textContent).toContain('230,00')
    expect(receiptSection.textContent).toContain('60,00')
    expect(receiptSection.textContent).toContain('40,00')
    expect(receiptSection.textContent).toContain('100,00')
    expect(receiptSection.textContent).toContain('170,00')
    first.unmount()

    // Second render: zero charged amount (cortesia / 100% discount)
    const onConfirmedZero = vi.fn()
    render(
      React.createElement(ClosingFlow, {
        appointment: { ...appointment, id: 'appointment-zero', price: 200 },
        actor: { role: 'gestor' },
        scope: { salonId: 'salon-1', userId: 'user-1' },
        open: true,
        onOpenChange: vi.fn(),
        onConfirmed: onConfirmedZero,
      }),
    )

    await screen.findByDisplayValue('Regua 30/20/50')
    fireEvent.change(screen.getByLabelText('Valor cobrado (R$)'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar fechamento' }))
    await waitFor(() => expect(onConfirmedZero).toHaveBeenCalledWith(zeroReceipt))

    const zeroPayload = JSON.parse(String(fetchMock.mock.calls[3][1]?.body))
    expect(zeroPayload).toMatchObject({
      agendamentoId: 'appointment-zero',
      valorCobrado: 0,
    })
  })
  it('loads manager assignment options from the active-salon endpoint and blocks closing on read failure until retry', async () => {
    let reads = 0
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/profissionais') {
        reads++
        if (reads === 1) return Response.json({ error: 'offline' }, { status: 503 })
        return Response.json([{ id: 'supplier', nome: 'Fornecedor ativo', aluguelMensal: 900 }])
      }
      return Response.json([{ id: 'rule', nome: 'Padrão' }])
    })
    vi.stubGlobal('fetch', fetchMock)
    render(React.createElement(ClosingFlow, {
      appointment: { ...appointment, id: 'manager-options' }, actor: { role: 'gestor' },
      scope: { salonId: 'salon-options', userId: 'manager-options' },
      open: true, loadAssignmentOptions: true, onOpenChange: vi.fn(), onConfirmed: vi.fn(),
    }))
    expect(await screen.findByText('Não foi possível carregar fornecedor e assistente. Tente novamente antes de fechar.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Confirmar fechamento' }) as HTMLButtonElement).disabled).toBe(true)
    expect(fetchMock.mock.calls.every(call => call[0] !== '/api/atendimentos/fechar')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Recarregar profissionais' }))
    await screen.findByLabelText('Fornecedor principal')
    expect((screen.getByLabelText('Assistente') as HTMLSelectElement).options[1].value).toBe('supplier')
    await waitFor(() => expect((screen.getByRole('button', { name: 'Confirmar fechamento' }) as HTMLButtonElement).disabled).toBe(false))
  })

  it('never loads the manager-only professionals endpoint for a professional actor', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(React.createElement(ClosingFlow, {
      appointment: { ...appointment, id: 'professional-options' },
      actor: { role: 'profissional', profissionalId: 'professional-1' },
      scope: { salonId: 'salon-options', userId: 'professional-options' },
      open: true, loadAssignmentOptions: true, onOpenChange: vi.fn(), onConfirmed: vi.fn(),
    }))
    await waitFor(() => expect((screen.getByRole('button', { name: 'Confirmar fechamento' }) as HTMLButtonElement).disabled).toBe(false))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('Fornecedor principal')).toBeNull()
  })

})
