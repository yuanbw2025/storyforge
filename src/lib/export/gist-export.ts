import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyDiagnosticError, ProjectCopyText, readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProjectExportData } from './json-export'
import { readProjectJSONFile } from './json-file'

function apiError(status: number, detail?: string) {
  if (detail != null) return new Error(detail)
  return new SfProjectCopyError('/source_ddfd8b80076a7d18a5eb2b09', `GitHub API 错误 ${status}`, {p0: String(status)})
}

const GIST_API = 'https://api.github.com/gists'
const BACKUP_FILENAME = /^storyforge-.*\.json$/i
const UPLOAD_RECEIPT_FILENAME = 'storyforge-upload-receipt.txt'
const GIST_REVISION = /^[a-f0-9]{40}$/i

type GistFile = { filename: string; content?: string; truncated?: boolean; raw_url?: string }
type GistRevision = { version: string; committed_at: string; change_status?: { additions?: number; deletions?: number } }
type GistDetails = {
  id: string
  html_url?: string
  description?: string
  updated_at?: string
  public?: boolean
  owner?: { login?: string }
  files?: Record<string, GistFile>
  history?: GistRevision[]
}

type GistReadOptions = { signal?: AbortSignal; owner?: string; privateOwner?: string }

function githubHeaders(pat: string) {
  return { Authorization: `Bearer ${pat}`, Accept: 'application/vnd.github+json' }
}

function gistMatchesOwner(gist: GistDetails, options: GistReadOptions) {
  const expected = options.privateOwner ?? options.owner
  return (!options.privateOwner || gist.public === false) &&
    (!expected || gist.owner?.login?.toLowerCase() === expected.toLowerCase())
}

async function readGistListPage(pat: string, page: number, options: GistReadOptions) {
  const query = page === 1 ? 'per_page=100' : `per_page=100&page=${page}`
  const response = await fetch(`${GIST_API}?${query}`, { headers: githubHeaders(pat), signal: options.signal, redirect: 'error' })
  if (!response.ok) throw apiError(response.status)
  const gists = await response.json() as GistDetails[]
  return { gists: gists.filter(gist => gistMatchesOwner(gist, options)),
    nextPage: response.headers?.get('Link')?.includes('rel="next"') ? page + 1 : null }
}

async function readGist(gistId: string, pat: string, sha?: string, options: GistReadOptions = {}): Promise<GistDetails> {
  const url = `${GIST_API}/${encodeURIComponent(gistId)}${sha ? `/${encodeURIComponent(sha)}` : ''}`
  const response = await fetch(url, { headers: githubHeaders(pat), signal: options.signal, redirect: 'error' })
  if (!response.ok) throw apiError(response.status)
  const gist = await response.json() as GistDetails
  if (gist.id !== gistId || !gistMatchesOwner(gist, options)) {
    throw new SfProjectCopyError('/source_e002d52c1e962c34b82ce893', '未能确认该云备份的身份或归属。')
  }
  return gist
}

export interface GistUploadEvidence {
  reference: string
  sourceSha256: string
  filename: string
}

export interface GistConfig {
  pat: string       // GitHub Personal Access Token
  gistId?: string   // 已有 Gist ID（用于更新）
  signal?: AbortSignal
  evidence?: GistUploadEvidence
}

export interface GistResult {
  gistId: string
  url: string
  revision?: string
}

export class GistUploadRejected extends ProjectCopyDiagnosticError {
  constructor(readonly status: number) {
    super(new ProjectCopyText('/source_c03b2ee9bfd43274223c087f', `GitHub 拒绝了云备份上传（${status}）。`, { p0: String(status) }))
  }
}

export function prepareGistUpload(data: ProjectExportData, existingFilename?: string) {
  return {
    name: data.project.name,
    filename: existingFilename ?? `storyforge-${data.project.name.replace(/\s+/g, '-')}.json`,
    content: JSON.stringify(data, null, 2),
  }
}

export type PreparedGistUpload = ReturnType<typeof prepareGistUpload>

const uploadDescriptionSuffix = (reference: string) => ` [storyforge-backup:${reference}]`

/**
 * 将项目数据导出到 GitHub Gist（私密）
 * - 若 gistId 为空：创建新 Gist
 * - 若 gistId 存在：更新已有 Gist
 */
export async function exportToGist(
  backup: PreparedGistUpload,
  config: GistConfig,
  locale: LangCode,
): Promise<GistResult> {
  const evidence = config.evidence
  const files = { [backup.filename]: { content: backup.content } }
  if (evidence) files[UPLOAD_RECEIPT_FILENAME] = { content: JSON.stringify(evidence) }

  const body = {
    description: readPreparedProjectCopy(locale).text('/source_bd46d762099702934417e592', {
      p0: backup.name, p1: new Date().toLocaleString(locale),
    }) + (evidence ? uploadDescriptionSuffix(evidence.reference) : ''),
    ...(config.gistId ? {} : { public: false }),
    files,
  }

  const endpoint = config.gistId ? `${GIST_API}/${encodeURIComponent(config.gistId)}` : GIST_API
  const response = await fetch(endpoint, {
    method: config.gistId ? 'PATCH' : 'POST',
    headers: { ...githubHeaders(config.pat), 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: JSON.stringify(body), signal: config.signal, redirect: 'error',
  })

  if (!response.ok) {
    if (response.status >= 400 && response.status < 500 && response.status !== 408) throw new GistUploadRejected(response.status)
    throw new SfProjectCopyError('/source_25d45339a4d86e02e7a346f0', `无法确认 GitHub 云备份上传结果（${response.status}）。`, { p0: String(response.status) })
  }

  const gist = await response.json() as GistDetails
  if (!gist.id || !gist.html_url || (config.gistId && gist.id !== config.gistId)) throw new SfProjectCopyError('/source_51c297296ed896e428a61038', 'GitHub 未返回可核对的备份身份。')
  return { gistId: gist.id, url: gist.html_url, revision: latestGistRevision(gist) }
}

function latestGistRevision(gist: GistDetails) {
  const version = gist.history?.[0]?.version
  return version && GIST_REVISION.test(version) ? version : undefined
}

export async function readGistBackupHead(gistId: string, pat: string, options: GistReadOptions) {
  const gist = await readGist(gistId, pat, undefined, options)
  return { file: await backupFileFromGist(gist, options.signal), revision: latestGistRevision(gist) }
}

/** Finds the newly created private Gist by the operation's opaque reference, without another upload. */
export async function findCreatedGist(pat: string, username: string, reference: string, signal: AbortSignal) {
  for (let page: number | null = 1; page !== null;) {
    const { gists, nextPage }: Awaited<ReturnType<typeof readGistListPage>> = await readGistListPage(pat, page, { privateOwner: username, signal })
    const matches = gists.filter(gist => gist.description?.endsWith(uploadDescriptionSuffix(reference)))
    if (matches.length) return matches.length === 1 ? matches[0].id : undefined
    page = nextPage
  }
}

export async function readGistUploadEvidence(gistId: string, pat: string, evidence: GistUploadEvidence,
  options: GistReadOptions & { previousRevision?: string; revisionHint?: string }) {
  const current = await readGist(gistId, pat, undefined, options)
  const history = current.history ?? []
  const before = history.findIndex(entry => entry.version === options.previousRevision)
  const revisions = new Set([options.revisionHint, ...(before < 0 ? history : history.slice(0, before)).map(entry => entry.version)])
  const marker = JSON.stringify(evidence)
  for (const revision of revisions) {
    if (!revision || !GIST_REVISION.test(revision)) continue
    const gist = await readGist(gistId, pat, revision, options)
    if (gist.files?.[UPLOAD_RECEIPT_FILENAME]?.content !== marker) continue
    const committedAt = current.history?.find(entry => entry.version === revision)?.committed_at
    const uploadedAt = committedAt && Date.parse(committedAt)
    if (!uploadedAt) return
    return { revision, uploadedAt, file: await backupFileFromGist(gist, options.signal, evidence.filename) }
  }
}

/** 一条云端备份（用于"从云端恢复"列表） */
export interface GistBackupMeta {
  gistId: string
  filename: string
  description: string
  updatedAt: string
  public?: boolean
}

/**
 * 列出该 GitHub 账号下所有"故事熔炉备份"Gist（按更新时间倒序）。
 * 换设备 / 清空浏览器后,即便本地没存 gistId,也能从这里找回备份。
 */
export async function listStoryforgeGists(pat: string): Promise<GistBackupMeta[]> {
  return (await listStoryforgeGistPage(pat, 1)).backups
}

export async function listStoryforgeGistPage(pat: string, page: number, options: GistReadOptions = {}) {
  const { gists, nextPage } = await readGistListPage(pat, page, options)
  const out: GistBackupMeta[] = []
  for (const g of gists) {
    const file = Object.values(g.files ?? {}).find(candidate => BACKUP_FILENAME.test(candidate?.filename ?? ''))
    if (file && g.updated_at) {
      const description = (g.description ?? '').replace(/ \[storyforge-backup:[a-f0-9]{64}\]$/i, '')
      out.push({ gistId: g.id, filename: file.filename, description, updatedAt: g.updated_at, public: g.public })
    }
  }
  return { backups: out, nextPage }
}

/**
 * 从指定 Gist 拉回备份并解析成 ProjectExportData（再交给 importProjectJSON 恢复）。
 */
export async function readGistBackupFile(gistId: string, pat: string, sha?: string, options: GistReadOptions = {}): Promise<File> {
  return backupFileFromGist(await readGist(gistId, pat, sha, options), options.signal)
}

async function backupFileFromGist(gist: GistDetails, signal?: AbortSignal, filename?: string): Promise<File> {
  const file = Object.values(gist.files ?? {}).find(candidate => BACKUP_FILENAME.test(candidate?.filename ?? '') &&
    (!filename || candidate.filename === filename))
  if (!file) throw new SfProjectCopyError("/source_8f349d76fa7939045e8d6114", '该 Gist 里没有故事熔炉备份文件')
  if (file.truncated) {
    if (!file.raw_url) throw new SfProjectCopyError('/source_f0cb30b12248d3563e62efcb', '云备份原件不完整。')
    const url = new URL(file.raw_url)
    if (url.origin !== 'https://gist.githubusercontent.com' || url.username || url.password || url.pathname.split('/')[2] !== gist.id) {
      throw new SfProjectCopyError('/source_e2514586ca9f863729c545c4', '云备份原件地址与该 Gist 不符。')
    }
    const raw = await fetch(url, { signal, credentials: 'omit', redirect: 'error' })
    if (!raw.ok) throw new SfProjectCopyError('/source_3364b9bb5100c81a887aa75f', `无法读取云备份原件（${raw.status}）。`, { p0: String(raw.status) })
    return new File([await raw.blob()], file.filename, { type: 'application/json' })
  }
  if (typeof file.content !== 'string') throw new SfProjectCopyError('/source_f0cb30b12248d3563e62efcb', '云备份原件不完整。')
  return new File([file.content], file.filename, { type: 'application/json' })
}

export async function importFromGist(gistId: string, pat: string, sha?: string): Promise<ProjectExportData> {
  return await readProjectJSONFile(await readGistBackupFile(gistId, pat, sha)) as ProjectExportData
}

/** 一个 Gist 的历史版本（revision = 一次提交） */
export interface GistRevisionMeta {
  /** revision SHA，用于拉该版本快照 */
  version: string
  /** 该版本提交时间（ISO） */
  committedAt: string
  /** 相对上一版的增删行数（GitHub 提供，可空） */
  additions?: number
  deletions?: number
}

/**
 * 列出某个 Gist 的全部历史版本（按时间倒序，最新在前）。
 * Gist 底层是 git 仓库，每次「立即备份」都会自动生成一个 revision，GitHub 永久保留。
 * 注意：GitHub history API 大约只返回最近 ~30 个 revision，更早的会被截断。
 */
export async function listGistRevisions(gistId: string, pat: string,
  options?: GistReadOptions & { verifyBackup?: (file: File) => Promise<void> }): Promise<GistRevisionMeta[]> {
  const gist = await readGist(gistId, pat, undefined, options)
  await options?.verifyBackup?.(await backupFileFromGist(gist, options.signal))
  const history = Array.isArray(gist.history) ? gist.history : []
  return history.map((h): GistRevisionMeta => ({
    version: h.version,
    committedAt: h.committed_at,
    additions: h.change_status?.additions,
    deletions: h.change_status?.deletions,
  }))
}

/** 验证 PAT 是否有效（调用 /user 接口） */
export async function validateGitHubPAT(pat: string, signal?: AbortSignal): Promise<string> {
  const response = await fetch('https://api.github.com/user', { headers: githubHeaders(pat), signal, redirect: 'error' })
  if (!response.ok) throw new SfProjectCopyError("/source_31e80b98623b45b5384d2c81", 'PAT 无效或权限不足')
  const account = await response.json() as { login?: string }
  if (!account.login) throw new SfProjectCopyError('/source_43429b7ece8b785a62f8d6f4', 'GitHub 未返回可核对的账户。')
  return account.login
}
