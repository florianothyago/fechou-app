import { db } from '@/lib/db'
import { ConflictError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { validatePassword } from '../domain/IdentityPolicy'
import { identityCrypto } from './JosePasswordService'

type Recuperacao = { dryRun: true } | { dryRun: false; lerSenha: () => Promise<string> }

export async function recuperarGestora(salonId: string, userId: string, modo: Recuperacao): Promise<void> {
  const alvo = { id: userId, salonId, papel: 'gestor', profissionalId: null }
  const gestora = await db.usuario.findUnique({
    where: alvo,
    select: { id: true, sessoesValidasDesde: true, senha: !modo.dryRun },
  })
  if (!gestora) throw new NotFoundError('Gestora não localizada no salão informado.')
  if (modo.dryRun) return

  const senha = await modo.lerSenha()
  validatePassword(senha)
  if (Buffer.byteLength(senha, 'utf8') > 72) throw new ValidationError('A senha deve ter até 72 bytes.')
  if (await identityCrypto.verify(senha, gestora.senha)) {
    throw new ValidationError('A senha nova deve ser diferente da atual.')
  }
  const hash = await identityCrypto.hash(senha)

  await withSerializableTx(db, async tx => {
    const anterior = gestora.sessoesValidasDesde
    const proxima = new Date(Math.max(Date.now(), (anterior?.getTime() ?? 0) + 1))
    const { count } = await tx.usuario.updateMany({
      where: { ...alvo, sessoesValidasDesde: anterior },
      data: { senha: hash, sessoesValidasDesde: proxima },
    })
    if (count !== 1) throw new ConflictError('A gestora ou a sessão mudou durante a recuperação. Confira o alvo.')
  })
}
