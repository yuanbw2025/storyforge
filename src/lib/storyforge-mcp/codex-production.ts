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
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import type { ExtractedCodexEntry } from '../ai/adapters/structured-extract-adapter'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { readCodexExtractionBaselineV1 } from '../codex/extraction'
import { db } from '../db/schema'
import { codexCategoryFormatIssueV1 } from '../types/codex'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertCodexProduct, codexCategoryRevision, codexPath, readMcpCodexGroup } from './codex'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_codex_production_start']
type Read = McpToolArguments['storyforge_codex_production_read']
type Control = McpToolArguments['storyforge_codex_production_control']
type Selector = Pick<Control, 'runId' | 'expectedLastSequence'>
type StatusTarget = McpToolArguments['storyforge_codex_production_status']['target']
type Target = Exclude<StatusTarget, { runId: number }>
type Model = Awaited<ReturnType<typeof captureMcpModel>>
type Run = { version: 2; native: Awaited<ReturnType<typeof readCodexExtractionStateV2>> }
  | { version: 1; native: Awaited<ReturnType<typeof readCodexExtractionRunV1>> }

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
  disclosure?: { kind: Read['part']['kind']; hash?: string }
  rows?: Array<ExtractedCodexEntry & { index: number }>
  supplementTags?: boolean
}

const conflict = (message: string) => new McpActionError('conflict', message)
const invalid = (message: string) => new McpActionError('invalid_input', message)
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
    throw conflict('Read the current native Codex run sequence before requesting the action.')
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
  if (intent && snapshot.projection.state !== 'completed') recovery = 'frozen-adoption'
  if (!candidate && ['planned', 'running', 'paused'].includes(snapshot.projection.state)) {
    if (run.version === 1) recovery = run.native.safeToResume ? 'original-checkpoint' : 'blocked'
    else {
      const { calls, results, responses, materials } = run.native
      const unresolved = calls.some(({ body: call }) => !results.some(({ body }) => body.frameHash === call.frameHash)
        && !call.nativeRequest && !responses.some(({ body }) => body.callId === call.callId && (body.response.completion === 'complete'
          || (body.response.completion === 'incomplete' && materials.root.productionPolicy))))
      recovery = unresolved || snapshot.projection.state === 'paused' ? 'blocked' : 'original-checkpoint'
    }
  }
  return { ...target, runId: snapshot.run.id, nativeVersion: run.version, runState: snapshot.projection.state,
    lastSequence: snapshot.projection.lastSequence, candidateHash: candidate?.candidateHash ?? null,
    candidateCount: candidate?.entries.length ?? 0, draftHash: run.version === 2 ? run.native.draft?.draftHash ?? null : null,
    selectedIndexes: run.version === 2 ? run.native.intent?.review.selectedIndexes ?? null : run.native.intent?.selectedIndexes ?? null,
    originalResponses, recovery, receiptHash: snapshot.projection.terminalReceiptHash ?? null }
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
    throw conflict('Select a current Codex category that supports generation.')
  }
  const active = await activeRun(owner, input)
  if (active.run || active.blocked) throw conflict('Resolve the original run for this category before starting another.')
  const categoryForModel = modelCategory(input.mode)
  if (!isAIConfigReady(resolveRequestConfig(useAIConfigStore.getState().config, { category: categoryForModel }).config)) {
    throw conflict('Set a model for this Codex task in StoryForge.')
  }
  const baseline = await readCodexExtractionBaselineV1({ scope: owner.scope, categoryId: input.categoryId, worldGroupId: group.worldGroupId })
  return { action: 'start', mode: input.mode, categoryId: input.categoryId, category: category.name,
    worldGroup: group.groupName ?? undefined, text: input.text, supplementTags: input.supplementTags === true,
    sourceHash: await hashCanonicalValue(baseline), modelCategory: categoryForModel,
    ...(input.mode === 'enrich' ? { context: await previewCodexEnrichmentContextV1(owner.scope, enrichmentRequest(input)) } : {}) }
}

export async function startMcpCodexProduction(owner: Owner, auth: McpAuthorization, input: Start,
  review: CodexProductionReview, model: Model | undefined, onRunPrepared: (runId: number) => Promise<void>): Promise<McpResult> {
  const assertDispatchAuthority = async () => {
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(model)
    const { group, revision } = await readTarget(owner, input)
    const baseline = await readCodexExtractionBaselineV1({ scope: owner.scope, categoryId: input.categoryId, worldGroupId: group.worldGroupId })
    if (input.categoryRevision !== revision || review.sourceHash !== await hashCanonicalValue(baseline)) {
      throw conflict('The original category or existing entries changed. Request a new confirmation.')
    }
  }
  await assertDispatchAuthority()
  const parameters = { scope: owner.scope, aiConfig: useAIConfigStore.getState().config, signal: auth.signal, assertDispatchAuthority }
  const created = input.mode === 'extract' ? await generateCodexExtractionCandidateV2({ ...parameters, onRunPrepared,
    request: { categoryId: input.categoryId, worldGroupId: input.worldGroupId ?? null,
      sourceText: input.text, supplementTags: input.supplementTags === true } })
    : await generateCodexEnrichmentCandidateV1({ ...parameters, request: enrichmentRequest(input),
      expectedContextHash: review.context?.hash, onDurableBoundary: async (boundary, snapshot) => {
        if (boundary === 'plan.checkpoint') await onRunPrepared(snapshot.run.id)
      } })
  return { state: 'candidate_ready', result: describe(await readRun(owner, created.snapshot.run.id)) }
}

export async function readMcpCodexProductionPart(owner: Owner, input: Read) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  const part = input.part
  const { candidate } = run.native
  const review: CodexProductionReview = { ...targetOf(run), action: 'disclose', runId: input.runId, disclosure: { kind: part.kind } }
  const name = `storyforge-codex-${input.runId}-${part.kind}`
  if (part.kind === 'candidate') {
    if (!candidate || candidate.candidateHash !== part.candidateHash) throw conflict('Read the exact native candidate identity.')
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
    if (!draft || draft.draftHash !== part.draftHash) throw conflict('Read the exact native author draft identity.')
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
  if (response.snapshot.projection.lastSequence !== input.expectedLastSequence) throw conflict('The response run advanced during disclosure.')
  return { review, content: response.raw, type: 'text/plain;charset=utf-8', name: name + '.txt' }
}

async function inspectControl(owner: Owner, input: Control) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  const target = targetOf(run), { snapshot, candidate, intent } = run.native, change = input.change
  const review: CodexProductionReview = { ...target, action: change.kind, runId: input.runId }
  const state = snapshot.projection.state
  let edited: ExtractedCodexEntry[] | undefined
  if (change.kind === 'resume') {
    const recovery = describe(run).recovery
    if (recovery === 'original-checkpoint') review.modelCategory = modelCategory(target.mode)
    else if (recovery === 'frozen-adoption' && candidate) {
      const indexes = run.version === 2 ? run.native.intent?.review.selectedIndexes : run.native.intent?.selectedIndexes
      const entries = run.version === 2 ? run.native.draft?.entries ?? candidate.entries : candidate.entries
      review.rows = indexes?.map(index => ({ ...entries[index], index }))
    } else throw conflict('The original checkpoint cannot safely resume.')
  } else if (change.kind === 'end') {
    if (candidate || intent || !['planned', 'running', 'paused'].includes(state)) throw conflict('Select an unfinished native Codex run.')
  } else {
    if (!candidate || candidate.candidateHash !== change.candidateHash || state !== 'awaiting_confirmation' || intent) {
      throw conflict('Read the current unconfirmed native Codex candidate.')
    }
    const draft = run.version === 2 ? run.native.draft : null
    const entries = draft?.entries ?? candidate.entries
    if (change.kind === 'reject') review.rows = entries.map((entry, index) => ({ ...entry, index }))
    else {
      if (change.draftHash !== draft?.draftHash) throw conflict('Read the current author draft identity.')
      const indexes = change.selectedIndexes
      if ((entries.length && !indexes.length) || new Set(indexes).size !== indexes.length || indexes.some(index => !entries[index])) {
        throw invalid('Choose distinct indices of the original candidate.')
      }
      if (change.kind === 'revise') {
        if (run.version !== 2) throw invalid('Only the native extraction workflow has an author draft.')
        const changes = new Map(change.edits.map(edit => [edit.index, edit.fields]))
        if (changes.size !== change.edits.length || [...changes.keys()].some(index => !entries[index])) {
          throw invalid('Edit distinct entries from the original candidate.')
        }
        edited = entries.map((entry, index) => ({ ...entry, ...changes.get(index) }))
      }
      if (run.version === 2 && run.native.candidate && run.native.candidateRef) {
        const { materials } = run.native
        const compiled = await compileCodexExtractionReviewV2({ root: materials.root, candidate: run.native.candidate,
          candidateRef: run.native.candidateRef, entries: edited ?? entries, selectedIndexes: indexes,
          sourceText: materials.source.rawText, baseline: materials.baselineState })
          .catch(() => { throw invalid('The proposed draft or selection fails the original category and source checks.') })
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

export async function controlMcpCodexProduction(owner: Owner, auth: McpAuthorization, input: Control, model?: Model): Promise<McpResult> {
  const { run, review, edited } = await inspectControl(owner, input)
  const guarded = new WeakSet<Transaction>()
  const assertCommitAuthority = async (transaction?: Transaction) => {
    if (transaction && !guarded.has(transaction)) {
      guardMcpTransaction(auth, transaction)
      guarded.add(transaction)
    }
    await assertWorkspaceCommitAuthority(auth, transaction)
  }
  const parameters = { scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence, assertCommitAuthority }
  const change = input.change
  const reread = async () => describe(await readRun(owner, input.runId))
  if (change.kind === 'end' || change.kind === 'reject') {
    if (run.version === 2) await abandonCodexExtractionV2(parameters)
    else await abandonCodexExtractionV1(parameters)
    return { state: 'cancelled', result: await reread() }
  }
  if (change.kind === 'revise' && edited) {
    await saveCodexExtractionAuthorDraftV2({ ...parameters, entries: edited, selectedIndexes: change.selectedIndexes })
    return { state: 'candidate_ready', result: await reread() }
  }
  const frozen = review.modelCategory ? null : run.version === 2
    ? run.native.intent?.review.selectedIndexes : run.native.intent?.selectedIndexes
  const selectedIndexes = change.kind === 'adopt' ? change.selectedIndexes : frozen
  if (selectedIndexes) {
    const adopted = run.version === 2 ? await adoptCodexExtractionCandidateV2({ ...parameters, selectedIndexes })
      : await adoptCodexExtractionCandidateV1({ ...parameters, selectedIndexes: [...selectedIndexes] })
    return { state: 'committed', result: { ...await reread(), written: adopted.written, receiptHash: adopted.receiptHash } }
  }
  if (change.kind !== 'resume' || !review.modelCategory) throw conflict('Read the original recovery boundary.')
  const assertDispatchAuthority = async () => {
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(model)
  }
  await assertDispatchAuthority()
  const resume = { scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    aiConfig: useAIConfigStore.getState().config, signal: auth.signal, assertDispatchAuthority }
  if (run.version === 2) await resumeCodexExtractionCandidateV2(resume)
  else await resumeCodexExtractionCandidateV1(resume)
  return { state: 'candidate_ready', result: await reread() }
}

export async function recoverMcpCodexProduction(owner: Owner, selection: Pick<Selector, 'runId'>): Promise<McpResult | undefined> {
  const run = await readRun(owner, selection.runId).catch(() => undefined)
  if (!run) return undefined
  const result = describe(run)
  if (result.runState === 'failed') return { state: 'failed', result }
  if (result.runState === 'cancelled') return { state: 'cancelled', result }
  if (result.runState === 'awaiting_confirmation' && result.candidateHash) return { state: 'candidate_ready', result }
  return { state: 'needs_verification', result }
}
