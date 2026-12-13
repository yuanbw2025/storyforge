import { builtinStoryBeatText, type BuiltinStory } from './builtin-story-copy'
import { useProjectCopy } from './project-copy-react'

export function useBuiltinStoryCopy(story: BuiltinStory) {
  const copy = useProjectCopy()
  return (beat: Parameters<typeof builtinStoryBeatText>[1]) => builtinStoryBeatText(story, beat, copy)
}
