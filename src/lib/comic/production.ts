import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { ComicMessageErrorV1, comicDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
import type { Transaction } from 'dexie'
import { markUnreferencedMediaBlobForDeletionV1, finalizePendingMediaBlobDeletionV1 } from '../media/blob-store'
import { db } from '../db/schema'
import { inspectAdaptationFreshness, startAdaptationProduction } from '../adaptation/source-manifest'
import type {
  AdaptationProject,
  ComicImageRequestCandidateV1,
  ComicPage,
  ComicPagePlanCandidateV1,
  ComicPagePlanV1,
  ComicPanel,
  ComicPanelPlanCandidateV1,
  ComicRepairRequestCandidateV1,
  ComicReviewIssueCandidateV1,
  ComicReviewIssueV1,
  ComicScriptBeatCandidateV1,
  ComicScriptBeatV1,
  ComicVisualBibleCandidateV1,
  ComicVisualSubject,
  Character,
  Geography,
  WorkCharacterBinding,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope, readOwnedRows, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { assertComicReadingOrderV1, assertComicVisualSubjectV1 } from './contracts'
import { canonicalStringify } from '../agent/run/hash'
import { comicVisualSubjectReviewSignatureV1, invalidateComicVisualReviewsInTransactionV1 } from './service'
import {
  assertComicCandidateBatchV1,
  assertComicImageRequestCandidateV1,
  assertComicPagePlanCandidateV1,
  assertComicPanelPlanCandidateV1,
  assertComicRepairRequestCandidateV1,
  assertComicReviewIssueCandidateV1,
  assertComicScriptBeatCandidateV1,
  assertComicVisualBibleCandidateV1,
} from './production-contracts'

export interface ComicProductionSnapshotV1 {
  scriptBeats: ComicScriptBeatV1[]
  pagePlans: ComicPagePlanV1[]
  reviewIssues: ComicReviewIssueV1[]
}

async function requireRoot(scopeInput: WorkspaceScope, expectedRevision?: number, editable = true, transaction?: Transaction): Promise<{ scope: WorkspaceScope; root: AdaptationProject & { id: number; medium: 'comic' } }> {
  const scope = await resolveScope({ scope: scopeInput }, transaction)
  const adaptations = transaction?.table<AdaptationProject, number>(db.adaptationProjects.name) ?? db.adaptationProjects
  const root = await adaptations.where('workId').equals(scope.workId).first()
  if (!root?.id || root.medium !== 'comic' || root.projectId !== scope.projectId || root.worldId !== scope.worldId) throw new ComicMessageErrorV1('msg_4681cc54a0')
  if (expectedRevision != null && root.revision !== expectedRevision) throw new ComicMessageErrorV1('msg_959db0aaab')
  if (editable && root.status === 'complete') throw new ComicMessageErrorV1('msg_bc18d447f0')
  return { scope, root: root as AdaptationProject & { id: number; medium: 'comic' } }
}

async function requireFresh(root: AdaptationProject & { id: number }): Promise<void> {
  if ((await inspectAdaptationFreshness(root.id)).status !== 'unchanged') throw new ComicMessageErrorV1('msg_dc6cd9037b')
}

function assertRootCas(current: AdaptationProject | undefined, expected: AdaptationProject & { id: number }): asserts current is AdaptationProject & { id: number; medium: 'comic' } {
  if (!current?.id || current.revision !== expected.revision || current.activeSourceManifestVersion !== expected.activeSourceManifestVersion || current.activeSourceManifestHash !== expected.activeSourceManifestHash) throw new ComicMessageErrorV1('msg_393b2918f0')
}

export async function listComicProductionV1(scopeInput: WorkspaceScope): Promise<ComicProductionSnapshotV1> {
  const { root } = await requireRoot(scopeInput, undefined, false)
  const key = [root.id, root.activeSourceManifestVersion] as [number, number]
  const [scriptBeats, pagePlans, reviewIssues] = await Promise.all([
    db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'),
    db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'),
    db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('createdAt'),
  ])
  return { scriptBeats, pagePlans, reviewIssues }
}

async function clearReplacedPanels(scope: WorkspaceScope, pages: ComicPage[], garbage: Set<number>): Promise<void> {
  if (pages.some(p => p.status === 'locked')) throw new ComicMessageErrorV1('msg_fb4c1fb9bc')
  const ids = pages.map(p => p.id!); if (!ids.length) return
  const panels = await db.comicPanels.where('pageId').anyOf(ids).toArray()
  if (panels.some(p => p.status === 'locked')) throw new ComicMessageErrorV1('msg_082618732f')
  const assets = panels.length ? await db.comicMediaAssets.where('panelId').anyOf(panels.map(p => p.id!)).toArray() : []
  const keys = new Set(assets.map(a => a.stableKey))
  const refs = await db.comicMediaAssets.where('workId').equals(scope.workId).filter(a => a.referenceAssetKeys.some(k => keys.has(k))).toArray()
  await db.comicMediaAssets.bulkPut(refs.map(a => ({...a, referenceAssetKeys:a.referenceAssetKeys.filter(k => !keys.has(k)),updatedAt:Date.now()})))
  for (const asset of assets) garbage.add(asset.blobObjectId)
  await db.comicMediaAssets.bulkDelete(assets.map(a => a.id!))
  await db.comicPanels.bulkDelete(panels.map(p => p.id!))
}
async function sweepReplacedBlobs(scope: WorkspaceScope, garbage: Set<number>): Promise<void> {
  for (const blobObjectId of garbage) {
    const pending = await markUnreferencedMediaBlobForDeletionV1({scope,blobObjectId})
    if (pending?.deleteReceiptHash) await finalizePendingMediaBlobDeletionV1({scope,blobObjectId,receiptHash:pending.deleteReceiptHash})
  }
}

export interface ComicFormalCommitV1 {
  commitTables?: Parameters<typeof scopeTransactionTables>
  assertCommitAuthority?: () => Promise<void>
}

interface ComicProductionCommitV1 extends Omit<ComicFormalCommitV1, 'assertCommitAuthority'> {
  /** Compare the author-approved state after the root CAS and before the native write. */
  assertBeforeChange?: (transaction: Transaction) => Promise<void>
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}

export async function adoptComicScriptBeatsV1(input: { scope: WorkspaceScope; expectedAdaptationRevision: number; sourceManifestVersion: number; candidates: ComicScriptBeatCandidateV1[]; allowReplaceDownstream?: boolean } & ComicProductionCommitV1): Promise<ComicScriptBeatV1[]> {
  assertComicCandidateBatchV1(input.candidates, assertComicScriptBeatCandidateV1, new ProjectCopyText('/source_994751dbb7bf6179d361602d', 'script beat'), 1_000)
  const { scope, root } = await requireRoot(input.scope, input.expectedAdaptationRevision); await requireFresh(root)
  if (root.briefSourceManifestVersion !== input.sourceManifestVersion || root.activeSourceManifestVersion !== input.sourceManifestVersion) throw new ComicMessageErrorV1('msg_5de4d6bd8a')
  const garbage = new Set<number>()
  const result = await db.transaction('rw', scopeTransactionTables(db.comicMediaAssets, db.adaptationProjects, db.adaptationSourceUnits, db.adaptationSourceFacts, db.adaptationDecisions, db.comicScriptBeats, db.comicPagePlans, db.comicPages, db.comicPanels, db.comicReviewIssues, ...input.commitTables ?? []), async transaction => {
    assertRootCas(await db.adaptationProjects.get(root.id), root)
    await input.assertBeforeChange?.(transaction)
    const key = [root.id, input.sourceManifestVersion] as [number, number]
    const [units, facts, decisions, plans, pages] = await Promise.all([
      db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
      db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
      db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
      db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
      db.comicPages.where('adaptationProjectId').equals(root.id).toArray(),
    ])
    if ((plans.length || pages.length) && !input.allowReplaceDownstream) throw new ComicMessageErrorV1('msg_10b547fa1e')
    const unitKeys = new Set(units.map(row => row.sourceUnitKey)); const factKeys = new Set(facts.filter(row => row.authorStatus === 'confirmed').map(row => row.stableKey)); const decisionKeys = new Set(decisions.filter(row => row.authorStatus === 'confirmed').map(row => row.stableKey))
    if (!factKeys.size || !decisionKeys.size) throw new ComicMessageErrorV1('msg_46406f7c5c')
    const now = Date.now(); const rows = input.candidates.map(candidate => {
      if (candidate.chapterNumber > root.targetSpec.chapterCount || candidate.sourceUnitKeys.some(key => !unitKeys.has(key)) || candidate.causalFactKeys.some(key => !factKeys.has(key)) || candidate.decisionKeys.some(key => !decisionKeys.has(key))) throw new ComicMessageErrorV1('msg_898e1c5e1b', { p0: String(candidate.stableKey) })
      return stampNewRecord(scope, 'comicScriptBeats', { ...structuredClone(candidate), projectId: scope.projectId, workId: scope.workId, adaptationProjectId: root.id, manifestVersion: input.sourceManifestVersion, authorStatus: 'confirmed' as const, revision: 1, createdAt: now, updatedAt: now }, { owner: 'work' }) as ComicScriptBeatV1
    })
    await clearReplacedPanels(scope, pages, garbage)
    await Promise.all([db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).delete(), db.comicPages.where('adaptationProjectId').equals(root.id).delete(), db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).delete(), db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals(key).delete()])
    await db.comicScriptBeats.bulkAdd(rows); await db.adaptationProjects.update(root.id, { plan: null, planSourceManifestVersion: null, status: 'planning', revision: root.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order')
  })
  await sweepReplacedBlobs(scope, garbage)
  return result
}

export async function adoptComicPagePlansV1(input: { locale?: LangCode; scope: WorkspaceScope; expectedAdaptationRevision: number; sourceManifestVersion: number; candidates: ComicPagePlanCandidateV1[]; allowReplaceDownstream?: boolean } & ComicProductionCommitV1): Promise<ComicPagePlanV1[]> {
  const locale = input.locale ?? 'zh-CN'
  assertComicCandidateBatchV1(input.candidates, assertComicPagePlanCandidateV1, new ProjectCopyText('/source_e5c794048ee4d3a5e7814768', 'page plan'), 5_000)
  const { scope, root } = await requireRoot(input.scope, input.expectedAdaptationRevision); await requireFresh(root)
  const expectedPages = root.targetSpec.chapterCount * root.targetSpec.targetPagesPerChapter
  if (input.candidates.length !== expectedPages) throw new ComicMessageErrorV1('msg_e5ed864593', { p0: String(expectedPages) })
  const garbage = new Set<number>()
  const result = await db.transaction('rw', scopeTransactionTables(db.comicMediaAssets, db.adaptationProjects, db.comicScriptBeats, db.comicPagePlans, db.comicPages, db.comicPanels, db.comicReviewIssues, ...input.commitTables ?? []), async transaction => {
    assertRootCas(await db.adaptationProjects.get(root.id), root)
    await input.assertBeforeChange?.(transaction)
    const key = [root.id, input.sourceManifestVersion] as [number, number]
    const [beats, pages] = await Promise.all([db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), db.comicPages.where('adaptationProjectId').equals(root.id).toArray()])
    if (!beats.length) throw new ComicMessageErrorV1('msg_e2d51675b5')
    if (pages.length && !input.allowReplaceDownstream) throw new ComicMessageErrorV1('msg_70a29e3cab')
    const beatKeys = new Set(beats.map(row => row.stableKey)); const pageNumbers = new Set<number>(); const now = Date.now()
    const rows = input.candidates.map((candidate, order) => {
      if (candidate.order !== order || candidate.pageNumber !== order + 1 || candidate.chapterNumber > root.targetSpec.chapterCount || candidate.beatKeys.some(key => !beatKeys.has(key)) || pageNumbers.has(candidate.pageNumber)) throw new ComicMessageErrorV1('msg_8fb795d6b8', { p0: String(candidate.stableKey) })
      pageNumbers.add(candidate.pageNumber)
      return stampNewRecord(scope, 'comicPagePlans', { ...structuredClone(candidate), projectId: scope.projectId, workId: scope.workId, adaptationProjectId: root.id, manifestVersion: input.sourceManifestVersion, authorStatus: 'confirmed' as const, revision: 1, createdAt: now, updatedAt: now }, { owner: 'work' }) as ComicPagePlanV1
    })
    await clearReplacedPanels(scope, pages, garbage)
    await Promise.all([db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).delete(), db.comicPages.where('adaptationProjectId').equals(root.id).delete(), db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).delete()])
    await db.comicPagePlans.bulkAdd(rows)
    const plan = { version: 1 as const, premise: root.brief?.coreTheme ?? comicDiagnosticTextV1(locale, 'msg_e3130b4c82'), sections: rows.map(row => ({ stableKey: row.stableKey, title: comicDiagnosticTextV1(locale, 'msg_548f02eaf5', { p0: row.pageNumber }), summary: row.goal, order: row.order, episodeNumber: row.chapterNumber, sourceUnitKeys: [...new Set(beats.filter(beat => row.beatKeys.includes(beat.stableKey)).flatMap(beat => beat.sourceUnitKeys))] })), globalAssumptions: root.plan?.globalAssumptions ?? [] }
    await db.adaptationProjects.update(root.id, { plan, planSourceManifestVersion: input.sourceManifestVersion, status: 'planning', revision: root.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order')
  })
  await sweepReplacedBlobs(scope, garbage)
  return result
}

/**
 * Author-invoked deterministic fallback for providers that cannot return a
 * complete nested panel batch. It only materializes confirmed beats/page plans
 * into an editable vertical storyboard; it does not claim AI authorship or
 * visual-release quality.
 */
export async function createComicPanelScaffoldFromConfirmedPlanV1(input: { locale?: LangCode; scope: WorkspaceScope; expectedAdaptationRevision: number; sourceManifestVersion: number } & ComicProductionCommitV1): Promise<Array<{ page: ComicPage; panels: ComicPanel[] }>> {
  const locale = input.locale ?? 'zh-CN'
  const { root } = await requireRoot(input.scope, input.expectedAdaptationRevision); await requireFresh(root)
  if (root.activeSourceManifestVersion !== input.sourceManifestVersion) throw new ComicMessageErrorV1('msg_d038922862')
  const key = [root.id, input.sourceManifestVersion] as [number, number]
  const [plans, beats, facts] = await Promise.all([
    db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'),
    db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
    db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.authorStatus === 'confirmed').toArray(),
  ])
  if (!plans.length || plans.length !== root.targetSpec.chapterCount * root.targetSpec.targetPagesPerChapter) throw new ComicMessageErrorV1('msg_64ded4d47b')
  const beatByKey = new Map(beats.map(row => [row.stableKey, row])); const factByKey = new Map(facts.map(row => [row.stableKey, row]))
  const candidates = plans.flatMap(plan => {
    const pageBeats = plan.beatKeys.map(beatKey => beatByKey.get(beatKey)).filter((row): row is ComicScriptBeatV1 => Boolean(row))
    if (!pageBeats.length) throw new ComicMessageErrorV1('msg_6234e8739f', { p0: String(plan.stableKey) })
    const panelKeys = Array.from({ length: plan.expectedPanelCount }, (_, index) => `${plan.stableKey}_panel_${index + 1}`)
    return panelKeys.map((stableKey, order): ComicPanelPlanCandidateV1 => {
      const beat = pageBeats[Math.min(order, pageBeats.length - 1)]
      const subjectKeys = [...new Set(beat.causalFactKeys.flatMap(factKey => factByKey.get(factKey)?.subjectKeys ?? []))]
      const height = 1 / plan.expectedPanelCount
      return {
        pagePlanKey: plan.stableKey, stableKey, order, nextPanelKey: panelKeys[order + 1] ?? null,
        frame: { x: 0, y: order * height, width: 1, height }, narrativeFunction: beat.narrativeFunction, moment: beat.visualAction,
        shot: { size: order === 0 ? 'wide' : order === plan.expectedPanelCount - 1 ? 'close-up' : 'medium', angle: 'eye-level', movement: 'static', composition: comicDiagnosticTextV1(locale, 'msg_5a785bae5e', { p0: order + 1, p1: root.targetSpec.readingDirection.toUpperCase() }) },
        subjectStates: subjectKeys.map(subjectKey => ({ subjectKey, costume: '', condition: '', props: [], position: '' })),
        protectedAreas: [], continuityRefs: subjectKeys.map(subjectKey => ({ subjectKey, note: comicDiagnosticTextV1(locale, 'msg_8dee18f602') })), lettering: [], sourceUnitKeys: [...beat.sourceUnitKeys],
      }
    })
  })
  return adoptComicPanelPlansV1({ locale: input.locale, ...input, expectedAdaptationRevision: root.revision, candidates })
}

export async function adoptComicPanelPlansV1(input: { locale?: LangCode; scope: WorkspaceScope; expectedAdaptationRevision: number; sourceManifestVersion: number; candidates: ComicPanelPlanCandidateV1[]; allowReplaceExisting?: boolean } & ComicProductionCommitV1): Promise<Array<{ page: ComicPage; panels: ComicPanel[] }>> {
  assertComicCandidateBatchV1(input.candidates, assertComicPanelPlanCandidateV1, new ProjectCopyText('/source_bcea1e5755492feb426cc50b', 'panel plan'), 20_000)
  const locale = input.locale
  if (locale) await prepareProjectCopyLocale(locale)
  const negativePrompt = formatProjectCopyText(locale, '/source_c677d848a752731c8ea0da73', 'no text, no letters, no speech balloons, no captions, no watermark')
  const { scope, root } = await requireRoot(input.scope, input.expectedAdaptationRevision); await requireFresh(root)
  const garbage = new Set<number>()
  const result = await db.transaction('rw', scopeTransactionTables(db.comicMediaAssets, db.adaptationProjects, db.adaptationSourceUnits, db.comicPagePlans, db.comicPages, db.comicPanels, db.comicReviewIssues, ...input.commitTables ?? []), async transaction => {
    assertRootCas(await db.adaptationProjects.get(root.id), root)
    await input.assertBeforeChange?.(transaction)
    const key = [root.id, input.sourceManifestVersion] as [number, number]
    const [units, plans, existingPages] = await Promise.all([db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('order'), db.comicPages.where('adaptationProjectId').equals(root.id).toArray()])
    if (!plans.length || plans.length !== root.targetSpec.chapterCount * root.targetSpec.targetPagesPerChapter) throw new ComicMessageErrorV1('msg_64ded4d47b')
    if (existingPages.length && !input.allowReplaceExisting) throw new ComicMessageErrorV1('msg_a11d07fc9f')
    const planByKey = new Map(plans.map(row => [row.stableKey, row])); const unitByKey = new Map(units.flatMap(unit => unit.id == null ? [] : [[unit.sourceUnitKey, unit.id] as const]))
    const grouped = new Map<string, ComicPanelPlanCandidateV1[]>(); for (const item of input.candidates) grouped.set(item.pagePlanKey, [...(grouped.get(item.pagePlanKey) ?? []), item])
    if (grouped.size !== plans.length || [...grouped.keys()].some(value => !planByKey.has(value))) throw new ComicMessageErrorV1('msg_43dd250d4c')
    const now = Date.now(); await clearReplacedPanels(scope, existingPages, garbage)
    await Promise.all([db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).delete(), db.comicPages.where('adaptationProjectId').equals(root.id).delete()])
    const saved: Array<{ page: ComicPage; panels: ComicPanel[] }> = []
    for (const plan of plans) {
      const candidates = [...(grouped.get(plan.stableKey) ?? [])].sort((a, b) => a.order - b.order)
      if (candidates.length !== plan.expectedPanelCount || candidates.some((row, index) => row.order !== index || (row.nextPanelKey ?? null) !== (candidates[index + 1]?.stableKey ?? null))) throw new ComicMessageErrorV1('msg_e3dadea9fb', { p0: String(plan.stableKey) })
      const page: ComicPage = stampNewRecord(scope, 'comicPages', { projectId: scope.projectId, workId: scope.workId, adaptationProjectId: root.id, stableKey: `page_${plan.pageNumber}`, pagePlanKey: plan.stableKey, chapterNumber: plan.chapterNumber, order: plan.order, allowPanelOverlap: false, summary: plan.goal, status: 'storyboarded', revision: 1, createdAt: now, updatedAt: now }, { owner: 'work' })
      const pageId = await db.comicPages.add(page) as number; const savedPage = { ...page, id: pageId }
      const panels = candidates.map(candidate => {
        const sourceUnitIds = candidate.sourceUnitKeys.map(sourceKey => { const id = unitByKey.get(sourceKey); if (!id) throw new ComicMessageErrorV1('msg_cfdcfd9b1d', { p0: String(candidate.stableKey) }); return id })
        return stampNewRecord(scope, 'comicPanels', { projectId: scope.projectId, workId: scope.workId, pageId, stableKey: candidate.stableKey, order: candidate.order, nextPanelKey: candidate.nextPanelKey, frame: structuredClone(candidate.frame), sourceUnitIds, sourceReviewManifestVersion: input.sourceManifestVersion, shot: structuredClone(candidate.shot), narrativeFunction: candidate.narrativeFunction, moment: candidate.moment, action: candidate.moment, visualPrompt: '', negativePrompt, continuityRefs: structuredClone(candidate.continuityRefs), subjectStates: structuredClone(candidate.subjectStates), protectedAreas: structuredClone(candidate.protectedAreas), lettering: structuredClone(candidate.lettering), selectedMediaAssetKey: null, imageTransform: { fit: 'cover', scale: 1, offsetX: 0, offsetY: 0, rotation: 0 }, status: 'draft', narrativeReviewRevision: null, visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null, revision: 1, createdAt: now, updatedAt: now }, { owner: 'work' }) as ComicPanel
      })
      assertComicReadingOrderV1(savedPage, panels, root.targetSpec.readingDirection); const ids = await db.comicPanels.bulkAdd(panels, { allKeys: true }) as number[]
      saved.push({ page: savedPage, panels: panels.map((panel, index) => ({ ...panel, id: ids[index] })) })
    }
    await db.adaptationProjects.update(root.id, { revision: root.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return saved
  })
  await sweepReplacedBlobs(scope, garbage)
  return result
}

export async function adoptComicVisualBibleV1(input: { scope: WorkspaceScope; expectedAdaptationRevision: number; sourceManifestVersion: number; candidate: ComicVisualBibleCandidateV1; allowReplaceExisting?: boolean } & ComicProductionCommitV1): Promise<void> {
  input = { ...input, scope: { ...input.scope }, candidate: structuredClone(input.candidate) }
  assertComicVisualBibleCandidateV1(input.candidate)
  const { scope, root } = await requireRoot(input.scope, input.expectedAdaptationRevision); await requireFresh(root)
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.adaptationSourceUnits, db.comicVisualSubjects, db.comicPages, db.comicPanels, db.comicMediaAssets, db.workCharacterBindings, db.characters, db.geographies, ...input.commitTables ?? []), async transaction => {
    assertRootCas(await db.adaptationProjects.get(root.id), root)
    await input.assertBeforeChange?.(transaction)
    const key = [root.id, input.sourceManifestVersion] as [number, number]
    const [units, existing, workBindings, characters] = await Promise.all([
      db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
      db.comicVisualSubjects.where('adaptationProjectId').equals(root.id).toArray(),
      readOwnedRows<WorkCharacterBinding>(scope, 'workCharacterBindings', { owner: 'work' }),
      readOwnedRows<Character>(scope, 'characters', { owner: 'world' }),
    ])
    const characterIds = new Set(characters.flatMap(character => character.id == null ? [] : [character.id]))
    const bindings = workBindings.filter(binding => characterIds.has(binding.characterId))
    const locationRefKeys = new Set<string>(existing.some(subject => subject.locationRefKey)
      ? (await readOwnedRows<Geography>(scope, 'geographies', { owner: 'world' })).flatMap(geography => {
        let locations: unknown
        try { locations = JSON.parse(geography.locations) }
        catch { throw new ComicMessageErrorV1('msg_a6c052c9f3') }
        if (!Array.isArray(locations)) throw new ComicMessageErrorV1('msg_18228e7546')
        return locations.flatMap((location: unknown) => location && typeof location === 'object'
          && 'id' in location && typeof location.id === 'string' ? [location.id] : [])
      }) : [])
    const owned = await Promise.all([
      ...units.map(row => assertRecordInScope(scope, 'adaptationSourceUnits', row, { owner: 'work' })),
      ...existing.map(row => assertRecordInScope(scope, 'comicVisualSubjects', row, { owner: 'work' })),
    ])
    if (owned.some(value => !value)) throw new ComicMessageErrorV1('msg_966fc463f2')
    // Validate retained references before a candidate can change the kind or
    // clear an invalid reference. Unbound professional subjects stay allowed.
    for (const previous of existing) {
      if (previous.characterId != null && !bindings.some(binding => binding.characterId === previous.characterId)) throw new ComicMessageErrorV1('msg_15f05c6760')
      if (previous.locationRefKey && !locationRefKeys.has(previous.locationRefKey)) throw new ComicMessageErrorV1('msg_df7944a75c')
    }
    if (existing.length && !input.allowReplaceExisting) throw new ComicMessageErrorV1('msg_573e94daad')
    const existingAssets = await db.comicMediaAssets.where('adaptationProjectId').equals(root.id).toArray()
    if ((await Promise.all(existingAssets.map(asset => assertRecordInScope(scope, 'comicMediaAssets', asset, { owner: 'work' })))).some(value => !value)) throw new ComicMessageErrorV1('msg_6282b227b3')
    for (const previous of existing) {
      if (previous.selectedMediaAssetKey && !existingAssets.some(asset => asset.stableKey === previous.selectedMediaAssetKey && asset.subjectKey === previous.stableKey)) throw new ComicMessageErrorV1('msg_f3897cc659')
    }
    const nextKeys = new Set(input.candidate.subjects.map(s => s.stableKey))
    if (existingAssets.some(a => a.subjectKey && !nextKeys.has(a.subjectKey))) throw new ComicMessageErrorV1('msg_8743bdff60')
    if (existing.some(s => s.status === 'locked')) throw new ComicMessageErrorV1('msg_b8eb6188a2')
    const unitByKey = new Map(units.flatMap(unit => unit.id == null ? [] : [[unit.sourceUnitKey, unit.id] as const])); const now = Date.now()
    const subjects: ComicVisualSubject[] = input.candidate.subjects.map(candidate => {
      const row = stampNewRecord(scope, 'comicVisualSubjects', { projectId: scope.projectId, workId: scope.workId, adaptationProjectId: root.id, stableKey: candidate.stableKey, kind: candidate.kind, characterId: null, locationRefKey: null, label: candidate.label, design: structuredClone(candidate.design), sourceUnitIds: candidate.sourceUnitKeys.map(key => { const id = unitByKey.get(key); if (!id) throw new ComicMessageErrorV1('msg_085256c789', { p0: String(candidate.stableKey) }); return id }), sourceReviewManifestVersion: input.sourceManifestVersion, selectedMediaAssetKey: null, status: 'reviewed', revision: 1, createdAt: now, updatedAt: now }, { owner: 'work' }) as ComicVisualSubject
      const previous = existing.find(s => s.stableKey === row.stableKey)
      if(previous && previous.kind !== row.kind && existingAssets.some(a=>a.subjectKey===row.stableKey)) throw new ComicMessageErrorV1('msg_2ed575105d')
      if (previous) Object.assign(row, {id:previous.id, characterId:row.kind==='character'?previous.characterId:null,locationRefKey:row.kind==='location'?previous.locationRefKey:null, selectedMediaAssetKey:previous.selectedMediaAssetKey, revision:previous.revision+1, createdAt:previous.createdAt})
      assertComicVisualSubjectV1({ subject: row, adaptation: root, sourceUnitIds: new Set(unitByKey.values()), bindings, locationRefKeys,
        allowMissingExternalRef: row.kind === 'character' ? row.characterId == null : row.kind === 'location' ? !row.locationRefKey : false }); return row
    })
    const panelRefs = await db.comicPanels.where('workId').equals(scope.workId).toArray(); const subjectKeys = new Set(subjects.map(row => row.stableKey))
    if (panelRefs.some(panel => [...(panel.continuityRefs ?? []), ...(panel.subjectStates ?? [])].some(ref => !subjectKeys.has(ref.subjectKey)))) throw new ComicMessageErrorV1('msg_b8fca52394')
    const changedSubjectKeys = new Set(subjects.filter(subject => {
      const previous = existing.find(row => row.stableKey === subject.stableKey)
      return !previous || comicVisualSubjectReviewSignatureV1(previous) !== comicVisualSubjectReviewSignatureV1(subject)
    }).map(subject => subject.stableKey))
    await invalidateComicVisualReviewsInTransactionV1({ scope, adaptationProjectId: root.id, changedSubjectKeys,
      allPanels: canonicalStringify(root.visualBible) !== canonicalStringify(input.candidate.global)
        || root.visualBibleSourceManifestVersion !== input.sourceManifestVersion })
    await db.comicVisualSubjects.where('adaptationProjectId').equals(root.id).delete(); await db.comicVisualSubjects.bulkAdd(subjects)
    await db.adaptationProjects.update(root.id, { visualBible: structuredClone(input.candidate.global), visualBibleSourceManifestVersion: input.sourceManifestVersion, revision: root.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
  })
}

export async function requireComicProductionStartV1(input: { scope: WorkspaceScope; expectedAdaptationRevision: number }) {
  const { root } = await requireRoot(input.scope, input.expectedAdaptationRevision); const key = [root.id, root.activeSourceManifestVersion] as [number, number]
  const [plans, pages, subjects] = await Promise.all([db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), db.comicPages.where('adaptationProjectId').equals(root.id).toArray(), db.comicVisualSubjects.where('adaptationProjectId').equals(root.id).toArray()])
  if (!plans.length || plans.length !== pages.length || !subjects.length || root.visualBibleSourceManifestVersion !== root.activeSourceManifestVersion) throw new ComicMessageErrorV1('msg_06fc13ff40')
  return { root, targetPageKeys: pages.map(page => page.stableKey) }
}

export async function startComicProductionV1(input: { scope: WorkspaceScope; expectedAdaptationRevision: number;
  recordStart?: (next: AdaptationProject) => Promise<void> }): Promise<AdaptationProject> {
  const { root } = await requireComicProductionStartV1(input)
  return startAdaptationProduction({ adaptationProjectId: root.id, expectedRevision: root.revision, recordStart: input.recordStart })
}

async function applyImageRequest(scopeInput: WorkspaceScope, expectedAdaptationRevision: number, candidate: ComicImageRequestCandidateV1, commit: ComicFormalCommitV1 & { locale?: LangCode }): Promise<ComicPanel> {
  assertComicImageRequestCandidateV1(candidate); const { scope, root } = await requireRoot(scopeInput, expectedAdaptationRevision); await requireFresh(root)
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.comicPanels, db.comicVisualSubjects, ...commit.commitTables ?? []), async () => {
    assertRootCas(await db.adaptationProjects.get(root.id), root)
    const panel = await db.comicPanels.where('[workId+stableKey]').equals([scope.workId, candidate.panelKey]).first()
    if (!panel || panel.revision !== candidate.expectedPanelRevision || panel.status === 'locked') throw new ComicMessageErrorV1('msg_bbf22b77df')
    const expectedFrames = (panel.protectedAreas ?? []).map(row => [row.x, row.y, row.width, row.height]); const actualFrames = candidate.protectedAreas.map(row => [row.x, row.y, row.width, row.height])
    if (JSON.stringify(actualFrames) !== JSON.stringify(expectedFrames)) throw new ComicMessageErrorV1('msg_7f7f2c4105')
    const subjects = await db.comicVisualSubjects.where('adaptationProjectId').equals(root.id).toArray(); const subjectKeys = new Set(subjects.map(row => row.stableKey))
    if (candidate.referenceSubjectKeys.some(key => !subjectKeys.has(key))) throw new ComicMessageErrorV1('msg_ba85ec3fd5')
    const refs = candidate.referenceSubjectKeys.map(subjectKey => ({ subjectKey, note: comicDiagnosticTextV1(commit.locale ?? 'zh-CN', 'msg_ad7a8a95d2') }))
    const nextRevision = panel.revision + 1
    const next: ComicPanel = { ...panel, visualPrompt: candidate.visualPrompt.trim(), negativePrompt: candidate.negativePrompt.trim(), continuityRefs: refs, protectedAreas: structuredClone(candidate.protectedAreas), narrativeReviewRevision: panel.narrativeReviewRevision === panel.revision ? nextRevision : panel.narrativeReviewRevision, visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null, status: 'draft', revision: nextRevision, updatedAt: Date.now() }
    await db.comicPanels.put(next)
    await commit.assertCommitAuthority?.()
    return next
  })
}

export async function adoptComicImageRequestV1(input: { locale?: LangCode; scope: WorkspaceScope; expectedAdaptationRevision: number; candidate: ComicImageRequestCandidateV1 } & ComicFormalCommitV1): Promise<ComicPanel> {
  return applyImageRequest(input.scope, input.expectedAdaptationRevision, input.candidate, input)
}

export async function adoptComicRepairRequestV1(input: { locale?: LangCode; scope: WorkspaceScope; expectedAdaptationRevision: number; candidate: ComicRepairRequestCandidateV1 } & ComicFormalCommitV1): Promise<ComicPanel> {
  assertComicRepairRequestCandidateV1(input.candidate)
  const { root } = await requireRoot(input.scope, input.expectedAdaptationRevision); const issues = await db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals([root.id, root.activeSourceManifestVersion]).toArray()
  if (input.candidate.issueKeys.some(key => !issues.some(issue => issue.stableKey === key && issue.status === 'open' && issue.panelKey === input.candidate.panelKey))) throw new SfProjectCopyError("/source_a15f0249263965f5136e7c78", '[comic-production] 修复请求包含不存在、非开放或跨格问题')
  if (input.candidate.repairMode !== 'full-regenerate') throw new SfProjectCopyError("/source_6f86607b5c9edafd7fb9958b", '[comic-production] 当前图片 provider 未登记 image edit/inpainting；只能显式降级为 full-regenerate')
  const { panelKey, expectedPanelRevision, visualPrompt, negativePrompt, referenceSubjectKeys, protectedAreas } = input.candidate
  return applyImageRequest(input.scope, input.expectedAdaptationRevision,
    { panelKey, expectedPanelRevision, visualPrompt, negativePrompt, referenceSubjectKeys, protectedAreas }, input)
}

export async function adoptComicReviewIssuesV1(input: { scope: WorkspaceScope; expectedAdaptationRevision: number; sourceManifestVersion: number; reviewKind: 'page' | 'visual'; targetPageKeys: string[]; expectedPanelRevisions: Record<string, number>; candidates: ComicReviewIssueCandidateV1[]; visualInspectionConfirmed?: boolean } & ComicProductionCommitV1): Promise<ComicReviewIssueV1[]> {
  assertComicCandidateBatchV1(input.candidates, assertComicReviewIssueCandidateV1, new ProjectCopyText('/source_b4fdee9afa537defb92d5c37', 'review issue'), 2_000, true)
  const { scope, root } = await requireRoot(input.scope, input.expectedAdaptationRevision); await requireFresh(root)
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.comicPages, db.comicPanels, db.comicVisualSubjects, db.comicMediaAssets, db.comicReviewIssues, ...input.commitTables ?? []), async transaction => {
    assertRootCas(await db.adaptationProjects.get(root.id), root); const key = [root.id, input.sourceManifestVersion] as [number, number]
    await input.assertBeforeChange?.(transaction)
    const [pages, subjects, assets] = await Promise.all([db.comicPages.where('adaptationProjectId').equals(root.id).toArray(), db.comicVisualSubjects.where('adaptationProjectId').equals(root.id).toArray(), db.comicMediaAssets.where('adaptationProjectId').equals(root.id).toArray()])
    const targetPages = pages.filter(page => input.targetPageKeys.includes(page.stableKey)); if (targetPages.length !== new Set(input.targetPageKeys).size) throw new ComicMessageErrorV1('msg_0ebcbd737d')
    const targetIds = targetPages.map(page => page.id!); const panels = targetIds.length ? await db.comicPanels.where('pageId').anyOf(targetIds).toArray() : []
    if (panels.some(panel => input.expectedPanelRevisions[panel.stableKey] !== panel.revision)) throw new ComicMessageErrorV1('msg_2e11ee8e9f')
    if (input.reviewKind === 'visual' && (!input.visualInspectionConfirmed || panels.some(panel => !panel.selectedMediaAssetKey))) throw new ComicMessageErrorV1('msg_195100d4aa')
    const pageKeys = new Set(targetPages.map(row => row.stableKey)); const panelByKey = new Map(panels.map(row => [row.stableKey, row])); const subjectKeys = new Set(subjects.map(row => row.stableKey)); const assetKeys = new Set(assets.map(row => row.stableKey))
    const now = Date.now(); const rows = input.candidates.map(candidate => {
      const panel = candidate.panelKey ? panelByKey.get(candidate.panelKey) : null
      if (!pageKeys.has(candidate.pageKey)) throw new ComicMessageErrorV1('msg_75cc0dfd94', { p0: String(candidate.stableKey), p1: String(candidate.pageKey), p2: String([...pageKeys].join('、')) })
      if (candidate.panelKey && !panel) throw new ComicMessageErrorV1('msg_fac8b9d0b3', { p0: String(candidate.stableKey), p1: String(candidate.panelKey), p2: String([...panelByKey.keys()].join('、')) })
      if (candidate.subjectKey && !subjectKeys.has(candidate.subjectKey)) throw new ComicMessageErrorV1('msg_1c69dbde0f', { p0: String(candidate.stableKey), p1: String(candidate.subjectKey) })
      if (candidate.assetKey && !assetKeys.has(candidate.assetKey)) throw new ComicMessageErrorV1('msg_2067409ded', { p0: String(candidate.stableKey), p1: String(candidate.assetKey) })
      if (input.reviewKind === 'page' && !['narrative', 'reading-order', 'lettering'].includes(candidate.category)) throw new ComicMessageErrorV1('msg_b5dfae28ce')
      if (input.reviewKind === 'visual' && !['continuity', 'rights', 'media-integrity'].includes(candidate.category)) throw new ComicMessageErrorV1('msg_c5a3dd001a')
      return stampNewRecord(scope, 'comicReviewIssues', { ...structuredClone(candidate), projectId: scope.projectId, workId: scope.workId, adaptationProjectId: root.id, manifestVersion: input.sourceManifestVersion, reviewedPanelRevision: panel?.revision ?? null, status: 'open' as const, createdAt: now, updatedAt: now }, { owner: 'work' }) as ComicReviewIssueV1
    })
    const categories = input.reviewKind === 'page' ? ['narrative', 'reading-order', 'lettering'] : ['continuity', 'rights', 'media-integrity']
    await db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).filter(issue => categories.includes(issue.category) && pageKeys.has(issue.pageKey)).delete()
    if (rows.length) await db.comicReviewIssues.bulkAdd(rows)
    await db.comicPanels.bulkPut(panels.map(panel => ({ ...panel, [input.reviewKind === 'page' ? 'narrativeReviewRevision' : 'visualReviewRevision']: panel.revision, ...(input.reviewKind === 'visual' ? { visualReviewBasis: 'author-visual' as const, visualReviewedAt: now } : {}), status: input.reviewKind === 'page' ? 'reviewed' as const : panel.status, updatedAt: now })))
    if (input.reviewKind === 'page') await db.comicPages.bulkPut(targetPages.map(page => ({ ...page, status: 'reviewed' as const, revision: page.revision + 1, updatedAt: now })))
    await db.adaptationProjects.update(root.id, { status: 'review', revision: root.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).toArray()
  })
}

export async function updateComicReviewIssueStatusV1(input: { scope: WorkspaceScope; issueId: number; status: 'resolved' | 'dismissed' }, ownerTransaction?: Transaction): Promise<ComicReviewIssueV1> {
  const update = async (transaction: Transaction) => {
    const { scope, root } = await requireRoot(input.scope, undefined, true, transaction)
    const issues = transaction.table<ComicReviewIssueV1, number>(db.comicReviewIssues.name)
    const issue = await issues.get(input.issueId)
    if (!issue || issue.projectId !== scope.projectId || issue.workId !== scope.workId || issue.adaptationProjectId !== root.id || issue.status !== 'open') {
      throw new ComicMessageErrorV1('msg_899497048c')
    }
    const next = { ...issue, status: input.status, updatedAt: Date.now() }
    await issues.put(next)
    return next
  }
  if (ownerTransaction) return update(ownerTransaction)
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.comicReviewIssues), update)
}
