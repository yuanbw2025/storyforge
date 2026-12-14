import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback, useNullableProjectMessageState, useProjectLoadError } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * 云备份卡（GitHub Gist）—— FB-11 数据持久 · A
 *
 * 把项目备份到 GitHub 私密 Gist：数据离开浏览器存到云端，清浏览器 / 换设备都不丢，可一键拉回。
 * 需要用户提供一个带 `gist` 权限的 GitHub Personal Access Token（opt-in）。
 */
import { useState } from 'react'
import { Cloud, CloudUpload, CloudDownload, Check, Loader2, LogOut, ExternalLink, History } from 'lucide-react'
import { useGistStore } from '../../stores/gist'
import type { GistBackupMeta, GistRevisionMeta } from '../../lib/export/gist-export'
import { useDialog } from '../shared/Dialog'

interface Props {
  projectId: number
  onImported?: (newId: number) => void
}

export default function CloudBackupCard({ projectId, onImported }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const { pat, username, rememberPat, autoBackup, busy, error: originalError, errorCause, connect, disconnect, backupProject, restoreFromGist, listBackups, listRevisions, setAutoBackup, projBackup } = useGistStore()
  const error = useProjectLoadError(originalError, errorCause)
  const dialog = useDialog()
  const [patInput, setPatInput] = useState('')
  const [rememberPatInput, setRememberPatInput] = useState(false)
  const [msg, setMsg] = useNullableProjectMessageState(null)
  const [backups, setBackups] = useState<GistBackupMeta[] | null>(null)
  const [revisions, setRevisions] = useState<GistRevisionMeta[] | null>(null)
  const proj = projBackup(projectId)

  const handleConnect = async () => {
    if (!patInput.trim()) return
    const ok = await connect(patInput, rememberPatInput)
    if (ok) { setPatInput(''); setRememberPatInput(false); setMsg(new SfFeedbackText('/source_1ea653466a4ab882011ceb7d', '已连接 GitHub')) }
  }
  const handleBackup = async () => {
    setMsg(null)
    const r = await backupProject(projectId)
    if (r) setMsg(new SfFeedbackText('/source_2751969e5eb79bfc2cc41592', '✓ 已备份到云端'))
  }
  const handleShowRestore = async () => {
    setMsg(null)
    setRevisions(null)
    // The store retains failed reads for display. Keep them distinct from an empty list.
    setBackups(await listBackups().catch(() => null))
  }
  const handleRestore = async (gistId: string, title: string) => {
    const ok = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_f904a5f46e853357305bf7d5",`从云端恢复「${sfFeedbackP0}」？`,{p0:sfFeedbackP0}))(`${(title)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_099a267442dd55205195a6a9",'将新建一个项目，不会覆盖当前项目。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_330098304ba15460c747ca8c",'恢复为新项目')),
    })
    if (!ok) return
    const newId = await restoreFromGist(gistId)
    if (newId) { setMsg(new SfFeedbackText('/source_578f20f8a14e509063e74a7a', '✓ 已从云端恢复为新项目')); setBackups(null); onImported?.(newId) }
  }
  const handleShowRevisions = async () => {
    setMsg(null)
    setBackups(null)
    const list = await listRevisions(projectId).catch(() => null)
    setRevisions(list)
    if (list?.length === 0) setMsg(new SfFeedbackText('/source_d0482d858fa00e96da6bb345', '该项目暂无云端历史版本（先备份一次，之后每次备份都会自动留一版）。'))
  }
  const handleRestoreRevision = async (rev: GistRevisionMeta) => {
    if (!proj?.gistId) return
    const when = new Date(rev.committedAt).toLocaleString(getSfDisplayLocale())
    const ok = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP02)=>new SfFeedbackText("/source_69cb93502a2b42c7755177ff",`恢复 ${sfFeedbackP02} 这一版？`,{p0:sfFeedbackP02}))(`${(when)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_099a267442dd55205195a6a9",'将新建一个项目，不会覆盖当前项目。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_330098304ba15460c747ca8c",'恢复为新项目')),
    })
    if (!ok) return
    const newId = await restoreFromGist(proj.gistId, rev.version)
    if (newId) { setMsg(new SfFeedbackText('/source_9b71f8c11f2ff3f8eb085397', `✓ 已恢复 ${when} 的版本为新项目`, { p0: when })); setRevisions(null); onImported?.(newId) }
  }

  return (
    <div className="bg-bg-surface border border-border rounded-lg p-4">
      <div className="flex items-center gap-2 mb-1">
        <Cloud className="w-5 h-5 text-sky-400" />
        <h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_f8e921383e972cb7f25fb3c2" /></h3>
      </div>
      <p className="text-xs text-text-muted mb-3"><SfProjectMessage id="/source_bd867be193c0ff8401e7133d" params={{p0: (<strong><SfProjectMessage id="/source_41722f8cf4b6d7397703cf96" /></strong>)}} /></p>

      {!pat ? (
        // 未连接:填 PAT
        <div className="space-y-2">
          <input
            type="password"
            value={patInput}
            onChange={e => setPatInput(e.target.value)}
            placeholder={sfProjectCopy.text("/source_aa9c33932fa48c562a21111f")}
            className="w-full px-3 py-2 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
          />
          <div className="flex items-center gap-2">
            <button onClick={handleConnect} disabled={busy || !patInput.trim()}
              className="px-3 py-1.5 rounded bg-sky-500/80 text-white text-sm hover:bg-sky-500 disabled:opacity-50 flex items-center gap-1.5"><SfProjectMessage id="/source_44d299f0c19e54aaf994d4f5" params={{p0: (busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cloud className="w-4 h-4" />)}} /></button>
            <a href="https://github.com/settings/tokens/new?scopes=gist&description=storyforge-backup" target="_blank" rel="noreferrer"
              className="text-xs text-sky-400 hover:underline flex items-center gap-0.5"><SfProjectMessage id="/source_a4f3df5afd47bcf077576229" params={{p0: (<ExternalLink className="w-3 h-3" />)}} /></a>
          </div>
          <label className="flex items-start gap-2 text-[11px] text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={rememberPatInput}
              onChange={e => setRememberPatInput(e.target.checked)}
              className="mt-0.5 accent-sky-400"
            />
            <span><SfProjectMessage id="/source_67db9c62faf83dbb2179d6e2" /></span>
          </label>
          <p className="text-[11px] text-text-muted">
            <SfProjectMessage id="/source_2c0056d3468ac0d95c4f3c9d" /></p>
        </div>
      ) : (
        // 已连接
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-secondary flex items-center gap-1.5"><SfProjectMessage id="/source_830b3acf17a1fa2570f8165e" params={{p0: (<Check className="w-3.5 h-3.5 text-success" />), p1: (<strong>@{username}</strong>), p2: (<em className="not-italic text-[10px] text-text-muted">
                {rememberPat ? <SfProjectMessage2 id="/source_0f2db2c2da26b36700a510a1" /> : <SfProjectMessage2 id="/source_03f3abd410a5e2f9c5c7d034" />}
              </em>)}} /></span>
            <button onClick={() => { disconnect(); setBackups(null) }} className="text-[11px] text-text-muted hover:text-error flex items-center gap-0.5"><SfProjectMessage id="/source_2a12fc72a6ebfd62122f7bf9" params={{p0: (<LogOut className="w-3 h-3" />)}} /></button>
          </div>
          <p className="text-[11px] text-text-muted"><SfProjectMessage id="/source_87c70589e55d28eda95c23b4" params={{p0: (rememberPat ? getSfHelperCopy().text("/source_02316d2b613e309ccf9f738e") : getSfHelperCopy().text("/source_f24511c0f6c8d5ca69d81448"))}} /></p>

          <div className="flex flex-wrap gap-2">
            <button onClick={handleBackup} disabled={busy}
              className="px-3 py-1.5 rounded bg-sky-500/80 text-white text-sm hover:bg-sky-500 disabled:opacity-50 flex items-center gap-1.5"><SfProjectMessage id="/source_89e3f8b5bdd0d5a820bacd70" params={{p0: (busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CloudUpload className="w-4 h-4" />)}} /></button>
            <button onClick={handleShowRestore} disabled={busy}
              className="px-3 py-1.5 rounded border border-border text-text-secondary text-sm hover:bg-bg-hover disabled:opacity-50 flex items-center gap-1.5"><SfProjectMessage id="/source_f67e8016a0bda87a591347ab" params={{p0: (<CloudDownload className="w-4 h-4" />)}} /></button>
            {proj?.gistId && (
              <button onClick={handleShowRevisions} disabled={busy}
                className="px-3 py-1.5 rounded border border-border text-text-secondary text-sm hover:bg-bg-hover disabled:opacity-50 flex items-center gap-1.5"><SfProjectMessage id="/source_b3d142136a94fd2ec9676595" params={{p0: (<History className="w-4 h-4" />)}} /></button>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer"><SfProjectMessage id="/source_53859c6582190758c4415ba1" params={{p0: (<input type="checkbox" checked={autoBackup} onChange={e => setAutoBackup(e.target.checked)} className="accent-sky-400" />)}} /></label>

          {proj?.lastBackupAt && (
            <p className="text-[11px] text-text-muted"><SfProjectMessage id="/source_2fac4f8ba64fa4b0f38be646" params={{p0: (new Date(proj.lastBackupAt).toLocaleString(getSfDisplayLocale()))}} /></p>
          )}

          {backups && (
            <div className="border border-border rounded p-2 space-y-1 max-h-48 overflow-y-auto bg-bg-base">
              {backups.length === 0 ? (
                <p className="text-xs text-text-muted"><SfProjectMessage id="/source_895c68e8e4d2c0dd99cd30de" /></p>
              ) : backups.map(b => (
                <button key={b.gistId} onClick={() => handleRestore(b.gistId, b.description || b.filename)}
                  className="w-full text-left px-2 py-1.5 rounded hover:bg-bg-hover text-xs">
                  <div className="text-text-primary truncate">{b.description || b.filename}</div>
                  <div className="text-[10px] text-text-muted"><SfProjectMessage id="/source_50f2ee34beb3fdce409b092f" params={{p0: (new Date(b.updatedAt).toLocaleString(getSfDisplayLocale()))}} /></div>
                </button>
              ))}
            </div>
          )}

          {revisions && revisions.length > 0 && (
            <div className="border border-border rounded bg-bg-base">
              <div className="px-2 py-1.5 border-b border-border flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-sky-400" />
                <span className="text-[11px] text-text-secondary"><SfProjectMessage id="/source_1d2696dd65b58787f860f99a" /></span>
              </div>
              <div className="p-2 space-y-1 max-h-56 overflow-y-auto">
                {revisions.map((rev, i) => (
                  <button key={rev.version} onClick={() => handleRestoreRevision(rev)} disabled={busy}
                    className="w-full text-left px-2 py-1.5 rounded hover:bg-bg-hover text-xs disabled:opacity-50 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <span className="text-text-primary">{new Date(rev.committedAt).toLocaleString(getSfDisplayLocale())}</span>
                      {i === 0 && <span className="text-[10px] px-1 rounded bg-sky-500/20 text-sky-400"><SfProjectMessage id="/source_569af1a47dbdf05386a101de" /></span>}
                    </span>
                    <span className="text-[10px] text-text-muted shrink-0">
                      {rev.additions != null && rev.deletions != null ? `+${rev.additions} / -${rev.deletions}` : ''}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {(msg || error) && (
        <p className={`text-xs mt-2 ${error ? 'text-error' : 'text-success'}`}>{error || msg}</p>
      )}
    </div>
  )
}
