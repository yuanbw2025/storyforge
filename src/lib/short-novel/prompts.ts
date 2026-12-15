import { ShortNovelMessageErrorV1, shortNovelTranslatorV1 } from '../../i18n/short-novel'
import type { LangCode } from '../../i18n/catalog'
import type { ChatMessage, ShortNovelReviewIssueV1 } from '../types'
import { SHORT_NOVEL_CONTRACT_KEYS } from './contracts'

export type ShortNovelArtifactKindV1 = 'brief' | 'story-design' | 'scene-plan' | 'chapter-draft' | 'continuity-review' | 'targeted-rewrite'

const ROLE: Record<ShortNovelArtifactKindV1, import('../../i18n/short-novel').ShortNovelMessageKey> = {
  brief: 'prompt_text_82babf',
  'story-design': 'prompt_text_a53637',
  'scene-plan': 'prompt_text_aed464',
  'chapter-draft': 'prompt_text_a15246',
  'continuity-review': 'prompt_text_a97dfe',
  'targeted-rewrite': 'prompt_text_4a2b3f',
}

function common(kind: ShortNovelArtifactKindV1, context: string, authorInstruction: string, locale: LangCode): string {
  const t = shortNovelTranslatorV1(locale)
  return [
    t(ROLE[kind]),
    t('prompt_common_fd28f7'),
    t('prompt_common_109d6b'),
    t('prompt_common_3bb6bd'),
    t('prompt_common_2dcbba'),
    t('prompt_common_6d5ece'),
    t('prompt_common_d525a1'),
    authorInstruction.trim() ? t('authorConstraints', { p0: authorInstruction.trim() }) : t('prompt_common_6f4b55'),
    t('registeredContext', { p0: context }),
    t('prompt_common_4ba896'),
    t('prompt_common_5eb0fc'),
  ].join('\n\n')
}

export function buildShortNovelPromptV1(input: {
  kind: ShortNovelArtifactKindV1
  locale?: LangCode
  context: string
  authorInstruction: string
  planTarget?: { words: number; chapters: number }
  chapterKey?: string
  issue?: ShortNovelReviewIssueV1
}): ChatMessage[] {
  const locale = input.locale ?? 'zh-CN', t = shortNovelTranslatorV1(locale)
  const system = common(input.kind, input.context, input.authorInstruction, locale)
  let objective: string
  if (input.kind === 'brief') {
    objective = t('prompt_buildShortNovelPromptV1_8ea4d5', { p0: SHORT_NOVEL_CONTRACT_KEYS.BRIEF_KEYS.join(', ') })
  } else if (input.kind === 'story-design') {
    objective = t('prompt_buildShortNovelPromptV1_08b95a', { p0: SHORT_NOVEL_CONTRACT_KEYS.DESIGN_KEYS.join(', ') })
  } else if (input.kind === 'scene-plan') {
    if (!input.planTarget) throw new ShortNovelMessageErrorV1('promptPlanTargetMissing')
    const { words, chapters } = input.planTarget
    const average = Math.floor(words / chapters)
    objective = t('prompt_buildShortNovelPromptV1_7c2af1', {
      p0: SHORT_NOVEL_CONTRACT_KEYS.PLAN_KEYS.join(', '),
      p1: String(average), p2: String(chapters), p3: String(words),
    })
  } else if (input.kind === 'chapter-draft') {
    objective = t('prompt_buildShortNovelPromptV1_795b83', { p0: String(input.chapterKey), p1: SHORT_NOVEL_CONTRACT_KEYS.DRAFT_KEYS.join(', '), p2: String(input.chapterKey) })
  } else if (input.kind === 'continuity-review') {
    objective = t('prompt_buildShortNovelPromptV1_7e4d81', { p0: SHORT_NOVEL_CONTRACT_KEYS.ISSUE_KEYS.join(', ') })
  } else {
    objective = t('prompt_buildShortNovelPromptV1_78ba94', { p0: String(input.chapterKey), p1: SHORT_NOVEL_CONTRACT_KEYS.DRAFT_KEYS.join(', '), p2: String(input.chapterKey), p3: JSON.stringify(input.issue) })
  }
  return [{ role: 'system', content: system }, { role: 'user', content: objective }]
}
