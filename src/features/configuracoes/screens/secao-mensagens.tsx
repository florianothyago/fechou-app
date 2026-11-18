'use client'

import { ReadStateView } from '@/components/v3'
import { cn } from '@/lib/utils'
import type { ConfigMensagens, ConfigSalao } from '../api/configuracoes-client'
import { useSalvarSecao, useSecao } from '../hooks/use-configuracoes'
import { juntarLeituras } from '../model/juntar-leituras'
import { Atalhos, BarraSalvar, CabecalhoDaSecao, CampoNumero, Cartao, Interruptor, Linha, campoClasses, useRascunho } from '../components/pecas'

const RITMO: ReadonlyArray<readonly [number, string]> = [[30, '30 dias'], [45, '45 dias'], [60, '60 dias'], [90, '90 dias']]
const TRAVA: ReadonlyArray<readonly [number, string]> = [[7, '7 dias'], [15, '15 dias'], [30, '30 dias']]

type RascunhoRitmo = { cicloRetornoPadraoDias: number | null; cooldownPromoDias: number | null; reativacaoAuto: boolean }
type RascunhoAniversario = { aniversarioAtivo: boolean; aniversarioTexto: string | null }

function PrevMensagem({ ritmo, aniversario }: { ritmo: RascunhoRitmo; aniversario: RascunhoAniversario }) {
  const texto = aniversario.aniversarioTexto?.trim()
  return (
    <aside aria-label="Prévia: mensagem que a cliente recebe" data-slot="cfg-previa" className="lg:sticky lg:top-4">
      <div className="mb-2 text-label text-ink-2">Mensagem de aniversário que a cliente recebe</div>
      <div className="overflow-hidden rounded-card bg-[#EFE7DE] ring-1 ring-inset ring-ink/7">
        <div className="flex items-center gap-2 bg-white/75 px-3 py-2 text-meta">
          <b className="font-semibold">Nome da cliente</b>
        </div>
        <div className="px-3.5 pt-3.5 pb-4">
          {aniversario.aniversarioAtivo ? (
            <p
              data-slot="cfg-previa-texto"
              className="max-w-[88%] whitespace-pre-wrap rounded-[4px_14px_14px_14px] bg-white px-3 py-2.5 text-body-sm leading-[1.45] shadow-soft"
            >
              {`Oi Carla, feliz aniversário!${texto ? `\n\n${texto}` : ''}`}
            </p>
          ) : (
            <p className="rounded-2xl bg-white/80 px-3 py-2.5 text-label text-ink-2">
              Mensagem de aniversário desligada. Ligue para ver como fica.
            </p>
          )}
        </div>
      </div>
      <p className="mt-2.5 text-meta text-ink-3">
        {ritmo.cooldownPromoDias !== null && ritmo.cooldownPromoDias >= 0
          ? `Promoções para a mesma cliente: no máximo 1 a cada ${ritmo.cooldownPromoDias} dias.`
          : ''}
      </p>
      <p className="mt-1 text-meta text-ink-3">O texto final de cada mensagem automática é editado em Mensagens.</p>
    </aside>
  )
}

function FormMensagens({ salao, mensagens }: { salao: ConfigSalao; mensagens: ConfigMensagens }) {
  const ritmo = useRascunho<RascunhoRitmo>({
    cicloRetornoPadraoDias: salao.cicloRetornoPadraoDias,
    cooldownPromoDias: salao.cooldownPromoDias,
    reativacaoAuto: salao.reativacaoAuto,
  })
  const aniversario = useRascunho<RascunhoAniversario>({
    aniversarioAtivo: mensagens.aniversarioAtivo,
    aniversarioTexto: mensagens.aniversarioTexto,
  })
  // Ritmo e trava ficam no salão do servidor; aniversário na seção "mensagens". Cada cartão salva a sua parte.
  const salvarRitmo = useSalvarSecao({ secao: 'salao', faixa: 'mensagens-ritmo', rotulo: 'Ritmo e promoções', aoConfirmar: ritmo.descartar })
  const salvarAniversario = useSalvarSecao({
    secao: 'mensagens',
    faixa: 'mensagens-aniversario',
    rotulo: 'Aniversário',
    aoConfirmar: aniversario.descartar,
  })
  const rr = ritmo.rascunho
  const ra = aniversario.rascunho

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="flex flex-col gap-3">
        <CabecalhoDaSecao titulo="Mensagens" descricao="Regras gerais. Cada mensagem automática é editada em Mensagens." />
        <Cartao titulo="Ritmo e promoções">
          <Linha titulo="Ritmo padrão de volta" apoio="para quem tem menos de 2 visitas">
            <div className="flex flex-wrap items-center gap-2">
              <Atalhos rotulo="Ritmo padrão de volta" opcoes={RITMO} valor={rr.cicloRetornoPadraoDias} onChange={(v) => ritmo.editar({ cicloRetornoPadraoDias: v })} />
              <CampoNumero rotulo="Ritmo padrão de volta em dias" unidade="dias" valor={rr.cicloRetornoPadraoDias} onChange={(v) => ritmo.editar({ cicloRetornoPadraoDias: v })} />
            </div>
          </Linha>
          <Linha titulo="Intervalo entre promoções" apoio="a mesma cliente não recebe antes disso">
            <div className="flex flex-wrap items-center gap-2">
              <Atalhos rotulo="Intervalo entre promoções" opcoes={TRAVA} valor={rr.cooldownPromoDias} onChange={(v) => ritmo.editar({ cooldownPromoDias: v })} />
              <CampoNumero rotulo="Intervalo entre promoções em dias" unidade="dias" valor={rr.cooldownPromoDias} onChange={(v) => ritmo.editar({ cooldownPromoDias: v })} />
            </div>
          </Linha>
          <Linha titulo="Reativação automática" apoio="avisa quem passou do ritmo de volta">
            <Interruptor ligado={rr.reativacaoAuto} rotulo="Reativação automática ligada" onChange={(v) => ritmo.editar({ reativacaoAuto: v })} />
          </Linha>
          <BarraSalvar
            sujo={ritmo.sujo}
            podeSalvar={rr.cicloRetornoPadraoDias !== null && rr.cooldownPromoDias !== null}
            estado={salvarRitmo}
            onDescartar={ritmo.descartar}
            onSalvar={() => {
              const { dados, anterior } = ritmo.paraEnviar()
              salvarRitmo.salvar(dados, anterior)
            }}
          />
        </Cartao>
        <Cartao titulo="Aniversário">
          <Linha titulo="Mensagem de aniversário" apoio="sai no dia, às 9h, só para quem informou a data">
            <Interruptor ligado={ra.aniversarioAtivo} rotulo="Mensagem de aniversário ligada" onChange={(v) => aniversario.editar({ aniversarioAtivo: v })} />
          </Linha>
          <Linha titulo="Presente ou recado" apoio="texto livre; o presente é aplicado à mão no fechamento">
            <textarea
              aria-label="Texto do aniversário"
              rows={3}
              maxLength={500}
              value={ra.aniversarioTexto ?? ''}
              onChange={(e) => aniversario.editar({ aniversarioTexto: e.target.value === '' ? null : e.target.value })}
              className={cn(campoClasses, 'h-auto w-[320px] max-w-full py-2')}
            />
          </Linha>
          <BarraSalvar
            sujo={aniversario.sujo}
            podeSalvar
            estado={salvarAniversario}
            onDescartar={aniversario.descartar}
            onSalvar={() => {
              const { dados, anterior } = aniversario.paraEnviar()
              salvarAniversario.salvar(dados, anterior)
            }}
          />
        </Cartao>
      </div>
      <PrevMensagem ritmo={rr} aniversario={ra} />
    </div>
  )
}

export function SecaoMensagens() {
  const salao = useSecao('salao')
  const msgs = useSecao('mensagens')
  return (
    <ReadStateView
      state={juntarLeituras(salao.estado, msgs.estado)}
      onRetry={() => {
        void salao.consulta.refetch()
        void msgs.consulta.refetch()
      }}
      rows={5}
    >
      {([s, m]) => <FormMensagens salao={s} mensagens={m} />}
    </ReadStateView>
  )
}
