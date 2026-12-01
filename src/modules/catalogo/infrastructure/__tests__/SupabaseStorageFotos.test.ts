import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db'
import { SupabaseStorageFotos } from '../SupabaseStorageFotos'
import { ArmazenamentoFotosMemoria } from '../ArmazenamentoFotosMemoria'
import { obterArmazenamentoDeFotos } from '../obterArmazenamentoDeFotos'
import { adicionarFoto, removerFoto, restaurarFoto } from '../PrismaFotosV3'
import { expurgarFotosRemovidas } from '../expurgarFotosRemovidas'
import sharp from 'sharp'

const transacao = vi.hoisted(() => vi.fn<(callback: (client: typeof tx) => Promise<unknown>) => Promise<unknown>>())

vi.mock('@/lib/db', () => ({
  db: { $transaction: transacao, servicoFoto: { findMany: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() } },
}))

const config = { url: 'https://test-project.supabase.co', serviceRoleKey: 'chave-ficticia' }
const base = `${config.url}/storage/v1/object`
const caminho = 'salons/s1/servicos/srv1/686784f6-5533-41b7-9133-6bc804787a4a.webp'
const ctx = { salonId: 's1', userId: 'u1', role: 'gestor', profissionalId: null } as const
const tx = {
  usuario: { findUnique: vi.fn() },
  servico: { findFirst: vi.fn() },
  servicoFoto: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
}

const conflitoSerializavel = Object.assign(new Error('Conflito serializável'), { code: 'P2034' })
const timeout = () => new DOMException('Tempo esgotado', 'TimeoutError')

beforeEach(() => {
  transacao.mockImplementation(callback => callback(tx))
})

function fetchFalso(...respostas: Response[]) {
  const fetch = vi.fn()
  for (const resposta of respostas) fetch.mockResolvedValueOnce(resposta)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => {
  vi.restoreAllMocks()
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

  it.each([
    ['moverParaLixeira', 'servicos', 'servicos-lixeira'],
    ['restaurarDaLixeira', 'servicos-lixeira', 'servicos'],
  ] as const)('confirma %s após timeout e aceita a repetição', async (operacao, origem, destino) => {
    const fetch = fetchFalso()
      .mockRejectedValueOnce(timeout())
      .mockResolvedValueOnce(Response.json({ statusCode: '404' }, { status: 400 }))
      .mockResolvedValueOnce(new Response(null))
      .mockResolvedValueOnce(Response.json({ code: 'NoSuchKey' }, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ code: 'NoSuchKey' }, { status: 404 }))
      .mockResolvedValueOnce(new Response(null))
    const storage = new SupabaseStorageFotos(config)
    await storage[operacao](caminho)
    await storage[operacao](caminho)
    for (const indice of [2, 5]) {
      expect(fetch).toHaveBeenNthCalledWith(indice, expect.stringContaining(`/info/${origem}/${caminho}?cacheNonce=`),
        expect.objectContaining({ method: 'GET', cache: 'no-store' }))
      expect(fetch).toHaveBeenNthCalledWith(indice + 1, expect.stringContaining(`/info/${destino}/${caminho}?cacheNonce=`),
        expect.objectContaining({ method: 'GET', cache: 'no-store' }))
    }
    expect(fetch.mock.calls[1][0]).not.toBe(fetch.mock.calls[4][0])
  })

  it('preserva o erro de movimentação se o objeto ainda estiver na origem', async () => {
    fetchFalso(new Response(null, { status: 500 }), new Response(null), new Response(null))
    await expect(new SupabaseStorageFotos(config).moverParaLixeira(caminho))
      .rejects.toThrow('Falha ao mover foto no Supabase Storage (500)')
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
  it('usa memória em desenvolvimento sem configuração', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('VITEST', undefined)
    vi.stubEnv('SUPABASE_URL', undefined)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', undefined)
    expect(obterArmazenamentoDeFotos()).toBeInstanceOf(ArmazenamentoFotosMemoria)
  })

  it.each([
    [undefined, config.serviceRoleKey],
    [config.url, undefined],
    ['file:///supabase', config.serviceRoleKey],
    [config.url, '   '],
  ])('recusa configuração inválida de produção antes de gravar', async (url, key) => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('SUPABASE_URL', url)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', key)

    const bytes = await sharp({ create: { width: 4, height: 5, channels: 3, background: '#663399' } })
      .webp().toBuffer()
    tx.usuario.findUnique.mockResolvedValue({ papel: 'gestor', profissionalId: null })
    tx.servico.findFirst.mockResolvedValue({ id: 'srv1' })
    tx.servicoFoto.findMany.mockResolvedValue([])
    tx.servicoFoto.create.mockResolvedValue({ id: 'f1', ordem: 1 })

    await expect(adicionarFoto(ctx, 'srv1', 'true', bytes)).rejects.toMatchObject({
      code: 'STORAGE_FOTOS_NAO_CONFIGURADO', statusCode: 503,
    })
    expect(tx.servicoFoto.create).not.toHaveBeenCalled()
  })

  it('desabilita upload de forma explícita, mesmo com credenciais configuradas', async () => {
    const fetch = fetchFalso(new Response(null, { status: 200 }))
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('FECHOU_STORAGE_MODE', 'disabled')
    vi.stubEnv('SUPABASE_URL', config.url)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', config.serviceRoleKey)

    const bytes = await sharp({ create: { width: 4, height: 5, channels: 3, background: '#663399' } })
      .webp().toBuffer()
    tx.usuario.findUnique.mockResolvedValue({ papel: 'gestor', profissionalId: null })
    tx.servico.findFirst.mockResolvedValue({ id: 'srv1' })
    tx.servicoFoto.findMany.mockResolvedValue([])
    tx.servicoFoto.create.mockResolvedValue({ id: 'f1', ordem: 1 })

    await expect(adicionarFoto(ctx, 'srv1', 'true', bytes)).rejects.toMatchObject({
      code: 'STORAGE_FOTOS_DESABILITADO', statusCode: 503,
    })
    expect(tx.servicoFoto.create).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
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

function configurarEnvio() {
  tx.usuario.findUnique.mockResolvedValue({ papel: 'gestor', profissionalId: null })
  tx.servico.findFirst.mockResolvedValue({ id: 'srv1' })
  tx.servicoFoto.findMany.mockResolvedValue([])
  tx.servicoFoto.create.mockResolvedValue({ id: 'f1', ordem: 1 })
}

async function imagemSintetica() {
  return sharp({ create: { width: 4, height: 5, channels: 3, background: '#663399' } }).webp().toBuffer()
}

describe('compensação e retentativa do upload', () => {
  it('repete a transação serializável depois do envio sem gravar o arquivo novamente', async () => {
    configurarEnvio()
    transacao.mockImplementationOnce(async callback => {
      await callback(tx)
      throw conflitoSerializavel
    })
    const storage = new ArmazenamentoFotosMemoria()
    const gravar = vi.spyOn(storage, 'gravar')
    const remover = vi.spyOn(storage, 'remover')
    await expect(adicionarFoto(ctx, 'srv1', 'true', await imagemSintetica(), storage)).resolves.toMatchObject({ id: 'f1' })
    expect(transacao).toHaveBeenCalledTimes(2)
    expect(gravar).toHaveBeenCalledOnce()
    expect(remover).not.toHaveBeenCalled()
  })

  it.each(['commit', 'timeout'])('compensa um envio que gravou antes da falha: %s', async falha => {
    configurarEnvio()
    const erro = falha === 'commit' ? new Error('Commit falhou') : timeout()
    const fetch = falha === 'commit'
      ? fetchFalso(new Response(null), new Response('[]'))
      : fetchFalso().mockRejectedValueOnce(erro).mockResolvedValueOnce(new Response('[]'))
    if (falha === 'commit') {
      transacao.mockImplementationOnce(async callback => {
        await callback(tx)
        throw erro
      })
    }
    await expect(adicionarFoto(ctx, 'srv1', 'true', await imagemSintetica(), new SupabaseStorageFotos(config)))
      .rejects.toBe(erro)
    const enviado = String(fetch.mock.calls[0][0]).slice((base + '/servicos/').length)
    expect(fetch).toHaveBeenNthCalledWith(2, `${base}/servicos`, expect.objectContaining({
      method: 'DELETE',
      body: JSON.stringify({ prefixes: [enviado] }),
    }))
  })
})

describe('ciclo de vida da foto', () => {
  function fotoEncontrada(removidaEm: Date | null, falhasCommit = new Map<number, Error>()) {
    let foto = { id: 'f1', caminho, salonId: 's1', servicoId: 'srv1', ordem: 1, removidaEm }
    let numero = 0
    tx.usuario.findUnique.mockResolvedValue({ papel: 'gestor', profissionalId: null })
    tx.servico.findFirst.mockResolvedValue({ id: 'srv1' })
    tx.servicoFoto.findMany.mockResolvedValue([{ ordem: 1 }])
    transacao.mockImplementation(async callback => {
      const atual = ++numero
      let alterada = { ...foto }
      tx.servicoFoto.findUnique.mockResolvedValue(alterada)
      tx.servicoFoto.update.mockImplementation(async ({ data }) => {
        alterada = { ...alterada, ...data }
        return alterada
      })
      tx.servicoFoto.updateMany.mockImplementation(async ({ where }) => ({
        count: where.ordem === alterada.ordem && where.removidaEm === alterada.removidaEm ? 1 : 0,
      }))
      const result = await callback(tx)
      const erro = falhasCommit.get(atual)
      if (erro) throw erro
      foto = alterada
      return result
    })
    return () => foto
  }

  it('persiste a remoção antes de mover e devolve a foto a uma posição livre no desfazer', async () => {
    const storage = new ArmazenamentoFotosMemoria()
    await storage.gravar(caminho, new Uint8Array([7]))
    const ler = fotoEncontrada(null)
    const mover = storage.moverParaLixeira.bind(storage)
    vi.spyOn(storage, 'moverParaLixeira').mockImplementation(async arquivo => {
      expect(ler()).toMatchObject({ removidaEm: expect.any(Date), ordem: -1 })
      await mover(arquivo)
    })

    await removerFoto(ctx, 'srv1', 'f1', storage)
    expect(await storage.url(caminho)).toBeNull()
    expect(ler()).toMatchObject({ removidaEm: expect.any(Date), ordem: 1 })

    const restaurar = storage.restaurarDaLixeira.bind(storage)
    vi.spyOn(storage, 'restaurarDaLixeira').mockImplementation(async arquivo => {
      expect(ler()).toMatchObject({ removidaEm: expect.any(Date), ordem: -4 })
      await restaurar(arquivo)
    })
    await restaurarFoto(ctx, 'srv1', 'f1', storage)
    expect(await storage.url(caminho)).toBe('data:image/webp;base64,Bw==')
    expect(ler()).toMatchObject({ ordem: 2, removidaEm: null })
  })

  it.each(['remover', 'restaurar'] as const)('repete %s após conflito no commit posterior à movimentação', async operacao => {
    const restauracao = operacao === 'restaurar'
    const ler = fotoEncontrada(restauracao ? new Date() : null, new Map([[2, conflitoSerializavel]]))
    const fetch = fetchFalso(new Response(null), new Response(null, { status: 404 }),
      Response.json({ code: 'NoSuchKey' }, { status: 404 }), new Response(null))
    const storage = new SupabaseStorageFotos(config)
    const acao = restauracao ? restaurarFoto : removerFoto
    await expect(acao(ctx, 'srv1', 'f1', storage)).resolves.toEqual({ ok: true })
    expect(transacao).toHaveBeenCalledTimes(3)
    expect(ler().ordem).toBe(restauracao ? 2 : 1)
    expect(ler().removidaEm === null).toBe(restauracao)
    expect(fetch.mock.calls.filter(([url]) => url === `${base}/move`)).toHaveLength(2)
  })

  it('retoma a remoção pendente depois de timeout com resultado temporariamente desconhecido', async () => {
    const ler = fotoEncontrada(null)
    const erro = timeout()
    const fetch = fetchFalso()
      .mockRejectedValueOnce(erro)
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ statusCode: '404' }, { status: 400 }))
      .mockResolvedValueOnce(new Response(null))
    const storage = new SupabaseStorageFotos(config)
    await expect(removerFoto(ctx, 'srv1', 'f1', storage)).rejects.toBe(erro)
    const data = ler().removidaEm
    expect(ler()).toMatchObject({ ordem: -1, removidaEm: expect.any(Date) })
    await expect(removerFoto(ctx, 'srv1', 'f1', storage)).resolves.toEqual({ ok: true })
    expect(ler()).toMatchObject({ ordem: 1, removidaEm: data })
    expect(fetch.mock.calls.filter(([url]) => url === `${base}/move`)).toHaveLength(2)
  })

  it('mantém a remoção pendente se a movimentação concluir e o commit falhar', async () => {
    const erro = new Error('Commit falhou')
    const ler = fotoEncontrada(null, new Map([[2, erro]]))
    const storage = new ArmazenamentoFotosMemoria()
    await storage.gravar(caminho, new Uint8Array([7]))

    await expect(removerFoto(ctx, 'srv1', 'f1', storage)).rejects.toBe(erro)
    expect(ler()).toMatchObject({ ordem: -1, removidaEm: expect.any(Date) })
    expect(await storage.url(caminho)).toBeNull()
    await expect(removerFoto(ctx, 'srv1', 'f1', storage)).resolves.toEqual({ ok: true })
    expect(ler().ordem).toBe(1)
  })

  it.each(['commit', 'timeout'])('compensa a publicação que ocorreu antes da falha na restauração: %s', async falha => {
    const erro = falha === 'commit' ? new Error('Commit falhou') : timeout()
    const data = new Date()
    const ler = fotoEncontrada(data, falha === 'commit' ? new Map([[2, erro]]) : undefined)
    const storage = new ArmazenamentoFotosMemoria()
    await storage.gravar(caminho, new Uint8Array([7]))
    await storage.moverParaLixeira(caminho)
    const restaurar = storage.restaurarDaLixeira.bind(storage)
    if (falha === 'timeout') vi.spyOn(storage, 'restaurarDaLixeira').mockImplementationOnce(async arquivo => {
      await restaurar(arquivo)
      throw erro
    })
    const compensacao = vi.spyOn(storage, 'moverParaLixeira')
    await expect(restaurarFoto(ctx, 'srv1', 'f1', storage)).rejects.toBe(erro)
    expect(compensacao).toHaveBeenCalledExactlyOnceWith(caminho)
    expect(await storage.url(caminho)).toBeNull()
    expect(ler()).toMatchObject({ ordem: -4, removidaEm: data })
    await expect(restaurarFoto(ctx, 'srv1', 'f1', storage)).resolves.toEqual({ ok: true })
    expect(ler()).toMatchObject({ ordem: 2, removidaEm: null })
  })

  it('recusa restauração a partir dos 30 dias', async () => {
    fotoEncontrada(new Date(Date.now() - 30 * 86400_000))
    const fetch = fetchFalso()
    await expect(restaurarFoto(ctx, 'srv1', 'f1', new SupabaseStorageFotos(config))).rejects.toMatchObject({ statusCode: 404 })
    expect(tx.servicoFoto.update).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('expurgo', () => {
  it('revalida o corte de 30 dias e apaga tanto o objeto privado quanto eventual órfão público', async () => {
    const corte = new Date('2026-10-23T00:00:00Z')
    vi.mocked(db.servicoFoto.findMany).mockResolvedValueOnce([
      { id: 'f1', salonId: 's1', caminho },
      { id: 'f2', salonId: 's1', caminho },
    ] as never).mockResolvedValueOnce([])
    vi.mocked(db.servicoFoto.updateMany).mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 })
    vi.mocked(db.servicoFoto.deleteMany).mockResolvedValueOnce({ count: 1 })
    const fetch = fetchFalso(new Response('[]'), new Response('[]'))
    expect(await expurgarFotosRemovidas(new SupabaseStorageFotos(config), new Date('2026-11-22T00:00:00Z')))
      .toEqual({ apagadas: 1, falhas: 0 })
    expect(db.servicoFoto.findMany).toHaveBeenNthCalledWith(1, expect.objectContaining({ where: { removidaEm: { lte: corte } } }))
    expect(db.servicoFoto.deleteMany).toHaveBeenCalledWith({
      where: { id: 'f1', salonId: 's1', removidaEm: { lte: corte }, ordem: 0 },
    })
    for (const [index, bucket] of [[1, 'servicos'], [2, 'servicos-lixeira']] as const) {
      expect(fetch).toHaveBeenNthCalledWith(index, `${base}/${bucket}`, expect.objectContaining({
        method: 'DELETE',
        body: JSON.stringify({ prefixes: [caminho] }),
      }))
    }
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('recoloca na lixeira uma foto ainda pendente dentro do período de retenção', async () => {
    const agora = new Date('2026-11-22T00:00:00Z')
    const corte = new Date('2026-10-23T00:00:00Z')
    const pendente = { id: 'f1', salonId: 's1', caminho, ordem: -5, removidaEm: new Date('2026-11-01T00:00:00Z') }
    vi.mocked(db.servicoFoto.findMany).mockResolvedValueOnce([]).mockResolvedValueOnce([pendente] as never)
    tx.servicoFoto.updateMany.mockResolvedValueOnce({ count: 1 })
    const fetch = fetchFalso(new Response(null))

    expect(await expurgarFotosRemovidas(new SupabaseStorageFotos(config), agora)).toEqual({ apagadas: 0, falhas: 0 })
    expect(db.servicoFoto.findMany).toHaveBeenNthCalledWith(2, expect.objectContaining({
      where: { removidaEm: { gt: corte }, ordem: { lt: 0 } },
    }))
    expect(fetch).toHaveBeenCalledExactlyOnceWith(`${base}/move`, expect.objectContaining({
      body: JSON.stringify({ bucketId: 'servicos', destinationBucket: 'servicos-lixeira', sourceKey: caminho, destinationKey: caminho }),
    }))
    expect(tx.servicoFoto.update).toHaveBeenCalledWith({ where: { id: 'f1' }, data: { ordem: 2 } })
  })

  it('limita o lote e segue a última chave inclusive quando nenhuma foto do lote ainda pode ser marcada', async () => {
    const primeiraPagina = Array.from({ length: 100 }, (_, i) => ({
      id: `f${String(i).padStart(3, '0')}`, salonId: 's1', caminho,
    }))
    vi.mocked(db.servicoFoto.findMany).mockResolvedValueOnce(primeiraPagina as never)
      .mockResolvedValueOnce([{ id: 'f100', salonId: 's1', caminho }] as never).mockResolvedValueOnce([])
    vi.mocked(db.servicoFoto.updateMany).mockResolvedValue({ count: 0 })
    const fetch = fetchFalso()
    expect(await expurgarFotosRemovidas(new SupabaseStorageFotos(config))).toEqual({ apagadas: 0, falhas: 0 })
    expect(db.servicoFoto.findMany).toHaveBeenNthCalledWith(2, expect.objectContaining({
      where: expect.objectContaining({ id: { gt: 'f099' } }),
      orderBy: { id: 'asc' },
      take: 100,
    }))
    expect(db.servicoFoto.updateMany).toHaveBeenCalledTimes(101)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('mantém a marca no banco, não abre transação remota e repete exclusão após falha', async () => {
    const vencida = { id: 'f1', salonId: 's1', caminho }
    vi.mocked(db.servicoFoto.findMany).mockResolvedValueOnce([vencida] as never).mockResolvedValueOnce([])
      .mockResolvedValueOnce([vencida] as never).mockResolvedValueOnce([])
    vi.mocked(db.servicoFoto.updateMany).mockResolvedValue({ count: 1 })
    vi.mocked(db.servicoFoto.deleteMany).mockResolvedValue({ count: 1 })
    const fetch = fetchFalso(new Response(null, { status: 500 }), new Response('[]'), new Response('[]'), new Response('[]'))
    expect(await expurgarFotosRemovidas(new SupabaseStorageFotos(config))).toEqual({ apagadas: 0, falhas: 1 })
    expect(db.servicoFoto.deleteMany).not.toHaveBeenCalled()
    expect(db.servicoFoto.updateMany).toHaveBeenCalledOnce()
    expect(await expurgarFotosRemovidas(new SupabaseStorageFotos(config))).toEqual({ apagadas: 1, falhas: 0 })
    expect(db.servicoFoto.deleteMany).toHaveBeenCalledOnce()
    expect(fetch).toHaveBeenCalledTimes(4)
    expect(transacao).not.toHaveBeenCalled()
  })
})
