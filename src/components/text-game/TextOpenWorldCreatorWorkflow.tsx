import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyText } from '../../i18n/project-copy-value'
import { useProjectMessageState } from '../../i18n/project-message-state'
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  recoverLatestTextOpenWorldCreatorBriefSessionV1,
  recoverTextOpenWorldCreatorBriefSessionByIdentityV1,
  type TextOpenWorldCreatorBriefResumeTargetV1,
  type TextOpenWorldCreatorBriefSessionV1,
} from '../../lib/open-world/creator-brief'
import type {
  ProductProductionHandoffV1,
  TextOpenWorldCreatorProductionPreflightConfirmationV1,
  TextOpenWorldCreatorProductionPreflightV1,
  TextOpenWorldCreatorSourceSelectionV1,
  WorkspaceScope,
} from '../../lib/types'
import {
  TextOpenWorldCreatorStudio,
  type CreatorSourceKindV1,
} from './TextOpenWorldCreatorStudio'
import { TextOpenWorldCreatorBriefStudio } from './TextOpenWorldCreatorBriefStudio'
import { TextOpenWorldCreatorProductionReadiness } from './TextOpenWorldCreatorProductionReadiness'
import { TextOpenWorldCreatorProductionStart } from './TextOpenWorldCreatorProductionStart'
import ProductProductionStudio from '../product/ProductProductionStudio'

export interface TextOpenWorldCreatorWorkflowProps {
  worldScope?: WorkspaceScope | null
  novelScope?: WorkspaceScope | null
  worldGroupId?: number | null
  initialSource?: ProductProductionHandoffV1 | null
  initialSourceKind?: CreatorSourceKindV1
  initialView?: 'brief' | 'readiness'
  initialResumeTarget?: TextOpenWorldCreatorBriefResumeTargetV1 | null
  onOpenSettings?: (target: TextOpenWorldCreatorBriefResumeTargetV1) => void
  onPreviewStarted?: (scope: WorkspaceScope, sessionId: number) => void
  onPublished?: (scope: WorkspaceScope) => void
}

type WorkflowViewV1 = 'recovering' | 'source' | 'brief' | 'readiness' | 'plan' | 'production'

const OPEN_WORLD_PRODUCT = ['text-open-world'] as const

function sameScope(left: WorkspaceScope, right: WorkspaceScope): boolean {
  return left.projectId === right.projectId
    && left.worldId === right.worldId
    && left.workId === right.workId
}

function matchesExplicitHandoff(
  session: TextOpenWorldCreatorBriefSessionV1,
  handoff: ProductProductionHandoffV1 | null | undefined,
  worldScope: WorkspaceScope | null | undefined,
): boolean {
  if (!handoff) return true
  return session.sourceBinding.kind === 'world-release'
    && session.production.creatorSourceWorldReleaseId === handoff.worldReleaseId
    && session.production.creatorSourceVersionHash === handoff.worldContentHash
    && (!worldScope || sameScope(session.scope, worldScope))
}

function selectionIdentity(selection: TextOpenWorldCreatorSourceSelectionV1): string {
  return selection.sourceKind === 'world-release'
    ? `world:${selection.localReleaseRecordId}:${selection.expectedReleaseHash}`
    : `novel:${selection.preview.sourceVersionHash}:${selection.preview.sourceBoundaryHash}`
}

export function TextOpenWorldCreatorWorkflow(props: TextOpenWorldCreatorWorkflowProps) {
  const sfProjectCopy = useSfProjectCopy()

  const worldProjectId = props.worldScope?.projectId ?? null
  const worldId = props.worldScope?.worldId ?? null
  const worldWorkId = props.worldScope?.workId ?? null
  const novelProjectId = props.novelScope?.projectId ?? null
  const novelWorldId = props.novelScope?.worldId ?? null
  const novelWorkId = props.novelScope?.workId ?? null
  const handoffReleaseId = props.initialSource?.worldReleaseId ?? null
  const handoffHash = props.initialSource?.worldContentHash ?? null
  const worldScope = useMemo<WorkspaceScope | null>(() => (
    worldProjectId == null || worldId == null || worldWorkId == null
      ? null
      : { projectId: worldProjectId, worldId, workId: worldWorkId }
  ), [worldId, worldProjectId, worldWorkId])
  const novelScope = useMemo<WorkspaceScope | null>(() => (
    novelProjectId == null || novelWorldId == null || novelWorkId == null
      ? null
      : { projectId: novelProjectId, worldId: novelWorldId, workId: novelWorkId }
  ), [novelProjectId, novelWorldId, novelWorkId])
  const explicitHandoff = useMemo<ProductProductionHandoffV1 | null>(() => (
    handoffReleaseId == null || !handoffHash
      ? null
      : {
          schema: 'storyforge.product-production-handoff',
          version: 1,
          productType: 'text-open-world',
          worldReleaseId: handoffReleaseId,
          worldContentHash: handoffHash,
        }
  ), [handoffHash, handoffReleaseId])
  const [view, setView] = useState<WorkflowViewV1>('recovering')
  const [selection, setSelection] = useState<TextOpenWorldCreatorSourceSelectionV1 | null>(null)
  const [session, setSession] = useState<TextOpenWorldCreatorBriefSessionV1 | null>(null)
  const [readinessResult, setReadinessResult] = useState<{
    preflight: TextOpenWorldCreatorProductionPreflightV1
    confirmation: TextOpenWorldCreatorProductionPreflightConfirmationV1
  } | null>(null)
  const [recoveryNotice, setRecoveryNotice] = useProjectMessageState('')
  const generation = useRef(0)

  useEffect(() => {
    const current = ++generation.current
    const scopes = [worldScope, novelScope].filter((scope): scope is WorkspaceScope => scope != null)
    setView('recovering')
    setSelection(null)
    setSession(null)
    setReadinessResult(null)
    setRecoveryNotice('')
    if (scopes.length === 0) {
      setView('source')
      return
    }
    const recovery = props.initialResumeTarget
      ? recoverTextOpenWorldCreatorBriefSessionByIdentityV1(scopes, props.initialResumeTarget)
      : recoverLatestTextOpenWorldCreatorBriefSessionV1(scopes)
    void recovery.then(recovered => {
      if (generation.current !== current) return
      if (recovered && matchesExplicitHandoff(recovered, explicitHandoff, worldScope)) {
        setSession(recovered)
        setSelection(recovered.selection)
        setView(recovered.production.currentBuildNumber != null && recovered.production.status !== 'brief-ready'
          ? 'production'
          : props.initialView === 'readiness' && recovered.confirmedBrief ? 'readiness' : 'brief')
        return
      }
      setView('source')
    }).catch(() => {
      if (generation.current !== current) return
      setRecoveryNotice(new ProjectCopyText('/source_05e377f54473848cff2d1fff', '未能恢复上次会谈，请重新核验来源；已有数据不会因此被覆盖。'))
      setView('source')
    })
    return () => { generation.current += 1 }
  }, [explicitHandoff, novelScope, props.initialResumeTarget, props.initialSourceKind, props.initialView, setRecoveryNotice, worldScope])

  const continueToBrief = (next: TextOpenWorldCreatorSourceSelectionV1) => {
    generation.current += 1
    setRecoveryNotice('')
    setSession(null)
    setReadinessResult(null)
    setSelection(next)
    setView('brief')
  }

  const returnToSource = () => {
    generation.current += 1
    setSession(null)
    setReadinessResult(null)
    setSelection(null)
    setRecoveryNotice(new ProjectCopyText('/source_2432496ae4635ff461e0b695', '已保留会谈草稿；重新选择来源后会建立对应的独立会谈。'))
    setView('source')
  }

  if (view === 'recovering') {
    return <main className="mx-auto w-full max-w-6xl p-5" data-testid="text-open-world-creator-workflow-recovering">
      <section className="rounded-xl border border-border bg-bg-elevated p-6 text-sm text-text-muted" role="status">
        <SfProjectMessage id="/source_823a8ba0c3956f93fe5aec9c" /></section>
    </main>
  }

  if (session?.sourceBinding.kind === 'novel' && view !== 'production') {
    return <TextOpenWorldCreatorBriefStudio key={session.sourceBindingHash}
      initialSession={session} readOnly onBack={returnToSource} />
  }

  if (view === 'brief' && (session || selection)) {
    const key = session?.sourceBindingHash ?? selectionIdentity(selection!)
    return <TextOpenWorldCreatorBriefStudio
      key={key}
      selection={selection}
      initialSession={session}
      onBack={returnToSource}
      onConfirmed={setSession}
      onContinue={next => {
        setSession(next)
        setView('readiness')
      }}
    />
  }

  if (view === 'readiness' && session?.confirmedBrief) {
    return <TextOpenWorldCreatorProductionReadiness
      session={session}
      onBack={() => setView('brief')}
      onOpenSettings={props.onOpenSettings
        ? () => props.onOpenSettings?.({
            conversationId: session.conversation.id,
            productInstanceKey: session.productInstanceKey,
            sourceBindingHash: session.sourceBindingHash,
            sourceBinding: structuredClone(session.sourceBinding),
          })
        : undefined}
      onConfirmed={(confirmation, preflight) => {
        setReadinessResult({ preflight, confirmation })
        setView('plan')
      }}
    />
  }

  if (view === 'plan' && session?.confirmedBrief && readinessResult) {
    return <TextOpenWorldCreatorProductionStart
      session={session}
      preflight={readinessResult.preflight}
      confirmation={readinessResult.confirmation}
      onBack={() => setView('readiness')}
      onStarted={() => setView('production')}
    />
  }

  if (view === 'production' && session?.production.id) {
    return <>
      {session.sourceBinding.kind === 'novel' && <nav className="mx-auto max-w-6xl px-5 pt-4" aria-label={sfProjectCopy.text("/source_d5c72363518539fce9d29241")}>
        <button type="button" onClick={returnToSource} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_06d3dba3b84884ef2fa82e64" /></button>
      </nav>}
      <ProductProductionStudio
      scope={session.scope}
      worldGroupId={props.worldGroupId}
      allowedProducts={OPEN_WORLD_PRODUCT}
      initialProduct="text-open-world"
      initialProductionId={session.production.id}
      productionOnly
      onPreviewStarted={(_, sessionId) => props.onPreviewStarted?.(session.scope, sessionId)}
      onPublished={() => props.onPublished?.(session.scope)}
      onReviseCreatorBrief={async productionId => {
        const recovered = await recoverTextOpenWorldCreatorBriefSessionByIdentityV1([session.scope], {
          conversationId: session.conversation.id,
          productInstanceKey: session.productInstanceKey,
          sourceBindingHash: session.sourceBindingHash,
          sourceBinding: session.sourceBinding,
        })
        if (!recovered || recovered.production.id !== productionId || recovered.production.status !== 'stopped') {
          throw new SfProjectCopyError("/source_3d990b1bb1ce88060fccf08b", '当前制作状态已变化，请刷新后重试。')
        }
        setSession(recovered)
        setReadinessResult(null)
        setView('brief')
      }}
      />
    </>
  }

  return <>
    {recoveryNotice && <p
      className="mx-5 mt-4 rounded border border-warning/30 bg-warning/5 px-4 py-3 text-xs leading-5 text-text-muted"
      data-testid="text-open-world-creator-recovery-notice"
      role="status"
    >{recoveryNotice}</p>}
    <TextOpenWorldCreatorStudio
      worldScope={worldScope}
      novelScope={novelScope}
      worldGroupId={props.worldGroupId}
      initialSource={explicitHandoff}
      initialSourceKind={props.initialSourceKind}
      onContinue={continueToBrief}
    />
  </>
}

export default TextOpenWorldCreatorWorkflow
