'use client'

import { Suspense } from 'react'
import { useParams, useSearchParams } from 'next/navigation'

import { SkeletonRows } from '@/components/v3'
import { ReservaPublica } from '@/features/reserva/reserva-publica'

function ReservaDaUrl() {
  const slug = String(useParams().slug ?? '')
  const query = useSearchParams()
  return <ReservaPublica slug={slug} profissionalDoLink={query.get('profissional')} marcarDeNovo={query.get('de-novo')} />
}

export default function AgendarPublicoPage() {
  return (
    <Suspense fallback={<div className="mx-auto mt-16 max-w-md px-4"><SkeletonRows rows={4} /></div>}>
      <ReservaDaUrl />
    </Suspense>
  )
}
