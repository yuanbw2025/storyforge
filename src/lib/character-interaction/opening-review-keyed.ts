import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import type {ChatRequestOptions} from '../ai/client'
import type {ChatNarrativeProductionSourceV1, ChatSituationCandidatesV1} from './narrative-production'
import {CHAT_OPENING_CHECKS} from './situation-production-review'
import {buildChatOpeningReviewReferencesV1, chatOpeningReviewReferencePromptV1, parseChatOpeningReferenceReviewV1} from './opening-review-references'

export const CHAT_OPENING_REVIEW_KEYED_PRODUCER_V1 = 'chat-opening-review-v12'

/** Fixed identities keep each candidate's citations and opportunities in its
 * own decoder scope. Cross-field meaning still belongs to the original gate. */
export function chatOpeningKeyedReviewSchemaV1(source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1): NonNullable<ChatRequestOptions['jsonSchema']> {
  const references = buildChatOpeningReviewReferencesV1(source, candidates)
  const text = (maxLength: number) => ({type: 'string', minLength: 1, maxLength})
  const object = (properties: Record<string, unknown>) => ({type: 'object', properties, required: Object.keys(properties), additionalProperties: false})
  const array = (items: unknown, minItems: number, maxItems: number) => ({type: 'array', items, minItems, maxItems})
  const choice = (values: string[]) => ({type: 'string', enum: [...new Set(values)]})
  const actors = source.participants.map(row => row.participantKey)
  const definitions: Record<string, unknown> = {}
  const shared = new Map<string, string>()
  const reuse = (schema: unknown) => {
    const bytes = JSON.stringify(schema)
    let name = shared.get(bytes)
    if (!name) {name = `value${shared.size + 1}`; shared.set(bytes, name); definitions[name] = schema}
    return {$ref: `#/$defs/${name}`}
  }
  const options = Object.fromEntries(candidates.options.map((option, index) => {
    const facts = option.situation.facts.filter(fact => fact.audienceKeys.some(key => actors.includes(key))).map(fact => fact.factKey)
    const opportunity = {
      possibilityIndex: reuse({type: 'integer', minimum: 0, maximum: option.situation.possibilities.length - 1}),
      basisFactKeys: reuse(array(choice(facts), 1, 3)), expectedChange: reuse(text(600)), unresolved: reuse(text(600)),
    }
    const hasOpportunity = facts.length && option.situation.possibilities.length
    const agency = hasOpportunity ? {...object({
      actorKey: reuse(choice(actors)), goalKey: choice(option.situation.goals.map(goal => goal.goalKey)),
      mode: choice(['act', 'wait']), ...opportunity,
    }), type: ['object', 'null']} : {type: 'null'}
    const development = hasOpportunity ? reuse({...object({mode: choice(['direct', 'adaptive', 'conversation', 'wait']), ...opportunity}), type: ['object', 'null']}) : {type: 'null'}
    const checkName = `check${index + 1}`
    definitions[checkName] = object({passed: {type: 'boolean'}, reason: text(1000),
      evidence: array(object({refId: choice(references.filter(ref => ref.target === 'source' || ref.optionKey === option.optionKey).map(ref => ref.refId))}), 1, 4),
    })
    return [option.optionKey, object({agency, development,
      checks: object(Object.fromEntries(CHAT_OPENING_CHECKS.map(check => [check, {$ref: `#/$defs/${checkName}`}]))),
    })]
  }))
  return {name: 'chat_opening_review_keyed_v1', strict: true, schema: {...object({options: object(options)}), $defs: definitions}}
}

export function chatOpeningKeyedReviewPromptV1(locale: LangCode = 'zh-CN'): string {
  return chatOpeningReviewReferencePromptV1(locale).replace(
    productProductionText(locale, 'chatAdvancedInstruction29'),
    productProductionText(locale, 'chatAdvancedInstruction30'),
  ).replace(productProductionText(locale, 'chatAdvancedInstruction31'),
    productProductionText(locale, 'chatAdvancedInstruction32'))
}

function exactObject(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).length !== keys.length || keys.some(key => !Object.prototype.hasOwnProperty.call(value, key))) {
    throw new SfProjectCopyError("/source_23a11e066b3f629d8c685248", '[chat-opening-keyed] 必须完整且仅包含当前候选和检查字段')
  }
  return value as Record<string, unknown>
}

/** Only removes redundant wire identities. It never edits evidence, fills a
 * judgment, changes a verdict, or repairs a failed agency/development proof. */
export function parseChatOpeningKeyedReviewV1(value: unknown, source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1) {
  const body = exactObject(value, ['options'])
  const options = exactObject(body.options, candidates.options.map(option => option.optionKey))
  return parseChatOpeningReferenceReviewV1({options: candidates.options.map(({optionKey}) => {
    const option = exactObject(options[optionKey], ['agency', 'development', 'checks'])
    const checks = exactObject(option.checks, CHAT_OPENING_CHECKS)
    return {optionKey, agency: option.agency, development: option.development,
      checks: CHAT_OPENING_CHECKS.map(check => ({check, ...exactObject(checks[check], ['passed', 'reason', 'evidence'])})),
    }
  })}, source, candidates)
}
