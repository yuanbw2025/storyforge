import { isLangCode, type LangCode } from '../../i18n/catalog'

/** Portable provenance for software-owned text; never an author-content claim. */
export interface AuthoringSystemTextRefV1 {
  version: 1
  domain: 'node-catalog' | 'node-defaults'
  key: string
  locale: LangCode
  sourceHash: string
  valueHash: string
  params?: Record<string, string | number>
  argumentRefs?: Record<string, AuthoringSystemTextRefV1>
  /** Consecutive copy-title wrappers, stored without recursive growth. */
  repeatCount?: number
}
export interface AuthoringNodeSystemTextV1 {
  version: 1
  title?: AuthoringSystemTextRefV1
  config?: { request?: AuthoringSystemTextRefV1 }
}
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const digest = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const invalid = (): never => { throw new Error('I18N_NODE_SYSTEM_TEXT_INVALID') }
export function parseAuthoringSystemTextRefV1(value: unknown, depth = 0): AuthoringSystemTextRefV1 {
  if (depth > 16 || !record(value) || value.version !== 1 || !['node-catalog', 'node-defaults'].includes(String(value.domain))
    || typeof value.key !== 'string' || !/^[A-Za-z][A-Za-z0-9_]*$/.test(value.key) || !isLangCode(value.locale)
    || !digest(value.sourceHash) || !digest(value.valueHash)
    || Object.keys(value).some(key => !['version', 'domain', 'key', 'locale', 'sourceHash', 'valueHash', 'params', 'argumentRefs', 'repeatCount'].includes(key))) return invalid()
  if (value.params !== undefined && (!record(value.params) || Object.keys(value.params).length > 8
    || Object.entries(value.params).some(([key, item]) => !/^[A-Za-z][A-Za-z0-9_]*$/.test(key)
      || !(typeof item === 'string' || typeof item === 'number' && Number.isFinite(item))))) return invalid()
  if (value.argumentRefs !== undefined) {
    if (!record(value.argumentRefs) || Object.keys(value.argumentRefs).length > 8) return invalid()
    for (const [key, ref] of Object.entries(value.argumentRefs)) {
      if (!record(value.params) || typeof value.params[key] !== 'string') return invalid()
      parseAuthoringSystemTextRefV1(ref, depth + 1)
    }
  }
  if (value.repeatCount !== undefined && (value.domain !== 'node-defaults' || value.key !== 'copyTitle'
    || !Number.isSafeInteger(value.repeatCount) || (value.repeatCount as number) < 1
    || !record(value.params) || Object.keys(value.params).join('|') !== 'title' || typeof value.params.title !== 'string'
    || value.argumentRefs !== undefined && Object.keys(value.argumentRefs as object).some(key => key !== 'title'))) return invalid()
  return value as unknown as AuthoringSystemTextRefV1
}
export function parseAuthoringNodeSystemTextV1(value: unknown): AuthoringNodeSystemTextV1 {
  if (!record(value) || value.version !== 1 || Object.keys(value).some(key => !['version', 'title', 'config'].includes(key))) return invalid()
  if (value.title !== undefined) parseAuthoringSystemTextRefV1(value.title)
  if (value.config !== undefined) {
    if (!record(value.config) || Object.keys(value.config).some(key => key !== 'request')) return invalid()
    if (value.config.request !== undefined) {
      const ref = parseAuthoringSystemTextRefV1(value.config.request)
      if (ref.domain !== 'node-defaults' || !ref.key.startsWith('request')) return invalid()
    }
  }
  return value as unknown as AuthoringNodeSystemTextV1
}

/** Existing graphs keep their original signature bytes. Title provenance is
 * presentation only; request provenance changes execution meaning. */
export function authoringConfigSignatureInputV1(node: { config: Record<string, unknown>; systemTextV1?: AuthoringNodeSystemTextV1 }): unknown {
  return node.systemTextV1?.config?.request ? { config: node.config, systemTextConfig: node.systemTextV1.config } : node.config
}
