// @vitest-environment jsdom
import React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpError } from '@/features/shared/http/http-error'
import {
  buildPersonalBookingPath,
  classifyProfessionalPortalFailure,
  loadProfessionalAgendaByDate,
  loadProfessionalAgendaByPeriod,
  loadProfessionalPortalMe,
  loadProfessionalServices,
  type ProfessionalPortalMe,
} from './clients/professional-client'
import { createProfessionalPortalController } from './clients/professional-controller'
import { ProfessionalPortalView } from './components/professional-portal-view'

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const sampleMe: ProfessionalPortalMe = {
  profissional: {
    id: 'prof-camila',
    nome: 'Camila Rocha',
    tipoVinculo: 'comissionada',
    geraFinanceiro: true,
    aluguelMensal: 0,
    ativo: true,
  },
  salao: {
    nome: 'Studio Bela',
    slug: 'studio-bela',
    horaAbertura: 540,
    horaFechamento: 1140,
  },
  resumo: {
    agendamentosHoje: 2,
    totalAtendidos: 14,
    saldoAPagar: 480,
    servicosVinculados: [
      { id: 'srv-1', nome: 'Corte', precoBase: 100, duracaoMinutos: 60 },
    ],
  },
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('UI-04.A — leitura e perfil do portal profissional', () => {
  it('AC-U04.1: distingue HTTP 401, 403, perfil inativo e erro técnico sem exibir saldo zero falso', () => {
    const diag401 = classifyProfessionalPortalFailure({
      status: 'error',
      error: new HttpError('unauthenticated', 401),
    })
    expect(diag401).toMatchObject({
      kind: 'unauthenticated',
      title: 'Sessão expirada',
    })

    const diag403 = classifyProfessionalPortalFailure({
      status: 'error',
      error: new HttpError('forbidden', 403),
    })
    expect(diag403).toMatchObject({
      kind: 'forbidden-or-inactive',
      title: 'Acesso indisponível',
    })

    const diagInactive = classifyProfessionalPortalFailure({
      status: 'ready',
      value: {
        ...sampleMe,
        profissional: { ...sampleMe.profissional, ativo: false },
      },
      updatedAt: '2026-10-27T10:00:00.000Z',
    })
    expect(diagInactive).toMatchObject({
      kind: 'inactive-profile',
      title: 'Cadastro profissional inativo',
    })

    const diagTech = classifyProfessionalPortalFailure({
      status: 'error',
      error: new HttpError('server', 500),
    })
    expect(diagTech).toMatchObject({
      kind: 'technical-error',
      title: 'Não foi possível carregar o portal',
    })

    // Renderizando erro 403: não mostra saldo R$ 0,00 nem cards de estatísticas falsas
    const { rerender } = render(
      React.createElement(ProfessionalPortalView, {
        meState: { status: 'error', error: new HttpError('forbidden', 403) },
        dayAgendaState: { status: 'idle' },
        civilDate: '2026-10-27',
        onSelectCivilDate: vi.fn(),
        onRetryMe: vi.fn(),
        onRetryAgenda: vi.fn(),
      }),
    )
    expect(screen.getByRole('alert').textContent).toContain('Acesso indisponível')
    expect(screen.queryByTestId('portal-balance')).toBeNull()

    // Renderizando perfil inativo: bloqueia visualização de saldo e mostra aviso claro
    rerender(
      React.createElement(ProfessionalPortalView, {
        meState: {
          status: 'ready',
          value: {
            ...sampleMe,
            profissional: { ...sampleMe.profissional, ativo: false },
          },
          updatedAt: '2026-10-27T10:00:00.000Z',
        },
        dayAgendaState: { status: 'idle' },
        civilDate: '2026-10-27',
        onSelectCivilDate: vi.fn(),
        onRetryMe: vi.fn(),
        onRetryAgenda: vi.fn(),
      }),
    )
    expect(screen.getByRole('alert').textContent).toContain('Cadastro profissional inativo')
    expect(screen.queryByTestId('portal-balance')).toBeNull()
  })

  it('AC-U04.1: filtros de data e período fora de ordem não exibem agenda antiga', async () => {
    let resolveDay1!: (value: { agendamentos: any[] }) => void
    let resolveDay2!: (value: { agendamentos: any[] }) => void

    const fetchDayAgenda = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            resolveDay1 = resolve
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            resolveDay2 = resolve
          }),
      )

    const controller = createProfessionalPortalController({
      initialCivilDate: '2026-10-27',
      fetchMe: vi.fn().mockResolvedValue(sampleMe),
      fetchDayAgenda,
    })

    const req1 = controller.refreshDayAgenda()
    const req2 = controller.selectCivilDate('2026-10-28')

    resolveDay2({
      agendamentos: [
        {
          id: 'ag-dia-28',
          horario: '15:00',
          data: '2026-10-28',
          cliente: 'Marina (Dia 28)',
          clienteTelefone: '',
          servico: 'Corte',
          servicoId: 'srv-1',
          preco: 100,
          status: 'agendado',
          adicionais: [],
        },
      ],
    })
    await req2

    // Chega atrasada a resposta do dia 27
    resolveDay1({
      agendamentos: [
        {
          id: 'ag-dia-27',
          horario: '09:00',
          data: '2026-10-27',
          cliente: 'Cliente Antiga (Dia 27)',
          clienteTelefone: '',
          servico: 'Escova',
          servicoId: 'srv-2',
          preco: 70,
          status: 'agendado',
          adicionais: [],
        },
      ],
    })
    await req1

    const state = controller.getState()
    expect(state.civilDate).toBe('2026-10-28')
    expect(state.dayAgendaState).toMatchObject({
      status: 'ready',
      value: {
        agendamentos: [expect.objectContaining({ id: 'ag-dia-28', cliente: 'Marina (Dia 28)' })],
      },
    })
  })

  it('AC-U04.1: valida DTOs de me, agenda, período e serviços vinculados e monta link pessoal da sessão', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(sampleMe))
      .mockResolvedValueOnce(
        jsonResponse({
          agendamentos: [
            {
              id: 'ag-1',
              horario: '10:30',
              data: '2026-10-27',
              cliente: 'Paula',
              clienteTelefone: '11999999999',
              servico: 'Corte',
              servicoId: 'srv-1',
              preco: 100,
              status: 'agendado',
              adicionais: [],
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          servicos: [
            {
              id: 'srv-1',
              nome: 'Corte',
              precoBase: 100,
              duracaoMinutos: 60,
              totalExecucoes: 8,
            },
          ],
          totalServicosSalao: 3,
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    const me = await loadProfessionalPortalMe()
    expect(buildPersonalBookingPath(me)).toBe('/studio-bela/agendar?profissional=prof-camila')

    const dayAgenda = await loadProfessionalAgendaByDate('2026-10-27')
    expect(dayAgenda.agendamentos).toHaveLength(1)

    const services = await loadProfessionalServices()
    expect(services.totalServicosSalao).toBe(3)

    await expect(
      loadProfessionalAgendaByPeriod({ inicio: '2026-10-28', fim: '2026-10-20' }),
    ).rejects.toThrow(/data final deve ser igual ou posterior/i)
  })

  it('AC-U04.1: ProfessionalPortalView exibe saldo real, agenda e aciona callbacks de fechar e cancelar', () => {
    const onClose = vi.fn()
    const onCancel = vi.fn()

    render(
      React.createElement(ProfessionalPortalView, {
        meState: {
          status: 'ready',
          value: sampleMe,
          updatedAt: '2026-10-27T10:00:00.000Z',
        },
        dayAgendaState: {
          status: 'ready',
          value: {
            agendamentos: [
              {
                id: 'ag-10',
                horario: '11:00',
                data: '2026-10-27',
                cliente: 'Helena',
                clienteTelefone: '',
                servico: 'Corte',
                servicoId: 'srv-1',
                preco: 100,
                status: 'agendado',
                adicionais: [{ id: 'ad-1', nome: 'Hidratação', preco: 30 }],
              },
            ],
          },
          updatedAt: '2026-10-27T10:00:00.000Z',
        },
        civilDate: '2026-10-27',
        onSelectCivilDate: vi.fn(),
        onRetryMe: vi.fn(),
        onRetryAgenda: vi.fn(),
        onCloseAppointment: onClose,
        onCancelAppointment: onCancel,
      }),
    )

    expect(screen.getByTestId('portal-balance').textContent).toContain('480,00')
    expect(screen.getByTestId('personal-booking-path').textContent).toContain(
      '/studio-bela/agendar?profissional=prof-camila',
    )
    fireEvent.click(screen.getByRole('button', { name: /Fechar Comanda/i }))
    expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ id: 'ag-10' }))
    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }))
    expect(onCancel).toHaveBeenCalledWith(expect.objectContaining({ id: 'ag-10' }))
  })
})
