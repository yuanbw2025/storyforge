import { ProjectCopyText as SfProjectCopyText, formatProjectCopyText, ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
export interface TextAdventureNarrativeLocationPlanEntryV1 {
  sceneIndex: number
  locationIndex: number
  locationOrdinal: number
}

/**
 * Spread the ordered mainline scene spine monotonically across the ordered
 * authored locations. A location may own several fine-grained scenes, but a
 * late scene can never wrap back into an earlier location.
 */
export function planTextAdventureNarrativeLocationsV1(
  sceneCount: number,
  locationCount: number,
): TextAdventureNarrativeLocationPlanEntryV1[] {
  if (!Number.isInteger(sceneCount) || sceneCount < 1) {
    throw new SfProjectCopyError("/source_e44e2d0e03907ae8be46b52b", '[text-adventure-location-plan] sceneCount 必须是正整数')
  }
  if (!Number.isInteger(locationCount) || locationCount < 1) {
    throw new SfProjectCopyError("/source_98f0b9590985ae892390de18", '[text-adventure-location-plan] locationCount 必须是正整数')
  }
  return Array.from({ length: sceneCount }, (_, sceneIndex) => {
    const locationIndex = Math.min(
      locationCount - 1,
      Math.floor(sceneIndex * locationCount / sceneCount),
    )
    return { sceneIndex, locationIndex, locationOrdinal: locationIndex + 1 }
  })
}

function assignedLocationTitleByNodeV1(
  nodes: readonly FrozenProductNarrativeNode[],
  locationTitles: readonly string[],
): Map<string, string> {
  const sceneNodes = nodes.filter(node => node.kind !== 'ending')
  if (!sceneNodes.length || !locationTitles.length) return new Map()
  const plan = planTextAdventureNarrativeLocationsV1(sceneNodes.length, locationTitles.length)
  return new Map(sceneNodes.map((node, index) => [
    node.key, locationTitles[plan[index].locationIndex],
  ]))
}

function escapedLocationTitleV1(title: string): string {
  return title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** A source location may be named as the place being crossed or left, but it
 * cannot be presented as the destination of an edge whose frozen target is
 * elsewhere. This is a deterministic registered-place guard, not a general
 * natural-language classifier. */
function choiceNamesLocationAsDestinationV1(copy: string, title: string): boolean {
  const escaped = escapedLocationTitleV1(title)
  return new RegExp(`(?:前往|赶往|去往|进入|抵达|回到|返回|走向|奔赴|驶向|航向|去|到)\\s*${escaped}`, 'i').test(copy)
    || new RegExp(`${escaped}[^。！？；\\n]{0,20}(?:作为|当成|是)[^。！？；\\n]{0,12}目的地`, 'i').test(copy)
    || new RegExp(`(?:把|将)[^。！？；\\n]{0,12}${escaped}[^。！？；\\n]{0,12}(?:作为|当成)[^。！？；\\n]{0,12}目的地`, 'i').test(copy)
}

/**
 * A Choice's frozen target node is authoritative. If generated copy names a
 * different registered location, replace only those location titles. For a
 * real cross-location edge that names no location, append one deterministic
 * transition sentence. The graph, action identity and effects never change.
 */
export function canonicalizeTextAdventureChoiceLocationsV1(input: {
  nodes: readonly FrozenProductNarrativeNode[]
  choices: readonly FrozenNarrativeChoice[]
  locationTitles: readonly string[]
  instructionLocale?: LangCode
}): FrozenNarrativeChoice[] {
  const assignedTitleByNode = assignedLocationTitleByNodeV1(input.nodes, input.locationTitles)
  return input.choices.map(choice => {
    const expectedTitle = assignedTitleByNode.get(choice.targetNodeKey)
    if (!expectedTitle) return { ...choice }
    const sourceTitle = assignedTitleByNode.get(choice.sourceNodeKey)
    const copy = `${choice.text}\n${choice.description}`
    const mentionsExpectedTitle = copy.includes(expectedTitle)
    const allowsSourceOrigin = sourceTitle != null
      && mentionsExpectedTitle
      && copy.includes(sourceTitle)
      && !choiceNamesLocationAsDestinationV1(copy, sourceTitle)
    const conflictingTitles = [...input.locationTitles]
      .filter(title => title !== expectedTitle
        && copy.includes(title)
        // A complete A -> B transition may legitimately name both where the
        // player departs and where they arrive. Source-only copy is still
        // repaired below because it fails to name the frozen destination.
        && !(allowsSourceOrigin && title === sourceTitle))
      .sort((left, right) => right.length - left.length)
    const replace = (value: string) => conflictingTitles.reduce(
      (current, title) => current.split(title).join(expectedTitle), value,
    )
    const text = replace(choice.text)
    let description = replace(choice.description)
    if (sourceTitle !== expectedTitle && !`${text}\n${description}`.includes(expectedTitle)) {
      const transition = formatProjectCopyText(input.instructionLocale, '/source_a6b102d075da6bd852e29fa8', `选择后立即进入${expectedTitle}。`, { p0: expectedTitle })
      description = [description, transition].filter(Boolean).join('\n')
    }
    return { ...choice, text, description }
  })
}

export function validateTextAdventureNarrativeLocationPlanV1(input: {
  nodes: FrozenProductNarrativeNode[]
  beats: FrozenNarrativeBeat[]
  choices: FrozenNarrativeChoice[]
  locationTitles: string[]
}): string[] {
  return textAdventureNarrativeLocationDiagnosticsV1(input).map(item => item.original)
}

export function textAdventureNarrativeLocationDiagnosticsV1(input: {
  nodes: FrozenProductNarrativeNode[]
  beats: FrozenNarrativeBeat[]
  choices: FrozenNarrativeChoice[]
  locationTitles: string[]
}): SfProjectCopyText[] {
  const sceneNodes = input.nodes.filter(node => node.kind !== 'ending')
  if (!sceneNodes.length || !input.locationTitles.length) return []
  const beatsByNode = new Map<string, string[]>()
  for (const beat of input.beats) {
    beatsByNode.set(beat.nodeKey, [...(beatsByNode.get(beat.nodeKey) ?? []), beat.text])
  }
  const errors: SfProjectCopyText[] = []
  const assignedTitleByNode = assignedLocationTitleByNodeV1(input.nodes, input.locationTitles)
  sceneNodes.forEach(node => {
    const expectedTitle = assignedTitleByNode.get(node.key)!
    const authoredText = [node.title, node.summary, ...(beatsByNode.get(node.key) ?? [])].join('\n')
    if (!authoredText.includes(expectedTitle)) {
      errors.push(((p0, p1) => new SfProjectCopyText('/source_54e938cdad78a3d4b843be59', `${p0} 必须明确出现地点锚点「${p1}」`, { p0, p1 }))(String(node.key), String(expectedTitle)))
    }
  })
  for (const choice of input.choices) {
    if (!assignedTitleByNode.has(choice.targetNodeKey)) continue
    const mentionedLocations = input.locationTitles.filter(title => (
      choice.text.includes(title) || choice.description.includes(title)
    ))
    const expectedTitle = assignedTitleByNode.get(choice.targetNodeKey)!
    const sourceTitle = assignedTitleByNode.get(choice.sourceNodeKey)
    const mentionsExpectedTitle = mentionedLocations.includes(expectedTitle)
    const copy = `${choice.text}\n${choice.description}`
    const allowsSourceOrigin = sourceTitle != null
      && mentionsExpectedTitle
      && !choiceNamesLocationAsDestinationV1(copy, sourceTitle)
    const conflictingTitles = mentionedLocations.filter(title => (
      title !== expectedTitle && !(allowsSourceOrigin && title === sourceTitle)
    ))
    if (conflictingTitles.length > 0) {
      errors.push(((p0, p1, p2) => new SfProjectCopyText('/source_69dcce8b81680083d1a63aa8', `${p0} 提到「${p1}」但目标节点位于「${p2}」`, { p0, p1, p2 }))(String(choice.choiceKey), String(conflictingTitles.join('、')), String(expectedTitle)))
      continue
    }
    if (sourceTitle !== expectedTitle && !mentionsExpectedTitle) {
      errors.push(((p0, p1) => new SfProjectCopyText('/source_ca101457f5af68aa292e2057', `${p0} 跨地点转场必须明确目标地点「${p1}」`, { p0, p1 }))(String(choice.choiceKey), String(expectedTitle)))
    }
  }
  return errors
}
import type { FrozenNarrativeBeat, FrozenNarrativeChoice, FrozenProductNarrativeNode } from '../types'
