import { useProjectCopy as useConsentCopy } from '../../i18n/project-copy-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { McpAuthorWindow } from '../../lib/storyforge-mcp/author-window'
import { McpContext, type McpAuthorizationRequest, type McpSettingsContext } from '../../lib/storyforge-mcp/connection-context'

const Controller = lazy(() => import('./StoryForgeMcp'))
const idleDisconnect = () => {}

export default function StoryForgeRemoteMcpHost({ children, accountOnly = false }: { children: ReactNode; accountOnly?: boolean }) {
  const consentCopy = useConsentCopy()
  const [started, setStarted] = useState(false)
  const [authorWindow, setAuthorWindow] = useState<McpAuthorWindow | null>(null)
  const [context, setContext] = useState<McpSettingsContext | null>(null)
  const pending = useRef<McpAuthorizationRequest>(undefined)
  useEffect(() => {
    if (accountOnly) return
    const actor = new McpAuthorWindow()
    let mounted = true
    void actor.start().then(() => { if (mounted) setAuthorWindow(actor) })
    return () => {
      mounted = false
      actor.close()
    }
  }, [accountOnly])
  const open = useCallback(async (...request: McpAuthorizationRequest) => {
    const [, , , , pairing] = request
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
    {accountOnly || authorWindow ? children : <p role="status" className="p-5 text-sm">
      {consentCopy.text('/source_bb4d0d9bf3baca18fb211503')}
    </p>}
    {started && (accountOnly || authorWindow) && <Suspense fallback={null}>
      <Controller accountOnly={accountOnly} mountedAuthorWindow={authorWindow ?? undefined} publishRemoteContext={setContext} takeRemoteRequest={takeRemoteRequest} />
    </Suspense>}
  </McpContext.Provider>
}
