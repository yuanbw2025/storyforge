import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import * as design from '../ttrpg/open-authoring-design'
import type { WorkspaceOwnershipResolution as Owner } from '../workspace/ownership'
import {
  assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readMcpTtrpgDraft } from './ttrpg-authoring'

type DesignCommand = Extract<ParsedMcpTool, { name:
  | 'storyforge_ttrpg_design_generate' | 'storyforge_ttrpg_design_read' | 'storyforge_ttrpg_design_resolve' }>
const category = 'authoring.ttrpg-open-design'
const step = design.TTRPG_OPEN_DESIGN_STEP_V1
export type DesignWitness = { runId: number; kind: 'generate' | 'dismiss' | 'recover-original' | 'recover-adoption' }
  | { runId: number; kind: 'adopt'; intentHash: string }

function stale(): never {
  throw new McpActionError('conflict', new ProjectCopyText('/source_9a240298aaa9e09983a50a66', 'The open campaign design, source, or selection changed. Read the original request again.'))
}

async function readRun(owner: Owner, runId: number) {
  if (owner.work.kind !== 'ttrpg') throw mcpUnavailable()
  const { scope } = owner
  const snapshot = await readAgentRunV1(scope, runId)
  const binding = snapshot.contract.executionBindings?.[0]
  const profile = binding && design.ttrpgOpenDesignProfileForSkillV1(binding.skillId)
  if (snapshot.contract.executionBindings?.length !== 1 || binding?.stepId !== step || !profile ||
    binding.formalEntry?.entryId !== profile.entryId || snapshot.run.productBuildId != null || snapshot.run.productRuntimeSessionId != null) {
    throw mcpUnavailable()
  }
  const event = snapshot.events.find(event => event.type === 'evidence.artifact.recorded'
    && event.payload.stepId === step && event.payload.artifactKind === 'raw-response')
  const responseHash = event?.type === 'evidence.artifact.recorded' ? event.payload.contentHash : null
  const adoption = await design.readTtrpgOpenAuthoringDesignAdoptionV1({ scope, runId })
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const summary = {
    runId, status: state, lastSequence, receiptHash: terminalReceiptHash ?? null, responseHash,
    candidateHash: snapshot.projection.steps[step]?.candidateHash ?? null,
    adoption: adoption && { candidateHash: adoption.candidateHash, intentHash: adoption.intentHash, adoptionHash: adoption.adoptionHash,
      targetRevision: adoption.targetRevision, adoptedAt: adoption.adoptedAt, postStateHash: adoption.postStateHash },
  }
  return { summary, adoption }
}

export async function listMcpTtrpgDesigns(owner: Owner, runId?: number) {
  if (owner.work.kind !== 'ttrpg') throw mcpUnavailable()
  if (runId) return (await readRun(owner, runId)).summary
  const runs = await design.listTtrpgOpenAuthoringDesignRunsV1(owner.scope)
  return { runs: runs.map(row => ({ runId: row.id, status: row.status, updatedAt: row.updatedAt })) }
}

async function context(owner: Owner, command: DesignCommand) {
  const { scope } = owner
  const { current } = await readMcpTtrpgDraft(owner)
  const title = current.title
  if (command.name === 'storyforge_ttrpg_design_generate') {
    if (current.expectedRevision !== command.args.expectedRevision) stale()
    const request = design.parseTtrpgOpenAuthoringDesignRequestV1({ schema: 'storyforge.ttrpg-open-authoring-design-request',
      version: 1, instruction: command.args.instruction, sections: command.args.sections })
    const { source } = await design.prepareTtrpgOpenAuthoringDesignSourceV1({ scope, revision: current.revision })
    const review = { title, request, draft: current, worldHash: source.worldReference.releaseHash,
      ruleHash: source.rulePackHash, selectionHash: source.selectionHash, maximumOutputTokens: design.ttrpgOpenDesignProfileV1(request.sections).maxOutputTokens }
    return { review, request }
  }
  const { runId, expectedLastSequence } = command.args
  const { summary, adoption } = await readRun(owner, runId)
  if (summary.lastSequence !== expectedLastSequence) stale()
  if (command.name === 'storyforge_ttrpg_design_read') {
    const { artifact, contentHash } = command.args
    if ((artifact === 'original' ? summary.responseHash : summary.candidateHash) !== contentHash) stale()
    const original = artifact === 'original'
    const content = original
      ? await readAgentRunArtifactExactV1({ projectId: scope.projectId, artifactKind: 'raw-response', contentHash })
      : JSON.stringify(await design.readTtrpgOpenAuthoringDesignReviewV1({ scope, runId }))
    return { review: { title, summary, artifact, contentHash }, content }
  }
  const { decision } = command.args
  if (decision.kind !== 'adopt') {
    if ((decision.kind === 'recover-adoption') !== Boolean(adoption)) stale()
    if (decision.kind === 'dismiss' && ['paused', 'running', 'recovering'].includes(summary.status) && !decision.acknowledgeUnknown) stale()
    return { review: { title, summary, decision } }
  }
  if (summary.candidateHash !== decision.candidateHash || adoption || summary.status !== 'awaiting_confirmation') stale()
  const review = await design.readTtrpgOpenAuthoringDesignReviewV1({ scope, runId })
  if (!review.current || !review.adoptionAllowed || !review.candidate.proposals) stale()
  const selected = design.composeTtrpgOpenAuthoringDesignV1(review.candidate.proposals, decision.selection, {
    request: review.request, base: review.source.settings.openAuthoring, ruleRefs: review.ruleRefs, readWorldResourceKeys: review.readWorldResourceKeys,
  })
  const intentHash = await hashCanonicalValue({ candidateHash: decision.candidateHash, selection: decision.selection,
    confirmedFactKeys: [...decision.confirmedFactKeys].sort() })
  return { review: { title, summary, decision, selected }, intentHash }
}

export async function prepareMcpTtrpgDesign(owner: Owner, command: DesignCommand) {
  const { review } = await context(owner, command)
  return { review, hash: await hashCanonicalValue(review),
    model: command.name === 'storyforge_ttrpg_design_generate' ? await captureMcpModel(category, owner.scope.projectId) : undefined }
}

export async function recoverMcpTtrpgDesign(owner: Owner, witness: DesignWitness) {
  const { summary: result } = await readRun(owner, witness.runId)
  if (witness.kind === 'adopt' && result.adoption?.intentHash === witness.intentHash) return { state: 'committed' as const, result }
  if (witness.kind === 'recover-adoption' && result.adoption && result.receiptHash) return { state: 'completed' as const, result }
  if (witness.kind === 'dismiss' && result.status === 'cancelled') return { state: 'committed' as const, result }
  if (witness.kind === 'generate' || witness.kind === 'recover-original') {
    if (result.candidateHash) return { state: 'candidate_ready' as const, result }
    if (result.status === 'cancelled' || result.status === 'failed') return { state: result.status, result }
  }
  return { state: 'needs_verification' as const, result }
}

export async function executeMcpTtrpgDesign(owner: Owner, auth: McpAuthorization, command: DesignCommand, approved: string,
  model: McpCapturedModel | undefined, signal: AbortSignal, bind: (witness: DesignWitness) => Promise<void>) {
  const { scope } = owner
  const checked = await context(owner, command)
  if (await hashCanonicalValue(checked.review) !== approved) stale()
  await assertWorkspaceCommitAuthority(auth)
  if (command.name === 'storyforge_ttrpg_design_read') {
    if (typeof checked.content !== 'string') stale()
    return { content: checked.content }
  }
  let witness: DesignWitness
  if (command.name === 'storyforge_ttrpg_design_generate') {
    if (!checked.request || !('draft' in checked.review)) stale()
    const aiConfig = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_d6d3387ce2bf683dd0a0bdda', 'Configure the campaign design model in StoryForge.'))
    const generated = await design.generateTtrpgOpenAuthoringDesignCandidateV1({
      scope, request: checked.request, revision: checked.review.draft.revision, aiConfig, signal,
      onPrepared: runId => bind({ kind: 'generate', runId }),
      async assertModelAuthority(config) {
        await assertMcpActualModel([model], config, category)
        const { current } = await readMcpTtrpgDraft(await readAuthorizedWorkspace(auth))
        if (current.expectedRevision !== command.args.expectedRevision) stale()
      },
    })
    witness = { runId: generated.runId, kind: 'generate' }
  } else {
    const { runId, decision } = command.args
    if (decision.kind === 'adopt') {
      if (!checked.intentHash) stale()
      witness = { runId, kind: 'adopt', intentHash: checked.intentHash }
      await bind(witness)
      await design.adoptTtrpgOpenAuthoringDesignV1({ scope, runId, candidateHash: decision.candidateHash, selection: decision.selection,
        confirmedFactKeys: decision.confirmedFactKeys, confirmation: 'confirm-design-selection-v1',
        async assertCommitAuthority(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
        },
      })
    } else {
      witness = { runId, kind: decision.kind }
      await bind(witness)
      await assertWorkspaceCommitAuthority(auth)
      if (decision.kind === 'recover-original') await design.recoverTtrpgOpenDesignOriginalReceiptV1({ scope, runId })
      else if (decision.kind === 'recover-adoption') await design.reconcileTtrpgOpenAuthoringDesignAdoptionV1({ scope, runId })
      else await design.dismissTtrpgOpenAuthoringDesignRequestV1({ scope, runId, confirmation: 'discard-design-request-v1',
        acknowledgeUnknown: decision.acknowledgeUnknown })
    }
  }
  return recoverMcpTtrpgDesign(await readAuthorizedWorkspace(auth), witness)
}
