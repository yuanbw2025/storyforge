import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import type { WorkspaceScope } from '../types'
import { scopeTransactionTables } from '../workspace/scope'
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import { parseAvgAuthorWorkspaceV1, type AvgAuthorWorkspaceV1 } from './author-workspace-contract'
import { readAvgDraftV1, type AvgDraftCommitAuthorityV1 } from './draft-service'
import { saveAvgAuthorWorkspaceV1 } from './editor-service'
import { prepareAvgVoiceDraftV1, readAvgVoiceDraftV1, validateAvgVoiceDraftSourcesV1, type AvgVoiceDraftLineV1 } from './voice-draft-contract'
import { assertAvgMediaProductionDraftEditableV1 } from './production-draft-editability'
import { assertAvgVoiceProcessingDraft } from './voice-processing-draft-contract'
import type { AvgAudioProductionProcessingPlan } from './audio-production-contract'
import { readConfiguredAvgVoiceDraftRouteV1 } from './media-capability'
import { avgLocalVoiceProtocolV1 } from './voice-local-profile'
import { hashAvgSpeechProtocolV1, parseAvgSpeechProtocolV1 } from './voice-request-contract'

export type AvgVoiceDraftProfileV1 = { kind: 'local' } | {
  kind: 'compatible'; model: string; maximumInputCharacters: number; supportsInstructions: boolean
  maximumInstructionsCharacters: number; speedRange: { minimum: number; maximum: number } | null
}

export type AvgVoiceDraftSelectionV1 = AvgVoiceDraftLineV1 & {
  voiceId: string; rightsDeclaration: string; rightsReference: string; presetRevision: number
}

export async function buildAvgVoiceDraftInputV1(projectId: number, profile: AvgVoiceDraftProfileV1, rows: AvgVoiceDraftSelectionV1[]) {
  const protocol = profile.kind === 'local' ? await avgLocalVoiceProtocolV1() : parseAvgSpeechProtocolV1({
    schema: 'storyforge.avg.speech-protocol', version: 1, adapterId: 'storyforge.avg.compatible-speech.v1', provider: 'agnes',
    model: profile.model, ...await readConfiguredAvgVoiceDraftRouteV1({ projectId, model: profile.model }),
    voices: [...new Set(rows.map(row => row.voiceId))].map(voiceId => ({ voiceId, locales: ['zh-CN'] })), outputFormat: 'wav',
    maximumInputCharacters: profile.maximumInputCharacters, supportsInstructions: profile.supportsInstructions,
    maximumInstructionsCharacters: profile.supportsInstructions ? profile.maximumInstructionsCharacters : 0, speedRange: profile.speedRange,
  })
  const capabilityHash = await hashAvgSpeechProtocolV1(protocol)
  const presets = new Map<string, Parameters<typeof prepareAvgVoiceDraftV1>[0]['presets'][number]>()
  for (const row of rows) {
    const preset = { presetKey: row.presetKey, revision: row.presetRevision, adapterId: protocol.adapterId, provider: protocol.provider,
      model: protocol.model, voiceId: row.voiceId, locale: 'zh-CN' as const, endpointRouteHash: protocol.endpointRouteHash, capabilityHash,
      rights: { basis: 'provider-preset' as const, declaration: row.rightsDeclaration, reference: row.rightsReference } }
    const existing = presets.get(preset.presetKey)
    if (existing && canonicalProductProductionJsonV2(existing) !== canonicalProductProductionJsonV2(preset)) {
      throw new SfProjectCopyError('/source_cb848c7b73888db82955a1c5', '[avg-voice] 同一个音色预设不能绑定不同音色、权利或修订')
    }
    presets.set(preset.presetKey, preset)
  }
  const lines = rows.map(({ voiceId: _voiceId, rightsDeclaration: _declaration, rightsReference: _reference, presetRevision: _revision, ...line }) => line)
  return { protocol, presets: [...presets.values()], lines }
}

/** Must run inside the final draft write transaction after expensive, DB-free
 * protocol/source compilation. Active starts cannot be raced by a late save.
 */
async function assertEditable(scope: WorkspaceScope, draft: Awaited<ReturnType<typeof readAvgDraftV1>>) {
  return assertAvgMediaProductionDraftEditableV1(scope, draft, 'voice')
}

function assertUnconsumed(workspace: AvgAuthorWorkspaceV1) {
  if (!workspace.voiceProduction) return
  const keys = new Set(readAvgVoiceDraftV1(workspace.voiceProduction).voice.batch.requirements.map(r => r.assetKey))
  if (workspace.presentation.stage.assets.some(a => keys.has(a.assetKey))
    || workspace.presentation.reading?.voices.some(v => keys.has(v.assetKey))) {
    throw new SfProjectCopyError("/source_ca759bd372ed66ed1b952c58", '[avg-voice] 该批配音已进入演出；请保留来源并使用明确的沿用或返修流程')
  }
}

/** Existing Work draft/CAS only. Saving does not start, contact a provider,
 * rewrite script words, create a candidate/audio Blob or adopt anything.
 */
export async function saveAvgVoiceProductionDraftV1(input: {
  scope: WorkspaceScope; expectedDraftRevision: number
} & Omit<Parameters<typeof prepareAvgVoiceDraftV1>[0], 'workspace'>, authority?: AvgDraftCommitAuthorityV1) {
  const draft = await readAvgDraftV1(input.scope)
  if (draft.revision !== input.expectedDraftRevision) throw new SfProjectCopyError("/source_bbb669c3aa784c1706dd5afa", '[avg-voice] 已保存脚本或配音草稿已变化，请刷新后继续')
  const workspace = parseAvgAuthorWorkspaceV1(draft.editorJson)
  const packet = await prepareAvgVoiceDraftV1({ ...input, workspace })
  if (workspace.voiceProcessing) assertAvgVoiceProcessingDraft(workspace.voiceProcessing, readAvgVoiceDraftV1(packet).voice.batch.requirements)
  const same = canonicalProductProductionJsonV2(workspace.voiceProduction ?? null) === canonicalProductProductionJsonV2(packet)
  if (workspace.voiceLocalRepair && !same) throw new SfProjectCopyError("/source_55a2963a5767802f93e2e260", '[avg-voice-repair] 局部音量返修不能改成重录请求，请先明确撤销返修要求')
  if (!same) assertUnconsumed(workspace)
  return db.transaction('rw', scopeTransactionTables(db.avgAuthoringDrafts, db.productProductions, db.productBuilds, ...(authority?.tables ?? [])), async () => {
    const current = await readAvgDraftV1(input.scope)
    if (current.revision !== draft.revision || current.productionId !== draft.productionId) throw new SfProjectCopyError("/source_e061351b378cd62aad927746", '[avg-voice] 配音保存期间编辑版本已变化')
    await assertEditable(input.scope, current)
    return same ? current : saveAvgAuthorWorkspaceV1(input.scope, current.revision, { ...workspace, voiceProduction: packet }, authority)
  })
}

export async function clearAvgVoiceProductionDraftV1(input: { scope: WorkspaceScope; expectedDraftRevision: number }, authority?: AvgDraftCommitAuthorityV1) {
  return db.transaction('rw', scopeTransactionTables(db.avgAuthoringDrafts, db.productProductions, db.productBuilds, ...(authority?.tables ?? [])), async () => {
    const draft = await readAvgDraftV1(input.scope)
    if (draft.revision !== input.expectedDraftRevision) throw new SfProjectCopyError("/source_4239342f424e050b9ca13a1b", '[avg-voice] 配音草稿已变化')
    await assertEditable(input.scope, draft)
    const workspace = parseAvgAuthorWorkspaceV1(draft.editorJson)
    if (!workspace.voiceProduction) return draft
    assertUnconsumed(workspace)
    delete workspace.voiceProduction
    delete workspace.voiceProcessing
    delete workspace.voiceLocalRepair
    return saveAvgAuthorWorkspaceV1(input.scope, draft.revision, workspace, authority)
  })
}

export async function prepareAvgVoiceProcessingDraftV1(plan: unknown, workspace: AvgAuthorWorkspaceV1) {
  if (plan === null) return null
  if (!workspace.voiceProduction) throw new SfProjectCopyError('/source_72c967eaedac91ea40345c05', '[avg-voice-process] 请先保存逐句配音需求')
  const voice = await validateAvgVoiceDraftSourcesV1(workspace.voiceProduction, workspace)
  return assertAvgVoiceProcessingDraft(plan, voice.voice.batch.requirements)
}

/** The same Work draft/CAS as voice requirements. No audio is generated or adopted. */
export async function saveAvgVoiceProcessingDraftV1(input: {
  scope: WorkspaceScope; expectedDraftRevision: number; plan: AvgAudioProductionProcessingPlan | null
}, authority?: AvgDraftCommitAuthorityV1) {
  const draft = await readAvgDraftV1(input.scope)
  if (draft.revision !== input.expectedDraftRevision) throw new SfProjectCopyError("/source_e5439508fe094364f8ab43d0", '[avg-voice-process] 配音或音量草稿已变化，请刷新后继续')
  const workspace = parseAvgAuthorWorkspaceV1(draft.editorJson)
  const plan = await prepareAvgVoiceProcessingDraftV1(input.plan, workspace)
  const same = canonicalProductProductionJsonV2(workspace.voiceProcessing ?? null) === canonicalProductProductionJsonV2(plan)
  if (!same) assertUnconsumed(workspace)
  if (plan) workspace.voiceProcessing = plan
  else delete workspace.voiceProcessing
  return db.transaction('rw', scopeTransactionTables(db.avgAuthoringDrafts, db.productProductions, db.productBuilds, ...(authority?.tables ?? [])), async () => {
    const current = await readAvgDraftV1(input.scope)
    if (current.revision !== draft.revision || current.productionId !== draft.productionId) throw new SfProjectCopyError("/source_833ba25754566de3ab930f86", '[avg-voice-process] 保存音量要求期间草稿已变化')
    await assertEditable(input.scope, current)
    return same ? current : saveAvgAuthorWorkspaceV1(input.scope, current.revision, workspace, authority)
  })
}
