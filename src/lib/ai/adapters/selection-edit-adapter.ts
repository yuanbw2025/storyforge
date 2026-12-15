import type { ChatMessage } from '../../types'
import type { PromptModuleKey, PromptTemplate } from '../../types/prompt'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'
import { getLang, translate, type LangCode } from '../../../i18n'

export const SELECTION_EDIT_ACTIONS = ['polish', 'expand', 'condense', 'rewrite', 'check', 'deai', 'deai-full'] as const
export type SelectionEditActionV1 = typeof SELECTION_EDIT_ACTIONS[number]

export function isSelectionEditActionV1(value: unknown): value is SelectionEditActionV1 {
  return typeof value === 'string' && SELECTION_EDIT_ACTIONS.includes(value as SelectionEditActionV1)
}

export function selectionPromptModuleKeyV1(action: SelectionEditActionV1): PromptModuleKey {
  if (action === 'polish') return 'chapter.polish'
  if (action === 'expand') return 'chapter.expand'
  if (action === 'condense') return 'chapter.condense'
  if (action === 'rewrite') return 'chapter.rewrite'
  if (action === 'deai' || action === 'deai-full') return 'chapter.de-ai'
  return 'chapter.check'
}

/** Render one captured template. Original checkpoints used Chinese fixed wrappers even with a translated body. */
export function renderSelectionEditPromptV1(action: SelectionEditActionV1, text: string, template: PromptTemplate, locale: LangCode, instruction?: string): ChatMessage[] {
  const context = { text, ...(action === 'polish' ? { instruction: instruction || translate(locale, 'selectionEdit.polishInstruction') } : {}), ...(action === 'expand' ? { userHint: instruction } : {}) }
  return renderPrompt(template, context, { locale }).messages
}

/** Builds every local-selection prompt through the configurable Prompt Engine. */
export function buildSelectionEditPromptV1(action: SelectionEditActionV1, text: string, locale: LangCode = getLang(), instruction?: string): ChatMessage[] {
  const template = usePromptStore.getState().getActive(selectionPromptModuleKeyV1(action), locale)
  return renderSelectionEditPromptV1(action, text, template, locale, instruction)
}
