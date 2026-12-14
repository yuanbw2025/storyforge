import { useProjectCopy as useSfAttributeCopy } from '../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { classifyTextOpenWorldPlayerIssueV1, textOpenWorldUnsupportedRuntimeIssueV1 } from '../../lib/open-world/player-resilience'
import type { Project, WorkspaceScope } from '../../lib/types'
import { useTextOpenWorldPlayerStore, type TextOpenWorldPlayerState } from '../../stores/text-open-world-player'
import TextOpenWorldLauncher from './TextOpenWorldLauncher'
import TextOpenWorldPlayerErrorBoundary from './TextOpenWorldPlayerErrorBoundary'
import TextOpenWorldPlayerStateNotice from './TextOpenWorldPlayerStateNotice'
import TextOpenWorldVNextPlayer from './TextOpenWorldVNextPlayer'

const TextOpenWorldLegacyCompatibilityPlayer = lazy(() => import('./TextOpenWorldLegacyCompatibilityPlayer'))

function ownsSelection(state: TextOpenWorldPlayerState, scope: WorkspaceScope, worldGroupId: number | null): boolean {
  if (state.scope?.projectId !== scope.projectId || state.scope.worldId !== scope.worldId
    || state.scope.workId !== scope.workId || state.worldGroupId !== worldGroupId) return false
  if (state.selectedSessionId == null) return state.selectedSession == null
  const session = state.selectedSession
  return session?.id === state.selectedSessionId && session.projectId === scope.projectId
    && session.worldId === scope.worldId && session.workId === scope.workId
    && (session.worldGroupId ?? null) === worldGroupId && state.selectedManifest != null
}

export default function TextOpenWorldPlayer(props: {
  project: Project
  scope: WorkspaceScope
  worldGroupId: number | null
  initialSessionId?: number | null
  onSessionSelected?(sessionId: number | null): void
}) {
  const sfAttributeCopy = useSfAttributeCopy()

  const store = useTextOpenWorldPlayerStore()
  const onSessionSelected = props.onSessionSelected
  const requestKey = `${props.scope.projectId}:${props.scope.worldId}:${props.scope.workId}:${props.worldGroupId}:${props.initialSessionId ?? null}`
  const [loadedRequest, setLoadedRequest] = useState<string | null>(null)
  const reportedSelection = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    const current = useTextOpenWorldPlayerStore.getState()
    // A settled in-player selection updates the URL without loading it again.
    if (reportedSelection.current === requestKey && !current.loading && !current.error
      && ownsSelection(current, props.scope, props.worldGroupId)
      && current.selectedSessionId === (props.initialSessionId ?? null)) {
      setLoadedRequest(requestKey)
    } else {
      setLoadedRequest(null)
      void current.load(props.scope, props.worldGroupId, props.initialSessionId).then(() => {
        if (active) setLoadedRequest(requestKey)
      })
    }
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    props.scope.projectId,
    props.scope.worldId,
    props.scope.workId,
    props.worldGroupId,
    props.initialSessionId,
    requestKey,
  ])

  useEffect(() => {
    if (loadedRequest !== requestKey || store.loading || store.busy || store.error
      || !ownsSelection(store, props.scope, props.worldGroupId)
      || store.selectedSessionId === (props.initialSessionId ?? null)
      || !onSessionSelected) return
    reportedSelection.current = `${props.scope.projectId}:${props.scope.worldId}:${props.scope.workId}:${props.worldGroupId}:${store.selectedSessionId}`
    onSessionSelected(store.selectedSessionId)
  }, [loadedRequest, requestKey, store, props.scope, props.worldGroupId, props.initialSessionId, onSessionSelected])

  if ((store.selectedSession != null || props.initialSessionId != null)
    && (store.loading || loadedRequest !== requestKey || !ownsSelection(store, props.scope, props.worldGroupId))) {
    return <div
      className="avg-title-screen open-world-launcher open-world-player-boundary"
      data-testid="text-open-world-runtime-loading"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <main className="avg-title-content open-world-launcher-content">
        <Loader2 className="animate-spin" aria-hidden="true" />
        <h2><SfProjectMessage id="/source_05b4e9b72d31099eefceb130" /></h2>
        <p><SfProjectMessage id="/source_57705afa066f935f7533c4f4" /></p>
      </main>
    </div>
  }
  if (!store.selectedSession) {
    return <TextOpenWorldLauncher scope={props.scope} worldGroupId={props.worldGroupId} />
  }
  if (store.runtimeState.textOpenWorld && store.selectedManifest?.textOpenWorldVNext) {
    if (store.selectedManifest.textOpenWorldVNext.sourceManifest.kind === 'novel-source-pin') {
      const issue = store.issue ?? classifyTextOpenWorldPlayerIssueV1({ error: store.error, surface: 'runtime-load' })
      return <div className="open-world-launcher p-5" data-testid="text-open-world-legacy-novel-readonly">
        <main className="mx-auto max-w-5xl space-y-4 rounded-xl border border-border bg-bg-elevated p-5">
          <h2 className="text-lg font-semibold"><SfProjectMessage id="/source_ad81fd2402b00721ccafa47c" /></h2>
          <p className="text-sm leading-6"><SfProjectMessage id="/source_68e59fa5ed5c59b0879983da" /></p>
          <p className="text-xs text-text-muted"><SfProjectMessage id="/source_1428ffd196c5ca854240473b" params={{p0: (store.selectedSession.title), p1: (store.runtimeState.lastSequence), p2: (store.checkpoints.length)}} /></p>
          <div className="flex gap-3"><button type="button" onClick={() => void store.select(store.selectedSessionId)} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_45c3b22d7b01d31bb146eadb" /></button><button type="button" onClick={() => void store.select(null)} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_596a53ed74d56c17902b752a" /></button></div>
          <details open><summary className="cursor-pointer text-sm"><SfProjectMessage id="/source_c584f40bd18fd3bd86ac5c92" /></summary><pre className="mt-3 max-h-[60vh] overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(store.events, null, 2)}</pre></details>
          <details><summary className="cursor-pointer text-sm"><SfProjectMessage id="/source_3794e791ce1c75b6e8298804" /></summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(store.checkpoints, null, 2)}</pre></details>
          {store.error && issue && <TextOpenWorldPlayerStateNotice issue={issue} compact />}
        </main>
      </div>
    }
    return <TextOpenWorldPlayerErrorBoundary
      resetKey={`${store.selectedSession.id}:vnext:${store.runtimeState.lastSequence}`}
      onRecover={() => void store.select(store.selectedSessionId)}
      onExit={() => void store.select(null)}
    ><TextOpenWorldVNextPlayer /></TextOpenWorldPlayerErrorBoundary>
  }
  if (store.selectedSessionSource === 'release'
    && store.runtimeState.openWorld
    && store.selectedManifest?.openWorld) {
    return <TextOpenWorldPlayerErrorBoundary
      resetKey={`${store.selectedSession.id}:legacy:${store.runtimeState.lastSequence}`}
      onRecover={() => void store.select(store.selectedSessionId)}
      onExit={() => void store.select(null)}
    ><Suspense fallback={<p role="status"><SfProjectMessage id="/source_64c5d059e6df3c02d91c522a" /></p>}>
      <TextOpenWorldLegacyCompatibilityPlayer />
    </Suspense></TextOpenWorldPlayerErrorBoundary>
  }
  return <div
    className="avg-title-screen open-world-launcher open-world-player-boundary"
    data-testid="text-open-world-runtime-blocking"
  >
    <main className="avg-title-content open-world-launcher-content">
      <TextOpenWorldPlayerStateNotice
        issue={textOpenWorldUnsupportedRuntimeIssueV1()}
        primaryLabel={sfAttributeCopy.text("/source_4a45b41924e2a903c783b7bd")}
        onPrimary={() => void store.select(store.selectedSessionId)}
        secondaryLabel={sfAttributeCopy.text("/source_596a53ed74d56c17902b752a")}
        onSecondary={() => void store.select(null)}
      />
    </main>
  </div>
}
