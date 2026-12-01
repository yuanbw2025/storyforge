import { shortNovelChapterTitleV1 } from './defaults'
import { shortNovelTranslatorV1, shortNovelModelCardV1 } from '../../i18n/short-novel'
import { ShortNovelMessageErrorV1 } from '../../i18n/short-novel'
import type { AssembleContextInput } from '../registry/types'
import { db } from '../db/schema'
import { htmlToPlainText } from '../utils/html'
import { buildShortNovelManuscriptSnapshotV1, ensureShortNovelProductionV1 } from './service'

async function isApplicableShortNovelScope(input: AssembleContextInput): Promise<boolean> {
  if (!input.scope) return false
  const work = await db.works.get(input.scope.workId)
  if (!work) return false
  if (work.projectId !== input.scope.projectId || work.worldId !== input.scope.worldId) {
    throw new ShortNovelMessageErrorV1('context_isApplicableShortNovelScope_fcd3dd')
  }
  return work.kind === 'novel' && work.novelProfile === 'short'
}

export async function readShortNovelProductionContextV1(input: AssembleContextInput): Promise<string> {
  const locale = input.locale ?? 'zh-CN', t = shortNovelTranslatorV1(locale)
  if (!input.scope || !await isApplicableShortNovelScope(input)) return ''
  const production = await ensureShortNovelProductionV1(input.scope, locale)
  return [
    t('context_readShortNovelProductionContextV1_b328c1'),
    t('context_readShortNovelProductionContextV1_404588', { p0: production.phase, p1: String(production.revision) }),
    production.brief ? t('context_readShortNovelProductionContextV1_8f3925', { p0: JSON.stringify(production.brief) }) : t('context_readShortNovelProductionContextV1_e6eabc'),
    production.storyDesign ? t('context_readShortNovelProductionContextV1_42f7fd', { p0: JSON.stringify(production.storyDesign) }) : t('context_readShortNovelProductionContextV1_27a79e'),
    production.latestReview ? t('context_readShortNovelProductionContextV1_498e8c', { p0: JSON.stringify(production.latestReview) }) : t('context_readShortNovelProductionContextV1_a0c087'),
  ].join('\n')
}

export async function readShortNovelManuscriptContextV1(input: AssembleContextInput): Promise<string> {
  const locale = input.locale ?? 'zh-CN', t = shortNovelTranslatorV1(locale)
  if (!input.scope || !await isApplicableShortNovelScope(input)) return ''
  const snapshot = await buildShortNovelManuscriptSnapshotV1(input.scope)
  return [
    t('context_readShortNovelManuscriptContextV1_14c6a2'),
    t('context_readShortNovelManuscriptContextV1_967131', { p0: snapshot.work.title, p1: String(snapshot.work.targetWordCount), p2: snapshot.manuscriptHash }),
    ...snapshot.chapters.map((chapter,index) => [
      t('context_readShortNovelManuscriptContextV1_493d4c', { p0: chapter.stableKey, p1: shortNovelChapterTitleV1(locale, snapshot, index), p2: String(chapter.wordCount) }),
      t('context_readShortNovelManuscriptContextV1_520d3f', { p0: shortNovelModelCardV1(locale, chapter.summary) || t('unfilled') }),
      t('context_readShortNovelManuscriptContextV1_26cba2', { p0: chapter.contentHtml ? htmlToPlainText(chapter.contentHtml) : t('unwritten') }),
    ].join('\n')),
  ].join('\n\n')
}
