import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Table, type Transaction } from 'dexie'
import { z } from 'zod'
import { useBackupStore } from '../../stores/backup'
import {
  ADAPTATION_CAUSAL_EDGE_KEYS_V1, ADAPTATION_DECISION_KEYS_V1, ADAPTATION_SOURCE_FACT_KEYS_V1,
  adoptAdaptationCausalEdgesV1, adoptAdaptationDecisionsV1, adoptAdaptationSourceFactsV1, listAdaptationAnalysisV1,
  type AdaptationCausalEdgeCandidateV1, type AdaptationDecisionCandidateV1, type AdaptationSourceFactCandidateV1,
} from '../adaptation/analysis'
import { assertComicTargetSpecV1, assertScreenplayTargetSpecV1 } from '../adaptation/contracts'
import {
  adaptationBriefTransactionTablesV1, confirmAuthoredAdaptationBriefV1, inspectAdaptationFreshness, updateScreenplayTargetSpecV1,
} from '../adaptation/source-manifest'
import { readAgentEvents } from '../agent/conversation-channel'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { readComicAuthorDraft, updateComicTargetSpecV1 } from '../comic/authoring'
import { parseComicProfessionalPayloadV1 } from '../comic/durable-production'
import { adoptComicPagePlansV1, adoptComicScriptBeatsV1, adoptComicVisualBibleV1, listComicProductionV1 } from '../comic/production'
import { COMIC_PAGE_PLAN_KEYS_V1, COMIC_SCRIPT_BEAT_KEYS_V1 } from '../comic/production-contracts'
import { listComicPages, listComicVisualSubjects } from '../comic/service'
import { readScreenplayAuthorDraft, screenplaySceneDraftKeyV1 } from '../screenplay/author-drafts'
import { parseScreenplayProfessionalPayloadV1 } from '../screenplay/durable-production'
import { adoptScreenplayBeatsV1, adoptScreenplaySceneCardsV1, listScreenplayProductionV1 } from '../screenplay/production'
import { SCREENPLAY_BEAT_CANDIDATE_KEYS_V1, SCREENPLAY_SCENE_CARD_CANDIDATE_KEYS_V1 } from '../screenplay/production-contracts'
import { listScreenplayScenes } from '../screenplay/service'
import { db } from '../db/schema'
import type {
  AdaptationBriefV1, AdaptationPlanningStageV1, AdaptationProject, AgentConversation, ComicPagePlanCandidateV1, ComicScriptBeatCandidateV1,
  ComicTargetSpecV1, ComicVisualBibleCandidateV1, ScreenplayBeatCandidateV1, ScreenplaySceneCardCandidateV1, ScreenplayTargetSpecV1,
} from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type ReadInput = McpToolArguments['storyforge_adaptation_planning_read']
type SaveInput = McpToolArguments['storyforge_adaptation_planning_save']
type Stage = AdaptationPlanningStageV1
type Medium = 'screenplay' | 'comic'
type OwnedRow = { id?: number; projectId: number; workId: number }
type Root = Awaited<ReturnType<typeof readMcpAdaptationRoot>> & { medium: Medium }

const draftKeys: Record<Medium, Partial<Record<Stage, string>>> = {
  screenplay: { 'source-analysis': 'facts', 'causal-graph': 'edges', 'adaptation-brief': 'brief', 'decision-pass': 'decisions',
    'beat-sheet': 'beats', 'scene-card': 'cards', 'target-settings': 'settings' },
  comic: { 'source-analysis': 'facts', 'causal-graph': 'causal', 'adaptation-brief': 'brief', 'decision-pass': 'decisions',
    'script-adaptation': 'script', 'page-rhythm': 'rhythm', 'visual-bible': 'visual', 'target-settings': 'target' },
}

const titlePage = z.strictObject({ creditLine: z.string(), authorDisplayName: z.string(), contactText: z.string(),
  copyrightNotice: z.string(), draftLabel: z.string() })
const screenplayTargetSpec = z.strictObject({ format: z.enum(['film', 'series', 'short-drama']), language: z.literal('zh-CN'),
  episodeCount: z.number().nullable(), targetMinutesPerEpisode: z.number(), rating: z.string().max(1_000),
  dialogueDensity: z.enum(['low', 'balanced', 'high']), productionScale: z.enum(['contained', 'standard', 'large']),
  preserveVoiceOver: z.boolean(), titlePage, exportDefaults: z.array(z.enum(['fountain', 'fdx', 'pdf'])) })
const comicTargetSpec = z.strictObject({ format: z.literal('page-comic'), audience: z.string(), readingDirection: z.enum(['ltr', 'rtl']),
  chapterCount: z.number(), targetPagesPerChapter: z.number(),
  pageSize: z.strictObject({ width: z.number(), height: z.number(), unit: z.enum(['px', 'mm']), bleed: z.number() }),
  colorMode: z.enum(['color', 'grayscale', 'monochrome']), artStyleBrief: z.string(), renderCandidatesPerPanel: z.literal([2, 3, 4]),
  imageCapabilityRequirement: z.strictObject({ referenceImage: z.boolean(), deterministicSeed: z.boolean(), inpainting: z.boolean(),
    commercialUseRequired: z.boolean(), minimumWidth: z.number().nonnegative(), minimumHeight: z.number().nonnegative() }) })

function draftKey(medium: Medium, nativeTab: string, revision: number) {
  return medium === 'comic' && nativeTab === 'target' ? `target:r${revision}` : `planning:${nativeTab}:r${revision}`
}

function ensureOwner(owner: Owner, rows: readonly OwnedRow[]) {
  if (rows.some(row => row.id == null || row.projectId !== owner.scope.projectId || row.workId !== owner.scope.workId)) throw mcpUnavailable()
}

function collection<T extends OwnedRow>(records: T[], keys: readonly (keyof T)[]) {
  return { value: records.map(row => Object.fromEntries(keys.map(key => [key, row[key]]))), records }
}

function snapshotTables(medium: Medium) {
  return scopeTransactionTables(...adaptationBriefTransactionTablesV1(), db.agentConversations, db.agentEvents, db.snapshots,
    db.adaptationSourceFacts, db.adaptationCausalEdges, db.adaptationDecisions,
    ...(medium === 'screenplay' ? [db.screenplayBeats, db.screenplaySceneCards, db.screenplayReviewIssues, db.screenplayScenes]
      : [db.comicScriptBeats, db.comicPagePlans, db.comicReviewIssues, db.comicPages, db.comicPanels, db.comicVisualSubjects,
          db.comicMediaAssets, db.workCharacterBindings, db.characters, db.geographies]))
}

async function readSelectedState(owner: Owner, root: Root, stage: Stage, transaction?: Transaction) {
  const table = <T>(store: Table<T, number>) => transaction ? transaction.table<T, number>(store.name) : store
  const lineage = [root.id, root.activeSourceManifestVersion] as [number, number]
  const selected = <T>(store: Table<T, number>, order: keyof T & string) =>
    table(store).where('[adaptationProjectId+manifestVersion]').equals(lineage).sortBy(order)
  if (stage === 'target-settings') return { value: root.targetSpec, records: [] }
  if (stage === 'adaptation-brief') return { value: root.brief, records: [] }
  if (stage === 'source-analysis') return collection(await selected(db.adaptationSourceFacts, 'stableKey'), ADAPTATION_SOURCE_FACT_KEYS_V1)
  if (stage === 'causal-graph') return collection(await selected(db.adaptationCausalEdges, 'stableKey'), ADAPTATION_CAUSAL_EDGE_KEYS_V1)
  if (stage === 'decision-pass') return collection(await selected(db.adaptationDecisions, 'stableKey'), ADAPTATION_DECISION_KEYS_V1)
  if (stage === 'beat-sheet') return collection(await selected(db.screenplayBeats, 'order'), SCREENPLAY_BEAT_CANDIDATE_KEYS_V1)
  if (stage === 'scene-card') return collection(await selected(db.screenplaySceneCards, 'order'), SCREENPLAY_SCENE_CARD_CANDIDATE_KEYS_V1)
  if (stage === 'script-adaptation') return collection(await selected(db.comicScriptBeats, 'order'), COMIC_SCRIPT_BEAT_KEYS_V1)
  if (stage === 'page-rhythm') return collection(await selected(db.comicPagePlans, 'order'), COMIC_PAGE_PLAN_KEYS_V1)
  if (stage === 'visual-bible' && root.medium === 'comic') {
    const subjects = await table(db.comicVisualSubjects).where('adaptationProjectId').equals(root.id).sortBy('id')
    const units = await selected(db.adaptationSourceUnits, 'order')
    ensureOwner(owner, units)
    const keys = new Map(units.map(unit => [unit.id, unit.sourceUnitKey]))
    return { value: { global: root.visualBible, subjects: subjects.map(row => ({
      stableKey: row.stableKey, kind: row.kind, label: row.label, design: row.design,
      sourceUnitKeys: row.sourceUnitIds.flatMap(id => keys.get(id) ?? []),
    })) }, records: subjects }
  }
  throw mcpUnavailable()
}

async function readPlanningEffects(owner: Owner, root: Root, stage: Stage) {
  const { scope } = owner
  const rows: Record<string, readonly OwnedRow[]> = {}
  const drafts: string[] = []
  let requiresReplacement = false
  if (stage === 'source-analysis') {
    const { edges, decisions } = await listAdaptationAnalysisV1({ scope, adaptationProjectId: root.id })
    Object.assign(rows, { causalEdges: edges, adaptationDecisions: decisions })
    requiresReplacement = edges.length > 0 || decisions.length > 0
  }
  if (stage === 'beat-sheet' || stage === 'scene-card') {
    const [production, scenes, sceneCount] = await Promise.all([listScreenplayProductionV1(scope), listScreenplayScenes(scope),
      db.screenplayScenes.where('adaptationProjectId').equals(root.id).count()])
    if (sceneCount !== scenes.length) throw mcpUnavailable()
    Object.assign(rows, { scenes, reviewIssues: production.reviewIssues })
    if (stage === 'beat-sheet') rows.sceneCards = production.sceneCards
    requiresReplacement = production.sceneCards.length > 0 || scenes.length > 0 || production.reviewIssues.length > 0
    drafts.push(...scenes.map(screenplaySceneDraftKeyV1))
  }
  if (root.medium === 'comic') {
    if (stage === 'script-adaptation' || stage === 'page-rhythm' || stage === 'visual-bible' || stage === 'target-settings') {
      const [pages, pageCount] = await Promise.all([listComicPages(scope), db.comicPages.where('adaptationProjectId').equals(root.id).count()])
      if (pageCount !== pages.length) throw mcpUnavailable()
      const panels = pages.flatMap(page => page.panels)
      Object.assign(rows, { pages: pages.map(page => page.page), panels })
      if (stage === 'script-adaptation' || stage === 'page-rhythm' || stage === 'visual-bible') {
        const assets = await db.comicMediaAssets.where('adaptationProjectId').equals(root.id).toArray()
        rows.mediaReferences = assets
        if (stage === 'visual-bible') {
          const subjects = await listComicVisualSubjects(scope)
          requiresReplacement = subjects.length > 0
          drafts.push(...subjects.map(row => `subject:${row.id}:r${row.revision}`))
        } else {
          const { pagePlans, reviewIssues } = await listComicProductionV1(scope)
          Object.assign(rows, { reviewIssues })
          if (stage === 'script-adaptation') rows.pagePlans = pagePlans
          requiresReplacement = pagePlans.length > 0 || pages.length > 0 || reviewIssues.length > 0
          drafts.push(...panels.map(row => `panel:${row.id}:r${row.revision}`))
        }
      }
    }
  }
  for (const entries of Object.values(rows)) ensureOwner(owner, entries)
  return { rows, drafts, requiresReplacement, counts: Object.fromEntries(Object.entries(rows).map(([name, entries]) => [name, entries.length])) }
}

async function loadPlanning(owner: Owner, input: ReadInput) {
  const root = await readMcpAdaptationRoot(owner)
  if (root.medium !== 'comic' && root.medium !== 'screenplay') throw mcpUnavailable()
  const nativeTab = draftKeys[root.medium][input.stage]
  if (!nativeTab) throw mcpUnavailable()
  if (root.revision !== input.adaptationRevision || root.activeSourceManifestHash !== input.manifestHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_f0966ea5f4769ba5f51cdff6', 'Read the current adaptation revision and frozen source before reviewing planning.'))
  }
  const readDraft = root.medium === 'comic' ? readComicAuthorDraft : readScreenplayAuthorDraft
  const selectedDraftKey = draftKey(root.medium, nativeTab, root.revision)
  const [selected, effects, authorDraft] = await Promise.all([readSelectedState(owner, root, input.stage, Dexie.currentTransaction ?? undefined),
    readPlanningEffects(owner, root, input.stage), readDraft(owner.scope, selectedDraftKey)])
  ensureOwner(owner, selected.records)
  const result = { adaptationId: root.id, adaptationRevision: root.revision, medium: root.medium, stage: input.stage,
    status: root.status, manifestHash: root.activeSourceManifestHash, manifestVersion: root.activeSourceManifestVersion,
    confirmedBriefVersion: root.briefSourceManifestVersion, confirmedPlanVersion: root.planSourceManifestVersion,
    ...(root.medium === 'comic' && { confirmedVisualBibleVersion: root.visualBibleSourceManifestVersion }),
    ...selected, authorDraft, affectedRecords: effects.counts }
  return { root, result, effects, selectedDraftKey }
}

async function assertDraftsAvailable(owner: Owner, planning: Awaited<ReturnType<typeof loadPlanning>>, proposal: unknown) {
  const { root, result, selectedDraftKey, effects } = planning
  const saved = result.authorDraft
  if (saved != null) {
    let parsed: unknown
    try { parsed = JSON.parse(saved) } catch { /* Keep the existing draft for the native editor. */ }
    if (parsed === undefined || (canonicalStringify(parsed) !== canonicalStringify(proposal)
      && canonicalStringify(parsed) !== canonicalStringify(result.value))) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_20d8eb8559ad3a01412d12ed', 'Confirm the existing local planning draft in StoryForge or submit its exact content.'))
    }
  }
  const { scope } = owner
  const prefix = `${root.medium}-author-draft:`
  const protectedKeys = new Set([...Object.values(draftKeys[root.medium]).map(tab => draftKey(root.medium, tab, root.revision)),
    ...effects.drafts].filter(key => key !== selectedDraftKey).map(key => prefix + key))
  const channels = (await readOwnedRows<AgentConversation>(scope, 'agentConversations', { owner: 'work' }))
    .filter(row => row.id != null && row.status === 'active' && row.worldGroupId == null && protectedKeys.has(row.purpose))
  for (const channel of channels) {
    if ((await readAgentEvents(channel.id!, scope)).length) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_ba9d59face5d915b5bafb8b9', 'Save or confirm the other active author drafts in StoryForge before changing this planning revision.'))
    }
  }
}

function parseAuthorProposal(medium: Medium, input: SaveInput) {
  try {
    const value: unknown = JSON.parse(input.authorPayload)
    if (input.stage === 'target-settings') {
      if (medium === 'screenplay') {
        const spec = screenplayTargetSpec.parse(value)
        assertScreenplayTargetSpecV1(spec)
        return spec
      }
      const spec = comicTargetSpec.parse(value)
      assertComicTargetSpecV1(spec)
      return spec
    }
    if (input.stage === 'script-adaptation' || input.stage === 'page-rhythm' || input.stage === 'visual-bible') {
      return parseComicProfessionalPayloadV1(input.stage, value)
    }
    return parseScreenplayProfessionalPayloadV1(input.stage, value)
  } catch (error) {
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_4e136abde70a5e703a8df21c', 'Enter a valid JSON draft.'))
  }
}

async function readPlanningReview(owner: Owner, input: ReadInput | SaveInput) {
  const planning = await loadPlanning(owner, input)
  let proposal: ReturnType<typeof parseAuthorProposal> | undefined
  if ('authorPayload' in input) {
    if (planning.root.status === 'complete') throw new McpActionError('conflict', new ProjectCopyText('/source_fba98a6305938dbd7e5e03e7', 'Reopen this completed adaptation before editing planning.'))
    proposal = parseAuthorProposal(planning.root.medium, input)
    if (planning.effects.requiresReplacement && !input.allowReplaceDownstream) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_c82aaf8f605007824863146c', 'Read the affected planning stage and explicitly authorize replacement before asking the author to confirm.'))
    }
    await assertDraftsAvailable(owner, planning, proposal)
  }
  const reviewHash = hashCanonicalValueInTransactionV1({ root: planning.root, result: planning.result, effects: planning.effects.rows, proposal })
  return { ...planning, proposal, reviewHash }
}

export async function prepareMcpAdaptationPlanning(owner: Owner, input: ReadInput | SaveInput) {
  await flushPendingEditsV1()
  const root = await readMcpAdaptationRoot(owner)
  if (root.medium !== 'screenplay' && root.medium !== 'comic') throw mcpUnavailable()
  // Native draft and source readers compose several asynchronous lookups. Hold the single snapshot until they settle.
  return db.transaction('r', snapshotTables(root.medium), () => Dexie.waitFor(readPlanningReview(owner, input)))
}

export async function recoverMcpAdaptationPlanning(owner: Owner, operationId: string) {
  const root = await readMcpAdaptationRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.adaptationPlanning
  if (!proof || saved?.adaptationId !== root.id || saved.medium !== root.medium) return undefined
  return { ...saved, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

function reviewed<T>(items: readonly T[]) {
  return items.map(candidate => ({ candidate, authorStatus: 'confirmed' as const }))
}

export async function saveMcpAdaptationPlanning(owner: Owner, auth: McpAuthorization, input: SaveInput, reviewHash: string, operationId: string) {
  const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_04f1b7d7670f713b115d8560', 'The native planning or current author draft changed during review.'))
  const prepared = await prepareMcpAdaptationPlanning(owner, input)
  if (prepared.reviewHash !== reviewHash) throw stale()
  const root = prepared.root
  const value = prepared.proposal
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_d9dfa9059d1a99d04cda1c21'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const { scope } = owner
  const common = { scope, adaptationProjectId: root.id, expectedAdaptationRevision: root.revision,
    sourceManifestVersion: root.activeSourceManifestVersion, allowReplaceDownstream: input.allowReplaceDownstream }
  const checkReview = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if ((await readPlanningReview(owner, input)).reviewHash !== reviewHash) throw stale()
    if (input.stage !== 'target-settings' && input.stage !== 'adaptation-brief'
      && (await inspectAdaptationFreshness(root.id)).status !== 'unchanged') throw stale()
  }
  const saveReceipt = async (transaction: Transaction) => {
    const actual = await transaction.table<AdaptationProject, number>(db.adaptationProjects.name).get(root.id)
    if (actual?.id !== root.id || actual.medium !== root.medium || actual.projectId !== scope.projectId
      || actual.worldId !== scope.worldId || actual.workId !== scope.workId || actual.activeSourceManifestHash !== input.manifestHash
      || actual.revision !== root.revision + (input.stage === 'adaptation-brief' ? 2 : 1)) {
      throw new ProjectCopyError('/source_21dd76e71fba25e648400b61', 'The native planning revision could not be verified.')
    }
    const resolved = { ...actual, id: actual.id }
    const selected = await readSelectedState(owner, resolved, input.stage, transaction)
    ensureOwner(owner, selected.records)
    const recordIds = selected.records.map(row => row.id!)
    const valueHash = hashCanonicalValueInTransactionV1({ value: selected.value })
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changeCount: 1, changedRecords: 1 + recordIds.length,
      postStateHash: hashCanonicalValueInTransactionV1({ actual, selected }), adaptationPlanning: { adaptationId: actual.id,
        adaptationRevision: actual.revision, manifestHash: actual.activeSourceManifestHash, medium: actual.medium,
        stage: input.stage, valueHash, recordIds },
    }, transaction)
  }
  const tables = snapshotTables(root.medium)
  const commit = { ...common, commitTables: tables, assertBeforeChange: (transaction: Transaction) => Dexie.waitFor(checkReview(transaction)),
    assertCommitAuthority: (transaction: Transaction) => Dexie.waitFor(saveReceipt(transaction)) }
  switch (input.stage) {
    case 'source-analysis': await adoptAdaptationSourceFactsV1({ ...commit, items: reviewed(value as AdaptationSourceFactCandidateV1[]) }); break
    case 'causal-graph': await adoptAdaptationCausalEdgesV1({ ...commit, items: reviewed(value as AdaptationCausalEdgeCandidateV1[]) }); break
    case 'decision-pass': await adoptAdaptationDecisionsV1({ ...commit, items: reviewed(value as AdaptationDecisionCandidateV1[]) }); break
    case 'adaptation-brief':
      await confirmAuthoredAdaptationBriefV1({ ...commit, expectedRevision: root.revision, brief: value as AdaptationBriefV1 }); break
    case 'beat-sheet': await adoptScreenplayBeatsV1({ ...commit, candidates: value as ScreenplayBeatCandidateV1[] }); break
    case 'scene-card': await adoptScreenplaySceneCardsV1({ ...commit, candidates: value as ScreenplaySceneCardCandidateV1[] }); break
    case 'script-adaptation': await adoptComicScriptBeatsV1({ ...commit, candidates: value as ComicScriptBeatCandidateV1[] }); break
    case 'page-rhythm': await adoptComicPagePlansV1({ ...commit, candidates: value as ComicPagePlanCandidateV1[] }); break
    case 'visual-bible': await adoptComicVisualBibleV1({ ...commit, candidate: value as ComicVisualBibleCandidateV1,
      allowReplaceExisting: input.allowReplaceDownstream }); break
    case 'target-settings':
      await db.transaction('rw', tables, async transaction => {
        await commit.assertBeforeChange(transaction)
        if (root.medium === 'comic') await updateComicTargetSpecV1({ scope, expectedRevision: root.revision, targetSpec: value as ComicTargetSpecV1 })
        else await updateScreenplayTargetSpecV1({ scope, expectedRevision: root.revision, targetSpec: value as ScreenplayTargetSpecV1 })
        await commit.assertCommitAuthority(transaction)
      })
      break
  }
  const result = await recoverMcpAdaptationPlanning(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_a14848c8465f427e9f56581d', 'The native planning receipt could not be verified.')
  return result
}
