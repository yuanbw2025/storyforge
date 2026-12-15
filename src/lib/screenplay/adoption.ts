import { ScreenplayMessageErrorV1 } from '../../i18n/screenplay-diagnostics'
import { db } from '../db/schema'
import type { ScreenplayBlock, ScreenplayCharacterExtension, ScreenplayScene, WorkspaceScope } from '../types'
import { inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { hashCanonicalValue } from '../agent/run/hash'
import { resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { assertValidScreenplaySceneV1 } from './contracts'

export type ScreenplayBlockCandidateV1 =
  | { id: string; type: 'action' | 'parenthetical' | 'dialogue' | 'transition' | 'shot' | 'note'; text: string }
  | { id: string; type: 'character'; characterResourceKey?: string; name: string; extension?: ScreenplayCharacterExtension; dualDialogue?: boolean }

export interface ScreenplaySceneCandidateV1 {
  stableKey: string
  planSectionKey: string
  episodeNumber: number
  sceneNumber: number
  intExt: ScreenplayScene['intExt']
  location: string
  timeOfDay: string
  summary: string
  estimatedSeconds: number
  sourceUnitKeys: string[]
  blocks: ScreenplayBlockCandidateV1[]
}

export interface ScreenplayCastResourceV1 {
  resourceKey: string
  characterId: number
  name: string
}

function assertCandidateClosed(value: ScreenplaySceneCandidateV1): void {
  const forbidden = new Set(['projectId', 'worldId', 'workId', 'adaptationProjectId', 'sourceUnitIds', 'sourceReviewManifestVersion', 'revision', 'status', 'createdAt', 'updatedAt', 'characterId'])
  const visit = (item: unknown, path: string) => {
    if (Array.isArray(item)) return item.forEach((child, index) => visit(child, `${path}[${index}]`))
    if (!item || typeof item !== 'object') return
    for (const [key, child] of Object.entries(item as Record<string, unknown>)) {
      if (forbidden.has(key)) throw new ScreenplayMessageErrorV1('msg_691b4e4e6a', { p0: String(path), p1: String(key) })
      visit(child, `${path}.${key}`)
    }
  }
  visit(value, 'scene')
}

export async function adoptScreenplaySceneBatchV1(input: {
  scope: WorkspaceScope
  adaptationProjectId: number
  expectedAdaptationRevision: number
  sourceManifestVersion: number
  expectedPlanHash: string
  candidates: ScreenplaySceneCandidateV1[]
  castResources?: ScreenplayCastResourceV1[]
  allowReplaceReviewed?: boolean
  assertCommitAuthority?: () => Promise<void>
}): Promise<ScreenplayScene[]> {
  if (!input.candidates.length || input.candidates.length > 10) throw new ScreenplayMessageErrorV1('msg_58af849bb8')
  input.candidates.forEach(assertCandidateClosed)
  if (new Set(input.candidates.map(scene => scene.stableKey)).size !== input.candidates.length) throw new ScreenplayMessageErrorV1('msg_7b8bdc5314')
  const scope = await resolveScope({ scope: input.scope })
  const rootBefore = await db.adaptationProjects.get(input.adaptationProjectId)
  if (!rootBefore || rootBefore.medium !== 'screenplay' || rootBefore.workId !== scope.workId || rootBefore.projectId !== scope.projectId || rootBefore.worldId !== scope.worldId) throw new ScreenplayMessageErrorV1('msg_cc26b20395')
  if (rootBefore.revision !== input.expectedAdaptationRevision || rootBefore.activeSourceManifestVersion !== input.sourceManifestVersion) throw new ScreenplayMessageErrorV1('msg_82f3c55e0c')
  if (!rootBefore.plan || rootBefore.planSourceManifestVersion !== input.sourceManifestVersion || await hashCanonicalValue(rootBefore.plan) !== input.expectedPlanHash) throw new ScreenplayMessageErrorV1('msg_a5a763ed0a')
  const freshness = await inspectAdaptationFreshness(rootBefore.id!)
  if (freshness.status !== 'unchanged') throw new ScreenplayMessageErrorV1('msg_0edd22be81')
  const castResources = input.castResources ?? []
  if (new Set(castResources.map(item => item.resourceKey)).size !== castResources.length) throw new ScreenplayMessageErrorV1('msg_f5537912f6')

  return db.transaction('rw', scopeTransactionTables(db.screenplayScenes, db.adaptationProjects, db.adaptationSourceUnits, db.workCharacterBindings, db.characters), async () => {
    const root = await db.adaptationProjects.get(input.adaptationProjectId)
    if (!root || root.revision !== input.expectedAdaptationRevision || root.activeSourceManifestVersion !== input.sourceManifestVersion || JSON.stringify(root.plan) !== JSON.stringify(rootBefore.plan)) throw new ScreenplayMessageErrorV1('msg_0a297342ba')
    const [sourceUnits, bindings, existing] = await Promise.all([
      db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals([root.id!, input.sourceManifestVersion]).toArray(),
      db.workCharacterBindings.where('workId').equals(root.workId).toArray(),
      db.screenplayScenes.where('adaptationProjectId').equals(root.id!).toArray(),
    ])
    const sourceByKey = new Map(sourceUnits.map(unit => [unit.sourceUnitKey, unit]))
    const boundIds = new Set(bindings.map(binding => binding.characterId))
    const castByKey = new Map(castResources.map(item => [item.resourceKey, item]))
    for (const resource of castResources) {
      const character = await db.characters.get(resource.characterId)
      if (!character || character.projectId !== scope.projectId || !boundIds.has(resource.characterId)) throw new ScreenplayMessageErrorV1('msg_91acbb2a81', { p0: String(resource.resourceKey) })
    }
    const existingByKey = new Map(existing.map(scene => [scene.stableKey, scene]))
    const replacingIds = new Set(input.candidates.flatMap(candidate => {
      const row = existingByKey.get(candidate.stableKey)
      return row?.id == null ? [] : [row.id]
    }))
    const occupiedNumbers = new Set(existing.filter(scene => !replacingIds.has(scene.id!)).map(scene => `${scene.episodeNumber}:${scene.sceneNumber}`))
    const batchNumbers = new Set<string>()
    const now = Date.now()
    const nextRows: ScreenplayScene[] = []
    for (const [index, candidate] of input.candidates.entries()) {
      const previous = existingByKey.get(candidate.stableKey)
      if (previous?.status === 'locked') throw new ScreenplayMessageErrorV1('msg_7db7703f3d', { p0: String(candidate.stableKey) })
      if (previous?.status === 'reviewed' && !input.allowReplaceReviewed) throw new ScreenplayMessageErrorV1('msg_a8621c7d34', { p0: String(candidate.stableKey) })
      const numberKey = `${candidate.episodeNumber}:${candidate.sceneNumber}`
      if (occupiedNumbers.has(numberKey) || batchNumbers.has(numberKey)) throw new ScreenplayMessageErrorV1('msg_9a680c2f24', { p0: String(numberKey) })
      batchNumbers.add(numberKey)
      const sourceUnitIds = candidate.sourceUnitKeys.map(key => {
        const unit = sourceByKey.get(key)
        if (!unit?.id) throw new ScreenplayMessageErrorV1('msg_622905fed5', { p0: String(key) })
        return unit.id
      })
      if (!sourceUnitIds.length || new Set(sourceUnitIds).size !== sourceUnitIds.length) throw new ScreenplayMessageErrorV1('msg_e1c5fdbaeb', { p0: String(candidate.stableKey) })
      const blocks: ScreenplayBlock[] = candidate.blocks.map(block => {
        if (block.type !== 'character') return structuredClone(block)
        const resource = block.characterResourceKey ? castByKey.get(block.characterResourceKey) : undefined
        if (block.characterResourceKey && !resource) throw new ScreenplayMessageErrorV1('msg_4f7525ef6a', { p0: String(block.characterResourceKey) })
        return {
          id: block.id,
          type: 'character',
          characterId: resource?.characterId ?? null,
          name: resource?.name ?? block.name,
          ...(block.extension ? { extension: block.extension } : {}),
          ...(block.dualDialogue ? { dualDialogue: true } : {}),
        }
      })
      const row: ScreenplayScene = stampNewRecord(scope, 'screenplayScenes', {
        ...(previous ?? {}),
        projectId: scope.projectId,
        workId: scope.workId,
        adaptationProjectId: root.id!,
        stableKey: candidate.stableKey,
        planSectionKey: candidate.planSectionKey,
        episodeNumber: candidate.episodeNumber,
        sceneNumber: candidate.sceneNumber,
        order: previous?.order ?? existing.length + index,
        intExt: candidate.intExt,
        location: candidate.location.trim(),
        timeOfDay: candidate.timeOfDay.trim(),
        summary: candidate.summary.trim(),
        estimatedSeconds: candidate.estimatedSeconds,
        sourceUnitIds,
        sourceReviewManifestVersion: input.sourceManifestVersion,
        groundingReviewRevision: null,
        dramaturgyReviewRevision: null,
        blocks,
        status: 'draft',
        revision: (previous?.revision ?? 0) + 1,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      }, { owner: 'work' })
      assertValidScreenplaySceneV1({ scene: row, adaptation: root, sourceUnitIds: new Set(sourceUnits.map(unit => unit.id!)), bindings })
      nextRows.push(row)
    }
    await db.screenplayScenes.bulkPut(nextRows)
    await input.assertCommitAuthority?.()
    return nextRows
  })
}
