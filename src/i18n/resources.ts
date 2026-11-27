import zhCN from './locales/zh-CN.json'
import en from './locales/en.json'
import fr from './locales/fr.json'
import de from './locales/de.json'
import it from './locales/it.json'
import es from './locales/es.json'
import type { LangCode } from './catalog'
import type { MessageCatalog } from './types'

/** The small core includes startup/error text; product prompts load separately. */
export const CORE_CATALOGS = {
  'zh-CN': zhCN, en, fr, de, it, es,
} satisfies Record<LangCode, MessageCatalog>
