import { SUPPORTED_LOCALES, type LangCode } from './catalog'
import { resolveCatalogMessage, validateMessageCatalogs, MessageContractError } from './core'
import { validateCatalogSourceHashes } from './catalog-source-contract.mjs'
import type { MessageParams } from './types'
import type { WorldGenerationKey } from './world-generation-source'
import sourceManifest from './catalog-source-hashes.json'
import zh from './domains/world-generation/zh-CN.json'
import en from './domains/world-generation/en.json'
import fr from './domains/world-generation/fr.json'
import de from './domains/world-generation/de.json'
import it from './domains/world-generation/it.json'
import es from './domains/world-generation/es.json'

const DOMAIN = 'domain:world-generation'
export const WORLD_GENERATION_SOURCE_HASH = sourceManifest.catalogs[DOMAIN].sourceHash
export const WORLD_GENERATION_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
let validated = false
/** Explicit, transient language only; no DB, preference reads or model work. */
export function translateWorldGeneration(locale: LangCode, key: WorldGenerationKey, params?: MessageParams): string {
  if (locale !== 'zh-CN' && !validated) {
    validateCatalogSourceHashes({ version: 1, catalogs: { [DOMAIN]: sourceManifest.catalogs[DOMAIN] } }, { [DOMAIN]: WORLD_GENERATION_CATALOGS }, SUPPORTED_LOCALES)
    const issues = validateMessageCatalogs(WORLD_GENERATION_CATALOGS, SUPPORTED_LOCALES)
    if (issues.length) throw new MessageContractError(issues[0].code, issues[0].locale, issues[0].key)
    validated = true
  }
  return resolveCatalogMessage(WORLD_GENERATION_CATALOGS, locale, key, params)
}
/** Finite application refusal; original parameters never enter template parsing. */
export type WorldGenerationErrorKey = Extract<WorldGenerationKey, `error${string}`>
interface WorldGenerationErrorOptions {
  originalDiagnostic?: string
  /** Compatibility for the legacy Chinese API; other languages use the owned summary. */
  useOriginalChineseMessage?: boolean
}
export class WorldGenerationError extends Error {
  readonly params: MessageParams | undefined
  readonly originalDiagnostic: string | undefined
  constructor(readonly locale: LangCode, readonly key: WorldGenerationErrorKey, params?: MessageParams, options: WorldGenerationErrorOptions = {}) {
    super(locale === 'zh-CN' && options.useOriginalChineseMessage && options.originalDiagnostic !== undefined
      ? options.originalDiagnostic : translateWorldGeneration(locale, key, params))
    this.params = params === undefined ? undefined : Object.freeze({ ...params })
    this.originalDiagnostic = options.originalDiagnostic
  }
}
