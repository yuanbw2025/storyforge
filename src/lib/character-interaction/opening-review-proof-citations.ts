import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import type {ChatNarrativeProductionSourceV1, ChatSituationCandidatesV1} from './narrative-production'
import {chatOpeningKeyedReviewPromptV1, chatOpeningKeyedReviewSchemaV1, parseChatOpeningKeyedReviewV1} from './opening-review-keyed'
import {buildChatOpeningReviewReferencesV1} from './opening-review-references'
import {parseChatOpeningAgencyV2} from './opening-agency'
import {parseChatOpeningDevelopmentV3} from './opening-development'

export const CHAT_OPENING_REVIEW_PROOF_PRODUCER_V1 = 'chat-opening-review-v13'
const proofChecks = {'viable-agency': 'agency', 'open-development': 'development'} as const
function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_96f3d4115cd894d1a4e6fbd0", `[chat-opening-proof-citation] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_fa2c90109c3f8dc7fa4dc54b",'需要完整对象'))
  return value as Record<string, unknown>
}
const object = (properties: Record<string, unknown>) => ({type: 'object', properties, required: Object.keys(properties), additionalProperties: false})
const choice = (values: string[]) => ({type: 'string', enum: [...new Set(values)]})

/** This is a new wire contract. The frozen v12 schema remains byte-for-byte
 * available; shared old definitions are cloned before candidate-local edits. */
export function chatOpeningProofReviewSchemaV1(source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1) {
  const schema = chatOpeningKeyedReviewSchemaV1(source, candidates)
  const body = record(schema.schema), definitions = record(body.$defs)
  const options = record(record(record(body.properties).options).properties)
  for (const [index, option] of candidates.options.entries()) {
    const properties = record(record(options[option.optionKey]).properties)
    const directions = option.situation.possibilities.map((direction, possibilityIndex) => ({direction, possibilityIndex,
      facts: option.situation.facts.filter(fact => direction.evidenceFactKeys.includes(fact.factKey) && fact.audienceKeys.includes(direction.actorKey)),
    })).filter(row => row.facts.length && option.situation.goals.some(goal => goal.actorKey === row.direction.actorKey))
    const facts = [...new Set(directions.flatMap(row => row.facts.map(fact => fact.factKey)))]
    if (!directions.length) {properties.agency = {type: 'null'}; properties.development = {type: 'null'}}
    else {
      const opportunity = {
        possibilityIndex: {type: 'integer', enum: directions.map(row => row.possibilityIndex)},
        basisFactKeys: {type: 'array', items: choice(facts), minItems: 1, maxItems: Math.min(3, facts.length)},
      }
      const agency = record(properties.agency)
      const actors = directions.map(row => row.direction.actorKey)
      properties.agency = {...agency, properties: {...record(agency.properties), ...opportunity,
        actorKey: choice(actors), goalKey: choice(option.situation.goals.filter(goal => actors.includes(goal.actorKey)).map(goal => goal.goalKey)),
      }}
      const development = record(properties.development)
      const resolved = structuredClone(development.$ref ? record(definitions[String(development.$ref).slice('#/$defs/'.length)]) : development)
      const modes = new Set(directions.map(row => row.direction.text.trim())).size > 1
        ? ['direct', 'adaptive', 'conversation', 'wait'] : ['direct', 'conversation', 'wait']
      properties.development = {...resolved, properties: {...record(resolved.properties), ...opportunity, mode: choice(modes)}}
    }
    const check = record(definitions[`check${index + 1}`]), checkProperties = record(check.properties)
    const referencesName = `references${index + 1}`, references = {$ref: `#/$defs/${referencesName}`}
    definitions[referencesName] = checkProperties.evidence
    checkProperties.evidence = references
    const checks = record(record(properties.checks).properties)
    for (const [checkKey, proof] of Object.entries(proofChecks)) checks[checkKey] = {
      ...check, properties: {...checkProperties, evidence: {anyOf: [object({proof: choice([proof])}), object({refs: references})]}},
    }
  }
  // Candidate-local constraints supersede several v12 shared definitions.
  // Remove only unreachable schema nodes, never source/candidate content.
  const used = new Set<string>()
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object') return
    const reference = (value as Record<string, unknown>).$ref
    if (typeof reference === 'string' && reference.startsWith('#/$defs/')) {
      const key = reference.slice('#/$defs/'.length)
      if (!used.has(key)) {used.add(key); visit(definitions[key])}
    }
    for (const child of Object.values(value)) visit(child)
  }
  visit(body.properties)
  for (const key of Object.keys(definitions)) if (!used.has(key)) delete definitions[key]
  return {...schema, name: 'chat_opening_review_proof_citations_v1'}
}

export function chatOpeningProofReviewPromptV1(locale: LangCode = 'zh-CN'): string {
  const semantics = chatOpeningKeyedReviewPromptV1(locale).split(productProductionText(locale, 'chatAdvancedInstruction27'))[0]
  return semantics + productProductionText(locale, 'chatAdvancedInstruction28')
}

/** Explicit proof citation is an identity reference, never automatic repair of
 * an omitted/invalid citation. Every proof is validated before any expansion. */
export function parseChatOpeningProofReviewV1(value: unknown, source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1) {
  const body = record(structuredClone(value)), options = record(body.options)
  const references = buildChatOpeningReviewReferencesV1(source, candidates)
  for (const candidate of candidates.options) {
    const option = record(options[candidate.optionKey]), checks = record(option.checks)
    for (const [checkKey, proofKey] of Object.entries(proofChecks)) {
      const check = record(checks[checkKey]), evidence = record(check.evidence)
      if (Object.keys(evidence).join(',') === 'refs') {check.evidence = evidence.refs; continue}
      if (Object.keys(evidence).join(',') !== 'proof' || evidence.proof !== proofKey) fail(new SfProjectCopyText("/source_7fb373899295ba3f01842d4b",'必须明确引用本项证明或原文目录，不能补齐缺失证据'))
      const agency = parseChatOpeningAgencyV2(option.agency, candidate)
      const proof = proofKey === 'agency' ? agency : parseChatOpeningDevelopmentV3(option.development, candidate, agency)
      const pointers = [`/situation/possibilities/${proof.possibilityIndex}/text`,
        ...proof.basisFactKeys.map(key => `/situation/facts/${candidate.situation.facts.findIndex(fact => fact.factKey === key)}/text`)]
      check.evidence = pointers.map(pointer => {
        const reference = references.find(ref => ref.optionKey === candidate.optionKey && ref.pointer === pointer)
        if (!reference) fail(new SfProjectCopyText("/source_0311c3417433c4bde02189ba",'证明未绑定已交付的完整原文目录'))
        return {refId: reference.refId}
      })
    }
  }
  return parseChatOpeningKeyedReviewV1(body, source, candidates)
}
