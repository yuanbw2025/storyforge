import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { buildBestChapterByOutlineMap } from '../chapters/selectors'
import { db } from '../db/schema'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import { readShortAuthorDraft, readShortNovelChapterPlanFormV1, shortNovelAuthorDraftKeyV1 } from '../short-novel/author-drafts'
import { parseShortNovelBriefV1, parseShortNovelChapterPlanV1, parseShortNovelReviewV1, parseShortNovelStoryDesignV1 } from '../short-novel/contracts'
import {
  adoptShortNovelChapterPlanV1, adoptShortNovelReviewV1, assertShortNovelBriefTargetsV1, assertShortNovelPlanTargetsV1, assertShortNovelReviewEvidenceV1,
  buildShortNovelManuscriptSnapshotV1, confirmShortNovelBriefV1, confirmShortNovelStoryDesignV1,
  readShortNovelProductionV1, reopenShortNovelProductionV1, resolveShortNovelReviewIssueV1,
} from '../short-novel/service'
import type { Chapter } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertShortNovel, shortNovelPath, shortNovelSourceHash } from './short-novel'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_short_novel_authoring_read']
type Write = McpToolArguments['storyforge_short_novel_authoring_write']
type Action = Write['change']['type']

const formKeys = { brief: 'brief', 'story-design': 'design', 'scene-plan': 'plan', 'continuity-review': 'review' } as const
const workbenchDraftKeys = [...Object.values(formKeys), 'draft', 'release']

export interface ShortNovelAuthoringReview {
  action: Action | 'read'
  stage: Read['stage']
  path: string
  sourceHash: string
  detail: string
}

function authoringTables() {
  return scopeTransactionTables(db.shortNovelProductions, db.outlineNodes, db.chapters, db.agentConversations, db.agentEvents)
}

function staleAuthoring() {
  return new McpActionError('conflict', new ProjectCopyText('/source_556ac5f688fc29259a96b4f1', 'Review the current short-novel manuscript, production and working draft again.'))
}

async function readAuthoringSource({ scope }: Owner) {
  const [production, manuscript] = await Promise.all([
    readShortNovelProductionV1(scope),
    buildShortNovelManuscriptSnapshotV1(scope),
  ])
  if (!production) throw mcpUnavailable()
  const sourceHash = shortNovelSourceHash(production, manuscript.manuscriptHash)
  return { production, manuscript, sourceHash }
}

type AuthoringSource = Awaited<ReturnType<typeof readAuthoringSource>>

function prepareChange(owner: Owner, change: Write['change'], { production, manuscript }: AuthoringSource) {
  const target = { scope: owner.scope, expectedRevision: production.revision }
  if ((change.type === 'reopen') !== (production.phase === 'complete')) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_538b311383145c8cca42515c', 'This action requires the matching editable or completed short novel.'))
  }
  switch (change.type) {
    case 'brief': {
      const brief = parseShortNovelBriefV1(change.value)
      assertShortNovelBriefTargetsV1(brief, manuscript)
      return { proposed: brief, apply: () => confirmShortNovelBriefV1({ ...target, brief }) }
    }
    case 'story-design': {
      if (!production.briefConfirmedAt) throw new McpActionError('conflict', new ProjectCopyText('/source_a81d2181549beb857aa612b0', 'Confirm creative intent in this short novel first.'))
      const storyDesign = parseShortNovelStoryDesignV1(change.value)
      return { proposed: storyDesign, apply: () => confirmShortNovelStoryDesignV1({ ...target, storyDesign }) }
    }
    case 'scene-plan': {
      if (!production.designConfirmedAt) throw new McpActionError('conflict', new ProjectCopyText('/source_4e4708999478b7259497a81d', 'Confirm story design in this short novel first.'))
      const plan = parseShortNovelChapterPlanV1(change.value)
      assertShortNovelPlanTargetsV1(plan, manuscript)
      return { proposed: plan, apply: () => adoptShortNovelChapterPlanV1({ ...target, plan }) }
    }
    case 'continuity-review': {
      const review = parseShortNovelReviewV1(change.value)
      assertShortNovelReviewEvidenceV1(review, manuscript.chapters)
      return { proposed: review, apply: () => adoptShortNovelReviewV1({ ...target, review, expectedManuscriptHash: manuscript.manuscriptHash }) }
    }
    case 'decide-issue': {
      const issue = production.latestReview?.issues.find(item => item.stableKey === change.issueKey)
      if (!issue) throw mcpUnavailable()
      if (issue.status !== 'open') throw new McpActionError('conflict', new ProjectCopyText('/source_2aee93e72456cce3c2b03ba1', 'This review issue is already closed.'))
      return { proposed: { ...issue, status: change.decision }, apply: () => resolveShortNovelReviewIssueV1({ ...target, ...change }) }
    }
    case 'reopen':
      if (!production.currentReleaseId) throw staleAuthoring()
      return { proposed: { phase: 'review', currentReleaseId: production.currentReleaseId }, apply: () => reopenShortNovelProductionV1(target) }
  }
}

async function inspectAuthoring(owner: Owner, args: Read | Write) {
  assertShortNovel(owner)
  const source = await readAuthoringSource(owner)
  const { production, manuscript, sourceHash } = source
  if (args.sourceHash !== sourceHash) throw staleAuthoring()
  const change = 'change' in args ? args.change : undefined
  const action = change?.type ?? 'read'
  const stage = 'stage' in args ? args.stage : args.change.type === 'reopen' || args.change.type === 'decide-issue' ? 'continuity-review' : args.change.type
  const values = {
    brief: () => production.brief,
    'story-design': () => production.storyDesign,
    'scene-plan': () => readShortNovelChapterPlanFormV1(manuscript),
    'continuity-review': () => production.latestReview,
  }
  const data = { stage, value: values[stage](), productionRevision: production.revision, phase: production.phase,
    sourceHash, currentReleaseId: production.currentReleaseId,
    ...(stage === 'scene-plan' && { savedChapters: manuscript.chapters.map(({ stableKey, title, summary }) => ({ stableKey, title, summary })) }),
    ...(stage === 'continuity-review' && { reviewedManuscriptHash: production.reviewedManuscriptHash, manuscriptHash: manuscript.manuscriptHash }),
  }
  const keys = change ? workbenchDraftKeys : [formKeys[stage]]
  const drafts = Object.fromEntries((await Promise.all(keys.map(async key =>
    [key, await readShortAuthorDraft(owner.scope, shortNovelAuthorDraftKeyV1(key, production.revision), true)] as const))).filter(([, value]) => value !== null))
  let prepared
  if (change) {
    try { prepared = prepareChange(owner, change, source) }
    catch (error) {
      if (error instanceof McpActionError) throw error
      throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_150ca4d7442f69f56864e024', 'Invalid short-novel authoring form.'))
    }
  }
  const detail = { ...data, ...(Object.keys(drafts).length && { authorDrafts: drafts }), ...(prepared && { proposed: prepared.proposed }) }
  const review: ShortNovelAuthoringReview = { action, stage, sourceHash, path: shortNovelPath(owner, stage), detail: JSON.stringify(detail, null, 2) }
  return { data: detail, review, reviewHash: hashCanonicalValueInTransactionV1({ action, detail }), source, prepared }
}

export function prepareMcpShortNovelAuthoring(owner: Owner, args: Read | Write) {
  return db.transaction('r', authoringTables(), () => inspectAuthoring(owner, args))
}

export async function recoverMcpShortNovelAuthoring(owner: Owner, operationId: string) {
  assertShortNovel(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof?.receipt.shortNovelAuthoring) return undefined
  const production = await readShortNovelProductionV1(owner.scope)
  if (production?.id !== proof.receipt.shortNovelAuthoring.productionId) return undefined
  return { ...proof.receipt.shortNovelAuthoring, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function writeMcpShortNovelAuthoring(owner: Owner, auth: McpAuthorization, args: Write, operationId: string, approvedHash: string) {
  if ((await prepareMcpShortNovelAuthoring(owner, args)).reviewHash !== approvedHash) throw staleAuthoring()
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_4abe434a5e788d8bd3063198'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await db.transaction('rw', [...authoringTables(), db.snapshots], async transaction => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    const plan = await inspectAuthoring(owner, args)
    if (plan.reviewHash !== approvedHash || !plan.prepared) throw staleAuthoring()
    const applied = await plan.prepared.apply()
    const { production, manuscript, sourceHash } = await readAuthoringSource(owner)
    if (production.id !== applied.id || production.revision !== plan.source.production.revision + 1
      || production.revision !== applied.revision || production.currentReleaseId !== plan.source.production.currentReleaseId) {
      throw new ProjectCopyError('/source_110747adcbb17acb34455778', 'The native short-novel edit could not be verified.')
    }
    const change = args.change
    const issue = change.type === 'decide-issue' ? production.latestReview?.issues.find(item => item.stableKey === change.issueKey) : undefined
    if ((change.type === 'decide-issue' && issue?.status !== change.decision)
      || (change.type === 'reopen' && (production.phase !== 'review' || manuscript.work.status !== 'drafting'))) {
      throw new ProjectCopyError('/source_1b87c150dc1d34301c4a61b1', 'The native short-novel action could not be verified.')
    }
    let changedRecords = 2 // The production root and the Work status are written by each native action.
    if (change.type === 'scene-plan') {
      const chapters = buildBestChapterByOutlineMap(await readOwnedRows<Chapter>(owner.scope, 'chapters', { owner: 'work' }))
      const outlines = walkOutlineChaptersInCanonicalOrder(manuscript.outlineNodes).chapters
      changedRecords += outlines.length + outlines.filter(({ outlineNode }) => outlineNode.id != null && chapters.has(outlineNode.id)).length
    }
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords,
      changeCount: 1, postStateHash: hashCanonicalValueInTransactionV1({ production, manuscriptHash: manuscript.manuscriptHash }),
      shortNovelAuthoring: { action: change.type, phase: production.phase, productionId: production.id, productionRevision: production.revision,
        currentReleaseId: production.currentReleaseId, sourceHash,
        ...(change.type === 'decide-issue' && { issue: { issueKey: change.issueKey, status: change.decision } }),
      },
    }, transaction)
  })
  const saved = await recoverMcpShortNovelAuthoring(owner, operationId)
  if (!saved || saved.snapshotId !== snapshotId) throw new ProjectCopyError('/source_04288b5019f0a4484117264a', 'The native short-novel receipt could not be verified.')
  return saved
}
