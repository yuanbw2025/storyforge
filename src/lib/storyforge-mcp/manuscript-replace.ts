import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useChapterStore } from '../../stores/chapter'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { db } from '../db/schema'
import { buildChapterSearchTargets, findChapterMatches, type ChapterMatchPreview } from '../editor/find-replace'
import { planFindReplaceChangesV1 } from '../editor/find-replace-operation'
import { commitAuthorTextChangesV1 } from '../editor/registered-text-replacement'
import type { Chapter, Character, OutlineNode } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization,
} from './authorization'
import { assertMcpTextReplacementOwner, readMcpCommittedTextEdit } from './author-text'

type Owner = WorkspaceOwnershipResolution
type Input = Omit<McpToolArguments['storyforge_work_manuscript_replace_preview'], 'requestKey'>
type Target = Input['target']
type SourceInput = Pick<Input, 'target' | 'wholeWord'>
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_ea9cdb0fbe68f377259f186b', 'The saved manuscript or its search scope changed. Request a new preview.'))

export async function describeMcpManuscriptReplaceTarget(owner: Owner, target: Target) {
  assertMcpTextReplacementOwner(owner)
  if (target.kind === 'book') return { ...target, workTitle: owner.work.title }
  const chapter = await db.chapters.get(target.chapterId)
  if (!chapter || !await assertRecordInScope(owner.scope, 'chapters', chapter, { owner: 'work' })) throw mcpUnavailable()
  return { ...target, workTitle: owner.work.title, chapterTitle: chapter.title }
}

async function readSource(owner: Owner, input: SourceInput) {
  const { scope } = owner
  const [work, chapters, outline, characters] = await Promise.all([
    db.works.get(scope.workId),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    input.wholeWord ? readOwnedRows<Character>(scope, 'characters', { owner: 'world' }) : [],
  ])
  if (!work || work.code !== owner.work.code || work.kind !== owner.work.kind || work.novelProfile !== owner.work.novelProfile
    || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw changed()
  const targets = buildChapterSearchTargets(chapters, outline)
  const { target } = input
  const selected = target.kind === 'book' ? targets : targets.filter(item => item.id === target.chapterId)
  if (target.kind !== 'book' && !selected.length) throw mcpUnavailable()
  const byId = new Map(chapters.map(chapter => [chapter.id, chapter]))
  const protectedTerms = [...new Set(characters.map(character => character.name.trim()).filter(Boolean))].sort()
  const revision = hash({ scope, workCode: work.code, protectedTerms,
    chapters: selected.map(item => [item.outlineNodeId, item.title, byId.get(item.id)]) })
  return { targets: selected, byId, protectedTerms, revision }
}

async function readCurrentSource(owner: Owner, auth: McpAuthorization, input: SourceInput) {
  assertMcpTextReplacementOwner(owner)
  return db.transaction('r', scopeTransactionTables(db.chapters, db.outlineNodes, db.characters), async transaction => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    const source = await readSource(owner, input)
    assertMcpAuthorization(auth)
    return source
  })
}

export async function assertMcpManuscriptSource(owner: Owner, auth: McpAuthorization, input: SourceInput, expectedRevision: string) {
  if ((await readCurrentSource(owner, auth, input)).revision !== expectedRevision) throw changed()
}

async function calculateReplacement(source: Awaited<ReturnType<typeof readSource>>, input: Input & { replacement: string }) {
  const { target } = input
  const mode = target.kind === 'occurrence' ? 'one' : target.kind
  const selected = target.kind === 'occurrence' ? target : undefined
  const changes = await planFindReplaceChangesV1({
    mode, selected, targets: source.targets, options: { ...input, protectedTerms: source.protectedTerms },
  }, id => source.byId.get(id))
  const previewHash = hash({ sourceRevision: source.revision, changes: changes.map(({ id, count, after }) => ({ id, count, after })) })
  return { changes, previewHash, sourceRevision: source.revision }
}

export async function previewMcpManuscriptReplacement(owner: Owner, auth: McpAuthorization, input: Input) {
  const source = await readCurrentSource(owner, auth, input)
  try {
    const matches = source.targets.map(target => findChapterMatches(target, { ...input, protectedTerms: source.protectedTerms }))
      .filter((match): match is ChapterMatchPreview => match !== null)
    const plan = input.replacement === undefined ? undefined
      : await calculateReplacement(source, { ...input, replacement: input.replacement })
    return { matches, changes: plan?.changes ?? [], previewHash: plan?.previewHash ?? null, sourceRevision: source.revision,
      matchCount: matches.reduce((count, match) => count + match.count, 0) }
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && error.message.startsWith('单章查找超过'))) {
      throw new McpActionError('invalid_input', error.message)
    }
    throw error
  }
}

export async function prepareMcpManuscriptReplacement(
  owner: Owner, auth: McpAuthorization, input: Input & { replacement: string }, expectedRevision: string, expectedPreview: string,
) {
  const source = await readCurrentSource(owner, auth, input)
  // Only a query approved in the original preview may reach the native matcher here.
  if (source.revision !== expectedRevision) throw changed()
  const plan = await calculateReplacement(source, input)
  if (plan.previewHash !== expectedPreview) throw changed()
  if (!plan.changes.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_aacbbe9d585a81c84e4f6c28', 'The approved manuscript preview has no replacement to apply.'))
  assertMcpAuthorization(auth)
  return plan
}

export async function applyMcpManuscriptReplacement(
  owner: Owner, auth: McpAuthorization, operationId: string, input: SourceInput,
  plan: Awaited<ReturnType<typeof prepareMcpManuscriptReplacement>>,
) {
  await assertMcpManuscriptSource(owner, auth, input, plan.sourceRevision)
  const result = await commitAuthorTextChangesV1({
    scope: owner.scope, worldGroupId: null, changes: plan.changes,
    createSnapshot: (projectId, label, type) => useBackupStore.getState().createSnapshot(
      projectId, label, type, owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }),
    label: getProjectCopy().text('/source_eed17203eb9facb5b8c5b1a5'),
    registeredReplacement: true,
    authorization: {
      operationId,
      assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction),
      async assertReviewedChange(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        if ((await readSource(owner, input)).revision !== plan.sourceRevision) throw changed()
      },
    },
  }).catch(error => {
    if (error instanceof Error && error.message.startsWith('资料已变化，请重新预览')) throw changed()
    throw error
  })
  const actual = await readMcpCommittedTextEdit(owner, operationId)
  if (!actual || actual.snapshotId !== result.snapshotId) throw new ProjectCopyError('/source_aa6fdb4fe897da8c84064460', 'The saved manuscript replacement could not be verified.')
  await useChapterStore.getState().loadAll(owner.scope).catch(() => undefined)
  return actual
}
