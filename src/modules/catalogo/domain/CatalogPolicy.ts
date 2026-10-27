import { ValidationError } from '@/shared/errors/domain-errors'
export function validRule(a:unknown,b:unknown,c:unknown){
 const values=[a,b,c].map(Number)
 if(values.some(v=>!Number.isFinite(v)||v<0||v>100)||Math.abs(values.reduce((sum,v)=>sum+v,0)-100)>0.0100000001)throw new ValidationError('A soma dos percentuais deve ser 100%')
}
export function validCatalogInput(input:Record<string,unknown>){
 for(const key of ['preco','precoBase','aluguelMensal','valorFixo'])if(input[key]!==undefined&&(!Number.isFinite(Number(input[key]))||Number(input[key])<0))throw new ValidationError('Valor monetário deve ser não negativo')
 if(input.duracaoMinutos!==undefined&&(!Number.isInteger(Number(input.duracaoMinutos))||Number(input.duracaoMinutos)<0||Number(input.duracaoMinutos)>1440))throw new ValidationError('Duração inválida')
 if(input.modoComissao!==undefined&&!['herda','proprio','fixo'].includes(String(input.modoComissao)))throw new ValidationError('Modo de comissão inválido')
 if(input.modoComissao==='fixo'&&input.preco!==undefined&&Number(input.valorFixo??0)>Number(input.preco))throw new ValidationError('Valor fixo excede preço')
}

/** Request-independent validation shared by all catalog commands. */
export function validateCatalogCommand(resource: 'profissionais' | 'servicos' | 'adicionais' | 'reguas' | 'upsell' | 'reguasServico', action: 'create' | 'update' | 'remove' | 'read', command: object): void {
 const input = command as Record<string, unknown>
 const required = (...keys: string[]) => {
  if (keys.some(key => input[key] === undefined || input[key] === null || input[key] === ''))
   throw new ValidationError(`${keys.join(', ')} obrigatorios`)
 }
 if (action === 'remove') {
  if (resource === 'upsell') required('servicoId', 'adicionalId')
  else required('id')
  if (resource === 'reguas') required('tipo')
 } else if (action === 'read') required('id')
 else {
  validCatalogInput(input)
  if (action === 'update') required('id')
  if (action === 'create') {
   if (resource === 'profissionais') required('nome', 'tipoVinculo')
   if (resource === 'servicos') required('nome', 'precoBase', 'duracaoMinutos')
   if (resource === 'adicionais') required('nome', 'preco', 'modoComissao')
   if (resource === 'reguas') required('tipo', 'tipoId', 'nome', 'percentualA', 'percentualB', 'percentualC')
   if (resource === 'upsell') {
    required('servicoId')
    if (!input.adicionalId) required('nome', 'preco')
   }
  }
  if (resource === 'profissionais' && input.tipoVinculo !== undefined && !['comissionada', 'sublocada'].includes(String(input.tipoVinculo)))
   throw new ValidationError('tipoVinculo invalido (comissionada ou sublocada)')
  if (resource === 'servicos' && action === 'create' && !input.duracaoMinutos)
   throw new ValidationError('nome, precoBase e duracaoMinutos sao obrigatorios')
  if (resource === 'reguas') {
   required('tipo')
   if (['percentualA', 'percentualB', 'percentualC'].some(key => input[key] !== undefined))
    validRule(input.percentualA ?? 0, input.percentualB ?? 0, input.percentualC ?? 0)
  }
 }
 if (resource === 'reguas' && !['servico', 'adicional'].includes(String(input.tipo)))
  throw new ValidationError('tipo invalido (servico ou adicional)')
}

export function prepareProfessionalWrite(input: {
 nome?: string
 tipoVinculo?: string
 aluguelMensal?: number
}): {
 nome: string
 tipoVinculo: 'comissionada' | 'sublocada'
 geraFinanceiro: boolean
 aluguelMensal: number
} {
 const tipoVinculo = input.tipoVinculo === 'sublocada' ? 'sublocada' : 'comissionada'
 return {
  nome: String(input.nome ?? ''),
  tipoVinculo,
  geraFinanceiro: tipoVinculo === 'comissionada',
  aluguelMensal: Number(input.aluguelMensal) || 0,
 }
}

export function prepareProfessionalUpdate(input: {
 nome?: string
 tipoVinculo?: string
 aluguelMensal?: number
}): Partial<{
 nome: string
 tipoVinculo: 'comissionada' | 'sublocada'
 geraFinanceiro: boolean
 aluguelMensal: number
}> {
 const data: Partial<{
  nome: string
  tipoVinculo: 'comissionada' | 'sublocada'
  geraFinanceiro: boolean
  aluguelMensal: number
 }> = {}
 if (input.nome !== undefined) data.nome = input.nome
 if (input.tipoVinculo !== undefined) {
  const tipoVinculo = input.tipoVinculo === 'sublocada' ? 'sublocada' : 'comissionada'
  data.tipoVinculo = tipoVinculo
  data.geraFinanceiro = tipoVinculo === 'comissionada'
 }
 if (input.aluguelMensal !== undefined) data.aluguelMensal = input.aluguelMensal
 return data
}

export function prepareServiceWrite(input: {
 nome?: string
 precoBase?: number
 duracaoMinutos?: number
}): {
 nome: string
 precoBase: number
 duracaoMinutos: number
} {
 return {
  nome: String(input.nome ?? ''),
  precoBase: Number(input.precoBase),
  duracaoMinutos: Number(input.duracaoMinutos),
 }
}

export function prepareServiceUpdate(input: {
 nome?: string
 precoBase?: number
 duracaoMinutos?: number
}): Partial<{
 nome: string
 precoBase: number
 duracaoMinutos: number
}> {
 const data: Partial<{ nome: string; precoBase: number; duracaoMinutos: number }> = {}
 if (input.nome !== undefined) data.nome = input.nome
 if (input.precoBase !== undefined) data.precoBase = Number(input.precoBase)
 if (input.duracaoMinutos !== undefined) data.duracaoMinutos = Number(input.duracaoMinutos)
 return data
}

export function prepareExtraWrite(input: {
 nome?: string
 preco?: number
 duracaoMinutos?: number
 modoComissao?: string
 valorFixo?: number
}): {
 nome: string
 preco: number
 duracaoMinutos: number
 modoComissao: 'herda' | 'proprio' | 'fixo'
 valorFixo: number
} {
 const modo =
  input.modoComissao === 'proprio' || input.modoComissao === 'fixo'
   ? input.modoComissao
   : 'herda'
 return {
  nome: String(input.nome ?? ''),
  preco: Number(input.preco),
  duracaoMinutos: Number(input.duracaoMinutos) || 0,
  modoComissao: modo,
  valorFixo: Number(input.valorFixo) || 0,
 }
}

export function prepareExtraUpdate(input: {
 nome?: string
 preco?: number
 duracaoMinutos?: number
 modoComissao?: string
 valorFixo?: number
}): Partial<{
 nome: string
 preco: number
 duracaoMinutos: number
 modoComissao: 'herda' | 'proprio' | 'fixo'
 valorFixo: number
}> {
 const data: Partial<{
  nome: string
  preco: number
  duracaoMinutos: number
  modoComissao: 'herda' | 'proprio' | 'fixo'
  valorFixo: number
 }> = {}
 if (input.nome !== undefined) data.nome = input.nome
 if (input.preco !== undefined) data.preco = Number(input.preco)
 if (input.duracaoMinutos !== undefined) data.duracaoMinutos = Number(input.duracaoMinutos)
 if (input.modoComissao !== undefined) {
  data.modoComissao =
   input.modoComissao === 'proprio' || input.modoComissao === 'fixo'
    ? input.modoComissao
    : 'herda'
 }
 if (input.valorFixo !== undefined) data.valorFixo = Number(input.valorFixo)
 return data
}

export function prepareRuleWrite(input: {
 nome?: string
 percentualA?: number
 percentualB?: number
 percentualC?: number
}): {
 nome: string
 percentualA: number
 percentualB: number
 percentualC: number
} {
 return {
  nome: String(input.nome ?? ''),
  percentualA: Number(input.percentualA),
  percentualB: Number(input.percentualB),
  percentualC: Number(input.percentualC),
 }
}

export function prepareRuleUpdate(input: {
 nome?: string
 percentualA?: number
 percentualB?: number
 percentualC?: number
}): Partial<{
 nome: string
 percentualA: number
 percentualB: number
 percentualC: number
}> {
 const data: Partial<{
  nome: string
  percentualA: number
  percentualB: number
  percentualC: number
 }> = {}
 if (input.nome !== undefined) data.nome = input.nome
 if (input.percentualA !== undefined) data.percentualA = Number(input.percentualA)
 if (input.percentualB !== undefined) data.percentualB = Number(input.percentualB)
 if (input.percentualC !== undefined) data.percentualC = Number(input.percentualC)
 return data
}
