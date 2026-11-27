import zhCN from './domains/prose-generation/zh-CN.json'
import en from './domains/prose-generation/en.json'
import fr from './domains/prose-generation/fr.json'
import de from './domains/prose-generation/de.json'
import it from './domains/prose-generation/it.json'
import es from './domains/prose-generation/es.json'

/** Loaded through the language preparation boundary, outside shared AI code. */
export const PROSE_GENERATION_CATALOGS = { 'zh-CN': zhCN, en, fr, de, it, es }
