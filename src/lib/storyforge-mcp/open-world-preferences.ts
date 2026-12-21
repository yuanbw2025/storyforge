import { ProjectCopyText, joinProjectCopyMessages } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { createTextOpenWorldPlayerPreferencesStoreV1, DEFAULT_TEXT_OPEN_WORLD_PLAYER_PREFERENCES_V1 } from '../open-world/player-preferences'
import { createTextOpenWorldRuntimeAIPreferencesStoreV1 } from '../open-world/runtime-ai-preferences'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, type McpAuthorization } from './authorization'
import { readMcpOpenWorldPreferenceProduct } from './open-world-player'
import type { McpResult } from './receipts'

type Change = McpToolArguments['storyforge_open_world_player_preferences_change']
type Product = Awaited<ReturnType<typeof readMcpOpenWorldPreferenceProduct>>
const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_f9f191aad73ee7e82c034498', 'Refresh the selected Work and its local display preferences.'))

function snapshot({ productKey, runtime }: Product) {
  const settings = createTextOpenWorldPlayerPreferencesStoreV1({ productionKey: productKey }).getSnapshot()
  const { directionEnabled } = createTextOpenWorldRuntimeAIPreferencesStoreV1(productKey).getSnapshot()
  const state = { sessionId: runtime.sessionId, title: runtime.title, runtimeSourceHash: runtime.runtimeSourceHash,
    productKey, settings, directionEnabled }
  return { ...state, revision: hashCanonicalValueInTransactionV1(state) }
}

export async function readMcpOpenWorldPreferences(owner: WorkspaceOwnershipResolution, sessionId: number) {
  return snapshot(await readMcpOpenWorldPreferenceProduct(owner, sessionId))
}

function describe(value: Pick<ReturnType<typeof snapshot>, 'settings' | 'directionEnabled'>) {
  const { fontSizePx, lineHeight, highContrast, reducedMotion, muted, volume } = value.settings
  const state = (on: boolean) => on ? new ProjectCopyText('/source_39eae64cfc41ef3799b26df6', '开') : new ProjectCopyText('/source_5d0ae622f61f8ebf1e88af1f', '关')
  return joinProjectCopyMessages([fontSizePx + ' px', ((p0) => new ProjectCopyText('/source_096fdeba3f74c05da2562d5e', `行距 ${p0}`, { p0 }))(lineHeight), ((p0) => new ProjectCopyText('/source_220f885ec7ce3ffdefab95fc', `高对比度 ${p0}`, { p0 }))(state(highContrast)), ((p0) => new ProjectCopyText('/source_de9a7a27b3e3313074bf2a7c', `减少动画 ${p0}`, { p0 }))(state(reducedMotion)),
    ((p0) => new ProjectCopyText('/source_d4f51fc22a7cf7b25a430230', `静音 ${p0}`, { p0 }))(state(muted)), ((p0) => new ProjectCopyText('/source_1b901d422cfd6d96ef650ccd', `音量 ${p0}%`, { p0 }))(Math.round(volume * 100)), ((p0) => new ProjectCopyText('/source_dbbc652d0726b768eb710647', `导演建议 ${p0}`, { p0 }))(state(value.directionEnabled))], ' · ')
}

export async function previewMcpOpenWorldPreferences(owner: WorkspaceOwnershipResolution, input: Change) {
  const product = await readMcpOpenWorldPreferenceProduct(owner, input.sessionId)
  const before = snapshot(product)
  if (before.revision !== input.expectedRevision) throw stale()
  const { change } = input
  if (change.setting === 'volume' && before.settings.muted) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a2f818d97d0c6b1dbbc95d75', 'Unmute this Work before changing its volume.'))
  }
  const desired = change.setting === 'reset'
    ? { settings: DEFAULT_TEXT_OPEN_WORLD_PLAYER_PREFERENCES_V1, directionEnabled: false }
    : { settings: { ...before.settings, [change.setting]: change.value }, directionEnabled: before.directionEnabled }
  const label = change.setting === 'reset' ? new ProjectCopyText('/source_a8630f9d16752aeafde2fac9', '恢复本机默认，同时关闭导演建议') : new ProjectCopyText('/source_1b4008a4be2010615a79904f', '此作品各版本和存档共用的本机偏好')
  return { before, product, desired, field: { label, value: describe(before), proposed: describe(desired) } }
}

export async function saveMcpOpenWorldPreferences(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: Change): Promise<McpResult> {
  const { before, product, desired } = await previewMcpOpenWorldPreferences(owner, input)
  await assertWorkspaceCommitAuthority(auth)
  const { productKey } = product
  const store = createTextOpenWorldPlayerPreferencesStoreV1({ productionKey: productKey })
  if (snapshot(product).revision !== before.revision) throw stale()
  assertMcpAuthorization(auth)
  const { change } = input
  if (change.setting === 'reset') {
    store.reset()
    createTextOpenWorldRuntimeAIPreferencesStoreV1(productKey).reset()
  } else {
    store.write({ [change.setting]: change.value })
  }
  // Both stores tolerate failed localStorage writes. Reopen them to check persistence.
  const after = snapshot(product)
  if (canonicalStringify(after.settings) !== canonicalStringify(desired.settings) || after.directionEnabled !== desired.directionEnabled) {
    return { state: 'needs_verification', result: after, message: 'The browser could not persist all reviewed preferences. Check this Work in StoryForge.' }
  }
  return { state: after.revision === before.revision ? 'completed' : 'committed', result: after }
}
