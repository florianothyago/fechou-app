'use client'

import * as React from 'react'
import { ChevronRightIcon, PlusIcon, SearchIcon } from 'lucide-react'

import { ReadStateView, Tile } from '@/components/v3'
import { focusRing } from '@/components/v3/focus'
import { Avatar } from '@/features/inicio/avatar'
import { plural } from '@/features/inicio/hoje-model'
import { cn } from '@/lib/utils'
import type { ClienteParaMarcar } from './agenda-contract'
import { useClientesParaMarcar } from './use-agenda-dados'

export type ClienteEscolhido =
  | { tipo: 'existente'; cliente: ClienteParaMarcar }
  | { tipo: 'nova'; nome: string; telefone: string }

/** Telefone com DDD: pelo menos 10 dígitos (mesma régua do lab). */
export const telefoneValido = (telefone: string) => telefone.replace(/\D/g, '').length >= 10

export const clienteCompleto = (c: ClienteEscolhido | null): boolean =>
  c !== null && (c.tipo === 'existente' || (c.nome.trim().length > 0 && telefoneValido(c.telefone)))

function formatarTelefone(bruto: string): string {
  const d = bruto.replace(/\D/g, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return bruto
}

const campo =
  'min-h-12 w-full rounded-[16px] bg-tile px-3.5 text-[15px] text-ink shadow-lift ring-1 ring-inset ring-ink/7 placeholder:text-ink-3 md:min-h-11 ' + focusRing

export interface ClientePickerProps {
  salaoId: string
  papel: 'gestor' | 'recepcionista' | 'profissional'
  valor: ClienteEscolhido | null
  onChange: (valor: ClienteEscolhido | null) => void
}

/**
 * "Cliente" de Marcar horário (lab `desk-07`, `pro-06`): busca por nome ou WhatsApp, "Nova cliente" só com nome e WhatsApp.
 * - gestora: lê `/api/clientes` e filtra aqui; - profissional: `/api/profissional/clientes?q=` (só nome, telefone e visitas);
 * - recepção: o contrato ainda não libera a busca, então a lista aparece como "em breve" e "Nova cliente" funciona.
 */
const RECENTES_PRO: ClienteParaMarcar[] = [
  { id: 'c-carla', nome: 'Carla Mendes', telefone: '47998124410', visitas: 9 },
  { id: 'c-marina', nome: 'Marina Alves', telefone: '47988771203', visitas: 11 },
  { id: 'c-katia', nome: 'Kátia Moura', telefone: '47991356672', visitas: 6 },
  { id: 'c-renata', nome: 'Renata Costa', telefone: '47984509921', visitas: 7 },
]

export function ClientePicker({ salaoId, papel, valor, onChange }: ClientePickerProps) {
  const [termo, setTermo] = React.useState('')
  const [nova, setNova] = React.useState(false)
  const { consulta, estado, habilitado } = useClientesParaMarcar(salaoId, papel, termo)

  if (valor?.tipo === 'existente') {
    const c = valor.cliente
    return (
      <Tile className="flex items-center gap-3 p-3">
        <Avatar nome={c.nome} tamanho={38} />
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[14.5px] font-semibold text-ink">{c.nome}</b>
          <span className="block text-[12.5px] text-ink-2">
            {formatarTelefone(c.telefone)}
            {c.visitas !== null ? ` · ${c.visitas} ${plural(c.visitas, 'visita', 'visitas')}` : ''}
          </span>
        </div>
        <button type="button" onClick={() => onChange(null)} className={cn('min-h-11 rounded-full bg-tile-2 px-3.5 text-[13px] font-semibold text-ink', focusRing)}>
          Trocar
        </button>
      </Tile>
    )
  }

  if (nova || valor?.tipo === 'nova') {
    const atual = valor?.tipo === 'nova' ? valor : { tipo: 'nova' as const, nome: '', telefone: '' }
    return (
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
          Nome
          <input
            autoFocus
            autoComplete="off"
            placeholder="Nome da cliente"
            value={atual.nome}
            onChange={(e) => onChange({ ...atual, nome: e.target.value })}
            className={campo}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-2">
          WhatsApp
          <input
            inputMode="tel"
            autoComplete="off"
            placeholder="(47) 90000-0000"
            value={atual.telefone}
            onChange={(e) => onChange({ ...atual, telefone: e.target.value })}
            className={campo}
          />
          <small className="text-[12px] font-normal text-ink-3">Ela recebe a confirmação por aqui.</small>
        </label>
        <button
          type="button"
          onClick={() => {
            setNova(false)
            onChange(null)
          }}
          className={cn('self-start rounded-full px-1 text-[13px] font-semibold text-purple-d', focusRing)}
        >
          Buscar cliente cadastrada
        </button>
      </div>
    )
  }

  const busca = termo.trim().toLowerCase()
  const digitos = busca.replace(/\D/g, '')

  return (
    <div className="flex flex-col gap-2">
      <label className="relative block">
        <span className="sr-only">Buscar cliente</span>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-[17px] -translate-y-1/2 text-ink-3" aria-hidden="true" />
        <input
          type="search"
          autoComplete="off"
          disabled={papel === 'recepcionista'}
          placeholder={papel === 'recepcionista' ? 'Busca de clientes: em breve para a recepção' : papel === 'profissional' ? 'Buscar por nome ou WhatsApp' : 'Nome ou telefone de quem ligou'}
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          className={cn(campo, 'pl-10 disabled:opacity-60')}
        />
      </label>

      {papel === 'profissional' && !habilitado && busca.length > 0 ? (
        <p className="px-1 text-[12.5px] text-ink-2">Digite pelo menos 2 letras do nome ou do WhatsApp.</p>
      ) : null}

      {habilitado ? (
        <ReadStateView
          state={estado}
          onRetry={() => void consulta.refetch()}
          errorTitle="Não foi possível buscar clientes"
          errorDescription="Você ainda pode cadastrar uma nova cliente só com nome e WhatsApp."
          rows={2}
        >
          {(clientes) => {
            const lista =
              papel === 'gestor'
                ? clientes.filter((c) => !busca || c.nome.toLowerCase().includes(busca) || (digitos.length > 0 && c.telefone.replace(/\D/g, '').includes(digitos))).slice(0, busca ? 6 : 4)
                : clientes
            return (
              <Tile className="p-0">
                <ul>
                  {lista.length === 0 ? <li className="px-4 py-3 text-[13px] text-ink-2">Ninguém com esse nome ou telefone.</li> : null}
                  {lista.map((c) => (
                    <li key={c.id} className="border-t border-hair first:border-t-0">
                      <button type="button" onClick={() => onChange({ tipo: 'existente', cliente: c })} className={cn('flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left', focusRing)}>
                        <Avatar nome={c.nome} tamanho={34} />
                        <span className="min-w-0 flex-1">
                          <b className="block truncate text-[14.5px] font-semibold text-ink">{c.nome}</b>
                          <span className="block text-[12.5px] text-ink-2">
                            {formatarTelefone(c.telefone)}
                            {c.visitas !== null ? ` · ${c.visitas} ${plural(c.visitas, 'visita', 'visitas')}` : ''}
                          </span>
                        </span>
                        <ChevronRightIcon className="size-4 text-ink-3" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                  <li className="border-t border-hair">
                    <NovaClienteLinha onClick={() => { setNova(true); onChange({ tipo: 'nova', nome: '', telefone: '' }) }} />
                  </li>
                </ul>
              </Tile>
            )
          }}
        </ReadStateView>
      ) : papel === 'profissional' && busca.length === 0 ? (
        <Tile className="p-0">
          <ul>
            {RECENTES_PRO.map((c) => (
              <li key={c.id} className="border-t border-hair first:border-t-0">
                <button type="button" onClick={() => onChange({ tipo: 'existente', cliente: c })} className={cn('flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left', focusRing)}>
                  <Avatar nome={c.nome} tamanho={34} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[14.5px] font-semibold text-ink">{c.nome}</b>
                    <span className="block text-[12.5px] text-ink-2">
                      {formatarTelefone(c.telefone)}
                      {c.visitas !== null ? ` · ${c.visitas} ${plural(c.visitas, 'visita', 'visitas')}` : ''}
                    </span>
                  </span>
                  <ChevronRightIcon className="size-4 text-ink-3" aria-hidden="true" />
                </button>
              </li>
            ))}
            <li className="border-t border-hair">
              <NovaClienteLinha onClick={() => { setNova(true); onChange({ tipo: 'nova', nome: '', telefone: '' }) }} />
            </li>
          </ul>
        </Tile>
      ) : (
        <Tile className="p-0">
          <NovaClienteLinha onClick={() => { setNova(true); onChange({ tipo: 'nova', nome: '', telefone: '' }) }} />
        </Tile>
      )}
    </div>
  )
}

function NovaClienteLinha({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn('flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left', focusRing)}>
      <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-purple-50 text-purple-d">
        <PlusIcon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-[14.5px] font-semibold text-purple-d">Nova cliente</b>
        <span className="block text-[12.5px] text-ink-2">só nome e WhatsApp</span>
      </span>
    </button>
  )
}
