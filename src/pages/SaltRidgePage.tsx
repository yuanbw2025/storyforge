import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { SALT_RIDGE_AUTHORED_INTRO as story } from '../content/salt-ridge/showcase-intro'
import { useProjectCopy } from '../i18n/project-copy-react'
import { ProjectCopyError, ProjectCopyText } from '../i18n/project-copy-value'
import { projectUiFailure, useProjectMessageState } from '../i18n/project-message-state'
import {
  ArrowLeft,
  ArrowRight,
  Backpack,
  BookOpen,
  Compass,
  Loader2,
  Map,
  Play,
  Shield,
  Swords,
} from 'lucide-react'
import { db } from '../lib/db/schema'
import {
  SALT_RIDGE_SHOWCASE_TITLE,
  saltRidgeShowcase,
} from '../lib/salt-ridge/production'
import { createTextOpenWorldInstance } from '../lib/product/runtime-instances'
import type { Project, WorkspaceScope } from '../lib/types'
import './salt-ridge.css'

const TextOpenWorldPlayer = lazy(() => import('../components/text-game/TextOpenWorldPlayer'))

type Player = {
  project: Project
  scope: WorkspaceScope
  initialSessionId: number
}

export default function SaltRidgePage() {
  const copy = useProjectCopy()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useProjectMessageState('')
  const [error, setError] = useProjectMessageState('')
  const [resumeId, setResumeId] = useState<number | null>(null)
  const [workspaceProjectId, setWorkspaceProjectId] = useState<number | null>(null)
  const [player, setPlayer] = useState<Player | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const releaseIds = await saltRidgeShowcase.listInstalledReleaseIds()
        if (!releaseIds.length || cancelled) return
        const sessions = await db.productRuntimeSessions
          .where('productReleaseId')
          .anyOf(releaseIds)
          .toArray()
        const latest = sessions
          .filter(row => row.status !== 'archived')
          .sort((left, right) => right.updatedAt - left.updatedAt)[0]
        const installed = await saltRidgeShowcase.findInstalled(latest?.productReleaseId ?? undefined)
        if (installed && !cancelled) {
          setResumeId(latest?.id ?? null)
          setWorkspaceProjectId(installed.scope.projectId)
        }
      } catch (cause) {
        if (!cancelled) setError(projectUiFailure(cause))
      }
    })()
    return () => { cancelled = true }
  }, [player, setError])

  async function start(resume: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    setProgress(new ProjectCopyText('/source_87f44a1d8ba89f31b19b2721', '正在准备盐脊…'))
    try {
      const saved = resume && resumeId != null ? await db.productRuntimeSessions.get(resumeId) : null
      if (resume && (!saved || saved.productReleaseId == null || saved.status === 'archived')) {
        throw new ProjectCopyError('/source_041e6ec761b59529d6de0ba4', '原盐脊存档已不可用，请重试。')
      }
      const installed = saved?.productReleaseId != null
        ? await saltRidgeShowcase.findInstalled(saved.productReleaseId)
        : await saltRidgeShowcase.install((message, native) => setProgress(native ?? message))
      if (!installed || (saved && (saved.projectId !== installed.scope.projectId
        || saved.worldId !== installed.scope.worldId || saved.workId !== installed.scope.workId))) {
        throw new ProjectCopyError('/source_fd3ac427f435c7d6f7583dac', '存档与其冻结的盐脊版本不匹配。')
      }
      const project = await db.projects.get(installed.scope.projectId)
      if (!project) throw new ProjectCopyError('/source_8e5639bf9eaa938b2e1aa6dd', '盐脊工作区不存在，请重试。')
      const session = saved ?? await createTextOpenWorldInstance({
        scope: installed.scope,
        productReleaseId: installed.releaseId,
        title: `${SALT_RIDGE_SHOWCASE_TITLE} · ${story.journeySuffix}`,
      })
      setWorkspaceProjectId(installed.scope.projectId)
      setPlayer({ project, scope: installed.scope, initialSessionId: session.id! })
    } catch (cause) {
      setError(projectUiFailure(cause))
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  return <main className="salt-ridge-page" data-testid="salt-ridge-showcase">
    <header className="salt-ridge-nav">
      <Link to="/"><ArrowLeft size={16} />{copy.text('/source_473d9bc6feac1391f453b92f')}</Link>
      <span>{copy.text('/source_ce1578133e145700b0c51897')}</span>
      {workspaceProjectId != null && <Link to={`/workspace/${workspaceProjectId}`}>
        <BookOpen size={16} />{copy.text('/source_066d7225b895c9b0c360915f')}
      </Link>}
    </header>

    {player ? <section className="salt-ridge-playing">
      <div className="salt-ridge-player-header">
        <div><small>{copy.text('/source_8a42dc3971ea07e460a37502')}</small><h1>{SALT_RIDGE_SHOWCASE_TITLE}</h1></div>
        <button type="button" onClick={() => setPlayer(null)}>{copy.text('/source_5ff6edf826b401bb3df2694e')}</button>
      </div>
      <Suspense fallback={<p role="status" className="salt-ridge-status">{copy.text('/source_64156df8b63a0228e141ebe3')}</p>}>
        <TextOpenWorldPlayer {...player} worldGroupId={null} />
      </Suspense>
    </section> : <>
      <section className="salt-ridge-hero" aria-labelledby="salt-ridge-title">
        <div className="salt-ridge-landscape" aria-hidden="true">
          <div className="salt-ridge-sun" />
          <div className="salt-ridge-mountain salt-ridge-mountain-far" />
          <div className="salt-ridge-mountain salt-ridge-mountain-near" />
          <div className="salt-ridge-canal" />
          <span className="salt-ridge-place place-port">{story.port}</span>
          <span className="salt-ridge-place place-ridge">{story.ridge}</span>
        </div>
        <div className="salt-ridge-hero-copy">
          <span className="salt-ridge-kicker">{story.kicker}</span>
          <h1 id="salt-ridge-title">{story.title}<span>{story.subtitle}</span></h1>
          <p className="salt-ridge-lead">{story.opening}</p>
          <p>{story.summary}</p>
          <div className="salt-ridge-facts">
            <span>{copy.text('/source_542935afe26483082d2d441f')}</span><span>{copy.text('/source_132f75a813e2ee30d37bcff4')}</span>
            <span>{copy.text('/source_020e7a3f5d7261bfb42221a0')}</span><span>{copy.text('/source_e153f2a4826d0ea5a905a203')}</span>
          </div>
        </div>
      </section>

      <section className="salt-ridge-overview" aria-label={copy.text('/source_6e53910fe2ac67600785c0ee')}>
        <header>
          <small>{copy.text('/source_121292ad2cd4fefc26942093')}</small>
          <h2>{copy.text('/source_b6bc0e9edf0984e857ca7eda')}</h2>
          <p>{copy.text('/source_ee65ead1ecbce08640202979')}</p>
        </header>
        <div className="salt-ridge-feature-grid">
          <article><Map /><h3>{copy.text('/source_a8d3596f0a8d9a23e1d99d09')}</h3><p>{copy.text('/source_9165447615f47b493b0e071e', { p0: story.port, p1: story.ridge })}</p></article>
          <article><Compass /><h3>{copy.text('/source_bc48d0d69db7ae55693f26d0')}</h3><p>{copy.text('/source_421328a7e7ab91e4684c9932')}</p></article>
          <article><Swords /><h3>{copy.text('/source_71ab99f36e12ec9836a3f487')}</h3><p>{copy.text('/source_8316267720e84d8a85f07df1')}</p></article>
          <article><Backpack /><h3>{copy.text('/source_bedffa6023562ca93a72a55b')}</h3><p>{copy.text('/source_4020624c5dd3a8531fbc932f')}</p></article>
          <article><Shield /><h3>{copy.text('/source_c07c7ca7d8f18502dce099b5')}</h3><p>{copy.text('/source_3bba9c9cd85be9511ee4fcf1')}</p></article>
          <article><BookOpen /><h3>{copy.text('/source_31c90edfae333b90aef207b8')}</h3><p>{copy.text('/source_c85a8a77c9b701611e86afda')}</p></article>
        </div>
      </section>

      <section className="salt-ridge-start" aria-label={copy.text('/source_174acffdd4aaf6cb728c8558')}>
        <div>
          <small>{copy.text('/source_1958e882628df94613a2e2d7')}</small>
          <h2>{copy.text('/source_e64a9137a21b752a48039b65')}</h2>
          <p>{copy.text('/source_96b0b6aa308eff05640a1435')}</p>
        </div>
        <div className="salt-ridge-start-actions">
          {resumeId != null && <button type="button" disabled={busy} onClick={() => void start(true)}>
            <Play size={17} />{copy.text('/source_1b2f70465447b21a7fd5a3da')}
          </button>}
          <button type="button" className="primary" disabled={busy} onClick={() => void start(false)}>
            {busy ? <Loader2 className="animate-spin" size={18} /> : <ArrowRight size={18} />}
            {resumeId != null ? copy.text('/source_aa41cdae9debfd81f491ecf5') : copy.text('/source_1895f4470c0442cb74041202')}
          </button>
        </div>
        {busy && <p role="status" className="salt-ridge-status">{progress}</p>}
        {error && <p role="alert" className="salt-ridge-status salt-ridge-error">{copy.text('/source_58eceb4e19a48f54b8568495', { p0: error })}</p>}
      </section>
    </>}
  </main>
}
