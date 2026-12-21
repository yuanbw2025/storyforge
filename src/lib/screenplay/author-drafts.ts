import { getProjectCopy } from '../../i18n/project-copy-browser'
import type { Transaction } from 'dexie'
import { candidateDraftItemKeysV1 } from '../agent/candidate-draft-coordinator'
import { readWorkAuthorDraftEventsV1, writeWorkAuthorDraftEventV1 } from '../authoring/work-author-drafts'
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

export function encodeScreenplayCandidateDraftV1(text: string, keys: readonly string[]) {
  return JSON.stringify({ text, keys })
}

export function screenplayAuthorDraftChannelV1(key: string) {
  return { purpose: 'screenplay-author-draft:' + key, title: getProjectCopy().text('/source_a26174217d3614ae8caf974d') }
}

/** Author working text, never confirmed Canon; reuses registered Work-owned event lifecycle. */
export async function readScreenplayAuthorDraft(scope: WorkspaceScope, key: string, transaction?: Transaction): Promise<string | null> {
  const rows = await readWorkAuthorDraftEventsV1(scope, screenplayAuthorDraftChannelV1(key).purpose, transaction)
  return rows[rows.length - 1]?.content ?? null
}
export async function saveScreenplayAuthorDraft(scope: WorkspaceScope, key: string, content: string, transaction?: Transaction) {
  await writeWorkAuthorDraftEventV1(scope, screenplayAuthorDraftChannelV1(key), content, transaction)
}
