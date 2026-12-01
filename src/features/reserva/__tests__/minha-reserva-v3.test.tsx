// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { Toaster } from '@/components/ui/sonner'
import { definirTela } from '@/features/shell/__tests__/harness'
import { lerLinkDaReserva, type LinkDaReserva } from '../api/minha-reserva-client'
import { MinhaReserva } from '../screens/minha-reserva'
import { ReservaPublica } from '../screens/reserva-publica'

type Chamada = { url: string; method: string; body: Record<string, unknown> | undefined; headers: Headers }
type Resposta = { status: number; body?: unknown }

const base64url = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const TOKEN = `${base64url({ alg: 'HS256' })}.${base64url({ purpose: 'booking-access', bookingId: 'ag1' })}.assinatura`
const LINK: LinkDaReserva = { id: 'ag1', token: TOKEN }

const CORTE = {
  id: 'corte', nome: 'Corte feminino', categoria: 'cabelo', preco: 90, duracaoMin: 60, descricao: null, fotos: [], maisPedido: false,
  proximoHorario: '2026-10-28T14:15', adicionais: [{ id: 'hid', nome: 'Hidratação', preco: 30, duracaoMin: 20 }], profissionais: [{ id: 'grazi', nome: 'Grazi' }, { id: 'lu', nome: 'Luciana' }],
}
const VITRINE = {
  salao: { nome: "Espaço D'elas", slug: 'espaco', endereco: 'Rua das Palmeiras, 120', comoChegar: 'Estacionamento em frente', comodidades: [], abertoHoje: null, timeZone: 'America/Sao_Paulo' },
  hojeAindaTem: [],
  categorias: [{ id: 'cabelo', nome: 'Cabelo' }],
  servicos: [CORTE],
}
const RESUMO = {
  id: 'ag1', status: 'agendado', dataHoraCivil: '2026-10-30T10:30', duracaoMinutos: 60, profissional: { id: 'grazi', nome: 'Grazi' }, servico: { id: 'corte', nome: 'Corte feminino' },
  podeAlterarAte: '2026-10-29T13:30:00.000Z', endereco: 'Rua das Palmeiras, 120', comoChegar: 'Estacionamento em frente', valorEstimado: 90,
}
const OFERTAS = { ofertas: ['2026-10-29T09:00', '2026-10-30T09:00', '2026-10-31T09:00'].map((inicio) => ({ inicio, profissional: { id: 'grazi', nome: 'Grazi' } })) }

let chamadas: Chamada[]
function instalar(rota: (c: Chamada) => Resposta | undefined = () => undefined) {
  chamadas = []
  globalThis.fetch = vi.fn(async (entrada: unknown, init?: RequestInit) => {
    const url = String(entrada)
    const method = init?.method ?? 'GET'
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    const c = { url, method, body, headers: new Headers(init?.headers) }
    chamadas.push(c)
    const r = rota(c) ?? padrao(c)
    if (!r) throw new Error(`fetch inesperado: ${method} ${url}`)
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } })
  }) as unknown as typeof fetch
}
function padrao(c: Chamada): Resposta | undefined {
  const u = new URL(c.url, 'http://x')
  if (u.pathname === '/api/vitrine/espaco') return { status: 200, body: VITRINE }
  if (u.pathname === '/api/agendar/espaco' && c.method === 'GET') return { status: 200, body: {} }
  if (u.pathname === '/api/agenda/ag1/resumo-publico') return { status: 200, body: RESUMO }
  if (u.pathname === '/api/agenda/ag1/ofertas-cancelamento') return { status: 200, body: OFERTAS }
  if (u.pathname === '/api/agenda/ag1/cancelar-link') return { status: 200, body: { status: 'cancelado' } }
  if (u.pathname === '/api/agenda/reagendar-publico') return { status: 200, body: { ok: true, status: 'agendado' } }
  if (u.pathname === '/api/agenda/disponibilidade') {
    const mes = u.searchParams.get('mes')
    const data = u.searchParams.get('data')
    if (mes) {
      const dias = Array.from({ length: 31 }, (_, i) => ({ data: `${mes}-${String(i + 1).padStart(2, '0')}`, nivel: 'livre', listaEspera: false }))
      return { status: 200, body: { mes, timeZone: 'America/Sao_Paulo', dias } }
    }
    if (data) return { status: 200, body: { data, horarios: [{ inicio: `${data}T09:00`, profissionalId: 'grazi' }, { inicio: `${data}T15:00`, profissionalId: 'grazi' }], proximoLivre: `${data}T09:00` } }
  }
  return undefined
}

function montar(link: LinkDaReserva | null = LINK) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <MinhaReserva slug="espaco" link={link} />
      <Toaster />
    </QueryClientProvider>,
  )
}
const escritas = (caminho: string) => chamadas.filter((c) => c.url.includes(caminho))

beforeAll(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-10-28T13:00:00Z')) // 10:00 em Brasília
})
afterAll(() => vi.useRealTimers())
beforeEach(() => definirTela(false))
afterEach(() => cleanup())

describe('link da reserva', () => {
  it('lê o id do token do link novo e aceita o link antigo com ?token=', () => {
    expect(lerLinkDaReserva(TOKEN, null)).toEqual({ id: 'ag1', token: TOKEN })
    expect(lerLinkDaReserva('ag9', 'tok')).toEqual({ id: 'ag9', token: 'tok' })
    expect(lerLinkDaReserva('qualquer-coisa', null)).toBeNull()
    expect(lerLinkDaReserva('a.b.c', null)).toBeNull()
  })
})

describe('Sua reserva (cli-11 … cli-14)', () => {
  it('mostra a reserva com o token do link e oferece cancelar e remarcar', async () => {
    instalar()
    montar()
    expect(await screen.findByRole('heading', { name: 'Sua reserva' })).toBeTruthy()
    expect(screen.getByText('com Grazi · 1h')).toBeTruthy()
    expect(screen.getByText('Sex, 30 out · 10:30')).toBeTruthy()
    expect(await screen.findByText("Espaço D'elas")).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remarcar' })).toBeTruthy()
    expect(escritas('resumo-publico')[0].headers.get('authorization')).toBe(`Bearer ${TOKEN}`)
  })

  it('link alheio ou expirado mostra erro sem dados da reserva', async () => {
    instalar((c) => (c.url.includes('resumo-publico') ? { status: 403, body: { erro: 'x', code: 'FORBIDDEN' } } : undefined))
    montar()
    expect(await screen.findByText('Link inválido ou expirado')).toBeTruthy()
    expect(screen.queryByText('Corte feminino')).toBeNull()
  })

  it('link sem token legível não consulta o servidor', async () => {
    instalar()
    montar(null)
    expect(await screen.findByText('Link inválido ou expirado')).toBeTruthy()
    expect(escritas('resumo-publico')).toHaveLength(0)
  })

  it('menos de 24 h: pede para falar com o salão e não oferece cancelar', async () => {
    instalar((c) => (c.url.includes('resumo-publico') ? { status: 200, body: { ...RESUMO, dataHoraCivil: '2026-10-28T16:00', podeAlterarAte: '2026-10-27T19:00:00.000Z' } } : undefined))
    montar()
    expect(await screen.findByText('Faltam menos de 24 horas')).toBeTruthy()
    expect(screen.getByText(/Assim a Grazi consegue reorganizar o dia/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull()
  })

  it.each([
    ['5547999990000', '5547999990000'],
    ['55999990000', '5555999990000'],
  ])('THY-60: "Falar com o salão" com %s abre wa.me/%s', async (salvo, esperado) => {
    instalar((c) => (c.url.includes('resumo-publico') ? { status: 200, body: { ...RESUMO, contatoSalao: salvo, dataHoraCivil: '2026-10-28T16:00', podeAlterarAte: '2026-10-27T19:00:00.000Z' } } : undefined))
    montar()
    const a = (await screen.findByRole('link', { name: /Falar com o salão/ })) as HTMLAnchorElement
    expect(a.href).toBe(`https://wa.me/${esperado}`)
  })

  it('cancelar oferece 3 horários da mesma profissional; um toque vira remarcação', async () => {
    instalar()
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByText('Prefere outro horário?')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Mudar para Amanhã, 29 out às 09:00' }))
    await waitFor(() => expect(escritas('reagendar-publico')).toHaveLength(1))
    const put = escritas('reagendar-publico')[0]
    expect(put.method).toBe('PUT')
    expect(put.body).toEqual({ accessToken: TOKEN, agendamentoId: 'ag1', novaDataHora: '2026-10-29T09:00:00' })
    expect(put.headers.get('idempotency-key')).toBeTruthy()
    expect(escritas('cancelar-link')).toHaveLength(0)
    expect(await screen.findByRole('heading', { name: 'Sua reserva' })).toBeTruthy()
  })

  it('cancelar mesmo assim envia o motivo escolhido', async () => {
    instalar()
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Imprevisto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar mesmo assim' }))
    await waitFor(() => expect(escritas('cancelar-link')).toHaveLength(1))
    expect(escritas('cancelar-link')[0].body).toEqual({ motivo: 'Imprevisto' })
  })

  it('servidor recusa por prazo (409 FORA_DO_PRAZO_LINK): volta com o aviso de 24 h', async () => {
    instalar((c) => (c.url.includes('cancelar-link') ? { status: 409, body: { erro: 'Prazo', code: 'FORA_DO_PRAZO_LINK', contatoSalao: '/espaco/agendar' } } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar mesmo assim' }))
    expect(await screen.findByText('Faltam menos de 24 horas')).toBeTruthy()
  })

  it('remarcar escolhe dia e hora no calendário e troca a reserva', async () => {
    instalar()
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Remarcar' }))
    expect(await screen.findByText('Corte feminino com Grazi · 1h')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: '15:00' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remarcar para Amanhã, 29 out · 15:00' }))
    await waitFor(() => expect(escritas('reagendar-publico')).toHaveLength(1))
    expect(escritas('reagendar-publico')[0].body).toMatchObject({ novaDataHora: '2026-10-29T15:00:00' })
    expect(chamadas.some((c) => c.url.includes('/api/agenda/disponibilidade') && c.url.includes('profissionalId=grazi'))).toBe(true)
  })
})

describe('Marcar de novo (cli-15)', () => {
  function montarDeNovo() {
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(
      <QueryClientProvider client={cliente}>
        <ReservaPublica slug="espaco" marcarDeNovo="pessoal" />
        <Toaster />
      </QueryClientProvider>,
    )
  }

  it('abre no "Quando?" com o serviço e a profissional da última vez', async () => {
    instalar((c) =>
      c.url.includes('/api/marcar-de-novo/pessoal')
        ? { status: 200, body: { salaoSlug: 'espaco', servicoId: 'corte', adicionais: ['hid'], profissionalId: 'grazi', cliente: { nome: 'Carla Mendes' }, grant: 'g' } }
        : undefined,
    )
    montarDeNovo()
    expect(await screen.findByText('Oi, Carla! Marcando de novo')).toBeTruthy()
    expect(screen.getByText('Corte feminino com Grazi, como da última vez.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Quando?' })).toBeTruthy()
    await waitFor(() => expect(chamadas.some((c) => c.url.includes('adicionais=hid') && c.url.includes('profissionalId=grazi'))).toBe(true))
    fireEvent.click(screen.getByRole('button', { name: 'Trocar' }))
    expect(await screen.findByRole('heading', { name: "Espaço D'elas" })).toBeTruthy()
  })

  it('link expirado (410) fica na vitrine com aviso', async () => {
    instalar((c) => (c.url.includes('/api/marcar-de-novo/') ? { status: 410, body: { erro: 'Link expirado', code: 'LINK_EXPIRADO' } } : undefined))
    montarDeNovo()
    expect(await screen.findByText('Esse link expirou. Escolha o serviço na vitrine.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: "Espaço D'elas" })).toBeTruthy()
  })
})
