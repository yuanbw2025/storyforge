import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useChapterStore } from '../../stores/chapter'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { isChapterPerspectiveCharacter } from '../chapters/perspective'
import { db } from '../db/schema'
import { resolveCanonicalOutlineAncestry } from '../outline/canonical-outline-walk'
import type { Chapter, OutlineNode } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, assertMcpNarrativeWorkbenchOwner, describeMcpChapter, readMcpChapter, readOwnedMcpNovelChapter } from './chapters'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type ChangePerspective = McpToolArguments['storyforge_work_chapter_perspective_change']
export type ChapterPerspectiveCharacter = { characterId: number; name: string }
const perspectiveTables = [db.chapters, db.outlineNodes, db.characters]

function changedPerspective() {
  return new McpActionError('conflict', new ProjectCopyText('/source_d06099ec42f5d0e9628d6452', 'The chapter or the reviewed character changed. Read the current perspective and request a new review.'))
}

async function readPerspective(owner: WorkspaceOwnershipResolution, chapter: Chapter, proposedId = chapter.perspectiveCharacterId ?? null) {
  const { scope } = owner
  const [project, outlines] = await Promise.all([
    db.projects.get(scope.projectId), readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
  ])
  const byId = new Map(outlines.flatMap(node => node.id == null ? [] : [[node.id, node] as const]))
  if (!project || byId.get(chapter.outlineNodeId)?.type !== 'chapter') throw changedPerspective()
  let worldGroupId: number | null = null
  if (project.enableMultiWorld) {
    try { worldGroupId = resolveCanonicalOutlineAncestry(chapter.outlineNodeId, byId).worldGroupId }
    catch { throw changedPerspective() }
  }
  const readCharacter = async (id: number | null): Promise<ChapterPerspectiveCharacter | null> => {
    if (id == null) return null
    const character = await db.characters.get(id)
    if (!character || !await assertRecordInScope(scope, 'characters', character, { owner: 'world' })
      || !isChapterPerspectiveCharacter(character, project.enableMultiWorld, worldGroupId)) return null
    return { characterId: id, name: character.name }
  }
  const currentId = chapter.perspectiveCharacterId ?? null
  const currentRead = readCharacter(currentId)
  const [current, proposed] = await Promise.all([currentRead, proposedId === currentId ? currentRead : readCharacter(proposedId)])
  return { current, proposed, worldGroupId, multiWorldEnabled: !!project.enableMultiWorld }
}

function reviewRevision(chapter: Chapter, perspective: Awaited<ReturnType<typeof readPerspective>>) {
  return hashCanonicalValueInTransactionV1({ chapter: describeMcpChapter(chapter), ...perspective })
}

export async function getMcpChapterPerspective(owner: WorkspaceOwnershipResolution, chapterId: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return db.transaction('r', scopeTransactionTables(...perspectiveTables), async () => {
    const chapter = await readOwnedMcpNovelChapter(owner, chapterId)
    const { current, worldGroupId, multiWorldEnabled } = await readPerspective(owner, chapter)
    return { chapter: describeMcpChapter(chapter), perspective: current, worldGroupId, multiWorldEnabled }
  })
}

export async function prepareMcpChapterPerspective(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: ChangePerspective) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return db.transaction('r', scopeTransactionTables(...perspectiveTables, db.shortNovelProductions), async transaction => {
    await assertMcpEditableNovel(auth, owner, transaction)
    const { chapter } = await readMcpChapter(owner, input)
    if ((chapter.perspectiveCharacterId ?? null) === input.characterId) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_b1b85b1040b931967507c9f0', 'The chapter already has this perspective.'))
    }
    const perspective = await readPerspective(owner, chapter, input.characterId)
    if (input.characterId !== null && !perspective.proposed) throw mcpUnavailable()
    const name = (character: ChapterPerspectiveCharacter | null) => character ? `${character.name} (#${character.characterId})` : new ProjectCopyText('/source_77ab1665b9e4200686a9b65e', '不指定视角')
    return {
      field: { label: ((p0) => new ProjectCopyText('/source_3e46916055430ab3754b4fad', `${p0} · 叙事视角角色`, { p0 }))(chapter.title), value: name(perspective.current), proposed: name(perspective.proposed) },
      approval: { revision: reviewRevision(chapter, perspective), current: perspective.current, proposed: perspective.proposed },
    }
  })
}

export async function commitMcpChapterPerspective(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: ChangePerspective,
  approved: Awaited<ReturnType<typeof prepareMcpChapterPerspective>>['approval'], operation: { id: string; expiresAt: number }) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return applyMcpWorkEditWithReceipt(async () => {
    const result = await recoverMcpWorkEdit(auth, operation.id)
    return result?.change === 'set-chapter-perspective' ? result : undefined
  }, () => useChapterStore.getState().updateChapter(input.chapterId, { perspectiveCharacterId: input.characterId }, {
    scope: owner.scope, changePerspective: true,
    authority: {
      tables: [db.outlineNodes, db.characters, db.shortNovelProductions, db.workNoteOperationReceipts],
      async before(current, transaction) {
        guardMcpTransaction(auth, transaction)
        await assertMcpEditableNovel(auth, owner, transaction)
        if (!current || describeMcpChapter(current).expectedRevision !== input.expectedRevision) throw changedPerspective()
        const perspective = await readPerspective(owner, current, input.characterId)
        if (reviewRevision(current, perspective) !== approved.revision) throw changedPerspective()
      },
      record: (saved, transaction) => recordMcpWorkEdit(auth, transaction, operation, {
        change: 'set-chapter-perspective', previousPerspective: approved.current,
        perspective: approved.proposed, chapter: describeMcpChapter(saved),
      }),
    },
  }))
}
