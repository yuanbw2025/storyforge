import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  abandonLocationExtractionV1, adoptLocationExtractionCandidateV1, generateLocationExtractionCandidateV1,
  LOCATION_EXTRACTION_STEP_ID_V1,
  previewLocationExtractionSourceV1, readLocationExtractionResponseV1, readLocationExtractionRunV1,
  readPendingLocationExtractionCandidateV1, readRecoverableLocationExtractionV1, resumeLocationExtractionCandidateV1,
  verifyLocationExtractionAdoptionV1,
} from '../agent/run/location-extraction-durable'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Run = Awaited<ReturnType<typeof readLocationExtractionRunV1>>
type Selection = Pick<McpToolArguments['storyforge_location_extraction_decide'], 'runId' | 'expectedLastSequence' | 'candidateHash'>
type Decide = McpToolArguments['storyforge_location_extraction_decide']
type End = McpToolArguments['storyforge_location_extraction_end']
type Generate = McpToolArguments['storyforge_location_extraction_generate'] | McpToolArguments['storyforge_location_extraction_resume']

export type LocationExtractionReview = {
  action: 'generate' | 'resume' | 'read-candidate' | 'read-response' | 'adopt' | 'reject' | 'end'
  source?: Awaited<ReturnType<typeof previewLocationExtractionSourceV1>>
  runId?: number
  callIndex?: number
  recoveringAdoption?: boolean
  rows?: { index: number; name: string; description: string; significance: string; tags: readonly string[] }[]
}

async function readRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const run = await readLocationExtractionRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (expectedLastSequence !== undefined && run.snapshot.projection.lastSequence !== expectedLastSequence) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_01ed241b5dfd41ca4bfa1a36', 'Read the current native extraction sequence.'))
  }
  return run
}

function describeRun(run: Run) {
  return { runId: run.snapshot.run.id, runState: run.snapshot.projection.state,
    lastSequence: run.snapshot.projection.lastSequence, candidateHash: run.candidate?.candidateHash ?? null,
    count: run.candidate?.locations.length ?? 0, selectedIndexes: run.selectedIndexes, originalResponses: run.responses,
    receiptHash: run.snapshot.projection.terminalReceiptHash ?? null }
}

export async function getMcpLocationExtraction(owner: Owner, runId?: number) {
  if (runId !== undefined) return describeRun(await readRun(owner, runId))
  assertMcpNarrativeWorkbenchOwner(owner)
  const [source, pending, unfinished] = await Promise.all([
    previewLocationExtractionSourceV1(owner.scope).catch(() => null),
    readPendingLocationExtractionCandidateV1({ scope: owner.scope }),
    readRecoverableLocationExtractionV1({ scope: owner.scope }),
  ])
  const latest = pending?.snapshot.run.id ?? unfinished?.snapshot.run.id
  return { source, run: latest === undefined ? null : describeRun(await readRun(owner, latest)),
    recoverable: unfinished && { runId: unfinished.snapshot.run.id, nextCallIndex: unfinished.nextCallIndex,
      totalCalls: unfinished.totalCalls, safeToResume: unfinished.safeToResume } }
}

export async function previewMcpLocationExtraction(owner: Owner, input: Generate): Promise<LocationExtractionReview> {
  assertMcpNarrativeWorkbenchOwner(owner)
  const source = await previewLocationExtractionSourceV1(owner.scope).catch(() => undefined)
  if (!source || source.sourceHash !== input.sourceHash) throw new McpActionError('conflict', new ProjectCopyText('/source_16f3628ff667c487ce54292c', 'Read and select the current native manuscript source.'))
  const config = resolveRequestConfig(useAIConfigStore.getState().config, { category: 'location.extract' }).config
  if (!isAIConfigReady(config)) throw new McpActionError('conflict', new ProjectCopyText('/source_1142f89dfc415b7d95490713', 'Set a model for location extraction in StoryForge.'))
  const unfinished = await readRecoverableLocationExtractionV1({ scope: owner.scope })
  if ('runId' in input) {
    await readRun(owner, input.runId, input.expectedLastSequence)
    if (unfinished?.snapshot.run.id !== input.runId || !unfinished.safeToResume) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_b8eb07648d055c125f6d7d46', 'This checkpoint cannot resume without repeating an uncertain model request.'))
    }
    return { action: 'resume', runId: input.runId, source: { ...source, callCount: unfinished.totalCalls - unfinished.nextCallIndex } }
  }
  const pending = await readPendingLocationExtractionCandidateV1({ scope: owner.scope })
  if (unfinished || pending) throw new McpActionError('conflict', new ProjectCopyText('/source_581050546e52f43cea14cb73', 'Resolve the original extraction or candidate before starting another.'))
  return { action: 'generate', source }
}

export async function runMcpLocationExtraction(owner: Owner, auth: McpAuthorization, input: Generate,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  await previewMcpLocationExtraction(owner, input)
  const assertDispatch = async () => {
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(model)
  }
  await assertDispatch()
  const parameters = { scope: owner.scope, aiConfig: useAIConfigStore.getState().config,
    dispatch: { signal: auth.signal, assertDispatch, expectedSourceHash: input.sourceHash } }
  const run = 'runId' in input ? await resumeLocationExtractionCandidateV1({ ...parameters,
    runId: input.runId, expectedLastSequence: input.expectedLastSequence })
    : await generateLocationExtractionCandidateV1({ ...parameters, onDurableBoundary: async (boundary, snapshot) => {
      if (boundary === 'plan.checkpoint') await onRun(snapshot.run.id)
    } })
  return describeRun(await readRun(owner, run.snapshot.run.id))
}

export async function readMcpExtractedLocations(owner: Owner, input: Selection) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  const candidate = run.candidate
  if (!candidate || candidate.candidateHash !== input.candidateHash) throw new McpActionError('conflict', new ProjectCopyText('/source_bd4be680995bb9cc1275ce58', 'Read the current native location candidate identity.'))
  const rows = candidate.locations.map((row, index) => ({ index, ...row }))
  return { run, rows, candidate }
}

export async function readMcpLocationResponse(owner: Owner, input: McpToolArguments['storyforge_location_extraction_response_read']) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  if (!run.responses.some(response => response.responseHash === input.responseHash)) throw mcpUnavailable()
  return readLocationExtractionResponseV1(owner.scope, input.runId, input.responseHash)
}

export async function previewMcpLocationDecision(owner: Owner, input: Decide): Promise<LocationExtractionReview> {
  const { run, rows } = await readMcpExtractedLocations(owner, input)
  const indices = input.selectedIndexes
  if (input.decision === 'reject' ? indices !== undefined
    : !indices?.length || new Set(indices).size !== indices.length || indices.some(index => !rows[index])) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_da74baabef9a071171ad9a29', 'Choose distinct indices from the disclosed candidate for adoption.'))
  }
  const { state, steps } = run.snapshot.projection
  const recoveringAdoption = input.decision === 'adopt' && ['running', 'verifying'].includes(state)
    && steps[LOCATION_EXTRACTION_STEP_ID_V1]?.confirmation === 'adopt'
    && run.selectedIndexes?.length === indices?.length
    && run.selectedIndexes?.every(index => indices?.includes(index)) === true
  if (state !== 'awaiting_confirmation' && !recoveringAdoption) throw new McpActionError('conflict', new ProjectCopyText('/source_428b5c443783a858841a6265', 'The candidate is no longer awaiting this decision.'))
  return { action: input.decision, runId: input.runId, recoveringAdoption,
    rows: indices ? rows.filter(row => indices.includes(row.index)) : rows }
}

export async function previewMcpLocationEnd(owner: Owner, input: End): Promise<LocationExtractionReview> {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  if (!['running', 'paused'].includes(run.snapshot.projection.state) || run.candidate) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_5224e848642e028886aeb213', 'Select an unfinished extraction without a ready candidate.'))
  }
  return { action: 'end', runId: input.runId }
}

export async function decideMcpLocationExtraction(owner: Owner, auth: McpAuthorization, input: Decide | End) {
  const review = 'decision' in input ? await previewMcpLocationDecision(owner, input) : await previewMcpLocationEnd(owner, input)
  const parameters = { scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
  if (review.action === 'adopt' && 'selectedIndexes' in input && input.selectedIndexes) {
    await adoptLocationExtractionCandidateV1({ ...parameters, selectedIndexes: input.selectedIndexes })
    const verified = await verifyLocationExtractionAdoptionV1(owner.scope, input.runId)
    if (!verified) throw new ProjectCopyError('/source_72cf2db18fc049c9b726de85', 'The native location adoption needs verification.')
    return { state: 'committed' as const, result: { ...describeRun(await readRun(owner, input.runId)), ...verified } }
  }
  await abandonLocationExtractionV1(parameters)
  const run = describeRun(await readRun(owner, input.runId))
  if (run.runState !== 'cancelled') throw new ProjectCopyError('/source_a9e25618774f6bfbb5b51a2d', 'The native location extraction could not be ended.')
  return { state: 'cancelled' as const, result: run }
}

export async function recoverMcpLocationExtraction(owner: Owner, runId: number): Promise<McpResult | undefined> {
  const run = await readRun(owner, runId).catch(() => undefined)
  if (!run) return undefined
  const result = describeRun(run)
  if (result.runState === 'failed') return { state: 'failed', result }
  if (result.runState === 'awaiting_confirmation' && result.candidateHash) return { state: 'candidate_ready', result }
  if (result.runState === 'cancelled') return { state: 'cancelled', result }
  if (result.runState === 'completed') {
    const verified = await verifyLocationExtractionAdoptionV1(owner.scope, runId)
    if (verified) return { state: 'committed', result: { ...result, ...verified } }
  }
  return { state: 'needs_verification', result }
}
