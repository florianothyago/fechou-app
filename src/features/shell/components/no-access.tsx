'use client'

import Link from 'next/link'
import { LockKeyhole } from 'lucide-react'

import { focusRing } from '@/components/v3/focus'
import { cn } from '@/lib/utils'
import type { Role } from '@/lib/authz'
import { inicioDoPapel } from '../model/access'

/**
 * Tela "sem acesso" da moldura: aparece no lugar da página quando o papel recebido do servidor não pode vê-la
 * (URL aberta direto). A recusa de verdade é do proxy e do authz; esta tela só evita mostrar uma página que não é dele.
 */
export function SemAcesso({ papel }: { papel: Role }) {
  return (
    <main
      data-slot="shell-no-access"
      className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-2 px-6 py-16 text-center"
    >
      <span className="mb-2 grid size-12 place-items-center rounded-full border border-ink/14 text-ink-2" aria-hidden="true">
        <LockKeyhole className="size-5" />
      </span>
      <h1 className="text-title-lg font-semibold tracking-[-0.015em] text-ink">Sem acesso a esta tela</h1>
      <p className="max-w-[32ch] text-body text-ink-2">
        Seu perfil não inclui esta área. Se precisar dela, peça para quem administra o salão.
      </p>
      <Link
        href={inicioDoPapel(papel)}
        className={cn(
          'mt-3 inline-flex min-h-11 items-center rounded-full bg-action px-5 text-body-lg font-semibold text-white transition-transform active:scale-[.97] motion-reduce:transition-none',
          focusRing,
        )}
      >
        Voltar ao início
      </Link>
    </main>
  )
}
