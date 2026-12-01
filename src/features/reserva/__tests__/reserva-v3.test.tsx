// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { Toaster } from '@/components/ui/sonner'
import { definirTela } from '@/features/shell/__tests__/harness'
import { ReservaPublica } from '../screens/reserva-publica'
import { diaClicavel, duracao, horariosUnicos, rotuloDoDia, rotuloProximo, totalEstimado } from '../model/model'
import type { ServicoVitrine } from '../api/reserva-client'

type Chamada = { url: string; method: string; body: Record<string, unknown> | undefined; headers: Headers }
type Resposta = { status: number; body?: unknown }

const HOJE = '2026-10-28'

const GEL: ServicoVitrine = {
  id: 'gel', nome: 'Esmaltação em gel', categoria: 'unhas', preco: 90, duracaoMin: 90, descricao: 'Brilho e duração de até 3 semanas.',
  fotos: [], maisPedido: true, proximoHorario: '2026-10-29T09:00',
  adicionais: [{ id: 'fr', nome: 'Francesinha ou decoração', preco: 15.1, duracaoMin: 10 }, { id: 'spa', nome: 'Spa das mãos', preco: 25, duracaoMin: 15 }],
  profissionais: [{ id: 'debora', nome: 'Débora' }, { id: 'luciana', nome: 'Luciana' }],
}
const CORTE: ServicoVitrine = {
  id: 'corte', nome: 'Corte feminino', categoria: 'cabelo', preco: 90, duracaoMin: 60, descricao: null, fotos: ['/f/corte.jpg'], maisPedido: true,
  proximoHorario: '2026-10-28T16:30', adicionais: [], profissionais: [{ id: 'grazi', nome: 'Grazi' }],
}
const VITRINE = {
  salao: { nome: "Espaço D'elas", slug: 'espaco', endereco: 'Rua das Palmeiras, 120', comoChegar: 'Estacionamento em frente', comodidades: ['Estacionamento'], abertoHoje: { abre: '09:00', fecha: '19:00' }, timeZone: 'America/Sao_Paulo', whatsapp: '47999990000' },
  hojeAindaTem: ['2026-10-28T14:15', '2026-10-28T16:15'],
  categorias: [{ id: 'unhas', nome: 'Unhas' }, { id: 'cabelo', nome: 'Cabelo' }, { id: 'cilios', nome: 'Cílios' }],
  servicos: [GEL, CORTE],
}

/** Outubro: 28 com poucos, 29 livre, 30 lotado com lista de espera, 31 fechado; dias passados lotados sem lista. */
function nivelDe(data: string) {
  if (data < HOJE) return { nivel: 'lotado', listaEspera: false }
  if (data === '2026-10-28') return { nivel: 'pouco', listaEspera: false }
  if (data === '2026-10-30') return { nivel: 'lotado', listaEspera: true }
  if (data === '2026-10-31') return { nivel: 'fechado', listaEspera: false }
  return { nivel: 'livre', listaEspera: false }
}
function diasDoMes(mes: string) {
  const [a, m] = mes.split('-').map(Number)
  const n = new Date(Date.UTC(a, m, 0)).getUTCDate()
  return Array.from({ length: n }, (_, i) => {
    const data = `${mes}-${String(i + 1).padStart(2, '0')}`
    return { data, ...nivelDe(data) }
  })
}
function horariosDe(data: string) {
  const { nivel } = nivelDe(data)
  if (nivel === 'lotado' || nivel === 'fechado') return []
  if (data === '2026-10-28') return [{ inicio: `${data}T16:15`, profissionalId: 'luciana' }]
  return ['09:00', '09:45', '13:30'].flatMap((h) => [
    { inicio: `${data}T${h}`, profissionalId: 'debora' },
    { inicio: `${data}T${h}`, profissionalId: 'luciana' },
  ])
}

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
  if (c.method === 'GET' && u.pathname === '/api/vitrine/espaco') return { status: 200, body: VITRINE }
  if (c.method === 'GET' && u.pathname === '/api/agendar/espaco') return { status: 200, body: {} }
  if (u.pathname === '/api/agenda/disponibilidade') {
    const mes = u.searchParams.get('mes')
    const data = u.searchParams.get('data')
    if (mes) return { status: 200, body: { mes, timeZone: 'America/Sao_Paulo', dias: diasDoMes(mes) } }
    if (data) return { status: 200, body: { data, horarios: horariosDe(data), proximoLivre: horariosDe(data)[0]?.inicio ?? null } }
  }
  return undefined
}

const RECIBO = {
  id: 'ag1', horario: '09:00', cliente: 'Ana Souza', profissional: 'Débora', servico: 'Esmaltação em gel', upsells: ['Francesinha ou decoração'],
  status: 'agendado', preco: 105.1, duracaoTotal: 100, accessToken: 'tok',
  reserva: { id: 'ag1', dataHoraCivil: '2026-10-29T09:00', comoChegar: 'Estacionamento em frente', linkMinhaReserva: '/espaco/reagendar/tok' },
}

function montar(profissionalDoLink: string | null = null) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={cliente}>
      <ReservaPublica slug="espaco" profissionalDoLink={profissionalDoLink} />
      <Toaster />
    </QueryClientProvider>,
  )
}

const escritas = () => chamadas.filter((c) => c.method !== 'GET')

beforeAll(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-10-28T13:00:00Z')) // 10:00 em Brasília
})
afterAll(() => vi.useRealTimers())
beforeEach(() => definirTela(false))
afterEach(() => cleanup())

describe('regras da reserva', () => {
  it('textos do lab: duração, próximo horário e rótulo do dia', () => {
    expect(duracao(45)).toBe('45 min')
    expect(duracao(60)).toBe('1h')
    expect(duracao(90)).toBe('1h30')
    expect(rotuloProximo('2026-10-28T16:15', HOJE)).toBe('Hoje 16:15')
    expect(rotuloProximo('2026-10-29T09:00', HOJE)).toBe('Amanhã 09:00')
    expect(rotuloProximo('2026-10-30T09:00', HOJE)).toBe('Sex 09:00')
    expect(rotuloProximo('2026-11-12T09:00', HOJE)).toBe('12 nov 09:00')
    expect(rotuloDoDia('2026-10-29', HOJE)).toBe('Amanhã, 29 out')
    expect(rotuloDoDia('2026-11-04', HOJE)).toBe('Qua, 4 nov')
  })

  it('dia só é clicável com horário, ou lotado com lista de espera; passado e fora da janela nunca', () => {
    expect(diaClicavel('livre', false, '2026-10-29', HOJE)).toBe(true)
    expect(diaClicavel('pouco', false, HOJE, HOJE)).toBe(true)
    expect(diaClicavel('lotado', true, '2026-10-30', HOJE)).toBe(true)
    expect(diaClicavel('lotado', false, '2026-10-30', HOJE)).toBe(false)
    expect(diaClicavel('fechado', false, '2026-10-31', HOJE)).toBe(false)
    expect(diaClicavel('livre', false, '2026-10-27', HOJE)).toBe(false)
    expect(diaClicavel(undefined, false, '2026-10-29', HOJE)).toBe(false)
  })

  it('um horário por hora (sem preferência) e total estimado somado em centavos', () => {
    expect(horariosUnicos({ data: '2026-10-29', proximoLivre: null, horarios: horariosDe('2026-10-29') }).map((h) => [h.hora, h.profissionalId])).toEqual([
      ['09:00', 'debora'],
      ['09:45', 'debora'],
      ['13:30', 'debora'],
    ])
    expect(totalEstimado({ servico: { ...GEL, preco: 0.1 }, adicionais: [{ id: 'x', nome: 'x', preco: 0.2, duracaoMin: 0 }] })).toBe(0.3)
  })
})

async function ateQuando() {
  montar()
  fireEvent.click(await screen.findByRole('button', { name: /Esmaltação em gel, R\$ 90,00/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'Escolher esmaltação em gel' }))
  fireEvent.click(await screen.findByRole('checkbox', { name: /Francesinha/ }))
  expect(screen.getByRole('button', { name: 'Continuar · R$ 105,10' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Continuar · R$ 105,10' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Escolher horário' }))
  expect(await screen.findByRole('heading', { name: 'Com quem?' })).toBeTruthy()
  fireEvent.click(screen.getByRole('radio', { name: /Débora/ }))
  expect(await screen.findByRole('heading', { name: 'Quando?' })).toBeTruthy()
}

describe('reserva pública v3', () => {
  it('vitrine com selo do próximo horário, "Hoje ainda tem" e categorias só com serviço', async () => {
    instalar()
    montar()
    expect(await screen.findByRole('heading', { name: "Espaço D'elas" })).toBeTruthy()
    expect(screen.getByText('Aberto até 19h')).toBeTruthy()
    expect(screen.getByText('Amanhã 09:00')).toBeTruthy()
    expect(screen.getByText('Hoje 16:30')).toBeTruthy()
    expect(screen.getByText('14:15')).toBeTruthy()
    const cats = within(screen.getByRole('group', { name: 'Categorias' }))
    expect(cats.getAllByRole('button').map((b) => b.textContent)).toEqual(['Todos', 'Unhas', 'Cabelo'])
    fireEvent.click(cats.getByRole('button', { name: 'Cabelo' }))
    expect(screen.queryByRole('button', { name: /Esmaltação em gel/ })).toBeNull()
    // O cookie de visitante vem da própria vitrine: nenhuma chamada ao GET antigo.
    expect(chamadas.some((c) => c.url === '/api/agendar/espaco' && c.method === 'GET')).toBe(false)
  })

  it('escolhe serviço, adicional, profissional e horário; confirma e mostra o recibo do servidor', async () => {
    instalar((c) => (c.method === 'POST' && c.url === '/api/agendar/espaco' ? { status: 201, body: RECIBO } : undefined))
    await ateQuando()

    // dia lotado com lista é clicável; fechado e passado não
    expect((await screen.findByRole('button', { name: /30 de outubro, lotado, lista de espera/ })).hasAttribute('disabled')).toBe(false)
    expect(screen.getByRole('button', { name: /31 de outubro, fechado/ }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: /27 de outubro/ }).hasAttribute('disabled')).toBe(true)

    const nove = await screen.findByRole('button', { name: '09:00' })
    expect(screen.getByText('3 horários livres')).toBeTruthy()
    fireEvent.click(nove)
    fireEvent.click(screen.getByRole('button', { name: 'Continuar · Amanhã, 29 out · 09:00' }))

    expect(await screen.findByRole('heading', { name: 'Seus dados' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar reserva' }))
    expect(escritas()).toHaveLength(0)
    fireEvent.change(screen.getByPlaceholderText('Como podemos te chamar'), { target: { value: 'Ana Souza' } })
    fireEvent.change(screen.getByPlaceholderText('(47) 90000-0000'), { target: { value: '(47) 99812-4410' } })
    fireEvent.click(screen.getByRole('button', { name: 'Instagram' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar reserva' }))

    expect(await screen.findByRole('heading', { name: 'Reserva confirmada' })).toBeTruthy()
    const post = escritas()[0]
    expect(post.body).toEqual({
      profissionalId: 'debora', servicoId: 'gel', dataHora: '2026-10-29T09:00:00', clienteNome: 'Ana Souza', clienteTelefone: '(47) 99812-4410',
      upsellIds: ['fr'], origem: 'instagram',
    })
    expect(post.headers.get('Idempotency-Key')).toBeTruthy()
    expect(screen.getByText('Te esperamos, Ana!')).toBeTruthy()
    expect(screen.getByText(/espaco\/reagendar\/tok/)).toBeTruthy()
    expect(screen.getByText('Rua das Palmeiras, 120')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Abrir no Maps' }).getAttribute('href')).toContain('Rua%20das%20Palmeiras')
    expect(screen.getByRole('heading', { name: 'Aproveite a ida' })).toBeTruthy()
  })

  it('sem preferência envia a profissional do horário escolhido', async () => {
    instalar((c) => (c.method === 'POST' && c.url === '/api/agendar/espaco' ? { status: 201, body: RECIBO } : undefined))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Esmaltação em gel, R\$ 90,00/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Escolher esmaltação em gel' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar · R$ 90,00' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Escolher horário' }))
    fireEvent.click(await screen.findByRole('radio', { name: /Sem preferência/ }))
    fireEvent.click(await screen.findByRole('button', { name: '13:30' }))
    fireEvent.click(screen.getByRole('button', { name: /^Continuar · / }))
    fireEvent.change(await screen.findByPlaceholderText('Como podemos te chamar'), { target: { value: 'Ana' } })
    fireEvent.change(screen.getByPlaceholderText('(47) 90000-0000'), { target: { value: '47998124410' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar reserva' }))
    await screen.findByRole('heading', { name: 'Reserva confirmada' })
    expect(escritas()[0].body).toMatchObject({ profissionalId: 'debora', dataHora: '2026-10-29T13:30:00' })
    expect(chamadas.some((c) => c.url.includes('disponibilidade') && c.url.includes('profissionalId'))).toBe(false)
  })

  it('link pessoal e serviço de uma profissional só pulam o "Com quem"', async () => {
    instalar()
    montar('luciana')
    fireEvent.click(await screen.findByRole('button', { name: /Esmaltação em gel, R\$ 90,00/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Escolher esmaltação em gel' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar · R$ 90,00' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Escolher horário' }))
    expect(await screen.findByText('Esmaltação em gel com Luciana · 1h30')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('group', { name: 'Categorias' })).toBeTruthy()
  })

  it('horário tomado no caminho: volta ao Quando, avisa, risca o horário e mantém os dados', async () => {
    instalar((c) => (c.method === 'POST' && c.url === '/api/agendar/espaco' ? { status: 409, body: { erro: 'Horario indisponivel', code: 'CONFLICT' } } : undefined))
    await ateQuando()
    fireEvent.click(await screen.findByRole('button', { name: '09:00' }))
    fireEvent.click(screen.getByRole('button', { name: /^Continuar · / }))
    fireEvent.change(await screen.findByPlaceholderText('Como podemos te chamar'), { target: { value: 'Ana' } })
    fireEvent.change(screen.getByPlaceholderText('(47) 90000-0000'), { target: { value: '47998124410' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar reserva' }))

    expect(await screen.findByText('Esse horário acabou de ser reservado')).toBeTruthy()
    expect((await screen.findByRole('button', { name: '09:00, acabou de ser reservado' })).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Escolha um horário' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '09:45' }))
    fireEvent.click(screen.getByRole('button', { name: /^Continuar · / }))
    expect(((await screen.findByPlaceholderText('Como podemos te chamar')) as HTMLInputElement).value).toBe('Ana')
  })

  it('dia lotado: entra na lista de espera com período, nome e WhatsApp', async () => {
    instalar((c) => (c.method === 'POST' && c.url === '/api/agendar/espaco' ? { status: 201, body: { listaEspera: { id: 'le1', posicao: 2 } } } : undefined))
    await ateQuando()
    fireEvent.click(await screen.findByRole('button', { name: /30 de outubro, lotado, lista de espera/ }))
    expect(await screen.findByText('Dia lotado')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Me avise se abrir vaga' }))
    const folha = await screen.findByRole('dialog')
    expect(within(folha).getByText(/Sex, 30 out está lotado/)).toBeTruthy()
    fireEvent.click(within(folha).getByRole('radio', { name: 'Só à tarde' }))
    fireEvent.change(within(folha).getByPlaceholderText('Como podemos te chamar'), { target: { value: 'Ana' } })
    fireEvent.change(within(folha).getByPlaceholderText('(47) 90000-0000'), { target: { value: '47998124410' } })
    fireEvent.click(within(folha).getByRole('button', { name: 'Entrar na lista' }))
    expect(await screen.findByText('Você está na lista de espera deste dia')).toBeTruthy()
    expect(escritas()[0].body).toEqual({
      servicoId: 'gel', profissionalId: 'debora', clienteNome: 'Ana', clienteTelefone: '47998124410', listaEspera: { data: '2026-10-30', periodo: 'tarde' },
    })
  })

  it('perfil: cuidado pede aceite; salvar confirma o código do WhatsApp e envia o consentimento', async () => {
    instalar((c) => {
      if (c.method === 'POST' && c.url === '/api/agendar/espaco') return { status: 201, body: RECIBO }
      if (c.method === 'POST' && c.url === '/api/agendar/espaco/verificacao') return { status: 202, body: { enviado: true, expiraEm: '2026-10-28T13:10:00Z' } }
      if (c.method === 'PUT' && c.url === '/api/agendar/espaco/verificacao') return { status: 200, body: { grant: 'g1', cliente: { nome: 'Ana' } } }
      if (c.method === 'PUT' && c.url === '/api/agendar/espaco/perfil') return { status: 200, body: { ok: true } }
      return undefined
    })
    await ateQuando()
    fireEvent.click(await screen.findByRole('button', { name: '09:00' }))
    fireEvent.click(screen.getByRole('button', { name: /^Continuar · / }))
    fireEvent.change(await screen.findByPlaceholderText('Como podemos te chamar'), { target: { value: 'Ana' } })
    fireEvent.change(screen.getByPlaceholderText('(47) 90000-0000'), { target: { value: '47998124410' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar reserva' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Completar' }))

    const folha = await screen.findByRole('dialog')
    fireEvent.change(within(folha).getByLabelText('Dia do aniversário'), { target: { value: '12' } })
    fireEvent.change(within(folha).getByLabelText('Mês do aniversário'), { target: { value: '3' } })
    fireEvent.click(within(folha).getByRole('button', { name: 'Alergia a henna' }))
    expect(within(folha).getByRole('button', { name: 'Marque a autorização acima' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(within(folha).getByRole('checkbox'))
    fireEvent.click(within(folha).getByRole('button', { name: 'Salvar perfil' }))

    const codigo = await screen.findByPlaceholderText('000000')
    fireEvent.change(codigo, { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar e salvar' }))
    expect(await screen.findByText('Perfil completo')).toBeTruthy()
    const perfil = chamadas.find((c) => c.url === '/api/agendar/espaco/perfil')!
    expect(perfil.headers.get('Authorization')).toBe('Bearer g1')
    expect(perfil.body).toEqual({ aniversario: { dia: 12, mes: 3 }, cuidados: [{ tipo: 'alergia', texto: 'Alergia a henna' }], consentimentoCuidados: true })
    expect(chamadas.find((c) => c.method === 'PUT' && c.url.endsWith('/verificacao'))!.body).toEqual({ telefone: '47998124410', codigo: '123456' })
  })

  it('perfil: com grantPerfil da reserva salva sem pedir código', async () => {
    instalar((c) => {
      if (c.method === 'POST' && c.url === '/api/agendar/espaco') return { status: 201, body: { ...RECIBO, grantPerfil: 'gp1' } }
      if (c.method === 'PUT' && c.url === '/api/agendar/espaco/perfil') return { status: 200, body: { ok: true } }
      return undefined
    })
    await ateQuando()
    fireEvent.click(await screen.findByRole('button', { name: '09:00' }))
    fireEvent.click(screen.getByRole('button', { name: /^Continuar · / }))
    fireEvent.change(await screen.findByPlaceholderText('Como podemos te chamar'), { target: { value: 'Ana' } })
    fireEvent.change(screen.getByPlaceholderText('(47) 90000-0000'), { target: { value: '47998124410' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar reserva' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Completar' }))
    const folha = await screen.findByRole('dialog')
    fireEvent.change(within(folha).getByLabelText('Dia do aniversário'), { target: { value: '12' } })
    fireEvent.change(within(folha).getByLabelText('Mês do aniversário'), { target: { value: '3' } })
    fireEvent.click(within(folha).getByRole('button', { name: 'Salvar perfil' }))
    expect(await screen.findByText('Perfil completo')).toBeTruthy()
    expect(chamadas.some((c) => c.url.endsWith('/verificacao'))).toBe(false)
    expect(chamadas.find((c) => c.url === '/api/agendar/espaco/perfil')!.headers.get('Authorization')).toBe('Bearer gp1')
  })

  it('vitrine mostra o WhatsApp do salão', async () => {
    instalar(() => undefined)
    montar()
    const a = (await screen.findByRole('link', { name: /Falar com o salão/ })) as HTMLAnchorElement
    expect(a.href).toBe('https://wa.me/5547999990000')
  })

  it('THY-60: salão com DDD 55 ganha o DDI do Brasil', async () => {
    instalar((c) => (c.url === '/api/vitrine/espaco' ? { status: 200, body: { ...VITRINE, salao: { ...VITRINE.salao, whatsapp: '55999990000' } } } : undefined))
    montar()
    const a = (await screen.findByRole('link', { name: /Falar com o salão/ })) as HTMLAnchorElement
    expect(a.href).toBe('https://wa.me/5555999990000')
  })

  it('erro da vitrine não vira vitrine vazia', async () => {
    instalar((c) => (c.url === '/api/vitrine/espaco' ? { status: 500, body: { erro: 'x' } } : undefined))
    montar()
    expect(await screen.findByText('Não foi possível abrir a vitrine')).toBeTruthy()
    expect(screen.queryByText('Nenhum serviço disponível agora.')).toBeNull()
  })
})
