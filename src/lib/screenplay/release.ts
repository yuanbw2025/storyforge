import { ProjectCopyError } from '../../i18n/project-copy-value'
import { ScreenplayMessageErrorV1 } from '../../i18n/screenplay-diagnostics'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { parseAndVerifyCreationReleaseManifestV1 } from '../creation-release/contracts'
import { db } from '../db/schema'
import type {
  CreationReleaseV1,
  ScreenplayBlock,
  ScreenplayFrozenBlockV1,
  ScreenplayReleaseManifestV1,
  WorkspaceScope,
} from '../types'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'
import { inspectScreenplayCompletionV1 } from './production'
import { assertScreenplayReleaseManifestV1 } from './release-contracts'

function omitSystem<T extends Record<string, any>>(row: T): Omit<T, 'id' | 'projectId' | 'worldId' | 'workId' | 'adaptationProjectId' | 'createdAt' | 'updatedAt'> {
  const { id: _id, projectId: _projectId, worldId: _worldId, workId: _workId, adaptationProjectId: _adaptationProjectId, createdAt: _createdAt, updatedAt: _updatedAt, ...portable } = row
  return structuredClone(portable)
}

function freezeBlock(block: ScreenplayBlock): ScreenplayFrozenBlockV1 {
  if (block.type !== 'character') return structuredClone(block)
  const { characterId: _characterId, ...portable } = block
  return structuredClone(portable)
}

type ScreenplayReleaseRequestV1 = { scope: WorkspaceScope; expectedAdaptationRevision: number; label?: string }

async function prepareScreenplayReleaseV1(input: ScreenplayReleaseRequestV1) {
  const scope = await resolveScope({ scope: input.scope })
  const [root, work, report] = await Promise.all([
    db.adaptationProjects.where('workId').equals(scope.workId).first(),
    db.works.get(scope.workId),
    inspectScreenplayCompletionV1(scope),
  ])
  if (!root?.id || root.medium !== 'screenplay' || !work || root.projectId !== scope.projectId || root.worldId !== scope.worldId) throw new ScreenplayMessageErrorV1('msg_9ebf7e2873')
  if (root.revision !== input.expectedAdaptationRevision) throw new ScreenplayMessageErrorV1('msg_d8bab8a5fa')
  if (!report.ready) throw new ScreenplayMessageErrorV1('msg_e9d8614e3e', { p0: String(report.blockers.join('；')) })
  if (!root.brief) throw new ScreenplayMessageErrorV1('msg_ef625090bc')
  const key = [root.id, root.activeSourceManifestVersion] as [number, number]
  const [sourceUnits, facts, causalEdges, decisions, beats, sceneCards, scenes, reviewIssues, latest] = await Promise.all([
    db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'),
    db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey'),
    db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey'),
    db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey'),
    db.screenplayBeats.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'),
    db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'),
    db.screenplayScenes.where('adaptationProjectId').equals(root.id).sortBy('order'),
    db.screenplayReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('createdAt'),
    db.creationReleases.where('[workId+productKind+version]').between([scope.workId, 'screenplay', 0], [scope.workId, 'screenplay', Number.MAX_SAFE_INTEGER]).last(),
  ])
  const unitById = new Map(sourceUnits.flatMap(unit => unit.id == null ? [] : [[unit.id, unit.sourceUnitKey] as const]))
  const createdAt = Date.now()
  const manifest: ScreenplayReleaseManifestV1 = {
    schema: 'storyforge.screenplay-release', version: 1, productKind: 'screenplay',
    work: { code: work.code, title: work.title, description: work.description, genres: [...work.genres] },
    adaptation: {
      revision: root.revision, targetSpec: structuredClone(root.targetSpec), brief: structuredClone(root.brief),
      sourceManifestVersion: root.activeSourceManifestVersion, sourceManifestHash: root.activeSourceManifestHash,
    },
    sourceUnits: sourceUnits.map(unit => ({ sourceUnitKey: unit.sourceUnitKey, label: unit.label, order: unit.order, contentHash: unit.contentHash, wordCount: unit.wordCount })),
    facts: facts.map(omitSystem), causalEdges: causalEdges.map(omitSystem), decisions: decisions.map(omitSystem),
    beats: beats.map(omitSystem), sceneCards: sceneCards.map(omitSystem),
    scenes: scenes.map(scene => {
      const portable = omitSystem(scene)
      const { sourceUnitIds, blocks, ...body } = portable
      const sourceUnitKeys = sourceUnitIds.map(id => unitById.get(id)).filter((value): value is string => Boolean(value))
      if (sourceUnitKeys.length !== sourceUnitIds.length) throw new ScreenplayMessageErrorV1('msg_8d3aaf686a', { p0: String(scene.stableKey) })
      return { ...body, sourceUnitKeys, blocks: blocks.map(freezeBlock) }
    }),
    reviewIssues: reviewIssues.map(omitSystem),
    verification: {
      blockers: [...report.blockers], warnings: [...report.warnings],
      totalEstimatedSeconds: report.totalEstimatedSeconds, targetEstimatedSeconds: report.targetEstimatedSeconds,
      reviewedAt: createdAt,
    },
    createdAt,
  }
  const manifestJson = canonicalStringify(manifest)
  const contentHash = await hashCanonicalValue(manifest)
  const draftGuard = canonicalStringify({
    rootRevision: root.revision,
    beats: beats.map(row => [row.stableKey, row.revision]),
    cards: sceneCards.map(row => [row.stableKey, row.revision]),
    scenes: scenes.map(row => [row.stableKey, row.revision]),
    issues: reviewIssues.map(row => [row.stableKey, row.status, row.updatedAt]),
  })
  const version = (latest?.version ?? 0) + 1
  const label = input.label?.trim() || `${work.title} v${version}`
  const previewHash = await hashCanonicalValue({ version, label, parentReleaseId: latest?.id ?? null, draftGuard,
    manifest: { ...manifest, createdAt: 0, verification: { ...manifest.verification, reviewedAt: 0 } } })
  return { scope, root, work, key, latest, manifest, manifestJson, contentHash, draftGuard, version, label, previewHash, createdAt }
}

export async function previewScreenplayReleaseV1(input: ScreenplayReleaseRequestV1) {
  const prepared = await prepareScreenplayReleaseV1(input)
  return { previewHash: prepared.previewHash, version: prepared.version, label: prepared.label,
    sourceManifestHash: prepared.root.activeSourceManifestHash, sceneCount: prepared.manifest.scenes.length,
    warnings: prepared.manifest.verification.warnings,
  }
}

export async function publishScreenplayReleaseV1(input: ScreenplayReleaseRequestV1 & {
  expectedPreviewHash?: string
  recordRelease?: (release: CreationReleaseV1 & { id: number }) => Promise<void>
}): Promise<CreationReleaseV1 & { id: number }> {
  const { scope, root, work, key, latest, manifest, manifestJson, contentHash, draftGuard, version, label, previewHash, createdAt } =
    await prepareScreenplayReleaseV1(input)
  if (input.expectedPreviewHash !== undefined && input.expectedPreviewHash !== previewHash) throw new ProjectCopyError('/source_c7f19a7df3dc21540945077d', '[screenplay-release] 作者确认的发布预览已变化')
  return db.transaction('rw', scopeTransactionTables(
    db.adaptationProjects, db.works, db.agentRuns, db.creationReleases, db.screenplayBeats, db.screenplaySceneCards, db.screenplayScenes, db.screenplayReviewIssues,
    ...(input.recordRelease ? [db.snapshots] : []),
  ), async () => {
    const pending = await db.agentRuns.where('workId').equals(scope.workId).filter(run => !['completed','cancelled','failed'].includes(run.status) && (run.contractJson ?? '').includes('screenplay-professional:')).count()
    if(pending)throw new ScreenplayMessageErrorV1('msg_2cd91cc6fc')
    const [currentRoot, currentBeats, currentCards, currentScenes, currentIssues, currentWork] = await Promise.all([
      db.adaptationProjects.get(root.id!),
      db.screenplayBeats.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'),
      db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'),
      db.screenplayScenes.where('adaptationProjectId').equals(root.id!).sortBy('order'),
      db.screenplayReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('createdAt'),
      db.works.get(scope.workId),
    ])
    if (!currentRoot || currentRoot.revision !== root.revision || currentRoot.activeSourceManifestHash !== root.activeSourceManifestHash) throw new ScreenplayMessageErrorV1('msg_c437d99610')
    const currentGuard = canonicalStringify({
      rootRevision: currentRoot.revision,
      beats: currentBeats.map(row => [row.stableKey, row.revision]), cards: currentCards.map(row => [row.stableKey, row.revision]),
      scenes: currentScenes.map(row => [row.stableKey, row.revision]), issues: currentIssues.map(row => [row.stableKey, row.status, row.updatedAt]),
    })
    if (currentGuard !== draftGuard || !currentWork || canonicalStringify(manifest.work) !== canonicalStringify({
      code: currentWork.code, title: currentWork.title, description: currentWork.description, genres: currentWork.genres,
    })) throw new ScreenplayMessageErrorV1('msg_594a6992f4')
    const row: CreationReleaseV1 = {
      projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId, productKind: 'screenplay', version,
      label, parentReleaseId: latest?.id ?? null,
      sourceRevision: root.revision, manifestJson, contentHash, createdAt,
    }
    const id = await db.creationReleases.add(row) as number
    await db.adaptationProjects.update(root.id!, { status: 'complete', revision: root.revision + 1, updatedAt: createdAt })
    await db.works.update(work.id!, { status: 'completed', updatedAt: createdAt })
    const released = { ...row, id }
    await input.recordRelease?.(released)
    return released
  })
}

export async function listScreenplayReleasesV1(scopeInput: WorkspaceScope): Promise<CreationReleaseV1[]> {
  const scope = await resolveScope({ scope: scopeInput })
  return db.creationReleases.where('[workId+productKind+version]').between([scope.workId, 'screenplay', 0], [scope.workId, 'screenplay', Number.MAX_SAFE_INTEGER]).sortBy('version')
}

export async function readScreenplayReleaseManifestV1(scopeInput: WorkspaceScope, releaseId: number): Promise<ScreenplayReleaseManifestV1> {
  const scope = await resolveScope({ scope: scopeInput })
  const [release, work] = await Promise.all([db.creationReleases.get(releaseId), db.works.get(scope.workId)])
  if (!release || release.productKind !== 'screenplay' || release.projectId !== scope.projectId || release.worldId !== scope.worldId || release.workId !== scope.workId || !work) throw new ScreenplayMessageErrorV1('msg_a95834bfb7')
  const manifest = await parseAndVerifyCreationReleaseManifestV1(release, work.code) as unknown as ScreenplayReleaseManifestV1
  assertScreenplayReleaseManifestV1(manifest, work.code, release.sourceRevision)
  return manifest
}
