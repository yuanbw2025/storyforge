import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { parseTextOpenWorldCommandEventPayloadV1 } from '../open-world/command-contract'
import { readTextOpenWorldDirectorAdviceReasonV1 } from '../open-world/director'
import { parseTextOpenWorldEffectsAppliedEventPayloadV1 } from '../open-world/event-contract'
import { readTextOpenWorldFeedbackV1 } from '../open-world/feedback'
import { getTextOpenWorldRuntimeAISkillContractV1 } from '../open-world/runtime-ai-contract'
import { createTextOpenWorldRuntimeAIPreferencesStoreV1 } from '../open-world/runtime-ai-preferences'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import type { AIConfig } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readOpenWorldSession } from './open-world-player'

type Owner = WorkspaceOwnershipResolution
type Change = McpToolArguments['storyforge_open_world_player_director_change']
export const openWorldDirectorModelCategory = getTextOpenWorldRuntimeAISkillContractV1('prose.text-open-world-runtime-direction').model.routeCategory

const changed = () => new McpActionError('conflict', 'The open world’s local narrative director permission changed.')

async function activeDirectorProduct(owner: Owner, sessionId: number) {
  const { projection, runtime, session } = await readOpenWorldSession(owner, sessionId)
  if (!projection || projection.runtimePackage.sourceManifest.kind !== 'world-release') throw mcpUnavailable()
  const { runtimePackage } = await verifyProductRuntimeSessionSourceV1({ scope: owner.scope, session })
  return { runtime, productKey: runtimePackage.definition.productKey }
}

export async function readMcpOpenWorldDirectorPreference(owner: Owner, sessionId: number) {
  const { runtime, productKey } = await activeDirectorProduct(owner, sessionId)
  const enabled = createTextOpenWorldRuntimeAIPreferencesStoreV1(productKey).getSnapshot().directionEnabled
  return { sessionId, title: runtime.title, runtimeSourceHash: runtime.runtimeSourceHash, productKey, enabled,
    revision: await hashCanonicalValue({ productKey, enabled }) }
}

export async function previewMcpOpenWorldDirectorPreference(owner: Owner, input: Change) {
  const before = await readMcpOpenWorldDirectorPreference(owner, input.sessionId)
  if (before.revision !== input.expectedRevision) throw changed()
  return before
}

export async function saveMcpOpenWorldDirectorPreference(owner: Owner, auth: McpAuthorization, input: Change) {
  const before = await previewMcpOpenWorldDirectorPreference(owner, input)
  await assertWorkspaceCommitAuthority(auth)
  const store = createTextOpenWorldRuntimeAIPreferencesStoreV1(before.productKey)
  if (store.getSnapshot().directionEnabled !== before.enabled) throw changed()
  assertMcpAuthorization(auth)
  if (before.enabled !== input.enabled) store.write({ directionEnabled: input.enabled })
  const actual = await readMcpOpenWorldDirectorPreference(owner, input.sessionId)
  if (actual.enabled !== input.enabled || actual.productKey !== before.productKey) throw changed()
  return { ...actual, changed: before.enabled !== actual.enabled }
}

export async function requireMcpOpenWorldDirectorPreference(owner: Owner, sessionId: number, runtimeSourceHash: string) {
  const pref = await readMcpOpenWorldDirectorPreference(owner, sessionId)
  if (pref.runtimeSourceHash !== runtimeSourceHash) throw changed()
  if (!pref.enabled) throw new McpActionError('conflict', 'Enable the native narrative director for this product before requesting its model.')
}

export async function prepareMcpOpenWorldDirectorAction(owner: Owner, auth: McpAuthorization,
  input: { sessionId: number; runtimeSourceHash: string }, model: McpCapturedModel | undefined, onRunCreated: (runId: number) => Promise<void>) {
  const { sessionId, runtimeSourceHash } = input
  await requireMcpOpenWorldDirectorPreference(owner, sessionId, runtimeSourceHash)
  const aiConfig = await readMcpConfirmedModelConfig([model], 'Configure the narrative director’s model before requesting it.')
  return { runtimeDirectionAIConfig: aiConfig, runtimeDirectionAuthority: { signal: auth.signal, onRunCreated,
    assertBeforeModel: async (actual: AIConfig) => {
      await assertWorkspaceCommitAuthority(auth)
      await requireMcpOpenWorldDirectorPreference(owner, sessionId, runtimeSourceHash)
      await assertMcpActualModel([model], actual, openWorldDirectorModelCategory)
    } } }
}

export async function readMcpOpenWorldDirectorResult(owner: Owner, sessionId: number, playerCommandId: string, runId?: number) {
  const run = runId === undefined ? undefined : await readInstanceAgentRunV1(owner.scope, runId)
  if (run && (run.run.productRuntimeSessionId !== sessionId || !run.contract.executionBindings?.some(item => item.skillId === 'prose.text-open-world-runtime-direction'))) {
    throw mcpUnavailable()
  }
  const events = await db.productRuntimeEvents.where('sessionId').equals(sessionId).sortBy('sequence')
  const nativeSequence = run?.contract.scope.runtime?.baseSequence
  const command = events.find(row => {
    if (row.type !== 'text-open-world.command.committed' || row.actorKey !== 'system') return false
    const { envelope } = parseTextOpenWorldCommandEventPayloadV1(JSON.parse(row.payloadJson))
    const cause = envelope.payload.systemCauseCommandId
    return typeof envelope.payload.directorTrigger === 'string' && (cause === playerCommandId || (cause == null && row.sequence === nativeSequence))
  })
  const feedback = command?.commandId && await readTextOpenWorldFeedbackV1({ sessionId, commandId: command.commandId })
  const settled = feedback && feedback.phase === 'terminal'
    ? events.find(row => row.type === 'text-open-world.effects.applied' && row.sequence === feedback.resultingSequence) : undefined
  const evidence = settled && parseTextOpenWorldEffectsAppliedEventPayloadV1(JSON.parse(settled.payloadJson))
  const actual = evidence?.plan.authorization
  const attempt = run && { runId: run.run.id, state: run.projection.state, receiptHash: run.projection.terminalReceiptHash ?? null }
  if (actual?.kind !== 'director-settlement') return { status: command ? 'awaiting-settlement' : 'no-director-action', attempt: attempt ?? null }
  const advice = readTextOpenWorldDirectorAdviceReasonV1(actual.selection.reason)
  if (advice && advice.terminalReceiptHash !== attempt?.receiptHash) throw changed()
  return { status: advice ? 'adopted' : run ? run.projection.state === 'completed' ? 'no-bias' : 'deterministic-fallback' : 'not-requested-by-rules',
    attempt: attempt ?? null, commandId: command?.commandId, eventSequence: settled?.sequence, trigger: actual.trigger,
    outcome: actual.selection.outcomeKind, selectedCandidateKey: actual.selection.sourceKey,
    candidateHash: advice?.candidateHash ?? null, contextManifestHash: advice?.contextManifestHash ?? null }
}
