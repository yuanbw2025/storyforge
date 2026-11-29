import { sha256 } from '@noble/hashes/sha2.js'
import { canonicalContentSignature } from './content-signature.mjs'
import { isLangCode, type LangCode } from './catalog'
import type { MessageParams } from './types'
import { formatMessageParts, MessageContractError, type MessagePart } from './message-contract.mjs'
import { MASTER_UI_CATALOGS, displayMasterUI, type MasterUIKey } from './master-ui'
import { displayTranslation } from './core'
import type { AgentEvent } from '../lib/types/agent-session'

/** Host-owned display identities, never candidate/run/adoption authority. */
export const MASTER_SYSTEM_MESSAGE_KEYS_V1 = [
  'systemWelcome', 'systemStopped', 'systemPlanningTimeout',
  'systemPlanExecuting', 'systemCandidatesReady', 'systemResumed', 'systemRunIncomplete', 'systemResumeFailed',
  'systemBudgetUsed', 'systemBudgetLimit', 'systemBudgetCalls', 'systemBudgetReportedBoth', 'systemBudgetMissingInput', 'systemBudgetMissingOutput', 'systemBudgetMissingBoth',
] as const satisfies readonly MasterUIKey[]
export type MasterSystemMessageKeyV1 = typeof MASTER_SYSTEM_MESSAGE_KEYS_V1[number]
const PARAMETER_SCHEMAS = {
  systemWelcome: {}, systemStopped: {}, systemPlanningTimeout: {},
  systemPlanExecuting: { summary: 'original', count: 'count' }, systemCandidatesReady: { count: 'count' }, systemResumed: { count: 'count' },
  systemRunIncomplete: { diagnostic: 'original' }, systemResumeFailed: { diagnostic: 'original' },
  systemBudgetUsed: { used: 'quantity' }, systemBudgetLimit: { used: 'quantity', limit: 'quantity' }, systemBudgetCalls: { calls: 'count', retries: 'count' },
  systemBudgetReportedBoth: { calls: 'count', input: 'quantity', output: 'quantity' }, systemBudgetMissingInput: { calls: 'count', output: 'quantity' }, systemBudgetMissingOutput: { calls: 'count', input: 'quantity' }, systemBudgetMissingBoth: { calls: 'count' },
} as const satisfies Record<MasterSystemMessageKeyV1, Record<string, 'original' | 'count' | 'quantity'>>
export interface MasterSystemMessagePartV1 { key: MasterSystemMessageKeyV1; params: MessageParams }
interface EnvelopeV1 { version: 1; locale: LangCode; parts: MasterSystemMessagePartV1[]; witness: string }
export interface MasterSystemMessageProjectionV1 { text: string; chunks: MessagePart[][] }
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const exact = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).sort().join('|') === keys.sort().join('|')
const witness = (value: unknown) => Array.from(sha256(new TextEncoder().encode(canonicalContentSignature(value))), byte => byte.toString(16).padStart(2, '0')).join('')
function parts(value: unknown): MasterSystemMessagePartV1[] | undefined {
  if (!Array.isArray(value) || value.length < 1 || value.length > 16) return
  const result: MasterSystemMessagePartV1[] = []
  for (const part of value) {
    if (!record(part) || !exact(part, ['key', 'params']) || !MASTER_SYSTEM_MESSAGE_KEYS_V1.some(key => key === part.key) || !record(part.params)) return
    const schema: Record<string, 'original' | 'count' | 'quantity'> = PARAMETER_SCHEMAS[part.key as MasterSystemMessageKeyV1]
    if (!exact(part.params, Object.keys(schema))) return
    for (const [name, type] of Object.entries(schema)) {
      const value = part.params[name]
      if (type === 'original') { if (typeof value !== 'string' || value.length > 1_000_000) return }
      else if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER || (type === 'count' && !Number.isSafeInteger(value))) return
    }
    result.push({ key: part.key as MasterSystemMessageKeyV1, params: { ...part.params } as MessageParams })
  }
  return result
}
function render(locale: LangCode, items: MasterSystemMessagePartV1[]): MasterSystemMessageProjectionV1 {
  const chunks = items.map(part => formatMessageParts(locale, part.key, MASTER_UI_CATALOGS[locale][part.key], part.params))
  return { chunks, text: chunks.map(chunk => chunk.map(part => part.text).join('')).join(' ') }
}
/** Prepares arguments for the existing append writer. The witness binds only
 * presentation metadata to its exact stored content; it grants no permission. */
export function ownedMasterMessageV1(locale: LangCode, items: readonly MasterSystemMessagePartV1[], payload: Readonly<Record<string, unknown>> = {}): { content: string; payload: Record<string, unknown> } {
  const parsed = parts(items)
  if (!isLangCode(locale) || !parsed || Object.prototype.hasOwnProperty.call(payload, 'ownedText')) throw new MessageContractError('I18N_INVALID_MESSAGE_PRESENTATION', locale, 'master-event')
  const content = render(locale, parsed).text
  const identity = { version: 1 as const, locale, parts: parsed }
  return { content, payload: { ...payload, ownedText: { ...identity, witness: witness({ ...identity, content }) } satisfies EnvelopeV1 } }
}
/** Old/unrecognized history stays exact. Author/candidate/plan records never
 * become system text even if an imported payload contains this metadata. */
export function projectOwnedMasterMessageV1(event: Pick<AgentEvent, 'kind' | 'role' | 'content' | 'payload'>, locale: LangCode): MasterSystemMessageProjectionV1 | undefined {
  if (event.kind !== 'message' || !['assistant', 'system'].includes(event.role ?? '') || event.content.length > 1_000_000) return
  let envelope: EnvelopeV1
  try {
    const payload: unknown = JSON.parse(event.payload)
    if (!record(payload) || !record(payload.ownedText)) return
    const value = payload.ownedText, parsed = parts(value.parts)
    if (!exact(value, ['version', 'locale', 'parts', 'witness']) || value.version !== 1 || !isLangCode(value.locale) || !parsed || typeof value.witness !== 'string' || !/^[a-f0-9]{64}$/.test(value.witness)) return
    if (witness({ version: 1, locale: value.locale, parts: parsed, content: event.content }) !== value.witness) return
    envelope = { version: 1, locale: value.locale, parts: parsed, witness: value.witness }
  } catch { return }
  return render(locale, envelope.parts)
}

export function masterMessageViewV1(locale: LangCode, event: Pick<AgentEvent, 'kind' | 'role' | 'content' | 'payload'>): { body: string; original: boolean; diagnostic?: string; chunks?: MessagePart[][] } {
  let owned = false
  if (event.kind === 'message' && event.role !== 'user') {
    try { const payload: unknown = JSON.parse(event.payload); owned = record(payload) && Object.prototype.hasOwnProperty.call(payload, 'ownedText') } catch { /* Unrecognized original history. */ }
  }
  let projected: MasterSystemMessageProjectionV1 | undefined
  const body = displayTranslation(locale, () => {
    projected = projectOwnedMasterMessageV1(event, locale)
    return projected ? projected.chunks.map(chunk => chunk.map(part => part.kind === 'parameter' && part.name === 'diagnostic' ? displayMasterUI(locale, 'systemOriginalDiagnostic') : part.text).join('')).join(' ') : owned ? displayMasterUI(locale, 'systemMessageUnreadable') : event.content
  }, { strict: import.meta.env.DEV })
  const hasOriginalParameters = projected?.chunks.some(chunk => chunk.some(part => part.kind === 'parameter' && ['summary', 'diagnostic'].includes(part.name)))
  return { body, original: !owned, ...(owned && !projected ? { diagnostic: event.content } : {}), ...(hasOriginalParameters ? { chunks: projected!.chunks } : {}) }
}
