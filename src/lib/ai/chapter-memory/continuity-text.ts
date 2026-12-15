import type { LangCode } from '../../../i18n/catalog'
import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../../i18n/registered-context-source'
import type { ChapterContinuityHandoff, ChapterPlanReconciliation, WorkspaceScope } from '../../types'
import type { PreparedContinuityContext } from './continuity-context'
import { formatHandoff } from './handoff-format'

interface ContinuityWorldLabelV1 { id: number | null; name?: string }
export interface ContinuityPresentationV1 {
  version: 1
  origin: Pick<WorkspaceScope, 'projectId' | 'worldId' | 'workId'> & { chapterId: number }
  predecessorWorld: ContinuityWorldLabelV1 | null
  currentWorld: ContinuityWorldLabelV1
  previousTail: string
  handoff: ChapterContinuityHandoff | null
  reconciliation: ChapterPlanReconciliation | null
  recentSummaries: Array<{ title: string; summary: string }>
}

/** Presentation data is collected only after the existing memory/current-plan
 * checks. Rendering never reads a new DB version or certifies source authority. */
export function formatContinuityPresentation(p: ContinuityPresentationV1, t: RegisteredContextTranslator = translateRegisteredContextSource) {
  const worldLabel = (world: ContinuityWorldLabelV1) => world.id == null ? t('continuityDefaultWorld') : world.name ?? t('continuityWorldId', { id: String(world.id) })
  let previousTailText = '', handoffText = '', planReconciliationText = ''
  if (p.predecessorWorld) {
    const previous = worldLabel(p.predecessorWorld), current = worldLabel(p.currentWorld)
    const world = p.predecessorWorld.id !== p.currentWorld.id ? t('continuityTransition', { previous, current }) : previous
    if (p.previousTail) previousTailText = [t('continuityTailHeading', { world }), p.previousTail].join('\n')
    if (p.handoff) handoffText = [t('continuityHandoffHeading', { world }), ...formatHandoff(p.handoff, t)].join('\n')
    const reconciliation = p.reconciliation
    if (reconciliation) {
      const lines = [
        ...reconciliation.completedGoals.map(item => t('reconciliationCompleted', { text: item.text })),
        ...reconciliation.unfinishedGoals.map(item => t('reconciliationUnfinished', { text: item.text })),
        ...reconciliation.deviations.map(item => t('reconciliationDeviation', { text: item.text })),
        ...reconciliation.newConstraints.map(item => t('reconciliationConstraint', { text: item.text })),
        ...reconciliation.nextChapterImpacts.map(item => t('reconciliationNextImpact', { text: item.text })),
      ]
      if (reconciliation.confirmedActualProgress) lines.unshift(t('reconciliationConfirmed', { text: reconciliation.confirmedActualProgress }))
      if (lines.length) planReconciliationText = [t('reconciliationHeading', { status: t(reconciliation.reviewStatus === 'pending' ? 'reconciliationPending' : 'reconciliationHandled') }), ...lines].join('\n')
    }
  }
  const recent = p.recentSummaries.map(item => t('continuitySummaryRow', item))
  return { previousTailText, handoffText, planReconciliationText, recentSummariesText: recent.length ? [t('continuitySummariesHeading'), ...recent].join('\n') : '' }
}

/** Legacy opaque snapshots remain frozen Chinese. Foreign new requests need
 * actual structured material, rather than guessing or translating owned prose. */
export function localizePreparedContinuityContext(snapshot: PreparedContinuityContext, scope: WorkspaceScope, chapterId: number | null | undefined, locale: LangCode, t: RegisteredContextTranslator): PreparedContinuityContext {
  const p = snapshot.presentation
  if (!p) {
    const empty = ![snapshot.previousTailText, snapshot.handoffText, snapshot.planReconciliationText, snapshot.recentSummariesText].some(text => text?.trim())
    if (locale === 'zh-CN' || empty) return snapshot
    throw new Error(t('continuitySnapshotLegacy'))
  }
  if (p.version !== 1 || !p.origin || !p.currentWorld || typeof p.previousTail !== 'string' || !Array.isArray(p.recentSummaries)) throw new Error(t('continuitySnapshotInvalid'))
  if (p.origin.projectId !== scope.projectId || p.origin.worldId !== scope.worldId || p.origin.workId !== scope.workId || (chapterId != null && p.origin.chapterId !== chapterId)) throw new Error(t('continuitySnapshotScope'))
  return { ...snapshot, ...formatContinuityPresentation(p, t) }
}
