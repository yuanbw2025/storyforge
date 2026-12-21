import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { countWords } from '../utils/html'

export interface ProseLengthExpectationV1 {
  version: 1
  source: 'author' | 'parameter'
  min: number | null
  max: number | null
  target: number | null
}

export interface ProseLengthObservationV1 {
  version: 1
  wordCount: number
  status: 'unspecified' | 'within' | 'short' | 'long' | 'truncated'
  finishReason: string | null
  expectation: ProseLengthExpectationV1 | null
  message: string | null
}

/** A declared range is exact. A single target uses a visible 20% advisory
 * tolerance; literary quality and acceptance remain author decisions. */
export function proseLengthExpectationV1(authorRequest: string, parameter?: unknown): ProseLengthExpectationV1 | null {
  const valid = (number: number) => Number.isSafeInteger(number) && number > 0
  // Only explicit request clauses are length controls. A character's letter,
  // a quotation or a report about a previous chapter is narrative input.
  const leading = '(?:^|[。！？\\n，,；;])\\s*(?:请\\s*)?(?:(?:本轮|本章|正文|这章|章节)\\s*(?:请\\s*)?)?'
  const declaration = '(?:(?:字数|篇幅|目标字数|目标篇幅|目标|长度)(?:\\s|[:：]|请|为|是|要求|控制在|约|大约){0,6}|(?:只写|续写|写|生成)(?:\\s|约|大约|大概|一段|一章|正文|本章|总计|一共){0,6})'
  const expression = (body: string, required = false) => new RegExp(leading + (required ? declaration : `(?:${declaration})?`) + '\\s*' + body, 'g')
  const lastMatch = (expression: RegExp) => {
    const matches = [...authorRequest.matchAll(expression)]
    return matches[matches.length - 1]
  }
  const range = lastMatch(expression('(\\d+)\\s*(?:[-~～—]|到|至)\\s*(\\d+)\\s*字'))
  if (range) {
    const min = Number(range[1]); const max = Number(range[2])
    if (valid(min) && valid(max) && min <= max) return { version: 1, source: 'author', min, max, target: null }
  }
  const cap = lastMatch(expression('(?:不超过|不要超过|不得超过|最多|至多)\\s*(\\d+)\\s*字'))
  if (cap && valid(Number(cap[1]))) return { version: 1, source: 'author', min: null, max: Number(cap[1]), target: null }
  const floor = lastMatch(expression('(?:不少于|至少|最低)\\s*(\\d+)\\s*字'))
  if (floor && valid(Number(floor[1]))) return { version: 1, source: 'author', min: Number(floor[1]), max: null, target: null }
  const targetMatch = lastMatch(expression('(\\d+)\\s*字(?!\\s*的(?:信|纸条|短信|标语))', true))
  const number = targetMatch ? Number(targetMatch[1]) : Number(parameter)
  if (!valid(number)) return null
  // Calculate the existing 20% tolerance exactly, without rounding an unsafe ceiling.
  const target = BigInt(number)
  const min = Number(target * 4n / 5n)
  const max = (target * 6n + 4n) / 5n
  if (max > BigInt(Number.MAX_SAFE_INTEGER)) throw new SfProjectCopyError("/source_3ecfe8d3d738542557bbadc7", '正文篇幅目标的提示范围超出安全整数范围。')
  return { version: 1, source: targetMatch ? 'author' : 'parameter', min: Math.max(1, min), max: Number(max), target: number }
}

export function observeProseLengthV1(text: string, expectation: ProseLengthExpectationV1 | null, finishReason: string | null = null): ProseLengthObservationV1 {
  return lengthObservationForCount(countWords(text), expectation, finishReason)
}

function lengthObservationForCount(wordCount: number, expectation: ProseLengthExpectationV1 | null, finishReason: string | null, locale?: LangCode): ProseLengthObservationV1 {
  const status = finishReason === 'length' ? 'truncated'
    : !expectation ? 'unspecified'
    : expectation.min != null && wordCount < expectation.min ? 'short'
    : expectation.max != null && wordCount > expectation.max ? 'long' : 'within'
  const requirement = expectation?.target != null ? ((p0, p1, p2) => formatProjectCopyText(locale, '/source_7056d9247d18dd4b5ec96ba3', `目标约 ${p0} 字（提示范围 ${p1}～${p2}）`, { p0, p1, p2 }))(`${(expectation.target)}`, `${(expectation.min)}`, `${(expectation.max)}`)
    : expectation?.min != null && expectation.max != null ? ((p0, p1) => formatProjectCopyText(locale, '/source_f702f01733b9afd1c5ed27c2', `要求 ${p0}～${p1} 字`, { p0, p1 }))(`${(expectation.min)}`, `${(expectation.max)}`)
    : expectation?.min != null ? ((p0) => formatProjectCopyText(locale, '/source_8b5abf4e096d1c8311953fea', `要求不少于 ${p0} 字`, { p0 }))(`${(expectation.min)}`) : ((p0) => formatProjectCopyText(locale, '/source_fa2743814f1b70d0b5a1fe30', `要求不超过 ${p0} 字`, { p0 }))(`${(expectation?.max)}`)
  const message = status === 'truncated' ? ((p0) => formatProjectCopyText(locale, '/source_37a466b55e2d0f2ed5dc24b5', `模型因输出上限停止，当前 ${p0} 字，正文可能尚未完成。请保留当前稿，检查停笔位置后再决定续写或修改要求；没有自动重发。`, { p0 }))(`${(wordCount)}`)
    : status === 'short' || status === 'long' ? ((p0, p1, p2) => formatProjectCopyText(locale, '/source_4d7c45744b75e26d813fec01', `${p0}，当前 ${p1} 字，${p2}。这是篇幅提示，不能据此判断文学质量；请检查场景任务，再决定采用或修改。`, { p0, p1, p2 }))(`${(requirement)}`, `${(wordCount)}`, `${(status === 'short' ? formatProjectCopyText(locale, '/source_d1c688761492582f7d319c2a', '篇幅不足') : formatProjectCopyText(locale, '/source_5e43cce19bc6d1cd712f1c2c', '篇幅偏长'))}`) : null
  return { version: 1, wordCount, status, finishReason, expectation: expectation ? { ...expectation } : null, message }
}

export function presentProseLengthMessageV1(row: ProseLengthObservationV1, locale: LangCode): string | null {
  const { wordCount, expectation, finishReason } = row
  const saved = lengthObservationForCount(wordCount, expectation, finishReason)
  if (saved.status !== row.status || saved.message !== row.message) return row.message
  return lengthObservationForCount(wordCount, expectation, finishReason, locale).message
}

export function parseProseLengthObservationV1(value: unknown): ProseLengthObservationV1 {
  const row = value as ProseLengthObservationV1
  const exact = (value: unknown, keys: string[]) => !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).sort().join('|') === keys.sort().join('|')
  if (!exact(row, ['version', 'wordCount', 'status', 'finishReason', 'expectation', 'message'])
    || row.version !== 1 || !Number.isSafeInteger(row.wordCount) || row.wordCount < 0
    || !['unspecified', 'within', 'short', 'long', 'truncated'].includes(row.status)
    || (row.finishReason !== null && (typeof row.finishReason !== 'string' || row.finishReason.length > 100))
    || (row.message !== null && (typeof row.message !== 'string' || row.message.length > 2000))) throw new SfProjectCopyError("/source_c9516e3c49d6a2be5480bbba", '正文篇幅记录无效。')
  if (row.expectation !== null) {
    const exp = row.expectation
    if (!exact(exp, ['version', 'source', 'min', 'max', 'target']) || exp.version !== 1 || !['author', 'parameter'].includes(exp.source)
      || [exp.min, exp.max, exp.target].some(number => number !== null && (!Number.isSafeInteger(number) || number <= 0))
      || (exp.min === null && exp.max === null)
      || (exp.min !== null && exp.max !== null && exp.min > exp.max)) throw new SfProjectCopyError("/source_999e48f886db98d43dc34003", '正文篇幅要求无效。')
  }
  const expected = lengthObservationForCount(row.wordCount, row.expectation, row.finishReason)
  if (row.status !== expected.status || row.message !== expected.message) throw new SfProjectCopyError("/source_194c7e7d84641ebe5a10b50c", '正文篇幅记录与计数不一致。')
  return expected
}
