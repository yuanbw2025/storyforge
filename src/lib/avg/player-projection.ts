import { getProjectCopy } from '../../i18n/project-copy-browser'
import type { FrozenNarrativeChoice, ProductRuntimeState } from '../types'

export function splitAttributedText(text: string): { speaker: string; text: string } | null {
  const match = text.match(/^【([^】]+)】\s*([\s\S]*)$/)
  return match ? { speaker: match[1].trim(), text: match[2].trimStart() } : null
}

export function projectAvgLegacyHistoryV1(state: ProductRuntimeState, speakerNames: Record<string, string>) {
  return (state.narrative?.beats ?? []).filter(beat => state.presentation?.readBeatKeys.includes(beat.beatKey)).map((beat, index) => {
    const attributed = splitAttributedText(beat.text)
    const speaker = beat.kind === 'dialogue' ? speakerNames[beat.speakerKey ?? ''] ?? attributed?.speaker ?? getProjectCopy().text('/source_dac7876083ddd5574db9e56d') : attributed?.speaker ?? getProjectCopy().text('/source_d7ccc83c58b44901a7d25417')
    return { index, kind: 'line' as const, beatKey: beat.beatKey, speaker, text: attributed?.text ?? beat.text }
  })
}

/** Shared by the in-app player and other author-authorized player views. */
export function projectAvgPlaybackV1(narrative: ProductRuntimeState['narrative'], presentation: ProductRuntimeState['presentation']) {
  const currentNode = narrative?.nodes.find(item => item.key === narrative.currentNodeKey)
  const beats = (narrative?.beats ?? []).filter(beat => beat.nodeKey === narrative?.currentNodeKey)
    .sort((left, right) => left.order - right.order)
  const reachedBeatKey = presentation?.currentNodeKey === narrative?.currentNodeKey ? presentation?.currentBeatKey : null
  const reachedIndex = reachedBeatKey ? beats.findIndex(beat => beat.beatKey === reachedBeatKey) : -1
  const currentBeat = beats[reachedIndex + 1] ?? null
  const choices = [...new Set(narrative?.visibleChoiceKeys ?? [])]
    .map(key => narrative?.choices?.find(item => item.choiceKey === key)).filter((item): item is FrozenNarrativeChoice => !!item)
  return { currentNode, beats, reachedIndex, currentBeat, choices }
}
