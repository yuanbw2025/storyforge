import type { LangCode } from '../../i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { prepareOutlineRulesGenerationLocale, captureOutlineRulesInstructionVersionV1, assertCurrentOutlineRulesInstructionVersionV1, type OutlineRulesPromptModuleV1 } from '../../i18n/outline-rules-generation'
import { usePromptStore } from '../../stores/prompt'
import type { ChatMessage, PromptTemplate } from '../types'
import type { PromptVariableContext } from '../types/prompt'
import { appendLanguageOutputConstraint } from '../ai/adapters/prompt-guards'
import { hashCanonicalValue } from './run/hash'
import { parsePromptExecutionOptionsV1, resolvePromptExecutionInstructionLocaleV1, freezePromptExecutionOptionsV1, renderFrozenPromptExecutionV1, type PromptExecutionOptionsV1, type PromptExecutionEvidenceV1 } from './prompt-execution'

export interface OutlineRulesPromptRuntimeV1 {
  instructionLocale?: LangCode
  instructionResourceVersion?: string
  frozenPromptMessages?: ChatMessage[]
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  generationOverrides?: { temperature?: number; maxTokens?: number }
}
export interface CapturedOutlineRulesPromptV1 {
  moduleKey: OutlineRulesPromptModuleV1
  locale: LangCode
  usesFrozenTemplate: boolean
  suppliedPrompt?: PromptExecutionOptionsV1
  templateSnapshot?: PromptTemplate
}
/** Capture the chosen body and language before the first resource/DB await.
 * An omitted legacy channel retains the original Chinese request contract. */
export function captureOutlineRulesPromptV1(moduleKey: OutlineRulesPromptModuleV1,
  input: { locale?: LangCode; promptExecution?: PromptExecutionOptionsV1 },
): CapturedOutlineRulesPromptV1 {
  const suppliedPrompt = input.promptExecution ? parsePromptExecutionOptionsV1(input.promptExecution, moduleKey) : undefined
  const locale = resolvePromptExecutionInstructionLocaleV1(suppliedPrompt, input.locale)
  const usesFrozenTemplate = Boolean(suppliedPrompt) || input.locale !== undefined
  const templateSnapshot = !suppliedPrompt && usesFrozenTemplate && usePromptStore.getState().loaded
    ? structuredClone(usePromptStore.getState().getActive(moduleKey, 'zh-CN')) : undefined
  return { moduleKey, locale, usesFrozenTemplate, suppliedPrompt, templateSnapshot }
}
export async function prepareCapturedOutlineRulesPromptV1(captured: CapturedOutlineRulesPromptV1): Promise<void> {
  await Promise.all([prepareOutlineRulesGenerationLocale(captured.locale), prepareBuiltinPromptLocale(captured.locale)])
  if (captured.suppliedPrompt) await assertCurrentOutlineRulesInstructionVersionV1(captured.moduleKey, captured.locale, captured.suppliedPrompt.instructionResourceVersion!)
}
export async function freezeOutlineRulesPromptV1(captured: CapturedOutlineRulesPromptV1, input: {
  context: PromptVariableContext
  hardSystem: string
  authorInstruction: string
  additionalUserMessages?: string[]
  generationOverrides?: { temperature?: number; maxTokens?: number }
  defaultTemperature: number
}): Promise<OutlineRulesPromptRuntimeV1> {
  if (!captured.usesFrozenTemplate) return {}
  const { locale, moduleKey } = captured
  if (!captured.suppliedPrompt && !usePromptStore.getState().loaded) await usePromptStore.getState().init()
  const instructionResourceVersion = captured.suppliedPrompt?.instructionResourceVersion
    ?? await captureOutlineRulesInstructionVersionV1(moduleKey, locale)
  await assertCurrentOutlineRulesInstructionVersionV1(moduleKey, locale, instructionResourceVersion)
  const options = captured.suppliedPrompt ?? await freezePromptExecutionOptionsV1({
    request: { version: 1, moduleKey }, instructionLocale: locale, instructionResourceVersion,
    template: resolveBuiltinPrompt(captured.templateSnapshot ?? usePromptStore.getState().getActive(moduleKey, 'zh-CN'), locale),
  })
  const rendered = await renderFrozenPromptExecutionV1({ ...input, locale, options })
  const messages = appendLanguageOutputConstraint(rendered.messages, locale)
  const generationOverrides = { temperature: input.defaultTemperature, ...rendered.generationOverrides, ...input.generationOverrides }
  return {
    ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }),
    instructionResourceVersion, frozenPromptMessages: messages, generationOverrides,
    promptExecutionEvidence: { ...rendered.evidence, renderedPromptHash: await hashCanonicalValue(messages),
      effectiveTemperature: generationOverrides.temperature ?? null, effectiveMaxTokens: generationOverrides.maxTokens ?? null },
  }
}
export function outlineRulesDispatchGuardV1(moduleKey: OutlineRulesPromptModuleV1, input: OutlineRulesPromptRuntimeV1) {
  return input.instructionResourceVersion ? () => assertCurrentOutlineRulesInstructionVersionV1(moduleKey, input.instructionLocale ?? 'zh-CN', input.instructionResourceVersion!) : undefined
}
