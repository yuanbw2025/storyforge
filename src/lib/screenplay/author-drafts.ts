import type { Transaction } from 'dexie'
import { candidateDraftItemKeysV1 } from '../agent/candidate-draft-coordinator'
import { appendAgentEvent, getOrCreateAgentConversation, readActiveAgentConversationV1, readAgentEvents } from '../agent/conversation-channel'
import type { ScreenplayScene, WorkspaceScope } from '../types'

export function editableScreenplaySceneV1(scene: ScreenplayScene) {
  const { planSectionKey, episodeNumber, sceneNumber, intExt, location, timeOfDay, summary, estimatedSeconds, sourceUnitIds, blocks, status } = scene
  return { planSectionKey, episodeNumber, sceneNumber, intExt, location, timeOfDay, summary, estimatedSeconds, sourceUnitIds, blocks, status }
}

export function portableScreenplaySceneDraftV1(scene: ScreenplayScene) {
  const { sourceUnitIds: _sourceIds, blocks, ...body } = editableScreenplaySceneV1(scene)
  return { ...body, blocks: blocks.map(block => {
    if (block.type !== 'character') return block
    const { characterId: _characterId, ...cue } = block
    return cue
  }) }
}

export function restoreScreenplaySceneDraftV1(scene: ScreenplayScene, draft: ReturnType<typeof portableScreenplaySceneDraftV1>): ScreenplayScene {
  const blocks = draft.blocks.map(block => {
    const current = scene.blocks.find(row => row.id === block.id)
    return block.type === 'character' && current?.type === 'character' ? { ...block, characterId: current.characterId } : block
  })
  return { ...scene, ...editableScreenplaySceneV1({ ...scene, ...draft }), sourceUnitIds: scene.sourceUnitIds, blocks }
}

export function screenplaySceneDraftKeyV1(scene: ScreenplayScene) {
  return `scene:${scene.stableKey}:r${scene.revision}`
}

export function screenplayCandidateDraftKeyV1(candidate: { stage: string; modelOutputHash: string; adaptationRevision: number }) {
  return `candidate:${candidate.stage}:${candidate.modelOutputHash}:${candidate.adaptationRevision}`
}

export function readScreenplayCandidateDraftV1(savedText: string | null, original: unknown) {
  const draft = savedText ? JSON.parse(savedText) as { text?: string; keys?: string[] } | null : null
  return { text: draft?.text ?? JSON.stringify(original, null, 2), keys: draft?.keys ?? candidateDraftItemKeysV1(original) }
}

/** Author working text, never confirmed Canon; reuses registered Work-owned event lifecycle. */
export async function readScreenplayAuthorDraft(scope: WorkspaceScope, key: string, transaction?: Transaction): Promise<string | null> {
  const conversation = await readActiveAgentConversationV1(scope, `screenplay-author-draft:${key}`, null, transaction)
  if (conversation?.id == null) return null
  const rows = await readAgentEvents(conversation.id, scope, transaction)
  return rows.length ? rows[rows.length-1].content : null
}
export async function saveScreenplayAuthorDraft(scope: WorkspaceScope, key: string, content: string, transaction?: Transaction) {
  const conversation = await getOrCreateAgentConversation({ projectId:scope.projectId, scope, worldGroupId:null, purpose:`screenplay-author-draft:${key}`, title:'剧本编辑草稿' }, transaction)
  await appendAgentEvent({projectId:scope.projectId,scope,conversationId:conversation.id!,kind:'message',role:'user',content}, transaction)
}
