import type { LangCode } from '../../i18n/catalog'
import { actionReasonContent } from './action-reason'
import { applyTextOpenWorldEffectPlanForReplayV1, effectSummaryContent } from './effect-dsl'
import { feedbackPresentation, transferFeedbackPresentation, renderFeedbackPresentation } from './feedback-presentation'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'
import { hashProductRuntimeStateV1, readProductRuntimeState } from '../product/runtime-core'
import type {
  CreateTextOpenWorldPreflightFeedbackInputV1,
  ProductRuntimeEvent,
  TextOpenWorldDegradationV1,
  TextOpenWorldEffectChangeV1,
  TextOpenWorldFeedbackReceiptV1,
  TextOpenWorldFeedbackStatusV1,
  TextOpenWorldRandomEvidenceV1,
} from '../types'
import { parseTextOpenWorldCommandEventPayloadV1 } from './command-contract'
import {
  parseTextOpenWorldEffectsAppliedEventPayloadV1,
  parseTextOpenWorldRandomResolvedEventPayloadV1,
  replayTextOpenWorldEventProtocolV1,
} from './event-contract'
import { parseTextOpenWorldModulesV1 } from './modules'
import {
  assertTextOpenWorldVNextProjectionBindingV1,
  verifyTextOpenWorldVNextSessionBindingV1,
} from './session-binding'

type Row = Record<string, unknown>
const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const TERMINAL: TextOpenWorldFeedbackStatusV1[] = ['succeeded', 'failed', 'degraded']

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_8638854df103067efd5a0fdf", `[text-open-world-feedback] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function row(value: unknown, label: string | SfProjectCopyFragment): Row { if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label))); return value as Row }
function exact(value: Row, fields: readonly string[], label: string | SfProjectCopyFragment) { const expected = [...fields].sort(); const actual = Object.keys(value).sort(); if (expected.length !== actual.length || expected.some((field, index) => field !== actual[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_8525acdc7fe0ddd6ec4dbae5",`${sfDetailP02}字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(',')))) }
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): number { if (!Number.isSafeInteger(value) || Number(value) < minimum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP03}无效`,{p0:sfDetailP03}))(sfCopyParameter(label))); return Number(value) }
function nullableInteger(value: unknown, label: string | SfProjectCopyFragment): number | null { return value == null ? null : integer(value, label) }
function token(value: unknown, label: string | SfProjectCopyFragment): string { if (typeof value !== 'string' || !TOKEN.test(value)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP04}无效`,{p0:sfDetailP04}))(sfCopyParameter(label))); return value }
function nullableToken(value: unknown, label: string | SfProjectCopyFragment): string | null { return value == null ? null : token(value, label) }
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string { if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP05}无效`,{p0:sfDetailP05}))(sfCopyParameter(label))); return value.trim().normalize('NFC') }
function eventPayload(event: ProductRuntimeEvent): unknown { try { return JSON.parse(event.payloadJson) } catch { fail(((sfDetailP06)=>new SfProjectCopyText("/source_e5a9a04f450afe52a8ed269a",`事件${sfDetailP06}不是合法JSON`,{p0:sfDetailP06}))(sfCopyParameter(event.sequence))) } }

async function seal(value: Omit<TextOpenWorldFeedbackReceiptV1, 'receiptHash'>): Promise<TextOpenWorldFeedbackReceiptV1> {
  const receipt = await verifyTextOpenWorldFeedbackReceiptV1({ ...value, receiptHash: await hashProductProductionValueV2(value) })
  transferFeedbackPresentation(value.presentation, receipt.presentation)
  return receipt
}

function presentation(status: TextOpenWorldFeedbackStatusV1, actionLabel: string, details: Array<string | SfProjectCopyFragment>, reason: { code: string; message: string | SfProjectCopyFragment } | null, degradation: TextOpenWorldDegradationV1 | null) {
  const headline = status === 'succeeded' ? ((p0) => new SfProjectCopyText('/source_6a25e2975c4054d318ac4ca5', `${p0}已完成`, { p0 }))(sfCopyParameter(actionLabel))
    : status === 'failed' ? ((p0) => new SfProjectCopyText('/source_942be111a05e69a9fd4e1716', `${p0}失败`, { p0 }))(sfCopyParameter(actionLabel))
      : status === 'degraded' ? ((p0) => new SfProjectCopyText('/source_241d832da94ccbe9812b1e80', `${p0}已结算（降级表现）`, { p0 }))(sfCopyParameter(actionLabel))
        : status === 'pending' ? ((p0) => new SfProjectCopyText('/source_23b1c4b8b0ef91eba7b3c41e', `${p0}正在结算`, { p0 }))(sfCopyParameter(actionLabel))
          : reason?.message ?? ((p0) => new SfProjectCopyText('/source_5bb06ddb7fbcc9de0a2d57d0', `${p0}当前不可执行`, { p0 }))(sfCopyParameter(actionLabel))
  const supplemental = degradation ? [((p0) => new SfProjectCopyText('/source_cbeb6e9b624e2dddda6cbfa6', `降级原因：${p0}`, { p0 }))(sfCopyParameter(degradation.message)), ((p0) => new SfProjectCopyText('/source_bc1cd14c98516ad618667002', `替代表现：${p0}`, { p0 }))(sfCopyParameter(degradation.fallback))] : []
  return feedbackPresentation(headline, [...details, ...supplemental], status === 'succeeded' || status === 'degraded')
}

/** Creates a non-terminal UI/AI receipt only for an actual rejection or missing confirmation. */
export async function createTextOpenWorldPreflightFeedbackV1(input: CreateTextOpenWorldPreflightFeedbackInputV1): Promise<TextOpenWorldFeedbackReceiptV1> {
  if (!Number.isSafeInteger(input.sessionId) || input.sessionId < 1) fail(new SfProjectCopyText("/source_613d8c43bffb3278fe49ea05",'sessionId无效'))
  const actionKey = input.availability.action.key
  let status: 'rejected' | 'confirmation-required'; let reason: { code: string; message: string | SfProjectCopyFragment }
  if (!input.availability.available) {
    const first = input.availability.unavailableReasons[0] ?? fail(new SfProjectCopyText("/source_4e533ed641d8fa0b155131a4",'不可用Action缺少公开原因'))
    status = 'rejected'; reason = { code: first.code, message: actionReasonContent(first) }
  } else if (input.availability.confirmationRequired && !input.confirmed) {
    status = 'confirmation-required'; reason = { code: 'confirmation-required', message: new SfProjectCopyText('/source_afe39b036683270ea58fb00a', '此行动需要再次确认。') }
  } else fail(new SfProjectCopyText("/source_66107c76b6f98ddadb82e9a1",'可直接执行的Action不能生成preflight拒绝回执'))
  const result = {
    schema: 'storyforge.text-open-world.feedback-receipt' as const, version: 1 as const, phase: 'preflight' as const,
    status, sessionId: input.sessionId, commandId: null, actionKey, targetKey: input.targetKey,
    baseSequence: integer(input.baseSequence, 'baseSequence'), outcomeCommitted: false,
    commandSequence: null, resultingSequence: null, resultingStateHash: null, outcomeFingerprint: null,
    gameplayStateChanged: false, changes: [], randomEvidence: [], reason: { code: reason.code, message: String(reason.message) }, degradation: null,
    presentation: presentation(status, input.availability.action.label, [], reason, null),
    evidenceEventIds: [], evidenceEventSequences: [],
  }
  return seal(result)
}

/**
 * Derives the only player-facing result from canonical events. A committed
 * command without its terminal Effect event returns `pending`, never success.
 */
export async function readTextOpenWorldFeedbackV1(input: { sessionId: number; commandId: string }): Promise<TextOpenWorldFeedbackReceiptV1> {
  return readVerifiedFeedback(input, false)
}

export async function readFeedbackForContext(input: { sessionId: number; commandId: string }, locale?: LangCode) {
  const receipt = await readVerifiedFeedback(input, !!locale)
  return {
    commandId: receipt.commandId, status: receipt.status,
    presentation: renderFeedbackPresentation(receipt.presentation, locale),
  }
}

async function readVerifiedFeedback(input: { sessionId: number; commandId: string }, includeSummaryText: boolean): Promise<TextOpenWorldFeedbackReceiptV1> {
  if (!Number.isSafeInteger(input.sessionId) || input.sessionId < 1) fail(new SfProjectCopyText("/source_613d8c43bffb3278fe49ea05",'sessionId无效'))
  const commandId = token(input.commandId, 'commandId')
  const session = await db.productRuntimeSessions.get(input.sessionId)
  if (!session || session.kind !== 'text-open-world') fail(new SfProjectCopyText("/source_2d1a429161f7cd905434072c",'文字开放世界Session不存在'))
  const binding = await verifyTextOpenWorldVNextSessionBindingV1(session)
  const events = await db.productRuntimeEvents.where('sessionId').equals(input.sessionId).sortBy('sequence')
  await replayTextOpenWorldEventProtocolV1(events, session.seed)
  const commandEvent = events.find(event => event.type === 'text-open-world.command.committed' && event.commandId === commandId)
    ?? fail(new SfProjectCopyText("/source_a02b3847d11dd9eca9090e56",'命令不存在'))
  if (commandEvent.id == null) fail(new SfProjectCopyText("/source_101a8a2fea82ffa1c821f0ca",'命令事件缺少持久化ID'))
  const command = parseTextOpenWorldCommandEventPayloadV1(eventPayload(commandEvent))
  const commandState = await readProductRuntimeState(input.sessionId, commandEvent.sequence)
  const projection = commandState.textOpenWorld ?? fail(new SfProjectCopyText("/source_9c2812980276f5ba602fb16b",'命令没有vNext Session投影'))
  assertTextOpenWorldVNextProjectionBindingV1(projection, binding)
  const action = parseTextOpenWorldModulesV1(projection.runtimePackage).actions.actions.find(item => item.key === command.envelope.actionKey)
    ?? fail(((sfDetailP07)=>new SfProjectCopyText("/source_c63627b1edbb6e3f00661f11",`命令Action不存在:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(command.envelope.actionKey)))
  const targetKey = typeof command.envelope.payload.targetKey === 'string' ? command.envelope.payload.targetKey : null
  const terminalEvent = events.find(event => event.type === 'text-open-world.effects.applied'
    && parseTextOpenWorldEffectsAppliedEventPayloadV1(eventPayload(event)).commandId === commandId)
  if (!terminalEvent) {
    const stateHash = await hashProductRuntimeStateV1(commandState)
    if (stateHash !== command.resultingStateHash) fail(new SfProjectCopyText("/source_4ffa2d949e32eaa0ba351575",'pending命令的状态Hash不一致'))
    return seal({
      schema: 'storyforge.text-open-world.feedback-receipt', version: 1, phase: 'pending', status: 'pending',
      sessionId: input.sessionId, commandId, actionKey: action.key, targetKey, baseSequence: command.envelope.baseSequence,
      outcomeCommitted: false, commandSequence: commandEvent.sequence, resultingSequence: commandEvent.sequence,
      resultingStateHash: stateHash, outcomeFingerprint: null, gameplayStateChanged: false,
      changes: [], randomEvidence: [], reason: null, degradation: null,
      presentation: presentation('pending', action.label, [], null, null),
      evidenceEventIds: [commandEvent.id], evidenceEventSequences: [commandEvent.sequence],
    })
  }
  if (terminalEvent.id == null) fail(new SfProjectCopyText("/source_7ddff702d831af2aa14e74db",'终态事件缺少持久化ID'))
  const terminal = parseTextOpenWorldEffectsAppliedEventPayloadV1(eventPayload(terminalEvent))
  const randomEvents = terminal.randomEventSequences.map(sequence => events.find(event => event.sequence === sequence) ?? fail(((sfDetailP08)=>new SfProjectCopyText("/source_96220a8c49e7aebd848fb4de",`随机证据事件不存在:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(sequence))))
  if (randomEvents.some(event => event.id == null)) fail(new SfProjectCopyText("/source_66aacd0963cf47f861001396",'随机证据事件缺少持久化ID'))
  const randomEvidence = randomEvents.map(event => parseTextOpenWorldRandomResolvedEventPayloadV1(eventPayload(event)).evidence)
  const finalState = await readProductRuntimeState(input.sessionId, terminalEvent.sequence)
  const resultingStateHash = await hashProductRuntimeStateV1(finalState)
  const status: TextOpenWorldFeedbackStatusV1 = terminal.outcome === 'success' ? 'succeeded' : terminal.outcome === 'failure' ? 'failed' : 'degraded'
  const reason = terminal.reason
  // Only a localized context needs the display forms. Regenerate them from
  // the original command state and plan, never by parsing authored strings.
  const changes = terminal.receipt.changes
  const replay = includeSummaryText && changes.length
    ? applyTextOpenWorldEffectPlanForReplayV1(projection.runtimePackage, projection.state, terminal.plan).changes
    : undefined
  const summaries = changes.map((change, i) => {
    const expected = replay?.[i]
    return expected && canonicalProductProductionJsonV2(expected) === canonicalProductProductionJsonV2(change)
      ? effectSummaryContent(expected) : change.summary
  })
  return seal({
    schema: 'storyforge.text-open-world.feedback-receipt', version: 1, phase: 'terminal', status,
    sessionId: input.sessionId, commandId, actionKey: action.key, targetKey, baseSequence: command.envelope.baseSequence,
    outcomeCommitted: true, commandSequence: commandEvent.sequence, resultingSequence: terminalEvent.sequence,
    resultingStateHash, outcomeFingerprint: terminal.outcomeFingerprint,
    gameplayStateChanged: terminal.receipt.baseStateHash !== terminal.receipt.resultingStateHash,
    changes: structuredClone(terminal.receipt.changes), randomEvidence, reason, degradation: terminal.degradation,
    presentation: presentation(status, action.label, summaries, reason, terminal.degradation),
    evidenceEventIds: [commandEvent.id, ...randomEvents.map(event => event.id!), terminalEvent.id],
    evidenceEventSequences: [commandEvent.sequence, ...terminal.randomEventSequences, terminalEvent.sequence],
  })
}

/** Verifies feedback received from cache/UI before it is used for narration. */
export async function verifyTextOpenWorldFeedbackReceiptV1(value: unknown): Promise<TextOpenWorldFeedbackReceiptV1> {
  const parsed = row(value, 'receipt')
  exact(parsed, ['schema', 'version', 'phase', 'status', 'sessionId', 'commandId', 'actionKey', 'targetKey', 'baseSequence', 'outcomeCommitted', 'commandSequence', 'resultingSequence', 'resultingStateHash', 'outcomeFingerprint', 'gameplayStateChanged', 'changes', 'randomEvidence', 'reason', 'degradation', 'presentation', 'evidenceEventIds', 'evidenceEventSequences', 'receiptHash'], 'receipt')
  if (parsed.schema !== 'storyforge.text-open-world.feedback-receipt' || parsed.version !== 1) fail(new SfProjectCopyText("/source_95f5b03a9cf4a2b8db43012f",'receipt schema/version无效'))
  if (parsed.phase !== 'preflight' && parsed.phase !== 'pending' && parsed.phase !== 'terminal') fail(new SfProjectCopyText("/source_9fffa6d9ef8d9bac899cdedf",'phase无效'))
  const status = parsed.status as TextOpenWorldFeedbackStatusV1
  if (!['rejected', 'confirmation-required', 'pending', ...TERMINAL].includes(status)) fail(new SfProjectCopyText("/source_58e7cc4ce1e21f5a866a6a1c",'status无效'))
  const commandId = nullableToken(parsed.commandId, 'commandId'); const commandSequence = nullableInteger(parsed.commandSequence, 'commandSequence'); const resultingSequence = nullableInteger(parsed.resultingSequence, 'resultingSequence')
  const resultingStateHash = parsed.resultingStateHash == null ? null : isSha256Hash(parsed.resultingStateHash) ? parsed.resultingStateHash : fail(new SfProjectCopyText("/source_215e192de446af6d5c9db477",'resultingStateHash无效'))
  const outcomeFingerprint = parsed.outcomeFingerprint == null ? null : isSha256Hash(parsed.outcomeFingerprint) ? parsed.outcomeFingerprint : fail(new SfProjectCopyText("/source_82a92e8fe803467f538741cb",'outcomeFingerprint无效'))
  if (typeof parsed.outcomeCommitted !== 'boolean' || typeof parsed.gameplayStateChanged !== 'boolean') fail(new SfProjectCopyText("/source_bc7e48ed8c948250f2464ba8",'boolean字段无效'))
  if (!Array.isArray(parsed.changes) || !Array.isArray(parsed.randomEvidence) || !Array.isArray(parsed.evidenceEventIds) || !Array.isArray(parsed.evidenceEventSequences)) fail(new SfProjectCopyText("/source_2a3b6649fc2c0daf247321cc",'数组字段无效'))
  const changes = structuredClone(parsed.changes) as TextOpenWorldEffectChangeV1[]; const randomEvidence = structuredClone(parsed.randomEvidence) as TextOpenWorldRandomEvidenceV1[]
  canonicalProductProductionJsonV2(changes); canonicalProductProductionJsonV2(randomEvidence)
  const reason = parsed.reason == null ? null : row(parsed.reason, 'reason'); if (reason) exact(reason, ['code', 'message'], 'reason')
  const parsedReason = reason ? { code: token(reason.code, 'reason.code'), message: text(reason.message, 'reason.message') } : null
  const degradation = parsed.degradation == null ? null : row(parsed.degradation, 'degradation'); if (degradation) exact(degradation, ['code', 'message', 'unavailableCapability', 'fallback'], 'degradation')
  const parsedDegradation = degradation ? { code: token(degradation.code, 'degradation.code'), message: text(degradation.message, 'degradation.message'), unavailableCapability: token(degradation.unavailableCapability, 'degradation.unavailableCapability'), fallback: text(degradation.fallback, 'degradation.fallback') } : null
  const view = row(parsed.presentation, 'presentation'); exact(view, ['headline', 'details', 'mayNarrateSuccess'], 'presentation')
  if (!Array.isArray(view.details) || typeof view.mayNarrateSuccess !== 'boolean') fail(new SfProjectCopyText("/source_538d503e91ead96e7ddbc886",'presentation无效'))
  const normalized: TextOpenWorldFeedbackReceiptV1 = {
    schema: 'storyforge.text-open-world.feedback-receipt', version: 1, phase: parsed.phase, status,
    sessionId: integer(parsed.sessionId, 'sessionId', 1), commandId, actionKey: token(parsed.actionKey, 'actionKey'), targetKey: nullableToken(parsed.targetKey, 'targetKey'), baseSequence: integer(parsed.baseSequence, 'baseSequence'),
    outcomeCommitted: parsed.outcomeCommitted, commandSequence, resultingSequence, resultingStateHash, outcomeFingerprint,
    gameplayStateChanged: parsed.gameplayStateChanged, changes, randomEvidence, reason: parsedReason, degradation: parsedDegradation,
    presentation: { headline: text(view.headline, 'presentation.headline'), details: view.details.map((item, index) => text(item, `presentation.details[${index}]`, 10_000)), mayNarrateSuccess: view.mayNarrateSuccess },
    evidenceEventIds: parsed.evidenceEventIds.map((item, index) => integer(item, `evidenceEventIds[${index}]`, 1)),
    evidenceEventSequences: parsed.evidenceEventSequences.map((item, index) => integer(item, `evidenceEventSequences[${index}]`, 1)),
    receiptHash: isSha256Hash(parsed.receiptHash) ? parsed.receiptHash : fail(new SfProjectCopyText("/source_e5b873ef293597f34fca9c4b",'receiptHash无效')),
  }
  if (normalized.phase === 'terminal' ? !TERMINAL.includes(status) || !normalized.outcomeCommitted : normalized.phase === 'pending' ? status !== 'pending' || normalized.outcomeCommitted : (status !== 'rejected' && status !== 'confirmation-required') || normalized.outcomeCommitted) fail(new SfProjectCopyText("/source_30b0103ab083c2e80df67b8e",'phase/status/outcomeCommitted不一致'))
  if (normalized.presentation.mayNarrateSuccess !== (status === 'succeeded' || status === 'degraded')) fail(new SfProjectCopyText("/source_665e7ea5cbaede56392dd410",'mayNarrateSuccess与正式结果不一致'))
  if (normalized.phase === 'preflight' && (!normalized.reason || normalized.commandId != null || normalized.evidenceEventIds.length || normalized.evidenceEventSequences.length)) fail(new SfProjectCopyText("/source_ac912b4bebf29e91a5c38017",'preflight回执证据或原因无效'))
  if (normalized.phase !== 'preflight' && (!normalized.commandId || normalized.commandSequence == null || normalized.resultingSequence == null || !normalized.resultingStateHash)) fail(new SfProjectCopyText("/source_402fbd15c0e0fcc8f0bf8ba7",'事件派生回执缺少命令或状态证据'))
  if (normalized.phase === 'pending' && (normalized.outcomeFingerprint != null || normalized.reason != null || normalized.gameplayStateChanged || normalized.changes.length || normalized.randomEvidence.length)) fail(new SfProjectCopyText("/source_fc2665dcc3de6a383716a04b",'pending回执提前宣称终态结果'))
  if (normalized.phase === 'terminal' && (!normalized.outcomeFingerprint || normalized.evidenceEventSequences[normalized.evidenceEventSequences.length - 1] !== normalized.resultingSequence)) fail(new SfProjectCopyText("/source_9d7f18042e7acb7daade231c",'终态回执缺少结果指纹或终态事件'))
  if (normalized.commandSequence != null && normalized.resultingSequence != null && normalized.resultingSequence < normalized.commandSequence) fail(new SfProjectCopyText("/source_74906e77f7c660c768a9e717",'结果序号早于命令序号'))
  if (new Set(normalized.evidenceEventIds).size !== normalized.evidenceEventIds.length || new Set(normalized.evidenceEventSequences).size !== normalized.evidenceEventSequences.length) fail(new SfProjectCopyText("/source_90d97d50b3f2057b3b806500",'证据事件不能重复'))
  if (normalized.evidenceEventSequences.some((sequence, index, values) => index > 0 && sequence <= values[index - 1])) fail(new SfProjectCopyText("/source_c24ee1c5cdf84899bd36c6ee",'证据事件序号必须严格递增'))
  if (status === 'failed' && !normalized.reason) fail(new SfProjectCopyText("/source_d5a70827e163f09d713eee21",'失败回执缺少原因'))
  if (status === 'degraded' && !normalized.degradation) fail(new SfProjectCopyText("/source_392066962409a74f2fecbd77",'降级回执缺少降级说明'))
  if (status !== 'degraded' && normalized.degradation) fail(new SfProjectCopyText("/source_07bd6de22d2392dea7802bf3",'非降级回执不能带降级说明'))
  if (normalized.phase !== 'terminal' && normalized.changes.length) fail(new SfProjectCopyText("/source_01d6a8be53115b59c1ceb4a7",'非终态回执不能宣称状态变化'))
  const { receiptHash, ...unsigned } = normalized
  if (await hashProductProductionValueV2(unsigned) !== receiptHash) fail(new SfProjectCopyText("/source_7726c32f60d796da7a182cf6",'receiptHash不匹配'))
  return normalized
}
