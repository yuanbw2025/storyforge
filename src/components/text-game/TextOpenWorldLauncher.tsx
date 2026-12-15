import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { getProjectCopy as getSfDialogCopy } from '../../i18n/project-copy-browser'
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale, useTranslation} from "../../i18n"
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Clock3,
  Gamepad2,
  Globe2,
  Loader2,
  MapPinned,
  PackageCheck,
  Play,
  Plus,
  Save,
  Trash2,
} from 'lucide-react'
import { classifyTextOpenWorldPlayerIssueV1 } from '../../lib/open-world/player-resilience'
import {
  currentTextOpenWorldReleasesV1,
  summarizeTextOpenWorldReleaseV1,
  textOpenWorldReleaseVersionsV1,
} from '../../lib/open-world/player-library'
import type { WorkspaceScope } from '../../lib/types'
import { useTextOpenWorldPlayerStore } from '../../stores/text-open-world-player'
import { useDialog } from '../shared/Dialog'
import TextOpenWorldPlayerStateNotice from './TextOpenWorldPlayerStateNotice'
import './player-roadshow.css'

function dateLabel(timestamp: number): string {
  return new Intl.DateTimeFormat(getSfDisplayLocale(), {
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(timestamp))
}

function hashLabel(hash: string): string {
  return hash.length > 16 ? `${hash.slice(0, 12)}…${hash.slice(-4)}` : hash
}

function statusLabel(status: string): string {
  if (status === 'active') return getSfHelperCopy().text("/source_dc9591e56d502b436c29bdd2")
  if (status === 'paused') return getSfHelperCopy().text("/source_58b749b911043ea930ed4232")
  if (status === 'completed') return getSfHelperCopy().text("/source_33d8af75535e9295398dd96d")
  if (status === 'archived') return getSfHelperCopy().text("/source_f1f1a99608d347826b313990")
  return status
}

export default function TextOpenWorldLauncher(props: {
  scope: WorkspaceScope
  worldGroupId: number | null
}) {
  const { lang } = useTranslation()
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const store = useTextOpenWorldPlayerStore()
  const dialog = useDialog()
  const [catalogReleaseId, setCatalogReleaseId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const detailBackRef = useRef<HTMLButtonElement>(null)
  const catalogRef = useRef<HTMLElement>(null)
  const catalogReturnIdRef = useRef<number | null>(null)
  const formalSessions = useMemo(() => store.sessions.filter(session => (
    session.productReleaseId != null && session.productBuildId == null
  )), [store.sessions])
  const catalog = useMemo(() => currentTextOpenWorldReleasesV1(store.releases), [store.releases])
  const summaries = useMemo(() => new Map(store.releases.flatMap(item => {
    if (!item.manifest || !item.packageHash || item.release.id == null) return []
    return [[item.release.id, summarizeTextOpenWorldReleaseV1({
      release: item.release,
      manifest: item.manifest,
      packageHash: item.packageHash,
      locale: lang,
    })] as const]
  })), [store.releases, lang])
  const releaseById = useMemo(() => new Map(store.releases.flatMap(item => (
    item.release.id == null ? [] : [[item.release.id, item] as const]
  ))), [store.releases])
  const visibleCatalog = catalog.filter(item => (summaries.get(item.release.id ?? -1)?.title ?? item.release.label).includes(search))
  const selectedRelease = store.releases.find(item => item.release.id === catalogReleaseId) ?? null
  const selectedHistoricalNovel = selectedRelease?.manifest?.textOpenWorldVNext?.sourceManifest.kind === 'novel-source-pin'
  const selectedSummary = selectedRelease?.release.id == null
    ? null : summaries.get(selectedRelease.release.id) ?? null
  const selectedVersions = selectedRelease
    ? textOpenWorldReleaseVersionsV1(store.releases, selectedRelease.release.productionKey)
    : []
  const selectedReleaseSessions = selectedRelease?.release.id == null
    ? [] : formalSessions.filter(session => session.productReleaseId === selectedRelease.release.id)
  const libraryIssue = useMemo(() => store.issue ?? classifyTextOpenWorldPlayerIssueV1({
    error: store.error,
    surface: 'library-load',
  }), [store.error, store.issue])
  const selectedReleaseIssue = useMemo(() => classifyTextOpenWorldPlayerIssueV1({
    error: selectedRelease?.error ?? '',
    surface: 'runtime-load',
  }), [selectedRelease?.error])

  useEffect(() => {
    if (catalogReleaseId != null && !store.releases.some(item => item.release.id === catalogReleaseId)) {
      setCatalogReleaseId(null)
    }
  }, [store.releases, catalogReleaseId])

  useEffect(() => {
    if (selectedRelease) queueMicrotask(() => detailBackRef.current?.focus())
  }, [selectedRelease])

  const openRelease = (releaseId: number | null) => {
    if (releaseId == null) return
    catalogReturnIdRef.current = releaseId
    setCatalogReleaseId(releaseId)
  }
  const closeRelease = () => {
    const releaseId = catalogReturnIdRef.current
    setCatalogReleaseId(null)
    queueMicrotask(() => catalogRef.current
      ?.querySelector<HTMLButtonElement>(`[data-release-id="${releaseId ?? ''}"]`)
      ?.focus())
  }

  const run = async (operation: () => Promise<unknown>) => {
    try { await operation() } catch { /* Store exposes a recoverable error. */ }
  }
  const remove = async (sessionId: number, title: string) => {
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_ed313ab2c9240896db16fc17",`删除存档“${sfFeedbackP0}”？`,{p0:sfFeedbackP0}))(`${(title)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_772b40e2f349fd81d47c035a",'该时间线及其私有事件、检查点会被删除；不可变游戏发布和其它存档不会受影响。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_9e6d9acc0f25eaaf0c07d07e",'删除存档')),
      cancelText: () => getSfDialogCopy().text('/source_7bc9a1cfca9100cb8ca36374'),
      tone: 'danger',
    })
    if (confirmed) await store.remove(sessionId)
  }

  return <div
    className="avg-title-screen open-world-launcher"
    data-testid="text-open-world-player"
    aria-busy={store.loading || undefined}
  >
    <div className="avg-title-atmosphere open-world-launcher-atmosphere" aria-hidden="true" />
    <main className="avg-title-content open-world-launcher-content">
      <span className="avg-title-kicker"><SfProjectMessage id="/source_548b9d749a2b915adb66ada3" params={{p0: (<Globe2 />)}} /></span>
      <h2>{selectedRelease ? <SfProjectMessage2 id="/source_e978ad46c589b401d7e1a8e5" /> : <SfProjectMessage2 id="/source_5435f657c7bd223ff3d5d7e1" />}</h2>
      <p>{selectedRelease
        ? <SfProjectMessage2 id="/source_76357f1e354d4b57b8ac398c" />
        : <SfProjectMessage2 id="/source_41ce7434c048adc88480be17" />}</p>

      {libraryIssue && <TextOpenWorldPlayerStateNotice
        issue={libraryIssue}
        compact
        primaryLabel={sfProjectCopy2.text("/source_02d9db010242f175e33293db")}
        onPrimary={() => void run(() => store.load(props.scope, props.worldGroupId))}
      />}

      {store.loading && store.releases.length === 0 && store.sessions.length === 0
        ? <div className="avg-title-empty" data-testid="text-open-world-library-loading">
          <Loader2 className="animate-spin" /><span><SfProjectMessage id="/source_d8b532f6137da377a1e460af" /></span>
        </div>
        : selectedRelease ? <section className="textgame-title-page open-world-title-page" aria-label={sfProjectCopy.text("/source_ef4b3547dcc77fb089ef49f6")}>
          <button ref={detailBackRef} type="button" className="textgame-catalog-back" onClick={closeRelease}><SfProjectMessage id="/source_b228ca6de25aa1b1ed12d736" params={{p0: (<ArrowLeft />)}} /></button>
          <div className="textgame-title-art open-world-title-art" aria-hidden="true">
            <MapPinned /><span><SfProjectMessage id="/source_5b467ea3cc4fa6478b673010" params={{p0: (<br />)}} /></span>
          </div>
          <div className="textgame-title-copy">
            <small><SfProjectMessage id="/source_fa4da2eaad1963b4ae6ec07a" params={{p0: (selectedRelease.release.version), p1: (selectedSummary?.shapeLabel ?? getSfHelperCopy2().text("/source_73874a6d045382b8005a98c3"))}} /></small>
            <h3>{selectedSummary?.title ?? selectedRelease.release.label}</h3>
            <p>{selectedSummary?.description ?? <SfProjectMessage2 id="/source_32f735ed0505b213a165bf44" />}</p>
            {selectedSummary && <>
              <div className="textgame-player-role"><i>{selectedSummary.protagonistName.slice(0, 1)}</i><span>
                <small><SfProjectMessage id="/source_904b0eb1f0285a70fd16160b" /></small><strong>{selectedSummary.protagonistName}</strong>
                <p>{selectedSummary.protagonistDescription || <SfProjectMessage2 id="/source_3445ce6880df5d32192dee7c" />}</p>
              </span></div>
              <div className="textgame-title-stats">
                <span><SfProjectMessage id="/source_c4438f60532ed2c3713d764a" params={{p0: (selectedSummary.regionCount)}} /></span>
                <span><SfProjectMessage id="/source_aa5a8e6e026b6f0cac153b70" params={{p0: (selectedSummary.locationCount)}} /></span>
                <span><SfProjectMessage id="/source_a482d580fcfdb19de5150247" params={{p0: (selectedSummary.questCount)}} /></span>
                <span><SfProjectMessage id="/source_0c73352ae01fc18b99b74657" params={{p0: (selectedSummary.actorCount)}} /></span>
              </div>
              <div className="open-world-release-evidence">
                <span><SfProjectMessage id="/source_fe09aa114222998fc7cc6842" params={{p0: (<CalendarDays />), p1: (dateLabel(selectedRelease.release.createdAt))}} /></span>
                <span><SfProjectMessage id="/source_c20c551fb102ceef7b700d2e" params={{p0: (<PackageCheck />), p1: (hashLabel(selectedSummary.packageHash))}} /></span>
                <span><SfProjectMessage id="/source_bed6a90ffddca8bf52c144c6" params={{p0: (<PackageCheck />), p1: (hashLabel(selectedSummary.releaseHash))}} /></span>
                <span><SfProjectMessage id="/source_6f01595b2cc0343cf1c79d99" params={{p0: (<Globe2 />), p1: (hashLabel(selectedSummary.sourceHash))}} /></span>
              </div>
            </>}
            {selectedVersions.length > 1 && <div className="open-world-release-versions" aria-label={sfProjectCopy3.text("/source_f5ddce34229c2de5ab8fe49e")}>
              <small><SfProjectMessage id="/source_b5b358c61b6d13ce74d50b4b" /></small>
              <div>{selectedVersions.map(item => <button
                key={item.release.id ?? item.release.contentHash}
                type="button"
                aria-pressed={item.release.id === selectedRelease.release.id}
                disabled={store.loading || store.busy}
                onClick={() => setCatalogReleaseId(item.release.id ?? null)}
              ><SfProjectMessage id="/source_eaa315f837829792f27a32cc" params={{p0: (item.release.version), p1: (item.error ? getSfHelperCopy2().text("/source_e214472edf891a123b010a78") : '')}} /></button>)}</div>
            </div>}
            {selectedReleaseIssue
              ? <TextOpenWorldPlayerStateNotice
                issue={selectedReleaseIssue}
                compact
                primaryLabel={sfProjectCopy2.text("/source_c167ba9b63bb68194a0c2f62")}
                onPrimary={() => void run(() => store.load(props.scope, props.worldGroupId))}
                secondaryLabel={sfProjectCopy2.text("/source_254497114f991863f01e3f82")}
                onSecondary={closeRelease}
              />
              : <div className="textgame-title-actions">
                <button type="button" className="textgame-start" disabled={!selectedRelease.manifest || selectedHistoricalNovel || store.loading || store.busy}
                  onClick={() => void run(() => store.start(selectedRelease.release.id!))}>
                  <Plus />{selectedHistoricalNovel ? <SfProjectMessage2 id="/source_480cd1af3237cd0edebc7e54" /> : <SfProjectMessage2 id="/source_a2872af93849228c151b098c" />}
                </button>
                {selectedReleaseSessions[0] && <button type="button" disabled={store.loading || store.busy}
                  onClick={() => void run(() => store.select(selectedReleaseSessions[0]!.id!))}>
                  <Play />{selectedHistoricalNovel ? <SfProjectMessage2 id="/source_9a542dc57dfecd11651f6b47" /> : <SfProjectMessage2 id="/source_d9cb920778038355c04c48d0" />}
                </button>}
              </div>}
          </div>
        </section> : <>
          <div className="open-world-library-tools">
            <input aria-label={sfProjectCopy.text("/source_baef69af7f69ad31e5999fce")} placeholder={sfProjectCopy.text("/source_f02a9cc3b2fd267c604f65a0")} value={search} onChange={event => setSearch(event.target.value)} />
            {search && <button type="button" onClick={() => setSearch('')}><SfProjectMessage id="/source_ee32f25f70508f9c7f88ddd9" /></button>}
          </div>
          <div className="textgame-catalog-heading"><span><SfProjectMessage id="/source_223b77eaf19873dd0c1f6e55" /></span><small><SfProjectMessage id="/source_a09d441e104372b15e516d45" params={{p0: (visibleCatalog.filter(item => item.manifest).length)}} /></small></div>
          <section ref={catalogRef} className="textgame-catalog-list" aria-label={sfProjectCopy.text("/source_cc443fc07446f12835f07d19")}>
            {visibleCatalog.map(item => {
              const summary = item.release.id == null ? null : summaries.get(item.release.id) ?? null
              return <article key={item.release.id ?? item.release.contentHash}>
                <button type="button" aria-label={sfProjectCopy2.text("/source_4a04310d9b72c1f603932a18", {p0: (`${(summary?.title ?? item.release.label)}`)})}
                  data-release-id={item.release.id ?? undefined}
                  disabled={store.loading || store.busy}
                  onClick={() => openRelease(item.release.id ?? null)}>
                  <span className="textgame-catalog-icon open-world-catalog-icon"><Globe2 /></span>
                  <span className="textgame-catalog-copy">
                    <small><SfProjectMessage id="/source_98980a7b0387a4607c316405" params={{p0: (item.release.version), p1: (summary?.shapeLabel ?? getSfHelperCopy2().text("/source_2b6633c9bde334b23ebc4df9"))}} /></small>
                    <strong>{summary?.title ?? item.release.label}</strong>
                    <p>{summary?.description ?? <SfProjectMessage2 id="/source_13e573b1145fc54fd21295bf" />}</p>
                    {summary && <i><SfProjectMessage id="/source_3d0b7e1b0fd368322b3129da" params={{p0: (summary.regionCount), p1: (summary.locationCount), p2: (summary.questCount), p3: (summary.protagonistName)}} /></i>}
                  </span>
                  <span className="textgame-catalog-open"><SfProjectMessage id="/source_96077b6d386b850c1486340b" params={{p0: (<ChevronRight />)}} /></span>
                </button>
              </article>
            })}
            {!!catalog.length && !visibleCatalog.length && <p role="status"><SfProjectMessage id="/source_41e847ce0cf0ce295087039a" /></p>}
            {!catalog.length && <div className="avg-title-empty" data-testid="text-open-world-library-empty">
              <Globe2 /><span><SfProjectMessage id="/source_1db36d18bb962aa5d08f1a05" /></span>
              <small><SfProjectMessage id="/source_f8b77285c3b6c1c06372e1fa" /></small>
            </div>}
          </section>

          {formalSessions.length > 0 && <section className="open-world-launcher-saves" aria-label={sfProjectCopy.text("/source_f787358c73a34dcc064fc26a")}>
            <header><div><Save /><span><strong><SfProjectMessage id="/source_a897aeb6cf428bb5ff30f60c" /></strong><small><SfProjectMessage id="/source_0be4200fa71292891f794c7a" /></small></span></div><small><SfProjectMessage id="/source_c08711743b93c2b7c61dcd9c" params={{p0: (formalSessions.length)}} /></small></header>
            <div className="open-world-save-grid">{formalSessions.map(session => {
              const releaseItem = session.productReleaseId == null ? null : releaseById.get(session.productReleaseId) ?? null
              const summary = session.productReleaseId == null ? null : summaries.get(session.productReleaseId) ?? null
              return <article key={session.id}>
                <button type="button" className="open-world-save-open" disabled={store.loading || store.busy}
                  onClick={() => void run(() => store.select(session.id!))}>
                  <span><Gamepad2 /><strong>{session.title}</strong></span>
                  <p><SfProjectMessage id="/source_5bc12c44c9d9e41f087d3f69" params={{p0: (summary?.title ?? releaseItem?.release.label ?? getSfHelperCopy2().text("/source_92a59f489d18d7b450f8b4c4")), p1: (releaseItem?.release.version ?? '?')}} /></p>
                  <small><SfProjectMessage id="/source_0c4b1af8bd4c81bce058731e" params={{p0: (<Clock3 />), p1: (dateLabel(session.updatedAt)), p2: (statusLabel(session.status))}} /></small>
                </button>
                <button type="button" aria-label={sfProjectCopy2.text("/source_f0871a7e3843bc3a3b06e574", {p0: (`${(session.title)}`)})} disabled={store.loading || store.busy}
                  onClick={() => void run(() => remove(session.id!, session.title))}><Trash2 /></button>
              </article>
            })}</div>
          </section>}
        </>}
    </main>
  </div>
}
