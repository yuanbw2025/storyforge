import type { FrozenNarrativeBeat } from '../lib/types'
import type { ProjectCopyKey } from './project-copy-core.mjs'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import keys from './builtin-story-copy-keys.json'

export type BuiltinStory = 'aphelion' | 'tidemark'
type DisplayBeat = Pick<FrozenNarrativeBeat, 'beatKey' | 'nodeKey' | 'speakerKey' | 'kind' | 'text' | 'order'>
type Entry = { key: string; sourceHash: string; nodeKey: string; speakerKey: string | null; order: number }
const stories: Readonly<Record<BuiltinStory, Readonly<Record<string, Entry>>>> = keys.stories

/** Display only the shipped, unchanged beat. Never alter a Release or a save.
 * Unknown/edited content retains its original text, in any language. */
export function builtinStoryBeatText(
  story: BuiltinStory,
  beat: DisplayBeat | undefined,
  copy: { text(key: ProjectCopyKey): string },
): string {
  if (!beat) return ''
  const entry = stories[story][beat.beatKey]
  if (!entry || beat.nodeKey !== entry.nodeKey || beat.speakerKey !== entry.speakerKey || beat.order !== entry.order
    || beat.kind !== (entry.speakerKey === null ? 'narration' : 'dialogue')
    || messageCatalogSourceHash(beat.text) !== entry.sourceHash) return beat.text
  return copy.text(entry.key as ProjectCopyKey)
}
