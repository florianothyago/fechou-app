import * as React from 'react'
import { ClockIcon } from 'lucide-react'

import { PillTag } from '@/components/v3'
import type { ServicosProfissional } from '../api/servicos'
import { duracao, preco, vezes } from '../model/servicos'

/** Um serviço habilitado: nome, duração, preço do salão e execuções (B2, B13, B15). */
export function CartaoServico({ servico }: { servico: ServicosProfissional['servicos'][number] }) {
  const feito = vezes(servico.totalExecucoes)
  return (
    <li className="flex items-start gap-3 border-t border-hair px-4 py-3.5 first:border-t-0">
      <span className="min-w-0 flex-1">
        <b className="line-clamp-2 text-button font-semibold break-words text-ink">{servico.nome}</b>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-ink-2">
          <span className="inline-flex items-center gap-1">
            <ClockIcon className="size-3.5" aria-hidden="true" />
            {duracao(servico.duracaoMinutos)}
          </span>
          {feito ? <span>{feito}</span> : <PillTag tone="info">ainda não feito</PillTag>}
        </span>
      </span>
      <span className="shrink-0 text-body-lg font-semibold text-ink tabular-nums">{preco(servico.precoBase)}</span>
    </li>
  )
}
