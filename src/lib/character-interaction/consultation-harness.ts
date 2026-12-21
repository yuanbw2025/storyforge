import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, {type Table, type Transaction} from 'dexie'
import {assertCurrentProductEntryV1} from '../product/product-catalog'
import {db} from '../db/schema'
import {scopeTransactionTables} from '../workspace/scope'
import type {WorkspaceScope, ProductProductionBriefV3, ContextManifestPointerV1, AgentRunEventTypeV1, AgentRunEventRecord} from '../types'
import {executeFrozenFormalAIEntryV1} from '../agent/formal-ai-entry'
import {hashCanonicalValue, canonicalStringify, hashCanonicalValueInTransactionV1} from '../agent/run/hash'
import {createVerificationReceiptV1} from '../agent/run/verification-receipt'
import {appendAgentRunEventWithSettlementInTransactionV1, readAgentRunV1, readVerifiedAgentRunInTransactionV1,
  withAgentRunMutationLockV1, type AgentRunSnapshotV1} from '../agent/run/event-store'
import {createAgentRunCheckpointInTransactionV1} from '../agent/run/checkpoint'
import {parseAgentRunEventV1} from '../agent/run/event-schema'
import {createChatSourceRunHarnessV1, type ChatSourceRunPayloadV1} from './source-run-harness'
import {CHAT_CONSULTATION_PROMPT_V2, createChatPlanArtifactV2, parseChatPlanCandidateV2} from './consultation-candidate'
import {readChatConsultationContextV2, validateChatConsultationRequestV2, type ChatConsultationContextV2, type ChatConsultationRequestV2} from './consultation-context'
import {prepareChatPlanWriteV2, commitChatPlanWriteV2} from './consultation-store'
import {parseChatAuthoringSettings, type ChatAuthoringSettings} from './authoring-contract'
import {chatPlanValuesV1, type ChatPlanFieldV1, type ChatPlanChangeV1} from './consultation-plan'

export const CHAT_CONSULTATION_STEP_V2 = 'chat:consult-v2'
export const CHAT_CONSULTATION_SKILL_V2 = 'chat.consult.v2'
export const CHAT_CONSULTATION_MODEL_CATEGORY_V2 = 'authoring.chat-consultation'
const STEP = CHAT_CONSULTATION_STEP_V2, VERIFIER = 'chat-consult-v2', CRITERION = 'plan.grounded-fields'
const CONFIRMATION = ['plan.confirmed', 'plan.adopted', 'plan.post-state'] as const
const hash = (value: unknown) => Dexie.currentTransaction ? Dexie.waitFor(hashCanonicalValue(value)) : hashCanonicalValue(value)
const harness = createChatSourceRunHarnessV1<ReturnType<typeof createChatPlanArtifactV2>, ChatConsultationRequestV2, ChatConsultationContextV2>({
  step: STEP, skill: CHAT_CONSULTATION_SKILL_V2, entry: 'chat.consultation', category: CHAT_CONSULTATION_MODEL_CATEGORY_V2, kind: 'storyforge.chat-consultation-run',
  verifier: VERIFIER, lockKey: 'chat-consultation', prompt: (_version, locale) => locale === 'zh-CN' ? CHAT_CONSULTATION_PROMPT_V2 : getProjectCopy(locale).text('/source_81349e3de71c38a9e6566e3e'),
  objective: new ProjectCopyText('/source_5af081154dd477ad98f99282', '根据作者问题与本次选中资料，起草可逐项确认的角色聊天方案；不开始制作、不改世界或知情权限'),
  criterion: CRITERION, confirmationCriteria: CONFIRMATION, writeTargets: [{table: 'chatAuthoringDrafts', fields: ['settingsJson'], mode: 'author-confirmed'}],
  source: {key: 'chat.consultation', options: request => ({chatConsultationRequest: request}), read: readChatConsultationContextV2, validateRequest: validateChatConsultationRequestV2},
  requiresWorldSource: request => request.source !== null,
  createArtifact: createChatPlanArtifactV2, hasCandidate: result => !!result.candidate,
  runModel: ({formalEntry, skill, messages, resolved, scope, signal, result}) => executeFrozenFormalAIEntryV1('chat.consultation', formalEntry, skill,
    'src/lib/character-interaction/consultation-harness.ts', messages, resolved.config,
    {category: CHAT_CONSULTATION_MODEL_CATEGORY_V2, projectId: scope.projectId, contextOverflowPolicy: 'reject'}, signal, result, undefined, resolved),
})
type Payload = ChatSourceRunPayloadV1<ReturnType<typeof createChatPlanArtifactV2>, ChatConsultationRequestV2, ChatConsultationContextV2> & {adoption?: {
  fields: ChatPlanFieldV1[]; originalCandidateHash: string; candidateHash: string; settings: ChatAuthoringSettings; revision: number; postStateHash: string; adoptionHash: string; operationId?: string
}}
async function checked(scope: WorkspaceScope, runId: number) {
  const loaded = await harness.load(scope, runId), payload = loaded.payload as Payload, saved = payload.adoption
  const events = loaded.snapshot.events.filter(event => event.type === 'adoption.committed')
  if (!!saved !== !!events.length) throw new SfProjectCopyError("/source_83b525c3dec43bebef7c6f0a", '方案正文与采纳记录不一致')
  if (saved) {
    parseChatAuthoringSettings(saved.settings)
    const candidate = parseChatPlanCandidateV2(payload.result?.candidate, payload.context)
    if (!saved.fields.length || new Set(saved.fields).size !== saved.fields.length || saved.fields.some(field => !candidate.changes.some(change => change.field === field))) throw new SfProjectCopyError("/source_265173658ba534e799cb2318", '方案采纳字段不属于原候选')
    const values = chatPlanValuesV1(saved.settings)
    if (saved.revision !== payload.context.draftRevision + 1 || saved.fields.some(field => values[field] !== candidate.changes.find(change => change.field === field)!.value)) throw new SfProjectCopyError("/source_6d5d64ecf782ff40f8e7deff", '方案采纳值与作者选择的候选不一致')
    const originalCandidateHash = await hash(payload.result), candidateHash = await hash({originalCandidateHash, fields: saved.fields})
    const postStateHash = await hash({settings: saved.settings, revision: saved.revision})
    const adoptionHash = await hash({candidateHash, postStateHash, operationId: saved.operationId})
    if (saved.originalCandidateHash !== originalCandidateHash || saved.candidateHash !== candidateHash || saved.postStateHash !== postStateHash || saved.adoptionHash !== adoptionHash
      || events.length !== 1 || events[0].type !== 'adoption.committed' || events[0].payload.candidateHash !== candidateHash || events[0].payload.adoptionHash !== adoptionHash
      || !loaded.snapshot.events.some(event => event.type === 'candidate.revised' && event.payload.previousCandidateHash === originalCandidateHash && event.payload.candidateHash === candidateHash)
      || !loaded.snapshot.events.some(event => event.type === 'confirmation.recorded' && event.payload.candidateHash === candidateHash && event.payload.decision === 'adopt')) throw new SfProjectCopyError("/source_cfafcdba0643b211e09becab", '方案选择、确认或采纳证据不一致')
  }
  return {...loaded, payload}
}

export interface ChatConsultationProductionEvidenceV1 {
  runId: number
  pointer: ContextManifestPointerV1
  changes: ChatPlanChangeV1[]
  hasSelectedSources: boolean
}
/** Cheap transaction witness after semantic verification; no crypto or nested run-reader transaction. */
export async function readChatConsultationLineageWitnessV1(scope: WorkspaceScope): Promise<string> {
  const rows = await harness.runs(scope)
  return canonicalStringify(await Promise.all(rows.map(async row => {
    const checkpoints = await db.agentRunCheckpoints.where('runId').equals(row.id!).toArray()
    return {run: row, checkpoints: checkpoints.map(checkpoint => ({id: checkpoint.id, throughSequence: checkpoint.throughSequence,
      checkpointHash: checkpoint.checkpointHash, resumePayloadHash: checkpoint.resumePayloadHash}))}
  })))
}
/** Author-only lineage. Match the actual frozen Brief, never infer adoption from an answer or a pending run. */
export async function readChatConsultationProductionEvidenceV1(scope: WorkspaceScope, brief: ProductProductionBriefV3, pointers?: readonly ContextManifestPointerV1[]): Promise<ChatConsultationProductionEvidenceV1[]> {
  if (brief.intent.productType !== 'character-interaction' || !brief.characterChat) return []
  const settings = brief.characterChat, values = chatPlanValuesV1(settings), claimed = new Set<ChatPlanFieldV1>()
  const evidence: ChatConsultationProductionEvidenceV1[] = []
  for (const row of await harness.runs(scope)) {
    const snapshot = await readAgentRunV1(scope, row.id!)
    if (!snapshot.events.some(event => event.type === 'adoption.committed')) continue
    const {payload} = await checked(scope, row.id!)
    if (!payload.adoption || !payload.manifest || !snapshot.events.some(event => event.type === 'verification.accepted')) continue
    if (pointers && !pointers.some(pointer => pointer.stepId === STEP && pointer.attempt === 1 && pointer.manifestHash === payload.manifestHash)) continue
    const source = payload.context.source
    if (source && (source.worldReleaseHash !== brief.source.worldContentHash || settings.version === 1 || source.projectionHash !== settings.sourceReview?.projectionHash)) continue
    const changes = payload.result!.candidate!.changes.filter(change => payload.adoption!.fields.includes(change.field)
      && !claimed.has(change.field) && values[change.field] === change.value
      && (change.field !== 'openingSituation' || brief.intent.openingSituation === change.value)
      && (change.field !== 'playerRole' || brief.intent.playerRole === change.value)
      && (change.field !== 'experience' || brief.intent.coreExperience.includes(String(change.value)))
      && (change.field !== 'contentBoundaries' || canonicalStringify(brief.intent.contentBoundaries) === canonicalStringify(String(change.value).split('\n').map(line => line.trim()).filter(Boolean)))
      && (change.field !== 'targetPlayMinutes' || brief.scale.targetPlayMinutes === change.value))
    if (!changes.length) continue
    changes.forEach(change => claimed.add(change.field))
    evidence.push({runId: row.id!, pointer: {stepId: STEP, attempt: 1, manifestHash: payload.manifestHash}, changes: structuredClone(changes), hasSelectedSources: source !== null})
  }
  return evidence.sort((a, b) => a.pointer.manifestHash.localeCompare(b.pointer.manifestHash))
}
function appendInTransaction(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: AgentRunEventTypeV1, payload: unknown) {
  const event = parseAgentRunEventV1({version: 1, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1,
    generation: snapshot.projection.generation, projectId: scope.projectId, worldGroupId: snapshot.run.worldGroupId ?? null,
    contractHash: snapshot.run.contractHash, createdAt: Date.now(), type, payload})
  return Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({scope, snapshot, event}))
}

async function verify(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, payload: Payload, transaction?: Transaction) {
  if (snapshot.projection.state === 'completed') return
  const saved = payload.adoption
  if (!saved) throw new SfProjectCopyError("/source_f305437ffe50ffcde4489092", '方案尚未采纳')
  const committed = snapshot.events.find(event => event.type === 'adoption.committed')!
  const events = transaction ? transaction.table<AgentRunEventRecord, number>(db.agentRunEvents.name) : db.agentRunEvents
  const event = (await events.where('runId').equals(snapshot.run.id).toArray()).find(event => event.sequence === committed.sequence && event.type === 'adoption.committed')
  if (!event?.id) throw new SfProjectCopyError("/source_5ec301afbda5cb91297d7a91", '缺少方案采纳事件身份')
  const append = transaction ? appendInTransaction : harness.append
  if (snapshot.projection.state !== 'verifying') snapshot = await append(scope, snapshot, 'verification.started', {verifierSetVersion: VERIFIER})
  const receipt = await Dexie.waitFor(createVerificationReceiptV1({version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation, contractHash: snapshot.run.contractHash,
    contextManifestHashes: [payload.manifestHash], candidateHashes: [saved.candidateHash], adoptionEventIds: [event.id], postStateHash: saved.postStateHash, verifierSetVersion: VERIFIER, acceptedAt: Date.now(),
    criteria: [CRITERION, ...CONFIRMATION].map(id => ({id, status: 'passed', evidenceRefs: [`event:${event.id}`, `post-state:${saved.postStateHash}`]}))}))
  await append(scope, snapshot, 'verification.accepted', {receiptHash: receipt.receiptHash})
}
export async function generateChatConsultationV2(input: Parameters<typeof harness.generate>[0]) {
  const scope = structuredClone(input.scope), view = await harness.generate({...input, scope})
  return readChatConsultationV2(scope, view.runId)
}
export async function readChatConsultationV2(scope: WorkspaceScope, runId: number) {
  const view = await harness.read(scope, runId)
  if (view.context) await checked(scope, runId)
  return {...view, candidateHash: view.result ? await hash(view.result) : null}
}
export async function readLatestChatConsultationV2(scope: WorkspaceScope) {
  const view = await harness.latest(scope)
  return view ? readChatConsultationV2(scope, view.runId) : null
}
export type ChatConsultationViewV2 = Awaited<ReturnType<typeof readChatConsultationV2>>
export async function readChatConsultationAdoptionV2(scope: WorkspaceScope, runId: number) {
  const {snapshot, payload} = await checked(scope, runId)
  if (snapshot.projection.state !== 'completed' || !snapshot.projection.terminalReceiptHash || !payload.adoption) return undefined
  const {operationId, originalCandidateHash, fields, revision, postStateHash} = payload.adoption
  return {operationId, originalCandidateHash, fields, revision, postStateHash, receiptHash: snapshot.projection.terminalReceiptHash}
}
export async function recoverChatConsultationV2(scope: WorkspaceScope, runId: number,
  options?: {expectedLastSequence: number; assertCurrent: () => Promise<void>}) {
  return harness.withLock(scope, true, async () => {
    const {snapshot, payload} = await checked(scope, runId)
    if (options && snapshot.projection.lastSequence !== options.expectedLastSequence) throw new SfProjectCopyError('/source_d78cab070db801a9136d45d7', '原会谈已变化，请重新检查')
    await options?.assertCurrent()
    if (payload.adoption) await verify(scope, snapshot, payload)
    else if (!['completed', 'failed', 'cancelled'].includes(snapshot.projection.state)) await harness.finish(scope, snapshot, payload)
    return readChatConsultationV2(scope, runId)
  })
}
export async function cancelChatConsultationV2(scope: WorkspaceScope, runId: number, options?: Parameters<typeof harness.cancel>[2]) {
  return harness.cancel(scope, runId, options)
}
export async function adoptChatConsultationV2(input: {scope: WorkspaceScope; runId: number; expectedCandidateHash: string; fields: readonly ChatPlanFieldV1[];
  onBoundary?: (boundary: 'before-commit' | 'written-in-transaction' | 'committed') => void | Promise<void>;
  authority?: {expectedLastSequence: number; operationId: string; tables: readonly Table[]; assertCommit: (transaction: Transaction) => Promise<void>}}) {
  const scope = structuredClone(input.scope), fields = [...input.fields].sort(), {runId, expectedCandidateHash} = input
  const operationId = input.authority?.operationId
  return harness.withLock(scope, true, async () => {
    const loaded = await checked(scope, runId), payload = loaded.payload
    if (await hash(payload.result) !== expectedCandidateHash || !payload.result?.candidate) throw new SfProjectCopyError("/source_889368f885cfba4e83006f3a", '本次方案候选已变化或不能采纳')
    if (payload.adoption) {
      if (canonicalStringify(fields) !== canonicalStringify(payload.adoption.fields)) throw new SfProjectCopyError("/source_3c18d0f3487ee4edeb84de14", '本次运行已经采纳其他字段，请在已保存方案中编辑')
      if (operationId && operationId !== payload.adoption.operationId) throw new SfProjectCopyError('/source_2533e498d04b7fe64778befe', '这条候选已被另一项操作采用')
      await verify(scope, loaded.snapshot, payload)
      return readChatConsultationV2(scope, runId)
    }
    assertCurrentProductEntryV1('upper.character-interaction')
    if (loaded.snapshot.projection.state !== 'awaiting_confirmation' ||
      (input.authority && loaded.snapshot.projection.lastSequence !== input.authority.expectedLastSequence)) throw new SfProjectCopyError("/source_5b9fdf63e9afb0e73e966333", '本次方案不在等待作者确认状态或已变化')
    const prepared = await prepareChatPlanWriteV2(scope, payload.request, payload.result.candidate, fields)
    if (await hash(prepared.context) !== await hash(payload.context)) throw new SfProjectCopyError("/source_266dced0e4f24b5f70cb42af", '方案或来源已变化，请重新讨论')
    const candidateHash = await hash({originalCandidateHash: expectedCandidateHash, fields})
    const postStateHash = await hash({settings: prepared.settings, revision: prepared.expected.revision + 1}), adoptionHash = await hash({candidateHash, postStateHash, operationId})
    payload.adoption = {fields, originalCandidateHash: expectedCandidateHash, candidateHash, settings: prepared.settings, revision: prepared.expected.revision + 1,
      postStateHash, adoptionHash, ...(operationId && {operationId})}
    await input.onBoundary?.('before-commit')
    const tables = scopeTransactionTables(db.chatAuthoringDrafts, db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, ...(input.authority?.tables ?? []))
    await withAgentRunMutationLockV1(runId, () => db.transaction('rw', tables, async transaction => {
      let snapshot = await Dexie.Promise.resolve(readVerifiedAgentRunInTransactionV1(scope, runId))
      if (snapshot.projection.lastSequence !== loaded.snapshot.projection.lastSequence || snapshot.projection.state !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_9963730d17911e8bdf75b300", '方案任务已变化，本次没有写入')
      assertCurrentProductEntryV1('upper.character-interaction')
      if (input.authority) await Dexie.Promise.resolve(input.authority.assertCommit(transaction))
      snapshot = await appendInTransaction(scope, snapshot, 'candidate.revised', {stepId: STEP, attempt: 1, previousCandidateHash: expectedCandidateHash, candidateHash})
      snapshot = await appendInTransaction(scope, snapshot, 'confirmation.recorded', {stepId: STEP, candidateHash, decision: 'adopt'})
      snapshot = await appendInTransaction(scope, snapshot, 'adoption.started', {stepId: STEP, candidateHash, intentHash: adoptionHash})
      const saved = await Dexie.Promise.resolve(commitChatPlanWriteV2(prepared, transaction))
      if (hashCanonicalValueInTransactionV1({settings: JSON.parse(saved.settingsJson), revision: saved.revision}) !== postStateHash) throw new SfProjectCopyError("/source_2a0c45ea5a386df504c5742f", '方案写入结果不一致')
      if (input.onBoundary) await Dexie.waitFor(input.onBoundary('written-in-transaction'))
      snapshot = await appendInTransaction(scope, snapshot, 'adoption.committed', {stepId: STEP, candidateHash, adoptionHash})
      snapshot = (await Dexie.Promise.resolve(createAgentRunCheckpointInTransactionV1({snapshot, resumePayload: payload}))).snapshot
      snapshot = await appendInTransaction(scope, snapshot, 'step.succeeded', {stepId: STEP, attempt: 1, outputHash: candidateHash})
      await Dexie.Promise.resolve(verify(scope, snapshot, payload, transaction))
      if (input.authority) await Dexie.Promise.resolve(input.authority.assertCommit(transaction))
    }))
    await input.onBoundary?.('committed')
    return readChatConsultationV2(scope, runId)
  })
}
