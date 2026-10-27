// @vitest-environment jsdom
import React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildBookingConfirmation,
  createPublicBooking,
  loadPublicBookingAvailability,
  loadPublicSalonCatalog,
  type PublicSalonCatalog,
} from './clients/booking-client'
import {
  calculateDraftDurationMinutes,
  calculateDraftEstimatePrice,
  createBookingDraftController,
} from './clients/booking-controller'
import {
  BookingConfirmationCard,
  BookingProfessionalList,
  BookingServicePicker,
  BookingSlotsGrid,
} from './components/booking-views'

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const sampleCatalog: PublicSalonCatalog = {
  nome: 'Studio Bela',
  slug: 'studio-bela',
  horaAbertura: 540,
  horaFechamento: 1080,
  profissionais: [
    { id: 'prof-1', nome: 'Camila' },
    { id: 'prof-2', nome: 'Juliana' },
  ],
  servicos: [
    {
      id: 'srv-corte',
      nome: 'Corte',
      precoBase: 90,
      duracaoMinutos: 45,
      upsells: [{ id: 'up-hidra', nome: 'Hidratação', preco: 35, duracaoMinutos: 15 }],
    },
    {
      id: 'srv-mechas',
      nome: 'Mechas',
      precoBase: 320,
      duracaoMinutos: 180,
      upsells: [],
    },
  ],
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('UI-02.A — reserva pública separada (client, draft controller e views)', () => {
  it('AC-U02.1: client decodifica catálogo, disponibilidade e recibo de criação e rejeita erro HTTP/payload inválido', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse(sampleCatalog)))
    await expect(loadPublicSalonCatalog('studio-bela')).resolves.toEqual(sampleCatalog)

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ slots: [] }, 500)))
    await expect(
      loadPublicBookingAvailability({
        slug: 'studio-bela',
        profissionalId: 'prof-1',
        data: '2026-10-28',
        duracaoServico: 45,
      }),
    ).rejects.toMatchObject({ kind: 'server' })

    const receiptPayload = {
      id: 'bk-101',
      horario: '14:00',
      cliente: 'Fernanda',
      profissional: 'Camila',
      servico: 'Corte',
      upsells: ['Hidratação'],
      status: 'agendado',
      preco: 125,
      duracaoTotal: 60,
      accessToken: 'grant-token-xyz',
    }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse(receiptPayload, 201)))
    const receipt = await createPublicBooking(
      {
        slug: 'studio-bela',
        profissionalId: 'prof-1',
        servicoId: 'srv-corte',
        dataHora: '2026-10-28T14:00:00',
        clienteNome: 'Fernanda',
      },
      'op-key-1',
    )
    const confirmation = buildBookingConfirmation('studio-bela', receipt)
    expect(confirmation.managementPath).toBe(
      '/studio-bela/reagendar/bk-101?token=grant-token-xyz',
    )
    expect(confirmation.managementPath).not.toContain('op-key-1')
  })

  it('AC-U02.1: mudança rápida de data ou serviço descarta resposta antiga e nunca mantém slot incompatível', async () => {
    let resolveService1!: (value: { slots: string[] }) => void
    let resolveService2!: (value: { slots: string[] }) => void

    const loadAvailability = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            resolveService1 = resolve
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            resolveService2 = resolve
          }),
      )

    const controller = createBookingDraftController({
      slug: 'studio-bela',
      initialCivilDate: '2026-10-28',
      loadCatalog: vi.fn().mockResolvedValue(sampleCatalog),
      loadAvailability,
    })

    await controller.loadCatalog('prof-1')
    expect(controller.getState().draft.profissionalId).toBe('prof-1')

    // Seleciona primeiro serviço (45 min) -> abre requisição 1
    const pending1 = controller.selectService('srv-corte')
    // Em seguida troca para segundo serviço (180 min) antes da requisição 1 responder
    const pending2 = controller.selectService('srv-mechas')

    resolveService2({ slots: ['10:00', '14:00'] })
    await pending2

    // Seleciona o slot 10:00 válido para Mechas
    controller.selectSlot('10:00')
    expect(controller.getState().draft.selectedSlot).toBe('10:00')

    // Agora chega a resposta atrasada da requisição 1 (Corte) com slots diferentes
    resolveService1({ slots: ['09:00', '09:30'] })
    await pending1

    const afterLateResponse = controller.getState()
    expect(afterLateResponse.availabilityState).toMatchObject({
      status: 'ready',
      value: { slots: ['10:00', '14:00'] },
    })
    expect(afterLateResponse.draft.selectedSlot).toBe('10:00')

    // Mudar de data limpa imediatamente o slot selecionado
    loadAvailability.mockResolvedValueOnce({ slots: ['15:00'] })
    await controller.selectCivilDate('2026-10-29')
    expect(controller.getState().draft.selectedSlot).toBe('')
    // Tentar selecionar slot inexistente na nova data é ignorado
    controller.selectSlot('10:00')
    expect(controller.getState().draft.selectedSlot).toBe('')
  })

  it('AC-U02.1: calcula duração e estimativa com adicionais e limpa slot ao alternar adicional', async () => {
    const loadAvailability = vi
      .fn()
      .mockResolvedValueOnce({ slots: ['09:00', '10:00'] })
      .mockResolvedValueOnce({ slots: ['10:00'] })

    const controller = createBookingDraftController({
      slug: 'studio-bela',
      initialCivilDate: '2026-10-28',
      loadCatalog: vi.fn().mockResolvedValue(sampleCatalog),
      loadAvailability,
    })

    await controller.loadCatalog('prof-1')
    await controller.selectService('srv-corte')
    controller.selectSlot('09:00')
    expect(controller.getState().draft.selectedSlot).toBe('09:00')

    // Adiciona hidratação (+15min, +R$ 35) -> limpa 09:00 e reconsulta com 60min
    await controller.toggleUpsell('up-hidra')
    const state = controller.getState()
    expect(state.draft.selectedSlot).toBe('')
    expect(loadAvailability).toHaveBeenLastCalledWith(
      {
        slug: 'studio-bela',
        profissionalId: 'prof-1',
        data: '2026-10-28',
        duracaoServico: 60,
      },
      expect.any(AbortSignal),
    )
    expect(
      calculateDraftDurationMinutes(sampleCatalog, state.draft.servicoId, state.draft.upsellIds),
    ).toBe(60)
    expect(
      calculateDraftEstimatePrice(sampleCatalog, state.draft.servicoId, state.draft.upsellIds),
    ).toBe(125)
  })

  it('AC-U02.1: BookingSlotsGrid distingue loading, erro e lista vazia sem exibir grade enganosa', () => {
    const onRetry = vi.fn()
    const onSelectSlot = vi.fn()

    const { rerender } = render(
      React.createElement(BookingSlotsGrid, {
        availabilityState: { status: 'loading' },
        selectedSlot: '',
        durationMinutes: 45,
        onSelectSlot,
        onRetry,
      }),
    )
    expect(screen.getByText(/Consultando horários disponíveis/)).toBeTruthy()

    rerender(
      React.createElement(BookingSlotsGrid, {
        availabilityState: {
          status: 'error',
          error: new Error('Falha ao consultar disponibilidade.'),
        },
        selectedSlot: '',
        durationMinutes: 45,
        onSelectSlot,
        onRetry,
      }),
    )
    expect(screen.getByRole('alert').textContent).toContain(
      'Falha ao consultar disponibilidade.',
    )
    expect(screen.getByText(/Horários indisponíveis no momento/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(onRetry).toHaveBeenCalledTimes(1)

    rerender(
      React.createElement(BookingSlotsGrid, {
        availabilityState: {
          status: 'ready',
          value: { slots: [] },
          updatedAt: '2026-10-28T10:00:00.000Z',
        },
        selectedSlot: '',
        durationMinutes: 45,
        onSelectSlot,
        onRetry,
      }),
    )
    expect(screen.getByText(/Nenhum horário livre para esta data e serviço/)).toBeTruthy()

    rerender(
      React.createElement(BookingSlotsGrid, {
        availabilityState: {
          status: 'ready',
          value: { slots: ['11:00', '11:30'] },
          updatedAt: '2026-10-28T10:00:00.000Z',
        },
        selectedSlot: '11:00',
        durationMinutes: 45,
        onSelectSlot,
        onRetry,
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: '11:30' }))
    expect(onSelectSlot).toHaveBeenCalledWith('11:30')
  })

  it('AC-U02.1: renderiza listas de profissionais/serviços e cartão de confirmação com link de gestão', () => {
    const onSelectProf = vi.fn()
    const onSelectService = vi.fn()
    const onToggleUpsell = vi.fn()

    render(
      React.createElement(
        'div',
        null,
        React.createElement(BookingProfessionalList, {
          professionals: sampleCatalog.profissionais,
          selectedId: 'prof-1',
          highlightedId: 'prof-1',
          onSelect: onSelectProf,
        }),
        React.createElement(BookingServicePicker, {
          services: sampleCatalog.servicos,
          selectedServiceId: 'srv-corte',
          selectedUpsellIds: ['up-hidra'],
          onSelectService,
          onToggleUpsell,
        }),
        React.createElement(BookingConfirmationCard, {
          salonName: 'Studio Bela',
          civilDate: '2026-10-28',
          confirmation: {
            id: 'bk-9',
            horario: '14:00',
            cliente: 'Fernanda',
            profissional: 'Camila',
            servico: 'Corte',
            upsells: ['Hidratação'],
            status: 'agendado',
            preco: 125,
            duracaoTotal: 60,
            managementPath: '/studio-bela/reagendar/bk-9?token=grant-9',
          },
        }),
      ),
    )

    expect(screen.getByText('Link Recomendado')).toBeTruthy()
    expect(screen.getByText('Hidratação')).toBeTruthy()
    const manageLink = screen.getByRole('link', {
      name: /Gerenciar ou remarcar minha reserva/i,
    })
    expect(manageLink.getAttribute('href')).toBe('/studio-bela/reagendar/bk-9?token=grant-9')
  })
})
