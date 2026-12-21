import { getLang, type LangCode } from '../../../i18n'
import { isLangCode } from '../../../i18n/catalog'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { db } from '../../db/schema'
import Dexie, { type Transaction } from 'dexie'
import type { AIConfig, Chapter, ChatMessage, EmotionBeat, OutlineNode, WorkspaceScope } from '../../types'
import { chat, resolveRequestConfig, type ChatResult } from '../../ai/client'
import { modelDispatchWasCancelledV1, ModelDispatchGuardRejectedV1 } from '../../ai/codex-transport'
import { recordAgentRunArtifactV1 } from '../../memory/artifact-store'
import { resolveCanonicalOutlineAncestry } from '../../outline/canonical-outline-walk'
import { buildEmotionBeatPromptFromContext } from '../../ai/adapters/emotion-beat-adapter'
import { prepareContinuityContext } from '../../ai/chapter-memory/continuity-context'
import { assembleContext } from '../../registry/assemble-context'
import { adopt, adoptionTransactionTablesV1 } from '../../registry/adopt'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import { getAgentSkillV1 } from '../skill-registry'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  staleAgentRunVerificationV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createVerificationReceiptV1 } from './verification-receipt'
import { acceptExtractionReceiptV1, ExtractionEvidenceStaleError, hashExtractionValueV1 as hashCanonicalValue,
  withExtractionSourceTransactionV1 } from './extraction-adoption'

export const EMOTION_BEAT_STEP_ID_V1 = 'prose:emotion-beats' as const
export const EMOTION_BEAT_VERIFIER_SET_V1 = 'prose-emotion-beats-terminal-v1' as const
const SOURCE_KEYS = [
  'chapterOutline', 'detailedOutline', 'previousChapterEnding',
  'worldview', 'storyCore', 'characters', 'creativeRules',
] as const
const BEAT_KEYS = ['label', 'sceneGoal', 'emotionTone', 'readerFeeling', 'characterGrowth'] as const
type EmotionBeatDispatchAuthority = { sourceHash: string; assertDispatch: (actual: AIConfig) => Promise<void> }
type EmotionBeatDecisionAuthority = { lastSequence: number; candidateHash: string; assertCommitAuthority: (transaction?: Transaction) => Promise<void> }

const emotionContextTables = [
  { table: db.chapters, owner: 'work' }, { table: db.outlineNodes, owner: 'work' }, { table: db.detailedOutlines, owner: 'work' },
  { table: db.storyCores, owner: 'work' }, { table: db.creativeRules, owner: 'work' }, { table: db.worldGroups, owner: 'world' },
  { table: db.worldviews, owner: 'world' }, { table: db.characters, owner: 'world' },
] as const

function emotionContextWriteTables() {
  return scopeTransactionTables(...adoptionTransactionTablesV1('emotionBeatCards'), ...emotionContextTables.map(item => item.table))
}

async function emotionSourceRevision(scope: WorkspaceScope) {
  const sources = await Promise.all(emotionContextTables.map(({ table, owner }) => readOwnedRows(scope, table.name, { owner })))
  return hashCanonicalValue(sources)
}

export interface EmotionBeatCandidateV1 {
  instructionLocale?: LangCode
  version: 1
  kind: 'emotion-beat-candidate'
  portable: false
  projectId: number
  chapterId: number
  outlineNodeId: number
  worldGroupId: number | null
  chapterTitle: string
  contextManifestHash: string
  contextInputHash: string
  sourceBaselineHash: string
  baselineHash: string
  overallArc: string
  beats: EmotionBeat[]
  candidateHash: string
}

interface EmotionBeatAdoptionIntentV1 {
  version: 1
  kind: 'emotion-beat-adoption-intent'
  portable: false
  candidate: EmotionBeatCandidateV1
  intentHash: string
}

export type EmotionBeatAdoptionBoundaryV1 =
  | 'intent.checkpoint'
  | 'confirmation.recorded'
  | 'adoption.started'
  | 'formal.written'
  | 'adoption.committed'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

type RunAI = (messages: ChatMessage[]) => Promise<string>

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function assertExactKeys(row: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key))) {
    throw ((sfErrorP03) => new SfProjectCopyError("/source_a6e54eb748fde1ce88ff6aa2", `${sfErrorP03}字段不在允许闭集。`, {p0: sfErrorP03}))(sfCopyParameter(label))
  }
}

function parseBeat(value: unknown, index: number): EmotionBeat {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_8c84c571ba43691df201628f", `情感节拍 ${sfErrorP02} 不是对象。`, {p0: sfErrorP02}))(`${(index + 1)}`)
  }
  const row = value as Record<string, unknown>
  assertExactKeys(row, BEAT_KEYS, ((sfDetailP0)=>new SfProjectCopyText("/source_82fec3bf3b774538af4c51e2",`情感节拍 ${sfDetailP0} `,{p0:sfDetailP0}))(sfCopyParameter(index + 1)))
  if (BEAT_KEYS.some(key => typeof row[key] !== 'string' || !row[key].trim())) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_14f35650261049a7acb58590", `情感节拍 ${sfErrorP0} 字段必须是非空字符串。`, {p0: sfErrorP0}))(`${(index + 1)}`)
  }
  return Object.fromEntries(BEAT_KEYS.map(key => [key, (row[key] as string).trim()])) as unknown as EmotionBeat
}

export function parseEmotionBeatCandidateDraftV1(output: string): Pick<EmotionBeatCandidateV1, 'overallArc' | 'beats'> {
  let source = output.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch {
    throw new SfProjectCopyError("/source_d0233fdeb9e6c9ab51db87e2", '情感节拍模型输出不是有效 JSON。')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_0d7d6b7595fae0d730fa2bc5", '情感节拍模型输出必须是 JSON 对象。')
  }
  const row = parsed as Record<string, unknown>
  assertExactKeys(row, ['overallArc', 'beats'], new SfProjectCopyText("/source_3c2d7691271f4d48ac1b2802",'情感节拍候选 '))
  if (typeof row.overallArc !== 'string' || !row.overallArc.trim() || !Array.isArray(row.beats)) {
    throw new SfProjectCopyError("/source_78af57f85bff6061412c75b1", '情感节拍候选结构无效。')
  }
  if (row.beats.length < 3 || row.beats.length > 6) throw new SfProjectCopyError("/source_f2ba5caf1596cfc5cfcf8399", '情感节拍数量必须为 3–6 个。')
  const beats = row.beats.map(parseBeat)
  if (new Set(beats.map(beat => beat.label)).size !== beats.length) throw new SfProjectCopyError("/source_545b5ce207923d19dfa2dad4", '情感节拍名称不得重复。')
  return { overallArc: row.overallArc.trim(), beats }
}

function storedCardBody(row: Record<string, any> | null) {
  return row ? {
    id: row.id ?? null,
    chapterId: row.chapterId,
    chapterTitle: row.chapterTitle,
    overallArc: row.overallArc,
    beats: typeof row.beats === 'string' ? row.beats : JSON.stringify(row.beats ?? []),
    source: row.source,
  } : null
}

export async function readEmotionBeatChapterTargetV1(scope: WorkspaceScope, chapterId: number) {
  const chapter = await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_6f4e24fcd8726222e012b681", '情感节拍目标章节不存在或越界。')
  }
  const outline = await db.outlineNodes.get(chapter.outlineNodeId)
  if (!outline || !await assertRecordInScope(scope, 'outlineNodes', outline, { owner: 'work' }))
    throw new SfProjectCopyError('/source_e7d99793e1cad7c254a741e1', '情感节拍目标章纲不存在或越界。')
  let worldGroupId = outline.worldGroupId ?? null
  if (outline.parentId != null && worldGroupId === null) {
    const nodes = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
    worldGroupId = resolveCanonicalOutlineAncestry(chapter.outlineNodeId, new Map(nodes.flatMap(node => node.id == null ? [] : [[node.id, node]]))).worldGroupId
  }
  if (worldGroupId !== null && !await assertRecordInScope(scope, 'worldGroups', await db.worldGroups.get(worldGroupId), { owner: 'world' }))
    throw new SfProjectCopyError('/source_27c5daf2dcd0fc505e109b99', '情感节拍目标的世界分组已失效。')
  return { chapter, outline: outline as OutlineNode, worldGroupId }
}

async function baseline(scope: WorkspaceScope, chapterId: number, worldGroupId: number | null) {
  const target = await readEmotionBeatChapterTargetV1(scope, chapterId)
  if (target.worldGroupId !== worldGroupId) throw new SfProjectCopyError("/source_8a69142a0093732450e4cc05", '情感节拍目标章纲不存在、越界或世界不匹配。')
  const { chapter, outline } = target
  const cards = (await readOwnedRows<any>(scope, 'emotionBeatCards', { owner: 'work' })).filter(row => row.chapterId === chapterId)
  if (cards.length > 1) throw new SfProjectCopyError('/source_2ba181a80330c94999794bd5', '同一章存在多张情感节拍卡，请先核对。')
  const card = cards[0] ?? null
  const sourceBaseline = {
    chapter: { id: chapter.id, outlineNodeId: chapter.outlineNodeId, title: chapter.title },
    outline: {
      id: outline.id, title: outline.title, summary: outline.summary,
      worldGroupId,
    },
  }
  return {
    chapter, outline: outline as OutlineNode,
    card,
    sourceBaselineHash: await hashCanonicalValue(sourceBaseline),
    baselineHash: await hashCanonicalValue({
      ...sourceBaseline,
      card: storedCardBody(card),
    }),
  }
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>,
) {
  return appendAgentRunEventV1({
    scope, runId: snapshot.run.id, type, payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    ...(assertCommitAuthority && { assertCommitAuthority }),
  } as any)
}

async function parseCandidate(value: unknown): Promise<EmotionBeatCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_461ef84f26eb030db680662a", '情感节拍候选检查点无效。')
  const row = value as Record<string, any>
  const keys = [
    ...(isLangCode(row.instructionLocale) ? ['instructionLocale'] : []),
    'version', 'kind', 'portable', 'projectId', 'chapterId', 'outlineNodeId', 'worldGroupId',
    'chapterTitle', 'contextManifestHash', 'contextInputHash', 'sourceBaselineHash',
    'baselineHash', 'overallArc', 'beats', 'candidateHash',
  ]
  assertExactKeys(row, keys, new SfProjectCopyText("/source_3c2d7691271f4d48ac1b2802",'情感节拍候选 '))
  if (
    row.version !== 1 || row.kind !== 'emotion-beat-candidate' || row.portable !== false
    || !Number.isInteger(row.projectId) || !Number.isInteger(row.chapterId) || !Number.isInteger(row.outlineNodeId)
    || (row.worldGroupId !== null && !Number.isInteger(row.worldGroupId))
    || !isHash(row.contextManifestHash) || !isHash(row.contextInputHash) || !isHash(row.sourceBaselineHash)
    || !isHash(row.baselineHash) || !isHash(row.candidateHash)
  ) throw new SfProjectCopyError("/source_4b8b010cd9dddc8423130ce8", '情感节拍候选检查点不完整。')
  const parsed = parseEmotionBeatCandidateDraftV1(JSON.stringify({ overallArc: row.overallArc, beats: row.beats }))
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new SfProjectCopyError("/source_2e01874becd479c174a9aa78", '情感节拍候选 hash 不匹配。')
  return { ...row, ...parsed } as EmotionBeatCandidateV1
}

async function parseEmotionCheckpoint(value: unknown): Promise<{
  candidate: EmotionBeatCandidateV1
  intent: EmotionBeatAdoptionIntentV1 | null
}> {
  if (value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).kind === 'emotion-beat-adoption-intent') {
    const row = value as Record<string, any>
    assertExactKeys(row, ['version', 'kind', 'portable', 'candidate', 'intentHash'], new SfProjectCopyText("/source_0b7228cbe33c63220da8041d",'情感节拍采纳意图 '))
    if (row.version !== 1 || row.portable !== false || !isHash(row.intentHash)) throw new SfProjectCopyError("/source_4677af91779d2cc50fb75b31", '情感节拍采纳意图无效。')
    const candidate = await parseCandidate(row.candidate)
    const body = { version: 1 as const, kind: 'emotion-beat-adoption-intent' as const, portable: false as const, candidate }
    if (await hashCanonicalValue(body) !== row.intentHash) throw new SfProjectCopyError("/source_ceff253ad787141fe00055ff", '情感节拍采纳意图 hash 不匹配。')
    return { candidate, intent: row as EmotionBeatAdoptionIntentV1 }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

async function latestState(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_ef8381708cba57eda47f0524", '情感节拍候选缺少可验证检查点。')
  return parseEmotionCheckpoint(checkpoint.resumePayload)
}

function isEmotionBeatRun(snapshot: AgentRunSnapshotV1) {
  return snapshot.contract.executionBindings?.some(binding => binding.skillId === 'prose.emotion-beats' && binding.stepId === EMOTION_BEAT_STEP_ID_V1)
}

export async function readEmotionBeatRunV1(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  const snapshot = checkpoint?.snapshot ?? await readAgentRunV1(scope, runId)
  if (!isEmotionBeatRun(snapshot) || snapshot.contract.scope.chapterIds?.length !== 1) throw new SfProjectCopyError('/source_01dff12653c429e549a79dc2', '运行不属于原生情感节拍。')
  const chapterId = snapshot.contract.scope.chapterIds[0]
  const state = checkpoint ? await parseEmotionCheckpoint(checkpoint.resumePayload) : undefined
  if (state) assertCandidateRunTarget(scope, snapshot, state.candidate)
  return { snapshot, chapterId, candidate: state?.candidate, intent: state?.intent }
}

function contract(input: { scope: WorkspaceScope; worldGroupId: number | null; chapter: Chapter; locale: LangCode }) {
  const skill = getAgentSkillV1('prose.emotion-beats', 'prose')
  return {
    version: 1 as const,
    objective: getProjectCopy(input.locale).text('/source_4e37e0f8026c3ef678fbc298', { p0: input.chapter.id! }),
    workflowKind: 'generate-verify-revise' as const,
    scope: {
      projectId: input.scope.projectId, worldGroupId: input.worldGroupId,
      chapterIds: [input.chapter.id!], outlineNodeIds: [input.chapter.outlineNodeId],
    },
    permissions: {
      contextSourceKeys: [...SOURCE_KEYS],
      writeTargets: skill.writeTargets.map(target => ({
        table: target.table, fields: [...target.fields], mode: 'author-confirmed' as const,
      })),
    },
    executionBindings: [{ stepId: EMOTION_BEAT_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: {
      maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: 18_000, maxOutputTokens: 3_000,
      maxAttemptsPerStep: 1, maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'emotion-beats.candidate', kind: 'output-present' as const, required: true },
      { id: 'emotion-beats.author', kind: 'author-confirmed' as const, required: true },
      { id: 'emotion-beats.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'emotion-beats.terminal', kind: 'terminal' as const,
      verifier: EMOTION_BEAT_VERIFIER_SET_V1,
      criterionIds: ['emotion-beats.candidate', 'emotion-beats.author', 'emotion-beats.post-state'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function assertCandidateRunTarget(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: EmotionBeatCandidateV1,
): void {
  const target = snapshot.contract.scope
  if (
    candidate.projectId !== scope.projectId
    || target.projectId !== scope.projectId
    || target.worldGroupId !== candidate.worldGroupId
    || (snapshot.run.worldGroupId ?? null) !== candidate.worldGroupId
    || target.chapterIds?.length !== 1 || target.chapterIds[0] !== candidate.chapterId
    || target.outlineNodeIds?.length !== 1 || target.outlineNodeIds[0] !== candidate.outlineNodeId
  ) throw new SfProjectCopyError("/source_27df4139dd1308de20dafa69", '情感节拍候选与 Run 目标不匹配。')
}

async function assembleEmotionBeatContext(input: {
  locale: LangCode
  scope: WorkspaceScope
  chapterId: number
  outlineNodeId: number
  worldGroupId: number | null
}) {
  const continuitySnapshot = await prepareContinuityContext({
    projectId: input.scope.projectId,
    chapterId: input.chapterId,
    scope: input.scope,
  })
  return assembleContext({
    locale: input.locale,
    projectId: input.scope.projectId, scope: input.scope, worldGroupId: input.worldGroupId,
    chapterId: input.chapterId, outlineNodeId: input.outlineNodeId,
    sourceKeys: [...SOURCE_KEYS], inputBudgetMaxTokens: 18_000,
    continuitySnapshot,
  })
}

async function contextInputHash(assembled: Awaited<ReturnType<typeof assembleEmotionBeatContext>>) {
  return hashCanonicalValue({
    included: assembled.included,
    omitted: assembled.omitted,
    trimmed: assembled.trimmed,
    segments: assembled.segments.map(segment => ({ label: segment.label, content: segment.content })),
  })
}

async function unfinishedEmotionBeatRuns(scope: WorkspaceScope, chapterId: number) {
  const rows = await readOwnedRows<{ id?: number; status: string; contractJson: string }>(scope, 'agentRuns', { owner: 'work' })
  const pending = rows.filter(row => ['running', 'paused', 'awaiting_confirmation', 'verifying'].includes(row.status) &&
    row.contractJson?.includes('prose.emotion-beats'))
  const ids: number[] = []
  for (const row of pending) {
    if (!row.id) continue
    const native = await readAgentRunV1(scope, row.id)
    if (isEmotionBeatRun(native) && native.contract.scope.chapterIds?.[0] === chapterId) ids.push(row.id)
  }
  return ids
}

async function emotionSourceFingerprint(baselineHash: string, assembled: Awaited<ReturnType<typeof assembleEmotionBeatContext>>, messages: ChatMessage[]) {
  return hashCanonicalValue({ baselineHash, contextHash: await contextInputHash(assembled), messages })
}

export async function readEmotionBeatSourceV1(input: { scope: WorkspaceScope; chapterId: number; worldGroupId: number | null }) {
  const current = await baseline(input.scope, input.chapterId, input.worldGroupId)
  const assembled = await assembleEmotionBeatContext({ ...input, locale: getLang(), outlineNodeId: current.chapter.outlineNodeId })
  if (!assembled.included.includes('chapterOutline')) throw new ExtractionEvidenceStaleError(getProjectCopy().text('/source_9d4ed45a1e5dde8fb2fa3ddc'))
  const messages = buildEmotionBeatPromptFromContext(assembled.text)
  return { sourceHash: await emotionSourceFingerprint(current.baselineHash, assembled, messages),
    contextSources: assembled.included, unfinishedRunIds: await unfinishedEmotionBeatRuns(input.scope, input.chapterId) }
}

function formalCardMatches(candidate: EmotionBeatCandidateV1, card: Record<string, any> | null | undefined): boolean {
  return !!card?.id
    && card.chapterId === candidate.chapterId
    && card.chapterTitle === candidate.chapterTitle
    && card.overallArc === candidate.overallArc
    && card.beats === JSON.stringify(candidate.beats)
    && card.source === 'ai'
}

function assertFormalCardMatches(candidate: EmotionBeatCandidateV1, card: Record<string, any> | null | undefined): asserts card is Record<string, any> & { id: number } {
  if (!card?.id) throw new SfProjectCopyError("/source_0d434a3c29287fd05f33747a", '情感节拍终验缺少正式卡。')
  if (!formalCardMatches(candidate, card)) throw new SfProjectCopyError("/source_413b5e76f8f7d83b8b0c3552", '情感节拍正式后状态与候选不一致。')
}

async function assertCandidateFreshBeforeWrite(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  candidate: EmotionBeatCandidateV1
}): Promise<AgentRunSnapshotV1> {
  const current = await baseline(input.scope, input.candidate.chapterId, input.candidate.worldGroupId)
  const currentContext = await assembleEmotionBeatContext({
    locale: input.candidate.instructionLocale ?? 'zh-CN',
    scope: input.scope,
    chapterId: input.candidate.chapterId,
    outlineNodeId: input.candidate.outlineNodeId,
    worldGroupId: input.candidate.worldGroupId,
  })
  if (
    current.baselineHash === input.candidate.baselineHash
    && await contextInputHash(currentContext) === input.candidate.contextInputHash
  ) return input.snapshot
  const snapshot = await append(input.scope, input.snapshot, 'candidate.staled', {
    stepId: EMOTION_BEAT_STEP_ID_V1,
    candidateHash: input.candidate.candidateHash,
    reason: 'emotion-beat-baseline-changed',
  })
  throw Object.assign(new SfProjectCopyError("/source_8395e697e2e4f10157a56a40", '章节或现有情感节拍卡已变化，请重新生成。'), { snapshot })
}

async function candidateSourceIsFresh(input: {
  scope: WorkspaceScope
  candidate: EmotionBeatCandidateV1
}): Promise<boolean> {
  const current = await baseline(input.scope, input.candidate.chapterId, input.candidate.worldGroupId)
  const currentContext = await assembleEmotionBeatContext({
    locale: input.candidate.instructionLocale ?? 'zh-CN',
    scope: input.scope,
    chapterId: input.candidate.chapterId,
    outlineNodeId: input.candidate.outlineNodeId,
    worldGroupId: input.candidate.worldGroupId,
  })
  return current.sourceBaselineHash === input.candidate.sourceBaselineHash
    && await contextInputHash(currentContext) === input.candidate.contextInputHash
}

async function assertCandidateSourceFreshAfterWrite(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  candidate: EmotionBeatCandidateV1
}): Promise<AgentRunSnapshotV1> {
  if (await candidateSourceIsFresh(input)) return input.snapshot
  const snapshot = await append(input.scope, input.snapshot, 'candidate.staled', {
    stepId: EMOTION_BEAT_STEP_ID_V1,
    candidateHash: input.candidate.candidateHash,
    reason: 'emotion-beat-source-changed-after-formal-write',
  })
  throw Object.assign(new SfProjectCopyError("/source_63b8b677ecf302c5f2726e03", '正式写入后上游章节或上下文已变化，本次回执不会通过终验。'), { snapshot })
}

export async function generateEmotionBeatCandidateV1(input: {
  scope: WorkspaceScope
  chapterId: number
  worldGroupId: number | null
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  authority?: EmotionBeatDispatchAuthority
  onDurableRun?: (runId: number) => Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: EmotionBeatCandidateV1 }> {
  const locale = getLang()
  const before = await baseline(input.scope, input.chapterId, input.worldGroupId)
  let snapshot = await createAgentRunV1({
    scope: input.scope, worldGroupId: input.worldGroupId,
    contract: contract({ locale, scope: input.scope, worldGroupId: input.worldGroupId, chapter: before.chapter }),
  })
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: EMOTION_BEAT_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: EMOTION_BEAT_STEP_ID_V1, attempt: 1 })
  const authority = input.authority
  let waitingForModel = false
  let dispatch: ChatResult | undefined
  try {
    const assembled = await assembleEmotionBeatContext({
      locale,
      scope: input.scope, worldGroupId: input.worldGroupId,
      chapterId: input.chapterId, outlineNodeId: before.chapter.outlineNodeId,
    })
    if (!assembled.included.includes('chapterOutline')) throw new SfProjectCopyError("/source_9d4ed45a1e5dde8fb2fa3ddc", '当前章纲为空，不能生成情感节拍。')
    const messages = buildEmotionBeatPromptFromContext(assembled.text)
    if (authority && (!input.aiConfig || input.runAI ||
      await emotionSourceFingerprint(before.baselineHash, assembled, messages) !== authority.sourceHash))
      throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_ad0bfdd9334caed4b7449426', '情感节拍审批后来源或模型已变化。'))
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id, stepId: EMOTION_BEAT_STEP_ID_V1, attempt: 1,
      projectId: input.scope.projectId, worldGroupId: input.worldGroupId,
      declaredSourceKeys: [...SOURCE_KEYS], assembled,
      boundary: { chapterId: input.chapterId, outlineNodeId: before.chapter.outlineNodeId },
      readerVersion: 'emotion-beats-context-v1',
    })
    snapshot = await append(input.scope, snapshot, 'context.assembled', {
      stepId: EMOTION_BEAT_STEP_ID_V1, attempt: 1, manifestHash: manifest.manifestHash,
    })
    snapshot = await append(input.scope, snapshot, 'model.requested', {
      stepId: EMOTION_BEAT_STEP_ID_V1, attempt: 1,
      bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]),
    })
    await input.onDurableRun?.(snapshot.run.id)
    const meta = { category: 'emotion.beat' as const, projectId: input.scope.projectId, contextOverflowPolicy: 'reject' as const }
    const route = authority && input.aiConfig ? resolveRequestConfig(input.aiConfig, meta) : undefined
    if (authority && route) dispatch = { beforeModelDispatch: async () => {
      await authority.assertDispatch(route.config)
      const currentSource = await readEmotionBeatSourceV1(input)
      if (currentSource.sourceHash !== authority.sourceHash || currentSource.unfinishedRunIds.some(id => id < snapshot.run.id))
        throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_4cc350fb765446660c7ac4c4', '情感节拍来源已变化，或本章已有未处理的运行。'))
      const currentRun = await readAgentRunV1(input.scope, snapshot.run.id)
      if (currentRun.projection.state !== 'running' || currentRun.projection.lastSequence !== snapshot.projection.lastSequence)
        throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_98203a35596549e7c655c25b', '情感节拍运行已暂停或推进。'))
      await authority.assertDispatch(route.config)
    } }
    waitingForModel = true
    const raw = await (input.runAI
      ? input.runAI(messages)
      : chat(messages, input.aiConfig!, meta, input.signal, dispatch, undefined, route))
    waitingForModel = false
    snapshot = (await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id, expectedLastSequence: snapshot.projection.lastSequence,
      stepId: EMOTION_BEAT_STEP_ID_V1, attempt: 1, artifactKind: 'raw-response', content: raw })).snapshot
    snapshot = await append(input.scope, snapshot, 'model.responded', {
      stepId: EMOTION_BEAT_STEP_ID_V1, attempt: 1, outputHash: await hashCanonicalValue({ raw }),
    })
    const draft = parseEmotionBeatCandidateDraftV1(raw)
    const body = {
      version: 1 as const, kind: 'emotion-beat-candidate' as const, portable: false as const,
      instructionLocale: locale,
      projectId: input.scope.projectId, chapterId: input.chapterId,
      outlineNodeId: before.chapter.outlineNodeId, worldGroupId: input.worldGroupId,
      chapterTitle: before.outline.title || before.chapter.title, contextManifestHash: manifest.manifestHash,
      contextInputHash: await contextInputHash(assembled), sourceBaselineHash: before.sourceBaselineHash,
      baselineHash: before.baselineHash, ...draft,
    }
    const candidate = { ...body, candidateHash: await hashCanonicalValue(body) }
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
      stepId: EMOTION_BEAT_STEP_ID_V1, attempt: 1,
      candidateHash: candidate.candidateHash, requiresConfirmation: true,
    })
    const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate })
    return { snapshot: saved.snapshot, candidate }
  } catch (error) {
    if (authority && waitingForModel && !(error instanceof ModelDispatchGuardRejectedV1) && !modelDispatchWasCancelledV1(dispatch)) {
      await append(input.scope, snapshot, 'run.paused', { reason: 'emotion-beat-model-outcome-unknown', recoverable: false })
      throw error
    }
    if (snapshot.projection.steps[EMOTION_BEAT_STEP_ID_V1]?.status === 'running') {
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: EMOTION_BEAT_STEP_ID_V1, attempt: 1,
        code: 'emotion-beat-generation-failed', retryable: false,
        category: 'protocol', action: 'fail',
      })
    }
    if (snapshot.projection.state !== 'failed') {
      await append(input.scope, snapshot, 'run.failed', { code: 'emotion-beat-generation-failed', retryable: false })
    }
    throw error
  }
}

export async function readPendingEmotionBeatCandidateV1(input: {
  scope: WorkspaceScope
  chapterId: number
  worldGroupId: number | null
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: EmotionBeatCandidateV1 } | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['awaiting_confirmation', 'running', 'verifying'].includes(row.status)
      && (row.worldGroupId ?? null) === input.worldGroupId
      && row.contractJson?.includes('prose.emotion-beats')
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      const snapshot = await readAgentRunV1(input.scope, row.id)
      if (
        snapshot.contract.scope.chapterIds?.length !== 1
        || snapshot.contract.scope.chapterIds[0] !== input.chapterId
      ) continue
      const { candidate } = await latestState(input.scope, row.id)
      assertCandidateRunTarget(input.scope, snapshot, candidate)
      if (candidate.worldGroupId === input.worldGroupId) return { snapshot, candidate }
    } catch {
      // Damaged historical candidates remain auditable but are not recoverable.
    }
  }
  return null
}

export async function adoptEmotionBeatCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  authority?: EmotionBeatDecisionAuthority
  onDurableBoundary?: (
    boundary: EmotionBeatAdoptionBoundaryV1,
    snapshot: AgentRunSnapshotV1,
  ) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; receiptHash: string; recordId: number }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const { candidate, intent: savedIntent } = await latestState(input.scope, input.runId)
  assertCandidateRunTarget(input.scope, snapshot, candidate)
  const authority = input.authority
  if (authority) {
    if (!isEmotionBeatRun(snapshot) || authority.lastSequence !== snapshot.projection.lastSequence || authority.candidateHash !== candidate.candidateHash)
      throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_ac737a0e1d59ac0bb3064cff', '情感节拍候选确认后已变化。'))
    await authority.assertCommitAuthority()
  }
  let intent = savedIntent
  const step = snapshot.projection.steps[EMOTION_BEAT_STEP_ID_V1]
  const completedCard = (await readOwnedRows<any>(input.scope, 'emotionBeatCards', { owner: 'work' }))
    .find(row => row.chapterId === candidate.chapterId)
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash && intent) {
    const currentAdoptionHash = completedCard?.id
      ? await hashCanonicalValue({
          intentHash: intent.intentHash, recordId: completedCard.id, card: storedCardBody(completedCard),
        })
      : null
    const sourceFresh = await candidateSourceIsFresh({ scope: input.scope, candidate })
    if (currentAdoptionHash !== step?.adoptionHash || !sourceFresh) {
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope, runId: snapshot.run.id,
        reason: currentAdoptionHash !== step?.adoptionHash
          ? 'emotion-beat-card-changed-after-verification'
          : 'emotion-beat-source-changed-after-verification',
      })
      await append(input.scope, snapshot, 'candidate.staled', {
        stepId: EMOTION_BEAT_STEP_ID_V1, candidateHash: candidate.candidateHash,
        reason: currentAdoptionHash !== step?.adoptionHash
          ? 'emotion-beat-card-changed-after-verification'
          : 'emotion-beat-source-changed-after-verification',
      })
      throw new SfProjectCopyError("/source_cb114759873fb8907c61e9cd", '情感节拍完成回执已过期；正式卡或上游上下文在终验后发生变化。')
    }
    return { snapshot, receiptHash: snapshot.projection.terminalReceiptHash, recordId: completedCard!.id }
  }
  if (snapshot.projection.state === 'awaiting_confirmation') {
    snapshot = await assertCandidateFreshBeforeWrite({ scope: input.scope, snapshot, candidate })
    if (!intent) {
      const body = {
        version: 1 as const, kind: 'emotion-beat-adoption-intent' as const,
        portable: false as const, candidate,
      }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent })
      snapshot = saved.snapshot
      await input.onDurableBoundary?.('intent.checkpoint', snapshot)
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: EMOTION_BEAT_STEP_ID_V1, candidateHash: candidate.candidateHash, decision: 'adopt',
    }, authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: EMOTION_BEAT_STEP_ID_V1, candidateHash: candidate.candidateHash, intentHash: intent.intentHash,
    })
    await input.onDurableBoundary?.('adoption.started', snapshot)
  } else if (step?.confirmation !== 'adopt' || !intent) {
    throw new SfProjectCopyError("/source_e9c6dc0121c28127edca94e7", '情感节拍候选不在可恢复采纳状态。')
  }

  let adoptionHash = snapshot.projection.steps[EMOTION_BEAT_STEP_ID_V1]?.adoptionHash
  let card = (await readOwnedRows<any>(input.scope, 'emotionBeatCards', { owner: 'work' }))
    .find(row => row.chapterId === candidate.chapterId)
  if (!adoptionHash) {
    // If the process died after the formal write, reuse that exact post-state.
    // Otherwise repeat the CAS immediately before the first formal mutation so
    // a crash after adoption.started cannot write a now-stale candidate.
    if (!formalCardMatches(candidate, card)) {
      const sourceRevision = authority ? await emotionSourceRevision(input.scope) : undefined
      snapshot = await assertCandidateFreshBeforeWrite({ scope: input.scope, snapshot, candidate })
      const writeCard = () => {
        const pending = adopt({
          projectId: input.scope.projectId, scope: input.scope,
          target: 'emotionBeatCards', mode: 'add',
          data: {
            chapterId: candidate.chapterId, chapterTitle: candidate.chapterTitle,
            overallArc: candidate.overallArc, beats: candidate.beats, source: 'ai',
          },
        }, authority ? { transaction: Dexie.currentTransaction! } : undefined)
        // The registered collection writer may finish on a native Promise.
        // Resume its readback in the caller's Dexie zone without double waitFor.
        return (authority ? Dexie.Promise.resolve(pending) : pending).then(adopted => {
          if (adopted.unknown.length || adopted.typeErrors.length || adopted.fkErrors.length || adopted.skipped.length) {
            throw new SfProjectCopyError("/source_d9ce0f94c4a84afbb12d7dac", '情感节拍采纳未完整通过注册表校验。')
          }
          return readOwnedRows<any>(input.scope, 'emotionBeatCards', { owner: 'work' }).then(rows => {
            const actual = rows.find(row => row.chapterId === candidate.chapterId)
            assertFormalCardMatches(candidate, actual)
            return authority ? Dexie.Promise.resolve(authority.assertCommitAuthority()).then(() => actual) : actual
          })
        })
      }
      card = authority ? await withExtractionSourceTransactionV1([...emotionContextWriteTables(), db.agentRuns], async () => {
        await authority.assertCommitAuthority()
        const baselineNow = await baseline(input.scope, candidate.chapterId, candidate.worldGroupId)
        const currentRun = await db.agentRuns.get(snapshot.run.id)
        if (!currentRun || currentRun.lastSequence !== snapshot.projection.lastSequence || currentRun.contractHash !== snapshot.projection.contractHash ||
          baselineNow.baselineHash !== candidate.baselineHash || await emotionSourceRevision(input.scope) !== sourceRevision)
          throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_b83924b173ffe83dcc2b473d', '正式写入前原情感节拍来源已变化。'))
        await authority.assertCommitAuthority()
      }, writeCard) : await writeCard()
    }
    assertFormalCardMatches(candidate, card)
    await input.onDurableBoundary?.('formal.written', snapshot)
    adoptionHash = await hashCanonicalValue({ intentHash: intent.intentHash, recordId: card.id, card: storedCardBody(card) })
    if (authority) await authority.assertCommitAuthority()
    snapshot = await append(input.scope, snapshot, 'adoption.committed', {
      stepId: EMOTION_BEAT_STEP_ID_V1, candidateHash: candidate.candidateHash, adoptionHash,
    })
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }
  if (!formalCardMatches(candidate, card)) {
    snapshot = await append(input.scope, snapshot, 'candidate.staled', {
      stepId: EMOTION_BEAT_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      reason: 'emotion-beat-card-changed-before-terminal-verification',
    })
    throw Object.assign(new SfProjectCopyError("/source_004dfb09e8ef7feefc192efc", '情感节拍正式卡在采纳后、终验前发生变化。'), { snapshot })
  }
  const terminalSourceRevision = authority ? await emotionSourceRevision(input.scope) : undefined
  snapshot = await assertCandidateSourceFreshAfterWrite({ scope: input.scope, snapshot, candidate })
  if (snapshot.projection.steps[EMOTION_BEAT_STEP_ID_V1]?.status === 'running') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: EMOTION_BEAT_STEP_ID_V1, attempt: 1, outputHash: adoptionHash,
    })
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state === 'running') {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: EMOTION_BEAT_VERIFIER_SET_V1,
    })
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  card ??= (await readOwnedRows<any>(input.scope, 'emotionBeatCards', { owner: 'work' }))
    .find(row => row.chapterId === candidate.chapterId)
  assertFormalCardMatches(candidate, card)
  const postStateHash = await hashCanonicalValue(storedCardBody(card))
  const receipt = await createVerificationReceiptV1({
    version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [candidate.contextManifestHash], candidateHashes: [candidate.candidateHash],
    adoptionEventIds: [], postStateHash, verifierSetVersion: EMOTION_BEAT_VERIFIER_SET_V1,
    criteria: [
      { id: 'emotion-beats.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'emotion-beats.author', status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: 'emotion-beats.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  if (authority) {
    snapshot = await acceptExtractionReceiptV1({ scope: input.scope, snapshot, receiptHash: receipt.receiptHash, tables: emotionContextWriteTables(),
      verifySources: async () => {
        await authority.assertCommitAuthority()
        if (await emotionSourceRevision(input.scope) !== terminalSourceRevision)
          throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_56fe2a2351d4ca7c5ccf2c4f', '签发回执前原情感节拍来源已变化。'))
      }, verifyPostState: async () => {
        const current = await baseline(input.scope, candidate.chapterId, candidate.worldGroupId)
        if (await hashCanonicalValue(storedCardBody(current.card)) !== postStateHash)
          throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_f30a7a3c63497665a22cebbe', '签发回执前原情感节拍已变化。'))
        await authority.assertCommitAuthority()
      } })
  } else snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, receiptHash: receipt.receiptHash, recordId: card.id }
}

export async function rejectEmotionBeatCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  operationFingerprint?: string
  authority?: EmotionBeatDecisionAuthority
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const { candidate } = await latestState(input.scope, input.runId)
  assertCandidateRunTarget(input.scope, snapshot, candidate)
  if (input.authority && (!isEmotionBeatRun(snapshot) || snapshot.projection.lastSequence !== input.authority.lastSequence ||
    input.authority.candidateHash !== candidate.candidateHash)) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_ac737a0e1d59ac0bb3064cff', '情感节拍候选确认后已变化。'))
  const confirmation = snapshot.projection.steps[EMOTION_BEAT_STEP_ID_V1]?.confirmation
  if (confirmation !== 'reject') {
    if (snapshot.projection.state !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_07867d4b6362e5ba65abc18e", '情感节拍候选不在等待确认状态。')
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: EMOTION_BEAT_STEP_ID_V1, candidateHash: candidate.candidateHash, decision: 'reject',
    }, input.authority?.assertCommitAuthority)
  } else if (snapshot.projection.state === 'cancelled') return snapshot
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-rejected-emotion-beats', operationFingerprint: input.operationFingerprint }, input.authority?.assertCommitAuthority)
}

export async function abandonEmotionBeatRunV1(input: {
  scope: WorkspaceScope
  runId: number
  lastSequence: number
  operationFingerprint?: string
  assertCommitAuthority: (transaction?: Transaction) => Promise<void>
}) {
  const { snapshot, candidate } = await readEmotionBeatRunV1(input.scope, input.runId)
  if (candidate || !['paused', 'running'].includes(snapshot.projection.state) || snapshot.projection.lastSequence !== input.lastSequence ||
    snapshot.projection.steps[EMOTION_BEAT_STEP_ID_V1]?.confirmation === 'adopt')
    throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_2728e3a9e9360e0177c6f658', '情感节拍运行已经推进，请重新读取。'))
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-abandoned-emotion-beats', operationFingerprint: input.operationFingerprint }, input.assertCommitAuthority)
}
