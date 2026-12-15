import type { LangCode } from '../../../i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../../i18n/builtin-prompts'
import { prepareChapterMemoryLocaleV1 } from '../../../i18n/chapter-memory'
import { CHAPTER_MEMORY_CATALOGS, ChapterMemoryInstructionChangedErrorV1, type ChapterMemoryMessagesV1 } from '../../../i18n/chapter-memory-source'
import { usePromptStore } from '../../../stores/prompt'
import { hashCanonicalValue } from '../../agent/run/hash'
import type { AgentRunPromptExecutionBindingV1 } from '../../types/agent-run'
import type { PromptTemplate } from '../../types'

export interface ChapterMemoryInstructionsV1 {
  locale: LangCode
  template: PromptTemplate
  messages: ChapterMemoryMessagesV1
  binding: AgentRunPromptExecutionBindingV1
}
/** Freeze the selected original row before loading any language resource. */
export async function captureChapterMemoryInstructionsV1(locale: LangCode): Promise<ChapterMemoryInstructionsV1> {
  const original = structuredClone(usePromptStore.getState().getActive('chapter.memory', 'zh-CN'))
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareChapterMemoryLocaleV1(locale)])
  const template = structuredClone(resolveBuiltinPrompt(original, locale))
  const messages = Object.freeze({ ...CHAPTER_MEMORY_CATALOGS[locale] })
  const persisted = template.id != null && template.id > 0
  // Fallback seeds receive fresh display timestamps from getActive(). Those
  // timestamps are not an authored template revision.
  const content = persisted ? template : { ...template, createdAt: 0, updatedAt: 0 }
  return { locale, template, messages, binding: {
    version: 1, moduleKey: 'chapter.memory', templateId: persisted ? template.id! : null,
    templateName: template.name, templateScope: template.scope, templateUpdatedAt: persisted ? template.updatedAt : 0,
    templateHash: await hashCanonicalValue(content), parameterValuesHash: await hashCanonicalValue({}), overridesHash: await hashCanonicalValue(messages),
  } }
}
export async function assertChapterMemoryInstructionsCurrentV1(instructions: ChapterMemoryInstructionsV1): Promise<void> {
  const current = await captureChapterMemoryInstructionsV1(instructions.locale)
  if (await hashCanonicalValue(current.binding) !== await hashCanonicalValue(instructions.binding)) throw new ChapterMemoryInstructionChangedErrorV1()
}
