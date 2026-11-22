import type { ArmazenamentoDeFotos } from '../application/ports/ArmazenamentoDeFotos'

export interface SupabaseStorageConfig {
  url: string
  serviceRoleKey: string
  bucket?: string
}

export class SupabaseStorageFotos implements ArmazenamentoDeFotos {
  private readonly baseUrl: string
  private readonly key: string
  private readonly bucket: string

  constructor(config?: Partial<SupabaseStorageConfig>) {
    this.baseUrl = (config?.url ?? process.env.SUPABASE_URL ?? '').replace(/\/$/, '')
    this.key = config?.serviceRoleKey ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
    this.bucket = config?.bucket ?? 'servicos'

    if (!this.baseUrl || !this.key) {
      throw new Error('SupabaseStorageFotos: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios')
    }
  }

  async gravar(caminho: string, bytes: Uint8Array): Promise<void> {
    const endpoint = `${this.baseUrl}/storage/v1/object/${this.bucket}/${caminho}`
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.key}`,
        apikey: this.key,
        'Content-Type': 'image/webp',
        'x-upsert': 'true',
      },
      body: Buffer.from(bytes),
    })

    if (!res.ok) {
      const msg = await res.text().catch(() => '')
      throw new Error(`Falha ao gravar foto no Supabase Storage (${res.status}): ${msg}`)
    }
  }

  async url(caminho: string): Promise<string | null> {
    if (!caminho) return null
    return `${this.baseUrl}/storage/v1/object/public/${this.bucket}/${caminho}`
  }

  async remover(caminho: string): Promise<void> {
    const endpoint = `${this.baseUrl}/storage/v1/object/${this.bucket}/${caminho}`
    const res = await fetch(endpoint, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${this.key}`,
        apikey: this.key,
      },
    })

    if (!res.ok && res.status !== 404) {
      const msg = await res.text().catch(() => '')
      throw new Error(`Falha ao remover foto no Supabase Storage (${res.status}): ${msg}`)
    }
  }
}
