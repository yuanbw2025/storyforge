import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { screenplayUiTextV1 } from '../../i18n/screenplay-ui-text'
import { ScreenplayMessageErrorV1 } from '../../i18n/screenplay-diagnostics'
import { nanoid } from 'nanoid'
import { db } from '../db/schema'
import type { AdaptationProject, ScreenplayBlock, ScreenplayScene, ScreenplaySceneStatus, WorkspaceScope } from '../types'
import { inspectAdaptationFreshness, listActiveSourceUnits } from '../adaptation/source-manifest'
import { assertRecordInScope, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { effectiveWorkKind } from '../workspace/work-kind'
import { assertValidScreenplaySceneV1 } from './contracts'

export interface ScreenplaySceneDraftV1 {
  stableKey?: string
  planSectionKey: string
  episodeNumber: number
  sceneNumber: number
  order?: number
  intExt: ScreenplayScene['intExt']
  location: string
  timeOfDay: string
  summary: string
  estimatedSeconds: number
  sourceUnitIds: number[]
  blocks: ScreenplayBlock[]
  status?: ScreenplaySceneStatus
}

async function requireScreenplay(scopeInput: WorkspaceScope, requireEditable = false): Promise<{ scope: WorkspaceScope; adaptation: AdaptationProject }> {
  const scope = await resolveScope({ scope: scopeInput })
  const [work, adaptation] = await Promise.all([
    db.works.get(scope.workId),
    db.adaptationProjects.where('workId').equals(scope.workId).first(),
  ])
  if (!work || effectiveWorkKind(work) !== 'screenplay' || !adaptation || adaptation.medium !== 'screenplay') throw new ScreenplayMessageErrorV1('msg_0cf03e92e0')
  if (adaptation.projectId !== scope.projectId || adaptation.worldId !== scope.worldId) throw new ScreenplayMessageErrorV1('msg_76723af921')
  if (requireEditable && adaptation.status === 'complete') throw new ScreenplayMessageErrorV1('msg_cf83292672')
  return { scope, adaptation }
}

async function validationDependencies(adaptation: AdaptationProject, manifestVersion: number) {
  const [units, bindings] = await Promise.all([
    db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals([adaptation.id!, manifestVersion]).toArray(),
    db.workCharacterBindings.where('workId').equals(adaptation.workId).toArray(),
  ])
  return { sourceUnitIds: new Set(units.flatMap(unit => unit.id == null ? [] : [unit.id])), bindings }
}

export async function listScreenplayScenes(scopeInput: WorkspaceScope): Promise<ScreenplayScene[]> {
  const { scope, adaptation } = await requireScreenplay(scopeInput)
  const rows = await db.screenplayScenes.where('adaptationProjectId').equals(adaptation.id!).sortBy('order')
  return rows.filter(row => row.projectId === scope.projectId && row.workId === scope.workId)
}

export async function createScreenplayScene(scopeInput: WorkspaceScope, draft: ScreenplaySceneDraftV1): Promise<ScreenplayScene> {
  const { scope, adaptation } = await requireScreenplay(scopeInput, true)
  const freshness = await inspectAdaptationFreshness(adaptation.id!)
  if (freshness.status !== 'unchanged') throw new ScreenplayMessageErrorV1('msg_5867c3890c')
  if (!['producing', 'review'].includes(adaptation.status)) throw new ScreenplayMessageErrorV1('msg_0d2d752ed8')
  const deps = await validationDependencies(adaptation, adaptation.activeSourceManifestVersion)
  const now = Date.now()
  return db.transaction('rw', scopeTransactionTables(db.screenplayScenes, db.adaptationProjects, db.adaptationSourceUnits, db.workCharacterBindings), async () => {
    const current = await db.adaptationProjects.get(adaptation.id!)
    if (!current || current.revision !== adaptation.revision || current.activeSourceManifestHash !== adaptation.activeSourceManifestHash) throw new ScreenplayMessageErrorV1('msg_ff137337cd')
    const existing = await db.screenplayScenes.where('adaptationProjectId').equals(adaptation.id!).toArray()
    const scene: ScreenplayScene = stampNewRecord(scope, 'screenplayScenes', {
      projectId: scope.projectId,
      workId: scope.workId,
      adaptationProjectId: adaptation.id!,
      stableKey: draft.stableKey ?? `scene_${nanoid(16)}`,
      planSectionKey: draft.planSectionKey,
      episodeNumber: draft.episodeNumber,
      sceneNumber: draft.sceneNumber,
      order: draft.order ?? existing.length,
      intExt: draft.intExt,
      location: draft.location.trim(),
      timeOfDay: draft.timeOfDay.trim(),
      summary: draft.summary.trim(),
      estimatedSeconds: draft.estimatedSeconds,
      sourceUnitIds: [...draft.sourceUnitIds],
      sourceReviewManifestVersion: adaptation.activeSourceManifestVersion,
      groundingReviewRevision: null,
      dramaturgyReviewRevision: null,
      blocks: structuredClone(draft.blocks),
      status: draft.status ?? (draft.blocks.length ? 'draft' : 'card'),
      revision: 1,
      createdAt: now,
      updatedAt: now,
    }, { owner: 'work' })
    assertValidScreenplaySceneV1({ scene, adaptation: current, ...deps })
    if (existing.some(row => row.stableKey === scene.stableKey)) throw new ScreenplayMessageErrorV1('msg_3611faa6df')
    if (existing.some(row => row.episodeNumber === scene.episodeNumber && row.sceneNumber === scene.sceneNumber)) throw new ScreenplayMessageErrorV1('msg_1f22b54e6a')
    const id = await db.screenplayScenes.add(scene) as number
    return { ...scene, id }
  })
}

export async function updateScreenplayScene(input: {
  scope: WorkspaceScope
  sceneId: number
  expectedRevision: number
  patch: Partial<Pick<ScreenplayScene, 'planSectionKey' | 'episodeNumber' | 'sceneNumber' | 'intExt' | 'location' | 'timeOfDay' | 'summary' | 'estimatedSeconds' | 'sourceUnitIds' | 'blocks' | 'status'>>
  recordUpdate?: (scene: ScreenplayScene) => Promise<void>
}): Promise<ScreenplayScene> {
  const { scope, adaptation } = await requireScreenplay(input.scope, true)
  return db.transaction('rw', scopeTransactionTables(db.screenplayScenes, db.adaptationProjects, db.adaptationSourceUnits, db.workCharacterBindings,
    ...(input.recordUpdate ? [db.snapshots] : [])), async () => {
    await requireScreenplay(input.scope, true)
    const scene = await db.screenplayScenes.get(input.sceneId)
    if (!scene || !await assertRecordInScope(scope, 'screenplayScenes', scene, { owner: 'work' }) || scene.adaptationProjectId !== adaptation.id) throw new ScreenplayMessageErrorV1('msg_275fef20e1')
    if (scene.revision !== input.expectedRevision) throw new ScreenplayMessageErrorV1('msg_0d1c455721')
    if (scene.status === 'locked' && input.patch.status !== 'draft') throw new ScreenplayMessageErrorV1('msg_1864d936f5')
    const nextRevision = scene.revision + 1
    const changesContent = Object.keys(input.patch).some(key => key !== 'status')
    const next: ScreenplayScene = {
      ...scene,
      ...structuredClone(input.patch),
      location: input.patch.location?.trim() ?? scene.location,
      timeOfDay: input.patch.timeOfDay?.trim() ?? scene.timeOfDay,
      summary: input.patch.summary?.trim() ?? scene.summary,
      groundingReviewRevision: !changesContent && scene.groundingReviewRevision === scene.revision ? nextRevision : scene.groundingReviewRevision ?? null,
      dramaturgyReviewRevision: !changesContent && scene.dramaturgyReviewRevision === scene.revision ? nextRevision : scene.dramaturgyReviewRevision ?? null,
      revision: nextRevision,
      updatedAt: Date.now(),
    }
    const deps = await validationDependencies(adaptation, next.sourceReviewManifestVersion)
    assertValidScreenplaySceneV1({ scene: next, adaptation, ...deps })
    const collisions = await db.screenplayScenes.where('[adaptationProjectId+episodeNumber+sceneNumber]').equals([adaptation.id!, next.episodeNumber, next.sceneNumber]).toArray()
    if (collisions.some(row => row.id !== scene.id)) throw new ScreenplayMessageErrorV1('msg_1f22b54e6a')
    await db.screenplayScenes.put(next)
    await input.recordUpdate?.(next)
    return next
  })
}

export async function setScreenplaySceneLocked(input: { scope: WorkspaceScope; sceneId: number; expectedRevision: number; locked: boolean }): Promise<ScreenplayScene> {
  return updateScreenplayScene({ scope: input.scope, sceneId: input.sceneId, expectedRevision: input.expectedRevision, patch: { status: input.locked ? 'locked' : 'draft' } })
}

export async function deleteScreenplayScene(input: { scope: WorkspaceScope; sceneId: number }): Promise<void> {
  const { scope, adaptation } = await requireScreenplay(input.scope, true)
  await db.transaction('rw', scopeTransactionTables(db.screenplayScenes, db.adaptationProjects), async () => {
    await requireScreenplay(input.scope, true)
    const scene = await db.screenplayScenes.get(input.sceneId)
    if (!scene || !await assertRecordInScope(scope, 'screenplayScenes', scene, { owner: 'work' }) || scene.adaptationProjectId !== adaptation.id) throw new ScreenplayMessageErrorV1('msg_275fef20e1')
    if (scene.status === 'locked') throw new ScreenplayMessageErrorV1('msg_e3482804b2')
    await db.screenplayScenes.delete(scene.id!)
  })
}

export async function reorderScreenplayScenes(input: { scope: WorkspaceScope; orderedSceneIds: number[] }): Promise<ScreenplayScene[]> {
  const { adaptation } = await requireScreenplay(input.scope, true)
  if (new Set(input.orderedSceneIds).size !== input.orderedSceneIds.length) throw new ScreenplayMessageErrorV1('msg_85c4b7c571')
  return db.transaction('rw', scopeTransactionTables(db.screenplayScenes, db.adaptationProjects), async () => {
    await requireScreenplay(input.scope, true)
    const rows = await db.screenplayScenes.where('adaptationProjectId').equals(adaptation.id!).toArray()
    if (rows.length !== input.orderedSceneIds.length || rows.some(row => !input.orderedSceneIds.includes(row.id!))) throw new ScreenplayMessageErrorV1('msg_094cb04f92')
    const byId = new Map(rows.map(row => [row.id!, row]))
    const now = Date.now()
    const ordered = input.orderedSceneIds.map((id, order) => ({ ...byId.get(id)!, order, revision: byId.get(id)!.revision + 1, updatedAt: now }))
    await db.screenplayScenes.bulkPut(ordered)
    return ordered
  })
}


export function screenplaySceneStructureTablesV1() {
  return scopeTransactionTables(db.screenplayScenes, db.screenplayBeats, db.screenplaySceneCards, db.screenplayReviewIssues,
    db.adaptationProjects, db.adaptationSourceUnits, db.workCharacterBindings, db.outlineNodes, db.chapters, db.storyCores)
}

export async function readNextScreenplaySceneCardV1(scopeInput: WorkspaceScope) {
  const { scope, adaptation } = await requireScreenplay(scopeInput, true)
  const versionKey = [adaptation.id!, adaptation.activeSourceManifestVersion]
  const [cards, scenes, units] = await Promise.all([
    db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals(versionKey).sortBy('order'),
    listScreenplayScenes(scope), listActiveSourceUnits(adaptation.id!),
  ])
  const written = new Set(scenes.map(scene => scene.stableKey))
  const card = cards.find(item => !written.has(item.stableKey))
  if (!card) throw new SfProjectCopyError("/source_1d7fd6f3d255502bd8331e4a", '没有尚未写作的 Scene Card。')
  const beat = await db.screenplayBeats.where('[adaptationProjectId+manifestVersion]').equals(versionKey).filter(item => item.stableKey === card.beatKey).first()
  if (!beat) throw new SfProjectCopyError("/source_2d276529e9e530c7a8710833", 'Scene Card 对应的 Beat 已缺失。')
  const unitByKey = new Map(units.map(unit => [unit.sourceUnitKey, unit.id]))
  const sourceUnitIds = card.sourceUnitKeys.map(key => unitByKey.get(key)).filter((id): id is number => Number.isInteger(id))
  return { card, beat, sourceUnitIds }
}

export async function createScreenplaySceneFromNextCardV1(scope: WorkspaceScope, expectedCardKey?: string) {
  return db.transaction('rw', screenplaySceneStructureTablesV1(), async () => {
    const { card, beat, sourceUnitIds } = await readNextScreenplaySceneCardV1(scope)
    if (expectedCardKey && expectedCardKey !== card.stableKey) throw new SfProjectCopyError('/source_1d38a9e0490af9fa5aa38fd6', '下一张 Scene Card 已变化。')
    return createScreenplayScene(scope, {
      stableKey: card.stableKey, planSectionKey: beat.sectionKey, episodeNumber: card.episodeNumber,
      sceneNumber: card.sceneNumber, order: card.order, intExt: 'INT', location: getProjectCopy().text('/source_f59ebcf045eea6a2d59fed0e'), timeOfDay: getProjectCopy().text('/source_1662c3438af882bde60e88e8'),
      summary: card.purpose, estimatedSeconds: card.estimatedSeconds, sourceUnitIds,
      blocks: [{ id: `block_${nanoid(12)}`, type: 'action', text: card.visibleAction }],
    })
  })
}

async function copySceneCard(scope: WorkspaceScope, original: ScreenplayScene, next: ScreenplayScene) {
  const { adaptation } = await requireScreenplay(scope, true)
  const card = await db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals([adaptation.id!, adaptation.activeSourceManifestVersion]).filter(row => row.stableKey === original.stableKey).first()
  if (card) {
    const { id: _id, ...body } = card
    await db.screenplaySceneCards.add({ ...body, stableKey: next.stableKey, sceneNumber: next.sceneNumber, episodeNumber: next.episodeNumber, order: next.order, purpose: next.summary, estimatedSeconds: next.estimatedSeconds, revision: 1, createdAt: Date.now(), updatedAt: Date.now() })
  }
}

export async function duplicateScreenplayScene(input: { scope: WorkspaceScope; sceneId: number; locale?: LangCode }): Promise<ScreenplayScene> {
  return db.transaction('rw', screenplaySceneStructureTablesV1(), async () => {
    const scenes = await listScreenplayScenes(input.scope)
    const scene = scenes.find(row => row.id === input.sceneId)
    if (!scene) throw new ScreenplayMessageErrorV1('msg_275fef20e1')
    const episodeScenes = scenes.filter(row => row.episodeNumber === scene.episodeNumber)
    const copy = await createScreenplayScene(input.scope, {
      ...scene,
      stableKey: undefined,
      sceneNumber: Math.max(0, ...episodeScenes.map(row => row.sceneNumber)) + 1,
      order: scenes.length,
      summary: screenplayUiTextV1(input.locale??'zh-CN','copySummary',{p0:scene.summary}),
      blocks: scene.blocks.map(block => ({ ...block, id: `block_${nanoid(12)}` })),
      status: scene.status === 'locked' ? 'draft' : scene.status,
    })
    await copySceneCard(input.scope, scene, copy)
    return copy
  })
}

export async function splitScreenplayScene(input: { scope: WorkspaceScope; sceneId: number; blockIndex: number; expectedRevision: number; locale?: LangCode }): Promise<[ScreenplayScene, ScreenplayScene]> {
  return db.transaction('rw', screenplaySceneStructureTablesV1(), async () => {
    const scenes = await listScreenplayScenes(input.scope)
    const scene = scenes.find(row => row.id === input.sceneId)
    if (!scene || scene.revision !== input.expectedRevision) throw new ScreenplayMessageErrorV1('msg_8da5a87cb7')
    if (scene.status === 'locked') throw new ScreenplayMessageErrorV1('msg_1864d936f5')
    if (!Number.isInteger(input.blockIndex) || input.blockIndex < 1 || input.blockIndex >= scene.blocks.length) throw new ScreenplayMessageErrorV1('msg_917422d065')
    const first = await updateScreenplayScene({ scope: input.scope, sceneId: scene.id!, expectedRevision: scene.revision, patch: { blocks: scene.blocks.slice(0, input.blockIndex), estimatedSeconds: Math.max(1, Math.round(scene.estimatedSeconds * input.blockIndex / scene.blocks.length)) } })
    const second = await createScreenplayScene(input.scope, {
      ...scene,
      stableKey: undefined,
      sceneNumber: Math.max(0, ...scenes.filter(row => row.episodeNumber === scene.episodeNumber).map(row => row.sceneNumber)) + 1,
      order: scenes.length,
      summary: screenplayUiTextV1(input.locale??'zh-CN','continuedSummary',{p0:scene.summary}),
      estimatedSeconds: Math.max(1, scene.estimatedSeconds - first.estimatedSeconds),
      blocks: scene.blocks.slice(input.blockIndex),
      status: 'draft',
    })
    await copySceneCard(input.scope, scene, second)
    const { adaptation } = await requireScreenplay(input.scope, true)
    const firstCard = await db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals([adaptation.id!, adaptation.activeSourceManifestVersion]).filter(card => card.stableKey === first.stableKey).first()
    if (firstCard) await db.screenplaySceneCards.update(firstCard.id!, { estimatedSeconds: first.estimatedSeconds, revision: firstCard.revision + 1, updatedAt: Date.now() })
    return [first, second] as [ScreenplayScene, ScreenplayScene]
  })
}

export async function mergeScreenplayScenes(input: { scope: WorkspaceScope; firstSceneId: number; secondSceneId: number; expectedFirstRevision: number; expectedSecondRevision: number }): Promise<ScreenplayScene> {
  const { adaptation } = await requireScreenplay(input.scope, true)
  return db.transaction('rw', screenplaySceneStructureTablesV1(), async () => {
    await requireScreenplay(input.scope, true)
    const rows = await db.screenplayScenes.where('adaptationProjectId').equals(adaptation.id!).sortBy('order')
    const firstIndex = rows.findIndex(row => row.id === input.firstSceneId)
    const secondIndex = rows.findIndex(row => row.id === input.secondSceneId)
    if (firstIndex < 0 || secondIndex !== firstIndex + 1) throw new ScreenplayMessageErrorV1('msg_24997539f8')
    const first = rows[firstIndex]
    const second = rows[secondIndex]
    if (first.revision !== input.expectedFirstRevision || second.revision !== input.expectedSecondRevision) throw new ScreenplayMessageErrorV1('msg_1933d63b09')
    if (first.status === 'locked' || second.status === 'locked') throw new ScreenplayMessageErrorV1('msg_1864d936f5')
    if (first.episodeNumber !== second.episodeNumber || first.planSectionKey !== second.planSectionKey) throw new ScreenplayMessageErrorV1('msg_958d2c0a2e')
    const cards = await db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals([adaptation.id!, adaptation.activeSourceManifestVersion]).toArray()
    const firstCard = cards.find(card => card.stableKey === first.stableKey)
    const secondCard = cards.find(card => card.stableKey === second.stableKey)
    if (firstCard && secondCard && firstCard.beatKey !== secondCard.beatKey) throw new ScreenplayMessageErrorV1('msg_5ccd8e37ec')
    const blockIds = new Set(first.blocks.map(block => block.id))
    const appendedBlocks = second.blocks.map(block => blockIds.has(block.id) ? { ...block, id: `block_${nanoid(12)}` } : block)
    const next: ScreenplayScene = {
      ...first,
      summary: [first.summary, second.summary].filter(Boolean).join('；'),
      estimatedSeconds: first.estimatedSeconds + second.estimatedSeconds,
      sourceUnitIds: [...new Set([...first.sourceUnitIds, ...second.sourceUnitIds])],
      sourceReviewManifestVersion: Math.min(first.sourceReviewManifestVersion, second.sourceReviewManifestVersion),
      blocks: [...first.blocks, ...appendedBlocks],
      status: 'draft',
      revision: first.revision + 1,
      updatedAt: Date.now(),
    }
    const deps = await validationDependencies(adaptation, next.sourceReviewManifestVersion)
    assertValidScreenplaySceneV1({ scene: next, adaptation, ...deps })
    await db.screenplayScenes.put(next)
    await db.screenplayScenes.delete(second.id!)
    if (firstCard && secondCard) {
      await db.screenplaySceneCards.update(firstCard.id!, { sourceUnitKeys: [...new Set([...firstCard.sourceUnitKeys, ...secondCard.sourceUnitKeys])], estimatedSeconds: next.estimatedSeconds, purpose: next.summary, revision: firstCard.revision + 1, updatedAt: Date.now() })
      await db.screenplaySceneCards.delete(secondCard.id!)
    }
    await db.screenplayReviewIssues.where('adaptationProjectId').equals(adaptation.id!).filter(issue => issue.sceneKey === second.stableKey).delete()
    const remaining = rows.filter(row => row.id !== second.id).map((row, order) => row.id === first.id ? { ...next, order } : { ...row, order })
    await db.screenplayScenes.bulkPut(remaining)
    return { ...next, order: firstIndex }
  })
}
