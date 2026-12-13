import * as aphelion from '../lib/aphelion/definition'
import * as tidemark from '../lib/tidemark/definition'
import type { FrozenNarrativeChoice } from '../lib/types'
import type { ProjectCopyKey } from './project-copy-core.mjs'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { ProjectCopyText } from './project-copy-value'
import keys from './builtin-game-copy-keys.json'

export type BuiltinGame = 'aphelion' | 'tidemark'
type DisplayProperty = 'name' | 'role' | 'title' | 'description' | 'subtitle' | 'reason' | 'hint'
type LocalizedMetadata<T> = T extends readonly string[] ? readonly string[]
  : T extends readonly (infer V)[] ? readonly LocalizedMetadata<V>[]
  : T extends object ? { readonly [K in keyof T]: K extends DisplayProperty ? string : LocalizedMetadata<T[K]> } : T
const originals = {
  aphelion: { CAST: aphelion.CAST, PLACES: aphelion.PLACES, CHAPTERS: aphelion.CHAPTERS, SCENES: aphelion.SCENES,
    ALL_SCENES: aphelion.ALL_SCENES, ENDINGS: aphelion.ENDINGS, CLUES: aphelion.CLUES, PUZZLES: aphelion.PUZZLES },
  tidemark: { CAST: tidemark.CAST, PLACES: tidemark.PLACES, CHAPTERS: tidemark.CHAPTERS, SCENES: tidemark.SCENES,
    ENDINGS: tidemark.ENDINGS, CLUES: tidemark.CLUES },
}
export type BuiltinGameMetadata<G extends BuiltinGame> = LocalizedMetadata<(typeof originals)[G]>
type Recipe = { key: ProjectCopyKey; sourceHash: string; parameters: Record<string, { key: ProjectCopyKey }> }
type Copy = { text(key: ProjectCopyKey, params?: Record<string, string>): string }
const projection = keys as unknown as {
  metadata: Record<BuiltinGame, Record<string, Recipe>>
  choices: Record<BuiltinGame, Record<string, Partial<Record<ChoiceField, Recipe | null>>>>
}
export type ChoiceField = 'text' | 'description' | 'unavailableReason'
const choiceFields: readonly ChoiceField[] = ['text', 'description', 'unavailableReason']

/** Only imported project metadata is addressable; no author objects enter. */
export function builtinMetadataMessage(game: BuiltinGame, pointer: string): ProjectCopyText | undefined {
  const recipe = projection.metadata[game][pointer]
  if (!recipe) return undefined
  let value: unknown = originals[game]
  for (const part of pointer.slice(1).split('/')) value = value && typeof value === 'object' ? Reflect.get(value, part) : undefined
  if (typeof value !== 'string' || Object.keys(recipe.parameters).length || messageCatalogSourceHash(value) !== recipe.sourceHash) throw Error('I18N_BUILTIN_METADATA_SOURCE_CHANGED')
  return ProjectCopyText.fromTransferV1(recipe.key, value, {})
}

function render(recipe: Recipe, copy: Copy): string {
  return copy.text(recipe.key, Object.fromEntries(Object.entries(recipe.parameters).map(([name, value]) => [name, copy.text(value.key)])))
}

/** Only the project's imported fixed metadata is cloned. IDs, geometry,
 * conditions and original definitions stay unchanged; no author data enters. */
export function builtinGameMetadata<G extends BuiltinGame>(game: G, copy: Copy): BuiltinGameMetadata<G> {
  const result: object = JSON.parse(JSON.stringify(originals[game]))
  for (const [pointer, recipe] of Object.entries(projection.metadata[game])) {
    const parts = pointer.slice(1).split('/').map(p => p.replace(/~1/g, '/').replace(/~0/g, '~'))
    let parent = result
    for (const part of parts.slice(0, -1)) {
      const next: unknown = Reflect.get(parent, part)
      if (!next || typeof next !== 'object') throw Error('I18N_BUILTIN_METADATA_SOURCE_CHANGED')
      parent = next
    }
    const property = parts[parts.length - 1], source: unknown = Reflect.get(parent, property)
    if (typeof source !== 'string' || messageCatalogSourceHash(source) !== recipe.sourceHash) throw Error('I18N_BUILTIN_METADATA_SOURCE_CHANGED')
    Reflect.set(parent, property, render(recipe, copy))
  }
  return result as BuiltinGameMetadata<G>
}

/** Known fixed choice copy only; edited or external values remain verbatim. */
export function builtinChoiceText(game: BuiltinGame, choiceKey: string, field: ChoiceField, value: string | undefined, copy: Copy): string {
  if (value === undefined) return ''
  const recipe = projection.choices[game][choiceKey]?.[field]
  return recipe && messageCatalogSourceHash(value) === recipe.sourceHash ? render(recipe, copy) : value
}

export function builtinChoiceCopy<T extends Pick<FrozenNarrativeChoice, 'choiceKey' | ChoiceField>>(game: BuiltinGame, choice: T, copy: Copy): T {
  return { ...choice, ...Object.fromEntries(choiceFields.map(field => [field, builtinChoiceText(game, choice.choiceKey, field, choice[field], copy)])) }
}
