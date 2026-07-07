import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '@/lib/auth'

const PUBLIC_PATHS = [
  '/login',
  '/api/auth/login',
  '/api/auth/register',
]

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.some(p => pathname === p || pathname.startsWith(p))) return true
  if (pathname.match(/^\/[a-z0-9-]+\/agendar$/)) return true
  if (pathname.match(/^\/api\/agendar\//)) return true
  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon')) return true
  return false
}

// Rotas exclusivas do gestor
const GESTOR_PATHS = ['/', '/clientes', '/cadastros', '/financeiro', '/configuracoes', '/agenda']

function isGestorPath(pathname: string): boolean {
  if (GESTOR_PATHS.includes(pathname)) return true
  if (pathname.startsWith('/clientes') || pathname.startsWith('/cadastros') || pathname.startsWith('/financeiro') || pathname.startsWith('/configuracoes') || pathname.startsWith('/agenda')) return true
  return false
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Rotas publicas
  if (isPublicPath(pathname)) {
    if (pathname === '/login') {
      const token = request.cookies.get('fechou-session')?.value
      if (token) {
        const session = await verifyToken(token)
        if (session) {
          const destino = session.profissionalId ? '/profissional' : '/'
          return NextResponse.redirect(new URL(destino, request.url))
        }
      }
    }
    return NextResponse.next()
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

  const session = await verifyToken(token)
  if (!session) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ erro: 'Sessao expirada' }, { status: 401 })
    }
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Separacao de papeis: profissional nao acessa rotas de gestor e vice-versa
  const isProfissional = !!session.profissionalId

  if (isProfissional && isGestorPath(pathname)) {
    return NextResponse.redirect(new URL('/profissional', request.url))
  }

  if (!isProfissional && pathname.startsWith('/profissional')) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // Injeta headers com dados da sessao
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-salon-id', session.salonId)
  requestHeaders.set('x-user-id', session.userId)
  requestHeaders.set('x-user-email', session.email)
  if (session.profissionalId) {
    requestHeaders.set('x-profissional-id', session.profissionalId)
  }

  return NextResponse.next({
    request: { headers: requestHeaders },
  })
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}