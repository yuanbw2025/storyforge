/**
 * Gist 云备份 store（FB-11 数据持久 · A）
 *
 * 把项目数据备份到 GitHub 私密 Gist —— 数据离开浏览器存到 GitHub 云端,
 * 清浏览器 / 换设备都不丢,可一键拉回。PAT 默认只存 sessionStorage,
 * 用户显式选择记住本机时才落 localStorage。
 */
import { create } from 'zustand'
import { getLang } from '../i18n'
import { ProjectCopyError } from '../i18n/project-copy-value'
import {
  exportToGist, importFromGist, prepareGistUpload, validateGitHubPAT, listStoryforgeGists, listGistRevisions,
  type GistBackupMeta, type GistRevisionMeta, type GistUploadEvidence,
} from '../lib/export/gist-export'
import { exportProjectJSON, importProjectJSON } from '../lib/export/json-export'

const PAT_KEY = 'sf-gist-pat'
const USER_KEY = 'sf-gist-user'
const AUTO_KEY = 'sf-gist-auto'
const projKey = (projectId: number) => `sf-gist-proj-${projectId}`
const pendingUploadKey = (projectId: number) => `sf-gist-upload-${projectId}`

export interface PendingGistUpload {
  workspaceUid: string
  account: string
  gistId?: string
  previousRevision?: string
  remoteResult?: { gistId: string; revision?: string }
  dispatchedAt: number
  evidence: GistUploadEvidence
}

type VerifiedGistUpload = {
  workspaceUid: string
  account: string
  revision: string
  uploadedAt: number
  evidence: GistUploadEvidence
}

interface ProjBackup { gistId: string; lastBackupAt: number; filename?: string; verifiedUpload?: VerifiedGistUpload }

export function readPendingGistUpload(projectId: number): PendingGistUpload | null {
  const value = localStorage.getItem(pendingUploadKey(projectId))
  return value ? JSON.parse(value) as PendingGistUpload : null
}

export function recordPendingGistUpload(projectId: number, upload: PendingGistUpload) {
  localStorage.setItem(pendingUploadKey(projectId), JSON.stringify(upload))
}

export function finishPendingGistUpload(projectId: number, reference: string,
  proof?: { gistId: string; revision: string; uploadedAt: number }) {
  const pending = readPendingGistUpload(projectId)
  if (!pending || pending.evidence.reference !== reference) return false
  if (proof) writeProj(projectId, { gistId: proof.gistId, lastBackupAt: proof.uploadedAt, filename: pending.evidence.filename,
    verifiedUpload: { workspaceUid: pending.workspaceUid, account: pending.account, revision: proof.revision,
      uploadedAt: proof.uploadedAt, evidence: pending.evidence },
  })
  localStorage.removeItem(pendingUploadKey(projectId))
  return true
}

const backupRequests = new Map<number, Promise<unknown>>()

export async function withWorkspaceGistBackupLock<T>(projectId: number, task: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks
  if (locks) return locks.request(`storyforge-gist-backup:${projectId}`, task)
  const previous = backupRequests.get(projectId) ?? Promise.resolve()
  const request = previous.then(task, task)
  backupRequests.set(projectId, request)
  return request.finally(() => { if (backupRequests.get(projectId) === request) backupRequests.delete(projectId) })
}

function readProj(projectId: number): ProjBackup | null {
  try { const s = localStorage.getItem(projKey(projectId)); return s ? JSON.parse(s) : null } catch { return null }
}
function writeProj(projectId: number, v: ProjBackup) {
  localStorage.setItem(projKey(projectId), JSON.stringify(v))
}

function readSavedAuth(): { pat: string | null; username: string | null; rememberPat: boolean } {
  const sessionPat = sessionStorage.getItem(PAT_KEY)
  if (sessionPat) {
    return {
      pat: sessionPat,
      username: sessionStorage.getItem(USER_KEY),
      rememberPat: false,
    }
  }
  const localPat = localStorage.getItem(PAT_KEY)
  return {
    pat: localPat,
    username: localStorage.getItem(USER_KEY),
    rememberPat: !!localPat,
  }
}

function writeAuth(pat: string, username: string, rememberPat: boolean): void {
  const target = rememberPat ? localStorage : sessionStorage
  const other = rememberPat ? sessionStorage : localStorage
  target.setItem(PAT_KEY, pat)
  target.setItem(USER_KEY, username)
  other.removeItem(PAT_KEY)
  other.removeItem(USER_KEY)
}

function clearAuth(): void {
  localStorage.removeItem(PAT_KEY)
  localStorage.removeItem(USER_KEY)
  sessionStorage.removeItem(PAT_KEY)
  sessionStorage.removeItem(USER_KEY)
}

interface GistState {
  pat: string | null
  username: string | null
  rememberPat: boolean
  autoBackup: boolean
  busy: boolean
  error: string | null
  errorCause?: Error

  /** 连接 GitHub:验证 PAT 并保存 */
  connect: (pat: string, rememberPat?: boolean, authority?: { signal: AbortSignal; assertCurrent: () => void }) => Promise<boolean>
  disconnect: () => void
  setAutoBackup: (on: boolean) => void
  /** 备份指定项目到云端(创建/更新该项目的 Gist) */
  backupProject: (projectId: number, mode?: 'automatic') => Promise<{ url: string } | null>
  /** 从指定 Gist 恢复(新建一个项目),返回新项目 id;传 sha 则恢复该历史版本 */
  restoreFromGist: (gistId: string, sha?: string) => Promise<number | null>
  /** 列出该账号下所有故事熔炉备份(换设备找回用) */
  listBackups: () => Promise<GistBackupMeta[]>
  /** 列出某项目云备份 Gist 的历史版本(版本回溯用) */
  listRevisions: (projectId: number) => Promise<GistRevisionMeta[]>
  /** 读某项目的本地备份状态(gistId / 上次备份时间) */
  projBackup: (projectId: number) => ProjBackup | null
}

function gistFailure(error: Error) {
  return { error: error.message, errorCause: error }
}

function connectionFailure(cause: unknown) {
  return gistFailure(cause instanceof Error ? cause : new ProjectCopyError('/source_89c4766afc85125fd76d094d', '连接失败'))
}

const initialAuth = readSavedAuth()

export const useGistStore = create<GistState>((set, get) => ({
  pat: initialAuth.pat,
  username: initialAuth.username,
  rememberPat: initialAuth.rememberPat,
  autoBackup: localStorage.getItem(AUTO_KEY) === '1',
  busy: false,
  error: null,

  connect: async (pat, rememberPat = false, authority) => {
    set({ busy: true, error: null, errorCause: undefined })
    try {
      const login = await validateGitHubPAT(pat.trim(), authority?.signal)
      authority?.assertCurrent()
      writeAuth(pat.trim(), login, rememberPat)
      set({ pat: pat.trim(), username: login, rememberPat, busy: false })
      return true
    } catch (e) {
      set({ busy: false, ...connectionFailure(e) })
      return false
    }
  },

  disconnect: () => {
    clearAuth()
    localStorage.removeItem(AUTO_KEY)
    set({ pat: null, username: null, rememberPat: false, autoBackup: false, error: null, errorCause: undefined })
  },

  setAutoBackup: (on) => {
    localStorage.setItem(AUTO_KEY, on ? '1' : '0')
    set({ autoBackup: on })
  },

  backupProject: async (projectId, mode) => {
    set({ busy: true, error: null, errorCause: undefined })
    try {
      const locale = getLang()
      return await withWorkspaceGistBackupLock(projectId, async () => {
        if (mode === 'automatic' && !readGistConnectionPreferences().autoBackup) return null
        const { pat } = get()
        if (!pat) throw new ProjectCopyError('/source_38678f3729484b1be66ba6be', '未连接 GitHub')
        const data = await exportProjectJSON(projectId)
        const pending = readPendingGistUpload(projectId)
        if (pending?.workspaceUid === data.project.workspaceUid) throw new ProjectCopyError('/source_e54f22af4be281732740a751', '上次云备份还待核对。可在 StoryForge MCP 查询原操作。')
        const existing = readProj(projectId)
        const backup = prepareGistUpload(data, existing?.filename)
        if (mode === 'automatic' && !readGistConnectionPreferences().autoBackup) return null
        if (get().pat !== pat) throw new ProjectCopyError('/source_f60a6575cc14f852bb8127e8', 'GitHub 连接已改变，未上传云备份。')
        const res = await exportToGist(backup, { pat, gistId: existing?.gistId }, locale)
        writeProj(projectId, { gistId: res.gistId, lastBackupAt: Date.now(), filename: backup.filename,
          ...(existing?.gistId === res.gistId ? { verifiedUpload: existing.verifiedUpload } : {}),
        })
        return { url: res.url }
      })
    } catch (e) {
      set({ ...gistFailure(e instanceof Error ? e : new ProjectCopyError('/source_f3b41489260df9ae13ce1bcd', '备份失败')) })
      return null
    } finally { set({ busy: false }) }
  },

  restoreFromGist: async (gistId, sha) => {
    const { pat } = get()
    if (!pat) { set(gistFailure(new ProjectCopyError('/source_38678f3729484b1be66ba6be', '未连接 GitHub'))); return null }
    set({ busy: true, error: null, errorCause: undefined })
    try {
      const data = await importFromGist(gistId, pat, sha)
      const newId = await importProjectJSON(data as any)
      set({ busy: false })
      return newId
    } catch (e) {
      set({ busy: false, ...gistFailure(e instanceof Error ? e : new ProjectCopyError('/source_89281a45e04f34079e6e7727', '恢复失败')) })
      return null
    }
  },

  listBackups: async () => {
    const { pat } = get()
    if (!pat) return []
    set({ error: null, errorCause: undefined })
    try { return await listStoryforgeGists(pat) }
    catch (cause) {
      set(connectionFailure(cause))
      throw cause
    }
  },

  listRevisions: async (projectId) => {
    const { pat } = get()
    const proj = readProj(projectId)
    if (!pat || !proj?.gistId) return []
    set({ error: null, errorCause: undefined })
    try { return await listGistRevisions(proj.gistId, pat) }
    catch (cause) {
      set(connectionFailure(cause))
      throw cause
    }
  },

  projBackup: (projectId) => readProj(projectId),
}))

export function readGistConnection() {
  const { pat, username } = useGistStore.getState()
  const saved = readSavedAuth()
  if (!pat || !username || saved.pat !== pat || saved.username !== username) return null
  return { pat, username }
}

export function readGistConnectionPreferences() {
  const { rememberPat } = readSavedAuth()
  return { rememberPat, autoBackup: localStorage.getItem(AUTO_KEY) === '1' }
}

function syncGistConnectionStorage(event: StorageEvent) {
  if (event.storageArea === localStorage && (event.key === null || [PAT_KEY, USER_KEY, AUTO_KEY].includes(event.key))) {
    useGistStore.setState({ ...readSavedAuth(), autoBackup: localStorage.getItem(AUTO_KEY) === '1' })
  }
}

window.addEventListener('storage', syncGistConnectionStorage)
import.meta.hot?.dispose(() => window.removeEventListener('storage', syncGistConnectionStorage))
