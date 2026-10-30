export class DomainError extends Error {
  public readonly code: string
  public readonly statusCode: number

  constructor(message: string, code = 'DOMAIN_ERROR', statusCode = 400) {
    super(message)
    this.name = new.target.name
    this.code = code
    this.statusCode = statusCode
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, code = 'VALIDATION_ERROR') {
    super(message, code, 400)
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = 'Não autenticado', code = 'UNAUTHORIZED') {
    super(message, code, 401)
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = 'Acesso negado para este recurso ou tenant', code = 'FORBIDDEN') {
    super(message, code, 403)
  }
}

export class NotFoundError extends DomainError {
  constructor(message = 'Recurso não encontrado', code = 'NOT_FOUND') {
    super(message, code, 404)
  }
}

export class ConflictError extends DomainError {
  constructor(message: string, code = 'CONFLICT') {
    super(message, code, 409)
  }
}

export class BusinessRuleError extends DomainError {
  constructor(message: string, code = 'BUSINESS_RULE_VIOLATION') {
    super(message, code, 422)
  }
}

export { ForbiddenError as ForbiddenTenantError, ConflictError as SlotConflictError }

export class ConviteExpiradoError extends DomainError {
 constructor(public readonly salao:{nome:string;whatsapp:string|null}){super('Convite expirado','CONVITE_EXPIRADO',410)}
}
