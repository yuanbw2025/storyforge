import { WORLD_FIELD_GENERATION_CATALOGS } from './world-field-generation-catalogs'
import { readPreparedProjectCopy, type ProjectCopyText } from './project-copy-value'
import { characterStatusLabel } from './character-authoring-source'
import { displayInspirationUI } from './inspiration-ui'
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
// Only software-owned result templates can be projected. The original receipt,
// author values and unsourced messages are never searched for matching words.
const RESULT_SCHEMAS = {
  '/source_3b1fab82f7174e1149a05705': {},
  '/source_ecf9dd5dd3c49f81898a3f75': {},
  '/source_b5faa4096752d13d86f31e08': {},
  '/source_3f70c48b92af379492bb9a30': {},
  '/source_ad0172013f0275934b04aa6e': {},
  '/source_f454e49f039201a99b134669': {},
  '/source_090af7ab41104f1e9d53d9f5': {},
  '/source_196b33d795f6120ddb3b4011': { p0: 'original' },
  '/source_4b8326f2791b5837bbc8db18': { p0: 'original' },
  '/source_1020261502b74ee5009fe490': { p0: 'original' },
  '/source_47090d1fdfb06b0f08a38b20': { p0: 'original' },
  '/source_2bb2d5d51dfd1869441ecee9': { p0: 'original' },
  '/source_110be666f01c37767f475b0e': { p0: 'original' },
  '/source_a5532d7d6aa6551483d5f0d7': { p0: 'count' },
  '/source_00847e2cf0b111759f400d27': { p0: 'original' },
  '/source_5961c40e912187b30ce016b6': { p0: 'original' },
  '/source_c0154731658f6ead1937a50b': {},
  '/source_b5e0b44f8f7e0ea6e2482d74': {},
  '/source_e78bb0d134f4ca22bda8135e': {},
  '/source_2f29551192631a6e204cab7c': {},
  '/source_8795a6f8db215bcbc6138cdc': {},
  '/source_5a8bf7cd52cf562dd922cd91': {},
  '/source_3fe1812d0e2256b35c04b50f': {},
  '/source_00ee353704ea5f46aa32fc16': {},
  '/source_b246bed9db1769f62067e243': {},
  '/source_69a2b6206b8e5192f3a0558c': {},
  '/source_9a0dfbb24169da2bae3799da': { p0: 'original', p1: 'original' },
  '/source_099e87744d6043148ee68a95': {},
  '/source_92b8b222b55ee936e012aac4': { p0: 'original' },
  '/source_dc8c2c59b10041b740b6144c': { p0: 'original', p1: 'original' },
  '/source_4739c057a8e115002c91c580': { p0: 'original', p1: 'original' },
  '/source_d47acb2d3b9794928324e13f': {},
  '/source_2e1c724e9b21f849b58f76f8': {},
  '/source_5dfc329ea3e612f4f4ec6436': { p0: 'original' },
} as const
type ResultKey = keyof typeof RESULT_SCHEMAS
export type MasterResultPartV1 = { key: ResultKey; params: MessageParams }
interface OwnedPart { key: MasterSystemMessageKeyV1 | ResultKey; params: MessageParams }
const isResult = (key: unknown): key is ResultKey => typeof key === 'string' && Object.prototype.hasOwnProperty.call(RESULT_SCHEMAS, key)

export function masterResultPartV1(text: ProjectCopyText): MasterResultPartV1 {
  if (!isResult(text.key)) throw new MessageContractError('I18N_INVALID_MESSAGE_PRESENTATION', '', 'master-result')
  const params: Record<string, string | number> = {}
  for (const [key, value] of Object.entries(text.params ?? {})) {
    if (typeof value !== 'string' && typeof value !== 'number') throw new MessageContractError('I18N_INVALID_MESSAGE_PRESENTATION', '', text.key)
    params[key] = value
  }
  return { key: text.key, params }
}
interface EnvelopeV1 { version: 1; locale: LangCode; parts: OwnedPart[]; witness: string }
export interface MasterSystemMessageProjectionV1 { text: string; chunks: MessagePart[][] }
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const exact = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).sort().join('|') === keys.sort().join('|')
const witness = (value: unknown) => Array.from(sha256(new TextEncoder().encode(canonicalContentSignature(value))), byte => byte.toString(16).padStart(2, '0')).join('')
function parts(value: unknown): OwnedPart[] | undefined {
  if (!Array.isArray(value) || value.length < 1 || value.length > 16) return
  const result: OwnedPart[] = []
  for (const part of value) {
    if (!record(part) || !exact(part, ['key', 'params']) || (!isResult(part.key) && !MASTER_SYSTEM_MESSAGE_KEYS_V1.some(key => key === part.key)) || !record(part.params)) return
    const schema: Record<string, 'original' | 'count' | 'quantity'> = isResult(part.key)
      ? RESULT_SCHEMAS[part.key] : PARAMETER_SCHEMAS[part.key as MasterSystemMessageKeyV1]
    if (!exact(part.params, Object.keys(schema))) return
    for (const [name, type] of Object.entries(schema)) {
      const value = part.params[name]
      if (type === 'original') { if (typeof value !== 'string' || value.length > 1_000_000) return }
      else if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER || (type === 'count' && !Number.isSafeInteger(value))) return
    }
    result.push({ key: part.key as OwnedPart['key'], params: { ...part.params } as MessageParams })
  }
  return result
}
// Only previously validated receipt templates reach this switch. Literal lookups let
// the source checker compare every parameter set with the master table.
function renderResult(locale: LangCode, key: ResultKey, values: MessageParams): string {
  const copy = readPreparedProjectCopy(locale)
  switch (key) {
    case '/source_3b1fab82f7174e1149a05705': return copy.text('/source_3b1fab82f7174e1149a05705')
    case '/source_ecf9dd5dd3c49f81898a3f75': return copy.text('/source_ecf9dd5dd3c49f81898a3f75')
    case '/source_b5faa4096752d13d86f31e08': return copy.text('/source_b5faa4096752d13d86f31e08')
    case '/source_3f70c48b92af379492bb9a30': return copy.text('/source_3f70c48b92af379492bb9a30')
    case '/source_ad0172013f0275934b04aa6e': return copy.text('/source_ad0172013f0275934b04aa6e')
    case '/source_f454e49f039201a99b134669': return copy.text('/source_f454e49f039201a99b134669')
    case '/source_090af7ab41104f1e9d53d9f5': return copy.text('/source_090af7ab41104f1e9d53d9f5')
    case '/source_196b33d795f6120ddb3b4011': return copy.text('/source_196b33d795f6120ddb3b4011', { p0: values.p0 })
    case '/source_4b8326f2791b5837bbc8db18': return copy.text('/source_4b8326f2791b5837bbc8db18', { p0: values.p0 })
    case '/source_1020261502b74ee5009fe490': return copy.text('/source_1020261502b74ee5009fe490', { p0: values.p0 })
    case '/source_47090d1fdfb06b0f08a38b20': return copy.text('/source_47090d1fdfb06b0f08a38b20', { p0: values.p0 })
    case '/source_2bb2d5d51dfd1869441ecee9': return copy.text('/source_2bb2d5d51dfd1869441ecee9', { p0: values.p0 })
    case '/source_110be666f01c37767f475b0e': return copy.text('/source_110be666f01c37767f475b0e', { p0: values.p0 })
    case '/source_a5532d7d6aa6551483d5f0d7': return copy.text('/source_a5532d7d6aa6551483d5f0d7', { p0: values.p0 })
    case '/source_00847e2cf0b111759f400d27': return copy.text('/source_00847e2cf0b111759f400d27', { p0: values.p0 })
    case '/source_5961c40e912187b30ce016b6': return copy.text('/source_5961c40e912187b30ce016b6', { p0: values.p0 })
    case '/source_c0154731658f6ead1937a50b': return copy.text('/source_c0154731658f6ead1937a50b')
    case '/source_b5e0b44f8f7e0ea6e2482d74': return copy.text('/source_b5e0b44f8f7e0ea6e2482d74')
    case '/source_e78bb0d134f4ca22bda8135e': return copy.text('/source_e78bb0d134f4ca22bda8135e')
    case '/source_2f29551192631a6e204cab7c': return copy.text('/source_2f29551192631a6e204cab7c')
    case '/source_8795a6f8db215bcbc6138cdc': return copy.text('/source_8795a6f8db215bcbc6138cdc')
    case '/source_5a8bf7cd52cf562dd922cd91': return copy.text('/source_5a8bf7cd52cf562dd922cd91')
    case '/source_3fe1812d0e2256b35c04b50f': return copy.text('/source_3fe1812d0e2256b35c04b50f')
    case '/source_00ee353704ea5f46aa32fc16': return copy.text('/source_00ee353704ea5f46aa32fc16')
    case '/source_b246bed9db1769f62067e243': return copy.text('/source_b246bed9db1769f62067e243')
    case '/source_69a2b6206b8e5192f3a0558c': return copy.text('/source_69a2b6206b8e5192f3a0558c')
    case '/source_9a0dfbb24169da2bae3799da': return copy.text('/source_9a0dfbb24169da2bae3799da', { p0: values.p0, p1: values.p1 })
    case '/source_099e87744d6043148ee68a95': return copy.text('/source_099e87744d6043148ee68a95')
    case '/source_92b8b222b55ee936e012aac4': return copy.text('/source_92b8b222b55ee936e012aac4', { p0: values.p0 })
    case '/source_dc8c2c59b10041b740b6144c': return copy.text('/source_dc8c2c59b10041b740b6144c', { p0: values.p0, p1: values.p1 })
    case '/source_4739c057a8e115002c91c580': return copy.text('/source_4739c057a8e115002c91c580', { p0: values.p0, p1: values.p1 })
    case '/source_d47acb2d3b9794928324e13f': return copy.text('/source_d47acb2d3b9794928324e13f')
    case '/source_2e1c724e9b21f849b58f76f8': return copy.text('/source_2e1c724e9b21f849b58f76f8')
    case '/source_5dfc329ea3e612f4f4ec6436': return copy.text('/source_5dfc329ea3e612f4f4ec6436', { p0: values.p0 })
  }
}

function render(locale: LangCode, items: OwnedPart[]): MasterSystemMessageProjectionV1 {
  const chunks: MessagePart[][] = []
  for (const { key, params } of items) {
    if (!isResult(key)) {
      chunks.push(formatMessageParts(locale, key, MASTER_UI_CATALOGS[locale][key], params))
      continue
    }
    const values = { ...params }
    const copy = readPreparedProjectCopy(locale)
    if (key === '/source_1020261502b74ee5009fe490' || key === '/source_47090d1fdfb06b0f08a38b20') {
      const world = key === '/source_1020261502b74ee5009fe490'
      const labels: Record<string, unknown> = world ? WORLD_FIELD_GENERATION_CATALOGS[locale] : MASTER_UI_CATALOGS[locale]
      const label = labels[(world ? 'field_' : 'storyLabel_') + values.p0]
      if (typeof label === 'string') values.p0 = label
    } else if (key === '/source_110be666f01c37767f475b0e') {
      const status = values.p0
      if (status === 'active' || status === 'planned' || status === 'inactive' || status === 'deceased' || status === 'retired') {
        values.p0 = characterStatusLabel(locale, status)
      }
    } else if (key === '/source_5961c40e912187b30ce016b6') {
      const mode = values.p0
      if (mode === 'single' || mode === 'multiworld') {
        values.p0 = mode === 'multiworld' ? copy.text('/source_314f3cb1618743f70ee69baf') : copy.text('/source_594b66ce55e4c99bba30563b')
      } else if (mode === 'organize' || mode === 'compare' || mode === 'deepen' || mode === 'position-open' || mode === 'position-defined') {
        values.p0 = displayInspirationUI(locale, mode === 'position-open' ? 'mode_position_open'
          : mode === 'position-defined' ? 'mode_position_defined' : `mode_${mode}`)
      }
    } else if (key === '/source_9a0dfbb24169da2bae3799da') {
      values.p0 = values.p0 === 'history' ? copy.text('/source_ed765ef62edc158375a13c2d') : copy.text('/source_16b7568de4799d09bbbb19f5')
    } else if (key === '/source_92b8b222b55ee936e012aac4' || key === '/source_dc8c2c59b10041b740b6144c' || key === '/source_4739c057a8e115002c91c580') {
      // Re-render the preceding result before applying a follow-up template.
      if (!chunks.length || values.p0 !== '') throw new MessageContractError('I18N_INVALID_MESSAGE_PRESENTATION', locale, key)
      values.p0 = chunks.pop()!.map(part => part.text).join('')
    }
    chunks.push([{ kind: 'literal', text: renderResult(locale, key, values).trim() }])
  }
  return { chunks, text: chunks.map(chunk => chunk.map(part => part.text).join('')).join(' ') }
}
/** Prepares arguments for the existing append writer. The witness binds only
 * presentation metadata to its exact stored content; it grants no permission. */
export function ownedMasterMessageV1(locale: LangCode, items: readonly OwnedPart[], payload: Readonly<Record<string, unknown>> = {}): { content: string; payload: Record<string, unknown> } {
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

// Only the existing history checks may mark a display copy. Nothing is added to
// the original event, its serialized payload or the text sent to a model.
export const CANDIDATE_BODY_PARAMETER = 'candidateBody'
const historyNotices = new WeakMap<object, { reason: 'version' | 'imported'; id?: number }>()

export function readOnlyCandidateMessageV1(event: AgentEvent, reason: 'version' | 'imported'): AgentEvent {
  const view: AgentEvent = { ...event, kind: 'message', role: 'assistant' }
  historyNotices.set(view, { reason, id: event.id })
  return view
}

export function masterMessageViewV1(locale: LangCode, event: Pick<AgentEvent, 'kind' | 'role' | 'content' | 'payload'>): { body: string; original: boolean; diagnostic?: string; chunks?: MessagePart[][] } {
  const notice = historyNotices.get(event)
  if (notice && event.kind === 'message' && event.role === 'assistant') {
    const copy = readPreparedProjectCopy(locale)
    const heading = notice.reason === 'version'
      ? '【' + copy.text('/source_c8c4087858ebf2124b5deb04', { p0: notice.id ?? displayMasterUI(locale, 'unknownValue') }) + '】\n'
      : copy.text('/source_b6a21c55b0d3ed2bfc843709', { p0: '' })
    return { body: heading + event.content, original: false, chunks: [[
      { kind: 'literal', text: heading },
      { kind: 'parameter', name: CANDIDATE_BODY_PARAMETER, text: event.content },
    ]] }
  }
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
