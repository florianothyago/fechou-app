import { Prisma } from '@prisma/client'
import { SeverityNumber } from '@opentelemetry/api-logs'
import { after, NextResponse } from 'next/server'
import { posthogLogLogger, posthogLoggerProvider } from '@/instrumentation'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

function flushPostHogLogs() {
  const provider = posthogLoggerProvider
  if (provider) {
    after(() => provider.forceFlush().catch(() => {}))
  }
}

export async function GET() {
  try {
    await db.$queryRaw(Prisma.sql`SELECT 1`)
    if (process.env.NODE_ENV === 'production') {
      const faltantes = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].filter(nome => !process.env[nome])
      if (faltantes.length > 0) {
        posthogLogLogger?.emit({
          body: 'healthcheck_storage_configuration_missing',
          severityNumber: SeverityNumber.WARN,
          attributes: { endpoint: '/api/health', check: 'storage_configuration' },
        })
        flushPostHogLogs()
        console.error(`Healthcheck de fotos falhou: configuração ausente: ${faltantes.join(', ')}`)
        return NextResponse.json({ status: 'degraded', database: 'ok', storage: 'error' }, { status: 503 })
      }
    }

    posthogLogLogger?.emit({
      body: 'healthcheck_succeeded',
      severityNumber: SeverityNumber.INFO,
      attributes: { endpoint: '/api/health', check: 'database' },
    })
    flushPostHogLogs()
    return NextResponse.json({ status: 'ok', database: 'ok' })
  } catch (error) {
    posthogLogLogger?.emit({
      body: 'healthcheck_database_failed',
      severityNumber: SeverityNumber.ERROR,
      attributes: { endpoint: '/api/health', check: 'database' },
    })
    flushPostHogLogs()
    console.error('Healthcheck do banco falhou:', error)
    return NextResponse.json({ status: 'degraded', database: 'error' }, { status: 503 })
  }
}
