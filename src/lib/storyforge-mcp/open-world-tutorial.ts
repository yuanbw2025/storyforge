import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { parseTextOpenWorldModulesV1 } from '../open-world/modules'
import { projectTextOpenWorldPlayerEndingV1 } from '../open-world/player-ending'
import { createTextOpenWorldPlayerTutorialStoreV1, projectTextOpenWorldPlayerTutorialsV1,
  projectTextOpenWorldTutorialFeatureSupportV1, readTextOpenWorldPlayerTutorialProgressV1,
  type TextOpenWorldPlayerTutorialScopeV1 } from '../open-world/player-tutorials'
import { projectTextOpenWorldScenesV1 } from '../open-world/scene-projection'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { projectActionAvailability, readAuthorizedMcpOpenWorldPlayer, readOpenWorldSession } from './open-world-player'

type Target = McpToolArguments['storyforge_open_world_player_tutorial_get'] | McpToolArguments['storyforge_device_example_tutorial_get']
type Change = McpToolArguments['storyforge_open_world_player_tutorial_change'] | McpToolArguments['storyforge_device_example_tutorial_change']

const changed = () => new McpActionError('conflict', 'Read the current local tutorial progress for this save again.')
const pageSize = 16

async function readTutorial(owner: WorkspaceOwnershipResolution, { sessionId }: Target) {
  const { runtime, projection, session } = await readOpenWorldSession(owner, sessionId)
  if (!projection || projectTextOpenWorldPlayerEndingV1({ projection, sessionStatus: session.status }).phase !== 'in-progress') throw mcpUnavailable()
  const { runtimePackage } = await verifyProductRuntimeSessionSourceV1({ scope: owner.scope, session })
  const scope: TextOpenWorldPlayerTutorialScopeV1 = { productionKey: runtimePackage.definition.productKey,
    runtimeChannel: session.productReleaseId != null ? 'release' : 'build-preview' }
  const progress = readTextOpenWorldPlayerTutorialProgressV1(scope)
  const revision = hashCanonicalValueInTransactionV1({ sessionId, runtimeSourceHash: runtime.runtimeSourceHash, scope, progress })
  return { scope, progress, projection, status: { sessionId, title: runtime.title, runtimeChannel: scope.runtimeChannel, revision,
    suppressAutomatic: progress.suppressAutomatic, completedCount: progress.completedStepKeys.length, skippedCount: progress.skippedStepKeys.length } }
}

function helpProjection({ projection, scope, progress }: Awaited<ReturnType<typeof readTutorial>>) {
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const featureSupport = projectTextOpenWorldTutorialFeatureSupportV1(
    modules, projectTextOpenWorldScenesV1(projection).status !== 'unsupported', scope.runtimeChannel,
  )
  return projectTextOpenWorldPlayerTutorialsV1({
    progress,
    featureSupport,
    featureAvailability: {},
    availableActionKeys: projectActionAvailability(projection).filter(entry => entry.available).map(entry => entry.action.key),
    authoredTutorials: modules.presentation.tutorials,
  })
}

export async function readMcpOpenWorldTutorial(auth: McpAuthorization, input: Target) {
  const tutorial = await readTutorial(await readAuthorizedMcpOpenWorldPlayer(auth, input), input)
  if (!input.help) return tutorial.status
  const help = helpProjection(tutorial)
  if (input.help.kind === 'list') {
    const offset = input.help.offset ?? 0
    const steps = help.steps.slice(offset, offset + pageSize)
      .map(({ key, title, status, targetView }) => ({ key, title, status, targetView }))
    return { ...tutorial.status, steps, total: help.steps.length,
      nextOffset: offset + steps.length < help.steps.length ? offset + steps.length : null,
      incompatibleAuthoredTutorialCount: help.incompatibleAuthoredTutorialCount }
  }
  const { stepKey } = input.help
  const step = help.steps.find(entry => entry.key === stepKey)
  if (!step) throw mcpUnavailable()
  return { ...tutorial.status, step, stepHash: hashCanonicalValueInTransactionV1(step) }
}

async function checkedTutorial(auth: McpAuthorization, input: Change) {
  const tutorial = await readTutorial(await readAuthorizedMcpOpenWorldPlayer(auth, input), input)
  if (tutorial.status.revision !== input.expectedRevision) throw changed()
  const { action } = input
  if (typeof action === 'string') return { ...tutorial, step: null }
  const step = helpProjection(tutorial).steps.find(entry => entry.key === action.stepKey)
  if (!step || hashCanonicalValueInTransactionV1(step) !== action.expectedStepHash) throw changed()
  return { ...tutorial, step }
}

export async function previewMcpOpenWorldTutorial(auth: McpAuthorization, input: Change) {
  const { status, step } = await checkedTutorial(auth, input)
  return { ...status, step }
}

export async function changeMcpOpenWorldTutorial(auth: McpAuthorization, input: Change) {
  const before = await checkedTutorial(auth, input)
  const store = createTextOpenWorldPlayerTutorialStoreV1(before.scope)
  if (canonicalStringify(store.getSnapshot()) !== canonicalStringify(before.progress)) throw changed()
  assertMcpAuthorization(auth)
  const { action } = input
  let expected: typeof before.progress
  if (typeof action !== 'string') {
    expected = action.kind === 'complete' ? store.complete(action.stepKey) : store.skip(action.stepKey)
  } else {
    expected = action === 'reset' ? store.reset() : store.setSuppress(action === 'pause')
  }
  const stored = readTextOpenWorldPlayerTutorialProgressV1(before.scope)
  if (canonicalStringify(stored) !== canonicalStringify(expected)) throw changed()
  const after = await readTutorial(await readAuthorizedMcpOpenWorldPlayer(auth, input), input)
  if (canonicalStringify(after.scope) !== canonicalStringify(before.scope)
    || canonicalStringify(after.progress) !== canonicalStringify(expected)) throw changed()
  const result = { ...after.status, changed: after.status.revision !== before.status.revision }
  if (typeof action === 'string') return result
  const status = stored.completedStepKeys.includes(action.stepKey) ? 'completed' : 'skipped'
  return { ...result, step: { key: action.stepKey, status } }
}
