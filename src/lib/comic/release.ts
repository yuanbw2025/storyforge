import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { ComicMessageErrorV1, comicDiagnosticTextV1, comicOwnedDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
import { adaptationBriefTransactionTablesV1, inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { parseAndVerifyCreationReleaseManifestV1 } from '../creation-release/contracts'
import { db } from '../db/schema'
import { readVerifiedMediaBlobV1 } from '../media/blob-store'
import type { ComicReleaseManifestV1, ComicReleaseTierV1, CreationReleaseAssetV1, CreationReleaseV1, WorkspaceScope } from '../types'
import { resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { comicVisualReleaseAssetsV1, inspectComicQualityV1 } from './qa'
import { assertComicReleaseManifestV1 } from './release-contracts'

function omitSystem<T extends Record<string, any>>(row: T): Record<string, any> {
  const { id: _id, projectId: _projectId, worldId: _worldId, workId: _workId, adaptationProjectId: _adaptationProjectId, pageId: _pageId, createdAt: _createdAt, updatedAt: _updatedAt, ...portable } = row
  return structuredClone(portable)
}

type ComicReleaseInputV1 = { locale?: LangCode; scope: WorkspaceScope; expectedAdaptationRevision: number; tier: ComicReleaseTierV1; label?: string }

async function prepareComicRelease(input: ComicReleaseInputV1) {
  const locale = input.locale ?? 'zh-CN'
  const scope = await resolveScope({ scope: input.scope })
  const [root, work, report] = await Promise.all([db.adaptationProjects.where('workId').equals(scope.workId).first(), db.works.get(scope.workId), inspectComicQualityV1(scope)])
  if (!root?.id || root.medium !== 'comic' || !work || root.projectId !== scope.projectId || root.worldId !== scope.worldId) throw new ComicMessageErrorV1('msg_e2e571f709')
  if (root.revision !== input.expectedAdaptationRevision) throw new ComicMessageErrorV1('msg_d22a592393')
  const blockers = input.tier === 'visual' ? report.visualBlockers : report.storyboardBlockers
  if (blockers.length) throw new ComicMessageErrorV1('msg_aa8f7023c1', { p0: String(input.tier), p1: language => blockers.map(message => comicOwnedDiagnosticTextV1(language,message)).join(language === 'zh-CN' ? '；' : '; ') })
  if (!root.brief || !root.visualBible) throw new ComicMessageErrorV1('msg_48e9715bca')
  const key = [root.id, root.activeSourceManifestVersion] as [number, number]
  const [sourceUnits, facts, causalEdges, decisions, scriptBeats, pagePlans, pages, subjects, issues, allAssets, latest] = await Promise.all([
    db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'), db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey'), db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey'), db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey'),
    db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'), db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'), db.comicPages.where('adaptationProjectId').equals(root.id).sortBy('order'), db.comicVisualSubjects.where('adaptationProjectId').equals(root.id).sortBy('stableKey'), db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('createdAt'), db.comicMediaAssets.where('adaptationProjectId').equals(root.id).toArray(),
    db.creationReleases.where('[workId+productKind+version]').between([scope.workId, 'comic', 0], [scope.workId, 'comic', Number.MAX_SAFE_INTEGER]).last(),
  ])
  const pageIds = pages.flatMap(page => page.id == null ? [] : [page.id]); const panels = pageIds.length ? await db.comicPanels.where('pageId').anyOf(pageIds).toArray() : []
  const unitKeyById = new Map(sourceUnits.flatMap(unit => unit.id == null ? [] : [[unit.id, unit.sourceUnitKey] as const])); const pageById = new Map(pages.flatMap(page => page.id == null ? [] : [[page.id, page] as const])); const assetByKey = new Map(allAssets.map(asset => [asset.stableKey, asset]))
  const frozenAssets = input.tier === 'visual' ? comicVisualReleaseAssetsV1(panels, subjects, assetByKey) : []
  const blobByAsset = new Map<string, Awaited<ReturnType<typeof readVerifiedMediaBlobV1>>>()
  for (const asset of frozenAssets) blobByAsset.set(asset.stableKey, await readVerifiedMediaBlobV1({ scope, blobObjectId: asset.blobObjectId }))
  const createdAt = Date.now()
  const manifest: ComicReleaseManifestV1 = {
    schema: 'storyforge.comic-release', version: 1, productKind: 'comic', tier: input.tier,
    work: { code: work.code, title: work.title, description: work.description, genres: [...work.genres] },
    adaptation: { revision: root.revision, targetSpec: structuredClone(root.targetSpec), brief: structuredClone(root.brief), sourceManifestVersion: root.activeSourceManifestVersion, sourceManifestHash: root.activeSourceManifestHash },
    sourceUnits: sourceUnits.map(unit => ({ sourceUnitKey: unit.sourceUnitKey, label: unit.label, order: unit.order, contentHash: unit.contentHash, wordCount: unit.wordCount })),
    facts: facts.map(omitSystem), causalEdges: causalEdges.map(omitSystem), decisions: decisions.map(omitSystem), scriptBeats: scriptBeats.map(omitSystem), pagePlans: pagePlans.map(omitSystem),
    pages: pages.map(page => ({ ...omitSystem(page), panels: panels.filter(panel => panel.pageId === page.id).sort((a, b) => a.order - b.order).map(panel => { const portable = omitSystem(panel); const { sourceUnitIds, selectedMediaAssetKey: selected, ...body } = portable; const sourceUnitKeys = sourceUnitIds.map((id: number) => unitKeyById.get(id)).filter(Boolean); if (sourceUnitKeys.length !== sourceUnitIds.length) throw new ComicMessageErrorV1('msg_37e0c13ba7', { p0: String(panel.stableKey) }); return { ...body, sourceUnitKeys, selectedMediaAssetKey: input.tier === 'visual' ? selected : null } }) })),
    visualBible: structuredClone(root.visualBible),
    visualSubjects: subjects.map(subject => { const portable = omitSystem(subject); const { sourceUnitIds, selectedMediaAssetKey: selected, characterId: _characterId, ...body } = portable; const sourceUnitKeys = sourceUnitIds.map((id: number) => unitKeyById.get(id)).filter(Boolean); if (sourceUnitKeys.length !== sourceUnitIds.length) throw new ComicMessageErrorV1('msg_0237423ab0', { p0: String(subject.stableKey) }); return { ...body, sourceUnitKeys, selectedMediaAssetKey: input.tier === 'visual' ? selected : null } }),
    reviewIssues: issues.map(omitSystem),
    assets: frozenAssets.map(asset => { const blob = blobByAsset.get(asset.stableKey)!; const page = asset.panelId == null ? null : pageById.get(panels.find(panel => panel.id === asset.panelId)?.pageId ?? -1); const panel = asset.panelId == null ? null : panels.find(row => row.id === asset.panelId); return { stableKey: asset.stableKey, role: asset.role, pageKey: page?.stableKey ?? null, panelKey: panel?.stableKey ?? null, subjectKey: asset.subjectKey, contentHash: blob.contentHash, mimeType: blob.mimeType, width: blob.width, height: blob.height, origin: asset.origin, referenceAssetKeys: [...asset.referenceAssetKeys], rights: structuredClone(asset.rights), providerReceipt: structuredClone(asset.providerReceipt) } }),
    verification: { blockers: [], warnings: report.issues.filter(issue => issue.level === 'warning').map(issue => comicOwnedDiagnosticTextV1(locale, issue.message)), reviewedAt: createdAt }, createdAt,
  }
  assertComicReleaseManifestV1(manifest, work.code, root.revision)
  const manifestJson = canonicalStringify(manifest); const contentHash = await hashCanonicalValue(manifest)
  const draftGuard = canonicalStringify({ rootRevision: root.revision, pages: pages.map(row => [row.stableKey, row.revision]), panels: panels.map(row => [row.stableKey, row.revision, row.selectedMediaAssetKey]), subjects: subjects.map(row => [row.stableKey, row.revision, row.selectedMediaAssetKey]), issues: issues.map(row => [row.stableKey, row.status, row.updatedAt]) })
  const version = (latest?.version ?? 0) + 1
  const label = input.label?.trim() || `${work.title} ${comicDiagnosticTextV1(locale, input.tier === 'visual' ? 'msg_07d87292af' : 'msg_d0c1f84a72')} v${version}`
  return { scope, root, work, latest, version, label, key, manifest, manifestJson, contentHash, createdAt, draftGuard, frozenAssets, blobByAsset }
}

async function comicReleasePreviewHash(draft: Awaited<ReturnType<typeof prepareComicRelease>>) {
  const { createdAt: _createdAt, verification, ...content } = draft.manifest
  return hashCanonicalValue({ version: draft.version, label: draft.label, parentHash: draft.latest?.contentHash ?? null,
    content, warnings: verification.warnings })
}

export async function previewComicReleaseV1(input: ComicReleaseInputV1) {
  const draft = await prepareComicRelease(input)
  if ((await inspectAdaptationFreshness(draft.root.id!)).status !== 'unchanged') throw new SfProjectCopyError('/source_afc9efb7788064ccfac4dd7f', '[comic-release] 当前原作与冻结的来源不一致')
  return { previewHash: await comicReleasePreviewHash(draft), version: draft.version, label: draft.label, tier: input.tier,
    pageCount: draft.manifest.pages.length, sourceManifestHash: draft.root.activeSourceManifestHash,
    warnings: draft.manifest.verification.warnings }
}

export async function publishComicReleaseV1(input: ComicReleaseInputV1 & {
  expectedPreviewHash?: string
  recordPublication?: (release: CreationReleaseV1 & { id: number }) => Promise<void>
}): Promise<CreationReleaseV1 & { id: number }> {
  const draft = await prepareComicRelease(input)
  const { scope, root, work, latest, version, label, key, manifest, manifestJson, contentHash, createdAt, draftGuard, frozenAssets, blobByAsset } = draft
  if (input.expectedPreviewHash !== undefined && (await comicReleasePreviewHash(draft) !== input.expectedPreviewHash
    || (await inspectAdaptationFreshness(root.id!)).status !== 'unchanged')) throw new SfProjectCopyError('/source_fafbea53de2d472b9ddfcf9e', '[comic-release] 作者审核的版本预览或来源已变化')
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.works, db.creationReleases, db.creationReleaseAssets, db.comicPages, db.comicPanels, db.comicVisualSubjects, db.comicReviewIssues, db.comicMediaAssets, db.mediaBlobObjects,
    ...(input.recordPublication ? [db.snapshots] : []),
    ...(input.expectedPreviewHash !== undefined ? adaptationBriefTransactionTablesV1() : []),
  ), async () => {
    const currentRoot = await db.adaptationProjects.get(root.id!); const currentPages = await db.comicPages.where('adaptationProjectId').equals(root.id!).sortBy('order'); const currentPanels = currentPages.length ? await db.comicPanels.where('pageId').anyOf(currentPages.map(row => row.id!)).toArray() : []; const currentSubjects = await db.comicVisualSubjects.where('adaptationProjectId').equals(root.id!).sortBy('stableKey'); const currentIssues = await db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('createdAt')
    const currentGuard = canonicalStringify({ rootRevision: currentRoot?.revision, pages: currentPages.map(row => [row.stableKey, row.revision]), panels: currentPanels.map(row => [row.stableKey, row.revision, row.selectedMediaAssetKey]), subjects: currentSubjects.map(row => [row.stableKey, row.revision, row.selectedMediaAssetKey]), issues: currentIssues.map(row => [row.stableKey, row.status, row.updatedAt]) })
    if (!currentRoot || currentRoot.activeSourceManifestHash !== root.activeSourceManifestHash || currentGuard !== draftGuard) throw new ComicMessageErrorV1('msg_cf984e364b')
    const currentWork = await db.works.get(work.id!)
    if (!currentWork || currentWork.updatedAt !== work.updatedAt || canonicalStringify(currentWork) !== canonicalStringify(work)) {
      throw new SfProjectCopyError('/source_35005a1e19ccfa9002cc6e1b', '[comic-release] 发布 CAS 失败：作品资料已变化')
    }
    const currentLatest = await db.creationReleases.where('[workId+productKind+version]')
      .between([scope.workId, 'comic', 0], [scope.workId, 'comic', Number.MAX_SAFE_INTEGER]).last()
    if (currentLatest?.id !== latest?.id || currentLatest?.contentHash !== latest?.contentHash) throw new SfProjectCopyError('/source_0a51fd8feedfc5bff9c7f660', '[comic-release] 发布 CAS 失败：版本链已推进')
    if (input.expectedPreviewHash !== undefined && (await inspectAdaptationFreshness(root.id!)).status !== 'unchanged') {
      throw new SfProjectCopyError('/source_c5c22d5c95d0c87a2455260b', '[comic-release] 发布 CAS 失败：原作已变化')
    }
    for (const asset of frozenAssets) {
      const current = await db.comicMediaAssets.get(asset.id!)
      const blob = await db.mediaBlobObjects.get(asset.blobObjectId)
      if (!current || current.disposition !== 'available' || canonicalStringify(current) !== canonicalStringify(asset)
        || !blob || blob.disposition !== 'available' || blob.contentHash !== blobByAsset.get(asset.stableKey)!.contentHash) {
        throw new SfProjectCopyError("/source_810dd27d228eb24ca94590a3", '[comic-release] 发布 CAS 失败：媒资或 Blob 已变化')
      }
    }
    const row: CreationReleaseV1 = { projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId, productKind: 'comic',
      version, label, parentReleaseId: latest?.id ?? null, sourceRevision: root.revision, manifestJson, contentHash, createdAt }
    const id = await db.creationReleases.add(row) as number
    if (input.tier === 'visual') { const pins: CreationReleaseAssetV1[] = frozenAssets.map(asset => stampNewRecord(scope, 'creationReleaseAssets', { projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId, releaseId: id, assetKey: asset.stableKey, role: asset.role, pageKey: manifest.assets.find(row => row.stableKey === asset.stableKey)?.pageKey as string | null, panelKey: manifest.assets.find(row => row.stableKey === asset.stableKey)?.panelKey as string | null, blobObjectId: asset.blobObjectId, contentHash: blobByAsset.get(asset.stableKey)!.contentHash, referenceAssetKeys: [...asset.referenceAssetKeys], createdAt }, { owner: 'work' }) as CreationReleaseAssetV1); await db.creationReleaseAssets.bulkAdd(pins) }
    await db.adaptationProjects.update(root.id!, { status: 'complete', revision: root.revision + 1, updatedAt: createdAt }); await db.works.update(work.id!, { status: 'completed', updatedAt: createdAt })
    const release = { ...row, id }
    await input.recordPublication?.(release)
    return release
  })
}

export async function listComicReleasesV1(scopeInput: WorkspaceScope): Promise<CreationReleaseV1[]> { const scope = await resolveScope({ scope: scopeInput }); return db.creationReleases.where('[workId+productKind+version]').between([scope.workId, 'comic', 0], [scope.workId, 'comic', Number.MAX_SAFE_INTEGER]).sortBy('version') }
export async function readComicReleaseManifestV1(scopeInput: WorkspaceScope, releaseId: number): Promise<ComicReleaseManifestV1> { const scope = await resolveScope({ scope: scopeInput }); const [release, work] = await Promise.all([db.creationReleases.get(releaseId), db.works.get(scope.workId)]); if (!release || release.productKind !== 'comic' || release.projectId !== scope.projectId || release.worldId !== scope.worldId || release.workId !== scope.workId || !work) throw new ComicMessageErrorV1('msg_61307e97b8'); const manifest = await parseAndVerifyCreationReleaseManifestV1(release, work.code); assertComicReleaseManifestV1(manifest, work.code, release.sourceRevision); return manifest }
