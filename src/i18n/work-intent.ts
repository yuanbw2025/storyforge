import { GENRE_OPTIONS } from '../lib/types/project'
import type { LangCode } from './catalog'
import { createMessageDomainLocaleService } from './message-domain'
import source from './domains/work-intent/zh-CN.json'
import manifest from './catalog-source-hashes.json'
import { GENRE_METADATA, getGenreMetadata, buildGenreConstraintContext } from '../lib/ai/genre-metadata'
import { WRITING_STYLES, getWritingStyle, buildStylePromptInjection } from '../lib/ai/writing-styles'
import type { Work } from '../lib/types'
import { prepareProjectCopyLocale } from './project-copy'

const DOMAIN = 'domain:work-intent'
export const WORK_INTENT_PRESENTATION_VERSION = manifest.catalogs[DOMAIN].sourceHash
const service = createMessageDomainLocaleService(DOMAIN, source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./work-intent-catalogs')).WORK_INTENT_CATALOGS)
const chinese = source as Record<string, string>
function assertSource(key: string, expected: string): void {
  if (chinese[key] !== expected) throw new Error(`I18N_WORK_INTENT_SOURCE_STALE:${key}`)
}
/** Only known owned presets are mapped. Author strings and unknown protocol
 * IDs bypass the map; aliases and constraint order use the original resolver. */
export function assertWorkIntentPresetSources(): void {
  const workGenreKeys = Object.keys(chinese).filter(key => key.startsWith('workGenre_')).sort()
  if (JSON.stringify(workGenreKeys) !== JSON.stringify(GENRE_OPTIONS.map(option => `workGenre_${option.value}`).sort())) throw new Error('I18N_WORK_INTENT_SOURCE_STALE:workGenres')
  for (const option of GENRE_OPTIONS) assertSource(`workGenre_${option.value}`, option.label)
  for (const [prefix, rows] of [['genre', GENRE_METADATA], ['style', WRITING_STYLES]] as const) {
    const ids = rows.map(row => row.id).sort()
    if (new Set(ids).size !== ids.length) throw new Error(`I18N_WORK_INTENT_SOURCE_STALE:${prefix}_registry`)
    for (const stem of [prefix + '_', prefix + 'Label_']) {
      const keys = Object.keys(chinese).filter(key => key.startsWith(stem)).map(key => key.slice(stem.length)).sort()
      if (JSON.stringify(keys) !== JSON.stringify(ids)) throw new Error(`I18N_WORK_INTENT_SOURCE_STALE:${stem}`)
    }
  }
  for (const genre of GENRE_METADATA) {
    assertSource(`genreLabel_${genre.id}`, genre.label)
    assertSource(`genre_${genre.id}`, buildGenreConstraintContext([genre.id]))
  }
  for (const style of WRITING_STYLES) {
    assertSource(`styleLabel_${style.id}`, style.name)
    assertSource(`style_${style.id}`, style.promptInjection)
  }
}
export async function prepareWorkIntentLocale(locale: LangCode): Promise<void> {
  assertWorkIntentPresetSources()
  await Promise.all([service.prepare(locale), prepareProjectCopyLocale(locale)])
}
export const workIntentTranslator = service.translator

export interface WorkGenrePresentationV1 {
  locale: LangCode
  optionLabels: Record<string, string>
  metadataLabels: Record<string, string>
  separator: string
}
export function captureWorkGenrePresentationV1(locale: LangCode): WorkGenrePresentationV1 {
  assertWorkIntentPresetSources()
  const t = service.translator(locale)
  return { locale, optionLabels: Object.fromEntries(GENRE_OPTIONS.map(option => [option.value, t(`workGenre_${option.value}`)])),
    metadataLabels: Object.fromEntries(GENRE_METADATA.map(meta => [meta.id, t(`genreLabel_${meta.id}`)])), separator: t('listSeparator') }
}
function projectedLabel(labels: Record<string, string>, key: string): string {
  const value = labels[key]
  if (typeof value !== 'string' || !value) throw new Error('I18N_WORK_GENRE_SNAPSHOT_MISSING:' + key)
  return value
}
function genreList(genres: readonly string[], locale: LangCode, t: ReturnType<typeof workIntentTranslator>, projection?: WorkGenrePresentationV1): string {
  const native = locale !== 'zh-CN'
  return genres.map(id => {
    const option = native ? GENRE_OPTIONS.find(option => option.value === id) : undefined
    if (option) return projection ? projectedLabel(projection.optionLabels, option.value) : t(`workGenre_${option.value}`)
    const meta = native ? getGenreMetadata(id.trim()) : undefined
    return meta ? projection ? projectedLabel(projection.metadataLabels, meta.id) : t(`genreLabel_${meta.id}`) : id
  }).join(projection?.separator ?? t('listSeparator'))
}
/** Reuse the exact owned-preset/alias projection; unknown author values remain raw. */
export function formatWorkIntentGenres(genres: readonly string[], locale: LangCode = 'zh-CN', projection?: WorkGenrePresentationV1): string {
  assertWorkIntentPresetSources()
  if (projection && projection.locale !== locale) throw new Error('I18N_WORK_GENRE_SNAPSHOT_LOCALE_MISMATCH')
  return genreList(genres, locale, service.translator(locale), projection)
}

export function buildWorkIntentText(work: Work, locale: LangCode = 'zh-CN'): { content: string; summary: string; title: string } {
  assertWorkIntentPresetSources()
  const t = service.translator(locale), native = locale !== 'zh-CN'
  const genres = genreList(work.genres, locale, t)
  const metas = new Map<string, string>()
  if (native) for (const id of work.genres.map(id => id.trim()).filter(Boolean)) {
    const meta = getGenreMetadata(id, locale)
    if (meta) metas.set(meta.id, t(`genre_${meta.id}`))
  }
  const style = work.writingStyleId && getWritingStyle(work.writingStyleId, locale)
  const content = [
    t('heading'), t('work', { title: work.title }),
    ...(work.description ? [t('description', { value: work.description })] : []),
    t('genres', { genres, custom: work.customGenre ? t('customGenre', { value: work.customGenre }) : '' }),
    native ? [...metas.values()].join('\n\n') : buildGenreConstraintContext(work.genres),
    work.writingStyleId ? native && style ? t(`style_${style.id}`) : buildStylePromptInjection(work.writingStyleId) : '',
    t('priority'), t('examples'),
  ].filter(Boolean).join('\n\n')
  const styleLabel = native && style ? t(`styleLabel_${style.id}`) : work.writingStyleId || t('defaultStyle')
  return { content, summary: t('summary', { title: work.title, genres, style: styleLabel }), title: t('title', { title: work.title }) }
}
