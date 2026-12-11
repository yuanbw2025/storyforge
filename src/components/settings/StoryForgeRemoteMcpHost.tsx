import { lazy, Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { McpContext, type McpAuthorizationRequest, type McpSettingsContext } from '../../lib/storyforge-mcp/connection-context'

const Controller = lazy(() => import('./StoryForgeMcp'))
const idleDisconnect = () => {}

export default function StoryForgeRemoteMcpHost({ children, accountOnly = false }: { children: ReactNode; accountOnly?: boolean }) {
  const [started, setStarted] = useState(false)
  const [context, setContext] = useState<McpSettingsContext | null>(null)
  const pending = useRef<McpAuthorizationRequest>(undefined)
  const open = useCallback(async (...request: McpAuthorizationRequest) => {
    const [, , pairing] = request
    if (pending.current || !pairing) return
    pending.current = request
    setStarted(true)
  }, [])
  const takeRemoteRequest = useCallback(() => {
    const request = pending.current
    pending.current = undefined
    return request
  }, [])
  const awaitingController = useMemo<McpSettingsContext>(() => ({
    connection: null, notice: '', busy: started, remote: true, open, disconnect: idleDisconnect,
  }), [started, open])
  return <McpContext.Provider value={context ?? awaitingController}>
    {children}
    {started && <Suspense fallback={null}>
      <Controller accountOnly={accountOnly} publishRemoteContext={setContext} takeRemoteRequest={takeRemoteRequest} />
    </Suspense>}
  </McpContext.Provider>
}
