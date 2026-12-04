import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AIConfig } from '../types'
import type { ChatRequestOptions } from '../ai/client'
import { supportsVerifiedJsonObjectResponseForModelV1 } from '../ai/provider-capabilities'
import { resolveStorylineModelEvidenceV1, storylineEvidenceAnchorsV1 } from '../storyline/evidence-anchors'

export const CHAPTER_ORGANIZATION_MODEL_PROMPT_VERSION_V4 = 'chapter-organization-v4' as const
export const CHAPTER_ORGANIZATION_MODEL_ARRAYS_V1 = ['stateDiffs', 'facts', 'inventoryEvents', 'storyEvents', 'relations', 'foreshadowUpdates'] as const

export function chapterOrganizationRequestOptionsV1(config: Pick<AIConfig, 'provider' | 'model'>): ChatRequestOptions {
  return {
    ...(supportsVerifiedJsonObjectResponseForModelV1(config) ? { responseFormat: 'json_object' as const } : {}),
    ...(config.provider === 'agnes' && config.model === 'agnes-2.5-flash' ? { thinkingMode: 'disabled' as const } : {}),
  }
}

/** Decode references from this exact frozen plain text. Legacy literal rows
 * still face the same downstream literal and target checks; no quote repair. */
export function resolveChapterOrganizationModelEvidenceV1(root: Record<string, unknown>, chapterText: string): Record<string, unknown> {
  const allowed = new Set<string>([...CHAPTER_ORGANIZATION_MODEL_ARRAYS_V1, 'storyline'])
  if (Object.keys(root).some(key => !allowed.has(key))) throw new SfProjectCopyError("/source_74a9be2ba63f6660c709481c", '整理本章含未登记的顶层字段。')
  const anchors = new Map(storylineEvidenceAnchorsV1(chapterText).map(row => [row.anchorId, row.quote]))
  const entries = CHAPTER_ORGANIZATION_MODEL_ARRAYS_V1.map(key => {
    const rows = root[key]
    if (!Array.isArray(rows)) throw ((sfErrorP02) => new SfProjectCopyError("/source_675dfa3eb79725c3ff053852", `整理本章 ${sfErrorP02} 必须是数组。`, {p0: sfErrorP02}))(`${(key)}`)
    return [key, rows.map(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP0) => new SfProjectCopyError("/source_6001630e5fd6a3da3ce83985", `整理本章 ${sfErrorP0} 的每条候选必须是对象。`, {p0: sfErrorP0}))(`${(key)}`)
      const row = value as Record<string, unknown>
      if (!Object.prototype.hasOwnProperty.call(row, 'anchorId')) return row
      if (Object.prototype.hasOwnProperty.call(row, 'quote') || Object.prototype.hasOwnProperty.call(row, 'sourceQuote')) throw new SfProjectCopyError("/source_8f30fc25555c6ca01e786cb3", '原文定位编号与手写引文不能同时提供。')
      if (typeof row.anchorId !== 'string' || !anchors.has(row.anchorId)) throw new SfProjectCopyError("/source_e83eaf035b9725b9fbc1d37c", '原文定位编号不属于本次冻结的章节。')
      const { anchorId, ...fields } = row
      return { ...fields, [key === 'facts' ? 'quote' : 'sourceQuote']: anchors.get(anchorId) }
    })]
  })
  // Older complete six-domain responses have no storyline key. They remain
  // readable, while any provided seventh category must be complete and valid.
  const storyline = root.storyline === undefined ? { progress: [], crossings: [], newArcs: [] } : root.storyline
  if (!storyline || typeof storyline !== 'object' || Array.isArray(storyline)
    || Object.keys(storyline).some(key => !['progress', 'crossings', 'newArcs'].includes(key))) throw new SfProjectCopyError("/source_a975684dbc65383ac9e7f56e", '整理本章故事线分类必须是闭集对象。')
  return { ...Object.fromEntries(entries), storyline: resolveStorylineModelEvidenceV1(storyline as Record<string, unknown>, chapterText) }
}
