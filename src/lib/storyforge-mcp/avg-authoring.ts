import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { parseAvgAuthorWorkspaceV1, type AvgAuthorWorkspaceV1 } from '../avg/author-workspace-contract'
import { addAvgAuthorWorkspaceMediaV1, removeAvgAuthorWorkspaceMediaV1 } from '../avg/author-workspace-media'
import { parseAvgAuthoringSettingsV1, type AvgAuthoringDraftV1, type AvgAuthoringSettingsV1 } from '../avg/authoring-contract'
import { createAvgAuthoringPresetV1 } from '../avg/authoring-presets'
import { createAvgDraftV1, readAvgDraftV1, saveAvgDraftV1, selectAvgWorldV1, type AvgDraftCommitAuthorityV1 } from '../avg/draft-service'
import { readAvgDraftMediaAssetByKeyV1, saveAvgAuthorWorkspaceV1 } from '../avg/editor-service'
import type { AvgAudioProductionProcessingPlan } from '../avg/audio-production-contract'
import type { AvgSoundPlanningDraftInputV1, AvgSoundProductionDraftV1 } from '../avg/sound-draft-contract'
import type { AvgVoiceProductionDeclarationV1 } from '../avg/voice-assembly-contract'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import type { FrozenRuntimeMediaAssetV2, ProductBuildRecordV1, ProductProductionRecordV1, SnapshotAuthorEditReceiptV1, Work, WorldRelease } from '../types'
import { resolveWorkspaceOwnership, type WorkspaceOwnershipResolution } from '../workspace/ownership'
import { listMcpAuthorWorlds, readMcpAuthorWorld } from './author-worlds'
import { freezeWorldSourcePurposeV1, readWorldSourcePurposeDeclarationV1 } from '../world-engine/source-purpose'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, describeMcpWorkspace, McpActionError,
  mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_avg_authoring_read']
type Save = McpToolArguments['storyforge_avg_authoring_save']
type Choices = McpToolArguments['storyforge_avg_authoring_world_choices']
type Select = McpToolArguments['storyforge_avg_authoring_world_select']
type EditorSave = McpToolArguments['storyforge_avg_authoring_editor_save']
type MediaChange = Extract<EditorSave['source'], { kind: 'media' }>['change']
type AdoptedMedia = Extract<EditorSave['source'], { kind: 'adopted-media' }>
type SoundChange = McpToolArguments['storyforge_avg_authoring_sound_change']
type SoundRetention = Parameters<typeof import('../avg/assembly-service').keepAvgGeneratedSoundStageDraftV1>[0]
type SoundLocalRepair = Parameters<typeof import('../avg/sound-local-repair-service').saveAvgSoundLocalRepairDraftV1>[0]
type VoiceChange = McpToolArguments['storyforge_avg_authoring_voice_change']
type VoiceRetention = Parameters<typeof import('../avg/assembly-service').keepAvgGeneratedVoiceStageDraftV1>[0]
type VoiceLocalRepair = Parameters<typeof import('../avg/voice-local-repair-service').saveAvgVoiceLocalRepairDraftV2>[0]
type Summary = NonNullable<SnapshotAuthorEditReceiptV1['avgDraftChange']>

type ImageDraft = McpToolArguments['storyforge_avg_authoring_image_draft']
export type AvgFamilyConsent = { providerInputAllowed: boolean; derivativeUseAllowed: boolean; declaration: string }

export interface AvgAuthoringConsent {
  title: string
  revision: number
  imageDraft?: { kind: ImageDraft['change']['kind']; json: string; proposalHash?: string }
  settings?: AvgAuthoringSettingsV1
  editor?: { json?: string; hash: string; persisted: boolean }
  revisionSource?: { productionId: number; buildId: number; previewHash: string; valid: boolean; replacesPrior: boolean; preparing: boolean }
  assembly?: { scenes: string[]; sourceHash: string; editorHash?: string; productionId: number | null;
    briefHash?: string; sourcePlanHash?: string; visualPlanning?: object }
  artifact?: { artifactKey: string; buildId: number; hash: string; declaration: string; json?: string; version?: number;
    mediaReview?: 'visual' | 'audio'; requiresAudition?: boolean }
  assemblyBuild?: { buildNumber: number; hash: string; acceptedInputs?: number }
  media?: { name: string; kind: string; license: string; altText?: string; characterTag?: string;
    change?: 'include' | 'remove'; hash?: string }
  soundDraft?: { change: SoundChange['change']['kind']; confirmationHash?: string;
    requirements?: AvgSoundProductionDraftV1['scope']; processing?: AvgAudioProductionProcessingPlan | null;
    retained?: { buildNumber: number; assets: Array<{ assetKey: string; label: string; audioHash: string }> };
    repair?: { buildNumber: number; asset: string; purpose: string; originalHash?: string; recipe: SoundLocalRepair['recipe'] } }
  voiceDraft?: { change: VoiceChange['change']['kind']; confirmationHash?: string;
    requirements?: AvgVoiceProductionDeclarationV1; processing?: AvgAudioProductionProcessingPlan | null;
    retained?: { buildNumber: number; assets: Array<{ assetKey: string; text: string; audioHash: string }> } }
  mediaRecovery?: import('./avg-media-recovery').AvgMediaRecoveryReview
  visualSource?: { buildNumber: number; version: number; hash: string; json: string }
  referenceImage?: import('./avg-visual-sources').ReferenceImageReview
  visualPreparation?: import('./avg-visual-preparation').AvgVisualPreparationReview
  retainedStageImages?: { buildNumber: number; preparesBrief: boolean; images: Array<{ assetKey: string; label: string; bytesHash: string; artifactHash: string }> }
  prototype?: { buildNumber: number; previewHash: string; route?: { sessionId: number; endingKey: string; choiceCount: number }; assetCount?: number }
  choices?: { labels: string[]; hash: string }
  source?: { label: string; hash: string; purposeHash: string; authorName?: string; license?: string; attribution?: string; warnings?: string[] }
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_3512d28184f167d35a5c0f31', 'Read the current native AVG draft or frozen world selection before confirming.'))

export function checkMcpAvgCreation(input: McpToolArguments['storyforge_workspace_create']) {
  if (!evaluateCurrentProductEntryV1('upper.avg').enterable) throw mcpUnavailable()
  if (input.description !== undefined || input.targetWordCount !== undefined || input.title.length > 200) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_4d923542b7a6eb6b1dc77152', 'Create the native AVG Work with its title, then save its own planning form.'))
  }
}

export async function recoverMcpAvgCreation(workspaceUid: string) {
  const project = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (project?.id == null) return undefined
  const owner = await resolveWorkspaceOwnership(project.id)
  if (owner.work.kind !== 'avg') return undefined
  const draft = await readAvgDraftV1(owner.scope)
  return { workspace: describeMcpWorkspace(owner), path: workPath(owner), draftId: draft.id }
}

export async function createMcpAvgWorkspace(input: McpToolArguments['storyforge_workspace_create'], auth: McpAuthorization, workspaceUid: string) {
  checkMcpAvgCreation(input)
  const result = await createAvgDraftV1(input.title, undefined, { workspaceUid, assertCurrent: () => assertMcpAuthorization(auth) })
  assertMcpAuthorization(auth)
  const actual = await recoverMcpAvgCreation(workspaceUid)
  if (!actual || actual.workspace.projectId !== result.scope.projectId) throw new ProjectCopyError('/source_e4ef1c7475e2efea8b02da44', 'The original AVG Work and draft could not be verified.')
  return actual
}

async function summarizeDraft(draft: AvgAuthoringDraftV1, title: string, transaction?: Transaction): Promise<Summary> {
  const { id: draftId, worldReleaseId, revision, productionId } = draft
  if (draftId == null) throw mcpUnavailable()
  const releases = transaction ? transaction.table<WorldRelease, number>(db.worldReleases.name) : db.worldReleases
  const release = worldReleaseId == null ? undefined : await releases.get(worldReleaseId)
  if (worldReleaseId != null && (!release || release.projectId !== draft.projectId || release.worldId !== draft.worldId ||
    (draft.sourcePurpose && release.contentHash !== draft.sourcePurpose.selectedRelease.releaseHash))) throw mcpUnavailable()
  const worldReleaseHash = release?.contentHash ?? null
  const sourcePurposeHash = draft.sourcePurpose?.evidenceHash ?? null
  const expectedRevision = await hashCanonicalValue({ draft, title, worldReleaseHash })
  return { draftId, title, revision, expectedRevision, productionId, worldReleaseId, worldReleaseHash, sourcePurposeHash,
    ...(draft.editorJson && { editorHash: await sha256Text(draft.editorJson) }) }
}

export async function readMcpAvgDraft(owner: Owner, input?: Pick<Read, 'expectedRevision'>) {
  if (owner.work.kind !== 'avg') throw mcpUnavailable()
  return readMcpAvgMediaDraft(owner, input)
}

// Older AVG productions can be owned by the original World Work. Only the
// editor and its media operations may use that explicit native binding.
export async function readMcpAvgMediaDraft(owner: Owner, input?: Pick<Read, 'expectedRevision'>) {
  if (!evaluateCurrentProductEntryV1('upper.avg').enterable) throw mcpUnavailable()
  const draft = await readAvgDraftV1(owner.scope).catch(() => { throw mcpUnavailable() })
  if (owner.work.kind !== 'avg') {
    const { requireMcpProduction } = await import('./production')
    if (draft.productionId == null || (await requireMcpProduction(owner, draft.productionId)).productType !== 'avg') throw mcpUnavailable()
  }
  const summary = await summarizeDraft(draft, owner.work.title)
  if (input && summary.expectedRevision !== input.expectedRevision) throw changed()
  const review: AvgAuthoringConsent = { title: summary.title, revision: summary.revision }
  return { draft, summary, review }
}

export async function discloseMcpAvgDraft(owner: Owner, input: Read) {
  const { draft, summary } = await readMcpAvgDraft(owner, input)
  return { ...summary, settings: parseAvgAuthoringSettingsV1(JSON.parse(draft.settingsJson)) }
}

export async function previewMcpAvgDraftSave(owner: Owner, input: Save) {
  const current = await readMcpAvgDraft(owner, input)
  const settings = parseAvgAuthoringSettingsV1(input.settings)
  return { ...current, review: { ...current.review, title: input.title, settings } }
}

export async function readMcpAvgEditor(owner: Owner, input: Read) {
  const { draft, summary, review } = await readMcpAvgDraft(owner, input)
  const json = draft.editorJson ?? canonicalProductProductionJsonV2(createAvgAuthoringPresetV1())
  const editor = { hash: summary.editorHash ?? await sha256Text(json), persisted: draft.editorJson != null }
  return { json, review: { ...review, editor }, editor }
}

export async function readMcpAvgSoundDraft(owner: Owner) {
  const { draft, summary } = await readMcpAvgDraft(owner)
  const { listAvgSoundLibraryMetadataV2 } = await import('../avg/sound-provider-contract')
  const { avgSoundPreparationEnabledV1, avgSoundProductionExecutionReadyV1 } = await import('../avg/sound-production-brief')
  const { avgAudioProcessingExecutionReadyV1 } = await import('../avg/audio-production-brief')
  const workspace = draft.editorJson ? parseAvgAuthorWorkspaceV1(draft.editorJson) : null
  const requirements = workspace?.soundProduction?.scope
  const library = new Map([...listAvgSoundLibraryMetadataV2(), ...(requirements?.librarySources ?? [])].map(item => [item.sourceKey, item]))
  const production = draft.productionId && workspace ? await (await import('../product-production/service'))
    .readProductProductionDetailsV1(owner.scope, draft.productionId, ['avg']).catch(() => null) : null
  const build = production?.build
  const productionEnabled = avgSoundProductionExecutionReadyV1(), processingEnabled = avgAudioProcessingExecutionReadyV1()
  return { ...summary, preparationEnabled: avgSoundPreparationEnabledV1(), productionEnabled, processingEnabled,
    localRepairAvailable: productionEnabled && processingEnabled,
    localRepairSaved: !!workspace?.soundLocalRepair,
    build: build ? { buildId: build.id, buildRevision: build.stateRevision, previewHash: build.previewHash || null } : null,
    inherited: workspace?.presentation.inheritedSounds?.flatMap(entry => {
      const asset = workspace.presentation.stage.assets.find(item => item.assetKey === entry.assetKey)
      return asset ? [{ assetKey: asset.assetKey, assetHash: asset.contentHash, mimeType: asset.mimeType, requirementKey: entry.source.requirementKey }] : []
    }) ?? [],
    beats: workspace?.scripts.flatMap(script => script.lines.map(line => ({ sceneKey: script.sceneKey, beatKey: line.lineKey }))) ?? [],
    library: [...library.values()].map(({ sourceKey, license, publisherPage, memberPath }) => ({ sourceKey, license, publisherPage, memberPath })),
    sourceInputHash: requirements?.sourceInputHash ?? null,
    requirements: requirements?.templates.map(({ requirementKey, assetKey, channel, source, cue, consumer }) =>
      ({ requirementKey, assetKey, channel, source, cue, sceneKey: consumer.sceneKey })) ?? [],
    processing: workspace?.soundProcessing?.entries.map(({ requirementKey }) => requirementKey) ?? [] }
}

export async function previewMcpAvgSoundDraft(owner: Owner, input: SoundChange) {
  const current = await readMcpAvgDraft(owner, input)
  const workspace = current.draft.editorJson ? parseAvgAuthorWorkspaceV1(current.draft.editorJson) : null
  if (!workspace) throw new McpActionError('conflict', new ProjectCopyText('/source_88c1e220d076a3650d17bc21', 'Save a native AVG script before editing sound cues.'))
  const { change } = input
  const saved = workspace.soundProduction?.scope
  const native = await import('../avg/sound-draft-service')
  let work: { kind: 'requirements'; planning: AvgSoundPlanningDraftInputV1 }
    | { kind: 'processing'; plan: AvgAudioProductionProcessingPlan | null } | { kind: 'clear' | 'cancel-repair' }
    | { kind: 'retain'; input: SoundRetention } | { kind: 'repair-local'; input: SoundLocalRepair }
  let soundDraft: NonNullable<AvgAuthoringConsent['soundDraft']>
  try {
    switch (change.kind) {
      case 'requirements': {
        if (!(await import('../avg/sound-production-brief')).avgSoundPreparationEnabledV1()) throw mcpUnavailable()
        const { listAvgSoundLibraryMetadataV2 } = await import('../avg/sound-provider-contract')
        const sourceByKey = new Map([...listAvgSoundLibraryMetadataV2(), ...(saved?.librarySources ?? [])].map(item => [item.sourceKey, item]))
        const { parseAvgSoundTemplateV1 } = await import('../avg/sound-scope-contract')
        const templates = change.templates.map(parseAvgSoundTemplateV1)
        const keys = new Set(templates.flatMap(template => template.source.kind === 'licensed-library' ? template.source.allowedSourceKeys : []))
        const librarySources = [...keys].map(key => {
          const source = sourceByKey.get(key)
          if (!source) throw new McpActionError('invalid_input', new ProjectCopyText('/source_2c92efa753f9daef712b2732', 'Select a source from the native AVG sound library.'))
          return source
        })
        const planning = { schema: 'storyforge.avg.sound-planning-scope' as const, version: 1 as const, templates, librarySources }
        const preview = await native.prepareAvgSoundProductionDraftV1(planning, workspace)
        if (canonicalProductProductionJsonV2(saved ?? null) === canonicalProductProductionJsonV2(preview.scope)) throw changed()
        work = { kind: 'requirements', planning }
        soundDraft = { change: change.kind, requirements: preview.scope }
        break
      }
      case 'processing': {
        if (!workspace.soundProcessing && !(await import('../avg/audio-production-brief')).avgAudioProcessingExecutionReadyV1()) throw mcpUnavailable()
        const plan = await native.prepareAvgSoundProcessingDraftV1(change.plan, workspace)
        if (canonicalProductProductionJsonV2(workspace.soundProcessing ?? null) === canonicalProductProductionJsonV2(plan)) throw changed()
        work = { kind: 'processing', plan }
        soundDraft = { change: change.kind, processing: plan }
        break
      }
      case 'clear':
        if (!saved) throw changed()
        work = { kind: 'clear' }
        soundDraft = { change: change.kind, requirements: saved, processing: workspace.soundProcessing ?? null }
        break
      case 'retain': {
        if (!current.draft.productionId) throw changed()
        const { prepareAvgGeneratedSoundStageRetentionV1 } = await import('../avg/assembly-service')
        const retention: SoundRetention = { scope: owner.scope, productionId: current.draft.productionId, expectedDraftRevision: current.draft.revision,
          expectedBuildId: change.buildId, expectedBuildRevision: change.buildRevision, expectedPreviewHash: change.previewHash }
        const prepared = await prepareAvgGeneratedSoundStageRetentionV1(retention).catch(() => { throw changed() })
        const assets = prepared.consumed.map(requirement => {
          const asset = prepared.next.presentation.stage.assets.find(row => row.assetKey === requirement.assetKey)!
          return { assetKey: asset.assetKey, label: requirement.purpose, audioHash: asset.contentHash }
        })
        work = { kind: 'retain', input: retention }
        soundDraft = { change: change.kind, retained: { buildNumber: prepared.build.buildNumber, assets } }
        break
      }
      case 'repair-local': {
        if (!(await import('../avg/sound-production-brief')).avgSoundProductionExecutionReadyV1() ||
          !(await import('../avg/audio-production-brief')).avgAudioProcessingExecutionReadyV1()) throw mcpUnavailable()
        const { parseAvgAudioProcessingRecipe } = await import('../avg/audio-processing-versioned-contract')
        const { prepareAvgSoundLocalRepairDraftV1 } = await import('../avg/sound-local-repair-service')
        const localRepair: SoundLocalRepair = { scope: owner.scope, expectedDraftRevision: current.draft.revision,
          expectedBuildId: change.buildId, expectedBuildRevision: change.buildRevision, expectedPreviewHash: change.previewHash,
          assetKey: change.assetKey, recipe: parseAvgAudioProcessingRecipe(change.recipe) }
        const { repair, originalAsset } = await prepareAvgSoundLocalRepairDraftV1(localRepair).catch(() => { throw changed() })
        if (repair.sourceAsset.contentHash !== change.assetHash) throw changed()
        work = { kind: 'repair-local', input: localRepair }
        soundDraft = { change: change.kind, repair: { buildNumber: repair.parent.buildNumber, asset: repair.sourceAsset.name,
          purpose: repair.sourceScope.templates.find(item => item.requirementKey === repair.source.requirementKey)!.purpose,
          originalHash: originalAsset.contentHash, recipe: repair.recipe } }
        break
      }
      case 'cancel-repair': {
        const { prepareAvgSoundLocalRepairWithdrawalV1 } = await import('../avg/sound-local-repair-service')
        const { repair } = await prepareAvgSoundLocalRepairWithdrawalV1({ scope: owner.scope, expectedDraftRevision: current.draft.revision })
          .catch(() => { throw changed() })
        work = { kind: 'cancel-repair' }
        soundDraft = { change: change.kind, repair: { buildNumber: repair.parent.buildNumber, asset: repair.sourceAsset.name,
          purpose: repair.sourceScope.templates.find(item => item.requirementKey === repair.source.requirementKey)!.purpose, recipe: repair.recipe } }
        break
      }
    }
  } catch (error) {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_67915e0079b1712b2408d509', 'The proposed cues, sources or processing did not match the native AVG sound draft.'))
  }
  const previewHash = await hashCanonicalValue(soundDraft)
  return { ...current, work, previewHash, review: { ...current.review, soundDraft: { ...soundDraft, confirmationHash: previewHash } } }
}

async function readMcpAvgVoiceDraftContext(owner: Owner, input?: Pick<VoiceChange, 'expectedRevision'>) {
  const current = await readMcpAvgDraft(owner, input)
  const workspace = current.draft.editorJson ? parseAvgAuthorWorkspaceV1(current.draft.editorJson) : null
  const { avgMediaProductionEnabledV2, avgVoiceProductionEnabledV3 } = await import('../avg/assembly-contract')
  const { avgAudioProcessingExecutionReadyV1 } = await import('../avg/audio-production-brief')
  const { readAvgVoiceDraftV1 } = await import('../avg/voice-draft-contract')
  const saved = workspace?.voiceProduction ? readAvgVoiceDraftV1(workspace.voiceProduction).voice : null
  let workbenchAvailable = avgMediaProductionEnabledV2()
  let build: ProductBuildRecordV1 | null = null
  if (workbenchAvailable && current.draft.productionId) {
    const { readAvgAssemblyWorkspaceV1 } = await import('../avg/assembly-service')
    const { parseProductProductionBriefV3 } = await import('../product-production/contracts')
    const { draft, details } = await readAvgAssemblyWorkspaceV1(owner.scope, current.draft.productionId)
    if (draft.revision !== current.draft.revision) throw changed()
    workbenchAvailable = !details?.executionBrief?.avgVisualPlanning
      && !(details?.brief && parseProductProductionBriefV3(details.brief.briefJson).avgVisualPlanning)
    build = details?.build ?? null
  }
  const available = workbenchAvailable && !workspace?.voiceLocalRepair
  const processing = available && (!!workspace?.voiceProcessing || avgAudioProcessingExecutionReadyV1())
  const localRepairAvailable = workbenchAvailable && (!!workspace?.voiceLocalRepair || avgAudioProcessingExecutionReadyV1())
  return { ...current, workspace, saved, build, workbenchAvailable, available, processing, localRepairAvailable,
    productionEnabled: workbenchAvailable && avgVoiceProductionEnabledV3() }
}

export async function readMcpAvgVoiceDraft(owner: Owner) {
  const { summary, workspace, saved, available, build, productionEnabled, processing, localRepairAvailable } = await readMcpAvgVoiceDraftContext(owner)
  const { AVG_LOCAL_VOICE_IDS_V1, AVG_LOCAL_VOICE_MODEL_V1, AVG_LOCAL_VOICE_RIGHTS_REFERENCE_V1 } = await import('../avg/voice-local-profile')
  return { ...summary, available, productionEnabled, processingAvailable: processing, localRepairAvailable,
    build: build ? { buildId: build.id, buildRevision: build.stateRevision, previewHash: build.previewHash || null, status: build.status } : null,
    localRepairSaved: !!workspace?.voiceLocalRepair,
    inherited: workspace?.presentation.inheritedVoices?.map(entry => ({ assetKey: entry.assetKey,
      assetHash: workspace.presentation.stage.assets.find(asset => asset.assetKey === entry.assetKey)?.contentHash,
      originalHash: entry.source.raw.contentHash, requirementKey: entry.source.requirementKey })) ?? [],
    maximumVoiceWaitMs: workspace?.presentation.reading?.maximumVoiceWaitMs ?? null,
    lines: available ? workspace?.scripts.flatMap(script => script.lines.map(({ lineKey, speakerKey }) => ({ sceneKey: script.sceneKey, lineKey, speakerKey }))) ?? [] : [],
    profiles: available ? { local: { model: AVG_LOCAL_VOICE_MODEL_V1, voiceIds: AVG_LOCAL_VOICE_IDS_V1, rightsReference: AVG_LOCAL_VOICE_RIGHTS_REFERENCE_V1 },
      compatibleModel: saved?.protocol.provider === 'agnes' ? saved.protocol.model : null } : null,
    requirements: saved?.batch.requirements.map(({ requirementKey, assetKey, sceneKey, lineKey, presetKey, textHash }) =>
      ({ requirementKey, assetKey, sceneKey, lineKey, presetKey, textHash })) ?? [],
    processing: workspace?.voiceProcessing?.entries.map(({ requirementKey }) => requirementKey) ?? [] }
}

export async function previewMcpAvgVoiceDraft(owner: Owner, input: VoiceChange) {
  const current = await readMcpAvgVoiceDraftContext(owner, input)
  const { workspace, saved } = current
  const { change } = input
  if (!current.workbenchAvailable || !current.available && ['requirements', 'processing', 'clear'].includes(change.kind)) throw mcpUnavailable()
  if (!workspace) throw new McpActionError('conflict', new ProjectCopyText('/source_8ecc5644ddf788567515fcdd', 'Save a native AVG script before editing voice requirements.'))
  const native = await import('../avg/voice-draft-service')
  const { readAvgVoiceDraftV1, prepareAvgVoiceDraftV1 } = await import('../avg/voice-draft-contract')
  if (change.kind === 'requirements' && change.profile.kind === 'compatible' && saved?.protocol.provider !== 'agnes') throw mcpUnavailable()
  if (change.kind === 'processing' && !current.processing) throw mcpUnavailable()
  if ((change.kind === 'repair-local' || change.kind === 'cancel-repair') && !current.localRepairAvailable) throw mcpUnavailable()
  let action: { kind: 'requirements'; input: Awaited<ReturnType<typeof native.buildAvgVoiceDraftInputV1>> }
    | { kind: 'processing'; plan: AvgAudioProductionProcessingPlan | null } | { kind: 'clear' }
    | { kind: 'retain'; input: VoiceRetention } | { kind: 'repair-local'; input: VoiceLocalRepair } | { kind: 'cancel-repair' }
  let review: NonNullable<AvgAuthoringConsent['voiceDraft']>
  try {
    switch (change.kind) {
      case 'requirements': {
        const compiled = await native.buildAvgVoiceDraftInputV1(owner.scope.projectId, change.profile, change.rows)
        const packet = await prepareAvgVoiceDraftV1({ workspace, ...compiled })
        if (packet.contentHash === workspace.voiceProduction?.contentHash) throw changed()
        action = { kind: 'requirements', input: compiled }
        review = { change: 'requirements', requirements: readAvgVoiceDraftV1(packet).voice }
        break
      }
      case 'processing': {
        const plan = await native.prepareAvgVoiceProcessingDraftV1(change.plan, workspace)
        if (canonicalProductProductionJsonV2(plan) === canonicalProductProductionJsonV2(workspace.voiceProcessing ?? null)) throw changed()
        action = { kind: 'processing', plan }
        review = { change: 'processing', processing: plan }
        break
      }
      case 'clear':
        if (!saved) throw changed()
        action = { kind: 'clear' }
        review = { change: 'clear', requirements: saved, processing: workspace.voiceProcessing ?? null }
        break
      case 'retain': {
        const { prepareAvgGeneratedVoiceStageRetentionV1 } = await import('../avg/assembly-service')
        if (current.draft.productionId == null || current.build?.id !== change.buildId || current.build.stateRevision !== change.buildRevision
          || (current.build.previewHash || null) !== change.previewHash) throw changed()
        const retention = { scope: owner.scope, productionId: current.draft.productionId, expectedDraftRevision: current.draft.revision,
          expectedBuildId: change.buildId, expectedBuildRevision: change.buildRevision, expectedPreviewHash: change.previewHash }
        const prepared = await prepareAvgGeneratedVoiceStageRetentionV1(retention)
        action = { kind: 'retain', input: retention }
        const assets = prepared.consumed.map(line => ({ assetKey: line.assetKey, text: line.text,
          audioHash: prepared.next.presentation.stage.assets.find(asset => asset.assetKey === line.assetKey)!.contentHash }))
        review = { change: 'retain', retained: { buildNumber: prepared.build.buildNumber, assets } }
        break
      }
      case 'repair-local': {
        const { prepareAvgVoiceLocalRepairDraftV2 } = await import('../avg/voice-local-repair-service')
        const { parseAvgAudioProcessingRecipe } = await import('../avg/audio-processing-versioned-contract')
        if (current.build?.id !== change.buildId || current.build.stateRevision !== change.buildRevision
          || current.build.previewHash !== change.previewHash) throw changed()
        const repair = { scope: owner.scope, expectedDraftRevision: current.draft.revision, expectedBuildId: change.buildId,
          expectedBuildRevision: change.buildRevision, expectedPreviewHash: change.previewHash, assetKey: change.assetKey,
          recipe: parseAvgAudioProcessingRecipe(change.recipe) }
        const prepared = await prepareAvgVoiceLocalRepairDraftV2(repair)
        if (prepared.selected.asset.contentHash !== change.assetHash) throw changed()
        action = { kind: 'repair-local', input: repair }
        review = { change: 'repair-local', processing: prepared.processing, retained: { buildNumber: prepared.parent.buildNumber,
          assets: [{ assetKey: change.assetKey, text: prepared.selected.requirement.text, audioHash: prepared.selected.source.raw.contentHash }] } }
        break
      }
      case 'cancel-repair':
        if (!workspace.voiceLocalRepair || !saved) throw changed()
        action = { kind: 'cancel-repair' }
        review = { change: 'cancel-repair', requirements: saved, processing: workspace.voiceProcessing ?? null }
    }
  } catch (error) {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_cfd696e27131c1bdc8309874', 'The proposed dialogue, voice presets, rights or processing did not match the native AVG draft.'))
  }
  const previewHash = await hashCanonicalValue(review)
  return { ...current, action, previewHash, review: { ...current.review, voiceDraft: { ...review, confirmationHash: previewHash } } }
}

async function readAvgEditableWorkbenchBase(draft: AvgAuthoringDraftV1, transaction?: Transaction) {
  if (draft.productionId == null) return null
  const productions = transaction ? transaction.table<ProductProductionRecordV1, number>(db.productProductions.name) : db.productProductions
  const builds = transaction ? transaction.table<ProductBuildRecordV1, number>(db.productBuilds.name) : db.productBuilds
  const production = await productions.get(draft.productionId)
  const inDraft = (row: Pick<AvgAuthoringDraftV1, 'projectId' | 'workId' | 'worldId'>) =>
    row.projectId === draft.projectId && row.workId === draft.workId && row.worldId === draft.worldId
  if (!production || !inDraft(production) || production.productType !== 'avg') throw mcpUnavailable()
  if (production.currentBuildNumber == null) return null
  const build = await builds.where('[productionId+buildNumber]').equals([draft.productionId, production.currentBuildNumber]).first()
  if (!build || !inDraft(build)) throw mcpUnavailable()
  if (!build.previewHash && production.status !== 'brief-ready') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e32c98d070294801a52d61df', 'Finish or stop the active AVG Build before changing its preset or selected media.'))
  }
  return build.previewHash || null
}

async function readExactAvgAuthorUpload(owner: Owner, input: MediaChange, transaction?: Transaction) {
  const asset = await readAvgDraftMediaAssetByKeyV1(owner.scope, input.assetKey, transaction).catch(() => { throw mcpUnavailable() })
  if (asset.source !== 'author-upload' || asset.blobContentHash !== input.assetHash) throw changed()
  return asset
}

async function applyAvgMediaChange(owner: Owner, workspace: AvgAuthorWorkspaceV1, input: MediaChange, revision: string) {
  const assets = workspace.presentation.stage.assets
  const selected = assets.find(asset => asset.assetKey === input.assetKey)
  if (input.action === 'remove') {
    if (!selected || selected.blobContentHash !== input.assetHash) throw changed()
    removeAvgAuthorWorkspaceMediaV1(workspace, selected)
    return selected
  }
  if (selected) throw changed()
  const asset = await readExactAvgAuthorUpload(owner, input)
  let placement: Parameters<typeof addAvgAuthorWorkspaceMediaV1>[2] = input.placement?.kind === 'stage' ? undefined : input.placement
  switch (input.placement?.kind) {
    case 'replace': {
      const key = input.placement.assetKey
      if (!assets.some(prior => prior.assetKey === key && prior.kind === asset.kind)) throw changed()
      break
    }
    case 'item': {
      const key = input.placement.itemKey
      if (!['ui', 'cg'].includes(asset.kind) || workspace.systemPlan.version !== 2 || !workspace.systemPlan.inventory.items.some(item => item.key === key)) {
        throw new McpActionError('invalid_input', new ProjectCopyText('/source_d0aade518df8e6cb179cebb5', 'Select a native inventory item and an imported icon or detail image.'))
      }
      break
    }
    case 'stage': {
      const key = input.placement.sceneKey
      const beatKey = workspace.scripts.find(script => script.sceneKey === key)?.lines[0]?.lineKey
      const characterKey = asset.characterTag ?? ''
      if (!beatKey || !workspace.systemPlan.scenes.some(scene => scene.key === key) || ['ui', 'voice'].includes(asset.kind) ||
          (asset.kind.startsWith('character-') && !workspace.systemPlan.characters.some(character => character.key === characterKey))) {
        throw new McpActionError('invalid_input', new ProjectCopyText('/source_8ccadc15764fba6bab4a611c', 'Select an authored scene and an imported asset supported by its native stage placement.'))
      }
      placement = { kind: 'stage', cueKey: `cue.${await sha256Text(`${revision}:${asset.assetKey}`)}`, beatKey, characterKey }
      break
    }
  }
  addAvgAuthorWorkspaceMediaV1(workspace, asset, placement)
  return asset
}

async function prepareAvgAdoptedMedia(owner: Owner, draft: AvgAuthoringDraftV1, source: AdoptedMedia) {
  if (source.productionId !== draft.productionId) throw mcpUnavailable()
  const expected = { scope: owner.scope, productionId: source.productionId, expectedDraftRevision: draft.revision }
  let prepared
  try {
    if (source.domain === 'sound') {
      const { prepareAvgChosenSoundDraftV1 } = await import('../avg/sound-author-service')
      prepared = await prepareAvgChosenSoundDraftV1(expected)
    } else {
      const native = await import('../avg/assembly-service')
      prepared = source.domain === 'voice' ? await native.prepareAvgChosenVoiceDraftV3(expected) : await native.prepareAvgChosenMediaDraftV2(expected)
    }
  } catch {
    throw new McpActionError('conflict', new ProjectCopyText('/source_b01c6496dad15a3319538f02', 'Read the current AVG Build and confirm the required native media selections before configuring the stage.'))
  }
  if (prepared.build.id !== source.buildId || prepared.build.stateRevision !== source.expectedBuildRevision || prepared.build.planHash !== source.planHash) throw changed()
  return prepared
}

export async function previewMcpAvgEditorSave(owner: Owner, input: EditorSave) {
  const current = await readMcpAvgDraft(owner, input)
  const stored = current.draft.editorJson ? JSON.parse(current.draft.editorJson) as { schema?: unknown; basePreviewHash?: string | null } : null
  if (stored && stored.schema !== 'storyforge.avg.author-workspace') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a0a4672857486998486ad4b8', 'The saved AVG draft uses the legacy editor. Disclose and retain its original configuration before conversion.'))
  }
  const editBase = input.source.kind === 'preset' || input.source.kind === 'media' ? await readAvgEditableWorkbenchBase(current.draft) : null
  const preparedMedia = input.source.kind === 'adopted-media' ? await prepareAvgAdoptedMedia(owner, current.draft, input.source) : undefined
  let next: AvgAuthorWorkspaceV1
  let asset: FrozenRuntimeMediaAssetV2 | undefined
  try {
    next = input.source.kind === 'configuration' ? parseAvgAuthorWorkspaceV1(input.source.configuration)
      : input.source.kind === 'preset' ? { ...createAvgAuthoringPresetV1(input.source.preset), basePreviewHash: editBase ?? stored?.basePreviewHash ?? null }
      : preparedMedia ? parseAvgAuthorWorkspaceV1(preparedMedia.next)
      : stored ? parseAvgAuthorWorkspaceV1(stored) : createAvgAuthoringPresetV1()
    if (input.source.kind === 'media') {
      asset = await applyAvgMediaChange(owner, next, input.source.change, input.expectedRevision)
      next = parseAvgAuthorWorkspaceV1(next)
    }
  } catch (error) {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_a828a47c99c2c5bd5306d51c', 'The editor input did not pass the native AVG workbench configuration contract.'))
  }
  if (next.mediaBatch?.characterFamily && canonicalProductProductionJsonV2(next.mediaBatch.characterFamily)
    !== canonicalProductProductionJsonV2((stored && parseAvgAuthorWorkspaceV1(stored).mediaBatch?.characterFamily) ?? null)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_d2528b78348668eed7591e12', 'A new character family requires the author’s local rights confirmation in avg_authoring_image_draft.'))
  }
  const json = canonicalProductProductionJsonV2(next)
  const editor = { json: JSON.stringify(next, null, 2), hash: await sha256Text(json), persisted: Boolean(stored) }
  const change = input.source.kind === 'media' ? input.source.change.action : undefined
  const media = asset && { name: asset.name, kind: asset.kind, license: asset.license, altText: asset.altText,
    characterTag: asset.characterTag, change, hash: asset.blobContentHash }
  const assemblyBuild = preparedMedia && { buildNumber: preparedMedia.build.buildNumber, hash: preparedMedia.build.planHash }
  return { ...current, editBase, preparedMedia, upload: change === 'include' ? asset : undefined, next,
    review: { ...current.review, editor, media, assemblyBuild } }
}

export async function readMcpAvgWorldChoices(owner: Owner, input: Choices) {
  const current = await readMcpAvgDraft(owner, input)
  const all = await listMcpAuthorWorlds({ purpose: 'avg', narrativeProductType: 'avg' })
  const offset = input.beforeChoiceKey === undefined ? 0 : all.findIndex(choice => choice.choiceKey === input.beforeChoiceKey) + 1
  if (input.beforeChoiceKey !== undefined && offset === 0) throw mcpUnavailable()
  const choices = all.slice(offset, offset + 40)
  const page = { choices, nextBeforeChoiceKey: all.length > offset + choices.length ? choices[choices.length - 1]?.choiceKey ?? null : null }
  return { page, review: { ...current.review, choices: { labels: choices.map(choice => choice.label), hash: await hashCanonicalValue(page) } } }
}

export async function previewMcpAvgWorldSelection(owner: Owner, input: Select) {
  const current = await readMcpAvgDraft(owner, input)
  const release = await readMcpAuthorWorld(input.releaseId)
  if (!release || release.contentHash !== input.releaseHash) throw mcpUnavailable()
  const proof = await freezeWorldSourcePurposeV1({ worldReleaseId: input.releaseId, expectedProjectId: release.projectId,
    expectedWorldId: release.worldId, purpose: 'avg', sourceDeclarationHash: input.sourceDeclarationHash }).catch(() => { throw mcpUnavailable() })
  const declaration = proof.origin.kind === 'declared' ? readWorldSourcePurposeDeclarationV1(proof.origin) : undefined
  const source = { label: release.label, hash: release.contentHash, purposeHash: proof.evidenceHash, authorName: declaration?.authorName,
    license: declaration?.license, attribution: declaration?.attribution, warnings: declaration?.contentWarnings }
  return { ...current, review: { ...current.review, source } }
}

export async function recoverMcpAvgDraftChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const actual = proof?.receipt.avgDraftChange
  if (proof && actual && proof.receipt.postStateHash === actual.expectedRevision) return { ...actual, snapshotId: proof.snapshotId }
}

export async function prepareDraftCommit(owner: Owner, auth: McpAuthorization, baseline: Summary | null, operationId: string, changedRecords: number) {
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_f03f6269d908e59a5363edf0'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: AvgDraftCommitAuthorityV1 = {
    tables: [db.snapshots, db.worldReleases],
    verify: async transaction => {
      await assertWorkspaceCommitAuthority(auth, transaction)
      const work = await transaction.table<Work, number>(db.works.name).get(owner.scope.workId)
      if (!work) throw changed()
      if (baseline === null) {
        const present = await transaction.table<AvgAuthoringDraftV1, number>(db.avgAuthoringDrafts.name).where('workId').equals(owner.scope.workId).count()
        if (present || work.title !== owner.work.title) throw changed()
        return
      }
      const draft = await readAvgDraftV1(owner.scope, transaction)
      if ((await summarizeDraft(draft, work.title, transaction)).expectedRevision !== baseline.expectedRevision) throw changed()
    },
    record: async (draft, title, transaction) => {
      const actual = await summarizeDraft(draft, title, transaction)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: actual.expectedRevision,
        changedRecords, changeCount: 1, avgDraftChange: actual }, transaction)
    },
  }
  return { authority, snapshotId }
}

export async function readCommittedDraft(auth: McpAuthorization, operationId: string, snapshotId: number) {
  const actual = await recoverMcpAvgDraftChange(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.snapshotId !== snapshotId) throw new ProjectCopyError('/source_d49e0595b115df0f6359642a', 'The original AVG authoring receipt could not be verified.')
  return actual
}

export async function previewMcpAvgImageDraft(owner: Owner, input: ImageDraft) {
  const current = await readMcpAvgDraft(owner, input)
  const { draft } = current
  const { avgMediaProductionEnabledV2 } = await import('../avg/assembly-contract')
  if (!avgMediaProductionEnabledV2() || !draft.editorJson) throw mcpUnavailable()
  const base = await readAvgEditableWorkbenchBase(draft)
  const { readAvgAssemblyWorkspaceV1 } = await import('../avg/assembly-service')
  const view = await readAvgAssemblyWorkspaceV1(owner.scope, draft.productionId)
  if (view.draft.revision !== draft.revision || view.details?.executionBrief?.avgVisualPlanning) throw changed()
  const workspace = parseAvgAuthorWorkspaceV1(draft.editorJson)
  const batch = workspace.mediaBatch
  const args = { scope: owner.scope, expectedDraftRevision: draft.revision }
  const { change } = input
  const prepared = await (async () => {
    if (change.kind === 'clear') {
      if (!batch) throw changed()
      return { kind: change.kind, batchKey: batch.batchKey, requirements: batch.requirements.map(r => r.requirementKey) }
    }
    if (change.kind === 'requirements') {
      if (batch?.characterFamily) throw changed()
      const { parseAvgVisualProductionRequirementV1 } = await import('../avg/media-production-contract')
      return { kind: change.kind, requirements: change.requirements.map(row => parseAvgVisualProductionRequirementV1(row)) }
    }
    const { parseAvgImageProcessingPlan } = await import('../avg/image-processing-contract')
    if (change.kind === 'processing') {
      if (!batch?.visualReviewPolicy) throw changed()
      return { kind: change.kind, plan: change.plan === null ? null : parseAvgImageProcessingPlan(change.plan) }
    }
    const { parseAvgCharacterFamilyPlanV1 } = await import('../avg/character-family-contract')
    const { prepareAvgCharacterFamilyProposalV1 } = await import('../avg/character-family-service')
    const proposal = await prepareAvgCharacterFamilyProposalV1({ ...args, plan: parseAvgCharacterFamilyPlanV1(change.plan) })
    return { kind: change.kind, proposal, ...(change.imageProcessing === undefined ? {} : {
      imageProcessing: change.imageProcessing === null ? null : parseAvgImageProcessingPlan(change.imageProcessing),
    }) }
  })().catch(error => {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_c500e679cfd54cb3f90359b2', 'Check the native image requirements, reference bytes and processing plan.'))
  })
  const imageDraft = { kind: prepared.kind, json: JSON.stringify(prepared, null, 2),
    proposalHash: prepared.kind === 'family' ? prepared.proposal.proposalHash : undefined }
  return { current, batch, args, prepared, base, review: { ...current.review, imageDraft } }
}

export async function saveMcpAvgImageDraft(owner: Owner, auth: McpAuthorization, input: ImageDraft, operationId: string,
  reviewed: AvgAuthoringConsent['imageDraft'], rights?: AvgFamilyConsent) {
  const { current, args, prepared, batch, base, review } = await previewMcpAvgImageDraft(owner, input)
  if (reviewed?.json !== review.imageDraft.json || reviewed.proposalHash !== review.imageDraft.proposalHash) throw changed()
  const original = await prepareDraftCommit(owner, auth, current.summary, operationId, 1)
  const authority: AvgDraftCommitAuthorityV1 = {
    ...original.authority, tables: [...original.authority.tables, db.productProductions, db.productBuilds],
    async verify(transaction) {
      await original.authority.verify(transaction)
      if (base !== await readAvgEditableWorkbenchBase(current.draft, transaction)) throw changed()
    },
  }
  const native = await import('../avg/assembly-service')
  switch (prepared.kind) {
    case 'requirements':
      await native.saveAvgVisualBatchDraftV1({ ...args, requirements: prepared.requirements,
        batchKey: batch?.batchKey ?? 'batch.' + crypto.randomUUID(), revision: (batch?.revision ?? 0) + 1,
        visualReviewPolicy: 'author-visual-v1' }, authority)
      break
    case 'clear': await native.clearAvgVisualBatchDraftV1(args, authority); break
    case 'processing': await native.saveAvgImageProcessingDraftV1({ ...args, plan: prepared.plan }, authority); break
    case 'family': {
      if (!rights?.providerInputAllowed || !rights.derivativeUseAllowed || !rights.declaration.trim()) throw mcpUnavailable()
      const { saveAvgCharacterFamilyBatchDraftV1 } = await import('../avg/character-family-service')
      await saveAvgCharacterFamilyBatchDraftV1({ ...args, proposal: prepared.proposal,
        ...(prepared.imageProcessing === undefined ? {} : { imageProcessing: prepared.imageProcessing }),
        approval: { ...rights, proposalHash: prepared.proposal.proposalHash } }, authority)
      break
    }
  }
  return readCommittedDraft(auth, operationId, original.snapshotId)
}

export async function adoptMcpAvgConversation(owner: Owner, auth: McpAuthorization, expectedRevision: string,
  settings: AvgAuthoringSettingsV1, operationId: string) {
  const { draft, summary } = await readMcpAvgDraft(owner, { expectedRevision })
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, summary, operationId, 1)
  await saveAvgDraftV1(owner.scope, draft.revision, settings, undefined, authority)
  return readCommittedDraft(auth, operationId, snapshotId)
}

export async function archiveMcpAvgConversation(owner: Owner, auth: McpAuthorization, expectedRevision: string, operationId: string) {
  const { draft, summary } = await readMcpAvgDraft(owner, { expectedRevision })
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, summary, operationId, 1)
  const { archiveAvgConversationV1 } = await import('../avg/draft-service')
  await archiveAvgConversationV1(owner.scope, draft.revision, authority)
  return readCommittedDraft(auth, operationId, snapshotId)
}

export async function saveMcpAvgDraft(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const current = await previewMcpAvgDraftSave(owner, input)
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, current.summary, operationId, 2)
  await saveAvgDraftV1(owner.scope, current.draft.revision, current.review.settings, input.title, authority)
  return readCommittedDraft(auth, operationId, snapshotId)
}

export async function previewMcpAvgImageRetention(owner: Owner, input: McpToolArguments['storyforge_avg_authoring_image_retain']) {
  const current = await readMcpAvgDraft(owner, input)
  if (current.draft.productionId !== input.productionId) throw mcpUnavailable()
  const { prepareAvgGeneratedImageStageRetentionV1 } = await import('../avg/assembly-service')
  const nativeInput = { scope: owner.scope, productionId: input.productionId, expectedDraftRevision: current.draft.revision,
    expectedBuildId: input.buildId, expectedBuildRevision: input.buildRevision, expectedPreviewHash: input.previewHash }
  const { build, next } = await prepareAvgGeneratedImageStageRetentionV1(nativeInput).catch(() => { throw changed() })
  return { ...current, nativeInput, expectedHash: await hashProductProductionValueV2(next), review: {
    ...current.review, retainedStageImages: describeMcpAvgRetainedStageImages(next, build.buildNumber, false),
  } }
}

export function describeMcpAvgRetainedStageImages(workspace: AvgAuthorWorkspaceV1, buildNumber: number, preparesBrief: boolean) {
  const images = workspace.presentation.inheritedImages?.flatMap(entry => {
    const asset = workspace.presentation.stage.assets.find(item => item.assetKey === entry.assetKey)
    return asset ? [{ assetKey: entry.assetKey, label: asset.name, bytesHash: asset.contentHash, artifactHash: entry.source.raw.contentHash }] : []
  }) ?? []
  return { buildNumber, preparesBrief, images }
}

export async function retainMcpAvgImageStage(owner: Owner, auth: McpAuthorization, input: McpToolArguments['storyforge_avg_authoring_image_retain'],
  operationId: string, expectedHash: string) {
  const current = await previewMcpAvgImageRetention(owner, input)
  if (current.expectedHash !== expectedHash) throw changed()
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, current.summary, operationId, 1)
  const { keepAvgGeneratedStageDraftV1 } = await import('../avg/assembly-service')
  await keepAvgGeneratedStageDraftV1(current.nativeInput, { ...authority, expectedWorkspaceHash: expectedHash })
  return readCommittedDraft(auth, operationId, snapshotId)
}

export async function saveMcpAvgSoundDraft(owner: Owner, auth: McpAuthorization, input: SoundChange, operationId: string, approvedHash: string) {
  const current = await previewMcpAvgSoundDraft(owner, input)
  if (current.previewHash !== approvedHash) throw changed()
  const native = await import('../avg/sound-draft-service')
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, current.summary, operationId, 1)
  const args = { scope: owner.scope, expectedDraftRevision: current.draft.revision }
  switch (current.work.kind) {
    case 'requirements': await native.saveAvgSoundProductionDraftV1({ ...args, planning: current.work.planning }, authority); break
    case 'processing': await native.saveAvgSoundProcessingDraftV1({ ...args, plan: current.work.plan }, authority); break
    case 'clear': await native.clearAvgSoundProductionDraftV1(args, authority); break
    case 'retain': await (await import('../avg/assembly-service')).keepAvgGeneratedSoundStageDraftV1(current.work.input, authority); break
    case 'repair-local': await (await import('../avg/sound-local-repair-service')).saveAvgSoundLocalRepairDraftV1(current.work.input, authority); break
    case 'cancel-repair': await (await import('../avg/sound-local-repair-service')).clearAvgSoundLocalRepairDraftV1(args, authority); break
  }
  return readCommittedDraft(auth, operationId, snapshotId)
}

export async function saveMcpAvgVoiceDraft(owner: Owner, auth: McpAuthorization, input: VoiceChange, operationId: string, approvedHash: string) {
  const current = await previewMcpAvgVoiceDraft(owner, input)
  if (current.previewHash !== approvedHash) throw changed()
  const native = await import('../avg/voice-draft-service')
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, current.summary, operationId, 1)
  const args = { scope: owner.scope, expectedDraftRevision: current.draft.revision }
  switch (current.action.kind) {
    case 'requirements': await native.saveAvgVoiceProductionDraftV1({ ...args, ...current.action.input }, authority); break
    case 'processing': await native.saveAvgVoiceProcessingDraftV1({ ...args, plan: current.action.plan }, authority); break
    case 'clear': await native.clearAvgVoiceProductionDraftV1(args, authority); break
    case 'retain': await (await import('../avg/assembly-service')).keepAvgGeneratedVoiceStageDraftV1(current.action.input, authority); break
    case 'repair-local': await (await import('../avg/voice-local-repair-service')).saveAvgVoiceLocalRepairDraftV2(current.action.input, authority); break
    case 'cancel-repair': await (await import('../avg/voice-local-repair-service')).clearAvgVoiceLocalRepairDraftV2(args, authority); break
  }
  return readCommittedDraft(auth, operationId, snapshotId)
}

export async function saveMcpAvgEditor(owner: Owner, auth: McpAuthorization, input: EditorSave, operationId: string, editorHash: string) {
  const current = await previewMcpAvgEditorSave(owner, input)
  if (current.review.editor.hash !== editorHash) throw changed()
  const original = await prepareDraftCommit(owner, auth, current.summary, operationId, 1)
  if (current.preparedMedia) {
    const expectedEditorJson = canonicalProductProductionJsonV2(current.next)
    await current.preparedMedia.save({ ...original.authority, record: async (draft, title, transaction) => {
      if (draft.editorJson !== expectedEditorJson) throw changed()
      await original.authority.record(draft, title, transaction)
    } })
    return readCommittedDraft(auth, operationId, original.snapshotId)
  }
  const authority: AvgDraftCommitAuthorityV1 = input.source.kind === 'configuration' ? original.authority : {
    ...original.authority,
    tables: [...original.authority.tables, db.productProductions, db.productBuilds, ...(current.upload ? [db.avgDraftMedia] : [])],
    verify: async transaction => {
      await original.authority.verify(transaction)
      if (await readAvgEditableWorkbenchBase(current.draft, transaction) !== current.editBase) throw changed()
      if (input.source.kind === 'media' && current.upload) {
        const actual = await readExactAvgAuthorUpload(owner, input.source.change, transaction)
        if (canonicalProductProductionJsonV2(actual) !== canonicalProductProductionJsonV2(current.upload)) throw changed()
      }
    },
  }
  await saveAvgAuthorWorkspaceV1(owner.scope, current.draft.revision, current.next, authority)
  const saved = await readCommittedDraft(auth, operationId, original.snapshotId)
  if (saved.editorHash !== editorHash) throw new ProjectCopyError('/source_6760ccd63af48db3935a977d', 'The saved AVG configuration did not match the approved bytes.')
  return saved
}

export async function selectMcpAvgWorld(owner: Owner, auth: McpAuthorization, input: Select, operationId: string, purposeHash: string) {
  const current = await previewMcpAvgWorldSelection(owner, input)
  if (current.review.source.purposeHash !== purposeHash) throw changed()
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, current.summary, operationId, 1)
  await selectAvgWorldV1(owner.scope, current.draft.revision, input.releaseId, input.sourceDeclarationHash, {
    assertSource: proof => {
      assertMcpAuthorization(auth)
      if (proof.evidenceHash !== purposeHash) throw changed()
    },
    draft: authority,
  })
  return readCommittedDraft(auth, operationId, snapshotId)
}
