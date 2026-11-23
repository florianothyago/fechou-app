import { randomUUID } from 'node:crypto'
import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'

export const BUCKET_FOTOS = 'servicos'
export const BUCKET_LIXEIRA_FOTOS = 'servicos-lixeira'

export interface SupabaseStorageConfig {
  url: string
  serviceRoleKey: string
}

export class SupabaseStorageFotos implements ArmazenamentoDeFotos {
  private readonly baseUrl: string
  private readonly headers: Record<string, string>

  constructor(config: SupabaseStorageConfig) {
    if (!config.url || !config.serviceRoleKey) {
      throw new Error('SupabaseStorageFotos: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios')
    }
    this.baseUrl = config.url.replace(/\/$/, '') + '/storage/v1/object'
    this.headers = {
      Authorization: `Bearer ${config.serviceRoleKey}`,
      apikey: config.serviceRoleKey,
    }
  }

  async gravar(caminho: string, bytes: Uint8Array): Promise<void> {
    await this.request(`/${BUCKET_FOTOS}/${caminho}`, 'gravar', {
      method: 'POST',
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store', 'x-upsert': 'false' },
      body: Buffer.from(bytes),
    })
  }

  async url(caminho: string): Promise<string | null> {
    return caminho ? `${this.baseUrl}/public/${BUCKET_FOTOS}/${caminho}` : null
  }

  async remover(caminho: string): Promise<void> {
    await this.apagar(BUCKET_FOTOS, caminho)
  }

  async moverParaLixeira(caminho: string): Promise<void> {
    await this.mover(BUCKET_FOTOS, BUCKET_LIXEIRA_FOTOS, caminho)
  }

  async restaurarDaLixeira(caminho: string): Promise<void> {
    await this.mover(BUCKET_LIXEIRA_FOTOS, BUCKET_FOTOS, caminho)
  }

  async apagarDaLixeira(caminho: string): Promise<void> {
    await this.apagar(BUCKET_LIXEIRA_FOTOS, caminho)
  }

  private async mover(bucketId: string, destinationBucket: string, caminho: string) {
    try {
      await this.request('/move', 'mover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bucketId, destinationBucket, sourceKey: caminho, destinationKey: caminho }),
      })
    } catch (error) {
      // O servidor pode ter movido o objeto antes de a conexão expirar.
      const [origem, destino] = await Promise.all([
        this.existe(bucketId, caminho),
        this.existe(destinationBucket, caminho),
      ])
      if (origem !== false || destino !== true) throw error
    }
  }

  private async existe(bucket: string, caminho: string): Promise<boolean | null> {
    try {
      const response = await this.fetch(`/info/${bucket}/${caminho}?cacheNonce=${randomUUID()}`, {
        method: 'GET',
        cache: 'no-store',
      }, 1000)
      if (response.ok) return true
      if (response.status !== 400 && response.status !== 404) return null
      const erro = await response.json().catch(() => null)
      if (erro?.code === 'NoSuchKey') return false
      if (!erro?.code && (response.status === 404 || String(erro?.statusCode) === '404')) return false
    } catch {
      // Metadados indisponíveis não confirmam ausência do objeto.
    }
    return null
  }

  private async apagar(bucket: string, caminho: string) {
    await this.request(`/${bucket}`, 'apagar', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [caminho] }),
    })
  }

  private async request(path: string, acao: string, init: RequestInit) {
    const response = await this.fetch(path, init, 3500)
    if (!response.ok) throw new Error(`Falha ao ${acao} foto no Supabase Storage (${response.status})`)
  }

  private fetch(path: string, init: RequestInit, timeout: number) {
    return fetch(this.baseUrl + path, {
      ...init,
      headers: { ...this.headers, ...init.headers },
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
    })
  }
}
