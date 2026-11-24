import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await db.$queryRaw(Prisma.sql`SELECT 1`)
    if (process.env.NODE_ENV === 'production') {
      const faltantes = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].filter(nome => !process.env[nome])
      if (faltantes.length > 0) {
        console.error(`Healthcheck de fotos falhou: configuração ausente: ${faltantes.join(', ')}`)
        return NextResponse.json({ status: 'degraded', database: 'ok', storage: 'error' }, { status: 503 })
      }
    }
    return NextResponse.json({ status: 'ok', database: 'ok' })
  } catch (error) {
    console.error('Healthcheck do banco falhou:', error)
    return NextResponse.json({ status: 'degraded', database: 'error' }, { status: 503 })
  }
}
