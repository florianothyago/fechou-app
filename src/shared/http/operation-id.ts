import { randomUUID } from 'node:crypto'
import { ValidationError } from '../errors/domain-errors'
export function requestOperationId(request: Request): string {
  const key=request.headers.get('idempotency-key') ?? randomUUID()
  if (!/^[A-Za-z0-9:_-]{1,200}$/.test(key)) throw new ValidationError('Idempotency-Key inválida')
  return key
}
