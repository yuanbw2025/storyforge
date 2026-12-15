import { projectUiMessageParameter as sfTaggedFailureParameter, useProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router'
import {
  History, Plus, Trash2, RotateCcw, FileText, Clock, Sparkles, Hand,
} from 'lucide-react'
import { useBackupStore } from '../../stores/backup'
import type { Project } from '../../lib/types'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'
import AutoBackupStatusNotice from './AutoBackupStatusNotice'

interface Props {
  project: Project
}

/** v3 §2.1 — 设置区.版本历史（基于 snapshots 表） */
export default function VersionHistoryPanel({ project }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const navigate = useNavigate()
  const dialog = useDialog()
  const toast = useToast()
  const { snapshots: storedSnapshots, snapshotsOwner, loading, loadSnapshots, createSnapshot, deleteSnapshot, restoreSnapshot } = useBackupStore()
  const snapshots = snapshotsOwner !== null && snapshotsOwner.projectId === project.id && snapshotsOwner.workspaceUid === project.workspaceUid ? storedSnapshots : []
  const [newLabel, setNewLabel] = useState('')
  const [creating, setCreating] = useState(false)
  const [restoring, setRestoring] = useState<number | null>(null)
  const [listError, setListError] = useProjectMessageState('')

  useEffect(() => {
    let active = true
    setListError('')
    void loadSnapshots(project.id!).catch(() => {
      if (active) setListError(new SfFeedbackText('/source_e52fb5b79bb06779652a1e91', '快照列表读取失败，请保留原稿，重新打开版本历史后再试。'))
    })
    return () => { active = false }
  }, [project.id, project.workspaceUid, loadSnapshots, setListError])

  const handleCreate = async () => {
    setCreating(true)
    try {
      await createSnapshot(project.id!, newLabel.trim() || sfProjectCopy.text('/source_db4a1a076cd902308c3e4b91', { p0: formatTime(Date.now()) }), 'manual', project.workspaceUid)
      setNewLabel('')
    } catch {
      toast.error({render:renderSfFeedback(new SfFeedbackText("/source_9eded1887c1bdd5c198cc41a",'手动快照创建失败，请保留原稿并导出外部备份。'))})
    } finally {
      setCreating(false)
    }
  }

  const handleRestore = async (id: number, label: string) => {
    const ok = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_94478b2a830a5cd8117c2812",`从快照「${sfFeedbackP0}」恢复？`,{p0:sfFeedbackP0}))(`${(label)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_1b80afeef42eabf622da3b59",'将创建一个新项目，不会覆盖当前项目。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_330098304ba15460c747ca8c",'恢复为新项目')),
    })
    if (!ok) return
    setRestoring(id)
    try {
      const newProjectId = await restoreSnapshot(id)
      navigate(`/workspace/${newProjectId}`)
    } catch (e) {
      toast.error({render:renderSfFeedback(((sfFeedbackP02)=>new SfFeedbackText("/source_283a6e42bfd998c2a78e1c7e",`恢复失败：${sfFeedbackP02}`,{p0:sfFeedbackP02}))((e instanceof Error ? ((sfTaggedCause)=>sfTaggedFailureParameter(sfTaggedCause,`${(sfTaggedCause.message)}`))(e) : ((sfTaggedString,sfTaggedCause2)=>sfTaggedFailureParameter(sfTaggedCause2,`${(sfTaggedString(sfTaggedCause2))}`,"string"))(String,e))))})
    } finally {
      setRestoring(null)
    }
  }

  const handleDelete = async (id: number, label: string) => {
    const ok = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP03)=>new SfFeedbackText("/source_f51a6763af550cd950b022ea",`删除快照「${sfFeedbackP03}」？`,{p0:sfFeedbackP03}))(`${(label)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_278c3b3d3804e7898cbbbac8", '此操作不可恢复。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_8b419ccfd7946b7829bd38fb",'删除')),
      tone: 'danger',
    })
    if (!ok) return
    await deleteSnapshot(id)
  }

  const totalSize = snapshots.reduce((s, sn) => s + sn.size, 0)
  const autoCount = snapshots.filter(s => s.type === 'auto').length
  const manualCount = snapshots.filter(s => s.type === 'manual').length

  return (
    <div className="max-w-4xl p-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold text-text-primary mb-1"><SfProjectMessage id="/source_098cb15ae1b14fbff600870f" /></h2>
        <p className="text-sm text-text-muted"><SfProjectMessage id="/source_f90c298d447844fc12732549" params={{p0: (snapshots.length), p1: (autoCount), p2: (manualCount), p3: (formatSize(totalSize))}} /></p>
      </div>

      {/* 创建快照 */}
      <AutoBackupStatusNotice project={project} />
      {listError && <p role="alert">{listError}</p>}
      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <div className="flex items-center gap-2">
          <input
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            placeholder={sfProjectCopy.text("/source_762b67b542d42f1d57f1ecb3")}
            className="flex-1 px-3 py-2 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
          />
          <button
            onClick={handleCreate}
            disabled={creating}
            className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-sm rounded hover:bg-accent-hover disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> {creating ? <SfProjectMessage2 id="/source_687d8f3ba99e45e8126b03cf" /> : <SfProjectMessage2 id="/source_db20d057704f9bee79ca98ec" />}
          </button>
        </div>
        <p className="mt-2 text-xs text-text-muted">
          <SfProjectMessage id="/source_26a7102cd36533b09235336a" /></p>
      </div>

      {/* 时间线 */}
      {loading ? (
        <div className="text-center py-12 text-text-muted text-sm"><SfProjectMessage3 id="/source_107449d11303ee01cfa5d80b" /></div>
      ) : snapshots.length === 0 ? (
        <div className="text-center py-12 text-text-muted text-sm">
          <History className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p><SfProjectMessage id="/source_063e4d000d0c1f83bf3dff57" /></p>
        </div>
      ) : (
        <div className="bg-bg-surface border border-border rounded-xl divide-y divide-border">
          {snapshots.map(s => (
            <div key={s.id} className="p-3 hover:bg-bg-hover transition-colors">
              <div className="flex items-center gap-3">
                {/* 类型图标 */}
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                  s.type === 'manual' ? 'bg-accent/15 text-accent' : 'bg-info/10 text-info'
                }`}>
                  {s.type === 'manual'
                    ? <Hand className="w-4 h-4" />
                    : <Sparkles className="w-4 h-4" />}
                </div>

                {/* 主内容 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-text-primary truncate">{s.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded flex-shrink-0 ${
                      s.type === 'manual'
                        ? 'bg-accent/15 text-accent'
                        : 'bg-info/15 text-info'
                    }`}>
                      {s.type === 'manual' ? <SfProjectMessage3 id="/source_65b96c4fe53d25e2ba6ac9b2" /> : <SfProjectMessage2 id="/source_7eb336e42cb5076b0eac0305" />}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 text-xs text-text-muted">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatTime(s.createdAt)}
                    </span>
                    <span className="flex items-center gap-1">
                      <FileText className="w-3 h-3" /> {formatSize(s.size)}
                    </span>
                  </div>
                </div>

                {/* 操作 */}
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => handleRestore(s.id!, s.label)}
                    disabled={restoring === s.id}
                    title={sfProjectCopy.text("/source_f1a83f18cbd67657543bc788")}
                    className="flex items-center gap-1 px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {restoring === s.id ? <SfProjectMessage2 id="/source_c93c8b1cadcc5f18c021dad3" /> : <SfProjectMessage3 id="/source_ac8d89b53fd73a34e0791098" />}
                  </button>
                  <button
                    onClick={() => handleDelete(s.id!, s.label)}
                    title={sfProjectCopy.text("/source_ce2dde335d2fcce9cbe98375")}
                    className="p-1 text-text-muted hover:text-error"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
