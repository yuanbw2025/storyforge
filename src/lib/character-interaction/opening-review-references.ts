import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import type {AssembleContextInput} from '../registry/types'
import {readProductProductionArtifactInputs} from '../product-production/context'
import {canonicalProductProductionJsonV2, hashProductProductionValueV2} from '../product-production/hash'
import type {ProductProductionTaskExecutionInputV1} from '../product-production/scheduler'
import {chatOpeningCitationPathsV1, chatOpeningReviewOutputSchemaV3} from './opening-review-output'
import {chatOpeningBackgroundReviewPromptV3} from './opening-continuation'
import {parseChatOpeningReviewDraftV1, type ChatOpeningReviewDraftV1} from './situation-production-review'
import {parseChatSituationCandidatesV1, validateChatNarrativeProductionSourceV1, type ChatNarrativeProductionSourceV1, type ChatSituationCandidatesV1} from './narrative-production'

export const CHAT_OPENING_REVIEW_REFERENCES_SOURCE_V1 = 'product-production.chat-opening-review-inputs'
export const CHAT_OPENING_REVIEW_REFERENCES_PRODUCER_V1 = 'chat-opening-review-v11'
interface Reference {
  refId: string
  target: 'source' | 'option'
  optionKey: string | null
  pointer: string
  quote: string
  start: number
  end: number
}
interface InputArtifact {artifactKey: string; contentHash: string; payload: unknown}
interface ReviewInput {
  schema: 'storyforge.chat-opening-review-inputs'
  version: 1
  buildNumber: number
  artifacts: InputArtifact[]
  references: Omit<Reference, 'quote'>[]
}
function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_83a384d48c673c03be1ea2ca", `[chat-opening-references] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_fa2c90109c3f8dc7fa4dc54b",'需要完整对象'))
  return value as Record<string, unknown>
}
function sourceText(root: unknown, pointer: string): string {
  let value = root
  for (const token of pointer.slice(1).split('/')) {
    const key = token.replace(/~1/g, '/').replace(/~0/g, '~')
    if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, key)) fail(new SfProjectCopyText("/source_6a591c171d4244afc2cf6f3a",'引用不属于原文'))
    value = (value as Record<string, unknown>)[key]
  }
  if (typeof value !== 'string') fail(new SfProjectCopyText("/source_4102b4930146e36f95ca9973",'引用未指向原文'))
  return value
}

/** Derived only from the complete frozen source and candidates. Long strings
 * become exact bounded excerpts, never summaries or silent source truncation. */
export function buildChatOpeningReviewReferencesV1(source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1): Reference[] {
  const paths = chatOpeningCitationPathsV1(source, candidates), references: Reference[] = [], counts = new Map<string, number>()
  const append = (root: unknown, pointer: string, target: Reference['target'], optionKey: string | null, prefix: string) => {
    const text = sourceText(root, pointer)
    let offset = 0
    while (offset < text.length) {
      let end = Math.min(text.length, offset + 800)
      // Keep a surrogate pair intact while respecting the original UTF-16 cap.
      if (end < text.length && /[\uD800-\uDBFF]/u.test(text[end - 1])) end--
      const quote = text.slice(offset, end)
      if (quote.trim()) {
        const next = (counts.get(prefix) ?? 0) + 1
        counts.set(prefix, next)
        references.push({refId: `${prefix}.${String(next).padStart(3, '0')}`, target, optionKey, pointer, quote, start: offset, end})
      }
      offset = end
    }
  }
  for (const pointer of paths.source.sort()) append(source, pointer, 'source', null, 's')
  for (const [index, option] of candidates.options.entries()) {
    for (const pointer of paths.options[index].paths.sort()) append(option, pointer, 'option', option.optionKey, `o${index + 1}`)
  }
  return references
}

/** A compact wire reference replaces three model-authored citation fields.
 * Agency, development, five judgments and their original validators remain. */
export function chatOpeningReviewReferenceSchemaV1(source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1) {
  const references = buildChatOpeningReviewReferencesV1(source, candidates)
  const schema = chatOpeningReviewOutputSchemaV3(source, candidates)
  const body = schema.schema as {properties: {options: {items: {properties: {checks: {items: {properties: {evidence: {items: unknown}}}}}}}}}
  body.properties.options.items.properties.checks.items.properties.evidence.items = {
    type: 'object', properties: {refId: {type: 'string', enum: references.map(ref => ref.refId)}}, required: ['refId'], additionalProperties: false,
  }
  return {...schema, name: 'chat_opening_review_references_v1'}
}

function referenceIndex(references: Reference[]): Omit<Reference, 'quote'>[] {
  return references.map(({refId, target, optionKey, pointer, start, end}) => ({refId, target, optionKey, pointer, start, end}))
}

export function chatOpeningReviewReferencePromptV1(locale: LangCode = 'zh-CN'): string {
  const semantics = chatOpeningBackgroundReviewPromptV3(locale).split(productProductionText(locale, 'chatAdvancedInstruction33'))[0]
    .replace(productProductionText(locale, 'chatAdvancedInstruction34'), productProductionText(locale, 'chatAdvancedInstruction35'))
  return semantics + productProductionText(locale, 'chatAdvancedInstruction36')
}

export function parseChatOpeningReferenceReviewV1(value: unknown, source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1): ChatOpeningReviewDraftV1 {
  const body = record(structuredClone(value))
  if (!Array.isArray(body.options) || body.options.length !== candidates.options.length) fail(new SfProjectCopyText("/source_5326d868e2ed845389c7d8bb",'需要逐项审查当前候选'))
  const references = new Map(buildChatOpeningReviewReferencesV1(source, candidates).map(ref => [ref.refId, ref]))
  for (const optionValue of body.options) {
    const option = record(optionValue)
    if (!Array.isArray(option.checks) || option.checks.length !== 5) fail(new SfProjectCopyText("/source_c466ee454e30726f9648d758",'需要五项完整审查'))
    for (const checkValue of option.checks) {
      const check = record(checkValue)
      if (!Array.isArray(check.evidence) || check.evidence.length < 1 || check.evidence.length > 4) fail(new SfProjectCopyText("/source_704b84c647ccaf9236c9e0d4",'每项需要一至四条引用'))
      check.evidence = check.evidence.map(value => {
        const ref = record(value)
        if (Object.keys(ref).join(',') !== 'refId' || typeof ref.refId !== 'string') fail(new SfProjectCopyText("/source_2ffae18ad9a8b16486cf86f8",'引用只能选择已有编号'))
        const original = references.get(ref.refId)
        if (!original || original.target === 'option' && original.optionKey !== option.optionKey) fail(new SfProjectCopyText("/source_2b5aa623a8ba43882caa7314",'引用不属于当前来源或候选'))
        return {target: original.target, pointer: original.pointer, quote: original.quote}
      })
    }
  }
  return parseChatOpeningReviewDraftV1(body, source, candidates, 3)
}

/** Registered source reader, sharing the existing Work/Build/accepted-artifact
 * boundary. No data is collected ad hoc by the executor or prompt. */
export async function readChatOpeningReviewReferenceContextV1(input: AssembleContextInput): Promise<string> {
  if (input.productProductionTaskKey !== 'content.chat-opening-review'
    || [...input.productArtifactKeys ?? []].sort().join(',') !== 'content.chat-candidates,design.game') fail(new SfProjectCopyText("/source_1d96004040c6615932ac5219",'读取不属于开场审查任务'))
  const packet = JSON.parse(await readProductProductionArtifactInputs(input)) as {buildNumber: number; artifacts: InputArtifact[]}
  const sourceArtifact = packet.artifacts.find(row => row.artifactKey === 'design.game')!
  const candidateArtifact = packet.artifacts.find(row => row.artifactKey === 'content.chat-candidates')!
  if (!sourceArtifact || !candidateArtifact) fail(new SfProjectCopyText("/source_cb417204ea7bcf59c416ab91",'来源或候选缺失'))
  const source = sourceArtifact.payload as ChatNarrativeProductionSourceV1
  validateChatNarrativeProductionSourceV1(source)
  const candidates = parseChatSituationCandidatesV1(candidateArtifact.payload, source)
  for (const row of packet.artifacts) if (await hashProductProductionValueV2(row.payload) !== row.contentHash) fail(new SfProjectCopyText("/source_cd562f2c029a2638e902adde",'来源或候选内容与冻结 hash 不一致'))
  const result: ReviewInput = {schema: 'storyforge.chat-opening-review-inputs', version: 1, buildNumber: packet.buildNumber,
    artifacts: packet.artifacts, references: referenceIndex(buildChatOpeningReviewReferencesV1(source, candidates))}
  return JSON.stringify(result)
}

/** The same derived catalog must have reached the actual registered input;
 * recompiling from newer DB data cannot repair a stale/missing disclosure. */
export function assertChatOpeningReviewReferencesDeliveredV1(input: ProductProductionTaskExecutionInputV1, source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1): void {
  const packets = input.contextText.split(/\n\s*\n/g).flatMap(segment => {
    try {const row = JSON.parse(segment); return row?.schema === 'storyforge.chat-opening-review-inputs' ? [row as ReviewInput] : []} catch {return []}
  })
  if (packets.length !== 1) fail(new SfProjectCopyText("/source_1d820946142670fe0233d95f",'缺少本次实际交付的唯一引用目录'))
  const packet = packets[0]
  if (packet.version !== 1 || packet.buildNumber !== input.buildNumber
    || canonicalProductProductionJsonV2(packet.references) !== canonicalProductProductionJsonV2(referenceIndex(buildChatOpeningReviewReferencesV1(source, candidates)))
    || canonicalProductProductionJsonV2(packet.artifacts.find(row => row.artifactKey === 'design.game')?.payload) !== canonicalProductProductionJsonV2(source)
    || canonicalProductProductionJsonV2(packet.artifacts.find(row => row.artifactKey === 'content.chat-candidates')?.payload) !== canonicalProductProductionJsonV2(candidates)) fail(new SfProjectCopyText("/source_f7101d30a8e73adefeadafb7",'实际交付与冻结来源或候选不一致'))
}
