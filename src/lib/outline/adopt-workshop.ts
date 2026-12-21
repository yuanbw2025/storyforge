import { getProjectCopy } from '../../i18n/project-copy-browser'
import { withWorkshopAdoptionFailureV1 } from './workshop-presentation'
import Dexie, { type Transaction } from 'dexie'
import type { DetailedOutline, EmotionArc } from '../types'
import {
  normalizeParsedScenes,
  parseEnhancedDetailResult,
} from '../ai/adapters/detail-scene-adapter'
import { adopt } from '../registry/adopt'
import type { AdoptResult } from '../registry/types'
import type { WorkspaceScope } from '../types/world-ownership'

export interface AdoptWorkshopResult {
  ok: boolean
  sceneCount: number
  prohibitionCount: number
  reason?: string
}

const VALID_EMOTION_ARCS: EmotionArc[] = ['rising', 'falling', 'flat', 'wave', 'climax']

export async function adoptChapterOutlineWorkshopResult(input: {
  raw: string
  projectId: number
  scope?: WorkspaceScope
  outlineNodeId: number
  chapterSummary: string
  validCharacterIds: Set<number>
  validForeshadowIds: Set<number>
}, writer?: { transaction: Transaction; record(adopted: AdoptResult): Promise<void> }): Promise<AdoptWorkshopResult> {
  // 作者确认的是屏幕上这份 JSON；采纳阶段不得悄悄再调用模型改写。
  const parsed = parseEnhancedDetailResult(input.raw)
  if (!parsed) {
    return withWorkshopAdoptionFailureV1({ ok: false, sceneCount: 0, prohibitionCount: 0, reason: getProjectCopy().text('/source_9ac399fe4610e23ed4f3c1fb') }, { kind: 'parse' })
  }
  const scenes = normalizeParsedScenes(
    parsed.scenes,
    ids => [...new Set(ids.filter(id => input.validCharacterIds.has(id)))],
  )
  if (scenes.length === 0) {
    return withWorkshopAdoptionFailureV1({ ok: false, sceneCount: 0, prohibitionCount: 0, reason: getProjectCopy().text('/source_33c766d3484037748ae1ca69') }, { kind: 'empty' })
  }
  const prohibitions = Array.isArray(parsed.prohibitions)
    ? [...new Set(parsed.prohibitions.map(item => String(item).trim()).filter(Boolean))].slice(0, 40)
    : []
  const emotionArc = VALID_EMOTION_ARCS.includes(parsed.emotionArc as EmotionArc)
    ? parsed.emotionArc as EmotionArc
    : undefined
  const patch: Partial<DetailedOutline> = {
    scenes,
    openingHook: parsed.openingHook?.trim() || '',
    endingCliffhanger: parsed.endingCliffhanger?.trim() || '',
    sceneLocation: parsed.sceneLocation?.trim() || '',
    emotionArc,
    appearingCharacterIds: Array.isArray(parsed.appearingCharacterIds)
      ? [...new Set(parsed.appearingCharacterIds.filter(id => input.validCharacterIds.has(id)))]
      : [],
    foreshadowIds: Array.isArray(parsed.foreshadowIds)
      ? [...new Set(parsed.foreshadowIds.filter(id => input.validForeshadowIds.has(id)))]
      : [],
    prohibitions,
    lastUsedSummary: input.chapterSummary,
  }
  const result = await Dexie.Promise.resolve(adopt({
    projectId: input.projectId,
    scope: input.scope,
    target: 'detailedOutlines',
    mode: 'add',
    data: { outlineNodeId: input.outlineNodeId, ...patch },
  }, writer && { transaction: writer.transaction, bindOutlineTransaction: true }))
  if (result.written.length === 0) {
    const reason = [
      ...result.typeErrors.map(item => getProjectCopy().text('/source_515e5d979bf9ea05f116963a', { p0: `${(item.field)}` })),
      ...result.fkErrors.map(item => getProjectCopy().text('/source_1802fcdd8a22720558258aae', { p0: `${(item.field)}` })),
      ...result.skipped.map(item => item.reason),
    ][0] ?? getProjectCopy().text('/source_93cbdded8e3817f33324049b')
    return withWorkshopAdoptionFailureV1({ ok: false, sceneCount: 0, prohibitionCount: 0, reason },
      result.typeErrors.length ? { kind: 'type', field: result.typeErrors[0].field }
        : result.fkErrors.length ? { kind: 'reference', field: result.fkErrors[0].field }
          : result.skipped.length ? { kind: 'diagnostic', diagnostic: reason } : { kind: 'no-write' })
  }
  if (writer) await Dexie.Promise.resolve(writer.record(result))
  return {
    ok: true,
    sceneCount: scenes.length,
    prohibitionCount: prohibitions.length,
  }
}
