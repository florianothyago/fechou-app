import { ValidationError } from '@/shared/errors/domain-errors'
import { toCivilDate, toIanaTimeZone } from '@/shared/civil-time'
import { validateHours } from '../domain/IdentityPolicy'

export type ConfigSecao = 'salao' | 'horarios' | 'agenda-online' | 'mensagens' | 'dinheiro'
export type ConfigDados = Record<string, unknown>
const campos: Record<ConfigSecao, readonly string[]> = {
 salao: ['whatsapp','instagram','endereco','comoChegar','comodidades','nome','slug','timeZone','horaAbertura','horaFechamento','cicloRetornoPadraoDias','cooldownPromoDias','reativacaoAuto','webhookUrl','webhookSecret'],
 horarios: ['horarios','feriados'],
 'agenda-online': ['janelaReservaDias','antecedenciaReservaMin','limiteCancelamentoLinkMin','listaEsperaAtiva','listaEsperaPrazoMin'],
 mensagens: ['aniversarioAtivo','aniversarioTexto'], dinheiro: ['trocoInicialCentavos','categoriasDespesa'],
}
export function isConfigSecao(s: string): s is ConfigSecao { return Object.hasOwn(campos,s) }
export function validarSecao(secao: string, input: unknown): ConfigDados {
 if (!isConfigSecao(secao) || !input || typeof input !== 'object' || Array.isArray(input)) throw new ValidationError('Seção ou dados inválidos')
 const data = input as ConfigDados
 if (!Object.keys(data).length || Object.keys(data).some(k => !campos[secao].includes(k))) throw new ValidationError('Campos de configuração inválidos')
 for (const [k,v] of Object.entries(data)) {
  if (['janelaReservaDias','antecedenciaReservaMin','limiteCancelamentoLinkMin','listaEsperaPrazoMin','trocoInicialCentavos'].includes(k)) {
   if (!Number.isInteger(v) || (v as number) < (k === 'janelaReservaDias' ? 1 : 0) || (v as number) > 2147483647) throw new ValidationError('Valor fora da faixa')
  }
  if (['listaEsperaAtiva','aniversarioAtivo','reativacaoAuto'].includes(k) && typeof v !== 'boolean') throw new ValidationError('Valor booleano inválido')
  if ((k === 'endereco' || k === 'comoChegar') && v !== null && (typeof v !== 'string' || v.length > (k === 'endereco' ? 200 : 500))) throw new ValidationError('Texto inválido')
  if (k === 'comodidades' && v !== null && (!Array.isArray(v) || v.length > 10 || v.some(item => typeof item !== 'string' || item.length > 40))) throw new ValidationError('Comodidades inválidas')
  if (k === 'categoriasDespesa' && (!Array.isArray(v) || !v.includes('Outros') || v.length>50 || v.some(item=>typeof item!=='string'||!item.trim()||item!==item.trim()||item.length>80) || new Set(v).size!==v.length)) throw new ValidationError('Categorias inválidas')
  if (k === 'aniversarioTexto' && v !== null && typeof v !== 'string') throw new ValidationError('Texto inválido')
  if(k==='whatsapp' && v!==null && (typeof v!=='string'||!/^\d{10,13}$/.test(v))) throw new ValidationError('WhatsApp inválido')
  if(k==='instagram' && v!==null && (typeof v!=='string'||!/^@[a-z0-9._]{1,30}$/.test(v))) throw new ValidationError('Instagram inválido')
  if (k === 'timeZone') { try { if (typeof v !== 'string') throw new Error(); toIanaTimeZone(v) } catch { throw new ValidationError('Fuso inválido') } }
 }
 if (secao === 'horarios') {
  if (!Array.isArray(data.horarios) || !Array.isArray(data.feriados)) throw new ValidationError('Horários e feriados obrigatórios')
  const dias = new Set<number>(); const datas = new Set<string>()
  for (const x of data.horarios) {
   if (!x || typeof x !== 'object' || !Number.isInteger(x.diaSemana) || x.diaSemana < 0 || x.diaSemana > 6 || dias.has(x.diaSemana)) throw new ValidationError('Dia inválido ou duplicado')
   dias.add(x.diaSemana)
   if ((x.abreMin === null) !== (x.fechaMin === null)) throw new ValidationError('Horário incompleto')
   if (x.abreMin !== null) validateHours(x.abreMin,x.fechaMin)
  }
  for (const x of data.feriados) {
   if (!x || typeof x !== 'object' || typeof x.data !== 'string' || typeof x.nome !== 'string' || !x.nome.trim() || typeof x.fechado !== 'boolean' || datas.has(x.data)) throw new ValidationError('Feriado inválido')
   try { toCivilDate(x.data) } catch { throw new ValidationError('Data inválida') }
   datas.add(x.data)
   if (x.fechado) { if (x.abreMin != null || x.fechaMin != null) throw new ValidationError('Feriado fechado não tem horário') }
   else validateHours(x.abreMin,x.fechaMin)
  }
 }
 return data
}
