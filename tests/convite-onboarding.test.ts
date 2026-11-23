import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST as postConvite } from '@/app/api/profissionais/convite/route'
import { GET as getAceitarConvite, POST as postAceitarConvite } from '@/app/api/auth/aceitar-convite/route'
import { GET as getAgendarSlug } from '@/app/api/agendar/[slug]/route'
import { PUT as putCancelar } from '@/app/api/agenda/cancelar/route'
import { POST as postBloqueio } from '@/app/api/agenda/bloqueio/route'

const mockUsuarioFindUnique = vi.fn()
const mockUsuarioFindFirst = vi.fn()
const mockUsuarioCreate = vi.fn()
const mockProfUpdate = vi.fn().mockResolvedValue({})
const mockProfFindUnique = vi.fn()
const mockProfFindFirst = vi.fn()
const mockSalonFindUnique = vi.fn()
const mockAgendamentoFindFirst = vi.fn()
const mockAgendamentoFindMany = vi.fn()
const mockAgendamentoUpdate = vi.fn()
const mockAgendamentoCreate = vi.fn()
const mockClienteFindFirst = vi.fn()
const mockClienteCreate = vi.fn()
const mockServicoFindFirst = vi.fn()
const mockServicoFindMany = vi.fn()
const mockProfFindMany = vi.fn()

vi.mock('@/shared/serializable-retry/with-serializable-tx', () => ({withSerializableTx:(client:any,fn:(tx:any)=>unknown)=>fn(client)}))

vi.mock('@/lib/db', () => ({
  db: {
    usuario: {
      findUnique: (...a: unknown[]) => mockUsuarioFindUnique(...a),
      findFirst: (...a: unknown[]) => mockUsuarioFindFirst(...a),
      create: (...a: unknown[]) => mockUsuarioCreate(...a),
    },
    profissional: {
      update: (...a: unknown[]) => mockProfUpdate(...a),
      findUnique: (...a: unknown[]) => mockProfFindUnique(...a),
      findFirst: (...a: unknown[]) => mockProfFindFirst(...a),
      findMany: (...a: unknown[]) => mockProfFindMany(...a),
    },
    salon: {
      findUnique: (...a: unknown[]) => mockSalonFindUnique(...a),
    },
    agendamento: {
      findFirst: (...a: unknown[]) => mockAgendamentoFindFirst(...a),
      findMany: (...a: unknown[]) => mockAgendamentoFindMany(...a),
      update: (...a: unknown[]) => mockAgendamentoUpdate(...a),
      create: (...a: unknown[]) => mockAgendamentoCreate(...a),
    },
    cliente: {
      findFirst: (...a: unknown[]) => mockClienteFindFirst(...a),
      create: (...a: unknown[]) => mockClienteCreate(...a),
    },
    servico: {
      findFirst: (...a: unknown[]) => mockServicoFindFirst(...a),
      findMany: (...a: unknown[]) => mockServicoFindMany(...a),
    },
  },
}))

vi.mock('@/lib/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth')>()
  return {
    ...actual,
    SESSION_COOKIE: 'fechou-session',
    hashPassword: () => Promise.resolve('hashed-pass'),
    verifyPassword: vi.fn(),
    getSalonId: (req: Request) => req.headers.get('x-salon-id') || '',
    getUserId: (req: Request) => req.headers.get('x-user-id') || '',
    getProfissionalId: (req: Request) => req.headers.get('x-profissional-id') || '',
    getUserRole: (req: Request) => req.headers.get('x-user-role') || null,
  }
})

describe('DEC-021, DEC-022 e DEC-023 — Backend Features', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockProfFindFirst.mockReset(); mockProfFindUnique.mockReset(); mockProfFindFirst.mockImplementation((...a:unknown[])=>mockProfFindUnique(...a))
    mockUsuarioFindUnique.mockResolvedValue(null)
    mockUsuarioFindFirst.mockImplementation(async ({ where }) =>
      where.id === 'user-g' && where.salonId === 'salon-1'
        ? { nome: 'Gestora', sessoesValidasDesde: null }
        : null,
    )
    mockAgendamentoFindMany.mockResolvedValue([])
  })

  describe('DEC-023: Geração de Convite e Primeiro Acesso', () => {
    it('POST /api/profissionais/convite gera token para gestor', async () => {
      mockUsuarioFindUnique.mockImplementation(async (args: any) => {
        if (args?.where?.id === 'user-gestor') return { id: 'user-gestor', profissionalId: null }
        return null
      })
      mockProfFindFirst.mockResolvedValue({ id: 'prof-1', nome: 'Bia', salonId: 'salon-1', ativo: true })

      const req = new Request('http://localhost/api/profissionais/convite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': 'user-gestor', 'x-salon-id': 'salon-1', 'x-user-role': 'gestor' },
        body: JSON.stringify({ profissionalId: 'prof-1', email: 'bia@salao.com' }),
      })

      const res = await postConvite(req)
      expect(res.status).toBe(201)
      const data = await res.json()
      expect(data.ok).toBe(true)
      expect(data.token).toBeDefined()
      expect(data.conviteUrl).toContain(data.token)
    })

    it('POST /api/profissionais/convite retorna 403 se chamador for profissional', async () => {
      mockUsuarioFindUnique.mockResolvedValue({ id: 'user-prof', profissionalId: 'prof-2' })

      const req = new Request('http://localhost/api/profissionais/convite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': 'user-prof', 'x-salon-id': 'salon-1', 'x-user-role': 'profissional', 'x-profissional-id': 'prof-2' },
        body: JSON.stringify({ profissionalId: 'prof-1', email: 'bia@salao.com' }),
      })

      const res = await postConvite(req)
      expect(res.status).toBe(403)
    })

    it('GET /api/auth/aceitar-convite valida token e retorna dados do salao e profissional', async () => {
      // Primeiro gera um token valido usando a rota postConvite
      mockUsuarioFindUnique.mockImplementation(async (args: any) => {
        if (args?.where?.id === 'user-g') return { profissionalId: null }
        return null
      })
      mockProfFindFirst.mockResolvedValue({ id: 'prof-1', nome: 'Bia', salonId: 'salon-1', ativo: true })

      const reqConv = new Request('http://localhost/api/profissionais/convite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': 'user-g', 'x-salon-id': 'salon-1', 'x-user-role': 'gestor' },
        body: JSON.stringify({ profissionalId: 'prof-1', email: 'bia@salao.com' }),
      })
      const resConv = await postConvite(reqConv)
      const { token } = await resConv.json()

      mockProfFindUnique.mockResolvedValue({ id: 'prof-1', nome: 'Bia' })
      mockSalonFindUnique.mockResolvedValue({ id: 'salon-1', nome: 'Studio Beleza', slug: 'studio-beleza' })

      const resAceitar = await getAceitarConvite(new Request(`http://localhost/api/auth/aceitar-convite?token=${token}`))
      expect(resAceitar.status).toBe(200)
      const dataAceitar = await resAceitar.json()
      expect(dataAceitar.ok).toBe(true)
      expect(dataAceitar.email).toBe('bia@salao.com')
      expect(dataAceitar.profissionalNome).toBe('Bia')
      expect(dataAceitar.salonNome).toBe('Studio Beleza')
    })

    it('POST /api/auth/aceitar-convite define senha e cria usuario', async () => {
      mockUsuarioFindUnique.mockImplementation(async (args: any) => {
        if (args?.where?.id === 'user-g') return { profissionalId: null }
        return null
      })
      mockProfFindFirst.mockResolvedValue({ id: 'prof-1', nome: 'Bia', salonId: 'salon-1', ativo: true })

      const reqConv = new Request('http://localhost/api/profissionais/convite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': 'user-g', 'x-salon-id': 'salon-1', 'x-user-role': 'gestor' },
        body: JSON.stringify({ profissionalId: 'prof-1', email: 'bia@salao.com' }),
      })
      const resConv = await postConvite(reqConv)
      const { token } = await resConv.json()

      mockProfFindUnique.mockResolvedValue({ id: 'prof-1', nome: 'Bia' })
      mockUsuarioCreate.mockResolvedValue({ id: 'user-novo', email: 'bia@salao.com', nome: 'Bia', salonId: 'salon-1', papel: 'profissional', profissionalId: 'prof-1' })

      const reqPost = new Request('http://localhost/api/auth/aceitar-convite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, senha: 'minhasenha123' }),
      })

      const resPost = await postAceitarConvite(reqPost)
      expect(resPost.status).toBe(201)
      const dataPost = await resPost.json()
      expect(dataPost.ok).toBe(true)
      expect(dataPost.usuario.email).toBe('bia@salao.com')

      // Verifica que o token de convite emitido NAO autentica sessao (AC-P0-02)
      const { verifyToken, signToken } = await import('@/lib/auth')
      expect(await verifyToken(token)).toBeNull()

      // E que um token de sessao real e rejeitado se enviado ao endpoint de convite (EC-P0-01)
      const sessionToken = await signToken({
        userId: 'user-novo',
        salonId: 'salon-1',
        email: 'bia@salao.com',
        role: 'profissional',
        profissionalId: 'prof-1',
      })
      const resSessionAsInvite = await getAceitarConvite(
        new Request(`http://localhost/api/auth/aceitar-convite?token=${sessionToken}`)
      )
      expect(resSessionAsInvite.status).toBe(400)
    })

    it('EC-P0-02: GET e POST /api/auth/aceitar-convite retornam 404 se profissional estiver inativa', async () => {
      const { signInviteToken } = await import('@/lib/auth')
      const token = await signInviteToken({
        salonId: 'salon-1',
        email: 'inativa@salao.com',
        profissionalId: 'prof-inativa',
      })

      mockProfFindUnique.mockResolvedValue({ id: 'prof-inativa', nome: 'Inativa', ativo: false })
      mockSalonFindUnique.mockResolvedValue({ id: 'salon-1', nome: 'Studio', slug: 'studio' })

      const resGet = await getAceitarConvite(
        new Request(`http://localhost/api/auth/aceitar-convite?token=${token}`)
      )
      expect(resGet.status).toBe(404)

      const resPost = await postAceitarConvite(
        new Request('http://localhost/api/auth/aceitar-convite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, senha: 'minhasenha123' }),
        })
      )
      expect(resPost.status).toBe(403)
    })
  })

  describe('DEC-022: Profissional Dedicada em GET /api/agendar/[slug]', () => {
    it('retorna profissionalDedicada quando query param ?profissional=[id] e informado', async () => {
      mockSalonFindUnique.mockResolvedValue({ id: 'salon-1', nome: 'Salao Top', slug: 'salao-top', horaAbertura: 480, horaFechamento: 1080 })
      mockProfFindFirst.mockResolvedValue({ id: 'prof-dedicada', nome: 'Carla' })
      mockProfFindMany.mockResolvedValue([{ id: 'prof-dedicada', nome: 'Carla' }, { id: 'prof-2', nome: 'Fernanda' }])
      mockServicoFindMany.mockResolvedValue([])

      const res = await getAgendarSlug(
        new Request('http://localhost/api/agendar/salao-top?profissional=prof-dedicada'),
        { params: Promise.resolve({ slug: 'salao-top' }) }
      )

      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.profissionalDedicada).toEqual({ id: 'prof-dedicada', nome: 'Carla' })
    })
  })

  // Agenda/DEC-021 mutation proofs moved to tests/integration/agenda.test.ts (real PostgreSQL).
})
