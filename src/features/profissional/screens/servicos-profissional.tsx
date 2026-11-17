'use client'

import * as React from 'react'
import Link from 'next/link'
import { ChevronLeftIcon } from 'lucide-react'

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import type { ShellMe } from '@/features/shell'
import { toReadState } from '@/features/shared/query'
import { cn } from '@/lib/utils'
import type { ServicosProfissional } from '../api/servicos'
import { CartaoServico } from '../components/cartao-servico'
import { TelaDaProfissional } from '../ganhos-profissional'
import { useServicosProfissional } from '../hooks/use-servicos-profissional'
import { contagem } from '../model/servicos'

/** Serviços que a profissional faz (BR-PRO-004, UI-FUND-02 B): só leitura; quem habilita é a gestora. */
export function ServicosProfissionalPage() {
  return <TelaDaProfissional slot="pro-servicos">{(me) => <ServicosDaProfissional me={me} />}</TelaDaProfissional>
}

export function ServicosDaProfissional({ me }: { me: ShellMe }) {
  const consulta = useServicosProfissional(me.salonId, me.id)
  return (
    <>
      <Link
        href="/profissional/perfil"
        aria-label="Voltar para o Perfil"
        className={cn('-ml-1 inline-flex w-fit items-center gap-1 rounded-full py-1 pr-2 text-label font-medium text-ink-2', focusRing)}
      >
        <ChevronLeftIcon className="size-4" aria-hidden="true" />
        Perfil
      </Link>
      <h1 className="mt-2 text-heading font-semibold tracking-tight text-ink">Serviços que você faz</h1>
      <ReadStateView<ServicosProfissional>
        state={toReadState(consulta)}
        rows={4}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar seus serviços"
      >
        {(dados) => (
          <>
            <p className="mt-1 text-body text-ink-2">{contagem(dados.servicos.length, dados.totalServicosSalao)}</p>
            {dados.servicos.length ? (
              <ul className="mt-4 overflow-hidden rounded-tile bg-tile/90 shadow-lift ring-1 ring-inset ring-ink/7">
                {dados.servicos.map((s) => (
                  <CartaoServico key={s.id} servico={s} />
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-tile bg-tile/90 px-4 py-6 text-center text-body text-ink-2 ring-1 ring-inset ring-ink/7">
                Você ainda não tem serviços
              </p>
            )}
          </>
        )}
      </ReadStateView>
      <p className="mt-4 text-center text-label text-ink-2">Para mudar seus serviços, fale com a gestora.</p>
    </>
  )
}
