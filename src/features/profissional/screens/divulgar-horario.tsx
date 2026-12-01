'use client'

import { Share2Icon } from 'lucide-react'
import { toast } from 'sonner'

import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import { usePerfil } from '../hooks/use-perfil'
import { compartilharLinkPessoal, linkPessoal } from '../components/link-pessoal'

/**
 * "Divulgar horário livre": compartilha o link pessoal de reserva. O link é lido antes do toque porque o
 * navegador só abre o compartilhar em resposta direta a ele.
 */
export function DivulgarHorario({ className }: { className?: string }) {
  const perfil = usePerfil()
  const divulgar = () => {
    if (perfil.data) {
      void compartilharLinkPessoal(linkPessoal(window.location.origin, perfil.data.linkPessoal))
      return
    }
    toast.error('Não foi possível pegar o seu link agora. Toque de novo em instantes.')
    void perfil.refetch()
  }
  return (
    <button type="button" onClick={divulgar} disabled={perfil.isPending} aria-busy={perfil.isFetching} className={cn(className, 'disabled:opacity-60', focusRing)}>
      <span className="grid size-[34px] place-items-center rounded-chip bg-tile-2 text-ink-2">
        <Share2Icon className="size-[17px]" aria-hidden="true" />
      </span>
      <b className="text-body-sm font-semibold leading-tight text-ink">
        Divulgar
        <br />
        horário livre
      </b>
    </button>
  )
}
