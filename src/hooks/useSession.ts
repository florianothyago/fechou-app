'use client'

import { useEffect, useState } from 'react'

interface SessionUser {
  nome: string
  email: string
  salonNome: string
  slug: string
}

export function useSession() {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/auth/me')
      .then(r => r.json())
      .then(data => {
        if (data.nome) {
          setUser({
            nome: data.nome,
            email: data.email,
            salonNome: data.salao?.nome ?? '',
            slug: data.salao?.slug ?? '',
          })
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return { user, loading, userName: user?.nome ?? '' }
}