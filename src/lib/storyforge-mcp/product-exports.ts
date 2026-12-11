import type { ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { createProjectJSONBlob } from '../export/json-file'
import type { CreationReleaseV1, WorkspaceScope } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { effectiveNovelProfile, effectiveWorkKind } from '../workspace/work-kind'
import { McpActionError, mcpUnavailable } from './authorization'

const FORMATS = {
  'short-novel': ['json', 'markdown', 'text'],
  screenplay: ['fountain', 'fdx', 'print-html'],
  comic: ['json', 'markdown', 'png-zip', 'webp-zip', 'cbz', 'pdf', 'print-html'],
  'motion-drama': ['json', 'material-zip'],
} as const

type ReleaseKind = keyof typeof FORMATS
export type ProductExportFormat = typeof FORMATS[ReleaseKind][number]

function releaseKind(owner: WorkspaceOwnershipResolution): ReleaseKind {
  if (owner.project.workspacePurpose !== 'independent-work') throw mcpUnavailable()
  const kind = effectiveWorkKind(owner.work)
  if (kind === 'novel' && effectiveNovelProfile(owner.work) === 'short') return 'short-novel'
  if (kind === 'screenplay' || kind === 'comic' || kind === 'motion-drama') return kind
  throw mcpUnavailable()
}

async function readPublishedWorkReleases(kind: ReleaseKind, scope: WorkspaceScope): Promise<CreationReleaseV1[]> {
  switch (kind) {
    case 'short-novel': return (await import('../short-novel/service')).listShortNovelReleasesV1(scope)
    case 'screenplay': return (await import('../screenplay/release')).listScreenplayReleasesV1(scope)
    case 'comic': return (await import('../comic/release')).listComicReleasesV1(scope)
    case 'motion-drama': return (await import('../motion-drama/release')).listMotionDramaReleasesV1(scope)
  }
}

function releaseMetadata(row: CreationReleaseV1) {
  return {
    releaseId: row.id, version: row.version, label: row.label, releaseHash: row.contentHash,
    sourceRevision: row.sourceRevision, productKind: row.productKind, createdAt: row.createdAt,
  }
}

export async function listMcpWorkReleases(owner: WorkspaceOwnershipResolution, beforeVersion?: number) {
  const kind = releaseKind(owner)
  const owned = await readPublishedWorkReleases(kind, owner.scope)
  const visible = owned.filter(row => row.version < (beforeVersion ?? Infinity)).sort((a, b) => b.version - a.version)
  const page = visible.slice(0, 30)
  return {
    releases: page.map(releaseMetadata),
    formats: FORMATS[kind],
    nextBeforeVersion: visible.length > page.length ? page[page.length - 1]?.version : null,
  }
}

export async function authorizeMcpWorkExport(owner: WorkspaceOwnershipResolution, input: {
  releaseId: number
  releaseHash: string
  format: ProductExportFormat
}) {
  const kind = releaseKind(owner)
  const formats: readonly ProductExportFormat[] = FORMATS[kind]
  if (!formats.includes(input.format)) throw mcpUnavailable()
  const releases = await readPublishedWorkReleases(kind, owner.scope)
  const release = releases.find(row => row.id === input.releaseId)
  if (!release) throw mcpUnavailable()
  if (release.contentHash !== input.releaseHash) {
    throw new McpActionError('conflict', 'The release hash does not match the selected work version.')
  }
  return { release, kind }
}

function productFile(content: string, type: string, extension: string) {
  return { blob: new Blob([content], { type: type + ';charset=utf-8' }), extension }
}

async function renderShortNovelExport(scope: WorkspaceScope, id: number, format: ProductExportFormat) {
  const api = await import('../short-novel/service')
  const manifest = await api.readShortNovelReleaseManifestV1(scope, id)
  if (format === 'markdown') return productFile(api.renderShortNovelReleaseMarkdownV1(manifest), 'text/markdown', 'md')
  if (format === 'text') return productFile(api.renderShortNovelReleaseTextV1(manifest), 'text/plain', 'txt')
  return productFile(api.renderShortNovelReleaseJsonV1(manifest), 'application/json', 'json')
}

async function renderScreenplayExport(scope: WorkspaceScope, id: number, format: ProductExportFormat) {
  const [{ readScreenplayReleaseManifestV1 }, renderers] = await Promise.all([
    import('../screenplay/release'), import('../screenplay/renderers'),
  ])
  const document = renderers.screenplayRenderDocumentFromReleaseV1(await readScreenplayReleaseManifestV1(scope, id))
  if (format === 'fountain') return productFile(renderers.renderScreenplayFountainV1(document), 'text/plain', 'fountain')
  if (format === 'fdx') return productFile(renderers.renderScreenplayFdxV1(document), 'application/xml', 'fdx')
  return productFile(renderers.renderScreenplayPrintHtmlV1(document), 'text/html', 'html')
}

async function renderComicExport(scope: WorkspaceScope, id: number, format: ProductExportFormat) {
  const [{ readComicReleaseBookV1 }, renderers] = await Promise.all([
    import('../comic/release-book'), import('../comic/renderers'),
  ])
  const selected = await readComicReleaseBookV1(scope, id)
  if (format === 'json') return productFile(JSON.stringify(selected.manifest, null, 2), 'application/json', 'json')
  if (format === 'markdown') return productFile(renderers.renderComicStoryboardTextV1(selected.book), 'text/markdown', 'md')
  const book = { ...selected.book, mode: selected.mode }
  if (format === 'print-html') return productFile(await renderers.renderComicPrintHtmlV1(book), 'text/html', 'html')
  if (format === 'pdf') return { blob: await renderers.renderComicPdfV1(book), extension: 'pdf' }
  if (format !== 'png-zip' && format !== 'webp-zip' && format !== 'cbz') throw mcpUnavailable()
  return { blob: await renderers.renderComicArchiveV1({ ...book, format }), extension: format === 'cbz' ? 'cbz' : 'zip' }
}

async function renderMotionExport(scope: WorkspaceScope, id: number, format: ProductExportFormat) {
  if (format === 'material-zip') {
    const { exportMotionMaterialBundle } = await import('../motion-drama/delivery')
    return { blob: await exportMotionMaterialBundle(scope, id), extension: 'zip' }
  }
  const { readMotionDramaReleaseManifestV1 } = await import('../motion-drama/release')
  const manifest = await readMotionDramaReleaseManifestV1(scope, id)
  return productFile(JSON.stringify(manifest, null, 2), 'application/json', 'json')
}

const RENDERERS = {
  'short-novel': renderShortNovelExport, screenplay: renderScreenplayExport,
  comic: renderComicExport, 'motion-drama': renderMotionExport,
}

export async function exportMcpWorkRelease(owner: WorkspaceOwnershipResolution, input: {
  releaseId: number; releaseHash: string; format: ProductExportFormat
}) {
  const { release, kind } = await authorizeMcpWorkExport(owner, input)
  const { blob, extension } = await RENDERERS[kind](owner.scope, input.releaseId, input.format)
  return {
    blob, filename: owner.work.code + '-v' + release.version + '.' + extension, release: releaseMetadata(release),
  }
}

async function exportMcpManuscript(owner: WorkspaceOwnershipResolution, format: 'markdown' | 'text') {
  if (owner.project.workspacePurpose !== 'independent-work' || effectiveWorkKind(owner.work) !== 'novel') throw mcpUnavailable()
  const api = await import('../export/text-export')
  const { blob, extension } = format === 'markdown'
    ? productFile(await api.exportProjectMarkdown(owner.scope), 'text/markdown', 'md')
    : productFile(await api.exportProjectTXT(owner.scope), 'text/plain', 'txt')
  return { blob, filename: owner.work.code + '.' + extension, revision: owner.work.updatedAt }
}

type LiveWorkspaceExport = Extract<ParsedMcpTool, { name: 'storyforge_work_export_text' | 'storyforge_project_export_backup'
  | 'storyforge_project_export_workspace_package' }>

export async function exportMcpLiveWorkspace(owner: WorkspaceOwnershipResolution, command: LiveWorkspaceExport) {
  const { projectId } = owner.scope
  const { workspaceUid } = owner.project
  switch (command.name) {
    case 'storyforge_work_export_text':
      return exportMcpManuscript(owner, command.args.format)
    case 'storyforge_project_export_backup': {
      const { exportProjectJSON } = await import('../export/json-export')
      const data = await exportProjectJSON(projectId)
      const work = data.works.find(item => item._exportId === data.ownership.workExportId)
      const world = data.worlds.find(item => item._exportId === data.ownership.worldExportId)
      if (data.project.workspaceUid !== workspaceUid || work?.code !== owner.work.code || world?.code !== owner.world.code) {
        throw mcpUnavailable()
      }
      return { blob: createProjectJSONBlob(data), filename: workspaceUid + '.json' }
    }
    case 'storyforge_project_export_workspace_package': {
      const { exportWorkspacePackageFromProjectV1 } = await import('../memory/workspace-projection')
      const pkg = await exportWorkspacePackageFromProjectV1(projectId)
      if (pkg.workspaceUid !== workspaceUid) throw mcpUnavailable()
      return { blob: new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' }),
        filename: workspaceUid + '.storyforge.json', packageHash: pkg.packageHash, files: pkg.files.length }
    }
  }
}
