import { ProjectCopyMessage as SfProjectMessage3 } from "../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, BookOpen, Loader2, Play } from 'lucide-react'
import { db } from '../lib/db/schema'
import { mistHarborAdventure, mistHarborAvg } from '../lib/mist-harbor/production'
import { mistTitle, type MistHarborEdition } from '../lib/mist-harbor/compiler'
import { createAvgGameInstance, createTextAdventureInstance } from '../lib/product/runtime-instances'
import type { Project, WorkspaceScope } from '../lib/types'
import './mist-harbor.css'
const AvgPlayer = lazy(() => import('../components/text-game/AvgGamePlayer'))
const AdventurePlayer = lazy(() => import('../components/text-game/AdventureGamePlayer'))
type Player = { project: Project; scope: WorkspaceScope; initialSessionId: number }
export default function MistHarborPage() {
  const sfProjectCopy = useSfProjectCopy()

  const [edition, setEdition] = useState<MistHarborEdition>('avg')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useSfProjectMessageState('')
  const [resumeId, setResumeId] = useState<number | null>(null)
  const [worldProjectId, setWorldProjectId] = useState<number | null>(null)
  const [player, setPlayer] = useState<Player | null>(null)
  useEffect(() => {
    let cancelled = false
    setResumeId(null)
    void (async () => {
      try {
        const installed = await (edition === 'avg' ? mistHarborAvg : mistHarborAdventure).findInstalled()
        if (!installed || cancelled) return
        const sessions = await db.productRuntimeSessions
          .where('productReleaseId')
          .equals(installed.releaseId)
          .toArray()
        const latest = sessions
          .filter((row) => row.status !== 'archived')
          .sort((a, b) => b.updatedAt - a.updatedAt)[0]
        if (!cancelled) {
          setResumeId(latest?.id ?? null)
          setWorldProjectId(installed.scope.projectId)
        }
      } catch (cause) {
        if (!cancelled) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [edition, player, setError])
  async function start(resume: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    setProgress('正在准备雾港…')
    try {
      const installed = await (edition === 'avg' ? mistHarborAvg : mistHarborAdventure).install(setProgress)
      const project = await db.projects.get(installed.scope.projectId)
      if (!project) throw new SfProjectCopyError("/source_d51a330128495f5a8325ebe9", '雾港工作区不存在，请重试。')
      const saved = resume && resumeId != null ? await db.productRuntimeSessions.get(resumeId) : null
      if (saved && saved.productReleaseId !== installed.releaseId) throw new SfProjectCopyError("/source_564279857aedb59a7d88265a", '存档与当前作品不匹配。')
      const session =
        saved ??
        (await (edition === 'avg' ? createAvgGameInstance : createTextAdventureInstance)({
          scope: installed.scope,
          productReleaseId: installed.releaseId,
          title: mistTitle(edition),
        }))
      setWorldProjectId(installed.scope.projectId)
      setPlayer({ project, scope: installed.scope, initialSessionId: session.id! })
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setBusy(false)
      setProgress('')
    }
  }
  return (
    <main className="mist-page">
      <header className="mist-nav">
        <Link to="/"><SfProjectMessage id="/source_8f3cef13d78865980137320f" params={{p0: (<ArrowLeft size={16} />)}} /></Link>
        <span><SfProjectMessage id="/source_683c51815b6d45b9e154aa8f" /></span>
        {worldProjectId != null && (
          <Link to={`/workspace/${worldProjectId}`}><SfProjectMessage id="/source_6a42873ef75706024c33d893" params={{p0: (<BookOpen size={16} />)}} /></Link>
        )}
      </header>
      {player ? (
        <section className="mist-playing">
          <div className="mist-player-header">
            <h1>{mistTitle(edition)}</h1>
            <button onClick={() => setPlayer(null)}><SfProjectMessage id="/source_5ff6edf826b401bb3df2694e" /></button>
          </div>
          <Suspense fallback={<p role="status"><SfProjectMessage id="/source_e34da4f665430b43db8b15bc" /></p>}>
            {edition === 'avg' ? (
              <AvgPlayer {...player} worldGroupId={null} />
            ) : (
              <AdventurePlayer {...player} worldGroupId={null} />
            )}
          </Suspense>
        </section>
      ) : (
        <>
          <section className="mist-hero" aria-labelledby="mist-title">
            <img
              className="mist-backdrop"
              src={`${import.meta.env.BASE_URL}demo-assets/mist-harbor/mist-bg-harbor.webp`}
              alt={sfProjectCopy.text("/source_bcd5acf09596e364072ed7a9")}
            />
            <div className="mist-hero-content">
              <span className="mist-kicker"><SfProjectMessage id="/source_1cee289ba2eeb50624147c5d" /></span>
              <h1 id="mist-title"><SfProjectMessage id="/source_b1c948b414d5b2b16aa03273" params={{p0: (<span><SfProjectMessage id="/source_88b331b69ede5fed18b355b1" /></span>)}} /></h1>
              <p className="mist-lead"><SfProjectMessage id="/source_e2e716df98b8253451ecc050" params={{p0: (<br />)}} /></p>
              <p className="mist-description">
                <SfProjectMessage id="/source_d5750d3faee6431ccdbe6ea2" /></p>
              <div className="mist-facts">
                <span><SfProjectMessage id="/source_33f85087fb1aa42a1612c41e" /></span>
                <span><SfProjectMessage id="/source_2300dc90eab5a2e89309fc6d" /></span>
                <span><SfProjectMessage id="/source_e153f2a4826d0ea5a905a203" /></span>
              </div>
            </div>
          </section>
          <section className="mist-selection" aria-label={sfProjectCopy.text("/source_4e769783bf6d434ceeabc258")}>
            <div className="mist-editions">
              <button
                className={edition === 'avg' ? 'selected' : ''}
                aria-pressed={edition === 'avg'}
                onClick={() => {
                  setEdition('avg')
                  setError('')
                }}
                disabled={busy}
              >
                <span><SfProjectMessage id="/source_62b273a708f49ecc496ec03b" /></span>
                <h2><SfProjectMessage id="/source_9a9681908e6f627300a42145" /></h2>
                <p><SfProjectMessage id="/source_b7a6467e01530d97b2c9e744" /></p>
              </button>
              <button
                className={edition === 'adventure' ? 'selected' : ''}
                aria-pressed={edition === 'adventure'}
                onClick={() => {
                  setEdition('adventure')
                  setError('')
                }}
                disabled={busy}
              >
                <span><SfProjectMessage id="/source_1da628b0961ffbd71dfa58b4" /></span>
                <h2><SfProjectMessage3 id="/source_fdd98c4e5429081e3775c316" /></h2>
                <p><SfProjectMessage id="/source_cd7a4332474dfb8715634294" /></p>
              </button>
            </div>
            <div className="mist-start">
              <div>
                <p><SfProjectMessage id="/source_915913fdf8f1311f709b568f" /></p>
                <small><SfProjectMessage id="/source_a970bbc31318ff22157f491d" /></small>
              </div>
              <div className="mist-start-buttons">
                {resumeId != null && (
                  <button disabled={busy} onClick={() => void start(true)}><SfProjectMessage id="/source_9f439bbf3d835c5070a4c20f" params={{p0: (<Play size={16} />)}} /></button>
                )}
                <button className="primary" disabled={busy} onClick={() => void start(false)}>
                  {busy ? <Loader2 className="animate-spin" size={18} /> : <ArrowRight size={18} />}{' '}
                  {resumeId != null ? <SfProjectMessage2 id="/source_a0c4892979def8546b91d62d" /> : <SfProjectMessage2 id="/source_960488b307b96941e3370855" />}
                </button>
              </div>
            </div>
            {busy && (
              <p role="status" className="mist-message">
                {progress}
              </p>
            )}
            {error && (
              <p role="alert" className="mist-message mist-error"><SfProjectMessage id="/source_03e4e006b74aa967b4b69c98" params={{p0: (error)}} /></p>
            )}
          </section>
        </>
      )}
    </main>
  )
}
