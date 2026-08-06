import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await db.$queryRaw(Prisma.sql`SELECT 1`)
    return NextResponse.json({ status: 'ok', database: 'ok' })
  } catch (error) {
    console.error('Healthcheck do banco falhou:', error)
    return NextResponse.json({ status: 'degraded', database: 'error' }, { status: 503 })
  }
}
