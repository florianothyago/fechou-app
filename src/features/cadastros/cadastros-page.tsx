'use client'

import { useState } from 'react'
import { PlusIcon } from 'lucide-react'

import { Segmented } from '@/components/v3'
import { AvisoComputador } from '@/features/gestora-mobile/aviso-computador'
import { useIsDesktop } from '@/features/shell/use-is-desktop'
import { AbaEquipe } from './components/aba-equipe'
import { AbaReguas } from './components/aba-reguas'
import { AbaServicos } from './components/aba-servicos'
import { Botao } from './components/pecas'
import { PainelProfissional } from './components/painel-profissional'
import { PainelRegua } from './components/painel-regua'
import { PainelServico } from './components/painel-servico'
import { useProfissionais, useReguas, useServicos } from './use-cadastros'

type Aba = 'servicos' | 'reguas' | 'equipe'
type Painel = { tipo: 'servico' | 'regua' | 'profissional'; id: string | null } | null

const ABAS = [
  { id: 'servicos', label: 'Serviços' },
  { id: 'reguas', label: 'Réguas' },
  { id: 'equipe', label: 'Equipe' },
] as const

/** Painel aberto: só monta quando as leituras de que ele depende chegaram (o formulário nasce com os valores do servidor). */
function PainelAberto({ painel, onFechar }: { painel: NonNullable<Painel>; onFechar: () => void }) {
  const servicos = useServicos().consulta.data
  const reguas = useReguas().consulta.data
  const equipe = useProfissionais().consulta.data
  if (painel.tipo === 'servico') {
    if (!servicos || !reguas || !equipe) return null
    const servico = painel.id ? servicos.find((s) => s.id === painel.id) ?? null : null
    if (painel.id && !servico) return null
    return <PainelServico key={painel.id ?? 'novo'} servico={servico} reguas={reguas} equipe={equipe.filter((p) => p.ativo !== false)} onFechar={onFechar} />
  }
  if (painel.tipo === 'regua') {
    if (!reguas) return null
    const regua = painel.id ? reguas.find((r) => r.id === painel.id) ?? null : null
    if (painel.id && !regua) return null
    return <PainelRegua key={painel.id ?? 'nova'} regua={regua} onFechar={onFechar} />
  }
  if (!equipe || !servicos) return null
  const profissional = painel.id ? equipe.find((p) => p.id === painel.id) ?? null : null
  if (painel.id && !profissional) return null
  return <PainelProfissional key={painel.id ?? 'nova'} profissional={profissional} servicos={servicos} onFechar={onFechar} />
}

/**
 * Cadastros da gestora no computador (UI-01 § v3, lab `desk-33` … `desk-38`): serviços com fotos da vitrine,
 * réguas de comissão compartilhadas e equipe com convite. Papel e acesso ficam com a moldura e o servidor.
 */
function CadastrosComputador() {
  const [aba, setAba] = useState<Aba>('servicos')
  const [painel, setPainel] = useState<Painel>(null)
  const fechar = () => setPainel(null)

  return (
    <main data-slot="cadastros" className="px-5 pt-4 pb-10">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-body-sm text-ink-3">O que o salão oferece e quem faz</div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">Cadastros</h1>
        </div>
        <Segmented
          options={ABAS}
          value={aba}
          onChange={(v) => {
            setAba(v)
            setPainel(null)
          }}
          label="Cadastros"
          className="w-[380px]"
        />
        {aba === 'servicos' ? (
          <Botao className="min-h-[42px]" onClick={() => setPainel({ tipo: 'servico', id: null })}>
            <PlusIcon className="size-[18px]" aria-hidden="true" />
            Novo serviço
          </Botao>
        ) : null}
      </div>

      <div className="mt-5">
        {aba === 'servicos' ? (
          <AbaServicos onAbrir={(id) => setPainel({ tipo: 'servico', id })} />
        ) : aba === 'reguas' ? (
          <AbaReguas onAbrir={(id) => setPainel({ tipo: 'regua', id })} onNova={() => setPainel({ tipo: 'regua', id: null })} />
        ) : (
          <AbaEquipe onAbrir={(id) => setPainel({ tipo: 'profissional', id })} onNova={() => setPainel({ tipo: 'profissional', id: null })} />
        )}
      </div>

      {painel ? <PainelAberto painel={painel} onFechar={fechar} /> : null}
    </main>
  )
}

export function CadastrosPage() {
  const computador = useIsDesktop()
  if (computador) return <CadastrosComputador />
  return (
    <main className="px-4 pt-4 pb-24">
      <h1 className="mb-3 text-[24px] font-semibold tracking-[-0.02em] text-ink">Cadastros</h1>
      <AvisoComputador titulo="Cadastros completos no computador">
        Serviços, fotos da vitrine, réguas e equipe são editados na tela grande.
      </AvisoComputador>
    </main>
  )
}
