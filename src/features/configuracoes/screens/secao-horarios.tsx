'use client'

import { useState } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'

import { PillTag, ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { ConfigFeriado, ConfigHorarioDia, ConfigHorarios } from '../api/configuracoes-client'
import { DIAS_SEMANA, dataCurta, diaDaSemanaCivil, horaParaMinutos, minutosParaHora } from '../model/format'
import { useSalvarSecao, useSecao } from '../hooks/use-configuracoes'
import { BarraSalvar, Cartao, CabecalhoDaSecao, Interruptor, Linha, campoClasses, useRascunho } from '../components/pecas'

const PADRAO_ABRE = 9 * 60
const PADRAO_FECHA = 19 * 60
const ESPECIAL_ABRE = 9 * 60
const ESPECIAL_FECHA = 14 * 60

function CampoHora({ valor, onChange, rotulo }: { valor: number; onChange: (min: number) => void; rotulo: string }) {
  return (
    <input
      type="time"
      aria-label={rotulo}
      value={minutosParaHora(valor)}
      onChange={(e) => {
        const min = horaParaMinutos(e.target.value)
        if (min !== null) onChange(min)
      }}
      className={cn(campoClasses, 'w-[104px] text-center')}
    />
  )
}

function diaCompleto(horarios: readonly ConfigHorarioDia[], dia: number): ConfigHorarioDia {
  return horarios.find((h) => h.diaSemana === dia) ?? { diaSemana: dia, abreMin: null, fechaMin: null }
}

function FormHorarios({ servidor }: { servidor: ConfigHorarios }) {
  const base = { horarios: servidor.horarios, feriados: servidor.feriados }
  const r = useRascunho(base)
  const salvar = useSalvarSecao({ secao: 'horarios', faixa: 'horarios', rotulo: 'Horários', aoConfirmar: r.descartar })
  const [novaData, setNovaData] = useState('')
  const [novoNome, setNovoNome] = useState('')

  const { horarios, feriados } = r.rascunho
  const dias = Array.from({ length: 7 }, (_, i) => diaCompleto(horarios, i))

  const trocarDia = (dia: number, parcial: Partial<ConfigHorarioDia>) =>
    r.editar({ horarios: dias.map((d) => (d.diaSemana === dia ? { ...d, ...parcial } : d)) })
  const trocarFeriado = (data: string, parcial: Partial<ConfigFeriado>) =>
    r.editar({ feriados: feriados.map((f) => (f.data === data ? { ...f, ...parcial } : f)) })

  const dataNova = /^\d{4}-\d{2}-\d{2}$/.test(novaData) ? novaData : null
  const duplicada = dataNova !== null && feriados.some((f) => f.data === dataNova)
  const podeAdicionar = dataNova !== null && novoNome.trim().length > 0 && !duplicada

  return (
    <>
      <CabecalhoDaSecao
        titulo="Horários e feriados"
        descricao="A agenda online só abre dentro do horário do salão. Datas especiais valem no lugar do horário do dia."
      />
      {servidor.legado ? (
        <p className="mb-3 rounded-2xl bg-amber-50 px-4 py-3 text-label text-ink-2" role="note">
          O salão ainda usa o horário único antigo em todos os dias. Ao salvar, cada dia passa a ter o seu horário.
        </p>
      ) : null}
      <Cartao titulo="Funcionamento">
        {dias.map((d) => {
          const aberto = d.abreMin !== null && d.fechaMin !== null
          const nome = DIAS_SEMANA[d.diaSemana]
          return (
            <div key={d.diaSemana} className="flex min-h-12 flex-wrap items-center gap-3 py-1.5 text-body-sm">
              <Interruptor
                ligado={aberto}
                rotulo={`${nome} aberto`}
                onChange={(ligar) =>
                  trocarDia(d.diaSemana, ligar ? { abreMin: PADRAO_ABRE, fechaMin: PADRAO_FECHA } : { abreMin: null, fechaMin: null })
                }
              />
              <b className={cn('w-[74px] font-semibold', aberto ? 'text-ink' : 'text-ink-3')}>{nome}</b>
              {aberto ? (
                <>
                  <CampoHora valor={d.abreMin as number} rotulo={`${nome}: abre às`} onChange={(m) => trocarDia(d.diaSemana, { abreMin: m })} />
                  <span className="text-ink-3">às</span>
                  <CampoHora valor={d.fechaMin as number} rotulo={`${nome}: fecha às`} onChange={(m) => trocarDia(d.diaSemana, { fechaMin: m })} />
                </>
              ) : (
                <span className="text-meta text-ink-3">fechado</span>
              )}
            </div>
          )
        })}
      </Cartao>

      <Cartao titulo="Feriados e datas especiais" className="mt-3">
        {feriados.length === 0 ? (
          <p className="py-2 text-label text-ink-3">Nenhuma data cadastrada. Sem datas especiais, o salão segue o horário do dia.</p>
        ) : null}
        {feriados.map((f) => {
          const aberto = !f.fechado
          return (
            <Linha
              key={f.data}
              titulo={
                <span className="flex items-baseline gap-2">
                  <span className="tabular-nums">{dataCurta(f.data)}</span>
                  <span className="text-caption font-normal text-ink-3">{diaDaSemanaCivil(f.data)}</span>
                  <span>{f.nome}</span>
                </span>
              }
            >
              <div className="flex flex-wrap items-center gap-2">
                <div role="group" aria-label={`${f.nome}: como o salão funciona`} className="inline-flex gap-1">
                  {(
                    [
                      ['especial', 'Horário especial'],
                      ['fechado', 'Fechado'],
                    ] as const
                  ).map(([modo, texto]) => {
                    const ativo = modo === 'especial' ? aberto : f.fechado
                    return (
                      <button
                        key={modo}
                        type="button"
                        aria-pressed={ativo}
                        onClick={() =>
                          trocarFeriado(
                            f.data,
                            modo === 'fechado'
                              ? { fechado: true, abreMin: null, fechaMin: null }
                              : { fechado: false, abreMin: f.abreMin ?? ESPECIAL_ABRE, fechaMin: f.fechaMin ?? ESPECIAL_FECHA },
                          )
                        }
                        className={cn(
                          'min-h-8 rounded-full px-2.5 text-meta font-medium',
                          ativo ? 'bg-action text-white' : 'bg-ink/6 text-ink-2 hover:bg-ink/10',
                          focusRing,
                        )}
                      >
                        {texto}
                      </button>
                    )
                  })}
                </div>
                {aberto ? (
                  <>
                    <CampoHora valor={f.abreMin ?? ESPECIAL_ABRE} rotulo={`${f.nome}: abre às`} onChange={(m) => trocarFeriado(f.data, { abreMin: m })} />
                    <span className="text-ink-3">às</span>
                    <CampoHora valor={f.fechaMin ?? ESPECIAL_FECHA} rotulo={`${f.nome}: fecha às`} onChange={(m) => trocarFeriado(f.data, { fechaMin: m })} />
                  </>
                ) : null}
                <button
                  type="button"
                  aria-label={`Remover ${f.nome}`}
                  onClick={() => r.editar({ feriados: feriados.filter((x) => x.data !== f.data) })}
                  className={cn('grid size-10 place-items-center rounded-full text-ink-3 hover:bg-ink/6', focusRing)}
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              </div>
            </Linha>
          )
        })}
        <form
          className="mt-2 flex flex-wrap items-end gap-2 border-t border-hair pt-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!podeAdicionar || dataNova === null) return
            r.editar({ feriados: [...feriados, { data: dataNova, nome: novoNome.trim(), fechado: true, abreMin: null, fechaMin: null }].sort((a, b) => a.data.localeCompare(b.data)) })
            setNovaData('')
            setNovoNome('')
          }}
        >
          <label className="flex flex-col gap-1 text-caption text-ink-3">
            Data
            <input type="date" value={novaData} onChange={(e) => setNovaData(e.target.value)} className={cn(campoClasses, 'w-[150px]')} />
          </label>
          <label className="flex flex-col gap-1 text-caption text-ink-3">
            Nome
            <input
              type="text"
              value={novoNome}
              placeholder="Ex.: Natal"
              onChange={(e) => setNovoNome(e.target.value)}
              className={cn(campoClasses, 'w-[200px]')}
            />
          </label>
          <button
            type="submit"
            disabled={!podeAdicionar}
            className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink disabled:opacity-50', focusRing)}
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            Adicionar data
          </button>
          {duplicada ? <PillTag tone="warn">Essa data já está na lista</PillTag> : null}
        </form>
        <BarraSalvar
          sujo={r.sujo}
          podeSalvar
          estado={salvar}
          onDescartar={r.descartar}
          onSalvar={() =>
            // O servidor exige as duas listas juntas; o Desfazer restaura as duas como estavam.
            salvar.salvar({ horarios: dias, feriados }, { horarios: servidor.horarios, feriados: servidor.feriados })
          }
        />
      </Cartao>
    </>
  )
}

export function SecaoHorarios() {
  const { consulta, estado } = useSecao('horarios')
  return (
    <ReadStateView state={estado} onRetry={() => void consulta.refetch()} rows={5}>
      {(h) => <FormHorarios servidor={h} />}
    </ReadStateView>
  )
}
