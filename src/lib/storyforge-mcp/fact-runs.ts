import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { creativeArtifactCanAdoptV1 } from '../agent/creative-reliability'
import * as constitution from '../agent/run/constitution-extraction-durable'
import * as annotation from '../agent/run/narrative-annotation-durable'
import type { AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { prepareNarrativeCandidateV1, type NarrativeCandidateSelectionV1 } from '../world-engine/narrative-domain-candidate'
import { worldNarrativePreviewEnabled } from '../world-engine/narrative-preview'
import type { WorkspaceOwnershipResolution as Owner } from '../workspace/ownership'
import { getTableSpec } from '../workspace/scope'
import type { AIConfig } from '../types'
import {
  guardMcpTransaction, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'
import { readMcpRetrievalLibrary } from './retrieval'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import type { McpResult } from './receipts'

type Family = 'annotation' | 'constitution'
type Command = Extract<ParsedMcpTool, { name:
  | 'storyforge_work_annotation_generate' | 'storyforge_work_annotation_read' | 'storyforge_work_annotation_change'
  | 'storyforge_work_constitution_generate' | 'storyforge_work_constitution_read' | 'storyforge_work_constitution_change' }>
export type FactRunWitness = { family: Family; runId: number; action: 'generate' | 'adopt' | 'reject' | 'abandon' | 'revise'
  candidateHash?: string; revisionHash?: string }

function changed(): never {
  throw new McpActionError('conflict', new ProjectCopyText('/source_42e4fcf573cecf483874d00e', 'The saved scan, candidate, or registered source changed. Review it again.'))
}
function assertEntry(family: Family, auth: McpAuthorization) {
  if (family === 'annotation' && (!auth.narrativePreview || !worldNarrativePreviewEnabled())) throw mcpUnavailable()
}

async function load(owner: Owner, family: Family, runId: number) {
  const native = family === 'annotation' ? await annotation.readNarrativeAnnotationRunV1(owner.scope, runId)
    : await constitution.readConstitutionExtractionRunV1(owner.scope, runId)
  const { snapshot, candidate } = native
  const key = family === 'annotation' ? annotation.NARRATIVE_ANNOTATION_STEP_V1 : constitution.CONSTITUTION_EXTRACTION_STEP_ID_V1
  const step = snapshot.projection.steps[key]
  if (!step || snapshot.run.productBuildId != null || snapshot.run.productRuntimeSessionId != null) throw mcpUnavailable()
  const summary = {
    runId, status: snapshot.projection.state, lastSequence: snapshot.projection.lastSequence,
    receiptHash: snapshot.projection.terminalReceiptHash ?? null, candidateHash: candidate?.candidateHash ?? null,
    assertionCount: candidate && 'assertions' in candidate ? candidate.assertions.length : undefined,
    revision: candidate && 'revision' in candidate ? candidate.revision : undefined,
    staleReason: 'staleReason' in native ? native.staleReason : undefined,
    adoptedHash: step.adoptionHash ?? null, confirmation: step.confirmation ?? null,
  }
  return { summary, candidate, evidence: 'state' in native ? { selection: native.state.selection, calls: native.state.calls } : undefined }
}

export async function inspectMcpFactRun(owner: Owner, auth: McpAuthorization, family: Family, runId?: number) {
  assertEntry(family, auth)
  if (runId) return (await load(owner, family, runId)).summary
  const runs = family === 'annotation' ? await annotation.listNarrativeAnnotationRunsV1(owner.scope)
    : await constitution.listConstitutionExtractionRunsV1(owner.scope)
  return { runs }
}

function category(family: Family) {
  return family === 'annotation' ? 'canon.narrative.extract' : 'canon.setting.extract'
}

async function prepare(owner: Owner, auth: McpAuthorization, command: Command) {
  const family: Family = command.name.startsWith('storyforge_work_annotation_') ? 'annotation' : 'constitution'
  assertEntry(family, auth)
  const { scope } = owner
  const title = owner.work.title
  if (command.name === 'storyforge_work_constitution_generate') {
    const pending = await constitution.readRecoverableConstitutionExtractionRunV1({ scope })
    if (pending) throw new McpActionError('conflict', new ProjectCopyText('/source_d87eaaac57510278125fc787', 'Review the unfinished constitution scan before requesting another one.'))
    const source = await constitution.previewConstitutionExtractionV1(scope)
    if (!source.sources.length) throw mcpUnavailable()
    return { family, review: { title, ...source }, sourceHash: source.sourceHash }
  }
  if (command.name === 'storyforge_work_annotation_generate') {
    const { entryKeys, targetKey, instruction, worldGroupId } = command.args
    const catalog = await readMcpRetrievalLibrary(owner, worldGroupId)
    const eligible = new Map(catalog.filter(row => row.enabled && getTableSpec(row.tableName).worldSemantic).map(row => [row.key, row]))
    const target = eligible.get(targetKey)
    if (!target || !entryKeys.includes(targetKey) || entryKeys.some(key => !eligible.has(key))) throw mcpUnavailable()
    const selection: NarrativeCandidateSelectionV1 = { table: target.tableName, sourceUid: target.documentId,
      owner: { kind: 'work', workCode: owner.work.code }, entryKeys }
    const { baselineHash } = await prepareNarrativeCandidateV1({ scope, selection })
    const sources = entryKeys.map(key => {
      const row = eligible.get(key)!
      return { key, title: row.title, field: row.fieldLabel, expectedRevision: row.expectedRevision }
    })
    return { family, review: { title, instruction, targetKey, sources, baselineHash }, selection, baselineHash }
  }
  const { runId, expectedLastSequence } = command.args
  const loaded = await load(owner, family, runId)
  if (loaded.summary.lastSequence !== expectedLastSequence) changed()
  const decision = 'decision' in command.args ? command.args.decision : null
  const expected = 'candidateHash' in command.args ? command.args.candidateHash
    : decision && 'candidateHash' in decision ? decision.candidateHash : null
  if (expected && loaded.summary.candidateHash !== expected) changed()
  const candidate = loaded.candidate
  if (family === 'annotation' && decision?.kind === 'adopt'
    && (!candidate || !('proposal' in candidate) || !candidate.proposal || !creativeArtifactCanAdoptV1(candidate.artifact))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_23dc83cd6076b6796cc5c076', 'Read and repair the annotation draft before requesting author adoption.'))
  }
  const content = !candidate ? undefined : 'assertions' in candidate ? candidate.assertions : candidate.proposal
  return { family, review: { title, ...loaded.summary, decision, ...(decision && { content }) }, loaded }
}

export async function reviewMcpFactRun(owner: Owner, auth: McpAuthorization, command: Command) {
  const { review, family } = await prepare(owner, auth, command)
  return { review, hash: await hashCanonicalValue(review),
    model: command.name.endsWith('_generate') ? await captureMcpModel(category(family), owner.scope.projectId) : undefined }
}

export async function recoverMcpFactRun(owner: Owner, auth: McpAuthorization, witness: FactRunWitness): Promise<McpResult> {
  const { family, runId, action } = witness
  assertEntry(family, auth)
  const { summary: result, candidate } = await load(owner, family, runId)
  if (action === 'generate') {
    if (result.status === 'failed' || result.status === 'cancelled') return { state: result.status, result }
    if (result.candidateHash) return { state: 'candidate_ready', result }
  } else if (action === 'revise') {
    if (candidate && 'proposal' in candidate && witness.candidateHash !== candidate.candidateHash
      && witness.revisionHash === candidate.candidateHash) return { state: 'candidate_ready', result }
  } else if (action === 'abandon' || witness.candidateHash === result.candidateHash) {
    if (action === 'adopt' && result.status === 'completed' && result.adoptedHash && result.receiptHash) return { state: 'committed', result }
    if (result.status === 'cancelled' && (action === 'abandon' || action === 'reject' && result.confirmation === 'reject')) {
      return { state: 'committed', result }
    }
  }
  return { state: 'needs_verification', result }
}

export async function executeMcpFactRun(owner: Owner, auth: McpAuthorization, command: Command, approved: string,
  model: McpCapturedModel | undefined, signal: AbortSignal, bind: (witness: FactRunWitness) => Promise<void>): Promise<McpResult | { content: string }> {
  const checked = await prepare(owner, auth, command)
  if (await hashCanonicalValue(checked.review) !== approved) changed()
  const { scope } = owner
  const { family } = checked
  const guard = async (tx?: Transaction) => {
    assertEntry(family, auth)
    if (tx) guardMcpTransaction(auth, tx)
    await assertWorkspaceCommitAuthority(auth, tx)
  }
  await guard()
  if (command.name === 'storyforge_work_constitution_read' || command.name === 'storyforge_work_annotation_read') {
    if (!checked.loaded?.candidate) throw mcpUnavailable()
    return { content: JSON.stringify(checked.loaded) }
  }
  let witness: FactRunWitness
  if (command.name === 'storyforge_work_constitution_generate' || command.name === 'storyforge_work_annotation_generate') {
    const aiConfig = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_b2ccb5140460519b1cc5185d', 'Configure a native authoring model first.'))
    const assertModelAuthority = async (config: AIConfig) => {
      await assertMcpActualModel([model], config, category(family))
      await guard()
    }
    const bindRequest = async (boundary: string, snapshot: AgentRunSnapshotV1) => {
      if (boundary === 'model.requested') await bind({ family, action: 'generate', runId: snapshot.run.id })
    }
    const base = { scope, aiConfig, assertModelAuthority, signal }
    const generated = command.name === 'storyforge_work_constitution_generate'
      ? await constitution.generateConstitutionExtractionCandidateV1({ ...base, expectedSourceHash: checked.sourceHash, onDurableBoundary: bindRequest })
      : await annotation.generateNarrativeAnnotationCandidateV1({ ...base, expectedBaselineHash: checked.baselineHash,
        selection: checked.selection!, instruction: command.args.instruction, onBoundary: bindRequest })
    witness = { family, action: 'generate', runId: generated.snapshot.run.id }
  } else {
    const { runId, decision } = command.args
    const candidateHash = decision.kind === 'abandon' ? undefined : decision.candidateHash
    witness = { family, runId, action: decision.kind, candidateHash }
    if (decision.kind !== 'revise') await bind(witness)
    await guard()
    const input = { scope, runId, assertCommitAuthority: guard }
    if (family === 'constitution') {
      if (decision.kind === 'adopt') await constitution.adoptConstitutionExtractionCandidateV1(input)
      else if (decision.kind === 'reject') await constitution.rejectConstitutionExtractionCandidateV1(input)
      else if (decision.kind === 'abandon') await constitution.abandonConstitutionExtractionRunV1(input)
      else throw mcpUnavailable()
    } else if (decision.kind === 'adopt') await annotation.adoptNarrativeAnnotationCandidateV1({ ...input, candidateHash: decision.candidateHash })
    else if (decision.kind === 'reject') await annotation.rejectNarrativeAnnotationCandidateV1({ ...input, candidateHash: decision.candidateHash })
    else if (decision.kind === 'revise') await annotation.reviseNarrativeAnnotationCandidateV1({ ...input,
      expectedCandidateHash: decision.candidateHash, draft: decision.draft, onPrepared: async revisionHash => {
        witness.revisionHash = revisionHash
        await bind(witness)
      } })
    else await annotation.abandonNarrativeAnnotationRunV1(input)
  }
  return recoverMcpFactRun(await readAuthorizedWorkspace(auth), auth, witness)
}
