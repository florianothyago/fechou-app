'use client'

import { PlusIcon } from 'lucide-react'

import { ReadStateView } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import { plural } from '../model/model'
import { useReguas } from '../hooks/use-cadastros'
import { BarraABC, Botao, CabecalhoDaAba, COR_A, COR_B } from '../components/pecas'

function pct(n: number): string {
  return String(n).replace('.', ',')
}

function Legenda({ cor, texto, className }: { cor?: string; texto: string; className?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i aria-hidden="true" className={cn('block size-2 rounded-[3px]', className)} style={cor ? { background: cor } : undefined} />
      {texto}
    </span>
  )
}

/** Réguas de comissão do salão (lab `desk-35`): uma régua serve a vários serviços. */
export function AbaReguas({ onAbrir, onNova }: { onAbrir: (id: string) => void; onNova: () => void }) {
  const { consulta, estado } = useReguas()
  return (
    <>
      <CabecalhoDaAba
        titulo="Réguas de comissão"
        apoio="Como cada atendimento se divide: A fica com o salão, B com quem fornece o produto, C com quem executa. Sempre 100%."
        acao={
          <Botao tamanho="sm" onClick={onNova}>
            <PlusIcon className="size-[15px]" aria-hidden="true" />
            Nova régua
          </Botao>
        }
      />
      <ReadStateView
        state={estado}
        onRetry={() => void consulta.refetch()}
        errorTitle="Não foi possível carregar as réguas"
        isEmpty={(lista) => lista.length === 0}
        empty={{ title: 'Nenhuma régua ainda', description: 'Crie a régua padrão do salão em “Nova régua”.' }}
        rows={3}
      >
        {(reguas) => (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
            {reguas.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onAbrir(r.id)}
                className={cn(
                  'flex flex-col gap-2 rounded-tile bg-tile px-4 py-3.5 text-left shadow-lift ring-1 ring-inset ring-ink/7 transition-transform hover:-translate-y-px motion-reduce:transition-none',
                  focusRing,
                )}
              >
                <b className="text-[16px] font-semibold text-ink">{r.nome}</b>
                <span className="text-label text-ink-3">usada em {plural(r.servicos.length, 'serviço', 'serviços')}</span>
                <BarraABC a={r.percentualA} b={r.percentualB} c={r.percentualC} grande className="mt-1" />
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-label text-ink-2">
                  <Legenda cor={COR_A} texto={`Salão ${pct(r.percentualA)}%`} />
                  <Legenda cor={COR_B} texto={`Produto ${pct(r.percentualB)}%`} />
                  <Legenda className="bg-purple" texto={`Execução ${pct(r.percentualC)}%`} />
                </div>
              </button>
            ))}
          </div>
        )}
      </ReadStateView>
      <p className="mt-3 px-0.5 text-label text-ink-3">
        Adicional pode herdar a régua do serviço, ter régua própria ou pagar um valor fixo para quem executa.
      </p>
    </>
  )
}
