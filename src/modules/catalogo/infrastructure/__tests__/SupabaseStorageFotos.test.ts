import { describe, it, expect, vi, beforeEach } from 'vitest'
import { SupabaseStorageFotos } from '../SupabaseStorageFotos'

describe('SupabaseStorageFotos', () => {
  const config = {
    url: 'https://test-project.supabase.co',
    serviceRoleKey: 'test-key',
    bucket: 'servicos',
  }

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('exige url e serviceRoleKey', () => {
    expect(() => new SupabaseStorageFotos({ url: '', serviceRoleKey: '' })).toThrow(
      'SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios'
    )
  })

  it('gera url pública do bucket para o caminho', async () => {
    const storage = new SupabaseStorageFotos(config)
    expect(await storage.url('salons/s1/servicos/srv1/foto.webp')).toBe(
      'https://test-project.supabase.co/storage/v1/object/public/servicos/salons/s1/servicos/srv1/foto.webp'
    )
    expect(await storage.url('')).toBeNull()
  })

  it('grava arquivo via POST com headers de autenticação e content-type webp', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
    })
    vi.stubGlobal('fetch', mockFetch)

    const storage = new SupabaseStorageFotos(config)
    const bytes = new Uint8Array([1, 2, 3])
    await storage.gravar('caminho/foto.webp', bytes)

    expect(mockFetch).toHaveBeenCalledWith(
      'https://test-project.supabase.co/storage/v1/object/servicos/caminho/foto.webp',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-key',
          apikey: 'test-key',
          'Content-Type': 'image/webp',
          'x-upsert': 'true',
        },
      })
    )
  })

  it('lança erro quando a gravação falha na API do Supabase', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: vi.fn().mockResolvedValue('Internal error'),
    })
    vi.stubGlobal('fetch', mockFetch)

    const storage = new SupabaseStorageFotos(config)
    await expect(storage.gravar('caminho/foto.webp', new Uint8Array())).rejects.toThrow(
      'Falha ao gravar foto no Supabase Storage (500): Internal error'
    )
  })

  it('remove arquivo via DELETE', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
    })
    vi.stubGlobal('fetch', mockFetch)

    const storage = new SupabaseStorageFotos(config)
    await storage.remover('caminho/foto.webp')

    expect(mockFetch).toHaveBeenCalledWith(
      'https://test-project.supabase.co/storage/v1/object/servicos/caminho/foto.webp',
      expect.objectContaining({
        method: 'DELETE',
        headers: {
          Authorization: 'Bearer test-key',
          apikey: 'test-key',
        },
      })
    )
  })

  it('ignora 404 na remoção (idempotente)', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      text: vi.fn().mockResolvedValue('Not found'),
    })
    vi.stubGlobal('fetch', mockFetch)

    const storage = new SupabaseStorageFotos(config)
    await expect(storage.remover('caminho/inexistente.webp')).resolves.toBeUndefined()
  })
})
