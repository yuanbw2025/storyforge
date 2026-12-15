import manifest from './builtin-prompt-identities.json'
import { PROMPT_MODULE_KEYS, type PromptModuleKey, type PromptTemplate } from '../types/prompt'
import type { PromptSeed } from './prompt-seed-type'
import { BuiltinPromptIdentityError } from './builtin-prompt-identity-error'
export { BuiltinPromptIdentityError } from './builtin-prompt-identity-error'

export interface BuiltinPromptIdentity {
  assetId: string
  moduleKey: PromptModuleKey
  legacyNames: readonly string[]
  knownSourceHashes: readonly string[]
}

const own = (row: object, key: string) => Object.prototype.hasOwnProperty.call(row, key)
const legacyKey = (row: Pick<PromptTemplate, 'moduleKey' | 'name'>) => JSON.stringify([row.moduleKey, row.name])
function fail(code: string): never { throw new BuiltinPromptIdentityError(code) }

/** Exact reviewed aliases only. Translated display names never become identity authority. */
export function createBuiltinPromptRegistry(value: unknown = manifest) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail('I18N_PROMPT_MANIFEST_INVALID')
  const data = value as Record<string, unknown>
  if (data.version !== 1 || !Array.isArray(data.identities)
    || Object.keys(data).some(key => !['version', 'identities'].includes(key))) fail('I18N_PROMPT_MANIFEST_INVALID')
  const byId = new Map<string, BuiltinPromptIdentity>()
  const aliases = new Map<string, BuiltinPromptIdentity[]>()
  for (const item of data.identities) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) fail('I18N_PROMPT_MANIFEST_INVALID')
    const row = item as Record<string, unknown>
    if (Object.keys(row).some(key => !['assetId', 'moduleKey', 'legacyNames', 'knownSourceHashes'].includes(key))
      || typeof row.assetId !== 'string' || !/^[A-Za-z][A-Za-z0-9._:-]{0,127}$/.test(row.assetId)
      || !PROMPT_MODULE_KEYS.some(key => key === row.moduleKey)
      || !Array.isArray(row.legacyNames) || !row.legacyNames.length
      || !row.legacyNames.every(name => typeof name === 'string' && name.trim().length > 0)
      || new Set(row.legacyNames).size !== row.legacyNames.length
      || !Array.isArray(row.knownSourceHashes) || !row.knownSourceHashes.length
      || !row.knownSourceHashes.every(hash => typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash))
      || new Set(row.knownSourceHashes).size !== row.knownSourceHashes.length) fail('I18N_PROMPT_MANIFEST_INVALID')
    if (byId.has(row.assetId)) fail('I18N_PROMPT_ID_DUPLICATE')
    const entry: BuiltinPromptIdentity = Object.freeze({
      assetId: row.assetId, moduleKey: row.moduleKey as PromptModuleKey,
      legacyNames: Object.freeze([...row.legacyNames]) as readonly string[],
      knownSourceHashes: Object.freeze([...row.knownSourceHashes]) as readonly string[],
    })
    byId.set(entry.assetId, entry)
    for (const name of entry.legacyNames) {
      const key = legacyKey({ moduleKey: entry.moduleKey, name })
      aliases.set(key, [...(aliases.get(key) ?? []), entry])
    }
  }

  function resolve(row: PromptTemplate, sourceHash?: string): BuiltinPromptIdentity | undefined {
    if (row.scope !== 'system') return undefined
    if (row.assetId !== undefined) {
      const entry = byId.get(row.assetId)
      if (!entry) {
        if (aliases.has(legacyKey(row))) fail('I18N_PROMPT_ID_UNKNOWN')
        return undefined // Unrecognized prior/custom rows are retained, never overwritten.
      }
      if (entry.moduleKey !== row.moduleKey) fail('I18N_PROMPT_ID_MODULE_MISMATCH')
      return entry
    }
    const candidates = aliases.get(legacyKey(row)) ?? []
    if (candidates.length <= 1) return candidates[0]
    // Two historic genre templates shared the same name. Exact source evidence
    // can disambiguate; modified/unknown versions must remain untouched.
    const matching = sourceHash ? candidates.filter(entry => entry.knownSourceHashes.includes(sourceHash)) : []
    if (matching.length !== 1) fail('I18N_PROMPT_LEGACY_AMBIGUOUS')
    return matching[0]
  }

  function index(rows: readonly PromptTemplate[], sourceHash: (row: PromptTemplate) => string | undefined) {
    const result = new Map<string, PromptTemplate>()
    for (const row of rows) {
      if (row.scope !== 'system') continue
      const entry = resolve(row, sourceHash(row))
      if (!entry) continue
      if (result.has(entry.assetId)) fail('I18N_PROMPT_ROW_DUPLICATE')
      result.set(entry.assetId, row)
    }
    return result
  }

  function assertSeeds(seeds: readonly PromptSeed[]) {
    const seen = new Set<string>()
    for (const seed of seeds) {
      if (!own(seed, 'assetId') || typeof seed.assetId !== 'string' || seed.scope !== 'system') fail('I18N_PROMPT_SEED_ID_MISSING')
      const entry = byId.get(seed.assetId)
      if (!entry || entry.moduleKey !== seed.moduleKey || !entry.legacyNames.includes(seed.name)) fail('I18N_PROMPT_SEED_UNREGISTERED')
      if (seen.has(seed.assetId)) fail('I18N_PROMPT_ID_DUPLICATE')
      seen.add(seed.assetId)
    }
    if (seen.size !== byId.size) fail('I18N_PROMPT_SEED_SET_MISMATCH')
  }
  return { resolve, index, assertSeeds, get: (id: string) => byId.get(id), identities: Object.freeze([...byId.values()]) }
}

export const BUILTIN_PROMPT_REGISTRY = createBuiltinPromptRegistry()
