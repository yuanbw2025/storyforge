import { readComicAssetDataUrlV1 } from './media-service'
import { inspectComicQualityV1, type ComicQualityReportV1 } from './qa'
import { renderComicStoryboardTextV1, type ComicBookRenderV1, type ComicPageRenderV1 } from './renderers'
import type { ComicMediaAsset, ComicVisualSubject, WorkspaceScope } from '../types'

export type ComicDraftTextFormatV1 = 'storyboard-markdown' | 'structure-json'
export type ComicDraftExportFormatV1 = ComicDraftTextFormatV1 | 'png-zip' | 'webp-zip' | 'cbz' | 'print-html'

type ComicDraftBookV1 = Pick<ComicBookRenderV1, 'title' | 'targetSpec'> & {
  groups: Pick<ComicPageRenderV1, 'page' | 'panels'>[]
}
type ComicDraftTextV1 = ComicDraftBookV1 & {
  sourceManifestHash: string
  subjects: ComicVisualSubject[]
  assets: ComicMediaAsset[]
}

const draftExportSuffixes: Record<ComicDraftExportFormatV1, string> = {
  'storyboard-markdown': '-分镜脚本.md',
  'structure-json': '-结构.json',
  'png-zip': '.zip',
  'webp-zip': '.zip',
  cbz: '.cbz',
  'print-html': '-打印.html',
}

export function comicDraftExportFilenameV1(title: string, format: ComicDraftExportFormatV1) {
  const safeName = title.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'comic'
  return safeName + draftExportSuffixes[format]
}

export function renderComicDraftTextV1(input: ComicDraftTextV1, format: ComicDraftTextFormatV1) {
  const { title, targetSpec, groups, sourceManifestHash, subjects, assets } = input
  if (format === 'storyboard-markdown') {
    return {
      text: renderComicStoryboardTextV1({ title, targetSpec, pages: groups.map(group => ({ ...group, assetDataUrls: {} })) }),
      mimeType: 'text/plain;charset=utf-8',
    }
  }
  return {
    text: JSON.stringify({
      version: 1,
      work: { title },
      adaptation: { targetSpec, sourceManifestHash },
      pages: groups,
      visualSubjects: subjects,
      mediaAssets: assets.map(({ blobObjectId: _blobObjectId, ...asset }) => asset),
    }, null, 2),
    mimeType: 'application/json;charset=utf-8',
  }
}

export class ComicFormalExportBlockedV1 extends Error {}

export async function prepareComicDraftVisualBookV1(
  scope: WorkspaceScope,
  { title, targetSpec, groups }: ComicDraftBookV1,
  onQuality?: (report: ComicQualityReportV1) => void,
): Promise<ComicBookRenderV1> {
  const report = await inspectComicQualityV1(scope)
  onQuality?.(report)
  if (!report.canFormalExport) throw new ComicFormalExportBlockedV1('正式导出被 QA 阻止：' + report.visualBlockers.join('；'))
  const assetDataUrls = new Map<string, string>()
  for (const group of groups) {
    for (const { selectedMediaAssetKey } of group.panels) {
      if (selectedMediaAssetKey && !assetDataUrls.has(selectedMediaAssetKey)) {
        const { dataUrl } = await readComicAssetDataUrlV1({ scope, assetKey: selectedMediaAssetKey })
        assetDataUrls.set(selectedMediaAssetKey, dataUrl)
      }
    }
  }
  return { title, targetSpec, pages: groups.map(group => ({ ...group, assetDataUrls })) }
}
