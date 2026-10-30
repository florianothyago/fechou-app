'use client'

import { CopyIcon } from 'lucide-react'
import { toast } from 'sonner'

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { ConfigSalao } from '../clients/configuracoes-client'
import { FUSOS_BRASIL } from '../format'
import { useSalvarSecao, useSecao } from '../use-configuracoes'
import { BarraSalvar, Campo, Cartao, CabecalhoDaSecao, Linha, campoClasses, useRascunho } from './pecas'

export function linkDoSalao(slug: string): string {
  const origem = typeof window === 'undefined' ? '' : window.location.origin
  return `${origem}/${slug}/agendar`
}

export async function copiarLink(slug: string) {
  try {
    await navigator.clipboard.writeText(linkDoSalao(slug))
    toast('Link copiado')
  } catch {
    toast('Não foi possível copiar. Selecione o link e copie à mão.')
  }
}

export function BotaoCopiarLink({ slug }: { slug: string }) {
  return (
    <button
      type="button"
      onClick={() => void copiarLink(slug)}
      className={cn(
        'inline-flex min-h-10 items-center gap-1.5 rounded-full bg-tile-2 px-4 text-[13px] font-semibold text-ink',
        focusRing,
      )}
    >
      <CopyIcon className="size-3.5" aria-hidden="true" />
      Copiar
    </button>
  )
}

/** Destaques sugeridos (lab `desk-40`); o que o salão já gravou fora da lista também aparece. */
export const COMODIDADES_SUGERIDAS = ['Estacionamento', 'Ar-condicionado', 'Wi-Fi', 'Café'] as const
const LIMITE_COMODIDADES = 10

/** Texto opcional: vazio vira `null` (o servidor apaga), nunca string em branco. */
function textoOuNulo(valor: string): string | null {
  return valor.trim() ? valor : null
}

function Comodidades({ valor, onChange }: { valor: string[]; onChange: (valor: string[]) => void }) {
  const opcoes = [...COMODIDADES_SUGERIDAS, ...valor.filter((v) => !(COMODIDADES_SUGERIDAS as readonly string[]).includes(v))]
  return (
    <div role="group" aria-label="Destaques da vitrine" className="flex flex-wrap justify-end gap-1.5">
      {opcoes.map((item) => {
        const ligado = valor.includes(item)
        const cheio = !ligado && valor.length >= LIMITE_COMODIDADES
        return (
          <button
            key={item}
            type="button"
            aria-pressed={ligado}
            disabled={cheio}
            onClick={() => onChange(ligado ? valor.filter((v) => v !== item) : [...valor, item])}
            className={cn(
              'min-h-9 rounded-full px-3.5 text-[12.5px] font-medium transition-colors disabled:opacity-50',
              ligado ? 'bg-purple-50 text-purple-d ring-1 ring-inset ring-purple/30' : 'bg-ink/6 text-ink-2 hover:bg-ink/10',
              focusRing,
            )}
          >
            {item}
          </button>
        )
      })}
    </div>
  )
}

function FormSalao({ servidor }: { servidor: ConfigSalao }) {
  const r = useRascunho({
    nome: servidor.nome,
    slug: servidor.slug,
    endereco: servidor.endereco,
    comoChegar: servidor.comoChegar,
    comodidades: servidor.comodidades,
    timeZone: servidor.timeZone,
  })
  const salvar = useSalvarSecao({ secao: 'salao', faixa: 'salao', rotulo: 'Salão', aoConfirmar: r.descartar })
  const fusoConhecido = FUSOS_BRASIL.some((f) => f.id === r.rascunho.timeZone)
  const nomeOk = r.rascunho.nome.trim().length > 0
  const slugMudou = r.rascunho.slug !== servidor.slug

  return (
    <>
      <CabecalhoDaSecao titulo="Salão" descricao="Aparece na vitrine, nas mensagens e nos recibos." />
      <Cartao>
        <Linha titulo="Nome" apoio={nomeOk ? undefined : 'O nome não pode ficar vazio'}>
          <Campo aria-label="Nome do salão" value={r.rascunho.nome} onChange={(e) => r.editar({ nome: e.target.value })} />
        </Linha>
        <Linha titulo="Link do salão" apoio="Letras minúsculas, números e hífen. Mudar o link muda o endereço que as clientes usam.">
          <Campo
            aria-label="Link do salão (slug)"
            value={r.rascunho.slug}
            onChange={(e) => r.editar({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
          />
        </Linha>
        <Linha titulo="Endereço" apoio="usado no “como chegar”">
          <Campo
            aria-label="Endereço do salão"
            maxLength={200}
            placeholder="Rua, número · cidade"
            value={r.rascunho.endereco ?? ''}
            onChange={(e) => r.editar({ endereco: textoOuNulo(e.target.value) })}
            className="w-[260px]"
          />
        </Linha>
        <Linha titulo="Como chegar" apoio="Aparece para a cliente na confirmação da reserva. Ex.: estacionamento em frente.">
          <textarea
            aria-label="Como chegar ao salão"
            maxLength={500}
            rows={2}
            value={r.rascunho.comoChegar ?? ''}
            onChange={(e) => r.editar({ comoChegar: textoOuNulo(e.target.value) })}
            className={cn(campoClasses, 'h-auto min-h-16 w-[260px] max-w-full resize-y py-2')}
          />
        </Linha>
        <Linha titulo="Destaques da vitrine">
          <Comodidades valor={r.rascunho.comodidades} onChange={(comodidades) => r.editar({ comodidades })} />
        </Linha>
        <Linha
          titulo="Link de reserva"
          apoio={slugMudou ? 'Vale depois de salvar' : linkDoSalao(servidor.slug)}
        >
          <BotaoCopiarLink slug={servidor.slug} />
        </Linha>
        <Linha
          titulo="Fuso horário"
          apoio={
            servidor.timeZone
              ? 'Agenda, caixa e mensagens usam o horário deste fuso.'
              : 'Falta confirmar o fuso. Enquanto isso, o sistema usa a regra antiga de horários.'
          }
        >
          <select
            aria-label="Fuso horário do salão"
            value={r.rascunho.timeZone ?? ''}
            onChange={(e) => r.editar({ timeZone: e.target.value || null })}
            className={cn(campoClasses, 'w-[260px] max-w-full')}
          >
            {r.rascunho.timeZone === null ? <option value="">Escolha o fuso</option> : null}
            {r.rascunho.timeZone !== null && !fusoConhecido ? (
              <option value={r.rascunho.timeZone}>{r.rascunho.timeZone}</option>
            ) : null}
            {FUSOS_BRASIL.map((f) => (
              <option key={f.id} value={f.id}>
                {f.rotulo}
              </option>
            ))}
          </select>
        </Linha>
        <BarraSalvar
          sujo={r.sujo}
          podeSalvar={nomeOk && r.rascunho.timeZone !== null && r.rascunho.slug.length > 0}
          estado={salvar}
          onDescartar={r.descartar}
          onSalvar={() => {
            const { dados, anterior } = r.paraEnviar()
            salvar.salvar(dados, anterior)
          }}
        />
      </Cartao>
    </>
  )
}

export function SecaoSalao() {
  const { consulta, estado } = useSecao('salao')
  return (
    <ReadStateView state={estado} onRetry={() => void consulta.refetch()} rows={4}>
      {(salao) => <FormSalao servidor={salao} />}
    </ReadStateView>
  )
}
