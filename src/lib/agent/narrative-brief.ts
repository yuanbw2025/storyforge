import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { sha256 } from '@noble/hashes/sha2.js'
import type { LangCode } from '../../i18n/catalog'
import { NARRATIVE_BRIEF_CATALOGS, narrativeBriefTranslatorV1, type NarrativeBriefMessagesV1 } from '../../i18n/narrative-brief-source'
import type { ContextGatewayExecutionV1 } from '../context-gateway/execution'
import type { AssembleContextResult } from '../registry/types'
import {
  parseCreativeAssumptionV1,
  type CreativeAssumptionV1,
} from './creative-reliability'

export const NARRATIVE_BRIEF_FIELD_KEYS = [
  'protagonistDesire',
  'obstacle',
  'stakes',
  'requiredChoice',
  'entryState',
  'exitChange',
  'nextPressure',
] as const

export type NarrativeBriefFieldKeyV1 = typeof NARRATIVE_BRIEF_FIELD_KEYS[number]

export interface NarrativeBriefV1 {
  version: 1
  creativeGoal: string
  protagonistDesire: string
  obstacle: string
  stakes: string
  requiredChoice: string
  entryState: string
  exitChange: string
  nextPressure: string
  mustHonor: string[]
  mustNotReveal: string[]
  creativeFreedom: string[]
  assumptions: CreativeAssumptionV1[]
}

const OPEN_PREFIX = NARRATIVE_BRIEF_CATALOGS['zh-CN'].openPrefix
const MAX_FIELD_CHARS = 2_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function assertExactKeys(value: Record<string, unknown>, expected: readonly string[]): void {
  const actual = Object.keys(value)
  if (actual.length !== expected.length || actual.some(key => !expected.includes(key))) {
    throw ((sfErrorP04) => new SfProjectCopyError("/source_0794499f9c90926f8a1d94d6", `叙事任务合同字段必须严格为 ${sfErrorP04}。`, {p0: sfErrorP04}))(`${(expected.join('、'))}`)
  }
}

function readString(value: unknown, label: string, _maxChars = MAX_FIELD_CHARS): string {
  if (typeof value !== 'string' || !value.trim()) throw ((sfErrorP03) => new SfProjectCopyError("/source_d309958a4ee1bba89eced05a", `${sfErrorP03} 必须是非空字符串。`, {p0: sfErrorP03}))(`${(label)}`)
  const normalized = value.trim()
  return normalized
}

function readStringArray(value: unknown, label: string, max = 50): string[] {
  if (!Array.isArray(value) || value.length > max) throw ((sfErrorP02, sfErrorP1) => new SfProjectCopyError("/source_cdf62ccc71861c3fe837abf0", `${sfErrorP02} 必须是最多 ${sfErrorP1} 项的数组。`, {p0: sfErrorP02, p1: sfErrorP1}))(`${(label)}`, `${(max)}`)
  const result = value.map((item, index) => readString(item, `${label}[${index}]`))
  if (new Set(result).size !== result.length) throw ((sfErrorP0) => new SfProjectCopyError("/source_675cd006045b1296f82d8fc7", `${sfErrorP0} 不能有重复项。`, {p0: sfErrorP0}))(`${(label)}`)
  return result
}

export function parseNarrativeBriefV1(value: unknown): NarrativeBriefV1 {
  if (!isRecord(value)) throw new SfProjectCopyError("/source_1375ba4a9aff1e4790ff4f40", '叙事任务合同必须是对象。')
  assertExactKeys(value, [
    'version', 'creativeGoal', 'protagonistDesire', 'obstacle', 'stakes',
    'requiredChoice', 'entryState', 'exitChange', 'nextPressure', 'mustHonor',
    'mustNotReveal', 'creativeFreedom', 'assumptions',
  ])
  if (value.version !== 1) throw new SfProjectCopyError("/source_6ed14b99d76c3bc07bd277eb", '叙事任务合同版本不支持。')
  if (!Array.isArray(value.assumptions) || value.assumptions.length > 100) {
    throw new SfProjectCopyError("/source_59ac9157a4508877c3f5ca04", '叙事任务合同 assumptions 必须是最多 100 项的数组。')
  }
  const assumptions = value.assumptions.map(parseCreativeAssumptionV1)
  if (assumptions.some(assumption => assumption.status !== 'provisional')) {
    throw new SfProjectCopyError("/source_fd9f618a98b753e995b12e64", '运行时叙事任务只能携带 provisional 假设。')
  }
  if (new Set(assumptions.map(assumption => assumption.id)).size !== assumptions.length) {
    throw new SfProjectCopyError("/source_e28b4e0a4adc198581120ca3", '叙事任务合同 assumptions 不能有重复身份。')
  }
  return {
    version: 1,
    creativeGoal: readString(value.creativeGoal, 'creativeGoal', 8_000),
    protagonistDesire: readString(value.protagonistDesire, 'protagonistDesire'),
    obstacle: readString(value.obstacle, 'obstacle'),
    stakes: readString(value.stakes, 'stakes'),
    requiredChoice: readString(value.requiredChoice, 'requiredChoice'),
    entryState: readString(value.entryState, 'entryState'),
    exitChange: readString(value.exitChange, 'exitChange'),
    nextPressure: readString(value.nextPressure, 'nextPressure'),
    mustHonor: readStringArray(value.mustHonor, 'mustHonor'),
    mustNotReveal: readStringArray(value.mustNotReveal, 'mustNotReveal'),
    creativeFreedom: readStringArray(value.creativeFreedom, 'creativeFreedom'),
    assumptions,
  }
}

function sourceText(assembled: AssembleContextResult, key: string): string {
  const index = assembled.included.indexOf(key)
  return index < 0 ? '' : assembled.segments[index]?.content ?? ''
}

function gatewayResourceText(assembled: AssembleContextResult, kinds: readonly string[]): string {
  const packet = sourceText(assembled, 'ragSelection')
  if (!packet) return ''
  return packet.split(/(?=【)/g)
    .filter(block => kinds.some(kind => block.startsWith(`【${kind}｜`)))
    .join('\n\n')
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function labeledValue(text: string, labels: readonly string[]): string {
  for (const label of labels) {
    const match = text.match(new RegExp(`(?:^|[；\\n])${escapeRegExp(label)}：([^；\\n]+)`, 'm'))
    if (match?.[1]?.trim()) return match[1].trim()
  }
  return ''
}

function firstContentLine(text: string): string {
  return text.split('\n')
    .map(line => line.trim())
    .find(line => line && !line.startsWith('【'))
    ?? ''
}

/** Read only an exact field already present in the model's delivered packet.
 * Translated display labels never identify a source or grant a new read. */
function deliveredGatewayField(input: {
  assembled: AssembleContextResult
  gateway?: Pick<ContextGatewayExecutionV1, 'contextPacket' | 'sourceSnapshots'>
}, table: string, field: string): string {
  const gateway = input.gateway
  if (!gateway?.contextPacket.content || !input.assembled.text.includes(gateway.contextPacket.content)) return ''
  for (const snapshot of gateway.sourceSnapshots ?? []) {
    if (typeof snapshot.content !== 'string' || !snapshot.resourceKey?.endsWith(':field:' + field) || snapshot.sourceRefs?.length !== 1) continue
    const ref = snapshot.sourceRefs[0]
    if (ref.table !== table || ref.field !== field || !gateway.contextPacket.content.includes(snapshot.content)) continue
    const admitted = gateway.contextPacket.sourceRefs.some(value => value.table === ref.table && value.recordId === ref.recordId
      && value.field === ref.field && value.revision === ref.revision && value.contentHash === ref.contentHash
      && value.anchor?.start === ref.anchor?.start && value.anchor?.end === ref.anchor?.end && value.anchor?.quoteHash === ref.anchor?.quoteHash)
    const contentHash = Array.from(sha256(new TextEncoder().encode(snapshot.content)), byte => byte.toString(16).padStart(2, '0')).join('')
    if (admitted && contentHash === ref.contentHash) return snapshot.content.trim().slice(0, MAX_FIELD_CHARS)
  }
  return ''
}

/**
 * Builds a per-run narrative task only from text already delivered by
 * CONTEXT_SOURCES. It never performs a side read and never promotes an open
 * field to Canon; missing semantics remain explicit creative freedom.
 */
export function buildNarrativeBriefV1(input: {
  authorRequest: string
  assembled: AssembleContextResult
  locale?: LangCode
  messages?: NarrativeBriefMessagesV1
  gateway?: Pick<ContextGatewayExecutionV1, 'contextPacket' | 'sourceSnapshots'>
  inheritedAssumptions?: readonly CreativeAssumptionV1[]
}): NarrativeBriefV1 {
  const locale = input.locale ?? 'zh-CN', t = narrativeBriefTranslatorV1(locale, input.messages)
  const field = (table: string, name: string) => input.locale === undefined ? '' : deliveredGatewayField(input, table, name)
  const opened = new Set<NarrativeBriefFieldKeyV1>()
  const open = (key: NarrativeBriefFieldKeyV1) => { opened.add(key); return t('openPrefix') + t(`open_${key}`) }
  const storyCore = sourceText(input.assembled, 'storyCore')
    || gatewayResourceText(input.assembled, ['story-core-field'])
  const characters = sourceText(input.assembled, 'characters')
    || gatewayResourceText(input.assembled, ['character'])
  const chapterOutline = sourceText(input.assembled, 'chapterOutline')
    || gatewayResourceText(input.assembled, ['outline-node'])
  const detailedOutline = sourceText(input.assembled, 'detailedOutline')
    || gatewayResourceText(input.assembled, ['detailed-outline'])
  const storyArcs = sourceText(input.assembled, 'storyArcs')
    || gatewayResourceText(input.assembled, ['story-arc', 'storyline-progress'])
  const worldview = sourceText(input.assembled, 'worldview')
    || gatewayResourceText(input.assembled, ['world', 'worldview-field', 'world-link'])

  const desire = field('characters', 'motivation') || labeledValue(characters, ['目标(短/长期)', '动机/欲望'])
  const centralConflict = field('storyCores', 'centralConflict') || labeledValue(storyCore, ['核心冲突'])
    || labeledValue(worldview, ['矛盾冲突'])
  const stakes = labeledValue(storyCore, ['代价', '风险'])
  const choice = (input.locale === undefined ? /决定|选择|是否|抉择/ : /决定|选择|是否|抉择|\b(?:decid\w*|choos\w*|choice|whether|décid\w*|choisi\w*|choix|entscheid\w*|scelt\w*|scegli\w*|eleg\w*|elecci[oó]n)\b/iu).test(centralConflict) ? centralConflict : ''
  const entry = field('outlineNodes', 'summary') || firstContentLine(chapterOutline)
    || firstContentLine(detailedOutline)
    || firstContentLine(storyArcs)
  const mustHonor = [
    field('storyCores', 'logline') || labeledValue(storyCore, ['一句话故事']),
    centralConflict,
    field('worldviews', 'worldOrigin') || labeledValue(worldview, ['世界来源', '世界规则', '规则']),
  ].filter(Boolean)
  const values: Pick<NarrativeBriefV1, NarrativeBriefFieldKeyV1> = {
    protagonistDesire: desire || open('protagonistDesire'),
    obstacle: centralConflict || open('obstacle'),
    stakes: stakes || open('stakes'),
    requiredChoice: choice || open('requiredChoice'),
    entryState: entry || open('entryState'),
    exitChange: open('exitChange'),
    nextPressure: open('nextPressure'),
  }
  const creativeFreedom = NARRATIVE_BRIEF_FIELD_KEYS
    .filter(key => input.locale === undefined ? values[key].startsWith(OPEN_PREFIX) : opened.has(key))
    .map(key => t('freedomRule', { label: t(`label_${key}`) }))

  return parseNarrativeBriefV1({
    version: 1,
    creativeGoal: input.authorRequest.trim() || t('defaultGoal'),
    ...values,
    mustHonor: [...new Set(mustHonor)],
    mustNotReveal: [t('notRevealRule')],
    creativeFreedom,
    assumptions: mergeProvisionalAssumptionsV1(input.inheritedAssumptions ?? []),
  })
}

export function mergeProvisionalAssumptionsV1(
  ...groups: ReadonlyArray<readonly CreativeAssumptionV1[]>
): CreativeAssumptionV1[] {
  const byText = new Map<string, CreativeAssumptionV1>()
  for (const assumption of groups.flat()) {
    const parsed = parseCreativeAssumptionV1(assumption)
    if (parsed.status !== 'provisional') continue
    const key = parsed.text.trim().replace(/\s+/g, ' ')
    if (!byText.has(key)) byText.set(key, parsed)
  }
  return [...byText.values()].slice(0, 100)
}

export function formatNarrativeBriefForPromptV1(brief: NarrativeBriefV1, locale: LangCode = 'zh-CN', messages?: NarrativeBriefMessagesV1): string {
  const t = narrativeBriefTranslatorV1(locale, messages)
  return [t('header'), t('creativeGoal', { value: brief.creativeGoal }),
    ...NARRATIVE_BRIEF_FIELD_KEYS.map(key => t(key, { value: brief[key] })),
    brief.mustHonor.length ? t('mustHonor', { value: brief.mustHonor.join('\n- ') }) : '',
    brief.mustNotReveal.length ? t('mustNotReveal', { value: brief.mustNotReveal.join('\n- ') }) : '',
    brief.assumptions.length ? t('assumptions', { value: brief.assumptions.map(item => item.text).join('\n- ') }) : '',
    brief.creativeFreedom.length ? t('freedom', { value: brief.creativeFreedom.join('\n- ') }) : '', t('close'),
  ].filter(Boolean).join('\n')
}
