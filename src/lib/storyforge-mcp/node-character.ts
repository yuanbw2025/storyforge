import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readCharacterRosterSnapshot } from '../agent/character-copilot'
import { readCharacterSupplementTargetV1 } from '../agent/character-supplement-copilot'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { CHARACTER_DIMENSIONS } from '../character/character-dimensions'
import { db } from '../db/schema'
import { bindAuthoringCharacterTargetV1, listAuthoringCharacterTargetsV1, resolveAuthoringBoundRecordId } from '../node-authoring/bindings'
import { AUTHORING_NODE_BY_ID } from '../node-authoring/catalog'
import type { AuthoringNodeGraph, AuthoringNodeInstance } from '../node-authoring/contracts'
import type { Character, WorkspaceScope } from '../types'
import { assertRecordInScope, assertWorkContentRevisionRowInTransactionV1 } from '../workspace/scope'
import { McpActionError, mcpUnavailable } from './authorization'

type Catalog = McpToolArguments['storyforge_node_character_targets']
type Bind = Extract<McpToolArguments['storyforge_node_flow_edit']['edit'], { kind: 'bind-character' }>
type Selection = { scope: WorkspaceScope; worldGroupId: number | null; node: AuthoringNodeInstance; fieldKey: string }

export function requireMcpNodeCharacterDimension(graph: AuthoringNodeGraph, nodeId: string) {
  const node = graph.nodes.find(row => row.id === nodeId)
  const writes = node && AUTHORING_NODE_BY_ID.get(node.templateId)?.writes
  if (!node || node.disabled || node.binding?.mode === 'live' || writes?.target !== 'characters' || writes.fields?.length !== 1) throw mcpUnavailable()
  return { node, fieldKey: writes.fields[0] }
}

function listTargets({ scope, worldGroupId }: Selection) {
  return listAuthoringCharacterTargetsV1({ projectId: scope.projectId, scope, worldGroupId })
}

type Target = Awaited<ReturnType<typeof listTargets>>[number]

async function describeTarget(scope: WorkspaceScope, target: Target, row: Character | undefined, transaction?: Transaction) {
  if (!row || row.ragDocumentId !== target.documentId || !await (transaction
    ? assertWorkContentRevisionRowInTransactionV1(transaction, scope, 'characters', row, { owner: 'world' })
    : assertRecordInScope(scope, 'characters', row, { owner: 'world' }))) throw mcpUnavailable()
  return { ...target, expectedRevision: hash(row) }
}

export async function describeMcpNodeCharacterTargets(input: Selection, page: Catalog) {
  const available = (await listTargets(input)).sort((left, right) => left.documentId.localeCompare(right.documentId))
  const rows = await db.characters.bulkGet(available.map(target => target.recordId))
  const targets = await Promise.all(available.map((target, index) => describeTarget(input.scope, target, rows[index])))
  const catalogRevision = hash(targets)
  if (page.catalogRevision !== undefined && page.catalogRevision !== catalogRevision
    || page.afterDocumentId !== undefined && page.catalogRevision !== catalogRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e990fd7e18b6908a0a3b5346', 'Read the exact native character picker revision before continuing.'))
  }
  const cursor = page.afterDocumentId === undefined ? -1 : targets.findIndex(target => target.documentId === page.afterDocumentId)
  if (page.afterDocumentId !== undefined && cursor < 0) throw mcpUnavailable()
  const remaining = targets.slice(cursor + 1), selection = remaining.slice(0, 32)
  return { flowId: page.flowId, nodeId: page.nodeId, expectedRevision: page.expectedRevision, fieldKey: input.fieldKey, catalogRevision,
    boundDocumentId: input.node.binding?.ref?.documentId ?? null, targets: selection,
    nextAfterDocumentId: remaining.length > selection.length ? selection[selection.length - 1].documentId : null }
}

export async function prepareMcpNodeCharacterBinding(input: Selection, choice: Bind['target']) {
  const before = input.node.binding?.ref ?? null
  if (!choice) return { binding: undefined, before, after: null }
  const target = (await listTargets(input)).find(entry => entry.documentId === choice.documentId)
  if (!target) throw mcpUnavailable()
  const after = await describeTarget(input.scope, target, await db.characters.get(target.recordId))
  if (after.expectedRevision !== choice.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_e42df6da5bc3d0c4f445d5b0', 'The original target character was edited. Read its current revision.'))
  const sameTarget = before?.documentId === target.documentId && before.fieldKey === input.fieldKey && before.target === 'characters'
  return { binding: sameTarget ? input.node.binding : bindAuthoringCharacterTargetV1(input.fieldKey, target.documentId), before, after }
}

export async function assertMcpNodeCharacterBindingCurrent(scope: WorkspaceScope, target: Target & { expectedRevision: string }, transaction: Transaction) {
  const characters = transaction.table<Character, number>(db.characters.name)
  const actual = await describeTarget(scope, target, await characters.get(target.recordId), transaction)
  if (actual.expectedRevision !== target.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_e42df6da5bc3d0c4f445d5b0', 'The original target character was edited. Read its current revision.'))
}

export async function describeMcpCharacterDimensionModelSource(scope: WorkspaceScope, worldGroupId: number | null, node: AuthoringNodeInstance) {
  const fieldKey = AUTHORING_NODE_BY_ID.get(node.templateId)?.writes?.fields?.[0]
  const dimension = CHARACTER_DIMENSIONS.find(item => item.key === fieldKey)
  const characterId = await resolveAuthoringBoundRecordId({ projectId: scope.projectId, scope, worldGroupId, node, target: 'characters' })
  if (!dimension || characterId == null) throw new McpActionError('conflict', new ProjectCopyText('/source_e9e6bd0adec4562b15a531ea', 'Bind this native dimension node to a character before generation.'))
  const [character, revision] = await Promise.all([
    readCharacterSupplementTargetV1(scope, worldGroupId, characterId), captureWorkspaceContentRevisionV1({ scope, worldGroupId }),
  ])
  return { characterId, worldGroupId, characterName: character.name, fieldKey: dimension.key, fieldLabel: dimension.label,
    expectedRevision: hash({ scope, worldGroupId, character, revision: revision.vectorHash }) }
}

export async function describeMcpCharacterProfileModelSource(scope: WorkspaceScope, worldGroupId: number | null) {
  const project = await db.projects.get(scope.projectId)
  if (!project || project.enableMultiWorld && worldGroupId === null) throw mcpUnavailable()
  const [roster, revision] = await Promise.all([
    readCharacterRosterSnapshot(scope.projectId, worldGroupId, scope), captureWorkspaceContentRevisionV1({ scope, worldGroupId }),
  ])
  return { worldGroupId, characterCount: roster.visibleNames.length,
    expectedRevision: hash({ scope, worldGroupId, roster: roster.serialized, revision: revision.vectorHash }) }
}
