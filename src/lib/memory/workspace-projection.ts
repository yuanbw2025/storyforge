import { projectCopyParts } from '../../i18n/project-copy-value'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyDomError } from '../../i18n/project-copy-abort'
import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { bytesToHex } from '@noble/hashes/utils.js'
import { marked } from 'marked'
import TurndownService from 'turndown'
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import type { Table, Transaction } from 'dexie'
import { db } from '../db/schema'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { PROJECT_TABLES } from '../registry/project-tables'
import { adopt, hashAdoptRecordFieldsV1 } from '../registry/adopt'
import type { WorkspaceProjectionSpecV1 } from '../registry/types'
import { countWords, htmlToPlainText } from '../utils/html'
import { exportProjectJSON, importProjectJSON, type ProjectExportData } from '../export/json-export'
import { assertTrustedProjectBackup } from '../export/backup-trust'
import { verifyPortableAgentRunProjectionV1, verifyPortableCompletedAgentRunEvidenceV1,
  expectedNodeProducerImportRetirementReasonV1 } from '../agent/run/ledger-portability'
import { toAgentRunProjectionBodyV1 } from '../agent/run/projection'
import { parseAgentRunContract } from '../agent/run/contract'
import { cascadeDeleteProject, transactionTablesFor } from '../registry/lifecycle'
import { cascadeDeleteChapterRecords, type ChapterDeletionPreconditionsV1 } from '../chapters/lifecycle'
import { scopeTransactionTables } from '../workspace/scope'
import { propagateChapterEditStale } from '../consistency/impact-analysis'
import { buildWorkspaceImpactPlanV1 } from './workspace-impact'
import { buildMemoryArtifactIndexV1 } from './settlement'
import { buildMemorySettlementReceiptFromFrozenLedgerV1, hashMemoryArtifactIndexV1,
  memoryRunExportIdV1 } from './settlement-core'
import type {
  Chapter,
  CreativeRules,
  Project,
  StoryCore,
  Work,
  WorkspaceDocumentBindingV1,
  WorkspaceDocumentChangeKindV1,
  WorkspaceDocumentIdentityV1,
  WorkspaceFileAdoptionCandidateV1,
  WorkspaceFileCandidateSetV1,
  WorkspaceManifestV1,
  WorkspacePackageV1,
  WorkspaceSelfCheckActionV1,
  WorkspaceSelfCheckItemV1,
  WorkspaceSelfCheckPlanV1,
  WorkspaceSelfCheckReportV1,
  WorkspaceSyncReceiptV1,
  World,
} from '../types'
import type { WorkspacePackageRestoreIdentityV1, WorkspacePackageRestorePendingV1, WorkspacePackageRestoreReceiptV1 } from '../types/memory-engineering'
import type { WorkspaceScope } from '../types/world-ownership'
import { resolveWorkspaceOwnership } from '../workspace/ownership'
import {
  generateDocumentId,
  isWorkspaceUid,
  isWorkspaceDocumentId,
  isWorkCode,
} from './identity'
import { isCurrentWorldCode } from '../workspace/identity'

const turndown = new TurndownService({
  bulletListMarker: '-',
  codeBlockStyle: 'fenced',
  emDelimiter: '*',
  strongDelimiter: '**',
})

export const WORKSPACE_FILE_SCAN_MAX_BYTES_V1 = 64 * 1024 * 1024
export const WORKSPACE_SCAN_MAX_TOTAL_BYTES_V1 = 256 * 1024 * 1024
const WORKSPACE_PACKAGE_MAX_FILE_BYTES_V1 = WORKSPACE_FILE_SCAN_MAX_BYTES_V1
const WORKSPACE_PACKAGE_MAX_TOTAL_BYTES_V1 = WORKSPACE_SCAN_MAX_TOTAL_BYTES_V1

interface ProjectionDocumentV1 {
  binding: WorkspaceDocumentBindingV1
  identity: WorkspaceDocumentIdentityV1
  semanticValue: Record<string, unknown>
  canonicalHash: string
  text: string
}

interface ParsedWorkspaceDocumentV1 {
  semanticValue: Record<string, unknown>
  canonicalHash: string
}

interface StoryforgeDocumentEnvelopeV1 {
  storyforge: WorkspaceDocumentIdentityV1 & {
    tableName: string
    schemaVersion: 1
  }
  data: Record<string, unknown>
}

interface StoryforgeRecoveryEnvelopeV1 {
  storyforge: WorkspaceDocumentIdentityV1 & {
    tableName: '__recovery__'
    schemaVersion: 1
  }
  backup: ProjectExportData
}

interface StoryforgeMemoryIndexEnvelopeV1 {
  storyforge: WorkspaceDocumentIdentityV1 & {
    tableName: '__memory_index__'
    schemaVersion: 1
  }
  index: Awaited<ReturnType<typeof buildMemoryArtifactIndexV1>>
}

function currentProjectionWorkspaceUid(documents: readonly ProjectionDocumentV1[]): string {
  const workspaceUid = documents[0]?.identity.workspaceUid
  if (!isWorkspaceUid(workspaceUid)) {
    throw new SfProjectCopyError("/source_aaa2f7dcd6f0e1d43165c819", '[memory-workspace] 当前投影缺少有效 Workspace 身份')
  }
  if (documents.some(document => document.identity.workspaceUid !== workspaceUid)) {
    throw new SfProjectCopyError("/source_09223f41454444404a89cf2f", '[memory-workspace] 当前投影混入了其他 Workspace 身份')
  }
  return workspaceUid
}

function normalizeLineEndings(value: string): string {
  return value.replace(/\r\n?/g, '\n')
}

export function chapterHtmlToWorkspaceMarkdownV1(content: string): string {
  if (!content) return ''
  if (!/<\/?[a-z][\s\S]*>/i.test(content)) return normalizeLineEndings(content)
  return normalizeLineEndings(turndown.turndown(content))
}

export function workspaceMarkdownToChapterHtmlV1(markdown: string): string {
  if (!markdown) return ''
  return marked.parse(normalizeLineEndings(markdown), { async: false }) as string
}

function portableSegment(value: string): string {
  return encodeURIComponent(value).replace(/%/g, '_')
}

function assertRelativePath(relativePath: string): string[] {
  if (!relativePath || relativePath.startsWith('/') || relativePath.includes('\\')) {
    throw ((sfErrorP063) => new SfProjectCopyError("/source_82bd4ccd18b54c6d3737e2c3", `[memory-workspace] 非法相对路径: ${sfErrorP063}`, {p0: sfErrorP063}))(`${(relativePath)}`)
  }
  const parts = relativePath.split('/')
  if (parts.some(part => !part || part === '.' || part === '..' || part.includes('\0'))) {
    throw ((sfErrorP062) => new SfProjectCopyError("/source_82bd4ccd18b54c6d3737e2c3", `[memory-workspace] 非法相对路径: ${sfErrorP062}`, {p0: sfErrorP062}))(`${(relativePath)}`)
  }
  return parts
}

async function directoryAt(
  root: FileSystemDirectoryHandle,
  parts: readonly string[],
  create: boolean,
): Promise<FileSystemDirectoryHandle> {
  let current = root
  for (const part of parts) current = await current.getDirectoryHandle(part, { create })
  return current
}

async function readTextAt(root: FileSystemDirectoryHandle, relativePath: string): Promise<string | null> {
  const parts = assertRelativePath(relativePath)
  try {
    const directory = await directoryAt(root, parts.slice(0, -1), false)
    const fileHandle = await directory.getFileHandle(parts[parts.length - 1])
    return await (await fileHandle.getFile()).text()
  } catch (error) {
    if ((error as { name?: string })?.name === 'NotFoundError') return null
    throw error
  }
}

async function fileAt(root: FileSystemDirectoryHandle, relativePath: string): Promise<File | null> {
  const parts = assertRelativePath(relativePath)
  try {
    const directory = await directoryAt(root, parts.slice(0, -1), false)
    return await (await directory.getFileHandle(parts[parts.length - 1])).getFile()
  } catch (error) {
    if ((error as { name?: string })?.name === 'NotFoundError') return null
    throw error
  }
}

async function boundedWorkspaceFileBytes(file: File, relativePath: string | SfProjectCopyFragment): Promise<ArrayBuffer> {
  if (Number.isFinite(file.size) && file.size > WORKSPACE_FILE_SCAN_MAX_BYTES_V1) {
    throw ((sfErrorP061) => new SfProjectCopyError("/source_7918194261c5c2c4023b759e", `[memory-workspace] 文件超过单文件扫描上限: ${sfErrorP061}`, {p0: sfErrorP061}))(sfCopyParameter(relativePath))
  }
  const bytes = await file.arrayBuffer()
  if (bytes.byteLength > WORKSPACE_FILE_SCAN_MAX_BYTES_V1) {
    throw ((sfErrorP060) => new SfProjectCopyError("/source_7918194261c5c2c4023b759e", `[memory-workspace] 文件超过单文件扫描上限: ${sfErrorP060}`, {p0: sfErrorP060}))(sfCopyParameter(relativePath))
  }
  return bytes
}

async function workspaceByteHash(bytes: ArrayBuffer): Promise<string> {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
}

async function assertWorkspaceFilePreimage(
  file: File | null,
  relativePath: string | SfProjectCopyFragment,
  expectedByteHash: string | null,
): Promise<ArrayBuffer | null> {
  const bytes = file == null ? null : await boundedWorkspaceFileBytes(file, relativePath)
  if ((bytes == null ? null : await workspaceByteHash(bytes)) !== expectedByteHash) {
    throw ((sfErrorP059) => new SfProjectCopyError("/source_6e9ca0033940fca8a8277c77", `[memory-workspace] 硬盘文件已变化，拒绝覆盖，请重新检查: ${sfErrorP059}`, {p0: sfErrorP059}))(sfCopyParameter(relativePath))
  }
  return bytes
}

const workspaceUtf8 = new TextDecoder('utf-8', { fatal: true })

async function writeFileAt(
  root: FileSystemDirectoryHandle,
  relativePath: string,
  data: string | ArrayBuffer,
  expectedByteHash?: string | null,
  assertCommitAuthority?: () => Promise<void>,
): Promise<void> {
  if (assertCommitAuthority) await assertCommitAuthority()
  const parts = assertRelativePath(relativePath)
  const directory = await directoryAt(root, parts.slice(0, -1), true)
  const fileHandle = await directory.getFileHandle(parts[parts.length - 1], { create: expectedByteHash == null })
  const writable = await fileHandle.createWritable()
  try {
    if (expectedByteHash !== undefined) {
      // Opening a writer is asynchronous too. Check the actual target after
      // that boundary, and discard the staged stream if an outside writer won.
      await assertWorkspaceFilePreimage(
        await fileHandle.getFile(), relativePath, expectedByteHash ?? await sha256Text(''),
      )
    }
    await writable.write(data)
    if (assertCommitAuthority) await assertCommitAuthority()
    if (expectedByteHash !== undefined) {
      // The target is unchanged until close commits the staged bytes. An edit
      // during write must abort rather than be hidden by that final commit.
      await assertWorkspaceFilePreimage(
        await fileHandle.getFile(), relativePath, expectedByteHash ?? await sha256Text(''),
      )
    }
    await writable.close()
  } catch (error) {
    try { await writable.abort() } catch { /* Retain the original write/guard error. */ }
    throw error
  }
}

function projectionSpec(tableName: string): WorkspaceProjectionSpecV1 {
  const spec = PROJECT_TABLES.find(candidate => candidate.name === tableName)?.workspaceProjection
  if (!spec || spec.classification !== 'editable') {
    throw ((sfErrorP058) => new SfProjectCopyError("/source_23b1c441dd1928ce355fe0f9", `[memory-workspace] ${sfErrorP058} 未登记可编辑文件投影`, {p0: sfErrorP058}))(`${(tableName)}`)
  }
  return spec
}

async function readCurrentPortableRoots(projectId: number): Promise<{
  project: Project
  worlds: World[]
  works: Work[]
}> {
  const ownership = await resolveWorkspaceOwnership(projectId)
  const [worlds, works] = await Promise.all([
    db.worlds.where('projectId').equals(projectId).toArray(),
    db.works.where('projectId').equals(projectId).toArray(),
  ])
  const worldIds = new Set<number>()
  const worldCodes = new Set<string>()
  for (const world of worlds) {
    if (!world.id || !isCurrentWorldCode(world.identityKind, world.code)
      || worldIds.has(world.id) || worldCodes.has(world.code)) {
      throw ((sfErrorP057) => new SfProjectCopyError("/source_f67c0d06a12bc048dec9a0dc", `[memory-workspace] World ${sfErrorP057} 缺少唯一、有效的当前身份`, {p0: sfErrorP057}))(`${(world.id ?? '?')}`)
    }
    worldIds.add(world.id)
    worldCodes.add(world.code)
  }
  const workCodes = new Set<string>()
  for (const work of works) {
    if (!work.id || !worldIds.has(work.worldId) || !isWorkCode(work.code) || workCodes.has(work.code)) {
      throw ((sfErrorP056) => new SfProjectCopyError("/source_c1b91a11da9287a9a096af78", `[memory-workspace] Work ${sfErrorP056} 缺少唯一、有效的当前身份或 World owner`, {p0: sfErrorP056}))(`${(work.id ?? '?')}`)
    }
    workCodes.add(work.code)
  }
  return { project: ownership.project, worlds, works }
}

function identityFor(
  workspaceUid: string,
  binding: WorkspaceDocumentBindingV1,
): WorkspaceDocumentIdentityV1 {
  return {
    version: 1,
    workspaceUid,
    documentId: binding.documentId,
    documentKind: binding.documentKind,
    ...(binding.worldCode ? { worldCode: binding.worldCode } : {}),
    ...(binding.workCode ? { workCode: binding.workCode } : {}),
  }
}

async function ensureBinding(input: {
  projectId: number
  workspaceUid: string
  tableName: string
  recordId: number
  documentKind: string
  codec: WorkspaceDocumentBindingV1['codec']
  editPolicy: WorkspaceDocumentBindingV1['editPolicy']
  worldCode?: string
  workCode?: string
  pathFor: (documentId: string) => string
}): Promise<WorkspaceDocumentBindingV1> {
  const existing = await db.workspaceDocuments
    .where('[projectId+tableName+recordId]')
    .equals([input.projectId, input.tableName, input.recordId])
    .first()
  if (existing) return existing
  const now = Date.now()
  const documentId = generateDocumentId()
  const binding: WorkspaceDocumentBindingV1 = {
    projectId: input.projectId,
    workspaceUid: input.workspaceUid,
    documentId,
    documentKind: input.documentKind,
    tableName: input.tableName,
    recordId: input.recordId,
    ...(input.worldCode ? { worldCode: input.worldCode } : {}),
    ...(input.workCode ? { workCode: input.workCode } : {}),
    relativePath: input.pathFor(documentId),
    codec: input.codec,
    editPolicy: input.editPolicy,
    schemaVersion: 1,
    baselineCanonicalHash: null,
    databaseCanonicalHash: null,
    fileCanonicalHash: null,
    lastSyncRevision: 0,
    createdAt: now,
    updatedAt: now,
  }
  const id = await db.workspaceDocuments.add(binding) as number
  return { ...binding, id }
}

function envelope(
  identity: WorkspaceDocumentIdentityV1,
  tableName: string,
  data: Record<string, unknown>,
): StoryforgeDocumentEnvelopeV1 {
  return { storyforge: { ...identity, tableName, schemaVersion: 1 }, data }
}

function structuredText(codec: 'json' | 'yaml', value: StoryforgeDocumentEnvelopeV1): string {
  if (codec === 'json') return `${JSON.stringify(value, null, 2)}\n`
  return stringifyYaml(value, { lineWidth: 0, sortMapEntries: true })
}

function chapterText(
  identity: WorkspaceDocumentIdentityV1,
  metadata: Record<string, unknown>,
  contentMarkdown: string,
): string {
  const frontmatter = stringifyYaml({
    storyforge: { ...identity, tableName: 'chapters', schemaVersion: 1 },
    data: metadata,
  }, { lineWidth: 0, sortMapEntries: true })
  return `---\n${frontmatter}---\n${contentMarkdown}`
}

function projectSemantic(project: Project): Record<string, unknown> {
  return {
    name: project.name,
    enableMultiWorld: project.enableMultiWorld ?? false,
  }
}

function worldSemantic(world: World): Record<string, unknown> {
  return {
    name: world.name,
    description: world.description,
  }
}

function workSemantic(work: Work, world: World): Record<string, unknown> {
  void world
  return {
    title: work.title,
    description: work.description,
    genres: [...work.genres],
    customGenre: work.customGenre ?? null,
    status: work.status,
    targetWordCount: work.targetWordCount,
    writingStyleId: work.writingStyleId ?? null,
    methodologyId: work.methodologyId ?? null,
    includeCultivationProgressInAI: work.includeCultivationProgressInAI,
  }
}

const PROJECT_WORKSPACE_FIELDS = ['name', 'enableMultiWorld'] as const
const WORLD_WORKSPACE_FIELDS = ['name', 'description'] as const
const WORK_WORKSPACE_FIELDS = [
  'title', 'description', 'genres', 'customGenre', 'status', 'targetWordCount', 'writingStyleId',
  'methodologyId', 'includeCultivationProgressInAI',
] as const
const CHAPTER_WORKSPACE_FIELDS = ['title', 'status', 'order', 'notes', 'content'] as const
const STORY_CORE_DISK_FIELDS = [
  '一句话故事', '故事概念', '主题', '核心冲突', '情节模式', '故事主线', '故事复线',
] as const
const STORY_CORE_FIELD_MAP = {
  一句话故事: 'logline',
  故事概念: 'concept',
  主题: 'theme',
  核心冲突: 'centralConflict',
  情节模式: 'plotPattern',
  故事主线: 'mainPlot',
  故事复线: 'subPlots',
} as const
const CREATIVE_RULES_DISK_FIELDS = [
  '写作风格', '叙事视角', '基调与氛围', '禁止事项', '一致性规则', '特殊要求',
] as const
const CREATIVE_RULES_FIELD_MAP = {
  写作风格: 'writingStyle',
  叙事视角: 'narrativePOV',
  基调与氛围: 'atmosphere',
  禁止事项: 'prohibitions',
  一致性规则: 'consistencyRules',
  特殊要求: 'specialRequirements',
} as const
const POV_FROM_DISK: Readonly<Record<string, CreativeRules['narrativePOV']>> = {
  第一人称: 'first-person',
  第三人称有限: 'third-limited',
  第三人称全知: 'third-omniscient',
  多视角: 'multi-pov',
}
const POV_TO_DISK: Readonly<Record<CreativeRules['narrativePOV'], string>> = {
  'first-person': '第一人称',
  'third-limited': '第三人称有限',
  'third-omniscient': '第三人称全知',
  'multi-pov': '多视角',
}
const WORK_STATUSES = new Set(['drafting', 'ongoing', 'paused', 'completed'])
const CHAPTER_STATUSES = new Set(['outline', 'draft', 'revised', 'polished', 'final'])

function assertExactObjectKeys(
  value: Record<string, unknown>,
  expected: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const expectedSet = new Set(expected)
  const unknown = Object.keys(value).filter(key => !expectedSet.has(key))
  const missing = expected.filter(key => !Object.prototype.hasOwnProperty.call(value, key))
  if (unknown.length || missing.length) {
    throw ((sfErrorP055, sfErrorP111, sfErrorP2) => new SfProjectCopyError("/source_b2aa699cd33c3a583ad8af30", `${sfErrorP055} 字段不匹配（未知: ${sfErrorP111}；缺少: ${sfErrorP2}）`, {p0: sfErrorP055, p1: sfErrorP111, p2: sfErrorP2}))(sfCopyParameter(label), unknown.join(',') || new SfProjectCopyText('/source_764b0851069b349e4069086c', '无'), missing.join(',') || new SfProjectCopyText('/source_764b0851069b349e4069086c', '无'))
  }
}

function strictString(value: unknown, field: string | SfProjectCopyFragment, nonEmpty = false): string {
  if (typeof value !== 'string') throw ((sfErrorP054) => new SfProjectCopyError("/source_105f4c9e14088064ffa0f788", `${sfErrorP054} 必须是字符串`, {p0: sfErrorP054}))(sfCopyParameter(field))
  const normalized = value.trim()
  if (nonEmpty && !normalized) throw ((sfErrorP053) => new SfProjectCopyError("/source_96eca5170efc9cd1f27e8a00", `${sfErrorP053} 不得为空`, {p0: sfErrorP053}))(sfCopyParameter(field))
  return normalized
}

function strictNullableString(value: unknown, field: string | SfProjectCopyFragment): string | null {
  return value == null ? null : strictString(value, field)
}

function strictGenres(value: unknown, field: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) {
    throw ((sfErrorP052) => new SfProjectCopyError("/source_e5af7f28cd64b084bce38f83", `${sfErrorP052} 必须是字符串数组`, {p0: sfErrorP052}))(sfCopyParameter(field))
  }
  return [...value]
}

function strictStringList(value: unknown, field: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) {
    throw ((sfErrorP051) => new SfProjectCopyError("/source_66289ed235519ca76ab5fc4d", `${sfErrorP051} 必须是字符串列表`, {p0: sfErrorP051}))(sfCopyParameter(field))
  }
  return value.map(item => item.trim()).filter(Boolean)
}

function parseStoredStringList(value: string | undefined, field: string | SfProjectCopyFragment): string[] {
  try {
    return strictStringList(JSON.parse(value || '[]'), field)
  } catch (error) {
    throw ((sfErrorP050, sfErrorP110) => new SfProjectCopyError("/source_931fbae9cbc19b4750f381ae", `[memory-workspace] ${sfErrorP050} 不是有效字符串列表：${sfErrorP110}`, {p0: sfErrorP050, p1: sfErrorP110}))(sfCopyParameter(field), `${((error as Error).message)}`)
  }
}

function strictNumber(value: unknown, field: string | SfProjectCopyFragment, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || (integer && !Number.isInteger(value))) {
    throw ((sfErrorP049, sfErrorP19) => new SfProjectCopyError("/source_bc688100c990ee1f02d4dad2", `${sfErrorP049} 必须是${sfErrorP19}`, {p0: sfErrorP049, p1: sfErrorP19}))(sfCopyParameter(field), integer ? new SfProjectCopyText('/source_234e39dca364f5c9cdd90b90', '非负整数') : new SfProjectCopyText('/source_9d31357acb8a58a7cc884e0c', '非负数字'))
  }
  return value
}

function strictEnum(value: unknown, field: string | SfProjectCopyFragment, allowed: ReadonlySet<string>): string {
  if (typeof value !== 'string' || !allowed.has(value)) {
    throw ((sfErrorP048) => new SfProjectCopyError("/source_ec811761bf6d3ab7c57f5c46", `${sfErrorP048} 不是允许的枚举值`, {p0: sfErrorP048}))(sfCopyParameter(field))
  }
  return value
}

function normalizeWorkspaceSemanticV1(
  tableName: string,
  semanticValue: Record<string, unknown>,
): { semanticValue: Record<string, unknown>; patch: Record<string, unknown>; compareAndSetFields: readonly string[] } {
  if (tableName === 'projects') {
    assertExactObjectKeys(semanticValue, PROJECT_WORKSPACE_FIELDS, 'LocalWorkspace')
    const normalized = {
      name: strictString(semanticValue.name, 'name', true),
      enableMultiWorld: (() => {
        if (typeof semanticValue.enableMultiWorld !== 'boolean') throw new SfProjectCopyError("/source_5ec995bd53416085b32d2569", 'enableMultiWorld 必须是布尔值')
        return semanticValue.enableMultiWorld
      })(),
    }
    return { semanticValue: normalized, patch: normalized, compareAndSetFields: PROJECT_WORKSPACE_FIELDS }
  }
  if (tableName === 'worlds') {
    assertExactObjectKeys(semanticValue, WORLD_WORKSPACE_FIELDS, new SfProjectCopyText("/source_924a5634fba4c68fd3077293",'World'))
    const normalized = {
      name: strictString(semanticValue.name, 'name', true),
      description: strictString(semanticValue.description, 'description'),
    }
    return { semanticValue: normalized, patch: normalized, compareAndSetFields: WORLD_WORKSPACE_FIELDS }
  }
  if (tableName === 'works') {
    assertExactObjectKeys(semanticValue, WORK_WORKSPACE_FIELDS, new SfProjectCopyText("/source_dcaac95cc3eda978b812277b",'Work'))
    const normalized = {
      title: strictString(semanticValue.title, 'title', true),
      description: strictString(semanticValue.description, 'description'),
      genres: strictGenres(semanticValue.genres, 'genres'),
      customGenre: strictNullableString(semanticValue.customGenre, 'customGenre'),
      status: strictEnum(semanticValue.status, 'status', WORK_STATUSES),
      targetWordCount: strictNumber(semanticValue.targetWordCount, 'targetWordCount', true),
      writingStyleId: strictNullableString(semanticValue.writingStyleId, 'writingStyleId'),
      methodologyId: strictNullableString(semanticValue.methodologyId, 'methodologyId'),
      includeCultivationProgressInAI: (() => {
        if (typeof semanticValue.includeCultivationProgressInAI !== 'boolean') {
          throw new SfProjectCopyError("/source_9b3b27bb765ba5c5e4345181", 'includeCultivationProgressInAI 必须是布尔值')
        }
        return semanticValue.includeCultivationProgressInAI
      })(),
    }
    return { semanticValue: normalized, patch: normalized, compareAndSetFields: WORK_WORKSPACE_FIELDS }
  }
  if (tableName === 'chapters') {
    const diskFields = ['title', 'status', 'order', 'notes', 'contentMarkdown'] as const
    assertExactObjectKeys(semanticValue, diskFields, 'Chapter')
    const contentMarkdown = chapterHtmlToWorkspaceMarkdownV1(
      workspaceMarkdownToChapterHtmlV1(strictString(semanticValue.contentMarkdown, 'contentMarkdown')),
    )
    const content = workspaceMarkdownToChapterHtmlV1(contentMarkdown)
    const normalized = {
      title: strictString(semanticValue.title, 'title', true),
      status: strictEnum(semanticValue.status, 'status', CHAPTER_STATUSES),
      order: strictNumber(semanticValue.order, 'order', true),
      notes: strictString(semanticValue.notes, 'notes'),
      contentMarkdown,
    }
    return {
      semanticValue: normalized,
      patch: {
        title: normalized.title,
        status: normalized.status,
        order: normalized.order,
        notes: normalized.notes,
        content,
        wordCount: countWords(htmlToPlainText(content)),
      },
      compareAndSetFields: [...CHAPTER_WORKSPACE_FIELDS, 'wordCount'],
    }
  }
  if (tableName === 'storyCores') {
    assertExactObjectKeys(semanticValue, STORY_CORE_DISK_FIELDS, new SfForwardedCopy("/source_d6a46897afa83acc4a2219e3",'故事核心'))
    const normalized = Object.fromEntries(STORY_CORE_DISK_FIELDS.map(field => [
      field,
      strictString(semanticValue[field], field),
    ]))
    return {
      semanticValue: normalized,
      patch: Object.fromEntries(STORY_CORE_DISK_FIELDS.map(field => [
        STORY_CORE_FIELD_MAP[field],
        normalized[field],
      ])),
      compareAndSetFields: Object.values(STORY_CORE_FIELD_MAP),
    }
  }
  if (tableName === 'creativeRules') {
    assertExactObjectKeys(semanticValue, CREATIVE_RULES_DISK_FIELDS, new SfForwardedCopy("/source_ca73a9cbe1c02d2943218f87",'创作规则'))
    const povLabel = strictString(semanticValue.叙事视角, new SfForwardedCopy("/source_3be6a150041d3a50321cfe2e",'叙事视角'), true)
    const narrativePOV = POV_FROM_DISK[povLabel]
    if (!narrativePOV) throw new SfProjectCopyError("/source_0a4fc8afa1bc8f2952bdb48c", '叙事视角必须是第一人称、第三人称有限、第三人称全知或多视角')
    const normalized = {
      写作风格: strictString(semanticValue.写作风格, new SfProjectCopyText("/source_827addfc00adb9437344e2bc",'写作风格')),
      叙事视角: povLabel,
      基调与氛围: strictString(semanticValue.基调与氛围, new SfProjectCopyText("/source_29dbcf0a29ebccdb8aa4bfe9",'基调与氛围')),
      禁止事项: strictStringList(semanticValue.禁止事项, new SfProjectCopyText("/source_bea6d40584bbf3afa6dcc6b6",'禁止事项')),
      一致性规则: strictStringList(semanticValue.一致性规则, new SfProjectCopyText("/source_6a25db32d67811561b7b0ef1",'一致性规则')),
      特殊要求: strictString(semanticValue.特殊要求, new SfProjectCopyText("/source_cbfdbf58ca59dfb3182cade7",'特殊要求')),
    }
    return {
      semanticValue: normalized,
      patch: {
        writingStyle: normalized.写作风格,
        narrativePOV,
        atmosphere: normalized.基调与氛围,
        prohibitions: JSON.stringify(normalized.禁止事项),
        consistencyRules: JSON.stringify(normalized.一致性规则),
        specialRequirements: normalized.特殊要求,
      },
      compareAndSetFields: Object.values(CREATIVE_RULES_FIELD_MAP),
    }
  }
  throw ((sfErrorP047) => new SfProjectCopyError("/source_208daa046c7c498e56d4920e", `[memory-workspace] ${sfErrorP047} 没有登记反向字段映射`, {p0: sfErrorP047}))(`${(tableName)}`)
}

function chapterSemantic(chapter: Chapter): Record<string, unknown> {
  return {
    title: chapter.title,
    status: chapter.status,
    order: chapter.order,
    notes: chapter.notes ?? '',
    contentMarkdown: chapterHtmlToWorkspaceMarkdownV1(chapter.content),
  }
}

function storyCoreSemantic(row: StoryCore): Record<string, unknown> {
  return {
    一句话故事: row.logline ?? '',
    故事概念: row.concept ?? '',
    主题: row.theme ?? '',
    核心冲突: row.centralConflict ?? '',
    情节模式: row.plotPattern ?? '',
    故事主线: row.mainPlot ?? '',
    故事复线: row.subPlots ?? '',
  }
}

function creativeRulesSemantic(row: CreativeRules): Record<string, unknown> {
  const pov = POV_TO_DISK[row.narrativePOV]
  if (!pov) throw ((sfErrorP046) => new SfProjectCopyError("/source_07d5c6cc780134b3169ab3d2", `[memory-workspace] creativeRules#${sfErrorP046} 叙事视角无效`, {p0: sfErrorP046}))(`${(row.id ?? '?')}`)
  return {
    写作风格: row.writingStyle ?? '',
    叙事视角: pov,
    基调与氛围: row.atmosphere,
    禁止事项: parseStoredStringList(row.prohibitions, new SfProjectCopyText("/source_bea6d40584bbf3afa6dcc6b6",'禁止事项')),
    一致性规则: parseStoredStringList(row.consistencyRules, new SfProjectCopyText("/source_6a25db32d67811561b7b0ef1",'一致性规则')),
    特殊要求: row.specialRequirements ?? '',
  }
}

async function createProjectionDocument(input: {
  projectId: number
  workspaceUid: string
  tableName: 'projects' | 'worlds' | 'works' | 'chapters' | 'storyCores' | 'creativeRules'
  recordId: number
  semanticValue: Record<string, unknown>
  worldCode?: string
  workCode?: string
  pathFor: (documentId: string) => string
}): Promise<ProjectionDocumentV1> {
  const spec = projectionSpec(input.tableName)
  const normalized = normalizeWorkspaceSemanticV1(input.tableName, input.semanticValue)
  const binding = await ensureBinding({
    ...input,
    documentKind: spec.documentKind,
    codec: spec.codec,
    editPolicy: spec.editPolicy,
  })
  const identity = identityFor(input.workspaceUid, binding)
  const canonicalHash = await hashCanonicalValue(normalized.semanticValue)
  let text: string
  if (spec.mapper === 'chapter-markdown-v1') {
    const { contentMarkdown, ...metadata } = normalized.semanticValue
    text = chapterText(identity, metadata, String(contentMarkdown ?? ''))
  } else {
    text = structuredText(spec.codec as 'json' | 'yaml', envelope(identity, input.tableName, normalized.semanticValue))
  }
  return {
    binding: { ...binding, databaseCanonicalHash: canonicalHash },
    identity,
    semanticValue: normalized.semanticValue,
    canonicalHash,
    text,
  }
}

async function createRecoveryProjectionDocumentV1(
  projectId: number,
  workspaceUid: string,
): Promise<ProjectionDocumentV1> {
  const backup = await exportProjectJSON(projectId)
  // Export time is transport metadata, not project state. Keeping it fixed makes
  // repeated self-checks deterministic when no registered content changed.
  backup.exportedAt = 0
  const binding = await ensureBinding({
    projectId,
    workspaceUid,
    tableName: '__recovery__',
    recordId: projectId,
    documentKind: 'recovery-capsule',
    codec: 'json',
    editPolicy: 'machine-readonly',
    pathFor: () => '.storyforge/recovery/project.json',
  })
  const identity = identityFor(workspaceUid, binding)
  const semanticValue = backup as unknown as Record<string, unknown>
  const canonicalHash = await hashCanonicalValue(semanticValue)
  const text = `${JSON.stringify({
    storyforge: { ...identity, tableName: '__recovery__', schemaVersion: 1 },
    backup,
  } satisfies StoryforgeRecoveryEnvelopeV1, null, 2)}\n`
  return {
    binding: { ...binding, databaseCanonicalHash: canonicalHash },
    identity,
    semanticValue,
    canonicalHash,
    text,
  }
}

async function createMemoryIndexProjectionDocumentV1(
  projectId: number,
  workspaceUid: string,
): Promise<ProjectionDocumentV1> {
  // The projected file describes the state after this manual sync commits.
  // Persisting the pre-sync dirty bit would make the index invalidate itself
  // forever, so the transaction's intended postcondition is explicitly clean.
  const index = await buildMemoryArtifactIndexV1(projectId, { projectedWorkspaceDirty: false })
  const binding = await ensureBinding({
    projectId,
    workspaceUid,
    tableName: '__memory_index__',
    recordId: projectId,
    documentKind: 'memory-artifact-index',
    codec: 'json',
    editPolicy: 'machine-readonly',
    pathFor: () => '.storyforge/runs/memory-index.json',
  })
  const identity = identityFor(workspaceUid, binding)
  const semanticValue = index as unknown as Record<string, unknown>
  const canonicalHash = await hashCanonicalValue(semanticValue)
  const text = `${JSON.stringify({
    storyforge: { ...identity, tableName: '__memory_index__', schemaVersion: 1 },
    index,
  } satisfies StoryforgeMemoryIndexEnvelopeV1, null, 2)}\n`
  return {
    binding: { ...binding, databaseCanonicalHash: canonicalHash },
    identity,
    semanticValue,
    canonicalHash,
    text,
  }
}

export async function buildWorkspaceProjectionV1(projectId: number): Promise<ProjectionDocumentV1[]> {
  return buildWorkspaceProjectionWithChapterSourcesV1(projectId)
}

type ChapterDeletionSourceV1 = ChapterDeletionPreconditionsV1['chapters'][number]

async function buildWorkspaceProjectionWithChapterSourcesV1(
  projectId: number,
  chapterSources?: Map<number, ChapterDeletionSourceV1>,
): Promise<ProjectionDocumentV1[]> {
  const { project, worlds, works } = await readCurrentPortableRoots(projectId)
  const workspaceUid = project.workspaceUid!
  const worldById = new Map(worlds.map(world => [world.id!, world]))
  const workById = new Map(works.map(work => [work.id!, work]))
  const documents: ProjectionDocumentV1[] = []

  documents.push(await createProjectionDocument({
    projectId, workspaceUid, tableName: 'projects', recordId: projectId,
    semanticValue: projectSemantic(project),
    pathFor: () => 'storyforge.workspace.json',
  }))

  for (const world of worlds.sort((left, right) => left.code.localeCompare(right.code))) {
    documents.push(await createProjectionDocument({
      projectId, workspaceUid, tableName: 'worlds', recordId: world.id!, worldCode: world.code,
      semanticValue: worldSemantic(world),
      pathFor: () => `worlds/${portableSegment(world.code)}/world.yaml`,
    }))
  }

  for (const work of works.sort((left, right) => left.code!.localeCompare(right.code!))) {
    const world = worldById.get(work.worldId)
    if (!world) throw ((sfErrorP045) => new SfProjectCopyError("/source_ff249382cf674eeda8b2c7a6", `[memory-workspace] Work ${sfErrorP045} 缺少同项目 World`, {p0: sfErrorP045}))(`${(work.id)}`)
    documents.push(await createProjectionDocument({
      projectId, workspaceUid, tableName: 'works', recordId: work.id!,
      worldCode: world.code, workCode: work.code,
      semanticValue: workSemantic(work, world),
      pathFor: () => `works/${portableSegment(work.code!)}/work.yaml`,
    }))
  }

  const [storyCores, creativeRules] = await Promise.all([
    db.storyCores.where('projectId').equals(projectId).toArray(),
    db.creativeRules.where('projectId').equals(projectId).toArray(),
  ])
  for (const [tableName, rows] of [
    ['storyCores', storyCores],
    ['creativeRules', creativeRules],
  ] as const) {
    const seenWorkIds = new Set<number>()
    for (const row of [...rows].sort((left, right) => (left.id ?? 0) - (right.id ?? 0))) {
      const workId = (row as typeof row & { workId?: number }).workId
      const work = workId == null ? undefined : workById.get(workId)
      if (!row.id || !work) {
        throw ((sfErrorP044, sfErrorP18) => new SfProjectCopyError("/source_523bffe3b2fc1ed30395afc7", `[memory-workspace] ${sfErrorP044}#${sfErrorP18} 缺少明确 Work owner`, {p0: sfErrorP044, p1: sfErrorP18}))(`${(tableName)}`, `${(row.id ?? '?')}`)
      }
      if (seenWorkIds.has(work.id!)) {
        throw ((sfErrorP043, sfErrorP17) => new SfProjectCopyError("/source_5071d779935e29be343b9fcb", `[memory-workspace] Work ${sfErrorP043} 存在多份 ${sfErrorP17} 单例，拒绝生成歧义文件`, {p0: sfErrorP043, p1: sfErrorP17}))(`${(work.id)}`, `${(tableName)}`)
      }
      seenWorkIds.add(work.id!)
      const world = worldById.get(work.worldId)
      if (!world) throw ((sfErrorP042, sfErrorP16) => new SfProjectCopyError("/source_0c66f926b404e946b142cd5f", `[memory-workspace] ${sfErrorP042}#${sfErrorP16} 的 World owner 无效`, {p0: sfErrorP042, p1: sfErrorP16}))(`${(tableName)}`, `${(row.id)}`)
      documents.push(await createProjectionDocument({
        projectId,
        workspaceUid,
        tableName,
        recordId: row.id,
        worldCode: world.code,
        workCode: work.code,
        semanticValue: tableName === 'storyCores'
          ? storyCoreSemantic(row as StoryCore)
          : creativeRulesSemantic(row as CreativeRules),
        pathFor: () => `works/${portableSegment(work.code!)}/memory/${
          tableName === 'storyCores' ? 'story-core.yaml' : 'creative-rules.yaml'
        }`,
      }))
    }
  }

  const rows = await db.chapters.where('projectId').equals(projectId).toArray()
  const chapters = chapterSources ? rows.map(row => structuredClone(row)) : rows
  for (const chapter of chapters.sort((left, right) => left.order - right.order || (left.id ?? 0) - (right.id ?? 0))) {
    const workId = (chapter as Chapter & { workId?: number }).workId
    const work = workId == null ? undefined : workById.get(workId)
    if (!work) throw ((sfErrorP041) => new SfProjectCopyError("/source_9aa0cf1173536f3e202dd485", `[memory-workspace] Chapter ${sfErrorP041} 缺少 Work owner`, {p0: sfErrorP041}))(`${(chapter.id)}`)
    const world = worldById.get(work.worldId)
    if (!world) throw ((sfErrorP040) => new SfProjectCopyError("/source_5ab2066c05e44e602ea5f8d0", `[memory-workspace] Chapter ${sfErrorP040} 的 World owner 无效`, {p0: sfErrorP040}))(`${(chapter.id)}`)
    chapterSources?.set(chapter.id!, {
      id: chapter.id!, recordPreimage: canonicalStringify(chapter),
      scope: { projectId, worldId: work.worldId, workId: work.id! },
      worldCode: world.code, workCode: work.code!,
    })
    documents.push(await createProjectionDocument({
      projectId, workspaceUid, tableName: 'chapters', recordId: chapter.id!,
      worldCode: world.code, workCode: work.code,
      semanticValue: chapterSemantic(chapter),
      pathFor: documentId => `works/${portableSegment(work.code!)}/chapters/${documentId}.md`,
    }))
  }
  // A registry-derived, read-only recovery capsule mirrors every exportable
  // formal/evidence table, including Harness ledgers. It is not a fourth write
  // authority: external edits are quarantined and never adopted.
  documents.push(await createRecoveryProjectionDocumentV1(projectId, workspaceUid))
  documents.push(await createMemoryIndexProjectionDocumentV1(projectId, workspaceUid))
  return documents
}

function assertDocumentIdentity(
  raw: unknown,
  expected: ProjectionDocumentV1,
): asserts raw is StoryforgeDocumentEnvelopeV1['storyforge'] {
  if (!raw || typeof raw !== 'object') throw new SfProjectCopyError("/source_1557aaaf9ef5c6bdc74fc384", '缺少 storyforge 文档身份')
  const identity = raw as Record<string, unknown>
  if (
    identity.version !== 1
    || identity.schemaVersion !== 1
    || identity.workspaceUid !== expected.identity.workspaceUid
    || identity.documentId !== expected.identity.documentId
    || identity.documentKind !== expected.identity.documentKind
    || identity.tableName !== expected.binding.tableName
    || (expected.identity.worldCode != null && identity.worldCode !== expected.identity.worldCode)
    || (expected.identity.workCode != null && identity.workCode !== expected.identity.workCode)
  ) throw new SfProjectCopyError("/source_ccf7d6e75fb8ed5672f24b73", 'storyforge 文档身份、作用域或 schema 不匹配')
}

async function parseProjectionDocument(
  expected: ProjectionDocumentV1,
  text: string,
): Promise<ParsedWorkspaceDocumentV1> {
  let semanticValue: Record<string, unknown>
  if (expected.binding.documentKind === 'memory-artifact-index') {
    const decoded = JSON.parse(text) as Partial<StoryforgeMemoryIndexEnvelopeV1>
    assertDocumentIdentity(decoded.storyforge, expected)
    if (!decoded.index || decoded.index.version !== 1
      || decoded.index.workspaceUid !== expected.identity.workspaceUid
      || typeof decoded.index.workspaceDirty !== 'boolean'
      || await hashCanonicalValue({
        version: decoded.index.version,
        workspaceUid: decoded.index.workspaceUid,
        workspaceDirty: decoded.index.workspaceDirty,
        runs: decoded.index.runs,
      }) !== decoded.index.indexHash) {
      throw new SfProjectCopyError("/source_f25777ee05eea47a70a33572", '记忆产物索引格式或 hash 无效')
    }
    semanticValue = decoded.index as unknown as Record<string, unknown>
    return { semanticValue, canonicalHash: await hashCanonicalValue(semanticValue) }
  }
  if (expected.binding.documentKind === 'recovery-capsule') {
    const decoded = JSON.parse(text) as Partial<StoryforgeRecoveryEnvelopeV1>
    assertDocumentIdentity(decoded.storyforge, expected)
    assertTrustedProjectBackup(decoded.backup)
    const backupWorkspaceUid = (decoded.backup.project as Project).workspaceUid
    if (backupWorkspaceUid !== expected.identity.workspaceUid) {
      throw new SfProjectCopyError("/source_5396582a8e6bb55157453354", '恢复胶囊 workspaceUid 与工作区身份不匹配')
    }
    semanticValue = decoded.backup as unknown as Record<string, unknown>
    return { semanticValue, canonicalHash: await hashCanonicalValue(semanticValue) }
  }
  if (expected.binding.codec === 'markdown-frontmatter') {
    const normalized = normalizeLineEndings(text)
    if (!normalized.startsWith('---\n')) throw new SfProjectCopyError("/source_b55b8f53941ecb7a11c75b98", 'Markdown 缺少 YAML front matter')
    const marker = normalized.indexOf('\n---\n', 4)
    if (marker < 0) throw new SfProjectCopyError("/source_a32783450f1d11810ad6c76c", 'Markdown front matter 未闭合')
    const header = parseYaml(normalized.slice(4, marker)) as Partial<StoryforgeDocumentEnvelopeV1>
    assertDocumentIdentity(header?.storyforge, expected)
    if (!header.data || typeof header.data !== 'object') throw new SfProjectCopyError("/source_afa049186a0b97573f204a99", 'Markdown 缺少 data 元数据')
    semanticValue = {
      ...header.data,
      contentMarkdown: normalized.slice(marker + 5),
    }
  } else {
    const decoded = expected.binding.codec === 'json'
      ? JSON.parse(text) as Partial<StoryforgeDocumentEnvelopeV1>
      : parseYaml(text) as Partial<StoryforgeDocumentEnvelopeV1>
    assertDocumentIdentity(decoded?.storyforge, expected)
    if (!decoded.data || typeof decoded.data !== 'object' || Array.isArray(decoded.data)) {
      throw new SfProjectCopyError("/source_e4b76f492195d4920ea8ee46", '结构化文档缺少 data 对象')
    }
    semanticValue = decoded.data
  }
  const normalized = normalizeWorkspaceSemanticV1(expected.binding.tableName, semanticValue)
  return {
    semanticValue: normalized.semanticValue,
    canonicalHash: await hashCanonicalValue(normalized.semanticValue),
  }
}

export function classifyWorkspaceDocumentChangeV1(input: {
  baselineCanonicalHash: string | null
  databaseCanonicalHash: string | null
  fileCanonicalHash: string | null
  fileInvalid?: boolean
}): WorkspaceDocumentChangeKindV1 {
  if (input.fileInvalid) return 'invalid'
  const { baselineCanonicalHash: baseline, databaseCanonicalHash: database, fileCanonicalHash: file } = input
  if (baseline == null) {
    if (database != null && file == null) return 'project-changed'
    if (database == null && file != null) return 'file-extra'
    if (database != null && file != null) return database === file ? 'same-change' : 'conflict'
    return 'clean'
  }
  if (database == null && file == null) return 'clean'
  if (database != null && file == null) return 'file-missing'
  if (database == null && file != null) return 'file-extra'
  if (database === baseline && file === baseline) return 'clean'
  if (database !== baseline && file === baseline) return 'project-changed'
  if (database === baseline && file !== baseline) return 'file-changed'
  if (database === file) return 'same-change'
  return 'conflict'
}

function actionFor(changeKind: WorkspaceDocumentChangeKindV1): WorkspaceSelfCheckActionV1 {
  switch (changeKind) {
    case 'clean': return 'none'
    case 'project-changed': return 'write-file'
    case 'file-changed': return 'stage-adoption'
    case 'same-change': return 'accept-same-change'
    case 'conflict': return 'resolve-conflict'
    case 'file-missing': return 'restore-file'
    case 'file-extra': return 'review-extra-file'
    case 'invalid': return 'quarantine'
  }
}

function summarize(items: readonly WorkspaceSelfCheckItemV1[]): WorkspaceSelfCheckReportV1['summary'] {
  const count = (kind: WorkspaceDocumentChangeKindV1) => items.filter(item => item.changeKind === kind).length
  return {
    clean: count('clean'),
    projectChanged: count('project-changed'),
    fileChanged: count('file-changed'),
    sameChange: count('same-change'),
    conflict: count('conflict'),
    missing: count('file-missing'),
    extra: count('file-extra'),
    invalid: count('invalid'),
  }
}

async function readManifest(root: FileSystemDirectoryHandle): Promise<WorkspaceManifestV1 | null> {
  const raw = await readTextAt(root, '.storyforge/manifest.json')
  if (raw == null) return null
  const parsed = JSON.parse(raw) as WorkspaceManifestV1
  const { manifestHash, ...body } = parsed
  if (parsed.version !== 1 || await hashCanonicalValue(body) !== manifestHash) {
    throw new SfProjectCopyError("/source_d82c6bc6eb70a967717c3112", '[memory-workspace] manifest 完整性校验失败')
  }
  return parsed
}

export async function buildWorkspaceSelfCheckReportV1(
  projectId: number,
  root: FileSystemDirectoryHandle,
): Promise<WorkspaceSelfCheckReportV1> {
  return buildWorkspaceSelfCheckWithChapterSourcesV1(projectId, root)
}

async function buildWorkspaceSelfCheckWithChapterSourcesV1(
  projectId: number,
  root: FileSystemDirectoryHandle,
  chapterSources?: Map<number, ChapterDeletionSourceV1>,
): Promise<WorkspaceSelfCheckReportV1> {
  const documents = await buildWorkspaceProjectionWithChapterSourcesV1(projectId, chapterSources)
  const items: WorkspaceSelfCheckItemV1[] = []
  let scannedBytes = 0
  for (const document of documents) {
    const file = await fileAt(root, document.binding.relativePath)
    let fileCanonicalHash: string | null = null
    let fileByteHash: string | null | undefined = file ? undefined : null
    let fileInvalid = false
    const issues: string[] = []
    if (file != null) {
      try {
        // This report grants executable actions. Metadata is not content
        // identity: external editors can preserve both size and lastModified.
        const declaredBytes = Number.isFinite(file.size) && file.size > 0 ? file.size : 0
        if (declaredBytes > WORKSPACE_FILE_SCAN_MAX_BYTES_V1) {
          throw ((sfErrorP039) => new SfProjectCopyError("/source_7918194261c5c2c4023b759e", `[memory-workspace] 文件超过单文件扫描上限: ${sfErrorP039}`, {p0: sfErrorP039}))(`${(document.binding.relativePath)}`)
        }
        if (scannedBytes >= WORKSPACE_SCAN_MAX_TOTAL_BYTES_V1
          || declaredBytes > WORKSPACE_SCAN_MAX_TOTAL_BYTES_V1 - scannedBytes) {
          throw ((sfErrorP038) => new SfProjectCopyError("/source_9d2e98ec6b25ec99b04f7450", `[memory-workspace] 工作区本次扫描超过大小上限: ${sfErrorP038}`, {p0: sfErrorP038}))(`${(document.binding.relativePath)}`)
        }
        const bytes = await boundedWorkspaceFileBytes(file, document.binding.relativePath)
        scannedBytes += Math.max(declaredBytes, bytes.byteLength)
        if (scannedBytes > WORKSPACE_SCAN_MAX_TOTAL_BYTES_V1) {
          throw ((sfErrorP037) => new SfProjectCopyError("/source_9d2e98ec6b25ec99b04f7450", `[memory-workspace] 工作区本次扫描超过大小上限: ${sfErrorP037}`, {p0: sfErrorP037}))(`${(document.binding.relativePath)}`)
        }
        fileByteHash = await workspaceByteHash(bytes)
        fileCanonicalHash = (await parseProjectionDocument(document, workspaceUtf8.decode(bytes))).canonicalHash
      } catch (error) {
        fileInvalid = true
        issues.push((error as Error).message)
      }
    }
    let changeKind = classifyWorkspaceDocumentChangeV1({
      baselineCanonicalHash: document.binding.baselineCanonicalHash,
      databaseCanonicalHash: document.canonicalHash,
      fileCanonicalHash,
      fileInvalid,
    })
    if (document.binding.editPolicy === 'machine-readonly'
      && !['clean', 'project-changed', 'same-change', 'file-missing'].includes(changeKind)) {
      changeKind = 'invalid'
      issues.push(getProjectCopy().text('/source_4d3d00134b65c8057d9e43ec'))
    }
    items.push({
      identity: document.identity,
      relativePath: document.binding.relativePath,
      codec: document.binding.codec,
      editPolicy: document.binding.editPolicy,
      baselineCanonicalHash: document.binding.baselineCanonicalHash,
      databaseCanonicalHash: document.canonicalHash,
      fileCanonicalHash,
      fileByteHash,
      changeKind,
      proposedAction: actionFor(changeKind),
      issues,
    })
  }

  const manifest = await readManifest(root)
  const knownIds = new Set(documents.map(document => document.identity.documentId))
  for (const entry of manifest?.documents ?? []) {
    if (knownIds.has(entry.documentId)) continue
    const identity: WorkspaceDocumentIdentityV1 = {
      version: 1,
      workspaceUid: manifest!.workspaceUid,
      documentId: entry.documentId,
      documentKind: entry.documentKind,
    }
    items.push({
      identity,
      relativePath: entry.relativePath,
      codec: entry.codec,
      editPolicy: entry.editPolicy,
      baselineCanonicalHash: entry.canonicalHash,
      databaseCanonicalHash: null,
      fileCanonicalHash: entry.canonicalHash,
      changeKind: 'file-extra',
      proposedAction: 'review-extra-file',
      issues: [getProjectCopy().text('/source_be82ff640c0bb7a6a739be6a')],
    })
  }

  const planBody = {
    version: 1 as const,
    projectId,
    workspaceUid: currentProjectionWorkspaceUid(documents),
    modelPolicy: 'none' as const,
    items,
  }
  const planHash = await hashCanonicalValue(planBody)
  const plan: WorkspaceSelfCheckPlanV1 = {
    ...planBody,
    planId: `CHECK-${planHash.slice(0, 20)}`,
    createdAt: Date.now(),
    planHash,
  }
  return { version: 1, plan, summary: summarize(items), checkedAt: Date.now(), zeroModelCalls: true }
}

function candidatePatchForSemanticChanges(
  tableName: string,
  databaseSemantic: Record<string, unknown>,
  fileSemantic: Record<string, unknown>,
  fullPatch: Record<string, unknown>,
): Record<string, unknown> {
  const changed = Object.keys(fileSemantic).filter(key => (
    JSON.stringify(databaseSemantic[key]) !== JSON.stringify(fileSemantic[key])
  ))
  if (tableName === 'chapters') {
    const patch: Record<string, unknown> = {}
    for (const key of changed) {
      if (key === 'contentMarkdown') {
        patch.content = fullPatch.content
        patch.wordCount = fullPatch.wordCount
      } else {
        patch[key] = fullPatch[key]
      }
    }
    return patch
  }
  if (tableName === 'storyCores' || tableName === 'creativeRules') {
    const fieldMap: Readonly<Record<string, string>> = tableName === 'storyCores'
      ? STORY_CORE_FIELD_MAP
      : CREATIVE_RULES_FIELD_MAP
    return Object.fromEntries(changed.map(key => {
      const internalField = fieldMap[key]
      if (!internalField) throw ((sfErrorP036, sfErrorP15) => new SfProjectCopyError("/source_298ac1f4ceaf021c23f9c041", `[memory-workspace] ${sfErrorP036} 磁盘字段 ${sfErrorP15} 没有 FIELD_REGISTRY 映射`, {p0: sfErrorP036, p1: sfErrorP15}))(`${(tableName)}`, `${(key)}`)
      return [internalField, fullPatch[internalField]]
    }))
  }
  return Object.fromEntries(changed.map(key => [key, fullPatch[key]]))
}

async function readProjectionRecord(document: ProjectionDocumentV1): Promise<Record<string, unknown>> {
  const table = PROJECT_TABLES.find(spec => spec.name === document.binding.tableName)?.table
  if (!table) throw ((sfErrorP035) => new SfProjectCopyError("/source_f0993d0566fd9e3dcb3c7e9b", `[memory-workspace] ${sfErrorP035} 未登记`, {p0: sfErrorP035}))(`${(document.binding.tableName)}`)
  const record = await table.get(document.binding.recordId)
  if (!record) throw ((sfErrorP034, sfErrorP14) => new SfProjectCopyError("/source_b9ea99c19aa56e497675801b", `[memory-workspace] ${sfErrorP034}#${sfErrorP14} 已不存在`, {p0: sfErrorP034, p1: sfErrorP14}))(`${(document.binding.tableName)}`, `${(document.binding.recordId)}`)
  return record as Record<string, unknown>
}

/**
 * Parse disk edits into frozen, author-reviewable candidates. This is a pure
 * inspection step: it performs no adoption, file write, or model call.
 */
export async function buildWorkspaceFileAdoptionCandidatesV1(input: {
  projectId: number
  root: FileSystemDirectoryHandle
  expectedPlanHash?: string
  includeConflicts?: boolean
}): Promise<WorkspaceFileCandidateSetV1> {
  const report = await buildWorkspaceSelfCheckReportV1(input.projectId, input.root)
  if (input.expectedPlanHash != null && report.plan.planHash !== input.expectedPlanHash) {
    throw new SfProjectCopyError("/source_1d70c6de6ee8cd9b4ec1999d", '[memory-workspace] 自检后项目或硬盘已变化，请重新检查')
  }
  const documents = await buildWorkspaceProjectionV1(input.projectId)
  const byId = new Map(documents.map(document => [document.identity.documentId, document]))
  const candidates: WorkspaceFileAdoptionCandidateV1[] = []
  for (const item of report.plan.items) {
    const adoptable = item.changeKind === 'file-changed'
      || (input.includeConflicts === true && item.changeKind === 'conflict')
    if (!adoptable) continue
    const document = byId.get(item.identity.documentId)
    if (!document) throw ((sfErrorP033) => new SfProjectCopyError("/source_dce67ce4d42e221b40af2c7c", `[memory-workspace] 候选文档 ${sfErrorP033} 已不存在`, {p0: sfErrorP033}))(`${(item.identity.documentId)}`)
    const file = await fileAt(input.root, document.binding.relativePath)
    if (file == null) throw ((sfErrorP032) => new SfProjectCopyError("/source_c2542308bca0b22e80ed07a6", `[memory-workspace] 候选文件 ${sfErrorP032} 已不存在`, {p0: sfErrorP032}))(`${(document.binding.relativePath)}`)
    const bytes = await boundedWorkspaceFileBytes(file, document.binding.relativePath)
    const parsed = await parseProjectionDocument(document, workspaceUtf8.decode(bytes))
    if (await workspaceByteHash(bytes) !== item.fileByteHash || parsed.canonicalHash !== item.fileCanonicalHash) {
      throw ((sfErrorP031) => new SfProjectCopyError("/source_72629dc75ecde37e28f91202", `[memory-workspace] 候选文件已变化，请重新检查: ${sfErrorP031}`, {p0: sfErrorP031}))(`${(document.binding.relativePath)}`)
    }
    const normalized = normalizeWorkspaceSemanticV1(document.binding.tableName, parsed.semanticValue)
    const patch = candidatePatchForSemanticChanges(
      document.binding.tableName,
      document.semanticValue,
      normalized.semanticValue,
      normalized.patch,
    )
    if (Object.keys(patch).length === 0) continue
    const record = await readProjectionRecord(document)
    const compareAndSetExpectedHash = await hashAdoptRecordFieldsV1(record, normalized.compareAndSetFields)
    const candidateBody = {
      version: 1 as const,
      planHash: report.plan.planHash,
      identity: item.identity,
      tableName: document.binding.tableName as WorkspaceFileAdoptionCandidateV1['tableName'],
      recordId: document.binding.recordId,
      relativePath: document.binding.relativePath,
      changedFields: Object.keys(patch).sort(),
      patch,
      compareAndSetFields: [...normalized.compareAndSetFields].sort(),
      compareAndSetExpectedHash,
      baselineCanonicalHash: item.baselineCanonicalHash,
      databaseCanonicalHash: item.databaseCanonicalHash,
      fileCanonicalHash: item.fileCanonicalHash,
    }
    const candidateHash = await hashCanonicalValue(candidateBody)
    candidates.push({
      ...candidateBody,
      candidateId: `MEMORY-CANDIDATE-${candidateHash.slice(0, 20)}`,
      candidateHash,
      createdAt: Date.now(),
    })
  }
  const blockedDocumentIds = report.plan.items
    .filter(item => ['conflict', 'file-extra', 'invalid'].includes(item.changeKind))
    .filter(item => !(input.includeConflicts && item.changeKind === 'conflict'))
    .map(item => item.identity.documentId)
  return {
    version: 1,
    projectId: input.projectId,
    planHash: report.plan.planHash,
    candidates,
    blockedDocumentIds,
    createdAt: Date.now(),
    zeroModelCalls: true,
  }
}

async function scopeForWorkspaceCandidateV1(
  projectId: number,
  candidate: WorkspaceFileAdoptionCandidateV1,
): Promise<WorkspaceScope> {
  const workspaceScope = (await resolveWorkspaceOwnership(projectId)).scope
  if (candidate.tableName === 'works') {
    const work = await db.works.get(candidate.recordId)
    if (!work) throw ((sfErrorP030) => new SfProjectCopyError("/source_7707ba2b1c8860cae2cc8273", `[memory-workspace] Work ${sfErrorP030} 已不存在`, {p0: sfErrorP030}))(`${(candidate.recordId)}`)
    return { projectId, worldId: work.worldId, workId: candidate.recordId }
  }
  if (candidate.tableName === 'chapters') {
    const chapter = await db.chapters.get(candidate.recordId) as (Chapter & { workId?: number }) | undefined
    const workId = chapter?.workId
    const work = workId == null ? undefined : await db.works.get(workId)
    if (!chapter || !work) throw ((sfErrorP029) => new SfProjectCopyError("/source_7c6530c27c8442a38c2d5f5b", `[memory-workspace] Chapter ${sfErrorP029} 缺少有效 Work owner`, {p0: sfErrorP029}))(`${(candidate.recordId)}`)
    return { projectId, worldId: work.worldId, workId: workId! }
  }
  if (candidate.tableName === 'storyCores' || candidate.tableName === 'creativeRules') {
    const table = candidate.tableName === 'storyCores' ? db.storyCores : db.creativeRules
    const record = await table.get(candidate.recordId) as ({ workId?: number } & Record<string, unknown>) | undefined
    const work = record?.workId == null ? undefined : await db.works.get(record.workId)
    if (!record || !work || work.projectId !== projectId) {
      throw ((sfErrorP028, sfErrorP13) => new SfProjectCopyError("/source_4d8a0b608ac890a8223b3b27", `[memory-workspace] ${sfErrorP028}#${sfErrorP13} 缺少有效 Work owner`, {p0: sfErrorP028, p1: sfErrorP13}))(`${(candidate.tableName)}`, `${(candidate.recordId)}`)
    }
    return { projectId, worldId: work.worldId, workId: work.id! }
  }
  return workspaceScope
}

/**
 * Author-confirmed disk→IndexedDB adoption. Every candidate crosses the same
 * FIELD_REGISTRY/AdoptionSchema/adopt() boundary as Harness output and is
 * protected by the frozen field-set CAS. Conflicts require explicit file-wins.
 */
export async function adoptWorkspaceFileChangesV1(input: {
  projectId: number
  root: FileSystemDirectoryHandle
  expectedPlanHash: string
  conflictResolution?: 'reject' | 'file-wins'
  assertCommitAuthority?: () => Promise<void>
  assertRecordAuthority?: () => Promise<void>
}): Promise<WorkspaceSyncReceiptV1> {
  const includeConflicts = input.conflictResolution === 'file-wins'
  const candidateSet = await buildWorkspaceFileAdoptionCandidatesV1({
    projectId: input.projectId,
    root: input.root,
    expectedPlanHash: input.expectedPlanHash,
    includeConflicts,
  })
  if (candidateSet.blockedDocumentIds.length) {
    throw ((sfErrorP027) => new SfProjectCopyError("/source_d52a3f553ed018478bbcab23", `[memory-workspace] 仍有 ${sfErrorP027} 个冲突、额外或损坏文档待处理`, {p0: sfErrorP027}))(`${(candidateSet.blockedDocumentIds.length)}`)
  }
  if (candidateSet.candidates.length === 0) {
    throw new SfProjectCopyError("/source_13fa8159c8682ae2be59ecf0", '[memory-workspace] 没有可采纳的本地改动')
  }
  const impactPlan = await buildWorkspaceImpactPlanV1({
    projectId: input.projectId,
    candidateSet,
  })

  for (const candidate of candidateSet.candidates) {
    if (input.assertCommitAuthority) await input.assertCommitAuthority()
    const scope = await scopeForWorkspaceCandidateV1(input.projectId, candidate)
    const result = await adopt({
      projectId: input.projectId,
      scope,
      recordId: candidate.recordId,
      target: candidate.tableName,
      mode: 'replace',
      data: { ...candidate.patch },
      compareAndSet: {
        kind: 'record-fields-value-hash',
        fields: candidate.compareAndSetFields,
        expectedHash: candidate.compareAndSetExpectedHash,
        assertCommitAuthority: input.assertRecordAuthority,
      },
    })
    if (result.written.length !== 1 || result.skipped.length || result.unknown.length || result.typeErrors.length) {
      throw ((sfErrorP026) => new SfProjectCopyError("/source_a5de455658a3b8b74533a8be", `[memory-workspace] 候选 ${sfErrorP026} 采纳失败或已过期，请重新检查`, {p0: sfErrorP026}))(`${(candidate.candidateId)}`)
    }
    if (candidate.tableName === 'chapters' && candidate.changedFields.includes('content')) {
      await propagateChapterEditStale(scope, candidate.recordId)
    }
  }

  const postAdoption = await buildWorkspaceSelfCheckReportV1(input.projectId, input.root)
  const unresolved = postAdoption.plan.items.filter(item => (
    ['file-changed', 'conflict', 'file-extra', 'invalid'].includes(item.changeKind)
  ))
  if (unresolved.length) {
    throw ((sfErrorP025) => new SfProjectCopyError("/source_802f167658df2241fc90dcf3", `[memory-workspace] 已安全停止：采纳后仍有 ${sfErrorP025} 项需重新核对`, {p0: sfErrorP025}))(`${(unresolved.length)}`)
  }
  const receipt = await synchronizeProjectChangesToFolderV1({
    projectId: input.projectId,
    root: input.root,
    expectedPlanHash: postAdoption.plan.planHash,
    assertCommitAuthority: input.assertCommitAuthority,
  })
  const receiptBody = {
    ...receipt,
    databaseAdoptionReceiptHashes: [
      ...candidateSet.candidates.map(candidate => candidate.candidateHash),
      impactPlan.planHash,
    ],
  }
  const { receiptHash: _oldReceiptHash, ...hashable } = receiptBody
  return { ...receiptBody, receiptHash: await hashCanonicalValue(hashable) }
}

function assertProjectToFileSafe(
  report: WorkspaceSelfCheckReportV1,
  approvedDatabaseWins = new Set<string>(),
  approvedRemovedDocuments = new Set<string>(),
  approvedRecoveryDocuments = new Set<string>(),
): void {
  const blocked = report.plan.items.filter(item => ![
    'clean', 'project-changed', 'same-change', 'file-missing',
  ].includes(item.changeKind) && !(
    item.changeKind === 'conflict' && approvedDatabaseWins.has(item.identity.documentId)
  ) && !(
    item.changeKind === 'file-extra' && approvedRemovedDocuments.has(item.identity.documentId)
  ) && !(
    item.changeKind === 'invalid' && approvedRecoveryDocuments.has(item.identity.documentId)
  ))
  if (blocked.length) {
    throw ((sfErrorP024) => new SfProjectCopyError("/source_db230bc32c8ff5faf247114b", `[memory-workspace] 存在 ${sfErrorP024} 个硬盘改动、冲突或损坏项，拒绝覆盖`, {p0: sfErrorP024}))(`${(blocked.length)}`)
  }
}

async function buildManifest(
  documents: readonly ProjectionDocumentV1[],
  revision: number,
): Promise<WorkspaceManifestV1> {
  const body = {
    version: 1 as const,
    workspaceUid: currentProjectionWorkspaceUid(documents),
    revision,
    writtenAt: Date.now(),
    hashAlgorithm: 'sha256-canonical-v1' as const,
    documents: documents.map(document => ({
      documentId: document.identity.documentId,
      documentKind: document.identity.documentKind,
      tableName: document.binding.tableName,
      relativePath: document.binding.relativePath,
      codec: document.binding.codec,
      editPolicy: document.binding.editPolicy,
      canonicalHash: document.canonicalHash,
      schemaVersion: document.binding.schemaVersion,
    })).sort((left, right) => left.relativePath.localeCompare(right.relativePath)),
  }
  return { ...body, manifestHash: await hashCanonicalValue(body) }
}

export async function synchronizeProjectChangesToFolderV1(input: {
  projectId: number
  root: FileSystemDirectoryHandle
  expectedPlanHash: string
  /** Internal conflict resolution proof; ordinary project sync never supplies it. */
  approvedDatabaseWinsDocumentIds?: readonly string[]
  /** Internal proof for an explicitly confirmed registered deletion. */
  approvedRemovedDocumentIds?: readonly string[]
  /** Internal proof that an invalid file is a target of the pending write saga. */
  approvedRecoveryDocumentIds?: readonly string[]
  assertCommitAuthority?: () => Promise<void>
}): Promise<WorkspaceSyncReceiptV1> {
  const currentReport = await buildWorkspaceSelfCheckReportV1(input.projectId, input.root)
  if (currentReport.plan.planHash !== input.expectedPlanHash) {
    throw new SfProjectCopyError("/source_1d70c6de6ee8cd9b4ec1999d", '[memory-workspace] 自检后项目或硬盘已变化，请重新检查')
  }
  const approvedDatabaseWins = new Set(input.approvedDatabaseWinsDocumentIds ?? [])
  const approvedRemovedDocuments = new Set(input.approvedRemovedDocumentIds ?? [])
  const approvedRecoveryDocuments = new Set(input.approvedRecoveryDocumentIds ?? [])
  assertProjectToFileSafe(currentReport, approvedDatabaseWins, approvedRemovedDocuments, approvedRecoveryDocuments)
  const documents = await buildWorkspaceProjectionV1(input.projectId)
  const byId = new Map(documents.map(document => [document.identity.documentId, document]))
  await writeFileAt(input.root, '.storyforge/transactions/pending.json', `${JSON.stringify({
    version: 1,
    state: 'filesystem-pending',
    plan: currentReport.plan,
  }, null, 2)}\n`, undefined, input.assertCommitAuthority)

  for (const item of currentReport.plan.items) {
    if (!['project-changed', 'file-missing'].includes(item.changeKind)
      && !approvedDatabaseWins.has(item.identity.documentId)
      && !approvedRecoveryDocuments.has(item.identity.documentId)) continue
    const document = byId.get(item.identity.documentId)
    if (!document) throw ((sfErrorP023) => new SfProjectCopyError("/source_5f67e74679305513577fab75", `[memory-workspace] 计划文档 ${sfErrorP023} 已不存在`, {p0: sfErrorP023}))(`${(item.identity.documentId)}`)
    if (document.canonicalHash !== item.databaseCanonicalHash) {
      throw ((sfErrorP022) => new SfProjectCopyError("/source_5bdbc31e151098f744488add", `[memory-workspace] 计划中的项目内容已变化，请重新检查: ${sfErrorP022}`, {p0: sfErrorP022}))(`${(document.binding.relativePath)}`)
    }
    const path = document.binding.relativePath
    const expectedByteHash = item.fileByteHash
    if (expectedByteHash === undefined) {
      throw ((sfErrorP021) => new SfProjectCopyError("/source_7aaa0e56d500fa44eb7701ec", `[memory-workspace] 文件未通过实际内容核对，拒绝覆盖: ${sfErrorP021}`, {p0: sfErrorP021}))(`${(path)}`)
    }
    const previous = await assertWorkspaceFilePreimage(await fileAt(input.root, path), path, expectedByteHash)
    if (previous != null) {
      await writeFileAt(
        input.root,
        `.storyforge/history/${currentReport.plan.planId}/${document.binding.relativePath}`,
        previous,
        undefined,
        input.assertCommitAuthority,
      )
    }
    await writeFileAt(input.root, path, document.text, expectedByteHash, input.assertCommitAuthority)
    const readBackFile = await fileAt(input.root, document.binding.relativePath)
    const readBack = readBackFile == null ? null : await boundedWorkspaceFileBytes(readBackFile, path)
    if (readBack == null || await workspaceByteHash(readBack) !== await sha256Text(document.text)
      || (await parseProjectionDocument(document, workspaceUtf8.decode(readBack))).canonicalHash !== document.canonicalHash) {
      throw ((sfErrorP020) => new SfProjectCopyError("/source_d391cbb9fb7a46c4e2fb44c3", `[memory-workspace] 写后回读失败: ${sfErrorP020}`, {p0: sfErrorP020}))(`${(document.binding.relativePath)}`)
    }
  }

  const revision = Math.max(0, ...documents.map(document => document.binding.lastSyncRevision)) + 1
  const nextBindings = await Promise.all(documents.map(async document => {
    const file = await fileAt(input.root, document.binding.relativePath)
    return {
      ...document.binding,
      baselineCanonicalHash: document.canonicalHash,
      databaseCanonicalHash: document.canonicalHash,
      fileCanonicalHash: document.canonicalHash,
      ...(file && Number.isFinite(file.size) && file.size > 0 ? { fileByteLength: file.size } : {}),
      ...(file && Number.isFinite(file.lastModified) && file.lastModified > 0 ? { fileLastModified: file.lastModified } : {}),
      lastSyncRevision: revision,
      updatedAt: Date.now(),
    }
  }))
  const portableBindings = nextBindings.map(binding => ({
    version: 1,
    workspaceUid: binding.workspaceUid,
    documentId: binding.documentId,
    documentKind: binding.documentKind,
    tableName: binding.tableName,
    relativePath: binding.relativePath,
    worldCode: binding.worldCode ?? null,
    workCode: binding.workCode ?? null,
    schemaVersion: binding.schemaVersion,
    canonicalHash: binding.baselineCanonicalHash,
  }))
  await writeFileAt(input.root, '.storyforge/bindings.json', `${JSON.stringify(portableBindings, null, 2)}\n`, undefined, input.assertCommitAuthority)
  const manifest = await buildManifest(documents, revision)
  // Commit marker is deliberately the final disk write.
  await writeFileAt(input.root, '.storyforge/manifest.json', `${JSON.stringify(manifest, null, 2)}\n`, undefined, input.assertCommitAuthority)
  if (input.assertCommitAuthority) await input.assertCommitAuthority()
  await db.workspaceDocuments.bulkPut(nextBindings)

  const receiptBody = {
    version: 1 as const,
    receiptId: `SYNC-${currentReport.plan.planHash.slice(0, 20)}-${revision}`,
    planId: currentReport.plan.planId,
    projectId: input.projectId,
    workspaceUid: currentReport.plan.workspaceUid,
    state: 'completed' as const,
    databaseAdoptionReceiptHashes: [] as string[],
    writtenDocumentHashes: Object.fromEntries(documents.map(document => [document.identity.documentId, document.canonicalHash])),
    manifestHash: manifest.manifestHash,
    completedAt: Date.now(),
  }
  return { ...receiptBody, receiptHash: await hashCanonicalValue(receiptBody) }
}

/** Explicit whole-document database-wins conflict resolution. */
export async function resolveWorkspaceConflictsUsingDatabaseV1(input: {
  projectId: number
  root: FileSystemDirectoryHandle
  expectedPlanHash: string
  assertCommitAuthority?: () => Promise<void>
}): Promise<WorkspaceSyncReceiptV1> {
  const report = await buildWorkspaceSelfCheckReportV1(input.projectId, input.root)
  if (report.plan.planHash !== input.expectedPlanHash) {
    throw new SfProjectCopyError("/source_1d70c6de6ee8cd9b4ec1999d", '[memory-workspace] 自检后项目或硬盘已变化，请重新检查')
  }
  const conflicts = report.plan.items.filter(item => item.changeKind === 'conflict')
  if (!conflicts.length) throw new SfProjectCopyError("/source_5214bf41d776b82c7b35c27a", '[memory-workspace] 没有需要选择项目版本的冲突')
  const independentDiskChanges = report.plan.items.filter(item => (
    ['file-changed', 'file-extra', 'invalid'].includes(item.changeKind)
  ))
  if (independentDiskChanges.length) {
    throw new SfProjectCopyError("/source_74ad38167e1a54ab7767bbf7", '[memory-workspace] 另有独立本地改动或损坏项，请先分别处理')
  }
  return synchronizeProjectChangesToFolderV1({
    ...input,
    approvedDatabaseWinsDocumentIds: conflicts.map(item => item.identity.documentId),
  })
}

export interface MissingChapterFileDeletionV1 {
  projectId: number
  workspaceUid: string
  planHash: string
  chapters: readonly {
    chapterId: number
    title: string
    workId: number
    documentId: string
    relativePath: string
    archivePath: string
    archiveByteHash: string
  }[]
}

export function inspectMissingChapterFilesV1(report: WorkspaceSelfCheckReportV1) {
  const missing = report.plan.items.filter(item => item.changeKind === 'file-missing')
  if (!missing.length) throw new SfProjectCopyError('/source_aaad792215910f952e49a7e1', '[memory-workspace] 没有待确认的缺失文件')
  if (missing.some(item => item.identity.documentKind !== 'chapter')) {
    throw new SfProjectCopyError2("/source_fc871903d3c1beef196bb1de", '[memory-workspace] Workspace/World/Work、语义单例和恢复证据缺失只能恢复，不允许按文件删除根记录或语义正式记录')
  }
  if (report.plan.items.some(item => ['file-changed', 'conflict', 'file-extra', 'invalid'].includes(item.changeKind))) {
    throw new SfProjectCopyError('/source_49a9bcef7ba45b35225c5fd0', '[memory-workspace] 另有本地改动、冲突或损坏项，删除前必须先处理')
  }
  return missing
}

function assertDeletionSyncMatchesReviewV1(
  before: WorkspaceSelfCheckReportV1, after: WorkspaceSelfCheckReportV1, deletion: MissingChapterFileDeletionV1,
) {
  const removed = new Set(deletion.chapters.map(chapter => chapter.documentId))
  const beforePaths = new Map(before.plan.items.map(item => [item.identity.documentId, item]))
  for (const item of after.plan.items) {
    if (removed.has(item.identity.documentId)) continue
    const prior = beforePaths.get(item.identity.documentId)
    const derived = item.relativePath === '.storyforge/recovery/project.json' || item.relativePath === '.storyforge/runs/memory-index.json'
    if (!prior || prior.relativePath !== item.relativePath || prior.fileByteHash !== item.fileByteHash
      || prior.fileCanonicalHash !== item.fileCanonicalHash || !derived && prior.databaseCanonicalHash !== item.databaseCanonicalHash) {
      throw new SfProjectCopyError('/source_b96fb4f235b3a39eb1e5a4df', '[memory-workspace] 删除后工作区或硬盘另有变化，请重新检查并确认同步')
    }
    beforePaths.delete(item.identity.documentId)
  }
  if ([...beforePaths.keys()].some(id => !removed.has(id))) {
    throw new SfProjectCopyError('/source_b96fb4f235b3a39eb1e5a4df', '[memory-workspace] 删除后工作区或硬盘另有变化，请重新检查并确认同步')
  }
}

/**
 * Treat missing chapter files as deletions only after an explicit author action.
 * The current database rendering is copied to trash first; reference-aware
 * chapter lifecycle rules run next; a new recovery capsule and manifest commit
 * make the deletion durable. Workspace/World/Work roots fail closed.
 */
export async function confirmMissingChapterFileDeletionsV1(input: {
  projectId: number
  root: FileSystemDirectoryHandle
  expectedPlanHash: string
  assertCommitAuthority?: () => Promise<void>
  boundary?: {
    tables: Table[]
    assertBeforeDelete(transaction: Transaction): Promise<void>
    record(deletion: MissingChapterFileDeletionV1, transaction: Transaction): Promise<void>
  }
}): Promise<WorkspaceSyncReceiptV1> {
  const { projectId, root, expectedPlanHash, assertCommitAuthority, boundary } = input
  const chapterSources = new Map<number, ChapterDeletionSourceV1>()
  const report = await buildWorkspaceSelfCheckWithChapterSourcesV1(projectId, root, chapterSources)
  if (report.plan.planHash !== expectedPlanHash) {
    throw new SfProjectCopyError("/source_1d70c6de6ee8cd9b4ec1999d", '[memory-workspace] 自检后项目或硬盘已变化，请重新检查')
  }
  const missing = inspectMissingChapterFilesV1(report)
  const documents = await buildWorkspaceProjectionV1(projectId)
  const byId = new Map(documents.map(document => [document.identity.documentId, document]))
  const chapterDocuments = missing.map(item => {
    const document = byId.get(item.identity.documentId)
    if (!document || document.binding.tableName !== 'chapters') {
      throw new SfProjectCopyError("/source_fc871903d3c1beef196bb1de", '[memory-workspace] Workspace/World/Work、语义单例和恢复证据缺失只能恢复，不允许按文件删除根记录或语义正式记录')
    }
    if (document.canonicalHash !== item.databaseCanonicalHash) {
      throw new SfProjectCopyError("/source_99781cf6e27f261a943841c2", '[memory-workspace] 确认后章节已变化，请重新检查')
    }
    return document
  })
  const changed = () => new SfProjectCopyError("/source_87221b858ca1a9feb428ca9d", '[memory-workspace] 章节、绑定或所属作品已变化，删除未执行，请重新检查')
  // Capture only actual rows in a native read transaction. Rendering, hashing
  // and filesystem IO stay outside the transaction.
  const captured = await db.transaction('r', scopeTransactionTables(db.chapters, db.workspaceDocuments), async () => {
    const project = await db.projects.get(projectId)
    if (!project || project.workspaceUid !== report.plan.workspaceUid) throw changed()
    return Promise.all(chapterDocuments.map(async document => {
      const stored = await db.chapters.get(document.binding.recordId)
      const record = stored && structuredClone(stored)
      const workId = (record as (Chapter & { workId?: number }) | undefined)?.workId
      if (!record || record.projectId !== projectId || typeof workId !== 'number') throw changed()
      const work = await db.works.get(workId)
      if (!work || work.projectId !== projectId || !work.code) throw changed()
      const world = await db.worlds.get(work.worldId)
      const binding = document.binding.id == null ? undefined : await db.workspaceDocuments.get(document.binding.id)
      if (!world || world.projectId !== projectId || world.code !== document.binding.worldCode
        || work.code !== document.binding.workCode || !binding || binding.projectId !== projectId
        || binding.tableName !== 'chapters' || binding.recordId !== record.id
        || binding.documentId !== document.identity.documentId || binding.workspaceUid !== project.workspaceUid) throw changed()
      const actual = {
        id: document.binding.recordId, recordPreimage: canonicalStringify(record),
        scope: { projectId, worldId: work.worldId, workId }, worldCode: world.code, workCode: work.code,
      }
      const authorized = chapterSources.get(document.binding.recordId)
      if (!authorized || canonicalStringify(actual) !== canonicalStringify(authorized)) throw changed()
      return {
        record,
        target: authorized,
        bindingId: binding.id!, bindingPreimage: canonicalStringify(binding), document,
      }
    }))
  })
  for (const target of captured) {
    const semantic = normalizeWorkspaceSemanticV1('chapters', chapterSemantic(target.record)).semanticValue
    if (await hashCanonicalValue(semantic) !== target.document.canonicalHash) throw changed()
  }
  const archiveEntries: MissingChapterFileDeletionV1['chapters'][number][] = []
  for (const { document, target, record } of captured) {
    const { relativePath } = document.binding
    const archivePath = `.storyforge/trash/${report.plan.planId}/${relativePath}`
    const archiveByteHash = await sha256Text(document.text)
    const previous = await fileAt(root, archivePath)
    if (!previous || previous.size === 0) {
      await writeFileAt(root, archivePath, document.text, previous ? await sha256Text('') : null, assertCommitAuthority)
    }
    archiveEntries.push({ chapterId: target.id, title: record.title, workId: target.scope.workId,
      documentId: document.identity.documentId, relativePath, archivePath, archiveByteHash })
  }
  const deletion: MissingChapterFileDeletionV1 = {
    projectId, workspaceUid: report.plan.workspaceUid, planHash: report.plan.planHash, chapters: archiveEntries,
  }
  for (const archive of deletion.chapters) {
    await assertWorkspaceFilePreimage(await fileAt(root, archive.relativePath), archive.relativePath, null)
    await verifyChapterArchiveV1(root, archive.archivePath, archive.archiveByteHash)
  }
  await assertCommitAuthority?.()
  await db.transaction('rw', [...transactionTablesFor('deleteChapters'), ...(boundary?.tables ?? [])], async transaction => {
    await boundary?.assertBeforeDelete(transaction)
    for (const target of captured) {
      const current = await db.workspaceDocuments.get(target.bindingId)
      if (!current || canonicalStringify(current) !== target.bindingPreimage) throw changed()
    }
    await cascadeDeleteChapterRecords(captured.map(target => target.target.id), {
      projectId, workspaceUid: report.plan.workspaceUid, chapters: captured.map(target => target.target),
    })
    await db.workspaceDocuments.bulkDelete(captured.map(target => target.bindingId))
    await boundary?.record(deletion, transaction)
  })

  const afterDelete = await buildWorkspaceSelfCheckReportV1(projectId, root)
  if (boundary) assertDeletionSyncMatchesReviewV1(report, afterDelete, deletion)
  return synchronizeProjectChangesToFolderV1({
    projectId,
    root,
    expectedPlanHash: afterDelete.plan.planHash,
    approvedRemovedDocumentIds: missing.map(item => item.identity.documentId),
    assertCommitAuthority,
  })
}

async function verifyChapterArchiveV1(root: FileSystemDirectoryHandle, relativePath: string, expectedHash: string) {
  try {
    await assertWorkspaceFilePreimage(await fileAt(root, relativePath), relativePath, expectedHash)
  } catch {
    throw ((p0) => new SfProjectCopyError2('/source_d37ec96bce63958354ed944a', `[memory-workspace] 回收副本核对失败，请重新检查: ${p0}`, { p0 }))(relativePath)
  }
}

export async function verifyMissingChapterDeletionReadbackV1(
  deletion: MissingChapterFileDeletionV1, root: FileSystemDirectoryHandle, expectedPlanHash?: string,
) {
  const report = await buildWorkspaceSelfCheckReportV1(deletion.projectId, root)
  if (report.plan.workspaceUid !== deletion.workspaceUid
    || expectedPlanHash !== undefined && report.plan.planHash !== expectedPlanHash) {
    throw new SfProjectCopyError2("/source_1d70c6de6ee8cd9b4ec1999d", '[memory-workspace] 自检后项目或硬盘已变化，请重新检查')
  }
  await Promise.all(deletion.chapters.map(async chapter => {
    const [original, binding] = await Promise.all([
      db.chapters.get(chapter.chapterId),
      db.workspaceDocuments.where('[projectId+relativePath]').equals([deletion.projectId, chapter.relativePath]).first(),
    ])
    if (original || binding) throw new SfProjectCopyError('/source_2fb71e2656e871b203721bca', '[memory-workspace] 原章节或绑定已变化，请重新检查')
    await assertWorkspaceFilePreimage(await fileAt(root, chapter.relativePath), chapter.relativePath, null)
    await verifyChapterArchiveV1(root, chapter.archivePath, chapter.archiveByteHash)
  }))
  const manifest = await readManifest(root)
  const removed = new Set(deletion.chapters.map(chapter => chapter.documentId))
  const complete = manifest?.workspaceUid === deletion.workspaceUid
    && manifest.documents.every(document => !removed.has(document.documentId))
    && report.plan.items.every(item => item.changeKind === 'clean')
  return { report, manifestHash: complete ? manifest?.manifestHash : undefined }
}

interface PortableWorkspaceBindingV1 {
  version: 1
  workspaceUid: string
  documentId: string
  documentKind: string
  tableName: string
  relativePath: string
  worldCode: string | null
  workCode: string | null
  schemaVersion: number
  canonicalHash: string
}

function parsePortableBindingsV1(raw: string, workspaceUid: string): PortableWorkspaceBindingV1[] {
  const decoded = JSON.parse(raw) as unknown
  if (!Array.isArray(decoded)) throw new SfProjectCopyError("/source_69b33742e07d4da44e4383d9", '[memory-workspace] bindings.json 不是数组')
  const documentIds = new Set<string>()
  const paths = new Set<string>()
  return decoded.map((value, index) => {
    if (!value || typeof value !== 'object') throw ((sfErrorP019) => new SfProjectCopyError("/source_bbcd7d42d95ca64df6a1cb5b", `[memory-workspace] binding #${sfErrorP019} 非法`, {p0: sfErrorP019}))(`${(index)}`)
    const binding = value as PortableWorkspaceBindingV1
    assertRelativePath(binding.relativePath)
    if (
      binding.version !== 1
      || binding.workspaceUid !== workspaceUid
      || !isWorkspaceDocumentId(binding.documentId)
      || typeof binding.documentKind !== 'string'
      || typeof binding.tableName !== 'string'
      || binding.schemaVersion !== 1
      || !/^[a-f0-9]{64}$/.test(binding.canonicalHash)
      || documentIds.has(binding.documentId)
      || paths.has(binding.relativePath)
    ) throw ((sfErrorP018) => new SfProjectCopyError("/source_df205198aa28abe278104a9d", `[memory-workspace] binding #${sfErrorP018} 身份、路径或 hash 非法/重复`, {p0: sfErrorP018}))(`${(index)}`)
    documentIds.add(binding.documentId)
    paths.add(binding.relativePath)
    return binding
  })
}

type BackupRowV1 = Record<string, unknown>
function backupRowsV1(backup: BackupRowV1, table: string): BackupRowV1[] {
  const rows = backup[table]
  if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
    throw ((sfErrorP017) => new SfProjectCopyError("/source_04e392b17d9ed7acd23777b1", `[memory-workspace] 恢复转换缺少有效表 ${sfErrorP017}`, {p0: sfErrorP017}))(`${(table)}`)
  }
  return rows as BackupRowV1[]
}
function assertSameRestoreValueV1(expected: unknown, actual: unknown, label: string | SfProjectCopyFragment): void {
  if (canonicalStringify(expected) !== canonicalStringify(actual)) {
    throw ((sfErrorP016) => new SfProjectCopyError("/source_1314851339e67c5b09dbff93", `[memory-workspace] 恢复转换出现未解释差异: ${sfErrorP016}`, {p0: sfErrorP016}))(sfCopyParameter(label))
  }
}

type VerifiedPortableRunV1 = Awaited<ReturnType<typeof verifyPortableAgentRunProjectionV1>>
interface RestoredRunTransitionV1 extends VerifiedPortableRunV1 { run: BackupRowV1 }

/** Read-only proof of the existing import finalizer, never a second finalizer
 * or a permission to renew a completed receipt. Every original event stays. */
async function verifyRestoredRunTransitionsV1(expected: BackupRowV1, actual: BackupRowV1, startedAt: number) {
  const originals = backupRowsV1(expected, 'agentRuns'), current = backupRowsV1(actual, 'agentRuns')
  const originalEvents = backupRowsV1(expected, 'agentRunEvents'), currentEvents = backupRowsV1(actual, 'agentRunEvents')
  const checkpoints = backupRowsV1(expected, 'agentRunCheckpoints')
  const byId = new Map(current.map(row => [row._exportId, row]))
  if (byId.size !== originals.length || current.length !== originals.length) throw new SfProjectCopyError("/source_294e83a9822cb16fb2ff1a78", '[memory-workspace] 恢复Run集合变化')
  assertSameRestoreValueV1(originalEvents, currentEvents.slice(0, originalEvents.length), new SfProjectCopyText("/source_edd41cc9e353da416f49a5cd",'Run原事件完整前缀'))
  const changed = new Map<number, RestoredRunTransitionV1>()
  const tails = currentEvents.slice(originalEvents.length)
  const groupByRun = (rows: readonly BackupRowV1[]) => {
    const groups = new Map<unknown, BackupRowV1[]>()
    for (const row of rows) {
      const bucket = groups.get(row._agentRunExportId)
      if (bucket) bucket.push(row)
      else groups.set(row._agentRunExportId, [row])
    }
    return groups
  }
  const originalStreams = groupByRun(originalEvents), currentStreams = groupByRun(currentEvents)
  const appendedStreams = groupByRun(tails), checkpointGroups = groupByRun(checkpoints)
  const expectedRuns: BackupRowV1[] = []
  for (const original of originals) {
    const run = byId.get(original._exportId)
    if (!run) throw new SfProjectCopyError("/source_977cc2a085be01efa235226e", '[memory-workspace] 恢复Run坐标缺失')
    const originalStream = originalStreams.get(original._exportId) ?? []
    const stream = currentStreams.get(original._exportId) ?? []
    const before = await verifyPortableAgentRunProjectionV1(original, originalStream)
    const after = await verifyPortableAgentRunProjectionV1(run, stream)
    const appended = appendedStreams.get(original._exportId) ?? []
    if (!appended.length) { assertSameRestoreValueV1(original, run, new SfProjectCopyText("/source_ff92de2d2b738147c5269bb0",'未新增尾事件的Run')); expectedRuns.push(original); continue }
    if (appended.length !== 1 || stream.length !== originalStream.length + 1) throw new SfProjectCopyError("/source_a21841de268239959459d9fc", '[memory-workspace] 恢复Run不是唯一安全尾事件')
    const last = after.events[after.events.length - 1]!
    const nodeRetirementReason = expectedNodeProducerImportRetirementReasonV1({
      run: original, projection: before.projection, events: before.events, portable: true,
    })
    let type: 'verification.staled' | 'run.cancelled', payload: BackupRowV1
    if (before.projection.state === 'completed' && before.projection.terminalReceiptHash) {
      type = 'verification.staled'
      payload = { previousReceiptHash: before.projection.terminalReceiptHash, reason: 'project-import-scope-rebound' }
      await verifyPortableCompletedAgentRunEvidenceV1(run, stream)
    } else if (nodeRetirementReason !== null) {
      type = 'run.cancelled'; payload = { reason: nodeRetirementReason }
    } else {
      const nonportable = (checkpointGroups.get(original._exportId) ?? []).some(checkpoint =>
        typeof checkpoint.resumePayloadJson === 'string' && JSON.parse(checkpoint.resumePayloadJson)?.portable === false)
      let completedHistory = false
      if (before.projection.state === 'running'
        && before.events[before.events.length - 1]?.type === 'verification.staled') {
        try { await verifyPortableCompletedAgentRunEvidenceV1(original, originalStream); completedHistory = true } catch { /* Not an imported completed prefix. */ }
      }
      if (!nonportable || ['failed', 'cancelled'].includes(before.projection.state) || completedHistory) {
        throw new SfProjectCopyError("/source_bc79fa9e10c2cbd8d01ff8c5", '[memory-workspace] 恢复Run没有允许取消的不可移植检查点')
      }
      type = 'run.cancelled'; payload = { reason: 'project-import-nonportable-checkpoint' }
    }
    if (!Number.isSafeInteger(last.createdAt) || last.createdAt < startedAt || last.createdAt > Date.now()
      || typeof run.updatedAt !== 'number' || run.updatedAt < last.createdAt || run.updatedAt > Date.now()) {
      throw new SfProjectCopyError("/source_3450e18b631ec5641317cbc7", '[memory-workspace] 恢复Run尾事件时间不属于本次导入')
    }
    assertSameRestoreValueV1({ type, payloadJson: canonicalStringify(payload),
      sequence: before.projection.lastSequence + 1, generation: before.projection.generation,
      contractHash: original.contractHash, createdAt: last.createdAt,
      _worldGroupExportId: original._worldGroupExportId ?? null, _agentRunExportId: original._exportId }, appended[0], new SfProjectCopyText("/source_687fa48df12950916bfd3755",'Run唯一安全尾事件'))
    const body = toAgentRunProjectionBodyV1(after.projection)
    const expectedRun = { ...original, status: after.projection.state, generation: after.projection.generation,
      lastSequence: after.projection.lastSequence, projectionJson: canonicalStringify(body),
      projectionHash: await hashCanonicalValue(body), terminalReceiptHash: after.projection.terminalReceiptHash ?? null,
      updatedAt: run.updatedAt }
    assertSameRestoreValueV1(expectedRun, run, new SfProjectCopyText("/source_f7d7c7eced17e7c06b8cc9f5",'Run物化投影/非派生字段'))
    expectedRuns.push(expectedRun)
    changed.set(original._exportId as number, { ...after, run })
  }
  if (tails.length !== changed.size) throw new SfProjectCopyError("/source_d4f196c29a0dd1c45715b778", '[memory-workspace] 恢复Run出现额外事件')
  expected.agentRuns = expectedRuns
  expected.agentRunEvents = currentEvents
  return changed
}

async function verifyRestoredMemoryIndexV1(input: {
  projectId: number; root: FileSystemDirectoryHandle; report: WorkspaceSelfCheckReportV1
  current: BackupRowV1; changedRuns: ReadonlyMap<number, RestoredRunTransitionV1>
}): Promise<void> {
  const item = input.report.plan.items.find(candidate => candidate.identity.documentKind === 'memory-artifact-index')
  if (!item) throw new SfProjectCopyError("/source_27d10379603b79819f7be5e7", '[memory-workspace] 恢复记忆索引缺失')
  const raw = await readTextAt(input.root, item.relativePath)
  const original = raw == null ? null : JSON.parse(raw) as Partial<StoryforgeMemoryIndexEnvelopeV1>
  if (!original?.index || await hashCanonicalValue(original.index) !== item.fileCanonicalHash) throw new SfProjectCopyError("/source_0a6263312b519c72908d6d0c", '[memory-workspace] 恢复记忆索引原证据变化')
  const expected = structuredClone({ ...original.index, runs: [...original.index.runs] })
  for (const [coordinate, verified] of input.changedRuns) {
    const work = backupRowsV1(input.current, 'works').find(row => row._exportId === verified.run._workOwnerExportId)
    if (!work) {
      if (verified.run._instanceOwnerExportId != null) continue // Existing index contains Work runs only.
      throw new SfProjectCopyError("/source_ca54ba7b0c9ecfb4525355c2", '[memory-workspace] 恢复记忆索引Run缺少Work')
    }
    const world = backupRowsV1(input.current, 'worlds').find(row => row._exportId === work._worldExportId)
    if (!world || typeof work.code !== 'string' || typeof world.code !== 'string') throw new SfProjectCopyError("/source_8645e66fe1f9c8819d543ba1", '[memory-workspace] 恢复记忆索引owner缺失')
    const snapshot = { ...verified,
      run: { id: coordinate + 1, contractHash: verified.run.contractHash as string, createdAt: verified.run.createdAt as number },
      contract: parseAgentRunContract(JSON.parse(verified.run.contractJson as string)) }
    const id = memoryRunExportIdV1(snapshot)
    const position = expected.runs.findIndex(entry => entry.runExportId === id)
    const previous = expected.runs[position]
    if (!previous || expected.runs.filter(entry => entry.runExportId === id).length !== 1) throw new SfProjectCopyError("/source_30653ac2cc348fcbc3ceedd2", '[memory-workspace] 恢复记忆索引Run身份不唯一')
    // Same pure settlement projection, with no new settlement event/receipt or
    // current identity lookup. Imported stale/cancel evidence is not completion.
    const projected = await buildMemorySettlementReceiptFromFrozenLedgerV1({ snapshot,
      identity: { workCode: work.code, worldCode: world.code }, workspaceDirty: false, evaluatedAt: 0 })
    assertSameRestoreValueV1(previous.artifactRefs, projected.artifactRefs, new SfProjectCopyText("/source_a141e90085978d06cff8132e",'恢复记忆索引原工件'))
    expected.runs[position] = { ...previous, contractHash: verified.run.contractHash as string,
      state: projected.state, terminalReceiptHash: projected.terminalReceiptHash, settlementReceiptHash: null,
      settlementSource: 'derived-current', settlementRecordedAt: null, contextManifestHashes: projected.contextManifestHashes,
      adoptionHashes: projected.adoptionHashes, artifactRefs: projected.artifactRefs,
      artifactIndexHash: await hashMemoryArtifactIndexV1(projected.artifactRefs) }
  }
  const { indexHash: _old, ...body } = expected
  expected.indexHash = await hashCanonicalValue(body)
  const current = await buildMemoryArtifactIndexV1(input.projectId, { projectedWorkspaceDirty: false })
  assertSameRestoreValueV1(expected, current, new SfProjectCopyText("/source_619e4adf415753f765f99660",'恢复记忆索引完整投影'))
  if (await hashCanonicalValue(current) !== item.databaseCanonicalHash) throw new SfProjectCopyError("/source_82fef3d8b939ea55188f1645", '[memory-workspace] 恢复记忆索引在核验时变化')
}

/** Node links require the existing finalizer's read-only retirement on import.
 * Prove only that ledger transition, keeping every other current-schema byte;
 * no reference-recovery format or new database field is introduced here. */
async function verifyNodeWorkspaceRestoreV1(input: {
  original: BackupRowV1; current: BackupRowV1; report: WorkspaceSelfCheckReportV1
  projectId: number; root: FileSystemDirectoryHandle; startedAt: number
}): Promise<number> {
  const expected = structuredClone(input.original)
  const changedRuns = await verifyRestoredRunTransitionsV1(expected, input.current, input.startedAt)
  assertSameRestoreValueV1(expected, input.current, new SfProjectCopyText("/source_1a3c689e47d052f969d32e52",'节点恢复胶囊全量内容'))
  const recoveryItem = input.report.plan.items.find(item => item.identity.documentKind === 'recovery-capsule')
  if (!recoveryItem || await hashCanonicalValue(input.current) !== recoveryItem.databaseCanonicalHash) {
    throw new SfProjectCopyError("/source_1becb08677ed8d7cc1aa6005", '[memory-workspace] 节点恢复胶囊在核验时变化')
  }
  await verifyRestoredMemoryIndexV1({ ...input, changedRuns })
  return changedRuns.size
}

async function restoredRecordIdForBindingV1(input: {
  projectId: number
  root: FileSystemDirectoryHandle
  binding: PortableWorkspaceBindingV1
  worldsByCode: ReadonlyMap<string, World>
  worksByCode: ReadonlyMap<string, Work>
}): Promise<number> {
  const { binding } = input
  if (binding.tableName === '__recovery__' || binding.tableName === '__memory_index__') return input.projectId
  if (binding.tableName === 'projects') return input.projectId
  if (binding.tableName === 'worlds') {
    const world = binding.worldCode == null ? undefined : input.worldsByCode.get(binding.worldCode)
    if (!world?.id) throw ((sfErrorP015) => new SfProjectCopyError("/source_01e6b2f19b77f1d3f75d5704", `[memory-workspace] 无法重绑 World ${sfErrorP015}`, {p0: sfErrorP015}))(`${(binding.worldCode ?? '')}`)
    return world.id
  }
  if (binding.tableName === 'works') {
    const work = binding.workCode == null ? undefined : input.worksByCode.get(binding.workCode)
    if (!work?.id) throw ((sfErrorP014) => new SfProjectCopyError("/source_b0e4b1c9129191df9073af62", `[memory-workspace] 无法重绑 Work ${sfErrorP014}`, {p0: sfErrorP014}))(`${(binding.workCode ?? '')}`)
    return work.id
  }
  if (binding.tableName === 'chapters') {
    const work = binding.workCode == null ? undefined : input.worksByCode.get(binding.workCode)
    if (!work?.id) throw ((sfErrorP013) => new SfProjectCopyError("/source_5a1ba567719770e6a9b9d656", `[memory-workspace] 章节 ${sfErrorP013} 缺少 Work owner`, {p0: sfErrorP013}))(`${(binding.documentId)}`)
    const raw = await readTextAt(input.root, binding.relativePath)
    if (raw == null) throw ((sfErrorP012) => new SfProjectCopyError("/source_5b060281a36308f977268a6f", `[memory-workspace] 章节文件 ${sfErrorP012} 缺失`, {p0: sfErrorP012}))(`${(binding.relativePath)}`)
    const normalized = normalizeLineEndings(raw)
    const marker = normalized.indexOf('\n---\n', 4)
    if (!normalized.startsWith('---\n') || marker < 0) throw ((sfErrorP011) => new SfProjectCopyError("/source_c7af017f2fc3de7e807c8209", `[memory-workspace] 章节文件 ${sfErrorP011} front matter 非法`, {p0: sfErrorP011}))(`${(binding.relativePath)}`)
    const header = parseYaml(normalized.slice(4, marker)) as Partial<StoryforgeDocumentEnvelopeV1>
    const data = header.data as Record<string, unknown> | undefined
    if (header.storyforge?.documentId !== binding.documentId || !data) {
      throw ((sfErrorP010) => new SfProjectCopyError("/source_ae71ed82fc3db2f0dd858279", `[memory-workspace] 章节文件 ${sfErrorP010} 身份非法`, {p0: sfErrorP010}))(`${(binding.relativePath)}`)
    }
    const candidates = (await db.chapters.where('projectId').equals(input.projectId).toArray())
      .filter(chapter => (chapter as Chapter & { workId?: number }).workId === work.id)
      .filter(chapter => chapter.order === data.order && chapter.title.trim() === String(data.title ?? '').trim())
    if (candidates.length !== 1 || candidates[0].id == null) {
      throw ((sfErrorP09) => new SfProjectCopyError("/source_47e02fdc057b41b53fbb533f", `[memory-workspace] 章节 ${sfErrorP09} 无法唯一重绑`, {p0: sfErrorP09}))(`${(binding.documentId)}`)
    }
    return candidates[0].id
  }
  if (binding.tableName === 'storyCores' || binding.tableName === 'creativeRules') {
    const work = binding.workCode == null ? undefined : input.worksByCode.get(binding.workCode)
    if (!work?.id) throw ((sfErrorP08, sfErrorP12) => new SfProjectCopyError("/source_50c35ea3806c7d7923d04e17", `[memory-workspace] ${sfErrorP08} ${sfErrorP12} 缺少 Work owner`, {p0: sfErrorP08, p1: sfErrorP12}))(`${(binding.tableName)}`, `${(binding.documentId)}`)
    const table = binding.tableName === 'storyCores' ? db.storyCores : db.creativeRules
    const candidates = (await table.where('projectId').equals(input.projectId).toArray())
      .filter(row => (row as typeof row & { workId?: number }).workId === work.id)
    if (candidates.length !== 1 || candidates[0].id == null) {
      throw ((sfErrorP07, sfErrorP1) => new SfProjectCopyError("/source_0d2ef2e28f09c41c7c9304bc", `[memory-workspace] ${sfErrorP07} ${sfErrorP1} 无法唯一重绑`, {p0: sfErrorP07, p1: sfErrorP1}))(`${(binding.tableName)}`, `${(binding.documentId)}`)
    }
    return candidates[0].id
  }
  throw ((sfErrorP06) => new SfProjectCopyError("/source_f942132172f78df855d36f70", `[memory-workspace] 不支持恢复 binding 目标 ${sfErrorP06}`, {p0: sfErrorP06}))(`${(binding.tableName)}`)
}

/**
 * Restore a complete isolated LocalWorkspace from the registry-derived capsule,
 * then rebind readable documents to newly remapped numeric IDs and prove the
 * restored database is clean against the existing disk manifest.
 */
export async function restoreWorkspaceFromFolderV1(
  root: FileSystemDirectoryHandle,
  options?: { expectedPackageHash: string; authority: WorkspacePackageCommitV1 },
): Promise<{ projectId: number; report: WorkspaceSelfCheckReportV1; reboundHarnessRunCount: number }> {
  if (options) {
    const { pkg } = await inspectWorkspaceFolderRestoreV1(root)
    if (pkg.packageHash !== options.expectedPackageHash) throw new SfProjectCopyError('/source_694262d308cb5c4b4a951922', '[memory-workspace] 已选择的恢复目录在确认后变化')
    options.authority.assertCommitAuthority()
    return restoreWorkspaceFromSourceV1(packageDirectoryHandleV1(pkg), true, { workspaceUid: pkg.workspaceUid,
      packageHash: pkg.packageHash, authority: options.authority }, root)
  }
  return restoreWorkspaceFromSourceV1(root, true)
}

async function prepareWorkspaceRestoreSourceV1(root: FileSystemDirectoryHandle, expectedWorkspaceUid?: string) {
  const [recoveryRaw, bindingsRaw] = await Promise.all([
    readTextAt(root, '.storyforge/recovery/project.json'),
    readTextAt(root, '.storyforge/bindings.json'),
  ])
  if (recoveryRaw == null || bindingsRaw == null) {
    throw new SfProjectCopyError("/source_fe6d9f46535b485b6692abf4", '[memory-workspace] 工作区缺少恢复胶囊或 bindings.json')
  }
  const recovery = JSON.parse(recoveryRaw) as Partial<StoryforgeRecoveryEnvelopeV1>
  assertTrustedProjectBackup(recovery.backup)
  const workspaceUid = (recovery.backup.project as Project).workspaceUid
  if (!isWorkspaceUid(workspaceUid) || (expectedWorkspaceUid !== undefined && expectedWorkspaceUid !== workspaceUid)
    || recovery.storyforge?.workspaceUid !== workspaceUid
    || recovery.storyforge?.tableName !== '__recovery__') {
    throw new SfProjectCopyError("/source_e358b14fb7bdfd9550b561eb", '[memory-workspace] 恢复胶囊稳定身份不匹配')
  }
  const manifest = await readManifest(root)
  if (!manifest || manifest.workspaceUid !== workspaceUid) {
    throw new SfProjectCopyError("/source_64dc3f72a0aeebe9728a0420", '[memory-workspace] manifest 缺失或与恢复胶囊身份不匹配')
  }
  const recoveryEntry = manifest.documents.find(entry => entry.documentId === recovery.storyforge?.documentId)
  if (!recoveryEntry || recoveryEntry.canonicalHash !== await hashCanonicalValue(recovery.backup)) {
    throw new SfProjectCopyError("/source_9ee63101061749e77fe909de", '[memory-workspace] 恢复胶囊与 manifest hash 不一致')
  }
  const portableBindings = parsePortableBindingsV1(bindingsRaw, workspaceUid)
  return { backup: recovery.backup, workspaceUid, manifest, portableBindings }
}

type RestoredWorkspaceV1 = { projectId: number; report: WorkspaceSelfCheckReportV1; reboundHarnessRunCount: number }
interface WorkspacePackageCommitV1 {
  operationId: string
  sourceSha256: string
  recoverOperationId?: string
  validateRestoreSource?: (backup: ProjectExportData) => void
  assertCommitAuthority: () => void
}

const PACKAGE_RECOVERY_PATH = '.storyforge/recovery/project.json'

function readWorkspaceRecoveryBindingV1(projectId: number) {
  return db.workspaceDocuments.where('[projectId+relativePath]').equals([projectId, PACKAGE_RECOVERY_PATH]).first()
}

export async function readPendingWorkspacePackageRestoreV1(workspaceUid: string, identity: WorkspacePackageRestoreIdentityV1) {
  const project = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (project?.id == null) return undefined
  const binding = await readWorkspaceRecoveryBindingV1(project.id)
  const pending = binding?.restorePending
  if (binding?.workspaceUid !== workspaceUid || !pending || binding.restoreReceipt
    || pending.operationId !== identity.operationId || pending.packageHash !== identity.packageHash
    || pending.sourceSha256 !== identity.sourceSha256) return undefined
  return { projectId: project.id, pending }
}

async function restoreWorkspaceFromSourceV1(
  sourceRoot: FileSystemDirectoryHandle, commitHarnessRebindToDirectory: boolean,
  options?: { packageHash: string; workspaceUid: string; authority?: WorkspacePackageCommitV1 },
  root = sourceRoot,
): Promise<RestoredWorkspaceV1> {
  const { backup, workspaceUid, manifest, portableBindings } = await prepareWorkspaceRestoreSourceV1(sourceRoot, options?.workspaceUid)
  const authority = options?.authority
  authority?.validateRestoreSource?.(backup)
  const identity = options && authority ? {
    operationId: authority.recoverOperationId ?? authority.operationId, sourceSha256: authority.sourceSha256, packageHash: options.packageHash,
  } : undefined
  const resumed = authority?.recoverOperationId && identity ? await readPendingWorkspacePackageRestoreV1(workspaceUid, identity) : undefined
  if (authority?.recoverOperationId && !resumed) throw new SfProjectCopyError('/source_5dc52f5fd204c93f174fbc9e', '[memory-workspace] 未找到与所选工作区包完全一致的待核对恢复')
  if (!resumed && await db.projects.where('workspaceUid').equals(workspaceUid).first()) {
    throw new SfProjectCopyError('/source_16356ebade0829f3783bc6a7', '[memory-workspace] 该 LocalWorkspace 已存在；恢复只用于浏览器数据丢失后的重建')
  }
  const startedAt = resumed?.pending.startedAt ?? Date.now()
  const pending: WorkspacePackageRestorePendingV1 | undefined = identity && { ...identity, startedAt }
  const originalProject = backup.project as Project
  const projectTimestamps = { name: originalProject.name, createdAt: originalProject.createdAt, updatedAt: originalProject.updatedAt }
  const manifestById = new Map(manifest.documents.map(entry => [entry.documentId, entry]))
  const buildBinding = (projectId: number, binding: PortableWorkspaceBindingV1, recordId: number): WorkspaceDocumentBindingV1 => {
    const entry = manifestById.get(binding.documentId)
    if (!entry || entry.relativePath !== binding.relativePath || entry.canonicalHash !== binding.canonicalHash) {
      throw ((sfErrorP05) => new SfProjectCopyError2("/source_575541e27c49fe8ba4d1e696", `[memory-workspace] binding ${sfErrorP05} 与 manifest 不一致`, {p0: sfErrorP05}))(`${(binding.documentId)}`)
    }
    return {
      projectId, workspaceUid, documentId: binding.documentId, documentKind: binding.documentKind, tableName: binding.tableName, recordId,
      ...(binding.worldCode ? { worldCode: binding.worldCode } : {}),
      ...(binding.workCode ? { workCode: binding.workCode } : {}),
      relativePath: binding.relativePath, codec: entry.codec, editPolicy: entry.editPolicy, schemaVersion: binding.schemaVersion,
      baselineCanonicalHash: binding.canonicalHash, databaseCanonicalHash: binding.canonicalHash, fileCanonicalHash: binding.canonicalHash,
      lastSyncRevision: manifest.revision, createdAt: startedAt, updatedAt: startedAt,
    }
  }
  const recovery = portableBindings.find(binding => binding.relativePath === PACKAGE_RECOVERY_PATH
    && binding.documentKind === 'recovery-capsule' && binding.tableName === '__recovery__')
  if (pending && !recovery) throw new SfProjectCopyError('/source_917159c9bcbac9e9f99131f7', '[memory-workspace] 未找到原生恢复胶囊绑定')
  const finalizeRestore = async (projectId: number): Promise<RestoredWorkspaceV1> => {
    if (!pending) await db.projects.update(projectId, projectTimestamps)
    await resolveWorkspaceOwnership(projectId)
    const [worlds, works] = await Promise.all([
      db.worlds.where('projectId').equals(projectId).toArray(),
      db.works.where('projectId').equals(projectId).toArray(),
    ])
    const worldsByCode = new Map(worlds.map(world => [world.code, world]))
    const worksByCode = new Map(works.map(work => [work.code!, work]))
    const restoredBindings: WorkspaceDocumentBindingV1[] = []
    for (const binding of portableBindings) {
      const recordId = await restoredRecordIdForBindingV1({
        projectId, root: sourceRoot, binding, worldsByCode, worksByCode,
      })
      restoredBindings.push(buildBinding(projectId, binding, recordId))
    }
    if (!pending) await db.workspaceDocuments.bulkAdd(restoredBindings)
    else await db.transaction('rw', db.workspaceDocuments, async () => {
      const staged = await readWorkspaceRecoveryBindingV1(projectId)
      assertSameRestoreValueV1(pending, staged?.restorePending, new SfForwardedCopy('/source_5bd2c7f493000b949bfc6a31', '待恢复核对身份'))
      const remaining = new Map(restoredBindings.map(binding => [binding.relativePath, binding]))
      const existing = await db.workspaceDocuments.where('projectId').equals(projectId).toArray()
      for (const { id: _id, restorePending: _pending, ...binding } of existing) {
        assertSameRestoreValueV1(remaining.get(binding.relativePath), binding, new SfForwardedCopy('/source_7b6803c8f03ca3f01b9c7c8a', '恢复绑定原件'))
        remaining.delete(binding.relativePath)
      }
      if (remaining.size) await db.workspaceDocuments.bulkAdd([...remaining.values()])
      authority?.assertCommitAuthority()
    })
    const report = await buildWorkspaceSelfCheckReportV1(projectId, root)
    const divergent = report.plan.items.filter(item => item.changeKind !== 'clean')
    if (report.summary.clean !== restoredBindings.length || divergent.length) {
      const details = divergent.slice(0, 5).map(item => `${item.relativePath}:${item.changeKind}`).join('；')
      const currentBackup = await exportProjectJSON(projectId)
      currentBackup.exportedAt = 0
      const recoveryBackup = backup as unknown as Record<string, unknown>
      const currentRecord = currentBackup as unknown as Record<string, unknown>
      const changedSections: string[] = []
      const changedSectionNames: string[] = []
      for (const key of Object.keys(currentRecord)) {
        if (await hashCanonicalValue(currentRecord[key]) !== await hashCanonicalValue(recoveryBackup[key])) {
          changedSectionNames.push(key)
          const currentSection = currentRecord[key]
          const recoverySection = recoveryBackup[key]
          if (Array.isArray(currentSection) && Array.isArray(recoverySection)) {
            const changedIndexes: string[] = []
            const length = Math.max(currentSection.length, recoverySection.length)
            for (let index = 0; index < length && changedIndexes.length < 3; index += 1) {
              if (await hashCanonicalValue(currentSection[index]) === await hashCanonicalValue(recoverySection[index])) continue
              const currentRow = currentSection[index] as Record<string, unknown> | undefined
              const recoveryRow = recoverySection[index] as Record<string, unknown> | undefined
              const fields = [...new Set([
                ...Object.keys(currentRow ?? {}),
                ...Object.keys(recoveryRow ?? {}),
              ])].filter(field => JSON.stringify(currentRow?.[field]) !== JSON.stringify(recoveryRow?.[field]))
              changedIndexes.push(`${index}${fields.length ? `:${fields.slice(0, 5).join('|')}` : ''}`)
            }
            changedSections.push(`${key}[${currentSection.length}/${recoverySection.length};${changedIndexes.join(',')}]`)
          } else {
            changedSections.push(key)
          }
          if (changedSections.length === 8) break
        }
      }
      const importReboundOnly = divergent.every(item => (
        item.changeKind === 'project-changed'
        && ['.storyforge/recovery/project.json', '.storyforge/runs/memory-index.json'].includes(item.relativePath)
      )) && changedSectionNames.length > 0
        && changedSectionNames.every(section => ['agentRuns', 'agentRunEvents'].includes(section))
      if (importReboundOnly) {
        const hasNodeHistory = backupRowsV1(recoveryBackup, 'agentRuns')
          .some(row => Object.prototype.hasOwnProperty.call(row, 'nodeProducerNodeId'))
        const verifiedNodeCount = hasNodeHistory ? await verifyNodeWorkspaceRestoreV1({
          original: recoveryBackup, current: currentRecord, report, projectId, root, startedAt,
        }) : null
        // A transport package is read-only. Keep its original bytes and actual
        // report after proving the exact existing Node retirement transition.
        if (verifiedNodeCount !== null && !commitHarnessRebindToDirectory) {
          return { projectId, report, reboundHarnessRunCount: verifiedNodeCount }
        }
        if (!commitHarnessRebindToDirectory) throw new SfProjectCopyError('/source_e456e7613b4c3b98417dc2dc', '[memory-workspace] 无法在只读工作区包中同步重绑定的旧目录证据')
        // A general project import cannot trust a completed receipt whose
        // contract was rebound to new local IDs. The ledger finalizer appends
        // an explicit stale/cancel event. Workspace restore is already an
        // author-confirmed disk mutation, so commit that explainable security
        // transition and retain the previous capsule/index in file history.
        await synchronizeProjectChangesToFolderV1({
          projectId,
          root,
          expectedPlanHash: report.plan.planHash,
          assertCommitAuthority: authority && (async () => { authority.assertCommitAuthority() }),
        })
        const cleanReport = await buildWorkspaceSelfCheckReportV1(projectId, root)
        const reboundHarnessRunCount = verifiedNodeCount ?? (await db.agentRunEvents.where('projectId').equals(projectId).toArray())
          .filter(event => {
            if (event.type !== 'verification.staled' && event.type !== 'run.cancelled') return false
            try {
              const payload = JSON.parse(event.payloadJson) as { reason?: unknown }
              return payload.reason === 'project-import-scope-rebound'
                || payload.reason === 'project-import-nonportable-checkpoint'
            } catch {
              return false
            }
          }).length
        if (!cleanReport.plan.items.every(item => item.changeKind === 'clean')) {
          throw new SfProjectCopyError("/source_63c8b512715a035c96c13424", '[memory-workspace] Harness 重绑定证据写回后仍未收敛')
        }
        return { projectId, report: cleanReport, reboundHarnessRunCount }
      }
      const sectionDetails = changedSections.length
        ? new SfProjectCopyText('/source_259b2485b2d21dbaa7ff46a5', `；差异分区:${changedSections.join(',')}`, { p0: String(changedSections.join(',')) })
        : ''
      throw ((sfErrorP04) => new SfProjectCopyError("/source_7cba10a21ea6ae44789a124a", `[memory-workspace] 恢复后回读核对未收敛，已撤销新项目${sfErrorP04}`, {p0: sfErrorP04}))(details ? projectCopyParts(['（', details, sectionDetails, '）']) : '')
    }
    return { projectId, report, reboundHarnessRunCount: 0 }
  }
  let projectId = resumed?.projectId ?? null
  try {
    projectId ??= await importProjectJSON(backup, {
      finalizeInTransaction: authority && pending && recovery ? async id => {
        if ((await db.projects.get(id))?.workspaceUid !== workspaceUid) {
          throw new SfProjectCopyError('/source_2b39a19daa7b043685766a2b', '[memory-workspace] 恢复期间出现相同工作区身份，未创建项目')
        }
        authority.assertCommitAuthority()
        await db.projects.update(id, projectTimestamps)
        await db.workspaceDocuments.add({ ...buildBinding(id, recovery, id), restorePending: pending })
        authority.assertCommitAuthority()
      } : undefined,
    })
    authority?.assertCommitAuthority()
    const actual = await finalizeRestore(projectId)
    if (authority && pending && identity) {
      const id = projectId
      await db.transaction('rw', db.projects, db.workspaceDocuments, async () => {
        if ((await db.projects.get(id))?.workspaceUid !== workspaceUid) throw new SfProjectCopyError('/source_64cb7c281eff3ac0073ff91d', '[memory-workspace] 工作区身份已改变')
        const recoveryBinding = await readWorkspaceRecoveryBindingV1(id)
        if (!recoveryBinding?.id || recoveryBinding.workspaceUid !== workspaceUid) throw new SfProjectCopyError('/source_04b80f7699d1c704d40681a3', '[memory-workspace] 未找到本次恢复后的原生绑定')
        assertSameRestoreValueV1(pending, recoveryBinding.restorePending, new SfForwardedCopy('/source_88fb63ebfcc3e7a23454d77e', '最终恢复核对身份'))
        const restoreReceipt: WorkspacePackageRestoreReceiptV1 = {
          ...identity, ...(resumed ? { completionOperationId: authority.operationId } : {}),
          planHash: actual.report.plan.planHash, cleanDocuments: actual.report.summary.clean, reboundHarnessRunCount: actual.reboundHarnessRunCount,
        }
        if (await db.workspaceDocuments.update(recoveryBinding.id, { restorePending: undefined, restoreReceipt }) !== 1) throw new SfProjectCopyError('/source_fa497fd05924ac56122b4719', '[memory-workspace] 恢复凭据未写入')
        authority.assertCommitAuthority()
      })
    }
    return actual
  } catch (error) {
    if (projectId != null && !resumed) await cascadeDeleteProject(projectId)
    throw error
  }
}

/**
 * Resume a DB→disk saga after permission loss or a partial multi-file write.
 * The fresh deterministic report treats already-written files as same-change,
 * writes only the remaining project-changed/missing documents, and never calls
 * a model or repeats a database adoption.
 */
export async function recoverPendingWorkspaceSyncV1(
  projectId: number,
  root: FileSystemDirectoryHandle,
  options?: Pick<Parameters<typeof synchronizeProjectChangesToFolderV1>[0], 'approvedRemovedDocumentIds' | 'assertCommitAuthority'>
    & { expectedPlanHash: string },
): Promise<WorkspaceSyncReceiptV1> {
  const report = await buildWorkspaceSelfCheckReportV1(projectId, root)
  if (options && options.expectedPlanHash !== report.plan.planHash) {
    throw new SfProjectCopyError2("/source_1d70c6de6ee8cd9b4ec1999d", '[memory-workspace] 自检后项目或硬盘已变化，请重新检查')
  }
  const pendingRaw = await readTextAt(root, '.storyforge/transactions/pending.json')
  const pending = pendingRaw == null ? null : JSON.parse(pendingRaw) as {
    version?: number
    state?: string
    plan?: WorkspaceSelfCheckPlanV1
  }
  const pendingItems = new Map((pending?.plan?.items ?? []).map(item => [item.identity.documentId, item]))
  // A staged write to a previously absent target may leave an empty file if
  // permission is lost. An arbitrary invalid manuscript cannot prove this origin.
  const emptyFileHash = await sha256Text('')
  const recoverableInvalidIds = report.plan.items
    .filter(item => item.changeKind === 'invalid')
    .filter(item => {
      const planned = pendingItems.get(item.identity.documentId)
      return pending?.version === 1
        && pending.state === 'filesystem-pending'
        && pending.plan?.projectId === projectId
        && pending.plan.workspaceUid === report.plan.workspaceUid
        && planned != null
        && planned.databaseCanonicalHash === item.databaseCanonicalHash
        && planned.baselineCanonicalHash === item.baselineCanonicalHash
        && planned.fileCanonicalHash === null
        && planned.fileByteHash == null
        && item.fileByteHash === emptyFileHash
        && ['project-changed', 'file-missing'].includes(planned.changeKind)
    })
    .map(item => item.identity.documentId)
  assertProjectToFileSafe(report, new Set(), new Set(options?.approvedRemovedDocumentIds), new Set(recoverableInvalidIds))
  return synchronizeProjectChangesToFolderV1({
    projectId,
    root,
    expectedPlanHash: report.plan.planHash,
    approvedRecoveryDocumentIds: recoverableInvalidIds,
    approvedRemovedDocumentIds: options?.approvedRemovedDocumentIds,
    assertCommitAuthority: options?.assertCommitAuthority,
  })
}

export async function hashWorkspaceFileTextV1(value: string): Promise<string> {
  return sha256Text(normalizeLineEndings(value))
}

async function workspacePackageFromFilesV1(
  workspaceUid: string,
  inputFiles: readonly { relativePath: string; text: string }[],
): Promise<WorkspacePackageV1> {
  const files = [] as Array<{ relativePath: string; text: string; textHash: string }>
  let totalBytes = 0
  for (const { relativePath, text } of [...inputFiles].sort((left, right) => left.relativePath.localeCompare(right.relativePath))) {
    assertRelativePath(relativePath)
    const bytes = new TextEncoder().encode(text).byteLength
    if (bytes > WORKSPACE_PACKAGE_MAX_FILE_BYTES_V1) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_76d528b9a7cff6d38f564cd3", `[memory-workspace] 单文件超过工作区包上限: ${sfErrorP03}`, {p0: sfErrorP03}))(`${(relativePath)}`)
    }
    totalBytes += bytes
    if (totalBytes > WORKSPACE_PACKAGE_MAX_TOTAL_BYTES_V1) {
      throw new SfProjectCopyError("/source_38d9a95593ac665d56125a1c", '[memory-workspace] 工作区包超过总大小上限')
    }
    files.push({ relativePath, text, textHash: await hashWorkspaceFileTextV1(text) })
  }
  const body = {
    format: 'storyforge-workspace-package' as const,
    version: 1 as const,
    workspaceUid,
    files,
  }
  return { ...body, packageHash: await hashCanonicalValue(body) }
}

/** Manual package export path for browsers without File System Access API. */
export async function exportWorkspacePackageFromProjectV1(projectId: number): Promise<WorkspacePackageV1> {
  const documents = await buildWorkspaceProjectionV1(projectId)
  if (!documents.length) throw new SfProjectCopyError("/source_3d79de1dd7675444b1bc41a2", '[memory-workspace] 没有可导出的工作区文档')
  const revision = Math.max(0, ...documents.map(document => document.binding.lastSyncRevision)) + 1
  const manifest = await buildManifest(documents, revision)
  const portableBindings = documents.map(document => ({
    version: 1,
    workspaceUid: document.binding.workspaceUid,
    documentId: document.binding.documentId,
    documentKind: document.binding.documentKind,
    tableName: document.binding.tableName,
    relativePath: document.binding.relativePath,
    worldCode: document.binding.worldCode ?? null,
    workCode: document.binding.workCode ?? null,
    schemaVersion: document.binding.schemaVersion,
    canonicalHash: document.canonicalHash,
  }))
  const files = new Map(documents.map(document => [document.binding.relativePath, document.text]))
  files.set('.storyforge/bindings.json', `${JSON.stringify(portableBindings, null, 2)}\n`)
  files.set('.storyforge/manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)
  return workspacePackageFromFilesV1(
    documents[0].identity.workspaceUid,
    [...files].map(([relativePath, text]) => ({ relativePath, text })),
  )
}

/** Build an explicit, self-verifying transport package from a clean workspace. */
export async function exportWorkspacePackageV1(
  projectId: number,
  root: FileSystemDirectoryHandle,
): Promise<WorkspacePackageV1> {
  const report = await buildWorkspaceSelfCheckReportV1(projectId, root)
  if (report.plan.items.some(item => item.changeKind !== 'clean')) {
    throw new SfProjectCopyError("/source_0c19a9a55f1bd11e98ac8ed8", '[memory-workspace] 导出工作区包前必须先完成核对同步')
  }
  return readWorkspaceFolderPackageV1(root)
}

async function readWorkspaceFolderPackageV1(root: FileSystemDirectoryHandle) {
  const manifestRaw = await readTextAt(root, '.storyforge/manifest.json')
  const bindingsRaw = await readTextAt(root, '.storyforge/bindings.json')
  const recoveryRaw = await readTextAt(root, '.storyforge/recovery/project.json')
  const manifest = await readManifest(root)
  if (!manifestRaw || !bindingsRaw || !recoveryRaw || !manifest) {
    throw new SfProjectCopyError("/source_a7811bacd42b306c84ac0ea4", '[memory-workspace] 工作区缺少 manifest、bindings 或恢复胶囊')
  }
  const paths = [...new Set([
    ...manifest.documents.map(entry => entry.relativePath),
    '.storyforge/manifest.json',
    '.storyforge/bindings.json',
    '.storyforge/recovery/project.json',
  ])].sort()
  const files = [] as Array<{ relativePath: string; text: string }>
  for (const relativePath of paths) {
    const text = await readTextAt(root, relativePath)
    if (text == null) throw ((sfErrorP02) => new SfProjectCopyError("/source_75987ce9bb3369a65d47c492", `[memory-workspace] 工作区包文件缺失: ${sfErrorP02}`, {p0: sfErrorP02}))(`${(relativePath)}`)
    files.push({ relativePath, text })
  }
  return workspacePackageFromFilesV1(manifest.workspaceUid, files)
}

export async function inspectWorkspaceFolderRestoreV1(
  root: FileSystemDirectoryHandle, validateRestoreSource?: WorkspacePackageCommitV1['validateRestoreSource'],
) {
  return inspectWorkspacePackageImportV1(await readWorkspaceFolderPackageV1(root), validateRestoreSource)
}

async function validateWorkspacePackageV1(input: unknown): Promise<WorkspacePackageV1> {
  if (!input || typeof input !== 'object') throw new SfProjectCopyError("/source_332f3e25f1f76e3a951e1577", '[memory-workspace] 工作区包不是对象')
  const pkg = input as WorkspacePackageV1
  if (pkg.format !== 'storyforge-workspace-package' || pkg.version !== 1 || !isWorkspaceUid(pkg.workspaceUid)
    || !Array.isArray(pkg.files) || !/^[a-f0-9]{64}$/.test(pkg.packageHash)) {
    throw new SfProjectCopyError("/source_1ed996915ac704d9548709cd", '[memory-workspace] 工作区包格式或身份无效')
  }
  const paths = new Set<string>()
  let totalBytes = 0
  for (const file of pkg.files) {
    assertRelativePath(file.relativePath)
    const bytes = new TextEncoder().encode(file.text).byteLength
    totalBytes += bytes
    if (paths.has(file.relativePath)
      || bytes > WORKSPACE_PACKAGE_MAX_FILE_BYTES_V1
      || totalBytes > WORKSPACE_PACKAGE_MAX_TOTAL_BYTES_V1
      || await hashWorkspaceFileTextV1(file.text) !== file.textHash) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_772adb57e7e6c8151aa84687", `[memory-workspace] 工作区包文件重复、超限或 hash 错误: ${sfErrorP0}`, {p0: sfErrorP0}))(`${(file.relativePath)}`)
    }
    paths.add(file.relativePath)
  }
  const { packageHash, ...body } = pkg
  if (await hashCanonicalValue(body) !== packageHash) throw new SfProjectCopyError("/source_9b9cd83d11eb4aef54891857", '[memory-workspace] 工作区包完整性校验失败')
  return pkg
}

function packageDirectoryHandleV1(pkg: WorkspacePackageV1): FileSystemDirectoryHandle {
  const files = new Map(pkg.files.map(file => [file.relativePath, file.text]))
  const makeDirectory = (prefix: string): FileSystemDirectoryHandle => {
    const parts = prefix.split('/').filter(Boolean)
    return ({
    kind: 'directory',
    name: parts[parts.length - 1] ?? 'StoryForgeWorkspacePackage',
    async getDirectoryHandle(name: string) {
      const nextPrefix = `${prefix}${name}/`
      if (![...files.keys()].some(path => path.startsWith(nextPrefix))) {
        throw new ProjectCopyDomError(new SfProjectCopyText('/source_907ba78b4545338d3539683e', 'not found'), 'NotFoundError')
      }
      return makeDirectory(nextPrefix)
    },
    async getFileHandle(name: string) {
      const path = `${prefix}${name}`
      const text = files.get(path)
      if (text == null) throw new ProjectCopyDomError(new SfProjectCopyText('/source_907ba78b4545338d3539683e', 'not found'), 'NotFoundError')
      return {
        kind: 'file', name,
        async getFile() { return new File([text], name) },
      } as FileSystemFileHandle
    },
    } as FileSystemDirectoryHandle)
  }
  return makeDirectory('')
}

/** Validate and restore an explicit package without requiring FSA support. */
export async function importWorkspacePackageV1(
  input: unknown, authority?: WorkspacePackageCommitV1,
): Promise<{ projectId: number; report: WorkspaceSelfCheckReportV1; reboundHarnessRunCount: number }> {
  const pkg = await validateWorkspacePackageV1(input)
  return restoreWorkspaceFromSourceV1(packageDirectoryHandleV1(pkg), false, {
    workspaceUid: pkg.workspaceUid, packageHash: pkg.packageHash, authority,
  })
}

/** A read-only preflight for the package and its native recovery capsule. */
export async function inspectWorkspacePackageImportV1(input: unknown, validateRestoreSource?: WorkspacePackageCommitV1['validateRestoreSource']) {
  const pkg = await validateWorkspacePackageV1(input)
  const source = await prepareWorkspaceRestoreSourceV1(packageDirectoryHandleV1(pkg), pkg.workspaceUid)
  validateRestoreSource?.(source.backup)
  const existing = await db.projects.where('workspaceUid').equals(pkg.workspaceUid).first()
  return { pkg, preview: {
    projectName: (source.backup.project as Project).name, workspaceUid: pkg.workspaceUid, packageHash: pkg.packageHash,
    recordCount: source.portableBindings.length, fileCount: pkg.files.length, alreadyExists: Boolean(existing),
  } }
}
