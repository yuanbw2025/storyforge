import { getLang, type LangCode } from '../../../i18n'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
/**
 * 故事进程年表提取适配器 — Phase 25.5.2-a
 * 从章节正文提取剧情大事。
 */
import type { ChatMessage } from '../../types'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'

export interface ExtractedStoryEvent {
  title: string
  storyTime: string
  importance: number
  description: string
}

export function buildStoryTimelinePrompt(chapterTitle: string, chapterText: string, locale: LangCode = getLang()): ChatMessage[] {
  const tpl = usePromptStore.getState().getActive('story-timeline.extract', locale)
  const { messages } = renderPrompt(tpl, { chapterTitle, chapterText }, { locale })
  return messages
}

export function readStoryTimelinePromptTemplateSnapshotV1(locale: LangCode = getLang()) {
  const template = usePromptStore.getState().getActive('story-timeline.extract', locale)
  return {
    moduleKey: template.moduleKey,
    systemPrompt: template.systemPrompt,
    userPromptTemplate: template.userPromptTemplate,
    variables: template.variables,
    modelOverride: template.modelOverride ?? null,
    examples: template.examples ?? null,
    parameters: template.parameters ?? null,
  }
}

/** Current closed extraction protocol used by every story-timeline entry point. */
export function parseStoryEvents(raw: string): ExtractedStoryEvent[] {
  let source = raw.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch {
    throw new SfProjectCopyError("/source_56e31a60c122b7fbd379c0f4", '故事年表提取输出不是有效 JSON。')
  }
  if (!Array.isArray(parsed)) throw new SfProjectCopyError("/source_4fe0478890edb2b412505e4a", '故事年表提取输出必须是 JSON 数组。')
  return parsed.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_d90f61da74254ffe4f0855e5", `故事年表候选 ${sfErrorP03} 不是对象。`, {p0: sfErrorP03}))(`${(index + 1)}`)
    }
    const row = value as Record<string, unknown>
    const keys = ['title', 'storyTime', 'importance', 'description'] as const
    if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key as typeof keys[number]))) {
      throw ((sfErrorP02) => new SfProjectCopyError("/source_a9a06841669a629c24b74fa8", `故事年表候选 ${sfErrorP02} 字段不在允许闭集。`, {p0: sfErrorP02}))(`${(index + 1)}`)
    }
    if (
      typeof row.title !== 'string' || !row.title.trim()
      || typeof row.storyTime !== 'string'
      || !Number.isInteger(row.importance) || (row.importance as number) < 1 || (row.importance as number) > 3
      || typeof row.description !== 'string'
    ) throw ((sfErrorP0) => new SfProjectCopyError("/source_cfe6d06ca920abca0c9227a2", `故事年表候选 ${sfErrorP0} 字段类型或重要度无效。`, {p0: sfErrorP0}))(`${(index + 1)}`)
    return {
      title: row.title.trim(),
      storyTime: row.storyTime.trim(),
      importance: row.importance as number,
      description: row.description.trim(),
    }
  })
}
