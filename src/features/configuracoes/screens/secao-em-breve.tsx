'use client'

import { MailIcon, MessageCircleIcon } from 'lucide-react'

import { PillTag, ReadStateView } from '@/components/v3'
import { cn } from '@/lib/utils'
import { DIAS_CURTOS } from '../model/format'
import { useEquipe } from '../hooks/use-configuracoes'
import { CabecalhoDaSecao, Cartao, EmBreve, Linha } from '../components/pecas'

/**
 * Integrações: o modo de 1 clique (`wa.me`) é o que funciona hoje e aparece como ativo.
 * "Conectar WhatsApp" (Embedded Signup) e o e-mail chegam com a integração; nenhum segredo é exibido.
 */
export function SecaoIntegracoes() {
  return (
    <>
      <CabecalhoDaSecao titulo="Integrações" descricao="Por onde as mensagens saem. Teste antes de confiar nas automáticas." />
      <div className="flex flex-col gap-3">
        <Cartao
          titulo={
            <>
              <MessageCircleIcon className="size-[17px] text-purple-ink" aria-hidden="true" />
              WhatsApp
            </>
          }
        >
          <Linha titulo="Envio de 1 clique" apoio="Hoje cada mensagem abre no WhatsApp com a mensagem pronta; a pessoa só aperta enviar.">
            <PillTag tone="ok">Ativo</PillTag>
          </Linha>
          <Linha titulo="Conectar WhatsApp" apoio="Faz as automáticas saírem sozinhas, pelo número do salão.">
            <div className="flex items-center gap-2">
              <EmBreve />
              <button
                type="button"
                disabled
                className="inline-flex min-h-10 items-center rounded-full bg-tile-2 px-4 text-body-sm font-semibold text-ink opacity-50"
              >
                Conectar WhatsApp
              </button>
            </div>
          </Linha>
        </Cartao>
        <Cartao
          titulo={
            <>
              <MailIcon className="size-[17px] text-purple-ink" aria-hidden="true" />
              E-mail
            </>
          }
        >
          <Linha titulo="Remetente e domínio" apoio="Confirmação e recibo por e-mail, com o nome do salão.">
            <EmBreve />
          </Linha>
        </Cartao>
      </div>
    </>
  )
}
