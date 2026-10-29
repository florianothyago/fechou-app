import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { KitDemo } from './kit-demo'

export const metadata: Metadata = {
  title: 'Kit visual v3 (desenvolvimento)',
  robots: { index: false, follow: false },
}

// Página interna: só existe em desenvolvimento e testes. Em produção responde 404.
export default function DevKitPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <KitDemo />
}
