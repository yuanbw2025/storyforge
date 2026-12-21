import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { projectCopyErrorMessage } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { type WorldSourcePurposeProofV1 } from '../world-engine/source-purpose-contract'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { assertCurrentProductEntryV1 } from '../product/product-catalog'
import { estimateTokens } from '../ai/context-budget'
import { computeKnownCostUsd } from '../ai/usage-log'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { createAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { createContextManifestFromAssemblyV1, createContextManifestV2FromV1 } from '../agent/run/context-manifest'
import { appendAgentRunEventV1, createAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import {
  finalizeContextGatewayAttemptEvidenceV1,
  recordContextGatewayPreflightEvidenceV1,
} from '../context-gateway/attempt-evidence'
import { executeContextGatewayV1 } from '../context-gateway/execution'
import { loadProductProductionConsultationSourceV2 } from '../product-production/world-source'
import type { AssembleContextResult } from '../registry/types'
import type {
  AIConfig,
  ChatMessage,
  ContextManifestV2,
  TtrpgRuntimeModelEvidenceV1,
  TtrpgCampaignDesignV2,
  TtrpgCampaignProposalSectionV2,
  TtrpgCampaignProposalV2,
  WorkspaceScope,
} from '../types'
import {
  freezeProductSourcePlanV1,
  resolveProductSourceReadBoundaryV1,
} from '../product/source-contracts'
import { TTRPG_WORLD_REQUIREMENT_ADAPTER_V1 } from '../product/world-requirement-adapters'
import {
  parseTtrpgCampaignDesignV2,
  TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2,
} from './campaign-proposal'

export const TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2 = 'ttrpg:campaign-proposal-candidate' as const
export const TTRPG_CAMPAIGN_PROPOSAL_VERIFIER_V2 = 'ttrpg-campaign-proposal-grounded-v2' as const

export interface TtrpgCampaignProposalCandidateV2 {
  schema: 'storyforge.ttrpg-campaign-proposal-candidate'
  version: 2
  portable: false
  runId: number
  worldReleaseId: number
  worldContentHash: string
  contextManifestHash: string
  proposals: TtrpgCampaignProposalV2[]
  modelEvidence: TtrpgRuntimeModelEvidenceV1
  modelCalls: TtrpgRuntimeModelEvidenceV1[]
  repairApplied: boolean
  regeneratedSections: TtrpgCampaignProposalSectionV2[]
  preservedSections: TtrpgCampaignProposalSectionV2[]
  selection: Omit<TtrpgCampaignDesignV2['selection'], 'confirmed'>
  candidateHash: string
}

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_ad1f0ed3d56d59e0eb0775cd", `[ttrpg-campaign-proposal-harness] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort(); const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function parseJson(output: string): Record<string, unknown> {
  let source = output.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]
  try { return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) }
  catch (error) { if (error instanceof SyntaxError) fail(new SfProjectCopyText("/source_0da4757c3fa05b53ee75a53d",'模型输出不是有效 JSON')); throw error }
}
function aggregateEvidence(calls: TtrpgRuntimeModelEvidenceV1[]): TtrpgRuntimeModelEvidenceV1 {
  const first = calls[0] ?? fail(new SfProjectCopyText("/source_e5a894084c1f1701e01e66a1",'缺少模型调用证据'))
  const inputTokens = calls.reduce((sum, call) => sum + call.inputTokens, 0)
  const outputTokens = calls.reduce((sum, call) => sum + call.outputTokens, 0)
  const costs = calls.map(call => call.estimatedCostUsd)
  return {
    provider: first.provider, model: first.model,
    usageSource: calls.every(call => call.usageSource === 'provider') ? 'provider' : 'estimated',
    inputTokens, outputTokens, totalTokens: inputTokens + outputTokens,
    latencyMs: calls.reduce((sum, call) => sum + call.latencyMs, 0),
    estimatedCostUsd: costs.every((cost): cost is number => cost != null) ? costs.reduce((sum, cost) => sum + cost, 0) : null,
  }
}
async function append(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: Parameters<typeof appendAgentRunEventV1>[0]['type'], payload: unknown) {
  return appendAgentRunEventV1({
    scope, runId: snapshot.run.id, type, payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

function proposalMessages(copy: ReturnType<typeof getProjectCopy>, input: {
  objective: string
  context: string
  requiredSourceRef: string
  allowedSourceRefs: string[]
  seed: {
    title: string
    background: string
    coreConflict: string
    opening: string
    structure: TtrpgCampaignProposalV2['structure']
  }
  regeneration: null | {
    regeneratedSections: TtrpgCampaignProposalSectionV2[]
    preservedSections: TtrpgCampaignProposalSectionV2[]
    priorDesign: TtrpgCampaignDesignV2
  }
}): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      copy.text('/source_2c2e8c9d3b71c6265ea32211'),
      copy.text('/source_71357311062842dc2f5d2a55'),
      copy.text('/source_f95f8e8b40d8d41a78ef3bd7'),
      copy.text('/source_2351bb6a888df612aa730d73', { p0: JSON.stringify(input.allowedSourceRefs), p1: input.requiredSourceRef }),
      copy.text('/source_b87908b876d8c1fa35c940b8'),
      'proposalKey,title,pitch,background,coreConflict,structure,opening,frontConcepts,secretConcepts,endingConcepts,sourceRefs。',
      copy.text('/source_3d2604abfc90949acd00c2e2'),
    ].join('\n'),
  }, {
    role: 'user',
    content: [
      copy.text('/source_3fce861725d07b4693224f44', { p0: input.objective }),
      copy.text('/source_300251fbfebc1a3223956e26', { p0: JSON.stringify(input.seed) }),
      input.regeneration ? copy.text('/source_b1a36a5be9705822b24bcc39', { p0: input.regeneration.regeneratedSections.join(','), p1: input.regeneration.preservedSections.join(',') || copy.text('/source_030b6e817d46a1f57ec1c1aa'), p2: JSON.stringify(input.regeneration.priorDesign.proposals) }) : '',
      copy.text('/source_4a800c764f3ea0b618ada1e6', { p0: input.context }),
    ].filter(Boolean).join('\n\n'),
  }]
}

function parseProposalOutput(input: {
  output: string
  worldContentHash: string
  requiredSourceRef: string
  allowedSourceRefs: Set<string>
}): TtrpgCampaignProposalV2[] {
  const root = parseJson(input.output)
  exact(root, ['proposals'], new SfProjectCopyText("/source_e45fd9cb23db1c651c34c19c",'提案输出'))
  if (!Array.isArray(root.proposals) || root.proposals.length !== 3) fail(new SfProjectCopyText("/source_d214f6ece0b5e3287b044177",'模型必须返回三个提案'))
  const proposalKeys = root.proposals.map((proposal, index) => {
    const row = record(proposal, `proposals[${index}]`)
    return typeof row.proposalKey === 'string' ? row.proposalKey : ''
  })
  const baseProposalKey = proposalKeys[0] || 'proposal.invalid'
  const parsed = parseTtrpgCampaignDesignV2({
    schema: 'storyforge.ttrpg-campaign-design', version: 2, origin: 'author-guided',
    sourceWorldContentHash: input.worldContentHash, proposals: root.proposals,
    selection: {
      baseProposalKey,
      sectionSources: Object.fromEntries(TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.map(section => [section, baseProposalKey])),
      lockedSections: [], authorNotes: '', confirmed: false,
    },
    candidateEvidence: null,
  })
  for (const proposal of parsed.proposals) {
    if (!proposal.sourceRefs.includes(input.requiredSourceRef)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_3eb27f8ee35bf17bdc0a9f16",`提案缺少冻结世界来源:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(proposal.proposalKey)))
    const invalid = proposal.sourceRefs.filter(ref => !input.allowedSourceRefs.has(ref))
    if (invalid.length) fail(((sfDetailP04)=>new SfProjectCopyText("/source_f1cb2b8152ae6efb9dd4c0ee",`提案包含未授权 sourceRefs:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(invalid.join(','))))
  }
  const signatures = parsed.proposals.map(proposal => JSON.stringify({
    structure: proposal.structure, fronts: proposal.frontConcepts, secrets: proposal.secretConcepts, endings: proposal.endingConcepts,
  }))
  if (new Set(signatures).size !== parsed.proposals.length) fail(new SfProjectCopyText("/source_fed0d0f16ec445c7c8ca18c4",'三个提案没有实质结构差异'))
  return parsed.proposals
}

function proposalDonorIndex(design: TtrpgCampaignDesignV2, section: TtrpgCampaignProposalSectionV2): number {
  const proposalKey = design.selection.sectionSources[section]
  const index = design.proposals.findIndex(proposal => proposal.proposalKey === proposalKey)
  if (index < 0) fail(((sfDetailP05)=>new SfProjectCopyText("/source_7b03d4c60996820b7d0076b3",`旧提案分区来源缺失:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(section)))
  return index
}

function copyProposalSection(
  target: TtrpgCampaignProposalV2,
  source: TtrpgCampaignProposalV2,
  section: TtrpgCampaignProposalSectionV2,
): void {
  if (section === 'background') target.background = source.background
  else if (section === 'coreConflict') target.coreConflict = source.coreConflict
  else if (section === 'opening') target.opening = source.opening
  else if (section === 'fronts') target.frontConcepts = [...source.frontConcepts]
  else if (section === 'secrets') target.secretConcepts = [...source.secretConcepts]
  else target.endingConcepts = [...source.endingConcepts]
}

function applyRegenerationPolicy(input: {
  proposals: TtrpgCampaignProposalV2[]
  priorDesign?: TtrpgCampaignDesignV2
  regenerateSections?: TtrpgCampaignProposalSectionV2[]
  worldContentHash: string
}): {
  proposals: TtrpgCampaignProposalV2[]
  regeneratedSections: TtrpgCampaignProposalSectionV2[]
  preservedSections: TtrpgCampaignProposalSectionV2[]
  selection: Omit<TtrpgCampaignDesignV2['selection'], 'confirmed'>
} {
  const prior = input.priorDesign ? parseTtrpgCampaignDesignV2(input.priorDesign) : null
  if (prior && prior.sourceWorldContentHash !== input.worldContentHash) fail(new SfProjectCopyText("/source_a27ee553666dfdcae4ea184a",'旧提案与当前冻结 WorldRelease 不一致'))
  const locked = new Set(prior?.selection.lockedSections ?? [])
  const requested = input.regenerateSections
    ? [...new Set(input.regenerateSections)]
    : TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.filter(section => !locked.has(section))
  for (const section of requested) {
    if (!TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.includes(section)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_fba21b0320c8d8785c4f5b03",`未知重生成分区:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(section)))
    if (locked.has(section)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_e5d8cd3c90c15d5fea439e3c",`锁定分区不能重生成:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(section)))
  }
  const preserved = TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.filter(section => !requested.includes(section))
  const proposals = input.proposals.map(proposal => ({
    ...proposal,
    frontConcepts: [...proposal.frontConcepts], secretConcepts: [...proposal.secretConcepts],
    endingConcepts: [...proposal.endingConcepts], sourceRefs: [...proposal.sourceRefs],
  }))
  if (prior) {
    if (prior.proposals.length !== proposals.length) fail(new SfProjectCopyText("/source_ef53897b78633ea81a8f84ff",'定向重生成前后提案数量不一致'))
    proposals.forEach((proposal, index) => {
      const previous = prior.proposals[index]
      for (const section of preserved) copyProposalSection(proposal, previous, section)
      proposal.sourceRefs = [...new Set([...proposal.sourceRefs, ...previous.sourceRefs])].sort()
    })
  } else if (preserved.length) fail(new SfProjectCopyText("/source_a49736dcf0a9c83e048517f3",'没有旧提案时不能保留分区'))
  const baseIndex = prior && input.regenerateSections
    ? Math.max(0, prior.proposals.findIndex(proposal => proposal.proposalKey === prior.selection.baseProposalKey))
    : 0
  const sectionSources = Object.fromEntries(TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.map(section => {
    const index = prior && preserved.includes(section) ? proposalDonorIndex(prior, section) : baseIndex
    return [section, proposals[index]?.proposalKey ?? proposals[0]?.proposalKey ?? fail(new SfProjectCopyText("/source_6945c239c61e0ae2a2a0ce08",'提案为空'))]
  })) as Record<TtrpgCampaignProposalSectionV2, string>
  return {
    proposals, regeneratedSections: requested, preservedSections: preserved,
    selection: {
      baseProposalKey: proposals[baseIndex]?.proposalKey ?? proposals[0]?.proposalKey ?? fail(new SfProjectCopyText("/source_6945c239c61e0ae2a2a0ce08",'提案为空')),
      sectionSources, lockedSections: [...locked], authorNotes: prior?.selection.authorNotes ?? '',
    },
  }
}

export function ttrpgCampaignDesignFromProposalCandidateV2(candidate: TtrpgCampaignProposalCandidateV2): TtrpgCampaignDesignV2 {
  return parseTtrpgCampaignDesignV2({
    schema: 'storyforge.ttrpg-campaign-design', version: 2, origin: 'ai-candidate',
    sourceWorldContentHash: candidate.worldContentHash, proposals: candidate.proposals,
    selection: {
      ...candidate.selection, confirmed: false,
    },
    candidateEvidence: {
      runId: candidate.runId, candidateHash: candidate.candidateHash,
      contextManifestHash: candidate.contextManifestHash,
    },
  })
}

export async function generateTtrpgCampaignProposalCandidateV2(input: {
  scope: WorkspaceScope
  worldReleaseId: number
  sourcePurpose?: WorldSourcePurposeProofV1
  objective: string
  seed: {
    title: string
    background: string
    coreConflict: string
    opening: string
    structure: TtrpgCampaignProposalV2['structure']
  }
  aiConfig?: AIConfig
  runAI?: RunAI
  priorDesign?: TtrpgCampaignDesignV2
  regenerateSections?: TtrpgCampaignProposalSectionV2[]
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
  assertModelAuthority?: (config: AIConfig, runId: number) => Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: TtrpgCampaignProposalCandidateV2; design: TtrpgCampaignDesignV2 }> {
  assertCurrentProductEntryV1('upper.ttrpg')
  const locale = getLang()
  const copy = getProjectCopy(locale)
  const objective = input.objective.trim()
  if (!objective) fail(new SfProjectCopyText("/source_4337a7fafcafb51cd75bd876",'作者目标为空或过长'))
  if (!input.aiConfig && !input.runAI) fail(new SfProjectCopyText("/source_7b6806e79da5226be5e589f0",'缺少 AI 配置'))
  const catalog = await loadProductProductionConsultationSourceV2({ scope: input.scope, worldReleaseId: input.worldReleaseId })
  if (catalog.worldReference.version !== 1) fail(new SfProjectCopyText("/source_5f72c5bb106667f9b3331e5a",'TTRPG 提案尚未支持增强世界引用'))
  const worldContentHash = catalog.release.contentHash
  const requiredSourceRef = `world-reference:${catalog.worldReference.referenceHash}`
  const allowedSourceRefs = [...new Set([
    requiredSourceRef,
    ...catalog.selectionOptions.characters.map(item => item.resourceKey),
    ...catalog.selectionOptions.importantLocations.map(item => item.resourceKey),
    ...catalog.selectionOptions.artifacts.map(item => item.resourceKey),
    ...catalog.selectionOptions.storyArcs.map(item => item.resourceKey),
  ])].sort()
  const skill = getAgentSkillV1('product-production.ttrpg-campaign-proposals.v2')
  const anchorKeys = [...new Set([
    catalog.selectionCatalog.characterResourceKeys[0],
    catalog.selectionCatalog.storyArcResourceKeys[0],
  ].filter((value): value is string => !!value))]
  const sourcePlan = await freezeProductSourcePlanV1({
    productInstanceKey: `ttrpg-proposal:${catalog.worldReference.referenceHash.slice(0, 32)}`,
    worldReference: catalog.worldReference,
    sourcePurpose: input.sourcePurpose,
    adapter: TTRPG_WORLD_REQUIREMENT_ADAPTER_V1,
    goal: {
      selectedAreas: ['foundation', 'characters', 'relations', 'story', 'storylines', 'outline', 'detailed-outline', 'manuscript', 'entities', 'multi-world'],
      selectedResourceKinds: [],
      selectedContextKinds: ['world', 'worldview-field', 'world-link', 'story-core-field', 'character', 'character-relation', 'story-arc', 'storyline-progress', 'outline-node', 'detailed-outline', 'chapter', 'foreshadow', 'location', 'codex-entry', 'fact'],
      selectedResourceCount: Math.max(1, anchorKeys.length),
      participantCount: catalog.selectionOptions.characters.length > 0 ? 1 : 0,
      includeSelectedRelations: catalog.selectionOptions.characters.length > 1,
      inheritStoryContinuity: /正文|原作|既有剧情|连续性/.test(`${objective}${JSON.stringify(input.seed)}`),
      allowCrossWorld: /跨世界|多世界|穿越/.test(`${objective}${JSON.stringify(input.seed)}`),
    },
    missingStrategy: 'block',
    initialResourceKeys: anchorKeys,
    allowedDepths: ['index', 'summary', 'focused', 'full', 'original'],
    maxReadCalls: 200,
    maxRetrievedTokens: 20_000,
  })
  if (sourcePlan.readiness === 'blocked') fail(new SfProjectCopyText("/source_d2dcc8d8cb11278e06c7dca9",'冻结世界缺少 TTRPG 提案的稳定必读来源'))
  const boundary = await resolveProductSourceReadBoundaryV1(sourcePlan)
  const gateway = await executeContextGatewayV1({
    locale,
    skill,
    scope: input.scope,
    resourceScope: boundary.sourceScope,
    accessPolicyOverride: sourcePlan.gatewayPolicy,
    allowedResourceKeys: boundary.allowedResourceKeys,
    mandatoryResourceKeys: boundary.mandatoryResourceKeys,
    mandatoryFullResourceKeys: boundary.mandatoryFullResourceKeys,
    targetResourceKeys: boundary.targetResourceKeys,
    query: `${objective}；${input.seed.title}；${input.seed.coreConflict}`.slice(0, 4_000),
    budgetTokens: 20_000,
    additionalReadsEnabled: false,
    signal: input.signal,
  })
  const assembled: AssembleContextResult = {
    text: gateway.contextPacket.content,
    segments: [{
      label: copy.text('/source_751121e4cd0311014915e05d'), layer: 'L0', content: gateway.contextPacket.content,
      tokens: gateway.contextPacket.tokenCount, trimmable: false,
    }],
    included: ['worldRelease'], omitted: [], trimmed: [],
    sourceEvidence: [{
      key: 'worldRelease', status: 'included', delivery: 'full',
      sourceHash: gateway.contextPacket.contentHash,
      originalCharacters: gateway.contextPacket.content.length,
      inputCharacters: gateway.contextPacket.content.length,
      originalTokens: gateway.contextPacket.tokenCount,
      inputTokens: gateway.contextPacket.tokenCount,
    }],
    totalInputTokens: gateway.contextPacket.tokenCount,
    inputBudget: 20_000,
    overBudgetBeforeTrim: false,
    overBudgetAfterTrim: false,
  }
  const resolved = input.aiConfig ? resolveRequestConfig(input.aiConfig, {
    category: 'authoring.ttrpg-campaign', projectId: input.scope.projectId, contextOverflowPolicy: 'reject',
  }) : null
  const modelIdentity = input.runAI
    ? { provider: 'test-adapter', model: 'injected' }
    : { provider: resolved?.config.provider ?? fail(new SfProjectCopyText("/source_10899471631c17f98b543842",'缺少 provider')), model: resolved?.config.model ?? fail(new SfProjectCopyText("/source_fa3e621cac2c15dbd9506170",'缺少 model')) }
  const executionBinding = createAgentSkillExecutionBindingV1(skill)
  const runtimeBindingHash = await hashCanonicalValue({
    worldReleaseId: input.worldReleaseId, worldContentHash, objective, seed: input.seed,
    priorDesign: input.priorDesign ?? null, regenerateSections: input.regenerateSections ?? null,
    sourcePlanHash: sourcePlan.planHash, contextPacketHash: gateway.contextPacket.packetHash,
    executionBinding, modelIdentity,
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope, worldGroupId: null,
    contract: {
      version: 1, objective, workflowKind: 'direct-generation',
      scope: { projectId: input.scope.projectId, worldGroupId: null },
      permissions: { contextSourceKeys: ['worldRelease'], writeTargets: [] },
      runtimeBindingHash,
      executionBindings: [{ stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2, ...executionBinding }],
      budget: { maxModelCalls: 2, maxToolCalls: 0, maxInputTokens: 40_000, maxOutputTokens: 12_000, maxAttemptsPerStep: 2 },
      acceptance: [
        { id: 'proposal.protocol-valid', kind: 'deterministic-check', required: true },
        { id: 'proposal.world-grounded', kind: 'deterministic-check', required: true },
        { id: 'proposal.diverse', kind: 'deterministic-check', required: true },
      ],
      verificationPlan: [{
        id: 'proposal.terminal', kind: 'terminal', verifier: TTRPG_CAMPAIGN_PROPOSAL_VERIFIER_V2,
        criterionIds: ['proposal.protocol-valid', 'proposal.world-grounded', 'proposal.diverse'],
      }],
      failurePolicy: { onProtocolError: 'retry', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
    },
  })
  try {
    await input.onRunCreated?.(snapshot.run.id)
    snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2 })
    snapshot = await append(input.scope, snapshot, 'step.started', { stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2, attempt: 1 })
    if (!assembled.included.includes('worldRelease')) fail(new SfProjectCopyText("/source_ec53f83751814dffdf2bbd2f",'冻结世界提案上下文为空'))
    const priorDesign = input.priorDesign ? parseTtrpgCampaignDesignV2(input.priorDesign) : undefined
    const requestedSections = input.regenerateSections
      ? [...new Set(input.regenerateSections)]
      : priorDesign ? TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.filter(section => !priorDesign.selection.lockedSections.includes(section)) : [...TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2]
    const prompt = proposalMessages(copy, {
      objective, context: assembled.text, requiredSourceRef, allowedSourceRefs, seed: input.seed,
      regeneration: priorDesign ? {
        regeneratedSections: requestedSections,
        preservedSections: TTRPG_CAMPAIGN_PROPOSAL_SECTIONS_V2.filter(section => !requestedSections.includes(section)),
        priorDesign,
      } : null,
    })
    const call = async (messages: ChatMessage[], attempt: 1 | 2) => {
      assertCurrentProductEntryV1('upper.ttrpg')
      const manifestV1 = await createContextManifestFromAssemblyV1({
        runId: snapshot.run.id, stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2, attempt,
        projectId: input.scope.projectId, worldGroupId: null,
        declaredSourceKeys: ['worldRelease'], assembled,
        readerVersion: 'ttrpg-campaign-proposal-world-gateway-v3',
      })
      const baseManifest: ContextManifestV2 = await createContextManifestV2FromV1({
        manifest: manifestV1,
        scope: input.scope,
      })
      const recorded = await recordContextGatewayPreflightEvidenceV1({
        scope: input.scope,
        runId: snapshot.run.id,
        stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2,
        attempt,
        contextPacket: gateway.contextPacket,
        selector: gateway.selector,
        renderedRequest: { messages },
        sourceSnapshots: gateway.sourceSnapshots,
        toolTranscript: gateway.toolTranscript,
        expectedLastSequence: snapshot.projection.lastSequence,
      })
      snapshot = recorded.snapshot
      assertCurrentProductEntryV1('upper.ttrpg')
      snapshot = await append(input.scope, snapshot, 'model.requested', {
        stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2, attempt,
        bindingHash: await hashCanonicalValue({ runtimeBindingHash, promptHash: recorded.evidence.promptHash }),
      })
      const result: ChatResult = {}
      const startedAt = Date.now()
      assertCurrentProductEntryV1('upper.ttrpg')
      if (input.assertModelAuthority) await input.assertModelAuthority(resolved?.config ?? fail(new SfProjectCopyText('/source_a44e86be681e634cb97b00c5', '缺少真实模型连接')), snapshot.run.id)
      const output = input.runAI ? await input.runAI(messages, input.signal) : await chat(
        messages, input.aiConfig!, {
          category: 'authoring.ttrpg-campaign', projectId: input.scope.projectId, contextOverflowPolicy: 'reject',
        }, input.signal, result, undefined, resolved!,
      )
      const inputTokens = result.usage?.inputTokens ?? messages.reduce((sum, message) => sum + estimateTokens(message.content), 0)
      const outputTokens = result.usage?.outputTokens ?? estimateTokens(output)
      const modelEvidence: TtrpgRuntimeModelEvidenceV1 = {
        provider: modelIdentity.provider, model: modelIdentity.model,
        usageSource: result.usage ? 'provider' : 'estimated', inputTokens, outputTokens,
        totalTokens: inputTokens + outputTokens, latencyMs: Math.max(0, Date.now() - startedAt),
        estimatedCostUsd: computeKnownCostUsd(modelIdentity.model, inputTokens, outputTokens),
      }
      snapshot = await append(input.scope, snapshot, 'model.responded', {
        stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2, attempt, outputHash: await hashCanonicalValue(output),
      })
      const finalized = await finalizeContextGatewayAttemptEvidenceV1({
        scope: input.scope,
        runId: snapshot.run.id,
        stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2,
        attempt,
        baseManifest,
        preflight: recorded.evidence,
        selector: gateway.selector,
        sufficiency: gateway.sufficiency,
        retrievalTrace: gateway.retrievalTrace,
        gatewayVersionHash: gateway.contextPacket.gatewayVersionHash,
        policyHash: gateway.contextPacket.policyHash,
        rawResponse: output,
        candidateHash: await hashCanonicalValue(output),
        expectedLastSequence: snapshot.projection.lastSequence,
      })
      snapshot = finalized.snapshot
      return { output, modelEvidence, contextManifestHash: finalized.manifest.manifestHash }
    }
    const first = await call(prompt, 1)
    const calls = [first.modelEvidence]
    let finalContextManifestHash = first.contextManifestHash
    let proposals: TtrpgCampaignProposalV2[]
    let repairApplied = false
    try { proposals = parseProposalOutput({ output: first.output, worldContentHash, requiredSourceRef, allowedSourceRefs: new Set(allowedSourceRefs) }) }
    catch (error) {
      const issue = projectCopyErrorMessage(error)?.formatNative(locale) ?? (error instanceof Error ? error.message : String(error))
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2, attempt: 1,
        code: 'ttrpg-campaign-proposal-protocol', retryable: true, category: 'protocol', action: 'retry',
      })
      snapshot = await append(input.scope, snapshot, 'step.started', { stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2, attempt: 2 })
      const second = await call([...prompt, { role: 'assistant', content: first.output }, {
        role: 'user', content: copy.text('/source_010f9c11881419275f4d4151', { p0: issue.slice(0, 1_000) }),
      }], 2)
      calls.push(second.modelEvidence)
      finalContextManifestHash = second.contextManifestHash
      proposals = parseProposalOutput({ output: second.output, worldContentHash, requiredSourceRef, allowedSourceRefs: new Set(allowedSourceRefs) })
      repairApplied = true
    }
    const current = await loadProductProductionConsultationSourceV2({ scope: input.scope, worldReleaseId: input.worldReleaseId })
    if (current.release.contentHash !== worldContentHash) fail(new SfProjectCopyText("/source_cc3d7ed027c1c27d5a6de909",'模型生成期间 WorldRelease 已变化'))
    const regeneration = applyRegenerationPolicy({
      proposals, priorDesign, regenerateSections: input.regenerateSections, worldContentHash,
    })
    const guidedWorldRefs = new Set([`world:${catalog.worldReference.referenceHash}`, `world:${worldContentHash}`])
    for (const proposal of regeneration.proposals) {
      proposal.sourceRefs = [...new Set(proposal.sourceRefs.map(ref => guidedWorldRefs.has(ref) ? requiredSourceRef : ref))].sort()
      const invalid = proposal.sourceRefs.filter(ref => !allowedSourceRefs.includes(ref))
      if (invalid.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_48e3145ba7f2c762e4c0bca4",`保留分区包含当前冻结世界未授权来源:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(invalid.join(','))))
    }
    const body = {
      schema: 'storyforge.ttrpg-campaign-proposal-candidate' as const, version: 2 as const, portable: false as const,
      runId: snapshot.run.id, worldReleaseId: input.worldReleaseId, worldContentHash,
      contextManifestHash: finalContextManifestHash, proposals: regeneration.proposals,
      modelEvidence: aggregateEvidence(calls), modelCalls: calls, repairApplied,
      regeneratedSections: regeneration.regeneratedSections,
      preservedSections: regeneration.preservedSections,
      selection: regeneration.selection,
    }
    const candidate: TtrpgCampaignProposalCandidateV2 = { ...body, candidateHash: await hashCanonicalValue(body) }
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
      stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2, attempt: repairApplied ? 2 : 1,
      candidateHash: candidate.candidateHash, requiresConfirmation: false,
    })
    snapshot = (await createAgentRunCheckpointV1({
      scope: input.scope, runId: snapshot.run.id, resumePayload: candidate,
      expectedLastSequence: snapshot.projection.lastSequence,
    })).snapshot
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2,
      attempt: repairApplied ? 2 : 1, outputHash: candidate.candidateHash,
    })
    snapshot = await append(input.scope, snapshot, 'verification.started', { verifierSetVersion: TTRPG_CAMPAIGN_PROPOSAL_VERIFIER_V2 })
    const receipt = await createVerificationReceiptV1({
      version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation,
      contractHash: snapshot.run.contractHash, contextManifestHashes: [candidate.contextManifestHash],
      candidateHashes: [candidate.candidateHash], adoptionEventIds: [], postStateHash: candidate.candidateHash,
      verifierSetVersion: TTRPG_CAMPAIGN_PROPOSAL_VERIFIER_V2,
      criteria: [
        { id: 'proposal.protocol-valid', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
        { id: 'proposal.world-grounded', status: 'passed', evidenceRefs: [`world:${worldContentHash}`] },
        { id: 'proposal.diverse', status: 'passed', evidenceRefs: candidate.proposals.map(item => `proposal:${item.proposalKey}`) },
      ], acceptedAt: Date.now(),
    })
    snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
    return { snapshot, candidate, design: ttrpgCampaignDesignFromProposalCandidateV2(candidate) }
  } catch (error) {
    try {
      if (snapshot.projection.steps[TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2]?.status === 'running') {
        snapshot = await append(input.scope, snapshot, 'step.failed', {
          stepId: TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2,
          attempt: snapshot.projection.steps[TTRPG_CAMPAIGN_PROPOSAL_STEP_ID_V2]?.attempt ?? 1,
          code: 'ttrpg-campaign-proposal-generation-failed', retryable: false, category: 'protocol', action: 'fail',
        })
        await append(input.scope, snapshot, 'run.failed', { code: 'ttrpg-campaign-proposal-generation-failed', retryable: false })
      }
    } catch { /* preserve original failure */ }
    throw error
  }
}
