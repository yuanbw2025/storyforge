import { ShortNovelMessageErrorV1 } from '../../i18n/short-novel'
import {
  SHORT_NOVEL_MAX_WORDS,
  SHORT_NOVEL_MIN_WORDS,
} from '../workspace/work-kind'
import type {
  ShortNovelBriefV1,
  ShortNovelChapterDraftV1,
  ShortNovelChapterPlanV1,
  ShortNovelReviewV1,
  ShortNovelStoryDesignV1,
} from '../types'

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ShortNovelMessageErrorV1('contract_record_7ea8d9', { p0: label })
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, keys: readonly string[], label: string): void {
  const actual = Object.keys(value)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw new ShortNovelMessageErrorV1('contract_exact_78046b', { p0: label })
  }
}

/** Non-empty text validation without a per-field character quota: field
 * length follows the task material. Identity labels (title, stableKey) keep
 * their short-label bounds because they are structural, not content. */
function text(value: unknown, label: string, _max?: number): string {
  if (typeof value !== 'string' || !value.trim()) throw new ShortNovelMessageErrorV1('contract_text_d51326', { p0: label })
  return value.trim()
}

/** Non-empty string arrays without entry-count quotas: list length follows
 * the manuscript and review findings. */
function strings(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) {
    throw new ShortNovelMessageErrorV1('contract_strings_cc5e64', { p0: label })
  }
  return value.map(item => item.trim())
}

const BRIEF_KEYS = ['version', 'premise', 'coreChange', 'dominantEmotion', 'pointOfView', 'tense', 'audience', 'storyPromise', 'mustKeep', 'forbidden', 'targetWordCount', 'chapterCount'] as const
const DESIGN_KEYS = ['version', 'protagonist', 'desire', 'pressure', 'escalation', 'irreversibleTurn', 'climaxChoice', 'endingImage', 'aftertaste', 'thematicQuestion'] as const
const PLAN_KEYS = ['stableKey', 'order', 'title', 'purpose', 'viewpoint', 'openingPressure', 'conflict', 'turn', 'exitState', 'targetWordCount'] as const
const REVIEW_KEYS = ['version', 'summary', 'strengths', 'issues'] as const
const ISSUE_KEYS = ['stableKey', 'severity', 'category', 'chapterKeys', 'evidence', 'problem', 'suggestion', 'status'] as const
const DRAFT_KEYS = ['version', 'chapterKey', 'title', 'content'] as const

export function parseShortNovelBriefV1(value: unknown): ShortNovelBriefV1 {
  const row = record(value, 'Brief'); exact(row, BRIEF_KEYS, 'Brief')
  if (row.version !== 1) throw new ShortNovelMessageErrorV1('contract_parseShortNovelBriefV1_b61d24')
  const pointOfView = row.pointOfView
  const tense = row.tense
  if (!['first-person', 'third-limited', 'third-omniscient'].includes(String(pointOfView))) throw new ShortNovelMessageErrorV1('contract_parseShortNovelBriefV1_735f57')
  if (!['past', 'present'].includes(String(tense))) throw new ShortNovelMessageErrorV1('contract_parseShortNovelBriefV1_6d919f')
  if (!Number.isInteger(row.targetWordCount) || Number(row.targetWordCount) < SHORT_NOVEL_MIN_WORDS || Number(row.targetWordCount) > SHORT_NOVEL_MAX_WORDS) throw new ShortNovelMessageErrorV1('contract_parseShortNovelBriefV1_b1fc6b')
  if (!Number.isInteger(row.chapterCount) || Number(row.chapterCount) < 3 || Number(row.chapterCount) > 8) throw new ShortNovelMessageErrorV1('contract_parseShortNovelBriefV1_26911b')
  return {
    version: 1,
    premise: text(row.premise, 'Brief.premise'),
    coreChange: text(row.coreChange, 'Brief.coreChange'),
    dominantEmotion: text(row.dominantEmotion, 'Brief.dominantEmotion'),
    pointOfView: pointOfView as ShortNovelBriefV1['pointOfView'],
    tense: tense as ShortNovelBriefV1['tense'],
    audience: text(row.audience, 'Brief.audience'),
    storyPromise: text(row.storyPromise, 'Brief.storyPromise'),
    mustKeep: strings(row.mustKeep, 'Brief.mustKeep'),
    forbidden: strings(row.forbidden, 'Brief.forbidden'),
    targetWordCount: Number(row.targetWordCount),
    chapterCount: Number(row.chapterCount),
  }
}

export function parseShortNovelStoryDesignV1(value: unknown): ShortNovelStoryDesignV1 {
  const row = record(value, 'StoryDesign'); exact(row, DESIGN_KEYS, 'StoryDesign')
  if (row.version !== 1) throw new ShortNovelMessageErrorV1('contract_parseShortNovelStoryDesignV1_5b34f0')
  return {
    version: 1,
    protagonist: text(row.protagonist, 'StoryDesign.protagonist'),
    desire: text(row.desire, 'StoryDesign.desire'),
    pressure: text(row.pressure, 'StoryDesign.pressure'),
    escalation: strings(row.escalation, 'StoryDesign.escalation'),
    irreversibleTurn: text(row.irreversibleTurn, 'StoryDesign.irreversibleTurn'),
    climaxChoice: text(row.climaxChoice, 'StoryDesign.climaxChoice'),
    endingImage: text(row.endingImage, 'StoryDesign.endingImage'),
    aftertaste: text(row.aftertaste, 'StoryDesign.aftertaste'),
    thematicQuestion: text(row.thematicQuestion, 'StoryDesign.thematicQuestion'),
  }
}

export function isShortNovelChapterBudgetV1(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

export function parseShortNovelChapterPlanV1(value: unknown): ShortNovelChapterPlanV1[] {
  if (!Array.isArray(value) || value.length < 3 || value.length > 8) throw new ShortNovelMessageErrorV1('contract_parseShortNovelChapterPlanV1_508ff8')
  const result = value.map((item, index) => {
    const row = record(item, `ChapterPlan[${index}]`); exact(row, PLAN_KEYS, `ChapterPlan[${index}]`)
    if (row.stableKey !== `chapter-${index + 1}` || row.order !== index) throw new ShortNovelMessageErrorV1('contract_parseShortNovelChapterPlanV1_3dc2f8')
    if (!isShortNovelChapterBudgetV1(row.targetWordCount)) throw new ShortNovelMessageErrorV1('contract_parseShortNovelChapterPlanV1_3e2dc5', { p0: String(index + 1) })
    return {
      stableKey: row.stableKey,
      order: index,
      title: text(row.title, `ChapterPlan[${index}].title`, 160),
      purpose: text(row.purpose, `ChapterPlan[${index}].purpose`),
      viewpoint: text(row.viewpoint, `ChapterPlan[${index}].viewpoint`, 300),
      openingPressure: text(row.openingPressure, `ChapterPlan[${index}].openingPressure`),
      conflict: text(row.conflict, `ChapterPlan[${index}].conflict`),
      turn: text(row.turn, `ChapterPlan[${index}].turn`),
      exitState: text(row.exitState, `ChapterPlan[${index}].exitState`),
      targetWordCount: Number(row.targetWordCount),
    }
  })
  if (!Number.isSafeInteger(result.reduce((sum, card) => sum + card.targetWordCount, 0))) throw new ShortNovelMessageErrorV1('contractPlanBudgetPrecision')
  return result
}

export function parseShortNovelReviewV1(value: unknown): ShortNovelReviewV1 {
  const row = record(value, 'Review'); exact(row, REVIEW_KEYS, 'Review')
  if (row.version !== 1 || !Array.isArray(row.issues)) throw new ShortNovelMessageErrorV1('contract_parseShortNovelReviewV1_48f86e')
  const seen = new Set<string>()
  const issues = row.issues.map((item, index) => {
    const issue = record(item, `Review.issues[${index}]`); exact(issue, ISSUE_KEYS, `Review.issues[${index}]`)
    const stableKey = text(issue.stableKey, `Review.issues[${index}].stableKey`, 160)
    if (seen.has(stableKey)) throw new ShortNovelMessageErrorV1('contract_parseShortNovelReviewV1_e80c90')
    seen.add(stableKey)
    if (!['critical', 'major', 'minor'].includes(String(issue.severity))) throw new ShortNovelMessageErrorV1('contract_parseShortNovelReviewV1_0ec7b4')
    if (!['causality', 'character', 'continuity', 'pacing', 'point-of-view', 'promise-payoff', 'prose'].includes(String(issue.category))) throw new ShortNovelMessageErrorV1('contract_parseShortNovelReviewV1_676860')
    if (issue.status !== 'open') throw new ShortNovelMessageErrorV1('contract_parseShortNovelReviewV1_528e7d')
    return {
      stableKey,
      severity: issue.severity as ShortNovelReviewV1['issues'][number]['severity'],
      category: issue.category as ShortNovelReviewV1['issues'][number]['category'],
      chapterKeys: strings(issue.chapterKeys, `Review.issues[${index}].chapterKeys`),
      evidence: text(issue.evidence, `Review.issues[${index}].evidence`),
      problem: text(issue.problem, `Review.issues[${index}].problem`),
      suggestion: text(issue.suggestion, `Review.issues[${index}].suggestion`),
      status: 'open' as const,
    }
  })
  return { version: 1, summary: text(row.summary, 'Review.summary'), strengths: strings(row.strengths, 'Review.strengths'), issues }
}

export function parseShortNovelChapterDraftV1(value: unknown): ShortNovelChapterDraftV1 {
  const row = record(value, 'ChapterDraft'); exact(row, DRAFT_KEYS, 'ChapterDraft')
  if (row.version !== 1 || !/^chapter-[1-8]$/.test(String(row.chapterKey))) throw new ShortNovelMessageErrorV1('contract_parseShortNovelChapterDraftV1_9afd0c')
  return { version: 1, chapterKey: String(row.chapterKey), title: text(row.title, 'ChapterDraft.title', 160), content: text(row.content, 'ChapterDraft.content') }
}

export const SHORT_NOVEL_CONTRACT_KEYS = { BRIEF_KEYS, DESIGN_KEYS, PLAN_KEYS, REVIEW_KEYS, ISSUE_KEYS, DRAFT_KEYS }
