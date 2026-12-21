import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { characterChatPath } from '../character-interaction/navigation'
import { copyChatSaveToReleaseV1 } from '../character-interaction/release-upgrade'
import { verifyChatReleaseUpgradeBranchV1 } from '../character-interaction/release-upgrade-branch'
import { prepareChatReleaseUpgradeV1, readCompletedChatReleaseUpgradeV1, type ChatReleaseUpgradePlanV1 } from '../character-interaction/release-upgrade-plan'
import { db } from '../db/schema'
import { assertProductReleaseUnchanged } from '../product/releases'
import { verifyProductReleaseManifestV1 } from '../product-production/runtime-package'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_chat_player_upgrade_preview']
type Copy = McpToolArguments['storyforge_chat_player_upgrade_copy']
export type McpChatUpgradeWitness = Preview & { planHash: string }
export type ChatUpgradeConsent = ChatReleaseUpgradePlanV1 & { title: string }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_eb943dfb5910ef5e0d66d32f', 'Inspect the current chat save and exact compatibility plan before confirming a copy.'))

export async function getMcpChatUpgrade(owner: Owner, input: Preview) {
  if (owner.work.kind !== 'character-interaction') throw mcpUnavailable()
  const { plan } = await prepareChatReleaseUpgradeV1({ scope: owner.scope, parentSessionId: input.sessionId,
    targetReleaseId: input.targetReleaseId }).catch(() => { throw mcpUnavailable() })
  if (plan.compatibility.targetReleaseHash !== input.targetReleaseHash) throw changed()
  return plan
}

export async function previewMcpChatUpgrade(owner: Owner, input: Copy): Promise<ChatUpgradeConsent> {
  const plan = await getMcpChatUpgrade(owner, input)
  if (!plan.canCopy || plan.planHash !== input.planHash) throw changed()
  return { ...plan, title: input.title }
}

function nativeRequest(input: McpChatUpgradeWitness, operationId: string) {
  return { parentSessionId: input.sessionId, targetReleaseId: input.targetReleaseId, expectedPlanHash: input.planHash, commandId: operationId }
}

export async function recoverMcpChatUpgrade(owner: Owner, input: McpChatUpgradeWitness, operationId: string) {
  if (owner.work.kind !== 'character-interaction') throw mcpUnavailable()
  const child = await readCompletedChatReleaseUpgradeV1(owner.scope, nativeRequest(input, operationId))
  if (!child?.id) return undefined
  const parent = await db.productRuntimeSessions.get(input.sessionId)
  if (!parent?.productReleaseId || parent.projectId !== owner.scope.projectId || parent.workId !== owner.scope.workId ||
    parent.worldId !== owner.scope.worldId || parent.kind !== 'character-interaction' || child.productReleaseId !== input.targetReleaseId) throw mcpUnavailable()
  const [source, target, parentEvents, childEvents] = await Promise.all([
    assertProductReleaseUnchanged(parent.productReleaseId), assertProductReleaseUnchanged(input.targetReleaseId),
    db.productRuntimeEvents.where('sessionId').equals(input.sessionId).toArray(), db.productRuntimeEvents.where('sessionId').equals(child.id).toArray(),
  ])
  for (const release of [source, target]) {
    if (release.projectId !== owner.scope.projectId || release.workId !== owner.scope.workId || release.worldId !== owner.scope.worldId) throw mcpUnavailable()
  }
  if (target.contentHash !== input.targetReleaseHash) throw changed()
  const receipt = childEvents.find(event => event.commandId === operationId && event.sequence === 1 && event.type === 'interaction.release.upgraded')
  if (!receipt) return undefined
  const [parentManifest, childManifest] = await Promise.all([verifyProductReleaseManifestV1(source.manifestJson), verifyProductReleaseManifestV1(target.manifestJson)])
  await verifyChatReleaseUpgradeBranchV1({ parentSession: parent, childSession: child, parentManifest, childManifest, parentEvents, childEvents })
  return { sessionId: child.id, parentSessionId: input.sessionId, throughSequence: child.parentThroughSequence, title: child.title,
    targetReleaseId: target.id, targetReleaseHash: target.contentHash, sourceReleaseHash: source.contentHash, runtimeSourceHash: child.runtimeSourceHash,
    planHash: input.planHash, receiptHash: await hashCanonicalValue(receipt), nativeCommandId: operationId,
    path: characterChatPath('play', owner.scope, { sessionId: child.id }),
    originalPath: characterChatPath('play', owner.scope, { sessionId: input.sessionId }) }
}

export async function copyMcpChatUpgrade(owner: Owner, auth: McpAuthorization, input: Copy, operationId: string) {
  await previewMcpChatUpgrade(owner, input)
  const saved = await copyChatSaveToReleaseV1({ scope: owner.scope, request: nativeRequest(input, operationId), title: input.title },
    () => assertWorkspaceCommitAuthority(auth, Dexie.currentTransaction ?? undefined))
  const actual = await recoverMcpChatUpgrade(await readAuthorizedWorkspace(auth), input, operationId)
  if (!actual || actual.sessionId !== saved.id) throw new ProjectCopyError('/source_92b0b188f2f6167353e9aeb4', 'The original native chat save upgrade receipt could not be verified.')
  return actual
}
