'use client'

import { ReadStateView } from '@/components/v3'
import { Interruptor, Atalhos, BarraSalvar, Cartao, CabecalhoDaSecao, CampoNumero, Linha, useRascunho } from '../components/pecas'
import type { ConfigAgendaOnline } from '../api/configuracoes-client'
import { instantToCivilDate, toInstant, toIanaTimeZone } from '@/shared/civil-time'
import { formatarDuracao } from '../model/format'
import { useSalvarSecao, useSecao } from '../hooks/use-configuracoes'
import { BotaoCopiarLink, linkDoSalao } from './secao-salao'

/** Campo numérico vazio ou inválido vira `null` (e trava o Salvar); os interruptores nunca são `null`. */
type Rascunho = {
  [K in keyof ConfigAgendaOnline]: ConfigAgendaOnline[K] extends number ? number | null : ConfigAgendaOnline[K]
}

const JANELA: ReadonlyArray<readonly [number, string]> = [[30, '30 dias'], [60, '60 dias'], [90, '90 dias']]
const ANTECEDENCIA: ReadonlyArray<readonly [number, string]> = [[0, 'Nenhuma'], [120, '2 h'], [1440, '1 dia']]
const CANCELAR: ReadonlyArray<readonly [number, string]> = [[120, '2 h'], [1440, '24 h'], [2880, '48 h']]
const PRAZO_ESPERA: ReadonlyArray<readonly [number, string]> = [[15, '15 min'], [30, '30 min'], [60, '1 h']]

/** "27 dez" para a prévia: hoje no fuso do salão + janela. Datas civis, sem `Date` do navegador para decidir o dia. */
function dataLimite(janelaDias: number, fuso: string | null): string {
  try {
    const hoje = instantToCivilDate(toInstant(new Date()), toIanaTimeZone(fuso ?? 'America/Sao_Paulo'))
    const [a, m, d] = hoje.split('-').map(Number)
    const limite = new Date(Date.UTC(a, m - 1, d + janelaDias))
    return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(limite).replace('.', '')
  } catch {
    return ''
  }
}

export function PrevAgendaOnline({ dados, slug, fuso }: { dados: Rascunho; slug: string; fuso: string | null }) {
  const janela = dados.janelaReservaDias
  const ant = dados.antecedenciaReservaMin
  const canc = dados.limiteCancelamentoLinkMin
  const limite = janela !== null && janela >= 1 ? dataLimite(janela, fuso) : ''
  return (
    <aside aria-label="Prévia: como a cliente vê" data-slot="cfg-previa" className="lg:sticky lg:top-4">
      <div className="mb-2 text-label text-ink-2">Como a cliente vê</div>
      <div className="flex flex-col gap-2.5 rounded-[28px] bg-white/70 p-3.5 shadow-soft ring-1 ring-inset ring-ink/7">
        <div className="flex flex-col gap-1 rounded-card bg-white p-3 ring-1 ring-inset ring-ink/7">
          <b className="text-title-sm font-semibold text-ink">Quando?</b>
          <span className="text-meta text-ink-3">
            {limite ? `Agenda aberta até ${limite}` : 'Informe quantos dias à frente a agenda fica aberta'}
          </span>
          <div className="my-1.5 grid grid-cols-4 gap-1" aria-hidden="true">
            {['09:00', '09:30', '10:00', '10:30'].map((h, i) => (
              <i key={h} className={i === 1 ? 'rounded-[9px] bg-action py-1.5 text-center text-caption font-semibold not-italic text-white' : 'rounded-[9px] bg-ink/6 py-1.5 text-center text-caption font-semibold not-italic'}>
                {h}
              </i>
            ))}
          </div>
          <small className="text-meta text-ink-3">
            {ant === null || ant < 0 ? '' : ant === 0 ? 'Reservas a qualquer momento' : `Reservas até ${formatarDuracao(ant)} antes`}
          </small>
        </div>
        <div className="flex flex-col gap-1 rounded-card bg-white p-3 ring-1 ring-inset ring-ink/7">
          <b className="text-title-sm font-semibold text-ink">Sua reserva</b>
          <span className="text-meta text-ink-3">
            {canc === null || canc < 0
              ? ''
              : `Remarcar ou cancelar pelo link até ${formatarDuracao(canc)} antes. Depois disso, fale com o salão.`}
          </span>
        </div>
        {dados.listaEsperaAtiva ? (
          <div className="flex flex-col gap-1 rounded-card bg-white p-3 ring-1 ring-inset ring-ink/7">
            <b className="text-title-sm font-semibold text-ink">Sem vaga?</b>
            <span className="text-meta text-ink-3">
              A cliente entra na lista de espera
              {dados.listaEsperaPrazoMin !== null && dados.listaEsperaPrazoMin > 0
                ? ` e tem ${formatarDuracao(dados.listaEsperaPrazoMin)} para aceitar a vaga.`
                : '.'}
            </span>
          </div>
        ) : null}
      </div>
      {slug ? <p className="mt-2 break-all text-caption text-ink-3">{linkDoSalao(slug)}</p> : null}
    </aside>
  )
}

function FormAgenda({ servidor, slug, fuso }: { servidor: ConfigAgendaOnline; slug: string; fuso: string | null }) {
  const r = useRascunho<Rascunho>({ ...servidor })
  const salvar = useSalvarSecao({ secao: 'agenda-online', faixa: 'agenda-online', rotulo: 'Agenda online', aoConfirmar: r.descartar })
  const d = r.rascunho
  const todosNumeros = [d.janelaReservaDias, d.antecedenciaReservaMin, d.limiteCancelamentoLinkMin, d.listaEsperaPrazoMin].every((v) => v !== null)

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div>
        <CabecalhoDaSecao titulo="Agenda online" descricao="Regras do link que a cliente usa para marcar, remarcar e cancelar." />
        <Cartao>
          {slug ? (
            <Linha titulo="Link do salão" apoio={linkDoSalao(slug)}>
              <BotaoCopiarLink slug={slug} />
            </Linha>
          ) : null}
          <Linha titulo="Até quantos dias à frente" apoio="a cliente pode reservar">
            <div className="flex flex-wrap items-center gap-2">
              <Atalhos rotulo="Janela de agendamento" opcoes={JANELA} valor={d.janelaReservaDias} onChange={(v) => r.editar({ janelaReservaDias: v })} />
              <CampoNumero rotulo="Janela de agendamento em dias" unidade="dias" valor={d.janelaReservaDias} onChange={(v) => r.editar({ janelaReservaDias: v })} />
            </div>
          </Linha>
          <Linha titulo="Antecedência mínima" apoio="para reservar pelo link">
            <div className="flex flex-wrap items-center gap-2">
              <Atalhos rotulo="Antecedência mínima" opcoes={ANTECEDENCIA} valor={d.antecedenciaReservaMin} onChange={(v) => r.editar({ antecedenciaReservaMin: v })} />
              <CampoNumero rotulo="Antecedência mínima em minutos" unidade="min" valor={d.antecedenciaReservaMin} onChange={(v) => r.editar({ antecedenciaReservaMin: v })} />
            </div>
          </Linha>
          <Linha titulo="Cancelar ou remarcar pelo link" apoio="até quanto tempo antes">
            <div className="flex flex-wrap items-center gap-2">
              <Atalhos rotulo="Limite para cancelar pelo link" opcoes={CANCELAR} valor={d.limiteCancelamentoLinkMin} onChange={(v) => r.editar({ limiteCancelamentoLinkMin: v })} />
              <CampoNumero rotulo="Limite para cancelar em minutos" unidade="min" valor={d.limiteCancelamentoLinkMin} onChange={(v) => r.editar({ limiteCancelamentoLinkMin: v })} />
            </div>
          </Linha>
          <Linha titulo="Lista de espera" apoio="quando não há horário, a cliente pode esperar uma vaga">
            <Interruptor ligado={d.listaEsperaAtiva} rotulo="Lista de espera ligada" onChange={(v) => r.editar({ listaEsperaAtiva: v })} />
          </Linha>
          {d.listaEsperaAtiva ? (
            <Linha titulo="Prazo para aceitar a vaga" apoio="depois disso a vaga passa para a próxima">
              <div className="flex flex-wrap items-center gap-2">
                <Atalhos rotulo="Prazo da lista de espera" opcoes={PRAZO_ESPERA} valor={d.listaEsperaPrazoMin} onChange={(v) => r.editar({ listaEsperaPrazoMin: v })} />
                <CampoNumero rotulo="Prazo da lista de espera em minutos" unidade="min" valor={d.listaEsperaPrazoMin} onChange={(v) => r.editar({ listaEsperaPrazoMin: v })} />
              </div>
            </Linha>
          ) : null}
          <BarraSalvar
            sujo={r.sujo}
            podeSalvar={todosNumeros}
            estado={salvar}
            onDescartar={r.descartar}
            onSalvar={() => {
              const { dados, anterior } = r.paraEnviar()
              salvar.salvar(dados, anterior)
            }}
          />
        </Cartao>
      </div>
      <PrevAgendaOnline dados={d} slug={slug} fuso={fuso} />
    </div>
  )
}

export function SecaoAgendaOnline() {
  const { consulta, estado } = useSecao('agenda-online')
  // Link e fuso vêm da seção Salão (mesma consulta em cache; a tela só espera por ela se o dado ainda não existe).
  const salao = useSecao('salao')
  const slug = salao.consulta.data?.slug ?? ''
  const fuso = salao.consulta.data?.timeZone ?? null
  return (
    <ReadStateView state={estado} onRetry={() => void consulta.refetch()} rows={5}>
      {(agenda) => <FormAgenda servidor={agenda} slug={slug} fuso={fuso} />}
    </ReadStateView>
  )
}
