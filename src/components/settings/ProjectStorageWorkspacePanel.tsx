import { ProjectCopyText as SfPendingText, captureProjectCopyParameter as sfPendingParameter } from "../../i18n/project-copy-value"
import { useTranslation as usePendingLocale } from "../../i18n/index"
import { renderProjectUiMessage as renderPendingMessage, type ProjectUiMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import { FolderOpen, HardDrive, Loader2, RefreshCw, ShieldAlert, Unplug } from 'lucide-react'
import type { Project } from '../../lib/types'
import {
  ensureFolderPermission,
  folderPermissionGranted,
  isFSASupported,
  pickFolder,
} from '../../lib/storage/folder-backup'
import {
  clearProjectFolderHandle,
  loadProjectFolderHandle,
} from '../../lib/storage/folder-handle-store'
import { bindProjectStorageWorkspace } from '../../lib/storage/project-storage-workspace'

interface Props {
  project?: Project
  onOpenDataManagement?: () => void
}

type Notice = { kind: 'success' | 'error'; text: ProjectUiMessage } | null

export default function ProjectStorageWorkspacePanel({ project, onOpenDataManagement }: Props) {
  usePendingLocale()
  const [handle, setHandle] = useState<FileSystemDirectoryHandle | null>(null)
  const [needsAuth, setNeedsAuth] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const supported = isFSASupported()

  useEffect(() => {
    let cancelled = false
    setHandle(null)
    setNeedsAuth(false)
    setNotice(null)
    if (!project) return () => { cancelled = true }
    void (async () => {
      const stored = await loadProjectFolderHandle(project)
      if (!stored || cancelled) return
      const granted = await folderPermissionGranted(stored)
      if (cancelled) return
      setHandle(stored)
      setNeedsAuth(!granted)
    })()
    return () => { cancelled = true }
  }, [project])

  const chooseLocation = async () => {
    if (!project) return
    setBusy(true)
    setNotice(null)
    try {
      const selected = await pickFolder({
        id: 'storyforge-project-location',
        startIn: handle ?? undefined,
      })
      if (!selected) return
      if (!(await ensureFolderPermission(selected))) {
        setNotice({ kind: 'error', text: new SfPendingText("/source_5b44e09b76325ceb755d7e6d", "没有获得该文件夹的读写权限。") })
        return
      }
      const replaced = handle != null
      await bindProjectStorageWorkspace(project, selected)
      setHandle(selected)
      setNeedsAuth(false)
      setNotice({
        kind: 'success',
        text: replaced
          ? ((sfPendingP0: ReturnType<typeof sfPendingParameter>) => new SfPendingText("/source_d11663d482899e86ba9d2b21", `存储位置已改为“${sfPendingP0}”。原文件夹没有被删除；新位置尚未写入，请前往数据管理核对并确认。`, { p0: sfPendingP0 }))(sfPendingParameter(selected.name))
          : ((sfPendingP0: ReturnType<typeof sfPendingParameter>) => new SfPendingText("/source_23473de8cf8d3aaff7e82199", `已将“${sfPendingP0}”设为项目存储工作区。尚未写入任何文件。`, { p0: sfPendingP0 }))(sfPendingParameter(selected.name)),
      })
    } catch (error) {
      setNotice({ kind: 'error', text: ((sfPendingP0: ReturnType<typeof sfPendingParameter>) => new SfPendingText("/source_19beefd9c9ec129bb9c01e8f", `保存位置失败：${sfPendingP0}`, { p0: sfPendingP0 }))(sfPendingParameter(error instanceof Error ? error.message : new SfPendingText("/source_eb35be330fe5f69830019c79", "请重试或检查系统权限。"))) })
    } finally {
      setBusy(false)
    }
  }

  const reauthorize = async () => {
    if (!handle) return
    setBusy(true)
    setNotice(null)
    try {
      const granted = await ensureFolderPermission(handle)
      setNeedsAuth(!granted)
      setNotice(granted
        ? { kind: 'success', text: new SfPendingText("/source_2ff67ed67d9e914d061e822e", "文件夹权限已恢复；没有自动读取或写入文件。") }
        : { kind: 'error', text: new SfPendingText("/source_5b44e09b76325ceb755d7e6d", "没有获得该文件夹的读写权限。") })
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    if (!project) return
    setBusy(true)
    setNotice(null)
    try {
      await clearProjectFolderHandle(project)
      setHandle(null)
      setNeedsAuth(false)
      setNotice({ kind: 'success', text: new SfPendingText("/source_afbb11dee94977a0d2516c69", "已解除关联；硬盘上的原文件不会被删除。") })
    } catch (error) {
      setNotice({ kind: 'error', text: ((sfPendingP0: ReturnType<typeof sfPendingParameter>) => new SfPendingText("/source_cf6bcad89c10547b732d3fcc", `解除关联失败：${sfPendingP0}`, { p0: sfPendingP0 }))(sfPendingParameter((error as Error).message)) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="w-full min-w-0 rounded-xl border border-border bg-bg-surface p-4" data-testid="project-storage-workspace-settings">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-lg bg-orange-500/10 p-2 text-orange-400"><HardDrive className="h-5 w-5" /></div>
        <div>
          <h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_40dcbd18a0028a44bbdcfa42" /></h3>
          <p className="mt-1 text-xs leading-relaxed text-text-muted">
            <SfProjectMessage id="/source_af8659a9678de6778edaef31" /></p>
        </div>
      </div>

      {!project ? (
        <div className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-text-muted">
          <SfProjectMessage id="/source_f1a7c58e66f0d190b6dbea4f" /></div>
      ) : !supported ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-3 text-xs text-amber-300">
          <SfProjectMessage id="/source_063d397ca6e4c1ff2021334e" /></div>
      ) : (
        <>
          <div className="rounded-lg border border-border bg-bg-base px-3 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                {needsAuth ? <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" /> : <FolderOpen className="h-4 w-4 shrink-0 text-green-400" />}
                <div className="min-w-0">
                  <p className="truncate text-sm text-text-primary">
                    {handle ? handle.name : <SfProjectMessage2 id="/source_15878c5bc2dc2d746535ba33" />}
                  </p>
                  <p className="text-[11px] text-text-muted">
                    {handle
                      ? needsAuth ? <SfProjectMessage2 id="/source_15b883a86eac3270a5332e8e" /> : <SfProjectMessage2 id="/source_524d4e662508f2f10aca9431" />
                      : <SfProjectMessage2 id="/source_b8d9facc06d820604df5bd7e" />}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {needsAuth && handle && (
                  <button type="button" onClick={() => void reauthorize()} disabled={busy} className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs text-amber-300 hover:bg-amber-500/10 disabled:opacity-40">
                    <SfProjectMessage id="/source_6a84698a4758f236bd36dd51" /></button>
                )}
                <button type="button" onClick={() => void chooseLocation()} disabled={busy} className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs text-white hover:bg-accent-hover disabled:opacity-40">
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FolderOpen className="h-3.5 w-3.5" />}
                  {handle ? <SfProjectMessage2 id="/source_484cdba01f3be2f2b5b006a0" /> : <SfProjectMessage2 id="/source_f914606683d320b0817aa50e" />}
                </button>
              </div>
            </div>
          </div>

          <p className="mt-2 text-[11px] leading-relaxed text-text-muted">
            <SfProjectMessage id="/source_79cc91ca1500090e86cdbad4" /></p>

          <div className="mt-3 flex flex-wrap gap-2">
            {handle && onOpenDataManagement && (
              <button type="button" onClick={onOpenDataManagement} className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-text-secondary hover:border-accent hover:text-accent"><SfProjectMessage id="/source_2557669cd0e2a7cf446cb18a" params={{p0: (<RefreshCw className="h-3.5 w-3.5" />)}} /></button>
            )}
            {handle && (
              <button type="button" onClick={() => void disconnect()} disabled={busy} className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-text-muted hover:border-error/60 hover:text-error disabled:opacity-40"><SfProjectMessage id="/source_fad44f0ddc76583d750e9d69" params={{p0: (<Unplug className="h-3.5 w-3.5" />)}} /></button>
            )}
          </div>
        </>
      )}

      {notice && (
        <p className={`mt-3 rounded-lg px-3 py-2 text-xs ${notice.kind === 'success' ? 'bg-green-500/10 text-green-400' : 'bg-error/10 text-error'}`}>
          {renderPendingMessage(notice.text)()}
        </p>
      )}
    </section>
  )
}
