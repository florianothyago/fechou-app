import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lerEventoAoVivo } from '@/features/shared/live/event-keys'
import { isAllowed, requiredAccess } from '@/lib/authz'

const db = vi.hoisted(() => ({
  domainEventOutbox: { findFirst: vi.fn(), findMany: vi.fn() },
  usuario: { findUnique: vi.fn() },
}))
vi.mock('@/shared/db/client', () => ({ db }))
vi.mock('@/lib/db', () => ({ db }))
import { GET } from '../route'

const row = (id: string, salonId: string, eventType: string, profissionalId = 'p1') => ({
  eventId: id, salonId, eventType, aggregateType: 'Agendamento', aggregateId: `a-${id}`,
  createdAt: new Date(`2026-01-01T00:00:0${id}.000Z`), occurredAt: new Date('2026-01-01T00:00:00Z'),
  payload: { profissionalId, valorTotal: 5000, cliente: 'segredo' },
})
const rows = [row('1', 's1', 'agendamento.criado'), row('2', 's2', 'agendamento.criado'), row('3', 's1', 'atendimento.concluido', 'p2'), row('4', 's1', 'agendamento.alterado'), row('5', 's1', 'agendamento.lembrete')]
const headers = (role = 'gestor') => ({ 'x-salon-id': 's1', 'x-user-id': 'u1', 'x-user-role': role, 'x-session-version': '0', ...(role === 'profissional' ? { 'x-profissional-id': 'p1' } : {}) })

beforeEach(() => {
  vi.clearAllMocks()
  db.usuario.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({
    id: where.id,
    salonId: 's1',
    papel: 'gestor',
    profissionalId: null,
    sessoesValidasDesde: null,
    profissional: null,
  }))
  db.domainEventOutbox.findFirst.mockImplementation(async ({ where }: { where: { salonId: string, eventId?: string } }) => {
    const found = rows.filter(r => r.salonId === where.salonId && (!where.eventId || r.eventId === where.eventId))
    return where.eventId ? found[0] ?? null : found.at(-1) ?? null
  })
  db.domainEventOutbox.findMany.mockImplementation(async ({ where }: { where: { salonId: string, createdAt: { gt: Date } } }) => rows.filter(r => r.salonId === where.salonId && r.createdAt > where.createdAt.gt))
})

afterEach(() => vi.useRealTimers())

async function read(role = 'gestor', cursor = '1') {
  db.usuario.findUnique.mockResolvedValue({
    id: 'u1',
    salonId: 's1',
    papel: role,
    profissionalId: role === 'profissional' ? 'p1' : null,
    sessoesValidasDesde: null,
    profissional: role === 'profissional' ? { id: 'p1', salonId: 's1', ativo: true } : null,
  })
  const abort = new AbortController()
  const res = await GET(new Request('http://localhost/api/eventos', { headers: { ...headers(role), 'Last-Event-ID': cursor }, signal: abort.signal }))
  const reader = res.body!.getReader()
  expect(new TextDecoder().decode((await reader.read()).value)).toBe(': conectado\n\n')
  const chunk = await reader.read()
  abort.abort()
  await reader.cancel()
  return { res, text: new TextDecoder().decode(chunk.value) }
}

describe('GET /api/eventos', () => {
  it('exige sessão e permite os três papéis no proxy', async () => {
    expect((await GET(new Request('http://localhost/api/eventos'))).status).toBe(401)
    expect(requiredAccess('/api/eventos', 'GET')).toBe('authenticated')
    for (const role of ['gestor', 'profissional', 'recepcionista'] as const) expect(isAllowed('/api/eventos', 'GET', role)).toBe(true)
  })
  it('retoma após o cursor no próprio salão e envia mensagem compatível sem payload sensível', async () => {
    const { res, text } = await read()
    expect(res.headers.get('content-type')).toContain('text/event-stream')
    expect(res.headers.get('cache-control')).toBe('no-cache, no-transform')
    expect(res.headers.get('x-accel-buffering')).toBe('no')
    expect(text).not.toContain('a-2')
    expect(text).not.toContain('a-1')
    expect(text).not.toContain('segredo')
    expect(text).not.toContain('valorTotal')
    expect(text).not.toContain('event:')
    const messages = text.trim().split('\n\n')
    expect(messages).toHaveLength(2)
    for (const message of messages) {
      const [id, data] = message.split('\n')
      const event = lerEventoAoVivo(data.slice(6))
      expect(event?.id).toBe(id.slice(4))
      expect(event).not.toBeNull()
    }
  })
  it('profissional recebe somente eventos vinculados à própria profissional', async () => {
    const { text } = await read('profissional')
    expect(text).not.toContain('a-3')
    expect(text).toContain('a-4')
  })
  it('recepcionista não recebe eventos financeiros nem tipos desconhecidos', async () => {
    db.domainEventOutbox.findMany.mockResolvedValueOnce([
      row('3', 's1', 'caixa.fechado'), row('4', 's1', 'despesa.lancada'), row('5', 's1', 'repasse.registrado'), row('6', 's1', 'agendamento.alterado'),
    ])
    const { text } = await read('recepcionista')
    expect(text).toContain('a-6')
    expect(text).not.toContain('a-3')
    expect(text).not.toContain('a-4')
    expect(text).not.toContain('a-5')
  })
  it('libera os headers sem esperar a busca pelo cursor', async () => {
    db.domainEventOutbox.findFirst.mockImplementationOnce(() => new Promise(() => {}))
    const pending = GET(new Request('http://localhost/api/eventos', {
      headers: { ...headers(), 'Last-Event-ID': '1' },
    }))
    const response = await Promise.race([pending, new Promise<null>(resolve => setTimeout(() => resolve(null), 50))])
    expect(response).not.toBeNull()
    const reader = response!.body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe(': conectado\n\n')
    await reader.cancel()
  })

  it('fecha cliente que não consome a fila sem deixar o polling ativo', async () => {
    vi.useFakeTimers()
    db.domainEventOutbox.findMany.mockResolvedValue([])
    const log = vi.spyOn(console, 'info').mockImplementation(() => {})
    const res = await GET(new Request('http://localhost/api/eventos', { headers: headers() }))

    await vi.advanceTimersByTimeAsync(75_000)
    const calls = db.domainEventOutbox.findMany.mock.calls.length
    await vi.advanceTimersByTimeAsync(25_000)
    expect(db.domainEventOutbox.findMany).toHaveBeenCalledTimes(calls)
    expect(log).toHaveBeenCalledWith({ event: 'sse_closed', reason: 'slow_consumer' })
    await expect(res.body!.getReader().read()).rejects.toThrow('Fila SSE não consumida')
    log.mockRestore()
  })

  it('envia batimento e interrompe consultas ao desconectar', async () => {
    vi.useFakeTimers()
    db.domainEventOutbox.findMany.mockResolvedValue([])
    const abort = new AbortController()
    const res = await GET(new Request('http://localhost/api/eventos', { headers: { ...headers(), 'Last-Event-ID': '1' }, signal: abort.signal }))
    const reader = res.body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe(': conectado\n\n')
    await vi.advanceTimersByTimeAsync(25000)
    expect(new TextDecoder().decode((await reader.read()).value)).toBe(': ping\n\n')
    abort.abort()
    const calls = db.domainEventOutbox.findMany.mock.calls.length
    await vi.advanceTimersByTimeAsync(30000)
    expect(db.domainEventOutbox.findMany).toHaveBeenCalledTimes(calls)
    expect((await reader.read()).done).toBe(true)
  })
  it('entrega evento confirmado depois dentro da janela sem repetir o mesmo id', async () => {
    vi.useFakeTimers()
    const earlier = row('3', 's1', 'agendamento.criado')
    const later = row('4', 's1', 'agendamento.alterado')
    const anchor = row('1', 's1', 'agendamento.criado')
    db.domainEventOutbox.findFirst.mockResolvedValue(anchor)
    db.domainEventOutbox.findMany.mockResolvedValueOnce([later]).mockResolvedValue([earlier, later])
    const abort = new AbortController()
    const res = await GET(new Request('http://localhost/api/eventos', { headers: { ...headers(), 'Last-Event-ID': '1' }, signal: abort.signal }))
    const reader = res.body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe(': conectado\n\n')
    expect(new TextDecoder().decode((await reader.read()).value)).toContain('id: 4\n')
    await vi.advanceTimersByTimeAsync(2000)
    const text = new TextDecoder().decode((await reader.read()).value)
    expect(text).toContain('id: 3\n')
    expect(text).not.toContain('id: 4\n')
    expect(db.domainEventOutbox.findMany.mock.calls[0][0].where.createdAt.gt).toEqual(new Date(anchor.createdAt.getTime() - 5000))
    abort.abort()
  })
  it('cursor de outro salão recomeça da janela de 5 s antes de agora, só do próprio salão', async () => {
    vi.useFakeTimers()
    const now = new Date('2026-01-02T00:00:00Z')
    vi.setSystemTime(now)
    for (const id of ['2', 'inexistente']) {
      const res = await GET(new Request('http://localhost/api/eventos', { headers: { ...headers(), 'Last-Event-ID': id } }))
      expect(res.status).toBe(200)
      await vi.advanceTimersByTimeAsync(0)
      expect(db.domainEventOutbox.findMany.mock.lastCall?.[0].where).toEqual({ salonId: 's1', createdAt: { gt: new Date(now.getTime() - 5000) } })
      await res.body!.cancel()
    }
  })
})
