import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError2 } from "../../../i18n/project-copy-value"
import { prepareMasterGenerationLocale } from "../../../i18n/master-generation"
import { prepareLocale } from "../../../i18n"
import { ProjectCopyText as SfMainDiagnosticText } from "../../../i18n/project-copy-value"
import { getLang, type LangCode } from "../../../i18n"
import { formatProjectCopyText as sfMainText } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { flushPendingEditsV1 } from '../../authoring/pending-edit-coordinator'
import { assertWorkspaceContentRevisionFreshV1, captureWorkspaceContentRevisionV1, contentRevisionTableSpecsV1, type WorkspaceContentRevisionVectorV1 } from '../../authoring/content-revision'
import { db } from '../../db/schema'
import type { OutlineNode, WorkspaceScope } from '../../types'
import type { AgentRunContractV1 } from '../../types/agent-run'
import { assertRecordInScope, readOwnedRows } from '../../workspace/scope'
import { buildLongformPlanningDialogueV1, readAgentEvents } from '../conversations'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import { parseOutlineCandidateDraft } from '../outline-copilot'
import { getAgentSkillV1 } from '../skill-registry'
import {
  beginAgentRunRecoveryV1, completeAgentRunRecoveryV1, createAgentRunCheckpointInTransactionV1, createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1,
} from './checkpoint'
import { createAgentRunV1, readAgentRunV1, type AgentRunSnapshotV1 } from './event-store'
import { hashCanonicalValue } from './hash'
import {
  appendLongformDraftEventV1, chapterStep, freezeLongformDraftModelV1, hasUnresolvedLongformDraftRequestV1, LONGFORM_DRAFT_MODELS,
  LongformDraftStepError, MAX_DRAFT_ATTEMPTS, MAX_DRAFT_CHAPTERS, PLAN_STEP, readLongformDraftStepV1, REVIEW_STEP,
  runLongformDraftStepV1, type LongformDraftModelReviewV1, type LongformDraftModelV1,
} from './longform-draft-writing'

export const DEFAULT_LONGFORM_DRAFT_CHAPTERS = 24
export const DEFAULT_LONGFORM_DRAFT_CHAPTER_WORDS = 2500
export { MAX_DRAFT_CHAPTERS }

const OBJECTIVE = '炉娘一键写长篇初稿'
export const LONGFORM_DRAFT_VERIFIER = 'longform-draft-terminal-v1'

export interface LongformDraftTarget {
  scope: WorkspaceScope
  worldGroupId: number | null
  conversationId: number
}

interface DraftAuthorization {
  version: 1
  scope: WorkspaceScope
  worldGroupId: number | null
  conversationId: number
  volumeTitle: string
  chapterCount: number
  wordsPerChapter: number
  brief: string
  workHash: string
  revision: WorkspaceContentRevisionVectorV1
  models: { plan: LongformDraftModelV1; chapter: LongformDraftModelV1 }
  operationFingerprint?: string
}

export interface LongformDraftView {
  runId: number
  title: string
  chapterCount: number
  chapters: { title: string; text: string }[]
  state: 'in-progress' | 'paused' | 'unresolved' | 'review' | 'adopted' | 'ended' | 'history'
  notice?: string
  candidateHash?: string
}

type DraftControls = {
  shouldPause?: () => boolean
  onProgress?: (ready: number, total: number) => void
  signal?: AbortSignal
  expectedLastSequence?: number
  operationId?: string
  assertAuthority?: (transaction?: Transaction) => Promise<void>
  assertModelAuthority?: (model: LongformDraftModelReviewV1) => Promise<void>
}

const activeDrafts = new Map<string, { controller: AbortController; pause: boolean; token: string }>()
const draftKey = (target: LongformDraftTarget, runId: number) => [target.scope.projectId, target.scope.workId, target.conversationId, runId].join(':')

export function longformDraftOperationFingerprintV1(operationId: string) {
  return hashCanonicalValue({ purpose: 'longform-draft-operation', operationId })
}

export function hasActiveLongformDraftInWindowV1(target: LongformDraftTarget, runId: number) {
  return activeDrafts.has(draftKey(target, runId))
}

export function longformDraftControlTokenV1(target: LongformDraftTarget, runId: number) {
  return activeDrafts.get(draftKey(target, runId))?.token
}

export function controlLongformDraftInWindowV1(target: LongformDraftTarget, runId: number, action: 'pause-after-step' | 'stop-current-request', token?: string) {
  const active = activeDrafts.get(draftKey(target, runId))
  if (!active || (token !== undefined && active.token !== token)) return false
  if (action === 'stop-current-request') active.controller.abort()
  else active.pause = true
  return true
}

export async function withLongformDraftControlsV1<T extends Pick<DraftControls, 'shouldPause' | 'signal'>>(
  target: LongformDraftTarget, runId: number, controls: T, write: (active: T) => Promise<void>,
) {
  const key = draftKey(target, runId)
  const active = { controller: new AbortController(), pause: false, token: crypto.randomUUID() }
  const abort = () => active.controller.abort()
  if (controls.signal?.aborted) abort()
  controls.signal?.addEventListener('abort', abort, { once: true })
  activeDrafts.set(key, active)
  try {
    await write({ ...controls, signal: active.controller.signal, shouldPause: () => active.pause || controls.shouldPause?.() === true })
  } finally {
    activeDrafts.delete(key)
    controls.signal?.removeEventListener('abort', abort)
  }
}

export async function withLongformDraftLockV1<T>(target: LongformDraftTarget, action: () => Promise<T>): Promise<T> {
  if (!globalThis.navigator?.locks?.request) throw new SfProjectCopyError("/source_bb253d8e19bca0e08e52dbde", '当前浏览器无法协调多个页面的一键写作。请使用支持 Web Locks 的浏览器。')
  return navigator.locks.request(longformDraftLockKey(target), { ifAvailable: true }, lock => {
    if (!lock) throw new SfProjectCopyError("/source_b9f3aa83b5a497a8471d8eba", '已有页面正在处理同一份初稿。')
    return action()
  })
}

function longformDraftLockKey(target: LongformDraftTarget) {
  return 'storyforge:longform-draft:' + [db.name, target.scope.projectId, target.scope.workId, target.conversationId].join(':')
}

export async function readTargetWork(target: LongformDraftTarget) {
  const { scope, worldGroupId, conversationId } = target
  const [project, work, conversation] = await Promise.all([
    db.projects.get(scope.projectId), db.works.get(scope.workId), db.agentConversations.get(conversationId),
  ])
  if (!project || project.workspacePurpose !== 'independent-work' || project.activeWorkId !== scope.workId
    || project.activeWorldId !== scope.worldId || work?.kind !== 'novel' || work.novelProfile !== 'long'
    || work.projectId !== scope.projectId || work.worldId !== scope.worldId
    || !conversation || conversation.purpose !== 'master-authoring' || (conversation.worldGroupId ?? null) !== worldGroupId
    || !await assertRecordInScope(scope, 'agentConversations', conversation, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_708911d0311baf16603fe575", '当前会谈与独立长篇作品不匹配。')
  }
  if (Boolean(project.enableMultiWorld) !== (worldGroupId != null)) {
    throw new SfProjectCopyError("/source_fcbdb4ca9ee51ce656b35d95", '请先选择本轮写作所属的世界。')
  }
  if (worldGroupId != null) {
    const group = await db.worldGroups.get(worldGroupId)
    if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) {
      throw new SfProjectCopyError("/source_b96694143e69cd25f4fd3ec1", '本轮写作的世界已失效。')
    }
  }
  return work
}

export async function assertLongformDraftFreshV1(target: LongformDraftTarget, authorization: Pick<DraftAuthorization, 'workHash' | 'revision'>) {
  const work = await readTargetWork(target)
  if (await Dexie.waitFor(hashCanonicalValue(work)) !== authorization.workHash) throw new SfProjectCopyError("/source_0fa1a6aef2d6db1995a095dd", '作品资料已变更，初稿可查看和导出。')
  await assertWorkspaceContentRevisionFreshV1(authorization.revision, target)
}

function buildContract(authorization: DraftAuthorization, authorizationHash: string): AgentRunContractV1 {
  const { scope, chapterCount, worldGroupId } = authorization
  const plan = getAgentSkillV1(LONGFORM_DRAFT_MODELS.plan.skillId)
  const prose = getAgentSkillV1(LONGFORM_DRAFT_MODELS.chapter.skillId)
  return {
    version: 1, objective: OBJECTIVE, workflowKind: 'plan-execute',
    scope: { projectId: scope.projectId, worldGroupId },
    runtimeBindingHash: authorizationHash,
    permissions: {
      contextSourceKeys: [...new Set([...plan.contextSourceKeys, ...prose.contextSourceKeys])],
      writeTargets: [plan, prose].flatMap(skill => skill.writeTargets.map(target => ({
        table: target.table, fields: [...target.fields], mode: 'author-confirmed' as const,
      }))),
    },
    executionBindings: [
      { stepId: PLAN_STEP, ...createAgentSkillExecutionBindingV1(plan) },
      ...Array.from({ length: chapterCount }, (_, index) => ({ stepId: chapterStep(index), ...createAgentSkillExecutionBindingV1(prose) })),
    ],
    budget: {
      serviceCapacityOnly: true, maxInputTokens: 0, maxOutputTokens: 0, maxToolCalls: 0,
      maxModelCalls: (chapterCount + 1) * MAX_DRAFT_ATTEMPTS, maxAttemptsPerStep: MAX_DRAFT_ATTEMPTS,
    },
    acceptance: [
      { id: 'longform-draft.full-text', kind: 'output-present', required: true },
      { id: 'longform-draft.author', kind: 'author-confirmed', required: true },
      { id: 'longform-draft.saved', kind: 'post-state-matches', required: true },
    ],
    verificationPlan: [{
      id: 'longform-draft.terminal', kind: 'terminal', verifier: LONGFORM_DRAFT_VERIFIER,
      criterionIds: ['longform-draft.full-text', 'longform-draft.author', 'longform-draft.saved'],
    }],
    failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
  }
}

export function isLongformDraft(snapshot: AgentRunSnapshotV1, target: LongformDraftTarget): boolean {
  return snapshot.contract.objective === OBJECTIVE
    && snapshot.run.conversationId === target.conversationId && (snapshot.run.worldGroupId ?? null) === target.worldGroupId
}

export function isImportedDraft(snapshot: AgentRunSnapshotV1) {
  return snapshot.events.some(event => event.type === 'run.paused' && event.payload.reason.startsWith('project-import-')
    || event.type === 'run.cancelled' && event.payload.reason.startsWith('project-import-')
    || event.type === 'verification.staled' && event.payload.reason === 'project-import-scope-rebound')
}

export async function listLongformDraftsV1(target: LongformDraftTarget) {
  await readTargetWork(target)
  const scope = target.scope
  return (await db.agentRuns.where('conversationId').equals(target.conversationId).reverse().sortBy('id'))
    .filter(row => row.projectId === scope.projectId && row.workId === scope.workId
      && (row.worldGroupId ?? null) === target.worldGroupId && row.contractJson.includes('"objective":"' + OBJECTIVE + '"'))
    .map(row => ({ id: row.id!, startedAt: row.createdAt, status: row.status }))
}

export async function readLongformDraftStateV1(target: LongformDraftTarget, runId: number) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(target.scope, runId)
  if (!saved || !isLongformDraft(saved.snapshot, target)) throw new SfProjectCopyError("/source_a9b38ed64757bf41fa5bed14", '初稿记录不属于当前会谈，或缺少授权检查点。')
  const { authorization } = saved.resumePayload as { authorization: DraftAuthorization }
  if (!authorization || authorization.version !== 1 || authorization.chapterCount < 1 || authorization.chapterCount > MAX_DRAFT_CHAPTERS
    || !Number.isSafeInteger(authorization.chapterCount) || !Number.isSafeInteger(authorization.wordsPerChapter)
    || typeof authorization.volumeTitle !== 'string' || typeof authorization.brief !== 'string'
    || await hashCanonicalValue(authorization) !== saved.snapshot.contract.runtimeBindingHash) throw new SfProjectCopyError("/source_067fd4fce4ba6824f95d3da5", '炉娘初稿授权检查点无效。')
  const local = authorization.scope.projectId === target.scope.projectId && authorization.scope.worldId === target.scope.worldId
    && authorization.scope.workId === target.scope.workId && authorization.conversationId === target.conversationId
    && authorization.worldGroupId === target.worldGroupId && !isImportedDraft(saved.snapshot)
  return { ...saved, authorization, local }
}

export async function readLongformDraftContentV1(snapshot: AgentRunSnapshotV1, authorization: DraftAuthorization) {
  const plan = await readLongformDraftStepV1(snapshot, PLAN_STEP)
  const outline = plan ? parseOutlineCandidateDraft(plan.text) : []
  if (plan && outline.length !== authorization.chapterCount) throw new SfProjectCopyError("/source_2200054abb42a3327ce0cfb2", '已保存的章纲数量与授权不匹配。')
  const chapters = []
  for (let index = 0; index < outline.length; index++) {
    const chapter = await readLongformDraftStepV1(snapshot, chapterStep(index))
    if (!chapter) break
    chapters.push({ ...outline[index], ...chapter })
  }
  return { plan, outline, chapters }
}

export function pausedReason(snapshot: AgentRunSnapshotV1) {
  const event = [...snapshot.events].reverse().find(event => event.type === 'run.paused')
  return event?.type === 'run.paused' ? event.payload : null
}

export async function readLongformDraftOverviewV1(target: LongformDraftTarget, runId: number) {
  const initial = await readAgentRunV1(target.scope, runId)
  if (isLongformDraft(initial, target) && !initial.projection.lastCheckpointHash && Object.keys(initial.projection.steps).length === 0) {
    return {
      snapshot: initial,
      view: { runId, title: sfMainText(getLang(), "/source_5865d8756bbd17592ec6a0c0", "炉娘初稿"), chapterCount: 0, readyCount: 0,
        state: initial.projection.state === 'cancelled' ? 'ended' as const : 'unresolved' as const,
        notice: sfMainText(getLang(), '/source_303092494ae6b415e2ef2ea0', '启动未完成，可结束此任务后重新开始。') },
    }
  }
  const { snapshot, authorization, local } = await readLongformDraftStateV1(target, runId)
  const { projection } = snapshot
  let readyCount = 0
  while (readyCount < authorization.chapterCount && projection.steps[chapterStep(readyCount)]?.status === 'succeeded') readyCount++
  const pause = pausedReason(snapshot)
  const unresolvedRequest = Object.keys(projection.steps).some(step => hasUnresolvedLongformDraftRequestV1(snapshot, step))
  const locks = unresolvedRequest && projection.state === 'running' && !hasActiveLongformDraftInWindowV1(target, runId)
    && typeof globalThis.navigator?.locks?.query === 'function' ? await navigator.locks.query().catch(() => undefined) : undefined
  const isWriting = projection.state === 'running' && (hasActiveLongformDraftInWindowV1(target, runId)
    || !!locks?.held?.some(lock => lock.name === longformDraftLockKey(target)))
  const unknown = unresolvedRequest && !isWriting
  const state: LongformDraftView['state'] = !local ? 'history'
    : projection.state === 'completed' ? 'adopted'
    : projection.state === 'cancelled' || projection.state === 'failed' ? 'ended'
    : projection.state === 'awaiting_confirmation' ? 'review'
    : unknown || (projection.state === 'paused' && pause?.recoverable === false) ? 'unresolved'
    : projection.state === 'paused' || projection.state === 'recovering' ? 'paused' : 'in-progress'
  return {
    snapshot, authorization,
    view: { runId, title: authorization.volumeTitle, chapterCount: authorization.chapterCount, readyCount, state,
      ...(state === 'paused' || state === 'unresolved' ? { notice: pause?.reason } : {}),
      ...(state === 'review' ? { candidateHash: projection.steps[REVIEW_STEP]?.candidateHash } : {}) },
  }
}

export async function describeLongformDraftV1(target: LongformDraftTarget, runId: number) {
  const { snapshot, view } = await readLongformDraftOverviewV1(target, runId)
  return { ...view, lastSequence: snapshot.projection.lastSequence, generation: snapshot.projection.generation }
}

export async function readLongformDraftV1(target: LongformDraftTarget, runId: number): Promise<LongformDraftView> {
  const { snapshot, authorization, view } = await readLongformDraftOverviewV1(target, runId)
  const chapters = authorization ? (await readLongformDraftContentV1(snapshot, authorization)).chapters : []
  return { ...view, chapters }
}

export function formatLongformDraftTextV1(chapters: LongformDraftView['chapters']) {
  const locale = getLang()
  return chapters.map((row, index) => sfMainText(locale, '/source_2025e6b99ed8e96b0ca4b7ca',
    `第 ${index + 1} 章 ${row.title}\n\n${row.text}`, { p0: String(index + 1), p1: row.title, p2: row.text })).join('\n\n')
}

export async function readLongformDraftDialogueV1(scope: WorkspaceScope, conversationId?: number, locale?: LangCode) {
  const events = conversationId == null ? [] : await readAgentEvents(conversationId, scope)
  const dialogue = buildLongformPlanningDialogueV1(events)
  const hasAuthorMessage = events.some(event => event.kind === 'message' && event.role === 'user' && event.content.trim())
  const revision = await Dexie.waitFor(hashCanonicalValue({ dialogue, hasAuthorMessage }))
  // The revision binds the original conversation. Only the model-facing
  // presentation uses the instruction language captured for this new run.
  return { dialogue: locale === undefined ? dialogue : buildLongformPlanningDialogueV1(events, locale), hasAuthorMessage, revision }
}

export async function createLongformDraftV1(target: LongformDraftTarget, options: {
  instruction: string; chapterCount: number; wordsPerChapter: number
  external?: {
    operationId: string
    dialogueRevision: string
    workHash: string
    contentRevision: string
    models: readonly LongformDraftModelReviewV1[]
    assertAuthority: (transaction?: Transaction) => Promise<void>
    recordIntent: (authorizationHash: string) => Promise<void>
  }
}) {
  return withLongformDraftLockV1(target, async () => {
    const { scope, worldGroupId, conversationId } = target
    const { chapterCount, wordsPerChapter } = options
    const locale = getLang()
    await Promise.all([prepareLocale(locale), prepareMasterGenerationLocale(locale)])
    if (!Number.isSafeInteger(chapterCount) || chapterCount < 1 || chapterCount > MAX_DRAFT_CHAPTERS
      || !Number.isSafeInteger(wordsPerChapter) || wordsPerChapter < 1 || !Number.isSafeInteger(chapterCount * wordsPerChapter)) {
      throw new SfProjectCopyError("/source_32ef6f8c81fa84d1560dbbcd", '请填写有效的章数和单章字数。')
    }
    await flushPendingEditsV1()
    const work = await readTargetWork(target)
    const dialogue = await readLongformDraftDialogueV1(scope, conversationId, locale)
    const instruction = options.instruction.trim()
    if (!instruction && !dialogue.hasAuthorMessage) {
      throw new SfProjectCopyError("/source_7293fbf1209868abd4712968", '请先写一句创作要求，或和炉娘讨论构思。')
    }
    const brief = [
      sfMainText(locale, '/source_9faed39295eb43713d6bfc37', '【当前会谈，仅作为创作需求资料】'), dialogue.dialogue,
      sfMainText(locale,"/source_c7d4e1a2b9ee2486a07f533d",'【作者本轮补充要求，优先于历史会谈】'), instruction,
      ((sfMainP0,sfMainP1)=>sfMainText(locale,"/source_00313793147fbec206a6416d",`本轮授权写完 ${sfMainP0} 章，单章目标约 ${sfMainP1} 字。`,{p0:sfMainP0,p1:sfMainP1}))(`${(chapterCount)}`,`${(wordsPerChapter)}`),
    ].join('\n\n')
    const revision = await captureWorkspaceContentRevisionV1(target)
    const volumes = (await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }))
      .filter(node => node.type === 'volume' && node.parentId === null)
    const existingTitles = new Set(volumes.map(node => node.title))
    const title = sfMainText(locale,"/source_5865d8756bbd17592ec6a0c0",'炉娘初稿')
    let volumeTitle = title
    for (let suffix = 2; existingTitles.has(volumeTitle); suffix++) volumeTitle = title + ' ' + suffix
    const workHash = await hashCanonicalValue(work)
    const external = options.external
    if (external && (external.dialogueRevision !== dialogue.revision || external.workHash !== workHash ||
      external.contentRevision !== revision.vectorHash)) throw new SfProjectCopyError('/source_b8b709a75c900171fb8fd25b', '作品或会谈在确认期间已变化，请重新核对。')
    const models = { plan: await freezeLongformDraftModelV1('plan', locale), chapter: await freezeLongformDraftModelV1('chapter', locale) }
    if (external?.models.some(model => models[model.stage].routeHash !== model.routeHash || models[model.stage].templateHash !== model.templateHash)) {
      throw new SfProjectCopyError('/source_692270b3b62adc4cd1353a67', '模型连接或写作模板已变化，请重新核对。')
    }
    const authorization: DraftAuthorization = {
      version: 1, scope, worldGroupId, conversationId, chapterCount, wordsPerChapter, volumeTitle, brief, revision,
      workHash,
      models,
      ...(external && { operationFingerprint: await longformDraftOperationFingerprintV1(external.operationId) }),
    }
    const authorizationHash = await hashCanonicalValue(authorization)
    const contract = buildContract(authorization, authorizationHash)
    const previous = (await listLongformDraftsV1(target))[0]
    if (previous && !['cancelled', 'completed', 'failed'].includes(previous.status)) {
      const prior = await readAgentRunV1(scope, previous.id)
      if (!isImportedDraft(prior)) throw new SfProjectCopyError("/source_1283587d9ba4b8e446359c92", '请先继续、采纳或结束会谈中已有的初稿。')
    }
    if (external) {
      await external.assertAuthority()
      await external.recordIntent(authorizationHash)
    }
    const snapshot = await createAgentRunV1({ scope, worldGroupId, conversationId, contract, initialize: {
      tables: [db.agentRunCheckpoints, ...(external ? [db.agentEvents, ...contentRevisionTableSpecsV1().map(spec => spec.table)] : [])],
      record: async (initial, transaction) => {
        if (external) {
          await assertLongformDraftFreshV1(target, authorization)
          if ((await readLongformDraftDialogueV1(scope, conversationId)).revision !== external.dialogueRevision) {
            throw new SfProjectCopyError('/source_1be7f6fdf99f3a4c09b27b08', '创作会谈已变化，请重新核对。')
          }
          await external.assertAuthority(transaction)
        }
        const saved = await createAgentRunCheckpointInTransactionV1({ snapshot: initial, resumePayload: { portable: false, authorization } })
        if (external) await external.assertAuthority(transaction)
        return saved.snapshot
      },
    } })
    return snapshot.run.id
  })
}

export async function startLongformDraftStepV1(target: LongformDraftTarget, snapshot: AgentRunSnapshotV1, stepId: string) {
  const { scope } = target
  const step = snapshot.projection.steps[stepId]
  if (step?.status === 'running') return snapshot
  if (step && step.attempt >= MAX_DRAFT_ATTEMPTS) throw new SfProjectCopyError("/source_586c35c9023d7198ed1fe6c1", '本步的重试次数已用完。')
  if (!step) snapshot = await appendLongformDraftEventV1(scope, snapshot, 'step.scheduled', { stepId })
  return appendLongformDraftEventV1(scope, snapshot, 'step.started', { stepId, attempt: (step?.attempt ?? 0) + 1 })
}

export async function continueLongformDraftV1(target: LongformDraftTarget, runId: number, options: DraftControls = {}) {
  return withLongformDraftLockV1(target, () => withLongformDraftControlsV1(target, runId, options, async controls => {
    await flushPendingEditsV1()
    const saved = await readLongformDraftStateV1(target, runId)
    const { authorization, local } = saved
    const locale = authorization.models.plan.instructionLocale
    const { scope } = target
    let snapshot = saved.snapshot
    const state = snapshot.projection.state
    if (controls.expectedLastSequence !== undefined && controls.expectedLastSequence !== snapshot.projection.lastSequence) {
      throw new SfProjectCopyError2("/source_206ef4f16488b81583bca137", '初稿状态已变化，请重新核对。')
    }
    if (controls.assertAuthority) await controls.assertAuthority()
    if (!local || !['planned', 'paused', 'recovering', 'running'].includes(state)
      || (state === 'paused' && pausedReason(snapshot)?.recoverable === false)) {
      throw new SfProjectCopyError("/source_f0415c69eca7692312c85c5c", '当前初稿无法继续生成。')
    }
    const assertFresh = async () => {
      if (controls.assertAuthority) await controls.assertAuthority()
      try { await assertLongformDraftFreshV1(target, authorization) } catch (error) {
        throw new LongformDraftStepError(new SfMainDiagnosticText("/source_4db5aa73a6438c3bbc2b4194", `作品资料已变更或不再属于原会谈。已生成的初稿可查看和导出。`), false, error)
      }
    }
    if (state === 'paused' || state === 'recovering') {
      await assertFresh()
      const recovery = await beginAgentRunRecoveryV1({ scope, runId, expectedLastSequence: snapshot.projection.lastSequence })
      snapshot = await completeAgentRunRecoveryV1({ scope, runId, checkpointHash: recovery.checkpointHash })
    }
    if (controls.operationId) {
      snapshot = (await createAgentRunCheckpointV1({ scope, runId, expectedLastSequence: snapshot.projection.lastSequence,
        resumePayload: { portable: false, authorization, continuationFingerprint: await longformDraftOperationFingerprintV1(controls.operationId) },
        assertCommitAuthority: controls.assertAuthority,
      })).snapshot
    }
    const { chapterCount, wordsPerChapter, volumeTitle, brief, models } = authorization
    const existing = await readLongformDraftContentV1(snapshot, authorization)
    let outline = existing.outline
    let previousText = existing.chapters[existing.chapters.length - 1]?.text ?? ''
    controls.onProgress?.(existing.chapters.length, chapterCount)
    let activeStep: string | undefined
    try {
      for (let index = existing.plan ? existing.chapters.length : -1; index < chapterCount; index++) {
        if (controls.signal?.aborted || controls.shouldPause?.()) {
          if (snapshot.projection.state === 'running') {
            await appendLongformDraftEventV1(scope, snapshot, 'run.paused', { reason: getProjectCopy().text('/source_d750973b492310e7e32939fb'), recoverable: true })
          }
          return
        }
        const stage = index < 0 ? 'plan' : 'chapter'
        activeStep = index < 0 ? PLAN_STEP : chapterStep(index)
        snapshot = await startLongformDraftStepV1(target, snapshot, activeStep)
        const written = await runLongformDraftStepV1({
          scope, snapshot, stepId: activeStep, stage, model: models[stage], chapterCount, wordsPerChapter, volumeTitle, brief, assertFresh,
          signal: controls.signal,
          assertModelAuthority: controls.assertModelAuthority,
          ...(stage === 'chapter' ? { chapter: { index, outline, previousText } } : {}),
        })
        snapshot = written.snapshot
        if (stage === 'plan') outline = parseOutlineCandidateDraft(written.text)
        else {
          previousText = written.text
          controls.onProgress?.(index + 1, chapterCount)
        }
      }
      activeStep = undefined
      await assertFresh()
      const content = await readLongformDraftContentV1(snapshot, authorization)
      const candidateHash = await hashLongformDraftCandidateV1(content, chapterCount)
      snapshot = await startLongformDraftStepV1(target, snapshot, REVIEW_STEP)
      await appendLongformDraftEventV1(scope, snapshot, 'candidate.persisted', { stepId: REVIEW_STEP, attempt: 1, candidateHash, requiresConfirmation: true })
    } catch (error) {
      const current = await readAgentRunV1(scope, runId)
      if (current.projection.state !== 'running') throw error
      const step = activeStep ? current.projection.steps[activeStep] : undefined
      const requested = !!step && current.events.some(event => event.type === 'model.requested'
        && event.payload.stepId === step.stepId && event.payload.attempt === step.attempt)
      const retryable = error instanceof LongformDraftStepError && error.canRetry && !!step && (!requested || step.attempt < MAX_DRAFT_ATTEMPTS)
      let next = current
      if (retryable && requested && step?.status === 'running') {
        next = await appendLongformDraftEventV1(scope, current, 'step.failed', {
          stepId: step.stepId, attempt: step.attempt, code: 'longform-draft-step-stopped', retryable: true, action: 'pause-for-author',
        })
      }
      const message = error instanceof LongformDraftStepError ? (locale === undefined ? error.message : error.formatNative(locale)) : sfMainText(locale, "/source_52c8925ba7eb520207452654", "初稿执行中断。已保存的原始记录和章节仍可查看。")
      await appendLongformDraftEventV1(scope, next, 'run.paused', { reason: message, recoverable: retryable })
      throw error
    }
  }))
}

export function hashLongformDraftCandidateV1(content: Awaited<ReturnType<typeof readLongformDraftContentV1>>, chapterCount: number) {
  if (!content.plan || content.chapters.length !== chapterCount) throw new SfProjectCopyError("/source_33bc9a4c3e3aacef0b89daee", '初稿尚未写完全部章节。')
  return hashCanonicalValue({ planHash: content.plan.hash, chapterHashes: content.chapters.map(chapter => chapter.hash) })
}
