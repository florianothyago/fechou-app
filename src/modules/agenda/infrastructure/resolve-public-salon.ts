import { db } from '@/lib/db'
import { NotFoundError } from '@/shared/errors/domain-errors'
export async function resolvePublicSalon(slug:string){const salon=await db.salon.findUnique({where:{slug}});if(!salon)throw new NotFoundError('Salao nao encontrado');return salon.id}
