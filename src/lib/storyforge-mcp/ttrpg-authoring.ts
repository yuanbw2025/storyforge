import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments, ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { hashProductProductionValueV2 } from '../product-production/hash'
import {
  parseTtrpgSettings, settingsFromTtrpgDraft, ttrpgSettingsRunFormat, type TtrpgAuthoringDraftV1,
} from '../ttrpg/authoring-contract'
import {
  checkTtrpgSourceSelection, createTtrpgDraft, prepareTtrpgBrief, previewTtrpgBrief, readTtrpgDraft,
  saveTtrpgDraft, saveTtrpgSourceSelection, selectTtrpgWorld, type TtrpgDraftCommit,
} from '../ttrpg/authoring-service'
import { readTtrpgOpenPreviewEnabledV1 } from '../ttrpg/open-preview-preferences'
import { defaultTtrpgSettingsV2 } from '../ttrpg/authoring-contract-v2'
import { createStoryForgeOpenRulePackV2 } from '../ttrpg/storyforge-open-rule-pack'
import { parseRulePackV2 } from '../ttrpg/rule-pack-v2'
import {
  listValidatedTtrpgRulePacksV1, listValidatedTtrpgRulePacksV2, readTtrpgRulePackVersionedV1, saveTtrpgRulePackV2,
} from '../ttrpg/rule-pack-library'
import type { Work } from '../types'
import { resolveWorkspaceOwnership, type WorkspaceOwnershipResolution } from '../workspace/ownership'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { listMcpAuthorWorlds, readMcpAuthorWorld } from './author-worlds'
import {
  assertWorldSourcePurposeCasV1, freezeWorldSourcePurposeV1, prepareWorldSourcePurposeCasV1,
  readWorldSourcePurposeDeclarationV1, worldSourcePurposeTransactionTablesV1,
} from '../world-engine/source-purpose'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, describeMcpWorkspace, guardMcpTransaction,
  McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'

type Owner = WorkspaceOwnershipResolution
type Create = McpToolArguments['storyforge_workspace_create']
type DraftAction = Extract<ParsedMcpTool, { name:
  | 'storyforge_ttrpg_authoring_rules' | 'storyforge_ttrpg_authoring_rule_import'
  | 'storyforge_ttrpg_authoring_read' | 'storyforge_ttrpg_authoring_save'
  | 'storyforge_ttrpg_authoring_world_choices' | 'storyforge_ttrpg_authoring_world_select'
  | 'storyforge_ttrpg_authoring_sources' | 'storyforge_ttrpg_authoring_source_save'
  | 'storyforge_ttrpg_authoring_brief_preview' | 'storyforge_ttrpg_authoring_brief_prepare'
}>

function changed() {
  return new McpActionError('conflict', new ProjectCopyText('/source_7a9ebed1f967d980a9fbea3d', 'The tabletop draft, its title or its frozen source changed. Review it again.'))
}

function checkEntry() {
  if (!evaluateCurrentProductEntryV1('upper.ttrpg').enterable) throw mcpUnavailable()
}

export function checkMcpTtrpgCreation(input: Create) {
  checkEntry()
  if (input.tabletopFormat === 'open' && !readTtrpgOpenPreviewEnabledV1()) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_8a93d23b8c1bfe9e4acae1c9', 'Enable the native open tabletop preview in this browser before creating an open campaign.'))
  }
  if (input.product !== 'ttrpg' || input.description !== undefined || input.targetWordCount !== undefined ||
    input.chatMode !== undefined || input.title.length > 200) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_dbb5b6fc0fbadec13ada3698', 'Create a tabletop draft with its title, then save its native settings.'))
  }
}

export async function recoverMcpTtrpgCreation(workspaceUid: string) {
  const project = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (!project?.id || isBuiltinWorkspace(workspaceUid)) return
  const owner = await resolveWorkspaceOwnership(project.id)
  if (owner.work.kind !== 'ttrpg') return
  const draft = await readTtrpgDraft(owner.scope)
  return { workspace: describeMcpWorkspace(owner), draftId: draft.id, runFormat: ttrpgSettingsRunFormat(settingsFromTtrpgDraft(draft)), path: workPath(owner) }
}

export async function createMcpTtrpgWorkspace(input: Create, auth: McpAuthorization, workspaceUid: string) {
  checkMcpTtrpgCreation(input)
  const settings = input.tabletopFormat === 'open' ? defaultTtrpgSettingsV2('open') : undefined
  const created = await createTtrpgDraft(input.title, settings, {
    workspaceUid, assertCurrent: transaction => {
      checkMcpTtrpgCreation(input)
      guardMcpTransaction(auth, transaction)
    },
  })
  const result = await recoverMcpTtrpgCreation(workspaceUid)
  assertMcpAuthorization(auth)
  if (result?.workspace.projectId !== created.scope.projectId) throw changed()
  return result
}

function summary(draft: TtrpgAuthoringDraftV1, title: string) {
  if (draft.id == null) throw mcpUnavailable()
  return {
    draftId: draft.id, title, revision: draft.revision, runFormat: ttrpgSettingsRunFormat(settingsFromTtrpgDraft(draft)),
    expectedRevision: hashCanonicalValueInTransactionV1({ title, draft }),
    worldReleaseId: draft.worldReleaseId, worldReleaseHash: draft.sourcePurpose?.selectedRelease.releaseHash ?? null,
    sourcePurposeHash: draft.sourcePurpose?.evidenceHash ?? null, suggestionKey: draft.suggestionKey,
    productionId: draft.productionId, preparedRevision: draft.preparedRevision,
  }
}

export async function readMcpTtrpgDraft(owner: Owner) {
  checkEntry()
  if (owner.work.kind !== 'ttrpg') throw mcpUnavailable()
  const draft = await readTtrpgDraft(owner.scope)
  return { draft, current: summary(draft, owner.work.title) }
}

async function reviewSource(input: McpToolArguments['storyforge_ttrpg_authoring_world_select']) {
  const release = await readMcpAuthorWorld(input.releaseId)
  if (release.contentHash !== input.releaseHash) throw changed()
  const proof = await freezeWorldSourcePurposeV1({
    worldReleaseId: input.releaseId, expectedProjectId: release.projectId, expectedWorldId: release.worldId,
    purpose: 'ttrpg', sourceDeclarationHash: input.sourceDeclarationHash,
  })
  const declaration = proof.origin.kind === 'declared' ? readWorldSourcePurposeDeclarationV1(proof.origin) : undefined
  return { world: release.label, releaseHash: release.contentHash, purposeHash: proof.evidenceHash,
    author: declaration?.authorName, license: declaration?.license, attribution: declaration?.attribution,
    warnings: declaration?.contentWarnings }
}

async function sourceWitness(owner: Owner, draft: TtrpgAuthoringDraftV1) {
  if (!draft.worldReleaseId) throw new McpActionError('conflict', new ProjectCopyText('/source_fd0aeb08a50e8ad71d1155c1', 'Select a frozen world before preparing the campaign.'))
  return prepareWorldSourcePurposeCasV1({
    worldReleaseId: draft.worldReleaseId, expectedProjectId: owner.scope.projectId, expectedWorldId: owner.scope.worldId,
    purpose: 'ttrpg', proof: draft.sourcePurpose,
  })
}

function readSettings(input: unknown) {
  try { return parseTtrpgSettings(input) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_5af69320383f3e8e24a238f0', 'The proposed campaign settings do not match the native form.')) }
}

async function campaignRules(owner: Owner, saved: McpToolArguments['storyforge_ttrpg_authoring_rules']['saved']) {
  if (saved) {
    const { record, rulePack } = await readTtrpgRulePackVersionedV1({ scope: owner.scope, rulePackId: saved.id })
    if (record.contentHash !== saved.contentHash) throw changed()
    return { id: record.id, contentHash: record.contentHash, rulePack }
  }
  const [scripted, open] = await Promise.all([
    listValidatedTtrpgRulePacksV1(owner.scope), listValidatedTtrpgRulePacksV2(owner.scope),
  ])
  const choices = (rows: typeof open) => rows.map(({ id, title, ruleSystemId, ruleSystemVersion, contentHash }) =>
    ({ id, title, ruleSystemId, ruleSystemVersion, contentHash }))
  return {
    scripted: { choices: choices(scripted), defaults: defaultTtrpgSettingsV2('scripted') },
    open: { choices: choices(open), defaults: defaultTtrpgSettingsV2('open'), standard: createStoryForgeOpenRulePackV2() },
  }
}

function parseOpenRule(rule: McpToolArguments['storyforge_ttrpg_authoring_rule_import']['rule']) {
  try { return parseRulePackV2(rule === 'standard' ? createStoryForgeOpenRulePackV2() : rule) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_ba0dfb3575072bc9a025fb9e', 'Choose a native open campaign rule pack with its license.')) }
}

export async function reviewMcpTtrpgDraft(owner: Owner, command: DraftAction) {
  const { draft, current } = await readMcpTtrpgDraft(owner)
  if (current.expectedRevision !== command.args.expectedRevision) throw changed()
  switch (command.name) {
    case 'storyforge_ttrpg_authoring_rules':
      return { ...current, rules: await campaignRules(owner, command.args.saved) }
    case 'storyforge_ttrpg_authoring_rule_import':
      return { ...current, importedRule: parseOpenRule(command.args.rule) }
    case 'storyforge_ttrpg_authoring_save':
      return { ...current, title: command.args.title, settings: readSettings(command.args.settings) }
    case 'storyforge_ttrpg_authoring_world_select':
      return { ...current, source: await reviewSource(command.args) }
    case 'storyforge_ttrpg_authoring_source_save': {
      await sourceWitness(owner, draft)
      const { suggestion, selectedLabels } = await checkTtrpgSourceSelection(
        owner.scope, draft.revision, command.args.suggestionKey, command.args.selection,
      )
      return { ...current, startingPoint: suggestion.title, resources: selectedLabels }
    }
    case 'storyforge_ttrpg_authoring_brief_preview':
    case 'storyforge_ttrpg_authoring_brief_prepare': {
      await sourceWitness(owner, draft)
      // The open format derives the SourcePlan identity from this value. Preview and approval must agree.
      const { brief } = await previewTtrpgBrief(owner.scope, draft.revision, current.expectedRevision)
      const briefHash = await hashProductProductionValueV2(brief)
      if (command.name === 'storyforge_ttrpg_authoring_brief_prepare' && command.args.briefHash !== briefHash) throw changed()
      return { ...current, brief, briefHash }
    }
    case 'storyforge_ttrpg_authoring_sources':
      await sourceWitness(owner, draft)
      return current
    default:
      return current
  }
}

export async function recoverMcpTtrpgDraft(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (proof?.receipt.ttrpgRuleImport) {
    const rule = proof.receipt.ttrpgRuleImport
    if (hashCanonicalValueInTransactionV1(rule) !== proof.receipt.postStateHash) return
    return { ...rule, snapshotId: proof.snapshotId }
  }
  const result = proof?.receipt.ttrpgDraftChange
  if (!result || result.expectedRevision !== proof?.receipt.postStateHash) return
  if (!result.briefHash) return { ...result, snapshotId: proof.snapshotId }
  if (!result.productionId || result.preparedRevision !== result.revision) return
  const { recoverMcpProductionBrief } = await import('./production')
  const receipt = await recoverMcpProductionBrief(owner, operationId, result.productionId)
  if (receipt?.state !== 'committed' || receipt.result.briefHash !== result.briefHash) return
  return { ...result, snapshotId: proof.snapshotId, briefRevision: receipt.result.briefRevision,
    sourcePlanHash: receipt.result.sourcePlanHash, nativeCommandId: receipt.result.nativeCommandId }
}

export async function executeMcpTtrpgDraft(owner: Owner, auth: McpAuthorization, command: DraftAction,
  operationId: string, reviewHash: string) {
  const reviewed = await reviewMcpTtrpgDraft(owner, command)
  if (hashCanonicalValueInTransactionV1(reviewed) !== reviewHash) throw changed()
  const { draft, current } = await readMcpTtrpgDraft(owner)
  if (current.expectedRevision !== command.args.expectedRevision) throw changed()
  const disclose = async (data: unknown) => {
    const actual = await readMcpTtrpgDraft(await readAuthorizedWorkspace(auth))
    if (actual.current.expectedRevision !== current.expectedRevision) throw changed()
    return { kind: 'disclosure' as const, summary: current, data }
  }
  switch (command.name) {
    case 'storyforge_ttrpg_authoring_rules':
      if (!('rules' in reviewed)) throw changed()
      return disclose(reviewed.rules)
    case 'storyforge_ttrpg_authoring_read':
      return disclose({ ...current, settings: settingsFromTtrpgDraft(draft),
        selection: draft.selectionJson ? JSON.parse(draft.selectionJson) : null })
    case 'storyforge_ttrpg_authoring_world_choices': {
      return disclose(await listMcpAuthorWorlds({ purpose: 'ttrpg' }))
    }
    case 'storyforge_ttrpg_authoring_sources': {
      if (!draft.worldReleaseId) throw changed()
      const { consultProductProductionStartV1 } = await import('../product-production/service')
      const options = await consultProductProductionStartV1({ scope: owner.scope, worldReleaseId: draft.worldReleaseId })
      return disclose(options)
    }
    case 'storyforge_ttrpg_authoring_brief_preview':
      return disclose(reviewed)
  }
  const source = command.name === 'storyforge_ttrpg_authoring_source_save' || command.name === 'storyforge_ttrpg_authoring_brief_prepare'
    ? await sourceWitness(owner, draft) : undefined
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_be3a13702bf650975ae161dc'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const briefHash = command.name === 'storyforge_ttrpg_authoring_brief_prepare' ? command.args.briefHash : undefined
  const readTitle = async (transaction: Transaction) => {
    const work = await transaction.table<Work, number>(db.works.name).get(owner.scope.workId)
    if (!work || work.kind !== 'ttrpg' || work.projectId !== owner.scope.projectId || work.worldId !== owner.scope.worldId) throw changed()
    return work.title
  }
  const authority: TtrpgDraftCommit = {
    tables: [db.snapshots, ...(source ? worldSourcePurposeTransactionTablesV1() : [])],
    async assertCurrent(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (source) await assertWorldSourcePurposeCasV1(source, transaction)
      const before = summary(await readTtrpgDraft(owner.scope, transaction), await readTitle(transaction))
      if (before.expectedRevision !== current.expectedRevision) throw changed()
    },
    async record(next, transaction) {
      const actual = summary(next, await readTitle(transaction))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, postStateHash: actual.expectedRevision, changedRecords: 1, changeCount: 1,
        ttrpgDraftChange: { ...actual, briefHash },
      }, transaction)
    },
  }
  switch (command.name) {
    case 'storyforge_ttrpg_authoring_rule_import':
      if (!('importedRule' in reviewed)) throw changed()
      await saveTtrpgRulePackV2({
        scope: owner.scope, rulePack: reviewed.importedRule, status: 'validated', immutable: true,
        boundary: {
          tables: [db.snapshots, db.ttrpgAuthoringDrafts],
          assertCurrent: authority.assertCurrent,
          async record(record, changedRule, transaction) {
            const { id, ruleSystemId, ruleSystemVersion, contentHash, title } = record
            if (!id) throw changed()
            const rule = { id, title, ruleSystemId, ruleSystemVersion, contentHash, changed: changedRule }
            await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
              operationId, postStateHash: hashCanonicalValueInTransactionV1(rule), changedRecords: Number(changedRule),
              changeCount: Number(changedRule), ttrpgRuleImport: rule,
            }, transaction)
          },
        },
      })
      break
    case 'storyforge_ttrpg_authoring_save':
      await saveTtrpgDraft(owner.scope, current.revision, readSettings(command.args.settings), command.args.title, authority)
      break
    case 'storyforge_ttrpg_authoring_world_select':
      await selectTtrpgWorld(owner.scope, current.revision, command.args.releaseId, command.args.sourceDeclarationHash, {
        draft: authority,
        assertSource: proof => {
          assertMcpAuthorization(auth)
          if (!('source' in reviewed) || proof.evidenceHash !== reviewed.source.purposeHash) throw changed()
        },
      })
      break
    case 'storyforge_ttrpg_authoring_source_save':
      await saveTtrpgSourceSelection(owner.scope, current.revision, command.args.suggestionKey, command.args.selection, authority)
      break
    case 'storyforge_ttrpg_authoring_brief_prepare':
      await prepareTtrpgBrief(owner.scope, current.revision, {
        commandId: operationId, previewKey: current.expectedRevision, draft: authority,
        assertMayPrepare: () => assertWorkspaceCommitAuthority(auth),
        assertBrief: async brief => { if (await hashProductProductionValueV2(brief) !== briefHash) throw changed() },
      })
      break
  }
  const result = await recoverMcpTtrpgDraft(await readAuthorizedWorkspace(auth), operationId)
  if (result?.snapshotId !== snapshotId) throw changed()
  return { kind: 'committed' as const, result }
}
