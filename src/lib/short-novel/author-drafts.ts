import { ProjectCopyError } from '../../i18n/project-copy-value'
import { shortNovelTranslatorV1 } from '../../i18n/short-novel'
import type { LangCode } from '../../i18n/catalog'
import { getOrCreateAgentConversation, readAgentEvents } from '../agent/conversations'
import { readActiveAgentConversationV1 } from '../agent/conversation-channel'
import { writeWorkAuthorDraftEventV1 } from '../authoring/work-author-drafts'
import type { ShortNovelChapterPlanV1, ShortNovelProductionV1, WorkspaceScope } from '../types'
import { isShortNovelChapterBudgetV1 } from './contracts'
import type { ShortNovelArtifactKindV1 } from './prompts'
import type { ShortNovelManuscriptSnapshotV1 } from './service'

export type ShortNovelWorkbenchStageV1 = 'brief' | 'design' | 'plan' | 'draft' | 'review' | 'release'

export const shortNovelGenerationWorkbenchStageV1 = {
  brief: 'brief', 'story-design': 'design', 'scene-plan': 'plan', 'chapter-draft': 'draft',
  'continuity-review': 'review', 'targeted-rewrite': 'review',
} as const satisfies Record<ShortNovelArtifactKindV1, ShortNovelWorkbenchStageV1>

export function shortNovelInitialWorkbenchTextV1(stage: ShortNovelWorkbenchStageV1,
  production: ShortNovelProductionV1, snapshot: ShortNovelManuscriptSnapshotV1, locale: LangCode = 'zh-CN') {
  switch (stage) {
    case 'brief':
      return JSON.stringify(production.brief ?? {
        version: 1, premise: snapshot.work.description || '', coreChange: '', dominantEmotion: '',
        pointOfView: 'third-limited', tense: 'past', audience: shortNovelTranslatorV1(locale)('defaultAudience'), storyPromise: '', mustKeep: [], forbidden: [],
        targetWordCount: snapshot.work.targetWordCount, chapterCount: snapshot.chapters.length,
      }, null, 2)
    case 'design':
      return JSON.stringify(production.storyDesign ?? {
        version: 1, protagonist: '', desire: '', pressure: '', escalation: [], irreversibleTurn: '',
        climaxChoice: '', endingImage: '', aftertaste: '', thematicQuestion: '',
      }, null, 2)
    case 'plan': return JSON.stringify(readShortNovelChapterPlanFormV1(snapshot), null, 2)
    case 'review': return JSON.stringify({ version: 1, summary: '', strengths: [], issues: [] }, null, 2)
    default: return '{}'
  }
}

export function parseShortNovelWorkbenchDraftV1(content: string) {
  const draft: unknown = JSON.parse(content)
  if (!draft || typeof draft !== 'object' || !('text' in draft) || typeof draft.text !== 'string') {
    throw new ProjectCopyError('/source_db6b68e4358dd7e3845f9558', '短篇工作台草稿无法读取。')
  }
  const instruction = 'instruction' in draft ? draft.instruction : undefined
  if (instruction != null && typeof instruction !== 'string') throw new ProjectCopyError('/source_919350218b13760dcd583aa9', '短篇工作台的附加要求无法读取。')
  return { text: draft.text, instruction: instruction ?? '' }
}

export function shortNovelGenerationInstructionV1(kind: ShortNovelArtifactKindV1, instruction: string, text: string, locale: LangCode = 'zh-CN') {
  const form = ['brief', 'story-design', 'scene-plan'].includes(kind)
    ? shortNovelTranslatorV1(locale)('authorUnconfirmedDraft', { p0: text }) : ''
  return [instruction, form].filter(Boolean).join('\n\n')
}

/** Rebuild the chapter-card form from the canonical outline summaries. */
export function readShortNovelChapterPlanFormV1(snapshot: ShortNovelManuscriptSnapshotV1): ShortNovelChapterPlanV1[] {
  const base = Math.floor(snapshot.work.targetWordCount / Math.max(1, snapshot.chapters.length))
  const valueAfter = (summary: string, label: string) => summary.split('\n').find(line => line.startsWith(label + '：'))?.slice(label.length + 1).trim() ?? ''
  return snapshot.chapters.map((chapter, index) => {
    const saved = {
      purpose: valueAfter(chapter.summary, '目标'),
      openingPressure: valueAfter(chapter.summary, '开场压力'),
      conflict: valueAfter(chapter.summary, '冲突'),
      turn: valueAfter(chapter.summary, '转折'),
      exitState: valueAfter(chapter.summary, '离场状态'),
      viewpoint: valueAfter(chapter.summary, '视角'),
      targetWordCount: Number(valueAfter(chapter.summary, '字数预算')),
    }
    if (saved.purpose && saved.openingPressure && saved.conflict && saved.turn && saved.exitState && saved.viewpoint && isShortNovelChapterBudgetV1(saved.targetWordCount)) {
      return { stableKey: chapter.stableKey, order: index, title: chapter.title, ...saved }
    }
    return { stableKey: chapter.stableKey, order: index, title: chapter.title, purpose: '', viewpoint: '', openingPressure: '', conflict: '', turn: '', exitState: '', targetWordCount: index === snapshot.chapters.length - 1 ? snapshot.work.targetWordCount - base * index : base }
  })
}

export function shortNovelAuthorDraftKeyV1(stage: string, productionRevision: number): string {
  return stage + ':r' + productionRevision
}

export function shortNovelCandidateDraftKeyV1(candidate: { modelOutputHash: string; productionRevision: number }) {
  return `candidate:${candidate.modelOutputHash}:${candidate.productionRevision}`
}

export function shortNovelAuthorDraftChannelV1(key: string, locale: LangCode = 'zh-CN') {
  return { purpose: 'short-author-draft:' + key, title: shortNovelTranslatorV1(locale)('draft_readShortAuthorDraft_d5a4f9') }
}

/** Author working text, never confirmed Canon; reuses registered Work-owned event lifecycle. */
export async function readShortAuthorDraft(scope: WorkspaceScope, key: string, existingOnly = false, locale: LangCode = 'zh-CN'): Promise<string | null> {
  const channel = shortNovelAuthorDraftChannelV1(key, locale)
  const conversation = existingOnly
    ? await readActiveAgentConversationV1(scope, channel.purpose, null)
    : await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, ...channel })
  if (!conversation?.id) return null
  const rows = await readAgentEvents(conversation.id, scope)
  return rows.length ? rows[rows.length-1].content : null
}
export async function saveShortAuthorDraft(scope: WorkspaceScope, key: string, content: string, locale: LangCode = 'zh-CN') {
  await writeWorkAuthorDraftEventV1(scope, shortNovelAuthorDraftChannelV1(key, locale), content)
}
