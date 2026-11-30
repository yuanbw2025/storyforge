import { useTranslation } from '../../i18n'
import { nodeWorkspaceTranslator, type NodeWorkspaceFailure } from '../../i18n/node-workspace'
import NodeWorkspaceFailureView from './NodeWorkspaceFailureView'
import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import ReviewPanel from '../editor/ReviewPanel'
import type { AuthoringInputEnvelope, AuthoringNodeInstance } from '../../lib/node-authoring/contracts'
import { resolveQualityAuthoringChapterV1, qualityAuthoringGenerationOverridesV1, qualityAuthoringRequestV1, qualityAuthoringModeV1 } from '../../lib/node-authoring/quality-execution'
import { requestedAIConfig } from '../../lib/node-authoring/executor'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useReviewResultStore } from '../../stores/review-result'
import { htmlToPlainText } from '../../lib/utils/html'

export default function QualityNodeActions({ projectId, worldGroupId, node, inputs = [], ready }: { projectId: number; worldGroupId: number | null; node: AuthoringNodeInstance; inputs?: AuthoringInputEnvelope[]; ready: boolean }) {
  const { lang } = useTranslation(), nw = nodeWorkspaceTranslator(lang)
  const [target, setTarget] = useState<Awaited<ReturnType<typeof resolveQualityAuthoringChapterV1>> | null>(null)
  const [error, setError] = useState<NodeWorkspaceFailure | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    setTarget(null); setOpen(false); setError(null)
    const subscription = liveQuery(() => resolveQualityAuthoringChapterV1({ projectId, worldGroupId, node })).subscribe({ next: value => { setTarget(value); setError(null) }, error: cause => setError({ key: 'errorChapterRead', cause }) })
    return () => subscription.unsubscribe()
  }, [projectId, worldGroupId, node])
  return <section className="mt-4 space-y-2 rounded border border-border p-3">
    <p className="text-xs text-text-muted">{nw('qualityHint')}</p>
    <NodeWorkspaceFailureView failure={error} />
    {!ready && <p className="text-xs text-text-muted">{nw('qualityRunFirst')}</p>}
    <button disabled={!target || !ready} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-50" onClick={() => {
      if (!target?.chapter.id) return
      const mode = qualityAuthoringModeV1(node.config.mode)
      useReviewResultStore.getState().setActiveTab(target.chapter.id, mode === 'style' ? 'antiAI' : mode === 'readability' ? 'readability' : 'review')
      setOpen(true)
    }}>{nw('openQuality')}</button>
    {open && target?.chapter.id && <div className="fixed inset-0 z-50 bg-black/20" data-testid="node-quality-panel"><ReviewPanel projectId={projectId} chapterId={target.chapter.id} outlineNodeId={target.chapter.outlineNodeId} worldGroupId={worldGroupId} chapterTitle={target.chapter.title} chapterContent={htmlToPlainText(target.chapter.content)} worldContext="" characterContext="" prevChapterSummary="" nextChapterSummary="" foreshadowContext="" stateContext="" onClose={() => setOpen(false)} onBeforeConsistencyRun={() => flushPendingEditsV1().then(() => undefined)} qualityConfigOverride={requestedAIConfig(node, inputs)} qualityGenerationOverrides={qualityAuthoringGenerationOverridesV1(node, inputs)} qualityAuthorRequest={qualityAuthoringRequestV1(node, inputs)} /></div>}
  </section>
}
