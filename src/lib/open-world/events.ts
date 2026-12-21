import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import { scopeTransactionTables } from '../workspace/scope'
import { assertTextOpenWorldRuntimeNewWorkV1 } from './source-admission'
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import {
  applyProductRuntimeEvent,
  assertFormalRuntimeSourceUnchangedV1,
  hashProductRuntimeStateV1,
  replayProductRuntimeEventsVerifiedAsyncV1,
  updateProductRuntimeSessionHeadV1,
} from '../product/runtime-core'
import type {
  ProductRuntimeEvent,
  ProductRuntimeSession,
  TextOpenWorldEffectPlanV1,
  TextOpenWorldEffectReceiptV1,
  TextOpenWorldCommandOutcomeV1,
  TextOpenWorldDegradationV1,
  TextOpenWorldOutcomeReasonV1,
  TextOpenWorldOutcomeBatchReceiptV1,
  TextOpenWorldRandomRequestV1,
  TextOpenWorldRulesetStampV1,
} from '../types'
import { parseTextOpenWorldCommandEventPayloadV1 } from './command-contract'
import { createTextOpenWorldEffectCatalogV1 } from './effect-dsl'
import {
  createTextOpenWorldOutcomeFingerprintV1,
  parseTextOpenWorldEffectsAppliedEventPayloadV1,
  parseTextOpenWorldRandomResolvedEventPayloadV1,
  parseTextOpenWorldRandomRequestV1,
  replayTextOpenWorldEventProtocolV1,
  resolveTextOpenWorldRandomEvidenceV1,
} from './event-contract'
import {
  assertTextOpenWorldVNextProjectionBindingV1,
  verifyTextOpenWorldVNextSessionBindingV1,
} from './session-binding'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_7c8e33996186f162ea713d41", `[text-open-world-event] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function payload(event: ProductRuntimeEvent): unknown { try { return JSON.parse(event.payloadJson) } catch { fail(((sfDetailP0)=>new SfProjectCopyText("/source_b0f074163a85c0b2aa97e3d7",`事件${sfDetailP0} payload不是合法JSON`,{p0:sfDetailP0}))(sfCopyParameter(event.sequence))) } }

function priorReceipt(input: {
  commandId: string
  commandSequence: number
  outcomeFingerprint: string
  events: ProductRuntimeEvent[]
  replayed: boolean
}): TextOpenWorldOutcomeBatchReceiptV1 {
  const effectEvent = input.events.find(event => event.type === 'text-open-world.effects.applied' && parseTextOpenWorldEffectsAppliedEventPayloadV1(payload(event)).commandId === input.commandId)
  if (!effectEvent?.id) fail(new SfProjectCopyText("/source_6250da241ad04f75cffaf69d",'已提交Effect事件缺少持久化ID'))
  const effectPayload = parseTextOpenWorldEffectsAppliedEventPayloadV1(payload(effectEvent))
  if (effectPayload.outcomeFingerprint !== input.outcomeFingerprint || effectPayload.commandSequence !== input.commandSequence) fail(new SfProjectCopyText("/source_cc734cf6a8ef645a943ca305",'相同commandId的结果批次内容不同'))
  const randomEvents = effectPayload.randomEventSequences.map(sequence => input.events.find(event => event.sequence === sequence) ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_a36f435296c0da43225adeba",`随机事件不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(sequence))))
  if (randomEvents.some(event => !event.id)) fail(new SfProjectCopyText("/source_abdbfad1de6de7b32ea38546",'已提交随机事件缺少持久化ID'))
  return {
    schema: 'storyforge.text-open-world.outcome-batch-receipt', version: 1, status: 'committed',
    commandId: input.commandId, commandSequence: input.commandSequence,
    randomEventIds: randomEvents.map(event => event.id!), randomEventSequences: [...effectPayload.randomEventSequences],
    effectsEventId: effectEvent.id, effectsEventSequence: effectEvent.sequence, resultingSequence: effectEvent.sequence,
    outcomeFingerprint: input.outcomeFingerprint, replayed: input.replayed,
    outcome: effectPayload.outcome, reason: effectPayload.reason, degradation: effectPayload.degradation,
  }
}

export interface TextOpenWorldOutcomeAuthorityV1 {
  requestFingerprint: string
  expectedHeadSequence: number
  expectedHeadHash: string
  assertMaySettle: (session: ProductRuntimeSession, transaction?: Transaction) => Promise<void>
  signal?: AbortSignal
}

/**
 * Appends the deterministic outcome of an already accepted command as one
 * atomic event batch. Random draws are derived from the frozen Session seed;
 * callers can request ranges but cannot supply outcomes.
 */
export async function commitTextOpenWorldOutcomeBatchV1(input: {
  sessionId: number
  commandId: string
  ruleset: TextOpenWorldRulesetStampV1
  randomRequests: TextOpenWorldRandomRequestV1[]
  plan: TextOpenWorldEffectPlanV1
  receipt: TextOpenWorldEffectReceiptV1
  outcome: TextOpenWorldCommandOutcomeV1
  degradation: TextOpenWorldDegradationV1 | null
  reason: TextOpenWorldOutcomeReasonV1 | null
}, authority?: TextOpenWorldOutcomeAuthorityV1): Promise<TextOpenWorldOutcomeBatchReceiptV1> {
  if (!Number.isSafeInteger(input.sessionId) || input.sessionId < 1) fail(new SfProjectCopyText("/source_613d8c43bffb3278fe49ea05",'sessionId无效'))
  if (!Array.isArray(input.randomRequests) || input.randomRequests.length > 128) fail(new SfProjectCopyText("/source_a0b2abd5964a63b67fda114e",'randomRequests最多128项'))
  const randomRequests = input.randomRequests.map((request, index) => parseTextOpenWorldRandomRequestV1(request, `randomRequests[${index}]`))
  const previewSession = await db.productRuntimeSessions.get(input.sessionId)
  if (!previewSession || previewSession.kind !== 'text-open-world') fail(new SfProjectCopyText("/source_2d1a429161f7cd905434072c",'文字开放世界Session不存在'))
  const binding = await verifyTextOpenWorldVNextSessionBindingV1(previewSession)
  const tables = [
    db.productRuntimeSessions,
    db.productRuntimeEvents,
    db.productReleases,
    db.productBuilds,
    db.productProductions,
    db.productProductionBriefs,
  ]
  return db.transaction('rw', authority ? scopeTransactionTables(...tables) : tables,
    async transaction => {
    const session = await db.productRuntimeSessions.get(input.sessionId)
    if (!session || session.kind !== 'text-open-world') fail(new SfProjectCopyText("/source_2d1a429161f7cd905434072c",'文字开放世界Session不存在'))
    const events = await db.productRuntimeEvents.where('sessionId').equals(input.sessionId).sortBy('sequence')
    await assertFormalRuntimeSourceUnchangedV1({
      previewSession,
      session,
      frozen: binding.formal,
    })
    const commandEvent = events.find(event => event.commandId === input.commandId)
    if (!commandEvent || commandEvent.type !== 'text-open-world.command.committed') fail(new SfProjectCopyText("/source_33196c2c8b658ababe2bf18b",'对应命令尚未提交'))
    const command = parseTextOpenWorldCommandEventPayloadV1(payload(commandEvent))
    if (command.envelope.commandId !== input.commandId) fail(new SfProjectCopyText("/source_8c4bab1c59c04b3c970143e2",'命令索引与payload不一致'))
    if (authority && command.requestFingerprint !== authority.requestFingerprint) fail(new SfProjectCopyText('/source_0694814e160da2b8359d1756', '已核对的原命令回执已变化'))
    const outcomeFingerprint = await createTextOpenWorldOutcomeFingerprintV1({
      commandId: input.commandId, commandSequence: commandEvent.sequence, ruleset: input.ruleset,
      randomRequests, plan: input.plan, receipt: input.receipt, outcome: input.outcome, reason: input.reason, degradation: input.degradation,
    })
    const projection = await replayTextOpenWorldEventProtocolV1(events, session.seed)
    const existing = projection.batches.find(batch => batch.commandId === input.commandId)
    if (existing) return priorReceipt({ commandId: input.commandId, commandSequence: commandEvent.sequence, outcomeFingerprint, events, replayed: true })
    assertTextOpenWorldRuntimeNewWorkV1(binding.formal.runtimePackage, '新增运行结果事件')
    if (session.status !== 'active') fail(new SfProjectCopyText("/source_68a22b5f651aaaaac16f63bf",'只有active Session可以提交结果批次'))
    if (session.rulesetVersion !== input.ruleset.version) fail(new SfProjectCopyText("/source_ba951949efbb905f6b0d2c80",'结果批次rulesetVersion与Session不一致'))
    if (projection.pendingCommandId !== input.commandId) fail(new SfProjectCopyText("/source_b118e53df262d9edf62307b4",'对应命令不是当前待处理命令'))
    const pendingSuffix = events.filter(event => event.sequence > commandEvent.sequence)
    if (pendingSuffix.some(event => event.type !== 'text-open-world.random.resolved')
      || pendingSuffix.length > randomRequests.length) fail(new SfProjectCopyText("/source_db7712b234416dbf1a169a6a",'待处理命令包含无法恢复的事件后缀'))
    const existingRandomEventSequences: number[] = []
    for (let index = 0; index < pendingSuffix.length; index += 1) {
      const event = pendingSuffix[index]
      if (event.sequence !== commandEvent.sequence + index + 1) fail(new SfProjectCopyText("/source_049773cc261706d0ba15c89f",'待处理命令随机事件序号不连续'))
      if (event.sessionId !== input.sessionId
        || event.actorKey !== command.envelope.actorKey
        || event.targetKey != null
        || event.commandId != null
        || event.baseSequence != null
        || event.baseStateHash != null) {
        fail(((sfDetailP03)=>new SfProjectCopyText("/source_b45829dfde97b61c905fa09d",`待处理命令随机前缀索引字段不一致:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(index)))
      }
      const random = parseTextOpenWorldRandomResolvedEventPayloadV1(payload(event))
      const expected = await resolveTextOpenWorldRandomEvidenceV1({
        seed: session.seed,
        commandId: input.commandId,
        commandSequence: commandEvent.sequence,
        drawIndex: index,
        request: randomRequests[index],
      })
      if (random.commandId !== input.commandId
        || random.commandSequence !== commandEvent.sequence
        || canonicalProductProductionJsonV2(random.ruleset) !== canonicalProductProductionJsonV2(input.ruleset)
        || canonicalProductProductionJsonV2(random.evidence) !== canonicalProductProductionJsonV2(expected)) {
        fail(((sfDetailP04)=>new SfProjectCopyText("/source_585f3c66cadf0a921f40f013",`待处理命令随机前缀与确定性请求不一致:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(index)))
      }
      existingRandomEventSequences.push(event.sequence)
    }

    const now = Date.now()
    // Hashing is asynchronous; keep this atomic outcome transaction alive
    // while the pure replay runs outside its Dexie zone.
    let currentState = await Dexie.waitFor(Dexie.ignoreTransaction(() =>
      replayProductRuntimeEventsVerifiedAsyncV1(JSON.parse(session.initialStateJson), events)))
    if (authority) {
      if (currentState.lastSequence !== authority.expectedHeadSequence ||
        await hashProductRuntimeStateV1(currentState) !== authority.expectedHeadHash) fail(new SfProjectCopyText('/source_929a9b36f14219a02a85409c', '已核对的待结算命令或存档头已变化'))
      await authority.assertMaySettle(session, transaction)
    }
    let sequence = projection.lastSequence
    assertTextOpenWorldVNextProjectionBindingV1(currentState.textOpenWorld, binding)
    if (currentState.textOpenWorld) {
      const verified = await createTextOpenWorldEffectCatalogV1(currentState.textOpenWorld.runtimePackage).apply({ plan: input.plan, state: currentState.textOpenWorld.state })
      if (canonicalProductProductionJsonV2(verified.receipt) !== canonicalProductProductionJsonV2(input.receipt)) fail(new SfProjectCopyText("/source_9fb270051c5b40b0969d7dea",'Effect回执与当前Session投影不一致'))
    }
    const appended: ProductRuntimeEvent[] = []
    for (let index = pendingSuffix.length; index < randomRequests.length; index += 1) {
      sequence += 1
      const evidence = await resolveTextOpenWorldRandomEvidenceV1({ seed: session.seed, commandId: input.commandId, commandSequence: commandEvent.sequence, drawIndex: index, request: randomRequests[index] })
      const event: ProductRuntimeEvent = {
        projectId: session.projectId, worldGroupId: session.worldGroupId ?? null, sessionId: input.sessionId, sequence,
        type: 'text-open-world.random.resolved', actorKey: command.envelope.actorKey, targetKey: null,
        commandId: null, baseSequence: null, baseStateHash: null,
        payloadJson: JSON.stringify({
          schema: 'storyforge.text-open-world.random-resolved-event', version: 1,
          commandId: input.commandId, commandSequence: commandEvent.sequence, ruleset: input.ruleset, evidence,
        }), createdAt: now,
      }
      currentState = applyProductRuntimeEvent(currentState, event); appended.push(event)
    }
    sequence += 1
    const effectPayload = parseTextOpenWorldEffectsAppliedEventPayloadV1({
      schema: 'storyforge.text-open-world.effects-applied-event', version: 1,
      commandId: input.commandId, commandSequence: commandEvent.sequence, ruleset: input.ruleset,
      randomEventSequences: [...existingRandomEventSequences, ...appended.map(event => event.sequence)], plan: input.plan, receipt: input.receipt, outcomeFingerprint,
      outcome: input.outcome, reason: input.reason, degradation: input.degradation,
    })
    const effectEvent: ProductRuntimeEvent = {
      projectId: session.projectId, worldGroupId: session.worldGroupId ?? null, sessionId: input.sessionId, sequence,
      type: 'text-open-world.effects.applied', actorKey: command.envelope.actorKey, targetKey: null,
      commandId: null, baseSequence: null, baseStateHash: null, payloadJson: JSON.stringify(effectPayload), createdAt: now,
    }
    currentState = applyProductRuntimeEvent(currentState, effectEvent); appended.push(effectEvent)
    await replayTextOpenWorldEventProtocolV1([...events, ...appended], session.seed)
    const stateJson = JSON.stringify(currentState)
    const stateHash = await hashProductRuntimeStateV1(currentState)
    const abort = () => transaction.abort()
    authority?.signal?.addEventListener('abort', abort, { once: true })
    try {
      await authority?.assertMaySettle(session, transaction)
      const runtimeEvents = transaction.table<ProductRuntimeEvent, number>(db.productRuntimeEvents.name)
      for (const event of appended) event.id = await runtimeEvents.add(event)
      await updateProductRuntimeSessionHeadV1({
        sessionId: input.sessionId,
        sequence,
        stateJson,
        stateHash,
        updatedAt: now,
      })
      await authority?.assertMaySettle(session, transaction)
      return priorReceipt({ commandId: input.commandId, commandSequence: commandEvent.sequence, outcomeFingerprint, events: [...events, ...appended], replayed: false })
    } finally {
      authority?.signal?.removeEventListener('abort', abort)
    }
  })
}
