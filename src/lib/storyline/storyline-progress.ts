import { joinProjectCopyMessages } from '../../i18n/project-copy-value'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { formatProjectCopyText as sfInstructionText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { formatStoryProgressContext, type StoryProgressPresentationV1 } from './progress-context-text'
/**
 * Phase 39 · 动态故事线进度。
 *
 * StoryArc / StoryStage 是作者维护的静态闭集；模型只能把一章正文映射到闭集，
 * 结果先停留在内存候选，作者调用 accept* 后才经 adopt() 写入权威表。
 */
import type { Transaction } from 'dexie'
import type {
  ChatMessage,
  Chapter,
  StoryArc,
  StoryStage,
  StorylineCrossing,
  StorylineProgress,
  StorylineProgressStatus,
  WorkspaceScope,
} from '../types'
import { STORYLINE_PROGRESS_STATUSES, parseStages } from '../types'
import { adopt } from '../registry/adopt'
import { db } from '../db/schema'
import { htmlToPlainText } from '../utils/html'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import {
  assertRecordInScope,
  assertWorkContentRevisionRowInTransactionV1,
  readOwnedRows,
  readWorkContentRevisionRowsInTransactionV1,
  resolveReadScopeLike,
  resolveScope,
  scopeTransactionTables,
} from '../workspace/scope'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'

export interface StorylineProgressCandidate {
  kind: 'progress'
  arcId: number
  currentStageId: string | null
  status: StorylineProgressStatus
  progressNote: string
  involvedEntities: string[]
  evidenceQuote: string
}

export interface StorylineCrossingCandidate {
  kind: 'crossing'
  arcIdA: number
  arcIdB: number
  note: string
  evidenceQuote: string
}

export interface NewStorylineCandidate {
  kind: 'new-arc'
  name: string
  arcType: 'main' | 'sub'
  description: string
  evidenceQuote: string
}

export interface StorylineAnalysisCandidates {
  progress: StorylineProgressCandidate[]
  crossings: StorylineCrossingCandidate[]
  newArcs: NewStorylineCandidate[]
}

type ArcBoundary = Pick<StoryArc, 'id' | 'name' | 'type' | 'description' | 'stages'>

export function buildStorylineProgressPrompt(args: {
  chapterTitle: string
  chapterContent: string
  arcs: ArcBoundary[]
  evidenceAnchors?: readonly { anchorId: string; quote: string }[]
  instructionLocale?: LangCode
}): ChatMessage[] {
  const sfInstructionLocale = args.instructionLocale
  const exampleArcId = args.arcs[0]?.id ?? 1
  const exampleStageId = args.arcs[0] ? parseStages(args.arcs[0].stages)[0]?.id ?? null : null
  const proof = args.evidenceAnchors ? { anchorId: args.evidenceAnchors[0]?.anchorId ?? '' } : { quote: sfInstructionText(sfInstructionLocale,"/source_6a357577c8e3b67a0b0edf8b",'正文中的连续原文') }
  const proofField = args.evidenceAnchors ? 'anchorId' : 'quote'
  const crossingExample = args.arcs.length > 1
    ? [{ arcIdA: exampleArcId, arcIdB: args.arcs[1].id, note: sfInstructionText(sfInstructionLocale,"/source_4674f7d52f71bd55f977f8fc",'两线在本章如何互相影响'), ...proof }]
    : []
  const example = { progress: [{ arcId: exampleArcId, currentStageId: exampleStageId, status: 'active', progressNote: sfInstructionText(sfInstructionLocale,"/source_7661f6d66b3ebb422fccede1",'本章如何推进'), involvedEntities: [sfInstructionText(sfInstructionLocale,"/source_cfc0de608d3ce9564fc94156",'正文实体名')], ...proof }], crossings: crossingExample, newArcs: [{ name: sfInstructionText(sfInstructionLocale,"/source_a839939c83c95852fb74926d",'疑似新故事线'), type: 'sub', description: sfInstructionText(sfInstructionLocale,"/source_41a0c8a17517bb2e649695a1",'为什么值得登记'), ...proof }] }
  const registry = args.arcs.map(arc => ({
    id: arc.id,
    name: arc.name,
    type: arc.type,
    description: arc.description ?? '',
    stages: parseStages(arc.stages).map(stage => ({
      id: stage.id,
      title: stage.title,
      description: stage.description,
    })),
  }))
  return [
    {
      role: 'system',
      content: ((sfPromptP03,sfPromptP12,sfPromptP22,sfPromptP32,sfPromptP4)=>sfInstructionText(sfInstructionLocale,"/source_d53e21e34690959f891d09db",`你是小说故事线映射器，执行协议storyline-progress-model-v${sfPromptP03}。你只能分析正文如何推进作者已经登记的故事线，不得把推测当事实。

输出严格 JSON，不要 Markdown：
${sfPromptP12}
以上只说明字段形状，不证明本章有推进；不能复制占位文字或编造证据。每项只使用示例所列字段。progress的status只选dormant/active/climax/resolved/abandoned之一。crossings每项必须有数字arcIdA、数字arcIdB、非空note及${sfPromptP22}；仅有一条登记线时crossings必须为空。newArcs每项必须有name、type(main或sub)、description及${sfPromptP32}。

硬规则：
1. progress/crossings 只能使用登记清单里的数字 arcId，不能填写名称或资源UID；currentStageId只能逐字使用该线的阶段ID或JSON null，不得改名为phaseId；
2. ${sfPromptP4}
3. 同一条线本章最多一个progress，把多个推进点合并在同一progressNote，只选一段最有代表性的证据；禁止按多个证据重复返回同一个arcId。交汇必须是两条不同的已登记线；
4. 新线不得冒充已登记线；只能放 newArcs，后续由作者另行确认创建；
5. 没有可靠映射时返回三个空数组，宁缺毋滥。`,{p0:sfPromptP03,p1:sfPromptP12,p2:sfPromptP22,p3:sfPromptP32,p4:sfPromptP4}))(`${(args.evidenceAnchors ? 3 : 2)}`,`${(JSON.stringify(example, null, 2))}`,`${(proofField)}`,`${(proofField)}`,`${(args.evidenceAnchors ? sfInstructionText(sfInstructionLocale,"/source_71c56d8b062b2284091f34ae",'anchorId只能从当前原文定位目录选择一个准确编号，由程序取得逐字引文；不要自行复制quote、拼接片段或返回evidence/hint，编号不能猜。') : sfInstructionText(sfInstructionLocale,"/source_bae3df8cbeb98ee8ad6b6e22",'quote必须是正文中一段连续逐字原文，不得用省略号拼接、改写或补字；不能改名为evidence或hint，没有逐字证据就不要输出；'))}`),
    },
    {
      role: 'user',
      content: ((sfPromptP0,sfPromptP1,sfPromptP2,sfPromptP3)=>sfInstructionText(sfInstructionLocale,"/source_cd36efeb97fd0bdeefda1286",`【已登记故事线闭集】\n${sfPromptP0}\n\n【章节】${sfPromptP1}\n\n【正文】\n${sfPromptP2}${sfPromptP3}\n\n请输出 JSON：`,{p0:sfPromptP0,p1:sfPromptP1,p2:sfPromptP2,p3:sfPromptP3}))(`${(JSON.stringify(registry))}`,`${(args.chapterTitle)}`,`${(args.chapterContent)}`,`${(args.evidenceAnchors ? ((sfPromptP02)=>sfInstructionText(sfInstructionLocale,"/source_fccbc9fedc24ce8219b2e1cc",`\n\n【原文定位目录】\n${sfPromptP02}`,{p0:sfPromptP02}))(`${(JSON.stringify(args.evidenceAnchors))}`) : '')}`),
    },
  ]
}

export function parseStorylineProgressResult(args: {
  raw: string
  chapterContent: string
  arcs: ArcBoundary[]
}): StorylineAnalysisCandidates {
  const empty: StorylineAnalysisCandidates = { progress: [], crossings: [], newArcs: [] }
  const start = args.raw.indexOf('{')
  const end = args.raw.lastIndexOf('}')
  if (start < 0 || end <= start) return empty

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(args.raw.slice(start, end + 1)) as Record<string, unknown>
  } catch {
    return empty
  }

  const arcsById = new Map<number, { arc: ArcBoundary; stages: Map<string, StoryStage> }>()
  const registeredNames = new Set<string>()
  for (const arc of args.arcs) {
    if (arc.id == null) continue
    arcsById.set(arc.id, {
      arc,
      stages: new Map(parseStages(arc.stages).map(stage => [stage.id, stage])),
    })
    registeredNames.add(normalizeName(arc.name))
  }

  const seenProgress = new Set<number>()
  const progress = arrayOfRecords(parsed.progress).flatMap((item): StorylineProgressCandidate[] => {
    const arcId = finiteId(item.arcId)
    const boundary = arcId == null ? undefined : arcsById.get(arcId)
    const status = String(item.status ?? '').trim() as StorylineProgressStatus
    const quote = String(item.quote ?? '').trim()
    const note = String(item.progressNote ?? '').trim()
    const stageIdRaw = item.currentStageId == null ? null : String(item.currentStageId).trim()
    const stageId = stageIdRaw || null
    if (
      arcId == null || !boundary || seenProgress.has(arcId)
      || !STORYLINE_PROGRESS_STATUSES.includes(status)
      || !note || !isExactQuote(args.chapterContent, quote)
      || (stageId != null && !boundary.stages.has(stageId))
    ) return []
    seenProgress.add(arcId)
    return [{
      kind: 'progress',
      arcId,
      currentStageId: stageId,
      status,
      progressNote: note,
      involvedEntities: cleanStringArray(item.involvedEntities).slice(0, 20),
      evidenceQuote: quote,
    }]
  })

  const seenCrossings = new Set<string>()
  const crossings = arrayOfRecords(parsed.crossings).flatMap((item): StorylineCrossingCandidate[] => {
    const rawA = finiteId(item.arcIdA)
    const rawB = finiteId(item.arcIdB)
    const note = String(item.note ?? '').trim()
    const quote = String(item.quote ?? '').trim()
    if (
      rawA == null || rawB == null || rawA === rawB
      || !arcsById.has(rawA) || !arcsById.has(rawB)
      || !note || !isExactQuote(args.chapterContent, quote)
    ) return []
    const [arcIdA, arcIdB] = rawA < rawB ? [rawA, rawB] : [rawB, rawA]
    const key = `${arcIdA}:${arcIdB}`
    if (seenCrossings.has(key)) return []
    seenCrossings.add(key)
    return [{ kind: 'crossing', arcIdA, arcIdB, note, evidenceQuote: quote }]
  })

  const seenNewNames = new Set<string>()
  const newArcs = arrayOfRecords(parsed.newArcs).flatMap((item): NewStorylineCandidate[] => {
    const name = String(item.name ?? '').trim()
    const description = String(item.description ?? '').trim()
    const evidenceQuote = String(item.quote ?? '').trim()
    const arcType = String(item.type ?? '').trim() as 'main' | 'sub'
    const key = normalizeName(name)
    if (
      !name || !description || (arcType !== 'main' && arcType !== 'sub')
      || !isExactQuote(args.chapterContent, evidenceQuote)
      || registeredNames.has(key) || seenNewNames.has(key)
    ) return []
    seenNewNames.add(key)
    return [{ kind: 'new-arc', name, arcType, description, evidenceQuote }]
  })

  return { progress, crossings, newArcs }
}

const CANONICAL_STORYLINE_ROOT_FIELDS = ['progress', 'crossings', 'newArcs'] as const
const CANONICAL_STORYLINE_ROW_FIELDS = {
  progress: ['kind', 'arcId', 'currentStageId', 'status', 'progressNote', 'involvedEntities', 'evidenceQuote'],
  crossings: ['kind', 'arcIdA', 'arcIdB', 'note', 'evidenceQuote'],
  newArcs: ['kind', 'name', 'arcType', 'description', 'evidenceQuote'],
} as const

function assertExactCandidateRecord(
  value: unknown,
  allowed: readonly string[],
  label: string | SfProjectCopyFragment,
): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ((sfErrorP06) => new SfProjectCopyError("/source_4a747097b1adff315666fc8a", `${sfErrorP06} 必须是对象。`, {p0: sfErrorP06}))(sfCopyParameter(label))
  }
  const keys = Object.keys(value)
  const unknown = keys.filter(key => !allowed.includes(key))
  const missing = allowed.filter(key => !(key in value))
  if (unknown.length || missing.length) {
    throw ((sfErrorP05, sfErrorP13) => new SfProjectCopyError("/source_379542de1d96ba5f42430b94", `${sfErrorP05} 字段不符合当前契约：${sfErrorP13}。`, {p0: sfErrorP05, p1: sfErrorP13}))(sfCopyParameter(label), joinProjectCopyMessages([
      ...(unknown.length ? [new SfProjectCopyText('/source_e42191d6a474ba39f490c9c6', `未知 ${unknown.join('、')}`, { p0: String(unknown.join('、')) })] : []),
      ...(missing.length ? [new SfProjectCopyText('/source_a1d4ffd0d018d779e11123d1', `缺少 ${missing.join('、')}`, { p0: String(missing.join('、')) })] : []),
    ], '；'))
  }
}

/** Parse the single current editable/persisted storyline candidate shape. */
export function parseCanonicalStorylineCandidateV1(value: unknown): StorylineAnalysisCandidates {
  assertExactCandidateRecord(value, CANONICAL_STORYLINE_ROOT_FIELDS, new SfProjectCopyText("/source_26b8b0df893d815b864e81a4",'故事线候选'))
  const root = value as Record<string, unknown>
  for (const key of CANONICAL_STORYLINE_ROOT_FIELDS) {
    if (!Array.isArray(root[key])) throw ((sfErrorP04) => new SfProjectCopyError("/source_66656edff0c5932ce3577faa", `故事线候选.${sfErrorP04} 必须是数组。`, {p0: sfErrorP04}))(`${(key)}`)
    root[key].forEach((row, index) => {
      assertExactCandidateRecord(row, CANONICAL_STORYLINE_ROW_FIELDS[key], ((sfDetailP0,sfDetailP1)=>new SfProjectCopyText("/source_d02ab949e08e9240db7de668",`故事线候选.${sfDetailP0}[${sfDetailP1}]`,{p0:sfDetailP0,p1:sfDetailP1}))(sfCopyParameter(key),sfCopyParameter(index)))
    })
  }
  return value as unknown as StorylineAnalysisCandidates
}

/** Revalidate an edited/restored canonical candidate against current Canon. */
export function validateCanonicalStorylineCandidateV1(args: {
  candidate: unknown
  chapterContent: string
  arcs: ArcBoundary[]
}): StorylineAnalysisCandidates {
  const candidate = parseCanonicalStorylineCandidateV1(args.candidate)
  const wire = {
    progress: candidate.progress.map(item => ({
      arcId: item.arcId,
      currentStageId: item.currentStageId,
      status: item.status,
      progressNote: item.progressNote,
      involvedEntities: item.involvedEntities,
      quote: item.evidenceQuote,
    })),
    crossings: candidate.crossings.map(item => ({
      arcIdA: item.arcIdA,
      arcIdB: item.arcIdB,
      note: item.note,
      quote: item.evidenceQuote,
    })),
    newArcs: candidate.newArcs.map(item => ({
      name: item.name,
      type: item.arcType,
      description: item.description,
      quote: item.evidenceQuote,
    })),
  }
  const validated = parseStorylineProgressResult({
    raw: JSON.stringify(wire),
    chapterContent: args.chapterContent,
    arcs: args.arcs,
  })
  if (
    validated.progress.length !== candidate.progress.length
    || validated.crossings.length !== candidate.crossings.length
    || validated.newArcs.length !== candidate.newArcs.length
  ) throw new SfProjectCopyError("/source_8892336471acb3554e7d9d4b", '故事线候选没有通过当前闭集或逐字证据校验。')
  return validated
}

export async function acceptStorylineProgressCandidate(args: {
  projectId: number
  chapterId: number
  candidate: StorylineProgressCandidate
  scope?: WorkspaceScope
}): Promise<number> {
  const scope = await resolveScope({ projectId: args.projectId, scope: args.scope })
  const chapter = await assertChapterEvidence(
    scope,
    args.chapterId,
    args.candidate.evidenceQuote,
  )
  await assertArcStageBoundary(scope, args.candidate.arcId, args.candidate.currentStageId)
  const existing = (await readOwnedRows<StorylineProgress>(scope, 'storylineProgress', { owner: 'work' }))
    .find(row => row.arcId === args.candidate.arcId)
  const result = await adopt({
    projectId: args.projectId,
    scope,
    target: 'storylineProgress',
    mode: existing?.id != null ? 'replace' : 'add',
    ...(existing?.id != null ? { recordId: existing.id } : {}),
    data: {
      arcId: args.candidate.arcId,
      currentStageId: args.candidate.currentStageId,
      status: args.candidate.status,
      progressNote: args.candidate.progressNote,
      lastActiveChapterId: args.chapterId,
      lastActiveChapterTitle: chapter.title,
      involvedEntities: args.candidate.involvedEntities,
      evidenceQuote: args.candidate.evidenceQuote,
    },
  })
  return requireWrittenId(result, new SfProjectCopyText("/source_3a54c8a9474f7d42e52d16dd",'故事线进度'))
}

export async function acceptStorylineCrossingCandidate(args: {
  projectId: number
  chapterId: number
  candidate: StorylineCrossingCandidate
  scope?: WorkspaceScope
}): Promise<number> {
  const scope = await resolveScope({ projectId: args.projectId, scope: args.scope })
  if (args.candidate.arcIdA === args.candidate.arcIdB) throw new SfProjectCopyError("/source_97c4f880c4612c9784bde85c", '故事线不能与自身交汇')
  const chapter = await assertChapterEvidence(
    scope,
    args.chapterId,
    args.candidate.evidenceQuote,
  )
  await Promise.all([
    assertArcStageBoundary(scope, args.candidate.arcIdA, null),
    assertArcStageBoundary(scope, args.candidate.arcIdB, null),
  ])
  const [arcIdA, arcIdB] = args.candidate.arcIdA < args.candidate.arcIdB
    ? [args.candidate.arcIdA, args.candidate.arcIdB]
    : [args.candidate.arcIdB, args.candidate.arcIdA]
  const result = await adopt({
    projectId: args.projectId,
    scope,
    target: 'storylineCrossings',
    mode: 'add',
    data: {
      arcIdA,
      arcIdB,
      chapterId: args.chapterId,
      chapterTitle: chapter.title,
      note: args.candidate.note,
      evidenceQuote: args.candidate.evidenceQuote,
    },
  })
  return requireWrittenId(result, new SfForwardedCopy("/source_c7ec94d7d53a7cc91289ff18",'故事线交汇'))
}

/** 新故事线候选仍需作者单独确认；创建后只进入静态登记，不自动采纳动态进度。 */
export async function acceptNewStorylineCandidate(args: {
  projectId: number
  candidate: NewStorylineCandidate
  scope?: WorkspaceScope
}): Promise<number> {
  const scope = await resolveScope({ projectId: args.projectId, scope: args.scope })
  const existing = await readOwnedRows<StoryArc>(scope, 'storyArcs', { owner: 'work' })
  if (existing.some(arc => normalizeName(arc.name) === normalizeName(args.candidate.name))) {
    throw new SfProjectCopyError("/source_06a353e4a36930e44fb4290c", '同名故事线已登记，请重新映射后再处理')
  }
  const result = await adopt({
    projectId: args.projectId,
    scope,
    target: 'storyArcs',
    mode: 'add',
    data: {
      name: args.candidate.name,
      type: args.candidate.arcType,
      description: args.candidate.description,
      stages: [],
    },
  })
  return requireWrittenId(result, new SfProjectCopyText("/source_31238cb6ae55686913d7cf46",'新故事线'))
}

/**
 * Durable storyline mapping adoption. A single author confirmation commits the
 * complete mapping candidate through the existing adoption registry. New arcs
 * remain static registrations; they do not receive progress automatically.
 */
export async function adoptStorylineAnalysisCandidates(args: {
  projectId: number
  chapterId: number
  snapshot: { serialized: string; chapterContentHash: string; arcs: ArcBoundary[] }
  candidate: StorylineAnalysisCandidates
  scope?: WorkspaceScope
}, transaction?: Transaction): Promise<Awaited<ReturnType<typeof adopt>>> {
  const scope = await resolveScope({ projectId: args.projectId, scope: args.scope }, transaction)
  const chapter = await assertChapterEvidence(scope, args.chapterId, firstEvidenceQuote(args.candidate), transaction)
  const content = htmlToPlainText(chapter.content || '').trim()
  const contentHash = transaction ? hashCanonicalValueInTransactionV1(content) : await hashStorylineContent(content)
  if (contentHash !== args.snapshot.chapterContentHash) {
    throw new SfProjectCopyError("/source_cb7f5a0910f19f77727f1a4e", '正文已变化，候选证据不再成立，请重新映射')
  }
  const arcs = await (transaction ? readWorkContentRevisionRowsInTransactionV1<StoryArc>(transaction, scope, 'storyArcs', { owner: 'work' })
    : readOwnedRows<StoryArc>(scope, 'storyArcs', { owner: 'work' }))
  const parsed = validateCanonicalStorylineCandidateV1({
    candidate: args.candidate,
    chapterContent: content,
    arcs,
  })
  if (
    parsed.progress.length + parsed.crossings.length + parsed.newArcs.length === 0
  ) throw new SfProjectCopyError("/source_e3e9d52d5e84325f6ec3af81", '故事线候选没有通过确定性证据校验。')
  const caller = transaction && { transaction, bindChapterOrganizationTransaction: true as const }
  const write = async () => {
    const results: Awaited<ReturnType<typeof adopt>>[] = []
    for (const candidate of parsed.progress) {
      await assertArcStageBoundary(scope, candidate.arcId, candidate.currentStageId, transaction)
      const existing = (await (transaction ? readWorkContentRevisionRowsInTransactionV1<StorylineProgress>(transaction, scope, 'storylineProgress', { owner: 'work' })
        : readOwnedRows<StorylineProgress>(scope, 'storylineProgress', { owner: 'work' })))
        .find(row => row.arcId === candidate.arcId)
      results.push(assertCommittedAdoptResult(await adopt({
        projectId: args.projectId,
        scope,
        target: 'storylineProgress',
        mode: existing?.id != null ? 'replace' : 'add',
        ...(existing?.id != null ? { recordId: existing.id } : {}),
        data: {
          arcId: candidate.arcId,
          currentStageId: candidate.currentStageId,
          status: candidate.status,
          progressNote: candidate.progressNote,
          lastActiveChapterId: args.chapterId,
          lastActiveChapterTitle: chapter.title,
          involvedEntities: candidate.involvedEntities,
          evidenceQuote: candidate.evidenceQuote,
        },
      }, caller), new SfProjectCopyText("/source_3a54c8a9474f7d42e52d16dd",'故事线进度')))
    }
    for (const candidate of parsed.crossings) {
      if (candidate.arcIdA === candidate.arcIdB) throw new SfProjectCopyError("/source_97c4f880c4612c9784bde85c", '故事线不能与自身交汇')
      await assertArcStageBoundary(scope, candidate.arcIdA, null, transaction)
      await assertArcStageBoundary(scope, candidate.arcIdB, null, transaction)
      const [arcIdA, arcIdB] = candidate.arcIdA < candidate.arcIdB
        ? [candidate.arcIdA, candidate.arcIdB]
        : [candidate.arcIdB, candidate.arcIdA]
      results.push(assertCommittedAdoptResult(await adopt({
        projectId: args.projectId,
        scope,
        target: 'storylineCrossings',
        mode: 'add',
        data: {
          arcIdA,
          arcIdB,
          chapterId: args.chapterId,
          chapterTitle: chapter.title,
          note: candidate.note,
          evidenceQuote: candidate.evidenceQuote,
        },
      }, caller), new SfForwardedCopy("/source_c7ec94d7d53a7cc91289ff18",'故事线交汇')))
    }
    const existingNames = new Set(arcs.map(arc => normalizeName(arc.name)))
    for (const candidate of parsed.newArcs) {
      const key = normalizeName(candidate.name)
      if (existingNames.has(key)) throw ((sfErrorP03) => new SfProjectCopyError("/source_27b3ac81f78909f8cf3290a3", `同名故事线“${sfErrorP03}”已登记，请重新映射。`, {p0: sfErrorP03}))(`${(candidate.name)}`)
      existingNames.add(key)
      results.push(assertCommittedAdoptResult(await adopt({
        projectId: args.projectId,
        scope,
        target: 'storyArcs',
        mode: 'add',
        data: {
          name: candidate.name,
          type: candidate.arcType,
          description: candidate.description,
          stages: [],
        },
      }, caller), new SfProjectCopyText("/source_31238cb6ae55686913d7cf46",'新故事线')))
    }
    return mergeAdoptResults(results)
  }
  return transaction ? write() : db.transaction('rw', scopeTransactionTables(db.storylineProgress, db.storylineCrossings, db.storyArcs, db.chapters), write)
}

export async function readStorylineProgressContext(
  projectId: number,
  chapterId?: number | null,
  scope?: WorkspaceScope,
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): Promise<string> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const [arcs, rawProgress, rawCrossings, chapters, outlineNodes] = await Promise.all([
    readOwnedRows<StoryArc>(resolved, 'storyArcs', { owner: 'work' }),
    readOwnedRows<StorylineProgress>(resolved, 'storylineProgress', { owner: 'work' }),
    readOwnedRows<StorylineCrossing>(resolved, 'storylineCrossings', { owner: 'work' }),
    chapterId != null ? readOwnedRows<any>(resolved, 'chapters', { owner: 'work' }) : Promise.resolve([]),
    chapterId != null ? readOwnedRows<any>(resolved, 'outlineNodes', { owner: 'work' }) : Promise.resolve([]),
  ])
  let progress = rawProgress
  let crossings = rawCrossings
  if (chapterId != null) {
    const { sequence } = resolveCanonicalChapterSequence(outlineNodes, chapters)
    const orderOf = new Map<number, number>()
    sequence.forEach((entry, index) => {
      if (entry.chapter.id != null) orderOf.set(entry.chapter.id, index)
    })
    const currentOrder = orderOf.get(chapterId)
    if (currentOrder == null) return ''
    progress = rawProgress.filter(row => {
      if (row.lastActiveChapterId == null) return false
      const order = orderOf.get(row.lastActiveChapterId)
      return order != null && order <= currentOrder
    })
    crossings = rawCrossings.filter(row => {
      if (row.chapterId == null) return false
      const order = orderOf.get(row.chapterId)
      return order != null && order <= currentOrder
    })
  }
  if (!progress.length && !crossings.length) return ''
  const arcsById = new Map(arcs.filter(arc => arc.id != null).map(arc => [arc.id!, arc]))
  const presentation: StoryProgressPresentationV1 = { progress: [], crossings: [], showCrossings: crossings.length > 0 }
  for (const row of progress) {
    const arc = arcsById.get(row.arcId)
    if (!arc) continue
    const stage = parseStages(arc.stages, t).find(item => item.id === row.currentStageId)
    const entities = parseEntityNames(row.involvedEntities)
    presentation.progress.push({ name: arc.name, status: row.status, stage: stage?.title, note: row.progressNote, entities, recent: row.lastActiveChapterTitle || undefined })
  }
  if (crossings.length) {
    for (const row of crossings.slice(-40)) {
      const a = arcsById.get(row.arcIdA)
      const b = arcsById.get(row.arcIdB)
      if (!a || !b) continue
      presentation.crossings.push({ a: a.name, b: b.name, chapter: row.chapterTitle || undefined, note: row.note })
    }
  }
  return formatStoryProgressContext(presentation, t)
}

async function assertArcStageBoundary(scope: WorkspaceScope, arcId: number, stageId: string | null, transaction?: Transaction): Promise<void> {
  const table = transaction?.table<StoryArc, number>(db.storyArcs.name) ?? db.storyArcs
  const arc = await table.get(arcId)
  if (!arc || !(transaction ? await assertWorkContentRevisionRowInTransactionV1(transaction, scope, 'storyArcs', arc, { owner: 'work' })
    : await assertRecordInScope(scope, 'storyArcs', arc, { owner: 'work' }))) {
    throw new SfProjectCopyError("/source_1528e08634d265c43cd26ad2", '故事线不存在或不属于当前作品')
  }
  if (stageId != null && !parseStages(arc.stages).some(stage => stage.id === stageId)) {
    throw new SfProjectCopyError("/source_98e02ed27d7dbecbb1784a89", '阶段不属于目标故事线')
  }
}

async function assertChapterEvidence(scope: WorkspaceScope, chapterId: number, quote: string, transaction?: Transaction) {
  const table = transaction?.table<Chapter, number>(db.chapters.name) ?? db.chapters
  const chapter = await table.get(chapterId)
  if (!chapter || !(transaction ? await assertWorkContentRevisionRowInTransactionV1(transaction, scope, 'chapters', chapter, { owner: 'work' })
    : await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' }))) {
    throw new SfProjectCopyError("/source_85a633104574224b87bbbb7d", '章节不存在或不属于当前作品')
  }
  const content = htmlToPlainText(chapter.content || '')
  if (!isExactQuote(content, quote)) throw new SfProjectCopyError("/source_cb7f5a0910f19f77727f1a4e", '正文已变化，候选证据不再成立，请重新映射')
  return chapter
}

function requireWrittenId(result: Awaited<ReturnType<typeof adopt>>, label: string | SfProjectCopyFragment): number {
  const id = result.written[0]?.id
  if (id == null) {
    const reason = result.skipped[0]?.reason
      || result.fkErrors.map(item => `${item.field}=${String(item.refValue)}`).join(', ')
      || new SfProjectCopyText('/source_a1a9da9ee6ed040160b2b2f4', '未知原因')
    throw ((sfErrorP02, sfErrorP12) => new SfProjectCopyError("/source_69524c1b3179749f62f78c1a", `${sfErrorP02}采纳失败：${sfErrorP12}`, {p0: sfErrorP02, p1: sfErrorP12}))(sfCopyParameter(label), reason)
  }
  return id
}

function arrayOfRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
    : []
}

function finiteId(value: unknown): number | null {
  const id = typeof value === 'number' ? value : Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

function cleanStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.map(item => String(item).trim()).filter(Boolean))]
}

function parseEntityNames(value: string): string[] {
  try {
    return cleanStringArray(JSON.parse(value))
  } catch {
    return []
  }
}

function isExactQuote(content: string, quote: string): boolean {
  return quote.length > 0 && content.includes(quote)
}

function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase()
}

function firstEvidenceQuote(candidate: StorylineAnalysisCandidates): string {
  return candidate.progress[0]?.evidenceQuote
    || candidate.crossings[0]?.evidenceQuote
    || candidate.newArcs[0]?.evidenceQuote
    || ''
}

async function hashStorylineContent(content: string): Promise<string> {
  return hashCanonicalValue(content)
}

function mergeAdoptResults(results: Awaited<ReturnType<typeof adopt>>[]): Awaited<ReturnType<typeof adopt>> {
  return results.reduce((merged, result) => ({
    ...merged,
    written: [...merged.written, ...result.written],
    skipped: [...merged.skipped, ...result.skipped],
    unknown: [...merged.unknown, ...result.unknown],
    typeErrors: [...merged.typeErrors, ...result.typeErrors],
    fkErrors: [...merged.fkErrors, ...result.fkErrors],
  }), {
    written: [],
    skipped: [],
    unknown: [],
    typeErrors: [],
    fkErrors: [],
  } as Awaited<ReturnType<typeof adopt>>)
}

function assertCommittedAdoptResult(
  result: Awaited<ReturnType<typeof adopt>>,
  label: string | SfProjectCopyFragment,
): Awaited<ReturnType<typeof adopt>> {
  if (
    result.written.length !== 1
    || result.skipped.length > 0
    || result.unknown.length > 0
    || result.typeErrors.length > 0
    || result.fkErrors.length > 0
  ) {
    const reason = result.skipped[0]?.reason
      ?? result.unknown[0]
      ?? result.typeErrors[0]?.field
      ?? (result.fkErrors[0]
        ? `${result.fkErrors[0].field}=${String(result.fkErrors[0].refValue)}`
        : undefined)
      ?? getProjectCopy().text('/source_a1a9da9ee6ed040160b2b2f4')
    throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_dd54e8ffb7d9e0ce27efb93f", `${sfErrorP0}采纳未完整写入：${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(sfCopyParameter(label), `${(reason)}`)
  }
  return result
}

export type { StorylineProgress, StorylineCrossing }
