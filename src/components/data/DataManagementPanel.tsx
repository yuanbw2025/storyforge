import {getLang as getSfDisplayLocale} from "../../i18n"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState, useRef, useEffect } from 'react'
import {
  Download, Upload, FileJson, FileText, FileType,
  Loader2, CheckCircle, AlertCircle, FolderOpen,
  History, Plus, Trash2, RotateCcw, HardDrive,
  ShieldAlert, Stethoscope, RefreshCw, GitCompareArrows,
} from 'lucide-react'
import { exportProjectJSON, downloadJSON, importProjectJSON, type ProjectExportData } from '../../lib/export/json-export'
import { readProjectJSONFile } from '../../lib/export/json-file'
import { exportProjectMarkdown, exportProjectTXT, downloadTextFile } from '../../lib/export/text-export'
import {
  isFSASupported, ensureFolderPermission, folderPermissionGranted,
  writeProjectSnapshotToFolder,
} from '../../lib/storage/folder-backup'
import { loadProjectFolderHandle } from '../../lib/storage/folder-handle-store'
import { bindCreatedProjectStorageWorkspace } from '../../lib/storage/project-storage-workspace'
import { useBackupStore } from '../../stores/backup'
import CloudBackupCard from './CloudBackupCard'
import { useToast } from '../shared/Toast'
import { useDialog } from '../shared/Dialog'
import type {
  Note,
  Project,
  Snapshot,
  WorkspaceFileCandidateSetV1,
  WorkspaceImpactPlanV1,
  WorkspaceSelfCheckReportV1,
} from '../../lib/types'
import { buildLocalDiagnosticReport } from '../../lib/diagnostics/local-diagnostic-report'
import { BACKUP_REFERENCE_REVIEW_TITLE, inspectProjectBackup, type BackupTrustReport } from '../../lib/export/backup-trust'
import {
  buildWorkspaceSelfCheckReportV1,
  buildWorkspaceFileAdoptionCandidatesV1,
  adoptWorkspaceFileChangesV1,
  confirmMissingChapterFileDeletionsV1,
  resolveWorkspaceConflictsUsingDatabaseV1,
  restoreWorkspaceFromFolderV1,
  exportWorkspacePackageFromProjectV1,
  importWorkspacePackageV1,
  synchronizeProjectChangesToFolderV1,
} from '../../lib/memory/workspace-projection'
import {
  isMemoryEngineeringRuntimeEnabledV1,
  setMemoryEngineeringRuntimeEnabledV1,
} from '../../lib/memory/runtime'
import { buildWorkspaceImpactPlanV1 } from '../../lib/memory/workspace-impact'
import { useProjectStore } from '../../stores/project'
import { useActiveWork } from '../../hooks/useActiveWork'
import AutoBackupStatusNotice from '../system/AutoBackupStatusNotice'
import { resolveWorkspaceScope } from '../../lib/workspace/ownership'
import { readOwnedRows } from '../../lib/workspace/scope'

type Tab = 'export' | 'backup'
type ExportStatus = 'idle' | 'loading' | 'success' | 'error'

interface Props {
  project: Project
  onImported?: (newProjectId: number) => void
  onOpenStorageSettings?: () => void
}

export default function DataManagementPanel({ project, onImported, onOpenStorageSettings }: Props) {
 const sfDisplayCopy2=useSfDisplayCopy2()


  const [activeTab, setActiveTab] = useState<Tab>('export')

  const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'export',    label: sfDisplayCopy2.text("/source_2cd4772fb47c7673d301a190"), icon: FileJson },
    { id: 'backup',    label: sfDisplayCopy2.text("/source_bb58d709f19dedbfee7df2da"),    icon: History },
  ]

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h2 className="text-xl font-bold text-text-primary mb-1"><SfProjectMessage id="/source_9bb882c6229ac143d2c048dc" /></h2>
        <p className="text-sm text-text-muted"><SfProjectMessage id="/source_f8c1f6ec60cb517504e0c89b" /></p>
      </div>

      {/* Tab 切换 */}
      <AutoBackupStatusNotice project={project} />
      {project.id != null && (
        <RestoredReferenceReports key={`${project.id}:${project.activeWorkId}`} projectId={project.id} />
      )}
      <div className="flex gap-1 bg-bg-elevated rounded-xl p-1 w-fit">
        {TABS.map(tab => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-bg-surface text-text-primary shadow-sm'
                  : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {activeTab === 'export'    && <ExportTab project={project} onImported={onImported} onOpenStorageSettings={onOpenStorageSettings} />}
      {activeTab === 'backup'    && <BackupTab    project={project} onImported={onImported} />}
    </div>
  )
}

function RestoredReferenceReports({ projectId }: { projectId: number }) {
  const [reports, setReports] = useState<Note[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    void resolveWorkspaceScope(projectId)
      .then(scope => readOwnedRows<Note>(scope, 'notes', { owner: 'work' }))
      .then(rows => {
        if (active) setReports(rows.filter(note => note.content.startsWith(`${BACKUP_REFERENCE_REVIEW_TITLE}\n`)))
      }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [projectId])
  if (failed) return <p role="status" className="text-xs text-text-muted"><SfProjectMessage id="/source_9f498abc00960741fa3ff678" /></p>
  if (!reports.length) return null
  return (
    <details className="rounded-lg border border-border px-3 py-2 text-sm">
      <summary className="cursor-pointer font-medium">{BACKUP_REFERENCE_REVIEW_TITLE}</summary>
      <p className="mt-2 text-text-muted"><SfProjectMessage id="/source_f920e023600164d6fc3df46d" /></p>
      {reports.map(note => <pre key={note.id} className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{note.content}</pre>)}
    </details>
  )
}

// ── 导出/导入 Tab ────────────────────────────────────────────
function ExportTab({ project, onImported, onOpenStorageSettings }: Props) {
  const sfAttributeCopy = useSfDisplayCopy2()

  const sfProjectCopy3 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const activeWork = useActiveWork(project)
  const [status, setStatus] = useState<ExportStatus>('idle')
  const [message, setMessage] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const workspacePackageInputRef = useRef<HTMLInputElement>(null)

  // ── 本地文件夹（句柄持久化 + 显式完整快照，FB-11）──
  const [folderHandle, setFolderHandle] = useState<FileSystemDirectoryHandle | null>(null)
  const [folderName, setFolderName] = useState('')
  const [folderNeedsAuth, setFolderNeedsAuth] = useState(false)
  const [folderBusy, setFolderBusy] = useState(false)
  const [memoryReport, setMemoryReport] = useState<WorkspaceSelfCheckReportV1 | null>(null)
  const [memoryCandidates, setMemoryCandidates] = useState<WorkspaceFileCandidateSetV1 | null>(null)
  const [memoryImpactPlan, setMemoryImpactPlan] = useState<WorkspaceImpactPlanV1 | null>(null)
  const [memoryEnabled, setMemoryEnabled] = useState(() => isMemoryEngineeringRuntimeEnabledV1())
  const [backupReport, setBackupReport] = useState<BackupTrustReport | null>(null)

  // 进面板时把该项目已持久化的绑定读回来；授权仍有效则直接显示已绑定，失效则提示重新授权
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const h = await loadProjectFolderHandle({ workspaceUid: project.workspaceUid })
      if (!h || cancelled) return
      setFolderHandle(h)
      setFolderName(h.name)
      setFolderNeedsAuth(!(await folderPermissionGranted(h)))
    })()
    return () => { cancelled = true }
  }, [project.id, project.workspaceUid])

  const show = (s: ExportStatus, msg: string) => {
    setStatus(s); setMessage(msg)
    if (s === 'success') setTimeout(() => setStatus('idle'), 4000)
  }

  const handleExportJSON = async () => {
    try {
      show('loading', '正在导出 JSON...')
      const data = await exportProjectJSON(project.id!)
      await downloadJSON(data, `${project.name}_${new Date().toISOString().slice(0, 10)}.json`)
      show('success', 'JSON 导出成功！')
    } catch (e) { show('error', `导出失败：${(e as Error).message}`) }
  }

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      show('loading', '正在导入项目...')
      const data = await readProjectJSONFile(file) as ProjectExportData
      const report = inspectProjectBackup(data)
      setBackupReport(report)
      if (!report.valid) throw new Error(report.errors.join('；'))
      const newId = await importProjectJSON(data)
      show('success', '导入成功！')
      onImported?.(newId)
    } catch (err) { show('error', `导入失败：${(err as Error).message}`) }
    e.target.value = ''
  }

  const handleExportMarkdown = async () => {
    try {
      show('loading', '正在导出 Markdown...')
      const md = await exportProjectMarkdown(project.id!)
      await downloadTextFile(md, `${activeWork?.title ?? '当前作品'}_${new Date().toISOString().slice(0, 10)}.md`, 'text/markdown')
      show('success', 'Markdown 导出成功！')
    } catch (e) { show('error', `导出失败：${(e as Error).message}`) }
  }

  const handleExportTXT = async () => {
    try {
      show('loading', '正在导出 TXT...')
      const txt = await exportProjectTXT(project.id!)
      await downloadTextFile(txt, `${activeWork?.title ?? '当前作品'}_${new Date().toISOString().slice(0, 10)}.txt`)
      show('success', 'TXT 导出成功！')
    } catch (e) { show('error', `导出失败：${(e as Error).message}`) }
  }

  const handleDownloadDiagnostics = async () => {
    try {
      show('loading', '正在整理本地诊断信息...')
      const report = await buildLocalDiagnosticReport()
      await downloadTextFile(
        JSON.stringify(report, null, 2),
        `storyforge-diagnostics-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json',
      )
      show('success', '诊断信息已下载，不含作品内容与 API Key。')
    } catch (e) {
      show('error', `诊断信息生成失败：${(e as Error).message}`)
    }
  }

  const handleExportWorkspacePackage = async () => {
    try {
      show('loading', '正在生成可校验的工作区包...')
      const pkg = await exportWorkspacePackageFromProjectV1(project.id!)
      await downloadTextFile(
        JSON.stringify(pkg, null, 2),
        `${project.name}_${new Date().toISOString().slice(0, 10)}.storyforge.json`,
        'application/json',
      )
      show('success', '工作区包已导出；它包含可读文档和完整恢复胶囊')
    } catch (e) {
      show('error', `工作区包导出失败：${(e as Error).message}`)
    }
  }

  const handleWorkspacePackageSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      show('loading', '正在校验并恢复工作区包...')
      const restored = await importWorkspacePackageV1(JSON.parse(await file.text()))
      await useProjectStore.getState().loadProject(restored.projectId)
      show('success', restored.reboundHarnessRunCount > 0
        ? `工作区包已恢复；${restored.reboundHarnessRunCount} 个 Harness 终态凭据因本地主键重绑定已安全标为待复核，历史证据仍保留`
        : '工作区包已完整恢复并通过回读核对')
      onImported?.(restored.projectId)
    } catch (e) {
      show('error', `工作区包导入失败：${(e as Error).message}`)
    } finally {
      event.target.value = ''
    }
  }

  // 重新授权（更新/刷新后浏览器把权限降回 prompt 时，一次手势恢复）
  const handleReauthFolder = async () => {
    if (!folderHandle) return
    setFolderBusy(true)
    try {
      const ok = await ensureFolderPermission(folderHandle)
      if (!ok) { show('error', '仍未获授权'); return }
      setFolderNeedsAuth(false)
      show('success', '已重新授权；只有你点击保存时才会写入')
    } catch (e) { show('error', `授权失败：${(e as Error).message}`) }
    finally { setFolderBusy(false) }
  }

  const handleSaveToFolder = async () => {
    if (!folderHandle) return
    setFolderBusy(true)
    try {
      show('loading', '正在写入本地文件夹...')
      if (!(await ensureFolderPermission(folderHandle))) { show('error', '未获授权，无法写入'); setFolderNeedsAuth(true); return }
      const ok = await writeProjectSnapshotToFolder(folderHandle, project.id!)
      show(ok ? 'success' : 'error', ok ? '完整 JSON 快照已保存到本地文件夹' : '写入失败，请重新绑定文件夹')
    } catch (e) { show('error', `写入失败：${(e as Error).message}`) }
    finally { setFolderBusy(false) }
  }

  const handleCheckMemoryWorkspace = async () => {
    if (!folderHandle) return
    setFolderBusy(true)
    try {
      show('loading', '正在核对项目与本地文件...')
      if (!(await ensureFolderPermission(folderHandle, false))) {
        show('error', '未获文件夹读取权限')
        setFolderNeedsAuth(true)
        return
      }
      const report = await buildWorkspaceSelfCheckReportV1(project.id!, folderHandle)
      setMemoryReport(report)
      const candidates = await buildWorkspaceFileAdoptionCandidatesV1({
        projectId: project.id!,
        root: folderHandle,
        expectedPlanHash: report.plan.planHash,
        includeConflicts: true,
      })
      setMemoryCandidates(candidates)
      setMemoryImpactPlan(candidates.candidates.length
        ? await buildWorkspaceImpactPlanV1({ projectId: project.id!, candidateSet: candidates })
        : null)
      const changed = report.summary.projectChanged + report.summary.fileChanged
        + report.summary.conflict + report.summary.missing + report.summary.extra + report.summary.invalid
      show('success', changed === 0 ? '项目与本地文件已经一致' : `核对完成：发现 ${changed} 项需要处理`)
    } catch (e) {
      show('error', `核对失败：${(e as Error).message}`)
    } finally {
      setFolderBusy(false)
    }
  }

  const handleAdoptFileChanges = async () => {
    if (!folderHandle || !memoryReport) return
    setFolderBusy(true)
    try {
      show('loading', '正在按冻结候选采纳本地改动...')
      if (!(await ensureFolderPermission(folderHandle))) {
        show('error', '需要文件夹写入权限才能提交新的同步基线')
        setFolderNeedsAuth(true)
        return
      }
      await adoptWorkspaceFileChangesV1({
        projectId: project.id!,
        root: folderHandle,
        expectedPlanHash: memoryReport.plan.planHash,
        conflictResolution: memoryReport.summary.conflict > 0 ? 'file-wins' : 'reject',
      })
      await useProjectStore.getState().loadProject(project.id!)
      const next = await buildWorkspaceSelfCheckReportV1(project.id!, folderHandle)
      setMemoryReport(next)
      setMemoryCandidates(null)
      setMemoryImpactPlan(null)
      show('success', '本地文件改动已采纳，并完成数据库与文件回读核对')
    } catch (e) {
      show('error', `采纳停止：${(e as Error).message}`)
    } finally {
      setFolderBusy(false)
    }
  }

  const handleResolveConflictsUsingProject = async () => {
    if (!folderHandle || !memoryReport) return
    setFolderBusy(true)
    try {
      show('loading', '正在保留历史副本并用项目内容解决冲突...')
      if (!(await ensureFolderPermission(folderHandle))) {
        show('error', '未获文件夹写入权限')
        setFolderNeedsAuth(true)
        return
      }
      await resolveWorkspaceConflictsUsingDatabaseV1({
        projectId: project.id!,
        root: folderHandle,
        expectedPlanHash: memoryReport.plan.planHash,
      })
      const next = await buildWorkspaceSelfCheckReportV1(project.id!, folderHandle)
      setMemoryReport(next)
      setMemoryCandidates(null)
      setMemoryImpactPlan(null)
      show('success', '已保留冲突文件历史，并以项目内容完成同步')
    } catch (e) {
      show('error', `冲突处理停止：${(e as Error).message}`)
    } finally {
      setFolderBusy(false)
    }
  }

  const handleConfirmMissingChapterDeletion = async () => {
    if (!folderHandle || !memoryReport) return
    setFolderBusy(true)
    try {
      show('loading', '正在保存回收副本并执行章节删除生命周期...')
      if (!(await ensureFolderPermission(folderHandle))) {
        show('error', '未获文件夹写入权限')
        setFolderNeedsAuth(true)
        return
      }
      await confirmMissingChapterFileDeletionsV1({
        projectId: project.id!, root: folderHandle, expectedPlanHash: memoryReport.plan.planHash,
      })
      const next = await buildWorkspaceSelfCheckReportV1(project.id!, folderHandle)
      setMemoryReport(next)
      setMemoryCandidates(null)
      setMemoryImpactPlan(null)
      show('success', '缺失章节已移入工作区回收历史，并完成引用核对')
    } catch (e) {
      show('error', `删除停止：${(e as Error).message}`)
    } finally {
      setFolderBusy(false)
    }
  }

  const handleRestoreWorkspace = async () => {
    if (!folderHandle) return
    setFolderBusy(true)
    try {
      show('loading', '正在校验恢复胶囊并重建浏览器项目...')
      if (!(await ensureFolderPermission(folderHandle, false))) {
        show('error', '未获文件夹读取权限')
        setFolderNeedsAuth(true)
        return
      }
      const restored = await restoreWorkspaceFromFolderV1(folderHandle)
      // The directory used to restore the project becomes that new project's
      // storage workspace. This persists only the handle and writes no files.
      await bindCreatedProjectStorageWorkspace(restored.projectId, folderHandle)
      await useProjectStore.getState().loadProject(restored.projectId)
      show('success', restored.reboundHarnessRunCount > 0
        ? `已完整恢复并通过回读核对；${restored.reboundHarnessRunCount} 个 Harness 终态凭据因本地主键重绑定已安全标为待复核，历史证据仍保留`
        : '已从本地工作区完整恢复，并通过逐文档回读核对')
      onImported?.(restored.projectId)
    } catch (e) {
      show('error', `恢复停止：${(e as Error).message}`)
    } finally {
      setFolderBusy(false)
    }
  }

  const handleSyncProjectChanges = async () => {
    if (!folderHandle || !memoryReport) return
    setFolderBusy(true)
    try {
      show('loading', '正在按核对计划写入本地文件...')
      if (!(await ensureFolderPermission(folderHandle))) {
        show('error', '未获文件夹写入权限')
        setFolderNeedsAuth(true)
        return
      }
      await synchronizeProjectChangesToFolderV1({
        projectId: project.id!,
        root: folderHandle,
        expectedPlanHash: memoryReport.plan.planHash,
      })
      const next = await buildWorkspaceSelfCheckReportV1(project.id!, folderHandle)
      setMemoryReport(next)
      show('success', '项目改动已写入本地文件，并完成回读核对')
    } catch (e) {
      show('error', `同步停止：${(e as Error).message}`)
    } finally {
      setFolderBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {status !== 'idle' && (
        <StatusBar status={status} message={message} />
      )}

      {/* JSON */}
      <SectionCard
        icon={<FileJson className="w-5 h-5 text-accent" />}
        title={sfProjectCopy.text("/source_4553bf60445011e709754bf9")}
        desc={sfAttributeCopy.text("/source_5de54fd0f20925d9409d2b03")}
      >
        <p className="text-[11px] text-text-muted bg-bg-base border border-border rounded px-3 py-2">
          <SfProjectMessage id="/source_c630727effbf2424857216f0" /></p>
        <div className="flex gap-3 flex-wrap">
          <ActionButton onClick={handleExportJSON} disabled={status === 'loading'} variant="accent"><SfProjectMessage id="/source_5f3b9eb29bf32e528b027dce" params={{p0: (<Download className="w-4 h-4" />)}} /></ActionButton>
          <ActionButton onClick={() => fileInputRef.current?.click()} disabled={status === 'loading'} variant="default"><SfProjectMessage id="/source_e3236a7d8af4439e5b57b621" params={{p0: (<Upload className="w-4 h-4" />)}} /></ActionButton>
          <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileSelected} className="hidden" />
        </div>
        {backupReport && <BackupTrustResult report={backupReport} />}
      </SectionCard>

      {/* 云备份（GitHub Gist）—— 清浏览器/换设备都不丢 */}
      <CloudBackupCard projectId={project.id!} onImported={onImported} />

      {/* Markdown */}
      <SectionCard
        icon={<FileText className="w-5 h-5 text-blue-400" />}
        title={sfProjectCopy.text("/source_7b0b49b0118ea880ec809d2e")}
        desc={sfAttributeCopy.text("/source_1783dfe78721af7433c31466")}
      >
        <ActionButton onClick={handleExportMarkdown} disabled={status === 'loading'} variant="blue"><SfProjectMessage id="/source_8181eba70ab3fd0ce0f6a6bd" params={{p0: (<Download className="w-4 h-4" />)}} /></ActionButton>
      </SectionCard>

      {/* TXT */}
      <SectionCard
        icon={<FileType className="w-5 h-5 text-yellow-400" />}
        title={sfProjectCopy.text("/source_a106df10281bacae74316829")}
        desc={sfAttributeCopy.text("/source_7339ac72dc6058651abcfaaa")}
      >
        <ActionButton onClick={handleExportTXT} disabled={status === 'loading'} variant="yellow"><SfProjectMessage id="/source_a385827b011c4910c23c3c65" params={{p0: (<Download className="w-4 h-4" />)}} /></ActionButton>
      </SectionCard>

      {/* 本地文件夹 */}
      <SectionCard
        icon={<FolderOpen className="w-5 h-5 text-orange-400" />}
        title={sfProjectCopy.text("/source_0a57aea40b3de5ff1fe645f5")}
        desc={sfAttributeCopy.text("/source_2341117789c5f31808dffe46")}
        badge={!isFSASupported() ? '仅 Chrome/Edge 支持' : undefined}
      >
        <div className="flex items-center justify-between gap-3 rounded bg-bg-base px-3 py-2 text-xs">
          <span className="text-text-muted">
            {memoryEnabled ? <SfProjectMessage2 id="/source_fafb7d371f4350d154b75f6b" /> : <SfProjectMessage2 id="/source_57b48b2ff1701b542c22fb1f" />}
          </span>
          <button
            type="button"
            onClick={() => {
              const next = !memoryEnabled
              setMemoryEngineeringRuntimeEnabledV1(next)
              setMemoryEnabled(next)
              if (!next) {
                setMemoryReport(null)
                setMemoryCandidates(null)
                setMemoryImpactPlan(null)
              }
            }}
            className="shrink-0 rounded border border-border px-2 py-1 text-text-secondary hover:border-accent hover:text-accent"
          >
            {memoryEnabled ? <SfProjectMessage2 id="/source_4e6fd0e28c55860b8905d8ed" /> : <SfProjectMessage2 id="/source_dced8ae46345387932652b3d" />}
          </button>
        </div>
        {folderHandle ? (
          <div className="space-y-2">
            {folderNeedsAuth ? (
              <div className="flex items-center gap-2 text-sm text-amber-400 bg-amber-500/10 px-3 py-2 rounded-lg">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate"><SfProjectMessage id="/source_b1b9a6911007112984eb3e5c" params={{p0: (folderName)}} /></span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-green-400 bg-green-500/10 px-3 py-2 rounded-lg">
                <FolderOpen className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate"><SfProjectMessage id="/source_d2776287f19c7fd922114e05" params={{p0: (folderName)}} /></span>
              </div>
            )}
            <div className="flex gap-2 flex-wrap">
              {folderNeedsAuth && (
                <ActionButton onClick={handleReauthFolder} disabled={folderBusy} variant="orange"><SfProjectMessage id="/source_543a16dd7fcb4f93d0329ebd" params={{p0: (folderBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />)}} /></ActionButton>
              )}
              {memoryEnabled && (
                <ActionButton onClick={handleCheckMemoryWorkspace} disabled={folderBusy || status === 'loading'} variant="orange"><SfProjectMessage id="/source_eb5dfa9737325eebac2150a1" params={{p0: (folderBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompareArrows className="w-4 h-4" />)}} /></ActionButton>
              )}
              {memoryReport && memoryReport.summary.fileChanged + memoryReport.summary.conflict
                + memoryReport.summary.extra + memoryReport.summary.invalid === 0
                && memoryReport.summary.projectChanged + memoryReport.summary.missing + memoryReport.summary.sameChange > 0 && (
                <ActionButton onClick={handleSyncProjectChanges} disabled={folderBusy || status === 'loading'} variant="orange"><SfProjectMessage id="/source_c3803475a8000137c171950a" params={{p0: (<RefreshCw className="w-4 h-4" />)}} /></ActionButton>
              )}
              {memoryReport && memoryReport.summary.fileChanged + memoryReport.summary.conflict > 0
                && memoryReport.summary.extra + memoryReport.summary.invalid === 0 && (
                <ActionButton onClick={handleAdoptFileChanges} disabled={folderBusy || status === 'loading'} variant="orange">
                  <Upload className="w-4 h-4" />
                  {memoryReport.summary.conflict > 0 ? sfProjectCopy3.text("/source_f59fabea166f3feafe631abb") : sfProjectCopy3.text("/source_9fd9e063c9735cc2a11f138b")}
                </ActionButton>
              )}
              {memoryReport && memoryReport.summary.conflict > 0 && memoryReport.summary.fileChanged === 0
                && memoryReport.summary.extra + memoryReport.summary.invalid === 0 && (
                <ActionButton onClick={handleResolveConflictsUsingProject} disabled={folderBusy || status === 'loading'} variant="default"><SfProjectMessage id="/source_2a2c6f517a32b8e319de5d6e" params={{p0: (<Download className="w-4 h-4" />)}} /></ActionButton>
              )}
              {memoryReport && memoryReport.summary.missing > 0
                && memoryReport.plan.items.filter(item => item.changeKind === 'file-missing')
                  .every(item => item.identity.documentKind === 'chapter')
                && memoryReport.summary.fileChanged + memoryReport.summary.conflict
                  + memoryReport.summary.extra + memoryReport.summary.invalid === 0 && (
                <ActionButton onClick={handleConfirmMissingChapterDeletion} disabled={folderBusy || status === 'loading'} variant="default"><SfProjectMessage id="/source_895c2239f8cbb91fefe5e397" params={{p0: (<Trash2 className="w-4 h-4" />)}} /></ActionButton>
              )}
              {memoryEnabled && (
                <ActionButton onClick={handleRestoreWorkspace} disabled={folderBusy || status === 'loading'} variant="default"><SfProjectMessage id="/source_17acdae211fa2493ebd89363" params={{p0: (<RotateCcw className="w-4 h-4" />)}} /></ActionButton>
              )}
              <ActionButton onClick={handleSaveToFolder} disabled={folderBusy || status === 'loading'} variant="default">
                {folderBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {folderBusy ? sfProjectCopy3.text("/source_22a6a5323d7302e7754db0e5") : sfProjectCopy3.text("/source_61f5c8838e6be056948ebc35")}
              </ActionButton>
            </div>
            {memoryEnabled && memoryReport && <MemorySelfCheckSummary
              report={memoryReport}
              candidates={memoryCandidates}
              impactPlan={memoryImpactPlan}
            />}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border px-3 py-3">
            <div>
              <p className="text-sm text-text-secondary"><SfProjectMessage id="/source_ad75776307c05fa45a11223b" /></p>
              <p className="mt-0.5 text-xs text-text-muted"><SfProjectMessage id="/source_d5b4389ab7953a5b90466282" /></p>
            </div>
            {onOpenStorageSettings && (
              <ActionButton onClick={onOpenStorageSettings} disabled={!isFSASupported()} variant="orange"><SfProjectMessage id="/source_64d23a0ff72f243d55a0c882" params={{p0: (<FolderOpen className="w-4 h-4" />)}} /></ActionButton>
            )}
          </div>
        )}
        <div className="flex gap-2 flex-wrap border-t border-border/60 pt-3">
          {memoryEnabled && <>
            <ActionButton onClick={handleExportWorkspacePackage} disabled={status === 'loading'} variant="default"><SfProjectMessage id="/source_86c6962b87e88dc30a401bb3" params={{p0: (<Download className="w-4 h-4" />)}} /></ActionButton>
            <ActionButton onClick={() => workspacePackageInputRef.current?.click()} disabled={status === 'loading'} variant="default"><SfProjectMessage id="/source_1a457ef21f3e8e2f6369c5d8" params={{p0: (<Upload className="w-4 h-4" />)}} /></ActionButton>
          </>}
          <input
            ref={workspacePackageInputRef}
            type="file"
            accept=".json,.storyforge.json"
            onChange={handleWorkspacePackageSelected}
            className="hidden"
          />
        </div>
      </SectionCard>

      <SectionCard
        icon={<Stethoscope className="w-5 h-5 text-teal-400" />}
        title={sfProjectCopy.text("/source_db3820cecd670c0a501bc40d")}
        desc={sfAttributeCopy.text("/source_95cb14c74a00775228dcb142")}
      >
        <ActionButton onClick={handleDownloadDiagnostics} disabled={status === 'loading'} variant="default"><SfProjectMessage id="/source_e2e67f63e2d0c4ff9e33ee68" params={{p0: (<Download className="w-4 h-4" />)}} /></ActionButton>
      </SectionCard>
    </div>
  )
}

function MemorySelfCheckSummary({
  report,
  candidates,
  impactPlan,
}: {
  report: WorkspaceSelfCheckReportV1
  candidates: WorkspaceFileCandidateSetV1 | null
  impactPlan: WorkspaceImpactPlanV1 | null
}) {
 const sfDisplayCopy=useSfDisplayCopy()


  const { summary } = report
  const blocked = summary.fileChanged + summary.conflict + summary.extra + summary.invalid
  const fieldLabels: Readonly<Record<string, string>> = {
    logline: '一句话故事',
    concept: '故事概念',
    theme: '主题',
    centralConflict: '核心冲突',
    plotPattern: '情节模式',
    mainPlot: '故事主线',
    subPlots: '故事复线',
    writingStyle: '写作风格',
    narrativePOV: '叙事视角',
    atmosphere: '基调与氛围',
    prohibitions: '禁止事项',
    consistencyRules: '一致性规则',
    specialRequirements: '特殊要求',
  }
  const changeLabels = {
    'project-changed': sfDisplayCopy.text("/source_c001298d51842e985ddf8e57"),
    'file-changed': sfDisplayCopy.text("/source_8c631441033fec43b7847db3"),
    conflict: sfDisplayCopy.text("/source_e0638215206cbe1edc907ab7"),
    'file-missing': sfDisplayCopy.text("/source_4bd8c1b24b4fb95cfc899d80"),
    'file-extra': sfDisplayCopy.text("/source_fe0c6ca42a57ee4711871c99"),
    invalid: sfDisplayCopy.text("/source_1aca47599b3cdb2cf82cb373"),
    'same-change': sfDisplayCopy.text("/source_6faa3da80858b98a55c83069"),
    clean: sfDisplayCopy.text("/source_47db2253141617c8a8ac18b9"),
  } as const
  const changedItems = report.plan.items.filter(item => item.changeKind !== 'clean')
  return (
    <div className={`rounded-lg border px-3 py-2 text-xs ${blocked > 0
      ? 'border-amber-500/30 bg-amber-500/5 text-amber-200'
      : 'border-teal-500/30 bg-teal-500/5 text-text-secondary'}`}>
      <div className="font-medium">
        {blocked > 0 ? <SfProjectMessage2 id="/source_d43bf3d1f32f4d4b32e8fad9" /> : <SfProjectMessage2 id="/source_009bd24f3129b05377ecca22" />}
      </div>
      <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_e567fcf068838f96ca735a63" params={{p0: (summary.clean), p1: (summary.projectChanged), p2: (summary.fileChanged), p3: (' '), p4: (summary.conflict), p5: (summary.missing), p6: (summary.extra + summary.invalid)}} /></p>
      {blocked > 0 && <p className="mt-1"><SfProjectMessage id="/source_69213d7569fa92d66f9b70df" /></p>}
      {changedItems.length > 0 && (
        <div className="mt-2 space-y-1 border-t border-border/60 pt-2">
          <p className="font-medium"><SfProjectMessage id="/source_41e47a4fe765f9f3f8ddc152" /></p>
          {changedItems.slice(0, 12).map(item => (
            <div key={item.identity.documentId} className="text-text-muted">
              <p>{item.relativePath} · {changeLabels[item.changeKind]}</p>
              {item.issues.map(issue => <p key={issue} className="pl-2 text-amber-300">{issue}</p>)}
            </div>
          ))}
          {changedItems.length > 12 && <p className="text-text-muted"><SfProjectMessage id="/source_dec80736aac2ba4840268daa" params={{p0: (changedItems.length - 12)}} /></p>}
        </div>
      )}
      {candidates && candidates.candidates.length > 0 && (
        <div className="mt-2 space-y-1 border-t border-border/60 pt-2">
          <p className="font-medium"><SfProjectMessage id="/source_6c56a79849a43f0af5491cb9" /></p>
          {candidates.candidates.map(candidate => (
            <p key={candidate.candidateId} className="text-text-muted">
              {candidate.relativePath} · {candidate.changedFields.map(field => fieldLabels[field] ?? field).join('、')}
            </p>
          ))}
        </div>
      )}
      {impactPlan && (
        <p className="mt-2 text-text-muted"><SfProjectMessage id="/source_0cbf848f3393dd5bbdc9008b" params={{p0: (impactPlan.counts.deterministic), p1: (impactPlan.counts.manualReview), p2: (' '), p3: (impactPlan.counts.generativeCandidate)}} /></p>
      )}
    </div>
  )
}

function BackupTrustResult({ report }: { report: BackupTrustReport }) {
  return (
    <div className={`rounded-lg border px-3 py-2 text-xs ${report.valid
      ? 'border-green-500/30 bg-green-500/5 text-text-secondary'
      : 'border-red-500/30 bg-red-500/5 text-red-300'}`}>
      <div className="flex items-center gap-2 font-medium">
        {report.valid ? <CheckCircle className="w-3.5 h-3.5 text-green-400" /> : <AlertCircle className="w-3.5 h-3.5" />}
        {report.valid ? <SfProjectMessage2 id="/source_99efa958855a41039a964841" /> : <SfProjectMessage2 id="/source_2c9437b187a48b83fc09eb7c" />}
        {report.projectName && <span className="text-text-muted font-normal">· {report.projectName}</span>}
      </div>
      {report.valid && (
        <p className="mt-1 text-text-muted"><SfProjectMessage id="/source_27952a551fa042e2696c78aa" params={{p0: (report.version), p1: (report.presentTables), p2: (report.recordCount)}} /></p>
      )}
      {report.errors.map(error => <p key={error} className="mt-1 text-red-300">{error}</p>)}
      {report.warnings.map(warning => <p key={warning} className="mt-1 text-amber-300">{warning}</p>)}
    </div>
  )
}

// ── 版本历史 Tab ─────────────────────────────────────────────
function BackupTab({ project }: Props) {
  const sfProjectCopy2 = useSfProjectCopy()

  const { snapshots: storedSnapshots, snapshotsOwner, loading, loadSnapshots, createSnapshot, deleteSnapshot, restoreSnapshot } = useBackupStore()
  const snapshots = snapshotsOwner !== null && snapshotsOwner.projectId === project.id && snapshotsOwner.workspaceUid === project.workspaceUid ? storedSnapshots : []
  const toast = useToast()
  const dialog = useDialog()
  const [creating, setCreating] = useState(false)
  const [restoring, setRestoring] = useState<number | null>(null)
  const [label, setLabel] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [listError, setListError] = useState('')

  useEffect(() => {
    let active = true
    setListError('')
    void loadSnapshots(project.id!).catch(() => {
      if (active) setListError('快照列表读取失败，请保留原稿，重新打开版本历史后再试。')
    })
    return () => { active = false }
  }, [project.id, project.workspaceUid, loadSnapshots])

  const handleCreate = async () => {
    setCreating(true)
    try {
      await createSnapshot(project.id!, label.trim() || `手动备份 ${new Date().toLocaleString(getSfDisplayLocale())}`, 'manual', project.workspaceUid)
      toast.success('快照创建成功')
      setListError('')
      setLabel(''); setShowForm(false)
    } catch (err) {
      toast.error('快照创建失败: ' + (err as Error).message)
    } finally { setCreating(false) }
  }

  const handleRestore = async (snap: Snapshot) => {
    const ok = await dialog.confirm({
      title: `恢复快照「${snap.label}」？`,
      message: '将创建一个新项目，不会覆盖当前项目。',
      confirmText: '恢复为新项目',
    })
    if (!ok) return
    setRestoring(snap.id!)
    try {
      await restoreSnapshot(snap.id!)
      toast.success('恢复成功，已创建新项目')
    } catch (err) { toast.error('恢复失败: ' + (err as Error).message) }
    finally { setRestoring(null) }
  }

  return (
    <div className="space-y-4">
      {/* 新建快照 */}
      {listError && <p role="alert">{listError}</p>}
      <div className="bg-bg-surface border border-border rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-accent" />
            <span className="text-sm font-medium text-text-primary"><SfProjectMessage id="/source_db20d057704f9bee79ca98ec" /></span>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="text-xs text-accent hover:text-accent-hover transition-colors"
          >
            {showForm ? <SfProjectMessage3 id="/source_7f524904aed1e1dcd37a819a" /> : <SfProjectMessage2 id="/source_e514cb19f57a9575fc9de1c0" />}
          </button>
        </div>
        {showForm && (
          <div className="flex gap-2">
            <input
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder={sfProjectCopy2.text("/source_5d4cf016aa0ad053dce123eb")}
              className="flex-1 px-3 py-1.5 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
            />
            <button
              onClick={handleCreate}
              disabled={creating}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-sm rounded hover:bg-accent-hover disabled:opacity-50 transition-colors"
            ><SfProjectMessage id="/source_4b551b657127bbf52f65b18c" params={{p0: (creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />)}} /></button>
          </div>
        )}
      </div>

      {/* 快照列表 */}
      <div className="space-y-2">
        {loading && (
          <div className="flex items-center justify-center py-8 text-text-muted"><SfProjectMessage id="/source_ce37c6170950e923d7392d5b" params={{p0: (<Loader2 className="w-5 h-5 animate-spin mr-2" />)}} /></div>
        )}
        {!loading && snapshots.length === 0 && (
          <div className="text-center text-text-muted text-sm py-10"><SfProjectMessage id="/source_2712500346a1147b1314f621" params={{p0: (<History className="w-8 h-8 mx-auto mb-2 opacity-30" />)}} /></div>
        )}
        {snapshots.map(snap => (
          <div key={snap.id} className="bg-bg-surface border border-border rounded-lg p-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text-primary truncate">{snap.label}</p>
              <p className="text-xs text-text-muted">{new Date(snap.createdAt).toLocaleString(getSfDisplayLocale())}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => handleRestore(snap)}
                disabled={restoring === snap.id}
                title={sfProjectCopy2.text("/source_bc68bcd3bac6b497e121e193")}
                className="p-1.5 text-text-muted hover:text-accent rounded hover:bg-accent/10 transition-colors disabled:opacity-50"
              >
                {restoring === snap.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
              </button>
              <button
                onClick={() => deleteSnapshot(snap.id!)}
                title={sfProjectCopy2.text("/source_ce2dde335d2fcce9cbe98375")}
                className="p-1.5 text-text-muted hover:text-error rounded hover:bg-error/10 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── 共用小组件 ───────────────────────────────────────────────
function StatusBar({ status, message }: { status: ExportStatus; message: string }) {
  const cls = status === 'loading' ? 'bg-accent/10 text-accent'
    : status === 'success' ? 'bg-green-500/10 text-green-400'
    : 'bg-red-500/10 text-red-400'
  return (
    <div className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm ${cls}`}>
      {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {status === 'success' && <CheckCircle className="w-4 h-4 shrink-0" />}
      {status === 'error'   && <AlertCircle className="w-4 h-4 shrink-0" />}
      <span>{message}</span>
    </div>
  )
}

function SectionCard({
  icon, title, desc, badge, children,
}: {
  icon: React.ReactNode; title: string; desc: string; badge?: string; children: React.ReactNode
}) {
  return (
    <div className="bg-bg-surface border border-border rounded-lg p-5 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
        {icon} {title}
        {badge && <span className="text-xs text-text-muted bg-bg-elevated px-2 py-0.5 rounded ml-auto">{badge}</span>}
      </h3>
      <p className="text-xs text-text-muted">{desc}</p>
      {children}
    </div>
  )
}

type ButtonVariant = 'accent' | 'default' | 'blue' | 'yellow' | 'orange'
const VARIANT_CLASS: Record<ButtonVariant, string> = {
  accent:  'bg-accent text-white hover:bg-accent-hover',
  default: 'bg-bg-elevated text-text-secondary hover:bg-bg-hover hover:text-text-primary',
  blue:    'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30',
  yellow:  'bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30',
  orange:  'bg-orange-500/20 text-orange-400 hover:bg-orange-500/30',
}

function ActionButton({
  onClick, disabled, variant, children,
}: {
  onClick: () => void; disabled?: boolean; variant: ButtonVariant; children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 ${VARIANT_CLASS[variant]}`}
    >
      {children}
    </button>
  )
}
