import { CommunitySharingError } from '../../i18n/community-sharing-error'
import { db } from '../db/schema'
import type { Chapter, OutlineNode } from '../types/outline'
import type { Reference, ReferenceAnalysisRun, ReferenceChunkAnalysis } from '../types/reference'
import type { Work, WorkspaceScope } from '../types/world-ownership'
import { readOwnedRows, resolveReadScopeLike } from '../workspace/scope'
import { projectSelectedBookAnalysisV1, projectSelectedNovelV1, type CommunitySnapshotPreviewAccess } from './public-snapshot'
import type { FictionDimension } from '../types/import-session-data'
import type { LangCode } from '../../i18n/catalog'
import { translateCommunitySharing } from '../../i18n/community-sharing'

export async function listShareableNovelChapters(scope: WorkspaceScope) {
  const [rows, nodes] = await Promise.all([
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
  ])
  const owned = new Set(nodes.flatMap(node => node.id == null ? [] : [node.id]))
  return rows.filter(row => row.id != null && owned.has(row.outlineNodeId) && row.content.trim())
    .sort((a, b) => a.order - b.order || (a.id ?? 0) - (b.id ?? 0))
}

/** Read-only preview. Publication must re-read and compare a frozen manifest before upload. */
export async function loadSelectedNovelPreview(input: {
  scope: WorkspaceScope
  selectedChapterIds: readonly number[]
  includeDescription?: boolean
  includeGenres?: boolean
} & CommunitySnapshotPreviewAccess) {
  const scope = await resolveReadScopeLike(input.scope)
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== scope.projectId || work.worldId !== scope.worldId) {
    throw new CommunitySharingError('errorNovelMissing')
  }
  const [nodes, chapters] = await Promise.all([
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
  ])
  return projectSelectedNovelV1({
    ...input,
    work: work as Work,
    chapters,
    ownedOutlineNodeIds: new Set(nodes.flatMap(node => node.id == null ? [] : [node.id])),
  })
}

/** Uses the governed work-scoped tables; never reads referenceAnalysisSources or raw imported files. */
export async function loadSelectedBookAnalysisPreview(input: {
  scope: WorkspaceScope
  referenceId: number
  analysisRunId: number
  selectedChunkIndices: readonly number[]
  selectedDimensions: readonly FictionDimension[]
  authorCommentary: string
  /** Captured when creating the preview; use the same value for its later re-read. */
  locale?: LangCode
} & CommunitySnapshotPreviewAccess) {
  const locale = input.locale ?? 'zh-CN'
  const scope = await resolveReadScopeLike(input.scope)
  const [references, runs, chunks] = await Promise.all([
    readOwnedRows<Reference>(scope, 'references', { owner: 'work' }),
    readOwnedRows<ReferenceAnalysisRun>(scope, 'referenceAnalysisRuns', { owner: 'work' }),
    readOwnedRows<ReferenceChunkAnalysis>(scope, 'referenceChunkAnalysis', { owner: 'work' }),
  ])
  const reference = references.find(row => row.id === input.referenceId)
  const run = runs.find(row => row.id === input.analysisRunId && row.referenceId === input.referenceId)
  if (!reference || !run) throw new CommunitySharingError('errorAnalysisMissing')
  return projectSelectedBookAnalysisV1({
    ...input,
    reference,
    run,
    partLabel: ordinal => translateCommunitySharing(locale, 'part', { number: locale === 'zh-CN' ? String(ordinal) : ordinal }),
    chunks: chunks.filter(row => row.referenceId === input.referenceId && row.analysisRunId === input.analysisRunId),
  })
}
