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
    await this.request('/move', 'mover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bucketId, destinationBucket, sourceKey: caminho, destinationKey: caminho }),
    })
  }

  private async apagar(bucket: string, caminho: string) {
    await this.request(`/${bucket}`, 'apagar', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [caminho] }),
    })
  }

  private async request(path: string, acao: string, init: RequestInit) {
    const response = await fetch(this.baseUrl + path, {
      ...init,
      headers: { ...this.headers, ...init.headers },
      redirect: 'error',
      signal: AbortSignal.timeout(3500),
    })
    if (!response.ok) throw new Error(`Falha ao ${acao} foto no Supabase Storage (${response.status})`)
  }
}
