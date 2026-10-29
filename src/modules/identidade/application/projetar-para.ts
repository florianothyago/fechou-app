import type { Role } from '@/lib/authz'

export interface ContextoProjecao { profissionalId?: string | null }
export type DadoProjetado<T> = T extends object ? Partial<T> : T
const privados = new Set(['divisao','saldoSalao','parteSalao','lucroSalao','totalGasto','caixa','aluguelMensal','fatiaA','fatiaB','fatiaC'])
const restritos = new Set(['comissao','comissoes','saldo','beneficiarios'])
/** Dados da profissional no nível principal devem ser previamente limitados à própria identidade pelo módulo dono. */
export function projetarPara<T>(papel:Role, dado:T, contexto:ContextoProjecao = {}):DadoProjetado<T> {
 if (papel === 'gestor' || dado === null || typeof dado !== 'object') return dado as DadoProjetado<T>
 if (Array.isArray(dado)) return dado.map(item=>projetarPara(papel,item,contexto)) as DadoProjetado<T>
 const fonte = dado as Record<string,unknown>
 const terceiro = papel === 'profissional' && typeof fonte.profissionalId === 'string' && fonte.profissionalId !== contexto.profissionalId
 const resultado:Record<string,unknown> = {}
 for (const [chave, valor] of Object.entries(fonte)) {
  if (privados.has(chave) || ((papel === 'recepcionista' || terceiro) && restritos.has(chave))) continue
  if (chave === 'beneficiarios') {
   resultado[chave] = Array.isArray(valor) && contexto.profissionalId
    ? valor.filter(item => item && typeof item === 'object' && item.profissionalId === contexto.profissionalId).map(item=>projetarPara(papel,item,contexto))
    : []
  } else resultado[chave] = projetarPara(papel,valor,contexto)
 }
 return resultado as DadoProjetado<T>
}
