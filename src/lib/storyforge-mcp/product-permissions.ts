import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValueInTransactionV1 as digest } from '../agent/run/hash'
import { db } from '../db/schema'
import type { Project } from '../types/project'
import type { WorkspaceOwnershipResolution as Owner } from '../workspace/ownership'
import { updateWorkspace } from '../workspace/works'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import {
  assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'

type Change = McpToolArguments['storyforge_product_permissions_set']

function settings(project: Project) {
  const flags = project.productPlatformOptIns
  return {
    productionEnabled: flags?.productProductionV3 === true,
    experimentalGmEnabled: flags?.ttrpgAiGmExperimental === true,
    expectedRevision: digest({ workspaceUid: project.workspaceUid, world: project.activeWorldId, work: project.activeWorkId, flags }),
  }
}

export function readMcpProductPermissions(owner: Owner) {
  return settings(owner.project)
}

function checkChange(project: Project, input: Change) {
  const state = settings(project)
  if (input.expectedRevision !== state.expectedRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_74de6b3541f01dcaec18362c', 'The project permission changed. Review the current setting again.'))
  }
  if (input.change.setting === 'production' ? state.productionEnabled : state.experimentalGmEnabled === input.change.enabled) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_5e003216426d887cbe9d6d27', 'This project already has the requested setting.'))
  }
}

export function reviewMcpProductPermission(owner: Owner, input: Change) {
  checkChange(owner.project, input)
  const production = input.change.setting === 'production'
  if (!production && owner.work.kind !== 'ttrpg' && owner.project.workspacePurpose !== 'world-engine') throw mcpUnavailable()
  return {
    label: production ? '本工作区自动制作 / Workspace production' : '本工作区实验性 AI 主持 / Experimental AI GM',
    value: (input.change.enabled ? '启用 / Enable' : '停用 / Disable') +
      ' · ' + owner.project.workspaceUid + '\n仅更改工作区设置，不启动制作或模型请求。\nThis changes the workspace setting only. Starting production or a model request requires separate approval.',
  }
}

export async function recoverMcpProductPermission(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const result = proof?.receipt.productPermissionChange
  if (result && proof?.receipt.postStateHash === digest(result)) return { ...result, snapshotId: proof.snapshotId }
}

export async function changeMcpProductPermission(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  reviewMcpProductPermission(owner, input)
  const { projectId } = owner.scope
  const snapshotId = await useBackupStore.getState().createSnapshot(projectId, getProjectCopy().text('/source_5ccefa40b4dd487373d24cae'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await db.transaction('rw', [db.projects, db.snapshots], async transaction => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    const current = await db.projects.get(projectId)
    if (!current) throw mcpUnavailable()
    checkChange(current, input)
    const key = input.change.setting === 'production' ? 'productProductionV3' : 'ttrpgAiGmExperimental'
    await updateWorkspace(projectId, { productPlatformOptIns: { ...current.productPlatformOptIns, [key]: input.change.enabled } })
    const saved = await db.projects.get(projectId)
    if (saved?.productPlatformOptIns?.[key] !== input.change.enabled) throw mcpUnavailable()
    const result = { ...settings(saved), setting: input.change.setting }
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, changedRecords: 1, changeCount: 1, postStateHash: digest(result), productPermissionChange: result,
    }, transaction)
  })
  const result = await recoverMcpProductPermission(await readAuthorizedWorkspace(auth), operationId)
  if (result?.snapshotId !== snapshotId) throw mcpUnavailable()
  return result
}
