import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { db } from '../db/schema'
import { createTextOpenWorldCreatorSourceLocatorV1 } from '../open-world/creator-brief-persistence'
import { confirmTextOpenWorldCreatorProductionPreflightV1, createTextOpenWorldCreatorProductionPreflightV1,
  defaultTextOpenWorldCreatorPricingModeV1, type TextOpenWorldCreatorPreflightAcknowledgementV1 } from '../open-world/creator-production-preflight'
import { readTextOpenWorldCreatorStartPlanAuthorityV1 } from '../open-world/production-authority'
import { authorizeTextOpenWorldCreatorProductionStartV1, previewTextOpenWorldCreatorProductionStartV1 } from '../product-production/service'
import type { TextOpenWorldCreatorProductionPreflightConfirmationV1, TextOpenWorldCreatorProductionPreflightV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpOpenWorldCreator } from './open-world-creator'

type Owner = WorkspaceOwnershipResolution
type Preflight = McpToolArguments['storyforge_open_world_creator_preflight']
type Confirm = McpToolArguments['storyforge_open_world_creator_preflight_confirm']
type Plan = McpToolArguments['storyforge_open_world_creator_plan_preview']
type Start = McpToolArguments['storyforge_open_world_creator_start']

export interface McpOpenWorldCreatorPreflight {
  conversationId: number
  preflight: TextOpenWorldCreatorProductionPreflightV1
  confirmation: TextOpenWorldCreatorProductionPreflightConfirmationV1
}

async function requireCurrentBrief(owner: Owner, input: Pick<Preflight, 'conversationId' | 'briefHash'>) {
  const { session } = await readMcpOpenWorldCreator(owner, input.conversationId)
  if (!session.confirmedBrief || session.production.status !== 'brief-ready' || session.confirmedBrief.briefHash !== input.briefHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_753286d3ee7e3ae04d132040', 'Select the exact current confirmed Creator Brief.'))
  }
  if (!session.selection || session.selection.sourceKind !== 'world-release' || session.sourceIssue) throw mcpUnavailable()
  return { session, brief: session.confirmedBrief, selection: session.selection }
}

function preflightSummary(preflight: TextOpenWorldCreatorProductionPreflightV1) {
  const { providerBinding, priceQuote, estimate, ready, blockers, warnings, preflightHash, briefHash, sourceBindingHash } = preflight
  return { preflightHash, briefHash, sourceBindingHash, ready, blockers, warnings,
    provider: providerBinding.provider, model: providerBinding.model, credentialMode: providerBinding.credentialMode,
    credentialReady: providerBinding.credentialReady, providerBindingHash: providerBinding.bindingHash,
    price: priceQuote && { source: priceQuote.source, asOf: priceQuote.asOf, quoteHash: priceQuote.quoteHash,
      inputUsdPerMillionTokens: priceQuote.inputUsdPerMillionTokens, outputUsdPerMillionTokens: priceQuote.outputUsdPerMillionTokens }, estimate }
}

export async function readMcpOpenWorldCreatorPreflight(owner: Owner, input: Preflight) {
  const { session, brief } = await requireCurrentBrief(owner, input)
  const { config: aiConfig, rememberApiKey } = useAIConfigStore.getState()
  const projectId = owner.scope.projectId
  const pricing = input.pricing ?? { mode: defaultTextOpenWorldCreatorPricingModeV1(aiConfig, projectId) }
  const preflight = await createTextOpenWorldCreatorProductionPreflightV1({ brief, projectId, aiConfig, rememberApiKey, pricing,
    resourceProfile: input.resourceProfile })
  return { session, brief, preflight, summary: preflightSummary(preflight) }
}

export async function previewMcpOpenWorldCreatorPreflightConfirmation(owner: Owner, input: Confirm) {
  const current = await readMcpOpenWorldCreatorPreflight(owner, input)
  if (current.preflight.preflightHash !== input.preflightHash) throw new McpActionError('conflict', new ProjectCopyText('/source_e9b5c0e1adabdf884d6d49d3', 'The native model connection, price or budget changed.'))
  if (!current.preflight.ready) throw new McpActionError('conflict', new ProjectCopyText('/source_cf6767497f68dac15c49d6e6', 'Resolve the blocked items in the native model and budget check.'))
  return current
}

export async function confirmMcpOpenWorldCreatorPreflight(owner: Owner, auth: McpAuthorization, input: Confirm,
  acknowledgement: TextOpenWorldCreatorPreflightAcknowledgementV1) {
  const { brief, preflight, summary } = await previewMcpOpenWorldCreatorPreflightConfirmation(owner, input)
  const { config: aiConfig, rememberApiKey } = useAIConfigStore.getState()
  const confirmation = await confirmTextOpenWorldCreatorProductionPreflightV1({ brief, preflight, projectId: owner.scope.projectId,
    aiConfig, rememberApiKey, acknowledgement })
  await readAuthorizedWorkspace(auth)
  return { approval: { conversationId: input.conversationId, preflight, confirmation }, result: { ...summary, confirmationHash: confirmation.confirmationHash } }
}

export async function previewMcpOpenWorldCreatorPlan(owner: Owner, input: Plan | Start, approval: McpOpenWorldCreatorPreflight) {
  if (approval.conversationId !== input.conversationId) throw mcpUnavailable()
  const { session, brief, selection } = await requireCurrentBrief(owner, { conversationId: input.conversationId, briefHash: approval.preflight.briefHash })
  const nativeInput = { scope: owner.scope, productionId: session.production.id, briefRevision: brief.revision,
    briefHash: brief.briefHash, expectedStateRevision: session.production.stateRevision, sourceLocator: createTextOpenWorldCreatorSourceLocatorV1(selection),
    preflight: approval.preflight, confirmation: approval.confirmation, rightsBasis: input.rightsBasis, rightsNote: input.rightsNote,
    authorizationNonce: input.preflightOperationId, authorizedAt: 'authorizedAt' in input ? input.authorizedAt : Date.now() }
  const { start, sourcePlan, plan, buildNumber } = await previewTextOpenWorldCreatorProductionStartV1(nativeInput)
  if ('planHash' in input && (start.productionPlanHash !== input.planHash || start.startHash !== input.startHash)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_64537f67598ca15ed58e5ad3', 'The native SourcePlan, rights or production plan changed. Preview the exact Build again.'))
  }
  const commandId = 'text-open-world.start.' + approval.confirmation.confirmationHash.slice(0, 16) + '.' + start.productionPlanHash.slice(0, 12)
  const result = { conversationId: input.conversationId, productionId: session.production.id, title: brief.draft.gameTitle,
    buildNumber, authorizedAt: nativeInput.authorizedAt, briefHash: brief.briefHash, planHash: start.productionPlanHash,
    sourcePlanHash: sourcePlan.planHash, startHash: start.startHash, rightsBasis: start.rightsBasis, rightsNote: start.rightsNote,
    sourceReleaseHash: selection.expectedReleaseHash, tasks: plan.tasks.map(task => ({ key: task.taskKey, lane: task.lane, executionMode: task.executionMode })),
    preflight: preflightSummary(approval.preflight) }
  return { nativeInput, commandId, result }
}

export async function recoverMcpOpenWorldCreatorStart(owner: Owner, productionId: number, commandId: string) {
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, commandId]).first()
  if (!command || command.type !== 'authorize-text-open-world-creator-start' || command.status !== 'succeeded'
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const result = JSON.parse(command.resultJson) as { buildId?: number; buildNumber?: number; briefHash?: string; sourcePlanHash?: string; startHash?: string; planHash?: string }
  if (typeof result.buildId !== 'number' || typeof result.planHash !== 'string') return undefined
  const verified = await readTextOpenWorldCreatorStartPlanAuthorityV1({ scope: owner.scope, buildId: result.buildId })
  if (verified.production.id !== productionId || verified.startCommand?.id !== command.id) return undefined
  return { productionId, buildId: verified.build.id, buildNumber: verified.build.buildNumber, briefHash: result.briefHash,
    sourcePlanHash: result.sourcePlanHash, startHash: result.startHash, planHash: result.planHash }
}

export async function startMcpOpenWorldCreatorBuild(owner: Owner, auth: McpAuthorization, input: Start, approval: McpOpenWorldCreatorPreflight) {
  const prepared = await previewMcpOpenWorldCreatorPlan(owner, input, approval)
  const written = await authorizeTextOpenWorldCreatorProductionStartV1({ ...prepared.nativeInput, expectedPlanHash: input.planHash },
    () => assertWorkspaceCommitAuthority(auth))
  const actual = await recoverMcpOpenWorldCreatorStart(await readAuthorizedWorkspace(auth), written.productionId, prepared.commandId)
  if (!actual || actual.buildId !== written.result.buildId || actual.startHash !== prepared.result.startHash) {
    throw new ProjectCopyError('/source_38a2f4276327ecc09f201936', 'The original native Creator Build could not be verified.')
  }
  return actual
}
