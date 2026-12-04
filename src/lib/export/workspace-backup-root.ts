import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { isWorkCode, isWorkspaceUid } from '../memory/identity'
import { isCurrentWorldCode } from '../workspace/identity'
import { snapshotWorkspaceImportReviewJsonV1 } from './workspace-import-review'

export interface WorkspaceBackupRootV1 {
  readonly contractVersion: 1
  readonly worldExportId: number
  readonly workExportId: number
}

export interface WorkspaceBackupWorldOnlyRootV2 {
  readonly contractVersion: 2
  readonly kind: 'world-only'
  readonly worldExportId: number
  readonly workExportId: null
}

export type WorkspaceBackupRoot = WorkspaceBackupRootV1 | WorkspaceBackupWorldOnlyRootV2

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_83b5de935fff00a0f621a4ec", `[workspace-backup-root] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_e6d38577daace9ae48188f55",`${sfDetailP0} must be an object`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function has(value: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key)
}

function portableId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function sourceVersion(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 14 || value > 21) fail(new SfProjectCopyText("/source_18d2d3c269c9d2755bd95dcd",'unsupported source backup version'))
  return value
}

/** Closed wire root only; does not authorize restore or validate registered table rows. */
export function parseWorkspaceBackupRootV1(input: unknown, sourceBackupVersion: number): WorkspaceBackupRoot {
  const version = sourceVersion(sourceBackupVersion)
  const root = record(snapshotWorkspaceImportReviewJsonV1(input), 'ownership')
  const keys = root.contractVersion === 1
    ? ['contractVersion', 'worldExportId', 'workExportId']
    : ['contractVersion', 'kind', 'worldExportId', 'workExportId']
  if (Object.keys(root).length !== keys.length || keys.some(key => !has(root, key))) fail(new SfProjectCopyText("/source_10e8d4e9520dc24f9afb1c86",'unknown or missing root field'))
  if (!portableId(root.worldExportId)) fail(new SfProjectCopyText("/source_7d904284aba8b79d5c832d88",'invalid root World coordinate'))
  if (root.contractVersion === 1 && portableId(root.workExportId)) {
    return Object.freeze({ contractVersion: 1, worldExportId: root.worldExportId, workExportId: root.workExportId })
  }
  if (version === 21 && root.contractVersion === 2 && root.kind === 'world-only' && root.workExportId === null) {
    return Object.freeze({ contractVersion: 2, kind: 'world-only', worldExportId: root.worldExportId, workExportId: null })
  }
  fail(new SfProjectCopyText("/source_40feda16e674fbeb4ce20210",'invalid root contract or source version'))
}

/** Source-format gate BEFORE any future normalization. Opaque historical strings stay opaque. */
function assertLegacySourceFormat(input: Record<string, unknown>, version: number): void {
  if (version === 21) return
  if (has(input, 'workspaceImportReceipts')) fail(new SfProjectCopyText("/source_e03e485db70ec68abb0fcbe6",'legacy source contains v21 receipt table'))
  if (!has(input, 'agentRuns')) return
  if (!Array.isArray(input.agentRuns)) fail(new SfProjectCopyText("/source_385831fd249f57711c0d32d3",'agentRuns must be an array'))
  for (const value of input.agentRuns) {
    const row = record(value, 'agentRun')
    if (['_worldOwnerExportId', '_worldExportId', 'worldId', 'worldAuthoring'].some(key => has(row, key))) {
      fail(new SfProjectCopyText("/source_dc49635c4cc403bd47e334f0",'legacy source contains operative World run owner'))
    }
    if (typeof row.contractJson !== 'string') fail(new SfProjectCopyText("/source_3604598f71bac7f180b015da",'invalid operative run contract JSON'))
    let parsed: unknown
    try { parsed = JSON.parse(row.contractJson) } catch { fail(new SfProjectCopyText("/source_3604598f71bac7f180b015da",'invalid operative run contract JSON')) }
    const contract = record(parsed, new SfProjectCopyText("/source_7b95ff22a20370b6acd45934",'run contract'))
    const scope = record(contract.scope, new SfProjectCopyText("/source_b499487c27935a796dee489d",'run contract scope'))
    if (has(scope, 'worldAuthoring') || has(scope, 'worldId')) fail(new SfProjectCopyText("/source_04254d3bd5600f0aa7a9d984",'legacy source contains World authoring scope'))
  }
}

function rows(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown>[] {
  if (!Array.isArray(value)) fail(((sfDetailP02)=>new SfProjectCopyText("/source_d3443b0fb0ae95713354ba91",`${sfDetailP02} must be an array`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return value.map(row => record(row, label))
}

/**
 * Pure root selection over captured PORTABLE project/world/work rows. It validates
 * every captured root identity/parent, but is not a complete backup/table decoder.
 * No DB read, active-pointer fallback, normalization or v21 emission occurs here.
 */
export function selectCapturedWorkspaceBackupRootV1(input: unknown): WorkspaceBackupRoot {
  const captured = record(snapshotWorkspaceImportReviewJsonV1(input), new SfProjectCopyText("/source_e4f9971154773e5bc448321d",'captured backup roots'))
  const version = sourceVersion(captured.version)
  assertLegacySourceFormat(captured, version)
  const project = record(captured.project, 'project')
  if (!isWorkspaceUid(project.workspaceUid)
    || (project.workspacePurpose !== 'world-engine' && project.workspacePurpose !== 'independent-work')) fail(new SfProjectCopyText("/source_4770a9f33d600b37bc315f0b",'invalid workspace root identity'))
  const worlds = rows(captured.worlds, new SfProjectCopyText("/source_924a5634fba4c68fd3077293",'World'))
  const works = rows(captured.works, new SfProjectCopyText("/source_dcaac95cc3eda978b812277b",'Work'))
  const byWorld = new Map<number, Record<string, unknown>>()
  const worldCodes = new Set<string>()
  for (const world of worlds) {
    if (!portableId(world._exportId) || byWorld.has(world._exportId)
      || (world.identityKind !== 'world-draft' && world.identityKind !== 'workspace-scope')
      || !isCurrentWorldCode(world.identityKind, world.code) || worldCodes.has(world.code)) fail(new SfProjectCopyText("/source_3b54826c93828b5f332db45f",'invalid or duplicate World root identity'))
    byWorld.set(world._exportId, world)
    worldCodes.add(world.code)
  }
  const byWork = new Map<number, Record<string, unknown>>()
  const workCodes = new Set<string>()
  for (const work of works) {
    if (!portableId(work._exportId) || byWork.has(work._exportId) || !portableId(work._worldExportId)
      || !byWorld.has(work._worldExportId) || !isWorkCode(work.code) || workCodes.has(work.code)) fail(new SfProjectCopyText("/source_ec60aab6d29ca559eef443e9",'invalid or duplicate Work root identity/parent'))
    byWork.set(work._exportId, work)
    workCodes.add(work.code)
  }
  const worldId = project._activeWorldExportId
  if (!portableId(worldId) || !byWorld.has(worldId)) fail(new SfProjectCopyText("/source_b72478400f870c80fb9047c3",'active World is missing or foreign'))
  const world = byWorld.get(worldId)!
  if (world.identityKind !== (project.workspacePurpose === 'world-engine' ? 'world-draft' : 'workspace-scope')) fail(new SfProjectCopyText("/source_2270df4a2499534288ecd1fb",'active World identity does not match workspace purpose'))
  if (!has(project, '_activeWorkExportId')) fail(new SfProjectCopyText("/source_550b5782728cf874f9f69a3c",'active Work pointer must be explicit'))
  const workId = project._activeWorkExportId
  let selected: WorkspaceBackupRoot
  if (workId === null) {
    if (version !== 21 || project.workspacePurpose !== 'world-engine'
      || works.some(work => work._worldExportId === worldId)) fail(new SfProjectCopyText("/source_ebd34ecfc39099bea0b10161",'World-only root requires no Work in the selected World'))
    selected = Object.freeze({ contractVersion: 2, kind: 'world-only', worldExportId: worldId, workExportId: null })
  } else {
    if (!portableId(workId) || byWork.get(workId)?._worldExportId !== worldId) fail(new SfProjectCopyText("/source_c26605ab8fc171783fa9f993",'active Work is missing or foreign'))
    selected = Object.freeze({ contractVersion: 1, worldExportId: worldId, workExportId: workId })
  }
  if (has(captured, 'ownership')) {
    const declared = parseWorkspaceBackupRootV1(captured.ownership, version)
    if (declared.contractVersion !== selected.contractVersion || declared.worldExportId !== selected.worldExportId
      || declared.workExportId !== selected.workExportId) fail(new SfProjectCopyText("/source_685d7bcc660861f9910db33c",'declared root differs from captured active roots'))
  }
  return selected
}

/** Existing wire input must declare its root; a selector result cannot repair a missing root. */
export function parseCapturedWorkspaceBackupRootV1(input: unknown): WorkspaceBackupRoot {
  const captured = record(snapshotWorkspaceImportReviewJsonV1(input), 'backup')
  if (!has(captured, 'ownership')) fail(new SfProjectCopyText("/source_f501bd1ce5c5f50f750f75ce",'missing ownership root'))
  return selectCapturedWorkspaceBackupRootV1(captured)
}
