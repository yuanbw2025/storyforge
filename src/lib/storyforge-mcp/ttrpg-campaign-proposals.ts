import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { readAgentRunV1 } from '../agent/run/event-store'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { executeProductProductionCommand } from '../product-production/commands'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { readProductProductionDetailsV1 } from '../product-production/service'
import { applyTtrpgCampaignDesignToBriefV2, changeTtrpgCampaignSelectionV2, resolveTtrpgCampaignDesignV2,
  TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2 } from '../ttrpg/campaign-proposal'
import { generateTtrpgCampaignProposalCandidateV2, ttrpgCampaignDesignFromProposalCandidateV2, TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2,
  type TtrpgCampaignProposalCandidateV2 } from '../ttrpg/campaign-proposal-harness'
import type { TtrpgCampaignDesignV2 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readMcpProductCommand, requireMcpProduction } from './production'
import { readMcpReceipt } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_ttrpg_campaign_proposals_generate']
type Get = McpToolArguments['storyforge_ttrpg_campaign_proposals_get']
type Read = McpToolArguments['storyforge_ttrpg_campaign_proposals_read']
type Change = McpToolArguments['storyforge_ttrpg_campaign_proposals_change']
type Head = Pick<Start, 'productionId' | 'expectedStateRevision' | 'briefHash' | 'designHash'>
export type TtrpgCampaignProposalWitness = Head & { worldReleaseId: number; worldContentHash: string }
export type TtrpgCampaignProposalReview = { title: string; action: 'generate' | Read['artifact']['kind'] | Change['change']['kind'];
  revision: number; hash: string; text?: string }
const category = 'authoring.ttrpg-campaign'
const stepId = TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_68a68a20481084c6b04980e0', 'Read the current scripted campaign Brief and exact proposal evidence again.'))

async function campaignTarget(owner: Owner, productionId: number, expected?: Head) {
  if ((await requireMcpProduction(owner, productionId)).productType !== 'ttrpg') throw mcpUnavailable()
  const details = await readProductProductionDetailsV1(owner.scope, productionId, ['ttrpg'])
  if (!details.brief) throw mcpUnavailable()
  const brief = parseProductProductionBriefV3(details.brief.briefJson)
  const design = brief.ttrpg?.campaignDesign
  if (brief.ttrpgOpen || !brief.ttrpg || !design || design.sourceWorldContentHash !== details.brief.sourceWorldContentHash) throw mcpUnavailable()
  const head = { productionId, expectedStateRevision: details.production.stateRevision, briefHash: details.brief.briefHash,
    designHash: await hashCanonicalValue(design) }
  if (expected && (expected.expectedStateRevision !== head.expectedStateRevision || expected.briefHash !== head.briefHash
    || expected.designHash !== head.designHash)) throw changed()
  const review = (action: TtrpgCampaignProposalReview['action'], hash: string, text?: string): TtrpgCampaignProposalReview =>
    ({ action, title: details.production.title, revision: details.brief!.revision, hash, text })
  return { details, brief, scripted: brief.ttrpg, design, head, review }
}

export async function readMcpTtrpgCampaignProposalOptions(owner: Owner, productionId: number) {
  const { details, brief, design, head } = await campaignTarget(owner, productionId)
  return { ...head, title: details.production.title, revision: details.brief!.revision, editable: !details.build,
    worldReleaseId: brief.source.worldReleaseId, worldContentHash: design.sourceWorldContentHash,
    origin: design.origin, selection: { baseProposalKey: design.selection.baseProposalKey, sectionSources: design.selection.sectionSources,
      lockedSections: design.selection.lockedSections, confirmed: design.selection.confirmed },
    proposalKeys: design.proposals.map(row => row.proposalKey), candidateEvidence: design.candidateEvidence }
}

async function generationTarget(owner: Owner, input: Start) {
  const target = await campaignTarget(owner, input.productionId, input)
  if (target.details.build) throw changed()
  const sections = input.sections ?? TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.filter(section => !target.design.selection.lockedSections.includes(section))
  if (!sections.length || new Set(sections).size !== sections.length || sections.some(section => target.design.selection.lockedSections.includes(section)))
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_8ec65dfef26e492cea4b0ed6', 'Choose one or more distinct unlocked campaign sections.'))
  return { ...target, sections, witness: { ...target.head, worldReleaseId: target.brief.source.worldReleaseId,
    worldContentHash: target.design.sourceWorldContentHash }, approved: target.review('generate', await hashCanonicalValue({ head: target.head, sections }),
      [target.scripted.naturalLanguageInstruction, sections.join(' · ')].join('\n\n')) }
}

export async function previewMcpTtrpgCampaignProposalStart(owner: Owner, input: Start) {
  const { approved } = await generationTarget(owner, input)
  return { review: approved, model: await captureMcpModel(category, owner.scope.projectId) }
}

async function inspectCampaignRun(owner: Owner, auth: McpAuthorization, input: Get) {
  const production = await requireMcpProduction(owner, input.productionId)
  if (production.productType !== 'ttrpg') throw mcpUnavailable()
  const start = await readMcpReceipt(auth.scopeKey, input.startOperationId)
  if (start?.name !== 'storyforge_ttrpg_campaign_proposals_generate' || start.nativeProductionId !== input.productionId
    || !start.nativeRunId || start.nativeTtrpgCampaignProposal?.productionId !== input.productionId) throw mcpUnavailable()
  const witness = start.nativeTtrpgCampaignProposal
  const runId = start.nativeRunId
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.run.productRuntimeSessionId != null || !snapshot.contract.executionBindings?.some(row => row.stepId === stepId
    && row.skillId === 'product-production.ttrpg-campaign-proposals.v2')) throw mcpUnavailable()
  const responseHashes = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded'
    && event.payload.stepId === stepId && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  const saved = await readLatestVerifiedAgentRunCheckpointV1(owner.scope, runId, { owner: 'work' }).catch(() => undefined)
  const candidate = saved?.resumePayload as TtrpgCampaignProposalCandidateV2 | undefined
  if (candidate) {
    const { candidateHash, ...body } = candidate
    if (candidate.schema !== 'storyforge.ttrpg-campaign-proposal-candidate' || candidate.version !== 2 || candidate.portable !== false
      || candidate.runId !== runId || candidate.worldReleaseId !== witness.worldReleaseId || candidate.worldContentHash !== witness.worldContentHash
      || saved?.snapshot.projection.lastSequence !== snapshot.projection.lastSequence || await hashCanonicalValue(body) !== candidateHash
      || !snapshot.events.some(row => row.type === 'candidate.persisted' && row.payload.stepId === stepId && row.payload.candidateHash === candidateHash))
      throw mcpUnavailable()
  }
  return { snapshot, candidate, witness, runId, responseHashes }
}

export async function getMcpTtrpgCampaignProposalRun(owner: Owner, auth: McpAuthorization, input: Get) {
  const { runId, snapshot, candidate, responseHashes } = await inspectCampaignRun(owner, auth, input)
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const result = { ...input, runId, nativeStatus: state, lastSequence, candidateHash: candidate?.candidateHash ?? null,
    receiptHash: terminalReceiptHash ?? null, responseHashes, regeneratedSections: candidate?.regeneratedSections ?? [] }
  if (state === 'completed' && candidate && terminalReceiptHash) return { state: 'candidate_ready' as const, result }
  if (state === 'failed' || state === 'cancelled') return { state, result }
  return { state: 'needs_verification' as const, result }
}

export async function executeMcpTtrpgCampaignProposalStart(owner: Owner, auth: McpAuthorization, input: Start, startOperationId: string,
  approved: TtrpgCampaignProposalReview, model: McpCapturedModel | undefined,
  bind: (runId: number, witness: TtrpgCampaignProposalWitness) => Promise<void>) {
  const target = await generationTarget(owner, input)
  if (canonicalStringify(target.approved) !== canonicalStringify(approved)) throw changed()
  const config = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_96f744d663c2afe00e8e3c32', 'Configure the approved campaign proposal model in StoryForge.'))
  const { scripted, brief, design, sections, witness } = target
  let runId: number | undefined
  let authorityError: unknown
  try {
    await generateTtrpgCampaignProposalCandidateV2({ scope: owner.scope, worldReleaseId: brief.source.worldReleaseId, sourcePurpose: brief.source.sourcePurpose,
      objective: scripted.naturalLanguageInstruction, seed: { title: scripted.campaign.title, background: scripted.campaign.background,
        coreConflict: scripted.campaign.coreConflict, opening: scripted.story.openingScene, structure: scripted.story.structure },
      aiConfig: config, priorDesign: design, regenerateSections: sections, signal: auth.signal,
      onRunCreated: async id => { await bind(id, witness); runId = id },
      assertModelAuthority: async actual => {
        try {
          await assertMcpActualModel([model], actual, category)
          await generationTarget(await readAuthorizedWorkspace(auth), input)
        } catch (error) { authorityError = error; throw error }
      },
    })
  } catch (error) {
    if (authorityError) throw authorityError
    if (!runId) throw error
  }
  return getMcpTtrpgCampaignProposalRun(await readAuthorizedWorkspace(auth), auth, { productionId: input.productionId, startOperationId })
}

async function exactCandidate(owner: Owner, auth: McpAuthorization, productionId: number, selection: {
  startOperationId: string; expectedLastSequence: number; candidateHash: string
}) {
  const run = await inspectCampaignRun(owner, auth, { productionId, startOperationId: selection.startOperationId })
  if (run.snapshot.projection.lastSequence !== selection.expectedLastSequence || run.snapshot.projection.state !== 'completed'
    || !run.candidate || run.candidate.candidateHash !== selection.candidateHash) throw changed()
  return { ...run, candidate: run.candidate }
}

export async function prepareMcpTtrpgCampaignProposalRead(owner: Owner, auth: McpAuthorization, input: Read) {
  const target = await campaignTarget(owner, input.productionId, input)
  const { artifact } = input
  if (artifact.kind === 'brief') return { review: target.review('brief', target.head.designHash),
    content: JSON.stringify(target.design), filename: 'storyforge-scripted-campaign-design.json', mime: 'application/json' }
  if (artifact.kind === 'candidate') {
    const { candidate, runId } = await exactCandidate(owner, auth, input.productionId, artifact)
    return { review: target.review('candidate', candidate.candidateHash),
      content: JSON.stringify(candidate), filename: `storyforge-scripted-campaign-${runId}.json`, mime: 'application/json' }
  }
  const { snapshot, runId, responseHashes } = await inspectCampaignRun(owner, auth, { productionId: input.productionId, startOperationId: artifact.startOperationId })
  if (snapshot.projection.lastSequence !== artifact.expectedLastSequence) throw changed()
  if (!responseHashes.includes(artifact.responseHash)) throw mcpUnavailable()
  const raw = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: artifact.responseHash })
  return { review: target.review('original', artifact.responseHash),
    content: raw, filename: `storyforge-scripted-campaign-original-${runId}.txt`, mime: 'text/plain' }
}

export async function prepareMcpTtrpgCampaignProposalChange(owner: Owner, auth: McpAuthorization, input: Change) {
  const target = await campaignTarget(owner, input.productionId, input)
  if (target.details.build) throw changed()
  const { change } = input
  let design: TtrpgCampaignDesignV2
  if (change.kind === 'stage') {
    const { candidate, witness } = await exactCandidate(owner, auth, input.productionId, change)
    if (witness.briefHash !== target.head.briefHash || witness.designHash !== target.head.designHash
      || witness.expectedStateRevision !== target.head.expectedStateRevision) throw changed()
    design = ttrpgCampaignDesignFromProposalCandidateV2(candidate)
  } else {
    try { design = changeTtrpgCampaignSelectionV2(target.design, change) }
    catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_9fc957894421b31f50ac0494', 'This source or selection is unavailable in the current campaign design.')) }
  }
  const brief = applyTtrpgCampaignDesignToBriefV2(target.brief, design)
  const designHash = await hashCanonicalValue(design)
  const text = JSON.stringify({ selection: design.selection, content: resolveTtrpgCampaignDesignV2(design) }, null, 2)
  return { target, brief, designHash, review: target.review(change.kind, designHash, text) }
}

export async function recoverMcpTtrpgCampaignProposalChange(owner: Owner, productionId: number, operationId: string, designHash: string) {
  const native = await readMcpProductCommand(owner, productionId, operationId)
  if (!native || native.row.productType !== 'ttrpg' || native.command.type !== 'save-brief-revision') return undefined
  if (native.command.status !== 'succeeded') return { state: 'conflict' as const, result: { productionId, errorCode: native.command.errorCode } }
  const result = JSON.parse(native.command.resultJson)
  if (typeof result.briefRevision !== 'number' || typeof result.briefHash !== 'string') return undefined
  const saved = await db.productProductionBriefs.where('[productionId+revision]').equals([productionId, result.briefRevision]).first()
  if (!saved || saved.briefHash !== result.briefHash || !await assertRecordInScope(owner.scope, 'productProductionBriefs', saved, { owner: 'work' })) return undefined
  const brief = parseProductProductionBriefV3(saved.briefJson)
  const design = brief.ttrpg?.campaignDesign
  if (!design || await hashCanonicalValue(design) !== designHash) return undefined
  return { state: 'committed' as const, result: { productionId, nativeCommandId: native.command.commandId, designHash,
    briefRevision: saved.revision, briefHash: saved.briefHash, selection: design.selection, candidateEvidence: design.candidateEvidence,
    unresolvedDecisionKeys: brief.unresolvedDecisionKeys } }
}

export async function executeMcpTtrpgCampaignProposalChange(owner: Owner, auth: McpAuthorization, input: Change, operationId: string,
  approved: TtrpgCampaignProposalReview, bind: (expectedDesignHash: string) => Promise<void>) {
  const prepared = await prepareMcpTtrpgCampaignProposalChange(owner, auth, input)
  if (canonicalStringify(prepared.review) !== canonicalStringify(approved)) throw changed()
  await bind(prepared.designHash)
  await executeProductProductionCommand({ scope: owner.scope, productionId: input.productionId,
    command: { type: 'save-brief-revision', commandId: operationId, expectedStateRevision: input.expectedStateRevision,
      parentRevision: prepared.target.details.production.currentBriefRevision, brief: prepared.brief },
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  return await recoverMcpTtrpgCampaignProposalChange(await readAuthorizedWorkspace(auth), input.productionId, operationId, prepared.designHash)
    ?? { state: 'needs_verification' as const }
}
