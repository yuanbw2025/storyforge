import { ProjectCopyDiagnosticError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { ShortNovelMessageErrorV1, ShortNovelCompletionGateErrorV1, shortNovelCardForLocaleV1, shortNovelModelCardV1, shortNovelNoticeTextV1, shortNovelTranslatorV1, type ShortNovelNoticeV1 } from '../../i18n/short-novel'
import Dexie from 'dexie'
import { db } from '../db/schema'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1, canonicalStringify } from '../agent/run/hash'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import { buildBestChapterByOutlineMap, chapterContentWordCount } from '../chapters/selectors'
import { countWords, htmlToPlainText, plainTextToHtml } from '../utils/html'
import { readOwnedRows, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { deriveShortNovelStructure, SHORT_NOVEL_MAX_WORDS, SHORT_NOVEL_MIN_WORDS } from '../workspace/work-kind'
import { parseAndVerifyCreationReleaseManifestV1 } from '../creation-release/contracts'
import type {
  Chapter,
  CreationReleaseV1,
  OutlineNode,
  ShortNovelBriefV1,
  ShortNovelChapterDraftV1,
  ShortNovelChapterPlanV1,
  ShortNovelFrozenChapterV1,
  ShortNovelProductionV1,
  ShortNovelReleaseManifestV1,
  ShortNovelReviewIssueV1,
  ShortNovelReviewV1,
  ShortNovelStoryDesignV1,
  Work,
  WorkspaceScope,
} from '../types'
import {
  parseShortNovelBriefV1,
  parseShortNovelChapterDraftV1,
  parseShortNovelChapterPlanV1,
  parseShortNovelReviewV1,
  parseShortNovelStoryDesignV1,
} from './contracts'

export interface ShortNovelManuscriptSnapshotV1 {
  work: Work & { id: number }
  outlineNodes: OutlineNode[]
  chapters: ShortNovelFrozenChapterV1[]
  manuscriptHash: string
  sourceJson: string
  anomalies: string[]
}

export interface ShortNovelCompletionReportV1 {
  ready: boolean
  wordCount: number
  blockers: string[]
  warnings: string[]
  blockerNotices?: ShortNovelNoticeV1[]
  warningNotices?: ShortNovelNoticeV1[]
  manuscriptHash: string
}

export class ShortNovelPublicationConflictError extends ProjectCopyDiagnosticError {}
export class ShortNovelCandidateConflictError extends ProjectCopyDiagnosticError {}

export interface ShortNovelCandidateCommitV1 {
  manuscriptHash: string
  assertCommitAuthority: () => Promise<void>
}

function shortNovelCandidateTables() {
  return scopeTransactionTables(db.shortNovelProductions, db.outlineNodes, db.chapters, db.agentConversations, db.agentEvents)
}

async function assertShortNovelCandidateSource(scope: WorkspaceScope, guard: ShortNovelCandidateCommitV1) {
  const current = await Dexie.waitFor(buildShortNovelManuscriptSnapshotV1(scope))
  if (current.manuscriptHash !== guard.manuscriptHash) throw new ShortNovelCandidateConflictError(new ProjectCopyText('/source_752ab0f709ddf31ee8bb6876', '[short-novel] 手稿已变化，候选已失效'))
  await Dexie.waitFor(guard.assertCommitAuthority())
}

export async function readShortNovelSourceGuardV1(scope: WorkspaceScope): Promise<string> {
  const [work, outlines, chapters] = await Promise.all([
    db.works.get(scope.workId),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
  ])
  assertShortWork(work, scope)
  return canonicalStringify({
    work: { id: work.id, title: work.title, description: work.description, genres: work.genres, targetWordCount: work.targetWordCount, updatedAt: work.updatedAt },
    outlines: outlines.map(row => ({ id: row.id, parentId: row.parentId, type: row.type, title: row.title, summary: row.summary, order: row.order, updatedAt: row.updatedAt })).sort((a, b) => (a.id ?? 0) - (b.id ?? 0)),
    chapters: chapters.map(row => ({ id: row.id, outlineNodeId: row.outlineNodeId, title: row.title, content: row.content, order: row.order, updatedAt: row.updatedAt })).sort((a, b) => (a.id ?? 0) - (b.id ?? 0)),
  })
}

function assertShortWork(work: Work | undefined, scope: WorkspaceScope): asserts work is Work & { id: number } {
  if (!work?.id || work.id !== scope.workId || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw new ShortNovelMessageErrorV1('service_assertShortWork_890d55')
  if (work.kind !== 'novel' || work.novelProfile !== 'short') throw new ShortNovelMessageErrorV1('service_assertShortWork_7003cf')
}

export function buildShortNovelProductionRecordV1(scope: WorkspaceScope, now = Date.now()): ShortNovelProductionV1 {
  return {
    projectId: scope.projectId,
    worldId: scope.worldId,
    workId: scope.workId,
    phase: 'intent',
    revision: 1,
    brief: null,
    briefConfirmedAt: null,
    storyDesign: null,
    designConfirmedAt: null,
    latestReview: null,
    reviewedManuscriptHash: null,
    currentReleaseId: null,
    createdAt: now,
    updatedAt: now,
  }
}

async function createSkeletonIfMissing(scope: WorkspaceScope, work: Work, now: number, locale: LangCode): Promise<void> {
  const existing = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
  if (existing.some(node => node.type === 'chapter')) return
  const structure = deriveShortNovelStructure(work.targetWordCount)
  const volume = stampNewRecord(scope, 'outlineNodes', {
    projectId: scope.projectId, parentId: null, type: 'volume' as const, title: shortNovelTranslatorV1(locale)('service_createSkeletonIfMissing_06fb8a'), summary: '', order: 0, createdAt: now, updatedAt: now,
  }, { owner: 'work' })
  const volumeId = await db.outlineNodes.add(volume) as number
  for (let index = 0; index < structure.chapterCount; index += 1) {
    const title = shortNovelTranslatorV1(locale)('service_createSkeletonIfMissing_54de93', { p0: index + 1 })
    const outline = stampNewRecord(scope, 'outlineNodes', {
      projectId: scope.projectId, parentId: volumeId, type: 'chapter' as const, title, summary: '', order: index, createdAt: now, updatedAt: now,
    }, { owner: 'work' })
    const outlineNodeId = await db.outlineNodes.add(outline) as number
    await db.chapters.add(stampNewRecord(scope, 'chapters', {
      projectId: scope.projectId, outlineNodeId, title, content: '', wordCount: 0, status: 'outline' as const, order: index, notes: '', createdAt: now, updatedAt: now,
    }, { owner: 'work' }))
  }
}

export async function readShortNovelProductionV1(scope: WorkspaceScope): Promise<(ShortNovelProductionV1 & { id: number }) | null> {
  const existing = await db.shortNovelProductions.where('workId').equals(scope.workId).first()
  if (!existing?.id) return null
  if (existing.projectId !== scope.projectId || existing.worldId !== scope.worldId) throw new ShortNovelMessageErrorV1('service_ensureShortNovelProductionV1_c9d0b8')
  return { ...existing, id: existing.id }
}

export async function ensureShortNovelProductionV1(scope: WorkspaceScope, locale: LangCode = 'zh-CN'): Promise<ShortNovelProductionV1 & { id: number }> {
  const existing = await readShortNovelProductionV1(scope)
  if (existing) return existing
  return db.transaction('rw', scopeTransactionTables(db.shortNovelProductions, db.outlineNodes, db.chapters), async () => {
    const work = await db.works.get(scope.workId)
    assertShortWork(work, scope)
    const concurrent = await db.shortNovelProductions.where('workId').equals(scope.workId).first()
    if (concurrent?.id) return concurrent as ShortNovelProductionV1 & { id: number }
    const now = Date.now()
    await createSkeletonIfMissing(scope, work, now, locale)
    const row = buildShortNovelProductionRecordV1(scope, now)
    const id = await db.shortNovelProductions.add(row) as number
    return { ...row, id }
  })
}

export async function buildShortNovelManuscriptSnapshotV1(scope: WorkspaceScope): Promise<ShortNovelManuscriptSnapshotV1> {
  const digest = Dexie.currentTransaction ? hashCanonicalValueInTransactionV1 : hashCanonicalValue
  const [work, outlineNodes, chapterRows] = await Promise.all([
    db.works.get(scope.workId),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
  ])
  assertShortWork(work, scope)
  const walk = walkOutlineChaptersInCanonicalOrder(outlineNodes)
  const chapterByOutline = buildBestChapterByOutlineMap(chapterRows)
  const chapters: ShortNovelFrozenChapterV1[] = []
  for (const item of walk.chapters) {
    const node = item.outlineNode
    const chapter = node.id == null ? undefined : chapterByOutline.get(node.id)
    const contentHtml = chapter?.content ?? ''
    chapters.push({
      stableKey: `chapter-${item.ordinal}`,
      order: item.ordinal - 1,
      title: node.title,
      summary: node.summary,
      contentHtml,
      wordCount: chapter ? chapterContentWordCount(chapter) : 0,
      contentHash: await digest({ title: node.title, summary: node.summary, contentHtml }),
    })
  }
  const source = {
    work: { code: work.code, title: work.title, description: work.description, genres: work.genres, targetWordCount: work.targetWordCount },
    chapters,
  }
  const sourceJson = canonicalStringify(source)
  return {
    work,
    outlineNodes,
    chapters,
    manuscriptHash: await digest(source),
    sourceJson,
    anomalies: walk.anomalies.map(item => item.detail),
  }
}

export async function shortNovelPlanHashV1(production: ShortNovelProductionV1, snapshot: ShortNovelManuscriptSnapshotV1): Promise<string> {
  return hashCanonicalValue({ targetWordCount: snapshot.work.targetWordCount, brief: production.brief, design: production.storyDesign,
    cards: snapshot.chapters.map(chapter => ({ key: chapter.stableKey, summary: chapter.summary })) })
}

export async function assertShortNovelPlanV1(scope: WorkspaceScope): Promise<void> {
  const production = await ensureShortNovelProductionV1(scope)
  const snapshot = await buildShortNovelManuscriptSnapshotV1(scope)
  if (!production.planConfirmedHash || production.planConfirmedHash !== await shortNovelPlanHashV1(production, snapshot)) {
    throw new ShortNovelMessageErrorV1('service_assertShortNovelPlanV1_9394bc')
  }
}

async function updateProductionV1(input: {
  scope: WorkspaceScope
  expectedRevision: number
  patch: Partial<ShortNovelProductionV1>
  candidateCommit?: ShortNovelCandidateCommitV1
}): Promise<ShortNovelProductionV1 & { id: number }> {
  const guard = input.candidateCommit
  return db.transaction('rw', guard ? shortNovelCandidateTables() : [db.shortNovelProductions, db.works, db.worlds], async () => {
    const work = await db.works.get(input.scope.workId); assertShortWork(work, input.scope)
    if (input.patch.brief && input.patch.brief.targetWordCount !== work.targetWordCount) throw new ShortNovelMessageErrorV1('service_updateProductionV1_56e048')
    const current = await db.shortNovelProductions.where('workId').equals(input.scope.workId).first()
    if (!current?.id || current.projectId !== input.scope.projectId || current.worldId !== input.scope.worldId) throw new ShortNovelMessageErrorV1('service_updateProductionV1_5a4584')
    if (current.revision !== input.expectedRevision) throw new ShortNovelMessageErrorV1('service_updateProductionV1_e98003')
    if (guard) await assertShortNovelCandidateSource(input.scope, guard)
    const next = { ...input.patch, revision: current.revision + 1, updatedAt: Date.now() }
    await db.shortNovelProductions.update(current.id, next)
    if (input.patch.phase && input.patch.phase !== 'complete') await db.works.update(input.scope.workId, { status: 'drafting', updatedAt: next.updatedAt })
    if (guard) await Dexie.waitFor(guard.assertCommitAuthority())
    return { ...current, ...next } as ShortNovelProductionV1 & { id: number }
  })
}

export async function confirmShortNovelBriefV1(input: {
  scope: WorkspaceScope; expectedRevision: number; brief: ShortNovelBriefV1; candidateCommit?: ShortNovelCandidateCommitV1
}): Promise<ShortNovelProductionV1 & { id: number }> {
  const brief = parseShortNovelBriefV1(input.brief)
  const work = await db.works.get(input.scope.workId); assertShortWork(work, input.scope)
  if (brief.targetWordCount !== work.targetWordCount) throw new ShortNovelMessageErrorV1('service_confirmShortNovelBriefV1_66c5db')
  const snapshot = await buildShortNovelManuscriptSnapshotV1(input.scope)
  assertShortNovelBriefTargetsV1(brief, snapshot)
  return updateProductionV1({ scope: input.scope, expectedRevision: input.expectedRevision, candidateCommit: input.candidateCommit,
    patch: { planConfirmedHash: null, brief, briefConfirmedAt: Date.now(), storyDesign: null, designConfirmedAt: null, latestReview: null, reviewedManuscriptHash: null, phase: 'design' } })
}

export function assertShortNovelBriefTargetsV1(brief: ShortNovelBriefV1, manuscript: ShortNovelManuscriptSnapshotV1) {
  if (brief.targetWordCount !== manuscript.work.targetWordCount) throw new ShortNovelMessageErrorV1('service_confirmShortNovelBriefV1_66c5db')
  if (brief.chapterCount !== manuscript.chapters.length) throw new ShortNovelMessageErrorV1('service_confirmShortNovelBriefV1_edcb7b')
}

export async function confirmShortNovelStoryDesignV1(input: {
  scope: WorkspaceScope; expectedRevision: number; storyDesign: ShortNovelStoryDesignV1; candidateCommit?: ShortNovelCandidateCommitV1
}): Promise<ShortNovelProductionV1 & { id: number }> {
  const production = await db.shortNovelProductions.where('workId').equals(input.scope.workId).first()
  if (!production?.briefConfirmedAt) throw new ShortNovelMessageErrorV1('service_confirmShortNovelStoryDesignV1_497efa')
  return updateProductionV1({ scope: input.scope, expectedRevision: input.expectedRevision, candidateCommit: input.candidateCommit,
    patch: { planConfirmedHash: null, storyDesign: parseShortNovelStoryDesignV1(input.storyDesign), designConfirmedAt: Date.now(), latestReview: null, reviewedManuscriptHash: null, phase: 'planning' } })
}

export async function adoptShortNovelChapterPlanV1(input: {
  scope: WorkspaceScope; expectedRevision: number; plan: ShortNovelChapterPlanV1[]; candidateCommit?: ShortNovelCandidateCommitV1
}): Promise<ShortNovelProductionV1 & { id: number }> {
  const plan = parseShortNovelChapterPlanV1(input.plan)
  const before = await buildShortNovelManuscriptSnapshotV1(input.scope)
  assertShortNovelPlanTargetsV1(plan, before)
  const guard = input.candidateCommit
  const tables = guard ? shortNovelCandidateTables() : scopeTransactionTables(db.shortNovelProductions, db.outlineNodes, db.chapters)
  return db.transaction('rw', tables, async () => {
    const work = await db.works.get(input.scope.workId); assertShortWork(work, input.scope)
    if (work.targetWordCount !== before.work.targetWordCount) throw new ShortNovelMessageErrorV1('service_updateProductionV1_56e048')
    const production = await db.shortNovelProductions.where('workId').equals(input.scope.workId).first()
    if (!production?.id || production.revision !== input.expectedRevision || !production.designConfirmedAt) throw new ShortNovelMessageErrorV1('service_adoptShortNovelChapterPlanV1_4b02d8')
    if (guard) await assertShortNovelCandidateSource(input.scope, guard)
    const nodes = await readOwnedRows<OutlineNode>(input.scope, 'outlineNodes', { owner: 'work' })
    const chapterRows = await readOwnedRows<Chapter>(input.scope, 'chapters', { owner: 'work' })
    const walk = walkOutlineChaptersInCanonicalOrder(nodes)
    if (walk.chapters.length !== plan.length || walk.anomalies.length) throw new ShortNovelMessageErrorV1('service_adoptShortNovelChapterPlanV1_974c98')
    const chapterByOutline = buildBestChapterByOutlineMap(chapterRows)
    const now = Date.now()
    for (let index = 0; index < plan.length; index += 1) {
      const item = plan[index]
      const outline = walk.chapters[index].outlineNode
      const summary = formatShortNovelChapterCardV1(item)
      await db.outlineNodes.update(outline.id!, { title: item.title, summary, order: item.order, updatedAt: now })
      const chapter = chapterByOutline.get(outline.id!)
      if (chapter?.id) await db.chapters.update(chapter.id, { title: item.title, order: item.order, updatedAt: now })
    }
    const planConfirmedHash = await Dexie.waitFor((async () => shortNovelPlanHashV1(production, await buildShortNovelManuscriptSnapshotV1(input.scope)))())
    const next = { planConfirmedHash, phase: 'drafting' as const, latestReview: null, reviewedManuscriptHash: null, revision: production.revision + 1, updatedAt: now }
    await db.shortNovelProductions.update(production.id, next)
    await db.works.update(input.scope.workId, { status: 'drafting', updatedAt: now })
    if (guard) await Dexie.waitFor(guard.assertCommitAuthority())
    return { ...production, ...next } as ShortNovelProductionV1 & { id: number }
  })
}

export function shortNovelPlanBudgetV1(plan: ShortNovelChapterPlanV1[], target: number) {
  const total = plan.reduce((sum, item) => sum + item.targetWordCount, 0)
  const tolerance = Math.max(500, target * 0.1)
  const minimum = Math.ceil(target - tolerance)
  const maximum = Math.floor(target + tolerance)
  return { total, target, minimum, maximum, withinRecommendation: total >= minimum && total <= maximum }
}

export function assertShortNovelPlanTargetsV1(plan: ShortNovelChapterPlanV1[], manuscript: ShortNovelManuscriptSnapshotV1) {
  if (plan.length !== manuscript.chapters.length) throw new ShortNovelMessageErrorV1('service_adoptShortNovelChapterPlanV1_07438b')
  if (manuscript.anomalies.length) throw new ShortNovelMessageErrorV1('service_adoptShortNovelChapterPlanV1_974c98')
}

export function formatShortNovelChapterCardV1(item: ShortNovelChapterPlanV1) {
  return [`目标：${item.purpose}`, `开场压力：${item.openingPressure}`, `冲突：${item.conflict}`, `转折：${item.turn}`,
    `离场状态：${item.exitState}`, `视角：${item.viewpoint}`, `字数预算：${item.targetWordCount}`].join('\n')
}

export async function adoptShortNovelChapterDraftV1(input: {
  scope: WorkspaceScope; expectedRevision: number; draft: ShortNovelChapterDraftV1; rewrite?: boolean; candidateCommit?: ShortNovelCandidateCommitV1
}): Promise<ShortNovelProductionV1 & { id: number }> {
  const draft = parseShortNovelChapterDraftV1(input.draft)
  const guard = input.candidateCommit
  const tables = guard ? shortNovelCandidateTables() : scopeTransactionTables(db.shortNovelProductions, db.outlineNodes, db.chapters)
  return db.transaction('rw', tables, async () => {
    await Dexie.waitFor(assertShortNovelPlanV1(input.scope))
    const production = await db.shortNovelProductions.where('workId').equals(input.scope.workId).first()
    if (!production?.id || production.revision !== input.expectedRevision || !production.designConfirmedAt) throw new ShortNovelMessageErrorV1('service_adoptShortNovelChapterPlanV1_4b02d8')
    if (guard) await assertShortNovelCandidateSource(input.scope, guard)
    const nodes = await readOwnedRows<OutlineNode>(input.scope, 'outlineNodes', { owner: 'work' })
    const chapters = await readOwnedRows<Chapter>(input.scope, 'chapters', { owner: 'work' })
    const walk = walkOutlineChaptersInCanonicalOrder(nodes)
    const ordinal = Number(draft.chapterKey.split('-')[1])
    const outline = walk.chapters[ordinal - 1]?.outlineNode
    const chapter = outline?.id == null ? undefined : buildBestChapterByOutlineMap(chapters).get(outline.id)
    if (!outline?.id || !chapter?.id) throw new ShortNovelMessageErrorV1('service_adoptShortNovelChapterDraftV1_26d7f7')
    const content = plainTextToHtml(draft.content)
    const now = Date.now()
    await db.outlineNodes.update(outline.id, { title: draft.title, updatedAt: now })
    await db.chapters.update(chapter.id, { title: draft.title, content, wordCount: countWords(draft.content), status: 'draft', updatedAt: now })
    const next = { phase: input.rewrite ? 'review' as const : 'drafting' as const, latestReview: null, reviewedManuscriptHash: null, revision: production.revision + 1, updatedAt: now }
    await db.shortNovelProductions.update(production.id, next)
    const best = buildBestChapterByOutlineMap(chapters)
    const currentWordCount = walk.chapters.reduce((total, item) => { const row = best.get(item.outlineNode.id!); return total + (row?.id === chapter.id ? countWords(draft.content) : row ? chapterContentWordCount(row) : 0) }, 0)
    await db.works.update(input.scope.workId, { status: 'drafting', currentWordCount, updatedAt: now })
    if (guard) await Dexie.waitFor(guard.assertCommitAuthority())
    return { ...production, ...next } as ShortNovelProductionV1 & { id: number }
  })
}

export async function adoptShortNovelReviewV1(input: {
  scope: WorkspaceScope; expectedRevision: number; expectedManuscriptHash: string; review: ShortNovelReviewV1; candidateCommit?: ShortNovelCandidateCommitV1
}): Promise<ShortNovelProductionV1 & { id: number }> {
  const review = parseShortNovelReviewV1(input.review)
  const current = await buildShortNovelManuscriptSnapshotV1(input.scope)
  if (current.manuscriptHash !== input.expectedManuscriptHash) throw new ShortNovelMessageErrorV1('service_adoptShortNovelReviewV1_1aedd7')
  assertShortNovelReviewEvidenceV1(review, current.chapters)
  const phase = review.issues.some(issue => issue.severity === 'critical' && issue.status === 'open') ? 'review' : 'release-ready'
  return updateProductionV1({ scope: input.scope, expectedRevision: input.expectedRevision, candidateCommit: input.candidateCommit,
    patch: { latestReview: review, reviewedManuscriptHash: current.manuscriptHash, phase } })
}

function quotedEvidenceSpansV1(evidence: string): string[] {
  const spans: string[] = []
  const pattern = /(?:“([^”\n]{4,120})”|「([^」\n]{4,120})」|『([^』\n]{4,120})』|"([^"\n]{4,120})"|«([^»\n]{4,120})»|„([^“\n]{4,120})“|‘([^’\n]{4,120})’)/g
  for (const match of evidence.matchAll(pattern)) {
    const span = match.slice(1).find(value => value != null)?.trim()
    if (span) spans.push(span)
  }
  return spans
}

/**
 * 审校问题不能只靠模型声称“见过”正文。每个问题都必须引用目标章节中
 * 实际存在的短文本；这样伪造时间线、人物或事件的 critic 候选会在采纳前失败。
 */
export function assertShortNovelReviewEvidenceV1(
  review: ShortNovelReviewV1,
  chapters: ShortNovelFrozenChapterV1[],
): void {
  const chapterByKey = new Map(chapters.map(chapter => [chapter.stableKey, chapter]))
  for (const issue of review.issues) {
    const targets = issue.chapterKeys.map(key => chapterByKey.get(key))
    if (targets.some(chapter => !chapter)) throw new ShortNovelMessageErrorV1('service_assertShortNovelReviewEvidenceV1_8226c9', { p0: issue.stableKey })
    const quotes = quotedEvidenceSpansV1(issue.evidence)
    if (!quotes.length) throw new ShortNovelMessageErrorV1('service_assertShortNovelReviewEvidenceV1_61f065', { p0: issue.stableKey })
    const corpus = targets
      .map(chapter => [chapter!.title, chapter!.summary, shortNovelModelCardV1('en', chapter!.summary), ...(['en', 'fr', 'de', 'it', 'es'] as const).map(locale => shortNovelCardForLocaleV1(locale, chapter!.summary)), htmlToPlainText(chapter!.contentHtml)].join('\n'))
      .join('\n')
    const missing = quotes.find(quote => !corpus.includes(quote))
    if (missing) throw new ShortNovelMessageErrorV1('service_assertShortNovelReviewEvidenceV1_a54bd9', { p0: issue.stableKey, p1: missing })
  }
}

export async function resolveShortNovelReviewIssueV1(input: { scope: WorkspaceScope; expectedRevision: number; issueKey: string; decision: 'resolved' | 'dismissed' }): Promise<ShortNovelProductionV1 & { id: number }> {
  const production = await db.shortNovelProductions.where('workId').equals(input.scope.workId).first()
  if (!production?.latestReview) throw new ShortNovelMessageErrorV1('service_resolveShortNovelReviewIssueV1_f34c95')
  const exists = production.latestReview.issues.some(issue => issue.stableKey === input.issueKey)
  if (!exists) throw new ShortNovelMessageErrorV1('service_resolveShortNovelReviewIssueV1_4f5faf')
  const latestReview = { ...production.latestReview, issues: production.latestReview.issues.map(issue => issue.stableKey === input.issueKey ? { ...issue, status: input.decision } : issue) }
  const phase = latestReview.issues.some(issue => issue.severity === 'critical' && issue.status === 'open') ? 'review' : 'release-ready'
  return updateProductionV1({ scope: input.scope, expectedRevision: input.expectedRevision, patch: { latestReview, phase } })
}

export async function inspectShortNovelCompletionV1(
  scope: WorkspaceScope, options: { existingOnly?: boolean } = {},
): Promise<ShortNovelCompletionReportV1> {
  const [production, snapshot, runs] = await Promise.all([
    options.existingOnly ? readShortNovelProductionV1(scope) : ensureShortNovelProductionV1(scope),
    buildShortNovelManuscriptSnapshotV1(scope),
    readOwnedRows<any>(scope, 'agentRuns', { owner: 'work' }),
  ])
  if (!production) throw new ShortNovelMessageErrorV1('productionRecordMissing')
  const blockers: ShortNovelNoticeV1[] = []
  const warnings: ShortNovelNoticeV1[] = []
  const wordCount = snapshot.chapters.reduce((sum, chapter) => sum + chapter.wordCount, 0)
  if (!production.briefConfirmedAt || !production.brief) blockers.push({ key: 'service_inspectShortNovelCompletionV1_84a011' })
  if (!production.designConfirmedAt || !production.storyDesign) blockers.push({ key: 'service_inspectShortNovelCompletionV1_883dc8' })
  if (!production.planConfirmedHash || production.planConfirmedHash !== await shortNovelPlanHashV1(production, snapshot)) blockers.push({ key: 'service_inspectShortNovelCompletionV1_602bae' })
  if (snapshot.anomalies.length) blockers.push({ key: 'service_inspectShortNovelCompletionV1_c6eec6', params: { p0: snapshot.anomalies.join('；') } })
  if (snapshot.chapters.length < 3 || snapshot.chapters.length > 8) blockers.push({ key: 'service_inspectShortNovelCompletionV1_efd311' })
  if (snapshot.chapters.some(chapter => !chapter.summary.trim())) blockers.push({ key: 'service_inspectShortNovelCompletionV1_92dd8d' })
  if (snapshot.chapters.some(chapter => chapter.wordCount === 0)) blockers.push({ key: 'service_inspectShortNovelCompletionV1_0409d5' })
  if (wordCount < SHORT_NOVEL_MIN_WORDS || wordCount > SHORT_NOVEL_MAX_WORDS) blockers.push({ key: 'service_inspectShortNovelCompletionV1_c98e90', params: { p0: SHORT_NOVEL_MIN_WORDS, p1: SHORT_NOVEL_MAX_WORDS, p2: wordCount } })
  if (!production.latestReview || production.reviewedManuscriptHash !== snapshot.manuscriptHash) blockers.push({ key: 'service_inspectShortNovelCompletionV1_dc3849' })
  const pendingCandidates = runs.filter(row => ['running', 'paused', 'awaiting_confirmation', 'verifying'].includes(row.status) && row.contractJson?.includes('short:'))
  if (pendingCandidates.length) blockers.push({ key: 'service_inspectShortNovelCompletionV1_dcc20c', params: { p0: pendingCandidates.length } })
  const openCritical = production.latestReview?.issues.filter(issue => issue.severity === 'critical' && issue.status === 'open') ?? []
  if (openCritical.length) blockers.push({ key: 'service_inspectShortNovelCompletionV1_95a71b', params: { p0: openCritical.length } })
  const openMajor = production.latestReview?.issues.filter(issue => issue.severity === 'major' && issue.status === 'open') ?? []
  if (openMajor.length) warnings.push({ key: 'service_inspectShortNovelCompletionV1_25bdbc', params: { p0: openMajor.length } })
  if (Math.abs(wordCount - snapshot.work.targetWordCount) > snapshot.work.targetWordCount * 0.2) warnings.push({ key: 'service_inspectShortNovelCompletionV1_d4e486' })
  return { ready: blockers.length === 0, wordCount, blockers: blockers.map(n => shortNovelNoticeTextV1('zh-CN', n)), warnings: warnings.map(n => shortNovelNoticeTextV1('zh-CN', n)), blockerNotices: blockers, warningNotices: warnings, manuscriptHash: snapshot.manuscriptHash }
}

export async function publishShortNovelReleaseV1(input: {
  scope: WorkspaceScope
  expectedRevision: number
  label?: string
  expectedManuscriptHash?: string
  expectedWorkUpdatedAt?: number
  assertCommitAuthority?: () => Promise<void>
}): Promise<CreationReleaseV1 & { id: number }> {
  const [production, snapshot, report, sourceGuard] = await Promise.all([
    ensureShortNovelProductionV1(input.scope),
    buildShortNovelManuscriptSnapshotV1(input.scope),
    inspectShortNovelCompletionV1(input.scope),
    readShortNovelSourceGuardV1(input.scope),
  ])
  if (production.revision !== input.expectedRevision
    || (input.expectedManuscriptHash !== undefined && snapshot.manuscriptHash !== input.expectedManuscriptHash)
    || (input.expectedWorkUpdatedAt !== undefined && snapshot.work.updatedAt !== input.expectedWorkUpdatedAt)) {
    throw new ShortNovelPublicationConflictError(new ProjectCopyText('/source_c37c12a0683f3f746086a6e9', '[short-novel] 生产状态或手稿已变化，请刷新后发布'))
  }
  if (!report.ready || !production.brief || !production.storyDesign || !production.latestReview || !production.reviewedManuscriptHash) throw new ShortNovelCompletionGateErrorV1(report.blockerNotices ?? [])
  const priorReleases = (await db.creationReleases.where('workId').equals(input.scope.workId).toArray())
    .filter(row => row.productKind === 'short-novel')
  const latest = priorReleases.sort((left, right) => right.version - left.version)[0]
  const version = (latest?.version ?? 0) + 1
  const now = Date.now()
  const manifest: ShortNovelReleaseManifestV1 = {
    schema: 'storyforge.short-novel-release', version: 1, productKind: 'short-novel',
    work: { code: snapshot.work.code, title: snapshot.work.title, description: snapshot.work.description, genres: [...snapshot.work.genres], targetWordCount: snapshot.work.targetWordCount },
    production: { revision: production.revision, brief: production.brief, storyDesign: production.storyDesign, review: production.latestReview, reviewedManuscriptHash: production.reviewedManuscriptHash },
    chapters: snapshot.chapters,
    manuscriptHash: snapshot.manuscriptHash,
    createdAt: now,
  }
  const manifestJson = canonicalStringify(manifest)
  const contentHash = await hashCanonicalValue(manifest)
  return db.transaction('rw', scopeTransactionTables(db.shortNovelProductions, db.creationReleases, db.chapters, db.outlineNodes), async () => {
    const current = await db.shortNovelProductions.where('workId').equals(input.scope.workId).first()
    if (!current?.id || current.revision !== input.expectedRevision) throw new ShortNovelPublicationConflictError(new ProjectCopyText('/source_d1d9fc83a1f62bce63cbc063', '[short-novel] 发布期间生产状态发生变化'))
    if (await readShortNovelSourceGuardV1(input.scope) !== sourceGuard
      || (input.expectedWorkUpdatedAt !== undefined && (await db.works.get(input.scope.workId))?.updatedAt !== input.expectedWorkUpdatedAt)) {
      throw new ShortNovelPublicationConflictError(new ProjectCopyText('/source_e061e5ccf419bf66dee27fc7', '[short-novel] 发布期间手稿发生变化'))
    }
    const currentLatest = await db.creationReleases.where('[workId+productKind+version]').equals([input.scope.workId, 'short-novel', version]).first()
    if (currentLatest) throw new ShortNovelPublicationConflictError(new ProjectCopyText('/source_e3f5626ab289d694f84f2fdb', '[short-novel] 发布版本发生并发冲突'))
    if (input.assertCommitAuthority) await input.assertCommitAuthority()
    const row: CreationReleaseV1 = { projectId: input.scope.projectId, worldId: input.scope.worldId, workId: input.scope.workId, productKind: 'short-novel', version, label: input.label?.trim() || `${snapshot.work.title} v${version}`, parentReleaseId: latest?.id ?? null, sourceRevision: production.revision, manifestJson, contentHash, createdAt: now }
    const id = await db.creationReleases.add(row) as number
    await db.shortNovelProductions.update(current.id, { currentReleaseId: id, phase: 'complete', revision: current.revision + 1, updatedAt: now })
    await db.works.update(input.scope.workId, { status: 'completed', currentWordCount: report.wordCount, updatedAt: now })
    if (input.assertCommitAuthority) await input.assertCommitAuthority()
    return { ...row, id }
  })
}

export async function reopenShortNovelProductionV1(input: { scope: WorkspaceScope; expectedRevision: number }): Promise<ShortNovelProductionV1 & { id: number }> {
  return updateProductionV1({ scope: input.scope, expectedRevision: input.expectedRevision, patch: { phase: 'review' } })
}

export async function listShortNovelReleasesV1(scope: WorkspaceScope): Promise<CreationReleaseV1[]> {
  return (await db.creationReleases.where('workId').equals(scope.workId).toArray())
    .filter(row => row.projectId === scope.projectId && row.worldId === scope.worldId && row.productKind === 'short-novel')
    .sort((left, right) => right.version - left.version)
}

export async function readShortNovelReleaseManifestV1(scope: WorkspaceScope, releaseId: number): Promise<ShortNovelReleaseManifestV1> {
  const release = await db.creationReleases.get(releaseId)
  if (!release || release.projectId !== scope.projectId || release.worldId !== scope.worldId || release.workId !== scope.workId || release.productKind !== 'short-novel') throw new ShortNovelMessageErrorV1('service_readShortNovelReleaseManifestV1_9bf680')
  const work = await db.works.get(scope.workId)
  if (!work) throw new ShortNovelMessageErrorV1('service_readShortNovelReleaseManifestV1_d2b19b')
  const manifest = await parseAndVerifyCreationReleaseManifestV1(release, work.code) as unknown as ShortNovelReleaseManifestV1
  if (manifest.production?.revision !== release.sourceRevision) throw new ShortNovelMessageErrorV1('service_readShortNovelReleaseManifestV1_e24879')
  return manifest
}

function htmlToMarkdown(html: string): string {
  // 富文本正文把每个作者段落保存为独立块；无论原始模型使用单换行还是
  // 空行分段，Markdown 都必须恢复为空行分隔的可读段落。
  return htmlToPlainText(html).split(/\n+/).map(paragraph => paragraph.trim()).filter(Boolean).join('\n\n')
}

export function renderShortNovelReleaseMarkdownV1(manifest: ShortNovelReleaseManifestV1): string {
  return [`# ${manifest.work.title}`, '', ...manifest.chapters.flatMap(chapter => [`## ${chapter.title}`, '', htmlToMarkdown(chapter.contentHtml), ''])].join('\n').trim()
}

export function renderShortNovelReleaseTextV1(manifest: ShortNovelReleaseManifestV1): string {
  return [manifest.work.title, '', ...manifest.chapters.flatMap(chapter => [chapter.title, '', htmlToPlainText(chapter.contentHtml), ''])].join('\n').trim()
}

export function renderShortNovelReleaseJsonV1(manifest: ShortNovelReleaseManifestV1): string {
  return JSON.stringify(manifest, null, 2)
}

export function reviewIssueForChapter(review: ShortNovelReviewV1 | null, chapterKey: string): ShortNovelReviewIssueV1[] {
  return review?.issues.filter(issue => issue.chapterKeys.includes(chapterKey)) ?? []
}
