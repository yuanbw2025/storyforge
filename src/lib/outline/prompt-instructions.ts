import type { LangCode } from '../../i18n/catalog'
import { resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { prepareOutlineRequestLocaleV1 } from '../../i18n/outline-request'
import { OUTLINE_REQUEST_CATALOGS, OutlineRequestChangedErrorV1, type OutlineRequestMessagesV1 } from '../../i18n/outline-request-source'
import { translateProseGeneration } from '../../i18n/prose-generation'
import { registeredContextTranslator } from '../../i18n/registered-context'
import { usePromptStore } from '../../stores/prompt'
import { hashCanonicalValue } from '../agent/run/hash'
import type { AgentRunPromptExecutionBindingV1 } from '../types/agent-run'
import type { PromptTemplate } from '../types'

export type OutlineRequestModuleV1 = 'outline.volume' | 'outline.chapter'
export interface OutlineRequestInstructionsV1 {
  locale: LangCode
  template: PromptTemplate
  messages: OutlineRequestMessagesV1
  languageConstraint: string
  writtenProgressPrefix: string
  binding: AgentRunPromptExecutionBindingV1
}

/** Capture the chosen source template before the first asynchronous resource load. */
export async function captureOutlineRequestInstructionsV1(moduleKey: OutlineRequestModuleV1, locale: LangCode): Promise<OutlineRequestInstructionsV1> {
  const original = structuredClone(usePromptStore.getState().getActive(moduleKey, 'zh-CN'))
  await prepareOutlineRequestLocaleV1(locale)
  const template = structuredClone(resolveBuiltinPrompt(original, locale))
  const messages = Object.freeze({ ...OUTLINE_REQUEST_CATALOGS[locale] })
  const languageConstraint = translateProseGeneration(locale, 'languageOutputConstraint')
  const writtenProgressPrefix = registeredContextTranslator(locale)('progressHeading', { title: '__OUTLINE_TITLE__' }).split('__OUTLINE_TITLE__')[0]
  const persisted = template.id != null && template.id > 0
  const content = persisted ? template : { ...template, createdAt: 0, updatedAt: 0 }
  return { locale, template, messages, languageConstraint, writtenProgressPrefix, binding: {
    version: 1, moduleKey, templateId: persisted ? template.id! : null, templateName: template.name,
    templateScope: template.scope, templateUpdatedAt: persisted ? template.updatedAt : 0,
    templateHash: await hashCanonicalValue(content), parameterValuesHash: await hashCanonicalValue({}),
    overridesHash: await hashCanonicalValue({ messages, languageConstraint, writtenProgressPrefix }),
  } }
}

export async function assertOutlineRequestInstructionsCurrentV1(instructions: OutlineRequestInstructionsV1): Promise<void> {
  const moduleKey = instructions.binding.moduleKey
  if (moduleKey !== 'outline.volume' && moduleKey !== 'outline.chapter') throw new OutlineRequestChangedErrorV1()
  const current = await captureOutlineRequestInstructionsV1(moduleKey, instructions.locale)
  if (await hashCanonicalValue(current.binding) !== await hashCanonicalValue(instructions.binding)) throw new OutlineRequestChangedErrorV1()
}
