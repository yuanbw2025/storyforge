import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import type { WorkspaceScope } from '../types'
import { scopeTransactionTables } from '../workspace/scope'
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import { parseAvgAuthorWorkspaceV1, type AvgAuthorWorkspaceV1 } from './author-workspace-contract'
import { readAvgDraftV1, type AvgDraftCommitAuthorityV1 } from './draft-service'
import { saveAvgAuthorWorkspaceV1 } from './editor-service'
import { freezeAvgSoundPlanningScopeV1, validateAvgSoundPlanningSourcesV1 } from './sound-source'
import { parseAvgSoundProductionDraftV1, type AvgSoundPlanningDraftInputV1 } from './sound-draft-contract'
import { assertAvgMediaProductionDraftEditableV1 } from './production-draft-editability'
import { assertAvgSoundProcessingDraft } from './sound-processing-draft-contract'
import type { AvgAudioProductionProcessingPlan } from './audio-production-contract'

function assertUnconsumed(workspace: AvgAuthorWorkspaceV1) {
  const keys = new Set(workspace.soundProduction?.scope.templates.map(t => t.assetKey) ?? [])
  if (workspace.presentation.stage.assets.some(a => keys.has(a.assetKey))) throw new SfProjectCopyError("/source_1d5a701559c9ee4d32ca538c", '[avg-sound] 声音已进入演出；请保留原来源并使用明确的沿用或返修流程')
}

export async function prepareAvgSoundProductionDraftV1(planning: AvgSoundPlanningDraftInputV1, workspace: AvgAuthorWorkspaceV1) {
  const soundProduction = parseAvgSoundProductionDraftV1({ schema: 'storyforge.avg.sound-production-draft', version: 1,
    scope: await freezeAvgSoundPlanningScopeV1(planning, workspace) })
  if (workspace.soundProcessing) assertAvgSoundProcessingDraft(workspace.soundProcessing, soundProduction.scope)
  return soundProduction
}

/** No HTTP or model configuration. Scope freeze and canonical source checks
 * precede the existing Work draft CAS; save is never a production/adoption. */
export async function saveAvgSoundProductionDraftV1(input: {
  scope: WorkspaceScope; expectedDraftRevision: number; planning: AvgSoundPlanningDraftInputV1
}, authority?: AvgDraftCommitAuthorityV1) {
  const draft = await readAvgDraftV1(input.scope)
  if (draft.revision !== input.expectedDraftRevision) throw new SfProjectCopyError("/source_a7880cc5fed1024559f59312", '[avg-sound] 编辑草稿或声音需求已变化')
  const workspace = parseAvgAuthorWorkspaceV1(draft.editorJson)
  const soundProduction = await prepareAvgSoundProductionDraftV1(input.planning, workspace)
  const same = canonicalProductProductionJsonV2(workspace.soundProduction ?? null) === canonicalProductProductionJsonV2(soundProduction)
  if (!same) assertUnconsumed(workspace)
  return db.transaction('rw', scopeTransactionTables(db.avgAuthoringDrafts, db.productProductions, db.productBuilds, ...(authority?.tables ?? [])), async () => {
    const current = await readAvgDraftV1(input.scope)
    if (current.revision !== draft.revision || current.productionId !== draft.productionId) throw new SfProjectCopyError("/source_792164b377a28586d4d49fa6", '[avg-sound] 声音保存期间编辑版本已变化')
    await assertAvgMediaProductionDraftEditableV1(input.scope, current, 'sound')
    return same ? current : saveAvgAuthorWorkspaceV1(input.scope, current.revision, { ...workspace, soundProduction }, authority)
  })
}
export async function clearAvgSoundProductionDraftV1(input: { scope: WorkspaceScope; expectedDraftRevision: number }, authority?: AvgDraftCommitAuthorityV1) {
  return db.transaction('rw', scopeTransactionTables(db.avgAuthoringDrafts, db.productProductions, db.productBuilds, ...(authority?.tables ?? [])), async () => {
    const draft = await readAvgDraftV1(input.scope)
    if (draft.revision !== input.expectedDraftRevision) throw new SfProjectCopyError("/source_c5596db1ebd6f8068ca77de9", '[avg-sound] 声音需求草稿已变化')
    await assertAvgMediaProductionDraftEditableV1(input.scope, draft, 'sound')
    const workspace = parseAvgAuthorWorkspaceV1(draft.editorJson)
    if (!workspace.soundProduction) return draft
    assertUnconsumed(workspace); delete workspace.soundProduction
    delete workspace.soundProcessing
    return saveAvgAuthorWorkspaceV1(input.scope, draft.revision, workspace, authority)
  })
}

export async function prepareAvgSoundProcessingDraftV1(plan: unknown, workspace: AvgAuthorWorkspaceV1) {
  if (plan === null) return null
  if (!workspace.soundProduction) throw new SfProjectCopyError('/source_9d52ae39742208ace48e018c', '[avg-sound-process] 请先保存声音需求')
  const sound = await validateAvgSoundDraftSourcesV1(workspace.soundProduction, workspace)
  return assertAvgSoundProcessingDraft(plan, sound.scope)
}
/** The existing Work draft/CAS owns local sound requirements. Saving or
 * clearing this plan creates no Run, Blob, provider request or adoption. */
export async function saveAvgSoundProcessingDraftV1(input: {
  scope: WorkspaceScope; expectedDraftRevision: number; plan: AvgAudioProductionProcessingPlan | null
}, authority?: AvgDraftCommitAuthorityV1) {
  const frozen = structuredClone(input), draft = await readAvgDraftV1(frozen.scope)
  if (draft.revision !== frozen.expectedDraftRevision) throw new SfProjectCopyError("/source_8b4d458e8a6f716da0ef46d7", '[avg-sound-process] 声音或音量草稿已变化，请刷新后继续')
  const workspace = parseAvgAuthorWorkspaceV1(draft.editorJson)
  const plan = await prepareAvgSoundProcessingDraftV1(frozen.plan, workspace)
  const same = canonicalProductProductionJsonV2(workspace.soundProcessing ?? null) === canonicalProductProductionJsonV2(plan)
  if (!same) assertUnconsumed(workspace)
  if (plan) workspace.soundProcessing = plan
  else delete workspace.soundProcessing
  return db.transaction('rw', scopeTransactionTables(db.avgAuthoringDrafts, db.productProductions, db.productBuilds, ...(authority?.tables ?? [])), async () => {
    const current = await readAvgDraftV1(frozen.scope)
    if (current.revision !== draft.revision || current.productionId !== draft.productionId) throw new SfProjectCopyError("/source_2d4f0d0ce8af48cb7dd9fb88", '[avg-sound-process] 保存音量要求期间草稿已变化')
    await assertAvgMediaProductionDraftEditableV1(frozen.scope, current, 'sound')
    return same ? current : saveAvgAuthorWorkspaceV1(frozen.scope, current.revision, workspace, authority)
  })
}
export async function validateAvgSoundDraftSourcesV1(value: unknown, workspace: AvgAuthorWorkspaceV1) {
  const draft = parseAvgSoundProductionDraftV1(value)
  await validateAvgSoundPlanningSourcesV1(draft.scope, workspace)
  return draft
}
