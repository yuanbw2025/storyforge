import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { type ClientBridge, type ClientUpdateState } from '../platform/client-updates'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import type { McpResult } from './receipts'

type UpdateControl = McpToolArguments['storyforge_device_update_control']
type UpdateBridge = ClientBridge & Required<Pick<ClientBridge, 'updateReceipt'>>
const versionPattern = /^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/
const updateStatuses = ['idle', 'checking', 'current', 'available', 'downloading', 'downloaded', 'error']
const installerPlatforms = ['windows', 'macos', 'linux']

function validVersion(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 80 && versionPattern.test(value)
}

function changedUpdateOffer() {
  return new McpActionError('conflict', new ProjectCopyText('/source_d4737fe908a6a1c9e68cb2f5', 'The native update offer changed or is busy. Read the current status again.'))
}

function requireUpdateBridge(auth: McpAuthorization, token: string | undefined): UpdateBridge {
  assertMcpAuthorization(auth)
  const bridge = window.storyforgeClient
  if (auth.capability !== 'device-client-update' || !token || !bridge?.updateReceipt) throw mcpUnavailable()
  return bridge as UpdateBridge
}

async function readOffer(bridge: UpdateBridge) {
  const { supported, mcpUpdateReceipts, platform, currentVersion, status, version, progress } = await bridge.getState()
  if (!supported || !mcpUpdateReceipts || !installerPlatforms.includes(platform) || !validVersion(currentVersion)
    || !updateStatuses.includes(status) || (version !== undefined && !validVersion(version))) throw mcpUnavailable()
  return { platform, currentVersion, status, version,
    progress: typeof progress === 'number' && Number.isFinite(progress) && progress >= 0 && progress <= 100 ? progress : undefined }
}

export async function readMcpClientUpdate(auth: McpAuthorization, token: string | undefined) {
  const bridge = requireUpdateBridge(auth, token)
  const offer = await readOffer(bridge)
  const revision = await hashCanonicalValue(offer)
  assertMcpAuthorization(auth)
  return { ...offer, revision }
}

export async function reviewMcpClientUpdate(auth: McpAuthorization, token: string | undefined, input: UpdateControl) {
  const { revision, currentVersion, status, version } = await readMcpClientUpdate(auth, token)
  if (input.expectedRevision !== revision) throw changedUpdateOffer()
  if ((input.action === 'check' && ['checking', 'downloading', 'downloaded'].includes(status))
    || (input.action === 'download' && (status !== 'available' || !version))
    || (input.action === 'install' && (status !== 'downloaded' || !version))) throw changedUpdateOffer()
  return { action: input.action, expected: { currentVersion, status, version } }
}

export type McpClientUpdateReview = Awaited<ReturnType<typeof reviewMcpClientUpdate>>

function unverifiedUpdate(): McpResult {
  return { state: 'needs_verification', message: 'Verify the original update operation in StoryForge before requesting another action.' }
}

export async function readMcpClientUpdateReceipt(auth: McpAuthorization, token: string | undefined, operationId: string): Promise<McpResult | undefined> {
  const bridge = requireUpdateBridge(auth, token)
  if (!token) throw mcpUnavailable()
  const [receipt, live] = await Promise.all([bridge.updateReceipt(operationId, token), readOffer(bridge)])
  assertMcpAuthorization(auth)
  if (!receipt || receipt.operationId !== operationId || receipt.platform !== live.platform) return undefined
  const { action, phase, startedFrom, targetVersion, recordedAt } = receipt
  if (!['check', 'download', 'install'].includes(action) || !validVersion(startedFrom)
    || (targetVersion !== null && !validVersion(targetVersion)) || !Number.isSafeInteger(recordedAt)) return undefined
  const result = { action, phase, startedFrom, targetVersion, recordedAt, platform: live.platform,
    currentVersion: live.currentVersion, nativeStatus: live.status }
  if (phase === 'cancelled' || phase === 'failed') return { state: phase, operationId, result }
  if ((phase === 'checked' && action === 'check') || (phase === 'downloaded' && action === 'download')) {
    return { state: 'completed', operationId, result }
  }
  if (action === 'install' && phase === 'handed-off' && targetVersion === live.currentVersion && startedFrom !== targetVersion) {
    return { state: 'committed', operationId, result: { ...result, targetVersionRunning: true } }
  }
  if (phase !== 'accepted' && (phase !== 'handed-off' || action !== 'install')) return undefined
  return { ...unverifiedUpdate(), operationId, result }
}

export async function executeMcpClientUpdate(auth: McpAuthorization, token: string | undefined, input: UpdateControl, operationId: string): Promise<McpResult> {
  const bridge = requireUpdateBridge(auth, token)
  if (!token) throw mcpUnavailable()
  const { action, expected } = await reviewMcpClientUpdate(auth, token, input)
  assertMcpAuthorization(auth)
  const native: ClientUpdateState = await bridge[action]({ browserToken: token, operationId, expected })
  if (action === 'install' && native.updateOutcome === 'busy') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a9de038290a25b1b4d13a9c0', 'StoryForge is still saving edits or waiting for an approved operation. Review your work before installing.'))
  }
  if (native.updateOutcome === 'changed' || native.updateOutcome === 'busy') throw changedUpdateOffer()
  return await readMcpClientUpdateReceipt(auth, token, operationId) ?? unverifiedUpdate()
}
