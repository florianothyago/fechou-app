'use client'

import { ReadStateView, formatBRL } from '@/components/v3'
import type { ConfigFeriado, ConfigHistoricoItem, ConfigHorarioDia } from '../api/configuracoes-client'
import { descreverFeriado, formatarDuracao, formatarQuando, resumoHorario } from '../model/format'
import { useHistorico, useSecao } from '../hooks/use-configuracoes'
import { CabecalhoDaSecao } from '../components/pecas'

/** Campos que o histórico nunca mostra: identificação interna e tudo que é segredo ou ligação externa. */
const OCULTOS = new Set(['id', 'tema', 'webhookUrl', 'webhookConfigurado', 'webhookSecret', 'legado'])

const ROTULOS: Record<string, string> = {
  nome: 'Nome do salão',
  slug: 'Link do salão',
  timeZone: 'Fuso horário',
  horaAbertura: 'Abertura (horário antigo)',
  horaFechamento: 'Fechamento (horário antigo)',
  cicloRetornoPadraoDias: 'Ritmo padrão de volta',
  cooldownPromoDias: 'Intervalo entre promoções',
  reativacaoAuto: 'Reativação automática',
  janelaReservaDias: 'Dias à frente na agenda online',
  antecedenciaReservaMin: 'Antecedência mínima',
  limiteCancelamentoLinkMin: 'Limite para cancelar pelo link',
  listaEsperaAtiva: 'Lista de espera',
  listaEsperaPrazoMin: 'Prazo da lista de espera',
  aniversarioAtivo: 'Mensagem de aniversário',
  aniversarioTexto: 'Texto do aniversário',
  trocoInicialCentavos: 'Troco inicial do caixa',
  horarios: 'Horários de funcionamento',
  feriados: 'Feriados e datas especiais',
}

const EM_MINUTOS = new Set(['antecedenciaReservaMin', 'limiteCancelamentoLinkMin', 'listaEsperaPrazoMin'])
const EM_DIAS = new Set(['cicloRetornoPadraoDias', 'cooldownPromoDias', 'janelaReservaDias'])

export interface MudancaDeConfig {
  campo: string
  rotulo: string
  antes: string
  depois: string
}

function valorLegivel(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '—'
  if (typeof valor === 'boolean') return valor ? 'ligado' : 'desligado'
  if (campo === 'trocoInicialCentavos' && typeof valor === 'number') return formatBRL(valor / 100)
  if (EM_MINUTOS.has(campo) && typeof valor === 'number') return formatarDuracao(valor)
  if (EM_DIAS.has(campo) && typeof valor === 'number') return `${valor} dias`
  if (campo === 'horarios' && Array.isArray(valor)) return resumoHorario(valor as ConfigHorarioDia[])
  if (campo === 'feriados' && Array.isArray(valor)) {
    return valor.length === 0 ? 'nenhuma data' : (valor as ConfigFeriado[]).map(descreverFeriado).join('; ')
  }
  if (typeof valor === 'string' || typeof valor === 'number') return String(valor)
  return '—'
}

/** Compara o "antes" e o "depois" gravados pelo servidor (a seção inteira) e lista só o que mudou. */
export function descreverMudancas(item: Pick<ConfigHistoricoItem, 'antes' | 'depois'>): MudancaDeConfig[] {
  const campos = new Set([...Object.keys(item.antes), ...Object.keys(item.depois)])
  const mudancas: MudancaDeConfig[] = []
  for (const campo of campos) {
    if (OCULTOS.has(campo)) continue
    const antes = item.antes[campo]
    const depois = item.depois[campo]
    if (JSON.stringify(antes) === JSON.stringify(depois)) continue
    mudancas.push({ campo, rotulo: ROTULOS[campo] ?? campo, antes: valorLegivel(campo, antes), depois: valorLegivel(campo, depois) })
  }
  return mudancas
}

export function SecaoHistorico() {
  const { consulta, estado } = useHistorico()
  const salao = useSecao('salao')
  const fuso = salao.consulta.data?.timeZone ?? null

  return (
    <>
      <CabecalhoDaSecao titulo="Histórico de alterações" descricao="Quem mudou o quê nas configurações. Nada some daqui." />
      <ReadStateView
        state={estado}
        onRetry={() => void consulta.refetch()}
        rows={4}
        errorTitle="Não foi possível carregar o histórico"
        isEmpty={(lista) => lista.length === 0}
        empty={{ title: 'Nenhuma alteração ainda', description: 'Quando alguém mudar uma configuração, aparece aqui com antes e depois.' }}
      >
        {(lista) => (
          <div className="overflow-x-auto rounded-tile bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7">
            <table className="w-full min-w-[640px] border-collapse text-left text-body-sm">
              <thead>
                <tr className="text-caption text-ink-3">
                  <th scope="col" className="px-4 py-3 font-semibold">Quando</th>
                  <th scope="col" className="px-2 py-3 font-semibold">Quem</th>
                  <th scope="col" className="px-2 py-3 font-semibold">O que</th>
                  <th scope="col" className="px-2 py-3 font-semibold">Antes</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Depois</th>
                </tr>
              </thead>
              <tbody>
                {lista.flatMap((item) => {
                  const mudancas = descreverMudancas(item)
                  return mudancas.map((m, i) => (
                    <tr key={`${item.id}:${m.campo}`} className="border-t border-hair align-top">
                      <td className="px-4 py-3 whitespace-nowrap text-ink-2">{i === 0 ? formatarQuando(item.criadoEm, fuso) : ''}</td>
                      <td className="px-2 py-3 font-semibold">{i === 0 ? (item.autora ?? 'Alguém da equipe') : ''}</td>
                      <td className="px-2 py-3">{m.rotulo}</td>
                      <td className="px-2 py-3 break-words text-ink-3">{m.antes}</td>
                      <td className="px-4 py-3 font-semibold break-words">{m.depois}</td>
                    </tr>
                  ))
                })}
              </tbody>
            </table>
          </div>
        )}
      </ReadStateView>
    </>
  )
}
