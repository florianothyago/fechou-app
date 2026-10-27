// @vitest-environment jsdom
import React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  formatCivilDateString,
  formatCivilMonthBounds,
  loadAgendaAvailability,
  loadAgendaDay,
  loadAgendaMonth,
} from './clients/agenda-client'
import {
  buildCalendarGridCells,
  createAgendaReadBlock,
  shiftCalendarMonth,
} from './clients/agenda-read-controller'
import { AgendaCalendarView } from './components/agenda-calendar-view'

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('UI-03.A — leitura e calendário da agenda da gestora', () => {
  it('AC-U03.1: calcula limites civis de mês e grade sem depender do fuso do navegador', () => {
    expect(formatCivilMonthBounds(2024, 1)).toEqual({
      inicio: '2024-02-01',
      fim: '2024-02-29',
    })
    expect(formatCivilMonthBounds(2026, 9)).toEqual({
      inicio: '2026-10-01',
      fim: '2026-10-31',
    })
    expect(formatCivilDateString(2026, 9, 5)).toBe('2026-10-05')
    expect(shiftCalendarMonth(2026, 11, 1)).toEqual({
      year: 2027,
      monthIndex: 0,
      day: 1,
      civilDate: '2027-01-01',
    })
    const oct2026 = buildCalendarGridCells(2026, 9)
    // 2026-10-01 is a Thursday (4 empty cells before day 1)
    expect(oct2026.slice(0, 5)).toEqual([null, null, null, null, 1])
    expect(oct2026.filter(Boolean)).toHaveLength(31)
  })

  it('AC-U03.1: valida DTOs de mês, dia e disponibilidade e rejeita payload inválido ou HTTP de falha', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ dias: [3, 14, 27] })))
    await expect(loadAgendaMonth(2026, 9)).resolves.toEqual({ dias: [3, 14, 27] })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ agendamentos: [] }, 500)))
    await expect(loadAgendaDay('2026-10-27')).rejects.toMatchObject({ kind: 'server' })

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          agendamentos: [{ id: 'a1', horario: 'invalido', cliente: 'Ana' }],
        }),
      ),
    )
    await expect(loadAgendaDay('2026-10-27')).rejects.toMatchObject({ kind: 'invalid-response' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ slots: ['09:00', '09:30'] })))
    await expect(
      loadAgendaAvailability({
        slug: 'salao-teste',
        profissionalId: 'prof-1',
        data: '2026-10-27',
        duracaoServico: 60,
      }),
    ).resolves.toEqual({ slots: ['09:00', '09:30'] })
  })

  it('AC-U03.1: descarta resposta atrasada de data anterior e preserva último dado válido em falha de refresh', async () => {
    let resolveFirst!: (value: { dias: number[] }) => void
    let resolveSecond!: (value: { dias: number[] }) => void
    const fetcher = vi
      .fn()
      .mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveSecond = resolve }))
      .mockRejectedValueOnce(new Error('falha de rede'))

    let latestState: any = { status: 'idle' }
    const block = createAgendaReadBlock<{ dias: number[] }>(fetcher, state => {
      latestState = state
    })

    const req1 = block.refresh()
    const req2 = block.refresh()

    resolveSecond({ dias: [10, 20] })
    await req2
    resolveFirst({ dias: [1, 2] })
    await req1

    expect(latestState).toMatchObject({ status: 'ready', value: { dias: [10, 20] } })

    await block.refresh()
    expect(latestState).toMatchObject({
      status: 'stale',
      value: { dias: [10, 20] },
    })
  })

  it('AC-U03.1: falha ao carregar dia ou mês não mostra grade vazia como dado confirmado e exibe alerta explícito', () => {
    const onRetryDay = vi.fn()
    const onRetryMonth = vi.fn()

    render(
      React.createElement(AgendaCalendarView, {
        year: 2026,
        monthIndex: 9,
        selectedDay: 27,
        isDay: true,
        monthState: { status: 'error', error: new Error('Falha ao carregar mês.') },
        dayState: { status: 'error', error: new Error('Falha ao carregar agenda do dia.') },
        onNavigateMonth: vi.fn(),
        onSelectDay: vi.fn(),
        onRetryMonth,
        onRetryDay,
        onOpenSlot: vi.fn(),
      }),
    )

    expect(screen.getAllByRole('alert')).toHaveLength(2)
    expect(screen.getByText(/Agenda do dia indisponível/)).toBeTruthy()
    // Não renderiza botões "+ Agendar" de grade vazia quando o dia falhou sem dados
    expect(screen.queryByRole('button', { name: /Agendar/i })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Atualizar mês' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(onRetryMonth).toHaveBeenCalledTimes(1)
    expect(onRetryDay).toHaveBeenCalledTimes(1)
  })

  it('AC-U03.1: renderiza compromissos carregados pelo DTO civil e permite abrir slot livre quando pronto', () => {
    const onOpenSlot = vi.fn()
    const onSelectDay = vi.fn()

    render(
      React.createElement(AgendaCalendarView, {
        year: 2026,
        monthIndex: 9,
        selectedDay: 27,
        todayCivilDate: '2026-10-27',
        isDay: true,
        horaAbertura: 540, // 09:00
        horaFechamento: 600, // 10:00 -> slots 09:00 e 09:30
        monthState: {
          status: 'ready',
          value: { dias: [27] },
          updatedAt: '2026-10-27T12:00:00.000Z',
        },
        dayState: {
          status: 'ready',
          value: {
            agendamentos: [
              {
                id: 'ag-1',
                horario: '09:00',
                cliente: 'Beatriz',
                profissional: 'Camila',
                servico: 'Corte',
                servicoId: 'srv-1',
                adicionais: [],
                adicionaisDetalhe: [],
                status: 'agendado',
                preco: 120,
              },
            ],
          },
          updatedAt: '2026-10-27T12:00:00.000Z',
        },
        onNavigateMonth: vi.fn(),
        onSelectDay,
        onRetryMonth: vi.fn(),
        onRetryDay: vi.fn(),
        onOpenSlot,
      }),
    )

    expect(screen.getByText('Beatriz')).toBeTruthy()
    expect(screen.getByText('agendado')).toBeTruthy()
    // 09:00 está ocupado, 09:30 está livre
    const freeSlotButtons = screen.getAllByRole('button', { name: /Agendar/i })
    expect(freeSlotButtons).toHaveLength(1)
    fireEvent.click(freeSlotButtons[0])
    expect(onOpenSlot).toHaveBeenCalledWith('09:30')

    fireEvent.click(screen.getByRole('button', { name: '15' }))
    expect(onSelectDay).toHaveBeenCalledWith(15)
  })
})
