import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { getLang } from './index'
import { resolveCatalogMessage } from './core'
import { createMessageDomainLocaleService } from './message-domain'
import { LocalizedDomainError } from './domain-error'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from './author-save'
import { prepareProseGenerationLocale, translateProseGeneration } from './prose-generation'
import { prepareRegisteredContextLocale } from './registered-context'
import { parsePowerInstructionLanguageV1, type PowerInstructionLanguageV1 } from '../lib/cultivation/power-instruction-language'
import type { PowerAuthoringTargetV1 } from '../lib/cultivation/power-authoring-contract'
import manifest from './catalog-source-hashes.json'
import zh from './domains/power-authoring/zh-CN.json'
import en from './domains/power-authoring/en.json'
import fr from './domains/power-authoring/fr.json'
import de from './domains/power-authoring/de.json'
import it from './domains/power-authoring/it.json'
import es from './domains/power-authoring/es.json'

export const POWER_AUTHORING_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type PowerMessageKey = keyof typeof zh
const DOMAIN = 'domain:power-authoring'
const service = createMessageDomainLocaleService(DOMAIN, zh, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => POWER_AUTHORING_CATALOGS)
export const powerTranslator = (locale: LangCode) => (key: PowerMessageKey, params?: MessageParams) => resolveCatalogMessage(POWER_AUTHORING_CATALOGS, locale, key, params)
export const powerMessage = (key: PowerMessageKey, params?: MessageParams) => () => powerTranslator(getLang())(key, params)
export async function preparePowerAuthoringLocale(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareProseGenerationLocale(locale), prepareRegisteredContextLocale(locale)])
}
export class PowerMessageErrorV1 extends LocalizedDomainError {
  constructor(readonly key: PowerMessageKey, readonly params?: MessageParams) { super(powerTranslator('zh-CN')(key, params)) }
  formatNative(locale: LangCode): string { return powerTranslator(locale)(this.key, this.params) }
}
export function powerFailureText(locale: LangCode, cause: unknown, fallback: PowerMessageKey = 'errorAction'): string {
  return isKnownAuthorSaveFailure(cause) ? authorSaveFailureText(locale, cause) : powerTranslator(locale)(fallback)
}
export function powerTargetLabel(locale: LangCode, target: PowerAuthoringTargetV1): string {
  const t = powerTranslator(locale)
  if (target.table === 'cultivationSystems' && target.field === 'stages') return t(target.stageId ? {
    name: 'label_stageName', features: 'label_features', breakthrough: 'label_breakthrough', parentStageIds: 'label_parents', tier: 'label_tier', branchLabel: 'label_branch',
  }[target.stageField] as PowerMessageKey : 'label_plan')
  return t(({ name: target.table === 'cultivationSystems' ? 'label_pathName' : 'label_systemName',
    description: target.table === 'cultivationSystems' ? 'label_pathPrinciple' : 'label_description',
    rules: 'label_rules', levels: 'label_levels', powerHierarchy: 'label_overview' } as Record<string, PowerMessageKey>)[target.field])
}
export function powerGeneratedLabel(locale: LangCode, target: PowerAuthoringTargetV1): string {
  const label = powerTargetLabel(locale, target)
  return target.table === 'powerSystems' ? powerTranslator(locale)('ruleLabel', { label, id: String(target.recordId) }) : label
}
export function powerCandidateDisplayLabel(locale: LangCode, saved: string, target: PowerAuthoringTargetV1): string {
  return Object.keys(POWER_AUTHORING_CATALOGS).some(code => powerGeneratedLabel(code as LangCode, target) === saved)
    ? powerGeneratedLabel(locale, target) : saved
}
export async function capturePowerInstructionLanguageV1(locale: LangCode): Promise<PowerInstructionLanguageV1> {
  await preparePowerAuthoringLocale(locale)
  const { hashCanonicalValue } = await import('../lib/agent/run/hash')
  return { version: 1, locale, resourceVersion: await hashCanonicalValue({
    format: 'power-authoring-instructions-v1',
    messages: Object.fromEntries(Object.entries(POWER_AUTHORING_CATALOGS[locale]).filter(([key]) => /^(?:generation_|label_)/.test(key))),
    languageConstraint: translateProseGeneration(locale, 'sourceIntegrityConstraint'),
  }) }
}
export async function assertCurrentPowerInstructionLanguageV1(value: PowerInstructionLanguageV1): Promise<void> {
  const original = parsePowerInstructionLanguageV1(value)
  if ((await capturePowerInstructionLanguageV1(original.locale)).resourceVersion !== original.resourceVersion) throw new PowerMessageErrorV1('errorInstructionChanged')
}
