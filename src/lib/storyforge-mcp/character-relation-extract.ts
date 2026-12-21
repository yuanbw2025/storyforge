import { ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useCharacterStore } from '../../stores/character'
import { useCharacterRelationStore } from '../../stores/character-relation'
import {
  adoptCharacterRelationshipCandidateV1, CHARACTER_RELATIONSHIP_MODEL_CATEGORY_V1, CHARACTER_RELATIONSHIP_STEP_ID_V1, generateCharacterRelationshipCandidateV1,
  readAdoptedCharacterRelationshipsV1, readCharacterRelationshipBaselineV1, readCharacterRelationshipRunV1,
  readPendingCharacterRelationshipCandidateV1, rejectCharacterRelationshipCandidateV1, type CharacterRelationshipAuthorityV1,
  type CharacterRelationshipDecisionProjectionV1,
} from '../agent/run/character-relationship-durable'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { workPath } from '../home/catalog'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertCharacterOwner, type CharacterReview } from './characters'
import { readMcpRelationWorldGroup } from './character-relations'
import { readMcpOriginalResponses } from './master-authoring'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'

export const characterRelationModelCategory = CHARACTER_RELATIONSHIP_MODEL_CATEGORY_V1
type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_character_relation_extract_start']
type Read = McpToolArguments['storyforge_character_relation_extract_read']
type Change = McpToolArguments['storyforge_character_relation_extract_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_d91dfbdb24d86ecade8f5c11', 'The native character-relationship source or candidate revision changed.'))
const invalid = (message: string | ProjectCopyFragment) => new McpActionError('invalid_input', message)
const fingerprint = (operationId: string) => hash({ operationId })

async function sourceFor(owner: Owner, requested?: number) {
  const { scope } = owner
  const group = await readMcpRelationWorldGroup(owner, requested)
  const { worldGroupId } = group
  if (group.requiresGroup) return { ...group, requiresGroup: true as const, expectedRevision: null }
  const [revision, baseline, pending] = await Promise.all([captureWorkspaceContentRevisionV1({ scope, worldGroupId }),
    readCharacterRelationshipBaselineV1(scope, worldGroupId), readPendingCharacterRelationshipCandidateV1({ scope, worldGroupId })])
  return { ...group, requiresGroup: false as const,
    expectedRevision: hash({ scope, worldGroupId, revision: revision.vectorHash, roster: baseline.rosterHash, relations: baseline.relationHash }),
    characterCount: baseline.characters.length, relationCount: baseline.relations.length, pendingRunId: pending?.snapshot.run.id ?? null,
    characters: baseline.characters.slice(0, 100).map(({ id, name }) => ({ id, name })) }
}

export function describeMcpRelationExtractionSource(owner: Owner, worldGroupId?: number) {
  return sourceFor(owner, worldGroupId)
}

export async function previewMcpRelationExtractionStart(owner: Owner, input: Start) {
  await flushPendingEditsV1()
  const source = await sourceFor(owner, input.worldGroupId)
  if (source.requiresGroup || (source.characterCount ?? 0) < 2) throw invalid(new ProjectCopyText('/source_bd6fd80e8a30af1f359535e9', 'Select the native World group when required and provide at least two owned characters.'))
  if (source.expectedRevision !== input.expectedRevision || source.pendingRunId) throw changed()
  const review: CharacterReview = { label: owner.work.title, before: { worldGroup: source.group?.name, characters: source.characters,
    existingRelationships: source.relationCount }, after: { authorInstruction: input.authorInstruction } }
  return { worldGroupId: source.worldGroupId ?? null, review }
}

export async function getMcpRelationExtractionRun(owner: Owner, runId: number, expectedSequence?: number) {
  assertCharacterOwner(owner)
  const run = await readCharacterRelationshipRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const { snapshot, step } = run
  if (expectedSequence != null && expectedSequence !== snapshot.projection.lastSequence) throw changed()
  const responses = await readMcpOriginalResponses(owner.scope.projectId, snapshot, CHARACTER_RELATIONSHIP_STEP_ID_V1)
  return { ...run, responses, summary: { runId, worldGroupId: snapshot.run.worldGroupId ?? null, runState: snapshot.projection.state,
    stepState: step?.status, lastSequence: snapshot.projection.lastSequence, candidateHash: run.candidate?.candidateHash ?? null,
    count: run.candidate?.relations.length ?? 0, selectedIndexes: run.intent?.selectedIndexes ?? null,
    confirmation: step?.confirmation ?? null, receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    originalResponses: responses.map(({ responseHash, attempt }) => ({ responseHash, attempt })) } }
}

export async function recoverMcpRelationExtraction(owner: Owner, runId: number, decisionOperationId?: string) {
  const run = await getMcpRelationExtractionRun(owner, runId)
  if (decisionOperationId !== undefined) {
    const expected = fingerprint(decisionOperationId)
    if (run.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.reason === `author-rejected-character-relationships:${expected}`)) {
      return { state: 'cancelled' as const, result: run.summary }
    }
    if (run.intent?.authorOperation !== expected) return undefined
    const adoption = await readAdoptedCharacterRelationshipsV1(owner.scope, runId)
    if (adoption) return { state: 'committed' as const, result: { ...run.summary, ...adoption, path: workPath(owner, 'relations') } }
  } else if (run.candidate && run.step?.status === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result: run.summary }
  return { state: 'needs_verification' as const, result: run.summary }
}

export async function startMcpRelationExtraction(owner: Owner, auth: McpAuthorization, input: Start,
  model: McpCapturedModel | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { worldGroupId } = await previewMcpRelationExtractionStart(owner, input)
  const aiConfig = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_d457d170ef10854d5fc204e8', 'Configure the confirmed StoryForge model for relationship extraction.'))
  await readAuthorizedWorkspace(auth)
  const assertBeforeDispatch = async () => {
    const current = await previewMcpRelationExtractionStart(await readAuthorizedWorkspace(auth), input)
    if (current.worldGroupId !== worldGroupId) throw changed()
  }
  const native = await generateCharacterRelationshipCandidateV1({
    scope: owner.scope, worldGroupId, authorRequest: input.authorInstruction, aiConfig, assertBeforeDispatch,
    async authorizeModelDispatch(config) {
      await assertMcpActualModel([model], config, characterRelationModelCategory)
      await readAuthorizedWorkspace(auth)
    },
    onRunPrepared, signal: auth.signal,
  })
  const result = await recoverMcpRelationExtraction(owner, native.snapshot.run.id)
  if (!result) throw mcpUnavailable()
  return result
}

export async function readMcpRelationExtractionAttachment(owner: Owner, input: Read) {
  const run = await getMcpRelationExtractionRun(owner, input.runId, input.expectedLastSequence)
  const { part, runId } = input
  const response = part.kind === 'response' ? run.responses.find(item => item.responseHash === part.responseHash) : undefined
  const candidate = part.kind === 'candidate' && run.candidate?.candidateHash === part.candidateHash ? run.candidate : undefined
  if (!response && !candidate) throw mcpUnavailable()
  const content = response?.raw ?? JSON.stringify(candidate, null, 2)
  const review: CharacterReview = { label: `#${runId}`, originalText: content }
  return { review, content, type: response ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-character-relationships-${part.kind}-${runId}.${response ? 'txt' : 'json'}` }
}

export async function previewMcpRelationExtractionDecision(owner: Owner, input: Change) {
  const run = await getMcpRelationExtractionRun(owner, input.runId, input.expectedLastSequence)
  const { candidate, intent } = run, { decision } = input
  if (!candidate || candidate.candidateHash !== input.candidateHash) throw changed()
  const resuming = decision.kind === 'resume'
  if (resuming) {
    if (!intent || intent.authorOperation !== fingerprint(decision.originalOperationId) || !['awaiting_confirmation', 'running', 'verifying'].includes(run.summary.runState)) throw changed()
  } else if (run.summary.runState !== 'awaiting_confirmation' || (decision.kind === 'adopt' && intent?.authorOperation)) throw changed()
  const indexes = decision.kind === 'adopt' ? decision.indexes : resuming ? intent!.selectedIndexes : []
  if (new Set(indexes).size !== indexes.length || indexes.some(index => !candidate.relations[index] || candidate.relations[index].isDuplicate)) {
    throw invalid(new ProjectCopyText('/source_c08771adac6ae4f7764e84fa', 'Select distinct original relationship candidates without repeats of existing records.'))
  }
  if (decision.kind !== 'reject' && !run.step?.adoptionHash) {
    const base = await readCharacterRelationshipBaselineV1(owner.scope, run.summary.worldGroupId)
    if (base.rosterHash !== candidate.rosterHash || base.relationHash !== candidate.relationHash) throw changed()
  }
  const review: CharacterReview = { label: `#${input.runId}`, after: { decision: decision.kind,
    affectedRelationships: indexes.map(index => ({ index, ...candidate.relations[index] })) } }
  return { review, indexes }
}

export async function decideMcpRelationExtraction(owner: Owner, auth: McpAuthorization, input: Change, operationId: string,
  projection?: CharacterRelationshipDecisionProjectionV1) {
  const { indexes } = await previewMcpRelationExtractionDecision(await readAuthorizedWorkspace(auth), input)
  const decisionOperation = input.decision.kind === 'resume' ? input.decision.originalOperationId : operationId
  const authority: CharacterRelationshipAuthorityV1 = { expectedLastSequence: input.expectedLastSequence, authorOperation: fingerprint(decisionOperation), projection,
    async assertCurrent(transaction) {
      if (transaction) guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
    } }
  const ref = { scope: owner.scope, runId: input.runId, authority }
  if (input.decision.kind === 'reject') await rejectCharacterRelationshipCandidateV1(ref)
  else {
    await adoptCharacterRelationshipCandidateV1({ ...ref, selectedIndexes: indexes })
    await Promise.all([useCharacterStore.getState().loadAll(owner.scope), useCharacterRelationStore.getState().loadAll(owner.scope)])
  }
  const result = await recoverMcpRelationExtraction(owner, input.runId, decisionOperation)
  if (!result) throw mcpUnavailable()
  return result
}
