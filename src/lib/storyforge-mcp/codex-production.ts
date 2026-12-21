import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  abandonCodexExtractionV1, adoptCodexExtractionCandidateV1, generateCodexEnrichmentCandidateV1,
  previewCodexEnrichmentContextV1, readCodexExtractionResponseV1, readCodexExtractionRunV1,
  readPendingCodexExtractionCandidateV1, readPendingCodexExtractionCandidateV2,
  readRecoverableCodexExtractionV1, readRecoverableCodexExtractionV2, resumeCodexExtractionCandidateV1,
  type BlockedCodexExtractionRunV2,
} from '../agent/run/codex-extraction-durable'
import {
  abandonCodexExtractionV2, adoptCodexExtractionCandidateV2, compileCodexExtractionReviewV2,
  generateCodexExtractionCandidateV2, readCodexExtractionStateV2, resumeCodexExtractionCandidateV2,
  saveCodexExtractionAuthorDraftV2,
} from '../agent/run/codex-extraction-v2-runtime'
import { CODEX_EXTRACTION_SKILL_V2 } from '../agent/run/codex-extraction-v2-contract'
import type { CodexRunOperationAuthorityV1 } from '../agent/run/codex-run-operation'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import type { ExtractedCodexEntry } from '../ai/adapters/structured-extract-adapter'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { readCodexExtractionBaselineV1 } from '../codex/extraction'
import { db } from '../db/schema'
import { codexCategoryFormatIssueV1 } from '../types/codex'
import type { CodexRunOperationReceiptV1 } from '../types/codex'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertCodexProduct, codexCategoryRevision, codexPath, readMcpCodexGroup } from './codex'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import type { McpReceipt, McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_codex_production_start']
type Read = McpToolArguments['storyforge_codex_production_read']
type Control = McpToolArguments['storyforge_codex_production_control']
type Operation = Pick<McpReceipt, 'id' | 'expiresAt' | 'scopeKey'>
type StatusTarget = McpToolArguments['storyforge_codex_production_status']['target']
type Target = Exclude<StatusTarget, { runId: number }>
type Model = Awaited<ReturnType<typeof captureMcpModel>>
type RecoverySource = 'saved-response' | 'provider-receipt' | 'original-model'
type Run = { version: 2; native: Awaited<ReturnType<typeof readCodexExtractionStateV2>> }
  | { version: 1; native: Awaited<ReturnType<typeof readCodexExtractionRunV1>> }

const activeExecutions = new Map<number, AbortController>()

function executionSignal(auth: McpAuthorization) {
  const controller = new AbortController()
  let currentRunId: number | undefined
  return {
    signal: AbortSignal.any([auth.signal, controller.signal]),
    bind(runId: number) {
      if (currentRunId !== undefined || activeExecutions.has(runId)) throw conflict(new ProjectCopyText('/source_226e7efb64f484c80ec0ef4b', 'The original native run is already executing.'))
      currentRunId = runId
      activeExecutions.set(runId, controller)
    },
    release() {
      if (currentRunId !== undefined && activeExecutions.get(currentRunId) === controller) activeExecutions.delete(currentRunId)
    },
  }
}

function codexAuthorAuthority(owner: Owner, auth: McpAuthorization, operation: Operation): CodexRunOperationAuthorityV1 {
  const guarded = new WeakSet<Transaction>()
  const receipts = db.codexRunOperationReceipts
  return {
    async assertCommitAuthority(transaction) {
      if (transaction && !guarded.has(transaction)) {
        guardMcpTransaction(auth, transaction)
        guarded.add(transaction)
      }
      await assertWorkspaceCommitAuthority(auth, transaction)
    },
    operationReceipt: {
      tables: [receipts],
      async record(transaction, snapshot, eventSequence, effect) {
        if (operation.scopeKey !== auth.scopeKey || operation.expiresAt <= Date.now() || snapshot.run.workId !== owner.scope.workId) {
          throw mcpUnavailable()
        }
        const table = transaction.table<CodexRunOperationReceiptV1, string>(receipts.name)
        await table.where('expiresAt').belowOrEqual(Date.now()).delete()
        await table.add({ ...owner.scope, operationId: operation.id, scopeKey: auth.scopeKey,
          runId: snapshot.run.id, lastSequence: snapshot.projection.lastSequence, eventSequence, effect, expiresAt: operation.expiresAt })
      },
    },
  }
}

export interface CodexProductionReview {
  action: 'start' | 'resume' | 'revise' | 'adopt' | 'reject' | 'end' | 'disclose'
  mode: Target['mode']
  runId?: number
  categoryId: number
  category?: string
  worldGroup?: string
  text?: string
  sourceHash?: string
  context?: { hash: string; sources: readonly string[]; requestCount: number }
  modelCategory?: 'codex.extract' | 'codex.enrich'
  recoverySource?: RecoverySource
  disclosure?: { kind: Read['part']['kind']; hash?: string }
  rows?: Array<ExtractedCodexEntry & { index: number }>
  supplementTags?: boolean
}

const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)
const invalid = (message: string | ProjectCopyFragment) => new McpActionError('invalid_input', message)
const modelCategory = (mode: Target['mode']) => mode === 'extract' ? 'codex.extract' : 'codex.enrich'

function targetOf(run: Run) {
  if (run.version === 2) {
    const { categoryId, worldGroupId } = run.native.materials.root
    return { categoryId, worldGroupId, mode: 'extract' as const }
  }
  const { categoryId, worldGroupId, operation } = run.native.plan.request
  return { categoryId, worldGroupId, mode: operation }
}

async function readRun(owner: Owner, runId: number, expectedLastSequence?: number): Promise<Run> {
  assertCodexProduct(owner)
  const root = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const run: Run = root.contract.executionBindings?.some(binding => binding.skillId === CODEX_EXTRACTION_SKILL_V2)
    ? { version: 2, native: await readCodexExtractionStateV2({ scope: owner.scope, runId }).catch(() => { throw mcpUnavailable() }) }
    : { version: 1, native: await readCodexExtractionRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() }) }
  if (expectedLastSequence !== undefined && run.native.snapshot.projection.lastSequence !== expectedLastSequence) {
    throw conflict(new ProjectCopyText('/source_704355270f8afa7513101da5', 'Read the current native Codex run sequence before requesting the action.'))
  }
  return run
}

function describe(run: Run) {
  const { snapshot, candidate, intent } = run.native
  const target = targetOf(run)
  const originalResponses = run.version === 1 ? run.native.responses : run.native.responses.map(({ ref, body }) => ({
    responseHash: ref.contentHash, byteLength: ref.byteLength, originalTextHash: body.rawTextHash, completion: body.response.completion,
  }))
  let recovery: 'frozen-adoption' | 'original-checkpoint' | 'blocked' | null = null
  let recoverySource: RecoverySource | null = null
  if (intent && snapshot.projection.state !== 'completed') recovery = 'frozen-adoption'
  if (!candidate && ['planned', 'running', 'paused'].includes(snapshot.projection.state)) {
    if (run.version === 1 && run.native.safeToResume && run.native.progress) {
      recoverySource = run.native.progress.nextCallIndex === run.native.plan.chunks.length ? 'saved-response' : 'original-model'
    } else if (run.version === 2 && snapshot.projection.state !== 'paused') {
      recoverySource = recoverableCodexFrames(run.native)
    }
    recovery = recoverySource ? 'original-checkpoint' : 'blocked'
  }
  return { ...target, runId: snapshot.run.id, nativeVersion: run.version, runState: snapshot.projection.state,
    lastSequence: snapshot.projection.lastSequence, candidateHash: candidate?.candidateHash ?? null,
    candidateCount: candidate?.entries.length ?? 0, draftHash: run.version === 2 ? run.native.draft?.draftHash ?? null : null,
    selectedIndexes: run.version === 2 ? run.native.intent?.review.selectedIndexes ?? null : run.native.intent?.selectedIndexes ?? null,
    originalResponses, recovery, recoverySource, receiptHash: snapshot.projection.terminalReceiptHash ?? null }
}

function recoverableCodexFrames(run: Extract<Run, { version: 2 }>['native']): RecoverySource | null {
  const { calls, results, responses, materials, plan, snapshot } = run
  let source: RecoverySource = 'saved-response'
  for (const frame of plan.frames) {
    if (results.some(({ body }) => body.frameHash === frame.frameHash)) continue
    const call = calls.find(({ body }) => body.frameHash === frame.frameHash)?.body
    if (!call) {
      if (!materials.root.productionPolicy) return null
      source = 'original-model'
      continue
    }
    if (!snapshot.events.some(event => event.type === 'model.requested' && event.payload.bindingHash === call.callId
      && event.generation === call.generation && event.contractHash === call.contractHash)) return null
    const response = responses.find(({ body }) => body.callId === call.callId)?.body.response
    if (response?.completion === 'complete') continue
    if (response?.completion === 'incomplete' && materials.root.productionPolicy) source = 'original-model'
    else if (!response && call.nativeRequest) {
      if (source === 'saved-response') source = 'provider-receipt'
    } else return null
  }
  return source
}

async function readTarget(owner: Owner, target: Target) {
  const group = await readMcpCodexGroup(owner, target.worldGroupId ?? null)
  const category = await db.codexCategories.get(target.categoryId)
  if (!category || !await assertRecordInScope(owner.scope, 'codexCategories', category, { owner: 'world' })) throw mcpUnavailable()
  return { group, category, revision: await codexCategoryRevision({ ...category, id: target.categoryId }) }
}

async function activeRun(owner: Owner, target: Target) {
  const filter = { scope: owner.scope, categoryId: target.categoryId, worldGroupId: target.worldGroupId ?? null }
  let blocked: BlockedCodexExtractionRunV2 | undefined
  if (target.mode === 'extract') {
    const onBlockedRun = (entry: BlockedCodexExtractionRunV2) => { blocked ??= entry }
    const current = await readPendingCodexExtractionCandidateV2(filter, { onBlockedRun })
      ?? await readRecoverableCodexExtractionV2(filter, { onBlockedRun })
    if (current) return { run: describe({ version: 2, native: current }) }
    if (blocked) return { blocked }
  }
  const legacy = await readPendingCodexExtractionCandidateV1({ ...filter, operation: target.mode })
    ?? await readRecoverableCodexExtractionV1({ ...filter, operation: target.mode })
  if (!legacy) return {}
  const runId = legacy.snapshot.run.id
  const run = await readRun(owner, runId).catch(() => null)
  return run ? { run: describe(run) } : { blocked: { runId, reason: 'unverified-run-or-target' } }
}

export async function getMcpCodexProduction(owner: Owner, target: StatusTarget) {
  if ('runId' in target) return describe(await readRun(owner, target.runId))
  const { group, category, revision } = await readTarget(owner, target)
  return { categoryId: target.categoryId, categoryRevision: revision, category: category.name,
    worldGroupId: group.worldGroupId, path: codexPath(owner, { ...category, id: target.categoryId }), mode: target.mode,
    ...await activeRun(owner, target) }
}

const enrichmentRequest = (input: Start) => ({ categoryId: input.categoryId, worldGroupId: input.worldGroupId ?? null,
  authorRequest: input.text, supplementTags: input.supplementTags === true })

export async function previewMcpCodexProductionStart(owner: Owner, input: Start): Promise<CodexProductionReview> {
  const { group, category, revision } = await readTarget(owner, input)
  if (input.categoryRevision !== revision || codexCategoryFormatIssueV1(category) || category.builtInKey === 'humSociety') {
    throw conflict(new ProjectCopyText('/source_6277166007e5814da474c0ac', 'Select a current Codex category that supports generation.'))
  }
  const active = await activeRun(owner, input)
  if (active.run || active.blocked) throw conflict(new ProjectCopyText('/source_9928666c13e73112d356b50c', 'Resolve the original run for this category before starting another.'))
  const categoryForModel = modelCategory(input.mode)
  if (!isAIConfigReady(resolveRequestConfig(useAIConfigStore.getState().config, { category: categoryForModel }).config)) {
    throw conflict(new ProjectCopyText('/source_256ed1b4ff2630e14ca47bf7', 'Set a model for this Codex task in StoryForge.'))
  }
  const baseline = await readCodexExtractionBaselineV1({ scope: owner.scope, categoryId: input.categoryId, worldGroupId: group.worldGroupId })
  return { action: 'start', mode: input.mode, categoryId: input.categoryId, category: category.name,
    worldGroup: group.groupName ?? undefined, text: input.text, supplementTags: input.supplementTags === true,
    sourceHash: await hashCanonicalValue(baseline), modelCategory: categoryForModel,
    ...(input.mode === 'enrich' ? { context: await previewCodexEnrichmentContextV1(owner.scope, enrichmentRequest(input)) } : {}) }
}

export async function startMcpCodexProduction(owner: Owner, auth: McpAuthorization, input: Start,
  review: CodexProductionReview, model: Model | undefined, operation: Operation,
  onRunPrepared: (runId: number) => Promise<void>): Promise<McpResult> {
  const assertDispatchAuthority = async () => {
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(model)
    const { group, revision } = await readTarget(owner, input)
    const baseline = await readCodexExtractionBaselineV1({ scope: owner.scope, categoryId: input.categoryId, worldGroupId: group.worldGroupId })
    if (input.categoryRevision !== revision || review.sourceHash !== await hashCanonicalValue(baseline)) {
      throw conflict(new ProjectCopyText('/source_cb7b15bef976d90f80d75451', 'The original category or existing entries changed. Request a new confirmation.'))
    }
  }
  await assertDispatchAuthority()
  const live = executionSignal(auth)
  const bindRun = async (runId: number) => {
    live.bind(runId)
    await onRunPrepared(runId)
  }
  const parameters = { scope: owner.scope, aiConfig: useAIConfigStore.getState().config, signal: live.signal,
    assertDispatchAuthority, ...codexAuthorAuthority(owner, auth, operation) }
  try {
    const created = input.mode === 'extract' ? await generateCodexExtractionCandidateV2({ ...parameters, onRunPrepared: bindRun,
      request: { categoryId: input.categoryId, worldGroupId: input.worldGroupId ?? null,
        sourceText: input.text, supplementTags: input.supplementTags === true } })
      : await generateCodexEnrichmentCandidateV1({ ...parameters, request: enrichmentRequest(input),
        expectedContextHash: review.context?.hash, onDurableBoundary: async (boundary, snapshot) => {
          if (boundary === 'plan.checkpoint') await bindRun(snapshot.run.id)
        } })
    return readCodexOperationResult(owner, operation, created.snapshot.run.id)
  } finally {
    live.release()
  }
}

export async function readMcpCodexProductionPart(owner: Owner, input: Read) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  const part = input.part
  const { candidate } = run.native
  const review: CodexProductionReview = { ...targetOf(run), action: 'disclose', runId: input.runId, disclosure: { kind: part.kind } }
  const name = `storyforge-codex-${input.runId}-${part.kind}`
  if (part.kind === 'candidate') {
    if (!candidate || candidate.candidateHash !== part.candidateHash) throw conflict(new ProjectCopyText('/source_6d36ea3f213867c8c4274ea0', 'Read the exact native candidate identity.'))
    review.disclosure = { kind: part.kind, hash: part.candidateHash }
    review.rows = candidate.entries.map((entry, index) => ({ ...entry, index }))
    // V1 stores its source and request material inside the plan. Disclose only
    // the selected candidate here. Source text has its own author approval.
    const content = run.version === 2 ? JSON.stringify(candidate) : JSON.stringify({
      version: 1, candidateHash: candidate.candidateHash, entries: candidate.entries,
    })
    return { review, content, type: 'application/json', name: name + '.json' }
  }
  if (part.kind === 'draft') {
    const draft = run.version === 2 ? run.native.draft : null
    if (!draft || draft.draftHash !== part.draftHash) throw conflict(new ProjectCopyText('/source_cac413cfd31dfe06b878fecb', 'Read the exact native author draft identity.'))
    review.disclosure = { kind: part.kind, hash: part.draftHash }
    review.rows = draft.entries.map((entry, index) => ({ ...entry, index }))
    return { review, content: JSON.stringify(draft), type: 'application/json', name: name + '.json' }
  }
  if (part.kind === 'source') {
    const content = run.version === 2 ? run.native.materials.source.rawText : run.native.plan.request.operation === 'extract'
      ? run.native.plan.request.sourceText : run.native.plan.request.authorRequest
    return { review: { ...review, text: content }, content, type: 'text/plain;charset=utf-8', name: name + '.txt' }
  }
  const responseHash = part.responseHash
  review.disclosure = { kind: part.kind, hash: responseHash }
  if (run.version === 2) {
    const response = run.native.responses.find(({ ref }) => ref.contentHash === responseHash)
    if (!response) throw mcpUnavailable()
    return { review, content: response.body.response.text, type: 'text/plain;charset=utf-8', name: name + '.txt' }
  }
  const response = await readCodexExtractionResponseV1(owner.scope, input.runId, responseHash).catch(() => { throw mcpUnavailable() })
  if (response.snapshot.projection.lastSequence !== input.expectedLastSequence) throw conflict(new ProjectCopyText('/source_fa3f88a76097ed6e0837bec4', 'The response run advanced during disclosure.'))
  return { review, content: response.raw, type: 'text/plain;charset=utf-8', name: name + '.txt' }
}

async function inspectControl(owner: Owner, input: Control) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  const target = targetOf(run), { snapshot, candidate, intent } = run.native, change = input.change
  const review: CodexProductionReview = { ...target, action: change.kind, runId: input.runId }
  const state = snapshot.projection.state
  let edited: ExtractedCodexEntry[] | undefined
  if (change.kind === 'resume') {
    if (activeExecutions.has(input.runId)) throw conflict(new ProjectCopyText('/source_d93ef20ad827a76ba7931241', 'The original native run is still executing.'))
    const { recovery, recoverySource } = describe(run)
    if (recovery === 'original-checkpoint' && recoverySource) {
      review.recoverySource = recoverySource
      if (recoverySource === 'original-model') review.modelCategory = modelCategory(target.mode)
    }
    else if (recovery === 'frozen-adoption' && candidate) {
      const indexes = run.version === 2 ? run.native.intent?.review.selectedIndexes : run.native.intent?.selectedIndexes
      const entries = run.version === 2 ? run.native.draft?.entries ?? candidate.entries : candidate.entries
      review.rows = indexes?.map(index => ({ ...entries[index], index }))
    } else throw conflict(new ProjectCopyText('/source_f1fe4d27bec1fbfe7a25c9d9', 'The original checkpoint cannot safely resume.'))
  } else if (change.kind === 'end') {
    if (candidate || intent || !['planned', 'running', 'paused'].includes(state)) throw conflict(new ProjectCopyText('/source_ff048cd6e31faad8900e9c45', 'Select an unfinished native Codex run.'))
  } else {
    if (!candidate || candidate.candidateHash !== change.candidateHash || state !== 'awaiting_confirmation' || intent) {
      throw conflict(new ProjectCopyText('/source_d1857be964484d0e5faf64aa', 'Read the current unconfirmed native Codex candidate.'))
    }
    const draft = run.version === 2 ? run.native.draft : null
    const entries = draft?.entries ?? candidate.entries
    if (change.kind === 'reject') review.rows = entries.map((entry, index) => ({ ...entry, index }))
    else {
      if (change.draftHash !== draft?.draftHash) throw conflict(new ProjectCopyText('/source_255ab44bf0f8ff79eecff1fd', 'Read the current author draft identity.'))
      const indexes = change.selectedIndexes
      if ((entries.length && !indexes.length) || new Set(indexes).size !== indexes.length || indexes.some(index => !entries[index])) {
        throw invalid(new ProjectCopyText('/source_ef066ace50d1ff4fa8867e16', 'Choose distinct indices of the original candidate.'))
      }
      if (change.kind === 'revise') {
        if (run.version !== 2) throw invalid(new ProjectCopyText('/source_e56f0e1c637723bc74396ad7', 'Only the native extraction workflow has an author draft.'))
        const changes = new Map(change.edits.map(edit => [edit.index, edit.fields]))
        if (changes.size !== change.edits.length || [...changes.keys()].some(index => !entries[index])) {
          throw invalid(new ProjectCopyText('/source_b3515fcf0dbbff9d37c7fff5', 'Edit distinct entries from the original candidate.'))
        }
        edited = entries.map((entry, index) => ({ ...entry, ...changes.get(index) }))
      }
      if (run.version === 2 && run.native.candidate && run.native.candidateRef) {
        const { materials } = run.native
        const compiled = await compileCodexExtractionReviewV2({ root: materials.root, candidate: run.native.candidate,
          candidateRef: run.native.candidateRef, entries: edited ?? entries, selectedIndexes: indexes,
          sourceText: materials.source.rawText, baseline: materials.baselineState })
          .catch(() => { throw invalid(new ProjectCopyText('/source_1583caa90f2057604052669c', 'The proposed draft or selection fails the original category and source checks.')) })
        if (change.kind === 'revise' && draft?.draftHash === compiled.draft.draftHash) throw conflict(new ProjectCopyText('/source_6ebc4e30f7c4c21392c954ed', 'The native author draft already matches these edits.'))
        if (edited) edited = compiled.draft.entries
      }
      review.rows = (edited ?? entries).flatMap((entry, index) => indexes.includes(index)
        || (change.kind === 'revise' && change.edits.some(edit => edit.index === index)) ? [{ ...entry, index }] : [])
    }
  }
  return { run, review, edited }
}

export async function previewMcpCodexProductionControl(owner: Owner, input: Control) {
  return (await inspectControl(owner, input)).review
}

export async function controlMcpCodexProduction(owner: Owner, auth: McpAuthorization, input: Control, operation: Operation, model?: Model): Promise<McpResult> {
  const { run, review, edited } = await inspectControl(owner, input)
  const parameters = { scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    ...codexAuthorAuthority(owner, auth, operation) }
  const change = input.change
  const readResult = () => readCodexOperationResult(owner, operation, input.runId)
  if (change.kind === 'end' || change.kind === 'reject') {
    if (run.version === 2) await abandonCodexExtractionV2({ ...parameters, draftHash: run.native.draft?.draftHash })
    else await abandonCodexExtractionV1(parameters)
    activeExecutions.get(input.runId)?.abort()
    return readResult()
  }
  if (change.kind === 'revise' && edited) {
    await saveCodexExtractionAuthorDraftV2({ ...parameters, entries: edited, selectedIndexes: change.selectedIndexes })
    return readResult()
  }
  const frozen = review.modelCategory ? null : run.version === 2
    ? run.native.intent?.review.selectedIndexes : run.native.intent?.selectedIndexes
  const selectedIndexes = change.kind === 'adopt' ? change.selectedIndexes : frozen
  if (selectedIndexes) {
    if (run.version === 2) await adoptCodexExtractionCandidateV2({ ...parameters, selectedIndexes })
    else await adoptCodexExtractionCandidateV1({ ...parameters, selectedIndexes: [...selectedIndexes] })
    return readResult()
  }
  if (change.kind !== 'resume' || !review.recoverySource) throw conflict(new ProjectCopyText('/source_275df856ea2f4c7c75f784b6', 'Read the original recovery boundary.'))
  const assertDispatchAuthority = async () => {
    await readAuthorizedWorkspace(auth)
    if (review.modelCategory) await assertMcpModelUnchanged(model)
  }
  await assertDispatchAuthority()
  const live = executionSignal(auth)
  live.bind(input.runId)
  const aiConfig = review.modelCategory ? useAIConfigStore.getState().config : undefined
  const resume = { ...parameters, aiConfig, signal: live.signal, assertDispatchAuthority }
  try {
    if (run.version === 2) await resumeCodexExtractionCandidateV2(resume)
    else await resumeCodexExtractionCandidateV1(resume)
    return readResult()
  } finally {
    live.release()
  }
}

function verifiedOperationResult(run: Run, receipt: CodexRunOperationReceiptV1): McpResult | undefined {
  const snapshot = run.native.snapshot
  const summary = describe(run)
  const event = snapshot.events.find(event => event.sequence === receipt.eventSequence)
  if (!event || snapshot.projection.lastSequence < receipt.lastSequence || receipt.eventSequence > receipt.lastSequence) return
  const effect = receipt.effect
  if (effect.candidateHash && effect.candidateHash !== summary.candidateHash) return
  let lastSequence = receipt.lastSequence
  if (effect.kind === 'candidate') {
    if (event.type !== 'candidate.persisted' || event.payload.candidateHash !== effect.candidateHash) return
    // The following native candidate checkpoint may be sealed just after the
    // candidate event. It is safe to use its prefix for the author's next call.
    if (snapshot.events.some(next => next.sequence === lastSequence + 1 && next.type === 'checkpoint.created')) lastSequence++
  } else if (effect.kind === 'draft') {
    if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'tool-result' || event.payload.contentHash !== effect.draftHash) return
  } else if (effect.kind === 'cancelled') {
    if (event.type !== 'run.cancelled') return
  } else if (event.type !== 'verification.accepted' || event.payload.receiptHash !== effect.receiptHash
    || !snapshot.events.some(commit => commit.sequence < event.sequence && commit.type === 'adoption.committed'
      && commit.payload.adoptionHash === effect.adoptionHash && commit.payload.candidateHash === effect.candidateHash)) return
  const responseHashes = new Set(snapshot.events.flatMap(row => row.sequence <= lastSequence && row.type === 'evidence.artifact.recorded'
    && row.payload.artifactKind === 'raw-response' ? [row.payload.contentHash] : []))
  const result = { ...summary, lastSequence, draftHash: effect.kind === 'candidate' ? null : effect.draftHash,
    runState: effect.kind === 'cancelled' ? 'cancelled' : effect.kind === 'adopted' ? 'completed' : 'awaiting_confirmation',
    originalResponses: summary.originalResponses.filter(response => responseHashes.has(response.responseHash)),
    selectedIndexes: effect.kind === 'adopted' ? summary.selectedIndexes : null, recovery: null, recoverySource: null,
    receiptHash: effect.kind === 'adopted' ? effect.receiptHash : null }
  if (effect.kind === 'adopted') return { state: 'committed', result: { ...result, written: effect.written } }
  return { state: effect.kind === 'cancelled' ? 'cancelled' : 'candidate_ready', result }
}

async function readCodexOperationResult(owner: Owner, operation: Operation, runId: number): Promise<McpResult> {
  const result = await recoverMcpCodexProduction(owner, operation, runId, false)
  if (!result) throw new ProjectCopyError('/source_6e23a704f4a2bd7098fd38b5', 'The native Codex operation receipt is not verifiable.')
  return result
}

export async function recoverMcpCodexProduction(owner: Owner, operation: Operation, runId: number, isStart: boolean): Promise<McpResult | undefined> {
  const run = await readRun(owner, runId).catch(() => undefined)
  if (!run) return undefined
  const receipt = await db.codexRunOperationReceipts.get(operation.id)
  if (receipt) {
    if (receipt.scopeKey !== operation.scopeKey || receipt.runId !== runId || receipt.expiresAt <= Date.now()
      || receipt.projectId !== owner.scope.projectId || receipt.worldId !== owner.scope.worldId || receipt.workId !== owner.scope.workId) return
    return verifiedOperationResult(run, receipt)
  }
  const result = describe(run)
  if (isStart && result.runState === 'failed') return { state: 'failed', result }
  if (isStart && result.runState === 'cancelled') return { state: 'cancelled', result }
  return { state: 'needs_verification', result }
}
