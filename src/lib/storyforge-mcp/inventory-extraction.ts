import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  abandonInventoryExtractionV1, adoptInventoryExtractionCandidateV1, generateInventoryExtractionCandidateV1,
  readInventoryExtractionRunV1, readInventoryExtractionSourceV1, resumeInventoryExtractionCandidateV1,
  INVENTORY_EXTRACTION_STEP_ID_V1, type InventoryExtractionRequestV1,
} from '../agent/run/inventory-extraction-durable'
import { ExtractionEvidenceStaleError } from '../agent/run/extraction-adoption'
import { canonicalStringify } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { isAIConfigReady } from '../ai/config-readiness'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { AIConfig } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

export const INVENTORY_MODEL_CATEGORY = 'inventory.extract'
type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_work_inventory_generate']
type Resume = McpToolArguments['storyforge_work_inventory_resume']
type Candidate = McpToolArguments['storyforge_work_inventory_candidate_read']
type Response = McpToolArguments['storyforge_work_inventory_response_read']
type Adopt = McpToolArguments['storyforge_work_inventory_adopt']
type Abandon = McpToolArguments['storyforge_work_inventory_abandon']
type Selection = Pick<Adopt, 'candidateHash' | 'selectedIndexes'>
export type InventoryExtractionReview = {
  title: string
  action: 'generate' | 'resume' | 'adopt' | 'abandon' | 'candidate' | 'response'
  modelCalls?: number
  chapters?: { id: number; title: string; replaced?: string[] }[]
  rows?: object[]
  revision?: string
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_f65b9e3ed88e06d4bcd518aa', 'The saved manuscript, item movements, or native inventory extraction changed. Read the current state.'))

function extractionError(error: unknown): never {
  const cause = error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error
  if (cause instanceof ExtractionEvidenceStaleError) throw changed()
  throw cause
}

export async function getMcpInventoryExtractionSource(owner: Owner, range: InventoryExtractionRequestV1) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const source = await readInventoryExtractionSourceV1(owner.scope, range).catch(extractionError)
  return { title: owner.work.title, ...source }
}

export async function getMcpInventoryExtractionRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const run = await readInventoryExtractionRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const { snapshot, candidate } = run
  const { lastSequence, state, terminalReceiptHash } = snapshot.projection
  if (expectedLastSequence !== undefined && expectedLastSequence !== lastSequence) throw changed()
  const step = snapshot.projection.steps[INVENTORY_EXTRACTION_STEP_ID_V1]
  const responses = [...new Set(snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' &&
    event.payload.stepId === INVENTORY_EXTRACTION_STEP_ID_V1 && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : []))]
  const summary = { runId, title: owner.work.title, runState: state, lastSequence, responses, range: run.request ?? null,
    receiptHash: terminalReceiptHash ?? null, confirmation: step?.confirmation ?? null,
    candidateHash: candidate?.candidateHash ?? null, count: candidate?.events.length ?? null,
    candidateReady: Boolean(candidate && candidate.candidateHash === step?.candidateHash && step?.status === 'awaiting_confirmation'),
    nextCallIndex: run.nextCallIndex ?? null, totalCalls: run.totalCalls ?? null, canResume: run.canResume,
    selectedIndexes: run.selectedIndexes ?? null, nextChapterIndex: run.nextChapterIndex ?? null,
    written: terminalReceiptHash ? run.selectedIndexes?.length ?? null : null, path: workPath(owner, 'inventory') }
  return { ...run, step, summary }
}

export async function previewMcpInventoryExtraction(owner: Owner, input: Generate | Resume): Promise<InventoryExtractionReview> {
  const resumed = 'runId' in input ? await getMcpInventoryExtractionRun(owner, input.runId, input.expectedLastSequence) : null
  const range = 'range' in input ? input.range : resumed?.request
  if (!range) throw changed()
  const source = await getMcpInventoryExtractionSource(owner, range)
  if (source.sourceHash !== input.sourceHash) throw changed()
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category: INVENTORY_MODEL_CATEGORY, projectId: owner.scope.projectId }).config)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a1844599d7ed3055ebb0d0e7', 'Set an available connection for inventory extraction in StoryForge.'))
  }
  if (resumed) {
    const { summary, sourceHash } = resumed
    if (!summary.canResume || sourceHash !== input.sourceHash || summary.nextCallIndex === null || summary.totalCalls === null ||
      source.unfinishedRunIds.some(runId => runId < summary.runId)) throw changed()
    return { title: source.title, action: 'resume', chapters: source.chapters, modelCalls: summary.totalCalls - summary.nextCallIndex }
  }
  if (source.unfinishedRunIds.length) throw changed()
  return { title: source.title, action: 'generate', chapters: source.chapters, modelCalls: source.callCount }
}

export async function extractMcpInventory(owner: Owner, auth: McpAuthorization, input: Generate | Resume,
  approved: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  await previewMcpInventoryExtraction(owner, input)
  await assertMcpModelUnchanged(approved)
  const authority = { sourceHash: input.sourceHash, assertDispatch: async (config: AIConfig) => {
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(approved)
    if (approved?.hash !== await hashMcpModelConfig(config)) throw changed()
  } }
  const common = { scope: owner.scope, aiConfig: useAIConfigStore.getState().config, signal: auth.signal }
  const run = 'runId' in input
    ? await resumeInventoryExtractionCandidateV1({ ...common, runId: input.runId,
      authority: { ...authority, lastSequence: input.expectedLastSequence } }).catch(extractionError)
    : await generateInventoryExtractionCandidateV1({ ...common, authority, request: input.range,
      onDurableBoundary: async (boundary, snapshot) => { if (boundary === 'plan.checkpoint') await onRun(snapshot.run.id) },
    }).catch(extractionError)
  return recoverMcpInventoryExtraction(await readAuthorizedWorkspace(auth), run.snapshot.run.id, 'extract')
}

export async function readMcpInventoryCandidate(owner: Owner, input: Candidate) {
  const run = await getMcpInventoryExtractionRun(owner, input.runId, input.expectedLastSequence)
  if (!run.candidate || run.candidate.candidateHash !== input.candidateHash || run.step?.candidateHash !== input.candidateHash) throw changed()
  return { ...run, candidate: run.candidate }
}

export async function readMcpInventoryResponse(owner: Owner, input: Response) {
  const { summary } = await getMcpInventoryExtractionRun(owner, input.runId, input.expectedLastSequence)
  if (!summary.responses.includes(input.responseHash)) throw mcpUnavailable()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: input.responseHash })
  return { original, summary }
}

export async function previewMcpInventoryAdoption(owner: Owner, input: Adopt): Promise<InventoryExtractionReview> {
  const { candidate, step, summary } = await readMcpInventoryCandidate(owner, input)
  if ((!summary.candidateReady && (!summary.selectedIndexes || summary.confirmation !== 'adopt')) ||
    step?.status === 'stale' || summary.receiptHash) throw changed()
  const indexes = [...input.selectedIndexes].sort((left, right) => left - right)
  if (new Set(indexes).size !== indexes.length || indexes.some(index => index >= candidate.events.length) ||
    (summary.selectedIndexes && canonicalStringify(indexes) !== canonicalStringify(summary.selectedIndexes))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_e54d72a50ad7780b2b5b139d', 'Select valid inventory rows or reuse the exact frozen selection during recovery.'))
  }
  const chapterTitles = new Map(candidate.plan.chunks.map(chunk => [chunk.chapterId, chunk.chapterTitle]))
  const chapters = candidate.plan.targetChapterIds.map(id => {
    const title = chapterTitles.get(id)
    if (title === undefined) throw changed()
    return { id, title, replaced: candidate.plan.originalInventory.filter(row => row.chapterId === id).map(row => `${row.heldByName} · ${row.itemName} · ${row.action} ${row.quantity}`) }
  })
  return { title: summary.title, action: 'adopt', chapters, rows: indexes.map(index => candidate.events[index]) }
}

export async function adoptMcpInventoryExtraction(owner: Owner, auth: McpAuthorization, input: Adopt) {
  await previewMcpInventoryAdoption(owner, input)
  await adoptInventoryExtractionCandidateV1({ scope: owner.scope, runId: input.runId, selectedIndexes: input.selectedIndexes,
    authority: { candidateHash: input.candidateHash, lastSequence: input.expectedLastSequence,
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) } }).catch(extractionError)
  return recoverMcpInventoryExtraction(await readAuthorizedWorkspace(auth), input.runId, 'adopt', input)
}

export async function previewMcpInventoryAbandon(owner: Owner, input: Abandon) {
  const { summary } = await getMcpInventoryExtractionRun(owner, input.runId, input.expectedLastSequence)
  if (!['running', 'paused', 'awaiting_confirmation'].includes(summary.runState) || summary.confirmation === 'adopt') throw changed()
  return summary
}

export async function abandonMcpInventoryExtraction(owner: Owner, auth: McpAuthorization, input: Abandon) {
  const summary = await previewMcpInventoryAbandon(owner, input)
  await abandonInventoryExtractionV1({ scope: owner.scope, runId: input.runId,
    authority: { candidateHash: summary.candidateHash ?? undefined, lastSequence: input.expectedLastSequence,
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) } }).catch(extractionError)
  return recoverMcpInventoryExtraction(await readAuthorizedWorkspace(auth), input.runId, 'abandon')
}

export async function recoverMcpInventoryExtraction(owner: Owner, runId: number, action: 'extract' | 'adopt' | 'abandon', selection?: Selection) {
  const { summary } = await getMcpInventoryExtractionRun(owner, runId)
  if (action === 'extract' && summary.candidateReady) return { state: 'candidate_ready' as const, result: summary }
  if (action === 'adopt' && selection && summary.candidateHash === selection.candidateHash &&
    canonicalStringify([...selection.selectedIndexes].sort((left, right) => left - right)) === canonicalStringify(summary.selectedIndexes) &&
    summary.runState === 'completed' && summary.receiptHash && summary.confirmation === 'adopt')
    return { state: 'committed' as const, result: summary }
  if (action === 'abandon' && summary.runState === 'cancelled') return { state: 'cancelled' as const, result: summary }
  return { state: 'needs_verification' as const, result: summary }
}
