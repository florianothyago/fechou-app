'use client'

import * as React from 'react'
import { CalendarIcon, CheckIcon, ChevronLeftIcon, EyeIcon, HandIcon, ScissorsIcon, SparklesIcon, UserIcon, type LucideIcon } from 'lucide-react'

import { Money } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { ServicoVitrine } from '../api/reserva-client'
import { duracao, gradienteDe, linkMaps, linkWaze } from '../model/model'

const normalizarChave = (cat: string) =>
  cat
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

const ICONE: Record<string, LucideIcon> = {
  unhas: SparklesIcon,
  cabelo: ScissorsIcon,
  cilios: EyeIcon,
  sobrancelha: EyeIcon,
  estetica: HandIcon,
  outro: HandIcon,
}

/** Foto do serviço ou, sem foto, o gradiente da categoria com o ícone (lab `photo()`). */
export function Capa({ categoria, foto, className, icone = 30 }: { categoria: string; foto?: string; className?: string; icone?: number }) {
  const chave = normalizarChave(categoria)
  const Icone = ICONE[chave] ?? HandIcon
  const [falhou, setFalhou] = React.useState(false)
  return (
    <span data-slot="capa" aria-hidden="true" className={cn('relative block flex-none overflow-hidden', className)} style={{ background: gradienteDe(chave) }}>
      <span className="absolute inset-0 grid place-items-center text-white/85">
        <Icone strokeWidth={1.6} style={{ width: icone, height: icone }} />
      </span>
      {foto && !falhou ? (
        // URL pública do armazenamento de fotos; `next/image` exigiria domínio configurado (D-06 aberta).
        <img src={foto} alt="" loading="lazy" onError={() => setFalhou(true)} className="absolute inset-0 z-[1] size-full object-cover" />
      ) : null}
    </span>
  )
}

export const botaoCoral = cn(
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-action-coral px-5 text-[16px] font-semibold text-white shadow-[0_14px_28px_-12px_rgba(242,132,130,.9)] transition-transform active:scale-[.98] disabled:opacity-50 motion-reduce:transition-none',
  focusRing,
)
export const botaoSuave = cn('inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-ink/6 px-5 text-[16px] font-semibold text-ink', focusRing)
export const botaoRoxo = cn(
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-action px-5 text-title-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(144,122,214,.9)] disabled:opacity-60',
  focusRing,
)
export const chip = cn(
  'inline-flex min-h-9 items-center rounded-full bg-tile/90 px-3.5 text-body-sm font-medium text-ink-2 shadow-soft ring-1 ring-inset ring-ink/6 aria-pressed:font-semibold aria-pressed:text-purple-ink aria-pressed:ring-2 aria-pressed:ring-purple aria-checked:font-semibold aria-checked:text-purple-ink aria-checked:ring-2 aria-checked:ring-purple',
  focusRing,
)
export const campo =
  'h-[50px] w-full rounded-[16px] border-0 bg-white/70 px-4 text-title-sm text-ink shadow-[inset_0_0_0_.5px_var(--hair),0_1px_2px_rgba(0,0,0,.03)] outline-none placeholder:text-ink-3 focus:shadow-[inset_0_0_0_2px_var(--purple)] aria-invalid:shadow-[inset_0_0_0_2px_var(--red)]'

/** Moldura do celular do lab: conteúdo rolável e rodapé de vidro fixo embaixo (`.foot3`). */
export function Tela({ children, rodape }: { children: React.ReactNode; rodape?: React.ReactNode }) {
  return (
    <div data-slot="reserva" className="relative z-1 mx-auto flex min-h-dvh w-full max-w-[430px] flex-col">
      <main className="flex-1 px-[18px] pt-5 pb-8">{children}</main>
      {rodape ? (
        <div className="sticky bottom-0 z-40 px-2.5 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="glass flex items-center gap-3 rounded-[30px] py-3.5 pr-3.5 pl-[18px] shadow-[inset_0_.5px_0_rgba(255,255,255,.95),0_12px_34px_rgba(60,40,120,.18)]">{rodape}</div>
        </div>
      ) : null}
    </div>
  )
}

/** Barra de passo do lab (`Top`): voltar, progresso em 3 e "N de 3", com o título grande embaixo. */
export function Passo({ n, titulo, subtitulo, onVoltar }: { n: 1 | 2 | 3; titulo: string; subtitulo: string; onVoltar: () => void }) {
  return (
    <header>
      <div className="mb-3.5 flex items-center gap-2.5">
        <button
          type="button"
          aria-label="Voltar"
          onClick={onVoltar}
          className={cn('glass grid size-[42px] flex-none place-items-center rounded-full text-ink-2', focusRing)}
        >
          <ChevronLeftIcon className="size-5" strokeWidth={2} aria-hidden="true" />
        </button>
        <div aria-hidden="true" className="flex flex-1 gap-1">
          {[1, 2, 3].map((i) => (
            <i key={i} className={cn('h-1 flex-1 rounded-full', i <= n ? 'bg-purple' : 'bg-ink/8')} />
          ))}
        </div>
        <span className="w-[42px] text-right text-meta text-ink-3">{n} de 3</span>
      </div>
      <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.025em] text-ink">{titulo}</h1>
      <p className="mt-0.5 text-body-sm text-ink-3">{subtitulo}</p>
    </header>
  )
}

function Linha({ icone, titulo, apoio, valor }: { icone: React.ReactNode; titulo: React.ReactNode; apoio?: React.ReactNode; valor?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-b border-hair py-3 last:border-b-0">
      {icone}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-button font-semibold text-ink">{titulo}</b>
        {apoio ? <span className="block truncate text-label text-ink-3">{apoio}</span> : null}
      </span>
      {valor}
    </li>
  )
}

const bolinha = 'grid size-9 flex-none place-items-center rounded-full bg-ink/6 text-ink-2'

export interface DadosDoResumo {
  servico: ServicoVitrine
  adicionais: string[]
  profissional: string
  profissionalApoio: string | null
  quando: string
  duracaoMin: number
  fusoTexto: string
  total: number
}

/** Resumo do lab (`Summary`): serviço, quem atende, quando e total pago no salão. */
export function Resumo({ d }: { d: DadosDoResumo }) {
  return (
    <ul data-slot="resumo" className="rounded-tile bg-tile/90 px-3.5 shadow-lift ring-1 ring-inset ring-ink/7">
      <Linha
        icone={<Capa categoria={d.servico.categoria} foto={d.servico.fotos[0]} className="size-[52px] rounded-[14px]" icone={20} />}
        titulo={d.servico.nome}
        apoio={d.adicionais.length ? `+ ${d.adicionais.join(', ')}` : duracao(d.servico.duracaoMin)}
      />
      <Linha
        icone={
          <span className={bolinha}>
            <UserIcon className="size-[17px]" strokeWidth={2} aria-hidden="true" />
          </span>
        }
        titulo={d.profissional}
        apoio={d.profissionalApoio}
      />
      <Linha
        icone={
          <span className={bolinha}>
            <CalendarIcon className="size-[17px]" strokeWidth={2} aria-hidden="true" />
          </span>
        }
        titulo={d.quando}
        apoio={`${duracao(d.duracaoMin)} · ${d.fusoTexto}`}
      />
      <Linha titulo="Total" apoio="pago no salão" icone={null} valor={<Money value={d.total} className="text-[16px] font-semibold tracking-normal" />} />
    </ul>
  )
}

/** "Como chegar" do lab: mapa ilustrado, endereço, orientação do salão e atalhos para Maps e Waze. */
export function ComoChegar({ endereco, orientacao }: { endereco: string; orientacao: string | null }) {
  const pilula = cn('inline-flex min-h-9 items-center rounded-full bg-ink/6 px-3.5 text-meta font-medium text-ink-2', focusRing)
  return (
    <section aria-label="Como chegar" className="mt-3 flex gap-3 rounded-tile bg-tile/90 p-3 shadow-lift ring-1 ring-inset ring-ink/7">
      <div aria-hidden="true" className="relative w-[88px] flex-none overflow-hidden rounded-[14px] bg-[linear-gradient(135deg,#E7EEE4_0_40%,#DDE6EF_40%_46%,#E7EEE4_46%_100%)]">
        <i className="absolute top-[46%] left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 -rotate-45 rounded-[50%_50%_50%_0] bg-coral shadow-[0_4px_10px_rgba(242,132,130,.5)]" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <b className="text-body-lg font-semibold text-ink">Como chegar</b>
        <span className="text-meta text-ink-3">{endereco}</span>
        {orientacao ? (
          <span className="flex items-start gap-1 text-meta text-ink-3">
            <CheckIcon className="mt-0.5 size-3 flex-none" strokeWidth={2.2} aria-hidden="true" />
            {orientacao}
          </span>
        ) : null}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <a href={linkMaps(endereco)} target="_blank" rel="noreferrer" className={pilula}>
            Abrir no Maps
          </a>
          <a href={linkWaze(endereco)} target="_blank" rel="noreferrer" className={pilula}>
            Waze
          </a>
        </div>
      </div>
    </section>
  )
}

/** Marca de concluído do lab (`.done3 .mark3`). */
export function MarcaFeito() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto grid size-[92px] place-items-center rounded-full bg-linear-to-br from-[#8C73D6] to-[#EC9097] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.5),0_18px_40px_-10px_rgba(144,122,214,.7)] motion-safe:animate-in motion-safe:zoom-in-50"
    >
      <CheckIcon className="size-11" strokeWidth={2.6} />
    </div>
  )
}
