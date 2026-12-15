import { ScreenplayMessageErrorV1, screenplayDiagnosticLabelV1 } from '../../i18n/screenplay-diagnostics'
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import type {
  AdaptationAuthorStatusV1,
  AdaptationCausalEdgeV1,
  AdaptationDecisionV1,
  AdaptationProject,
  AdaptationSourceFactV1,
  WorkspaceScope,
} from '../types'
import { resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import {
  assertAdaptationCausalEdgeV1,
  assertAdaptationDecisionV1,
  assertAdaptationSourceFactV1,
} from './contracts'
import { inspectAdaptationFreshness } from './source-manifest'

export const ADAPTATION_SOURCE_FACT_KEYS_V1 = ['stableKey', 'kind', 'statement', 'subjectKeys', 'sourceUnitKeys', 'confidence'] as const
export const ADAPTATION_CAUSAL_EDGE_KEYS_V1 = ['stableKey', 'fromFactKey', 'toFactKey', 'relation', 'rationale', 'sourceUnitKeys'] as const
export const ADAPTATION_DECISION_KEYS_V1 = ['stableKey', 'action', 'sourceFactKeys', 'targetKeys', 'rationale'] as const

export type AdaptationSourceFactCandidateV1 = Pick<AdaptationSourceFactV1, typeof ADAPTATION_SOURCE_FACT_KEYS_V1[number]>
export type AdaptationCausalEdgeCandidateV1 = Pick<AdaptationCausalEdgeV1, typeof ADAPTATION_CAUSAL_EDGE_KEYS_V1[number]>
export type AdaptationDecisionCandidateV1 = Pick<AdaptationDecisionV1, typeof ADAPTATION_DECISION_KEYS_V1[number]>

export interface ReviewedAdaptationCandidateV1<T> {
  candidate: T
  /** Supplied by the review UI, never parsed from model output. */
  authorStatus: AdaptationAuthorStatusV1
}

interface AnalysisAdoptionInput<T> {
  scope: WorkspaceScope
  adaptationProjectId: number
  expectedAdaptationRevision: number
  sourceManifestVersion: number
  items: ReviewedAdaptationCandidateV1<T>[]
  /** Defaults to true. Screenplay long-source analysis may merge one reviewed chunk at a time. */
  replaceExisting?: boolean
  commitTables?: Parameters<typeof scopeTransactionTables>
  assertBeforeChange?: (transaction: Transaction) => Promise<void>
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}

function assertCandidateShape(value: unknown, allowed: readonly string[], label: string): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ScreenplayMessageErrorV1('msg_ddad4c55f6', { p0: screenplayDiagnosticLabelV1(label) })
  const unknown = Object.keys(value).filter(key => !allowed.includes(key))
  const missing = allowed.filter(key => !(key in value))
  if (unknown.length) throw new ScreenplayMessageErrorV1('msg_f25c479297', { p0: screenplayDiagnosticLabelV1(label), p1: String(unknown.join('、')) })
  if (missing.length) throw new ScreenplayMessageErrorV1('msg_b66133bb37', { p0: screenplayDiagnosticLabelV1(label), p1: String(missing.join('、')) })
}

function assertReviewedBatch<T extends { stableKey: string }>(items: ReviewedAdaptationCandidateV1<T>[]): void {
  if (!Array.isArray(items) || items.length === 0 || items.length > 500) throw new ScreenplayMessageErrorV1('msg_6d60ba361c')
  for (const item of items) {
    if (!item || !item.candidate || (item.authorStatus !== 'confirmed' && item.authorStatus !== 'rejected')) throw new ScreenplayMessageErrorV1('msg_d284de7dc2')
  }
  if (new Set(items.map(item => item.candidate.stableKey)).size !== items.length) throw new ScreenplayMessageErrorV1('msg_bd8f71c033')
}

async function requireWritableAnalysis<T extends { stableKey: string }>(input: AnalysisAdoptionInput<T>): Promise<{
  scope: WorkspaceScope
  root: AdaptationProject
}> {
  const scope = await resolveScope({ scope: input.scope })
  const root = await db.adaptationProjects.get(input.adaptationProjectId)
  if (!root || root.projectId !== scope.projectId || root.worldId !== scope.worldId || root.workId !== scope.workId) {
    throw new ScreenplayMessageErrorV1('msg_c95cb35c2d')
  }
  if (root.revision !== input.expectedAdaptationRevision || root.activeSourceManifestVersion !== input.sourceManifestVersion) {
    throw new ScreenplayMessageErrorV1('msg_734dc4bc44')
  }
  if (root.status === 'complete') throw new ScreenplayMessageErrorV1('msg_ff19ff89eb')
  const freshness = await inspectAdaptationFreshness(root.id!)
  if (freshness.status !== 'unchanged') throw new ScreenplayMessageErrorV1('msg_073c9b21e6')
  return { scope, root }
}

function assertCurrentRoot(current: AdaptationProject | undefined, expected: AdaptationProject): asserts current is AdaptationProject {
  if (!current
    || current.revision !== expected.revision
    || current.activeSourceManifestVersion !== expected.activeSourceManifestVersion
    || current.activeSourceManifestHash !== expected.activeSourceManifestHash) {
    throw new ScreenplayMessageErrorV1('msg_8d6a75bbe4')
  }
}

function assertKnownSourceUnits(sourceUnitKeys: readonly string[], known: ReadonlySet<string>, label: string): void {
  const unknown = sourceUnitKeys.filter(key => !known.has(key))
  if (unknown.length) throw new ScreenplayMessageErrorV1('msg_c57af41d6c', { p0: screenplayDiagnosticLabelV1(label), p1: String(unknown.join('、')) })
}

export async function adoptAdaptationSourceFactsV1(
  input: AnalysisAdoptionInput<AdaptationSourceFactCandidateV1>,
): Promise<AdaptationSourceFactV1[]> {
  assertReviewedBatch(input.items)
  input.items.forEach(({ candidate }) => assertCandidateShape(candidate, ADAPTATION_SOURCE_FACT_KEYS_V1, '来源事实'))
  const { scope, root } = await requireWritableAnalysis(input)
  const now = Date.now()
  return db.transaction('rw', scopeTransactionTables(
    db.adaptationProjects,
    db.adaptationSourceUnits,
    db.adaptationSourceFacts,
    db.adaptationCausalEdges,
    db.adaptationDecisions,
    ...input.commitTables ?? [],
  ), async transaction => {
    const current = await db.adaptationProjects.get(root.id!)
    assertCurrentRoot(current, root)
    await input.assertBeforeChange?.(transaction)
    const units = await db.adaptationSourceUnits
      .where('[adaptationProjectId+manifestVersion]')
      .equals([root.id!, input.sourceManifestVersion])
      .toArray()
    const unitKeys = new Set(units.map(unit => unit.sourceUnitKey))
    const existingFacts = await db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals([root.id!, input.sourceManifestVersion]).toArray()
    const existingByKey = new Map(existingFacts.map(row => [row.stableKey, row]))
    const rows = input.items.map(({ candidate, authorStatus }) => {
      assertKnownSourceUnits(candidate.sourceUnitKeys, unitKeys, `来源事实 ${candidate.stableKey}`)
      const previous = existingByKey.get(candidate.stableKey)
      if (input.replaceExisting === false && previous && previous.sourceUnitKeys.some(key => !candidate.sourceUnitKeys.includes(key))) {
        throw new ScreenplayMessageErrorV1('msg_b7be5d8ac6', { p0: String(candidate.stableKey) })
      }
      const row: AdaptationSourceFactV1 = stampNewRecord(scope, 'adaptationSourceFacts', {
        ...(previous ?? {}),
        projectId: scope.projectId,
        workId: scope.workId,
        adaptationProjectId: root.id!,
        manifestVersion: input.sourceManifestVersion,
        stableKey: candidate.stableKey,
        kind: candidate.kind,
        statement: candidate.statement.trim(),
        subjectKeys: [...candidate.subjectKeys],
        sourceUnitKeys: [...candidate.sourceUnitKeys],
        confidence: candidate.confidence,
        authorStatus,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      }, { owner: 'work' })
      assertAdaptationSourceFactV1(row)
      return row
    })
    const key = [root.id!, input.sourceManifestVersion] as [number, number]
    await Promise.all([
      db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).delete(),
      db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).delete(),
      ...(input.replaceExisting === false ? [] : [db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).delete()]),
    ])
    if (input.replaceExisting === false) await db.adaptationSourceFacts.bulkPut(rows)
    else await db.adaptationSourceFacts.bulkAdd(rows)
    await db.adaptationProjects.update(root.id!, { ...(['screenplay', 'comic'].includes(root.medium) && root.plan ? { briefSourceManifestVersion: null, planSourceManifestVersion: null } : {}), revision: root.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey')
  })
}

export async function adoptAdaptationCausalEdgesV1(
  input: AnalysisAdoptionInput<AdaptationCausalEdgeCandidateV1>,
): Promise<AdaptationCausalEdgeV1[]> {
  assertReviewedBatch(input.items)
  input.items.forEach(({ candidate }) => assertCandidateShape(candidate, ADAPTATION_CAUSAL_EDGE_KEYS_V1, '因果边'))
  const { scope, root } = await requireWritableAnalysis(input)
  const now = Date.now()
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.adaptationSourceUnits, db.adaptationSourceFacts, db.adaptationCausalEdges, ...input.commitTables ?? []), async transaction => {
    const current = await db.adaptationProjects.get(root.id!)
    assertCurrentRoot(current, root)
    await input.assertBeforeChange?.(transaction)
    const key = [root.id!, input.sourceManifestVersion] as [number, number]
    const [units, facts] = await Promise.all([
      db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
      db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
    ])
    const unitKeys = new Set(units.map(unit => unit.sourceUnitKey))
    const confirmedFactKeys = new Set(facts.filter(fact => fact.authorStatus === 'confirmed').map(fact => fact.stableKey))
    const rows = input.items.map(({ candidate, authorStatus }) => {
      if (!confirmedFactKeys.has(candidate.fromFactKey) || !confirmedFactKeys.has(candidate.toFactKey)) throw new ScreenplayMessageErrorV1('msg_0b34884bfd', { p0: String(candidate.stableKey) })
      assertKnownSourceUnits(candidate.sourceUnitKeys, unitKeys, `因果边 ${candidate.stableKey}`)
      const row: AdaptationCausalEdgeV1 = stampNewRecord(scope, 'adaptationCausalEdges', {
        projectId: scope.projectId,
        workId: scope.workId,
        adaptationProjectId: root.id!,
        manifestVersion: input.sourceManifestVersion,
        stableKey: candidate.stableKey,
        fromFactKey: candidate.fromFactKey,
        toFactKey: candidate.toFactKey,
        relation: candidate.relation,
        rationale: candidate.rationale.trim(),
        sourceUnitKeys: [...candidate.sourceUnitKeys],
        authorStatus,
        createdAt: now,
        updatedAt: now,
      }, { owner: 'work' })
      assertAdaptationCausalEdgeV1(row)
      return row
    })
    await db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).delete()
    await db.adaptationCausalEdges.bulkAdd(rows)
    await db.adaptationProjects.update(root.id!, { ...(['screenplay', 'comic'].includes(root.medium) && root.plan ? { briefSourceManifestVersion: null, planSourceManifestVersion: null } : {}), revision: root.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey')
  })
}

export async function adoptAdaptationDecisionsV1(
  input: AnalysisAdoptionInput<AdaptationDecisionCandidateV1>,
): Promise<AdaptationDecisionV1[]> {
  assertReviewedBatch(input.items)
  input.items.forEach(({ candidate }) => assertCandidateShape(candidate, ADAPTATION_DECISION_KEYS_V1, '改编决策'))
  const { scope, root } = await requireWritableAnalysis(input)
  const now = Date.now()
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.adaptationSourceFacts, db.adaptationDecisions, ...input.commitTables ?? []), async transaction => {
    const current = await db.adaptationProjects.get(root.id!)
    assertCurrentRoot(current, root)
    await input.assertBeforeChange?.(transaction)
    const key = [root.id!, input.sourceManifestVersion] as [number, number]
    const facts = await db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).toArray()
    const confirmedFactKeys = new Set(facts.filter(fact => fact.authorStatus === 'confirmed').map(fact => fact.stableKey))
    const rows = input.items.map(({ candidate, authorStatus }) => {
      const unknown = candidate.sourceFactKeys.filter(factKey => !confirmedFactKeys.has(factKey))
      if (unknown.length) throw new ScreenplayMessageErrorV1('msg_93c3859349', { p0: String(candidate.stableKey), p1: String(unknown.join('、')) })
      const row: AdaptationDecisionV1 = stampNewRecord(scope, 'adaptationDecisions', {
        projectId: scope.projectId,
        workId: scope.workId,
        adaptationProjectId: root.id!,
        manifestVersion: input.sourceManifestVersion,
        stableKey: candidate.stableKey,
        action: candidate.action,
        sourceFactKeys: [...candidate.sourceFactKeys],
        targetKeys: [...candidate.targetKeys],
        rationale: candidate.rationale.trim(),
        authorStatus,
        createdAt: now,
        updatedAt: now,
      }, { owner: 'work' })
      assertAdaptationDecisionV1(row)
      return row
    })
    await db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).delete()
    await db.adaptationDecisions.bulkAdd(rows)
    await db.adaptationProjects.update(root.id!, { ...(['screenplay', 'comic'].includes(root.medium) && root.plan ? { briefSourceManifestVersion: null, planSourceManifestVersion: null } : {}), revision: root.revision + 1, updatedAt: now })
    await input.assertCommitAuthority?.(transaction)
    return db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey')
  })
}

export async function listAdaptationAnalysisV1(input: {
  scope: WorkspaceScope
  adaptationProjectId: number
  manifestVersion?: number
}): Promise<{
  facts: AdaptationSourceFactV1[]
  edges: AdaptationCausalEdgeV1[]
  decisions: AdaptationDecisionV1[]
}> {
  const scope = await resolveScope({ scope: input.scope })
  const root = await db.adaptationProjects.get(input.adaptationProjectId)
  if (!root || root.projectId !== scope.projectId || root.worldId !== scope.worldId || root.workId !== scope.workId) throw new ScreenplayMessageErrorV1('msg_c95cb35c2d')
  const manifestVersion = input.manifestVersion ?? root.activeSourceManifestVersion
  if (!Number.isInteger(manifestVersion) || manifestVersion <= 0 || manifestVersion > root.activeSourceManifestVersion) throw new ScreenplayMessageErrorV1('msg_75eb899275')
  const key = [root.id!, manifestVersion] as [number, number]
  const [facts, edges, decisions] = await Promise.all([
    db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey'),
    db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey'),
    db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).sortBy('stableKey'),
  ])
  return { facts, edges, decisions }
}
