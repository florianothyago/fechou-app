import { NextResponse } from 'next/server'
import { notificacoes } from '@/modules/comunicacao'
import { extractTenantContext } from '@/shared/http/tenant-context'
import { ValidationError } from '@/shared/errors/domain-errors'
import { errorToHttpResponse } from '@/shared/http/error-mapper'
import { requestOperationId } from '@/shared/http/operation-id'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  try { return NextResponse.json(await notificacoes.listar(extractTenantContext(request), new URL(request.url).searchParams.get('cursor')), { headers: { 'Cache-Control': 'private, no-store' } }) }
  catch (error) { return errorToHttpResponse(error) }
}
export async function POST(request: Request) {
  try { const ctx = extractTenantContext(request); const body: unknown = await request.json(); if (!body || typeof body !== 'object' || !('ids' in body)) throw new ValidationError('Lista de notificações inválida'); return NextResponse.json(await notificacoes.marcar(ctx, body.ids, requestOperationId(request)), { headers: { 'Cache-Control': 'private, no-store' } }) }
  catch (error) { return errorToHttpResponse(error) }
}
