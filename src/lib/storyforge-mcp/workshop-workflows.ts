import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import { allowsMcpWorkshopTools, type WorkshopTool } from '../../../scripts/storyforge-mcp/workshop-tools.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { createExtensionFlow, extensionFlowPath, inspectExtensionFlow } from '../extensions/flows'
import { safeStartup } from '../extensions/runtime'
import { activePackages, matchesExtensionScope } from '../extensions/store'
import type { ExtensionReviewRequest } from '../extensions/types'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { extensionActorKey, requireWorkshopWorkspace, resolveAuthorizedScope } from './workshop-scope'

export type McpWorkshopWorkflowCommand = {
  name: 'storyforge_extension_workflow_copy'
  ok: true
  args: { requestKey: string; toolName: string }
}

const workflowTables = [db.extensionProfiles, db.extensionPackages, db.extensionContracts]

async function availableWorkflows(auth: McpAuthorization, transaction?: Transaction) {
  if (!allowsMcpWorkshopTools(auth.capability, auth.product) || safeStartup()) return []
  const { scope } = await resolveAuthorizedScope(auth, 'work', transaction)
  const work = await db.works.get(scope.workId!)
  if (work?.kind !== 'novel' || work.novelProfile !== 'long') return []
  const packages = await activePackages(scope).catch(() => [])
  const definitions = await Promise.all(packages.map(async ({ profile, pkg }) => {
    if (profile.id === undefined || !matchesExtensionScope(scope, profile) || !pkg.manifest.permissions.includes('flows')) return []
    const contract = await db.extensionContracts.where('[profileId+digest]').equals([profile.id, profile.digest]).first()
    if (!contract || !matchesExtensionScope(scope, contract) || !contract.manifest.permissions.includes('flows')) return []
    return (contract.manifest.flows ?? []).map(({ id: flowId }) => ({ profile, scope, flowId }))
  }))
  const workflows = await Dexie.waitFor(Promise.all(definitions.flat().map(async ({ profile, scope, flowId }) => {
    const { id: profileId, pluginId, digest, generation, revision } = profile
    const identity = await hashCanonicalValue({ scope, profileId, pluginId, digest, generation, revision, flowId })
    const tool = { name: 'storyforge_ext_flow_' + identity.slice(0, 32), pluginId, flowId }
    const request: ExtensionReviewRequest = { scope, profileId, pluginId, digest, flowId, kind: 'workflow', instruction: getProjectCopy().text('/source_8b7b6a2904ac4792aa78a73f') }
    return { tool, request }
  })))
  return safeStartup() ? [] : workflows
}

export async function listMcpWorkshopWorkflows(auth: McpAuthorization): Promise<WorkshopTool[]> {
  try {
    const workflows = await db.transaction('r', [db.projects, db.works, ...workflowTables],
      async transaction => availableWorkflows(auth, transaction))
    requireWorkshopWorkspace(auth, true)
    return workflows.map(({ tool }) => tool)
  } catch (error) {
    if (error instanceof McpActionError && error.state === 'not_available') return []
    throw error
  }
}

function changedWorkflow() {
  return new McpActionError('conflict', new ProjectCopyText('/source_e07539f618cc47c35d1ee739', 'The enabled Workshop workflow changed. Discover the current tools and review again.'))
}

async function currentWorkflow(auth: McpAuthorization, toolName: string, transaction?: Transaction) {
  const match = (await availableWorkflows(auth, transaction)).find(({ tool }) => tool.name === toolName)
  requireWorkshopWorkspace(auth, true)
  return match
}

export async function prepareMcpWorkshopWorkflow(auth: McpAuthorization, toolName: string) {
  const active = await currentWorkflow(auth, toolName)
  if (!active) throw mcpUnavailable()
  const { request } = active
  const { profile, flow, graph } = await inspectExtensionFlow(request)
  const workspace = await readAuthorizedWorkspace(auth)
  const graphHash = await hashCanonicalValue(graph)
  requireWorkshopWorkspace(auth, true)
  return { request, workspaceScope: workspace.scope, workspaceUid: workspace.project.workspaceUid!,
    path: extensionFlowPath(request.scope.projectId), review: { workTitle: workspace.work.title, name: flow.name,
      pluginId: profile.pluginId, version: profile.version, packageDigest: profile.digest, workflowId: flow.id,
      graphHash, nodes: graph.nodes.length, edges: graph.edges.length } }
}

export type McpWorkshopWorkflowPreparation = Awaited<ReturnType<typeof prepareMcpWorkshopWorkflow>>

export async function readMcpWorkshopWorkflowReceipt(auth: McpAuthorization, operationId: string) {
  const { scope, workspaceUid } = await resolveAuthorizedScope(auth, 'work')
  const actorKey = await extensionActorKey()
  const receipt = await db.extensionScopeActionReceipts.where('operationId').equals(operationId).first()
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth, true)
  if (!receipt?.workflow || receipt.expiresAt <= Date.now() || receipt.actorKey !== actorKey
    || receipt.workspaceUid !== workspaceUid || !matchesExtensionScope(scope, receipt)) return undefined
  return { ...receipt.workflow, scope, committedAt: receipt.committedAt }
}

export async function copyMcpWorkshopWorkflow(auth: McpAuthorization, toolName: string,
  approved: McpWorkshopWorkflowPreparation, operation: { id: string; expiresAt: number }) {
  const active = await currentWorkflow(auth, toolName)
  if (!active) throw changedWorkflow()
  const actorKey = await extensionActorKey()
  const { request, workspaceScope, workspaceUid, path, review } = approved
  const { workflowId, pluginId, version, packageDigest, graphHash, nodes, edges } = review
  await createExtensionFlow(request, {
    scope: workspaceScope,
    tables: [...workflowTables, db.extensionScopeActionReceipts],
    assertCurrent: async transaction => {
      guardMcpTransaction(auth, transaction)
      if (!await currentWorkflow(auth, toolName, transaction)) throw changedWorkflow()
    },
    record: async (row, transaction) => {
      if (row.id === undefined || row.name !== review.name
        || await Dexie.waitFor(hashCanonicalValue(JSON.parse(row.graphJson))) !== graphHash) throw changedWorkflow()
      const committedAt = Date.now()
      const receipts = db.extensionScopeActionReceipts
      await receipts.where('expiresAt').belowOrEqual(committedAt).delete()
      await receipts.add({ ...request.scope, workspaceUid, actorKey, operationId: operation.id, effects: [],
        workflow: { flowId: row.id, workflowId, pluginId, version, packageDigest, graphHash, nodes, edges, path },
        committedAt, expiresAt: operation.expiresAt })
      await assertWorkspaceCommitAuthority(auth, transaction)
      requireWorkshopWorkspace(auth, true)
      if (safeStartup()) throw changedWorkflow()
    },
  })
  const receipt = await readMcpWorkshopWorkflowReceipt(auth, operation.id)
  if (!receipt) throw new ProjectCopyError('/source_9354e9c011f5c4aa738d30ff', 'The native Workshop workflow receipt could not be verified.')
  return receipt
}
