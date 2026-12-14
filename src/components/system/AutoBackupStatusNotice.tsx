import { useProjectMessageState } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale} from "../../i18n"
import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useLayoutEffect, useRef, type MouseEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { backupOwnerKey, readBackupOwner, useBackupStore, type BackupOwner } from '../../stores/backup'
import type { Project } from '../../lib/types'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'

type OwnerProject = Pick<Project, 'id' | 'workspaceUid'>

/** A shared author surface, never a second backup timer. */
export default function AutoBackupStatusNotice({ project }: { project?: OwnerProject }) {
  return project?.id
    ? <BackupDetails owner={{ projectId: project.id, workspaceUid: project.workspaceUid }} />
    : <GlobalBackupNotice />
}

function GlobalBackupNotice() {
  const { key } = useLocation()
  const active = useBackupStore(state => state.activeView)
  const details = useBackupStore(state => state.detailOwnerKey)
  if (!active?.owner || active.routeKey !== key || details === backupOwnerKey(active.owner)) return null
  return <Status owner={active.owner} compact />
}

function BackupDetails({ owner }: { owner: BackupOwner }) {
  const showDetails = useBackupStore(state => state.showBackupDetails)
  const readStatus = useBackupStore(state => state.readAutoBackupStatus)
  const { projectId, workspaceUid } = owner
  useLayoutEffect(() => showDetails({ projectId, workspaceUid }), [projectId, workspaceUid, showDetails])
  useEffect(() => {
    void readStatus(projectId).catch(() => { /* Unknown is not success. */ })
  }, [projectId, workspaceUid, readStatus])
  return <Status owner={owner} />
}

function Status({ owner, compact = false }: { owner: BackupOwner; compact?: boolean }) {
  const sfProjectCopy = useSfProjectCopy()

  const status = useBackupStore(state => state.autoStatus[backupOwnerKey(owner)])
  const createSnapshot = useBackupStore(state => state.createSnapshot)
  const problem = status?.problem
  const maintenance = status?.maintenance ?? []
  const navigate = useNavigate()
  const location = useLocation()
  const frameKey = backupOwnerKey(owner) + ':' + location.key
  const currentFrame = useRef(frameKey)
  currentFrame.current = frameKey
  const active = useRef(true)
  const [navigationError, setNavigationError] = useProjectMessageState('')
  useEffect(() => {
    active.current = true
    setNavigationError('')
    return () => { active.current = false }
  }, [frameKey, setNavigationError])
  const openBackup = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    try {
      await flushPendingEditsV1()
      const actual = await readBackupOwner(owner.projectId)
      if (!active.current || currentFrame.current !== frameKey) return
      if (actual.workspaceUid !== owner.workspaceUid) throw new SfProjectCopyError("/source_91516f448150df4619b3e966", '工作区身份已改变。')
      navigate('/home/data?project=' + owner.projectId)
    } catch {
      if (active.current && currentFrame.current === frameKey) setNavigationError(new ProjectCopyText('/source_33a12672b4e478f7b37e0481', '未能确认当前原稿保存与工作区状态，已停止跳转。请保留当前输入后重试。'))
    }
  }
  if (compact && !problem && maintenance.length === 0) return null
  const retry = () => {
    void createSnapshot(owner.projectId, sfProjectCopy.text('/source_faa71814486db0a0d9a62658'), 'auto', owner.workspaceUid).catch(() => {
      // The original owner retains a safe failure; another owner is never used.
    })
  }
  const latest = status?.lastSuccessAt != null
    ? sfProjectCopy.text('/source_ec24901f0dffde827f821b41', { p0: new Date(status.lastSuccessAt).toLocaleString(getSfDisplayLocale()) })
    : getSfHelperCopy().text("/source_d513cef51fdf2d920a7e14aa")
  return <aside data-auto-backup-notice role={problem ? 'alert' : 'status'} aria-label={sfProjectCopy.text("/source_6455059ad3f592b1e9a92749")}
    className={compact
      ? 'fixed bottom-4 left-4 z-[9998] max-w-md rounded border border-warning/50 bg-bg-surface p-4 text-sm shadow-lg'
      : 'rounded border border-border bg-bg-surface p-3 text-sm'}>
    {problem ? <>
      <strong><SfProjectMessage id="/source_8affee2a9050a553ac70cd22" params={{p0: (status?.state === 'saving' ? getSfHelperCopy().text("/source_daa1f2b85b759e39e6d0700a") : '')}} /></strong>
      <p><SfProjectMessage id="/source_e5457fb0da8b3bacc922f41a" params={{p0: (problem === 'quota' ? getSfHelperCopy().text("/source_562d1b16e1e3e2cc2e46a97e") : getSfHelperCopy().text("/source_3833e443ac5f16b65293e160"))}} /></p>
      <p><SfProjectMessage id="/source_17b2cd5c41efa42fff5c36ff" /></p>
    </> : maintenance.length > 0 ? <>
      <strong><SfProjectMessage id="/source_11012619d300968d6db23c72" params={{p0: (status?.maintenanceType === 'manual' ? getSfHelperCopy().text("/source_65b96c4fe53d25e2ba6ac9b2") : getSfHelperCopy().text("/source_7eb336e42cb5076b0eac0305"))}} /></strong>
      <p><SfProjectMessage id="/source_f6501b4e30d975f30090449c" params={{p0: (maintenance.includes('prune') ? getSfHelperCopy().text("/source_a08340360ef628edd6d57560") : ''), p1: (maintenance.includes('refresh') ? getSfHelperCopy().text("/source_539eea11b1cb961e19f499da") : '')}} /></p>
    </> : <strong>{status?.state === 'saving' ? <SfProjectMessage2 id="/source_a83907eb1a3473077d530b1a" /> : <SfProjectMessage2 id="/source_56bf58277138fd5778fbe59a" />}</strong>}
    <p>{latest}</p>
    {!compact && <p><SfProjectMessage id="/source_aa5af24264a01d172aa65914" /></p>}
    <div className="mt-2 flex flex-wrap gap-3">
      <Link to={'/home/data?project=' + owner.projectId} onClick={event => { void openBackup(event) }}><SfProjectMessage id="/source_10f3d0ef5d12f41aa8e7e69e" /></Link>
      {(problem || maintenance.length > 0) && <button type="button" disabled={status?.state === 'saving'} onClick={retry}><SfProjectMessage id="/source_0f611141eb2d54d38fe3ec56" /></button>}
    </div>
    {navigationError && <p>{navigationError}</p>}
  </aside>
}
