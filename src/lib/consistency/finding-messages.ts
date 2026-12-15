import type { ConsistencyFinding } from '../ai/adapters/consistency-audit-adapter'
import { formatMessage } from '../../i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../i18n/catalog-source-contract.mjs'
import source from '../../i18n/domains/consistency-findings/zh-CN.json'

export type ConsistencyFindingMessageKey = keyof typeof source
export type ConsistencySystemFindingInputV1 =
  | { kind: 'held-item'; params: { itemName: string; holderName: string | null; quantityText: string } }
  | { kind: 'knowledge-missing'; params: { characterName: string; knowledgeKey: string } }
  | { kind: 'knowledge-mistaken'; params: { characterName: string; statement: string; evidenceCharacterName: string; belief: string | null; hasEvidence: boolean } }
  | { kind: 'character-dead'; params: { characterName: string; evidenceFallback: boolean } }
export type ConsistencySystemTextV1 = ConsistencySystemFindingInputV1 & { version: 1; sourceHash: string }
export const CONSISTENCY_FINDING_SOURCE_HASH_V1 = messageCatalogSourceHash(Object.fromEntries(Object.entries(source).filter(([key]) => !['originalText', 'invalidSystemText', 'recordedText'].includes(key))))

/** A nested system value is distinct from an exact author/identifier parameter. */
export interface ConsistencyFindingMessageRef {
  key: ConsistencyFindingMessageKey
  params?: Record<string, string | { key: 'fallbackHolder' | 'fallbackBelief' }>
}
export interface ConsistencyFindingMessages {
  category: ConsistencyFindingMessageRef
  reason: ConsistencyFindingMessageRef
  suggestion: ConsistencyFindingMessageRef
  evidence: Array<ConsistencyFindingMessageRef | null>
}

function messages(input: ConsistencySystemFindingInputV1): ConsistencyFindingMessages {
  switch (input.kind) {
    case 'held-item': {
      const { itemName, holderName, quantityText } = input.params
      return {
        category: { key: 'categoryHeld' },
        reason: { key: 'reasonHeld', params: { itemName, holderName: holderName ?? { key: 'fallbackHolder' } } },
        suggestion: { key: 'suggestionHeld' },
        evidence: [{ key: 'evidenceHeld', params: { itemName, quantityText } }],
      }
    }
    case 'knowledge-missing': return {
      category: { key: 'categoryCognition' }, reason: { key: 'reasonUnknown', params: input.params },
      suggestion: { key: 'suggestionCognition' }, evidence: [],
    }
    case 'knowledge-mistaken': {
      const { characterName, statement, evidenceCharacterName, belief, hasEvidence } = input.params
      return {
        category: { key: 'categoryCognition' }, reason: { key: 'reasonMistaken', params: { characterName, statement } },
        suggestion: { key: 'suggestionCognition' }, evidence: hasEvidence
          ? [{ key: 'evidenceMistaken', params: { characterName: evidenceCharacterName, belief: belief ?? { key: 'fallbackBelief' } } }] : [],
      }
    }
    case 'character-dead': return {
      category: { key: 'categoryLifecycle' }, reason: { key: 'reasonDead', params: { characterName: input.params.characterName } },
      suggestion: { key: 'suggestionDead' }, evidence: [input.params.evidenceFallback
        ? { key: 'evidenceDead', params: { characterName: input.params.characterName } } : null],
    }
  }
}

function sourceText(ref: ConsistencyFindingMessageRef): string {
  return formatMessage('zh-CN', ref.key, source[ref.key], Object.fromEntries(Object.entries(ref.params ?? {}).map(([key, value]) =>
    [key, typeof value === 'string' ? value : source[value.key]])))
}

/** Metadata describes presentation only. It cannot grant evidence, change a
 * verdict, admit a reference or authorize adoption. Stored text retains its
 * original Chinese bytes; current-language rendering never rewrites the report. */
export function createConsistencySystemFindingV1(
  base: Omit<ConsistencyFinding, 'category' | 'reason' | 'suggestion' | 'systemText'>,
  input: ConsistencySystemFindingInputV1,
): ConsistencyFinding {
  const refs = messages(input)
  return {
    ...base,
    category: sourceText(refs.category), reason: sourceText(refs.reason), suggestion: sourceText(refs.suggestion),
    evidence: base.evidence.map((entry, index) => refs.evidence[index] ? { ...entry, quote: sourceText(refs.evidence[index]!) } : entry),
    systemText: { version: 1, sourceHash: CONSISTENCY_FINDING_SOURCE_HASH_V1, ...input, params: { ...input.params } } as ConsistencySystemTextV1,
  }
}

const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const exactKeys = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).sort().join('|') === [...keys].sort().join('|')
function descriptor(value: unknown): ConsistencySystemTextV1 | null {
  if (!record(value) || !exactKeys(value, ['version', 'sourceHash', 'kind', 'params']) || value.version !== 1
    || value.sourceHash !== CONSISTENCY_FINDING_SOURCE_HASH_V1 || !record(value.params)) return null
  const p = value.params
  const strings = (...keys: string[]) => keys.every(key => typeof p[key] === 'string')
  let valid = false
  switch (value.kind) {
    case 'held-item': valid = exactKeys(p, ['itemName', 'holderName', 'quantityText']) && strings('itemName', 'quantityText')
      && (p.holderName === null || typeof p.holderName === 'string')
      && Number.isFinite(Number(p.quantityText)) && String(Number(p.quantityText)) === p.quantityText; break
    case 'knowledge-missing': valid = exactKeys(p, ['characterName', 'knowledgeKey']) && strings('characterName', 'knowledgeKey'); break
    case 'knowledge-mistaken': valid = exactKeys(p, ['characterName', 'statement', 'evidenceCharacterName', 'belief', 'hasEvidence'])
      && strings('characterName', 'statement', 'evidenceCharacterName') && (p.belief === null || typeof p.belief === 'string')
      && typeof p.hasEvidence === 'boolean'; break
    case 'character-dead': valid = exactKeys(p, ['characterName', 'evidenceFallback']) && strings('characterName') && typeof p.evidenceFallback === 'boolean'; break
  }
  return valid ? value as ConsistencySystemTextV1 : null
}

export type ConsistencyFindingMessageInspection =
  | { state: 'original' | 'unverified' }
  | { state: 'system'; messages: ConsistencyFindingMessages }

/** Never infer provenance from Chinese wording. Even a recognized identity is
 * used only if its source version and every owned stored field match exactly.
 * Unknown/tampered records remain inspectable without inventing a translation. */
export function inspectConsistencyFindingMessagesV1(finding: ConsistencyFinding): ConsistencyFindingMessageInspection {
  if (!Object.prototype.hasOwnProperty.call(finding, 'systemText')) return { state: 'original' }
  const input = descriptor(finding.systemText)
  if (!input) return { state: 'unverified' }
  const refs = messages(input)
  const severity = input.kind === 'held-item' ? 'risk' : 'hard'
  if (finding.category !== sourceText(refs.category) || finding.reason !== sourceText(refs.reason)
    || finding.suggestion !== sourceText(refs.suggestion) || finding.severity !== severity
    || finding.anchorId !== undefined || finding.citationWarning !== undefined
    || !Array.isArray(finding.evidence) || finding.evidence.length !== refs.evidence.length
    || finding.evidence.some((entry, index) => !record(entry) || entry.sourceType !== 'canon' || !Number.isSafeInteger(entry.sourceId) || entry.sourceId < 0
      || entry.position !== undefined || entry.anchorId !== undefined
      || (refs.evidence[index] !== null && entry.quote !== sourceText(refs.evidence[index]!)))) return { state: 'unverified' }
  return { state: 'system', messages: refs }
}
