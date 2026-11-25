'use client'

import { CopyIcon } from 'lucide-react'
import { toast } from 'sonner'

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { ConfigSalao } from '../api/configuracoes-client'
import { useSalvarSecao, useSecao } from '../hooks/use-configuracoes'
import { BarraSalvar, Campo, Cartao, CabecalhoDaSecao, Linha, useRascunho } from '../components/pecas'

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

export function BotaoCopiarLink({ slug, className }: { slug: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => void copiarLink(slug)}
      className={cn(
        'inline-flex min-h-10 items-center gap-1.5 rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink',
        focusRing,
        className,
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
              'min-h-9 rounded-full px-3.5 text-label font-medium transition-colors disabled:opacity-50',
              ligado ? 'bg-purple-50 text-purple-ink ring-1 ring-inset ring-purple/30' : 'bg-ink/6 text-ink-2 hover:bg-ink/10',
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

/** `4733331200` → `(47) 3333-1200`; com DDI (12–13 dígitos) mostra `+55 (47) 99999-0000`. Incompleto fica como digitado. */
export function formatarWhatsApp(digitos: string): string {
  if (digitos.length < 10) return digitos
  const ddi = digitos.length > 11 ? digitos.slice(0, 2) : ''
  const resto = digitos.slice(ddi.length)
  const numero = resto.slice(2)
  const meio = numero.length - 4
  return `${ddi ? `+${ddi} ` : ''}(${resto.slice(0, 2)}) ${numero.slice(0, meio)}-${numero.slice(meio)}`
}

/** Só dígitos, até 13 (o servidor aceita 10 a 13). */
function soDigitos(valor: string): string | null {
  const digitos = valor.replace(/\D/g, '').slice(0, 13)
  return digitos || null
}

/** `@` + letras minúsculas, números, ponto e sublinhado (até 30), como o servidor exige. */
function normalizarInstagram(valor: string): string | null {
  const nome = valor.trim().toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9._]/g, '').slice(0, 30)
  return nome ? `@${nome}` : null
}

/**
 * Salão (lab `desk-40`): Nome, Endereço, WhatsApp do salão, Instagram e Destaques da vitrine. O link de reserva fica em
 * Agenda online; fuso só no primeiro acesso; "como chegar" da cliente é o endereço com link de mapa (Thyago, 2026-10-30).
 */
function FormSalao({ servidor }: { servidor: ConfigSalao }) {
  const r = useRascunho({
    nome: servidor.nome,
    endereco: servidor.endereco,
    whatsapp: servidor.whatsapp,
    instagram: servidor.instagram,
    comodidades: servidor.comodidades,
  })
  const salvar = useSalvarSecao({ secao: 'salao', faixa: 'salao', rotulo: 'Salão', aoConfirmar: r.descartar })
  const nomeOk = r.rascunho.nome.trim().length > 0
  const whatsappOk = r.rascunho.whatsapp === null || /^\d{10,13}$/.test(r.rascunho.whatsapp)

  return (
    <>
      <CabecalhoDaSecao titulo="Salão" descricao="Aparece na vitrine, nas mensagens e nos recibos." />
      <Cartao>
        <Linha titulo="Nome" apoio={nomeOk ? undefined : 'O nome não pode ficar vazio'}>
          <Campo aria-label="Nome do salão" value={r.rascunho.nome} onChange={(e) => r.editar({ nome: e.target.value })} />
        </Linha>
        <Linha titulo="Endereço" apoio="usado no “como chegar”">
          <Campo
            aria-label="Endereço do salão"
            maxLength={200}
            placeholder="Rua, número · cidade"
            value={r.rascunho.endereco ?? ''}
            onChange={(e) => r.editar({ endereco: textoOuNulo(e.target.value) })}
          />
        </Linha>
        <Linha titulo="WhatsApp do salão" apoio={whatsappOk ? undefined : 'Use DDD e número (10 ou 11 dígitos)'}>
          <Campo
            aria-label="WhatsApp do salão"
            inputMode="tel"
            placeholder="(47) 3333-1200"
            value={r.rascunho.whatsapp ? formatarWhatsApp(r.rascunho.whatsapp) : ''}
            onChange={(e) => r.editar({ whatsapp: soDigitos(e.target.value) })}
          />
        </Linha>
        <Linha titulo="Instagram">
          <Campo
            aria-label="Instagram do salão"
            placeholder="@seusalao"
            autoCapitalize="none"
            value={r.rascunho.instagram ?? ''}
            onChange={(e) => r.editar({ instagram: normalizarInstagram(e.target.value) })}
          />
        </Linha>
        <Linha titulo="Destaques da vitrine">
          <Comodidades valor={r.rascunho.comodidades} onChange={(comodidades) => r.editar({ comodidades })} />
        </Linha>
        <BarraSalvar
          sujo={r.sujo}
          podeSalvar={nomeOk && whatsappOk}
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
