import type { LangCode } from './catalog'
import { displayTranslation, resolveCatalogMessage } from './core'
import { BUILTIN_CATEGORIES, type CodexCategory, type CodexFieldDef } from '../lib/types/codex'
import zh from './domains/codex-fields/zh-CN.json'
import en from './domains/codex-fields/en.json'
import fr from './domains/codex-fields/fr.json'
import de from './domains/codex-fields/de.json'
import it from './domains/codex-fields/it.json'
import es from './domains/codex-fields/es.json'

export const CODEX_FIELD_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
type FieldMessageKey = keyof typeof zh

/** Presentation only. Schema keys, option values and author edits remain canonical.
 * Each unchanged property is witnessed independently so an added custom field or
 * option does not suppress translation of the remaining built-in properties. */
export function codexFieldPresentation(
  locale: LangCode,
  category: Pick<CodexCategory, 'builtInKey'>,
  definition: CodexFieldDef,
) {
  const seed = BUILTIN_CATEGORIES.find(seed => seed.builtInKey === category.builtInKey)
  const original = seed?.fields.find(field => field.key === definition.key)
  const base = `field_${seed?.builtInKey}_${definition.key}`
  const translate = (suffix: string) => displayTranslation(locale,
    () => resolveCatalogMessage(CODEX_FIELD_CATALOGS, locale, (base + '_' + suffix) as FieldMessageKey),
    { strict: import.meta.env.DEV })
  return {
    label: original && definition.label === original.label ? translate('label') : definition.label,
    placeholder: original?.placeholder !== undefined && definition.placeholder === original.placeholder
      ? translate('placeholder') : definition.placeholder,
    optionLabel(value: string): string {
      const index = original?.options?.indexOf(value) ?? -1
      return definition.type === 'select' && original?.type === 'select' && index >= 0
        ? translate(`option_${index}`) : value
    },
  }
}
