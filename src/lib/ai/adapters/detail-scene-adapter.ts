import { getLang, type LangCode } from '../../../i18n'
import { detailGenerationTranslatorV1 } from '../../../i18n/detail-generation-source'
import type { DetailSceneInstructionsV1 } from '../../../i18n/detail-generation'
import type { ChatMessage, DetailedScene, ScenePace } from '../../types'
import { SCENE_PACES } from '../../types/detailed-outline'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'
import { nanoid } from '../../utils/id'
import { parseDetailedSceneTaskFieldsV1, type DetailedSceneTaskV1 } from '../../types/detailed-outline'

/** 细纲场景生成 */
export function buildDetailSceneGeneratePrompt(
  chapterTitle: string,
  chapterSummary: string,
  worldContext: string,
  characters: string,
  previousChapterEnding: string,
  userHint?: string,
  instructions?: DetailSceneInstructionsV1,
): ChatMessage[] {
  const locale = instructions?.locale ?? getLang()
  const tpl = instructions?.template ?? usePromptStore.getState().getActive('detail.scene', locale)
  const { messages } = renderPrompt(tpl, {
    chapterTitle,
    chapterSummary,
    worldContext: worldContext || '',
    characters: characters || '',
    previousChapterEnding: previousChapterEnding || '',
    userHint,
  }, { locale })
  return messages
}

/**
 * Phase D2: 完善细纲 — 生成章节级增强信息
 * 输入：章节大纲 + 前后章摘要 + 世界观 + 角色 + 伏笔
 * 输出：openingHook / endingCliffhanger / sceneLocation / emotionArc / 角色分配 / 伏笔关联
 */
export function buildEnhancedDetailPrompt(
  chapterTitle: string,
  chapterSummary: string,
  prevChapterSummary: string,
  nextChapterSummary: string,
  worldContext: string,
  characterList: string,
  foreshadowList: string,
  userHint?: string,
  instructions?: { locale: LangCode; messages?: DetailSceneInstructionsV1['messages'] },
): ChatMessage[] {
  const t = detailGenerationTranslatorV1(instructions?.locale ?? getLang(), instructions?.messages)
  const parts = [t('chapter', { title: chapterTitle }), t('chapterOutline', { text: chapterSummary || t('none') })]
  if (prevChapterSummary) parts.push(t('previousChapter', { text: prevChapterSummary }))
  if (nextChapterSummary) parts.push(t('nextChapter', { text: nextChapterSummary }))
  // The original Context Manifest owns all budgets and full source delivery.
  if (worldContext) parts.push(t('world', { text: worldContext }))
  if (characterList) parts.push(t('characters', { text: characterList }))
  if (foreshadowList) parts.push(t('foreshadows', { text: foreshadowList }))
  if (userHint?.trim()) parts.push(t('inputPolicy', { text: userHint.trim() }))
  return [
    { role: 'system', content: t('enhancedSystem') },
    { role: 'user', content: parts.join('\n\n') + '\n\n' + t('generateEnhanced') },
  ]
}

/** 解析增强细纲 AI 输出 */
export function parseEnhancedDetailResult(raw: string): {
  openingHook?: string
  endingCliffhanger?: string
  sceneLocation?: string
  emotionArc?: string
  appearingCharacterIds?: number[]
  foreshadowIds?: number[]
  prohibitions?: string[]
  scenes?: Array<DetailedSceneTaskV1 & {
    title: string
    summary: string
    location: string
    conflict: string
    pace: string
    characterIds: number[]
    estimatedWords: number
    notes?: string
  }>
} | null {
  const trimmed = raw.trim()
  let jsonStr = trimmed

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenceMatch) jsonStr = fenceMatch[1].trim()

  const objStart = jsonStr.indexOf('{')
  const objEnd = jsonStr.lastIndexOf('}')
  if (objStart === -1 || objEnd === -1) return null

  try {
    return JSON.parse(jsonStr.slice(objStart, objEnd + 1))
  } catch {
    return null
  }
}

export type EnhancedDetailResult = NonNullable<ReturnType<typeof parseEnhancedDetailResult>>


export function normalizeParsedScenes(
  scenes: EnhancedDetailResult['scenes'] | null | undefined,
  filterCharacterIds: (ids: number[]) => number[] = ids => ids,
  locale: LangCode = 'zh-CN',
): DetailedScene[] {
  if (!Array.isArray(scenes)) return []

  return scenes
    .filter(scene => scene && (scene.title || scene.summary || scene.location || scene.conflict))
    .map(scene => {
      const pace = SCENE_PACES.includes(scene.pace as ScenePace)
        ? scene.pace as ScenePace
        : 'medium'
      return {
        sceneId: nanoid(),
        title: scene.title?.trim() || detailGenerationTranslatorV1(locale)('unnamedScene'),
        summary: scene.summary?.trim() || '',
        characterIds: filterCharacterIds(Array.isArray(scene.characterIds) ? scene.characterIds : []),
        location: scene.location?.trim() || '',
        conflict: scene.conflict?.trim() || '',
        pace,
        estimatedWords: Number.isFinite(scene.estimatedWords) ? Math.max(0, Math.round(scene.estimatedWords)) : 0,
        notes: scene.notes ?? '',
        ...parseDetailedSceneTaskFieldsV1(scene as unknown as Record<string, unknown>),
      }
    })
}
