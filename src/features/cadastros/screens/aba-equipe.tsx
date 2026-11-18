'use client'

import { CheckIcon, PlusIcon } from 'lucide-react'

import { PillTag, ReadStateView } from '@/components/v3'
import { formatBRL } from '@/components/v3/money'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { Profissional } from '../api/cadastros-client'
import { plural, regraEmTexto, vinculoEmTexto } from '../model/model'
import { useProfissionais } from '../hooks/use-cadastros'
import { Botao, CabecalhoDaAba, Inicial } from '../components/pecas'

const CABECALHO = 'px-3.5 py-3 text-left text-micro font-semibold tracking-[0.06em] text-ink-3 uppercase'

export function TagDeAcesso({ profissional }: { profissional: Profissional }) {
  const status = profissional.acesso?.status ?? 'sem_acesso'
  if (status === 'usa_app')
    return (
      <PillTag tone="ok" icon={<CheckIcon className="size-3" aria-hidden="true" />}>
        Usa o app
      </PillTag>
    )
  if (status === 'convite_enviado') return <PillTag tone="info">Convite enviado</PillTag>
  return <PillTag>Sem acesso</PillTag>
}

function repasseEmTexto(p: Profissional): string {
  return p.tipoVinculo === 'sublocada' ? `paga aluguel de ${formatBRL(p.aluguelMensal)}/mês` : regraEmTexto(p.regraRepasse)
}

/** Equipe (lab `desk-37`): vínculo, repasse e acesso ao app de cada profissional. */
export function AbaEquipe({ onAbrir, onNova }: { onAbrir: (id: string) => void; onNova: () => void }) {
  const { consulta, estado } = useProfissionais()
  return (
    <>
      <CabecalhoDaAba
        titulo="Equipe"
        apoio="Vínculo, repasse e acesso ao app de cada profissional."
        acao={
          <Botao tamanho="sm" onClick={onNova}>
            <PlusIcon className="size-[15px]" aria-hidden="true" />
            Nova profissional
          </Botao>
        }
      />
      <ReadStateView
        state={estado}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar a equipe"
        isEmpty={(lista) => lista.length === 0}
        empty={{ title: 'Nenhuma profissional ainda', description: 'Cadastre a primeira em “Nova profissional”.' }}
        rows={4}
      >
        {(equipe) => (
          <div className="overflow-x-auto rounded-tile bg-tile shadow-lift ring-1 ring-inset ring-ink/7">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={CABECALHO}>Profissional</th>
                  <th className={CABECALHO}>Vínculo</th>
                  <th className={CABECALHO}>Serviços</th>
                  <th className={CABECALHO}>Repasse</th>
                  <th className={CABECALHO}>Acesso ao app</th>
                </tr>
              </thead>
              <tbody>
                {equipe.map((p) => (
                  <tr
                    key={p.id}
                    tabIndex={0}
                    aria-label={`Editar ${p.nome}`}
                    onClick={() => onAbrir(p.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onAbrir(p.id)
                      }
                    }}
                    className={cn('cursor-pointer border-t border-hair transition-colors hover:bg-purple-50/40', p.ativo === false && 'opacity-50', focusRing)}
                  >
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Inicial nome={p.nome} tamanho={32} />
                        <div className="min-w-0">
                          <b className="block text-body-lg font-semibold text-ink">{p.nome}</b>
                          {p.especialidade ? <span className="block text-label text-ink-3">{p.especialidade}</span> : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-body text-ink">{vinculoEmTexto(p.tipoVinculo)}</td>
                    <td className="px-3.5 py-2.5 text-body text-ink">
                      {p.servicoIds.length ? plural(p.servicoIds.length, 'serviço', 'serviços') : '—'}
                    </td>
                    <td className="px-3.5 py-2.5 text-body text-ink">{repasseEmTexto(p)}</td>
                    <td className="px-3.5 py-2.5">
                      {p.ativo === false ? <PillTag>Inativa</PillTag> : <TagDeAcesso profissional={p} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ReadStateView>
    </>
  )
}
