import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { projectTextOpenWorldPlayerEndingV1 } from '../open-world/player-ending'
import { createTextOpenWorldPlayerTutorialStoreV1, readTextOpenWorldPlayerTutorialProgressV1,
  type TextOpenWorldPlayerTutorialScopeV1 } from '../open-world/player-tutorials'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { readAuthorizedMcpOpenWorldPlayer, readOpenWorldSession } from './open-world-player'

type Target = McpToolArguments['storyforge_open_world_player_tutorial_get'] | McpToolArguments['storyforge_device_example_tutorial_get']
type Change = McpToolArguments['storyforge_open_world_player_tutorial_change'] | McpToolArguments['storyforge_device_example_tutorial_change']

const changed = () => new McpActionError('conflict', 'Read the current local tutorial progress for this save again.')

async function readTutorial(owner: WorkspaceOwnershipResolution, { sessionId }: Target) {
  const { runtime, projection, session } = await readOpenWorldSession(owner, sessionId)
  if (!projection || projectTextOpenWorldPlayerEndingV1({ projection, sessionStatus: session.status }).phase !== 'in-progress') throw mcpUnavailable()
  const { runtimePackage } = await verifyProductRuntimeSessionSourceV1({ scope: owner.scope, session })
  const scope: TextOpenWorldPlayerTutorialScopeV1 = { productionKey: runtimePackage.definition.productKey,
    runtimeChannel: session.productReleaseId != null ? 'release' : 'build-preview' }
  const progress = readTextOpenWorldPlayerTutorialProgressV1(scope)
  const revision = await hashCanonicalValue({ sessionId, runtimeSourceHash: runtime.runtimeSourceHash, scope, progress })
  return { scope, progress, status: { sessionId, title: runtime.title, runtimeChannel: scope.runtimeChannel, revision,
    suppressAutomatic: progress.suppressAutomatic, completedCount: progress.completedStepKeys.length, skippedCount: progress.skippedStepKeys.length } }
}

export async function readMcpOpenWorldTutorial(auth: McpAuthorization, input: Target) {
  return (await readTutorial(await readAuthorizedMcpOpenWorldPlayer(auth, input), input)).status
}

async function checkedTutorial(auth: McpAuthorization, input: Change) {
  const tutorial = await readTutorial(await readAuthorizedMcpOpenWorldPlayer(auth, input), input)
  if (tutorial.status.revision !== input.expectedRevision) throw changed()
  return tutorial
}

export async function previewMcpOpenWorldTutorial(auth: McpAuthorization, input: Change) {
  return (await checkedTutorial(auth, input)).status
}

export async function changeMcpOpenWorldTutorial(auth: McpAuthorization, input: Change) {
  const before = await checkedTutorial(auth, input)
  await readAuthorizedMcpOpenWorldPlayer(auth, input)
  const store = createTextOpenWorldPlayerTutorialStoreV1(before.scope)
  if (canonicalStringify(store.getSnapshot()) !== canonicalStringify(before.progress)) throw changed()
  assertMcpAuthorization(auth)
  const expected = input.action === 'reset' ? store.reset() : store.setSuppress(input.action === 'pause')
  const stored = readTextOpenWorldPlayerTutorialProgressV1(before.scope)
  if (canonicalStringify(stored) !== canonicalStringify(expected)) throw changed()
  const after = await readTutorial(await readAuthorizedMcpOpenWorldPlayer(auth, input), input)
  if (canonicalStringify(after.scope) !== canonicalStringify(before.scope)
    || canonicalStringify(after.progress) !== canonicalStringify(expected)) throw changed()
  return { ...after.status, changed: after.status.revision !== before.status.revision }
}
