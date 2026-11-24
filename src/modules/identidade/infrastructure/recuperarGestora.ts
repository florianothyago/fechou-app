import { db } from '@/lib/db'
import { ConflictError, NotFoundError, ValidationError } from '@/shared/errors/domain-errors'
import { withSerializableTx } from '@/shared/serializable-retry/with-serializable-tx'
import { validatePassword } from '../domain/IdentityPolicy'
import { identityCrypto } from './JosePasswordService'

type Recuperacao = { dryRun: true } | { dryRun: false; lerSenha: () => Promise<string> }

export async function recuperarGestora(salonId: string, userId: string, modo: Recuperacao) {
  const alvo = { id: userId, salonId, papel: 'gestor', profissionalId: null }
  const alvoInvalido = () => new NotFoundError('Gestora não localizada no salão informado.')
  if (modo.dryRun) {
    const gestora = await db.usuario.findUnique({
      where: alvo,
      select: { email: true, salon: { select: { nome: true } }, sessoesValidasDesde: true },
    })
    if (!gestora) throw alvoInvalido()
    return {
      salao: gestora.salon.nome,
      emailMascarado: `${Array.from(gestora.email)[0] ?? ''}***@***`,
      sessoesValidasDesde: gestora.sessoesValidasDesde,
    }
  }

  const gestora = await db.usuario.findUnique({
    where: alvo,
    select: { sessoesValidasDesde: true, senha: true },
  })
  if (!gestora) throw alvoInvalido()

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
