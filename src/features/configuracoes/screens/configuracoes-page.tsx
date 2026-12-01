'use client'

import { useState } from 'react'
import { SearchIcon, TriangleAlertIcon } from 'lucide-react'

import { focusRing } from '@/components/v3/focus'
import { useShellMe } from '@/features/shell'
import { useIsDesktop } from '@/features/shell'
import { cn } from '@/lib/utils'
import { ResumoCelular } from './resumo-celular'
import { SecaoAcessos } from './secao-acessos'
import { SecaoAgendaOnline } from './secao-agenda-online'
import { SecaoDinheiro } from './secao-dinheiro'
import { SecaoEscala } from './secao-escala'
import { SecaoIntegracoes } from './secao-em-breve'
import { SecaoHistorico } from './secao-historico'
import { SecaoHorarios } from './secao-horarios'
import { SecaoMensagens } from './secao-mensagens'
import { SecaoPendencias } from './secao-pendencias'
import { SecaoSalao } from './secao-salao'
import { SECOES, filtrarSecoes, type SecaoId } from '../model/secoes'
import { useProntidao } from '../hooks/use-configuracoes'

function Conteudo({ secao, onIr }: { secao: SecaoId; onIr: (s: SecaoId) => void }) {
  switch (secao) {
    case 'pendencias':
      return <SecaoPendencias onIr={onIr} />
    case 'salao':
      return <SecaoSalao />
    case 'horarios':
      return <SecaoHorarios />
    case 'escala':
      return <SecaoEscala />
    case 'agenda-online':
      return <SecaoAgendaOnline />
    case 'mensagens':
      return <SecaoMensagens />
    case 'dinheiro':
      return <SecaoDinheiro />
    case 'acessos':
      return <SecaoAcessos />
    case 'integracoes':
      return <SecaoIntegracoes />
    case 'historico':
      return <SecaoHistorico />
  }
}

/** Computador: seções na lateral com busca, uma por vez. Cada seção salva por conta própria e entra no Histórico. */
function ConfiguracoesComputador() {
  const { data: me } = useShellMe()
  const prontidao = useProntidao()
  const [secao, setSecao] = useState<SecaoId>('pendencias')
  const [busca, setBusca] = useState('')
  const visiveis = filtrarSecoes(busca)
  const pendentes = prontidao.consulta.data?.pendencias.length ?? 0
  const semPendencias = prontidao.estado.status === 'error'

  const abrir = (id: SecaoId) => {
    setSecao(id)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 })
  }

  return (
    <main data-slot="cfg-computador" className="px-5 pt-4 pb-10">
      <div className="text-body-sm text-ink-3">
        {me?.salaoNome ? `${me.salaoNome} · ` : ''}cada seção salva por conta própria e fica no histórico
      </div>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">Configurações</h1>

      <div className="mt-4 grid grid-cols-[220px_minmax(0,1fr)] gap-4">
        <nav aria-label="Seções de configurações" className="flex flex-col gap-0.5 self-start lg:sticky lg:top-4">
          <label className="mb-2 flex h-11 items-center gap-2 rounded-full bg-tile/90 px-3.5 shadow-soft ring-1 ring-inset ring-ink/7 focus-within:ring-2 focus-within:ring-purple-d">
            <SearchIcon className="size-4 flex-none text-ink-3" aria-hidden="true" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && visiveis[0]) abrir(visiveis[0].id)
              }}
              placeholder="Buscar ajuste"
              aria-label="Buscar ajuste"
              className="min-w-0 flex-1 bg-transparent text-body-sm text-ink outline-none placeholder:text-ink-3"
            />
          </label>
          {visiveis.length === 0 ? (
            <p role="status" className="px-3 py-2 text-label text-ink-3">
              Nenhum ajuste encontrado para “{busca}”.
            </p>
          ) : null}
          {visiveis.map((s) => {
            const Icone = s.icone
            const atual = secao === s.id
            return (
              <button
                key={s.id}
                type="button"
                aria-current={atual ? 'page' : undefined}
                onClick={() => abrir(s.id)}
                className={cn(
                  'flex h-11 items-center gap-2.5 rounded-xl px-2.5 text-left text-body font-medium transition-colors',
                  atual ? 'bg-purple/14 font-semibold text-purple-ink' : 'text-ink-2 hover:bg-ink/6',
                  focusRing,
                )}
              >
                <Icone className="size-[17px] flex-none" aria-hidden="true" />
                <span className="flex-1">{s.rotulo}</span>
                {s.id === 'pendencias' && pendentes > 0 ? (
                  <em
                    aria-label={`${pendentes} pendências`}
                    className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-action-coral px-1.5 text-micro font-bold text-white not-italic"
                  >
                    {pendentes}
                  </em>
                ) : null}
                {s.id === 'pendencias' && semPendencias ? (
                  <TriangleAlertIcon className="size-4 flex-none text-amber-ink" aria-hidden="true" />
                ) : null}
              </button>
            )
          })}
          {/* Na própria seção Pendências o erro já aparece com "Tentar de novo". */}
          {semPendencias && secao !== 'pendencias' ? (
            <div role="alert" className="mt-2 rounded-2xl bg-amber-50 px-3 py-2.5 text-label text-ink-2">
              <p>Não foi possível conferir as pendências.</p>
              <button type="button" onClick={() => void prontidao.consulta.refetch()} className={cn('mt-1 min-h-10 rounded-full font-semibold text-purple-ink', focusRing)}>
                Tentar de novo
              </button>
            </div>
          ) : null}
        </nav>
        <section aria-label={SECOES.find((s) => s.id === secao)?.rotulo} className="min-w-0">
          <Conteudo secao={secao} onIr={abrir} />
        </section>
      </div>
    </main>
  )
}

/**
 * Configurações da gestora (UI-08, tarefa 1). Papel e acesso ficam com a moldura: recepcionista e profissional
 * nunca chegam aqui (a moldura troca a página por "sem acesso" e o servidor devolve 403).
 */
export function ConfiguracoesPage() {
  const computador = useIsDesktop()
  return computador ? <ConfiguracoesComputador /> : <ResumoCelular />
}
