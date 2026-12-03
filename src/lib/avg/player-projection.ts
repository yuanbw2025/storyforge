import type { FrozenNarrativeChoice, ProductRuntimeState } from '../types'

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
