import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useCharacterStore } from '../../stores/character'
import { adoptCharacterCopilotCandidate, assertCharacterCopilotRosterV1, CharacterCopilotDuplicateError, CharacterCopilotStaleError,
  parseCharacterCandidateDraft, readCharacterRosterSnapshot } from '../agent/character-copilot'
import { adoptRestoredCharacterSupplementCandidateV1, CharacterSupplementCopilotStaleError, parseCharacterSupplementCandidateDraftV1,
  readCharacterSupplementTargetV1 } from '../agent/character-supplement-copilot'
import { adoptRestoredOutlineCandidate, OutlineCopilotStaleError, parseOutlineCandidateDraft, revalidateOutlineCreativeDraftV1 } from '../agent/outline-copilot'
import { adoptRestoredProseCandidate, ProseCopilotStaleError, validateProseCopilotDraftV1 } from '../agent/prose-copilot'
import { parseDetailedOutlineCopilotDraftV1 } from '../agent/detailed-outline-copilot'
import { readQualityRevisionRunV1 } from '../agent/run/quality-revision-durable'
import { adoptRestoredStoryArcCandidate, parseStoryArcCandidateDraftForMutationV1, resolveStoryArcRequestKindV1, revalidateStoryArcCreativeDraftV1,
  StoryArcCopilotStaleError } from '../agent/story-arc-copilot'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 as hashTransaction } from '../agent/run/hash'
import { parseCanonicalFactCandidateDraftV1 } from '../ai/adapters/fact-extract-adapter'
import { hashChapterText, normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import { captureWorkspaceContentRevisionV1, contentRevisionTableSpecsV1, verifyWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { db } from '../db/schema'
import { adoptFactCandidates } from '../fact-ledger/fact-ledger'
import { adoptAuthoringCandidate, authoringExecutionGraphHash, editableAuthoringDraftNodeV1, factAuthoringNodeV1, fieldProducerNodeV1, readAuthoringRunCandidate, recordQualityAuthoringNodeDecisionV1,
  recordCharacterSupplementAuthoringNodeAdoptionV1, recordNewCharacterAuthoringNodeAdoptionV1, recordRelationshipAuthoringNodeDecisionV1, reviseAuthoringCandidate, withAuthoringExecutionOwner,
  detailAuthoringNodeV1, organizationAuthoringNodeV1, outlineAuthoringNodeV1, proseAuthoringNodeV1, recordDetailAuthoringNodeAdoptionV1, recordOutlineAuthoringNodeAdoptionV1, recordProseAuthoringNodeAdoptionV1,
  recordChapterContinuityAuthoringNodeAdoptionV1, recordStoryArcAuthoringNodeAdoptionV1, type NodeCandidateWriteAuthority } from '../node-authoring/executor'
import { adoptDetailAuthoringCandidateV1, configuredChapterNodeTitleV1, DetailAuthoringStaleError, readChapterContinuityTargetsV1, readDetailAuthoringTargetsV1 } from '../node-authoring/domain-execution'
import { authoringExecutionSubgraph } from '../node-authoring/graph'
import { parseAuthoringGraph } from '../node-authoring/graph-codec'
import { readQualityAuthoringRevisionV1 } from '../node-authoring/quality-execution'
import type { NodeFlow, NodeRunRecord } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { decideMcpRelationExtraction, getMcpRelationExtractionRun, previewMcpRelationExtractionDecision, recoverMcpRelationExtraction } from './character-relation-extract'
import { readMcpNodeRun, type NodeFlowReview } from './node-flows'
import { executeMcpNodeOrganizationDecision, prepareMcpNodeOrganizationDecision, readMcpNodeOrganization, recoverMcpNodeOrganizationProgress, verifyMcpNodeOrganizationReceipt } from './node-organization'
import { decideMcpQualityRevision, previewMcpQualityDecision, recoverMcpQualityDecision } from './quality-review'

type Owner = WorkspaceOwnershipResolution
type Get = McpToolArguments['storyforge_node_candidate_get']
type Read = McpToolArguments['storyforge_node_candidate_read']
type Revise = McpToolArguments['storyforge_node_candidate_revise']
type Decide = McpToolArguments['storyforge_node_candidate_decide']
type RelationshipDecision = McpToolArguments['storyforge_character_relation_extract_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_48257b4bd84ddf009af6492c', 'The original node graph or candidate changed after review.'))

export async function getMcpNodeCandidate(owner: Owner, input: Get) {
  const { flow, row } = await readMcpNodeRun(owner, input)
  const node = parseAuthoringGraph(row.graphSnapshotJson ?? flow.graphJson).nodes.find(node => node.id === input.nodeId)
  const candidate = readAuthoringRunCandidate(row, input.nodeId)
  if (!node || !candidate) throw mcpUnavailable()
  const candidateHash = await hashCanonicalValue(candidate)
  const summary = { flowId: input.flowId, runId: input.runId, nodeId: node.id, title: node.title,
    candidateHash, expectedRevision: input.expectedRevision, status: candidate.status, selectedVariantIndex: candidate.selectedVariantIndex ?? 0,
    variantCount: candidate.variants?.length ?? 0, canonReceipt: candidate.canonReceipt ?? null, fieldProducer: fieldProducerNodeV1(node),
    ...(!candidate.domain && editableAuthoringDraftNodeV1(node) && { editableDraft: true }),
    ...(candidate.domain?.kind === 'character-supplement' && { characterDimensions: candidate.domain.snapshot.request }),
    ...(candidate.domain?.kind === 'character' && { characterProfile: true }),
    ...(candidate.domain?.kind === 'story-arc' && { storyArc: true }),
    ...(candidate.domain?.kind === 'outline' && outlineAuthoringNodeV1(node) && { outline: { mode: candidate.domain.mode, parentVolumeId: candidate.domain.parentVolumeId } }),
    ...(candidate.domain?.kind === 'prose' && proseAuthoringNodeV1(node) && { prose: { operation: candidate.domain.operation,
      outlineNodeId: candidate.domain.outlineNodeId, chapterId: candidate.domain.snapshot.chapterId } }),
    ...(candidate.domain?.kind === 'detail' && detailAuthoringNodeV1(node) && { detail: { outlineNodeId: candidate.domain.outlineNodeId } }),
    ...(candidate.domain?.kind === 'facts' && factAuthoringNodeV1(node) && { factExtraction: { chapterId: candidate.domain.chapterId } }),
    ...(candidate.domain?.kind === 'chapter-organization' && organizationAuthoringNodeV1(node) && { organization: { chapterId: candidate.domain.chapterId } }),
    ...(candidate.domain?.kind === 'character-relation' && { relationshipCandidate: { runId: candidate.domain.producerRunId,
      candidateHash: candidate.domain.candidateHash } }),
    ...(candidate.domain?.kind === 'quality-revision' && { qualityRevision: true }) }
  return { flow, row, node, candidate, summary }
}

export async function readMcpNodeCandidate(owner: Owner, input: Read) {
  const current = await getMcpNodeCandidate(owner, input)
  if (input.candidateHash !== current.summary.candidateHash) throw new McpActionError('conflict', new ProjectCopyText('/source_ff0382d08724f6b63732dd26', 'Read the current native node candidate revision.'))
  return current
}

export async function previewMcpNodeCandidateChange(owner: Owner, input: Revise | Decide) {
  const current = await readMcpNodeCandidate(owner, input)
  const { candidate, row, node, flow } = current
  const domain = candidate.domain
  const resume = 'decision' in input ? input.resumeOperationId : undefined
  if (resume && (!('decision' in input) || input.decision !== 'adopt' || domain?.kind !== 'character-relation' && domain?.kind !== 'chapter-organization')) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_cba3472480660f450eb6bbab', 'Select the original native relationship or organization decision to resume.'))
  }
  const organization = current.summary.organization && await readMcpNodeOrganization(owner, input)
  if (organization && (!resume || resume !== organization.candidate.nodeDecision?.operationId || candidate.status === 'adopted')) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_f40f01c09e8609da38db8d16', 'Read the original organization decision and continue it with its operation ID.'))
  }
  if (row.status === 'running' || candidate.status === 'rejected' || (candidate.status === 'adopted' && !resume)) throw changed()
  if ('decision' in input && (domain?.kind === 'quality-revision' || domain?.kind === 'character-relation'
    || (domain?.kind === 'character-supplement' || domain?.kind === 'character' || domain?.kind === 'story-arc' || domain?.kind === 'outline'
      || domain?.kind === 'prose' || domain?.kind === 'detail' || domain?.kind === 'facts' || domain?.kind === 'chapter-organization')
      && input.decision === 'adopt')) {
    const original = parseAuthoringGraph(row.graphSnapshotJson ?? flow.graphJson)
    const graph = parseAuthoringGraph(flow.graphJson)
    if (authoringExecutionGraphHash(authoringExecutionSubgraph(original, node.id)) !== authoringExecutionGraphHash(authoringExecutionSubgraph(graph, node.id))) {
      throw changed()
    }
  }
  if ('decision' in input && input.decision === 'adopt' && domain?.kind === 'chapter-organization' && current.summary.organization) {
    const organizationDecision = await prepareMcpNodeOrganizationDecision(owner, input, { domain, draft: candidate.output,
      worldGroupId: flow.worldGroupId ?? null, resumeOperationId: resume, existing: organization || undefined })
    const review: NodeFlowReview = { label: organizationDecision.candidate.chapterTitle, action: resume ? 'resume' : 'adopt',
      after: { ...current.summary.organization, candidate: organizationDecision.candidate } }
    return { current, action: input.decision, review, organizationDecision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision: organizationDecision }) }
  }
  if ('decision' in input && input.decision === 'adopt' && domain?.kind === 'facts' && current.summary.factExtraction) {
    const worldGroupId = flow.worldGroupId ?? null
    const targets = await readChapterContinuityTargetsV1(owner.scope, worldGroupId, configuredChapterNodeTitleV1(node))
    const target = targets.find(({ chapter }) => chapter.id === domain.chapterId)
    if (!target || await hashChapterText(target.chapter.content) !== domain.sourceTextHash) throw changed()
    let candidates: ReturnType<typeof parseCanonicalFactCandidateDraftV1>
    try { candidates = parseCanonicalFactCandidateDraftV1({ raw: candidate.output, chapterContent: normalizeChapterText(target.chapter.content) }) }
    catch (error) {
      throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_7f9cb588cd38d963ae38eeb3', 'Review the exact native fact draft.'))
    }
    if (!candidates.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_49ba41df4fa48acdc88c94d5', 'Review at least one fact with its original manuscript evidence.'))
    const contentRevision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })
    const factDecision = { worldGroupId, contentRevision, sourceChapterId: domain.chapterId, candidates }
    const review: NodeFlowReview = { label: target.chapter.title, action: 'adopt', after: { chapterId: domain.chapterId, status: 'candidate', facts: candidates } }
    return { current, action: input.decision, review, factDecision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision: factDecision }) }
  }
  if ('decision' in input && input.decision === 'adopt' && domain?.kind === 'detail' && current.summary.detail) {
    const artifact = candidate.creativeArtifacts?.[candidate.selectedVariantIndex ?? 0]
    if (!artifact || !candidate.authorEditedAfterArtifact && (artifact.status === 'blocked' || artifact.status === 'manual-repair')) throw changed()
    const worldGroupId = flow.worldGroupId ?? null
    const { targets } = await readDetailAuthoringTargetsV1(owner.scope, worldGroupId, node)
    const outline = targets.find(row => row.id === domain.outlineNodeId)
    if (!outline || outline.summary !== domain.chapterSummary) throw changed()
    let draft: ReturnType<typeof parseDetailedOutlineCopilotDraftV1>
    try { draft = parseDetailedOutlineCopilotDraftV1(candidate.output, 'enhanced') }
    catch (error) {
      throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_bf52bfb3d65a38c0edc3f65a', 'Review the exact native detail candidate.'))
    }
    const contentRevision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })
    if (domain.contentRevision && domain.contentRevision.vectorHash !== contentRevision.vectorHash) throw changed()
    const detailDecision = { outlineNodeId: outline.id!, chapterSummary: outline.summary, contentRevision,
      draft: candidate.output, worldGroupId }
    const review: NodeFlowReview = { label: outline.title, action: 'adopt', after: { ...current.summary.detail, draft } }
    return { current, action: input.decision, review, detailDecision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision: detailDecision }) }
  }
  if ('decision' in input && input.decision === 'adopt' && domain?.kind === 'prose' && current.summary.prose) {
    const artifact = candidate.creativeArtifacts?.[candidate.selectedVariantIndex ?? 0]
    if (!artifact || !candidate.authorEditedAfterArtifact && (artifact.status === 'blocked' || artifact.status === 'manual-repair')) throw changed()
    const proseDecision = { snapshot: domain.snapshot, outlineNodeId: domain.outlineNodeId, operation: domain.operation,
      draft: candidate.output, worldGroupId: flow.worldGroupId ?? null }
    const verified = await validateProseCopilotDraftV1({ ...proseDecision, scope: owner.scope }).catch(error => {
      if (error instanceof ProseCopilotStaleError) throw changed()
      throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_5df63e56584f7a894e68d30a', 'Review the native manuscript candidate.'))
    })
    const review: NodeFlowReview = { label: node.title, action: 'adopt', proposedDraft: verified.candidate, after: current.summary.prose }
    return { current, action: input.decision, review, proseDecision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision: proseDecision }) }
  }
  if ('decision' in input && input.decision === 'adopt' && domain?.kind === 'outline' && current.summary.outline) {
    const artifact = candidate.creativeArtifacts?.[candidate.selectedVariantIndex ?? 0]
    if (!artifact || !candidate.authorEditedAfterArtifact && (artifact.status === 'blocked' || artifact.status === 'manual-repair')) throw changed()
    const checked = revalidateOutlineCreativeDraftV1({ draft: candidate.output, snapshot: domain.snapshot, previousArtifact: artifact })
    if (checked.status !== 'ready') throw new McpActionError('invalid_input', checked.issues[0]?.message ?? new ProjectCopyText('/source_09cd1a22e1fd5e0a617b3bde', 'Review the native outline draft.'))
    const outlineDecision = { snapshot: domain.snapshot, parentVolumeId: domain.parentVolumeId, mode: domain.mode,
      draft: candidate.output, worldGroupId: flow.worldGroupId ?? null }
    const review: NodeFlowReview = { label: node.title, action: 'adopt', after: { ...current.summary.outline, items: parseOutlineCandidateDraft(candidate.output) } }
    return { current, action: input.decision, review, outlineDecision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision: outlineDecision }) }
  }
  if ('decision' in input && input.decision === 'adopt' && domain?.kind === 'story-arc') {
    const mutation = domain.mutation ?? { operation: 'create' as const }
    const artifact = candidate.creativeArtifacts?.[candidate.selectedVariantIndex ?? 0]
    if (mutation.operation !== 'create' || !artifact) throw changed()
    if (!candidate.authorEditedAfterArtifact && (artifact.status === 'blocked' || artifact.status === 'manual-repair')) throw changed()
    const kind = domain.requestKind ?? resolveStoryArcRequestKindV1(typeof node.config.request === 'string' ? node.config.request : '')
    const checked = revalidateStoryArcCreativeDraftV1({ draft: candidate.output, snapshot: domain.snapshot, kind, mutation, previousArtifact: artifact })
    if (checked.status !== 'ready') throw new McpActionError('invalid_input', checked.issues[0]?.message ?? new ProjectCopyText('/source_c1295660624a8355b320d766', 'Review the native story arc draft.'))
    const storyArcDecision = { snapshot: domain.snapshot, mutation, draft: candidate.output, worldGroupId: flow.worldGroupId ?? null }
    const review: NodeFlowReview = { label: node.title, action: 'adopt', after: parseStoryArcCandidateDraftForMutationV1(candidate.output, domain.snapshot, mutation) }
    return { current, action: input.decision, review, storyArcDecision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision: storyArcDecision }) }
  }
  if ('decision' in input && input.decision === 'adopt' && domain?.kind === 'character') {
    let profile: ReturnType<typeof parseCharacterCandidateDraft>
    try { profile = parseCharacterCandidateDraft(candidate.output) }
    catch (error) {
      throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_6acdd83f90671edb7bc325cc', 'Review the exact native character profile.'))
    }
    const worldGroupId = flow.worldGroupId ?? null
    const snapshot = { serialized: domain.rosterSnapshot, visibleNames: [] }
    const roster = await readCharacterRosterSnapshot(owner.scope.projectId, worldGroupId, owner.scope)
    try { assertCharacterCopilotRosterV1(roster, snapshot, profile) }
    catch (error) { characterProfileDecisionError(error) }
    const profileDecision = { candidate: profile, worldGroupId, snapshot }
    const review: NodeFlowReview = { label: profile.name, action: 'adopt', after: profile }
    return { current, action: input.decision, review, profileDecision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision: profileDecision }) }
  }
  if ('decision' in input && input.decision === 'adopt' && domain?.kind === 'character-supplement') {
    const { request } = domain.snapshot
    const character = await readCharacterSupplementTargetV1(owner.scope, flow.worldGroupId ?? null, request.characterId).catch(() => { throw mcpUnavailable() })
    let patch: ReturnType<typeof parseCharacterSupplementCandidateDraftV1>['patch']
    try { patch = parseCharacterSupplementCandidateDraftV1(candidate.output, request).patch }
    catch (error) {
      throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_713b71fe3798442a763b0d98', 'Review the exact native character dimensions.'))
    }
    const dimensionDecision = { snapshot: domain.snapshot, draft: candidate.output, worldGroupId: flow.worldGroupId ?? null,
      characterRevision: hashTransaction(character) }
    const review: NodeFlowReview = { label: character.name, action: 'adopt',
      before: Object.fromEntries(request.dimensions.map(key => [key, character[key] ?? ''])), after: patch }
    return { current, action: input.decision, review, dimensionDecision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision: dimensionDecision }) }
  }
  if ('decision' in input && domain?.kind === 'character-relation') {
    const native = await getMcpRelationExtractionRun(owner, domain.producerRunId)
    if (!native.candidate || native.candidate.candidateHash !== domain.candidateHash || native.summary.worldGroupId !== (flow.worldGroupId ?? null)) throw changed()
    if (input.decision === 'adopt') {
      let projected: unknown
      try { projected = JSON.parse(candidate.output) }
      catch { throw changed() }
      if (hashTransaction(projected) !== hashTransaction(native.candidate)) throw changed()
    }
    if (resume && candidate.status === 'adopted') {
      const prior = await readNodeDecisionProof(owner, resume)
      const proof = prior?.receipt.nodeCandidateChange
      if (proof?.action !== 'adopt' || proof.flowId !== input.flowId || proof.runId !== input.runId || proof.nodeId !== input.nodeId
        || prior?.receipt.nodeRelationshipDecision?.runId !== native.summary.runId) throw changed()
    }
    const decision: RelationshipDecision = { runId: domain.producerRunId, candidateHash: domain.candidateHash,
      expectedLastSequence: native.summary.lastSequence, requestKey: input.requestKey,
      decision: resume ? { kind: 'resume', originalOperationId: resume } : input.decision === 'reject' ? { kind: 'reject' }
        : { kind: 'adopt', indexes: native.candidate.relations.flatMap((item, index) => item.isDuplicate ? [] : [index]) } }
    if (decision.decision.kind === 'adopt' && !decision.decision.indexes.length) throw changed()
    const { review: nativeReview } = await previewMcpRelationExtractionDecision(owner, decision)
    const review: NodeFlowReview = { label: node.title, action: decision.decision.kind, before: { nativeRunId: decision.runId }, after: nativeReview.after }
    return { current, action: input.decision, review, relationshipDecision: decision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision }) }
  }
  if ('decision' in input && domain?.kind === 'quality-revision') {
    const { chapter, view } = await readQualityAuthoringRevisionV1({ projectId: owner.scope.projectId,
      scope: owner.scope, worldGroupId: flow.worldGroupId ?? null, node, domain }).catch(() => { throw mcpUnavailable() })
    const native = await readQualityRevisionRunV1({ scope: owner.scope, chapterId: chapter.id!, runId: view.runId })
    const decision = { chapterId: chapter.id!, runId: view.runId, candidateHash: domain.candidateHash, decision: input.decision,
      expectedLastSequence: native.projection.lastSequence, requestKey: input.requestKey }
    const { review: nativeReview, candidate: nativeCandidate } = await previewMcpQualityDecision(owner, decision)
    if (nativeCandidate.outputText !== candidate.output) throw new McpActionError('conflict', new ProjectCopyText('/source_582d04f36d7a7eeda2029edb', 'The node candidate differs from the native verified revision.'))
    const review: NodeFlowReview = { label: node.title, action: input.decision, draft: nativeReview.before, proposedDraft: nativeReview.after,
      after: { chapterId: decision.chapterId, nativeRunId: decision.runId, protectedQuotes: nativeReview.protectedQuotes } }
    return { current, action: input.decision, review, qualityDecision: decision,
      approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow, decision }) }
  }
  if (!current.summary.fieldProducer && !current.summary.characterDimensions && !current.summary.characterProfile && !current.summary.storyArc
    && !current.summary.outline && !current.summary.prose && !current.summary.detail && !current.summary.factExtraction && !current.summary.organization
    && (!current.summary.editableDraft || ('decision' in input && input.decision === 'adopt'))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a29490c05d3e0626652f9228', 'Select a candidate that supports this native action.'))
  }
  const action: 'adopt' | 'reject' | 'revise' = 'decision' in input ? input.decision : 'revise'
  let proposedDraft: string | undefined
  if (!('decision' in input)) {
    if (input.variantIndex !== undefined && candidate.variants?.[input.variantIndex] === undefined) throw mcpUnavailable()
    proposedDraft = input.draft ?? (input.variantIndex === undefined ? undefined : candidate.variants?.[input.variantIndex])
    if (proposedDraft === undefined) throw new McpActionError('invalid_input', new ProjectCopyText('/source_df60664b259b3c170ad32886', 'Submit the edited draft or choose a saved variant.'))
    if (proposedDraft === candidate.output && (input.variantIndex ?? candidate.selectedVariantIndex ?? 0) === (candidate.selectedVariantIndex ?? 0)) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_5fda66131fcd309e7089b706', 'The proposed draft matches the current candidate.'))
    }
  }
  if (action === 'adopt' && candidate.status === 'blocked' && !candidate.authorEditedAfterArtifact) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_2c03267e4a32e995a34f7ffa', 'Repair the blocked native candidate before adoption.'))
  }
  const review: NodeFlowReview = { label: node.title, action, draft: candidate.output, proposedDraft }
  return { current, action, review, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, flow: current.flow }) }
}

function readNodeDecisionProof(owner: Owner, operationId: string) {
  return readMcpSnapshotAuthorProof(owner, operationId, receipt => receipt.nodeRelationshipDecision?.originalOperationId === operationId
    || receipt.nodeCandidateChange?.organization?.originalOperationId === operationId)
}

export async function recoverMcpNodeCandidateChange(owner: Owner, operationId: string, includeInterruptedOrganization = true) {
  const proof = await readNodeDecisionProof(owner, operationId)
  const changed = proof?.receipt.nodeCandidateChange
  if (!proof || !changed) return includeInterruptedOrganization ? recoverMcpNodeOrganizationProgress(owner, operationId) : undefined
  if (changed.organization && !await verifyMcpNodeOrganizationReceipt(owner, changed.organization)) return undefined
  if (proof.receipt.proseDecision && !await recoverMcpQualityDecision(owner, operationId)) return undefined
  const relationship = proof.receipt.nodeRelationshipDecision
  const native = relationship && await recoverMcpRelationExtraction(owner, relationship.runId, relationship.originalOperationId)
  if (relationship && (!native || native.result.candidateHash !== relationship.candidateHash)) return undefined
  return { state: native?.state ?? (changed.action === 'reject' ? 'cancelled' as const : 'committed' as const),
    result: { ...changed, expectedRevision: proof.receipt.postStateHash, snapshotId: proof.snapshotId,
      ...(proof.receipt.proseDecision && { chapterDecision: proof.receipt.proseDecision }), ...(native && { relationshipDecision: native.result }) } }
}

async function readApprovedNodeDecision(transaction: Transaction, input: Revise | Decide, decision: unknown, approvalHash: string) {
  const [flow, run] = await Dexie.Promise.all([transaction.table<NodeFlow, number>(db.nodeFlows.name).get(input.flowId),
    transaction.table<NodeRunRecord, number>(db.nodeRuns.name).get(input.runId)])
  if (!flow || !run || run.flowId !== flow.id || hashTransaction(run) !== input.expectedRevision
    || hashTransaction({ revision: input.expectedRevision, flow, decision }) !== approvalHash) throw changed()
  return { flow, run }
}

function describeNodeDecision(saved: NodeRunRecord, input: Revise | Decide, decision: Decide['decision'],
  ids?: { chapterId?: number; characterId?: number; storyArcIds?: number[]; outlineNodeIds?: number[]; detailedOutlineId?: number;
    factLedger?: { ids: number[]; status: 'candidate'; skippedDuplicate: number }; organization?: Awaited<ReturnType<typeof executeMcpNodeOrganizationDecision>> }) {
  const actual = readAuthoringRunCandidate(saved, input.nodeId)
  if (!actual || (decision === 'adopt' ? actual.status !== 'adopted' || !actual.canonReceipt && !ids?.factLedger?.ids.length && !ids?.organization
    : actual.status !== 'rejected')) throw changed()
  return { postStateHash: hashTransaction(saved), nodeCandidateChange: { flowId: input.flowId, runId: input.runId, nodeId: input.nodeId,
    action: decision, candidateHash: hashTransaction(actual), canonReceipt: actual.canonReceipt, ...ids } }
}

function characterProfileDecisionError(error: unknown): never {
  if (error instanceof CharacterCopilotDuplicateError || error instanceof CharacterCopilotStaleError) throw new McpActionError('conflict', error.message)
  throw error
}

async function applyRelationshipNodeDecision(owner: Owner, auth: McpAuthorization, input: Revise | Decide, operationId: string,
  approvalHash: string, decision: RelationshipDecision) {
  const { scope } = owner
  const originalOperationId = decision.decision.kind === 'resume' ? decision.decision.originalOperationId : operationId
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_a895b2ce0e01d8d1a822c740'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const nodeRelationshipDecision = { runId: decision.runId, candidateHash: decision.candidateHash, originalOperationId }
  const native = await withAuthoringExecutionOwner(input.flowId, () => decideMcpRelationExtraction(owner, auth, decision, operationId, {
    tables: [db.nodeFlows, db.nodeRuns, db.snapshots],
    async record(change, transaction) {
      const { run, flow } = await readApprovedNodeDecision(transaction, input, decision, approvalHash)
      const saved = await recordRelationshipAuthoringNodeDecisionV1({ scope, flow, run, nodeId: input.nodeId, change, transaction })
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, nodeRelationshipDecision,
        changedRecords: change.decision === 'adopt' ? change.rows.length + 1 : 1, changeCount: 1,
        ...describeNodeDecision(saved, input, change.decision) }, transaction)
    },
  }))
  if (native.state === 'committed' && decision.decision.kind === 'resume' && !await readMcpSnapshotAuthorProof(owner, operationId)) {
    const prior = await readNodeDecisionProof(owner, originalOperationId)
    if (!prior?.receipt.nodeCandidateChange || prior.receipt.nodeRelationshipDecision?.runId !== decision.runId) throw changed()
    await db.transaction('rw', db.snapshots, db.projects, async transaction => {
      guardMcpTransaction(auth, transaction)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { ...prior.receipt, operationId, nodeRelationshipDecision }, transaction)
    })
  }
  const result = await recoverMcpNodeCandidateChange(owner, operationId)
  if (!result) throw new ProjectCopyError('/source_a033dc5a4cd2a264d0c712e3', 'The original relationship and node decision could not be verified.')
  return result
}

export async function applyMcpNodeCandidateChange(owner: Owner, auth: McpAuthorization, input: Revise | Decide, operationId: string, approvalHash: string) {
  const preview = await previewMcpNodeCandidateChange(owner, input)
  if (preview.approvalHash !== approvalHash) throw changed()
  if (preview.relationshipDecision) return applyRelationshipNodeDecision(owner, auth, input, operationId, approvalHash, preview.relationshipDecision)
  const { scope } = owner
  if (preview.organizationDecision && 'decision' in input && preview.current.candidate.domain?.kind === 'chapter-organization') {
    const decision = preview.organizationDecision
    const domain = preview.current.candidate.domain
    const assertMayWrite = async () => {
      await assertWorkspaceCommitAuthority(auth)
      await db.transaction('r', [db.nodeFlows, db.nodeRuns], transaction => readApprovedNodeDecision(transaction, input, decision, approvalHash))
    }
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_a28584b216108160c43e1e5d'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    try {
      await withAuthoringExecutionOwner(input.flowId, async () => {
        const original = await executeMcpNodeOrganizationDecision(owner, input, domain, operationId, decision, assertMayWrite)
        await db.transaction('rw', scopeTransactionTables(db.nodeFlows, db.nodeRuns, db.snapshots), async transaction => {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
          const { flow, run } = await readApprovedNodeDecision(transaction, input, decision, approvalHash)
          const saved = await recordChapterContinuityAuthoringNodeAdoptionV1({ scope, flow, run, nodeId: input.nodeId,
            chapterId: domain.chapterId, kind: domain.kind, transaction })
          const written = Object.values(original.written).reduce((total, count) => total + count, 0)
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: written + 1, changeCount: 1,
            ...describeNodeDecision(saved, input, 'adopt', { chapterId: domain.chapterId, organization: original }) }, transaction)
        })
      })
    } catch (error) {
      const pending = await recoverMcpNodeOrganizationProgress(owner, decision.previous?.operationId ?? operationId)
      if (!pending) throw error
      return pending
    }
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new ProjectCopyError('/source_9af9dac7482fdde76661e7c6', 'The original manuscript organization receipt could not be verified.')
    return result
  }
  if (preview.factDecision) {
    const decision = preview.factDecision
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_067932a3081bf7e716e7deac'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    const tables = scopeTransactionTables(...contentRevisionTableSpecsV1().map(spec => spec.table), db.worldGroups, db.nodeRuns, db.nodeFlows, db.snapshots)
    await withAuthoringExecutionOwner(input.flowId, () => db.transaction('rw', tables, async transaction => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const { flow, run } = await readApprovedNodeDecision(transaction, input, decision, approvalHash)
      if (!(await verifyWorkspaceContentRevisionV1(decision.contentRevision, { scope, worldGroupId: decision.worldGroupId, transaction })).fresh) throw changed()
      await Dexie.Promise.resolve(adoptFactCandidates({ projectId: scope.projectId, scope, ...decision }, {
        transaction,
        async record(rows, result) {
          if (!rows.length) throw new McpActionError('conflict', new ProjectCopyText('/source_1d4e2bc36957dc579e025da3', 'These facts already exist as ledger candidates.'))
          const saved = await recordChapterContinuityAuthoringNodeAdoptionV1({ scope, flow, run, nodeId: input.nodeId,
            chapterId: decision.sourceChapterId, kind: 'facts', transaction })
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: rows.length + 1, changeCount: 1,
            ...describeNodeDecision(saved, input, 'adopt', { chapterId: decision.sourceChapterId,
              factLedger: { ids: rows.map(row => row.id!), status: 'candidate', skippedDuplicate: result.skippedDuplicate } }) }, transaction)
        },
      }))
    }))
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new ProjectCopyError('/source_339fcfb03250f57f82675be8', 'The original fact ledger candidates and node decision could not be verified.')
    return result
  }
  if (preview.detailDecision) {
    const decision = preview.detailDecision
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_d083b84b20e229b3b7682c95'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    await withAuthoringExecutionOwner(input.flowId, () => adoptDetailAuthoringCandidateV1({ scope, ...decision,
      authority: {
        tables: [db.nodeRuns, db.nodeFlows, db.snapshots],
        async assertCurrent(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
          await readApprovedNodeDecision(transaction, input, decision, approvalHash)
        },
        async record(detail, previousId, adopted, transaction) {
          const { flow, run } = await readApprovedNodeDecision(transaction, input, decision, approvalHash)
          const saved = await recordDetailAuthoringNodeAdoptionV1({ scope, flow, run, nodeId: input.nodeId, detail, previousId, adopted, transaction })
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 2, changeCount: 1,
            ...describeNodeDecision(saved, input, 'adopt', { detailedOutlineId: detail.id }) }, transaction)
        },
      },
    })).catch(error => {
      if (error instanceof DetailAuthoringStaleError) throw changed()
      throw error
    })
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new ProjectCopyError('/source_a27ed6870eb637ac6cc8bd59', 'The original detailed outline and node decision could not be verified.')
    return result
  }
  if (preview.proseDecision) {
    const decision = preview.proseDecision
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_79fcd140f5b762dff22a7235'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    await withAuthoringExecutionOwner(input.flowId, () => adoptRestoredProseCandidate({ projectId: scope.projectId, scope, ...decision,
      authority: {
        tables: [db.nodeRuns, db.nodeFlows, db.snapshots],
        async assertCurrent(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
          await readApprovedNodeDecision(transaction, input, decision, approvalHash)
        },
        async record(chapter, adopted, transaction) {
          const { flow, run } = await readApprovedNodeDecision(transaction, input, decision, approvalHash)
          const saved = await recordProseAuthoringNodeAdoptionV1({ scope, flow, run, nodeId: input.nodeId, chapter, adopted, transaction })
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 2, changeCount: 1,
            ...describeNodeDecision(saved, input, 'adopt', { chapterId: chapter.id }) }, transaction)
        },
      },
    })).catch(error => {
      if (error instanceof ProseCopilotStaleError) throw changed()
      throw error
    })
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new ProjectCopyError('/source_1695e8d4a10dfb97928df1d8', 'The original native chapter and node decision could not be verified.')
    return result
  }
  if (preview.outlineDecision) {
    const decision = preview.outlineDecision
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_742bbb83e3789d7687e54db7'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    await withAuthoringExecutionOwner(input.flowId, () => adoptRestoredOutlineCandidate({ projectId: scope.projectId, scope, ...decision,
      authority: {
        tables: [db.nodeRuns, db.nodeFlows, db.snapshots],
        async assertCurrent(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
          await readApprovedNodeDecision(transaction, input, decision, approvalHash)
        },
        async record(rows, adopted, transaction) {
          const { flow, run } = await readApprovedNodeDecision(transaction, input, decision, approvalHash)
          const saved = await recordOutlineAuthoringNodeAdoptionV1({ scope, flow, run, nodeId: input.nodeId, rows, adopted, transaction })
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: rows.length + 1, changeCount: 1,
            ...describeNodeDecision(saved, input, 'adopt', { outlineNodeIds: rows.map(row => row.id!) }) }, transaction)
        },
      },
    })).catch(error => {
      if (error instanceof OutlineCopilotStaleError) throw changed()
      throw error
    })
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new ProjectCopyError('/source_d7ff7f175e30dd619d2a442e', 'The original outline rows and node decision could not be verified.')
    return result
  }
  if (preview.storyArcDecision) {
    const decision = preview.storyArcDecision
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_10699c334ad46b863b24fec0'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    await withAuthoringExecutionOwner(input.flowId, () => adoptRestoredStoryArcCandidate({ projectId: scope.projectId, scope, ...decision,
      authority: {
        tables: [db.nodeRuns, db.nodeFlows, db.snapshots],
        async assertCurrent(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
          await readApprovedNodeDecision(transaction, input, decision, approvalHash)
        },
        async record(rows, adopted, transaction) {
          const { flow, run } = await readApprovedNodeDecision(transaction, input, decision, approvalHash)
          const saved = await recordStoryArcAuthoringNodeAdoptionV1({ scope, flow, run, nodeId: input.nodeId, rows, adopted, transaction })
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: rows.length + 1, changeCount: 1,
            ...describeNodeDecision(saved, input, 'adopt', { storyArcIds: rows.map(row => row.id!) }) }, transaction)
        },
      },
    })).catch(error => {
      if (error instanceof StoryArcCopilotStaleError) throw changed()
      throw error
    })
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new ProjectCopyError('/source_3deb95431293f98b5cbd66e5', 'The original story arcs and node decision could not be verified.')
    return result
  }
  if (preview.profileDecision) {
    const decision = preview.profileDecision
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_c96d102e5c04f8abe98c0ac7'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    await withAuthoringExecutionOwner(input.flowId, () => adoptCharacterCopilotCandidate({ projectId: scope.projectId, scope, ...decision,
      authority: {
        tables: [db.nodeRuns, db.nodeFlows, db.snapshots],
        async assertCurrent(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
          await readApprovedNodeDecision(transaction, input, decision, approvalHash)
        },
        async record(character, adopted, transaction) {
          const { flow, run } = await readApprovedNodeDecision(transaction, input, decision, approvalHash)
          const saved = await recordNewCharacterAuthoringNodeAdoptionV1({ scope, flow, run, nodeId: input.nodeId, character, adopted, transaction })
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 2, changeCount: 1,
            ...describeNodeDecision(saved, input, 'adopt', { characterId: character.id }) }, transaction)
        },
      },
    })).catch(characterProfileDecisionError)
    await useCharacterStore.getState().loadAll(scope)
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new ProjectCopyError('/source_c0c1db33a373b927c26d7661', 'The original new character and node adoption could not be verified.')
    return result
  }
  if (preview.dimensionDecision) {
    const decision = preview.dimensionDecision
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_6ede47918a6c38d27b3e2912'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    await withAuthoringExecutionOwner(input.flowId, () => adoptRestoredCharacterSupplementCandidateV1({ projectId: scope.projectId, scope, ...decision,
      authority: {
        tables: [db.nodeRuns, db.nodeFlows, db.snapshots],
        async assertCurrent(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
          await readApprovedNodeDecision(transaction, input, decision, approvalHash)
          const character = await transaction.table(db.characters.name).get(decision.snapshot.request.characterId)
          if (!character || hashTransaction(character) !== decision.characterRevision) throw changed()
        },
        async record(actual, transaction) {
          const { flow, run } = await readApprovedNodeDecision(transaction, input, decision, approvalHash)
          const saved = await recordCharacterSupplementAuthoringNodeAdoptionV1({ scope, flow, run, nodeId: input.nodeId, ...actual, transaction })
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 2, changeCount: 1,
            ...describeNodeDecision(saved, input, 'adopt') }, transaction)
        },
      },
    })).catch(error => {
      if (error instanceof CharacterSupplementCopilotStaleError) throw changed()
      throw error
    })
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new ProjectCopyError('/source_d71e4614685c1791d2721fb5', 'The original character and node adoption could not be verified.')
    return result
  }
  if (preview.qualityDecision) {
    const qualityDecision = preview.qualityDecision
    await withAuthoringExecutionOwner(input.flowId, () => decideMcpQualityRevision(owner, auth, qualityDecision, operationId, {
      tables: [db.nodeFlows, db.nodeRuns],
      async record(decision, transaction, adopted) {
        const { flow, run } = await readApprovedNodeDecision(transaction, input, qualityDecision, approvalHash)
        const saved = await Dexie.Promise.resolve(recordQualityAuthoringNodeDecisionV1({ scope, flow, run, nodeId: input.nodeId, transaction,
          chapterId: decision.chapterId, candidateHash: decision.candidateHash, decision: decision.decision, adopted }))
        return describeNodeDecision(saved, input, decision.decision)
      },
    }))
    const result = await recoverMcpNodeCandidateChange(owner, operationId)
    if (!result) throw new ProjectCopyError('/source_a6c595bdd6e99ecc2904f809', 'The native chapter and node decision could not be verified.')
    return result
  }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_d2f102af893ba9e764e2a2a1'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: NodeCandidateWriteAuthority = {
    assertCurrent: async (transaction = Dexie.currentTransaction ?? undefined) => {
      if (transaction) guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const flows = transaction?.table<NodeFlow, number>(db.nodeFlows.name) ?? db.nodeFlows
      const runs = transaction?.table<NodeRunRecord, number>(db.nodeRuns.name) ?? db.nodeRuns
      const [flow, run] = await Dexie.Promise.all([flows.get(input.flowId), runs.get(input.runId)])
      if (!flow || !run || run.flowId !== flow.id) throw changed()
      if (hashTransaction({ revision: hashTransaction(run), flow }) !== approvalHash) throw changed()
    },
    record: async (saved, transaction) => {
      const actual = readAuthoringRunCandidate(saved, input.nodeId)
      if (!actual || (preview.action === 'adopt' && (actual.status !== 'adopted' || !actual.canonReceipt))
        || (preview.action === 'reject' && actual.status !== 'rejected')
        || (preview.action === 'revise' && actual.output !== preview.review.proposedDraft)
        || ('variantIndex' in input && input.variantIndex !== undefined && actual.selectedVariantIndex !== input.variantIndex)) {
        throw new ProjectCopyError('/source_79d9a400b3f11e555754774b', 'The original native candidate change could not be verified.')
      }
      const candidateHash = hashTransaction(actual)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: preview.action === 'adopt' ? 2 : 1,
        changeCount: 1, postStateHash: hashTransaction(saved), nodeCandidateChange: {
          flowId: input.flowId, runId: input.runId, nodeId: input.nodeId, action: preview.action, candidateHash, canonReceipt: actual.canonReceipt,
        } }, transaction)
    },
  }
  const common = { scope, flow: preview.current.flow, runId: input.runId, nodeId: input.nodeId, authority }
  if ('decision' in input) {
    if (input.decision === 'adopt') await adoptAuthoringCandidate({ ...common, output: preview.current.candidate.output })
    else await reviseAuthoringCandidate({ ...common, reject: true })
  } else await reviseAuthoringCandidate({ ...common, output: input.draft, selectedVariantIndex: input.variantIndex })
  const result = await recoverMcpNodeCandidateChange(owner, operationId)
  if (!result || !('snapshotId' in result.result) || result.result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_56e45bfc4c8c5825fd90252b', 'The original native candidate receipt could not be verified.')
  return result
}
