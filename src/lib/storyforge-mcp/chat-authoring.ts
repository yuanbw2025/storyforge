import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { DEFAULT_CHAT_SETTINGS_V2, DEFAULT_CHAT_SETTINGS_V3, parseChatAuthoringSettings,
  type ChatAuthoringDraftV1, type ChatAuthoringSettings } from '../character-interaction/authoring-contract'
import { loadChatBackgroundOptionsV1 } from '../character-interaction/background-source'
import { CHAT_CARD_FILE_LIMIT, confirmChatCharacterCardPreviewV1, previewChatCharacterCardV2,
  type ChatCharacterCardPreviewV1 } from '../character-interaction/character-card'
import type { ChatPrivateCharacterV1 } from '../character-interaction/private-character'
import { confirmChatSourceReviewV1, createChatDraftV1, loadChatSourceProjectionV1, prepareChatDraftSettingsV1,
  readChatDraftV1, saveChatDraftV1, selectChatWorldV1, type ChatDraftCommitAuthorityV1 } from '../character-interaction/draft-service'
import { chatProjectionResourcesV1, parseChatSourceReviewV1, readChatSourceProjectionViewV1, type ChatSourceReviewV1 } from '../character-interaction/source-projection'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { loadProductProductionConsultationSourceV2 } from '../product-production/world-source'
import type { SnapshotAuthorEditReceiptV1, Work, WorldRelease } from '../types'
import { resolveWorkspaceOwnership, type WorkspaceOwnershipResolution } from '../workspace/ownership'
import { listMcpAuthorWorlds, readMcpAuthorWorld } from './author-worlds'
import { assertWorldSourcePurposeCasV1, freezeWorldSourcePurposeV1, prepareWorldSourcePurposeCasV1, readWorldSourcePurposeDeclarationV1,
  revalidateWorldSourcePurposeV1, worldSourcePurposeTransactionTablesV1 } from '../world-engine/source-purpose'
import { createWorldReference } from '../world-engine/world-reference-v2'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, describeMcpWorkspace, McpActionError,
  mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'

type Owner = WorkspaceOwnershipResolution
type Reference = Pick<McpToolArguments['storyforge_chat_authoring_read'], 'expectedRevision'>
type Save = McpToolArguments['storyforge_chat_authoring_save']
type Select = McpToolArguments['storyforge_chat_authoring_world_select']
type Confirm = McpToolArguments['storyforge_chat_authoring_source_review_confirm']
type ImportCard = McpToolArguments['storyforge_chat_authoring_card_import']
type Summary = NonNullable<SnapshotAuthorEditReceiptV1['chatDraftChange']>

export interface ChatAuthoringConsent {
  title: string
  revision: number
  settings?: ChatAuthoringSettings
  source?: { label: string; hash: string; purposeHash: string; authorName?: string; license?: string; attribution?: string; warnings?: string[] }
  review?: { projectionHash: string; decisions: Array<ChatSourceReviewV1['classifications'][number] & { sourceLabel: string; sourceValueJson: string }> }
  disclosure?: { kind: 'world-choices' | 'source-options' | 'source-review'; hash: string; count: number }
  cardIdentity?: string
}

export interface PreparedMcpChatCard {
  kind: 'chat-card'
  fileName: string
  digest: string
  byteSize: number
  preview: { format: 'json' | 'png' }
  card: ChatCharacterCardPreviewV1
}

const product = 'character-interaction' as const
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_aea4f5e754c8690d6691b4e0', 'Read the current character chat draft and source before approving this operation.'))

export function checkMcpChatCreation(input: McpToolArguments['storyforge_workspace_create']) {
  if (!evaluateCurrentProductEntryV1('upper.character-interaction').enterable) throw mcpUnavailable()
  if (input.description !== undefined || input.targetWordCount !== undefined || input.title.length > 200) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_89da778fadebcc95432f4a78', 'Create a native character chat draft with its title and authoring mode.'))
  }
}

export async function recoverMcpChatCreation(workspaceUid: string) {
  const project = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (!project?.id) return undefined
  const owner = await resolveWorkspaceOwnership(project.id)
  if (owner.work.kind !== product) return undefined
  const draft = await readChatDraftV1(owner.scope)
  return { workspace: describeMcpWorkspace(owner), path: workPath(owner), draftId: draft.id }
}

export async function createMcpChatWorkspace(input: McpToolArguments['storyforge_workspace_create'], auth: McpAuthorization, workspaceUid: string) {
  checkMcpChatCreation(input)
  const settings = input.chatMode === 'story-preview' ? DEFAULT_CHAT_SETTINGS_V3 : DEFAULT_CHAT_SETTINGS_V2
  const created = await createChatDraftV1(input.title, settings, { workspaceUid, assertCurrent: () => assertMcpAuthorization(auth) })
  assertMcpAuthorization(auth)
  const actual = await recoverMcpChatCreation(workspaceUid)
  if (!actual || actual.workspace.projectId !== created.scope.projectId) throw new ProjectCopyError('/source_ebabd1f060995dd1f480ed7a', 'The native character chat draft could not be verified.')
  return actual
}

async function summarize(draft: ChatAuthoringDraftV1, title: string, transaction?: Transaction): Promise<Summary> {
  const { id: draftId, revision, worldReleaseId, sourcePurpose, productionId, settingsJson, conversationJson, roleProfilesJson, sourceUnitsJson } = draft
  if (!draftId) throw mcpUnavailable()
  const releases = transaction ? transaction.table<WorldRelease, number>(db.worldReleases.name) : db.worldReleases
  const release = worldReleaseId == null ? undefined : await releases.get(worldReleaseId)
  if (worldReleaseId != null && (!release || release.projectId !== draft.projectId || release.worldId !== draft.worldId ||
    (sourcePurpose && sourcePurpose.selectedRelease.releaseHash !== release.contentHash))) throw mcpUnavailable()
  const worldReleaseHash = release?.contentHash ?? null
  const sourcePurposeHash = sourcePurpose?.evidenceHash ?? null
  const settings = parseChatAuthoringSettings(JSON.parse(settingsJson))
  const state = { draftId, title, revision, worldReleaseId, worldReleaseHash, sourcePurposeHash,
    productionId, settingsJson, conversationJson, roleProfilesJson, sourceUnitsJson }
  const expectedRevision = transaction ? hashCanonicalValueInTransactionV1(state) : await hashCanonicalValue(state)
  return { draftId, title, revision, expectedRevision, settingsVersion: settings.version, worldReleaseId, worldReleaseHash, sourcePurposeHash,
    productionId, reviewedProjectionHash: settings.version === 1 ? null : settings.sourceReview?.projectionHash ?? null }
}

export async function readMcpChatAuthoring(owner: Owner, reference?: Reference) {
  if (owner.work.kind !== product || !evaluateCurrentProductEntryV1('upper.character-interaction').enterable) throw mcpUnavailable()
  const draft = await readChatDraftV1(owner.scope).catch(() => { throw mcpUnavailable() })
  const summary = await summarize(draft, owner.work.title)
  if (reference && reference.expectedRevision !== summary.expectedRevision) throw changed()
  const consent: ChatAuthoringConsent = { title: summary.title, revision: summary.revision }
  return { draft, summary, consent }
}

export async function discloseMcpChatAuthoring(owner: Owner, input: Reference) {
  const { draft, summary } = await readMcpChatAuthoring(owner, input)
  return { ...summary, settings: parseChatAuthoringSettings(JSON.parse(draft.settingsJson)) }
}

export async function recoverMcpChatAuthoring(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const committed = proof?.receipt.chatDraftChange
  if (proof && committed && proof.receipt.postStateHash === committed.expectedRevision) return { ...committed, snapshotId: proof.snapshotId }
}

function sourceScope(owner: Owner, draft: ChatAuthoringDraftV1) {
  if (!draft.worldReleaseId) throw new McpActionError('conflict', new ProjectCopyText('/source_02e746b456aec194fd653991', 'Select a frozen world for this character chat Work first.'))
  return { worldReleaseId: draft.worldReleaseId, expectedProjectId: owner.scope.projectId, expectedWorldId: owner.scope.worldId,
    purpose: product, proof: draft.sourcePurpose }
}

export async function prepareMcpChatDraftCommit(owner: Owner, auth: McpAuthorization, baseline: Summary, operationId: string, changedRecords: number,
  source?: Awaited<ReturnType<typeof prepareWorldSourcePurposeCasV1>>, importedCharacter?: ChatPrivateCharacterV1) {
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_fceef9165b097ff3b143bd82'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: ChatDraftCommitAuthorityV1 = {
    tables: [db.snapshots, db.worldReleases, ...(source ? worldSourcePurposeTransactionTablesV1() : [])],
    assertCurrent: async transaction => {
      if (source) await assertWorldSourcePurposeCasV1(source, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const work = await transaction.table<Work, number>(db.works.name).get(owner.scope.workId)
      if (!work || (await summarize(await readChatDraftV1(owner.scope, transaction), work.title, transaction)).expectedRevision !== baseline.expectedRevision) {
        throw changed()
      }
    },
    record: async (_, title, transaction) => {
      const draft = await readChatDraftV1(owner.scope, transaction)
      const actual = await summarize(draft, title, transaction)
      if (importedCharacter) {
        const settings = parseChatAuthoringSettings(JSON.parse(draft.settingsJson))
        const character = settings.version === 3 && settings.privateCharacters?.find(row => row.characterKey === importedCharacter.characterKey)
        if (!character || !character.cardOrigin || canonicalStringify(character) !== canonicalStringify(importedCharacter)) {
          throw new ProjectCopyError('/source_43eae3630c7629300018547b', 'The imported native character and original card attribution could not be verified.')
        }
        actual.importedCard = { characterKey: character.characterKey, name: character.name, origin: character.cardOrigin }
      }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: actual.expectedRevision,
        changedRecords, changeCount: 1, chatDraftChange: actual }, transaction)
    },
  }
  return { authority, snapshotId }
}

async function readCommitted(auth: McpAuthorization, operationId: string, snapshotId: number) {
  const actual = await recoverMcpChatAuthoring(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.snapshotId !== snapshotId) throw new ProjectCopyError('/source_723ef1f54976539004434783', 'The native character chat draft receipt could not be verified.')
  return actual
}

function preserveSourceDecisions(previous: ChatAuthoringSettings, requested: Save['settings']) {
  const settings: Record<string, unknown> = structuredClone(requested)
  if (settings.version === 2 || settings.version === 3) {
    const review = previous.version === 1 ? null : previous.sourceReview
    if (Object.prototype.hasOwnProperty.call(settings, 'sourceReview') && canonicalStringify(settings.sourceReview) !== canonicalStringify(review)) {
      throw new ProjectCopyError('/source_5814f6036a2d7013e7db7659', 'Source classifications must be confirmed through the source review.')
    }
    settings.sourceReview = review
  }
  if (settings.version === 3 && Array.isArray(settings.privateCharacters)) {
    const originals = new Map(previous.version === 3 ? previous.privateCharacters?.map(character => [character.characterKey, character.cardOrigin]) : [])
    for (const character of settings.privateCharacters as unknown[]) {
      if (!character || Array.isArray(character) || typeof character !== 'object') continue
      const row = character as Record<string, unknown>
      if (typeof row.characterKey !== 'string') continue
      const origin = originals.get(row.characterKey)
      if (Object.prototype.hasOwnProperty.call(row, 'cardOrigin') && canonicalStringify(row.cardOrigin) !== canonicalStringify(origin)) {
        throw new ProjectCopyError('/source_7899a28abe5bfbc691d8c0c0', 'Character card provenance must come from the native import.')
      }
      if (origin) row.cardOrigin = origin
    }
  }
  return prepareChatDraftSettingsV1(previous, parseChatAuthoringSettings(settings))
}

async function sourceOptions(owner: Owner, draft: ChatAuthoringDraftV1) {
  const source = sourceScope(owner, draft)
  await revalidateWorldSourcePurposeV1(source)
  const [catalog, background] = await Promise.all([
    loadProductProductionConsultationSourceV2({ scope: owner.scope, worldReleaseId: source.worldReleaseId, productType: product }),
    loadChatBackgroundOptionsV1(owner.scope, source.worldReleaseId),
  ])
  return { worldReleaseHash: catalog.worldReference.releaseHash, characters: catalog.selectionOptions.characters, background }
}

export async function previewMcpChatAuthoringSave(owner: Owner, input: Save) {
  const current = await readMcpChatAuthoring(owner, input)
  let settings: ChatAuthoringSettings
  try { settings = preserveSourceDecisions(parseChatAuthoringSettings(JSON.parse(current.draft.settingsJson)), input.settings) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_90f52fc924ada0c2ccfa261f', 'These settings or supplied source decisions fail native character chat validation.')) }
  const playerKey = settings.version === 3 ? settings.narrative.playerCharacterKey : undefined
  const cast = [...settings.characters.map(character => character.sourceKey), ...(playerKey ? [playerKey] : [])]
  const backgrounds = settings.version === 1 ? [] : settings.backgroundResourceKeys ?? []
  if (cast.length || backgrounds.length) {
    const options = await sourceOptions(owner, current.draft)
    if (options.worldReleaseHash !== current.summary.worldReleaseHash) throw changed()
    if (cast.some(key => !options.characters.some(item => item.resourceKey === key)) ||
      backgrounds.some(key => !options.background.some(item => item.resourceKey === key))) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_21fc57ac0829e9d7cf56091f', 'The characters or background keys are unavailable in the selected frozen world.'))
    }
  }
  return { ...current, settings, consent: { ...current.consent, title: input.title ?? current.summary.title, settings } }
}

export async function saveMcpChatAuthoring(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const current = await previewMcpChatAuthoringSave(owner, input)
  const source = current.draft.worldReleaseId ? await prepareWorldSourcePurposeCasV1(sourceScope(owner, current.draft)) : undefined
  const { authority, snapshotId } = await prepareMcpChatDraftCommit(owner, auth, current.summary, operationId, input.title === undefined ? 1 : 2, source)
  await saveChatDraftV1(owner.scope, current.draft.revision, current.settings, input.title, authority)
  return readCommitted(auth, operationId, snapshotId)
}

export async function previewMcpChatWorldSelection(owner: Owner, input: Select) {
  const current = await readMcpChatAuthoring(owner, input)
  const release = await readMcpAuthorWorld(input.releaseId)
  if (!release || release.contentHash !== input.releaseHash) throw mcpUnavailable()
  const [reference, proof] = await Promise.all([
    createWorldReference(input.releaseId),
    freezeWorldSourcePurposeV1({ worldReleaseId: input.releaseId, expectedProjectId: release.projectId,
      expectedWorldId: release.worldId, purpose: product, sourceDeclarationHash: input.sourceDeclarationHash }),
  ]).catch(() => { throw mcpUnavailable() })
  if (reference.releaseHash !== input.releaseHash || proof.selectedRelease.releaseHash !== input.releaseHash) throw mcpUnavailable()
  const declaration = proof.origin.kind === 'declared' ? readWorldSourcePurposeDeclarationV1(proof.origin) : undefined
  const source = { label: release.label, hash: release.contentHash, purposeHash: proof.evidenceHash, authorName: declaration?.authorName,
    license: declaration?.license, attribution: declaration?.attribution, warnings: declaration?.contentWarnings }
  return { ...current, proof, consent: { ...current.consent, source } }
}

export async function selectMcpChatWorld(owner: Owner, auth: McpAuthorization, input: Select, operationId: string, approvedPurpose: string) {
  const current = await previewMcpChatWorldSelection(owner, input)
  if (current.proof.evidenceHash !== approvedPurpose) throw changed()
  const { authority, snapshotId } = await prepareMcpChatDraftCommit(owner, auth, current.summary, operationId, 1)
  await selectChatWorldV1(owner.scope, current.draft.revision, input.releaseId, input.sourceDeclarationHash, {
    assertSource: proof => {
      assertMcpAuthorization(auth)
      if (proof.evidenceHash !== approvedPurpose) throw changed()
    }, draft: authority,
  })
  return readCommitted(auth, operationId, snapshotId)
}

export async function readMcpChatAuthoringDisclosure(owner: Owner, input: Reference & { afterReleaseId?: number },
  kind: NonNullable<ChatAuthoringConsent['disclosure']>['kind'], approvedHash?: string) {
  const current = await readMcpChatAuthoring(owner, input)
  let data: unknown, count: number
  if (kind === 'world-choices') {
    const choices = (await listMcpAuthorWorlds({ purpose: product, narrativeProductType: product }))
      .filter(item => item.id > (input.afterReleaseId ?? 0)).sort((left, right) => left.id - right.id)
    const page = [...new Set(choices.map(item => item.id))].slice(0, 30)
    const last: number | undefined = page[page.length - 1]
    const items = choices.filter(item => last != null && item.id <= last)
    count = items.length
    data = { choices: items, nextAfterReleaseId: count < choices.length ? last : null }
  } else if (kind === 'source-options') {
    const options = await sourceOptions(owner, current.draft)
    if (options.worldReleaseHash !== current.summary.worldReleaseHash) throw changed()
    count = options.characters.length + options.background.length
    data = options
  } else {
    await revalidateWorldSourcePurposeV1(sourceScope(owner, current.draft))
    const projection = await loadChatSourceProjectionV1(owner.scope, current.draft.revision).catch(() => { throw changed() })
    if (projection.worldReleaseHash !== current.summary.worldReleaseHash) throw changed()
    count = projection.characters.length + (projection.playerCharacter ? 1 : 0) + (projection.background?.length ?? 0)
    data = projection
  }
  const hash = await hashCanonicalValue(data)
  if (approvedHash && approvedHash !== hash) throw changed()
  const refreshed = await resolveWorkspaceOwnership(owner.scope.projectId)
  await readMcpChatAuthoring(refreshed, input)
  return { data, summary: current.summary, consent: { ...current.consent, disclosure: { kind, hash, count } } }
}

export async function previewMcpChatSourceReview(owner: Owner, input: Confirm) {
  const current = await readMcpChatAuthoring(owner, input)
  await revalidateWorldSourcePurposeV1(sourceScope(owner, current.draft))
  const projection = await loadChatSourceProjectionV1(owner.scope, current.draft.revision).catch(() => { throw changed() })
  const previous = parseChatAuthoringSettings(JSON.parse(current.draft.settingsJson))
  let review: ChatSourceReviewV1
  try {
    review = parseChatSourceReviewV1(input.review)
    await readChatSourceProjectionViewV1({ draft: projection, classifications: review.classifications, viewerKey: 'player' })
    parseChatAuthoringSettings({ ...previous, version: previous.version === 3 ? 3 : 2, sourceReview: review })
  } catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_47c3799bba59f3df7097b033', 'The classifications fail native fragment, purpose or audience validation.')) }
  if (review.projectionHash !== projection.projectionHash || projection.worldReleaseHash !== current.summary.worldReleaseHash) throw changed()
  const fragments = new Map(chatProjectionResourcesV1(projection).flatMap(source => source.fragments.map(fragment =>
    [fragment.fragmentKey, { sourceLabel: source.label, sourceValueJson: fragment.valueJson }] as const)))
  const decisions = review.classifications.map(decision => ({ ...decision, ...fragments.get(decision.fragmentKey)! }))
  return { ...current, review, consent: { ...current.consent, review: { projectionHash: review.projectionHash, decisions } } }
}

export async function confirmMcpChatSourceReview(owner: Owner, auth: McpAuthorization, input: Confirm, operationId: string) {
  const current = await previewMcpChatSourceReview(owner, input)
  const source = await prepareWorldSourcePurposeCasV1(sourceScope(owner, current.draft))
  const { authority, snapshotId } = await prepareMcpChatDraftCommit(owner, auth, current.summary, operationId, 1, source)
  await confirmChatSourceReviewV1(owner.scope, current.draft.revision, current.review, authority)
  return readCommitted(auth, operationId, snapshotId)
}

export async function previewMcpChatCardImport(owner: Owner, input: ImportCard) {
  const current = await readMcpChatAuthoring(owner, input)
  const settings = parseChatAuthoringSettings(JSON.parse(current.draft.settingsJson))
  if (settings.version !== 3) throw new McpActionError('conflict', new ProjectCopyText('/source_115b1606136cac4c9f2d8d80', 'This authoring draft does not have private experience characters.'))
  if (settings.characters.length + (settings.privateCharacters?.length ?? 0) >= 8) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_cff79be703619a105434f6b1', 'This draft already has the maximum number of participants.'))
  }
  return { ...current, settings, consent: { ...current.consent, cardIdentity: input.identity } }
}

export async function prepareMcpChatCardImport(owner: Owner, input: ImportCard, file: File): Promise<PreparedMcpChatCard> {
  await previewMcpChatCardImport(owner, input)
  if (!file.size || file.size > CHAT_CARD_FILE_LIMIT) throw new McpActionError('invalid_input', new ProjectCopyText('/source_889df764f51243d0ff873026', 'Choose a local Character Card V2 JSON or PNG within 16 MiB.'))
  const card = await previewChatCharacterCardV2({ bytes: await file.arrayBuffer(), fileName: file.name }).catch((cause: unknown) => {
    throw new McpActionError('invalid_input', cause instanceof Error ? cause.message : new ProjectCopyText('/source_a0b7f4dbb53cd27f2f8fd9df', 'Choose a valid Character Card V2 JSON or PNG.'))
  })
  const digest = card.origin.contentHash
  if (input.expectedSha256 && input.expectedSha256 !== digest) throw changed()
  return { kind: 'chat-card', fileName: file.name, digest, byteSize: file.size, preview: { format: card.origin.format }, card }
}

export async function importMcpChatCard(owner: Owner, auth: McpAuthorization, input: ImportCard, file: PreparedMcpChatCard, operationId: string) {
  const current = await previewMcpChatCardImport(owner, input)
  if (file.digest !== file.card.origin.contentHash || file.fileName !== file.card.origin.fileName ||
    input.expectedSha256 && file.digest !== input.expectedSha256) throw changed()
  const character = confirmChatCharacterCardPreviewV1(file.card, input.identity)
  const settings = { ...current.settings, privateCharacters: [...(current.settings.privateCharacters ?? []), character] }
  const { authority, snapshotId } = await prepareMcpChatDraftCommit(owner, auth, current.summary, operationId, 1, undefined, character)
  await saveChatDraftV1(owner.scope, current.draft.revision, settings, undefined, authority)
  const actual = await readCommitted(auth, operationId, snapshotId)
  if (actual.importedCard?.origin.contentHash !== file.digest || actual.importedCard.characterKey !== character.characterKey) throw changed()
  return actual
}
