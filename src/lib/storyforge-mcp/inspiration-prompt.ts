import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { readInspirationWorkspaceV1, useInspirationWorkspaceStore } from '../../stores/inspiration-workspace'
import { usePromptStore } from '../../stores/prompt'
import { createPromptExecutionRequestV1 } from '../agent/prompt-execution'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { db } from '../db/schema'
import { resolveInspirationPromptSelectionV1, selectInspirationPromptTemplateV1, type InspirationPromptChoiceV1 } from '../inspiration/prompt-config'
import { inspirationDraftStorageKeyV1, planInspirationPromptTextDraftV1, readInspirationPromptTextDraftReceiptV1,
  readInspirationPromptTextDraftV1, writeInspirationPromptTextDraftV1, type InspirationPromptTextDraftReceiptV1,
  type InspirationPromptTextDraftV1 } from '../inspiration/prompt-draft'
import type { InspirationWorkspace } from '../types/inspiration-workspace'
import type { PromptTemplate } from '../types/prompt'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpInspirationOwner, inspirationMcpPath, type McpInspirationApproval } from './inspiration'

type Owner = WorkspaceOwnershipResolution
type Status = McpToolArguments['storyforge_work_inspiration_prompt_status']
type Read = McpToolArguments['storyforge_work_inspiration_prompt_read']
type Change = McpToolArguments['storyforge_work_inspiration_prompt_change']
type DraftChange = McpToolArguments['storyforge_work_inspiration_prompt_draft_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_324a1853fb2593bb9861ff8a', 'The original Work prompt binding, template or local draft changed.'))

function templateVersions(templates: PromptTemplate[]) {
  return templates.map(row => ({ templateId: row.id!, templateRevision: hash(row), name: row.name, scope: row.scope, active: row.isActive }))
}

function promptRevision(row: InspirationWorkspace | null, templateSignature: string, draft: InspirationPromptTextDraftV1 | null) {
  return hash({ rowId: row?.id, configuration: row?.promptConfig, templateSignature, draft })
}

async function promptSource(owner: Owner, input: Status) {
  assertMcpInspirationOwner(owner)
  const store = usePromptStore.getState()
  if (!store.loaded) await store.init()
  const { module } = input
  const [row, templates] = await Promise.all([readInspirationWorkspaceV1(owner.scope), db.promptTemplates.where('moduleKey').equals(module).toArray()])
  const effective = await resolveInspirationPromptSelectionV1(module, templates, row?.promptConfig)
  const draft = readInspirationPromptTextDraftV1(inspirationDraftStorageKeyV1(owner.scope), module)
  const templateSignature = hash(templateVersions(templates))
  const expectedRevision = promptRevision(row, templateSignature, draft)
  return { row, templates, effective, draft, templateSignature, expectedRevision }
}

export async function describeMcpInspirationPrompt(owner: Owner, input: Status) {
  const { effective, templates, draft, expectedRevision } = await promptSource(owner, input)
  const { template, templateHash } = effective.selection
  return { ...input, expectedRevision, kind: effective.choice.kind, configurationRevision: effective.config?.revision ?? null,
    effectiveTemplate: { id: template.id, name: template.name, templateHash, scope: template.scope },
    hasLocalDraft: draft !== null, localDraftCurrent: draft ? draft.baseTemplateHash === templateHash : null,
    possibleTemplates: templateVersions(templates), path: inspirationMcpPath(owner) }
}

export async function readMcpInspirationPrompt(owner: Owner, input: Read) {
  const { effective, draft, expectedRevision } = await promptSource(owner, input)
  if (expectedRevision !== input.expectedRevision) throw changed()
  const content = JSON.stringify({ module: input.module, selection: effective.selection, kind: effective.choice.kind,
    parameters: effective.parameters, localDraft: draft, configurationRevision: effective.config?.revision ?? null }, null, 2)
  const review: McpInspirationApproval = { title: owner.work.title, action: 'prompt-read', originalText: content }
  return { review, content }
}

export async function previewMcpInspirationPromptDraftChange(owner: Owner, input: DraftChange) {
  const source = await promptSource(owner, input)
  if (source.expectedRevision !== input.expectedRevision) throw changed()
  const { template, templateHash } = source.effective.selection
  const current = source.draft
  if (input.change.kind === 'edit' && current && current.baseTemplateHash !== templateHash) throw changed()
  if (input.change.kind === 'reuse' && !current) throw mcpUnavailable()
  const draft = planInspirationPromptTextDraftV1(current, templateHash, input.change)
  const review: McpInspirationApproval = { title: owner.work.title, action: 'prompt-draft-change',
    template: { name: template.name, hash: templateHash },
    originalText: JSON.stringify({ module: input.module, draft: current }, null, 2),
    proposedText: JSON.stringify({ module: input.module, operation: input.change.kind, draft }, null, 2) }
  return { source, draft, review }
}

export function recoverMcpInspirationPromptDraftChange(owner: Owner, operationId: string) {
  assertMcpInspirationOwner(owner)
  const receipt = readInspirationPromptTextDraftReceiptV1(inspirationDraftStorageKeyV1(owner.scope), owner.project.workspaceUid, operationId)
  if (!receipt) return undefined
  const { module, kind, expectedRevision, templateHash, draftHash, hasLocalDraft } = receipt
  return { module, kind, expectedRevision, templateHash, draftHash, hasLocalDraft, path: inspirationMcpPath(owner) }
}

export async function changeMcpInspirationPromptDraft(owner: Owner, auth: McpAuthorization, input: DraftChange, operationId: string) {
  const { source, draft } = await previewMcpInspirationPromptDraftChange(owner, input)
  const { scope } = owner
  const key = inspirationDraftStorageKeyV1(scope)
  const receipt: InspirationPromptTextDraftReceiptV1 = { operationId, workspaceUid: owner.project.workspaceUid,
    module: input.module, kind: input.change.kind, expectedRevision: promptRevision(source.row, source.templateSignature, draft),
    templateHash: source.effective.selection.templateHash, draftHash: hash(draft), hasLocalDraft: draft !== null }
  return db.transaction('r', [db.projects, db.inspirationWorkspaces, db.promptTemplates], async transaction => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    const [row, templates] = await Promise.all([readInspirationWorkspaceV1(scope, transaction),
      transaction.table<PromptTemplate, number>(db.promptTemplates.name).where('moduleKey').equals(input.module).toArray()])
    const current = readInspirationPromptTextDraftV1(key, input.module)
    if (promptRevision(row, hash(templateVersions(templates)), current) !== input.expectedRevision) throw changed()
    assertMcpAuthorization(auth)
    writeInspirationPromptTextDraftV1(key, input.module, draft, receipt)
    const result = recoverMcpInspirationPromptDraftChange(owner, operationId)
    if (!result || hash(readInspirationPromptTextDraftV1(key, input.module)) !== receipt.draftHash) {
      throw new ProjectCopyError('/source_2eab53dda59e974092f9e8bc', 'The native browser prompt draft could not be verified.')
    }
    return result
  })
}

export async function previewMcpInspirationPromptChange(owner: Owner, input: Change) {
  const source = await promptSource(owner, input)
  if (source.expectedRevision !== input.expectedRevision) throw changed()
  const { change, module } = input
  let choice: InspirationPromptChoiceV1 = { kind: 'follow-default' }
  if (change.kind === 'bound') {
    const template = source.templates.find(row => row.id === change.templateId)
    if (!template) throw mcpUnavailable()
    if (hash(template) !== change.templateRevision) throw changed()
    const selection = await selectInspirationPromptTemplateV1(template)
    const request = createPromptExecutionRequestV1({ moduleKey: module, selection, parameterValues: change.parameterValues })
    choice = { kind: 'bound', ...selection, parameterValues: request.parameterValues }
  }
  const modes = { ...source.effective.config?.modes, [module]: choice }
  const prospective = await resolveInspirationPromptSelectionV1(module, source.templates,
    JSON.stringify({ version: 1, revision: 1, updatedAt: 0, modes }))
  const review: McpInspirationApproval = { title: owner.work.title, action: 'prompt-change',
    originalText: JSON.stringify({ module, kind: source.effective.choice.kind, name: source.effective.selection.template.name, parameters: source.effective.parameters,
      hasLocalDraft: source.draft !== null }, null, 2),
    proposedText: JSON.stringify({ module, kind: choice.kind, name: prospective.selection.template.name, parameters: prospective.parameters,
      templateHash: prospective.selection.templateHash, localDraftMatches: source.draft ? source.draft.baseTemplateHash === prospective.selection.templateHash : null }, null, 2) }
  return { source, modes, choice, selectionHash: prospective.selection.templateHash, review }
}

export async function recoverMcpInspirationPromptChange(owner: Owner, operationId: string) {
  assertMcpInspirationOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  return proof?.receipt.inspirationPromptChange && { ...proof.receipt.inspirationPromptChange, path: inspirationMcpPath(owner) }
}

export async function changeMcpInspirationPrompt(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const { source, modes, choice, selectionHash } = await previewMcpInspirationPromptChange(owner, input)
  const { scope } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_0e26fb8acacf9560552ac0fe'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const current = source.row
  await useInspirationWorkspaceStore.getState().savePromptConfig(scope, { expected: current ? { id: current.id, promptConfig: current.promptConfig } : null, modes }, {
    tables: [db.promptTemplates, db.snapshots],
    async assertBeforeWrite(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const templates = await transaction.table<PromptTemplate, number>(db.promptTemplates.name).where('moduleKey').equals(input.module).toArray()
      const localDraft = readInspirationPromptTextDraftV1(inspirationDraftStorageKeyV1(scope), input.module)
      if (hash(templateVersions(templates)) !== source.templateSignature || hash(localDraft) !== hash(source.draft)) throw changed()
    },
    async recordWrite(config, workspace, transaction) {
      if (current && (workspace.fragments !== current.fragments || workspace.versions !== current.versions || workspace.updatedAt !== current.updatedAt)) {
        throw new ProjectCopyError('/source_2ee7c754366e024040b159a1', 'The original inspiration fragments or confirmed versions changed during the template save.')
      }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1,
        postStateHash: hash(config), inspirationPromptChange: { module: input.module, kind: choice.kind, configurationRevision: config.revision, selectionHash },
      }, transaction)
    },
  })
  const result = await recoverMcpInspirationPromptChange(owner, operationId)
  if (!result) throw new ProjectCopyError('/source_453152e4622dbe21a37160a0', 'The native inspiration prompt configuration receipt could not be verified.')
  return result
}
