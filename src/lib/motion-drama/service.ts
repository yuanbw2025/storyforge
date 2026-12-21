import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { MotionMessageErrorV1 } from '../../i18n/motion-diagnostics'
import type { Table, Transaction } from 'dexie'
import { nanoid } from 'nanoid'
import { db } from '../db/schema'
import { inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { resyncAdaptationSource } from '../adaptation/source-manifest'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { prepareAudioBlobV1, prepareMediaBlobV1, putPreparedAudioBlobV1, putPreparedMediaBlobV1 } from '../media/blob-store'
import { assertMediaRightsV1 } from '../media/rights'
import type {
  AdaptationProject,
  MediaRightsV1,
  MotionDramaAssetSubjectCandidateV1,
  MotionDramaAssetSubjectV1,
  MotionDramaAssetVersionV1,
  MotionDramaEpisodeCandidateV1,
  MotionDramaEpisodeV1,
  MotionDramaImagePromptCandidateV1,
  MotionDramaProductionPhaseV1,
  MotionDramaProductionV1,
  MotionDramaPromptPackV1,
  MotionDramaPromptStageV1,
  MotionDramaReferenceRoleV1,
  MotionDramaReviewIssueCandidateV1,
  MotionDramaReviewIssueV1,
  MotionDramaScriptSceneCandidateV1,
  MotionDramaScriptSceneV1,
  MotionDramaSeriesBibleRecordV1,
  MotionDramaSeriesBibleV1,
  MotionDramaShotCandidateV1,
  MotionDramaShotReferenceV1,
  MotionDramaShotV1,
  MotionDramaVideoPromptCandidateV1,
  Work,
  WorkspaceScope,
} from '../types'
import { resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { parseMotionDramaCandidatePayloadV1 } from './contracts'

export type MotionDramaCandidatePayloadV1 =
  | MotionDramaSeriesBibleV1
  | MotionDramaAssetSubjectCandidateV1[]
  | MotionDramaEpisodeCandidateV1
  | MotionDramaScriptSceneCandidateV1[]
  | MotionDramaShotCandidateV1[]
  | MotionDramaImagePromptCandidateV1[]
  | MotionDramaVideoPromptCandidateV1[]
  | MotionDramaReviewIssueCandidateV1[]

export interface MotionDramaDraftSnapshotV1 {
  scope: WorkspaceScope
  adaptation: AdaptationProject
  production: MotionDramaProductionV1 & { id: number }
  work: Work
  sourceWork: Work | null
  seriesBibleRecord: MotionDramaSeriesBibleRecordV1 | null
  episodes: MotionDramaEpisodeV1[]
  scenes: MotionDramaScriptSceneV1[]
  assets: MotionDramaAssetSubjectV1[]
  assetVersions: MotionDramaAssetVersionV1[]
  shots: MotionDramaShotV1[]
  shotReferences: MotionDramaShotReferenceV1[]
  promptPacks: MotionDramaPromptPackV1[]
  reviewIssues: MotionDramaReviewIssueV1[]
}

export interface MotionDramaStudioSnapshotV1 extends MotionDramaDraftSnapshotV1 {
  sourceFreshness: Awaited<ReturnType<typeof inspectAdaptationFreshness>>
}

export function motionDramaRebuildsDownstreamV1(studio: Pick<MotionDramaDraftSnapshotV1, 'shots' | 'scenes'>,
  stage: MotionDramaPromptStageV1, episodeNumber: number): boolean {
  if (stage !== 'episode-outline' && stage !== 'episode-script' && stage !== 'shot-design') return false
  return studio.shots.some(row => row.episodeNumber === episodeNumber)
    || (stage === 'episode-outline' && studio.scenes.some(row => row.episodeNumber === episodeNumber))
}

function motionTable<T>(store: Table<T, number>, transaction?: Transaction) {
  return transaction?.table<T, number>(store.name) ?? store
}

interface MotionDramaNativeWriteV1 {
  commitTables?: Table[]
  assertBeforeChange?: (transaction: Transaction) => Promise<void>
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}

export async function requireMotionDramaRootsV1(scopeInput: WorkspaceScope, requireFresh = false, transaction?: Transaction): Promise<{ scope: WorkspaceScope; adaptation: AdaptationProject & { id: number }; production: MotionDramaProductionV1 & { id: number }; work: Work }> {
  const scope = await resolveScope({ scope: scopeInput }, transaction)
  const [adaptation, production, work] = await Promise.all([
    motionTable(db.adaptationProjects, transaction).where('workId').equals(scope.workId).first(),
    motionTable(db.motionDramaProductions, transaction).where('workId').equals(scope.workId).first(),
    motionTable(db.works, transaction).get(scope.workId),
  ])
  if (!adaptation?.id || adaptation.medium !== 'motion-drama' || !production?.id || !work
    || adaptation.projectId !== scope.projectId || adaptation.worldId !== scope.worldId
    || production.adaptationProjectId !== adaptation.id || production.projectId !== scope.projectId || production.worldId !== scope.worldId) {
    throw new MotionMessageErrorV1('msg_95368753bd')
  }
  if (requireFresh && (await inspectAdaptationFreshness(adaptation.id)).status !== 'unchanged') throw new MotionMessageErrorV1('msg_3c37ae6bdc')
  return { scope, adaptation: adaptation as AdaptationProject & { id: number }, production: production as MotionDramaProductionV1 & { id: number }, work }
}

export async function readMotionDramaDraftV1(scopeInput: WorkspaceScope, transaction?: Transaction): Promise<MotionDramaDraftSnapshotV1> {
  const roots = await requireMotionDramaRootsV1(scopeInput, false, transaction)
  const adaptationId = roots.adaptation.id
  const [sourceWork, bibles, episodes, scenes, assets, assetVersions, shots, shotReferences, promptPacks, reviewIssues] = await Promise.all([
    roots.adaptation.sourceWorkId == null ? null : motionTable(db.works, transaction).get(roots.adaptation.sourceWorkId),
    motionTable(db.motionDramaSeriesBibles, transaction).where('adaptationProjectId').equals(adaptationId).sortBy('version'),
    motionTable(db.motionDramaEpisodes, transaction).where('adaptationProjectId').equals(adaptationId).sortBy('episodeNumber'),
    motionTable(db.motionDramaScriptScenes, transaction).where('adaptationProjectId').equals(adaptationId).sortBy('order'),
    motionTable(db.motionDramaAssetSubjects, transaction).where('adaptationProjectId').equals(adaptationId).sortBy('stableKey'),
    motionTable(db.motionDramaAssetVersions, transaction).where('adaptationProjectId').equals(adaptationId).sortBy('createdAt'),
    motionTable(db.motionDramaShots, transaction).where('adaptationProjectId').equals(adaptationId).sortBy('order'),
    motionTable(db.motionDramaShotReferences, transaction).where('adaptationProjectId').equals(adaptationId).sortBy('createdAt'),
    motionTable(db.motionDramaPromptPacks, transaction).where('adaptationProjectId').equals(adaptationId).sortBy('createdAt'),
    motionTable(db.motionDramaReviewIssues, transaction).where('adaptationProjectId').equals(adaptationId).sortBy('createdAt'),
  ])
  const active = roots.production.activeSeriesBibleVersion
  return { ...roots, sourceWork: sourceWork ?? null, seriesBibleRecord: bibles.find(row => row.version === active) ?? null, episodes, scenes, assets, assetVersions, shots, shotReferences, promptPacks, reviewIssues }
}

export async function loadMotionDramaStudioV1(scopeInput: WorkspaceScope): Promise<MotionDramaStudioSnapshotV1> {
  const draft = await readMotionDramaDraftV1(scopeInput)
  const sourceFreshness = await inspectAdaptationFreshness(draft.production.adaptationProjectId)
  return { ...draft, sourceFreshness }
}

function nextPhase(stage: MotionDramaPromptStageV1, issues: MotionDramaReviewIssueCandidateV1[] = []): MotionDramaProductionPhaseV1 {
  if (stage === 'series-bible') return 'asset-bible'
  if (stage === 'asset-bible') return 'episode-outline'
  if (stage === 'episode-outline') return 'script'
  if (stage === 'episode-script') return 'storyboard'
  if (stage === 'shot-design' || stage === 'image-prompts') return 'prompt-pack'
  if (stage === 'video-prompts') return 'review'
  return issues.some(issue => issue.severity === 'critical') ? 'review' : 'release-ready'
}

async function assertSourceKeys(adaptationId: number, manifestVersion: number, sourceKeys: string[]): Promise<void> {
  const valid = new Set((await db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals([adaptationId, manifestVersion]).toArray()).map(row => row.sourceUnitKey))
  if (!sourceKeys.length || sourceKeys.some(key => !valid.has(key))) throw new MotionMessageErrorV1('msg_54cace138a')
}

function allSourceKeys(stage: MotionDramaPromptStageV1, payload: MotionDramaCandidatePayloadV1): string[] {
  if (stage === 'series-bible' || stage === 'image-prompts' || stage === 'video-prompts' || stage === 'quality-review') return []
  if (stage === 'episode-outline') return [...new Set((payload as MotionDramaEpisodeCandidateV1).sourceUnitKeys.concat((payload as MotionDramaEpisodeCandidateV1).beats.flatMap(beat => beat.sourceUnitKeys)))]
  return [...new Set((payload as Array<{ sourceUnitKeys: string[] }>).flatMap(row => row.sourceUnitKeys))]
}

export async function setCurrentMotionDramaEpisodeV1(input: { scope: WorkspaceScope; episodeNumber: number; expectedRevision?: number;
  recordSelection?: (production: MotionDramaProductionV1 & { id: number }) => Promise<void> }): Promise<void> {
  const { episodeNumber, expectedRevision } = input
  const scope = { ...input.scope }
  if (!Number.isInteger(episodeNumber) || episodeNumber < 1 || episodeNumber > 200) throw new MotionMessageErrorV1('msg_384abde5b0')
  await db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.motionDramaProductions, ...(input.recordSelection ? [db.snapshots] : [])), async () => {
    const roots = await requireMotionDramaRootsV1(scope)
    const targetSpec = roots.adaptation.targetSpec as import('../types').MotionDramaTargetSpecV1
    if (episodeNumber > targetSpec.episodeCount) throw new MotionMessageErrorV1('msg_b68e89663c')
    if (expectedRevision != null && roots.production.revision !== expectedRevision) throw new MotionMessageErrorV1('msg_317a8afd6e')
    const changes = { currentEpisodeNumber: episodeNumber, revision: roots.production.revision + 1, updatedAt: Date.now() }
    if (await db.motionDramaProductions.update(roots.production.id, changes) !== 1) throw new SfProjectCopyError('/source_8addf60ab7a64fbd87f139f9', '[motion-drama] 生产根已消失')
    await input.recordSelection?.({ ...roots.production, ...changes })
  })
}

async function clearEpisodeDownstream(adaptationId: number, episodeNumber: number, from: 'outline' | 'script' | 'shots', transaction: Transaction): Promise<void> {
  const sceneTable = motionTable(db.motionDramaScriptScenes, transaction)
  const shotTable = motionTable(db.motionDramaShots, transaction)
  const referenceTable = motionTable(db.motionDramaShotReferences, transaction)
  const packTable = motionTable(db.motionDramaPromptPacks, transaction)
  const issueTable = motionTable(db.motionDramaReviewIssues, transaction)
  const scenes = await sceneTable.where('adaptationProjectId').equals(adaptationId).filter(row => row.episodeNumber === episodeNumber).toArray()
  const shots = await shotTable.where('adaptationProjectId').equals(adaptationId).filter(row => row.episodeNumber === episodeNumber).toArray()
  const shotKeys = shots.map(row => row.stableKey)
  if (from === 'outline' || from === 'script') await sceneTable.bulkDelete(scenes.flatMap(row => row.id == null ? [] : [row.id]))
  if (from !== 'shots' || shots.length) await shotTable.bulkDelete(shots.flatMap(row => row.id == null ? [] : [row.id]))
  if (shotKeys.length) {
    const refs = await referenceTable.where('adaptationProjectId').equals(adaptationId).filter(row => shotKeys.includes(row.shotKey)).toArray()
    await referenceTable.bulkDelete(refs.flatMap(row => row.id == null ? [] : [row.id]))
  }
  const [packs, issues] = await Promise.all([
    packTable.where('adaptationProjectId').equals(adaptationId).filter(row => row.episodeNumber === episodeNumber).toArray(),
    issueTable.where('adaptationProjectId').equals(adaptationId).filter(row => row.episodeNumber === episodeNumber).toArray(),
  ])
  await packTable.bulkDelete(packs.flatMap(row => row.id == null ? [] : [row.id]))
  await issueTable.bulkDelete(issues.flatMap(row => row.id == null ? [] : [row.id]))
}

export function motionDramaDraftTransactionTablesV1() {
  return scopeTransactionTables(db.adaptationProjects, db.motionDramaProductions, db.motionDramaSeriesBibles, db.motionDramaEpisodes,
    db.motionDramaScriptScenes, db.motionDramaAssetSubjects, db.motionDramaAssetVersions, db.motionDramaShots,
    db.motionDramaShotReferences, db.motionDramaPromptPacks, db.motionDramaReviewIssues)
}

/** The only formal author-confirmed write boundary for all eight AI stages. */
export async function adoptMotionDramaCandidateV1(input: MotionDramaNativeWriteV1 & { scope: WorkspaceScope; stage: MotionDramaPromptStageV1;
  payload: unknown; expectedAdaptationRevision: number; expectedProductionRevision: number; episodeNumber: number }): Promise<void> {
  const parsed = parseMotionDramaCandidatePayloadV1(input.stage, input.payload) as MotionDramaCandidatePayloadV1
  const roots = await requireMotionDramaRootsV1(input.scope, true)
  if (roots.adaptation.sourceCoverage !== 'full-text') throw new MotionMessageErrorV1('msg_b39e0a76d9')
  if (roots.adaptation.revision !== input.expectedAdaptationRevision || roots.production.revision !== input.expectedProductionRevision) throw new MotionMessageErrorV1('msg_d4d845a408')
  if (input.episodeNumber !== roots.production.currentEpisodeNumber) throw new MotionMessageErrorV1('msg_68fc35fe26')
  if (input.stage === 'episode-outline' && (parsed as MotionDramaEpisodeCandidateV1).episodeNumber !== input.episodeNumber) throw new MotionMessageErrorV1('msg_6e5dc5e48d')
  const sourceKeys = allSourceKeys(input.stage, parsed)
  if (sourceKeys.length) await assertSourceKeys(roots.adaptation.id, roots.adaptation.activeSourceManifestVersion, sourceKeys)
  const now = Date.now()
  const assetPrepared = input.stage === 'asset-bible'
    ? await Promise.all((parsed as MotionDramaAssetSubjectCandidateV1[]).map(async candidate => ({ candidate, contentHash: await hashCanonicalValue({ prompt: candidate.basePrompt, negativePrompt: candidate.negativePrompt, referenceBrief: candidate.referenceBrief }) })))
    : []
  await db.transaction('rw', scopeTransactionTables(...motionDramaDraftTransactionTablesV1(), ...input.commitTables ?? []), async transaction => {
    const table = <T>(store: Table<T, number>) => motionTable(store, transaction)
    const [adaptation, production] = await Promise.all([table(db.adaptationProjects).get(roots.adaptation.id), table(db.motionDramaProductions).get(roots.production.id)])
    if (!adaptation || !production || adaptation.revision !== input.expectedAdaptationRevision || production.revision !== input.expectedProductionRevision || production.currentEpisodeNumber !== input.episodeNumber) throw new MotionMessageErrorV1('msg_090230f7bc')
    await input.assertBeforeChange?.(transaction)
    const scope = roots.scope
    // A pack is a frozen compilation of the series and material definitions.
    // Keep authored scenes/shots, but require explicit recompilation after upstream edits.
    if (input.stage === 'series-bible' || input.stage === 'asset-bible') {
      await table(db.motionDramaPromptPacks).where('adaptationProjectId').equals(adaptation.id!).delete()
    }
    if (input.stage === 'series-bible') {
      const latest = await table(db.motionDramaSeriesBibles).where('adaptationProjectId').equals(adaptation.id!).last()
      const version = (latest?.version ?? 0) + 1
      const bible = structuredClone(parsed as MotionDramaSeriesBibleV1)
      const row: MotionDramaSeriesBibleRecordV1 = stampNewRecord(scope, 'motionDramaSeriesBibles', { projectId: scope.projectId, workId: scope.workId, adaptationProjectId: adaptation.id!, version, sourceManifestVersion: adaptation.activeSourceManifestVersion, bible, contentHash: hashCanonicalValueInTransactionV1(bible), createdAt: now }, { owner: 'work' })
      await table(db.motionDramaSeriesBibles).add(row)
      await table(db.motionDramaProductions).update(production.id!, { activeSeriesBibleVersion: version })
    } else if (input.stage === 'asset-bible') {
      for (const prepared of assetPrepared) {
        const candidate = prepared.candidate
        const existing = await table(db.motionDramaAssetSubjects).where('adaptationProjectId').equals(adaptation.id!).filter(row => row.stableKey === candidate.stableKey).first()
        const subject: MotionDramaAssetSubjectV1 = stampNewRecord(scope, 'motionDramaAssetSubjects', {
          ...(existing?.id ? { id: existing.id } : {}), projectId: scope.projectId, workId: scope.workId, adaptationProjectId: adaptation.id!, manifestVersion: adaptation.activeSourceManifestVersion,
          ...structuredClone(candidate), selectedVersionKey: existing && existing.basePrompt === candidate.basePrompt && existing.appearance === candidate.appearance && existing.identity === candidate.identity ? existing.selectedVersionKey : null, authorStatus: 'confirmed', revision: (existing?.revision ?? 0) + 1,
          createdAt: existing?.createdAt ?? now, updatedAt: now,
        }, { owner: 'work' })
        await table(db.motionDramaAssetSubjects).put(subject)
        const versions = await table(db.motionDramaAssetVersions).where('adaptationProjectId').equals(adaptation.id!).filter(row => row.subjectKey === candidate.stableKey).toArray()
        if (!versions.some(row => row.contentHash === prepared.contentHash)) {
          const version = Math.max(0, ...versions.map(row => row.version)) + 1
          const stableKey = `${candidate.stableKey}.v${version}`
          const versionRow: MotionDramaAssetVersionV1 = stampNewRecord(scope, 'motionDramaAssetVersions', { projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId, adaptationProjectId: adaptation.id!, subjectKey: candidate.stableKey, stableKey, version, prompt: candidate.basePrompt, negativePrompt: candidate.negativePrompt, referenceNotes: candidate.referenceBrief, blobObjectId: null, origin: 'prompt-only', provider: null, model: null, rights: null, contentHash: prepared.contentHash, createdAt: now, updatedAt: now }, { owner: 'work' })
          await table(db.motionDramaAssetVersions).add(versionRow)
        }
      }
    } else if (input.stage === 'episode-outline') {
      const candidate = parsed as MotionDramaEpisodeCandidateV1
      const existing = await table(db.motionDramaEpisodes).where('adaptationProjectId').equals(adaptation.id!).filter(row => row.episodeNumber === candidate.episodeNumber).first()
      await clearEpisodeDownstream(adaptation.id!, candidate.episodeNumber, 'outline', transaction)
      const row: MotionDramaEpisodeV1 = stampNewRecord(scope, 'motionDramaEpisodes', { ...(existing?.id ? { id: existing.id } : {}), projectId: scope.projectId, workId: scope.workId, adaptationProjectId: adaptation.id!, manifestVersion: adaptation.activeSourceManifestVersion, ...structuredClone(candidate), authorStatus: 'confirmed', revision: (existing?.revision ?? 0) + 1, createdAt: existing?.createdAt ?? now, updatedAt: now }, { owner: 'work' })
      await table(db.motionDramaEpisodes).put(row)
    } else if (input.stage === 'episode-script') {
      const scenes = parsed as MotionDramaScriptSceneCandidateV1[]
      if (scenes.some(row => row.episodeNumber !== input.episodeNumber)) throw new MotionMessageErrorV1('msg_5182aaf9dd')
      await clearEpisodeDownstream(adaptation.id!, input.episodeNumber, 'script', transaction)
      await table(db.motionDramaScriptScenes).bulkAdd(scenes.map(candidate => stampNewRecord(scope, 'motionDramaScriptScenes', { projectId: scope.projectId, workId: scope.workId, adaptationProjectId: adaptation.id!, manifestVersion: adaptation.activeSourceManifestVersion, ...structuredClone(candidate), authorStatus: 'confirmed' as const, revision: 1, createdAt: now, updatedAt: now }, { owner: 'work' })))
    } else if (input.stage === 'shot-design') {
      const shots = parsed as MotionDramaShotCandidateV1[]
      if (shots.some(row => row.episodeNumber !== input.episodeNumber)) throw new MotionMessageErrorV1('msg_4ea51a65f7')
      const validScenes = new Set((await table(db.motionDramaScriptScenes).where('adaptationProjectId').equals(adaptation.id!).filter(row => row.episodeNumber === input.episodeNumber).toArray()).map(row => row.stableKey))
      if (shots.some(row => !validScenes.has(row.sceneKey))) throw new MotionMessageErrorV1('msg_9d4ffe76f0')
      await clearEpisodeDownstream(adaptation.id!, input.episodeNumber, 'shots', transaction)
      await table(db.motionDramaShots).bulkAdd(shots.map(candidate => stampNewRecord(scope, 'motionDramaShots', { projectId: scope.projectId, workId: scope.workId, adaptationProjectId: adaptation.id!, manifestVersion: adaptation.activeSourceManifestVersion, ...structuredClone(candidate), authorStatus: 'confirmed' as const, revision: 1, createdAt: now, updatedAt: now }, { owner: 'work' })))
    } else if (input.stage === 'image-prompts' || input.stage === 'video-prompts') {
      const candidates = parsed as Array<MotionDramaImagePromptCandidateV1 | MotionDramaVideoPromptCandidateV1>
      const shots = await table(db.motionDramaShots).where('adaptationProjectId').equals(adaptation.id!).filter(row => row.episodeNumber === input.episodeNumber).toArray()
      if (candidates.length !== shots.length) throw new MotionMessageErrorV1('msg_b16f567b84')
      const byKey = new Map(shots.map(row => [row.stableKey, row]))
      const updates = candidates.map(candidate => {
        const shot = byKey.get(candidate.shotKey)
        if (!shot || shot.revision !== candidate.expectedRevision) throw new MotionMessageErrorV1('msg_e01dfadf8d', { p0: String(candidate.shotKey) })
        return { candidate, shot }
      })
      for (const { candidate, shot } of updates) {
        if (input.stage === 'image-prompts') {
          const image = candidate as MotionDramaImagePromptCandidateV1
          await table(db.motionDramaShots).update(shot.id!, { imagePrompt: image.imagePrompt, negativeImagePrompt: image.negativeImagePrompt, firstFramePrompt: image.firstFramePrompt, keyFramePrompt: image.keyFramePrompt, lastFramePrompt: image.lastFramePrompt, revision: shot.revision + 1, updatedAt: now })
        } else {
          const video = candidate as MotionDramaVideoPromptCandidateV1
          await table(db.motionDramaShots).update(shot.id!, { videoPrompt: video.videoPrompt, negativeVideoPrompt: video.negativeVideoPrompt, revision: shot.revision + 1, updatedAt: now })
        }
      }
      const packs = await table(db.motionDramaPromptPacks).where('adaptationProjectId').equals(adaptation.id!).filter(row => row.episodeNumber === input.episodeNumber).toArray()
      await table(db.motionDramaPromptPacks).bulkDelete(packs.flatMap(row => row.id == null ? [] : [row.id]))
    } else {
      const issues = parsed as MotionDramaReviewIssueCandidateV1[]
      if (issues.some(row => row.episodeNumber !== input.episodeNumber)) throw new MotionMessageErrorV1('msg_b0991bee26')
      const previous = await table(db.motionDramaReviewIssues).where('adaptationProjectId').equals(adaptation.id!).filter(row => row.episodeNumber === input.episodeNumber).toArray()
      await table(db.motionDramaReviewIssues).bulkDelete(previous.flatMap(row => row.id == null ? [] : [row.id]))
      if (issues.length) await table(db.motionDramaReviewIssues).bulkAdd(issues.map(candidate => stampNewRecord(scope, 'motionDramaReviewIssues', { projectId: scope.projectId, workId: scope.workId, adaptationProjectId: adaptation.id!, manifestVersion: adaptation.activeSourceManifestVersion, ...structuredClone(candidate), status: 'open' as const, reviewedRevision: production.revision, createdAt: now, updatedAt: now }, { owner: 'work' })))
    }
    await table(db.motionDramaProductions).update(production.id!, { phase: nextPhase(input.stage, input.stage === 'quality-review' ? parsed as MotionDramaReviewIssueCandidateV1[] : []), revision: production.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
  })
}

export async function updateMotionDramaReviewIssueStatusV1(input: MotionDramaNativeWriteV1 & { scope: WorkspaceScope; issueId: number;
  status: 'resolved' | 'dismissed'; expectedProductionRevision: number }): Promise<void> {
  const roots = await requireMotionDramaRootsV1(input.scope)
  await db.transaction('rw', scopeTransactionTables(db.motionDramaReviewIssues, db.motionDramaProductions, ...input.commitTables ?? []), async transaction => {
    const issues = motionTable(db.motionDramaReviewIssues, transaction)
    const productions = motionTable(db.motionDramaProductions, transaction)
    const [issue, production] = await Promise.all([issues.get(input.issueId), productions.get(roots.production.id)])
    if (!issue || issue.adaptationProjectId !== roots.adaptation.id || issue.workId !== roots.scope.workId || issue.projectId !== roots.scope.projectId
      || !production || production.revision !== input.expectedProductionRevision) throw new SfProjectCopyError("/source_9733ee7c5dd840347bd3bf59", '[motion-drama] 问题不存在、越界或生产内容已变化')
    await input.assertBeforeChange?.(transaction)
    const now = Date.now()
    await issues.update(input.issueId, { status: input.status, updatedAt: now })
    await productions.update(roots.production.id, { revision: production.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
  })
}

export async function commitMotionDramaAssetReferenceV1(input: MotionDramaNativeWriteV1 & { scope: WorkspaceScope; subjectKey: string;
  data: ArrayBuffer; rights: MediaRightsV1; note?: string }): Promise<MotionDramaAssetVersionV1 & { id: number }> {
  assertMediaRightsV1(input.rights)
  if (input.rights.source !== 'author-upload') throw new MotionMessageErrorV1('msg_6cbd2435a7')
  const roots = await requireMotionDramaRootsV1(input.scope, true)
  const subjectBefore = await db.motionDramaAssetSubjects.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.stableKey === input.subjectKey).first()
  if (!subjectBefore) throw new MotionMessageErrorV1('msg_b9fd1a7f0a')
  const audioKind = subjectBefore.kind === 'voice' || subjectBefore.kind === 'sound'
  const prepared = audioKind ? await prepareAudioBlobV1(input.data) : await prepareMediaBlobV1(input.data)
  return db.transaction('rw', scopeTransactionTables(db.motionDramaAssetSubjects, db.motionDramaAssetVersions, db.mediaBlobObjects,
    db.motionDramaProductions, db.motionDramaPromptPacks, ...input.commitTables ?? []), async transaction => {
    const subjects = motionTable(db.motionDramaAssetSubjects, transaction)
    const versionsTable = motionTable(db.motionDramaAssetVersions, transaction)
    const productions = motionTable(db.motionDramaProductions, transaction)
    const subject = await subjects.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.stableKey === input.subjectKey).first()
    const production = await productions.get(roots.production.id)
    if (!subject?.id || !production || production.revision !== roots.production.revision || audioKind !== (subject.kind === 'voice' || subject.kind === 'sound')) throw new MotionMessageErrorV1('msg_d71107129a')
    await input.assertBeforeChange?.(transaction)
    const blob = 'width' in prepared ? await putPreparedMediaBlobV1(roots.scope, prepared, transaction)
      : await putPreparedAudioBlobV1(roots.scope, prepared, transaction)
    const versions = await versionsTable.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.subjectKey === subject.stableKey).toArray()
    const version = Math.max(0, ...versions.map(row => row.version)) + 1
    const now = Date.now(); const stableKey = `${subject.stableKey}.v${version}`
    const row: MotionDramaAssetVersionV1 = stampNewRecord(roots.scope, 'motionDramaAssetVersions', { projectId: roots.scope.projectId, worldId: roots.scope.worldId, workId: roots.scope.workId, adaptationProjectId: roots.adaptation.id, subjectKey: subject.stableKey, stableKey, version, prompt: subject.basePrompt, negativePrompt: subject.negativePrompt, referenceNotes: input.note?.trim() || subject.referenceBrief, blobObjectId: blob.id, origin: 'author-upload', provider: null, model: null, rights: structuredClone(input.rights), contentHash: blob.contentHash, createdAt: now, updatedAt: now }, { owner: 'work' })
    const id = await versionsTable.add(row) as number
    await subjects.update(subject.id, { selectedVersionKey: stableKey, revision: subject.revision + 1, updatedAt: now })
    await motionTable(db.motionDramaPromptPacks, transaction).where('adaptationProjectId').equals(roots.adaptation.id).delete()
    await productions.update(roots.production.id, { revision: production.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return { ...row, id }
  })
}

type MotionDramaFrameRole = Extract<MotionDramaReferenceRoleV1, 'start-frame' | 'key-frame' | 'end-frame'>

export async function commitMotionDramaShotReferenceV1(input: MotionDramaNativeWriteV1 & { scope: WorkspaceScope; shotKey: string;
  role: MotionDramaFrameRole; data: ArrayBuffer; rights: MediaRightsV1; note?: string }): Promise<MotionDramaShotReferenceV1 & { id: number }> {
  assertMediaRightsV1(input.rights)
  if (input.rights.source !== 'author-upload') throw new MotionMessageErrorV1('msg_663252fc42')
  const roots = await requireMotionDramaRootsV1(input.scope, true)
  const prepared = await prepareMediaBlobV1(input.data)
  return db.transaction('rw', scopeTransactionTables(db.motionDramaShots, db.motionDramaShotReferences, db.mediaBlobObjects,
    db.motionDramaProductions, db.motionDramaPromptPacks, ...input.commitTables ?? []), async transaction => {
    const references = motionTable(db.motionDramaShotReferences, transaction)
    const productions = motionTable(db.motionDramaProductions, transaction)
    const shot = await motionTable(db.motionDramaShots, transaction).where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.stableKey === input.shotKey).first()
    const production = await productions.get(roots.production.id)
    if (!shot || !production || production.revision !== roots.production.revision) throw new MotionMessageErrorV1('msg_fdbe00ca19')
    await input.assertBeforeChange?.(transaction)
    const blob = await putPreparedMediaBlobV1(roots.scope, prepared, transaction)
    const current = await references.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.shotKey === shot.stableKey && row.role === input.role && row.selected).toArray()
    for (const row of current) if (row.id) await references.update(row.id, { selected: false, updatedAt: Date.now() })
    const now = Date.now(); const stableKey = `${shot.stableKey}.${input.role}.${nanoid(10)}`
    const row: MotionDramaShotReferenceV1 = stampNewRecord(roots.scope, 'motionDramaShotReferences', { projectId: roots.scope.projectId, worldId: roots.scope.worldId, workId: roots.scope.workId, adaptationProjectId: roots.adaptation.id, shotKey: shot.stableKey, stableKey, role: input.role, subjectKey: null, assetVersionId: null, blobObjectId: blob.id, timing: input.role === 'start-frame' ? '0s' : input.role === 'end-frame' ? `${shot.targetSeconds}s` : `${Math.max(1, Math.floor(shot.targetSeconds / 2))}s`, note: input.note?.trim() || '', rights: structuredClone(input.rights), selected: true, createdAt: now, updatedAt: now }, { owner: 'work' })
    const id = await references.add(row) as number
    await motionTable(db.motionDramaPromptPacks, transaction).where('adaptationProjectId').equals(roots.adaptation.id).filter(pack => pack.episodeNumber === shot.episodeNumber).delete()
    await productions.update(roots.production.id, { revision: production.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return { ...row, id }
  })
}

export function motionDramaSourceResetTablesV1() {
  return [db.motionDramaSeriesBibles, db.motionDramaEpisodes, db.motionDramaScriptScenes, db.motionDramaAssetSubjects,
    db.motionDramaAssetVersions, db.motionDramaAssetBindings, db.motionDramaShots, db.motionDramaShotReferences,
    db.motionDramaPromptPacks, db.motionDramaReviewIssues] as const
}

/** Explicit destructive draft reset after the author accepts a newer novel snapshot. Immutable releases remain untouched. */
export async function resyncMotionDramaSourceV1(input: MotionDramaNativeWriteV1 & { scope: WorkspaceScope; expectedAdaptationRevision: number;
  expectedProductionRevision: number; expectedSelectionHash?: string }): Promise<void> {
  const roots = await requireMotionDramaRootsV1(input.scope)
  if (roots.adaptation.revision !== input.expectedAdaptationRevision || roots.production.revision !== input.expectedProductionRevision) throw new MotionMessageErrorV1('msg_00d9eccdb8')
  const freshness = await inspectAdaptationFreshness(roots.adaptation.id)
  if (freshness.status !== 'changed') throw new MotionMessageErrorV1('msg_5cccfe11b1')
  const next = await resyncAdaptationSource({
    adaptationProjectId: roots.adaptation.id,
    expectedRevision: input.expectedAdaptationRevision,
    expectedSelectionHash: input.expectedSelectionHash,
    additionalTransactionTables: [db.motionDramaProductions, ...motionDramaSourceResetTablesV1(), ...input.commitTables ?? []],
    beforeSourceCommit: async ({ root }, transaction) => {
      const productions = motionTable(db.motionDramaProductions, transaction)
      const production = await productions.get(roots.production.id)
      if (!production || production.revision !== input.expectedProductionRevision || production.adaptationProjectId !== root.id) throw new MotionMessageErrorV1('msg_63bf7822c6')
      await input.assertBeforeChange?.(transaction)
      for (const table of motionDramaSourceResetTablesV1()) {
        await transaction.table(table.name).where('adaptationProjectId').equals(root.id!).delete()
      }
      await productions.update(roots.production.id, { phase: 'source', activeSeriesBibleVersion: null, revision: production.revision + 1, updatedAt: Date.now() })
    },
    assertCommitAuthority: (_next, transaction) => input.assertCommitAuthority?.(transaction) ?? Promise.resolve(),
  })
  if (next.activeSourceManifestVersion !== roots.adaptation.activeSourceManifestVersion + 1) throw new MotionMessageErrorV1('msg_3d2237fd8c')
}

/** Explicitly select an existing product-owned reference, retaining history/releases. */
export async function selectMotionMaterialReference(input: MotionDramaNativeWriteV1 & { scope: WorkspaceScope; subjectKey: string;
  versionKey: string | null; expectedRevision: number }): Promise<void> {
  const roots = await requireMotionDramaRootsV1(input.scope, true)
  await db.transaction('rw', scopeTransactionTables(db.motionDramaProductions, db.motionDramaAssetSubjects, db.motionDramaAssetVersions,
    db.motionDramaPromptPacks, ...input.commitTables ?? []), async transaction => {
    const productions = motionTable(db.motionDramaProductions, transaction)
    const subjects = motionTable(db.motionDramaAssetSubjects, transaction)
    const production = await productions.get(roots.production.id)
    const subject = await subjects.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.stableKey === input.subjectKey).first()
    if (!subject?.id || production?.revision !== input.expectedRevision) throw new MotionMessageErrorV1('msg_ee318284cf')
    if (input.versionKey) {
      const version = await motionTable(db.motionDramaAssetVersions, transaction).where('adaptationProjectId').equals(roots.adaptation.id)
        .filter(row => row.stableKey === input.versionKey && row.subjectKey === input.subjectKey).first()
      if (!version?.blobObjectId) throw new MotionMessageErrorV1('msg_164097d6e9')
    }
    await input.assertBeforeChange?.(transaction)
    const updatedAt = Date.now()
    await subjects.update(subject.id, { selectedVersionKey: input.versionKey, revision: subject.revision + 1, updatedAt })
    await motionTable(db.motionDramaPromptPacks, transaction).where('adaptationProjectId').equals(roots.adaptation.id).delete()
    await productions.update(roots.production.id, { revision: production.revision + 1, updatedAt })
    await input.assertCommitAuthority?.(transaction)
  })
}

export async function selectMotionFrameReference(input: MotionDramaNativeWriteV1 & { scope: WorkspaceScope; shotKey: string;
  role: MotionDramaFrameRole; referenceKey: string | null; expectedRevision: number }): Promise<void> {
  const roots = await requireMotionDramaRootsV1(input.scope, true)
  await db.transaction('rw', scopeTransactionTables(db.motionDramaProductions, db.motionDramaShots, db.motionDramaShotReferences,
    db.motionDramaPromptPacks, ...input.commitTables ?? []), async transaction => {
    const productions = motionTable(db.motionDramaProductions, transaction)
    const referencesTable = motionTable(db.motionDramaShotReferences, transaction)
    const production = await productions.get(roots.production.id)
    const shot = await motionTable(db.motionDramaShots, transaction).where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.stableKey === input.shotKey).first()
    if (!shot || production?.revision !== input.expectedRevision) throw new MotionMessageErrorV1('msg_adf86fae86')
    const references = await referencesTable.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.shotKey === input.shotKey && row.role === input.role).toArray()
    if (input.referenceKey && !references.some(row => row.stableKey === input.referenceKey && row.blobObjectId != null)) throw new MotionMessageErrorV1('msg_41a847537b')
    await input.assertBeforeChange?.(transaction)
    const updatedAt = Date.now()
    for (const row of references) await referencesTable.update(row.id!, { selected: row.stableKey === input.referenceKey, updatedAt })
    await motionTable(db.motionDramaPromptPacks, transaction).where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === shot.episodeNumber).delete()
    await productions.update(roots.production.id, { revision: production.revision + 1, updatedAt })
    await input.assertCommitAuthority?.(transaction)
  })
}

function motionMaterialRemovalTables() {
  return scopeTransactionTables(db.adaptationProjects, db.motionDramaProductions, db.motionDramaAssetSubjects, db.motionDramaAssetVersions,
    db.motionDramaAssetBindings, db.motionDramaShots, db.motionDramaScriptScenes, db.motionDramaShotReferences, db.motionDramaPromptPacks)
}

export async function inspectMotionMaterialRemovalV1(scope: WorkspaceScope, subjectKey: string, transaction?: Transaction) {
  const { adaptation, production } = await requireMotionDramaRootsV1(scope, false, transaction)
  const adaptationId = adaptation.id
  const [subject, versions, shots, scenes, bindings, frames] = await Promise.all([
    motionTable(db.motionDramaAssetSubjects, transaction).where('adaptationProjectId').equals(adaptationId).filter(row => row.stableKey === subjectKey).first(),
    motionTable(db.motionDramaAssetVersions, transaction).where('adaptationProjectId').equals(adaptationId).filter(row => row.subjectKey === subjectKey).toArray(),
    motionTable(db.motionDramaShots, transaction).where('adaptationProjectId').equals(adaptationId).toArray(),
    motionTable(db.motionDramaScriptScenes, transaction).where('adaptationProjectId').equals(adaptationId).toArray(),
    motionTable(db.motionDramaAssetBindings, transaction).where('adaptationProjectId').equals(adaptationId).toArray(),
    motionTable(db.motionDramaShotReferences, transaction).where('adaptationProjectId').equals(adaptationId).toArray(),
  ])
  const keys = new Set(versions.map(row => row.id))
  const referenced = shots.some(row => row.subjectKeys.includes(subjectKey) || row.soundPlan.some(cue => cue.subjectKey === subjectKey))
    || scenes.some(row => row.characterKeys.includes(subjectKey) || row.dialogue.some(line => line.speakerKey === subjectKey) || row.soundCues.some(cue => cue.subjectKey === subjectKey))
    || bindings.some(row => row.subjectKey === subjectKey)
    || frames.some(row => row.subjectKey === subjectKey || (row.assetVersionId != null && keys.has(row.assetVersionId)))
  return { subject, versions, referenced, production }
}

export async function removeMotionMaterialSubject(input: MotionDramaNativeWriteV1 & { scope: WorkspaceScope; subjectKey: string; expectedRevision: number }): Promise<void> {
  await requireMotionDramaRootsV1(input.scope, true)
  await db.transaction('rw', scopeTransactionTables(...motionMaterialRemovalTables(), ...input.commitTables ?? []), async transaction => {
    const { subject, versions, referenced, production } = await inspectMotionMaterialRemovalV1(input.scope, input.subjectKey, transaction)
    if (!subject?.id || production.revision !== input.expectedRevision) throw new SfProjectCopyError("/source_fe6355a7d27566a5dbb75822", '物料或制作内容已变化，请刷新')
    if (referenced) throw new SfProjectCopyError("/source_b38ca908a1840a135194992a", '该物料仍被剧本、分镜或参考绑定引用，请先处理引用后再删除')
    await input.assertBeforeChange?.(transaction)
    await motionTable(db.motionDramaAssetSubjects, transaction).delete(subject.id)
    await motionTable(db.motionDramaAssetVersions, transaction).bulkDelete(versions.flatMap(row => row.id == null ? [] : [row.id]))
    await motionTable(db.motionDramaPromptPacks, transaction).where('adaptationProjectId').equals(production.adaptationProjectId).delete()
    await motionTable(db.motionDramaProductions, transaction).update(production.id, { revision: production.revision + 1, updatedAt: Date.now() })
    await input.assertCommitAuthority?.(transaction)
  })
}
