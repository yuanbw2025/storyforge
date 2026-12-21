import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  FrozenNarrativeBeat,
  FrozenProductNarrativeNode,
  FrozenNarrativeChoice,
  ProductProductionBriefV3,
} from '../types'
import { planTextAdventureNarrativeLocationsV1 } from './narrative-location-plan'

const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_4fd85d528dfb788f4d681c66", `[text-adventure-scene-script] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const normalized = [...expected].sort()
  if (actual.length !== normalized.length || normalized.some((key, index) => key !== actual[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function array(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): unknown[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_8e3231629b05b4c3482cf1b0",`${sfDetailP03} 数量无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function boundedString(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string {
  if (typeof value !== 'string' || value.length > maximum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function nullableText(value: unknown, label: string | SfProjectCopyFragment, maximum = 200): string | null {
  if (value === null) return null
  return text(value, label, maximum)
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = text(value, label, 200)
  if (!STABLE_KEY.test(parsed)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP06} 不是稳定 key`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return parsed
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP07)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP07} 无效`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return Number(value)
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_4cf67ba1216c2dd752c87a4f",`${sfDetailP08} 枚举无效`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return value as T
}

function visibleUnits(value: string): number {
  const cjk = value.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)?.length ?? 0
  const latin = value.match(/[\p{L}\p{N}]+/gu)?.filter(token => (
    !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(token)
  )).length ?? 0
  return cjk + latin
}

function narrativeProseOutsideQuotes(value: string, locationTitles: readonly string[] = []): string {
  const withoutQuotes = value
    .replace(/「[^」\n]*」/gu, '')
    .replace(/『[^』\n]*』/gu, '')
    .replace(/“[^”\n]*”/gu, '')
    .replace(/‘[^’\n]*’/gu, '')
    .replace(/"[^"\n]*"/gu, '')
    .replace(/'[^'\n]*'/gu, '')
  return locationTitles.reduce(
    (prose, title) => prose.split(title).join(''),
    withoutQuotes,
  )
}

function projectPlayerNameToSecondPersonInSummary(input: {
  locale?: LangCode
  value: string
  playerName?: string
  locationTitles?: readonly string[]
}): string {
  const playerName = input.playerName?.trim() ?? ''
  if (!playerName) return input.value
  const protectedSpans: Array<{ start: number; end: number }> = []
  const quotedSpanPattern = /「[^」\n]*」|『[^』\n]*』|“[^”\n]*”|‘[^’\n]*’|"[^"\n]*"|'[^'\n]*'/gu
  for (const match of input.value.matchAll(quotedSpanPattern)) {
    protectedSpans.push({ start: match.index, end: match.index + match[0].length })
  }
  for (const title of input.locationTitles ?? []) {
    if (!title) continue
    let offset = 0
    while (offset < input.value.length) {
      const start = input.value.indexOf(title, offset)
      if (start < 0) break
      protectedSpans.push({ start, end: start + title.length })
      offset = start + Math.max(1, title.length)
    }
  }
  const mergedSpans = protectedSpans
    .sort((left, right) => left.start - right.start || left.end - right.end)
    .reduce<Array<{ start: number; end: number }>>((spans, current) => {
      const last = spans[spans.length - 1]
      if (!last || current.start > last.end) spans.push({ ...current })
      else last.end = Math.max(last.end, current.end)
      return spans
    }, [])
  const rewrite = (value: string) => value
    .split(`${playerName}的`).join(formatProjectCopyText(input.locale, '/source_c84459f0729f445c3ec28740', '你的'))
    .split(playerName).join(formatProjectCopyText(input.locale, '/source_b759182aa16e08708bd19acb', '你'))
  let cursor = 0
  let projected = ''
  for (const span of mergedSpans) {
    projected += rewrite(input.value.slice(cursor, span.start))
    projected += input.value.slice(span.start, span.end)
    cursor = span.end
  }
  projected += rewrite(input.value.slice(cursor))
  return projected
}

export interface TextAdventureNarrativeSkeletonEdgeV1 {
  choiceKey: string
  sourceNodeKey: string
  targetNodeKey: string
  order: number
}

export interface TextAdventureNarrativeSkeletonV1 {
  sceneKeys: string[]
  endingKeys: string[]
  edges: TextAdventureNarrativeSkeletonEdgeV1[]
  statefulDecisionSceneKeys: string[]
  statefulDecisionSceneCount: number
}

function textAdventureThreeActSceneCountsV1(sceneCount: number): [number, number, number] {
  const base = Math.floor(sceneCount / 3)
  const extra = sceneCount % 3
  return [0, 1, 2].map(index => base + (index < extra ? 1 : 0)) as [number, number, number]
}

function distributedStatefulDecisionSceneKeysV1(
  sceneKeys: readonly string[],
  requestedCount: number,
): string[] {
  // Two later scenes are reserved for every decision so each option can carry
  // the minimum two observable echoes required by the arc-plan contract.
  const lastEligibleIndex = sceneKeys.length - 3
  if (requestedCount <= 0 || lastEligibleIndex < 0) return []
  const decisionCount = Math.min(requestedCount, lastEligibleIndex + 1)
  const actCounts = textAdventureThreeActSceneCountsV1(sceneKeys.length)
  let actStart = 0
  const eligibleIndicesByAct = actCounts.map(count => {
    const indices = Array.from({ length: count }, (_, localIndex) => actStart + localIndex)
      .filter(index => index <= lastEligibleIndex)
    actStart += count
    return indices
  })
  const quotas = [0, 0, 0]
  let remaining = decisionCount
  // When fewer than three decisions are requested, first/last-act priority
  // still spans the widest available story interval. Further rounds keep the
  // three acts balanced while respecting each act's eligible capacity.
  const actAllocationOrder = [0, 2, 1]
  while (remaining > 0) {
    let allocatedThisRound = false
    for (const actIndex of actAllocationOrder) {
      if (remaining === 0) break
      if (quotas[actIndex] >= eligibleIndicesByAct[actIndex].length) continue
      quotas[actIndex] += 1
      remaining -= 1
      allocatedThisRound = true
    }
    if (!allocatedThisRound) break
  }
  const decisionIndices = eligibleIndicesByAct.flatMap((eligibleIndices, actIndex) => {
    const quota = quotas[actIndex]
    if (quota === 0) return []
    return Array.from({ length: quota }, (_, slotIndex) => (
      eligibleIndices[Math.floor(slotIndex * eligibleIndices.length / quota)]
    ))
  }).sort((left, right) => left - right)
  return decisionIndices.map(index => sceneKeys[index])
}

export interface TextAdventureAssembledNarrativeArtifactV1 {
  schema: 'storyforge.product-narrative-artifact'
  version: 1
  moduleKind: 'main'
  moduleTitle: string
  entryNodeKey: string
  nodes: FrozenProductNarrativeNode[]
  beats: FrozenNarrativeBeat[]
  choices: FrozenNarrativeChoice[]
}

export function textAdventureNarrativeSkeletonV1(
  brief: ProductProductionBriefV3,
): TextAdventureNarrativeSkeletonV1 {
  if (!brief.textAdventure) fail(new SfProjectCopyText("/source_889515136a91270b7b11448a",'缺少文字冒险 Brief'))
  const sceneKeys = Array.from({ length: brief.textAdventure.narrative.targetSceneCount }, (_, index) => (
    `scene.${String(index + 1).padStart(3, '0')}`
  ))
  const endingKeys = Array.from({ length: brief.scale.targetEndingCount }, (_, index) => (
    `ending.${String(index + 1).padStart(3, '0')}`
  ))
  const requiredStatefulDecisions = Math.max(
    brief.scale.targetEndingCount - 1,
    brief.qualityProfile === 'commercial-candidate'
      ? Math.max(2, Math.ceil(brief.scale.targetPlayMinutes / 10)) : 1,
  )
  const statefulDecisionSceneKeys = distributedStatefulDecisionSceneKeysV1(
    sceneKeys,
    requiredStatefulDecisions,
  )
  const statefulDecisionSceneCount = statefulDecisionSceneKeys.length
  const statefulDecisionSceneKeySet = new Set(statefulDecisionSceneKeys)
  const edges: TextAdventureNarrativeSkeletonEdgeV1[] = []
  let choiceIndex = 0
  const add = (sourceNodeKey: string, targetNodeKey: string, order: number) => {
    choiceIndex += 1
    edges.push({
      choiceKey: `choice.${String(choiceIndex).padStart(3, '0')}`,
      sourceNodeKey, targetNodeKey, order,
    })
  }
  for (let index = 0; index < sceneKeys.length - 1; index += 1) {
    add(sceneKeys[index], sceneKeys[index + 1], 0)
    if (statefulDecisionSceneKeySet.has(sceneKeys[index])) add(sceneKeys[index], sceneKeys[index + 1], 1)
  }
  endingKeys.forEach((endingKey, index) => add(sceneKeys[sceneKeys.length - 1], endingKey, index))
  return { sceneKeys, endingKeys, edges, statefulDecisionSceneKeys, statefulDecisionSceneCount }
}

export function textAdventureActSceneKeysV1(brief: ProductProductionBriefV3, actIndex: number): string[] {
  if (!Number.isInteger(actIndex) || actIndex < 0 || actIndex > 2) fail(new SfProjectCopyText("/source_c6eb55c223b848b69dabf7dc",'actIndex 无效'))
  const { sceneKeys } = textAdventureNarrativeSkeletonV1(brief)
  const counts = textAdventureThreeActSceneCountsV1(sceneKeys.length)
  const start = counts.slice(0, actIndex).reduce((sum, count) => sum + count, 0)
  return sceneKeys.slice(start, start + counts[actIndex])
}

/**
 * Scene prose is deliberately produced in at most two bounded packets per act.
 * The split is derived from the frozen scene order, so retries never invent a
 * new boundary and the deterministic act assembler can prove completeness.
 */
export function textAdventureSceneScriptPartSceneKeysV1(
  brief: ProductProductionBriefV3,
  actIndex: number,
): string[][] {
  const sceneKeys = textAdventureActSceneKeysV1(brief, actIndex)
  if (sceneKeys.length <= 1) return [sceneKeys]
  const firstCount = Math.ceil(sceneKeys.length / 2)
  return [sceneKeys.slice(0, firstCount), sceneKeys.slice(firstCount)]
}

export interface TextAdventureSceneScriptBundleArtifactV1 {
  schema: 'storyforge.text-adventure-scene-script-bundle-artifact'
  version: 1
  actKey: string
  moduleTitle: string
  scenes: Array<{
    sceneKey: string
    title: string
    summary: string
    beats: Array<Omit<FrozenNarrativeBeat, 'nodeKey'>>
  }>
  choices: Array<{
    choiceKey: string
    sourceNodeKey: string
    targetNodeKey: string
    text: string
    description: string
    unavailableReason: string
    order: number
  }>
  endings: Array<{
    endingKey: string
    title: string
    summary: string
    beats: Array<Omit<FrozenNarrativeBeat, 'nodeKey'>>
  }>
}

function parseBeats(input: {
  value: unknown
  label: string
  allowedSpeakerKeys: ReadonlySet<string>
}): Array<Omit<FrozenNarrativeBeat, 'nodeKey'>> {
  const rows = array(input.value, input.label, 1, 80)
  const beats = rows.map((value, index) => {
    const item = record(value, sfCopyPath(["","[","]"],[sfCopyParameter(input.label),sfCopyParameter(index)]))
    exactKeys(
      item,
      item.order === undefined
        ? ['beatKey', 'kind', 'speakerKey', 'text']
        : ['beatKey', 'kind', 'speakerKey', 'text', 'order'],
      sfCopyPath(["","[","]"],[sfCopyParameter(input.label),sfCopyParameter(index)]),
    )
    const kind = enumValue(item.kind, ['narration', 'dialogue', 'action', 'system'] as const, sfCopyPath(["","[","].kind"],[sfCopyParameter(input.label),sfCopyParameter(index)]))
    const speakerKey = nullableText(item.speakerKey, sfCopyPath(["","[","].speakerKey"],[sfCopyParameter(input.label),sfCopyParameter(index)]))
    if (kind === 'dialogue') {
      if (!speakerKey || !input.allowedSpeakerKeys.has(speakerKey)) fail(((sfDetailP09,sfDetailP12)=>new SfProjectCopyText("/source_aebdbdb1780c3d83ca2a65c7",`${sfDetailP09}[${sfDetailP12}] dialogue speakerKey 无效`,{p0:sfDetailP09,p1:sfDetailP12}))(sfCopyParameter(input.label),sfCopyParameter(index)))
    } else if (speakerKey !== null) fail(((sfDetailP010,sfDetailP13)=>new SfProjectCopyText("/source_001991441ce665329f29c678",`${sfDetailP010}[${sfDetailP13}] 非对白 beat 不得设置 speakerKey`,{p0:sfDetailP010,p1:sfDetailP13}))(sfCopyParameter(input.label),sfCopyParameter(index)))
    return {
      beatKey: key(item.beatKey, sfCopyPath(["","[","].beatKey"],[sfCopyParameter(input.label),sfCopyParameter(index)])),
      kind,
      speakerKey,
      text: text(item.text, sfCopyPath(["","[","].text"],[sfCopyParameter(input.label),sfCopyParameter(index)])),
      // Array position is already canonical. Accepting an omitted cosmetic
      // order avoids another paid model call without inventing story content.
      order: item.order === undefined
        ? index
        : integer(item.order, sfCopyPath(["","[","].order"],[sfCopyParameter(input.label),sfCopyParameter(index)]), 0, 1_000),
    }
  })
  if (new Set(beats.map(beat => beat.beatKey)).size !== beats.length) fail(((sfDetailP011)=>new SfProjectCopyText("/source_d1d6e2128494fdd779867c2e",`${sfDetailP011} beatKey 重复`,{p0:sfDetailP011}))(sfCopyParameter(input.label)))
  const sorted = [...beats].sort((left, right) => left.order - right.order || left.beatKey.localeCompare(right.beatKey))
  if (sorted.some((beat, index) => beat !== beats[index])) fail(((sfDetailP012)=>new SfProjectCopyText("/source_7398726e004d67c959ed7e25",`${sfDetailP012} 必须按 order 稳定排序`,{p0:sfDetailP012}))(sfCopyParameter(input.label)))
  return beats
}

export function validateTextAdventureCommercialEndingNarrativeV1(input: {
  endingKey: string
  endingText: string
  beats: TextAdventureSceneScriptBundleArtifactV1['endings'][number]['beats']
  requiredConsequences: readonly string[]
  nonPlayerSpeakerKeys: readonly string[]
}): void {
  if (input.requiredConsequences.length < 2) fail(((sfDetailP013)=>new SfProjectCopyText("/source_57f57a98894b4d2420053e9e",`${sfDetailP013} 缺少冻结结局后果合同`,{p0:sfDetailP013}))(sfCopyParameter(input.endingKey)))
  const missingConsequences = input.requiredConsequences.filter(consequence => (
    !input.endingText.includes(consequence)
  ))
  if (missingConsequences.length > 0) {
    fail(((sfDetailP014,sfDetailP14)=>new SfProjectCopyText("/source_29967d2e34a08ce6c9e92f76",`${sfDetailP014} 未兑现冻结结局后果:${sfDetailP14}`,{p0:sfDetailP014,p1:sfDetailP14}))(sfCopyParameter(input.endingKey),sfCopyParameter(missingConsequences.join('、'))))
  }
  const nonPlayerSpeakerKeys = new Set(input.nonPlayerSpeakerKeys)
  if (!input.beats.some(beat => (
    beat.kind === 'dialogue' && beat.speakerKey != null
    && nonPlayerSpeakerKeys.has(beat.speakerKey)
  ))) {
    fail(((sfDetailP015)=>new SfProjectCopyText("/source_d604133a7a1fdb76fb34db0d",`${sfDetailP015} 缺少正式 NPC 的角色回响`,{p0:sfDetailP015}))(sfCopyParameter(input.endingKey)))
  }
}

export function parseTextAdventureSceneScriptBundleArtifactV1(input: {
  value: unknown
  brief: ProductProductionBriefV3
  actIndex: number
  allowedSpeakerKeys: readonly string[]
  sceneSpeakerKeys?: Readonly<Record<string, readonly string[]>>
  playerName?: string
  characterAliasesByKey?: Readonly<Record<string, readonly string[]>>
  locationTitles: readonly string[]
  expectedModuleTitle: string
  sceneTitles: Readonly<Record<string, string>>
  endingTitles: Readonly<Record<string, string>>
  endingConsequences?: Readonly<Record<string, readonly string[]>>
  nonPlayerSpeakerKeys?: readonly string[]
  expectedSceneKeys?: readonly string[]
}): TextAdventureSceneScriptBundleArtifactV1 {
  if (!input.brief.textAdventure) fail(new SfProjectCopyText("/source_eeaddc77bf1f52c5e526604e",'分场脚本缺少文字冒险 Brief'))
  if (input.locationTitles.length < 1) fail(new SfProjectCopyText("/source_0da38ce7f1d8be2e03ce11f8",'分场脚本缺少已冻结地点'))
  const row = record(input.value, 'sceneScriptBundle')
  exactKeys(row, [
    'schema', 'version', 'actKey', 'moduleTitle', 'scenes',
    ...(row.choices === undefined ? [] : ['choices']),
    ...(row.endings === undefined ? [] : ['endings']),
  ], 'sceneScriptBundle')
  if (row.schema !== 'storyforge.text-adventure-scene-script-bundle-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_05dccfd94971d6282def5140",'sceneScriptBundle schema/version 无效'))
  }
  const expectedActKey = `act.${input.actIndex + 1}`
  if (row.actKey !== expectedActKey) fail(((sfDetailP016)=>new SfProjectCopyText("/source_cf6a698e4680a7351c6879a0",`sceneScriptBundle actKey 必须为 ${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(expectedActKey)))
  const skeleton = textAdventureNarrativeSkeletonV1(input.brief)
  const fullActSceneKeys = textAdventureActSceneKeysV1(input.brief, input.actIndex)
  const expectedSceneKeys = input.expectedSceneKeys == null
    ? fullActSceneKeys
    : [...input.expectedSceneKeys]
  if (expectedSceneKeys.length < 1
    || new Set(expectedSceneKeys).size !== expectedSceneKeys.length
    || expectedSceneKeys.some(sceneKey => !fullActSceneKeys.includes(sceneKey))) {
    fail(new SfProjectCopyText("/source_dd9457aced20be0407fec3ec",'expectedSceneKeys 必须是本幕非空、不重复的冻结场景子集'))
  }
  const expectedPositions = expectedSceneKeys.map(sceneKey => fullActSceneKeys.indexOf(sceneKey))
  if (expectedPositions.some((position, index) => index > 0 && position !== expectedPositions[index - 1] + 1)) {
    fail(new SfProjectCopyText("/source_493044e753e9eb0b13914f82",'expectedSceneKeys 必须是本幕连续且有序的冻结场景子集'))
  }
  const speakerKeys = new Set(input.allowedSpeakerKeys)
  if (input.sceneSpeakerKeys) {
    for (const [sceneKey, keys] of Object.entries(input.sceneSpeakerKeys)) {
      const unknownKeys = keys.filter(value => !speakerKeys.has(value))
      if (unknownKeys.length > 0) fail(((sfDetailP017,sfDetailP15)=>new SfProjectCopyText("/source_8136cd3f03227e0eeaaa26ab",`${sfDetailP017} 的场景说话者未列入全局 Cast:${sfDetailP15}`,{p0:sfDetailP017,p1:sfDetailP15}))(sfCopyParameter(sceneKey),sfCopyParameter(unknownKeys.join(','))))
    }
  }
  const rawSceneRows = array(row.scenes, 'sceneScriptBundle.scenes', 1, 80)
  const identifiedSceneRows = rawSceneRows.map((value, index) => {
    const item = record(value, `scenes[${index}]`)
    const sceneKey = key(item.sceneKey, `scenes[${index}].sceneKey`)
    if (!fullActSceneKeys.includes(sceneKey)) fail(((sfDetailP018,sfDetailP16)=>new SfProjectCopyText("/source_67e6c45e4134b6b21b588d57",`scenes[${sfDetailP018}] 不属于本幕:${sfDetailP16}`,{p0:sfDetailP018,p1:sfDetailP16}))(sfCopyParameter(index),sfCopyParameter(sceneKey)))
    return { item, sceneKey, sourceIndex: index }
  })
  if (new Set(identifiedSceneRows.map(row => row.sceneKey)).size !== identifiedSceneRows.length) {
    fail(new SfProjectCopyText("/source_2a6a40cf8d919b9a5decc7ac",'sceneScriptBundle.scenes sceneKey 重复'))
  }
  const sceneRowByKey = new Map(identifiedSceneRows.map(scene => [scene.sceneKey, scene]))
  const missingSceneKeys = expectedSceneKeys.filter(sceneKey => !sceneRowByKey.has(sceneKey))
  if (missingSceneKeys.length > 0) {
    fail(((sfDetailP019,sfDetailP17)=>new SfProjectCopyText("/source_44350af368b69daa8dcf0218",`sceneScriptBundle.scenes 未覆盖冻结分包:实际=${sfDetailP019};缺失=${sfDetailP17}`,{p0:sfDetailP019,p1:sfDetailP17}))(sfCopyParameter(identifiedSceneRows.map(scene => scene.sceneKey).join(',') || 'none'),sfCopyParameter(missingSceneKeys.join(','))))
  }
  // Some providers repeat the whole act for a bounded part request. Selecting
  // only frozen in-scope identities is lossless: no prose is invented and an
  // unknown, duplicate, or missing scene still fails closed.
  const selectedSceneRows = expectedSceneKeys.map(sceneKey => sceneRowByKey.get(sceneKey)!)
  const nestedChoiceRows = identifiedSceneRows.flatMap(scene => {
    if (scene.item.choices === undefined) return []
    return array(scene.item.choices, `scenes[${scene.sourceIndex}].choices`, 0, 100)
  })
  const scenes = selectedSceneRows.map(({ item, sceneKey, sourceIndex }) => {
      exactKeys(
        item,
        item.choices === undefined
          ? ['sceneKey', 'title', 'summary', 'beats']
          : ['sceneKey', 'title', 'summary', 'beats', 'choices'],
        `scenes[${sourceIndex}]`,
      )
      const sceneSpeakerKeys = input.sceneSpeakerKeys?.[sceneKey]
      if (input.sceneSpeakerKeys && !sceneSpeakerKeys) fail(((sfDetailP020)=>new SfProjectCopyText("/source_8be24244cfdafa750360ddf4",`${sfDetailP020} 缺少冻结场景说话者权限`,{p0:sfDetailP020}))(sfCopyParameter(sceneKey)))
      const beats = parseBeats({
        value: item.beats,
        label: `scenes[${sourceIndex}].beats`,
        allowedSpeakerKeys: sceneSpeakerKeys ? new Set(sceneSpeakerKeys) : speakerKeys,
      })
      const playerName = input.playerName?.trim() ?? ''
      const perspectiveViolation = playerName
        ? beats.find(beat => {
            if (beat.kind !== 'narration' && beat.kind !== 'action') return false
            return narrativeProseOutsideQuotes(beat.text, input.locationTitles).includes(playerName)
          })
        : undefined
      if (perspectiveViolation) {
        fail(((sfDetailP021,sfDetailP18,sfDetailP2)=>new SfProjectCopyText("/source_7c5067d6df94b000f4656050",`${sfDetailP021} 的 ${sfDetailP18} 以玩家姓名「${sfDetailP2}」进行第三人称叙事；narration/action 必须使用第二人称「你」`,{p0:sfDetailP021,p1:sfDetailP18,p2:sfDetailP2}))(sfCopyParameter(sceneKey),sfCopyParameter(perspectiveViolation.beatKey),sfCopyParameter(playerName)))
      }
      if (sceneSpeakerKeys && input.characterAliasesByKey) {
        const authorized = new Set(sceneSpeakerKeys)
        for (const beat of beats) {
          if (beat.kind !== 'dialogue') continue
          for (const [characterKey, aliases] of Object.entries(input.characterAliasesByKey)) {
            if (authorized.has(characterKey)) continue
            const alias = aliases.find(value => value && new RegExp(
              `${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:的)?(?:(?:终于|再次|缓缓|忽然|还是)?开口|说(?:道)?|问(?:道)?|喊(?:道)?|回答|回应|打断|喝(?:道|问)|反驳|警告|命令|接(?:话|过话)|低声|沉默|语气|声音|指(?:向|了)|走(?:来|到|出)|蹲下|转身|一把)`,
            ).test(beat.text))
            if (!alias) continue
            fail(((sfDetailP022,sfDetailP19,sfDetailP22)=>new SfProjectCopyText("/source_f41165a1ab08098f415ab821",`${sfDetailP022} 的 ${sfDetailP19} 正文让未授权角色「${sfDetailP22}」当面发言或行动；不得用已授权 speakerKey 包装越界登场`,{p0:sfDetailP022,p1:sfDetailP19,p2:sfDetailP22}))(sfCopyParameter(sceneKey),sfCopyParameter(beat.beatKey),sfCopyParameter(alias)))
          }
        }
      }
      const locationIndex = skeleton.sceneKeys.indexOf(sceneKey)
      const locationPlan = planTextAdventureNarrativeLocationsV1(
        skeleton.sceneKeys.length,
        input.locationTitles.length,
      )
      const locationTitle = input.locationTitles[locationPlan[locationIndex].locationIndex]
      text(item.title, `scenes[${sourceIndex}].title`, 300)
      // Title is immutable architecture metadata, not a creative slot owned by
      // the Scene Writer. Always project the accepted arc title so a provider
      // typo cannot rename the graph node or waste otherwise valid prose.
      const title = input.sceneTitles[sceneKey]
      if (!title) fail(((sfDetailP023)=>new SfProjectCopyText("/source_ef586bdf7962c2e904b2a447",`${sfDetailP023} 缺少已冻结叙事弧场景标题`,{p0:sfDetailP023}))(sfCopyParameter(sceneKey)))
      const authoredSummary = projectPlayerNameToSecondPersonInSummary({
        locale: input.brief.instructionLocale,
        value: text(item.summary, `scenes[${sourceIndex}].summary`, 2_000),
        playerName,
        locationTitles: input.locationTitles,
      })
      // Scene identity already has one deterministic location assignment from
      // the frozen architecture. Providers sometimes use a natural short name
      // in prose; preserve that prose while making the canonical location
      // visible to the player instead of discarding an otherwise valid paid
      // result or asking the model to invent state.
      const summary = locationTitle
        && ![title, authoredSummary, ...beats.map(beat => beat.text)].join('\n').includes(locationTitle)
        ? `${locationTitle}｜${authoredSummary}`
        : authoredSummary
      return { sceneKey, title, summary, beats }
    })
  const expectedEdges = skeleton.edges.filter(edge => expectedSceneKeys.includes(edge.sourceNodeKey))
  const fullActChoiceKeys = new Set(skeleton.edges
    .filter(edge => fullActSceneKeys.includes(edge.sourceNodeKey))
    .map(edge => edge.choiceKey))
  const rootChoiceRows = array(row.choices ?? [], 'sceneScriptBundle.choices', 0, 100)
  const rawChoiceRows = [
    ...rootChoiceRows.map(value => ({ value, source: 'root' as const })),
    ...nestedChoiceRows.map(value => ({ value, source: 'scene' as const })),
  ].map(({ value, source }, index) => {
    const item = record(value, `choiceCandidates[${index}]`)
    const choiceKey = key(item.choiceKey, `choiceCandidates[${index}].choiceKey`)
    if (!fullActChoiceKeys.has(choiceKey)) fail(((sfDetailP024,sfDetailP110)=>new SfProjectCopyText("/source_e80cd87d16dca3d2ce682fe0",`choiceCandidates[${sfDetailP024}] 不属于本幕:${sfDetailP110}`,{p0:sfDetailP024,p1:sfDetailP110}))(sfCopyParameter(index),sfCopyParameter(choiceKey)))
    return { item, choiceKey, source, sourceIndex: index }
  })
  const choices = expectedEdges.map(expected => {
      const allCandidates = rawChoiceRows.filter(candidate => candidate.choiceKey === expected.choiceKey)
      const rootCandidates = allCandidates.filter(candidate => candidate.source === 'root')
      // The current contract owns choices at the root. Scene-local copies are
      // accepted only as a legacy fallback when the root omitted this frozen
      // choice. Ignoring a conflicting legacy echo is lossless because the
      // root copy is the provider's contract-compliant submission.
      const candidates = rootCandidates.length > 0 ? rootCandidates : allCandidates
      if (candidates.length === 0) fail(((sfDetailP025)=>new SfProjectCopyText("/source_499b77e05c529d23645ab9a4",`sceneScriptBundle.choices 缺少冻结选择 ${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(expected.choiceKey)))
      const parsedCandidates = candidates.map(({ item, sourceIndex }) => {
      exactKeys(item, [
        'choiceKey', 'sourceNodeKey', 'targetNodeKey', 'text', 'description',
        ...(item.unavailableReason === undefined ? [] : ['unavailableReason']),
        ...(item.order === undefined ? [] : ['order']),
      ], `choiceCandidates[${sourceIndex}]`)
      const parsed = {
        choiceKey: key(item.choiceKey, `choiceCandidates[${sourceIndex}].choiceKey`),
        // The Scene Writer owns only player-visible copy. Graph identity and
        // routing already belong to the frozen narrative skeleton, so merely
        // validate the echoed machine fields and project the authoritative
        // values instead of spending another provider call on a typo.
        sourceNodeKey: (() => {
          key(item.sourceNodeKey, `choiceCandidates[${sourceIndex}].sourceNodeKey`)
          return expected.sourceNodeKey
        })(),
        targetNodeKey: (() => {
          key(item.targetNodeKey, `choiceCandidates[${sourceIndex}].targetNodeKey`)
          return expected.targetNodeKey
        })(),
        text: text(item.text, `choiceCandidates[${sourceIndex}].text`, 240),
        description: text(item.description, `choiceCandidates[${sourceIndex}].description`, 1_000),
        unavailableReason: (item.unavailableReason === undefined
          ? ''
          : boundedString(item.unavailableReason, `choiceCandidates[${sourceIndex}].unavailableReason`, 500))
          || formatProjectCopyText(input.brief.instructionLocale, '/source_0cd807b74ce11474e02ede86', '当前状态不满足此行动条件。'),
        order: (() => {
          if (item.order !== undefined) {
            integer(item.order, `choiceCandidates[${sourceIndex}].order`, 0, 100)
          }
          return expected.order
        })(),
      }
      if (parsed.choiceKey !== expected.choiceKey) {
        fail(((sfDetailP026)=>new SfProjectCopyText("/source_56fe3605d4074b72ca4545a5",`choiceCandidates[${sfDetailP026}] 改写了冻结图骨架`,{p0:sfDetailP026}))(sfCopyParameter(sourceIndex)))
      }
      return parsed
      })
      if (new Set(parsedCandidates.map(candidate => JSON.stringify(candidate))).size !== 1) {
        fail(((sfDetailP027)=>new SfProjectCopyText("/source_363a223c6398dec3772987c9",`${sfDetailP027} 在同一权威层的重复内容冲突`,{p0:sfDetailP027}))(sfCopyParameter(expected.choiceKey)))
      }
      return parsedCandidates[0]
    })
  for (const sourceNodeKey of new Set(choices.map(choice => choice.sourceNodeKey))) {
    const sourceChoices = choices.filter(choice => choice.sourceNodeKey === sourceNodeKey)
    if (new Set(sourceChoices.map(choice => `${choice.text}\n${choice.description}`)).size !== sourceChoices.length) {
      fail(((sfDetailP028)=>new SfProjectCopyText("/source_ae9c8a72cdaab03af90c76ed",`${sfDetailP028} 同源选择文案重复`,{p0:sfDetailP028}))(sfCopyParameter(sourceNodeKey)))
    }
  }
  const expectedEndingKeys = input.actIndex === 2
    && expectedSceneKeys.includes(fullActSceneKeys[fullActSceneKeys.length - 1])
    ? skeleton.endingKeys : []
  const endings = array(
    row.endings ?? [], 'sceneScriptBundle.endings', expectedEndingKeys.length, expectedEndingKeys.length,
  )
    .map((value, index) => {
      const item = record(value, `endings[${index}]`)
      exactKeys(item, ['endingKey', 'title', 'summary', 'beats'], `endings[${index}]`)
      const endingKey = key(item.endingKey, `endings[${index}].endingKey`)
      if (endingKey !== expectedEndingKeys[index]) fail(((sfDetailP029)=>new SfProjectCopyText("/source_3475c01edeb198bfc6824330",`endings[${sfDetailP029}] 改写了冻结结局 key`,{p0:sfDetailP029}))(sfCopyParameter(index)))
      const beats = parseBeats({
        value: item.beats, label: `endings[${index}].beats`, allowedSpeakerKeys: speakerKeys,
      })
      const playerName = input.playerName?.trim() ?? ''
      const perspectiveViolation = playerName
        ? beats.find(beat => (
            (beat.kind === 'narration' || beat.kind === 'action')
            && narrativeProseOutsideQuotes(beat.text, input.locationTitles).includes(playerName)
          ))
        : undefined
      if (perspectiveViolation) {
        fail(((sfDetailP030,sfDetailP111,sfDetailP23)=>new SfProjectCopyText("/source_7c5067d6df94b000f4656050",`${sfDetailP030} 的 ${sfDetailP111} 以玩家姓名「${sfDetailP23}」进行第三人称叙事；narration/action 必须使用第二人称「你」`,{p0:sfDetailP030,p1:sfDetailP111,p2:sfDetailP23}))(sfCopyParameter(endingKey),sfCopyParameter(perspectiveViolation.beatKey),sfCopyParameter(playerName)))
      }
      const endingSummary = projectPlayerNameToSecondPersonInSummary({
        locale: input.brief.instructionLocale,
        value: text(item.summary, `endings[${index}].summary`, 2_000),
        playerName,
        locationTitles: input.locationTitles,
      })
      const endingUnits = visibleUnits([item.summary, ...beats.map(beat => beat.text)].join('\n'))
      const minimumEndingUnits = input.brief.qualityProfile === 'commercial-candidate'
        ? Math.max(80, Math.min(400, Math.ceil(input.brief.scale.targetPlayMinutes * 4))) : 30
      if (endingUnits < minimumEndingUnits) fail(((sfDetailP031,sfDetailP112,sfDetailP24)=>new SfProjectCopyText("/source_e6c6b65ca08862bbcb74112b",`${sfDetailP031} 正文不足:${sfDetailP112}/${sfDetailP24}`,{p0:sfDetailP031,p1:sfDetailP112,p2:sfDetailP24}))(sfCopyParameter(endingKey),sfCopyParameter(endingUnits),sfCopyParameter(minimumEndingUnits)))
      if (input.brief.qualityProfile === 'commercial-candidate') {
        validateTextAdventureCommercialEndingNarrativeV1({
          endingKey,
          endingText: [String(item.summary ?? ''), ...beats.map(beat => beat.text)].join('\n'),
          beats,
          requiredConsequences: input.endingConsequences?.[endingKey] ?? [],
          nonPlayerSpeakerKeys: input.nonPlayerSpeakerKeys ?? [],
        })
      }
      return {
        endingKey,
        title: (() => {
          const title = text(item.title, `endings[${index}].title`, 300)
          if (title !== input.endingTitles[endingKey]) fail(((sfDetailP032)=>new SfProjectCopyText("/source_7f49a2b91b6f969014d39dd3",`${sfDetailP032} title 必须复用故事圣经结局标题`,{p0:sfDetailP032}))(sfCopyParameter(endingKey)))
          return title
        })(),
        summary: endingSummary,
        beats,
      }
    })
  if (input.brief.qualityProfile === 'commercial-candidate') {
    const minimumRouteUnits = Math.max(
      input.brief.scale.targetWordCount,
      Math.ceil(input.brief.scale.targetPlayMinutes * 200),
    )
    const minimumActUnits = Math.ceil(minimumRouteUnits * expectedSceneKeys.length / skeleton.sceneKeys.length)
    const minimumBundleUnits = expectedSceneKeys.length === fullActSceneKeys.length
      ? minimumActUnits
      : Math.ceil(minimumActUnits * 0.9)
    const actUnits = scenes.reduce((sum, scene) => (
      sum + visibleUnits([scene.summary, ...scene.beats.map(beat => beat.text)].join('\n'))
    ), 0)
    if (actUnits < minimumBundleUnits) fail(((sfDetailP033,sfDetailP113,sfDetailP25)=>new SfProjectCopyText("/source_522b329863fe2d36ab00da4d",`第 ${sfDetailP033} 幕正文不足:${sfDetailP113}/${sfDetailP25}`,{p0:sfDetailP033,p1:sfDetailP113,p2:sfDetailP25}))(sfCopyParameter(input.actIndex + 1),sfCopyParameter(actUnits),sfCopyParameter(minimumBundleUnits)))
    const minimumSceneUnits = Math.floor(minimumActUnits / expectedSceneKeys.length * 0.75)
    for (const scene of scenes) {
      const sceneUnits = visibleUnits([scene.summary, ...scene.beats.map(beat => beat.text)].join('\n'))
      if (sceneUnits < minimumSceneUnits) {
        fail(((sfDetailP034,sfDetailP114,sfDetailP26)=>new SfProjectCopyText("/source_e6c6b65ca08862bbcb74112b",`${sfDetailP034} 正文不足:${sfDetailP114}/${sfDetailP26}`,{p0:sfDetailP034,p1:sfDetailP114,p2:sfDetailP26}))(sfCopyParameter(scene.sceneKey),sfCopyParameter(sceneUnits),sfCopyParameter(minimumSceneUnits)))
      }
    }
    const minimumDialogueTurns = Math.ceil(
      Math.max(4, Math.ceil(input.brief.scale.targetPlayMinutes / 2))
      * expectedSceneKeys.length / skeleton.sceneKeys.length,
    )
    const dialogueTurns = scenes.flatMap(scene => scene.beats).filter(beat => beat.kind === 'dialogue').length
    if (dialogueTurns < minimumDialogueTurns) {
      fail(((sfDetailP035,sfDetailP115,sfDetailP27)=>new SfProjectCopyText("/source_4c2f60336f94ca29a169d678",`第 ${sfDetailP035} 幕有效对白不足:${sfDetailP115}/${sfDetailP27}`,{p0:sfDetailP035,p1:sfDetailP115,p2:sfDetailP27}))(sfCopyParameter(input.actIndex + 1),sfCopyParameter(dialogueTurns),sfCopyParameter(minimumDialogueTurns)))
    }
  }
  const allBeatKeys = [
    ...scenes.flatMap(scene => scene.beats.map(beat => beat.beatKey)),
    ...endings.flatMap(ending => ending.beats.map(beat => beat.beatKey)),
  ]
  if (new Set(allBeatKeys).size !== allBeatKeys.length) fail(new SfProjectCopyText("/source_03cc1f30c58288f8b6aec143",'sceneScriptBundle 跨场景 beatKey 重复'))
  return {
    schema: 'storyforge.text-adventure-scene-script-bundle-artifact', version: 1,
    actKey: expectedActKey,
    moduleTitle: (() => {
      const title = text(row.moduleTitle, 'sceneScriptBundle.moduleTitle', 300)
      if (title !== input.expectedModuleTitle) fail(new SfProjectCopyText("/source_0dd6eaa0dd6641ece3c896f2",'sceneScriptBundle.moduleTitle 必须复用故事圣经标题'))
      return title
    })(),
    scenes, choices, endings,
  }
}

export function assembleTextAdventureSceneScriptActV1(input: {
  brief: ProductProductionBriefV3
  actIndex: number
  bundles: readonly TextAdventureSceneScriptBundleArtifactV1[]
  allowedSpeakerKeys: readonly string[]
  sceneSpeakerKeys?: Readonly<Record<string, readonly string[]>>
  playerName?: string
  characterAliasesByKey?: Readonly<Record<string, readonly string[]>>
  locationTitles: readonly string[]
  expectedModuleTitle: string
  sceneTitles: Readonly<Record<string, string>>
  endingTitles: Readonly<Record<string, string>>
  endingConsequences?: Readonly<Record<string, readonly string[]>>
  nonPlayerSpeakerKeys?: readonly string[]
}): TextAdventureSceneScriptBundleArtifactV1 {
  const expectedParts = textAdventureSceneScriptPartSceneKeysV1(input.brief, input.actIndex)
  if (input.bundles.length !== expectedParts.length) fail(new SfProjectCopyText("/source_82411a13b3572afca2ff4714",'分场幕装配缺少或重复正文分包'))
  const byFirstScene = new Map(input.bundles.map(bundle => [bundle.scenes[0]?.sceneKey, bundle]))
  const ordered = expectedParts.map(part => byFirstScene.get(part[0]))
  if (ordered.some(bundle => !bundle)) fail(new SfProjectCopyText("/source_6986a3d28cc0b6ba849ba29c",'分场幕装配无法按冻结场景边界排序'))
  const bundles = ordered as TextAdventureSceneScriptBundleArtifactV1[]
  if (new Set(bundles.map(bundle => bundle.moduleTitle)).size !== 1
    || bundles.some(bundle => bundle.actKey !== `act.${input.actIndex + 1}`)) {
    fail(new SfProjectCopyText("/source_8a57290817930ccc9ce83e50",'分场幕装配的 actKey/moduleTitle 不一致'))
  }
  return parseTextAdventureSceneScriptBundleArtifactV1({
    value: {
      schema: 'storyforge.text-adventure-scene-script-bundle-artifact',
      version: 1,
      actKey: `act.${input.actIndex + 1}`,
      moduleTitle: bundles[0].moduleTitle,
      scenes: bundles.flatMap(bundle => bundle.scenes),
      choices: bundles.flatMap(bundle => bundle.choices),
      endings: bundles.flatMap(bundle => bundle.endings),
    },
    brief: input.brief,
    actIndex: input.actIndex,
    allowedSpeakerKeys: input.allowedSpeakerKeys,
    sceneSpeakerKeys: input.sceneSpeakerKeys,
    playerName: input.playerName,
    characterAliasesByKey: input.characterAliasesByKey,
    locationTitles: input.locationTitles,
    expectedModuleTitle: input.expectedModuleTitle,
    sceneTitles: input.sceneTitles,
    endingTitles: input.endingTitles,
    endingConsequences: input.endingConsequences,
    nonPlayerSpeakerKeys: input.nonPlayerSpeakerKeys,
  })
}

export function assembleTextAdventureNarrativeFromSceneScriptsV1(input: {
  brief: ProductProductionBriefV3
  bundles: readonly TextAdventureSceneScriptBundleArtifactV1[]
}): TextAdventureAssembledNarrativeArtifactV1 {
  if (input.bundles.length !== 3) fail(new SfProjectCopyText("/source_bdc6496a4e336a099fa59b25",'分场装配必须包含三幕脚本'))
  const bundles = [...input.bundles].sort((left, right) => left.actKey.localeCompare(right.actKey))
  if (bundles.map(bundle => bundle.actKey).join(',') !== 'act.1,act.2,act.3') fail(new SfProjectCopyText("/source_9684ced6df949720c9cb66db",'分场装配缺少或重复幕'))
  if (new Set(bundles.map(bundle => bundle.moduleTitle)).size !== 1) fail(new SfProjectCopyText("/source_931ec94dd8901f2920c1baab",'三幕 moduleTitle 不一致'))
  const sceneNodes: FrozenProductNarrativeNode[] = bundles.flatMap(bundle => bundle.scenes).map((scene, index) => ({
    key: scene.sceneKey,
    kind: index === 0 ? 'entry' : 'scene',
    title: scene.title,
    summary: scene.summary,
    conditionJson: '{}',
    effectsJson: '[]',
    successorKeys: [],
  }))
  const endingNodes: FrozenProductNarrativeNode[] = bundles.flatMap(bundle => bundle.endings).map(ending => ({
    key: ending.endingKey,
    kind: 'ending',
    title: ending.title,
    summary: ending.summary,
    conditionJson: '{}',
    effectsJson: '[]',
    successorKeys: [],
  }))
  const choices: FrozenNarrativeChoice[] = bundles.flatMap(bundle => bundle.choices).map(choice => ({
    choiceKey: choice.choiceKey,
    sourceNodeKey: choice.sourceNodeKey,
    text: choice.text,
    description: choice.description,
    unavailableReason: choice.unavailableReason,
    targetNodeKey: choice.targetNodeKey,
    displayConditionJson: '{}',
    availableConditionJson: '{}',
    effectsJson: '[]',
    tags: [],
    order: choice.order,
  }))
  const outgoing = new Map<string, string[]>()
  for (const node of [...sceneNodes, ...endingNodes]) outgoing.set(node.key, [])
  for (const choice of choices) outgoing.get(choice.sourceNodeKey)?.push(choice.targetNodeKey)
  const nodes = [...sceneNodes, ...endingNodes].map(node => ({
    ...node, successorKeys: [...new Set(outgoing.get(node.key) ?? [])],
  }))
  const beats: FrozenNarrativeBeat[] = bundles.flatMap(bundle => [
    ...bundle.scenes.flatMap(scene => scene.beats.map(beat => ({ ...beat, nodeKey: scene.sceneKey }))),
    ...bundle.endings.flatMap(ending => ending.beats.map(beat => ({ ...beat, nodeKey: ending.endingKey }))),
  ])
  if (new Set(beats.map(beat => beat.beatKey)).size !== beats.length) fail(new SfProjectCopyText("/source_ee4a0e9f33af3b1c19a43780",'跨幕 beatKey 重复'))
  return {
    schema: 'storyforge.product-narrative-artifact',
    version: 1,
    moduleKind: 'main',
    moduleTitle: bundles[0].moduleTitle,
    entryNodeKey: textAdventureNarrativeSkeletonV1(input.brief).sceneKeys[0],
    nodes,
    beats,
    choices,
  }
}
