import Dexie, { type Table, type Transaction } from 'dexie'
import { chapterPostAdoptionChainStateV1, readLatestChapterPostAdoptionRunV1 } from './run/chapter-post-adoption-durable'
import { readWorkPostAdoptionSettingsV1 } from '../prose/post-adoption-policy'
import { affirmativeAuthorActionsV1, parseAuthorOrdinalV1 } from './author-intent'
import { useAIConfigStore } from '../../stores/ai-config'
import { usePromptStore } from '../../stores/prompt'
import { buildChapterContentRequestV1, buildContinueRequestV1, type ChapterPromptRequestV1 } from '../ai/adapters/chapter-adapter'
import { chat, resolveRequestConfig, describeResolvedAIRequestSettingsV1, type AICallMeta, type AIRequestSettingsV1 } from '../ai/client'
import { proseRenderedRequestV1, type ProseRenderedRequestV1 } from '../prose/request-evidence'
import { observeProseLengthV1, proseLengthExpectationV1 } from '../prose/length-observation'
import { observeDuplicatedProseFrameV1, observeSeparatedProseFrameV1 } from '../prose/provider-frame-observation'
import { buildBestChapterByOutlineMap } from '../chapters/selectors'
import { db } from '../db/schema'
import { verifyWorkspaceContentRevisionV1, captureWorkspaceContentRevisionV1, contentRevisionTableSpecsV1, type WorkspaceContentRevisionVectorV1 } from '../authoring/content-revision'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import { adopt, adoptionTransactionTablesV1 } from '../registry/adopt'
import type { AdoptResult } from '../registry/types'
import { rebuildChapterChunks } from '../retrieval/retrieval'
import {
  prepareProseGatewayAssemblyV1,
  type ProseGatewayAssemblyV1,
} from '../prose/gateway-context'
import {
  contextGatewayInputStateSourceKeysV1,
  projectContextGatewayInputStateV1,
} from './context-gateway-input'
import type { AIConfig, Chapter, ChatMessage, OutlineNode, Project, WorkspaceScope } from '../types'
import { countWords, htmlToPlainText, plainTextToHtml } from '../utils/html'
import {
  assertRecordInScope,
  assertWorkContentRevisionRowInTransactionV1,
  readOwnedRows,
  readOwnedRowsInTransactionV1,
  readWorkContentRevisionRowsInTransactionV1,
  resolveScope,
  scopeTransactionTables,
} from '../workspace/scope'
import {
  attachAgentContextInputStateV1,
  evidenceFromContextResult,
  type AgentContextEvidence,
  type AgentContextProfile,
} from './context-policy'
import type { AgentContextCompressionRuntimeV1 } from './context-compression'
import {
  buildChapterInformationBoundaryV1,
  buildInformationBoundaryInstructionV1,
  validateProseInformationBoundaryV1,
  type InformationBoundaryManifestV1,
} from './information-boundary'
import {
  getDefaultAgentSkillV1,
  buildAgentSkillInputGuidanceV1,
  resolveAgentSkillV1,
  resolveAgentSkillContextSourceKeysV1,
  type AgentSkillExecutionModeV1,
  type AgentSkillId,
} from './skill-registry'
import {
  buildNarrativeBriefV1,
  formatNarrativeBriefForPromptV1,
  type NarrativeBriefV1,
} from './narrative-brief'
import {
  createCreativeIssueV1,
  runCreativeExecutionV1,
  type CreativeExecutionResultV1,
  type CreativeParseOutcomeV1,
  type CreativeRawModelCallV1,
} from './creative-execution'
import {
  parseCreativeArtifactV1,
  type CreativeAssumptionV1,
  type CreativeArtifactIssueV1,
  type CreativeArtifactV1,
  type CreativeQualityModeV1,
} from './creative-reliability'
import type { AgentTeamBudgetTracker } from './team-budget'

export const PROSE_COPILOT_SOURCE_KEYS = resolveAgentSkillContextSourceKeysV1(
  getDefaultAgentSkillV1('prose'),
  { includeOptional: true },
)

export type ProseCopilotOperation = 'generate' | 'continue'

export interface ProseCopilotSnapshot {
  requestSettings?: AIRequestSettingsV1
  /** 新候选冻结原注册表内容向量，缺失保留旧恢复协议的兼容性。 */
  contentRevision?: WorkspaceContentRevisionVectorV1
  outlineNodeId: number
  outlineUpdatedAt: number
  chapterId: number | null
  chapterUpdatedAt: number | null
  chapterContentHash: string
  chapterHadContent: boolean
  chapterOrder: number
  /** 叙事视角角色；缺省表示本轮不注入任何角色认知投影。 */
  perspectiveCharacterId: number | null
  /** 生成时冻结的信息边界。 */
  informationBoundaryHash: string
  /** 视角来自章节字段时，章节视角变化必须使候选过期；主 Agent 显式视角不绑定该字段。 */
  perspectiveFromChapter: boolean
}

export interface ProseCopilotInput {
  project: Project
  scope: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  supplementalContext: string
  inputGuidance: string
  operation: ProseCopilotOperation
  outlineNode: OutlineNode
  chapter: Chapter | null
  snapshot: ProseCopilotSnapshot
  assembled: ProseGatewayAssemblyV1
  narrativeBrief: NarrativeBriefV1
  previousTail: string
  config: AIConfig
  /** 显式叙事视角。不得让模型从正文或角色列表自行猜测。 */
  perspectiveCharacterId?: number | null
  perspectiveFromChapter?: boolean
  informationBoundary: InformationBoundaryManifestV1
  parameterValues?: Record<string, unknown>
  generationOverrides?: { temperature?: number; maxTokens?: number }
  routingCategory?: string
  signal?: AbortSignal
}

export interface PreparedProseCopilot {
  renderedRequest: ProseRenderedRequestV1
  lastFinishReason: () => string | null
  node: GenerationNode<ProseCopilotInput, string, { chapterId: number }>
  prepared: PreparedGenerationNode
  contextSources: string[]
  snapshot: ProseCopilotSnapshot
  operation: ProseCopilotOperation
  outlineNodeId: number
  label: string
  contextEvidence: AgentContextEvidence
  perspectiveCharacterId?: number | null
  informationBoundary: InformationBoundaryManifestV1
  contextGatewayExecution: ProseGatewayAssemblyV1['contextGatewayExecution']
  input: ProseCopilotInput
  modelIdentity: { provider: string; model: string }
  runRaw: CreativeRawModelCallV1
}

interface ProseCopilotDependencies {
  runAI?: (messages: ReturnType<typeof buildProseMessages>) => Promise<string>
  readCurrent?: () => Promise<ProseCopilotSnapshot>
  save?: (draft: string) => Promise<{ chapterId: number }>
}

export class ProseCopilotStaleError extends Error {
  constructor(message = '目标章节或正文已在候选生成后发生变化。为保护作者手稿，请重新生成候选。') {
    super(message)
    this.name = 'ProseCopilotStaleError'
  }
}

async function assertProseContentRevisionFreshV1(
  frozen: WorkspaceContentRevisionVectorV1 | undefined,
  input: { scope: WorkspaceScope; worldGroupId: number | null; transaction?: Transaction },
): Promise<void> {
  if (!frozen) return
  const result = await verifyWorkspaceContentRevisionV1(frozen, input)
  if (!result.fresh) {
    throw new ProseCopilotStaleError(`候选生成后项目内容已变化，必须重新生成。变化表：${result.changedTables.join('、') || '未知'}`)
  }
}

function fingerprintContent(value: string): string {
  let first = 0x811c9dc5
  let second = 0x9e3779b9
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index)
    first = Math.imul(first ^ code, 0x01000193)
    second = Math.imul(second ^ (code + index), 0x85ebca6b)
  }
  return `${value.length}:${(first >>> 0).toString(16)}:${(second >>> 0).toString(16)}`
}

export function parseProseCandidateDraft(draft: string, minimumChars = 1): string {
  const frame = observeDuplicatedProseFrameV1(draft)
  if (frame) throw new Error(frame.message)
  const value = draft.replace(/^```(?:markdown|text)?\s*/i, '').replace(/\s*```$/, '').trim()
  if (value.length < minimumChars) throw new Error(`正文候选至少需要 ${minimumChars} 个字符。`)
  return value
}

function operationFor(
  request: string,
  executionMode: AgentSkillExecutionModeV1 = 'auto',
): ProseCopilotOperation {
  if (executionMode === 'generate' || executionMode === 'continue') return executionMode
  return /续写|接着写|继续写|承接.{0,6}正文/.test(affirmativeAuthorActionsV1(request)) ? 'continue' : 'generate'
}

function scopedOutlineChapters(
  nodes: OutlineNode[],
  worldGroupId: number | null,
): ReturnType<typeof walkOutlineChaptersInCanonicalOrder>['chapters'] {
  return walkOutlineChaptersInCanonicalOrder(nodes).chapters
    .filter(item => (item.worldGroupId ?? null) === worldGroupId)
}

export function resolveProseChapterTargetV1(
  request: string,
  nodes: OutlineNode[],
  chapters: Chapter[],
  worldGroupId: number | null,
  operation: ProseCopilotOperation,
): { outline: OutlineNode; chapter: Chapter | null; ordinal: number } {
  const candidates = scopedOutlineChapters(nodes, worldGroupId)
  if (!candidates.length) throw new Error('还没有正文的保存位置。请打开“大纲与章纲”，添加一个卷和一个章节，再回来描述想写的场景即可；世界设定、角色卡与细纲可以留白。')
  const chaptersByOutline = buildBestChapterByOutlineMap(chapters)
  const targetRequest = affirmativeAuthorActionsV1(request)
  const quotedTitle = targetRequest.match(/(?:写|生成)\s*(?:第[零〇一二两三四五六七八九十百千\d]+章)?\s*《([^》]+)》(?!\s*(?:的)?(?:文风|风格))/)?.[1]
    ?? targetRequest.match(/《([^》]+)》\s*(?:的)?正文/)?.[1]
  const namedMatches = candidates.filter(item => (
    quotedTitle
      ? item.outlineNode.title.trim() === quotedTitle.trim()
      : item.outlineNode.title.trim() && targetRequest.includes(item.outlineNode.title.trim())
  ))
  if (quotedTitle && !namedMatches.length) throw new Error(`未找到指定章节《${quotedTitle}》，请核对标题；没有改写其他章节。`)
  if (namedMatches.length > 1) throw new Error('多个章纲与指定标题匹配，请明确章节序号。')
  const named = namedMatches[0]
  const ordinalMatch = targetRequest.match(/第\s*([零〇一二两三四五六七八九十百千\d]+)\s*章/)
  const requestedOrdinal = ordinalMatch ? parseAuthorOrdinalV1(ordinalMatch[1]) : null
  const numbered = requestedOrdinal == null
    ? undefined
    : candidates.find(item => item.ordinal === requestedOrdinal)
  if (ordinalMatch && !numbered) {
    throw new Error(`未找到指定的第${ordinalMatch[1]}章，请选择已有章节。`)
  }
  if (numbered && named && numbered.outlineNode.id !== named.outlineNode.id) {
    throw new Error('章节序号与标题指向不同章节。请只指定准确的章节标题或序号，避免写错位置。')
  }
  const automatic = operation === 'continue'
    ? [...candidates].reverse().find(item => {
        const chapter = chaptersByOutline.get(item.outlineNode.id!)
        return Boolean(htmlToPlainText(chapter?.content ?? '').trim())
      })
    : candidates.find(item => {
        const chapter = chaptersByOutline.get(item.outlineNode.id!)
        return !htmlToPlainText(chapter?.content ?? '').trim()
      })
  const selected = numbered ?? named ?? automatic
  if (!selected?.outlineNode.id) {
    throw new Error(operation === 'continue'
      ? '没有可续写的已写章节，请明确章节或先生成正文。'
      : '没有可安全生成的空白章节；已有正文不会被默认覆盖。')
  }
  const chapter = chaptersByOutline.get(selected.outlineNode.id) ?? null
  const hasContent = Boolean(htmlToPlainText(chapter?.content ?? '').trim())
  if (operation === 'generate' && hasContent) {
    throw new Error(`《${selected.outlineNode.title}》已有正文；请明确使用“续写”，本阶段不覆盖已有手稿。`)
  }
  if (operation === 'continue' && !hasContent) {
    throw new Error(`《${selected.outlineNode.title}》尚无正文，请先生成正文。`)
  }
  return { outline: selected.outlineNode, chapter, ordinal: selected.ordinal }
}

export function resolveUnwrittenChapterTargetV1(request: string, nodes: OutlineNode[], chapters: Chapter[], worldGroupId: number | null) {
  return resolveProseChapterTargetV1(request, nodes, chapters, worldGroupId, 'generate')
}

export async function readProseCopilotTargetV1(input: {
  scope: WorkspaceScope
  project: Project
  worldGroupId: number | null
  authorRequest: string
  executionMode?: AgentSkillExecutionModeV1
  targetChapterTitle?: string
}) {
  if (input.project.enableMultiWorld && input.worldGroupId == null) {
    throw new Error('多世界项目必须先选择一个世界，才能生成正文。')
  }
  const worldGroupId = input.project.enableMultiWorld ? input.worldGroupId : null
  const request = input.authorRequest.trim()
  if (request.length < 2) throw new Error('正文要求至少需要 2 个字符。')
  if (/重写|改写|覆盖|替换.{0,6}正文/.test(affirmativeAuthorActionsV1(request))) {
    throw new Error('主 Agent 正文领域当前不覆盖已有手稿；请使用正文编辑器的对照改写能力。')
  }
  const [nodes, chapters] = await Promise.all([
    readOwnedRows<OutlineNode>(input.scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(input.scope, 'chapters', { owner: 'work' }),
  ])
  const operation = operationFor(request, input.executionMode)
  const target = resolveProseChapterTargetV1(request, nodes, chapters, worldGroupId, operation)
  if (input.targetChapterTitle && target.outline.title.trim() !== input.targetChapterTitle) {
    throw new Error(`当前要求与选定章节《${input.targetChapterTitle}》不一致。`)
  }
  return { worldGroupId, request, operation, target, nodes, chapters }
}

async function snapshotOf(
  outline: OutlineNode,
  chapter: Chapter | null,
  order: number,
  perspectiveCharacterId: number | null,
  informationBoundaryHash: string,
  perspectiveFromChapter: boolean,
): Promise<ProseCopilotSnapshot> {
  return {
    outlineNodeId: outline.id!,
    outlineUpdatedAt: outline.updatedAt,
    chapterId: chapter?.id ?? null,
    chapterUpdatedAt: chapter?.updatedAt ?? null,
    chapterContentHash: fingerprintContent(chapter?.content ?? ''),
    chapterHadContent: Boolean(htmlToPlainText(chapter?.content ?? '').trim()),
    chapterOrder: chapter?.order ?? Math.max(0, order - 1),
    perspectiveCharacterId,
    informationBoundaryHash,
    perspectiveFromChapter,
  }
}

async function readSnapshot(
  scope: WorkspaceScope,
  base: ProseCopilotSnapshot,
  worldGroupId: number | null,
  knownInformationBoundaryHash?: string,
  transaction?: Transaction,
): Promise<ProseCopilotSnapshot> {
  const outlines = transaction?.table<OutlineNode, number>(db.outlineNodes.name) ?? db.outlineNodes
  const chapters = transaction?.table<Chapter, number>(db.chapters.name) ?? db.chapters
  const inScope = (tableName: string, row: OutlineNode | Chapter) => transaction
    ? assertWorkContentRevisionRowInTransactionV1(transaction, scope, tableName, row, { owner: 'work' })
    : assertRecordInScope(scope, tableName, row, { owner: 'work' })
  const outline = await outlines.get(base.outlineNodeId)
  if (!outline || !await inScope('outlineNodes', outline)) {
    throw new ProseCopilotStaleError()
  }
  const chapter = base.chapterId == null ? null : await chapters.get(base.chapterId)
  if (chapter && !await inScope('chapters', chapter)) {
    throw new ProseCopilotStaleError()
  }
  if (chapter && chapter.outlineNodeId !== base.outlineNodeId) throw new ProseCopilotStaleError()
  if (
    base.perspectiveFromChapter
    && (chapter?.perspectiveCharacterId ?? null) !== (base.perspectiveCharacterId ?? null)
  ) throw new ProseCopilotStaleError()
  if (base.chapterId == null) {
    const created = (await (transaction ? readWorkContentRevisionRowsInTransactionV1<Chapter>(transaction, scope, 'chapters', { owner: 'work' })
      : readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' })))
      .find(row => row.outlineNodeId === base.outlineNodeId)
    if (created) throw new ProseCopilotStaleError()
  }
  const informationBoundaryHash = knownInformationBoundaryHash ?? (
    await buildChapterInformationBoundaryV1({
      scope,
      chapterId: chapter?.id ?? null,
      outlineNodeId: outline.id!,
      worldGroupId,
      perspectiveCharacterId: base.perspectiveCharacterId ?? null,
    })
  ).manifestHash
  return snapshotOf(
    outline,
    chapter ?? null,
    base.chapterOrder + 1,
    base.perspectiveCharacterId,
    informationBoundaryHash,
    base.perspectiveFromChapter,
  )
}

function sameSnapshot(left: ProseCopilotSnapshot, right: ProseCopilotSnapshot): boolean {
  return left.outlineNodeId === right.outlineNodeId
    && left.outlineUpdatedAt === right.outlineUpdatedAt
    && left.chapterId === right.chapterId
    && left.chapterUpdatedAt === right.chapterUpdatedAt
    && left.chapterContentHash === right.chapterContentHash
    && left.chapterHadContent === right.chapterHadContent
    && left.perspectiveCharacterId === right.perspectiveCharacterId
    && left.informationBoundaryHash === right.informationBoundaryHash
}

function candidateIssues(
  output: string,
  informationBoundary: InformationBoundaryManifestV1,
): GenerationGateIssue[] {
  const issues = validateProseInformationBoundaryV1(output, informationBoundary)
  try {
    parseProseCandidateDraft(output)
    return issues
  } catch (error) {
    return [...issues, {
      code: 'prose-invalid',
      message: error instanceof Error ? error.message : '正文候选无效。',
    }]
  }
}

function buildProseRequest(input: ProseCopilotInput): ChapterPromptRequestV1 {
  const perspectiveBoundary = buildInformationBoundaryInstructionV1(input.informationBoundary)
  const charactersIndex = input.assembled.included.indexOf('characters')
  const characters = charactersIndex >= 0
    ? input.assembled.segments[charactersIndex]?.content ?? ''
    : ''
  const world = input.assembled.text
  const supplemental = input.supplementalContext.trim()
    ? `\n\n【本轮上游候选（尚未采纳，不属于 Canon）】\n${input.supplementalContext.trim()}`
    : ''
  const targetWordCount = Number(input.parameterValues?.wordCount)
  const parameterValues = input.parameterValues ? { ...input.parameterValues } : undefined
  if (parameterValues && Object.prototype.hasOwnProperty.call(parameterValues, 'wordCount')) {
    parameterValues[input.operation === 'continue' ? 'continueLength' : 'chapterLength'] = Number.isFinite(targetWordCount) && targetWordCount > 0 ? Math.floor(targetWordCount) : ''
  }
  const wordCountHint = Number.isFinite(targetWordCount) && targetWordCount > 0
    ? `\n\n【节点字数目标】正文候选尽量接近 ${Math.floor(targetWordCount)} 字。`
    : ''
  const hint = [
    input.inputGuidance,
    input.authorRequest + wordCountHint + supplemental,
    formatNarrativeBriefForPromptV1(input.narrativeBrief),
  ].join('\n\n')
  if (input.operation === 'continue') {
    const context = characters ? `${world}\n\n${characters}` : world
    return buildContinueRequestV1(
      htmlToPlainText(input.chapter?.content ?? ''),
      input.outlineNode.summary,
      perspectiveBoundary + '\n' + context,
      hint,
      { requiredGatewayContext: input.assembled.text, parameterValues },
    )
  }
  const worldRulesIndex = input.assembled.included.indexOf('worldRules')
  return buildChapterContentRequestV1(
    input.outlineNode.title,
    input.outlineNode.summary,
    world,
    characters,
    input.previousTail,
    worldRulesIndex >= 0 ? input.assembled.segments[worldRulesIndex]?.content ?? '' : '',
    perspectiveBoundary + '\n' + hint,
    { requiredGatewayContext: input.assembled.text, parameterValues },
  )
}

function buildProseMessages(input: ProseCopilotInput) {
  return buildProseRequest(input).messages
}

function proseRequestOverridesV1(request: Pick<ChapterPromptRequestV1, 'modelOverride'>, supplied: ProseCopilotInput['generationOverrides']) {
  const temperature = supplied?.temperature ?? request.modelOverride?.temperature
  // Keep legacy overrides in the input evidence. The shared client ignores
  // their output ceilings and dispatches using the actual service capacity.
  const maxTokens = supplied?.maxTokens ?? request.modelOverride?.maxTokens
  return {
    ...(maxTokens == null ? {} : { maxTokens }),
    ...(temperature == null ? {} : { temperature }),
  }
}

export function proseCopilotModelRouteV1(input: { projectId: number; operation: ProseCopilotOperation;
  routingCategory?: string; generationOverrides?: ProseCopilotInput['generationOverrides'] }): AICallMeta {
  const category = input.operation === 'continue' ? 'chapter.continue' : 'chapter.content'
  const template = usePromptStore.getState().getActive(category)
  return { category: input.routingCategory ?? category, projectId: input.projectId, contextOverflowPolicy: 'reject',
    configOverrides: proseRequestOverridesV1(template, input.generationOverrides) }
}

/** Team-budget reservation forecast for prose calls — an accounting number,
 * never a dispatch or content cap. Explicit author limits lead; the author's
 * explicit length intent (字数 range/target) follows; the automatic
 * single-chapter reference (~4,000 words ≈ 6,000 tokens) is the fallback. */
export function proseOutputForecastTokensV1(input: {
  generationOverrides?: { maxTokens?: number }
  authorRequest: string
  parameterValues?: Record<string, unknown> | null
}): number {
  const explicit = input.generationOverrides?.maxTokens
  if (explicit != null && explicit > 0) return explicit
  const expectation = proseLengthExpectationV1(input.authorRequest, input.parameterValues?.wordCount)
  if (expectation) {
    const words = expectation.max
      ?? (expectation.target != null ? Math.ceil(expectation.target * 1.2) : null)
    if (words != null && words > 0) return Math.max(2_000, Math.ceil(words * 1.5))
  }
  return 6_000
}

export async function validateProseCopilotDraftV1(input: { scope: WorkspaceScope; worldGroupId: number | null;
  snapshot: ProseCopilotSnapshot; draft: string }) {
  const candidate = parseProseCandidateDraft(input.draft)
  const informationBoundary = await buildChapterInformationBoundaryV1({
    scope: input.scope,
    chapterId: input.snapshot.chapterId,
    outlineNodeId: input.snapshot.outlineNodeId,
    worldGroupId: input.worldGroupId,
    perspectiveCharacterId: input.snapshot.perspectiveCharacterId ?? null,
  })
  if (informationBoundary.manifestHash !== input.snapshot.informationBoundaryHash) {
    throw new ProseCopilotStaleError()
  }
  const boundaryIssues = validateProseInformationBoundaryV1(candidate, informationBoundary)
  if (boundaryIssues.length) throw new Error(boundaryIssues.map(issue => issue.message).join('；'))
  return { candidate, informationBoundaryHash: informationBoundary.manifestHash }
}

interface ProseAdoptionAuthorityV1 {
  tables: Table[]
  assertCurrent(transaction: Transaction): Promise<void>
  record(chapter: Chapter, adopted: AdoptResult, transaction: Transaction): Promise<void>
}

async function adoptCandidate(input: {
  projectId: number
  worldGroupId: number | null
  operation: ProseCopilotOperation
  outline: OutlineNode
  snapshot: ProseCopilotSnapshot
  draft: string
  scope?: WorkspaceScope
  authority?: ProseAdoptionAuthorityV1
}): Promise<{ chapterId: number }> {
  const workspaceScope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const authority = input.authority
  const revisionTarget = { scope: workspaceScope, worldGroupId: input.worldGroupId }
  const contentRevision = input.snapshot.contentRevision ?? (authority && await captureWorkspaceContentRevisionV1(revisionTarget))
  const { candidate, informationBoundaryHash } = await validateProseCopilotDraftV1({ ...revisionTarget, snapshot: input.snapshot, draft: input.draft })
  const baseTables = scopeTransactionTables(db.chapters, db.outlineNodes, db.retrievalChunks, db.narrativeSummaryNodes,
    ...(contentRevision ? [...contentRevisionTableSpecsV1().map(spec => spec.table), db.worldGroups] : []))
  const chapterId = await db.transaction(
    'rw',
    authority ? [...baseTables, ...adoptionTransactionTablesV1('chapters', undefined, { callerOwned: true }), ...authority.tables] : baseTables,
    async transaction => {
      if (authority) await Dexie.Promise.resolve(authority.assertCurrent(transaction))
      await assertProseContentRevisionFreshV1(contentRevision, { ...revisionTarget, transaction: authority ? transaction : undefined })
      const current = await readSnapshot(
        workspaceScope,
        input.snapshot,
        input.worldGroupId,
        informationBoundaryHash,
        authority ? transaction : undefined,
      )
      if (!sameSnapshot(current, input.snapshot)) throw new ProseCopilotStaleError()
      const chapters = authority ? transaction.table<Chapter, number>(db.chapters.name) : db.chapters
      const chapter = current.chapterId == null ? null : await chapters.get(current.chapterId)
      const candidateHtml = plainTextToHtml(candidate)
      const content = input.operation === 'continue'
        ? `${chapter?.content ?? ''}${candidateHtml}`
        : candidateHtml
      const data = {
        outlineNodeId: input.outline.id!,
        title: input.outline.title,
        content,
        wordCount: countWords(htmlToPlainText(content)),
        status: 'draft' as const,
        order: current.chapterOrder,
        notes: chapter?.notes ?? '',
      }
      const result = await Dexie.Promise.resolve(adopt({
        projectId: input.projectId,
        scope: workspaceScope,
        worldGroupId: input.worldGroupId,
        target: 'chapters',
        ...(chapter?.id == null ? { mode: 'add' as const, data } : {
            recordId: chapter.id,
            mode: 'replace' as const,
            data: {
              content: data.content,
              wordCount: data.wordCount,
              status: data.status,
            },
        }),
      }, authority && { transaction, bindProseCandidateTransaction: true }))
      const writtenId = result.written[0]?.id
      if (writtenId == null || result.skipped.length || result.typeErrors.length || result.fkErrors.length) {
        throw new Error('正文候选没有完整写入，事务已回滚。')
      }
      const chunks = authority ? transaction.table(db.retrievalChunks.name) : db.retrievalChunks
      const summaryTable = authority ? transaction.table(db.narrativeSummaryNodes.name) : db.narrativeSummaryNodes
      const oldChunkIds = await chunks.where('sourceChapterId').equals(writtenId).primaryKeys()
      if (oldChunkIds.length) await chunks.bulkDelete(oldChunkIds as number[])
      const summaries = await (authority ? readOwnedRowsInTransactionV1(transaction, workspaceScope, 'narrativeSummaryNodes', { owner: 'work' })
        : readOwnedRows(workspaceScope, 'narrativeSummaryNodes', { owner: 'work' }))
      for (const summary of summaries) {
        if (typeof summary.id === 'number' && (
          summary.level === 'book'
          || summary.level === 'volume'
          || summary.sourceChapterId === writtenId
        )) {
          await summaryTable.update(summary.id, { status: 'stale', updatedAt: Date.now() })
        }
      }
      if (authority) {
        const saved = await chapters.get(writtenId)
        if (!saved || saved.content !== content || saved.outlineNodeId !== input.outline.id
          || !await assertWorkContentRevisionRowInTransactionV1(transaction, workspaceScope, db.chapters.name, saved, { owner: 'work' })) {
          throw new Error('未能回读原作品章纲下的正文。')
        }
        await Dexie.Promise.resolve(authority.record(saved, result, transaction))
      }
      return writtenId
    },
  )
  const [chapter, characters] = await Promise.all([
    db.chapters.get(chapterId),
    readOwnedRows<any>(workspaceScope, 'characters', { owner: 'world' }),
  ])
  if (chapter) {
    await rebuildChapterChunks({
      projectId: input.projectId,
      chapter,
      worldGroupId: input.worldGroupId,
      knownEntities: characters.map(character => character.name),
    })
  }
  return { chapterId }
}

export async function adoptRestoredProseCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  operation: ProseCopilotOperation
  outlineNodeId: number
  snapshot: ProseCopilotSnapshot
  draft: string
  authority?: ProseAdoptionAuthorityV1
}): Promise<{ chapterId: number }> {
  const scope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const outline = await db.outlineNodes.get(input.outlineNodeId)
  if (input.outlineNodeId !== input.snapshot.outlineNodeId || !await assertRecordInScope(scope, 'outlineNodes', outline, { owner: 'work' })) {
    throw new ProseCopilotStaleError()
  }
  return adoptCandidate({ ...input, outline: outline!, scope })
}

export async function prepareProseCopilot(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  skillId?: AgentSkillId
  supplementalContext?: string
  routingCategory?: string
  contextProfile?: AgentContextProfile
  parameterValues?: Record<string, unknown>
  /** 节点级 AI preset 的解析结果；未提供时沿用全局路由配置。 */
  configOverride?: AIConfig
  /** 明确的叙事视角角色；未传时正文主路径不注入全体角色认知。 */
  perspectiveCharacterId?: number | null
  targetChapterTitle?: string
  generationOverrides?: { temperature?: number; maxTokens?: number }
  contextCompressionRuntime?: AgentContextCompressionRuntimeV1
  inheritedAssumptions?: readonly CreativeAssumptionV1[]
  signal?: AbortSignal
}, dependencies: ProseCopilotDependencies = {}): Promise<PreparedProseCopilot> {
  const project = await db.projects.get(input.projectId)
  if (!project) throw new Error('项目不存在。')
  const skill = resolveAgentSkillV1('prose', input.skillId)
  const scope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const { worldGroupId, request, operation, target, nodes, chapters } = await readProseCopilotTargetV1({
    scope, project, worldGroupId: input.worldGroupId, authorRequest: input.authorRequest, executionMode: skill.executionMode,
    targetChapterTitle: input.targetChapterTitle,
  })
  if ((await readWorkPostAdoptionSettingsV1(scope)).policy !== 'off') {
    const previousOutlines = scopedOutlineChapters(nodes, worldGroupId).filter(row => row.ordinal < target.ordinal)
    for (const previous of previousOutlines) {
      const chapter = buildBestChapterByOutlineMap(chapters).get(previous.outlineNode.id!)
      if (!chapter?.id) continue
      const downstream = await readLatestChapterPostAdoptionRunV1({ scope, chapterId: chapter.id })
      if (downstream && !['downstream-completed', 'downstream-skipped'].includes(chapterPostAdoptionChainStateV1(downstream))) throw new Error(`《${chapter.title}》的章后处理尚未完成，请在正文页授权、确认、跳过或修复后再生成后续章节。`)
    }
  }
  const perspectiveCharacterId = input.perspectiveCharacterId === undefined
    ? target.chapter?.perspectiveCharacterId ?? null
    : input.perspectiveCharacterId
  const perspectiveFromChapter = input.perspectiveCharacterId === undefined
  const defaultCategory = operation === 'continue' ? 'chapter.continue' : 'chapter.content'
  const routingCategory = input.routingCategory ?? defaultCategory
  const config = input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config
  const contextProfile = input.contextProfile ?? 'full'
  if (perspectiveCharacterId != null) {
    const character = await db.characters.get(perspectiveCharacterId)
    const visible = character
      && await assertRecordInScope(scope, 'characters', character, { owner: 'world' })
      && (Boolean(character.isCrossWorld) || (character.homeWorldGroupId ?? null) === worldGroupId)
    if (!visible) throw new Error('正文叙事视角角色不存在或不属于当前世界。')
  }
  const informationBoundary = await buildChapterInformationBoundaryV1({
    scope,
    chapterId: target.chapter?.id ?? null,
    outlineNodeId: target.outline.id!,
    worldGroupId,
    perspectiveCharacterId,
  })
  const snapshot = await snapshotOf(
    target.outline,
    target.chapter,
    target.ordinal,
    perspectiveCharacterId,
    informationBoundary.manifestHash,
    perspectiveFromChapter,
  )
  snapshot.contentRevision = await captureWorkspaceContentRevisionV1({ scope, worldGroupId })
  const assembled = await prepareProseGatewayAssemblyV1({
    projectId: input.projectId,
    scope,
    worldGroupId,
    operation,
    outlineNodeId: target.outline.id!,
    chapterId: target.chapter?.id ?? null,
    authorRequest: request,
    perspectiveCharacterId,
    config,
    contextProfile,
    allowOutlineOnlyAgentDraft: true,
    signal: input.signal,
  })
  const current = await readSnapshot(scope, snapshot, worldGroupId)
  await assertProseContentRevisionFreshV1(snapshot.contentRevision, { scope, worldGroupId })
  if (!sameSnapshot(current, snapshot)) throw new ProseCopilotStaleError()
  const inputState = projectContextGatewayInputStateV1(
    skill,
    assembled.contextGatewayExecution,
    assembled,
  )
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(
    skill,
    assembled.contextGatewayExecution,
  )
  const inputGuidance = buildAgentSkillInputGuidanceV1(skill, inputState)
  const narrativeBrief = buildNarrativeBriefV1({
    authorRequest: request,
    assembled,
    inheritedAssumptions: input.inheritedAssumptions,
  })
  const nodeInput: ProseCopilotInput = {
    project,
    scope,
    worldGroupId,
    authorRequest: request,
    supplementalContext: input.supplementalContext ?? '',
    inputGuidance,
    operation,
    outlineNode: target.outline,
    chapter: target.chapter,
    snapshot,
    assembled,
    narrativeBrief,
    previousTail: '',
    config,
    parameterValues: input.parameterValues,
    perspectiveCharacterId,
    perspectiveFromChapter,
    informationBoundary,
    generationOverrides: input.generationOverrides,
    routingCategory,
    signal: input.signal,
  }
  const promptRequest = buildProseRequest(nodeInput)
  nodeInput.generationOverrides = proseRequestOverridesV1(promptRequest, input.generationOverrides)
  const requestMeta = { category: routingCategory, projectId: input.projectId, configOverrides: nodeInput.generationOverrides, contextOverflowPolicy: 'reject' as const }
  const frozenResolution = resolveRequestConfig(config, requestMeta)
  const requestSettings = describeResolvedAIRequestSettingsV1(frozenResolution, false)
  snapshot.requestSettings = requestSettings
  let finishReason: string | null = null
  const runRaw: CreativeRawModelCallV1 = async (messages, result = {}, authorize) => {
    const startedAt = Date.now()
    if (authorize) {
      if (dependencies.runAI) throw new Error('授权的正文节点需要可核验的模型连接。')
      const upstream = result.beforeModelDispatch
      result.beforeModelDispatch = async () => { await upstream?.(); await authorize(frozenResolution.config) }
    }
    const output = dependencies.runAI
      ? await dependencies.runAI(messages)
      : await chat(messages, config, { ...requestMeta, category: routingCategory }, input.signal, result, undefined, frozenResolution)
    finishReason = result.finishReason ?? null
    return {
      output,
      ...(result.usage ? { usage: result.usage } : {}),
      ...(authorize && { modelIdentity: { provider: frozenResolution.config.provider, model: frozenResolution.config.model } }),
      durationMs: Math.max(0, Date.now() - startedAt),
    }
  }
  const node = createProseCopilotNode(nodeInput, {
    ...dependencies,
    runAI: async messages => (await runRaw(messages)).output,
  }, promptRequest)
  const preparedNode = prepareGenerationNode(node, nodeInput)
  return {
    get renderedRequest() { return proseRenderedRequestV1(preparedNode.messages, requestSettings) },
    lastFinishReason: () => finishReason,
    node,
    prepared: preparedNode,
    contextSources: assembled.included,
    snapshot,
    operation,
    outlineNodeId: target.outline.id!,
    contextEvidence,
    perspectiveCharacterId,
    informationBoundary,
    contextGatewayExecution: assembled.contextGatewayExecution,
    input: nodeInput,
    modelIdentity: { provider: frozenResolution.config.provider, model: frozenResolution.config.model },
    runRaw,
    label: operation === 'continue'
      ? `续写《${target.outline.title}》`
      : `《${target.outline.title}》正文`,
  }
}

const PROSE_MOTION_SIGNAL = /决定|选择|拒绝|答应|追|逃|进入|离开|推开|抓住|放下|寻找|阻止|发现|失去|得到|改变|打断|转身|冲向|退后|开口|回答/

function parseProseCreativeOutcomeV1(
  raw: string,
  prepared: PreparedProseCopilot,
): CreativeParseOutcomeV1<string> {

  try {
    const output = parseProseCandidateDraft(raw)
    const gateIssues = candidateIssues(output, prepared.informationBoundary)
    const issues = gateIssues.map(item => createCreativeIssueV1({
      code: item.code,
      path: '$',
      message: item.message,
      disposition: 'blocking',
      action: 'repair-once',
    }))
    const length = observeProseLengthV1(output, proseLengthExpectationV1(prepared.input.authorRequest, prepared.input.parameterValues?.wordCount), prepared.lastFinishReason())
    if (length.message) issues.push(createCreativeIssueV1({
      code: `prose-length-${length.status}`, path: '$', message: length.message,
      ...(length.status === 'truncated'
        ? { severity: 'error' as const, disposition: 'blocking' as const, action: 'edit' as const }
        : { severity: 'warning' as const, disposition: 'advisory' as const, action: 'none' as const }),
      deterministic: true,
    }))
    const frame = observeSeparatedProseFrameV1(output)
    if (frame?.kind === 'separated-answer-frame') issues.push(createCreativeIssueV1({
      code: 'prose-separated-provider-frame', path: '$', message: frame.message,
      severity: 'warning', disposition: 'advisory', action: 'edit', deterministic: true,
    }))
    if (!PROSE_MOTION_SIGNAL.test(output)) {
      issues.push(createCreativeIssueV1({
        code: 'prose-narrative-motion-weak',
        path: '$',
        message: '没有识别到明确的行动、选择或状态变化信号；正文仍可用，但建议作者检查是否真正推进了故事。',
        severity: 'warning',
        disposition: 'advisory',
        action: 'none',
        deterministic: false,
      }))
    }
    const hasBlocking = issues.some(issue => issue.disposition === 'blocking')
    return {
      status: hasBlocking ? 'blocked' : issues.length ? 'usable-with-warnings' : 'ready',
      output,
      editableText: output,
      validFragments: [{
        version: 1,
        id: 'prose:body',
        path: '$',
        text: output,
        status: 'valid',
        issueCodes: [],
      }],
      rejectedFragments: [],
      issues,
      assumptions: prepared.input.narrativeBrief.assumptions,
    }
  } catch (error) {
    const duplicatedFrame = observeDuplicatedProseFrameV1(raw)
    const issue = createCreativeIssueV1({
      code: duplicatedFrame ? 'prose-duplicate-provider-frame' : 'prose-response-invalid',
      path: '$',
      message: error instanceof Error ? error.message : '正文响应无效。',
      ...(duplicatedFrame ? { action: 'edit' as const } : {}),
    })
    return {
      status: 'manual-repair',
      output: raw.trim(),
      editableText: raw.trim(),
      validFragments: [],
      rejectedFragments: [{
        version: 1,
        id: 'prose-response',
        path: '$',
        text: raw,
        status: 'rejected',
        issueCodes: [issue.code],
      }],
      issues: [issue],
      assumptions: prepared.input.narrativeBrief.assumptions,
    }
  }
}

function buildProseRepairMessagesV1(
  raw: string,
  issues: readonly CreativeArtifactIssueV1[],
): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      '你是正文局部问题修复器，只修列出的确定性问题。',
      '保留原文中所有未被点名的情节、段落顺序、人物行为、语气和事实，不整体重写。',
      '不得引入新人物、新设定、新因果或提前泄露角色未知信息。',
      '返回修复后的完整正文，不要解释，不要 Markdown 围栏。',
    ].join('\n'),
  }, {
    role: 'user',
    content: [
      '【只允许修复的问题】',
      JSON.stringify(issues.map(issue => ({ code: issue.code, path: issue.path }))),
      '【上一次原始正文】',
      raw,
    ].join('\n'),
  }]
}

export async function runProseCreativeReliabilityV1(input: {
  prepared: PreparedProseCopilot
  budget: AgentTeamBudgetTracker
  qualityMode: CreativeQualityModeV1
  assertBeforeModelCall?: () => Promise<void>
  authorizeModelDispatch?: (config: AIConfig, index: 0 | 1) => Promise<void>
  validate?: (output: string) => Promise<GenerationGateIssue[]> | GenerationGateIssue[]
}): Promise<CreativeExecutionResultV1<string>> {
  return runCreativeExecutionV1({
    initialMessages: input.prepared.prepared.messages,
    runRaw: input.prepared.runRaw,
    assertBeforeModelCall: input.assertBeforeModelCall,
    authorizeModelDispatch: input.authorizeModelDispatch,
    parse: raw => parseProseCreativeOutcomeV1(raw, input.prepared),
    buildRepairMessages: buildProseRepairMessagesV1,
    validate: input.validate,
    budget: input.budget,
    callLabel: '正文领域 Agent',
    maxOutputTokens: proseOutputForecastTokensV1(input.prepared.input),
    qualityMode: input.qualityMode,
    modelIdentity: input.prepared.modelIdentity,
    canonEvidenceRefs: input.prepared.contextEvidence.sourceEvidence
      ?.filter(item => item.status === 'included' && item.sourceHash)
      .map(item => `${item.key}:${item.sourceHash}`),
  })
}

export function revalidateProseCreativeDraftV1(input: {
  draft: string
  informationBoundary: InformationBoundaryManifestV1
  previousArtifact: CreativeArtifactV1
}): CreativeArtifactV1 {
  let status: CreativeArtifactV1['status'] = 'ready'
  let validFragments: CreativeArtifactV1['validFragments'] = []
  let rejectedFragments: CreativeArtifactV1['rejectedFragments'] = []
  let issues: CreativeArtifactV1['issues'] = []
  try {
    const output = parseProseCandidateDraft(input.draft)
    const gateIssues = candidateIssues(output, input.informationBoundary)
    issues = gateIssues.map(item => createCreativeIssueV1({
      code: item.code,
      path: '$',
      message: item.message,
      disposition: 'blocking',
      action: 'edit',
    }))
    const frame = observeSeparatedProseFrameV1(output)
    if (frame?.kind === 'separated-answer-frame') issues.push(createCreativeIssueV1({
      code: 'prose-separated-provider-frame', path: '$', message: frame.message,
      severity: 'warning', disposition: 'advisory', action: 'edit', deterministic: true,
    }))
    if (!PROSE_MOTION_SIGNAL.test(output)) {
      issues.push(createCreativeIssueV1({
        code: 'prose-narrative-motion-weak',
        path: '$',
        message: '没有识别到明确的行动、选择或状态变化信号；正文仍可用，但建议作者检查是否真正推进了故事。',
        severity: 'warning',
        disposition: 'advisory',
        action: 'none',
        deterministic: false,
      }))
    }
    status = issues.some(issue => issue.disposition === 'blocking')
      ? 'blocked'
      : issues.length
        ? 'usable-with-warnings'
        : 'ready'
    validFragments = [{
      version: 1,
      id: 'prose:body',
      path: '$',
      text: output,
      status: 'valid',
      issueCodes: [],
    }]
  } catch (error) {
    status = 'manual-repair'
    issues = [createCreativeIssueV1({
      code: 'prose-author-draft-invalid',
      path: '$',
      message: error instanceof Error ? error.message : '作者修订的正文无效。',
      action: 'edit',
    })]
    rejectedFragments = [{
      version: 1,
      id: 'prose-author-draft',
      path: '$',
      text: input.draft,
      status: 'rejected',
      issueCodes: issues.map(issue => issue.code),
    }]
  }
  return parseCreativeArtifactV1({
    ...input.previousArtifact,
    status,
    editableText: input.draft,
    validFragments,
    rejectedFragments,
    issues,
  })
}

export function createProseCopilotNode(
  input: ProseCopilotInput,
  dependencies: ProseCopilotDependencies = {},
  promptRequest: ChapterPromptRequestV1 = buildProseRequest(input),
): PreparedProseCopilot['node'] {
  const generationOverrides = proseRequestOverridesV1(promptRequest, input.generationOverrides)
  const readCurrent = dependencies.readCurrent
    ?? (() => readSnapshot(input.scope, input.snapshot, input.worldGroupId))
  const save = dependencies.save ?? (draft => adoptCandidate({
    projectId: input.project.id!,
    worldGroupId: input.worldGroupId,
    operation: input.operation,
    outline: input.outlineNode,
    snapshot: input.snapshot,
    draft,
    scope: input.scope,
  }))
  const runAI = dependencies.runAI ?? (messages => chat(messages, input.config, {
    category: input.routingCategory ?? (input.operation === 'continue' ? 'chapter.continue' : 'chapter.content'),
    projectId: input.project.id!,
    configOverrides: generationOverrides,
    contextOverflowPolicy: 'reject',
  }, input.signal))
  return {
    id: `agent.chat-copilot.prose:${input.project.id}:${input.outlineNode.id}:${input.operation}:${input.snapshot.chapterUpdatedAt ?? 'new'}`,
    kind: input.operation === 'continue' ? 'chapter.continue' : 'chapter.content',
    editableInput: true,
    assembleInput: () => promptRequest.messages.map(message => ({ ...message })),
    run: async messages => parseProseCandidateDraft(await runAI(messages)),
    gate: output => {
      const issues = candidateIssues(output, input.informationBoundary)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      await assertProseContentRevisionFreshV1(input.snapshot.contentRevision, { scope: input.scope, worldGroupId: input.worldGroupId })
      const current = await readCurrent()
      if (!sameSnapshot(current, input.snapshot)) throw new ProseCopilotStaleError()
      return save(parseProseCandidateDraft(output))
    },
  }
}
