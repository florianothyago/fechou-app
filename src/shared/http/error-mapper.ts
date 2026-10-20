import { NextResponse } from 'next/server'
import { DomainError } from '../errors/domain-errors'

export function errorToHttpResponse(error: unknown, fallbackMessage = 'Erro interno no servidor'): NextResponse {
  if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') return NextResponse.json({erro:'Registro já existe',code:'CONFLICT'},{status:409})
  if (error instanceof SyntaxError) return NextResponse.json({erro:'JSON inválido',code:'VALIDATION_ERROR'},{status:400})
  if (error instanceof DomainError) {
    return NextResponse.json(
      {
        erro: error.message,
        code: error.code,
      },
      { status: error.statusCode },
    )
  }

  return NextResponse.json(
    {
      erro: fallbackMessage,
      code: 'INTERNAL_SERVER_ERROR',
    },
    { status: 500 },
  )
}
