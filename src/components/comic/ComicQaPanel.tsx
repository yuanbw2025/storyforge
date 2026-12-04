import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { comicOwnedDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
import { getLang, useTranslation } from '../../i18n'

import { comicUiTextV1, comicUiNoticeV1 } from '../../i18n/comic-ui'
import { useCallback, useEffect, useState } from 'react'
import { Check, Download, FileJson, Lock, Printer, RefreshCw, X } from 'lucide-react'
import type {
  AdaptationProject,
  ComicMediaAsset,
  ComicVisualSubject,
  Work,
  WorkspaceScope,
  CreationReleaseV1,
} from '../../lib/types'
import type { ComicQualityReportV1 } from '../../lib/comic/qa'
import { listComicReleasesV1, publishComicReleaseV1 } from '../../lib/comic/release'
import { renderComicStoryboardTextV1 } from '../../lib/comic/renderers'
import type { ComicPageGroup, ComicStudioAction } from './studio-model'

interface Props {
  scope: WorkspaceScope
  work: Work
  adaptation: AdaptationProject & { medium: 'comic' }
  groups: ComicPageGroup[]
  subjects: ComicVisualSubject[]
  assets: ComicMediaAsset[]
  quality: ComicQualityReportV1 | null
  busy: boolean
  runQuality: () => Promise<void>
  exportArchive: (format: 'png-zip' | 'webp-zip' | 'cbz') => Promise<void>
  exportPdf: () => Promise<void>
  downloadText: (filename: string, content: string, type?: string) => void
  safeName: (value: string) => string
  act: ComicStudioAction
}

export default function ComicQaPanel({
  scope,
  work,
  adaptation,
  groups,
  subjects,
  assets,
  quality,
  busy,
  runQuality,
  exportArchive,
  exportPdf,
  downloadText,
  safeName,
  act,
}: Props) {
  useTranslation()

  const [releases, setReleases] = useState<CreationReleaseV1[]>([])
  const reloadReleases = useCallback(async () => setReleases(await listComicReleasesV1(scope)), [scope])
  useEffect(() => { void reloadReleases() }, [reloadReleases])
  const publish = async (tier: 'storyboard' | 'visual') => {
const ownedRequestLocale=getLang()

    await act(() => publishComicReleaseV1({ locale:ownedRequestLocale, scope, expectedAdaptationRevision: adaptation.revision, tier }), comicUiNoticeV1(tier === 'visual' ? 'msg_92b3a8d324' : 'msg_481dbc6581'))
    await reloadReleases()
  }
  return (
    <section className="comic-qa">
      <header>
        <div>
          <strong>{comicUiTextV1(getLang(), 'msg_641aae3e37')}</strong>
          <small>
            {quality
              ? comicUiTextV1(getLang(), 'msg_c7ccb46885', { p0: String(quality.pageCount), p1: String(quality.panelCount), p2: String(quality.selectedPanelCount) })
              : comicUiTextV1(getLang(), 'msg_d48db2c9fd')}
          </small>
        </div>
        <button onClick={() => void runQuality()}>
          <RefreshCw />
          {comicUiTextV1(getLang(), 'msg_c25fb86b1e')}</button>
      </header>
      {quality && (
        <>
          <div className="comic-release-tiers">
            <article className={quality.canStoryboardRelease ? 'ready' : 'blocked'}>
              <span>{comicUiTextV1(getLang(), 'msg_adde11bb5d')}</span>
              <strong>{quality.canStoryboardRelease ? comicUiTextV1(getLang(), 'msg_33148c3d6f') : comicUiTextV1(getLang(), 'msg_f38dcdc2d1')}</strong>
              <p>{comicUiTextV1(getLang(), 'msg_6fb574f589')}</p>
            </article>
            <article className={quality.canVisualRelease ? 'ready' : 'blocked'}>
              <span>{comicUiTextV1(getLang(), 'msg_079f109027')}</span>
              <strong>{quality.canVisualRelease ? comicUiTextV1(getLang(), 'msg_2a56693b23') : comicUiTextV1(getLang(), 'msg_52f8605e92', { p0: String(quality.visualBlockers.length) })}</strong>
              <p>{comicUiTextV1(getLang(), 'msg_e9821cda08')}</p>
            </article>
          </div>
          <div className={`comic-qa-summary ${quality.canStoryboardRelease ? 'valid' : 'invalid'}`}>
            {quality.canStoryboardRelease ? <Check /> : <X />}
            <strong>{quality.canStoryboardRelease ? comicUiTextV1(getLang(), 'msg_70adfa70c3') : comicUiTextV1(getLang(), 'msg_9d18f33fd0')}</strong>
            <span>
              {comicUiTextV1(getLang(), 'msg_fedc7d0058', { p0: String(quality.canVisualRelease ? comicUiTextV1(getLang(), 'msg_ab27f80d04') : comicUiTextV1(getLang(), 'msg_b3dc73781b', { p0: String(quality.visualBlockers.length) })), p1: String(quality.issues.filter((issue) => issue.level === 'warning').length) })}</span>
          </div>
          {!quality.canStoryboardRelease && <ul>{quality.storyboardBlockers.map((blocker, index) => <li key={`story-${index}`} className="error"><code>{comicUiTextV1(getLang(), 'msg_4ffcca55ec')}</code><span>{comicOwnedDiagnosticTextV1(getLang(),blocker)}</span></li>)}</ul>}
          <ul>
            {quality.issues.map((issue, index) => (
              <li key={`${issue.code}-${index}`} className={issue.level}>
                <code>{issue.code}</code>
                <span>{comicOwnedDiagnosticTextV1(getLang(),issue.message)}</span>
                <small>{[issue.pageKey, issue.panelKey].filter(Boolean).join(' / ')}</small>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="comic-export-heading"><span>{comicUiTextV1(getLang(), 'msg_9f4029f12d')}</span><strong>{comicUiTextV1(getLang(), 'msg_59f00ac5fe')}</strong><small>{comicUiTextV1(getLang(), 'msg_6e606f6620')}</small></div>
      <div className="comic-export-grid">
        <button
          onClick={() => downloadText(
            comicUiTextV1(getLang(), 'msg_93b5c528c1', { p0: String(safeName(work.title)) }),
            renderComicStoryboardTextV1({
              locale: getLang(),
              title: work.title,
              targetSpec: adaptation.targetSpec,
              pages: groups.map((group) => ({ ...group, assetDataUrls: {} })),
            }),
          )}
        >
          <Download />
          {comicUiTextV1(getLang(), 'msg_4b81fe4792')}</button>
        <button
          onClick={() => downloadText(
            comicUiTextV1(getLang(), 'msg_0837987bbc', { p0: String(safeName(work.title)) }),
            JSON.stringify({
              version: 1,
              work: { title: work.title },
              adaptation: {
                targetSpec: adaptation.targetSpec,
                sourceManifestHash: adaptation.activeSourceManifestHash,
              },
              pages: groups,
              visualSubjects: subjects,
              mediaAssets: assets.map(({ blobObjectId: _blobObjectId, ...asset }) => asset),
            }, null, 2),
            'application/json;charset=utf-8',
          )}
        >
          <FileJson />
          {comicUiTextV1(getLang(), 'msg_7345322e1b')}</button>
        <button onClick={() => void exportArchive('png-zip')} disabled={busy}>
          <Download />
          {comicUiTextV1(getLang(), 'msg_fad7422171')}</button>
        <button onClick={() => void exportArchive('webp-zip')} disabled={busy}>
          <Download />
          {comicUiTextV1(getLang(), 'msg_4b9395bd97')}</button>
        <button onClick={() => void exportArchive('cbz')} disabled={busy}>
          <Download />
          {comicUiTextV1(getLang(), 'msg_042b51ad8e')}</button>
        <button onClick={() => void exportPdf()} disabled={busy}>
          <Printer />
          {comicUiTextV1(getLang(), 'msg_efed5ff970')}</button>
        <button className="primary" onClick={() => void publish('storyboard')} disabled={busy || adaptation.status === 'complete' || !quality?.canStoryboardRelease}><Lock />{comicUiTextV1(getLang(), 'msg_2ec41bded4')}</button>
        <button className="primary" onClick={() => void publish('visual')} disabled={busy || adaptation.status === 'complete' || !quality?.canVisualRelease}><Lock />{comicUiTextV1(getLang(), 'msg_93b86f8589')}</button>
      </div>
      <div className="comic-release-list">{releases.length ? releases.map(release => { let tier = comicUiTextV1(getLang(), 'msg_5f76b2bf82'); try { tier = JSON.parse(release.manifestJson).tier === 'visual' ? comicUiTextV1(getLang(), 'msg_07d87292af') : comicUiTextV1(getLang(), 'msg_d0c1f84a72') } catch { /* read codec will expose corruption when opened */ } return <article key={release.id}><strong><SfProjectMessage id="/source_786cd28ff5ba93e9fee33d13" params={{p0: (release.version), p1: (tier), p2: (release.label)}} /></strong><small>{new Date(release.createdAt).toLocaleString(getLang())} · {release.contentHash.slice(0, 12)}</small></article> }) : <p>{comicUiTextV1(getLang(), 'msg_9060330cb8')}</p>}</div>
    </section>
  )
}
