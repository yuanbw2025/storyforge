import type { LangCode } from '../../i18n/catalog'
import { resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { prepareOutlineRequestLocaleV1 } from '../../i18n/outline-request'
import { OUTLINE_REQUEST_CATALOGS, OutlineRequestChangedErrorV1, type OutlineRequestMessagesV1 } from '../../i18n/outline-request-source'
import { translateProseGeneration } from '../../i18n/prose-generation'
import { registeredContextTranslator } from '../../i18n/registered-context'
import { captureWorkGenrePresentationV1, type WorkGenrePresentationV1 } from '../../i18n/work-intent'
import { usePromptStore } from '../../stores/prompt'
import { hashCanonicalValue } from '../agent/run/hash'
import type { AgentRunPromptExecutionBindingV1 } from '../types/agent-run'
import type { PromptTemplate } from '../types'
import type { PromptExecutionOptionsV1 } from '../agent/prompt-execution'

export type OutlineRequestModuleV1 = 'outline.volume' | 'outline.chapter'
export interface OutlineRequestInstructionsV1 {
  locale: LangCode
  template: PromptTemplate
  messages: OutlineRequestMessagesV1
  languageConstraint: string
  writtenProgressPrefix: string
  genrePresentation?: WorkGenrePresentationV1
  binding: AgentRunPromptExecutionBindingV1
  /** Only admitted, verified durable module snapshots use this channel. */
  frozenExecution?: PromptExecutionOptionsV1
}

export async function outlineRequestInstructionsFromFrozenV1(options: PromptExecutionOptionsV1, resources?: {
  fixed: OutlineRequestMessagesV1; languageConstraint: string; progressHeading: string; genrePresentation?: WorkGenrePresentationV1
}): Promise<OutlineRequestInstructionsV1> {
  const { parsePromptExecutionOptionsV1, verifyPromptExecutionOptionsV1, resolvePromptExecutionInstructionLocaleV1 } = await import('../agent/prompt-execution')
  const frozen = parsePromptExecutionOptionsV1(options)
  if (frozen.moduleKey !== 'outline.volume' && frozen.moduleKey !== 'outline.chapter') throw new OutlineRequestChangedErrorV1()
  await verifyPromptExecutionOptionsV1(frozen)
  const locale = resolvePromptExecutionInstructionLocaleV1(frozen)
  await prepareOutlineRequestLocaleV1(locale)
  return { locale, template: structuredClone(frozen.template) as PromptTemplate,
    messages: Object.freeze({ ...(resources?.fixed ?? OUTLINE_REQUEST_CATALOGS[locale]) }),
    languageConstraint: resources?.languageConstraint ?? translateProseGeneration(locale, 'languageOutputConstraint'),
    writtenProgressPrefix: (resources?.progressHeading ?? registeredContextTranslator(locale)('progressHeading', { title: '__OUTLINE_TITLE__' })).split('__OUTLINE_TITLE__')[0],
    genrePresentation: structuredClone(resources?.genrePresentation ?? captureWorkGenrePresentationV1(locale)),
    frozenExecution: frozen,
    binding: { version: 1, moduleKey: frozen.moduleKey, templateId: frozen.template.id, templateName: frozen.template.name,
      templateScope: frozen.template.scope, templateUpdatedAt: frozen.template.updatedAt, templateHash: frozen.templateHash,
      parameterValuesHash: frozen.parameterValuesHash, overridesHash: frozen.overridesHash },
  }
}

/** Capture the chosen source template before the first asynchronous resource load. */
export async function captureOutlineRequestInstructionsV1(moduleKey: OutlineRequestModuleV1, locale: LangCode): Promise<OutlineRequestInstructionsV1> {
  const original = structuredClone(usePromptStore.getState().getActive(moduleKey, 'zh-CN'))
  await prepareOutlineRequestLocaleV1(locale)
  const template = structuredClone(resolveBuiltinPrompt(original, locale))
  const messages = Object.freeze({ ...OUTLINE_REQUEST_CATALOGS[locale] })
  const languageConstraint = translateProseGeneration(locale, 'sourceIntegrityConstraint')
  const writtenProgressPrefix = registeredContextTranslator(locale)('progressHeading', { title: '__OUTLINE_TITLE__' }).split('__OUTLINE_TITLE__')[0]
  const genrePresentation = captureWorkGenrePresentationV1(locale)
  const persisted = template.id != null && template.id > 0
  const content = persisted ? template : { ...template, createdAt: 0, updatedAt: 0 }
  return { locale, template, messages, languageConstraint, writtenProgressPrefix, genrePresentation, binding: {
    version: 1, moduleKey, templateId: persisted ? template.id! : null, templateName: template.name,
    templateScope: template.scope, templateUpdatedAt: persisted ? template.updatedAt : 0,
    templateHash: await hashCanonicalValue(content), parameterValuesHash: await hashCanonicalValue({}),
    overridesHash: await hashCanonicalValue({ messages, languageConstraint, writtenProgressPrefix, genrePresentation }),
  } }
}

export async function assertOutlineRequestInstructionsCurrentV1(instructions: OutlineRequestInstructionsV1): Promise<void> {
  const moduleKey = instructions.binding.moduleKey
  if (moduleKey !== 'outline.volume' && moduleKey !== 'outline.chapter') throw new OutlineRequestChangedErrorV1()
  if (instructions.frozenExecution) {
    const [{ verifyPromptExecutionOptionsV1 }, { captureOutlineCopilotInstructionVersionV1 }] = await Promise.all([
      import('../agent/prompt-execution'), import('../../i18n/outline-copilot'),
    ])
    await verifyPromptExecutionOptionsV1(instructions.frozenExecution)
    if (await captureOutlineCopilotInstructionVersionV1(moduleKey, instructions.locale) !== instructions.frozenExecution.instructionResourceVersion) throw new OutlineRequestChangedErrorV1()
    return
  }
  const current = await captureOutlineRequestInstructionsV1(moduleKey, instructions.locale)
  if (await hashCanonicalValue(current.binding) !== await hashCanonicalValue(instructions.binding)) throw new OutlineRequestChangedErrorV1()
}
