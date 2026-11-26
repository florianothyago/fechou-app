'use client'

import { EyeIcon, TriangleAlertIcon } from 'lucide-react'

import { PillTag, ReadStateView } from '@/components/v3'
import { formatBRL } from '@/components/v3/money'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { Profissional, Regua, Servico } from '../api/cadastros-client'
import { agruparPorCategoria, duracaoCurta, plural, reguaDoServico } from '../model/model'
import { useProfissionais, useReguas, useServicos } from '../hooks/use-cadastros'
import { BarraABC, Inicial } from '../components/pecas'

const CABECALHO = 'px-3.5 py-3 text-left text-micro font-semibold tracking-[0.06em] text-ink-3 uppercase'

/** Fotos da vitrine em miniatura 4:5 (`.ths3`). */
export function Miniaturas({ servico }: { servico: Servico }) {
  if (servico.fotos.length === 0) return <PillTag tone="warn">sem foto</PillTag>
  return (
    <div className="flex gap-1">
      {servico.fotos.map((f) =>
        f.url ? (
          <img key={f.id} src={f.url} alt="" loading="lazy" className="h-9 w-[29px] rounded-[7px] object-cover" />
        ) : null,
      )}
    </div>
  )
}

function Linha({
  servico,
  regua,
  equipe,
  onAbrir,
}: {
  servico: Servico
  regua: Regua | null
  equipe: readonly Profissional[]
  onAbrir: () => void
}) {
  // "Quem faz" vem das habilitações de cada profissional; `servico.profissionais` é a mesma relação vista do serviço.
  const inativo = servico.ativo === false
  const quem = equipe.length ? equipe.filter((p) => p.servicoIds.includes(servico.id)) : servico.profissionais
  return (
    <tr
      tabIndex={0}
      onClick={onAbrir}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onAbrir()
        }
      }}
      aria-label={`Editar ${servico.nome}`}
      className={cn('cursor-pointer border-t border-hair transition-colors hover:bg-purple-50/40', inativo && 'opacity-50', focusRing)}
    >
      <td className="px-3.5 py-3 text-body-lg font-semibold text-ink">{servico.nome}</td>
      <td className="px-3.5 py-2">
        <Miniaturas servico={servico} />
      </td>
      <td className="px-3.5 py-3 text-right text-body text-ink tabular-nums">{formatBRL(servico.precoBase)}</td>
      <td className="px-3.5 py-3 text-body text-ink">{duracaoCurta(servico.duracaoMinutos)}</td>
      <td className="px-3.5 py-3">
        {regua ? (
          <div className="flex items-center gap-2 text-body text-ink">
            <BarraABC a={regua.percentualA} b={regua.percentualB} c={regua.percentualC} />
            <span>{regua.nome}</span>
          </div>
        ) : (
          <PillTag tone="warn">sem régua</PillTag>
        )}
      </td>
      <td className="px-3.5 py-3">
        {quem.length ? (
          <div className="flex -space-x-1.5" aria-label={quem.map((p) => p.nome).join(', ')}>
            {quem.map((p) => (
              <Inicial key={p.id} nome={p.nome} />
            ))}
          </div>
        ) : (
          <span className="text-ink-3">—</span>
        )}
      </td>
      <td className="px-3.5 py-3 text-body text-ink">
        {servico.upsells.length ? servico.upsells.map((a) => a.nome).join(', ') : '—'}
      </td>
      <td className="px-3.5 py-3">
        {inativo ? (
          <PillTag>Inativo</PillTag>
        ) : (
          <PillTag tone="ok" icon={<EyeIcon className="size-3" aria-hidden="true" />}>
            Aparece
          </PillTag>
        )}
      </td>
    </tr>
  )
}

/** Serviços do salão (lab `desk-33`): agrupados por categoria, todo serviço ativo aparece na vitrine. */
export function AbaServicos({ onAbrir }: { onAbrir: (id: string) => void }) {
  const { consulta, estado } = useServicos()
  const reguas = useReguas().consulta.data ?? []
  const equipe = (useProfissionais().consulta.data ?? []).filter((p) => p.ativo !== false)
  return (
    <ReadStateView
      state={estado}
      onRetry={() => void consulta.refetch()}
      errorTitle="Não foi possível carregar os serviços"
      isEmpty={(lista) => lista.length === 0}
      empty={{ title: 'Nenhum serviço ainda', description: 'Cadastre o primeiro serviço em “Novo serviço”.' }}
      rows={6}
    >
      {(servicos) => {
        const semFoto = servicos.filter((s) => s.ativo !== false && s.fotos.length === 0).length
        return (
          <>
            {semFoto > 0 ? (
              <div role="note" className="glass mb-4 flex items-start gap-3 rounded-[22px] px-4 py-3">
                <span className="grid size-9 flex-none place-items-center rounded-full bg-amber-50 text-amber-ink">
                  <TriangleAlertIcon className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <b className="block text-body-lg font-semibold text-ink">{plural(semFoto, 'serviço sem foto', 'serviços sem foto')}</b>
                  <span className="block text-label text-ink-2">
                    Serviço com foto vende mais na vitrine. Sem foto, a cliente vê só a cor da categoria.
                  </span>
                </div>
              </div>
            ) : null}
            <div className="overflow-x-auto rounded-tile bg-tile shadow-lift ring-1 ring-inset ring-ink/7">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={CABECALHO}>Serviço</th>
                    <th className={CABECALHO}>Fotos</th>
                    <th className={cn(CABECALHO, 'text-right')}>Preço</th>
                    <th className={CABECALHO}>Duração</th>
                    <th className={CABECALHO}>Régua</th>
                    <th className={CABECALHO}>Quem faz</th>
                    <th className={CABECALHO}>Adicionais</th>
                    <th className={CABECALHO}>Vitrine</th>
                  </tr>
                </thead>
                {agruparPorCategoria(servicos).map((g) => (
                  <tbody key={g.categoria}>
                    <tr className="border-t border-hair bg-tile-2/60">
                      <th colSpan={8} scope="colgroup" className="px-3.5 py-2 text-left text-micro font-semibold tracking-[0.06em] text-ink-3 uppercase">
                        {g.categoria}
                      </th>
                    </tr>
                    {g.servicos.map((s) => (
                      <Linha key={s.id} servico={s} regua={reguaDoServico(s, reguas)} equipe={equipe} onAbrir={() => onAbrir(s.id)} />
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </>
        )
      }}
    </ReadStateView>
  )
}
