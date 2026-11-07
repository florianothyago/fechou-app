import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '@/lib/auth'
import { sessaoRevogada } from '@/shared/http/session-revocation'
import { requiredAccess, isAllowed } from '@/lib/authz'

const INTERNAL_HEADERS = ['x-salon-id', 'x-user-id', 'x-user-email', 'x-profissional-id', 'x-user-role', 'x-session-version']

function nextWithoutInternalHeaders(request: NextRequest) {
  const requestHeaders = new Headers(request.headers)
  for (const header of INTERNAL_HEADERS) requestHeaders.delete(header)
  return NextResponse.next({ request: { headers: requestHeaders } })
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const access = requiredAccess(pathname, request.method)

  if (access === 'public') {
    if (pathname === '/login') {
      const token = request.cookies.get('fechou-session')?.value
      if (token) {
        const session = await verifyToken(token)
        let active = false
        try { active = !!session && !(await sessaoRevogada(session)) } catch { return NextResponse.json({ erro: 'Serviço temporariamente indisponível' }, { status: 503, headers: { 'Retry-After': '5' } }) }
        if (session && active) {
          const destino = session.role === 'profissional' ? '/profissional' : '/'
          return NextResponse.redirect(new URL(destino, request.url))
        }
      }
    }
    return nextWithoutInternalHeaders(request)
  }

  // Rotas protegidas: verifica token
  const token = request.cookies.get('fechou-session')?.value
  if (!token) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ erro: 'Nao autenticado' }, { status: 401 })
    }
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  const verificada = await verifyToken(token)
  // Sessão anterior à última troca de senha não vale mais (D-03).
  let session: typeof verificada = null
  try { session = verificada && !(await sessaoRevogada(verificada)) ? verificada : null }
  catch { return NextResponse.json({ erro: 'Serviço temporariamente indisponível' }, { status: 503, headers: { 'Retry-After': '5' } }) }
  if (!session) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ erro: 'Sessao expirada' }, { status: 401 })
    }
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  if (!isAllowed(pathname, request.method, session.role)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ erro: 'Acesso negado' }, { status: 403 })
    }
    if (session.role === 'recepcionista') return new NextResponse('Acesso negado', { status: 403 })
    return NextResponse.redirect(new URL(session.role === 'profissional' ? '/profissional' : '/', request.url))
  }

  const requestHeaders = new Headers(request.headers)
  for (const header of INTERNAL_HEADERS) requestHeaders.delete(header)
  requestHeaders.set('x-salon-id', session.salonId)
  requestHeaders.set('x-user-id', session.userId)
  requestHeaders.set('x-user-email', session.email)
  requestHeaders.set('x-user-role', session.role)
  requestHeaders.set('x-session-version', session.sessionVersion!)
  if (session.profissionalId) {
    requestHeaders.set('x-profissional-id', session.profissionalId)
  }

  return NextResponse.next({
    request: { headers: requestHeaders },
  })
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico$|brand/|apple-touch-icon\\.png$|favicon-16x16\\.png$|favicon-32x32\\.png$|icon-192\\.png$|icon-512\\.png$|manifest\\.json$).*)',
  ],
}
