'use client'

import { MailIcon, MessageCircleIcon } from 'lucide-react'

import { PillTag, ReadStateView } from '@/components/v3'
import { cn } from '@/lib/utils'
import { DIAS_CURTOS } from '../format'
import { useEquipe } from '../use-configuracoes'
import { CabecalhoDaSecao, Cartao, EmBreve, Linha } from './pecas'

/**
 * Escala da equipe: o layout do lab (profissional × dia da semana) já aparece, sem campo editável.
 * A tabela de escala no servidor ainda está sendo criada; até lá a agenda online segue Horários e feriados.
 */
export function SecaoEscala() {
  const { consulta, estado } = useEquipe()
  return (
    <>
      <CabecalhoDaSecao
        titulo="Escala da equipe"
        descricao="Onde cada profissional trabalha. Fora disso a agenda online não oferece horário."
      />
      <p role="note" className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-purple-50 px-4 py-3 text-[12.5px] text-ink-2">
        <EmBreve />
        Estamos criando a escala por profissional. Enquanto isso, a agenda online segue o horário do salão em Horários e feriados.
      </p>
      <Cartao>
        <ReadStateView
          state={estado}
          onRetry={() => void consulta.refetch()}
          rows={3}
          errorTitle="Não foi possível carregar a equipe"
          isEmpty={(lista) => lista.length === 0}
          empty={{ title: 'Nenhuma profissional cadastrada' }}
        >
          {(lista) => (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-separate border-spacing-1.5 text-[13px]" aria-label="Escala da equipe (em breve)">
                <thead>
                  <tr>
                    <th scope="col" className="w-[140px]" />
                    {DIAS_CURTOS.map((d) => (
                      <th key={d} scope="col" className="text-center text-[11px] font-semibold text-ink-3">
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p) => (
                    <tr key={p.id}>
                      <th scope="row" className="text-left font-semibold">{p.nome}</th>
                      {DIAS_CURTOS.map((d) => (
                        <td key={d}>
                          <span
                            aria-disabled="true"
                            className={cn('grid h-10 place-items-center rounded-xl bg-tile-2 text-[12px] font-semibold text-ink-3')}
                          >
                            —
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ReadStateView>
      </Cartao>
      <Cartao titulo="Folgas e férias" className="mt-3">
        <Linha titulo="Folgas e férias por profissional" apoio="com aviso para as clientes que já têm horário marcado">
          <EmBreve />
        </Linha>
      </Cartao>
    </>
  )
}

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
              <MessageCircleIcon className="size-[17px] text-purple-d" aria-hidden="true" />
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
                className="inline-flex min-h-10 items-center rounded-full bg-tile-2 px-4 text-[13px] font-semibold text-ink opacity-50"
              >
                Conectar WhatsApp
              </button>
            </div>
          </Linha>
        </Cartao>
        <Cartao
          titulo={
            <>
              <MailIcon className="size-[17px] text-purple-d" aria-hidden="true" />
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
