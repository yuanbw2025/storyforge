import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { AI_TOWN_DAY_SLOTS, type AiTownProductionBriefV1, type AiTownWorldSourceSelectionV1 } from '../types'
import { hashProductProductionValueV2 } from '../product-production/hash'

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_6cd532ce580150e83a58b4de", `[ai-town-contract] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(row: Record<string, unknown>, expected: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(row).sort()
  const keys = [...expected].sort()
  if (actual.length !== keys.length || actual.some((key, index) => key !== keys[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bed33038436238695fbf0a28",`${sfDetailP02} 字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 4_000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function hash(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 64)
  if (!/^[a-f0-9]{64}$/.test(result)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_000a244726ec7be93f9463dd",`${sfDetailP04} 不是 sha256`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return result
}

function id(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value) || Number(value) < 1) fail(((sfDetailP05)=>new SfProjectCopyText("/source_62ba8059eafe116c6533e36f",`${sfDetailP05} 不是正整数`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return Number(value)
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP06,sfDetailP12,sfDetailP2)=>new SfProjectCopyText("/source_5cba79a286975490f8e5db1b",`${sfDetailP06} 必须是 ${sfDetailP12}..${sfDetailP2}`,{p0:sfDetailP06,p1:sfDetailP12,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  return Number(value)
}

function bool(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') fail(((sfDetailP07)=>new SfProjectCopyText("/source_33300df302e1bfe6ca19aa2e",`${sfDetailP07} 必须是布尔值`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return value
}

function stringArray(value: unknown, label: string | SfProjectCopyFragment, maximum: number, allowEmpty = true): string[] {
  if (!Array.isArray(value) || value.length > maximum || (!allowEmpty && value.length === 0)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP08} 必须是有界数组`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  const result = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1_000))
  if (new Set(result).size !== result.length) fail(((sfDetailP09)=>new SfProjectCopyText("/source_af2e07fcd1ac22b98f055c1c",`${sfDetailP09} 不得重复`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return result
}

function sourceKeys(value: unknown, label: string | SfProjectCopyFragment, maximum: number, allowEmpty = true): string[] {
  const result = stringArray(value, label, maximum, allowEmpty)
  if (result.some(key => !key.startsWith('world-release:') || /\s/.test(key))) fail(((sfDetailP010)=>new SfProjectCopyText("/source_81924d4f0f1af1287592cfd4",`${sfDetailP010} 含非便携世界资源 key`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return result.sort()
}

export function parseAiTownWorldSourceSelectionV1(value: unknown): AiTownWorldSourceSelectionV1 {
  const row = record(value, 'sourceSelection')
  exact(row, [
    'schema', 'version', 'productType', 'worldReleaseId', 'worldReferenceHash', 'worldContentHash',
    'sourceMappingVersion', 'endingResourceKeys', 'residentResourceKeys', 'relationSubgraphResourceKeys',
    'locationResourceKeys', 'ruleAndLoreResourceKeys', 'artifactResourceKeys',
    'dependencyClosureResourceKeys', 'selectionHash',
  ], 'sourceSelection')
  if (row.schema !== 'storyforge.ai-town-world-source-selection' || row.version !== 1 || row.productType !== 'ai-town' || row.sourceMappingVersion !== 1) fail(new SfProjectCopyText("/source_3c41ac075c83249fc69a3ec1",'sourceSelection identity 无效'))
  const endingResourceKeys = sourceKeys(row.endingResourceKeys, 'endingResourceKeys', 100, false)
  const residentResourceKeys = sourceKeys(row.residentResourceKeys, 'residentResourceKeys', 8, false)
  if (residentResourceKeys.length < 4) fail(new SfProjectCopyText("/source_f4e13077e34a8027f0516c68",'AI 小镇至少需要 4 名居民'))
  const relationSubgraphResourceKeys = sourceKeys(row.relationSubgraphResourceKeys, 'relationSubgraphResourceKeys', 128)
  const locationResourceKeys = sourceKeys(row.locationResourceKeys, 'locationResourceKeys', 80)
  const ruleAndLoreResourceKeys = sourceKeys(row.ruleAndLoreResourceKeys, 'ruleAndLoreResourceKeys', 300)
  const artifactResourceKeys = sourceKeys(row.artifactResourceKeys, 'artifactResourceKeys', 100)
  const dependencyClosureResourceKeys = sourceKeys(row.dependencyClosureResourceKeys, 'dependencyClosureResourceKeys', 1_000, false)
  const expectedClosure = [...new Set([
    ...endingResourceKeys, ...residentResourceKeys, ...relationSubgraphResourceKeys,
    ...locationResourceKeys, ...ruleAndLoreResourceKeys, ...artifactResourceKeys,
  ])].sort()
  if (expectedClosure.length !== dependencyClosureResourceKeys.length
    || expectedClosure.some((key, index) => key !== dependencyClosureResourceKeys[index])) {
    fail(new SfProjectCopyText("/source_77e73228ec7eed555f93fac2",'dependency closure 必须精确等于已验证来源闭包'))
  }
  return {
    schema: 'storyforge.ai-town-world-source-selection', version: 1, productType: 'ai-town',
    worldReleaseId: id(row.worldReleaseId, 'worldReleaseId'),
    worldReferenceHash: hash(row.worldReferenceHash, 'worldReferenceHash'),
    worldContentHash: hash(row.worldContentHash, 'worldContentHash'), sourceMappingVersion: 1,
    endingResourceKeys, residentResourceKeys, relationSubgraphResourceKeys, locationResourceKeys,
    ruleAndLoreResourceKeys, artifactResourceKeys, dependencyClosureResourceKeys,
    selectionHash: hash(row.selectionHash, 'selectionHash'),
  }
}

export function aiTownWorldSourceSelectionHashPayloadV1(selection: AiTownWorldSourceSelectionV1) {
  const { worldReleaseId: _localWorldReleaseId, selectionHash: _selectionHash, ...portable } = selection
  return portable
}

export async function assertAiTownWorldSourceSelectionHashV1(value: unknown): Promise<AiTownWorldSourceSelectionV1> {
  const selection = parseAiTownWorldSourceSelectionV1(value)
  const expected = await hashProductProductionValueV2(aiTownWorldSourceSelectionHashPayloadV1(selection))
  if (selection.selectionHash !== expected) fail(new SfProjectCopyText("/source_3eebe12489f704c56825bb00",'sourceSelection selectionHash 与便携来源内容不一致'))
  return selection
}

export function parseAiTownProductionBriefV1(value: unknown): AiTownProductionBriefV1 {
  const row = record(value, 'aiTown')
  exact(row, ['schema', 'version', 'sourceSelection', 'player', 'continuity', 'town', 'clock', 'autonomy', 'management', 'safety', 'media', 'authorConfirmed'], 'aiTown')
  if (row.schema !== 'storyforge.ai-town-production-brief' || row.version !== 1) fail(new SfProjectCopyText("/source_486b334b6fca17aa40716e5b",'aiTown schema/version 无效'))
  const sourceSelection = parseAiTownWorldSourceSelectionV1(row.sourceSelection)
  const player = record(row.player, 'aiTown.player')
  exact(player, ['role', 'name', 'homeConcept'], 'aiTown.player')
  if (!['new-resident', 'caretaker'].includes(String(player.role))) fail(new SfProjectCopyText("/source_963147582ea4d4fcf9195b52",'player.role 无效'))
  const continuity = record(row.continuity, 'aiTown.continuity')
  exact(continuity, ['mode', 'elapsedDays', 'romance'], 'aiTown.continuity')
  if (continuity.mode !== 'strict-post-canon' || !['off', 'canon-only', 'opt-in'].includes(String(continuity.romance))) fail(new SfProjectCopyText("/source_46087e8a2e36342c55705f41",'continuity 无效'))
  const town = record(row.town, 'aiTown.town')
  exact(town, ['title', 'premise', 'majorLocationTarget', 'residentTarget'], 'aiTown.town')
  const clock = record(row.clock, 'aiTown.clock')
  exact(clock, ['slots', 'actionsPerDay'], 'aiTown.clock')
  const slots = stringArray(clock.slots, 'aiTown.clock.slots', 6, false)
  if (slots.join(',') !== AI_TOWN_DAY_SLOTS.join(',')) fail(new SfProjectCopyText("/source_ab72a8e9c4ed78c0f68eb46e",'AI 小镇必须使用固定六时段'))
  const autonomy = record(row.autonomy, 'aiTown.autonomy')
  exact(autonomy, ['level', 'offlineEnabled', 'offlineMaximumDays'], 'aiTown.autonomy')
  if (autonomy.level !== 'observational-high') fail(new SfProjectCopyText("/source_ef5568e8aa4c564fa591317b",'autonomy.level 无效'))
  const management = record(row.management, 'aiTown.management')
  exact(management, ['resourceKeys', 'startingMoney', 'sharedProjectConcept'], 'aiTown.management')
  const resourceKeys = stringArray(management.resourceKeys, 'aiTown.management.resourceKeys', 3, false)
  if (resourceKeys.some(key => !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(key))) fail(new SfProjectCopyText("/source_cf9d9e595e95688847e6fe91",'management.resourceKeys 无效'))
  const safety = record(row.safety, 'aiTown.safety')
  exact(safety, ['boundaries', 'majorChangeConfirmation', 'privateMindPlayerAccess'], 'aiTown.safety')
  if (safety.majorChangeConfirmation !== true || safety.privateMindPlayerAccess !== 'none') fail(new SfProjectCopyText("/source_5b72c33c22df4260b7e41c93",'AI 小镇重大变化和私密心智边界不可放宽'))
  const media = record(row.media, 'aiTown.media')
  exact(media, ['portraits', 'expressions', 'locationCards', 'map', 'ambientAudio'], 'aiTown.media')
  if (media.map !== true) fail(new SfProjectCopyText("/source_472da5d040b3fe51ef5696f6",'AI 小镇地图是必需能力'))
  const residentTarget = integer(town.residentTarget, 'aiTown.town.residentTarget', 4, 8)
  if (residentTarget !== sourceSelection.residentResourceKeys.length) fail(new SfProjectCopyText("/source_84eb73178f6267ec362d83c2",'AI 小镇居民目标必须等于冻结居民选择数量'))
  return {
    schema: 'storyforge.ai-town-production-brief', version: 1, sourceSelection,
    player: { role: player.role as 'new-resident' | 'caretaker', name: text(player.name, 'aiTown.player.name', 100), homeConcept: text(player.homeConcept, 'aiTown.player.homeConcept', 500) },
    continuity: { mode: 'strict-post-canon', elapsedDays: integer(continuity.elapsedDays, 'aiTown.continuity.elapsedDays', 1, 100_000), romance: continuity.romance as 'off' | 'canon-only' | 'opt-in' },
    town: { title: text(town.title, 'aiTown.town.title', 200), premise: text(town.premise, 'aiTown.town.premise'), majorLocationTarget: integer(town.majorLocationTarget, 'aiTown.town.majorLocationTarget', 4, 12), residentTarget },
    clock: { slots: slots as AiTownProductionBriefV1['clock']['slots'], actionsPerDay: integer(clock.actionsPerDay, 'aiTown.clock.actionsPerDay', 1, 6) },
    autonomy: { level: 'observational-high', offlineEnabled: bool(autonomy.offlineEnabled, 'aiTown.autonomy.offlineEnabled'), offlineMaximumDays: integer(autonomy.offlineMaximumDays, 'aiTown.autonomy.offlineMaximumDays', 1, 3) },
    management: { resourceKeys, startingMoney: integer(management.startingMoney, 'aiTown.management.startingMoney', 0, 1_000_000_000), sharedProjectConcept: text(management.sharedProjectConcept, 'aiTown.management.sharedProjectConcept') },
    safety: { boundaries: stringArray(safety.boundaries, 'aiTown.safety.boundaries', 100), majorChangeConfirmation: true, privateMindPlayerAccess: 'none' },
    media: { portraits: bool(media.portraits, 'aiTown.media.portraits'), expressions: bool(media.expressions, 'aiTown.media.expressions'), locationCards: bool(media.locationCards, 'aiTown.media.locationCards'), map: true, ambientAudio: bool(media.ambientAudio, 'aiTown.media.ambientAudio') },
    authorConfirmed: bool(row.authorConfirmed, 'aiTown.authorConfirmed'),
  }
}
