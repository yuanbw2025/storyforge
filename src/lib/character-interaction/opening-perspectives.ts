import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import type {ChatNarrativeProductionSourceV1, ChatSituationCandidatesV1} from './narrative-production'
import {chatOpeningBackgroundProductionPromptV2} from './opening-continuation'
import {chatOpeningRelationalReviewSchemaV1} from './opening-review-relations'
import {parseChatOpeningProofReviewV1} from './opening-review-proof-citations'
import {buildChatOpeningReviewReferencesV1} from './opening-review-references'

export const CHAT_OPENING_PERSPECTIVE_PRODUCTION_V1 = 'chat-situation-production-v15'
export const CHAT_OPENING_PERSPECTIVE_REVIEW_V1 = 'chat-opening-review-v15'
const object = (properties: Record<string, unknown>) => ({type: 'object', properties, required: Object.keys(properties), additionalProperties: false})
function fail(): never {throw new SfProjectCopyError("/source_53e96e344dccdda8296d3d01", '[chat-opening-perspective] 行动归属、原文依据与审查结论不一致，不能改写候选或自动改判')}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail()
  return value as Record<string, unknown>
}
function exact(value: unknown, keys: string[]) {
  const row = record(value)
  if (Object.keys(row).sort().join(',') !== [...keys].sort().join(',')) fail()
  return row
}

/** New generation policy; historical producer prompts remain frozen. */
export function chatOpeningPerspectiveProductionPromptV1(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatAdvancedInstruction22') + chatOpeningBackgroundProductionPromptV2(locale)
}

export function chatOpeningPerspectiveReviewPromptV1(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatAdvancedInstruction23')
}

export function chatOpeningPerspectiveReviewSchemaV1(source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1) {
  const schema = chatOpeningRelationalReviewSchemaV1(source, candidates)
  const body = record(schema.schema), definitions = record(body.$defs)
  const actors = source.participants.map(actor => actor.participantKey)
  // The same source reference identities occur in every candidate's citation
  // enum. Share that set without changing any candidate's allowed references.
  const common = buildChatOpeningReviewReferencesV1(source, candidates).filter(ref => ref.target === 'source').map(ref => ref.refId)
  if (common.length && candidates.options.length > 1) {
    definitions.sourceRefs = {type: 'string', enum: common}
    for (let index = 0; index < candidates.options.length; index++) {
      const properties = record(record(record(definitions[`references${index + 1}`]).items).properties)
      const own = (record(properties.refId).enum as string[]).filter(ref => !common.includes(ref))
      properties.refId = {anyOf: [{$ref: '#/$defs/sourceRefs'}, {type: 'string', enum: own}]}
    }
  }
  definitions.perspective = object({
    initiatorKey: {type: 'string', enum: [...actors, 'player', 'unclear']},
    addresseeKey: {type: 'string', enum: [...actors, 'player', 'none', 'unclear']},
    reason: {type: 'string', minLength: 1, maxLength: 300},
  })
  const perspectives = object(Object.fromEntries(candidates.options.map(option => [option.optionKey,
    object(Object.fromEntries(option.situation.possibilities.map((_,index) => [String(index), {$ref: '#/$defs/perspective'}]))),
  ])))
  return {...schema, name: 'chat_opening_review_perspectives_v1', schema: {...body,
    properties: {perspectives, ...record(body.properties)}, required: ['perspectives', 'options'],
  }}
}

/** Only validate consistency with the model's explicit reading. This does not
 * claim deterministic understanding of prose or repair any semantic verdict. */
export function parseChatOpeningPerspectiveReviewV1(value: unknown, source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1) {
  const body = exact(value, ['perspectives', 'options'])
  const perspectives = exact(body.perspectives, candidates.options.map(option => option.optionKey))
  const actors = source.participants.map(actor => actor.participantKey)
  const report = parseChatOpeningProofReviewV1({options: body.options}, source, candidates)
  for (const candidate of candidates.options) {
    const readings = exact(perspectives[candidate.optionKey], candidate.situation.possibilities.map((_, index) => String(index)))
    const mismatches = candidate.situation.possibilities.flatMap((direction, index) => {
      const reading = exact(readings[String(index)], ['initiatorKey', 'addresseeKey', 'reason'])
      if (typeof reading.initiatorKey !== 'string' || ![...actors, 'player', 'unclear'].includes(reading.initiatorKey)
        || typeof reading.addresseeKey !== 'string' || ![...actors, 'player', 'none', 'unclear'].includes(reading.addresseeKey)
        || typeof reading.reason !== 'string' || !reading.reason.trim() || reading.reason.length > 300) fail()
      return reading.initiatorKey === direction.actorKey ? [] : [index]
    })
    const reviewed = report.options.find(option => option.optionKey === candidate.optionKey)!
    for (const proof of [reviewed.agency, reviewed.development]) if (proof && mismatches.includes(proof.possibilityIndex)) fail()
    if (mismatches.length) {
      const motivation = reviewed.checks.find(check => check.check === 'role-motivation')!
      if (motivation.passed || !motivation.evidence.some(evidence => evidence.target === 'option'
        && mismatches.some(index => evidence.pointer === `/situation/possibilities/${index}/text`))) fail()
    }
  }
  return report
}
