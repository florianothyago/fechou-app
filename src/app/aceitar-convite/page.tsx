'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'

import { SkeletonRows } from '@/components/v3'
import { ConviteAceite } from '@/features/onboarding/convite-aceite'

function ConviteDaUrl() {
  const token = useSearchParams().get('token') ?? ''
  return <ConviteAceite token={token} />
}

export default function AceitarConvitePage() {
  return (
    <Suspense fallback={<div className="mx-auto mt-16 max-w-md px-4"><SkeletonRows rows={3} /></div>}>
      <ConviteDaUrl />
    </Suspense>
  )
}
