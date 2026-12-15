import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import { LocalizedDomainError } from './domain-error'
import type { OutlineWorkshopStage } from '../lib/outline/workshop'
import zh from './domains/outline-workshop-ui/zh-CN.json'
import en from './domains/outline-workshop-ui/en.json'
import fr from './domains/outline-workshop-ui/fr.json'
import de from './domains/outline-workshop-ui/de.json'
import it from './domains/outline-workshop-ui/it.json'
import es from './domains/outline-workshop-ui/es.json'

export const OUTLINE_WORKSHOP_UI_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type WorkshopUiKeyV1 = keyof typeof zh
export const workshopUiTranslatorV1 = (locale: LangCode) => (key: WorkshopUiKeyV1, params?: MessageParams): string =>
  resolveCatalogMessage(OUTLINE_WORKSHOP_UI_CATALOGS, locale, key, params)
export type WorkshopUiErrorKeyV1 = Extract<WorkshopUiKeyV1, `error${string}` | `adopt${string}`>

function errorParams(locale: LangCode, key: WorkshopUiErrorKeyV1, params?: MessageParams): MessageParams | undefined {
  return key === 'errorPrerequisite' ? { ...params, stage: workshopUiTranslatorV1(locale)(`stage_${params?.stage as OutlineWorkshopStage}`) } : params
}
/** Nonpersistent identity; legacy Error.message/name/JSON stay unchanged. */
export class WorkshopUiErrorV1 extends LocalizedDomainError {
  declare readonly key: WorkshopUiErrorKeyV1
  declare readonly params: MessageParams | undefined
  constructor(key: WorkshopUiErrorKeyV1, params?: MessageParams, diagnostic?: unknown) {
    const captured = params ? Object.freeze({ ...params }) : undefined
    super(workshopUiTranslatorV1('zh-CN')(key, errorParams('zh-CN', key, captured)), diagnostic)
    Object.defineProperties(this, { key: { value: key }, params: { value: captured } })
  }
  formatNative(locale: LangCode): string { return workshopUiTranslatorV1(locale)(this.key, errorParams(locale, this.key, this.params)) }
}
