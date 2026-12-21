import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  ComicFormalExportBlockedV1, comicDraftExportFilenameV1, prepareComicDraftVisualBookV1,
  renderComicDraftTextV1,
} from '../comic/draft-export'
import { listComicMediaAssets } from '../comic/media-service'
import { inspectComicQualityV1 } from '../comic/qa'
import { renderComicArchiveV1, renderComicPrintHtmlV1 } from '../comic/renderers'
import { listComicPages, listComicVisualSubjects } from '../comic/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpAdaptationRoot } from './adaptation'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type DraftExportArgs = McpToolArguments['storyforge_comic_draft_export']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_a3eb1942a22a16559d38d850', 'The comic draft changed. Request export of the current revision again.'))

export async function prepareMcpComicDraftExport(owner: WorkspaceOwnershipResolution, args: DraftExportArgs) {
  const root = await readMcpAdaptationRoot(owner)
  if (root.medium !== 'comic') throw mcpUnavailable()
  if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash) throw changed()
  const [groups, subjects, assets] = await Promise.all([
    listComicPages(owner.scope), listComicVisualSubjects(owner.scope), listComicMediaAssets(owner.scope),
  ])
  const current = await readMcpAdaptationRoot(owner)
  if (current.id !== root.id || current.revision !== root.revision || current.activeSourceManifestHash !== args.manifestHash) throw changed()
  const { format } = args
  const book = { title: owner.work.title, targetSpec: root.targetSpec, groups }
  const summary = { format, filename: comicDraftExportFilenameV1(book.title, format),
    adaptationRevision: root.revision, manifestHash: args.manifestHash, pageCount: groups.length,
    panelCount: groups.reduce((count, group) => count + group.panels.length, 0) }
  if (format === 'storyboard-markdown' || format === 'structure-json') {
    const textFile = renderComicDraftTextV1({ ...book, sourceManifestHash: args.manifestHash, subjects, assets }, format)
    return { summary, textFile, reviewHash: await hashCanonicalValue({ adaptationId: root.id, summary, textFile }) }
  }
  return { summary, book, visualFormat: format,
    reviewHash: await hashCanonicalValue({ adaptationId: root.id, summary, book, subjects, assets }) }
}

export async function exportMcpComicDraft(auth: McpAuthorization, args: DraftExportArgs, expectedHash: string) {
  const read = async () => {
    const owner = await readAuthorizedWorkspace(auth)
    const prepared = await prepareMcpComicDraftExport(owner, args)
    if (prepared.reviewHash !== expectedHash) throw changed()
    return { owner, prepared }
  }
  const { owner, prepared } = await read()
  try {
    let blob: Blob
    if (prepared.textFile) {
      blob = new Blob([prepared.textFile.text], { type: prepared.textFile.mimeType })
    } else {
      const book = await prepareComicDraftVisualBookV1(owner.scope, prepared.book)
      blob = prepared.visualFormat === 'print-html'
        ? new Blob([await renderComicPrintHtmlV1(book)], { type: 'text/html;charset=utf-8' })
        : await renderComicArchiveV1({ ...book, format: prepared.visualFormat })
    }
    return {
      blob,
      summary: { ...prepared.summary, draftHash: prepared.reviewHash },
      assertCurrent: async () => {
        const current = await read()
        if (!current.prepared.textFile) {
          const report = await inspectComicQualityV1(current.owner.scope)
          if (!report.canFormalExport) throw new McpActionError('conflict', new ProjectCopyText('/source_acdead7345eebf43ffd54fe9', 'The native comic visual QA changed during export.'))
          await read()
        }
      },
    }
  } catch (error) {
    if (error instanceof ComicFormalExportBlockedV1) throw new McpActionError('conflict', error.message)
    throw error
  }
}
