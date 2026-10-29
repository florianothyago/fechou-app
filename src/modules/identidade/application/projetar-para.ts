import type { Role } from '@/lib/authz'

// Projeção inicial de identidade; cada módulo define seu DTO financeiro nos marcos seguintes.
const ocultos = new Set(['divisao', 'saldoSalao', 'totalGasto', 'aluguelMensal', 'comissao', 'comissoes', 'saldo', 'caixa', 'parteSalao'])
export function projetarPara<T>(papel: Role, dado: T): T {
 if (papel === 'gestor' || dado === null || typeof dado !== 'object') return dado
 if (Array.isArray(dado)) return dado.map(item => projetarPara(papel, item)) as T
 return Object.fromEntries(Object.entries(dado).filter(([chave]) => !ocultos.has(chave)).map(([chave, valor]) => [chave, projetarPara(papel, valor)])) as T
}
