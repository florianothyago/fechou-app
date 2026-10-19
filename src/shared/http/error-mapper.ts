import { NextResponse } from 'next/server'
import { DomainError } from '../errors/domain-errors'

export function errorToHttpResponse(error: unknown, fallbackMessage = 'Erro interno no servidor'): NextResponse {
  if (error instanceof DomainError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
      },
      { status: error.statusCode },
    )
  }

  return NextResponse.json(
    {
      error: fallbackMessage,
      code: 'INTERNAL_SERVER_ERROR',
    },
    { status: 500 },
  )
}
