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

function FormSalao({ servidor }: { servidor: ConfigSalao }) {
  const r = useRascunho({ nome: servidor.nome, slug: servidor.slug, timeZone: servidor.timeZone })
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
        <Linha
          titulo="Endereço de reserva"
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
