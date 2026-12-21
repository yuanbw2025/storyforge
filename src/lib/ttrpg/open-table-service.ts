import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, ProjectCopyDiagnosticError as LocalizedConflictError } from '../../i18n/project-copy-value'
import { tableRow, tableValue } from '../../i18n/ttrpg-table-view'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { verifyProductRuntimeSource } from '../product-production/preview-source'
import { previewTtrpgOpenContinuationV1, createTtrpgOpenContinuationFromPlanV1 } from './continuity'
import { verifyTtrpgOpenReleaseContinuationRuntimeV1 } from './open-release-continuation-proof'
import { prepareTtrpgOpenNextStagePlanV1, type TtrpgOpenNextStagePlanV1 } from './open-stage-opening-plan'
import { parseTtrpgOpenStageOpeningReceiptV1, verifyTtrpgOpenStageOpeningReceiptsV1 } from './open-stage-opening-contract'
import { parseTtrpgOpenStageClosureV1 } from './open-stage-close'
import { hashTtrpgOpenIntentClarificationV1, parseTtrpgOpenIntentSelectionV1, type TtrpgOpenIntentSelectionV1 } from './open-intent-clarification-contract'
import { openTtrpgNextStageV1 } from './runtime-commands'
import { ttrpgOpenEntityParameterAllowedV1 } from './open-entity-catalog'
import { verifyTtrpgOpenEntityStateV1 } from './open-entity-proof'
import { ttrpgOpenSituationCatalogV1, ttrpgOpenSessionSituationActorAccessV1 } from './open-session-situation-catalog'
import { finishTtrpgOpenSituationDraftV1, readTtrpgOpenSituationStopRepairsV1 } from './open-generated-situation-stop'
import { isTtrpgOpenPassiveEpochV1 } from './open-coordination'
import { createTtrpgOpenHumanNarrationReceiptV1 } from './open-kp-reducer'
import { listTtrpgOpenHistoricalResponsesV1, readTtrpgOpenHistoricalResponseV1 } from './open-imported-response'
import { readTtrpgOpenModelCallRunsV1, readTtrpgOpenOriginalLocalCallRunV1 } from './open-model-call-evidence'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { TTRPG_OPEN_MODEL_PURPOSES_V1 } from './open-model-purpose-contract'
import { projectTtrpgOpenContextInspectionV1 } from './open-context-inspection'
import { createTtrpgOpenHostingDelegationV1 } from './open-hosting-delegation'
import { resumeTtrpgOpenHostingV1, type TtrpgOpenHostingInputV1 } from './open-hosting-coordinator'
import { delegateTtrpgOpenHostingV1, stopTtrpgOpenHostingV1, disposeTtrpgOpenIntentV1 } from './runtime-commands'
import { createTtrpgOpenTableMessageV1, parseTtrpgOpenTableMessageRequestV1,type TtrpgOpenTableMessageRequestV1 } from './open-table-conversation'
import { postTtrpgOpenTableMessageV1 } from './runtime-commands'
import { ttrpgOpenTurnCycleMatchesV1 } from './open-turn-settlement'
import { buildTtrpgOpenManualCatalogV1 } from './open-manual-catalog'
import { verifyTtrpgOpenManualEpochsV1,verifyTtrpgOpenManualAuthorizationV1 } from './open-manual-action'
import { parseTtrpgOpenRuleRequestV1,type TtrpgOpenRuleRequestV1 } from './open-rule-plan'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { prepareTtrpgOpenPrivateChoiceDisclosureV1,discloseTtrpgOpenPrivateChoiceV1 } from './runtime-commands'
import { currentTtrpgOpenPrivateChoiceV1,verifyTtrpgOpenPrivateChoiceHashesV1 } from './open-private-choice'
import { ttrpgOpenDiscoveryEffectTemplatesV1 } from './open-discovery-effect-templates'
import { reconcileTtrpgOpenKpRunV1 } from './open-kp-adoption'
import { reconcileTtrpgOpenIntentRunV1 } from './open-intent-adoption'
import { cancelTtrpgOpenPreparedRequestV1 } from './open-request-cancellation'
import { reconcileTtrpgOpenHumanNarrationV1, readTtrpgOpenHumanNarrationRepairKeysV1 } from './open-human-narration-recovery'
import { isTtrpgOpenModelNarrationReceiptV1 } from './open-kp-receipt'
import { assertTtrpgOpenHumanHostV1 } from './open-authorization'
import { projectTtrpgOpenTableRiskV1, describeTtrpgOpenHumanEffectV1 } from './open-table-risk'
import { currentTtrpgOpenPressureEffectReviewV1, ttrpgOpenPressureEffectDefinitionV1, ttrpgOpenPressureEffectReviewCurrentV1, type TtrpgOpenPressureEffectRequestV1 } from './open-pressure-effect'
import { assertTtrpgOpenPressureGmV1, sameTtrpgOpenPressureSourceV1, ttrpgOpenPressureRuleSourceV1 } from './open-pressure-cycle'
import { evaluateTtrpgOpenTerminalV1 } from './open-terminal-gates'
import { ttrpgOpenGateBasisJsonV1, ttrpgOpenGateHumanActorsV1 } from './open-terminal-gates'
import { chooseTtrpgOpenGateRecoveryV1 } from './open-gate-recovery'
import { ttrpgOpenSituationEffectWorkV1 } from './open-situation-cycle'
/** Player desk adapter: real scoped APIs, sanitized read model and durable candidates. */
import { readTtrpgOpenIntentRejectionV1, rejectTtrpgOpenIntentCandidateV1 } from './open-intent-disposition'
import { db } from '../db/schema'
import type { WorkspaceScope, AIConfig, ProductRuntimeEvent, ProductRuntimeSession } from '../types'
import { listTtrpgOpenHumanDirectionsV1, ttrpgDirectionLabel } from './open-human-directions'
import { TtrpgOpenReadConflictV1 } from './open-read-conflict'
import { assertInstanceBinding } from '../product/runtime-instances'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import { readLatestSessionEventSequenceV1, readProductRuntimeState, readProductRuntimeStateVersion } from '../product/runtime-core'
import { stableProductRuntimeJsonV1 } from '../product/runtime-values'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { verifyTtrpgOpenSessionSituationHashesV1 } from './open-session-situation-proof'
import { isTtrpgRuntimeContentV2 } from './content-version'
import { readTtrpgSessionParticipantsV2, configureTtrpgSessionParticipantV2 } from './participants'
import { assertTtrpgOpenAuthorizationCurrentV1 } from './open-authorization'
import { loadTtrpgOpenHumanViewV1 } from './open-player-context'
import { nextTtrpgOpenOperationStepV1, type TtrpgOpenOperationV1 } from './open-operation'
import { ttrpgOpenScopedKeyV1 } from './open-coordination'
import { previewTtrpgOpenCompanionPermissionV1 } from './open-companion-preauthorization'
import { ttrpgOpenCallBudgetV1 } from './open-model-calls'
import { readTtrpgOpenIntentCandidateV1 } from './open-intent-candidate'
import { readTtrpgOpenKpCandidateV1 } from './open-kp-candidate'
import { assertTtrpgOpenModelActorV1 } from './open-model-purpose'
import { recoverTtrpgOpenRuntimeCandidateV1, generateTtrpgOpenIntentCandidateV1, generateTtrpgOpenCompanionCandidateV1, generateTtrpgOpenKpCandidateV1 } from './open-intent-harness'
import { completeTtrpgOpenSessionZeroV1, startTtrpgOpenRunV1, changeTtrpgSituationV1, changeTtrpgSafetyStatus, recordTtrpgOpenHumanNarrationV1, startTtrpgOpenEpochV1,
  startTtrpgOpenIntentCandidateOperationV1, startTtrpgOpenOperationV1, closeTtrpgOpenEpochV1, confirmTtrpgOpenOperationV1, preauthorizeTtrpgOpenCompanionV1,
  ttrpgOpenOperationCommandIdV1, acceptTtrpgOpenKpNarrationV1, selectTtrpgOpenOperationEffectV1, selectTtrpgOpenDiscoveryEffectV1,
  prepareTtrpgOpenPressureEffectV1, readTtrpgOpenPressureEffectApprovalViewV1, proposeTtrpgOpenPressureEffectV1, confirmTtrpgOpenPressureEffectV1, closeTtrpgOpenStageV1, recoverTtrpgOpenOperationGatesV1 } from './runtime-commands'
import { resumeTtrpgOpenPlayV1 } from './open-play-coordinator'
export type TtrpgOpenTableInputV1 = import('./open-request-cancellation').TtrpgOpenDeskAuthorityV1 & { scope: WorkspaceScope; sessionId: number; viewerKey: string }
type TableSource = Awaited<ReturnType<typeof humanTable>>
function tablePrivateChoiceReviewsV1(f: TableSource) {
  const op = f.runtime.openRun?.operations.find(o => o.status === 'executing'),run = f.runtime.openRun
  if (!op || !run || op.plan.rollVisibility === 'public') return []
  try { assertTtrpgOpenHumanHostV1(f.runtime.authorization!,f.seat.viewerKey) } catch { return [] }
  const next = nextTtrpgOpenOperationStepV1(op)?.kind,receipt = run.ruleReceipts.find(r => r.operationKey === op.operationKey)
  const templates = next === 'effect' && op.pendingChoice?.selectedAlternativeKey === null
    ? op.plan.effectTemplates.filter(t => t.planKey === op.pendingChoice!.templateKey)
    : next === 'knowledge' && receipt ? ttrpgOpenDiscoveryEffectTemplatesV1(op,receipt).filter(t => t.alternatives.length && !op.discoveryChoices?.some(c => c.templateKey === t.planKey)) : []
  return templates.map(t => ({ operationKey: op.operationKey,kind: next as 'effect' | 'knowledge',templateKey: t.planKey,
    disclosed: Boolean(currentTtrpgOpenPrivateChoiceV1({ state: f.state,runtime: f.runtime,operation: op,kind: next as 'effect' | 'knowledge',templateKey: t.planKey })) }))
}
function tableGateRecoveryV1(f: TableSource) {
  const run = f.runtime.openRun, op = run?.operations.find(o => o.status === 'executing')
  if (!run || !op || run.stage.status !== 'open' || nextTtrpgOpenOperationStepV1(op)?.kind !== 'gates') return null
  const attempt = run.gateRecoveries?.find(r => r.operationKey === op.operationKey && r.authorizationEpochKey === op.authorizationEpochKey)
  if (attempt?.stoppedRef) return { status: 'stopped' as const,canAttempt: false,proof: null,needsAuthorReview: run.gateReceipts?.some(r => r.viewerKey === f.seat.viewerKey && attempt.failedEvaluationRefs.some(ref => sameTtrpgOpenPressureSourceV1(ref,r.sourceRef)) && r.result.requestAuthorReview.length > 0) ?? false }
  const basis = ttrpgOpenGateBasisJsonV1(f.state), rule = run.ruleReceipts.find(r => r.operationKey === op.operationKey)!
  if (!ttrpgOpenGateHumanActorsV1(f.runtime).every(h => run.gateReceipts?.some(r => r.actorKey === h.actorKey && r.viewerKey === h.viewerKey && r.authorizationEpochKey === op.authorizationEpochKey && sameTtrpgOpenPressureSourceV1(r.ruleSourceRef,ttrpgOpenPressureRuleSourceV1(rule)) && r.evaluationBasisJson === basis))) return null
  const selected = chooseTtrpgOpenGateRecoveryV1(f.state,op.operationKey)
  if (!selected) return null
  let host = false;try { assertTtrpgOpenHumanHostV1(f.runtime.authorization!,f.seat.viewerKey);host = true } catch { /* The recipient can request their own permitted hint. */ }
  const allowed = selected.evaluation.viewerKey === f.seat.viewerKey || selected.gateKey !== 'hypothesis-formable' && host
  return { status: attempt ? 'attempted' as const : 'awaiting' as const,canAttempt: !attempt && allowed && f.runtime.product.safety.status === 'active',
    proof: !attempt && allowed ? { evaluationRef: selected.evaluation.sourceRef,evaluationBasisHash: selected.evaluation.result.evaluationBasisHash!,gateKey: selected.gateKey,actorKey: selected.evaluation.actorKey } : null,
    needsAuthorReview: selected.evaluation.viewerKey === f.seat.viewerKey && selected.evaluation.result.requestAuthorReview.length > 0 }
}
export type TtrpgOpenTableConsequenceInputV1 = TtrpgOpenTableInputV1 & { operationKey: string; owner: 'pressure' | 'situations' | 'stage'; cycleKey: string; workKey: string }
function locateTableConsequenceV1(f: TableSource) {
  const run = f.runtime.openRun, operation = run?.operations.find(o => o.status === 'executing'), rule = run?.ruleReceipts.find(r => r.operationKey === operation?.operationKey)
  if (!run || !operation || !rule) return null
  const source = ttrpgOpenPressureRuleSourceV1(rule), step = nextTtrpgOpenOperationStepV1(operation)?.kind
  if (step === 'pressure') {
    const cycle = run.pressureCycles?.find(c => !c.completedRef && ttrpgOpenTurnCycleMatchesV1(c,operation,source,'pressure')), work = cycle?.work.find(w => !w.completedRef)
    if (cycle && work?.templateKey && !work.situationTemplateKey) return { owner: 'pressure' as const, operation, cycle, work }
  }
  if (step === 'situations') {
    const cycle = run.situationCycles?.find(c => !c.completedRef && ttrpgOpenTurnCycleMatchesV1(c,operation,source,'situations')), actual = cycle?.work.find(w => !w.completedRef)
    if (cycle && actual?.kind === 'effect') return { owner: 'situations' as const, operation, cycle, work: ttrpgOpenSituationEffectWorkV1(actual) }
  }
  if (step === 'gates' && run.stage.status === 'closed') {
    const cycle = run.stageClosures?.find(c => !c.completedRef && sameTtrpgOpenPressureSourceV1(c.ruleSourceRef, source)), work = cycle?.work.find(w => !w.completedRef)
    if (cycle && work) return { owner: 'stage' as const, operation, cycle, work }
  }
  return null
}
function tableConsequenceLinesV1(f: TableSource, effects: import('../types').TtrpgEffectPrimitiveV2[], host: boolean) {
  const results = effects.map(effect => describeTtrpgOpenHumanEffectV1({ state: f.state, rules: f.runtime.openRun!.operations.find(o => o.status === 'executing')!.plan.rulePack, actorKey: f.seat.actorKey!, effect, bindings: {}, host,
    name: ref => ref && (host || ref === f.seat.actorKey || ref === f.state.entities[f.seat.actorKey!]?.locationKey || f.content.campaign.entityBindings.some(b => b.bindingKey === ref && (b.audience === 'public' || b.audience === 'party' || b.audience === 'private' && b.knownByActorKeys.includes(f.seat.actorKey!)))) ? f.state.entities[ref]?.name ?? null : null }))
  return { lines: tableRow(results.map(r => tableValue(r, 'text', r.text))), reviewable: results.every(r => r.reviewable) }
}
async function tableConsequence(input: TtrpgOpenTableConsequenceInputV1, host = false) {
  const f = host ? await humanHostTable(input) : await humanTable(input), actual = locateTableConsequenceV1(f)
  if (host) assertTtrpgOpenPressureGmV1(f.runtime.authorization!, input.viewerKey)
  if (!actual || actual.owner !== input.owner || actual.operation.operationKey !== input.operationKey || actual.cycle.cycleKey !== input.cycleKey || actual.work.workKey !== input.workKey) throw new SfProjectCopyError("/source_14d552eec94033d371c14980", '当前后果已变化，请重新读取进度')
  return { f, ...actual }
}
/** Explicit host read. Ordinary player reads never invoke this private surface. */
export async function readTtrpgOpenTableHostConsequenceV1(input: TtrpgOpenTableConsequenceInputV1) {
  const { f, cycle, work, operation } = await tableConsequence(input, true)
  const template = cycle.frozenContent.campaign.effectPlanTemplates.find(t => t.planKey === work.templateKey)!
  const review = currentTtrpgOpenPressureEffectReviewV1(work)
  const epochKey = f.runtime.openRun!.coordination.activeEpochKey!
  return { ...input, title: template.reason, sequence: f.state.lastSequence,
    parameters: template.parameters.map((p, i) => tableRow({ key: p.parameterKey, label: new ProjectCopyText('/source_f1f8d260d24877722b72df45', `后果对象 ${i + 1}`, { p0: i + 1 }), required: p.required,
      options: Object.values(f.state.entities).filter(e => e.lifecycleStatus === 'active' && p.entityKinds.includes(e.kind === 'location' ? 'location' : e.kind === 'item' ? 'item' : 'actor') && (e.kind !== 'player' || f.runtime.authorization!.selectedActorKeys.includes(e.entityKey)) && (p.allowedRefs.includes(e.entityKey) || ttrpgOpenEntityParameterAllowedV1(f.runtime.openRun, e.entityKey, p.allowDynamicFromTemplateKeys))).map(e => ({ key: e.entityKey, name: e.name })) })),
    alternatives: template.alternatives.map(a => ({ key: a.alternativeKey, title: a.title })),
    history: (work.effectReviews ?? []).map(r => ({ revision: r.revision, status: r.status })),
    canPropose: f.runtime.product.safety.status === 'active' && (!review || ['rejected', 'stale', 'unpayable'].includes(review.status) || !ttrpgOpenPressureEffectReviewCurrentV1(f.state, f.runtime, epochKey, review)),
    existing: review ? { reviewKey: review.reviewKey, riskHash: review.riskHash, status: review.status, revision: review.revision, request: structuredClone(review.request), current: ttrpgOpenPressureEffectReviewCurrentV1(f.state, f.runtime, epochKey, review) } : null,
    frozenPlanHash: operation.planHash }
}
export type TtrpgOpenTableHostConsequenceV1 = Awaited<ReturnType<typeof readTtrpgOpenTableHostConsequenceV1>>
export async function prepareTtrpgOpenTableConsequenceV1(input: TtrpgOpenTableConsequenceInputV1 & { request: TtrpgOpenPressureEffectRequestV1 }) {
  const { f, cycle, work, operation } = await tableConsequence(input, true)
  const review = await prepareTtrpgOpenPressureEffectV1({ ...input, frozenPlanHash: operation.planHash }, input.owner)
  if ((await readProductRuntimeStateVersion(input.sessionId)).sequence !== f.state.lastSequence || !ttrpgOpenPressureEffectReviewCurrentV1(f.state, f.runtime, f.runtime.openRun!.coordination.activeEpochKey!, review)) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy("/source_3240eef927bb932e8aab2e28",'检查后果期间状态已变化，请重新检查'))
  const { effects, requiredApprovals } = ttrpgOpenPressureEffectDefinitionV1({ state: f.state, runtime: f.runtime, cycle, work, request: review.request })
  return { reviewKey: review.reviewKey, riskHash: review.riskHash, revision: review.revision, request: structuredClone(review.request), ...tableConsequenceLinesV1(f, effects, true),
    affectedNames: tableRow(requiredApprovals.filter(a => a.actorKey !== 'gm').map(a => f.state.entities[a.actorKey]?.name ?? new ProjectCopyText('/source_c5dd20c010cec5a04c719425', '受影响角色'))) }
}
type TableConsequenceReview = TtrpgOpenTableConsequenceInputV1 & { reviewKey: string; riskHash: string }
type TableConsequenceProposal = TableConsequenceReview & { request: TtrpgOpenPressureEffectRequestV1 }
type TableConsequenceDecision = TableConsequenceReview & { actorKey: string; decision: 'approve' | 'reject' }

export async function proposeTtrpgOpenTableConsequenceV1(input: TableConsequenceProposal, authority?: TableHeadAuthority) {
  // The core command owns idempotent retries after a proposal has been committed.
  if (!['pressure', 'situations', 'stage'].includes(input.owner)) throw new SfProjectCopyError("/source_8075ffe849d8193b39434597", '后果类型无效')
  const f = await humanHostTable(input)
  const command = await hostOperationCommand(input, f, `${input.owner}.work.${input.workKey}.${input.reviewKey}.propose`)
  verifyTableCommandHead(command, authority)
  return proposeTtrpgOpenPressureEffectV1({ ...input, ...command, assertCurrentCommit: authority?.assertCurrent }, input.owner)
}
export async function confirmTtrpgOpenTableConsequenceV1(input: TableConsequenceDecision, authority?: TableHeadAuthority) {
  if (!['pressure', 'situations', 'stage'].includes(input.owner)) throw new SfProjectCopyError("/source_8075ffe849d8193b39434597", '后果类型无效')
  if (input.actorKey === 'gm') throw new SfProjectCopyError("/source_07e01f5404cd59c51c30ba6a", '主持裁定须在明确的主持审查界面提交')
  const f = await humanTable(input)
  const command = await operationCommand(input, `${input.owner}.work.${input.workKey}.${input.reviewKey}.approval.${input.actorKey}`)
  verifyTableCommandHead(command, authority)
  const prior = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, command.commandId]).first()
  if (input.decision === 'approve' && !prior) {
    const view = await readTtrpgOpenPressureEffectApprovalViewV1({ ...input, frozenPlanHash: f.runtime.openRun!.operations.find(o => o.operationKey === input.operationKey)!.planHash }, input.owner)
    if (!tableConsequenceLinesV1(f, view.effects, false).reviewable) throw new SfProjectCopyError("/source_dd168cb82a3b404cb8ac8acf", '本次后果尚不能完整展示，请先由主持人审查')
  }
  return confirmTtrpgOpenPressureEffectV1({ ...input, ...command, assertCurrentCommit: authority?.assertCurrent }, input.owner)
}

export async function readTtrpgOpenTableConsequenceDecisionV1(input: (TableConsequenceProposal | TableConsequenceDecision) & TableReceiptHead) {
  const proposal = 'request' in input
  const f = proposal ? await humanHostTable(input) : await humanTable(input)
  const step = proposal ? 'propose' : `approval.${input.actorKey}`
  const operation = f.runtime.openRun?.operations.find(row => row.operationKey === input.operationKey)
  if (!operation) return undefined
  const commandId = await ttrpgOpenOperationCommandIdV1(f.runtime.sessionKey, input.operationKey,
    `${input.owner}.work.${input.workKey}.${input.reviewKey}.${step}`)
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, commandId]).first()
  if (event?.type !== `ttrpg.open.${input.owner}.effect.confirmed` || event.baseSequence !== input.baseSequence || event.baseStateHash !== input.baseStateHash) return undefined
  const payload = JSON.parse(event.payloadJson)
  const { actorKey, decision } = proposal ? { actorKey: 'gm', decision: 'approve' } : input
  if (payload.intent?.viewerKey !== f.seat.viewerKey || payload.intent?.reviewKey !== input.reviewKey || payload.intent?.riskHash !== input.riskHash
    || payload.operationKey !== operation.operationKey || payload.frozenPlanHash !== operation.planHash
    || payload.cycleKey !== input.cycleKey || payload.workKey !== input.workKey || payload.proposed !== proposal
    || payload.actorKey !== actorKey || payload.decision !== decision || payload.review?.riskHash !== input.riskHash
    || payload.review?.reviewKey !== input.reviewKey || !Number.isSafeInteger(payload.review.revision) || payload.review.revision < 1
    || (proposal && stableProductRuntimeJsonV1(payload.review.request) !== stableProductRuntimeJsonV1(input.request))) return undefined
  return { sessionId: input.sessionId, owner: input.owner, operationKey: operation.operationKey, cycleKey: input.cycleKey, workKey: input.workKey,
    reviewKey: input.reviewKey, riskHash: input.riskHash, revision: payload.review.revision as number, actorKey, decision, proposed: proposal,
    eventSequence: event.sequence }
}
/** Closure prompt/private author material is available only after an explicit host read. */
export async function readTtrpgOpenTableStageClosureV1(input: TtrpgOpenTableInputV1 & { operationKey: string }) {
  const f = await humanHostTable(input)
  const op = f.runtime.openRun?.operations.find(o => o.operationKey === input.operationKey)
  if (!op || op.status !== 'executing' || nextTtrpgOpenOperationStepV1(op)?.kind !== 'gates') throw new SfProjectCopyError("/source_a3ad9f986fdde1d2fa6d40be", '尚未到可审查阶段收束的步骤')
  const decision = evaluateTtrpgOpenTerminalV1(f.state, f.content)
  return { eligible: decision.closure.eligible, maximumReached: decision.closure.maximumReached, prompt: decision.closure.summaryPrompt,
    stageClosed: f.runtime.openRun!.stage.status === 'closed', sequence: f.state.lastSequence, frozenPlanHash: op.planHash }
}
export async function closeTtrpgOpenTableStageV1(input: TtrpgOpenTableInputV1 & { operationKey: string; summary: string }, authority?: TableHeadAuthority) {
  const f = await humanHostTable(input)
  const command = await hostOperationCommand(input, f, 'stage.close')
  verifyTableCommandHead(command, authority)
  return closeTtrpgOpenStageV1({ ...command, summary: input.summary, ...(authority && { assertCurrentCommit: authority.assertCurrent }) })
}
async function sourceForTable(input: Pick<TtrpgOpenTableInputV1, 'scope' | 'sessionId'>) {
  const session = await assertInstanceBinding(input.sessionId, input.scope)
  const source = await verifyProductRuntimeSessionSourceV1({ scope: input.scope, session, ttrpgProtocol: 2 })
  if (session.kind !== 'ttrpg' || source.runtimeSourceHash !== session.runtimeSourceHash || !source.runtimePackage.ttrpg || !isTtrpgRuntimeContentV2(source.runtimePackage.ttrpg)) throw new SfProjectCopyError("/source_753216b5666f65d3cd1ebe6c", '当前冒险的冻结来源无效')
  const state = await readProductRuntimeState(input.sessionId), runtime = parseTtrpgRuntimeStateV2(state.ttrpg)
  if (!runtime || runtime.product.rulePackContentHash !== source.runtimePackage.ttrpg.rulePack.contentHash || runtime.product.campaignKey !== source.runtimePackage.ttrpg.campaign.campaignKey) throw new SfProjectCopyError("/source_7af36d2bd7415faf5adee3f2", '当前冒险与冻结来源不一致')
  await verifyTtrpgOpenReleaseContinuationRuntimeV1({ runtime, runtimeSourceHash: session.runtimeSourceHash, seed: session.seed, initialState: JSON.parse(session.initialStateJson) })
  await verifyTtrpgOpenSessionSituationHashesV1(runtime.openRun?.situationReceipts ?? [])
  await verifyTtrpgOpenStageOpeningReceiptsV1(runtime.openRun?.stageOpenings ?? [])
  await verifyTtrpgOpenEntityStateV1(state, source.runtimePackage.ttrpg)
  await verifyTtrpgOpenPrivateChoiceHashesV1(runtime.openRun?.operations ?? [])
  await verifyTtrpgOpenManualEpochsV1(runtime.openRun?.coordination.epochs ?? [])
  return { session, content: source.runtimePackage.ttrpg, state, runtime, seats: await readTtrpgSessionParticipantsV2(input.sessionId) }
}
async function humanTable(input: TtrpgOpenTableInputV1) {
  const result = await sourceForTable(input), seat = result.seats.find(s => s.viewerKey === input.viewerKey && s.role === 'player' && s.controller !== 'ai' && s.controller !== 'vacant' && s.assignmentState === 'claimed')
  if (!seat?.actorKey) throw new SfProjectCopyError("/source_a259f2c4c6abf9b005e710b9", '请先确认并认领自己的真人角色')
  if (result.runtime.authorization) assertTtrpgOpenAuthorizationCurrentV1({ authorization: result.runtime.authorization, participants: result.seats, viewerKey: input.viewerKey })
  return { ...result, seat }
}
async function humanHostTable(input: TtrpgOpenTableInputV1) {
  const result = await sourceForTable(input), seat = result.seats.find(s => s.viewerKey === input.viewerKey && ['human', 'hybrid'].includes(s.controller) && s.assignmentState === 'claimed')
  if (!seat || !result.runtime.authorization) throw new SfProjectCopyError("/source_4893f95907cd52a8509036d9", '主持审查需要真实已确认的真人身份')
  assertTtrpgOpenAuthorizationCurrentV1({ authorization: result.runtime.authorization, participants: result.seats, viewerKey: input.viewerKey })
  assertTtrpgOpenPressureGmV1(result.runtime.authorization, input.viewerKey)
  return { ...result, seat }
}
/** Independent human GM identity, including the explicit pre-Session-Zero claim. */
async function humanGmTable(input: TtrpgOpenTableInputV1) {
  const f = await sourceForTable(input), seat = f.seats.find(s => s.viewerKey === input.viewerKey && s.role === 'gm' && ['human','hybrid'].includes(s.controller) && s.assignmentState === 'claimed')
  if (!seat || !seat.consent.safetyBoundariesAccepted || !seat.consent.aiIdentityDisclosed) throw new SfProjectCopyError("/source_0d8e037a3fbd2f9ef16df87a", '请先确认并认领自己的真人主持席位')
  if (f.runtime.authorization) {
    assertTtrpgOpenAuthorizationCurrentV1({ authorization: f.runtime.authorization,participants: f.seats,viewerKey: input.viewerKey })
    assertTtrpgOpenHumanHostV1(f.runtime.authorization,input.viewerKey)
  }
  return { ...f,seat }
}
async function humanDesk(input: TtrpgOpenTableInputV1) {
  const f = await sourceForTable(input)
  return f.seats.some(s => s.viewerKey === input.viewerKey && s.role === 'gm') ? humanGmTable(input) : humanTable(input)
}
async function hostOperationCommand(input: TtrpgOpenTableInputV1 & { operationKey: string }, f: TableSource, key: string) {
  const operation = f.runtime.openRun?.operations.find(o => o.operationKey === input.operationKey)
  if (!operation) throw new SfProjectCopyError("/source_6a30e2ec8a55e87c72e3d5ee", '当前行动不存在，请重新读取进度')
  const version = await readProductRuntimeStateVersion(input.sessionId)
  return { sessionId: input.sessionId, viewerKey: input.viewerKey, operationKey: input.operationKey, frozenPlanHash: operation.planHash, commandId: await ttrpgOpenOperationCommandIdV1(f.runtime.sessionKey, operation.operationKey, key), baseSequence: version.sequence, baseStateHash: version.stateHash }
}
async function envelope(sessionId: number, label: string) {
  const version = await readProductRuntimeStateVersion(sessionId)
  return { sessionId, commandId: `open.table.${label}.${crypto.randomUUID()}`, baseSequence: version.sequence, baseStateHash: version.stateHash }
}
async function operationCommand(input: TtrpgOpenTableInputV1 & { operationKey: string }, key: string) {
  const f = await humanTable(input), operation = f.runtime.openRun?.operations.find(o => o.operationKey === input.operationKey)
  if (!operation) throw new SfProjectCopyError("/source_dae488bb7a49532c027c9b29", '当前行动已不存在，请重新读取进度')
  const version = await readProductRuntimeStateVersion(input.sessionId)
  return { sessionId: input.sessionId, viewerKey: input.viewerKey, operationKey: operation.operationKey, frozenPlanHash: operation.planHash,
    commandId: await ttrpgOpenOperationCommandIdV1(f.runtime.sessionKey, operation.operationKey, key), baseSequence: version.sequence, baseStateHash: version.stateHash }
}
export async function readTtrpgOpenTableV1(input: Pick<TtrpgOpenTableInputV1, 'scope' | 'sessionId'> & { viewerKey?: string }) {
  const f = await sourceForTable(input), run = f.runtime.openRun, auth = f.runtime.authorization
  const seats = f.seats.filter(s => s.role === 'player').map(s => tableRow({ seatKey: s.seatKey, viewerKey: s.viewerKey, actorKey: s.actorKey!, controller: s.controller,
    name: f.content.campaign.characterTemplates.find(t => t.characterKey === s.actorKey)?.name ?? new ProjectCopyText('/source_dcf996e8d04f96852451e412', '冒险者'), claimed: s.assignmentState === 'claimed', revision: s.revision }))
  const seatLabel = (actorKey: string) => {
    const seat = seats.find(s => s.actorKey === actorKey)
    return seat && tableValue(seat, 'name', seat.name)
  }
  const hostSeats = f.seats.filter(s => s.role === 'gm' && ['human','hybrid'].includes(s.controller)).map(s => ({ seatKey: s.seatKey,viewerKey: s.viewerKey,claimed: s.assignmentState === 'claimed', revision: s.revision }))
  const continuation = run?.releaseContinuation
  const continuationOpening = continuation?.plan.childSessionKey === f.runtime.sessionKey && !continuation?.confirmedRef ? { worldTurn: continuation.plan.worldTurn, interruptedCount: continuation.plan.interrupted.length, unknownCount: continuation.plan.unknownCalls.length } : null
  const bootstrap = { continuationOpening, hostSeats, sequence: f.state.lastSequence, title: f.content.campaign.title, pitch: f.content.campaign.pitch, seats, sessionZeroComplete: Boolean(auth), started: Boolean(run && auth),
    safetyStatus: f.runtime.product.safety.status, requiredItemKeys: [...f.runtime.product.sessionZero.requiredItemKeys], agreement: structuredClone(f.content.campaign.sessionZero) }
  if (!input.viewerKey) return { ...bootstrap, player: null }
  const current = await humanTable({ ...input, viewerKey: input.viewerKey })
  if (!auth || !run) return { ...bootstrap, player: null }
  const own = await loadTtrpgOpenHumanViewV1({ ...input, viewerKey: input.viewerKey, actorKey: current.seat.actorKey! })
  const epoch = run.coordination.epochs.find(e => e.epochKey === run.coordination.activeEpochKey)
  const pending = run.operations.find(o => ['awaiting-approval', 'executing'].includes(o.status))
  const gateRecovery = tableGateRecoveryV1(current)
  const consequence = locateTableConsequenceV1(current)
  const consequenceApprovals = [] as Array<{ actorKey: string; actorName: string; reviewKey: string; riskHash: string; revision: number; canApprove: boolean; lines: string[]; reviewable: boolean }>
  if (consequence) {
    const review = currentTtrpgOpenPressureEffectReviewV1(consequence.work)
    const applicable = review?.status === 'awaiting-approval' && ttrpgOpenPressureEffectReviewCurrentV1(current.state, current.runtime, run.coordination.activeEpochKey!, review)
    for (const a of applicable ? review.requiredApprovals.filter(a => a.actorKey !== 'gm' && a.allowedSeatKeys.includes(current.seat.seatKey) && !review.decisions.some(d => d.actorKey === a.actorKey)) : []) {
      const scoped = await readTtrpgOpenPressureEffectApprovalViewV1({ sessionId: input.sessionId, viewerKey: input.viewerKey, operationKey: consequence.operation.operationKey, frozenPlanHash: consequence.operation.planHash, cycleKey: consequence.cycle.cycleKey, workKey: consequence.work.workKey, actorKey: a.actorKey }, consequence.owner)
      const display = tableConsequenceLinesV1(current, scoped.effects, false)
      consequenceApprovals.push(tableRow({ actorKey: a.actorKey, actorName: seatLabel(a.actorKey) ?? new ProjectCopyText('/source_c5dd20c010cec5a04c719425', '受影响角色'), reviewKey: scoped.reviewKey, riskHash: scoped.riskHash, revision: scoped.revision, canApprove: scoped.canApprove, ...display }))
    }
  }
  const risk = pending ? projectTtrpgOpenTableRiskV1({ state: f.state, content: f.content, operation: pending, actorKey: current.seat.actorKey!, seatKey: current.seat.seatKey }) : null
  const operation = pending ? tableRow({ operationKey: pending.operationKey, frozenPlanHash: pending.planHash, riskHash: pending.riskHash, status: pending.status, narrationRecorded: pending.businessRefs.some(r => r.stepKey === 'narration'),
    actorKey: pending.plan.request.actorKey, actorName: seatLabel(pending.plan.request.actorKey) ?? new ProjectCopyText('/source_0e2bd07faebd6cc3f1997663', '行动者'),
    targetName: pending.plan.request.targetKey === null ? new ProjectCopyText('/source_23b729fc8dbbda90c40dde1f', '无特定对象') : pending.plan.request.targetKey === current.seat.actorKey ? own.view.self.name : own.view.actorsHere.find(a => a.actorKey === pending.plan.request.targetKey)?.name ?? (pending.plan.request.targetKey === own.view.self.locationKey ? f.state.entities[pending.plan.request.targetKey!]?.name : null),
    nextStepKey: nextTtrpgOpenOperationStepV1(pending)?.stepKey ?? null,
    isStarter: epoch?.viewerKey === input.viewerKey,
    approvals: pending.plan.requiredApprovals.filter(a => a.allowedSeatKeys.includes(current.seat.seatKey) && !pending.approvals.some(r => r.actorKey === a.actorKey)).map(a => tableRow({ actorKey: a.actorKey,
      name: seatLabel(a.actorKey) ?? new ProjectCopyText('/source_c5dd20c010cec5a04c719425', '受影响角色') })),
    ruleLabel: pending.plan.interaction?.title ?? (pending.plan.request.route === 'existing-action' ? pending.plan.rulePack.actions.find(a => a.key === pending.plan.request.ruleKey)?.name ?? new ProjectCopyText('/source_ef26096871c7cc29adb767d1', '当前行动') : pending.plan.genericCheck && ['public', 'party', `actor:${current.seat.actorKey}`].includes(pending.plan.genericCheck.audience) ? pending.plan.genericCheck.title : new ProjectCopyText('/source_72d71dd7238feae59dd20adf', '未公开的行动')),
    timeCostWorldTurns: pending.plan.timeCostWorldTurns,
    risk: risk!, requiresDetailedReview: !risk!.reviewable }) : null
  const runs = await readTtrpgOpenModelCallRunsV1({ ...input, calls: f.runtime.openRun!.coordination.calls })
  const pendingRejections = run.coordination.calls.filter(c => c.intentRejection && run.coordination.epochs.find(e => e.epochKey === c.authorizationEpochKey)?.viewerKey === input.viewerKey).flatMap(c => {
    const owner = runs.find(r => r.contractHash === c.runContractHash)
    return owner?.id && owner.status !== 'failed' ? [{ runId: owner.id, requestKey: c.requestKey, candidateHash: c.intentRejection!.candidateHash,
      rejectionSequence: c.intentRejection!.sourceRef.sequence }] : []
  })
  const pendingCancellations: string[] = []
  for (const c of run.coordination.calls.filter(c => c.status === 'failed' && c.terminalReason === 'cancelled-before-dispatch'
    && (c.narrationBinding?.viewerKey ?? run.coordination.epochs.find(e => e.epochKey === c.authorizationEpochKey)?.viewerKey) === input.viewerKey)) {
    const direct = runs.find(r => r.contractHash === c.runContractHash)
    const historical = !direct ? await (await import('./open-run-portability')).readTtrpgOpenImportedCallOwnerV1({ ...input, requestKey: c.requestKey }) : null
    const owner = direct ?? historical?.evidence.run
    if (owner && !['failed', 'cancelled'].includes(owner.status)) pendingCancellations.push(c.requestKey)
  }
  const modelNarrationRepairs = (run.narrations ?? []).flatMap(receipt => {
    if (!isTtrpgOpenModelNarrationReceiptV1(receipt) || receipt.binding.viewerKey !== input.viewerKey || receipt.sourceRef.sessionKey !== f.runtime.sessionKey) return []
    const owner = runs.find(r => r.contractHash === receipt.runContractHash)
    return owner?.id && owner.status !== 'completed' ? [{ runId: owner.id, requestKey: receipt.requestKey, candidateHash: receipt.candidateHash }] : []
  })
  const semanticIntentRepairs = run.operations.flatMap(operation => {
    const evidence = operation.intentEvidence,call = run.coordination.calls.find(c => c.runContractHash === evidence?.runContractHash)
    if (!evidence || !call || operation.startedRef.sessionKey !== f.runtime.sessionKey
      || run.coordination.epochs.find(e => e.epochKey === call.authorizationEpochKey)?.viewerKey !== input.viewerKey) return []
    const owner = runs.find(r => r.contractHash === evidence.runContractHash)
    return owner?.id && !owner.portableRuntimeOriginJson && ['running','awaiting_confirmation','verifying'].includes(owner.status)
      ? [tableRow({ runId: owner.id,requestKey: call.requestKey,candidateHash: evidence.candidateHash,
        actorName: seatLabel(operation.plan.request.actorKey) ?? new ProjectCopyText('/source_0e2bd07faebd6cc3f1997663', '行动者') })] : []
  })
  const candidateRecoveries: Array<{ runId: number; requestKey: string; purpose: string }> = []
  const historicalResponses = await listTtrpgOpenHistoricalResponsesV1({ ...input, viewerKey: input.viewerKey! })
  const candidates: Array<NonNullable<Awaited<ReturnType<typeof readTtrpgOpenIntentCandidateV1>>> | NonNullable<Awaited<ReturnType<typeof readTtrpgOpenKpCandidateV1>>>> = []
  if (epoch) for (const call of run.coordination.calls.filter(c => c.authorizationEpochKey === epoch.epochKey && c.status === 'succeeded' && ['prose.ttrpg-open-intent', 'prose.ttrpg-open-companion', 'prose.ttrpg-open-kp'].includes(c.skillId))) {
    if (call.intentRejection || (call.narrationBinding?.viewerKey ?? epoch.viewerKey) !== input.viewerKey || run.operations.some(o => o.intentEvidence?.runContractHash === call.runContractHash) || run.narrations?.some(r => r.binding.operationKey === call.narrationBinding?.operationKey)) continue
    const owner = runs.find(r => r.contractHash === call.runContractHash)
    if (!owner?.id || owner.portableRuntimeOriginJson || owner.status === 'failed' || owner.status === 'cancelled') continue
    const read = { ...input, viewerKey: input.viewerKey, runId: owner.id, requestKey: call.requestKey }
    const candidate = call.skillId === 'prose.ttrpg-open-kp' ? await readTtrpgOpenKpCandidateV1(read) : await readTtrpgOpenIntentCandidateV1(read)
    if (candidate) candidates.push(candidate)
    else candidateRecoveries.push(tableRow({ runId: owner.id, requestKey: call.requestKey, purpose: call.skillId === 'prose.ttrpg-open-kp' ? new ProjectCopyText('/source_089f3552014f5a8d8becb39b', 'KP 叙述') : call.skillId === 'prose.ttrpg-open-companion' ? new ProjectCopyText('/source_fc13898e129721cacd000445', '队友行动') : new ProjectCopyText('/source_95982c8cf479212a66da03f1', '行动建议') }))
  }
  let preauthorizationAvailable = false
  if (pending?.status === 'awaiting-approval' && pending.intentEvidence) {
    const call = run.coordination.calls.find(c => c.runContractHash === pending.intentEvidence!.runContractHash), owner = runs.find(r => r.contractHash === call?.runContractHash)
    if (call && owner?.id && epoch?.viewerKey === input.viewerKey) {
      const candidate = await readTtrpgOpenIntentCandidateV1({ ...input, viewerKey: input.viewerKey, runId: owner.id, requestKey: call.requestKey })
      if (candidate?.intent) try {
        const intent = await (await import('./open-intent-clarification')).ttrpgOpenOperationSemanticIntentV1(pending,call,candidate.intent)
        previewTtrpgOpenCompanionPermissionV1(f.state, f.content, intent, pending.operationKey);preauthorizationAvailable = true
      } catch { /* Ordinary risk confirmation is still available. */ }
    }
  }
  let canHumanHost = false
  try { assertTtrpgOpenHumanHostV1(auth, input.viewerKey);canHumanHost = true } catch { /* Other players can still read their own table. */ }
  let canDelegateHosting = false
  if (epoch?.viewerKey === input.viewerKey && !epoch.hostingDelegation && !run.entityOperations?.some(o => !o.resolution)) {
    try { createTtrpgOpenHostingDelegationV1(f.state, { epochKey: epoch.epochKey, viewerKey: input.viewerKey,
      maximumCostUsdPerCall: 0, sequence: f.state.lastSequence + 1 }); canDelegateHosting = true } catch { /* Only the eligible original human host sees the grant. */ }
  }
  const hosting = epoch?.viewerKey === input.viewerKey ? { epochKey: epoch.epochKey, canDelegate: canDelegateHosting,
    permission: epoch.hostingDelegation ?? null, canResume: Boolean(epoch.hostingDelegation && !epoch.hostingDelegation.stoppedRef) } : null
  const situationStopRepairs = canHumanHost && run.coordination.epochs.some(e => e.triggerKind === 'request-situation' && e.status === 'closed' && e.viewerKey === current.seat.viewerKey) ? await readTtrpgOpenSituationStopRepairsV1({ ...input, viewerKey: current.seat.viewerKey }) : []
  const humanNarrationRepairs = await readTtrpgOpenHumanNarrationRepairKeysV1({ ...input, viewerKey: input.viewerKey! })
  let canRequestKp = false
  try { assertTtrpgOpenModelActorV1(auth, 'prose.ttrpg-open-kp', 'gm', input.viewerKey);canRequestKp = true } catch { /* The real GM has a separate identity. */ }
  const availableActions = new Set(own.view.rules.core.actionCatalog.filter(a => a.available).map(a => a.actionKey))
  const affordances = listTtrpgOpenHumanDirectionsV1({ state: f.state,content: f.content,runtime: f.runtime,actorKey: current.seat.actorKey! })
    .map(({ key,number,point }) => tableRow({ key,label: ttrpgDirectionLabel(number),hint: point.affordanceHint,
      actions: point.suggestedActionKeys.filter(key => availableActions.has(key)).map(key => own.view.rules.actions.find(a => a.actionKey === key)?.name ?? '').filter(Boolean) }))
  const budget = epoch ? ttrpgOpenCallBudgetV1(epoch, run.coordination.calls) : null
  const handoff = run.operations[run.operations.length - 1]?.handoff?.decision ?? null
  const liveCharacter = {
    resources: own.view.rules.core.resources.map(r => ({ key: r.key, name: r.name, value: own.view.self.attributes[`resource.${r.key}`] ?? null })),
    conditions: own.view.self.conditions.map(c => tableRow({ name: f.content.rulePack.content.conditions.find(d => d.key === c.conditionKey)?.name ?? new ProjectCopyText('/source_28088dfcc535bc613af15780', '未命名状态'), stacks: c.stacks, remainingRounds: c.duration })),
    abilities: own.view.self.abilityStates.map(a => tableRow({ key: a.abilityKey, name: own.view.rules.actions.find(d => d.actionKey === a.abilityKey)?.name ?? new ProjectCopyText('/source_ecf27d1f4873e1a2b4727e19', '能力'), remainingUses: a.remainingUses, cooldownUntilRound: a.cooldownUntilRound })),
    inventory: own.view.self.inventory.filter(i => i.quantity > 0).map(i => tableRow({ key: i.itemInstanceId, name: i.identification === 'identified' ? f.content.rulePack.content.items.find(d => d.key === i.definitionRef)?.name ?? new ProjectCopyText('/source_29eabb62977ab2c3abfd2a89', '已辨识物品') : i.identification === 'partly-known' ? new ProjectCopyText('/source_9e5879e90dc42e7ba6a728b8', '部分辨识物品') : new ProjectCopyText('/source_dd84140d1119c35cfa60a170', '尚未辨识的物品'), quantity: i.quantity, charges: i.charges, durability: i.durability })),
  }
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence || head.sequence !== own.readEvidence.sequence || head.stateHash !== own.readEvidence.stateHash) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy("/source_fd33024fa21b92b989f4f2e0",'读取期间进度已改变，请重新读取冒险'))
  return { ...bootstrap, player: { actorKey: current.seat.actorKey!, viewerKey: input.viewerKey, view: own.view,
    aiAllowed: current.seat.consent.aiAdviceAllowed && f.content.campaign.runtimePolicy.enabled && gateRecovery?.status !== 'stopped',
    passivePurpose: epoch && ['request-situation', 'request-public-situation'].includes(epoch.triggerKind) ? 'situation-generation' : epoch?.triggerKind === 'request-brief' ? 'stage-brief' : null,
    passiveRecap: Boolean(epoch && isTtrpgOpenPassiveEpochV1(epoch)), manualEpoch: Boolean(epoch?.manualAction),manualActionPending: epoch?.manualAction && !run.operations.some(o => o.authorizationEpochKey === epoch.epochKey) && epoch.viewerKey === input.viewerKey ? { epochKey: epoch.epochKey,requestHash: epoch.manualAction.requestHash } : null,
    blockedByEntity: Boolean(run.entityOperations?.some(o => !o.resolution)), epochKey: epoch?.epochKey ?? null, isEpochStarter: epoch?.viewerKey === input.viewerKey,
    remainingCalls: gateRecovery?.status === 'stopped' ? 0 : epoch ? Math.max(0, epoch.budget.maximumCalls - budget!.countedRequests) : f.runtime.epochBudget.maximumCalls,
    consequence: consequence ? { owner: consequence.owner, cycleKey: consequence.cycle.cycleKey, workKey: consequence.work.workKey, operationKey: consequence.operation.operationKey } : null, consequenceApprovals,
    situationStopRepairs, situationRequestStatus: run.coordination.calls.find(c => c.skillId === 'prose.ttrpg-open-situation-propose' && c.authorizationEpochKey === epoch?.epochKey)?.status ?? null,
    gateRecovery, stageStatus: run.stage.status, liveCharacter, hosting, canHumanHost, humanNarrationRepairs, modelNarrationRepairs, semanticIntentRepairs, pendingCancellations, hasPendingModelRequest: Boolean(budget?.pending), hasUnknownModelResult: Boolean(budget?.blockedByUnknown), preauthorizationAvailable, blockedByModel: Boolean(budget?.pending || budget?.blockedByUnknown || budget?.blockedByDenial || candidateRecoveries.length), operation, candidates, candidateRecoveries, historicalResponses, pendingRejections, canRequestKp, hostingAllowed: f.content.campaign.runtimePolicy.enabled, handoff,
    affordances, requests: epoch ? run.coordination.calls.filter(c => !['prose.ttrpg-open-entity-propose', 'prose.ttrpg-open-brief', 'prose.ttrpg-open-situation-propose', 'prose.ttrpg-open-public-situation-propose'].includes(c.skillId) && c.authorizationEpochKey === epoch.epochKey && (c.narrationBinding?.viewerKey ?? epoch.viewerKey) === input.viewerKey && c.status !== 'succeeded').map(c => tableRow({ requestKey: c.requestKey, status: c.status, purpose: c.skillId === 'prose.ttrpg-open-kp' ? new ProjectCopyText('/source_089f3552014f5a8d8becb39b', 'KP 叙述') : c.skillId === 'prose.ttrpg-open-companion' ? new ProjectCopyText('/source_fc13898e129721cacd000445', '队友行动') : new ProjectCopyText('/source_95982c8cf479212a66da03f1', '行动建议') })) : [],
    narrations: (run.narrations ?? []).filter(r => r.recipientActorKeys.includes(current.seat.actorKey!)).map(r => ({ key: `${r.sourceRef.sessionKey}:${r.sourceRef.sequence}`, paragraphs: r.narration.paragraphs.map(p => p.text), sourceKind: isTtrpgOpenModelNarrationReceiptV1(r) ? 'model' : 'human', unresolvedModelResult: !isTtrpgOpenModelNarrationReceiptV1(r) && r.basis.previousRequests.some(c => c.status === 'unknown') })) } }
}
export type TtrpgOpenTableViewV1 = Awaited<ReturnType<typeof readTtrpgOpenTableV1>>

/** Explicit, receipt-bound inspection. No other POV text or authored secret names. */
export async function readTtrpgOpenTableContextTraceV1(input: TtrpgOpenTableInputV1) {
  const f = await humanTable(input), run = f.runtime.openRun
  if (!run) return null
  const calls = run.coordination.calls.filter(call => (call.narrationBinding?.viewerKey
    ?? run.coordination.epochs.find(epoch => epoch.epochKey === call.authorizationEpochKey)?.viewerKey) === input.viewerKey)
  const call = calls[calls.length - 1]
  if (!call) return null
  if (call.skillId === 'prose.ttrpg-open-entity-propose') throw new SfProjectCopyError("/source_627bcb07111d8fa6d7961c38", '实体候选和来源仅沿本次范围的独立请求入口读取，不能借用行动上下文入口。')
  if (['prose.ttrpg-open-situation-propose', 'prose.ttrpg-open-public-situation-propose'].includes(call.skillId)) throw new SfProjectCopyError("/source_4380a8e06db7faf07ff6c56d", '局势候选与上下文包含尚未公开的内容；请在局势面板查看本人请求状态。')
  const rows = await readTtrpgOpenModelCallRunsV1({ ...input, calls: [call] }), owner = rows.find(row => row.contractHash === call.runContractHash)
  const historical = !owner?.id || owner.portableRuntimeOriginJson !== undefined ? await (await import('./open-run-portability')).readTtrpgOpenImportedCallOwnerV1({ ...input, requestKey: call.requestKey }) : null
  if (!owner?.id && !historical) throw new SfProjectCopyError("/source_bf12be87fc89396c408175b5", '本次请求的原始运行记录缺失，请先恢复进度。')
  const { verifyTtrpgOpenModelCallEvidenceV1 } = await import('./open-model-call-evidence')
  const evidence = historical?.evidence ?? await verifyTtrpgOpenModelCallEvidenceV1({ ...input, runId: owner!.id!, call, mode: 'finish' })
  const bytes = evidence.artifacts.find(row => row.artifactKind === 'rendered-request' && row.contentHash === call.requestHash)?.content
  if (!bytes) throw new SfProjectCopyError("/source_0873371c8389c1fda772fad5", '本次请求的原文证据缺失。')
  const rendered = JSON.parse(bytes) as { contextSelection?: import('./open-context-selection').TtrpgOpenContextSelectionReceiptV1 }
  const receipt = rendered.contextSelection
  const actual = await humanTable(input), head = await readProductRuntimeStateVersion(input.sessionId)
  if (actual.seat.seatKey !== f.seat.seatKey || actual.state.lastSequence !== f.state.lastSequence || head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy("/source_9530a1a12678e67036c8d3ec",'查看上下文期间身份或进度已变化'))
  if (!receipt) return { generation: 'legacy' as const, historical: Boolean(historical), requestKey: call.requestKey, worldTurn: null, contextTokens: null, budgetTokens: null, resourceCount: null, triggerCount: null, tiers: [] }
  const tiers = receipt.tokenBudget.tiers.map(tier => ({ tierKey: tier.tierKey,
    tokens: receipt.selected.filter(row => row.tierKey === tier.tierKey).reduce((sum, row) => sum + row.tokens, 0),
    omitted: tier.demoted || receipt.resourceCountBudget.tiers.some(count => count.tierKey === tier.tierKey && count.demoted) }))
  return { generation: 'p7' as const, historical: Boolean(historical), requestKey: call.requestKey, worldTurn: receipt.worldTurn,
    contextTokens: receipt.selected.reduce((sum, row) => sum + row.tokens, 0), budgetTokens: receipt.budgetTokens,
    resourceCount: receipt.selected.length, triggerCount: receipt.deliveredTriggerKeys.length, tiers,
    inspection: projectTtrpgOpenContextInspectionV1(receipt) }
}
export type TtrpgOpenTableContextTraceV1 = Awaited<ReturnType<typeof readTtrpgOpenTableContextTraceV1>>

export async function readTtrpgOpenManualActionCatalogV1(input: TtrpgOpenTableInputV1) {
  const f = await humanTable(input),run = f.runtime.openRun
  if (!run || !f.runtime.authorization) throw new SfProjectCopyError("/source_fde420c3d7ce3f3abe399b10", '请先完成开团并开始冒险')
  const own = await loadTtrpgOpenHumanViewV1({ ...input,actorKey: f.seat.actorKey! })
  const catalog = buildTtrpgOpenManualCatalogV1({ state: f.state,content: f.content,runtime: f.runtime,view: own.view,actorKey: f.seat.actorKey! })
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence || head.stateHash !== own.readEvidence.stateHash) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy("/source_e7d9adcba14ff5e5231880cb",'读取规则期间状态已变化，请重新读取'))
  return { ...catalog,sequence: head.sequence,stateHash: head.stateHash,canPropose: f.runtime.product.safety.status === 'active' && run.stage.status === 'open'
    && !f.runtime.branchLineage?.recoveryTasks.some(t => !['completed','withdrawn'].includes(t.status))
    && run.coordination.activeEpochKey === null && !run.operations.some(o => ['executing','awaiting-approval'].includes(o.status)),
    basisHash: await hashProductProductionValueV2({ sessionId: input.sessionId,viewerKey: input.viewerKey,stateHash: head.stateHash,runtimeSourceHash: f.session.runtimeSourceHash }),
  }
}
type TableCommitAuthority = (session: ProductRuntimeSession) => Promise<void>
type TableHeadAuthority = { expectedHead: { sequence: number; stateHash: string }; assertCurrent: TableCommitAuthority }
type RiskDecisionInput = TtrpgOpenTableInputV1 & { operationKey: string; actorKey: string; decision: 'approve' | 'reject'; riskHash: string }

function verifyTableCommandHead(command: { baseSequence: number; baseStateHash: string }, authority?: TableHeadAuthority) {
  if (authority && (authority.expectedHead.sequence !== command.baseSequence || authority.expectedHead.stateHash !== command.baseStateHash))
    throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_1f06174e1ac1795cbc0282a0', '确认后进度已变化，请重新读取'))
}
type ManualActionInput = TtrpgOpenTableInputV1 & {
  request: TtrpgOpenRuleRequestV1; rawInput: string; basisHash: string; submissionKey: string;
}
async function manualActionOrigin(f: TableSource, input: TtrpgOpenTableInputV1, epochKey: string) {
  const epoch = f.runtime.openRun?.coordination.epochs.find(e => e.epochKey === epochKey)
  if (!epoch?.manualAction || epoch.viewerKey !== input.viewerKey || f.seat.actorKey === null) throw new SfProjectCopyError("/source_8a9d493fba7815c8abc81c7c", '没有本人已保存的人工行动授权')
  const request = await verifyTtrpgOpenManualAuthorizationV1(epoch.manualAction)
  if (request.actorKey !== f.seat.actorKey) throw new SfProjectCopyError("/source_ba2982c8a034b8bac1797552", '人工请求不属于当前玩家')
  const commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey,'manual-operation',[epoch.epochKey,epoch.manualAction.requestHash])
  const existing = f.runtime.openRun!.operations.find(o => o.rootCommandId === commandId)
  return { epoch, request, commandId, existing }
}
async function resumeManualAction(f: TableSource, input: TtrpgOpenTableInputV1, epochKey: string,
  guard?: { assertCurrent: TableCommitAuthority; expectedHead?: TableHeadAuthority['expectedHead'] }) {
  const { epoch, request, commandId, existing } = await manualActionOrigin(f, input, epochKey)
  if (existing && !guard?.expectedHead) return { operationKey: existing.operationKey, status: existing.status }
  const command = await envelope(input.sessionId, 'manual-operation')
  if (guard?.expectedHead) {
    verifyTableCommandHead(command, { expectedHead: guard.expectedHead, assertCurrent: guard.assertCurrent })
    if (command.baseSequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_85e6be1b63b0dff5ec501d97', '人工行动恢复期间进度已变化'))
  }
  if (existing) return { operationKey: existing.operationKey,status: existing.status }
  if (epoch.status !== 'active' || f.runtime.openRun!.coordination.activeEpochKey !== epochKey) throw new SfProjectCopyError("/source_d6bca64376e886dab67ae109", '人工授权已结束，不能重新执行')
  await startTtrpgOpenOperationV1({ ...command,commandId,viewerKey: input.viewerKey,request }, guard?.assertCurrent)
  const after = await humanTable(input),stored = after.runtime.openRun!.operations.find(o => o.rootCommandId === commandId)
  if (!stored) throw new SfProjectCopyError("/source_c6059d4a4252e1aea5593980", '人工提案回执尚未读取，请重新读取进度')
  return { operationKey: stored.operationKey,status: stored.status }
}
export async function resumeTtrpgOpenManualActionV1(input: TtrpgOpenTableInputV1 & { epochKey: string }, authority?: TableHeadAuthority) {
  return resumeManualAction(await humanTable(input),input,input.epochKey,authority)
}
export async function readTtrpgOpenManualResumeV1(input: TtrpgOpenTableInputV1 & { epochKey: string }) {
  const f = await humanTable(input)
  const { epoch, request, commandId, existing } = await manualActionOrigin(f, input, input.epochKey)
  const [head, authorization] = await Promise.all([
    readProductRuntimeStateVersion(input.sessionId),
    db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, epoch.startedRef.sequence]).first(),
  ])
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_cdf64f6519ac071d9ac40617', '读取人工行动期间进度已变化'))
  if (epoch.startedRef.sessionKey !== f.runtime.sessionKey || authorization?.type !== 'ttrpg.open.epoch.started') throw new SfProjectCopyError('/source_57dd346a2181cad00942f45c', '缺少人工行动原授权事件')
  const payload = JSON.parse(authorization.payloadJson) as { intent?: { rawInput?: string; viewerKey?: string } }
  if (!payload.intent?.rawInput || payload.intent.viewerKey !== input.viewerKey) throw new SfProjectCopyError('/source_68e90adfc27d3e183d674938', '原人工行动请求不属于此席位')
  let result
  if (existing) {
    const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, commandId]).first()
    const saved = event?.type === 'ttrpg.open.operation.started' ?
      (JSON.parse(event.payloadJson) as { operation?: TtrpgOpenOperationV1 }).operation : undefined
    if (!saved || existing.startedRef.sessionKey !== f.runtime.sessionKey || existing.startedRef.sequence !== event?.sequence ||
      saved.operationKey !== existing.operationKey || saved.authorizationEpochKey !== epoch.epochKey) throw new SfProjectCopyError('/source_491d88753057b6ff0d5318e0', '缺少人工行动原提案回执')
    result = { epochKey: epoch.epochKey, operationKey: saved.operationKey, operationStatus: saved.status,
      proposalSequence: existing.startedRef.sequence, authorizationSequence: authorization.sequence }
  }
  return { head, text: payload.intent.rawInput, request, result,
    canResume: !existing && epoch.status === 'active' && f.runtime.openRun!.coordination.activeEpochKey === epoch.epochKey
      && f.runtime.product.safety.status === 'active' && f.runtime.openRun!.stage.status === 'open' }
}
export async function readTtrpgOpenManualSubmissionV1(input: TtrpgOpenTableInputV1 & { submissionKey: string }) {
  const f = await humanTable(input), run = f.runtime.openRun
  if (!run) return undefined
  const id = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'manual-authorize', [input.submissionKey])
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, id]).first()
  if (event?.type !== 'ttrpg.open.epoch.started') return undefined
  const stored = JSON.parse(event.payloadJson) as { epoch?: { epochKey?: string; viewerKey?: string }; intent?: { viewerKey?: string } }
  const epoch = run.coordination.epochs.find(row => row.epochKey === stored.epoch?.epochKey && row.viewerKey === input.viewerKey && row.manualAction)
  if (!epoch || stored.intent?.viewerKey !== input.viewerKey) return undefined
  const operation = run.operations.find(row => row.authorizationEpochKey === epoch.epochKey && row.plan.request.actorKey === f.seat.actorKey)
  return { epochKey: epoch.epochKey, epochStatus: epoch.status, operationKey: operation?.operationKey ?? null,
    operationStatus: operation?.status ?? null, savedSequence: event.sequence }
}
export async function previewTtrpgOpenManualActionV1(input: Omit<ManualActionInput, 'submissionKey'>) {
  const catalog = await readTtrpgOpenManualActionCatalogV1(input), request = parseTtrpgOpenRuleRequestV1(input.request)
  const rule = catalog.rules.find(r => r.ruleKey === request.ruleKey && r.route === request.route && r.interactionKey === request.interactionKey)
  if (catalog.actorKey !== request.actorKey || request.controllerMode !== 'human') throw new SfProjectCopyError2("/source_8207f3b95277a164cf1ee505", '只能提交本人已认领角色的人工行动')
  if (catalog.basisHash !== input.basisHash || !catalog.canPropose)
    throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_3f387f293e4a3be4e70bb2ee', '人工行动目录已变化或当前不能提出行动'))
  if (!rule?.available || !rule.targets.some(t => t.key === request.targetKey))
    throw new SfProjectCopyError('/source_bf5021b4617bedb949fdb7b1', '人工行动或规则目录已变化，请重新读取后选择')
  if (request.discovery && !catalog.discoveries.some(d => d.situationKey === request.discovery!.situationKey && d.evidenceRef === request.discovery!.evidenceRef
    && d.interventionPointKey === request.discovery!.interventionPointKey && d.ruleKey === request.ruleKey && d.route === request.route))
    throw new SfProjectCopyError('/source_7d597f321edef550f1fd0dbd', '发现路径不在本角色当前可见的规则目录')
  return { catalog, rule, request }
}
export async function proposeTtrpgOpenManualActionV1(input: ManualActionInput, assertCurrent?: TableCommitAuthority) {
  const f = await humanTable(input),request = parseTtrpgOpenRuleRequestV1(input.request),requestJson = stableProductRuntimeJsonV1(request)
  if (request.actorKey !== f.seat.actorKey || request.controllerMode !== 'human') throw new SfProjectCopyError("/source_8207f3b95277a164cf1ee505", '只能提交本人已认领角色的人工行动')
  const manualAction = { requestJson,requestHash: await hashProductProductionValueV2(request) }
  const commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey,'manual-authorize',[input.submissionKey])
  const prior = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId,commandId]).first()
  if (prior) {
    const saved = JSON.parse(prior.payloadJson) as { epoch?: { epochKey: string; manualAction?: typeof manualAction }; intent?: { rawInput?: string } }
    if (prior.type !== 'ttrpg.open.epoch.started' || saved.epoch?.manualAction?.requestHash !== manualAction.requestHash || saved.intent?.rawInput !== input.rawInput.trim()) throw new SfProjectCopyError("/source_414031484029603c700f313e", '同一提交标识已绑定另一项人工请求')
    return resumeManualAction(f,input,saved.epoch.epochKey,assertCurrent && { assertCurrent })
  }
  const { catalog } = await previewTtrpgOpenManualActionV1(input)
  await startTtrpgOpenEpochV1({ sessionId: input.sessionId,baseSequence: catalog.sequence,baseStateHash: catalog.stateHash,commandId,viewerKey: input.viewerKey,
    triggerKind: 'submit-action',rawInput: input.rawInput,manualAction }, assertCurrent)
  const current = await humanTable(input)
  return resumeManualAction(current,input,current.runtime.openRun!.coordination.activeEpochKey!,assertCurrent && { assertCurrent })
}

/** Private host projection: never pass through a player's actor context or
 * expose profiles, model messages, raw requests, seeds or whole frozen plans. */
export async function readTtrpgOpenHostTableV1(input: TtrpgOpenTableInputV1) {
  const f = await humanGmTable(input), run = f.runtime.openRun
  // Bootstrap is deliberately read without a viewer; a GM has no player actor.
  const publicView = await readTtrpgOpenTableV1({ scope: input.scope,sessionId: input.sessionId })
  if (publicView.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy("/source_084284acdef20b0fd4b8c520",'读取主持进度期间状态已变化，请重新读取'))
  if (!run || !f.runtime.authorization) return { ...publicView,host: null }
  const operation = run.operations.find(o => ['awaiting-approval','executing'].includes(o.status))
  const epoch = run.coordination.epochs.find(e => e.epochKey === run.coordination.activeEpochKey)
  const consequence = locateTableConsequenceV1(f)
  const ruleResult = run.ruleReceipts.find(r => r.operationKey === operation?.operationKey)?.result
  const humanNarrationRepairs = await readTtrpgOpenHumanNarrationRepairKeysV1(input)
  if ((await readProductRuntimeStateVersion(input.sessionId)).sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy("/source_084284acdef20b0fd4b8c520",'读取主持进度期间状态已变化，请重新读取'))
  assertTtrpgOpenAuthorizationCurrentV1({ authorization: f.runtime.authorization,participants: await readTtrpgSessionParticipantsV2(input.sessionId),viewerKey: input.viewerKey })
  return { ...publicView,host: {
    historicalResponses: await listTtrpgOpenHistoricalResponsesV1(input),
    canHumanHost: true, blockedByEntity: Boolean(run.entityOperations?.some(o => !o.resolution)), worldTurn: run.worldTime.worldTurn, stageStatus: run.stage.status,
    epochKey: epoch?.epochKey ?? null, isEpochStarter: epoch?.viewerKey === input.viewerKey,
    consequence: consequence ? { owner: consequence.owner,cycleKey: consequence.cycle.cycleKey,workKey: consequence.work.workKey,operationKey: consequence.operation.operationKey } : null,
    consequenceApprovals: [], privateChoiceReviews: tablePrivateChoiceReviewsV1(f),gateRecovery: tableGateRecoveryV1(f),humanNarrationRepairs,
    situations: run.situations.active.map(s => tableRow({ key: s.situationKey,title: ttrpgOpenSituationCatalogV1(f.content.campaign, f.runtime.openRun).templates.find(t => t.templateKey === s.templateKey)?.title ?? new ProjectCopyText('/source_b6017511b7c2dcc4f3b27191', '当前局势') })),
    operation: operation ? tableRow({
      operationKey: operation.operationKey,nextStepKey: nextTtrpgOpenOperationStepV1(operation)?.kind ?? null,
      status: operation.status,riskHash: operation.riskHash,actorName: f.state.entities[operation.plan.request.actorKey]?.name ?? new ProjectCopyText('/source_0e2bd07faebd6cc3f1997663', '行动者'),
      ruleLabel: operation.plan.interaction?.title ?? (operation.plan.request.route === 'existing-action' ? operation.plan.rulePack.actions.find(a => a.key === operation.plan.request.ruleKey)?.name ?? new ProjectCopyText('/source_253fb75906c692ba3b0a4ab7', '行动') : operation.plan.genericCheck?.title ?? new ProjectCopyText('/source_e2f2c9b344d377d942ce1cbd', '通用检定')),
      timeCostWorldTurns: operation.plan.timeCostWorldTurns,
      ruleResult: ruleResult ? { outcome: ruleResult.outcome,check: ruleResult.check ? {
        dice: [...ruleResult.check.dice],expression: ruleResult.check.expression,modifier: ruleResult.check.modifier,
        total: ruleResult.check.total,dc: ruleResult.check.dc,
      } : null } : null,
      isStarter: epoch?.viewerKey === input.viewerKey,narrationRecorded: operation.businessRefs.some(r => r.stepKey === 'narration'),
      risk: projectTtrpgOpenTableRiskV1({ state: f.state,content: f.content,operation,actorKey: operation.plan.request.actorKey,seatKey: f.seat.seatKey,host: true }),
      approvals: operation.plan.requiredApprovals.filter(a => a.allowedSeatKeys.includes(f.seat.seatKey) && !operation.approvals.some(done => done.actorKey === a.actorKey)).map(a => tableRow({ actorKey: a.actorKey,name: f.state.entities[a.actorKey]?.name ?? new ProjectCopyText('/source_1a6eb13e76bc426c09ab25e9', '角色') })),
    }) : null,
    narrations: (run.narrations ?? []).filter(r => f.runtime.authorization!.selectedActorKeys.every(a => r.recipientActorKeys.includes(a))).map(r => ({ key: `${r.sourceRef.sessionKey}:${r.sourceRef.sequence}`,paragraphs: r.narration.paragraphs.map(p => p.text) })),
  } }
}
export type TtrpgOpenHostTableViewV1 = Awaited<ReturnType<typeof readTtrpgOpenHostTableV1>>

export async function readTtrpgOpenTablePrivateChoicesV1(input: TtrpgOpenTableInputV1) {
  return tablePrivateChoiceReviewsV1(await humanHostTable(input))
}
export async function prepareTtrpgOpenTablePrivateChoiceV1(input: TtrpgOpenTableInputV1 & { operationKey: string; kind: 'effect' | 'knowledge'; templateKey: string }) {
  const f = await humanHostTable(input),op = f.runtime.openRun?.operations.find(o => o.operationKey === input.operationKey)
  if (!op) throw new SfProjectCopyError("/source_6d3c0fe0c2ea39f758e32ccf", '当前行动已变化')
  const prepared = await prepareTtrpgOpenPrivateChoiceDisclosureV1({ ...input,frozenPlanHash: op.planHash })
  return tableRow({ kind: prepared.body.kind,templateKey: prepared.body.templateKey,reviewHash: prepared.reviewHash,
    actorName: f.state.entities[prepared.body.actorKey]?.name ?? new ProjectCopyText('/source_0e2bd07faebd6cc3f1997663', '行动者'),alternatives: prepared.body.alternatives })
}
type PrivateChoiceDisclosureInput = TtrpgOpenTableInputV1 & { operationKey: string; kind: 'effect' | 'knowledge'; templateKey: string; reviewHash: string }
type TableReceiptHead = { baseSequence: number; baseStateHash: string }

export async function discloseTtrpgOpenTablePrivateChoiceV1(input: PrivateChoiceDisclosureInput, authority?: TableHeadAuthority) {
  const f = await humanHostTable(input)
  const command = await hostOperationCommand(input, f, `private-disclosure.${input.reviewHash}`)
  verifyTableCommandHead(command, authority)
  const event = await discloseTtrpgOpenPrivateChoiceV1({ ...input, ...command, assertCurrentCommit: authority?.assertCurrent })
  return { eventSequence: event.sequence,reviewHash: input.reviewHash }
}

export async function readTtrpgOpenTablePrivateChoiceReceiptV1(input: PrivateChoiceDisclosureInput & TableReceiptHead) {
  const f = await humanHostTable(input)
  const operation = f.runtime.openRun?.operations.find(row => row.operationKey === input.operationKey)
  const saved = operation?.privateChoiceDisclosures?.find(row => row.reviewHash === input.reviewHash
    && row.viewerKey === input.viewerKey && row.body.kind === input.kind && row.body.templateKey === input.templateKey
    && row.sourceRef.sessionKey === f.runtime.sessionKey)
  if (!operation || !saved) return undefined
  await verifyTtrpgOpenPrivateChoiceHashesV1([operation])
  const event = await db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, saved.sourceRef.sequence]).first()
  if (event?.type !== 'ttrpg.open.choice.disclosed' || event.baseSequence !== input.baseSequence || event.baseStateHash !== input.baseStateHash) return undefined
  const payload = JSON.parse(event.payloadJson)
  if (payload.operationKey !== operation.operationKey || payload.frozenPlanHash !== operation.planHash
    || payload.disclosure?.reviewHash !== saved.reviewHash || payload.disclosure?.viewerKey !== input.viewerKey) return undefined
  return { sessionId: input.sessionId, operationKey: operation.operationKey, kind: input.kind, templateKey: input.templateKey,
    reviewHash: saved.reviewHash, eventSequence: event.sequence }
}

type TableSeatRole = 'player' | 'host'
type TableSeatConsentInput = TtrpgOpenTableInputV1 & { role: TableSeatRole }
type SeatConsentAuthority = TableHeadAuthority & { submissionKey: string; seatRevision: number }
const seatConsentUnavailable = {
  host: () => new SfProjectCopyText('/source_ecb6a420f5077184ae681402', '只能在开团前确认自己的真人主持席位'),
  player: () => new SfProjectCopyText('/source_6ecb48c2d5a290d28533540b', '只能在开团前确认自己的真人角色'),
}

function humanSeatForConsent(f: Awaited<ReturnType<typeof sourceForTable>>, { viewerKey, role }: TableSeatConsentInput) {
  const seat = f.seats.find(row => row.viewerKey === viewerKey && row.role === (role === 'host' ? 'gm' : 'player') && ['human', 'hybrid'].includes(row.controller))
  if (!seat) throw new LocalizedConflictError(seatConsentUnavailable[role]())
  return seat
}
export async function readTtrpgOpenTableSeatConsentV1(input: TableSeatConsentInput) {
  const f = await sourceForTable(input), seat = humanSeatForConsent(f, input)
  if (f.runtime.authorization) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_e50912b8bc9a83bfd354ef66', '开团确认已完成，不能重新认领席位'))
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_f9111f5e1a3f2bb3c210084a', '查看席位期间开团进度已变化'))
  const { premise, consentChecklist, lines, veils, pauseSignal } = f.content.campaign.sessionZero
  return { head, seatRevision: seat.revision, agreement: { premise, consentChecklist, lines, veils, pauseSignal } }
}
async function consentHumanTableSeat(input: TableSeatConsentInput & { aiAdviceAllowed: boolean }, authority?: SeatConsentAuthority) {
  const f = await sourceForTable(input), seat = humanSeatForConsent(f, input)
  if (f.runtime.authorization) {
    if (authority) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_e50912b8bc9a83bfd354ef66', '开团确认已完成，不能重新认领席位'))
    throw new LocalizedConflictError(seatConsentUnavailable[input.role]())
  }
  let commandId: string
  if (authority) {
    const command = await envelope(input.sessionId, 'seat-consent')
    verifyTableCommandHead(command, authority)
    if (seat.revision !== authority.seatRevision) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_abacdcaafb3e674cd0ecd4b7', '本人席位已更新，请重新核对'))
    commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-seat-consent', [seat.viewerKey, authority.submissionKey])
  } else {
    commandId = input.role === 'host' ? `open.host.consent.${crypto.randomUUID()}` : `open.consent.${crypto.randomUUID()}`
  }
  return configureTtrpgSessionParticipantV2({ sessionId: input.sessionId, seatKey: seat.seatKey, expectedRevision: seat.revision,
    commandId, requestedByViewerKey: seat.viewerKey, assignmentState: 'claimed',
    consent: { safetyBoundariesAccepted: true, aiIdentityDisclosed: true, aiAdviceAllowed: input.aiAdviceAllowed } },
  authority && { expectedSequence: authority.expectedHead.sequence, assertCurrent: authority.assertCurrent })
}
export async function readTtrpgOpenTableSeatConsentReceiptV1(input: TableSeatConsentInput & { submissionKey: string }) {
  const f = await sourceForTable(input), seat = humanSeatForConsent(f, input)
  const commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-seat-consent', [seat.viewerKey, input.submissionKey])
  if (seat.lastCommandId !== commandId || seat.assignmentState !== 'claimed' || !seat.consent.safetyBoundariesAccepted || !seat.consent.aiIdentityDisclosed) return undefined
  return { seatKey: seat.seatKey, revision: seat.revision, claimed: true, aiAdviceAllowed: seat.consent.aiAdviceAllowed }
}
export async function consentTtrpgOpenHostSeatV1(input: TtrpgOpenTableInputV1, authority?: SeatConsentAuthority) {
  return consentHumanTableSeat({ ...input, role: 'host', aiAdviceAllowed: false }, authority)
}
export async function confirmTtrpgOpenHostRiskV1(input: RiskDecisionInput, authority?: TableHeadAuthority) {
  const f = await humanGmTable(input), operation = f.runtime.openRun?.operations.find(o => o.operationKey === input.operationKey)
  if (!operation || !operation.plan.requiredApprovals.some(a => a.actorKey === input.actorKey && a.allowedSeatKeys.includes(f.seat.seatKey))) throw new SfProjectCopyError("/source_4b28ebdab01f6201e32ac461", '该角色须由开团时确认的本人或批准者确认，主持不能代签')
  const risk = projectTtrpgOpenTableRiskV1({ state: f.state,content: f.content,operation,actorKey: operation.plan.request.actorKey,seatKey: f.seat.seatKey,host: true })
  if (input.decision === 'approve' && !risk.reviewable) throw new SfProjectCopyError("/source_ad65e5e1edb507cf81fe5114", '后果尚不能完整展示，请先完成审查')
  const command = await hostOperationCommand(input,f,`approval.${input.actorKey}`)
  verifyTableCommandHead(command, authority)
  return confirmTtrpgOpenOperationV1({ ...command,actorKey: input.actorKey,decision: input.decision,riskHash: input.riskHash }, authority?.assertCurrent)
}

/** Each human accepts their own role; AI seats retain the frozen controller and own machine identity. */
export async function consentTtrpgOpenTableSeatV1(input: TtrpgOpenTableInputV1 & { aiAdviceAllowed: boolean }, authority?: SeatConsentAuthority) {
  return consentHumanTableSeat({ ...input, role: 'player' }, authority)
}
type TableOpeningAuthority = TableHeadAuthority & { submissionKey: string; humanSeatRevisions: Array<{ seatKey: string; revision: number }> }
function openingHumanSeats(f: TableSource) {
  return f.seats.filter(seat => seat.controller === 'human' || seat.controller === 'hybrid').sort((left, right) => left.seatKey.localeCompare(right.seatKey))
}
function openingSeatRevisions(f: TableSource) {
  return openingHumanSeats(f).map(({ seatKey, revision }) => ({ seatKey, revision }))
}
function openingSeatsReady(f: TableSource) {
  return openingHumanSeats(f).every(seat => seat.assignmentState === 'claimed' && seat.consent.safetyBoundariesAccepted && seat.consent.aiIdentityDisclosed)
}
async function openingSituations(f: TableSource) {
  const run = f.runtime.openRun
  if (run?.releaseContinuation) return []
  const represented = representedOpeningSituations(f)
  return Promise.all(f.content.campaign.openingSituationKeys.map(async templateKey => {
    const commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table.opening', [templateKey])
    const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([f.session.id!, commandId]).first()
    return { templateKey, commandId, event, pending: !event && !represented.has(templateKey) }
  }))
}
function representedOpeningSituations(f: TableSource) {
  const situations = f.runtime.openRun?.situations
  return new Set([...(situations?.active ?? []), ...(situations?.queued ?? []), ...(situations?.history ?? []).map(row => row.instance)].map(row => row.templateKey))
}
export async function readTtrpgOpenTableStartV1(input: TtrpgOpenTableInputV1 & { proof?: { submissionKey: string; baseSequence: number } }) {
  const f = await humanDesk(input)
  const { premise, consentChecklist, lines, veils, pauseSignal } = f.content.campaign.sessionZero
  const zeroSequence = f.runtime.product.sessionZero.completedAtSequence
  const [openings, startEvent] = await Promise.all([
    openingSituations(f),
    f.runtime.openRun ? db.productRuntimeEvents.where('sessionId').equals(input.sessionId).filter(row => row.type === 'ttrpg.open.run.started').first() : undefined,
  ])
  const pendingOpenings = openings.filter(item => item.pending).length
  const started = Boolean(f.runtime.openRun && f.runtime.authorization)
  const complete = started && pendingOpenings === 0
  let matchesSubmission = false
  if (input.proof) {
    const { submissionKey, baseSequence } = input.proof
    const [zero, zeroCommandId, startCommandId] = await Promise.all([
      zeroSequence === null ? undefined : db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, zeroSequence]).first(),
      ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-zero', [f.seat.viewerKey, submissionKey]),
      ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-start', [f.seat.viewerKey, submissionKey]),
    ])
    matchesSubmission = Boolean(zero?.type === 'ttrpg.session-zero.completed' && zero.commandId === zeroCommandId || startEvent?.commandId === startCommandId ||
      openings.some(({ event }) => event && event.sequence > baseSequence && event.type === 'ttrpg.situation.changed' &&
        (JSON.parse(event.payloadJson) as { intent?: { viewerKey?: string } }).intent?.viewerKey === f.seat.viewerKey))
  }
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_3fbb6907ff9752cedd9208f8', '读取开团状态期间进度已变化'))
  return { head, humanSeatRevisions: openingSeatRevisions(f), allHumansReady: openingSeatsReady(f), complete, matchesSubmission,
    canContinue: !f.runtime.authorization || f.runtime.authorization.viewerKey === input.viewerKey || pendingOpenings === 0,
    requiredItemKeys: [...f.runtime.product.sessionZero.requiredItemKeys], agreement: { premise, consentChecklist, lines, veils, pauseSignal },
    result: { started, sessionZeroSequence: zeroSequence, startSequence: startEvent?.sequence ?? null, pendingOpenings,
      openingSequences: openings.flatMap(item => item.event ? [item.event.sequence] : []) } }
}
export async function startTtrpgOpenTableV1(input: TtrpgOpenTableInputV1 & { acceptedItemKeys: string[] }, authority?: TableOpeningAuthority) {
  const f = await humanDesk(input)
  let sequence = f.state.lastSequence
  if (authority) {
    verifyTableCommandHead(await envelope(input.sessionId, 'opening'), authority)
    if (f.runtime.authorization && f.runtime.authorization.viewerKey !== input.viewerKey && (await openingSituations(f)).some(item => item.pending))
      throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_f316c8a4e7ba4c8fe2012749', '原开局须由完成 Session Zero 的本人继续'))
  }
  const commandFor = async (label: 'zero' | 'start' | 'opening', commandId?: string) => {
    const base = await envelope(input.sessionId, label)
    if (!authority) return { ...base, ...(commandId && { commandId }) }
    if (base.baseSequence !== sequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_47b1efd136c35ca6a5d2d25e', '准备开团时存档有新的进度'))
    return { ...base, assertCurrentCommit: authority.assertCurrent,
      commandId: commandId ?? await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, `table-${label}`, [f.seat.viewerKey, authority.submissionKey]) }
  }
  if (!f.runtime.authorization) {
    if (!openingSeatsReady(f)) throw new SfProjectCopyError("/source_3208298d6e9b845c175e1455", '请等待其他真人分别确认自己的角色')
    if (authority && stableProductRuntimeJsonV1(openingSeatRevisions(f)) !== stableProductRuntimeJsonV1(authority.humanSeatRevisions))
      throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_a8c336be3b7b7f64776ab36f', '真人席位确认已变化'))
    // AI seats accept no human character decision; their machine consent is limited to the frozen policy.
    for (const seat of f.seats.filter(s => s.controller === 'ai')) {
      if (authority && seat.assignmentState === 'assigned' && seat.consent.aiIdentityDisclosed && seat.consent.aiAdviceAllowed) continue
      await configureTtrpgSessionParticipantV2({ sessionId: input.sessionId, seatKey: seat.seatKey,
        expectedRevision: seat.revision, commandId: `open.ai-seat.${seat.seatKey}.${seat.revision}`, requestedByViewerKey: seat.viewerKey,
        assignmentState: 'assigned', consent: { aiIdentityDisclosed: true, aiAdviceAllowed: true } },
      authority && { expectedSequence: sequence, assertCurrent: authority.assertCurrent })
    }
    const zero = await completeTtrpgOpenSessionZeroV1({ ...await commandFor('zero'), viewerKey: input.viewerKey,
      acceptedItemKeys: input.acceptedItemKeys, selectedCharacterKeys: f.runtime.openRun?.releaseContinuation?.plan.selectedActorKeys ?? f.seats.filter(s => s.role === 'player' && s.controller !== 'vacant').map(s => s.actorKey!),
      ...(authority && { expectedHumanSeatRevisions: authority.humanSeatRevisions }) })
    sequence = zero.sequence
  }
  const latest = await humanDesk(input)
  if (!latest.runtime.openRun) {
    const started = await startTtrpgOpenRunV1({ ...await commandFor('start'), viewerKey: input.viewerKey })
    sequence = started.sequence
  }
  const after = await humanDesk(input)
  // Opening admission is a real, deduplicated event; reloading this reader never starts it.
  for (const { templateKey, commandId, pending } of await openingSituations(after)) {
    if (!pending) continue
    const current = await humanDesk(input)
    if (representedOpeningSituations(current).has(templateKey) || await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, commandId]).first()) continue
    const opened = await changeTtrpgSituationV1({ ...await commandFor('opening', commandId), viewerKey: input.viewerKey, templateKey, activationReason: 'opening', mode: 'auto' })
    sequence = opened.sequence
  }
}
type TableCandidateRequestAuthority = TableHeadAuthority & {
  intentSubmissionKey?: string;
  onPrepared: (locator: { runId: number; requestKey: string }) => Promise<void>
  assertDispatch: () => Promise<void>
}

function canRequestNewTableIntent(f: Awaited<ReturnType<typeof humanTable>>) {
  const run = f.runtime.openRun
  return !!run && !!f.runtime.authorization && f.runtime.product.safety.status === 'active' && run.stage.status === 'open'
    && f.seat.consent.aiAdviceAllowed && f.content.campaign.runtimePolicy.enabled && f.runtime.epochBudget.maximumCalls > 0
    && !run.coordination.activeEpochKey && !run.operations.some(row => ['awaiting-approval', 'executing'].includes(row.status))
    && !run.entityOperations?.some(row => !row.resolution)
    && !f.runtime.branchLineage?.recoveryTasks.some(row => !['completed', 'withdrawn'].includes(row.status))
}

export async function readTtrpgOpenTableIntentAdmissionV1(input: TtrpgOpenTableInputV1) {
  const f = await humanTable(input)
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_5cc9ded3148dd6a97579220b', '读取行动授权期间团局进度已变化'))
  return { head, enabled: canRequestNewTableIntent(f), maximumCostUsd: f.runtime.epochBudget.maximumCostUsd }
}

export async function requestTtrpgOpenTableCandidateV1(input: TtrpgOpenTableInputV1 & { purpose: 'intent' | 'companion' | 'kp'; rawInput: string; actorKey?: string; aiConfig: AIConfig; maximumCostUsd: number; signal?: AbortSignal }, authority?: TableCandidateRequestAuthority) {
  if (authority && input.purpose !== (authority.intentSubmissionKey ? 'intent' : 'kp')) throw new SfProjectCopyError('/source_6e4e985e94bcba560d990da9', '该授权只可用于原请求用途')
  const f = await humanTable(input), run = f.runtime.openRun
  if (!run) throw new SfProjectCopyError("/source_7c48cb9e7d5d19d468bde4df", '请先完成开团约定并开始冒险')
  const manual = run.coordination.epochs.find(e => e.epochKey === run.coordination.activeEpochKey)?.manualAction
  if (manual && input.purpose !== 'kp') throw new SfProjectCopyError("/source_0f858621dbe9f910476fab52", '本轮已授权人工行动；请先完成并结束本轮，再明确开始新的 AI 请求')
  if (run.stage.status === 'closed' && input.purpose !== 'kp') throw new SfProjectCopyError("/source_97b83e8619a68f9bfb75d5cb", '本阶段已收束，请完成叙述和保存进度；不能发起新的行动建议')
  if (input.purpose !== 'intent' && !run.coordination.activeEpochKey) throw new SfProjectCopyError("/source_a4885400bef52574ecf840a4", '原主持窗口已关闭，请由真人明确开始新的行动')
  if (input.purpose === 'intent' && !input.rawInput.trim()) throw new SfProjectCopyError("/source_b8c37f7464e9b4b6f4be278d", '请先写下自己想采取的行动')
  const submissionKey = authority?.intentSubmissionKey
  if (submissionKey && (!canRequestNewTableIntent(f) || input.maximumCostUsd > f.runtime.epochBudget.maximumCostUsd))
    throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_9b7d859bcaefb775168de829', '当前席位不能开始新的模型行动'))
  let started: ProductRuntimeEvent | undefined
  if (!run.coordination.activeEpochKey) {
    const opening = await envelope(input.sessionId, 'epoch')
    if (submissionKey) {
      verifyTableCommandHead(opening, authority)
      opening.commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-intent', [input.viewerKey, submissionKey])
    }
    started = await startTtrpgOpenEpochV1({ ...opening, viewerKey: input.viewerKey,
      triggerKind: input.purpose === 'intent' ? 'submit-action' : 'continue-host', rawInput: input.rawInput }, submissionKey ? authority?.assertCurrent : undefined)
  }
  const command = await envelope(input.sessionId, 'candidate')
  if (submissionKey) {
    if (!started || command.baseSequence !== started.sequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_d57f2ff69e71d5c9639fe0de', '原行动窗口开启后团局进度已变化'))
  } else verifyTableCommandHead(command, authority)
  const request = { ...command, scope: input.scope, viewerKey: input.viewerKey, rawInput: input.rawInput,
    maximumOutputTokens: Math.min(f.content.campaign.runtimePolicy.maximumOutputTokens,
      requireFixedBudgetValueV1(getAgentSkillV1(TTRPG_OPEN_MODEL_PURPOSES_V1[input.purpose === 'kp' ? 'kp-narration' : input.purpose].skillId).maxOutputTokens)),
    maximumCostUsd: input.maximumCostUsd, aiConfig: input.aiConfig, signal: input.signal }
  if (input.purpose === 'kp') return generateTtrpgOpenKpCandidateV1({ ...request,
    assertCurrentCommit: authority?.assertCurrent, onPrepared: authority?.onPrepared, assertDispatchAuthority: authority?.assertDispatch })
  if (input.purpose === 'companion') {
    const handoff = run.operations[run.operations.length - 1]?.handoff?.decision
    if (!handoff || handoff.kind !== 'companion-ready' || handoff.actorKey !== input.actorKey) throw new SfProjectCopyError("/source_075ed73850be1b36a5e1b064", '当前没有交接给这名队友')
    return generateTtrpgOpenCompanionCandidateV1({ ...request, actorKey: input.actorKey! })
  }
  return generateTtrpgOpenIntentCandidateV1({ ...request, actorKey: f.seat.actorKey!, assertCurrentCommit: authority?.assertCurrent,
    onPrepared: authority?.onPrepared, assertDispatchAuthority: authority?.assertDispatch })
}
type IntentReviewInput = TtrpgOpenTableInputV1 & { runId: number; requestKey: string; candidateHash: string }
export type TtrpgOpenTableIntentOriginV1 = {
  submissionKey: string; baseSequence: number; baseStateHash: string; rawInputHash: string;
  locator?: { runId: number; requestKey: string }
}

export async function readTtrpgOpenTableIntentOriginV1(input: TtrpgOpenTableInputV1 & { origin: TtrpgOpenTableIntentOriginV1 }) {
  const f = await humanTable(input)
  const { origin, sessionId, viewerKey } = input
  const commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-intent', [viewerKey, origin.submissionKey])
  const start = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, commandId]).first()
  if (start?.type !== 'ttrpg.open.epoch.started' || start.baseSequence !== origin.baseSequence || start.baseStateHash !== origin.baseStateHash) return undefined
  const payload = JSON.parse(start.payloadJson)
  if (payload.intent?.viewerKey !== viewerKey || payload.intent?.triggerKind !== 'submit-action'
    || typeof payload.intent?.rawInput !== 'string' || await hashProductProductionValueV2(payload.intent.rawInput) !== origin.rawInputHash) return undefined
  const run = f.runtime.openRun
  const epoch = run?.coordination.epochs.find(row => row.epochKey === payload.epoch?.epochKey && row.startedRef.sequence === start.sequence)
  if (!epoch || epoch.viewerKey !== viewerKey || epoch.triggeredBySeatKey !== f.seat.seatKey || epoch.manualAction) return undefined
  const opening = { epochKey: epoch.epochKey, authorizedSequence: start.sequence }
  if (!origin.locator) return { ...opening, status: 'authorized' as const, terminalReason: null, candidate: null }
  const { runId, requestKey } = origin.locator
  const call = run?.coordination.calls.find(row => row.requestKey === requestKey && row.actorKey === f.seat.actorKey
    && row.skillId === 'prose.ttrpg-open-intent' && row.authorizationEpochKey === epoch.epochKey)
  if (!call) return undefined
  const [owner] = await readTtrpgOpenModelCallRunsV1({ ...input, calls: [call] })
  if (owner?.id !== runId || owner.contractHash !== call.runContractHash) return undefined
  const candidate = call.status === 'succeeded' ? await readTtrpgOpenIntentCandidateV1({ ...input, runId, requestKey }) : null
  return { ...opening, status: call.status, terminalReason: call.terminalReason ?? null, candidate }
}

export async function readTtrpgOpenTableIntentReviewV1(input: IntentReviewInput) {
  return readIntentReview(input,1)
}
export async function readTtrpgOpenTableIntentReviewV2(input: IntentReviewInput) {
  return readIntentReview(input,2)
}
async function readIntentReview(input: IntentReviewInput,version: 1 | 2) {
  const f = await humanTable(input)
  const { verifyTtrpgOpenIntentCandidateProofV1 } = await import('./open-intent-candidate')
  const { candidate } = await verifyTtrpgOpenIntentCandidateProofV1(input)
  const { inspectTtrpgOpenIntentRoutingV1,inspectTtrpgOpenIntentRoutingV2 } = await import('./open-intent-clarification')
  const { review } = await (version === 2 ? inspectTtrpgOpenIntentRoutingV2 : inspectTtrpgOpenIntentRoutingV1)({
    scope: input.scope,session: f.session,state: f.state,content: f.content,viewerKey: input.viewerKey,candidate })
  if ((await readProductRuntimeStateVersion(input.sessionId)).sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy("/source_7dd8f48829a1d134087fd764",'核对意图期间进度已改变，请重新读取'))
  return review
}
type TableClarificationInput = IntentReviewInput & {
  expectedCount: number
  selection: TtrpgOpenIntentSelectionV1
  effectBindings?: import('./open-rule-plan').TtrpgOpenRuleRequestV1['effectBindings']
  discovery?: import('./open-rule-plan').TtrpgOpenRuleRequestV1['discovery']
}
export async function clarifyTtrpgOpenTableCandidateV1(input: TableClarificationInput) {
  await humanTable(input)
  return (await import('./runtime-commands')).clarifyTtrpgOpenIntentCandidateV1({ ...await envelope(input.sessionId,'clarify'),...input })
}
export async function clarifyTtrpgOpenTableCandidateV2(input: TableClarificationInput, authority?: TableHeadAuthority) {
  await humanTable(input)
  const command = await envelope(input.sessionId, 'clarify')
  verifyTableCommandHead(command, authority)
  return (await import('./runtime-commands')).clarifyTtrpgOpenIntentCandidateV2({ ...command, ...input, assertCurrentCommit: authority?.assertCurrent })
}

export async function previewTtrpgOpenTableClarificationV1(input: TableClarificationInput) {
  const f = await humanTable(input)
  const { verifyTtrpgOpenIntentCandidateProofV1 } = await import('./open-intent-candidate')
  const { candidate } = await verifyTtrpgOpenIntentCandidateProofV1(input)
  const { inspectTtrpgOpenIntentRoutingV2, prepareTtrpgOpenClarifiedRuleRequestV2 } = await import('./open-intent-clarification')
  const inspected = await inspectTtrpgOpenIntentRoutingV2({ scope: input.scope, session: f.session, state: f.state,
    content: f.content, viewerKey: input.viewerKey, candidate })
  const { review } = inspected
  if (!review.canClarify || review.attempts !== input.expectedCount) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_20f3f4e339cde6e388dd9642', '原澄清线程已更新'))
  const selection = parseTtrpgOpenIntentSelectionV1(input.selection)
  if (selection.method !== null && !review.catalog.rules.some(rule => (rule.interactionKey ?? rule.ruleKey) === selection.method)) throw new SfProjectCopyError2("/source_f7a24682b925765737c664a7", '请选择双方可见的冻结规则方法')
  const effectBindings = input.effectBindings ?? {}
  const { request, sceneScope } = await prepareTtrpgOpenClarifiedRuleRequestV2({ inspected, candidate, selection,
    bindings: effectBindings, discovery: input.discovery, state: f.state, content: f.content, runtimeSourceHash: f.session.runtimeSourceHash })
  if (!request && (Object.keys(effectBindings).length || input.discovery)) throw new SfProjectCopyError2("/source_59ed66a0545ecd2e4ef7213f", '尚未明确裁定方式，不能附加后果或线索绑定')
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_f85597412fe614794ded8b7d', '澄清预览期间团局进度已变化'))
  return { head, selection, request, sceneScope: sceneScope ?? null, attempt: review.attempts + 1 }
}

export type TtrpgOpenTableClarificationProofV1 = { runId: number; requestKey: string; candidateHash: string; attempt: number;
  inputHash: string; baseSequence: number; baseStateHash: string }

export async function readTtrpgOpenTableClarificationReceiptV1(input: TtrpgOpenTableInputV1 & { proof: TtrpgOpenTableClarificationProofV1 }) {
  const f = await humanTable(input)
  const { proof, sessionId, viewerKey } = input
  const call = f.runtime.openRun?.coordination.calls.find(row => row.requestKey === proof.requestKey
    && ['prose.ttrpg-open-intent', 'prose.ttrpg-open-companion'].includes(row.skillId))
  const saved = call?.intentClarifications?.find(row => row.version === 2 && row.attempt === proof.attempt
    && row.candidateHash === proof.candidateHash && row.sourceRef.sessionKey === f.runtime.sessionKey && row.viewerKey === viewerKey)
  if (!call || !saved) return undefined
  const [owner] = await readTtrpgOpenModelCallRunsV1({ ...input, calls: [call] })
  if (owner?.id !== proof.runId || owner.contractHash !== call.runContractHash || await hashTtrpgOpenIntentClarificationV1(saved) !== saved.clarificationHash) return undefined
  const event = await db.productRuntimeEvents.where('[sessionId+sequence]').equals([sessionId, saved.sourceRef.sequence]).first()
  if (event?.type !== 'ttrpg.open.intent.clarified' || event.baseSequence !== proof.baseSequence || event.baseStateHash !== proof.baseStateHash) return undefined
  const { clarification, intent } = JSON.parse(event.payloadJson)
  if (clarification.clarificationHash !== saved.clarificationHash || intent.viewerKey !== viewerKey || intent.requestKey !== proof.requestKey
    || intent.candidateHash !== proof.candidateHash || intent.expectedCount !== proof.attempt - 1 || intent.routingVersion !== 2
    || await hashProductProductionValueV2({ selection: intent.selection, effectBindings: intent.effectBindings, discovery: intent.discovery ?? null }) !== proof.inputHash) return undefined
  return { sessionId, runId: proof.runId, nativeRequestKey: proof.requestKey, candidateHash: proof.candidateHash,
    clarificationHash: saved.clarificationHash, attempt: saved.attempt, selection: saved.selection, request: saved.request, eventSequence: event.sequence }
}
export async function acceptTtrpgOpenTableCandidateV1(input: TtrpgOpenTableInputV1 & { runId: number; requestKey: string; candidateHash: string; kind: 'intent' | 'kp'; clarificationHash?: string }, authority?: TableHeadAuthority) {
  await humanTable(input)
  if (input.kind === 'intent') {
    const command = await envelope(input.sessionId, 'admit')
    verifyTableCommandHead(command, authority)
    return startTtrpgOpenIntentCandidateOperationV1({ ...command, ...input, decision: 'start', assertCurrentCommit: authority?.assertCurrent })
  }
  const candidate = await readTtrpgOpenKpCandidateV1(input)
  if (!candidate) throw new SfProjectCopyError("/source_4049661bfe75bfbeb154e13b", '叙述候选尚未保存完整')
  const command = await operationCommand({ ...input, operationKey: candidate.binding.operationKey }, 'narration')
  verifyTableCommandHead(command, authority)
  return acceptTtrpgOpenKpNarrationV1({ ...command, ...input, assertCurrentCommit: authority?.assertCurrent })
}

export async function readTtrpgOpenTableIntentAdoptionV1(input: IntentReviewInput & { clarificationHash?: string; baseSequence: number; baseStateHash: string }) {
  const f = await humanTable(input)
  const calls = f.runtime.openRun?.coordination.calls
  const call = calls?.find(row => row.requestKey === input.requestKey && row.status === 'succeeded'
    && ['prose.ttrpg-open-intent', 'prose.ttrpg-open-companion'].includes(row.skillId))
  const operation = call && f.runtime.openRun?.operations.find(row => row.startedRef.sessionKey === f.runtime.sessionKey && !row.inheritance
    && row.intentEvidence?.runContractHash === call.runContractHash && row.intentEvidence.candidateHash === input.candidateHash
    && row.intentEvidence.clarificationRef?.clarificationHash === input.clarificationHash)
  if (!call || !operation) return undefined
  const [owner] = await readTtrpgOpenModelCallRunsV1({ ...input, calls: [call] })
  if (owner?.id !== input.runId || owner.contractHash !== call.runContractHash) return undefined
  const event = await db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, operation.startedRef.sequence]).first()
  if (event?.type !== 'ttrpg.open.operation.started' || event.commandId !== operation.rootCommandId
    || event.baseSequence !== input.baseSequence || event.baseStateHash !== input.baseStateHash) return undefined
  const recorded = JSON.parse(event.payloadJson)
  if (recorded.intent?.viewerKey !== f.seat.viewerKey || recorded.intent.requestKey !== input.requestKey
    || recorded.intent.candidateHash !== input.candidateHash || recorded.intent.decision !== 'start') return undefined
  return { sessionId: input.sessionId, runId: input.runId, nativeRequestKey: input.requestKey, candidateHash: input.candidateHash,
    clarificationHash: input.clarificationHash ?? null, eventSequence: event.sequence, operationKey: operation.operationKey,
    frozenPlanHash: operation.planHash, riskHash: operation.riskHash, initialStatus: 'awaiting-approval' as const, reconciled: owner.status === 'completed' }
}

export async function readTtrpgOpenTableKpReceiptV1(input: TtrpgOpenTableInputV1 & { runId: number; requestKey: string }) {
  const f = await humanTable(input)
  const call = f.runtime.openRun?.coordination.calls.find(row => row.requestKey === input.requestKey && row.skillId === 'prose.ttrpg-open-kp'
    && row.narrationBinding?.viewerKey === input.viewerKey)
  if (!call?.narrationBinding) return undefined
  const [owner] = await readTtrpgOpenModelCallRunsV1({ ...input, calls: [call] })
  if (owner?.id !== input.runId || owner.contractHash !== call.runContractHash) return undefined
  const narration = f.runtime.openRun?.narrations?.find(row => isTtrpgOpenModelNarrationReceiptV1(row) && row.requestKey === call.requestKey
    && row.runContractHash === owner.contractHash && row.binding.viewerKey === input.viewerKey)
  const candidate = call.status === 'succeeded' ? await readTtrpgOpenKpCandidateV1(input) : null
  return { status: call.status, terminalReason: call.terminalReason ?? null, operationKey: call.narrationBinding.operationKey,
    frozenPlanHash: call.narrationBinding.frozenPlanHash, candidate,
    adopted: narration && isTtrpgOpenModelNarrationReceiptV1(narration) ? {
      sequence: narration.sourceRef.sequence, candidateHash: narration.candidateHash, paragraphs: narration.narration.paragraphs.map(row => row.text),
      reconciled: owner.status === 'completed',
    } : null }
}
export async function confirmTtrpgOpenTableRiskV1(input: RiskDecisionInput, authority?: TableHeadAuthority) {
  if (input.decision === 'approve') {
    const view = await readTtrpgOpenTableV1(input)
    if (view.player?.operation?.operationKey !== input.operationKey || !view.player.operation.risk.reviewable) throw new SfProjectCopyError("/source_68d6ebf1f4608de5f8576b02", '请先由主持人完成未公开或尚不能完整展示的风险审查')
  }
  const command = await operationCommand(input, `approval.${input.actorKey}`)
  verifyTableCommandHead(command, authority)
  return confirmTtrpgOpenOperationV1({ ...command, actorKey: input.actorKey, decision: input.decision, riskHash: input.riskHash }, authority?.assertCurrent)
}
export async function readTtrpgOpenTableRiskDecisionV1(input: RiskDecisionInput) {
  const f = await humanDesk(input)
  const op = f.runtime.openRun?.operations.find(row => row.operationKey === input.operationKey && row.riskHash === input.riskHash)
  const recorded = op?.approvals.find(row => row.actorKey === input.actorKey && row.viewerKey === f.seat.viewerKey &&
    row.approverSeatKey === f.seat.seatKey && row.decision === input.decision && row.sourceRef.sessionKey === f.runtime.sessionKey)
  if (!recorded) return undefined
  return { sessionId: input.sessionId, operationKey: input.operationKey, actorKey: input.actorKey, riskHash: input.riskHash,
    decision: input.decision, eventSequence: recorded.sourceRef.sequence }
}
type TableConsequenceSelection = TtrpgOpenTableInputV1 & {
  operationKey: string; kind: 'effect' | 'knowledge'; templateKey: string; alternativeKey: string; riskHash: string; disclosureHash?: string
}

export async function chooseTtrpgOpenTableConsequenceV1(input: TableConsequenceSelection, authority?: TableHeadAuthority) {
  const f = await humanDesk(input), operation = f.runtime.openRun?.operations.find(o => o.operationKey === input.operationKey)
  if (!operation || operation.riskHash !== input.riskHash || !operation.plan.requiredApprovals.some(a => a.actorKey === operation.plan.request.actorKey && a.allowedSeatKeys.includes(f.seat.seatKey))) throw new SfProjectCopyError("/source_0a6099b5159e362ee1c04f10", '当前选择无效、尚未公开，或不属于本人的确认范围')
  const recorded = input.kind === 'knowledge' ? operation.discoveryChoices?.find(c => c.templateKey === input.templateKey)?.alternativeKey : input.kind === 'effect' && operation.pendingChoice?.templateKey === input.templateKey ? operation.pendingChoice.selectedAlternativeKey : null
  if (recorded) {
    if (recorded !== input.alternativeKey) throw new SfProjectCopyError("/source_763793894d7f678ce4659213", '当前选择无效：已经确认其他后果')
  } else {
    const op = f.seat.role === 'gm' ? (await readTtrpgOpenHostTableV1(input)).host?.operation : (await readTtrpgOpenTableV1(input)).player?.operation
    const choice = op?.risk.choices.find(c => c.kind === input.kind && c.templateKey === input.templateKey)
    if (op?.operationKey !== input.operationKey || !choice?.canChoose || choice.disclosureHash !== input.disclosureHash || !choice.alternatives.some(a => a.alternativeKey === input.alternativeKey)) throw new SfProjectCopyError("/source_0a6099b5159e362ee1c04f10", '当前选择无效、尚未公开，或不属于本人的确认范围')
  }
  const command = await hostOperationCommand(input,f,input.kind === 'effect' ? 'effect-choice' : `knowledge-choice.${input.templateKey}`)
  verifyTableCommandHead(command, authority)
  const selection = { ...command, alternativeKey: input.alternativeKey, riskHash: input.riskHash,
    ...(input.disclosureHash !== undefined ? { disclosureHash: input.disclosureHash } : {}), assertCurrentCommit: authority?.assertCurrent }
  if (input.kind === 'knowledge') return selectTtrpgOpenDiscoveryEffectV1({ ...selection, templateKey: input.templateKey })
  return selectTtrpgOpenOperationEffectV1(selection)
}

export async function readTtrpgOpenTableConsequenceReceiptV1(input: TableConsequenceSelection & TableReceiptHead) {
  const f = await humanDesk(input)
  const operation = f.runtime.openRun?.operations.find(row => row.operationKey === input.operationKey && row.riskHash === input.riskHash)
  if (!operation?.plan.requiredApprovals.some(row => row.actorKey === operation.plan.request.actorKey && row.allowedSeatKeys.includes(f.seat.seatKey))) return undefined
  const selected = input.kind === 'knowledge'
    ? operation.discoveryChoices?.find(row => row.templateKey === input.templateKey && row.alternativeKey === input.alternativeKey)?.selectionRef
    : operation.pendingChoice?.templateKey === input.templateKey && operation.pendingChoice.selectedAlternativeKey === input.alternativeKey
      ? operation.pendingChoice.selectionRef : null
  if (selected?.sessionKey !== f.runtime.sessionKey) return undefined
  const event = await db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, selected.sequence]).first()
  if (event?.type !== 'ttrpg.open.intent.confirmed' || event.baseSequence !== input.baseSequence || event.baseStateHash !== input.baseStateHash) return undefined
  const payload = JSON.parse(event.payloadJson)
  if (payload.confirmationKind !== `${input.kind}-choice` || payload.frozenPlanHash !== operation.planHash
    || payload.operationKey !== input.operationKey || payload.riskHash !== input.riskHash || payload.viewerKey !== input.viewerKey
    || payload.approverSeatKey !== f.seat.seatKey || payload.alternativeKey !== input.alternativeKey || payload.disclosureHash !== input.disclosureHash
    || (input.kind === 'knowledge' && payload.templateKey !== input.templateKey)) return undefined
  return { sessionId: input.sessionId, operationKey: input.operationKey, kind: input.kind, templateKey: input.templateKey,
    alternativeKey: input.alternativeKey, riskHash: input.riskHash, disclosureHash: input.disclosureHash ?? null, eventSequence: event.sequence }
}
export async function preauthorizeTtrpgOpenTableCompanionV1(input: TtrpgOpenTableInputV1 & { operationKey: string }) {
  const f = await humanTable(input), operation = f.runtime.openRun?.operations.find(o => o.operationKey === input.operationKey)
  const call = f.runtime.openRun?.coordination.calls.find(c => c.runContractHash === operation?.intentEvidence?.runContractHash)
  const run = (await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId).toArray()).find(r => r.contractHash === call?.runContractHash)
  if (!operation?.intentEvidence || !call || !run?.id) throw new SfProjectCopyError("/source_ca7afd51a92ad119f98a27f4", '此行动没有原队友候选依据')
  return preauthorizeTtrpgOpenCompanionV1({ ...await operationCommand(input, 'preauthorization'), runId: run.id, requestKey: call.requestKey, candidateHash: operation.intentEvidence.candidateHash })
}
export async function resumeTtrpgOpenTableV1(input: TtrpgOpenTableInputV1 & { operationKey: string }, authority?: TableHeadAuthority) {
  const f = await humanDesk(input), command = await hostOperationCommand(input,f,'resume')
  verifyTableCommandHead(command, authority)
  let firstWrite = true
  return resumeTtrpgOpenPlayV1({ ...command, ...(authority && { assertCurrentCommit: async (session: ProductRuntimeSession) => {
    await authority.assertCurrent(session)
    if (firstWrite && await readLatestSessionEventSequenceV1(input.sessionId) !== authority.expectedHead.sequence)
      throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_1f06174e1ac1795cbc0282a0', '确认后进度已变化，请重新读取'))
    firstWrite = false
  } }) })
}
export async function readTtrpgOpenTableSettlementV1(input: TtrpgOpenTableInputV1 & { operationKey: string; frozenPlanHash: string }) {
  const f = await humanDesk(input), run = f.runtime.openRun
  const operation = run?.operations.find(row => row.operationKey === input.operationKey && row.planHash === input.frozenPlanHash)
  const epoch = run?.coordination.epochs.find(row => row.epochKey === operation?.authorizationEpochKey)
  if (!operation || !epoch || epoch.viewerKey !== f.seat.viewerKey) throw new SfProjectCopyError('/source_f4cb90dd148e3d840d8629ea', '此席位没有当前行动的原始结算权限')
  const next = nextTtrpgOpenOperationStepV1(operation)
  const references = [...operation.businessRefs.map(row => row.sourceRef), ...operation.receipts.map(row => row.completedRef),
    ...(operation.completedRef ? [operation.completedRef] : [])].filter(row => row.sessionKey === f.runtime.sessionKey)
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_9e94af037faf3da4e73c0cf3', '读取结算期间进度已变化，请重新读取'))
  return { operationKey: operation.operationKey, frozenPlanHash: operation.planHash, status: operation.status,
    nextStepKey: next?.stepKey ?? null, nextStepKind: next?.kind ?? null, worldTurn: run!.worldTime.worldTurn,
    baseSequence: head.sequence, baseStateHash: head.stateHash, latestSettlementSequence: references.reduce((last, row) => Math.max(last, row.sequence), 0),
    safetyStatus: f.runtime.product.safety.status }
}
export async function recoverTtrpgOpenTableGatesV1(input: TtrpgOpenTableInputV1 & { operationKey: string; proof: NonNullable<ReturnType<typeof tableGateRecoveryV1>>['proof'] }, authority?: TableHeadAuthority) {
  const f = await humanDesk(input), view = tableGateRecoveryV1(f)
  const command = { ...await hostOperationCommand(input,f,'gates.recovery'), assertCurrentCommit: authority?.assertCurrent }
  verifyTableCommandHead(command, authority)
  const prior = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId,command.commandId]).first()
  if (!input.proof || !prior && (!view?.canAttempt || !view.proof || stableProductRuntimeJsonV1(view.proof) !== stableProductRuntimeJsonV1(input.proof))) throw new SfProjectCopyError("/source_c46cf869d66a74b4a8560773", '可修复的实际评估已改变，请重新读取进度')
  await recoverTtrpgOpenOperationGatesV1({ ...input.proof,...command })
  const op = f.runtime.openRun!.operations.find(o => o.operationKey === input.operationKey)!, epoch = f.runtime.openRun!.coordination.epochs.find(e => e.epochKey === op.authorizationEpochKey)
  if (epoch?.viewerKey === input.viewerKey) return resumeTtrpgOpenPlayV1(command)
  return { status: 'awaiting-human-response',nextStepKey: 'gates' }
}

export async function readTtrpgOpenTableWindowV1(input: TtrpgOpenTableInputV1 & { epochKey: string; submissionKey?: string }) {
  const f = await humanDesk(input), run = f.runtime.openRun
  const epoch = run?.coordination.epochs.find(row => row.epochKey === input.epochKey && row.viewerKey === f.seat.viewerKey)
  if (!epoch) throw new SfProjectCopyError('/source_39b251b120ba9706e9353540', '当前席位没有该轮次的原授权')
  const active = run!.coordination.activeEpochKey === epoch.epochKey && epoch.status === 'active'
  const pending = run!.operations.some(op => op.authorizationEpochKey === epoch.epochKey && ['awaiting-approval','executing'].includes(op.status))
  const canClose = active && !pending && epoch.reservedCalls === 0 && !epoch.commonOracle && epoch.triggerKind !== 'request-situation'
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_3763da2b492542ac9f26ad4d', '读取本轮授权时进度已变化'))
  let closedSequence: number | null = null
  if (input.submissionKey && epoch.closedRef?.sessionKey === f.runtime.sessionKey) {
    const [event, commandId] = await Promise.all([
      db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, epoch.closedRef.sequence]).first(),
      ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-finish', [f.seat.viewerKey, epoch.epochKey, input.submissionKey]),
    ])
    if (event?.type === 'ttrpg.open.epoch.closed' && event.commandId === commandId) closedSequence = event.sequence
  }
  return { epochKey: epoch.epochKey, status: epoch.status, canClose, closedSequence,
    unknownCalls: run!.coordination.calls.filter(call => call.authorizationEpochKey === epoch.epochKey && call.status === 'unknown').length, head }
}

export async function finishTtrpgOpenTableWindowV1(input: TtrpgOpenTableInputV1, authority?: TableHeadAuthority & { epochKey: string; submissionKey: string }) {
  const f = await humanDesk(input), epochKey = f.runtime.openRun?.coordination.activeEpochKey
  if (authority) {
    const current = await readTtrpgOpenTableWindowV1({ ...input, epochKey: authority.epochKey })
    if (epochKey !== authority.epochKey || !current.canClose) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_49bcecb20dc0268e0ff964ce', '原授权轮次已变化或还有未结算事项'))
  }
  if (!epochKey) return
  if (f.runtime.openRun!.coordination.epochs.find(e => e.epochKey === epochKey)?.triggerKind === 'request-situation') return finishTtrpgOpenSituationDraftV1({ ...input, epochKey })
  const command = await envelope(input.sessionId, 'finish')
  verifyTableCommandHead(command, authority)
  if (authority) command.commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-finish', [f.seat.viewerKey, epochKey, authority.submissionKey])
  return closeTtrpgOpenEpochV1({ ...command, viewerKey: input.viewerKey, epochKey, reason: f.runtime.openRun!.coordination.calls.some(c => c.authorizationEpochKey === epochKey && c.status === 'unknown') ? '结果未知，真人明确停止本轮授权；保留原调用及费用未知记录' : '真人明确结束本轮主持，准备下一次输入',
    ...(authority && { assertCurrentCommit: authority.assertCurrent }) })
}

export async function readTtrpgOpenTableIntentDispositionV1(input: IntentReviewInput) {
  await humanTable(input)
  const candidate = await readTtrpgOpenIntentCandidateV1(input)
  if (candidate?.candidateHash !== input.candidateHash) throw new SfProjectCopyError('/source_4a8979f2d3a9734f277e5a79', '行动候选与当前实际版本不一致')
  return { candidate, rejection: await readTtrpgOpenIntentRejectionV1(input) }
}

export async function rejectTtrpgOpenTableIntentV1(input: IntentReviewInput, authority?: Parameters<typeof rejectTtrpgOpenIntentCandidateV1>[1]) {
  await humanTable(input)
  return rejectTtrpgOpenIntentCandidateV1(input, authority)
}

type TableSafetyInput = TtrpgOpenTableInputV1 & { status: 'active' | 'paused'; reason: string }
export async function changeTtrpgOpenTableSafetyV1(input: TableSafetyInput, authority?: TableHeadAuthority & { submissionKey: string }) {
  const f = await humanDesk(input)
  const command = await envelope(input.sessionId, 'safety')
  verifyTableCommandHead(command, authority)
  if (authority) command.commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-safety', [f.seat.viewerKey, authority.submissionKey])
  return changeTtrpgSafetyStatus({ ...command, status: input.status, reason: input.reason,
    changedBy: f.seat.actorKey ?? f.seat.seatKey, viewerKey: input.viewerKey,
    ...(authority && { assertCurrentCommit: authority.assertCurrent }) })
}
export async function readTtrpgOpenTableSafetyReceiptV1(input: TtrpgOpenTableInputV1 & { submissionKey: string }) {
  const f = await humanDesk(input)
  const commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-safety', [f.seat.viewerKey, input.submissionKey])
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, commandId]).first()
  if (event?.type !== 'ttrpg.safety.changed') return undefined
  const result = JSON.parse(event.payloadJson) as { status?: 'active' | 'paused'; reason?: string | null; viewerKey?: string; changedBy?: string }
  if (result.viewerKey !== f.seat.viewerKey || result.changedBy !== (f.seat.actorKey ?? f.seat.seatKey) ||
    (result.status !== 'active' && result.status !== 'paused')) return undefined
  return { eventSequence: event.sequence, status: result.status, reason: result.reason ?? null }
}

type HostNarrationInput = TtrpgOpenTableInputV1 & { operationKey: string; text: string; reason: import('./open-kp-receipt').TtrpgOpenHumanNarrationReceiptV1['reason'] }
export async function previewTtrpgOpenTableHumanNarrationV1(input: HostNarrationInput) {
  const f = await humanHostTable(input)
  const receipt = createTtrpgOpenHumanNarrationReceiptV1(f.state, { operationKey: input.operationKey, viewerKey: input.viewerKey,
    text: input.text, reason: input.reason, sequence: f.state.lastSequence + 1 })
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_f18ec4ed9af2969595b9cabd', '叙述预览期间进度已变化，请重新读取'))
  return { head, frozenPlanHash: receipt.binding.frozenPlanHash, paragraphs: receipt.narration.paragraphs.map(row => row.text), hasPreviousRequests: receipt.basis.previousRequests.length > 0,
    audience: receipt.recipientActorKeys.map(actorKey => f.state.entities[actorKey]?.name ?? actorKey) }
}
export async function recordTtrpgOpenTableHumanNarrationV1(input: HostNarrationInput, authority?: TableHeadAuthority) {
  const command = await hostOperationCommand(input,await humanHostTable(input),'narration')
  verifyTableCommandHead(command, authority)
  return recordTtrpgOpenHumanNarrationV1({ ...command, text: input.text, reason: input.reason,
    ...(authority && { assertCurrentCommit: authority.assertCurrent }) })
}
export async function readTtrpgOpenTableHumanNarrationReceiptV1(input: TtrpgOpenTableInputV1 & { operationKey: string }) {
  const f = await humanHostTable(input)
  const saved = f.runtime.openRun?.narrations?.find(row => row.binding.operationKey === input.operationKey)
  if (!saved || isTtrpgOpenModelNarrationReceiptV1(saved) || saved.binding.viewerKey !== f.seat.viewerKey ||
    saved.sourceRef.sessionKey !== f.runtime.sessionKey) return undefined
  const event = await db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, saved.sourceRef.sequence]).first()
  if (event?.type !== 'ttrpg.open.narration.recorded') return undefined
  const recorded = JSON.parse(event.payloadJson) as { intent?: { text?: string; viewerKey?: string; reason?: string }; receipt?: unknown }
  if (recorded.intent?.viewerKey !== f.seat.viewerKey || typeof recorded.intent?.text !== 'string' ||
    stableProductRuntimeJsonV1(saved) !== stableProductRuntimeJsonV1(recorded.receipt)) throw new SfProjectCopyError('/source_df4080a5b09f47b4641c64fd', '人工叙述缺少原事务证据')
  return { sessionId: input.sessionId, eventSequence: event.sequence, operationKey: input.operationKey, text: recorded.intent.text,
    frozenPlanHash: saved.binding.frozenPlanHash, sourceKind: saved.sourceKind, reason: saved.reason, paragraphs: saved.narration.paragraphs.map(row => row.text) }
}
export async function repairTtrpgOpenTableHumanNarrationV1(input: TtrpgOpenTableInputV1 & { operationKey: string }) {
  await humanHostTable(input)
  return reconcileTtrpgOpenHumanNarrationV1(input)
}
export async function cancelTtrpgOpenTablePreparedRequestV1(input: TtrpgOpenTableInputV1 & { requestKey: string }) {
  const f = await humanTable(input), call = f.runtime.openRun?.coordination.calls.find(c => c.requestKey === input.requestKey)
  const owner = (await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId).toArray()).find(r => r.contractHash === call?.runContractHash)
  const historical = call && !owner ? await (await import('./open-run-portability')).readTtrpgOpenImportedCallOwnerV1(input) : null
  const runId = owner?.id ?? historical?.runId
  if (!call || runId == null) throw new SfProjectCopyError("/source_0381bd8c52f032e4de51da0a", '原请求尚未保存完整，无法安全取消')
  return cancelTtrpgOpenPreparedRequestV1({ ...input, runId })
}

export async function readTtrpgOpenTablePreparedCancellationV1(input: TtrpgOpenTableInputV1 & { requestKey: string }) {
  const f = await humanTable(input), run = f.runtime.openRun
  const call = run?.coordination.calls.find(row => row.requestKey === input.requestKey)
  const epoch = run?.coordination.epochs.find(row => row.epochKey === call?.authorizationEpochKey)
  if (!call || call.commonOracle || (call.narrationBinding?.viewerKey ?? epoch?.viewerKey) !== input.viewerKey) throw new SfProjectCopyError('/source_fa3cace0b78ffc3bf90d2d81', '请求不属于本人的行动')
  const snapshot = await readTtrpgOpenOriginalLocalCallRunV1({ ...input, call })
  const historical = snapshot ? null : await (await import('./open-run-portability')).readTtrpgOpenImportedCallOwnerV1(input)
  const runId = snapshot?.run.id ?? historical?.runId
  if (!runId) throw new SfProjectCopyError2("/source_0381bd8c52f032e4de51da0a", '原请求尚未保存完整，无法安全取消')
  const cancelled = call.status === 'failed' && call.terminalReason === 'cancelled-before-dispatch' && !call.dispatchRef
  const event = cancelled && call.terminalRef?.sessionKey === f.runtime.sessionKey
    ? await db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, call.terminalRef.sequence]).first() : undefined
  let receipt: { eventSequence: number; baseSequence: number; baseStateHash: string; usage: typeof call.usage; reconciled: boolean } | null = null
  if (event?.type === 'ttrpg.open.call.finished' && event.baseSequence != null && event.baseStateHash != null) {
    const payload = JSON.parse(event.payloadJson)
    if (payload.viewerKey !== input.viewerKey || stableProductRuntimeJsonV1(payload.call) !== stableProductRuntimeJsonV1(call))
      throw new SfProjectCopyError('/source_eaf697d8bdfa46e9ff2e677c', '取消回执不属于原请求')
    const runStatus = snapshot?.projection.state ?? (await db.agentRuns.get(runId))?.status
    receipt = { eventSequence: event.sequence, baseSequence: event.baseSequence, baseStateHash: event.baseStateHash,
      usage: call.usage, reconciled: runStatus === 'cancelled' || runStatus === 'failed' }
  }
  return { sessionId: input.sessionId, runId, requestKey: call.requestKey, requestHash: call.requestHash, purpose: call.skillId, status: call.status,
    canCancel: call.status === 'prepared' && !call.dispatchRef, reservedCostUsd: call.reservedCostUsd,
    reservedInputTokens: call.reservedInputTokens, reservedOutputTokens: call.reservedOutputTokens, receipt }
}

export async function repairTtrpgOpenTableModelNarrationV1(input: TtrpgOpenTableInputV1 & { runId: number; requestKey: string; candidateHash: string }) {
  await humanTable(input)
  return reconcileTtrpgOpenKpRunV1(input)
}
export async function repairTtrpgOpenTableIntentV1(input: TtrpgOpenTableInputV1 & { runId: number; requestKey: string; candidateHash: string }) {
  await humanTable(input)
  try { return await reconcileTtrpgOpenIntentRunV1(input) }
  catch (cause) { throw Object.assign(new SfProjectCopyError("/source_ddbb899e705650e54b7ffcad", '原行动提案回执尚未补齐，请重新读取进度并核对当前身份和原记录。'),{ cause }) }
}


/** Viewer-scoped human messages are intentionally absent from model context providers. */
export async function readTtrpgOpenTableConversationV1(input: TtrpgOpenTableInputV1 & { beforeMessageKey?: string }) {
  const f = await humanDesk(input),run = f.runtime.openRun;
  if (!run || !f.runtime.authorization) throw new SfProjectCopyError("/source_830261d1330cb7020c70a089", '请先开始冒险再查看本桌讨论');
  const visible = (run.tableMessages ?? []).filter(m => m.recipientViewerKeys.includes(input.viewerKey));
  const end = input.beforeMessageKey ? visible.findIndex(m => m.messageKey === input.beforeMessageKey) : visible.length;
  if (end < 0) throw new SfProjectCopyError("/source_0df897f090bc058be177147f", '讨论页已经变化，请重新读取最新消息');
  const start = Math.max(0,end - 20),page = visible.slice(start,end);
  let host = false;try { assertTtrpgOpenHumanHostV1(f.runtime.authorization,input.viewerKey);host = true } catch { /* A player reads only their intended messages. */ }
  if ((await readProductRuntimeStateVersion(input.sessionId)).sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy("/source_273dcc6332ae86433f8e0bd0",'讨论读取期间状态已变化，请重新读取'));
  return { sequence: f.state.lastSequence,canAnswer: host,messages: page.map(m => tableRow({
    key: m.messageKey,kind: m.kind,text: m.text,audience: m.audience,questionKey: m.questionKey,
    authorName: m.authorActorKey ? f.state.entities[m.authorActorKey]?.name ?? new ProjectCopyText('/source_342da5e7f6d74d89156dd9bc', '原玩家') : new ProjectCopyText('/source_1561e3b8c8fd136785b0c1a3', '主持'),canReply: host && m.kind === 'rules-question',
  })),earlierCursor: start > 0 ? page[0].messageKey : null };
}
export async function previewTtrpgOpenTableMessageV1(input: TtrpgOpenTableInputV1 & { request: TtrpgOpenTableMessageRequestV1 }) {
  const f = await humanDesk(input), run = f.runtime.openRun, authorization = f.runtime.authorization
  if (!run || !authorization) throw new SfProjectCopyError2("/source_929e81931f7cc74fba760fa5", '讨论需要已经开始的冒险')
  const message = createTtrpgOpenTableMessageV1({ authorization, viewerKey: input.viewerKey, request: input.request,
    messages: run.tableMessages ?? [], messageKey: await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-message', [input.viewerKey, crypto.randomUUID()]),
    sourceRef: { sessionKey: f.runtime.sessionKey, sequence: f.state.lastSequence + 1 } })
  const question = message.questionKey && run.tableMessages?.find(item => item.messageKey === message.questionKey)
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfProjectCopyText('/source_273dcc6332ae86433f8e0bd0', '讨论读取期间状态已变化，请重新读取'))
  return { head, message, question: question ? { text: question.text, key: question.messageKey } : null }
}
export async function readTtrpgOpenTableMessageReceiptV1(input: TtrpgOpenTableInputV1 & { submissionKey: string }) {
  const f = await humanDesk(input)
  const key = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-message', [input.viewerKey, input.submissionKey])
  const message = f.runtime.openRun?.tableMessages?.find(item => item.messageKey === key && item.authorViewerKey === input.viewerKey &&
    item.recipientViewerKeys.includes(input.viewerKey) && item.sourceRef.sessionKey === f.runtime.sessionKey)
  if (!message) return undefined
  return { messageKey: key, eventSequence: message.sourceRef.sequence, kind: message.kind, text: message.text,
    audience: message.audience, questionKey: message.questionKey }
}
export async function sendTtrpgOpenTableMessageV1(input: TtrpgOpenTableInputV1 & { submissionKey: string; request: TtrpgOpenTableMessageRequestV1 },
  authority?: TableHeadAuthority) {
  const f = await humanDesk(input),request = parseTtrpgOpenTableMessageRequestV1(input.request);
  if (!f.runtime.openRun || !f.runtime.authorization) throw new SfProjectCopyError("/source_929e81931f7cc74fba760fa5", '讨论需要已经开始的冒险');
  const version = await readProductRuntimeStateVersion(input.sessionId);
  if (version.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy("/source_6eb81eb8812404766e301ac3",'发送前进度已变化，请重新读取'));
  verifyTableCommandHead({ baseSequence: version.sequence, baseStateHash: version.stateHash }, authority)
  const event = await postTtrpgOpenTableMessageV1({ ...input,request,commandId: 'table-message',baseSequence: version.sequence,baseStateHash: version.stateHash },
    authority?.assertCurrent);
  const after = await humanDesk(input),message = after.runtime.openRun?.tableMessages?.find(m => m.sourceRef.sessionKey === after.runtime.sessionKey && m.sourceRef.sequence === event.sequence);
  if (!message?.recipientViewerKeys.includes(input.viewerKey)) throw new SfProjectCopyError("/source_f237d6d6b1b5360cf1ae5d77", '讨论回执尚未读取，请读取进度后重试原提交');
  return { messageKey: message.messageKey };
}


/** Explicit player recovery finishes only their saved successful response; it cannot adopt or send. */
export async function recoverTtrpgOpenTableResponseV1(input: TtrpgOpenTableInputV1 & { runId: number; requestKey: string }) {
  await humanTable(input)
  const candidate = await recoverTtrpgOpenRuntimeCandidateV1(input)
  if (!candidate) throw new SfProjectCopyError("/source_187cd41cc789ce1b3e06736c", '此请求尚无确定的成功响应，请保留原请求并读取进度')
  return candidate
}


type HostingControlAuthority = TableHeadAuthority & { submissionKey: string }

export async function readTtrpgOpenTableHostingV1(input: TtrpgOpenTableInputV1 & { epochKey: string;
  submission?: { kind: 'delegate' | 'stop'; key: string } }) {
  const f = await humanTable(input)
  const epoch = f.runtime.openRun?.coordination.epochs.find(row => row.epochKey === input.epochKey && row.viewerKey === input.viewerKey)
  if (!epoch) return undefined
  const permission = epoch.hostingDelegation ?? null
  const calls = f.runtime.openRun!.coordination.calls.filter(call => call.authorizationEpochKey === epoch.epochKey
    && permission && stableProductRuntimeJsonV1(call.hostingDelegationRef) === stableProductRuntimeJsonV1(permission.sourceRef))
  const budget = ttrpgOpenCallBudgetV1(epoch, f.runtime.openRun!.coordination.calls)
  let event: ProductRuntimeEvent | undefined
  if (input.submission && permission) {
    const { kind, key } = input.submission
    const commandId = await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, `table-hosting-${kind}`, [input.viewerKey, epoch.epochKey, key])
    const found = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, commandId]).first()
    const source = kind === 'delegate' ? permission.sourceRef : permission.stoppedRef
    if (source && found?.type === (kind === 'delegate' ? 'ttrpg.open.hosting.delegated' : 'ttrpg.open.hosting.stopped')
      && found.sequence === source.sequence && source.sessionKey === f.runtime.sessionKey) event = found
  }
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (head.sequence !== f.state.lastSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_1a4bebfabd4ebd58cb6dc7be', '读取主持委托期间进度已变化'))
  return { head, epochKey: epoch.epochKey, active: epoch.status === 'active' && f.runtime.openRun!.coordination.activeEpochKey === epoch.epochKey,
    permission, safetyStatus: f.runtime.product.safety.status, policyEnabled: f.content.campaign.runtimePolicy.enabled,
    maximumCalls: epoch.budget.maximumCalls, maximumCostUsd: epoch.budget.maximumCostUsd,
    remainingCalls: Math.max(0, epoch.budget.maximumCalls - budget.countedRequests), blocked: budget.blockedByUnknown || budget.blockedByDenial,
    calls: calls.map(row => ({ requestKey: row.requestKey, status: row.status })), confirmedSequence: event?.sequence ?? null }
}

export async function delegateTtrpgOpenTableHostingV1(input: TtrpgOpenTableInputV1 & { maximumCostUsdPerCall: number;
  decision: 'delegate-this-epoch' }, authority?: HostingControlAuthority) {
  const f = await humanTable(input), epochKey = f.runtime.openRun?.coordination.activeEpochKey
  if (!epochKey) throw new SfProjectCopyError("/source_216f7954e8a41956a241b7fa", '请先明确开始本轮行动，再委托主持')
  const command = await envelope(input.sessionId, 'hosting.grant')
  verifyTableCommandHead(command, authority)
  await delegateTtrpgOpenHostingV1({ ...command, ...(authority && { assertCurrentCommit: authority.assertCurrent,
    commandId: await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-hosting-delegate', [input.viewerKey, epochKey, authority.submissionKey]) }), viewerKey: input.viewerKey,
    epochKey, maximumCostUsdPerCall: input.maximumCostUsdPerCall, decision: input.decision })
}
export async function resumeTtrpgOpenTableHostingV1(input: TtrpgOpenTableInputV1 & Pick<TtrpgOpenHostingInputV1, 'aiConfig' | 'runAI' | 'signal' | 'authority'>) {
  const f = await humanTable(input), epoch = f.runtime.openRun?.coordination.epochs.find(e => e.epochKey === f.runtime.openRun!.coordination.activeEpochKey)
  if (!epoch?.hostingDelegation) throw new SfProjectCopyError("/source_967a1ef6135ca8c051cd994c", '请先明确委托本轮主持')
  return resumeTtrpgOpenHostingV1({ ...input, epochKey: epoch.epochKey, hostingDelegationRef: epoch.hostingDelegation.sourceRef })
}
export async function stopTtrpgOpenTableHostingV1(input: TtrpgOpenTableInputV1 & { epochKey: string; hostingDelegationRef: import('./open-coordination').TtrpgOpenSourceRefV1 },
  onStopped?: () => void | Promise<void>, authority?: HostingControlAuthority) {
  // Persist revocation before cancelling a local UI signal. CAS retries never send a model request.
  for (let attempt = 0; attempt < 6; attempt++) {
    const f = await humanTable(input), epoch = f.runtime.openRun?.coordination.epochs.find(e => e.epochKey === input.epochKey)
    if (!epoch?.hostingDelegation || epoch.viewerKey !== input.viewerKey
      || stableProductRuntimeJsonV1(epoch.hostingDelegation.sourceRef) !== stableProductRuntimeJsonV1(input.hostingDelegationRef)) throw new SfProjectCopyError("/source_8b5e642a049e4adb670b8900", '不是当前玩家的原主持委托')
    if (epoch.hostingDelegation.stoppedRef || epoch.status !== 'active') break
    try {
      const command = await envelope(input.sessionId, 'hosting.stop')
      verifyTableCommandHead(command, authority)
      await stopTtrpgOpenHostingV1({ ...command, ...(authority && { assertCurrentCommit: authority.assertCurrent,
        commandId: await ttrpgOpenScopedKeyV1(f.runtime.sessionKey, 'table-hosting-stop', [input.viewerKey, epoch.epochKey, authority.submissionKey]) }), epochKey: epoch.epochKey,
        viewerKey: input.viewerKey, reason: '真人明确停止本轮自动主持，保留既有进度和请求用量' })
      break
    } catch (error) {
      const head = await readProductRuntimeStateVersion(input.sessionId)
      if (authority || head.sequence === f.state.lastSequence || attempt === 5) throw error
    }
  }
  const f = await humanTable(input), epoch = f.runtime.openRun?.coordination.epochs.find(e => e.epochKey === input.epochKey)
  if (!epoch || epoch.status === 'active' && !epoch.hostingDelegation?.stoppedRef) throw new SfProjectCopyError("/source_801b46870e5976d54eb7711d", '停止回执尚未保存，请读取进度')
  await onStopped?.()
  if (epoch.status !== 'active') return
  const runs = await readTtrpgOpenModelCallRunsV1({ ...input, calls: f.runtime.openRun!.coordination.calls })
  for (const call of f.runtime.openRun!.coordination.calls.filter(c => c.authorizationEpochKey === epoch.epochKey
    && stableProductRuntimeJsonV1(c.hostingDelegationRef) === stableProductRuntimeJsonV1(input.hostingDelegationRef)
    && (c.status === 'prepared' || c.status === 'failed' && c.terminalReason === 'cancelled-before-dispatch'))) {
    const owner = runs.find(r => r.contractHash === call.runContractHash)
    if (!owner?.id) throw new SfProjectCopyError("/source_4a27cc4db0c0fd1ce804c8a6", '停止已保存，但原未发送请求的运行回执仍需修复')
    await cancelTtrpgOpenPreparedRequestV1({ ...input, runId: owner.id, requestKey: call.requestKey, assertCurrentCommit: authority?.assertCurrent })
  }
  const current = await humanTable(input)
  const proposal = current.runtime.openRun!.operations.find(o => o.authorizationEpochKey === epoch.epochKey
    && stableProductRuntimeJsonV1(o.intentEvidence?.hostingDelegationRef) === stableProductRuntimeJsonV1(input.hostingDelegationRef)
    && ['awaiting-approval', 'executing'].includes(o.status) && !o.approvals.length && !o.businessRefs.length && !o.inheritance)
  if (proposal) await disposeTtrpgOpenIntentV1({ ...await envelope(input.sessionId, 'hosting.dispose'), viewerKey: input.viewerKey,
    assertCurrentCommit: authority?.assertCurrent,
    operationKey: proposal.operationKey, frozenPlanHash: proposal.planHash,
    commandId: await ttrpgOpenOperationCommandIdV1(current.runtime.sessionKey, proposal.operationKey, 'disposed'),
    reason: '真人停止自动主持，撤销尚未结算的本轮系统提案' })
}

/** Explicit owner-only archive read, without executing a historical candidate. */
export async function readTtrpgOpenTableHistoricalResponseV1(input: Parameters<typeof readTtrpgOpenHistoricalResponseV1>[0]) {
  return readTtrpgOpenHistoricalResponseV1(input)
}

/** Explicit host selection, kept separate from authored release revision. */
export async function readTtrpgOpenTableStageOpeningV1(input: TtrpgOpenTableInputV1) {
  const f = await humanHostTable(input), run = f.runtime.openRun;
  if (!run || run.stage.status !== 'closed') return null;
  const actorKey = f.seat.actorKey ?? f.runtime.authorization!.selectedActorKeys[0];
  return { sequence: f.state.lastSequence, worldTurn: run.worldTime.worldTurn, maximumWorldTurns: f.content.campaign.stageClosurePolicy.maximumWorldTurns,
    choices: ttrpgOpenSituationCatalogV1(f.content.campaign, run).templates
      .filter(t => ttrpgOpenSessionSituationActorAccessV1(run, t.templateKey, actorKey))
      .map(t => ({ templateKey: t.templateKey, title: t.title, continuing: run.situations.active.some(s => s.templateKey === t.templateKey) })) };
}
export async function prepareTtrpgOpenTableStageOpeningV1(input: TtrpgOpenTableInputV1 & { templateKeys: readonly string[]; commandId?: string }) {
  const f = await humanHostTable(input)
  const command = { ...await envelope(input.sessionId, 'stage-opening'), ...(input.commandId && { commandId: input.commandId }) };
  if (f.state.lastSequence !== command.baseSequence) throw new TtrpgOpenReadConflictV1(new SfForwardedCopy('/source_9edfee170d00ebf5f649eadd', '读取开局期间进度已变化'));
  const { plan } = await prepareTtrpgOpenNextStagePlanV1({ state: f.state, content: f.content, runtimeSourceHash: f.session.runtimeSourceHash,
    viewerKey: input.viewerKey, commandId: command.commandId, templateKeys: input.templateKeys });
  return { command, plan };
}
export async function confirmTtrpgOpenTableStageOpeningV1(input: TtrpgOpenTableInputV1 & {
  preview: { command: Awaited<ReturnType<typeof envelope>>; plan: TtrpgOpenNextStagePlanV1 }
}, authority?: TableHeadAuthority) {
  await humanHostTable(input);
  if (input.preview.command.sessionId !== input.sessionId || input.preview.plan.viewerKey !== input.viewerKey) throw new SfProjectCopyError("/source_31cab2afd18df1e4555fe6ea", '开局预览不属于当前桌面身份');
  verifyTableCommandHead(input.preview.command, authority);
  return openTtrpgNextStageV1({ ...input.preview.command, viewerKey: input.viewerKey,
    templateKeys: input.preview.plan.selected.map(s => s.templateKey), expectedPlanHash: input.preview.plan.planHash,
    ...(authority && { assertCurrentCommit: authority.assertCurrent }) });
}

export type TtrpgOpenTableStageProofV1 = { baseSequence: number; baseStateHash: string } & (
  { kind: 'open'; commandId: string; planHash: string } |
  { kind: 'close'; operationKey: string; frozenPlanHash: string; summaryHash: string })

export async function readTtrpgOpenTableStageReceiptV1(input: TtrpgOpenTableInputV1 & { proof: TtrpgOpenTableStageProofV1 }) {
  const f = await humanHostTable(input)
  const { proof, sessionId, viewerKey } = input
  const commandId = proof.kind === 'open' ? proof.commandId
    : await ttrpgOpenOperationCommandIdV1(f.runtime.sessionKey, proof.operationKey, 'stage.close')
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, commandId]).first()
  if (!event || event.baseSequence !== proof.baseSequence || event.baseStateHash !== proof.baseStateHash) return undefined
  const payload = JSON.parse(event.payloadJson)
  if (payload?.intent?.viewerKey !== viewerKey) return undefined
  if (proof.kind === 'open' && event.type === 'ttrpg.open.stage.opened') {
    const { plan } = parseTtrpgOpenStageOpeningReceiptV1(payload.receipt)
    const recorded = f.runtime.openRun?.stageOpenings?.find(row => row.plan.commandId === commandId)?.plan
    if (recorded?.planHash !== proof.planHash || plan.planHash !== proof.planHash || plan.plannedSourceRef.sequence !== event.sequence) return undefined
    return { kind: proof.kind, sessionId, eventSequence: event.sequence, planHash: plan.planHash, openedAtWorldTurn: plan.atWorldTurn,
      previousClosureSequence: plan.previousClosureRef.sequence, templateKeys: plan.selected.map(row => row.templateKey), checkedHumans: plan.humanChecks.length }
  }
  if (proof.kind !== 'close' || event.type !== 'ttrpg.open.stage.closed' || payload.operationKey !== proof.operationKey
    || payload.frozenPlanHash !== proof.frozenPlanHash) return undefined
  const closure = parseTtrpgOpenStageClosureV1(payload.closure)
  const recorded = f.runtime.openRun?.stageClosures?.find(row => row.cycleKey === closure.cycleKey)
  if (closure.sourceRef.sequence !== event.sequence || recorded?.sourceRef.sequence !== event.sequence
    || recorded.summary.text !== closure.summary.text || await hashProductProductionValueV2(closure.summary.text) !== proof.summaryHash) return undefined
  return { kind: proof.kind, sessionId, eventSequence: event.sequence, operationKey: proof.operationKey, frozenPlanHash: proof.frozenPlanHash,
    cycleKey: closure.cycleKey, closedAtWorldTurn: closure.atWorldTurn, summary: closure.summary.text, maximumReached: closure.maximumReached }
}

export async function readTtrpgOpenTableContinuationTargetsV1(input: TtrpgOpenTableInputV1) {
  const f = await humanHostTable(input);
  if (f.session.productReleaseId == null) return null;
  const rows = await db.productReleases.where('workId').equals(f.session.workId!).toArray();
  return rows.filter(r => r.projectId === f.session.projectId && r.worldId === f.session.worldId && r.productType === 'ttrpg' && r.id !== f.session.productReleaseId)
    .sort((a, b) => b.version - a.version || b.createdAt - a.createdAt).map(r => ({ id: r.id!, label: r.label, version: r.version, contentHash: r.contentHash }));
}
export async function readTtrpgOpenTableContinuationChoicesV1(input: TtrpgOpenTableInputV1 & { targetProductReleaseId: number }) {
  const f = await humanHostTable(input);
  const target = await verifyProductRuntimeSource({ scope: input.scope, source: { kind: 'release', productReleaseId: input.targetProductReleaseId }, ttrpgProtocol: 2 });
  const content = target.runtimePackage.ttrpg;
  if (!content || !isTtrpgRuntimeContentV2(content)) throw new SfProjectCopyError("/source_06fe5df3d470cc0107122a64", '请选择开放跑团发布');
  return { pitch: content.campaign.pitch, choices: ttrpgOpenSituationCatalogV1(content.campaign, f.runtime.openRun).templates
    .filter(t => f.seat.role === 'gm' || ttrpgOpenSessionSituationActorAccessV1(f.runtime.openRun, t.templateKey, f.seat.actorKey!))
    .map((t, index) => ({ templateKey: t.templateKey, title: f.seat.role === 'gm' ? t.title : getProjectCopy().text('/source_a98e5b34469acb70e212aab4', { p0: index + 1 }),
      selected: content.campaign.openingSituationKeys.includes(t.templateKey) })) };
}
export async function prepareTtrpgOpenTableContinuationV1(input: TtrpgOpenTableInputV1 & { targetProductReleaseId: number;
  reason: string; openingTemplateKeys: string[]; transitionKey?: string }) {
  await humanHostTable(input);
  return previewTtrpgOpenContinuationV1({ ...input, parentSessionId: input.sessionId, approvedBy: input.viewerKey, transitionKey: input.transitionKey ?? `continue.${crypto.randomUUID()}` });
}
export async function confirmTtrpgOpenTableContinuationV1(input: TtrpgOpenTableInputV1 & { preview: Awaited<ReturnType<typeof previewTtrpgOpenContinuationV1>> },
  assertCommitAuthority?: () => Promise<void>) {
  const f = await humanHostTable(input);
  if (input.preview.parentSessionId !== input.sessionId || input.preview.plan.approvedBy !== input.viewerKey) throw new SfProjectCopyError("/source_e3d65b99aea89805ad0ccab4", '续团预览不属于当前桌面身份');
  return createTtrpgOpenContinuationFromPlanV1({ scope: input.scope, preview: input.preview, title: getProjectCopy().text('/source_2dd46c4f09c88d2905417af6', { p0: String(f.session.title) }), worldGroupId: f.session.worldGroupId }, assertCommitAuthority);
}

export async function readTtrpgOpenTableContinuationReceiptV1(input: TtrpgOpenTableInputV1 & {
  planHash: string; transitionKey: string; childSessionKey: string; targetProductReleaseId: number
}) {
  const parent = await humanHostTable(input)
  const children = await db.productRuntimeSessions.where('parentSessionId').equals(input.sessionId).toArray()
  const matches = children.filter(child => {
    if (child.projectId !== parent.session.projectId || child.worldId !== parent.session.worldId || child.workId !== parent.session.workId
      || (child.worldGroupId ?? null) !== (parent.session.worldGroupId ?? null) || child.productReleaseId !== input.targetProductReleaseId) return false
    const runtime = parseTtrpgRuntimeStateV2(JSON.parse(child.initialStateJson).ttrpg)
    const continuation = runtime?.openRun?.releaseContinuation
    const plan = continuation?.plan
    return continuation?.confirmedRef === null && runtime?.sessionKey === input.childSessionKey
      && plan?.childSessionKey === input.childSessionKey && plan.parentSessionKey === parent.runtime.sessionKey
      && plan.planHash === input.planHash && plan.transitionKey === input.transitionKey && plan.approvedBy === input.viewerKey
  })
  if (matches.length !== 1 || matches[0].id === undefined) return undefined
  const child = await sourceForTable({ scope: input.scope, sessionId: matches[0].id })
  const continuation = child.runtime.openRun?.releaseContinuation
  if (!continuation || continuation.plan.planHash !== input.planHash || continuation.plan.childSessionKey !== input.childSessionKey) return undefined
  const { childSessionKey, planHash, transitionKey, worldTurn, parentSequence, parentStateHash } = continuation.plan
  return { sessionId: child.session.id!, parentSessionId: input.sessionId, productReleaseId: child.session.productReleaseId,
    worldGroupId: child.session.worldGroupId ?? null, runtimeSourceHash: child.session.runtimeSourceHash,
    childSessionKey, planHash, transitionKey, worldTurn, parentSequence, parentStateHash,
    continuationConfirmedAtCreation: false }
}
