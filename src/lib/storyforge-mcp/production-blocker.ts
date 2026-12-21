import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import {
  readTextOpenWorldCraftingEconomyRepairCandidatesV1, readTextOpenWorldNpcRuntimeRepairCandidatesV1,
  readTextOpenWorldSceneScriptsRepairCandidatesV1,
} from '../open-world/catalog-author-repair'
import { CRAFTING_ECONOMY_REPAIR_SECTIONS_V1 } from '../open-world/crafting-economy-catalog-production'
import { readTextOpenWorldItemRewardRepairCandidatesV1 } from '../open-world/item-reward-author-repair'
import { ITEM_REWARD_REPAIR_SECTIONS_V1 } from '../open-world/item-reward-catalog-production'
import { NPC_RUNTIME_REPAIR_SECTIONS_V1 } from '../open-world/npc-runtime-catalog-production'
import { readTextOpenWorldQuestFinalizeRepairCandidatesV1 } from '../open-world/quest-finalize-author-repair'
import { QUEST_FINALIZE_REPAIR_SECTIONS_V1 } from '../open-world/quest-finalize-production'
import { SCENE_SCRIPTS_REPAIR_SECTIONS_V1 } from '../open-world/scene-scripts-production'
import { parseProductProductionCommandV1 } from '../product-production/contracts'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { prepareProductProductionOriginalAuthorSourceV1 } from '../product-production/original-response-author-source'
import { inspectProductProductionBuildRecoveryPolicyV1, readProductProductionRecoveryTaskKeyV1 } from '../product-production/recovery-policy'
import { productProductionFailureNeedsProviderAccountingV1, type ProductProductionTaskUsageV1 } from '../product-production/scheduler'
import { canRetryProductProductionBlockerV1, prepareProductProductionBlockerResolutionV1,
  isTextAdventureSourceDecisionBlockerV1, isTextAdventureMediaAnchorBlockerV1, listProductProductionReviewArtifactsV1,
  resolveTextAdventureSourceDecisionV1, resolveTextAdventureMediaAnchorDecisionV1, retryTextAdventureSourceReviewV1,
  readProductProductionDetailsV1, retryProductProductionBlockerV1 } from '../product-production/service'
import { sourceDecisionDisplay, mediaAnchorDisplay } from '../product-production/text-adventure-decisions'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpProductCommand, requireMcpProduction } from './production'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Options = McpToolArguments['storyforge_product_production_blocker_options']
type Candidates = McpToolArguments['storyforge_product_production_repair_candidates']
type Resolve = McpToolArguments['storyforge_product_production_resolve_blocker']
type FailureEvidence = { code?: string; failureProvenance?: { runId?: number; attempt?: number; controlEpoch?: number } }

const sections = {
  'p8.catalog.items-rewards': ITEM_REWARD_REPAIR_SECTIONS_V1,
  'p8.catalog.crafting-economy': CRAFTING_ECONOMY_REPAIR_SECTIONS_V1,
  'p8.catalog.npc-runtime': NPC_RUNTIME_REPAIR_SECTIONS_V1,
  'p9.scene-scripts': SCENE_SCRIPTS_REPAIR_SECTIONS_V1,
  'p8f.quest-finalize': QUEST_FINALIZE_REPAIR_SECTIONS_V1,
}
type RepairTask = keyof typeof sections
const changed = (message: string | ProjectCopyFragment = new ProjectCopyText('/source_116ef72efff4d86c50e1bfc0', 'Read the current native blocked task and its recovery options.')) => new McpActionError('conflict', message)

function isRepairTask(taskKey: string | null): taskKey is RepairTask {
  return taskKey != null && Object.prototype.hasOwnProperty.call(sections, taskKey)
}

function requireSection<T extends string>(available: readonly T[], selection: string) {
  const section = available.find(value => value === selection)
  if (!section) throw new McpActionError('invalid_input', new ProjectCopyText('/source_e61dd484e12d985fda8d60a4', 'Choose a section registered for the current failed task.'))
  return section
}

async function readBlocker(owner: Owner, input: Options) {
  const production = await requireMcpProduction(owner, input.productionId)
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, [production.productType])
  const build = details.build
  const source = isTextAdventureSourceDecisionBlockerV1(details)
  const media = isTextAdventureMediaAnchorBlockerV1(details)
  if (build?.id !== input.buildId || !(source || media || canRetryProductProductionBlockerV1(details))) throw changed()
  const artifacts = source || media ? await listProductProductionReviewArtifactsV1({ scope: owner.scope, buildId: input.buildId }) : []
  const decision = source ? sourceDecisionDisplay(artifacts) : media ? mediaAnchorDisplay(artifacts) : null
  const choices: Resolve['change']['kind'][] = []
  if (source || media) {
    if (source && decision && 'decision' in decision && decision.decision === 'ready-with-private-additions' && decision.privateAdditions.length)
      choices.push('accept-product-private-expansion')
    if (source) choices.push('retry-source-review')
    if (media && decision && 'characterAnchors' in decision && decision.characterAnchors.length) choices.push('confirm-character-anchors')
    choices.push('cancel-build')
  }
  const taskKey = readProductProductionRecoveryTaskKeyV1(build.failureJson)
  let failed: FailureEvidence
  try {
    failed = JSON.parse(build.failureJson)
    if (!failed || typeof failed !== 'object' || Array.isArray(failed)) throw new ProjectCopyError('/source_92db73dfd84fbfc4125b7b5a', 'Invalid failure evidence')
  } catch { throw changed(new ProjectCopyText('/source_e66239da53a6a65bf2816cfd', 'The native failure evidence cannot be read.')) }
  const policy = taskKey ? inspectProductProductionBuildRecoveryPolicyV1({ productType: production.productType, planJson: build.planJson, taskKey }) : null
  const blockerHash = await hashProductProductionValueV2({ productionId: production.id, stateRevision: details.production.stateRevision, build,
    ...(choices.length && { decision, choices, artifacts: artifacts.map(row => row.contentHash) }) })
  const repairTask = production.productType === 'text-open-world' && policy?.authorDraftAllowed && isRepairTask(taskKey) ? taskKey : null
  const provenance = failed.failureProvenance
  const requiresAccounting = productProductionFailureNeedsProviderAccountingV1(build)
  const reservation = requiresAccounting && provenance
    ? (JSON.parse(build.budgetLedgerJson).attempts as Array<{
      taskKey: string; runId: number; attempt: number; controlEpoch: number; usage: ProductProductionTaskUsageV1 | null
    }> | undefined)?.find(row => row.taskKey === taskKey && row.runId === provenance.runId
      && row.attempt === provenance.attempt && row.controlEpoch === provenance.controlEpoch)
    : null
  return { details, build, repairTask, summary: {
    productionId: production.id, buildId: build.id, buildNumber: build.buildNumber, planHash: build.planHash,
    ...(choices.length ? { decision, choices } : {}), title: details.production.title, taskKey, failureCode: failed.code ?? null, blockerHash,
    canGiveRepairNote: policy?.repairNoteAllowed ?? false, canSupplyDraft: policy?.authorDraftAllowed ?? false,
    repairSections: repairTask ? sections[repairTask] : [],
    accounting: requiresAccounting ? { runId: provenance?.runId ?? null, attempt: provenance?.attempt ?? null,
      controlEpoch: provenance?.controlEpoch ?? null, upperBoundUsage: reservation?.usage ?? null,
      allowed: failed.code === 'provider-response-uncheckpointed' ? ['charge-reservation-upper-bound'] : ['confirmed-not-charged', 'charge-reservation-upper-bound'] } : null,
  } }
}

export async function readMcpProductionBlocker(owner: Owner, input: Options) {
  return (await readBlocker(owner, input)).summary
}

export async function readMcpProductionRepairCandidates(owner: Owner, input: Candidates) {
  const { build, repairTask, summary } = await readBlocker(owner, input)
  if (!repairTask || summary.blockerHash !== input.blockerHash) throw changed()
  const selectors = { scope: owner.scope, productionId: input.productionId, expectedBuildId: input.buildId,
    expectedControlEpoch: build.controlEpoch, page: input.page ?? 0 }
  const page = await readRepairCandidatePage(repairTask, selectors, input.section)
  if ((await readBlocker(owner, input)).summary.blockerHash !== input.blockerHash) throw changed()
  return page
}

function readRepairCandidatePage(task: RepairTask, selectors: {
  scope: Owner['scope']; productionId: number; expectedBuildId: number; expectedControlEpoch: number; page: number
}, section: string) {
  switch (task) {
    case 'p8.catalog.items-rewards':
      return readTextOpenWorldItemRewardRepairCandidatesV1({ ...selectors, section: requireSection(sections[task], section) })
    case 'p8.catalog.crafting-economy':
      return readTextOpenWorldCraftingEconomyRepairCandidatesV1({ ...selectors, section: requireSection(sections[task], section) })
    case 'p8.catalog.npc-runtime':
      return readTextOpenWorldNpcRuntimeRepairCandidatesV1({ ...selectors, section: requireSection(sections[task], section) })
    case 'p9.scene-scripts':
      return readTextOpenWorldSceneScriptsRepairCandidatesV1({ ...selectors, section: requireSection(sections[task], section) })
    case 'p8f.quest-finalize':
      return readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...selectors, section: requireSection(sections[task], section) })
  }
}

export async function previewMcpProductionBlocker(owner: Owner, input: Resolve) {
  const { details, summary, repairTask } = await readBlocker(owner, input)
  if (summary.blockerHash !== input.blockerHash) throw changed()
  const { change } = input
  if (summary.choices) {
    if (!summary.choices.includes(change.kind) || input.accounting || summary.accounting
      || change.kind === 'confirm-character-anchors' && !input.note?.trim()
      || change.kind === 'retry-source-review' && input.note) throw changed()
  } else if (change.kind !== 'retry' && change.kind !== 'author-edit' && change.kind !== 'change-capability') throw changed()
  const originalResponse = change.kind === 'author-edit' ? change.originalResponse : undefined
  let draft: string | undefined
  if (change.kind === 'author-edit') {
    let raw: Record<string, unknown>
    try {
      raw = JSON.parse(change.authorDraftJson)
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ProjectCopyError('/source_8df6f18abdfee901cfbda3f0', 'Expected object')
    } catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_ea6501984d2f99e123fb3835', 'Provide a complete native task draft as a JSON object.')) }
    if (repairTask) {
      if (!change.candidates) throw changed(new ProjectCopyText('/source_c25fa18e0cf70ebffa357f06', 'Read an eligible candidate page before submitting this task revision.'))
      const actual = await readMcpProductionRepairCandidates(owner, { ...input, ...change.candidates })
      if (actual.contextSelectionHash !== change.candidates.contextSelectionHash) throw changed()
      raw.authorContextSelectionHash = actual.contextSelectionHash
    } else if (change.candidates) throw changed()
    draft = JSON.stringify(raw)
  }
  const native = { scope: owner.scope, details, repairNote: input.note, authorDraftJson: draft,
    afterCapabilityChange: change.kind === 'change-capability', unknownResultDisposition: input.accounting, originalResponseSource: originalResponse }
  let originalResponseHash: string | undefined
  if (!summary.choices) try {
    const prepared = prepareProductProductionBlockerResolutionV1(native)
    const proposed = { type: 'resolve-blocker' as const, commandId: 'mcp-review', expectedStateRevision: details.production.stateRevision, ...prepared }
    parseProductProductionCommandV1(proposed)
    if (originalResponse) {
      const source = await prepareProductProductionOriginalAuthorSourceV1({ scope: owner.scope, productionId: input.productionId,
        command: proposed, payloadHash: await hashProductProductionValueV2(proposed), now: Date.now() })
      if (!source) throw changed()
      originalResponseHash = source.source.captured.rawResponseHash
    }
  } catch {
    throw changed(new ProjectCopyText('/source_5eac5af02b21610042644269', 'The requested revision, retry or provider accounting is unavailable for this native blocked task.'))
  }
  return { native, review: { ...summary, action: change.kind, note: input.note ?? null, draft: draft ?? null,
    accounting: originalResponse ? null : summary.accounting, disposition: input.accounting ?? null,
    originalResponse: originalResponse && originalResponseHash ? { ...originalResponse, rawResponseHash: originalResponseHash } : undefined } }
}

export async function recoverMcpProductionBlocker(owner: Owner, input: Options, operationId: string): Promise<McpResult | undefined> {
  const native = await readMcpProductCommand(owner, input.productionId, operationId)
  if (!native || native.command.type !== 'resolve-blocker') return undefined
  const build = await db.productBuilds.get(input.buildId)
  if (!build || build.productionId !== input.productionId || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) return undefined
  const result = JSON.parse(native.command.resultJson) as {
    buildNumber?: number; blockerKey?: string; action?: string; controlEpoch?: number; unknownResultAccounting?: unknown;
    originalResponseAuthorSourceHash?: string
  }
  if (native.command.status === 'failed')
    return { state: 'conflict', operationId, result: { nativeCommandId: native.command.commandId, errorCode: native.command.errorCode } }
  if (result.buildNumber !== build.buildNumber || !result.blockerKey || !result.action || typeof result.controlEpoch !== 'number') return undefined
  return { state: 'committed', operationId, result: { productionId: input.productionId, buildId: input.buildId, nativeCommandId: native.command.commandId,
    buildNumber: result.buildNumber, taskKey: result.blockerKey, action: result.action, controlEpoch: result.controlEpoch,
    accounting: result.unknownResultAccounting ?? null,
    originalResponseAuthorSourceHash: result.originalResponseAuthorSourceHash ?? null } }
}

export async function resolveMcpProductionBlocker(owner: Owner, auth: McpAuthorization, input: Resolve, operationId: string) {
  const exact = { productionId: input.productionId, buildId: input.buildId }
  const prior = await recoverMcpProductionBlocker(owner, exact, operationId)
  if (prior) return prior
  const { native } = await previewMcpProductionBlocker(owner, input)
  try {
    const authority = { commandId: operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
    const { scope, details } = native
    const note = input.note?.trim()
    switch (input.change.kind) {
      case 'retry-source-review': await retryTextAdventureSourceReviewV1({ scope, details }, authority); break
      case 'confirm-character-anchors':
        await resolveTextAdventureMediaAnchorDecisionV1({ scope, details, action: input.change.kind, note: note! }, authority)
        break
      case 'accept-product-private-expansion':
        await resolveTextAdventureSourceDecisionV1({ scope, details, action: input.change.kind,
          note: note ?? getProjectCopy().text('/source_0a7bd1c6624722db7c8ec7dc') }, authority)
        break
      case 'cancel-build': {
        const cancel = isTextAdventureSourceDecisionBlockerV1(details)
          ? resolveTextAdventureSourceDecisionV1 : resolveTextAdventureMediaAnchorDecisionV1
        await cancel({ scope, details, action: 'cancel', note: note ?? getProjectCopy().text('/source_8dab5bd02200f722e1ada1c1') }, authority)
        break
      }
      default: await retryProductProductionBlockerV1(native, authority)
    }
  } catch (cause) {
    const receipt = await recoverMcpProductionBlocker(await readAuthorizedWorkspace(auth), exact, operationId)
    if (receipt) return receipt
    throw cause
  }
  const receipt = await recoverMcpProductionBlocker(await readAuthorizedWorkspace(auth), exact, operationId)
  if (!receipt) throw changed(new ProjectCopyText('/source_628921d100fabc8871166c4f', 'The native task recovery receipt could not be verified.'))
  return receipt
}
