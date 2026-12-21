import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { motionOwnedDiagnosticTextV1 } from '../../i18n/motion-diagnostics'
import { MotionMessageErrorV1, motionDiagnosticTextV1, motionOwnedDiagnosticParamV1 } from '../../i18n/motion-diagnostics'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { parseAndVerifyCreationReleaseManifestV1 } from '../creation-release/contracts'
import { db } from '../db/schema'
import { readMediaBlobObjectData } from '../product-production/media-blob-store'
import { assertStoredRasterImageV1 } from '../media/blob-store'
import type { CreationReleaseAssetV1, CreationReleaseV1, MotionDramaPromptPackMaturityV1, MotionDramaProviderTargetV1, MotionDramaReleaseManifestV1, WorkspaceScope } from '../types'
import { resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { verifyMotionDramaPromptPackV1 } from './prompt-pack'
import { inspectMotionDramaQualityV1 } from './quality'
import { assertMotionDramaReleaseManifestV1 } from './release-contracts'
import { requireMotionDramaRootsV1 } from './service'

/** The publisher has always included selected audio as well as subjects used by these shots. */
export function motionReleaseSubjectKeys(
  shots: readonly { subjectKeys?: unknown; soundPlan?: unknown }[],
  subjects: readonly { stableKey?: unknown; kind?: unknown }[],
): Set<string> {
  const keys = new Set<string>()
  for (const { subjectKeys, soundPlan } of shots) {
    if (!Array.isArray(subjectKeys) || !Array.isArray(soundPlan)) throw new MotionMessageErrorV1('msg_f15cfd82c5')
    for (const key of subjectKeys) if (typeof key === 'string') keys.add(key)
    for (const cue of soundPlan) if (typeof cue?.subjectKey === 'string') keys.add(cue.subjectKey)
  }
  for (const { stableKey, kind } of subjects) {
    if ((kind === 'voice' || kind === 'sound') && typeof stableKey === 'string') keys.add(stableKey)
  }
  return keys
}

function portable<T extends Record<string, any>>(row: T): Record<string, unknown> {
  const { id: _id, projectId: _projectId, worldId: _worldId, workId: _workId, adaptationProjectId: _adaptationProjectId, createdAt: _createdAt, updatedAt: _updatedAt, ...body } = row
  return structuredClone(body)
}

type MotionDramaReleaseRequest = { locale?:LangCode; scope: WorkspaceScope; episodeNumbers: number[]; providers: MotionDramaProviderTargetV1[];
  tier: MotionDramaPromptPackMaturityV1; expectedProductionRevision: number; label?: string }

async function prepareMotionDramaReleaseV1(input: MotionDramaReleaseRequest) {
  const locale=input.locale??'zh-CN'
  const roots = await requireMotionDramaRootsV1(input.scope, true)
  const episodeNumbers = [...new Set(input.episodeNumbers)].sort((a, b) => a - b)
  const providers = [...new Set(input.providers)]
  if (!episodeNumbers.length || !providers.length || episodeNumbers.some(value => !Number.isInteger(value) || value < 1)) throw new MotionMessageErrorV1('msg_eb2bc9b9e6')
  if (roots.production.revision !== input.expectedProductionRevision) throw new MotionMessageErrorV1('msg_a6d045243a')
  const reports = await Promise.all(episodeNumbers.map(episodeNumber => inspectMotionDramaQualityV1({ scope: roots.scope, episodeNumber, providers })))
  const blockers = reports.flatMap(report => report.blockers.map(item => motionDiagnosticTextV1('zh-CN', 'msg_25f00c801f', { p0: String(report.episodeNumber), p1: String(item) })))
  if (input.tier === 'reference-ready') blockers.push(...reports.filter(report => report.achievableTier !== 'reference-ready').map(report => motionDiagnosticTextV1('zh-CN', 'msg_44f277c99b', { p0: String(report.episodeNumber) })))
  if (blockers.length) throw new MotionMessageErrorV1('msg_efaca878bf', { p0: motionOwnedDiagnosticParamV1(blockers.join('；')) })
  const [bible, episodes, scenes, assets, versions, shots, references, issues, packs, latest] = await Promise.all([
    db.motionDramaSeriesBibles.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.version === roots.production.activeSeriesBibleVersion).first(),
    db.motionDramaEpisodes.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => episodeNumbers.includes(row.episodeNumber)).sortBy('episodeNumber'),
    db.motionDramaScriptScenes.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => episodeNumbers.includes(row.episodeNumber)).sortBy('order'),
    db.motionDramaAssetSubjects.where('adaptationProjectId').equals(roots.adaptation.id).sortBy('stableKey'),
    db.motionDramaAssetVersions.where('adaptationProjectId').equals(roots.adaptation.id).toArray(),
    db.motionDramaShots.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => episodeNumbers.includes(row.episodeNumber)).sortBy('order'),
    db.motionDramaShotReferences.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.selected).toArray(),
    db.motionDramaReviewIssues.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => episodeNumbers.includes(row.episodeNumber)).sortBy('createdAt'),
    db.motionDramaPromptPacks.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => episodeNumbers.includes(row.episodeNumber) && providers.includes(row.provider)).toArray(),
    db.creationReleases.where('[workId+productKind+version]').between([roots.scope.workId, 'motion-drama', 0], [roots.scope.workId, 'motion-drama', Number.MAX_SAFE_INTEGER]).last(),
  ])
  if (!bible) throw new MotionMessageErrorV1('msg_3519c1c2e4')
  const latestPacks = episodeNumbers.flatMap(episodeNumber => providers.map(provider => packs.filter(pack => pack.episodeNumber === episodeNumber && pack.provider === provider).sort((a, b) => b.version - a.version)[0]).filter(Boolean))
  const verifiedPacks = await Promise.all(latestPacks.map(verifyMotionDramaPromptPackV1))
  const usedSubjects = motionReleaseSubjectKeys(shots, assets)
  const selectedVersions = input.tier === 'reference-ready' ? assets.filter(subject => usedSubjects.has(subject.stableKey)).map(subject => versions.find(version => version.stableKey === subject.selectedVersionKey)).filter((row): row is NonNullable<typeof row> => Boolean(row?.blobObjectId)) : []
  const selectedReferences = input.tier === 'reference-ready' ? references.filter(reference => shots.some(shot => shot.stableKey === reference.shotKey) && reference.blobObjectId != null) : []
  const blobRows = new Map<number, import('../types').MediaBlobObjectRecordV1 & { id: number }>()
  for (const item of [...selectedVersions.map(row => ({ id: row.blobObjectId! })), ...selectedReferences.map(row => ({ id: row.blobObjectId! }))]) if (!blobRows.has(item.id)) {
    const blob = await db.mediaBlobObjects.get(item.id)
    if (!blob?.id || blob.workId !== roots.scope.workId) throw new MotionMessageErrorV1('msg_4487c10fe7')
    const data = await readMediaBlobObjectData({ scope: roots.scope, blobObjectId: blob.id, expected: { contentHash: blob.contentHash, byteSize: blob.byteSize, mimeType: blob.mimeType } })
    if (blob.mimeType.startsWith('image/')) await assertStoredRasterImageV1(data, blob)
    blobRows.set(item.id, blob as import('../types').MediaBlobObjectRecordV1 & { id: number })
  }
  const createdAt = Date.now()
  const manifest: MotionDramaReleaseManifestV1 = {
    schema: 'storyforge.motion-drama-release', version: 1, productKind: 'motion-drama', tier: input.tier, releaseScope: { episodeNumbers, providers },
    work: { code: roots.work.code, title: roots.work.title, description: roots.work.description, genres: [...roots.work.genres] },
    adaptation: { revision: roots.adaptation.revision, targetSpec: structuredClone(roots.adaptation.targetSpec as import('../types').MotionDramaTargetSpecV1), sourceManifestVersion: roots.adaptation.activeSourceManifestVersion, sourceManifestHash: roots.adaptation.activeSourceManifestHash },
    seriesBible: structuredClone(bible.bible), assets: assets.map(portable), episodes: episodes.map(portable), scenes: scenes.map(portable), shots: shots.map(portable),
    promptPacks: verifiedPacks.map(pack => structuredClone(pack) as unknown as Record<string, unknown>), reviewIssues: issues.map(portable),
    verification: { blockers: [], warnings: reports.flatMap(report => report.warnings.map(warning=>motionOwnedDiagnosticTextV1(locale,warning))), reviewedAt: createdAt }, createdAt,
  }
  assertMotionDramaReleaseManifestV1(manifest, roots.work.code)
  const manifestJson = canonicalStringify(manifest); const contentHash = await hashCanonicalValue(manifest)
  const guard = canonicalStringify({ productionRevision: roots.production.revision, episodes: episodes.map(row => [row.stableKey, row.revision]), scenes: scenes.map(row => [row.stableKey, row.revision]), shots: shots.map(row => [row.stableKey, row.revision]), packs: latestPacks.map(row => [row.id, row.contentHash]), versions: selectedVersions.map(row => [row.id, row.contentHash]), refs: selectedReferences.map(row => [row.id, row.blobObjectId]) })
  const version = (latest?.version ?? 0) + 1
  const label = input.label?.trim() || getProjectCopy().text('/source_78e250fb771662c2ab604c63', { p0: `${(roots.work.title)}`, p1: `${(version)}` })
  const previewHash = await hashCanonicalValue({ version, label, guard, parentReleaseId: latest?.id ?? null,
    manifest: { ...manifest, createdAt: 0, verification: { ...manifest.verification, reviewedAt: 0 } } })
  return { roots, version, label, previewHash, manifest, guard, episodeNumbers, latestPacks, selectedVersions, selectedReferences,
    blobRows, latest, createdAt, manifestJson, contentHash }
}

export async function previewMotionDramaReleaseV1(input: MotionDramaReleaseRequest) {
  const draft = await prepareMotionDramaReleaseV1(input)
  return { version: draft.version, label: draft.label, previewHash: draft.previewHash, episodes: draft.episodeNumbers,
    providers: draft.manifest.releaseScope.providers, tier: draft.manifest.tier, sourceManifestHash: draft.roots.adaptation.activeSourceManifestHash,
    sceneCount: draft.manifest.scenes.length, shotCount: draft.manifest.shots.length, warnings: draft.manifest.verification.warnings,
  }
}

export async function publishMotionDramaReleaseV1(input: MotionDramaReleaseRequest & { expectedPreviewHash?: string;
  recordRelease?: (release: CreationReleaseV1 & { id: number }) => Promise<void> }): Promise<CreationReleaseV1 & { id: number }> {
  const { roots, version, label, previewHash, guard, episodeNumbers, latestPacks, selectedVersions, selectedReferences,
    blobRows, latest, createdAt, manifestJson, contentHash, manifest } = await prepareMotionDramaReleaseV1(input)
  if (input.expectedPreviewHash !== undefined && input.expectedPreviewHash !== previewHash) throw new SfProjectCopyError('/source_ac0065373ed176444d632506', '[motion-drama-release] 作者确认的发布预览已变化')
  return db.transaction('rw', scopeTransactionTables(db.motionDramaProductions, db.creationReleases, db.creationReleaseAssets, db.motionDramaEpisodes, db.motionDramaScriptScenes, db.motionDramaShots, db.motionDramaPromptPacks, db.motionDramaAssetVersions, db.motionDramaShotReferences, db.mediaBlobObjects,
    db.adaptationProjects, ...(input.recordRelease ? [db.snapshots] : [])), async () => {
    const production = await db.motionDramaProductions.get(roots.production.id)
    const currentGuard = canonicalStringify({ productionRevision: production?.revision, episodes: (await db.motionDramaEpisodes.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => episodeNumbers.includes(row.episodeNumber)).sortBy('episodeNumber')).map(row => [row.stableKey, row.revision]), scenes: (await db.motionDramaScriptScenes.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => episodeNumbers.includes(row.episodeNumber)).sortBy('order')).map(row => [row.stableKey, row.revision]), shots: (await db.motionDramaShots.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => episodeNumbers.includes(row.episodeNumber)).sortBy('order')).map(row => [row.stableKey, row.revision]), packs: latestPacks.map(row => [row.id, row.contentHash]), versions: selectedVersions.map(row => [row.id, row.contentHash]), refs: selectedReferences.map(row => [row.id, row.blobObjectId]) })
    const [currentRoot, currentWork] = await Promise.all([db.adaptationProjects.get(roots.adaptation.id), db.works.get(roots.scope.workId)])
    if (!production || currentGuard !== guard || currentRoot?.revision !== roots.adaptation.revision
      || currentRoot.activeSourceManifestHash !== roots.adaptation.activeSourceManifestHash || !currentWork
      || canonicalStringify(manifest.work) !== canonicalStringify({ code: currentWork.code, title: currentWork.title,
        description: currentWork.description, genres: currentWork.genres })) throw new SfProjectCopyError("/source_b4f9830f72605398a7792fac", '[motion-drama-release] 发布 CAS 失败：生产内容已变化')
    const row: CreationReleaseV1 = { projectId: roots.scope.projectId, worldId: roots.scope.worldId, workId: roots.scope.workId, productKind: 'motion-drama', version, label, parentReleaseId: latest?.id ?? null, sourceRevision: production.revision, manifestJson, contentHash, createdAt }
    const id = await db.creationReleases.add(row) as number
    const pins: CreationReleaseAssetV1[] = [
      ...selectedVersions.map(versionRow => stampNewRecord(roots.scope, 'creationReleaseAssets', { projectId: roots.scope.projectId, worldId: roots.scope.worldId, workId: roots.scope.workId, releaseId: id, assetKey: versionRow.stableKey, role: 'motion-subject-reference' as const, pageKey: null, panelKey: null, blobObjectId: versionRow.blobObjectId!, contentHash: blobRows.get(versionRow.blobObjectId!)!.contentHash, referenceAssetKeys: [], createdAt }, { owner: 'work' })),
      ...selectedReferences.map(reference => stampNewRecord(roots.scope, 'creationReleaseAssets', { projectId: roots.scope.projectId, worldId: roots.scope.worldId, workId: roots.scope.workId, releaseId: id, assetKey: reference.stableKey, role: 'motion-shot-reference' as const, pageKey: null, panelKey: reference.shotKey, blobObjectId: reference.blobObjectId!, contentHash: blobRows.get(reference.blobObjectId!)!.contentHash, referenceAssetKeys: [], createdAt }, { owner: 'work' })),
    ]
    if (pins.length) await db.creationReleaseAssets.bulkAdd(pins)
    await db.motionDramaProductions.update(production.id!, { currentReleaseId: id, phase: 'release-ready', revision: production.revision + 1, updatedAt: createdAt })
    const release = { ...row, id }
    await input.recordRelease?.(release)
    return release
  })
}

export async function listMotionDramaReleasesV1(scopeInput: WorkspaceScope): Promise<CreationReleaseV1[]> {
  const scope = await resolveScope({ scope: scopeInput })
  return db.creationReleases.where('[workId+productKind+version]').between([scope.workId, 'motion-drama', 0], [scope.workId, 'motion-drama', Number.MAX_SAFE_INTEGER]).sortBy('version')
}

export async function readMotionDramaReleaseManifestV1(scopeInput: WorkspaceScope, releaseId: number): Promise<MotionDramaReleaseManifestV1> {
  const scope = await resolveScope({ scope: scopeInput }); const [release, work] = await Promise.all([db.creationReleases.get(releaseId), db.works.get(scope.workId)])
  if (!release || release.productKind !== 'motion-drama' || release.projectId !== scope.projectId || release.worldId !== scope.worldId || release.workId !== scope.workId || !work) throw new MotionMessageErrorV1('msg_58af1addae')
  const manifest = await parseAndVerifyCreationReleaseManifestV1(release, work.code)
  assertMotionDramaReleaseManifestV1(manifest, work.code)
  return manifest
}
