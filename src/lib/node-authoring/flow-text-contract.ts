import { isLangCode, type LangCode } from '../../i18n/catalog'

export interface NodeFlowTextRefV1 {
  version: 1
  domain: 'node-workspace'
  key: string
  locale: LangCode
  sourceHash: string
  valueHash: string
  params?: { count: number }
}
export interface NodeFlowSystemTextV1 {
  version: 1
  name?: NodeFlowTextRefV1
  description?: NodeFlowTextRefV1
}
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const digest = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const invalid = (): never => { throw new Error('I18N_NODE_FLOW_TEXT_INVALID') }

/** Optional portable origin only. It contains no Work, World or locale setting. */
export function parseNodeFlowSystemTextV1(value: unknown): NodeFlowSystemTextV1 {
  if (!record(value) || value.version !== 1 || Object.keys(value).some(key => !['version', 'name', 'description'].includes(key))) return invalid()
  for (const field of ['name', 'description'] as const) {
    const ref = value[field]
    if (ref === undefined) continue
    if (!record(ref) || ref.version !== 1 || ref.domain !== 'node-workspace' || !isLangCode(ref.locale)
      || !digest(ref.sourceHash) || !digest(ref.valueHash)
      || Object.keys(ref).some(key => !['version', 'domain', 'key', 'locale', 'sourceHash', 'valueHash', 'params'].includes(key))
      || typeof ref.key !== 'string'
      || !(field === 'name' ? /^(?:untitledFlow|overviewName|creationChainName|official_[A-Za-z0-9_]+_name)$/
        : /^(?:overviewDescription|creationChainDescription|official_[A-Za-z0-9_]+_description)$/).test(ref.key)) return invalid()
    if (ref.key === 'overviewDescription') {
      if (!record(ref.params) || Object.keys(ref.params).join('|') !== 'count'
        || !Number.isSafeInteger(ref.params.count) || (ref.params.count as number) < 0) return invalid()
    } else if (ref.params !== undefined) return invalid()
  }
  return value as unknown as NodeFlowSystemTextV1
}

/** Import syntax is checked before any new project rows are written. Legacy
 * records without the optional origin retain their existing import behavior. */
export function assertNodeFlowTextPortableRowV1(row: Record<string, unknown>): void {
  if (row.systemTextV1 === undefined) return
  const text = parseNodeFlowSystemTextV1(row.systemTextV1)
  for (const field of ['name', 'description'] as const) if (text[field] && typeof row[field] !== 'string') invalid()
}
