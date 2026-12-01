import { lazy, Suspense, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { getLang, useTranslation } from '../../i18n'
import { exampleTranslatorV1, exampleFailureTextV1, type ExampleMessageKey } from '../../i18n/examples'
import { shortNovelTranslatorV1 } from '../../i18n/short-novel'
import type { LangCode } from '../../i18n/catalog'
import './examples.css'

const Stories = lazy(() => import('../short-novel/ShortNovelShowcase'))
const Scripts = lazy(() => import('../screenplay/ScreenplayShowcase'))
const Comics = lazy(() => import('../comic/ComicShowcase'))
const Motion = lazy(() => import('../motion-drama/MotionDramaShowcase'))
const Town = lazy(() => import('../community/CommunityPrototypeGallery'))
const Ttrpg = lazy(() => import('../../pages/TtrpgCommunityPage'))
const Sources = lazy(() => import('./SourceExamples'))
export type ExampleKind = 'long' | 'short' | 'script' | 'comic' | 'motion' | 'avg' | 'ttrpg' | 'town'
const CATEGORY_KEYS: [ExampleKind, ExampleMessageKey, ExampleMessageKey][] = [
  ['short', 'shortTitle', 'shortHelp'], ['script', 'scriptTitle', 'scriptHelp'],
  ['comic', 'comicTitle', 'comicHelp'], ['motion', 'motionTitle', 'motionHelp'],
  ['avg', 'avgCategory', 'avgHelp'], ['ttrpg', 'ttrpgTitle', 'ttrpgHelp'],
  ['town', 'townTitle', 'townHelp'], ['long', 'longTitle', 'longHelp'],
]

export function ExampleShelf() {
  const { lang } = useTranslation(), t = exampleTranslatorV1(lang)
  return <section className="lf-paper example-shelf" aria-label={t('shelfAria')}>
    <div className="example-heading"><div><small>{t('collection')}</small><h3>{t('shelfTitle')}</h3><p>{t('shelfDescription')}</p></div><Link className="lf-action" to="/home/examples">{t('browse')}</Link></div>
    <div className="example-grid">{CATEGORY_KEYS.map(([id, title, description]) => <Link className="example-tile" key={id} to={`/home/examples?type=${id}`}><small>{t('builtIn')}</small><h4>{t(title)}</h4><p>{t(description)}</p><span>{t('open')}</span></Link>)}</div>
  </section>
}

export default function ExampleLibrary({ kind = 'short', showNavigation = false }: { kind?: ExampleKind; showNavigation?: boolean }) {
  const { lang } = useTranslation(), t = exampleTranslatorV1(lang)
  const navigate = useNavigate()
  const [copying, setCopying] = useState(false)
  const [error, setError] = useState<unknown>('')
  const errorText = exampleFailureTextV1(lang, error)
  const copyStory = async (story: { title: string; source: string; promise: string; locale?: LangCode }) => {
    if (copying) return
    // The selected edition and its locale are captured before saving pending edits.
    const locale = story.locale ?? getLang(), copyText = shortNovelTranslatorV1(locale)
    setCopying(true); setError('')
    try {
      const { flushPendingEditsV1 } = await import('../../lib/authoring/pending-edit-coordinator')
      await flushPendingEditsV1()
      const { createWorkspace } = await import('../../lib/workspace/create-workspace')
      const targetWordCount = Math.min(25000, Math.max(6000, Math.ceil(story.source.replace(/\s+/g, '').length / 1000) * 1000))
      const result = await createWorkspace({ name: copyText('sampleCopyName', { p0: story.title }), genres: [], description: story.promise, targetWordCount, status: 'drafting' }, { locale, kind: 'novel', novelProfile: 'short', preferredChapterCount: 3, initialChapterContent: story.source })
      const { useProjectStore } = await import('../../stores/project')
      await useProjectStore.getState().loadProjects()
      navigate(`/short/editor?project=${result.project.id}`)
    } catch (cause) { setError(cause) }
    finally { setCopying(false) }
  }
  return <section className="example-library" aria-label={t('aria')}>
    <header className="example-heading"><div>{!showNavigation && <h3>{t('works')}</h3>}<p>{t('help')}</p></div></header>
    {showNavigation && <nav className="example-tabs" aria-label={t('categories')}>{CATEGORY_KEYS.map(([id, title]) => <Link key={id} aria-current={kind === id ? 'page' : undefined} to={`/home/examples?type=${id}`}>{t(title).split(' · ')[0]}</Link>)}</nav>}
    {errorText && <p role="alert">{errorText}</p>}
    <Suspense fallback={<p role="status">{t('loading')}</p>}>
      {kind === 'long' ? <Sources /> : kind === 'short' ? <Stories copyError={errorText} copying={copying} onCopy={story => void copyStory(story)} /> : kind === 'script' ? <Scripts /> : kind === 'comic' ? <Comics /> : kind === 'motion' ? <><p>{t('motionNotice')}</p><Motion /></> : kind === 'town' ? <Town productType="ai-town" onImported={release => navigate(`/town/play?project=${release.projectId}&work=${release.workId}`)} /> : kind === 'ttrpg' ? <Ttrpg embedded /> : <article className="lf-paper example-game"><img src={`${import.meta.env.BASE_URL}demo-assets/mist-harbor/mist-bg-harbor.webp`} alt="" /><div><small>{t('avgBadge')}</small><h3>{t('avgTitle')}</h3><p>{t('avgDescription')}</p><Link className="lf-action lf-action-primary" to="/play/mist-harbor">{t('avgStart')}</Link></div></article>}
    </Suspense>
  </section>
}
