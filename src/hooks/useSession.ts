'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { requestJson, HttpError } from '@/features/shared/http/request-json'
import { clearSessionCommands } from '@/features/shared/commands/session-command-storage'
import type { CommandScope } from '@/features/shared/commands/command-intent'
import { decodeSessionUser, sessionScope } from '@/features/shared/session/session-user'
import type { SessionUser } from '@/features/shared/session/session-user'

export function useSession() {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<HttpError | null>(null)
  const lastScope = useRef<CommandScope | null>(null)
  const requestId = useRef(0)
  const controller = useRef<AbortController | null>(null)

  const reload = useCallback(async () => {
    const id = ++requestId.current
    controller.current?.abort()
    const abort = new AbortController()
    controller.current = abort
    setLoading(true)
    setUser(null)
    setError(null)
    try {
      const next = await requestJson('/api/auth/me', decodeSessionUser, { signal: abort.signal, cache: 'no-store' })
      if (id !== requestId.current) return
      const scope = sessionScope(next)
      const old = lastScope.current
      if (old && (old.salonId !== scope.salonId || old.userId !== scope.userId)) clearSessionCommands(old)
      lastScope.current = scope
      setUser(next)
    } catch (failure) {
      if (id !== requestId.current || abort.signal.aborted) return
      const safe = failure instanceof HttpError ? failure : new HttpError('invalid-response')
      if ((safe.kind === 'unauthenticated' || safe.kind === 'forbidden') && lastScope.current) {
        try { clearSessionCommands(lastScope.current) } catch { /* Keep identity inaccessible even when browser storage is unavailable. */ }
        lastScope.current = null
      }
      setUser(null)
      setError(safe)
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void reload() })
    return () => { active = false; requestId.current++; controller.current?.abort() }
  }, [reload])

  const scope = useMemo(() => user ? sessionScope(user) : null, [user])
  return { user, scope, loading, error, reload, userName: user?.nome ?? '' }
}
