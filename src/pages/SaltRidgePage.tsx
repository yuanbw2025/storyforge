import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router'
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
  const sfProjectCopy = useSfProjectCopy()

  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useSfProjectMessageState('')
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
        if (!cancelled) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
      }
    })()
    return () => { cancelled = true }
  }, [player, setError])

  async function start(resume: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    setProgress('正在准备盐脊…')
    try {
      const saved = resume && resumeId != null ? await db.productRuntimeSessions.get(resumeId) : null
      if (resume && (!saved || saved.productReleaseId == null || saved.status === 'archived')) {
        throw new SfProjectCopyError("/source_041e6ec761b59529d6de0ba4", '原盐脊存档已不可用，请重试。')
      }
      const installed = saved?.productReleaseId != null
        ? await saltRidgeShowcase.findInstalled(saved.productReleaseId)
        : await saltRidgeShowcase.install(setProgress)
      if (!installed || (saved && (saved.projectId !== installed.scope.projectId
        || saved.worldId !== installed.scope.worldId || saved.workId !== installed.scope.workId))) {
        throw new SfProjectCopyError("/source_fd3ac427f435c7d6f7583dac", '存档与其冻结的盐脊版本不匹配。')
      }
      const project = await db.projects.get(installed.scope.projectId)
      if (!project) throw new SfProjectCopyError("/source_8e5639bf9eaa938b2e1aa6dd", '盐脊工作区不存在，请重试。')
      const session = saved ?? await createTextOpenWorldInstance({
        scope: installed.scope,
        productReleaseId: installed.releaseId,
        title: `${SALT_RIDGE_SHOWCASE_TITLE} · 旅程`,
      })
      setWorkspaceProjectId(installed.scope.projectId)
      setPlayer({ project, scope: installed.scope, initialSessionId: session.id! })
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  return <main className="salt-ridge-page" data-testid="salt-ridge-showcase">
    <header className="salt-ridge-nav">
      <Link to="/"><SfProjectMessage id="/source_81bdd3d39883a86f56940820" params={{p0: (<ArrowLeft size={16} />)}} /></Link>
      <span><SfProjectMessage id="/source_6abf6b16e927554691c75d0c" /></span>
      {workspaceProjectId != null && <Link to={`/workspace/${workspaceProjectId}`}><SfProjectMessage id="/source_ad56d199c060ded2de5ee072" params={{p0: (<BookOpen size={16} />)}} /></Link>}
    </header>

    {player ? <section className="salt-ridge-playing">
      <div className="salt-ridge-player-header">
        <div><small><SfProjectMessage id="/source_8a42dc3971ea07e460a37502" /></small><h1>{SALT_RIDGE_SHOWCASE_TITLE}</h1></div>
        <button type="button" onClick={() => setPlayer(null)}><SfProjectMessage id="/source_5ff6edf826b401bb3df2694e" /></button>
      </div>
      <Suspense fallback={<p role="status" className="salt-ridge-status"><SfProjectMessage id="/source_64156df8b63a0228e141ebe3" /></p>}>
        <TextOpenWorldPlayer {...player} worldGroupId={null} />
      </Suspense>
    </section> : <>
      <section className="salt-ridge-hero" aria-labelledby="salt-ridge-title">
        <div className="salt-ridge-landscape" aria-hidden="true">
          <div className="salt-ridge-sun" />
          <div className="salt-ridge-mountain salt-ridge-mountain-far" />
          <div className="salt-ridge-mountain salt-ridge-mountain-near" />
          <div className="salt-ridge-canal" />
          <span className="salt-ridge-place place-port"><SfProjectMessage id="/source_6fe4dc22cf0eb496a96275f8" /></span>
          <span className="salt-ridge-place place-ridge"><SfProjectMessage id="/source_e25a3f8d64db873dfb1ea4c0" /></span>
        </div>
        <div className="salt-ridge-hero-copy">
          <span className="salt-ridge-kicker"><SfProjectMessage id="/source_0034e0cb2f5f05f7b894579e" /></span>
          <h1 id="salt-ridge-title"><SfProjectMessage id="/source_ae943932cd169d994a423e78" params={{p0: (<span><SfProjectMessage id="/source_b22fdac7c6d847934e3fd2b8" /></span>)}} /></h1>
          <p className="salt-ridge-lead"><SfProjectMessage id="/source_6754afaa089fb6bb89bed969" /></p>
          <p><SfProjectMessage id="/source_257cacb154232663b0d53944" /></p>
          <div className="salt-ridge-facts">
            <span><SfProjectMessage id="/source_542935afe26483082d2d441f" /></span><span><SfProjectMessage id="/source_132f75a813e2ee30d37bcff4" /></span><span><SfProjectMessage id="/source_020e7a3f5d7261bfb42221a0" /></span><span><SfProjectMessage id="/source_e153f2a4826d0ea5a905a203" /></span>
          </div>
        </div>
      </section>

      <section className="salt-ridge-overview" aria-label={sfProjectCopy.text("/source_6e53910fe2ac67600785c0ee")}>
        <header>
          <small><SfProjectMessage id="/source_121292ad2cd4fefc26942093" /></small>
          <h2><SfProjectMessage id="/source_b6bc0e9edf0984e857ca7eda" /></h2>
          <p><SfProjectMessage id="/source_ee65ead1ecbce08640202979" /></p>
        </header>
        <div className="salt-ridge-feature-grid">
          <article><Map /><h3><SfProjectMessage id="/source_a8d3596f0a8d9a23e1d99d09" /></h3><p><SfProjectMessage id="/source_110060c2259f8045738ea057" /></p></article>
          <article><Compass /><h3><SfProjectMessage id="/source_bc48d0d69db7ae55693f26d0" /></h3><p><SfProjectMessage id="/source_421328a7e7ab91e4684c9932" /></p></article>
          <article><Swords /><h3><SfProjectMessage id="/source_71ab99f36e12ec9836a3f487" /></h3><p><SfProjectMessage id="/source_8316267720e84d8a85f07df1" /></p></article>
          <article><Backpack /><h3><SfProjectMessage id="/source_bedffa6023562ca93a72a55b" /></h3><p><SfProjectMessage id="/source_4020624c5dd3a8531fbc932f" /></p></article>
          <article><Shield /><h3><SfProjectMessage id="/source_c07c7ca7d8f18502dce099b5" /></h3><p><SfProjectMessage id="/source_3bba9c9cd85be9511ee4fcf1" /></p></article>
          <article><BookOpen /><h3><SfProjectMessage id="/source_31c90edfae333b90aef207b8" /></h3><p><SfProjectMessage id="/source_c85a8a77c9b701611e86afda" /></p></article>
        </div>
      </section>

      <section className="salt-ridge-start" aria-label={sfProjectCopy.text("/source_174acffdd4aaf6cb728c8558")}>
        <div>
          <small><SfProjectMessage id="/source_1958e882628df94613a2e2d7" /></small>
          <h2><SfProjectMessage id="/source_e64a9137a21b752a48039b65" /></h2>
          <p><SfProjectMessage id="/source_96b0b6aa308eff05640a1435" /></p>
        </div>
        <div className="salt-ridge-start-actions">
          {resumeId != null && <button type="button" disabled={busy} onClick={() => void start(true)}><SfProjectMessage id="/source_75e73677b86dfc589ca0a6e5" params={{p0: (<Play size={17} />)}} /></button>}
          <button type="button" className="primary" disabled={busy} onClick={() => void start(false)}>
            {busy ? <Loader2 className="animate-spin" size={18} /> : <ArrowRight size={18} />}
            {resumeId != null ? <SfProjectMessage2 id="/source_aa41cdae9debfd81f491ecf5" /> : <SfProjectMessage2 id="/source_1895f4470c0442cb74041202" />}
          </button>
        </div>
        {busy && <p role="status" className="salt-ridge-status">{progress}</p>}
        {error && <p role="alert" className="salt-ridge-status salt-ridge-error"><SfProjectMessage id="/source_58eceb4e19a48f54b8568495" params={{p0: (error)}} /></p>}
      </section>
    </>}
  </main>
}
