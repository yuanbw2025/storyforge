import { getLang, type LangCode } from '../../../i18n'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
/**
 * 情感节拍卡 AI 适配器
 * 根据章节大纲 + 上下文生成情感节拍规划
 */
import type { ChatMessage } from '../../types'

/** HARNESS-61: prompt 只消费 Context Gateway 已装配和裁剪的文本。 */
export function buildEmotionBeatPromptFromContext(contextText: string, locale: LangCode = getLang()): ChatMessage[] {
  const copy = getProjectCopy(locale)
  return [
    { role: 'system', content: copy.text('/source_06edd782eb0c127e56b72868') },
    { role: 'user', content: copy.text('/source_00eb882eb30153bbb69579ee', { p0: contextText }) },
  ]
}
