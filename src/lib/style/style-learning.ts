import { htmlToPlainText } from '../utils/html'
import type { Chapter } from '../types/outline'
import type {
  StyleCalibrationFeedback,
  StyleCalibrationVerdict,
  StyleRevisionPair,
} from '../types/user-style'

export const MAX_STYLE_REVISION_PAIRS = 8
export const MAX_INJECTED_STYLE_PAIRS = 3

export function isStyleLearningChapter(chapter: Pick<Chapter, 'status' | 'content'>): boolean {
  return ['revised', 'polished', 'final'].includes(chapter.status) && Boolean(chapter.content?.trim())
}

function parseArray<T>(value: string | undefined): T[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed as T[] : []
  } catch {
    return []
  }
}

export function parseStyleRevisionPairs(value: string | undefined): StyleRevisionPair[] {
  return parseArray<StyleRevisionPair>(value).filter(pair =>
    !!pair
    && typeof pair.id === 'string'
    && typeof pair.chapterTitle === 'string'
    && typeof pair.beforeText === 'string'
    && typeof pair.afterText === 'string'
    && typeof pair.capturedAt === 'number'
    && Number.isFinite(pair.capturedAt),
  )
}

export function parseStyleCalibrationFeedback(value: string | undefined): StyleCalibrationFeedback[] {
  return parseArray<StyleCalibrationFeedback>(value).filter(item =>
    !!item
    && typeof item.id === 'string'
    && (item.verdict === 'closer' || item.verdict === 'needs-adjustment')
    && typeof item.note === 'string'
    && typeof item.createdAt === 'number'
    && Number.isFinite(item.createdAt),
  )
}

function normalizePlainText(value: string): string {
  const plain = /<[^>]+>/.test(value) ? htmlToPlainText(value) : value
  return plain
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function stableHash(value: string): string {
  let hash = 2166136261
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

export function createStyleRevisionPair(input: {
  sourceChapterId?: number | null
  chapterTitle: string
  beforeText: string
  afterText: string
  authorNote?: string
  capturedAt?: number
}): StyleRevisionPair | null {
  const before = normalizePlainText(input.beforeText)
  const after = normalizePlainText(input.afterText)
  if (!before || !after || before === after) return null

  const beforeText = before
  const afterText = after
  const capturedAt = input.capturedAt ?? Date.now()
  return {
    id: `${input.sourceChapterId ?? 'manual'}-${stableHash(`${beforeText}\0${afterText}`)}`,
    sourceChapterId: input.sourceChapterId ?? null,
    chapterTitle: input.chapterTitle.trim() || '未命名样本',
    beforeText,
    afterText,
    authorNote: input.authorNote?.trim() || undefined,
    capturedAt,
  }
}

export function upsertStyleRevisionPair(
  pairs: readonly StyleRevisionPair[],
  pair: StyleRevisionPair,
): StyleRevisionPair[] {
  return [
    ...pairs.filter(item => item.id !== pair.id),
    pair,
  ]
    .sort((left, right) => right.capturedAt - left.capturedAt)
}

export function selectStyleFewShotPairs(
  pairs: readonly StyleRevisionPair[],
  limit = Number.POSITIVE_INFINITY,
): StyleRevisionPair[] {
  return [...pairs]
    .filter(pair => pair.beforeText.trim() && pair.afterText.trim())
    .sort((left, right) =>
      Number(!!right.authorNote?.trim()) - Number(!!left.authorNote?.trim())
      || right.capturedAt - left.capturedAt,
    )
    .slice(0, Math.max(0, limit))
}

export function formatStyleFewShotPairs(
  pairs: readonly StyleRevisionPair[],
  limit = Number.POSITIVE_INFINITY,
): string {
  const selected = selectStyleFewShotPairs(pairs, limit)
  if (!selected.length) return ''
  return selected.map((pair, index) => [
    `【改稿对照 ${index + 1}·${pair.chapterTitle}】`,
    `改前：${pair.beforeText}`,
    `改后：${pair.afterText}`,
    pair.authorNote?.trim()
      ? `作者说明：${pair.authorNote.trim()}`
      : '',
  ].filter(Boolean).join('\n')).join('\n\n')
}

export function createStyleCalibrationFeedback(input: {
  verdict: StyleCalibrationVerdict
  note: string
  sourceText: string
  resultText: string
  createdAt?: number
}): StyleCalibrationFeedback {
  const sourceExcerpt = normalizePlainText(input.sourceText)
  const resultExcerpt = normalizePlainText(input.resultText)
  const createdAt = input.createdAt ?? Date.now()
  return {
    id: `${createdAt}-${stableHash(`${input.verdict}\0${input.note}\0${sourceExcerpt}\0${resultExcerpt}`)}`,
    verdict: input.verdict,
    note: input.note.trim(),
    sourceExcerpt,
    resultExcerpt,
    createdAt,
  }
}

export function formatStyleCalibrationFeedback(
  feedback: readonly StyleCalibrationFeedback[],
  limit = Number.POSITIVE_INFINITY,
): string {
  return [...feedback]
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, Math.max(0, limit))
    .map(item =>
      `- ${item.verdict === 'closer' ? '接近作者风格' : '仍需调整'}：${
        item.note.trim() || '作者未补充文字说明'
      }`,
    )
    .join('\n')
}
