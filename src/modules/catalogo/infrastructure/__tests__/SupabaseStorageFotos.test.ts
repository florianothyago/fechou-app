import { afterEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db'
import { SupabaseStorageFotos } from '../SupabaseStorageFotos'
import { ArmazenamentoFotosMemoria } from '../ArmazenamentoFotosMemoria'
import { obterArmazenamentoDeFotos } from '../obterArmazenamentoDeFotos'
import { adicionarFoto, removerFoto, restaurarFoto } from '../PrismaFotosV3'
import { expurgarFotosRemovidas } from '../expurgarFotosRemovidas'
import sharp from 'sharp'

vi.mock('@/lib/db', () => ({
  db: { servicoFoto: { findMany: vi.fn() } },
}))
vi.mock('@/shared/serializable-retry/with-serializable-tx', () => ({
  withSerializableTx: (_: unknown, callback: (tx: unknown) => unknown) => callback(tx),
}))

const config = { url: 'https://test-project.supabase.co', serviceRoleKey: 'chave-ficticia' }
const base = `${config.url}/storage/v1/object`
const caminho = 'salons/s1/servicos/srv1/686784f6-5533-41b7-9133-6bc804787a4a.webp'
const ctx = { salonId: 's1', userId: 'u1', role: 'gestor', profissionalId: null } as const
const tx = {
  usuario: { findUnique: vi.fn() },
  servico: { findFirst: vi.fn() },
  servicoFoto: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
}

function fetchFalso(...respostas: Response[]) {
  const fetch = vi.fn()
  for (const resposta of respostas) fetch.mockResolvedValueOnce(resposta)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => {
  vi.resetAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('SupabaseStorageFotos', () => {
  it('exige configuração completa', () => {
    expect(() => new SupabaseStorageFotos({ url: '', serviceRoleKey: '' })).toThrow(
      'SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios',
    )
  })

  it('gera URL pública sem chave nem requisição ao Supabase', async () => {
    const fetch = fetchFalso()
    const storage = new SupabaseStorageFotos(config)
    expect(await storage.url(caminho)).toBe(`${base}/public/servicos/${caminho}`)
    expect(await storage.url('')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('grava WebP sem cache e usa autenticação somente na requisição', async () => {
    const fetch = fetchFalso(new Response(null))
    await new SupabaseStorageFotos(config).gravar(caminho, new Uint8Array([1, 2, 3]))
    expect(fetch).toHaveBeenCalledWith(`${base}/servicos/${caminho}`, expect.objectContaining({
      method: 'POST',
      headers: {
        Authorization: 'Bearer chave-ficticia',
        apikey: 'chave-ficticia',
        'Content-Type': 'image/webp',
        'Cache-Control': 'no-store',
        'x-upsert': 'false',
      },
      body: Buffer.from([1, 2, 3]),
      redirect: 'error',
    }))
  })

  it('propaga erro HTTP sem expor o conteúdo da resposta do provedor', async () => {
    fetchFalso(new Response(config.serviceRoleKey, { status: 500 }))
    await expect(new SupabaseStorageFotos(config).gravar(caminho, new Uint8Array()))
      .rejects.toThrow(/^Falha ao gravar foto no Supabase Storage \(500\)$/)
  })

  it('move para a lixeira e restaura com o caminho original', async () => {
    const fetch = fetchFalso(new Response(null), new Response(null))
    const storage = new SupabaseStorageFotos(config)
    await storage.moverParaLixeira(caminho)
    await storage.restaurarDaLixeira(caminho)
    for (const [index, bucketId, destinationBucket] of [
      [1, 'servicos', 'servicos-lixeira'],
      [2, 'servicos-lixeira', 'servicos'],
    ] as const) {
      expect(fetch).toHaveBeenNthCalledWith(index, `${base}/move`, expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ bucketId, destinationBucket, sourceKey: caminho, destinationKey: caminho }),
      }))
    }
  })

  it('limpa o arquivo público na compensação e aceita uma lixeira já expurgada', async () => {
    const fetch = fetchFalso(new Response('[]'), new Response('[]'))
    const storage = new SupabaseStorageFotos(config)
    await storage.remover(caminho)
    await storage.apagarDaLixeira(caminho)
    for (const [index, bucket] of [[1, 'servicos'], [2, 'servicos-lixeira']] as const) {
      expect(fetch).toHaveBeenNthCalledWith(index, `${base}/${bucket}`, expect.objectContaining({
        method: 'DELETE',
        body: JSON.stringify({ prefixes: [caminho] }),
      }))
    }
  })
})

describe('obterArmazenamentoDeFotos', () => {
  it.each(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'])('usa memória sem %s', async variavel => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VITEST', undefined)
    vi.stubEnv('SUPABASE_URL', config.url)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', config.serviceRoleKey)
    vi.stubEnv(variavel, undefined)
    expect(obterArmazenamentoDeFotos()).toBeInstanceOf(ArmazenamentoFotosMemoria)
  })

  it('seleciona Supabase com configuração completa fora de teste, sem abrir conexão', () => {
    const fetch = fetchFalso()
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VITEST', undefined)
    vi.stubEnv('SUPABASE_URL', config.url)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', config.serviceRoleKey)
    expect(obterArmazenamentoDeFotos()).toBeInstanceOf(SupabaseStorageFotos)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('o parâmetro padrão do catálogo usa memória em teste até com credenciais presentes', async () => {
    const fetch = fetchFalso()
    vi.stubEnv('SUPABASE_URL', config.url)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', config.serviceRoleKey)
    tx.usuario.findUnique.mockResolvedValue({ papel: 'gestor', profissionalId: null })
    tx.servico.findFirst.mockResolvedValue({ id: 'srv1' })
    tx.servicoFoto.findMany.mockResolvedValue([])
    tx.servicoFoto.create.mockResolvedValue({ id: 'f1', ordem: 1 })
    const bytes = await sharp({ create: { width: 4, height: 5, channels: 3, background: '#663399' } })
      .webp().toBuffer()
    const foto = await adicionarFoto(ctx, 'srv1', 'true', bytes)
    expect(foto.url).toMatch(/^data:image\/webp;base64,/)
    expect(tx.servicoFoto.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ caminho: expect.stringMatching(/^salons\/s1\/servicos\/srv1\/[a-f0-9-]{36}\.webp$/) }),
    }))
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('ciclo de vida da foto', () => {
  function fotoEncontrada(removidaEm: Date | null) {
    tx.usuario.findUnique.mockResolvedValue({ papel: 'gestor', profissionalId: null })
    tx.servico.findFirst.mockResolvedValue({ id: 'srv1' })
    tx.servicoFoto.findUnique.mockResolvedValue({ id: 'f1', caminho, salonId: 's1', servicoId: 'srv1', removidaEm })
  }

  it('move para a lixeira na remoção e devolve a foto a uma posição livre no desfazer', async () => {
    const storage = new ArmazenamentoFotosMemoria()
    await storage.gravar(caminho, new Uint8Array([7]))
    fotoEncontrada(null)
    await removerFoto(ctx, 'srv1', 'f1', storage)
    expect(await storage.url(caminho)).toBeNull()
    expect(tx.servicoFoto.update).toHaveBeenCalledWith({
      where: { id: 'f1' },
      data: { removidaEm: expect.any(Date) },
    })

    fotoEncontrada(new Date())
    tx.servicoFoto.findMany.mockResolvedValue([{ ordem: 1 }])
    await restaurarFoto(ctx, 'srv1', 'f1', storage)
    expect(await storage.url(caminho)).toBe('data:image/webp;base64,Bw==')
    expect(tx.servicoFoto.update).toHaveBeenLastCalledWith({
      where: { id: 'f1' },
      data: { ordem: 2, removidaEm: null },
    })
  })

  it('recusa restauração a partir dos 30 dias', async () => {
    fotoEncontrada(new Date(Date.now() - 30 * 86400_000))
    const fetch = fetchFalso()
    await expect(restaurarFoto(ctx, 'srv1', 'f1', new SupabaseStorageFotos(config))).rejects.toMatchObject({ statusCode: 404 })
    expect(tx.servicoFoto.update).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('expurga somente com corte de 30 dias e revalida o registro antes de apagar na lixeira', async () => {
    const corte = new Date('2026-10-23T00:00:00Z')
    vi.mocked(db.servicoFoto.findMany).mockResolvedValue([
      { id: 'f1', salonId: 's1', caminho },
      { id: 'f2', salonId: 's1', caminho },
    ] as never)
    tx.servicoFoto.deleteMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 })
    const fetch = fetchFalso(new Response('[]'))
    expect(await expurgarFotosRemovidas(new SupabaseStorageFotos(config), new Date('2026-11-22T00:00:00Z')))
      .toEqual({ apagadas: 1, falhas: 0 })
    expect(db.servicoFoto.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { removidaEm: { lt: corte } } }))
    expect(tx.servicoFoto.deleteMany).toHaveBeenCalledWith({ where: { id: 'f1', salonId: 's1', removidaEm: { lt: corte } } })
    expect(fetch).toHaveBeenCalledExactlyOnceWith(`${base}/servicos-lixeira`, expect.objectContaining({
      method: 'DELETE',
      body: JSON.stringify({ prefixes: [caminho] }),
    }))
  })
})
