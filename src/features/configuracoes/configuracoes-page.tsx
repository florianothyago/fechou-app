'use client'

import { useState } from 'react'
import { SearchIcon } from 'lucide-react'

import { focusRing } from '@/components/v3/focus'
import { useShellMe } from '@/features/shell/shell-session'
import { useIsDesktop } from '@/features/shell/use-is-desktop'
import { cn } from '@/lib/utils'
import { ResumoCelular } from './components/resumo-celular'
import { SecaoAcessos } from './components/secao-acessos'
import { SecaoAgendaOnline } from './components/secao-agenda-online'
import { SecaoDinheiro } from './components/secao-dinheiro'
import { SecaoEscala } from './components/secao-escala'
import { SecaoIntegracoes } from './components/secao-em-breve'
import { SecaoHistorico } from './components/secao-historico'
import { SecaoHorarios } from './components/secao-horarios'
import { SecaoMensagens } from './components/secao-mensagens'
import { SecaoPendencias } from './components/secao-pendencias'
import { SecaoSalao } from './components/secao-salao'
import { SECOES, filtrarSecoes, type SecaoId } from './components/secoes'
import { useProntidao } from './use-configuracoes'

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

  const abrir = (id: SecaoId) => {
    setSecao(id)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 })
  }

  return (
    <main data-slot="cfg-computador" className="px-5 pt-4 pb-10">
      <div className="text-[13px] text-ink-3">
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
              className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-3"
            />
          </label>
          {visiveis.length === 0 ? (
            <p role="status" className="px-3 py-2 text-[12.5px] text-ink-3">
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
                  'flex h-11 items-center gap-2.5 rounded-xl px-2.5 text-left text-[13.5px] font-medium transition-colors',
                  atual ? 'bg-purple/14 font-semibold text-purple-d' : 'text-ink-2 hover:bg-ink/6',
                  focusRing,
                )}
              >
                <Icone className="size-[17px] flex-none" aria-hidden="true" />
                <span className="flex-1">{s.rotulo}</span>
                {s.id === 'pendencias' && pendentes > 0 ? (
                  <em
                    aria-label={`${pendentes} pendências`}
                    className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-action-coral px-1.5 text-[11px] font-bold text-white not-italic"
                  >
                    {pendentes}
                  </em>
                ) : null}
              </button>
            )
          })}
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
