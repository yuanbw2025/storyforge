import { CommunitySharingError, canonicalCommunityMessage } from '../../i18n/community-sharing-error'
import { FICTION_DIMENSIONS, type FictionDimension } from '../types/import-session-data'
import type { Chapter } from '../types/outline'
import type { Reference, ReferenceAnalysisRun, ReferenceChunkAnalysis } from '../types/reference'
import type { Work } from '../types/world-ownership'

/** Only explicitly selected public fields cross the local-project boundary. No DB writes occur here. */
export interface NovelPublicSnapshotV1 {
  schemaVersion: 1
  kind: 'novel'
  title: string
  description: string
  genres: string[]
  chapters: Array<{ title: string; content: string }>
}

export interface BookAnalysisPublicSnapshotV1 {
  schemaVersion: 1
  kind: 'book-analysis'
  book: { title: string; author: string; genre: string }
  analysis: { version: number; depth: 'quick' | 'deep' }
  dimensions: Array<{
    key: FictionDimension
    selected: boolean
    entries: Array<{ label: string; text: string }>
  }>
  authorCommentary: string
}

export type CommunityPublicSnapshotV1 = NovelPublicSnapshotV1 | BookAnalysisPublicSnapshotV1

export type CommunitySnapshotPreviewAccess = { publicRightsConfirmed: boolean } | { localReview: true }

function assertPreviewAccess(input: CommunitySnapshotPreviewAccess) {
  if (('localReview' in input && input.localReview === true) || ('publicRightsConfirmed' in input && input.publicRightsConfirmed === true)) return
  throw new CommunitySharingError('errorRights')
}

function requireUniqueIds(ids: readonly number[], key: 'errorChapterIds' | 'errorChunkIndices'): void {
  if (ids.length === 0 || new Set(ids).size !== ids.length || ids.some(id => !Number.isSafeInteger(id) || id < 0)) {
    throw new CommunitySharingError(key)
  }
}

/**
 * The caller must first resolve owned outline nodes for this Work through the current
 * workspace scope. A Chapter has no workId, so the projector verifies that binding
 * rather than trusting chapter IDs or a UI-provided workId.
 */
export function projectSelectedNovelV1(input: {
  work: Work
  chapters: readonly Chapter[]
  ownedOutlineNodeIds: ReadonlySet<number>
  selectedChapterIds: readonly number[]
  includeDescription?: boolean
  includeGenres?: boolean
} & CommunitySnapshotPreviewAccess): NovelPublicSnapshotV1 {
  const { work, chapters, ownedOutlineNodeIds, selectedChapterIds } = input
  assertPreviewAccess(input)
  if (work.kind !== 'novel' || !work.id) throw new CommunitySharingError('errorNovelWork')
  requireUniqueIds(selectedChapterIds, 'errorChapterIds')

  const available = new Map<number, Chapter>()
  for (const chapter of chapters) {
    if (!chapter.id || chapter.projectId !== work.projectId || !ownedOutlineNodeIds.has(chapter.outlineNodeId)) {
      throw new CommunitySharingError('errorChapterOwner')
    }
    if (available.has(chapter.id)) throw new CommunitySharingError('errorChapterDuplicate')
    available.set(chapter.id, chapter)
  }
  return {
    schemaVersion: 1,
    kind: 'novel',
    title: work.title,
    description: input.includeDescription ? work.description : '',
    genres: input.includeGenres ? [...work.genres] : [],
    chapters: selectedChapterIds.map(id => {
      const chapter = available.get(id)
      if (!chapter) throw new CommunitySharingError('errorChapterMissing')
      return { title: chapter.title, content: chapter.content }
    }),
  }
}

/** Builds a fixed 13-dimension report from an existing analysis run, never from source text. */
export function projectSelectedBookAnalysisV1(input: {
  reference: Reference
  run: ReferenceAnalysisRun
  chunks: readonly ReferenceChunkAnalysis[]
  selectedChunkIndices: readonly number[]
  selectedDimensions: readonly FictionDimension[]
  authorCommentary: string
  /** Owned default for newly created snapshot content; legacy callers retain the canonical label. */
  partLabel?: (ordinal: number) => string
}& CommunitySnapshotPreviewAccess): BookAnalysisPublicSnapshotV1 {
  const { reference, run, chunks, selectedChunkIndices, selectedDimensions } = input
  assertPreviewAccess(input)
  if (!reference.id || !run.id || run.referenceId !== reference.id || run.projectId !== reference.projectId || run.workId !== reference.workId) {
    throw new CommunitySharingError('errorAnalysisOwner')
  }
  if (!['ready', 'active', 'superseded'].includes(run.status)) throw new CommunitySharingError('errorAnalysisIncomplete')
  requireUniqueIds(selectedChunkIndices, 'errorChunkIndices')
  if (selectedDimensions.length === 0 || new Set(selectedDimensions).size !== selectedDimensions.length ||
      selectedDimensions.some(key => !FICTION_DIMENSIONS.includes(key))) {
    throw new CommunitySharingError('errorDimensions')
  }

  const available = new Map<number, ReferenceChunkAnalysis>()
  for (const chunk of chunks) {
    if (chunk.referenceId !== reference.id || chunk.analysisRunId !== run.id ||
        (chunk.projectId != null && chunk.projectId !== run.projectId) ||
        (chunk.workId != null && chunk.workId !== run.workId)) {
      throw new CommunitySharingError('errorChunkOwner')
    }
    if (available.has(chunk.chunkIndex)) throw new CommunitySharingError('errorChunkDuplicate')
    available.set(chunk.chunkIndex, chunk)
  }
  const selected = selectedChunkIndices.map(index => {
    const chunk = available.get(index)
    if (!chunk) throw new CommunitySharingError('errorChunkMissing')
    return chunk
  })
  const dimensionSet = new Set(selectedDimensions)
  const dimensions = FICTION_DIMENSIONS.map(key => ({
    key,
    selected: dimensionSet.has(key),
    entries: dimensionSet.has(key) ? selected.flatMap(chunk => {
      const text = chunk[key]
      return typeof text === 'string' && text.trim()
        ? [{ label: chunk.label || (input.partLabel ?? (ordinal => canonicalCommunityMessage('part', { number: ordinal })))(chunk.chunkIndex + 1), text }]
        : []
    }) : [],
  }))
  if (!dimensions.some(dimension => dimension.entries.length > 0)) throw new CommunitySharingError('errorEmptyAnalysis')
  return {
    schemaVersion: 1,
    kind: 'book-analysis',
    book: { title: reference.title, author: reference.author, genre: reference.genre || '' },
    analysis: { version: run.version, depth: run.depth },
    dimensions,
    authorCommentary: input.authorCommentary,
  }
}
