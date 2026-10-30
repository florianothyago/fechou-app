'use client'

import { Suspense } from 'react'
import { useParams, useSearchParams } from 'next/navigation'

import { SkeletonRows } from '@/components/v3'
import { lerLinkDaReserva } from '@/features/reserva/clients/minha-reserva-client'
import { MinhaReserva } from '@/features/reserva/minha-reserva'

function ReservaDoLink() {
  const params = useParams<{ slug: string; id: string }>()
  const token = useSearchParams().get('token')
  return <MinhaReserva slug={String(params.slug ?? '')} link={lerLinkDaReserva(decodeURIComponent(String(params.id ?? '')), token)} />
}

export default function MinhaReservaPage() {
  return (
    <Suspense fallback={<div className="mx-auto mt-16 max-w-md px-4"><SkeletonRows rows={4} /></div>}>
      <ReservaDoLink />
    </Suspense>
  )
}
