import type { PromptVariableContext } from '../types'
import type { LangCode } from '../../i18n/catalog'
import { MessageContractError } from '../../i18n/core'
import zhCN from '../../i18n/preview/zh-CN.json'
import en from '../../i18n/preview/en.json'
import fr from '../../i18n/preview/fr.json'
import de from '../../i18n/preview/de.json'
import it from '../../i18n/preview/it.json'
import es from '../../i18n/preview/es.json'

const catalogs = { 'zh-CN': zhCN, en, fr, de, it, es } satisfies Record<LangCode, typeof zhCN>

/** Legacy source alias. New previews always provide the selected language. */
export const PREVIEW_VARS: PromptVariableContext = zhCN

/** Example material is system content, never an author's project or draft. */
export function getPromptPreviewVars(locale: LangCode): PromptVariableContext {
  const sample = catalogs[locale]
  if (!sample) throw new MessageContractError('I18N_MISSING_RESOURCE', String(locale), 'promptPreview')
  return { ...sample }
}
