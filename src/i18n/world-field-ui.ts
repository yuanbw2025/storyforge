import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { createMessageDomainLocaleService } from './message-domain'
import { displayTranslation, resolveCatalogMessage } from './core'
import { WORLD_FIELD_UI_CATALOGS } from './world-field-ui-catalogs'
import source from './domains/world-field-ui/zh-CN.json'
import manifest from './catalog-source-hashes.json'
import reasonWitnesses from './world-field-reason-witnesses.json'

export type WorldFieldUiKey = keyof typeof source
const DOMAIN = 'domain:world-field-ui'
const service = createMessageDomainLocaleService(DOMAIN, source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => WORLD_FIELD_UI_CATALOGS)
export const prepareWorldFieldUiLocale = service.prepare
/** UI labels are synchronously available after a saved-language cold start.
 * The shared prepare boundary still validates versions before a language switch.
 * Display failures use the same native emergency contract as the other UI domains. */
export function worldFieldUiTranslator(locale: LangCode) {
  return (key: WorldFieldUiKey, params?: MessageParams) => displayTranslation(locale,
    () => resolveCatalogMessage(WORLD_FIELD_UI_CATALOGS, locale, key, params), {strict:import.meta.env.DEV})
}

/** Display projection only. Exact registered producer phrases can be translated;
 * arbitrary author/backend text stays available as its original diagnostic.
 * This match never changes a disposition, saved byte, hash or permission. */
export function worldFieldSavedExplanationV1(locale: LangCode, payload: { skillId?: string; worldviewFieldV2?: {reason:string} }): string | null {
  if (payload.skillId !== 'world-origin.worldview-field.v2' || !payload.worldviewFieldV2) return null
  const t = worldFieldUiTranslator(locale), raw = payload.worldviewFieldV2.reason
  if (typeof raw !== 'string') return null
  const exact = (value: string) => {
    const row = reasonWitnesses.rows.find(row => row.values.includes(value))
    return row ? t(row.key as WorldFieldUiKey) : null
  }
  const direct = exact(raw)
  if (direct !== null) return direct
  for (const wrapper of reasonWitnesses.preserved) {
    const parts = wrapper.split('{reason}')
    if (parts.length !== 2 || !raw.startsWith(parts[0]) || !raw.endsWith(parts[1])) continue
    const value = exact(raw.slice(parts[0].length, parts[1].length ? -parts[1].length : undefined))
    if (value !== null) return t('savedReason_preserved', {reason:value})
  }
  return null
}
