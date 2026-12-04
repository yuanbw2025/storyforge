import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'
import type {
  ProductRuntimeEvent,
  TextOpenWorldEffectChangeV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldEffectImpactDomainV1,
  TextOpenWorldEffectPlanV1,
  TextOpenWorldEffectReceiptV1,
  TextOpenWorldCommandOutcomeV1,
  TextOpenWorldDegradationV1,
  TextOpenWorldOutcomeReasonV1,
  TextOpenWorldEffectsAppliedEventPayloadV1,
  TextOpenWorldEventBatchProjectionV1,
  TextOpenWorldEventProtocolProjectionV1,
  TextOpenWorldRandomEvidenceV1,
  TextOpenWorldRandomRequestV1,
  TextOpenWorldRandomResolvedEventPayloadV1,
  TextOpenWorldObjectiveAuthorizationV1,
  TextOpenWorldQuestTransitionAuthorizationV1,
  TextOpenWorldQuestTrackingAuthorizationV1,
  TextOpenWorldRulesetStampV1,
  TextOpenWorldRewardAuthorizationV1,
  TextOpenWorldFastTravelAuthorizationV1,
  TextOpenWorldWeatherSettlementAuthorizationV1,
  TextOpenWorldActorScheduleSettlementAuthorizationV1,
  TextOpenWorldCombatTransitionAuthorizationV1,
  TextOpenWorldCombatActionAuthorizationV1,
  TextOpenWorldCombatStatusInstanceV2,
  TextOpenWorldCombatRecoveryResolutionV2,
  TextOpenWorldCombatResourceResolutionV2,
  TextOpenWorldCombatStatusResolutionV2,
  TextOpenWorldCraftingAuthorizationV1,
  TextOpenWorldTransactionAuthorizationV1,
  TextOpenWorldCrimeAuthorizationV1,
  TextOpenWorldDirectorSettlementAuthorizationV1,
} from '../types'
import {
  createTextOpenWorldMemoryAdoptionHashV1,
  createTextOpenWorldMemoryEvidenceEventHashV1,
  parseTextOpenWorldMemoryCommittedEventPayloadV1,
} from './runtime-memory-contract'
import { parseTextOpenWorldCommandEventPayloadV1 } from './command-contract'

type Row = Record<string, unknown>

const COMMAND_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const IMPACT_DOMAINS: TextOpenWorldEffectImpactDomainV1[] = ['player', 'inventory', 'quests', 'map', 'time', 'relationships', 'combat', 'actors', 'world', 'knowledge', 'endings', 'economy', 'director']

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_7c8e33996186f162ea713d41", `[text-open-world-event] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function row(value: unknown, label: string | SfProjectCopyFragment): Row { if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label))); return value as Row }
function exact(value: Row, fields: readonly string[], label: string | SfProjectCopyFragment) {
  const expected = [...fields].sort(); const actual = Object.keys(value).sort()
  if (expected.length !== actual.length || expected.some((field, index) => field !== actual[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_8525acdc7fe0ddd6ec4dbae5",`${sfDetailP02}字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function token(value: unknown, label: string | SfProjectCopyFragment, pattern = STABLE_KEY): string { if (typeof value !== 'string' || !pattern.test(value)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP03}无效`,{p0:sfDetailP03}))(sfCopyParameter(label))); return value }
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): number { if (!Number.isSafeInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_391589d0eeeac9d5617f7594",`${sfDetailP04}必须是安全整数`,{p0:sfDetailP04}))(sfCopyParameter(label))); return Number(value) }
function hash(value: unknown, label: string | SfProjectCopyFragment): string { if (!isSha256Hash(value)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_132f1d9253b44f4fd92cd897",`${sfDetailP05}不是SHA-256`,{p0:sfDetailP05}))(sfCopyParameter(label))); return value }
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string { if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP06)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP06}无效`,{p0:sfDetailP06}))(sfCopyParameter(label))); return value.trim() }
function uniqueStrings(value: unknown, label: string | SfProjectCopyFragment, allowed?: ReadonlySet<string>): string[] {
  if (!Array.isArray(value)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_0e03bfb7411bb2074bf88bc0",`${sfDetailP07}必须是数组`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  const values = value.map((item, index) => token(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(values).size !== values.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_7f039c11a031e6ab37de339b",`${sfDetailP08}不能重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  if (allowed) values.forEach(item => { if (!allowed.has(item)) fail(((sfDetailP09,sfDetailP12)=>new SfProjectCopyText("/source_5de9aa13b2edbd796425aabd",`${sfDetailP09}值无效:${sfDetailP12}`,{p0:sfDetailP09,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(item))) })
  return values
}

function parseCombatStatusInstanceV2(value: unknown, label: string | SfProjectCopyFragment): TextOpenWorldCombatStatusInstanceV2 {
  const parsed = row(value, label)
  exact(parsed, ['statusKey', 'sourceCombatantKey', 'sourceSkillKey', 'stacks', 'appliedAtActorTurnOrdinal', 'expiresAfterTargetTurnOrdinal'], label)
  return {
    statusKey: token(parsed.statusKey, sfCopyPath(["",".statusKey"],[sfCopyParameter(label)])),
    sourceCombatantKey: token(parsed.sourceCombatantKey, sfCopyPath(["",".sourceCombatantKey"],[sfCopyParameter(label)])),
    sourceSkillKey: token(parsed.sourceSkillKey, sfCopyPath(["",".sourceSkillKey"],[sfCopyParameter(label)])),
    stacks: integer(parsed.stacks, sfCopyPath(["",".stacks"],[sfCopyParameter(label)]), 1, 100),
    appliedAtActorTurnOrdinal: integer(parsed.appliedAtActorTurnOrdinal, sfCopyPath(["",".appliedAtActorTurnOrdinal"],[sfCopyParameter(label)])),
    expiresAfterTargetTurnOrdinal: parsed.expiresAfterTargetTurnOrdinal == null
      ? null
      : integer(parsed.expiresAfterTargetTurnOrdinal, sfCopyPath(["",".expiresAfterTargetTurnOrdinal"],[sfCopyParameter(label)]), 1),
  }
}

function parseCombatStatusMapV2(value: unknown, label: string): Record<string, TextOpenWorldCombatStatusInstanceV2[]> {
  const parsed = row(value, label)
  if (!Object.keys(parsed).length || Object.keys(parsed).length > 64) fail(((sfDetailP010)=>new SfProjectCopyText("/source_4ba6244f1a96e53003d7b377",`${sfDetailP010}战斗员数量无效`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return Object.fromEntries(Object.entries(parsed).map(([combatantKey, instances]) => {
    token(combatantKey, sfCopyPath(["",".combatantKey"],[sfCopyParameter(label)]))
    if (!Array.isArray(instances) || instances.length > 64) fail(((sfDetailP011,sfDetailP13)=>new SfProjectCopyText("/source_9f36e7d6513fd3816d92804e",`${sfDetailP011}.${sfDetailP13}无效`,{p0:sfDetailP011,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(combatantKey)))
    const result = instances.map((instance, index) => parseCombatStatusInstanceV2(instance, `${label}.${combatantKey}[${index}]`))
    if (new Set(result.map(instance => instance.statusKey)).size !== result.length) fail(((sfDetailP012,sfDetailP14)=>new SfProjectCopyText("/source_b16d932e7054820364182cfe",`${sfDetailP012}.${sfDetailP14}状态不能重复`,{p0:sfDetailP012,p1:sfDetailP14}))(sfCopyParameter(label),sfCopyParameter(combatantKey)))
    return [combatantKey, result]
  }))
}

function parseCombatOrdinalMapV2(value: unknown, label: string): Record<string, number> {
  const parsed = row(value, label)
  if (!Object.keys(parsed).length || Object.keys(parsed).length > 64) fail(((sfDetailP013)=>new SfProjectCopyText("/source_4ba6244f1a96e53003d7b377",`${sfDetailP013}战斗员数量无效`,{p0:sfDetailP013}))(sfCopyParameter(label)))
  return Object.fromEntries(Object.entries(parsed).map(([combatantKey, ordinal]) => [
    token(combatantKey, sfCopyPath(["",".combatantKey"],[sfCopyParameter(label)])),
    integer(ordinal, `${label}.${combatantKey}`),
  ]))
}
function uniqueIntegers(value: unknown, label: string | SfProjectCopyFragment): number[] {
  if (!Array.isArray(value)) fail(((sfDetailP014)=>new SfProjectCopyText("/source_0e03bfb7411bb2074bf88bc0",`${sfDetailP014}必须是数组`,{p0:sfDetailP014}))(sfCopyParameter(label)))
  const values = value.map((item, index) => integer(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1))
  if (new Set(values).size !== values.length) fail(((sfDetailP015)=>new SfProjectCopyText("/source_7f039c11a031e6ab37de339b",`${sfDetailP015}不能重复`,{p0:sfDetailP015}))(sfCopyParameter(label)))
  return values
}

function parseRuleset(value: unknown, label: string | SfProjectCopyFragment): TextOpenWorldRulesetStampV1 {
  const parsed = row(value, label); exact(parsed, ['key', 'version'], label)
  return { key: token(parsed.key, sfCopyPath(["",".key"],[sfCopyParameter(label)])), version: integer(parsed.version, sfCopyPath(["",".version"],[sfCopyParameter(label)]), 1, 1_000_000) }
}

export function parseTextOpenWorldRandomRequestV1(value: unknown, label = 'randomRequest'): TextOpenWorldRandomRequestV1 {
  const parsed = row(value, label); exact(parsed, ['drawKey', 'minimumInclusive', 'maximumInclusive'], label)
  const minimumInclusive = integer(parsed.minimumInclusive, sfCopyPath(["",".minimumInclusive"],[sfCopyParameter(label)]), -1_000_000_000, 1_000_000_000)
  const maximumInclusive = integer(parsed.maximumInclusive, sfCopyPath(["",".maximumInclusive"],[sfCopyParameter(label)]), -1_000_000_000, 1_000_000_000)
  if (maximumInclusive < minimumInclusive) fail(((sfDetailP016)=>new SfProjectCopyText("/source_1d6a2a1d0d885a702f594a2b",`${sfDetailP016}范围倒置`,{p0:sfDetailP016}))(sfCopyParameter(label)))
  return { drawKey: token(parsed.drawKey, sfCopyPath(["",".drawKey"],[sfCopyParameter(label)])), minimumInclusive, maximumInclusive }
}

export function parseTextOpenWorldRandomEvidenceV1(value: unknown, label = 'randomEvidence'): TextOpenWorldRandomEvidenceV1 {
  const parsed = row(value, label); exact(parsed, ['drawKey', 'minimumInclusive', 'maximumInclusive', 'algorithm', 'seedHash', 'inputHash', 'drawIndex', 'value'], label)
  if (parsed.algorithm !== 'sha256-range-v1') fail(((sfDetailP017)=>new SfProjectCopyText("/source_1989351c7c4b20d9ed83f212",`${sfDetailP017}.algorithm无效`,{p0:sfDetailP017}))(sfCopyParameter(label)))
  const request = parseTextOpenWorldRandomRequestV1({ drawKey: parsed.drawKey, minimumInclusive: parsed.minimumInclusive, maximumInclusive: parsed.maximumInclusive }, label)
  const result = {
    ...request, algorithm: 'sha256-range-v1' as const,
    seedHash: hash(parsed.seedHash, sfCopyPath(["",".seedHash"],[sfCopyParameter(label)])), inputHash: hash(parsed.inputHash, sfCopyPath(["",".inputHash"],[sfCopyParameter(label)])),
    drawIndex: integer(parsed.drawIndex, sfCopyPath(["",".drawIndex"],[sfCopyParameter(label)]), 0, 1_000_000),
    value: integer(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)]), request.minimumInclusive, request.maximumInclusive),
  }
  return result
}

function requestFromEvidence(evidence: TextOpenWorldRandomEvidenceV1): TextOpenWorldRandomRequestV1 {
  return { drawKey: evidence.drawKey, minimumInclusive: evidence.minimumInclusive, maximumInclusive: evidence.maximumInclusive }
}

function parseChange(value: unknown, label: string | SfProjectCopyFragment): TextOpenWorldEffectChangeV1 {
  const parsed = row(value, label); exact(parsed, ['effectKey', 'domain', 'operation', 'summary', 'before', 'after'], label)
  canonicalProductProductionJsonV2(parsed.before); canonicalProductProductionJsonV2(parsed.after)
  const domain = token(parsed.domain, sfCopyPath(["",".domain"],[sfCopyParameter(label)])) as TextOpenWorldEffectImpactDomainV1
  if (!IMPACT_DOMAINS.includes(domain)) fail(((sfDetailP018)=>new SfProjectCopyText("/source_588fc535ca5208af3182ddca",`${sfDetailP018}.domain无效`,{p0:sfDetailP018}))(sfCopyParameter(label)))
  return {
    effectKey: token(parsed.effectKey, sfCopyPath(["",".effectKey"],[sfCopyParameter(label)])), domain,
    operation: token(parsed.operation, sfCopyPath(["",".operation"],[sfCopyParameter(label)])) as TextOpenWorldEffectChangeV1['operation'],
    summary: text(parsed.summary, sfCopyPath(["",".summary"],[sfCopyParameter(label)])), before: structuredClone(parsed.before), after: structuredClone(parsed.after),
  }
}

function parseRewardAuthorization(value: unknown, label: string): TextOpenWorldRewardAuthorizationV1 | null {
  if (value == null) return null
  const parsed = row(value, label); exact(parsed, ['kind', 'rewardKey', 'sourceInstanceKey', 'randomRequests', 'drops'], label)
  if (parsed.kind !== 'reward') fail(((sfDetailP019)=>new SfProjectCopyText("/source_84352fce149db8173cca2ab2",`${sfDetailP019}.kind无效`,{p0:sfDetailP019}))(sfCopyParameter(label)))
  if (!Array.isArray(parsed.randomRequests) || parsed.randomRequests.length > 128) fail(((sfDetailP020)=>new SfProjectCopyText("/source_2a072eac3f5ae2c3f3b6a5c0",`${sfDetailP020}.randomRequests无效`,{p0:sfDetailP020}))(sfCopyParameter(label)))
  if (!Array.isArray(parsed.drops) || parsed.drops.length > 128) fail(((sfDetailP021)=>new SfProjectCopyText("/source_ccf6c3720befc9beb9c0e02c",`${sfDetailP021}.drops无效`,{p0:sfDetailP021}))(sfCopyParameter(label)))
  return {
    kind: 'reward', rewardKey: token(parsed.rewardKey, sfCopyPath(["",".rewardKey"],[sfCopyParameter(label)])), sourceInstanceKey: token(parsed.sourceInstanceKey, sfCopyPath(["",".sourceInstanceKey"],[sfCopyParameter(label)])),
    randomRequests: parsed.randomRequests.map((request, index) => parseTextOpenWorldRandomRequestV1(request, `${label}.randomRequests[${index}]`)),
    drops: parsed.drops.map((drop, index) => {
      const item = row(drop, sfCopyPath(["",".drops[","]"],[sfCopyParameter(label),sfCopyParameter(index)])); exact(item, ['dropTableKey', 'itemKey', 'quantity', 'effectKey'], sfCopyPath(["",".drops[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      return {
        dropTableKey: token(item.dropTableKey, sfCopyPath(["",".drops[","].dropTableKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
        itemKey: token(item.itemKey, sfCopyPath(["",".drops[","].itemKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
        quantity: integer(item.quantity, sfCopyPath(["",".drops[","].quantity"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, 1_000_000),
        effectKey: token(item.effectKey, sfCopyPath(["",".drops[","].effectKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
      }
    }),
  }
}

function parseAuthorization(value: unknown, label: string): TextOpenWorldEffectPlanV1['authorization'] {
  if (value == null) return null
  const raw = row(value, label)
  if (raw.kind === 'reward') return parseRewardAuthorization(value, label)
  if (raw.kind === 'director-settlement') {
    exact(raw, ['kind', 'trigger', 'regionKey', 'worldMinute', 'randomRequests', 'regionChanges', 'selection', 'earnedAchievementKeys'], label)
    if (!Array.isArray(raw.randomRequests) || raw.randomRequests.length > 2) fail(((sfDetailP022)=>new SfProjectCopyText("/source_2a072eac3f5ae2c3f3b6a5c0",`${sfDetailP022}.randomRequests无效`,{p0:sfDetailP022}))(sfCopyParameter(label)))
    const randomRequests = raw.randomRequests.map((request, index) => parseTextOpenWorldRandomRequestV1(request, `${label}.randomRequests[${index}]`))
    if (!Array.isArray(raw.regionChanges) || raw.regionChanges.length > 10_000) fail(((sfDetailP023)=>new SfProjectCopyText("/source_f6f1f8a9cde571c76f35592b",`${sfDetailP023}.regionChanges无效`,{p0:sfDetailP023}))(sfCopyParameter(label)))
    const regionChanges = raw.regionChanges.map((change, index) => {
      const item = row(change, sfCopyPath(["",".regionChanges[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      exact(item, ['regionKey', 'settledIntervals', 'fromSettlementWorldMinute', 'toSettlementWorldMinute', 'fromPressure', 'toPressure', 'fromState', 'toState'], sfCopyPath(["",".regionChanges[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      const fromSettlementWorldMinute = integer(item.fromSettlementWorldMinute, sfCopyPath(["",".regionChanges[","].fromSettlementWorldMinute"],[sfCopyParameter(label),sfCopyParameter(index)]))
      const toSettlementWorldMinute = integer(item.toSettlementWorldMinute, sfCopyPath(["",".regionChanges[","].toSettlementWorldMinute"],[sfCopyParameter(label),sfCopyParameter(index)]))
      if (toSettlementWorldMinute <= fromSettlementWorldMinute) fail(((sfDetailP024,sfDetailP15)=>new SfProjectCopyText("/source_9cc68aa15697a94739abc8d7",`${sfDetailP024}.regionChanges[${sfDetailP15}]结算时间无效`,{p0:sfDetailP024,p1:sfDetailP15}))(sfCopyParameter(label),sfCopyParameter(index)))
      return {
        regionKey: token(item.regionKey, sfCopyPath(["",".regionChanges[","].regionKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
        settledIntervals: integer(item.settledIntervals, sfCopyPath(["",".regionChanges[","].settledIntervals"],[sfCopyParameter(label),sfCopyParameter(index)]), 1),
        fromSettlementWorldMinute,
        toSettlementWorldMinute,
        fromPressure: integer(item.fromPressure, sfCopyPath(["",".regionChanges[","].fromPressure"],[sfCopyParameter(label),sfCopyParameter(index)]), -1_000_000, 1_000_000),
        toPressure: integer(item.toPressure, sfCopyPath(["",".regionChanges[","].toPressure"],[sfCopyParameter(label),sfCopyParameter(index)]), -1_000_000, 1_000_000),
        fromState: token(item.fromState, sfCopyPath(["",".regionChanges[","].fromState"],[sfCopyParameter(label),sfCopyParameter(index)])),
        toState: token(item.toState, sfCopyPath(["",".regionChanges[","].toState"],[sfCopyParameter(label),sfCopyParameter(index)])),
      }
    })
    if (new Set(regionChanges.map(change => change.regionKey)).size !== regionChanges.length) fail(((sfDetailP025)=>new SfProjectCopyText("/source_2308941d602c499f151e50f9",`${sfDetailP025}.regionChanges地区不能重复`,{p0:sfDetailP025}))(sfCopyParameter(label)))
    const selection = row(raw.selection, sfCopyPath(["",".selection"],[sfCopyParameter(label)]))
    exact(selection, ['outcomeKind', 'sourceKey', 'definitionKey', 'sourceInstanceKey', 'questInstanceKey', 'variantTextKey', 'fingerprint', 'intensity', 'effectKeys', 'rumorKey', 'reason'], sfCopyPath(["",".selection"],[sfCopyParameter(label)]))
    const outcomeKind = ['blank', 'fixed-quest', 'template-quest', 'random-event'].includes(String(selection.outcomeKind))
      ? selection.outcomeKind as TextOpenWorldDirectorSettlementAuthorizationV1['selection']['outcomeKind']
      : fail(((sfDetailP026)=>new SfProjectCopyText("/source_bea4c31a5bfddc188d7bd927",`${sfDetailP026}.selection.outcomeKind无效`,{p0:sfDetailP026}))(sfCopyParameter(label)))
    const nullable = (rawValue: unknown, childLabel: string, pattern = STABLE_KEY) => rawValue == null ? null : token(rawValue, childLabel, pattern)
    const parsedSelection = {
      outcomeKind,
      sourceKey: nullable(selection.sourceKey, `${label}.selection.sourceKey`),
      definitionKey: nullable(selection.definitionKey, `${label}.selection.definitionKey`),
      sourceInstanceKey: nullable(selection.sourceInstanceKey, `${label}.selection.sourceInstanceKey`, COMMAND_ID),
      questInstanceKey: nullable(selection.questInstanceKey, `${label}.selection.questInstanceKey`),
      variantTextKey: nullable(selection.variantTextKey, `${label}.selection.variantTextKey`),
      fingerprint: nullable(selection.fingerprint, `${label}.selection.fingerprint`),
      intensity: integer(selection.intensity, sfCopyPath(["",".selection.intensity"],[sfCopyParameter(label)]), 0, 10),
      effectKeys: uniqueStrings(selection.effectKeys, sfCopyPath(["",".selection.effectKeys"],[sfCopyParameter(label)])),
      rumorKey: nullable(selection.rumorKey, `${label}.selection.rumorKey`),
      reason: text(selection.reason, sfCopyPath(["",".selection.reason"],[sfCopyParameter(label)])),
    }
    if ((outcomeKind === 'blank') !== (parsedSelection.sourceKey == null)
      || outcomeKind === 'blank' && (parsedSelection.definitionKey != null || parsedSelection.questInstanceKey != null || parsedSelection.effectKeys.length > 0 || parsedSelection.rumorKey != null || parsedSelection.intensity !== 0)) fail(((sfDetailP027)=>new SfProjectCopyText("/source_16459bc1f74bc328241ef214",`${sfDetailP027}.selection空结果字段不自洽`,{p0:sfDetailP027}))(sfCopyParameter(label)))
    return {
      kind: 'director-settlement',
      trigger: ['arrival', 'explore', 'talk', 'rest', 'quest-complete', 'time-batch', 'activity'].includes(String(raw.trigger))
        ? raw.trigger as TextOpenWorldDirectorSettlementAuthorizationV1['trigger']
        : fail(((sfDetailP028)=>new SfProjectCopyText("/source_2d5f15b693dfea7c214ac2e7",`${sfDetailP028}.trigger无效`,{p0:sfDetailP028}))(sfCopyParameter(label))),
      regionKey: token(raw.regionKey, sfCopyPath(["",".regionKey"],[sfCopyParameter(label)])),
      worldMinute: integer(raw.worldMinute, sfCopyPath(["",".worldMinute"],[sfCopyParameter(label)])),
      randomRequests,
      regionChanges,
      selection: parsedSelection,
      earnedAchievementKeys: uniqueStrings(raw.earnedAchievementKeys, sfCopyPath(["",".earnedAchievementKeys"],[sfCopyParameter(label)])),
    } satisfies TextOpenWorldDirectorSettlementAuthorizationV1
  }
  if (raw.kind === 'fast-travel') {
    exact(raw, ['kind', 'fastTravelPointKey', 'originLocationKey', 'destinationLocationKey', 'routeEdgeKeys', 'openEdgeKeys', 'baseWorldMinute', 'travelMinutes'], label)
    return {
      kind: 'fast-travel',
      fastTravelPointKey: token(raw.fastTravelPointKey, sfCopyPath(["",".fastTravelPointKey"],[sfCopyParameter(label)])),
      originLocationKey: token(raw.originLocationKey, sfCopyPath(["",".originLocationKey"],[sfCopyParameter(label)])),
      destinationLocationKey: token(raw.destinationLocationKey, sfCopyPath(["",".destinationLocationKey"],[sfCopyParameter(label)])),
      routeEdgeKeys: uniqueStrings(raw.routeEdgeKeys, sfCopyPath(["",".routeEdgeKeys"],[sfCopyParameter(label)])),
      openEdgeKeys: uniqueStrings(raw.openEdgeKeys, sfCopyPath(["",".openEdgeKeys"],[sfCopyParameter(label)])),
      baseWorldMinute: integer(raw.baseWorldMinute, sfCopyPath(["",".baseWorldMinute"],[sfCopyParameter(label)])),
      travelMinutes: integer(raw.travelMinutes, sfCopyPath(["",".travelMinutes"],[sfCopyParameter(label)]), 1),
    } satisfies TextOpenWorldFastTravelAuthorizationV1
  }
  if (raw.kind === 'weather-settlement') {
    exact(raw, ['kind', 'worldMinute', 'weatherEpoch', 'randomRequests', 'changes'], label)
    if (!Array.isArray(raw.randomRequests) || raw.randomRequests.length < 1 || raw.randomRequests.length > 128) fail(((sfDetailP029)=>new SfProjectCopyText("/source_2a072eac3f5ae2c3f3b6a5c0",`${sfDetailP029}.randomRequests无效`,{p0:sfDetailP029}))(sfCopyParameter(label)))
    if (!Array.isArray(raw.changes) || raw.changes.length !== raw.randomRequests.length) fail(((sfDetailP030)=>new SfProjectCopyText("/source_1f41f23b8326ccd2b5a4504b",`${sfDetailP030}.changes无效`,{p0:sfDetailP030}))(sfCopyParameter(label)))
    const randomRequests = raw.randomRequests.map((request, index) => parseTextOpenWorldRandomRequestV1(request, `${label}.randomRequests[${index}]`))
    const changes = raw.changes.map((change, index) => {
      const parsed = row(change, sfCopyPath(["",".changes[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      exact(parsed, ['regionKey', 'fromWeatherKey', 'toWeatherKey', 'drawKey', 'drawValue'], sfCopyPath(["",".changes[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      const request = randomRequests[index]
      const drawKey = token(parsed.drawKey, sfCopyPath(["",".changes[","].drawKey"],[sfCopyParameter(label),sfCopyParameter(index)]))
      if (drawKey !== request.drawKey) fail(((sfDetailP031,sfDetailP16)=>new SfProjectCopyText("/source_75c1baf4c9561811b836a5ef",`${sfDetailP031}.changes[${sfDetailP16}].drawKey与随机请求不一致`,{p0:sfDetailP031,p1:sfDetailP16}))(sfCopyParameter(label),sfCopyParameter(index)))
      return {
        regionKey: token(parsed.regionKey, sfCopyPath(["",".changes[","].regionKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
        fromWeatherKey: token(parsed.fromWeatherKey, sfCopyPath(["",".changes[","].fromWeatherKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
        toWeatherKey: token(parsed.toWeatherKey, sfCopyPath(["",".changes[","].toWeatherKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
        drawKey,
        drawValue: integer(parsed.drawValue, sfCopyPath(["",".changes[","].drawValue"],[sfCopyParameter(label),sfCopyParameter(index)]), request.minimumInclusive, request.maximumInclusive),
      }
    })
    if (new Set(changes.map(change => change.regionKey)).size !== changes.length) fail(((sfDetailP032)=>new SfProjectCopyText("/source_d5e0be825f0edf2f06befa32",`${sfDetailP032}.changes地区不能重复`,{p0:sfDetailP032}))(sfCopyParameter(label)))
    return {
      kind: 'weather-settlement',
      worldMinute: integer(raw.worldMinute, sfCopyPath(["",".worldMinute"],[sfCopyParameter(label)])),
      weatherEpoch: integer(raw.weatherEpoch, sfCopyPath(["",".weatherEpoch"],[sfCopyParameter(label)])),
      randomRequests,
      changes,
    } satisfies TextOpenWorldWeatherSettlementAuthorizationV1
  }
  if (raw.kind === 'actor-schedule-settlement') {
    exact(raw, ['kind', 'worldMinute', 'fromSettlementWorldMinute', 'toSettlementWorldMinute', 'timePeriodKey', 'changes'], label)
    if (!Array.isArray(raw.changes) || raw.changes.length > 20_000) fail(((sfDetailP033)=>new SfProjectCopyText("/source_1f41f23b8326ccd2b5a4504b",`${sfDetailP033}.changes无效`,{p0:sfDetailP033}))(sfCopyParameter(label)))
    const worldMinute = integer(raw.worldMinute, sfCopyPath(["",".worldMinute"],[sfCopyParameter(label)]))
    const fromSettlementWorldMinute = integer(raw.fromSettlementWorldMinute, sfCopyPath(["",".fromSettlementWorldMinute"],[sfCopyParameter(label)]))
    const toSettlementWorldMinute = integer(raw.toSettlementWorldMinute, sfCopyPath(["",".toSettlementWorldMinute"],[sfCopyParameter(label)]))
    if (fromSettlementWorldMinute >= toSettlementWorldMinute || toSettlementWorldMinute > worldMinute) fail(((sfDetailP034)=>new SfProjectCopyText("/source_bec41d70d35f4ad2763a0a54",`${sfDetailP034}.结算时间范围无效`,{p0:sfDetailP034}))(sfCopyParameter(label)))
    const changes = raw.changes.map((change, index) => {
      const parsed = row(change, sfCopyPath(["",".changes[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      exact(parsed, ['actorKey', 'fromLocationKey', 'toLocationKey', 'fromScheduleState', 'toScheduleState'], sfCopyPath(["",".changes[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      return {
        actorKey: token(parsed.actorKey, sfCopyPath(["",".changes[","].actorKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
        fromLocationKey: token(parsed.fromLocationKey, sfCopyPath(["",".changes[","].fromLocationKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
        toLocationKey: token(parsed.toLocationKey, sfCopyPath(["",".changes[","].toLocationKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
        fromScheduleState: text(parsed.fromScheduleState, sfCopyPath(["",".changes[","].fromScheduleState"],[sfCopyParameter(label),sfCopyParameter(index)])),
        toScheduleState: text(parsed.toScheduleState, sfCopyPath(["",".changes[","].toScheduleState"],[sfCopyParameter(label),sfCopyParameter(index)])),
      }
    })
    if (new Set(changes.map(change => change.actorKey)).size !== changes.length) fail(((sfDetailP035)=>new SfProjectCopyText("/source_6f11f12cd40df6c2a48685d6",`${sfDetailP035}.changes角色不能重复`,{p0:sfDetailP035}))(sfCopyParameter(label)))
    return {
      kind: 'actor-schedule-settlement', worldMinute, fromSettlementWorldMinute, toSettlementWorldMinute,
      timePeriodKey: token(raw.timePeriodKey, sfCopyPath(["",".timePeriodKey"],[sfCopyParameter(label)])), changes,
    } satisfies TextOpenWorldActorScheduleSettlementAuthorizationV1
  }
  if (raw.kind === 'crime') {
    exact(raw, ['kind', 'crimeKey', 'actionKey', 'crimeKind', 'targetActorKey', 'locationKey', 'worldMinute', 'outcome', 'successConditionResults', 'witnessActorKeys', 'effectKeys'], label)
    const crimeKind = raw.crimeKind === 'steal' || raw.crimeKind === 'deceive' || raw.crimeKind === 'crime'
      ? raw.crimeKind
      : fail(((sfDetailP036)=>new SfProjectCopyText("/source_33507fe831f42f6dd97e8d4a",`${sfDetailP036}.crimeKind无效`,{p0:sfDetailP036}))(sfCopyParameter(label)))
    const outcome = raw.outcome === 'success' || raw.outcome === 'failure' ? raw.outcome : fail(((sfDetailP037)=>new SfProjectCopyText("/source_e9f46a003bd793de2c48f443",`${sfDetailP037}.outcome无效`,{p0:sfDetailP037}))(sfCopyParameter(label)))
    if (!Array.isArray(raw.successConditionResults) || raw.successConditionResults.length > 64) fail(((sfDetailP038)=>new SfProjectCopyText("/source_a8ed0cd94dd11a5cf8b8a239",`${sfDetailP038}.successConditionResults无效`,{p0:sfDetailP038}))(sfCopyParameter(label)))
    const successConditionResults = raw.successConditionResults.map((item, index) => {
      const parsed = row(item, sfCopyPath(["",".successConditionResults[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      exact(parsed, ['conditionKey', 'satisfied'], sfCopyPath(["",".successConditionResults[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      if (typeof parsed.satisfied !== 'boolean') fail(((sfDetailP039,sfDetailP17)=>new SfProjectCopyText("/source_bd5169854e93ac4a6e6c6d53",`${sfDetailP039}.successConditionResults[${sfDetailP17}].satisfied无效`,{p0:sfDetailP039,p1:sfDetailP17}))(sfCopyParameter(label),sfCopyParameter(index)))
      return { conditionKey: token(parsed.conditionKey, sfCopyPath(["",".successConditionResults[","].conditionKey"],[sfCopyParameter(label),sfCopyParameter(index)])), satisfied: parsed.satisfied }
    })
    if (new Set(successConditionResults.map(item => item.conditionKey)).size !== successConditionResults.length) fail(((sfDetailP040)=>new SfProjectCopyText("/source_5abb46aa09ad90c9986a0d3a",`${sfDetailP040}.successConditionResults不能重复`,{p0:sfDetailP040}))(sfCopyParameter(label)))
    return {
      kind: 'crime', crimeKey: token(raw.crimeKey, sfCopyPath(["",".crimeKey"],[sfCopyParameter(label)])), actionKey: token(raw.actionKey, sfCopyPath(["",".actionKey"],[sfCopyParameter(label)])),
      crimeKind, targetActorKey: token(raw.targetActorKey, sfCopyPath(["",".targetActorKey"],[sfCopyParameter(label)])), locationKey: token(raw.locationKey, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)])),
      worldMinute: integer(raw.worldMinute, sfCopyPath(["",".worldMinute"],[sfCopyParameter(label)])), outcome, successConditionResults,
      witnessActorKeys: uniqueStrings(raw.witnessActorKeys, sfCopyPath(["",".witnessActorKeys"],[sfCopyParameter(label)])),
      effectKeys: uniqueStrings(raw.effectKeys, sfCopyPath(["",".effectKeys"],[sfCopyParameter(label)])),
    } satisfies TextOpenWorldCrimeAuthorizationV1
  }
  if (raw.kind === 'combat-transition') {
    const includesStatusSettlement = raw.removedPlayerStatusKeys !== undefined
    const includesStructuredRuntime = raw.combatRuntimeVersion === 2
    exact(raw, [
      'kind', 'instanceKey', 'encounterKey', 'intent',
      'beforePhase', 'beforeRound', 'beforeTurnIndex', 'beforeActiveCombatantKey',
      'afterStatus', 'afterPhase', 'afterRound', 'afterTurnIndex', 'afterActiveCombatantKey',
      ...(includesStatusSettlement ? ['removedPlayerStatusKeys'] : []),
      ...(includesStructuredRuntime ? ['combatRuntimeVersion', 'afterActorTurnOrdinalByCombatantKey', 'afterStatusInstancesByCombatantKey'] : []),
    ], label)
    if (includesStatusSettlement && includesStructuredRuntime) fail(((sfDetailP041)=>new SfProjectCopyText("/source_08993f4f918e6bcbaddaca69",`${sfDetailP041}不能混合旧临时状态与Combat v4状态快照`,{p0:sfDetailP041}))(sfCopyParameter(label)))
    const intents = new Set(['begin-round', 'begin-turn', 'complete-turn', 'advance-turn', 'finish-victory', 'finish-defeat', 'finish-escaped'])
    const phases = new Set(['started', 'round-start', 'actor-turn', 'action-resolved', 'round-end', 'terminal'])
    const statuses = new Set(['active', 'victory', 'defeat', 'escaped'])
    const intent = token(raw.intent, sfCopyPath(["",".intent"],[sfCopyParameter(label)])) as TextOpenWorldCombatTransitionAuthorizationV1['intent']
    const beforePhase = token(raw.beforePhase, sfCopyPath(["",".beforePhase"],[sfCopyParameter(label)])) as TextOpenWorldCombatTransitionAuthorizationV1['beforePhase']
    const afterPhase = token(raw.afterPhase, sfCopyPath(["",".afterPhase"],[sfCopyParameter(label)])) as TextOpenWorldCombatTransitionAuthorizationV1['afterPhase']
    const afterStatus = token(raw.afterStatus, sfCopyPath(["",".afterStatus"],[sfCopyParameter(label)])) as TextOpenWorldCombatTransitionAuthorizationV1['afterStatus']
    if (!intents.has(intent) || !phases.has(beforePhase) || !phases.has(afterPhase) || !statuses.has(afterStatus)) fail(((sfDetailP042)=>new SfProjectCopyText("/source_5f9f1411f4038bf65fd895d4",`${sfDetailP042}枚举无效`,{p0:sfDetailP042}))(sfCopyParameter(label)))
    return {
      kind: 'combat-transition',
      instanceKey: token(raw.instanceKey, sfCopyPath(["",".instanceKey"],[sfCopyParameter(label)]), COMMAND_ID),
      encounterKey: token(raw.encounterKey, sfCopyPath(["",".encounterKey"],[sfCopyParameter(label)])),
      intent,
      beforePhase,
      beforeRound: integer(raw.beforeRound, sfCopyPath(["",".beforeRound"],[sfCopyParameter(label)])),
      beforeTurnIndex: raw.beforeTurnIndex == null ? null : integer(raw.beforeTurnIndex, sfCopyPath(["",".beforeTurnIndex"],[sfCopyParameter(label)])),
      beforeActiveCombatantKey: raw.beforeActiveCombatantKey == null ? null : token(raw.beforeActiveCombatantKey, sfCopyPath(["",".beforeActiveCombatantKey"],[sfCopyParameter(label)])),
      afterStatus,
      afterPhase,
      afterRound: integer(raw.afterRound, sfCopyPath(["",".afterRound"],[sfCopyParameter(label)])),
      afterTurnIndex: raw.afterTurnIndex == null ? null : integer(raw.afterTurnIndex, sfCopyPath(["",".afterTurnIndex"],[sfCopyParameter(label)])),
      afterActiveCombatantKey: raw.afterActiveCombatantKey == null ? null : token(raw.afterActiveCombatantKey, sfCopyPath(["",".afterActiveCombatantKey"],[sfCopyParameter(label)])),
      ...(includesStatusSettlement ? { removedPlayerStatusKeys: uniqueStrings(raw.removedPlayerStatusKeys, sfCopyPath(["",".removedPlayerStatusKeys"],[sfCopyParameter(label)])) } : {}),
      ...(includesStructuredRuntime ? {
        combatRuntimeVersion: 2 as const,
        afterActorTurnOrdinalByCombatantKey: parseCombatOrdinalMapV2(raw.afterActorTurnOrdinalByCombatantKey, `${label}.afterActorTurnOrdinalByCombatantKey`),
        afterStatusInstancesByCombatantKey: parseCombatStatusMapV2(raw.afterStatusInstancesByCombatantKey, `${label}.afterStatusInstancesByCombatantKey`),
      } : {}),
    } satisfies TextOpenWorldCombatTransitionAuthorizationV1
  }
  if (raw.kind === 'combat-action') {
    const resolutionVersion = raw.resolutionVersion === 1 || raw.resolutionVersion === 2
      ? raw.resolutionVersion
      : null
    const includesResolution = resolutionVersion != null
    const structuredResolution = resolutionVersion === 2
    exact(raw, [
      'kind', 'instanceKey', 'encounterKey', 'actionKey', 'actorKey', 'actorCombatantKey', 'actionKind',
      'skillKey', 'itemKey', 'targetCombatantKeys', 'beforePhase', 'beforeRound', 'beforeTurnIndex',
      'beforeActiveCombatantKey', 'effectKeys', 'resourceCost', 'cooldownTurns', 'cooldownUntilRound', 'afterSkillResource',
      ...(resolutionVersion === 1 ? ['resolutionVersion', 'randomRequests', 'targetResolutions', 'statusEffectKeys'] : []),
      ...(structuredResolution ? [
        'resolutionVersion', 'randomRequests', 'targetResolutions', 'mechanicKind',
        'recoveryResolutions', 'resourceResolutions', 'statusResolutions', 'expiredStatusKeys',
        'afterStatusInstancesByCombatantKey',
      ] : []),
    ], label)
    const actorKey = raw.actorKey === 'player' || raw.actorKey === 'system' ? raw.actorKey : fail(((sfDetailP043)=>new SfProjectCopyText("/source_0cb25fd9fbae0e4fa07367eb",`${sfDetailP043}.actorKey无效`,{p0:sfDetailP043}))(sfCopyParameter(label)))
    const actionKind = ['basic-attack', 'skill', 'item', 'escape', 'enemy-skill'].includes(String(raw.actionKind))
      ? raw.actionKind as TextOpenWorldCombatActionAuthorizationV1['actionKind']
      : fail(((sfDetailP044)=>new SfProjectCopyText("/source_41038953566d2e8f90e3ff84",`${sfDetailP044}.actionKind无效`,{p0:sfDetailP044}))(sfCopyParameter(label)))
    if (raw.beforePhase !== 'actor-turn') fail(((sfDetailP045)=>new SfProjectCopyText("/source_16d8aee34b1dfb64df04c84c",`${sfDetailP045}.beforePhase无效`,{p0:sfDetailP045}))(sfCopyParameter(label)))
    const randomRequests = includesResolution
      ? Array.isArray(raw.randomRequests) && raw.randomRequests.length <= 128
        ? raw.randomRequests.map((request, index) => parseTextOpenWorldRandomRequestV1(request, `${label}.randomRequests[${index}]`))
        : fail(((sfDetailP046)=>new SfProjectCopyText("/source_2a072eac3f5ae2c3f3b6a5c0",`${sfDetailP046}.randomRequests无效`,{p0:sfDetailP046}))(sfCopyParameter(label)))
      : undefined
    const targetResolutions = includesResolution
      ? Array.isArray(raw.targetResolutions) && raw.targetResolutions.length <= 8
        ? raw.targetResolutions.map((value, index) => {
            const resolution = row(value, sfCopyPath(["",".targetResolutions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
            exact(resolution, [
              'targetCombatantKey', 'attack', 'defense', 'powerNumerator', 'powerDenominator', 'flatDamage',
              'damageBeforeDefense', 'damageAfterDefense', 'criticalChanceBasisPoints', 'criticalDrawValue',
              'critical', 'computedDamage', 'appliedDamage', 'beforeHealth', 'afterHealth', 'defeated',
              ...(structuredResolution ? ['skillPower'] : []),
            ], sfCopyPath(["",".targetResolutions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
            if (typeof resolution.critical !== 'boolean' || typeof resolution.defeated !== 'boolean') fail(((sfDetailP047,sfDetailP18)=>new SfProjectCopyText("/source_b6ab7096f020f1dce51ee09b",`${sfDetailP047}.targetResolutions[${sfDetailP18}]布尔字段无效`,{p0:sfDetailP047,p1:sfDetailP18}))(sfCopyParameter(label),sfCopyParameter(index)))
            const beforeHealth = integer(resolution.beforeHealth, sfCopyPath(["",".targetResolutions[","].beforeHealth"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, 1_000_000_000)
            const appliedDamage = integer(resolution.appliedDamage, sfCopyPath(["",".targetResolutions[","].appliedDamage"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, beforeHealth)
            const afterHealth = integer(resolution.afterHealth, sfCopyPath(["",".targetResolutions[","].afterHealth"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, beforeHealth)
            if (afterHealth !== beforeHealth - appliedDamage || resolution.defeated !== (afterHealth === 0)) fail(((sfDetailP048,sfDetailP19)=>new SfProjectCopyText("/source_6e1343f371ec00c8d4702502",`${sfDetailP048}.targetResolutions[${sfDetailP19}]生命变化不自洽`,{p0:sfDetailP048,p1:sfDetailP19}))(sfCopyParameter(label),sfCopyParameter(index)))
            return {
              targetCombatantKey: token(resolution.targetCombatantKey, sfCopyPath(["",".targetResolutions[","].targetCombatantKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
              attack: integer(resolution.attack, sfCopyPath(["",".targetResolutions[","].attack"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 1_000_000_000),
              defense: integer(resolution.defense, sfCopyPath(["",".targetResolutions[","].defense"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 1_000_000_000),
              powerNumerator: integer(resolution.powerNumerator, sfCopyPath(["",".targetResolutions[","].powerNumerator"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 100),
              powerDenominator: integer(resolution.powerDenominator, sfCopyPath(["",".targetResolutions[","].powerDenominator"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, 100),
              flatDamage: integer(resolution.flatDamage, sfCopyPath(["",".targetResolutions[","].flatDamage"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 1_000_000_000),
              damageBeforeDefense: integer(resolution.damageBeforeDefense, sfCopyPath(["",".targetResolutions[","].damageBeforeDefense"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 1_000_000_000),
              damageAfterDefense: integer(resolution.damageAfterDefense, sfCopyPath(["",".targetResolutions[","].damageAfterDefense"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 1_000_000_000),
              criticalChanceBasisPoints: integer(resolution.criticalChanceBasisPoints, sfCopyPath(["",".targetResolutions[","].criticalChanceBasisPoints"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 10_000),
              criticalDrawValue: integer(resolution.criticalDrawValue, sfCopyPath(["",".targetResolutions[","].criticalDrawValue"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, 10_000),
              critical: resolution.critical,
              computedDamage: integer(resolution.computedDamage, sfCopyPath(["",".targetResolutions[","].computedDamage"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 1_000_000_000),
              appliedDamage,
              beforeHealth,
              afterHealth,
              defeated: resolution.defeated,
              ...(structuredResolution ? {
                skillPower: integer(resolution.skillPower, sfCopyPath(["",".targetResolutions[","].skillPower"],[sfCopyParameter(label),sfCopyParameter(index)]), -1_000_000_000, 1_000_000_000),
              } : {}),
            }
          })
        : fail(((sfDetailP049)=>new SfProjectCopyText("/source_8e7c891a245a281e55edabf2",`${sfDetailP049}.targetResolutions无效`,{p0:sfDetailP049}))(sfCopyParameter(label)))
      : undefined
    const mechanicKind = structuredResolution
      ? raw.mechanicKind == null
        ? null
        : ['attack', 'recovery', 'resource', 'status'].includes(String(raw.mechanicKind))
          ? raw.mechanicKind as TextOpenWorldCombatActionAuthorizationV1['mechanicKind']
          : fail(((sfDetailP050)=>new SfProjectCopyText("/source_7d377249ff6427614e2e1c74",`${sfDetailP050}.mechanicKind无效`,{p0:sfDetailP050}))(sfCopyParameter(label)))
      : undefined
    const parseRecoveryResolutions = (): TextOpenWorldCombatRecoveryResolutionV2[] => {
      if (!Array.isArray(raw.recoveryResolutions) || raw.recoveryResolutions.length > 8) fail(((sfDetailP051)=>new SfProjectCopyText("/source_e466943f5cc3063019d8d87b",`${sfDetailP051}.recoveryResolutions无效`,{p0:sfDetailP051}))(sfCopyParameter(label)))
      return raw.recoveryResolutions.map((value, index) => {
        const item = row(value, sfCopyPath(["",".recoveryResolutions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        exact(item, ['targetCombatantKey', 'scalingAttribute', 'scalingValue', 'baseAmount', 'scalingNumerator', 'scalingDenominator', 'skillPower', 'requestedRecovery', 'appliedRecovery', 'maximumHealth', 'beforeHealth', 'afterHealth'], sfCopyPath(["",".recoveryResolutions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const scalingAttribute = ['power', 'vitality', 'agility'].includes(String(item.scalingAttribute))
          ? item.scalingAttribute as TextOpenWorldCombatRecoveryResolutionV2['scalingAttribute']
          : fail(((sfDetailP052,sfDetailP110)=>new SfProjectCopyText("/source_319ba72370b4b1b8e461d56d",`${sfDetailP052}.recoveryResolutions[${sfDetailP110}].scalingAttribute无效`,{p0:sfDetailP052,p1:sfDetailP110}))(sfCopyParameter(label),sfCopyParameter(index)))
        const scalingValue = integer(item.scalingValue, sfCopyPath(["",".recoveryResolutions[","].scalingValue"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const baseAmount = integer(item.baseAmount, sfCopyPath(["",".recoveryResolutions[","].baseAmount"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const scalingNumerator = integer(item.scalingNumerator, sfCopyPath(["",".recoveryResolutions[","].scalingNumerator"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 100)
        const scalingDenominator = integer(item.scalingDenominator, sfCopyPath(["",".recoveryResolutions[","].scalingDenominator"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, 100)
        const skillPower = integer(item.skillPower, sfCopyPath(["",".recoveryResolutions[","].skillPower"],[sfCopyParameter(label),sfCopyParameter(index)]), -1_000_000_000, 1_000_000_000)
        const requestedRecovery = integer(item.requestedRecovery, sfCopyPath(["",".recoveryResolutions[","].requestedRecovery"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const appliedRecovery = integer(item.appliedRecovery, sfCopyPath(["",".recoveryResolutions[","].appliedRecovery"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const maximumHealth = integer(item.maximumHealth, sfCopyPath(["",".recoveryResolutions[","].maximumHealth"],[sfCopyParameter(label),sfCopyParameter(index)]), 1)
        const beforeHealth = integer(item.beforeHealth, sfCopyPath(["",".recoveryResolutions[","].beforeHealth"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, maximumHealth)
        const afterHealth = integer(item.afterHealth, sfCopyPath(["",".recoveryResolutions[","].afterHealth"],[sfCopyParameter(label),sfCopyParameter(index)]), beforeHealth, maximumHealth)
        if (requestedRecovery !== Math.max(0, baseAmount + Math.floor(scalingValue * scalingNumerator / scalingDenominator) + skillPower)
          || afterHealth !== Math.min(maximumHealth, beforeHealth + requestedRecovery)
          || appliedRecovery !== afterHealth - beforeHealth) fail(((sfDetailP053,sfDetailP111)=>new SfProjectCopyText("/source_7afff2d54d9831025698e5ba",`${sfDetailP053}.recoveryResolutions[${sfDetailP111}]数值不自洽`,{p0:sfDetailP053,p1:sfDetailP111}))(sfCopyParameter(label),sfCopyParameter(index)))
        return {
          targetCombatantKey: token(item.targetCombatantKey, sfCopyPath(["",".recoveryResolutions[","].targetCombatantKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
          scalingAttribute, scalingValue, baseAmount, scalingNumerator, scalingDenominator, skillPower,
          requestedRecovery, appliedRecovery, maximumHealth, beforeHealth, afterHealth,
        }
      })
    }
    const parseResourceResolutions = (): TextOpenWorldCombatResourceResolutionV2[] => {
      if (!Array.isArray(raw.resourceResolutions) || raw.resourceResolutions.length > 1) fail(((sfDetailP054)=>new SfProjectCopyText("/source_99d63426f27aa405fad96557",`${sfDetailP054}.resourceResolutions无效`,{p0:sfDetailP054}))(sfCopyParameter(label)))
      return raw.resourceResolutions.map((value, index) => {
        const item = row(value, sfCopyPath(["",".resourceResolutions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        exact(item, ['targetCombatantKey', 'scalingAttribute', 'scalingValue', 'baseAmount', 'scalingNumerator', 'scalingDenominator', 'skillPower', 'requestedRecovery', 'appliedRecovery', 'maximumSkillResource', 'beforeSkillResource', 'afterSkillResource'], sfCopyPath(["",".resourceResolutions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        if (item.targetCombatantKey !== 'player') fail(((sfDetailP055,sfDetailP112)=>new SfProjectCopyText("/source_fba88aea45e31d4d1e8a74f8",`${sfDetailP055}.resourceResolutions[${sfDetailP112}].targetCombatantKey无效`,{p0:sfDetailP055,p1:sfDetailP112}))(sfCopyParameter(label),sfCopyParameter(index)))
        const scalingAttribute = ['power', 'vitality', 'agility'].includes(String(item.scalingAttribute))
          ? item.scalingAttribute as TextOpenWorldCombatResourceResolutionV2['scalingAttribute']
          : fail(((sfDetailP056,sfDetailP113)=>new SfProjectCopyText("/source_e5ae163c88412126146c056d",`${sfDetailP056}.resourceResolutions[${sfDetailP113}].scalingAttribute无效`,{p0:sfDetailP056,p1:sfDetailP113}))(sfCopyParameter(label),sfCopyParameter(index)))
        const scalingValue = integer(item.scalingValue, sfCopyPath(["",".resourceResolutions[","].scalingValue"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const baseAmount = integer(item.baseAmount, sfCopyPath(["",".resourceResolutions[","].baseAmount"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const scalingNumerator = integer(item.scalingNumerator, sfCopyPath(["",".resourceResolutions[","].scalingNumerator"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 100)
        const scalingDenominator = integer(item.scalingDenominator, sfCopyPath(["",".resourceResolutions[","].scalingDenominator"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, 100)
        const skillPower = integer(item.skillPower, sfCopyPath(["",".resourceResolutions[","].skillPower"],[sfCopyParameter(label),sfCopyParameter(index)]), -1_000_000_000, 1_000_000_000)
        const requestedRecovery = integer(item.requestedRecovery, sfCopyPath(["",".resourceResolutions[","].requestedRecovery"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const appliedRecovery = integer(item.appliedRecovery, sfCopyPath(["",".resourceResolutions[","].appliedRecovery"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const maximumSkillResource = integer(item.maximumSkillResource, sfCopyPath(["",".resourceResolutions[","].maximumSkillResource"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const beforeSkillResource = integer(item.beforeSkillResource, sfCopyPath(["",".resourceResolutions[","].beforeSkillResource"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, maximumSkillResource)
        const afterSkillResource = integer(item.afterSkillResource, sfCopyPath(["",".resourceResolutions[","].afterSkillResource"],[sfCopyParameter(label),sfCopyParameter(index)]), beforeSkillResource, maximumSkillResource)
        if (requestedRecovery !== Math.max(0, baseAmount + Math.floor(scalingValue * scalingNumerator / scalingDenominator) + skillPower)
          || afterSkillResource !== Math.min(maximumSkillResource, beforeSkillResource + requestedRecovery)
          || appliedRecovery !== afterSkillResource - beforeSkillResource) fail(((sfDetailP057,sfDetailP114)=>new SfProjectCopyText("/source_a95b25235d1009ed69471cbc",`${sfDetailP057}.resourceResolutions[${sfDetailP114}]数值不自洽`,{p0:sfDetailP057,p1:sfDetailP114}))(sfCopyParameter(label),sfCopyParameter(index)))
        return {
          targetCombatantKey: 'player', scalingAttribute, scalingValue, baseAmount, scalingNumerator,
          scalingDenominator, skillPower, requestedRecovery, appliedRecovery, maximumSkillResource,
          beforeSkillResource, afterSkillResource,
        }
      })
    }
    const parseStatusResolutions = (): TextOpenWorldCombatStatusResolutionV2[] => {
      if (!Array.isArray(raw.statusResolutions) || raw.statusResolutions.length > 8) fail(((sfDetailP058)=>new SfProjectCopyText("/source_35e6d4e7cd6c751c55513530",`${sfDetailP058}.statusResolutions无效`,{p0:sfDetailP058}))(sfCopyParameter(label)))
      return raw.statusResolutions.map((value, index) => {
        const item = row(value, sfCopyPath(["",".statusResolutions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        exact(item, ['targetCombatantKey', 'statusKey', 'outcome', 'beforeStatus', 'afterStatus'], sfCopyPath(["",".statusResolutions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const outcome = ['applied', 'rejected', 'refreshed', 'stacked', 'max-stacks'].includes(String(item.outcome))
          ? item.outcome as TextOpenWorldCombatStatusResolutionV2['outcome']
          : fail(((sfDetailP059,sfDetailP115)=>new SfProjectCopyText("/source_33c1089e5f0b74afd54acb82",`${sfDetailP059}.statusResolutions[${sfDetailP115}].outcome无效`,{p0:sfDetailP059,p1:sfDetailP115}))(sfCopyParameter(label),sfCopyParameter(index)))
        const statusKey = token(item.statusKey, sfCopyPath(["",".statusResolutions[","].statusKey"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const beforeStatus = item.beforeStatus == null ? null : parseCombatStatusInstanceV2(item.beforeStatus, sfCopyPath(["",".statusResolutions[","].beforeStatus"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const afterStatus = item.afterStatus == null ? null : parseCombatStatusInstanceV2(item.afterStatus, sfCopyPath(["",".statusResolutions[","].afterStatus"],[sfCopyParameter(label),sfCopyParameter(index)]))
        if ((beforeStatus && beforeStatus.statusKey !== statusKey) || (afterStatus && afterStatus.statusKey !== statusKey)) fail(((sfDetailP060,sfDetailP116)=>new SfProjectCopyText("/source_eb6f0327718fca074af6095b",`${sfDetailP060}.statusResolutions[${sfDetailP116}]状态key不一致`,{p0:sfDetailP060,p1:sfDetailP116}))(sfCopyParameter(label),sfCopyParameter(index)))
        if ((outcome === 'applied' && (beforeStatus != null || afterStatus == null))
          || ((outcome === 'rejected' || outcome === 'max-stacks') && canonicalProductProductionJsonV2(beforeStatus) !== canonicalProductProductionJsonV2(afterStatus))
          || ((outcome === 'refreshed' || outcome === 'stacked') && (beforeStatus == null || afterStatus == null))) fail(((sfDetailP061,sfDetailP117)=>new SfProjectCopyText("/source_753d4d748ec0a92b0e065b91",`${sfDetailP061}.statusResolutions[${sfDetailP117}]结果不自洽`,{p0:sfDetailP061,p1:sfDetailP117}))(sfCopyParameter(label),sfCopyParameter(index)))
        return {
          targetCombatantKey: token(item.targetCombatantKey, sfCopyPath(["",".statusResolutions[","].targetCombatantKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
          statusKey, outcome, beforeStatus, afterStatus,
        }
      })
    }
    const recoveryResolutions = structuredResolution ? parseRecoveryResolutions() : undefined
    const resourceResolutions = structuredResolution ? parseResourceResolutions() : undefined
    const statusResolutions = structuredResolution ? parseStatusResolutions() : undefined
    const targetCombatantKeys = uniqueStrings(raw.targetCombatantKeys, sfCopyPath(["",".targetCombatantKeys"],[sfCopyParameter(label)]))
    if (includesResolution && randomRequests!.length !== targetResolutions!.length) fail(((sfDetailP062)=>new SfProjectCopyText("/source_a8055e2a77f09bf4bfe15613",`${sfDetailP062}伤害结果与随机请求数量不一致`,{p0:sfDetailP062}))(sfCopyParameter(label)))
    if (structuredResolution) {
      if (mechanicKind === 'attack' && canonicalProductProductionJsonV2(targetResolutions!.map(item => item.targetCombatantKey)) !== canonicalProductProductionJsonV2(targetCombatantKeys)) fail(((sfDetailP063)=>new SfProjectCopyText("/source_52de42835a52a4d4462968ac",`${sfDetailP063}攻击目标与伤害结果不一致`,{p0:sfDetailP063}))(sfCopyParameter(label)))
      if (mechanicKind !== 'attack' && targetResolutions!.length) fail(((sfDetailP064)=>new SfProjectCopyText("/source_56ab1f883a8a7f710b630ecb",`${sfDetailP064}非攻击机制不能包含伤害结果`,{p0:sfDetailP064}))(sfCopyParameter(label)))
      if ((mechanicKind === 'recovery') !== (recoveryResolutions!.length === 1)) fail(((sfDetailP065)=>new SfProjectCopyText("/source_6401bb5d0b4742ed69cd735d",`${sfDetailP065}recovery结果数量无效`,{p0:sfDetailP065}))(sfCopyParameter(label)))
      if ((mechanicKind === 'resource') !== (resourceResolutions!.length === 1)) fail(((sfDetailP066)=>new SfProjectCopyText("/source_a1095045c745d2549b4d7112",`${sfDetailP066}resource结果数量无效`,{p0:sfDetailP066}))(sfCopyParameter(label)))
      if (mechanicKind === 'status'
        ? canonicalProductProductionJsonV2(statusResolutions!.map(item => item.targetCombatantKey)) !== canonicalProductProductionJsonV2(targetCombatantKeys)
        : statusResolutions!.length > 0) fail(((sfDetailP067)=>new SfProjectCopyText("/source_3731b9c8b0c266284b0d9459",`${sfDetailP067}status结果目标无效`,{p0:sfDetailP067}))(sfCopyParameter(label)))
      if ((actionKind === 'basic-attack' && mechanicKind !== 'attack')
        || ((actionKind === 'item' || actionKind === 'escape') && mechanicKind !== null)) fail(((sfDetailP068)=>new SfProjectCopyText("/source_e309adaf84d8668b1743e633",`${sfDetailP068}行动与mechanicKind不一致`,{p0:sfDetailP068}))(sfCopyParameter(label)))
    }
    return {
      kind: 'combat-action',
      instanceKey: token(raw.instanceKey, sfCopyPath(["",".instanceKey"],[sfCopyParameter(label)]), COMMAND_ID),
      encounterKey: token(raw.encounterKey, sfCopyPath(["",".encounterKey"],[sfCopyParameter(label)])),
      actionKey: token(raw.actionKey, sfCopyPath(["",".actionKey"],[sfCopyParameter(label)])),
      actorKey,
      actorCombatantKey: token(raw.actorCombatantKey, sfCopyPath(["",".actorCombatantKey"],[sfCopyParameter(label)])),
      actionKind,
      skillKey: raw.skillKey == null ? null : token(raw.skillKey, sfCopyPath(["",".skillKey"],[sfCopyParameter(label)])),
      itemKey: raw.itemKey == null ? null : token(raw.itemKey, sfCopyPath(["",".itemKey"],[sfCopyParameter(label)])),
      targetCombatantKeys,
      beforePhase: 'actor-turn',
      beforeRound: integer(raw.beforeRound, sfCopyPath(["",".beforeRound"],[sfCopyParameter(label)]), 1),
      beforeTurnIndex: integer(raw.beforeTurnIndex, sfCopyPath(["",".beforeTurnIndex"],[sfCopyParameter(label)])),
      beforeActiveCombatantKey: token(raw.beforeActiveCombatantKey, sfCopyPath(["",".beforeActiveCombatantKey"],[sfCopyParameter(label)])),
      effectKeys: uniqueStrings(raw.effectKeys, sfCopyPath(["",".effectKeys"],[sfCopyParameter(label)])),
      resourceCost: integer(raw.resourceCost, sfCopyPath(["",".resourceCost"],[sfCopyParameter(label)])),
      cooldownTurns: integer(raw.cooldownTurns, sfCopyPath(["",".cooldownTurns"],[sfCopyParameter(label)])),
      cooldownUntilRound: integer(raw.cooldownUntilRound, sfCopyPath(["",".cooldownUntilRound"],[sfCopyParameter(label)]), 1),
      afterSkillResource: integer(raw.afterSkillResource, sfCopyPath(["",".afterSkillResource"],[sfCopyParameter(label)])),
      ...(resolutionVersion === 1 ? {
        resolutionVersion: 1 as const,
        randomRequests: randomRequests!,
        targetResolutions: targetResolutions!,
        statusEffectKeys: uniqueStrings(raw.statusEffectKeys, sfCopyPath(["",".statusEffectKeys"],[sfCopyParameter(label)])),
      } : structuredResolution ? {
        resolutionVersion: 2 as const,
        randomRequests: randomRequests!,
        targetResolutions: targetResolutions!,
        mechanicKind: mechanicKind!,
        recoveryResolutions: recoveryResolutions!,
        resourceResolutions: resourceResolutions!,
        statusResolutions: statusResolutions!,
        expiredStatusKeys: uniqueStrings(raw.expiredStatusKeys, sfCopyPath(["",".expiredStatusKeys"],[sfCopyParameter(label)])),
        afterStatusInstancesByCombatantKey: parseCombatStatusMapV2(raw.afterStatusInstancesByCombatantKey, `${label}.afterStatusInstancesByCombatantKey`),
      } : {}),
    } satisfies TextOpenWorldCombatActionAuthorizationV1
  }
  if (raw.kind === 'crafting') {
    exact(raw, ['kind', 'recipeKey', 'quantity', 'locationKey', 'baseWorldMinute', 'timeCostMinutes', 'ingredients', 'outputs'], label)
    const parseItems = (value: unknown, field: 'ingredients' | 'outputs') => {
      if (!Array.isArray(value) || value.length < 1 || value.length > 128) fail(((sfDetailP069,sfDetailP118)=>new SfProjectCopyText("/source_9f36e7d6513fd3816d92804e",`${sfDetailP069}.${sfDetailP118}无效`,{p0:sfDetailP069,p1:sfDetailP118}))(sfCopyParameter(label),sfCopyParameter(field)))
      const items = value.map((entry, index) => {
        const parsed = row(entry, `${label}.${field}[${index}]`)
        exact(parsed, ['itemKey', 'quantity', 'beforeQuantity', 'afterQuantity'], `${label}.${field}[${index}]`)
        const itemQuantity = integer(parsed.quantity, `${label}.${field}[${index}].quantity`, 1, 1_000_000)
        const beforeQuantity = integer(parsed.beforeQuantity, `${label}.${field}[${index}].beforeQuantity`, 0, 1_000_000_000)
        const afterQuantity = integer(parsed.afterQuantity, `${label}.${field}[${index}].afterQuantity`, 0, 1_000_000_000)
        if (field === 'ingredients' ? afterQuantity !== beforeQuantity - itemQuantity : afterQuantity !== beforeQuantity + itemQuantity) {
          fail(((sfDetailP070,sfDetailP119,sfDetailP2)=>new SfProjectCopyText("/source_e7ddf3bfd2760b016c8c042c",`${sfDetailP070}.${sfDetailP119}[${sfDetailP2}]数量变化不自洽`,{p0:sfDetailP070,p1:sfDetailP119,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(field),sfCopyParameter(index)))
        }
        return { itemKey: token(parsed.itemKey, `${label}.${field}[${index}].itemKey`), quantity: itemQuantity, beforeQuantity, afterQuantity }
      })
      if (new Set(items.map(item => item.itemKey)).size !== items.length) fail(((sfDetailP071,sfDetailP120)=>new SfProjectCopyText("/source_a0694688e453d81f00668d0d",`${sfDetailP071}.${sfDetailP120}物品不能重复`,{p0:sfDetailP071,p1:sfDetailP120}))(sfCopyParameter(label),sfCopyParameter(field)))
      return items
    }
    const ingredients = parseItems(raw.ingredients, 'ingredients')
    const outputs = parseItems(raw.outputs, 'outputs')
    if (ingredients.some(ingredient => outputs.some(output => output.itemKey === ingredient.itemKey))) fail(((sfDetailP072)=>new SfProjectCopyText("/source_91db6f2f8b9125443b215c42",`${sfDetailP072}输入与输出物品不能重叠`,{p0:sfDetailP072}))(sfCopyParameter(label)))
    return {
      kind: 'crafting', recipeKey: token(raw.recipeKey, sfCopyPath(["",".recipeKey"],[sfCopyParameter(label)])),
      quantity: integer(raw.quantity, sfCopyPath(["",".quantity"],[sfCopyParameter(label)]), 1, 1_000),
      locationKey: token(raw.locationKey, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)])),
      baseWorldMinute: integer(raw.baseWorldMinute, sfCopyPath(["",".baseWorldMinute"],[sfCopyParameter(label)])),
      timeCostMinutes: integer(raw.timeCostMinutes, sfCopyPath(["",".timeCostMinutes"],[sfCopyParameter(label)])),
      ingredients, outputs,
    } satisfies TextOpenWorldCraftingAuthorizationV1
  }
  if (raw.kind === 'transaction') {
    exact(raw, ['kind', 'transactionKind', 'vendorKey', 'vendorActorKey', 'itemKey', 'quantity', 'currencyKey', 'locationKey', 'worldMinute', 'attitude', 'price', 'before', 'after'], label)
    const transactionKind = raw.transactionKind === 'buy' || raw.transactionKind === 'sell'
      ? raw.transactionKind
      : fail(((sfDetailP073)=>new SfProjectCopyText("/source_39de0f3c4632ab99e28738cd",`${sfDetailP073}.transactionKind无效`,{p0:sfDetailP073}))(sfCopyParameter(label)))
    if (raw.currencyKey !== 'currency') fail(((sfDetailP074)=>new SfProjectCopyText("/source_2d288862802a2b11793eaf2e",`${sfDetailP074}.currencyKey无效`,{p0:sfDetailP074}))(sfCopyParameter(label)))
    const attitude = raw.attitude === 'bad' || raw.attitude === 'neutral' || raw.attitude === 'good'
      ? raw.attitude
      : fail(((sfDetailP075)=>new SfProjectCopyText("/source_7c0f17b9dc21612d51d61ec6",`${sfDetailP075}.attitude无效`,{p0:sfDetailP075}))(sfCopyParameter(label)))
    const price = row(raw.price, sfCopyPath(["",".price"],[sfCopyParameter(label)]))
    exact(price, ['baseValue', 'vendorMultiplierBasisPoints', 'relationshipMultiplierBasisPoints', 'rounding', 'unitPrice', 'totalPrice'], sfCopyPath(["",".price"],[sfCopyParameter(label)]))
    const rounding = price.rounding === 'ceil' || price.rounding === 'floor' ? price.rounding : fail(((sfDetailP076)=>new SfProjectCopyText("/source_8ec67137788ae9e69c901a29",`${sfDetailP076}.price.rounding无效`,{p0:sfDetailP076}))(sfCopyParameter(label)))
    if ((transactionKind === 'buy' ? 'ceil' : 'floor') !== rounding) fail(((sfDetailP077)=>new SfProjectCopyText("/source_e7ad4b6469b3d7cbc4bf7d94",`${sfDetailP077}.price.rounding与交易方向不一致`,{p0:sfDetailP077}))(sfCopyParameter(label)))
    const quantity = integer(raw.quantity, sfCopyPath(["",".quantity"],[sfCopyParameter(label)]), 1, 1_000_000)
    const unitPrice = integer(price.unitPrice, sfCopyPath(["",".price.unitPrice"],[sfCopyParameter(label)]), 1, 1_000_000_000)
    const totalPrice = integer(price.totalPrice, sfCopyPath(["",".price.totalPrice"],[sfCopyParameter(label)]), 1, 1_000_000_000)
    if (unitPrice * quantity !== totalPrice || !Number.isSafeInteger(unitPrice * quantity)) fail(((sfDetailP078)=>new SfProjectCopyText("/source_12e6a5e3eaeff13f52f9ad84",`${sfDetailP078}.price总价不自洽`,{p0:sfDetailP078}))(sfCopyParameter(label)))
    const parseBalance = (value: unknown, field: 'before' | 'after') => {
      const balance = row(value, `${label}.${field}`)
      exact(balance, ['currency', 'playerItemQuantity', 'vendorStockQuantity'], `${label}.${field}`)
      return {
        currency: integer(balance.currency, `${label}.${field}.currency`, 0, 1_000_000_000),
        playerItemQuantity: integer(balance.playerItemQuantity, `${label}.${field}.playerItemQuantity`, 0, 1_000_000_000),
        vendorStockQuantity: balance.vendorStockQuantity == null ? null : integer(balance.vendorStockQuantity, `${label}.${field}.vendorStockQuantity`, 0, 1_000_000),
      }
    }
    const before = parseBalance(raw.before, 'before')
    const after = parseBalance(raw.after, 'after')
    const direction = transactionKind === 'buy' ? 1 : -1
    if (after.playerItemQuantity !== before.playerItemQuantity + direction * quantity
      || after.currency !== before.currency - direction * totalPrice
      || (before.vendorStockQuantity == null) !== (after.vendorStockQuantity == null)
      || (before.vendorStockQuantity != null && after.vendorStockQuantity !== before.vendorStockQuantity - direction * quantity)) {
      fail(((sfDetailP079)=>new SfProjectCopyText("/source_8d45339cfe6ca170933a5f2d",`${sfDetailP079}交易余额变化不自洽`,{p0:sfDetailP079}))(sfCopyParameter(label)))
    }
    return {
      kind: 'transaction', transactionKind,
      vendorKey: token(raw.vendorKey, sfCopyPath(["",".vendorKey"],[sfCopyParameter(label)])),
      vendorActorKey: token(raw.vendorActorKey, sfCopyPath(["",".vendorActorKey"],[sfCopyParameter(label)])),
      itemKey: token(raw.itemKey, sfCopyPath(["",".itemKey"],[sfCopyParameter(label)])), quantity, currencyKey: 'currency',
      locationKey: token(raw.locationKey, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)])),
      worldMinute: integer(raw.worldMinute, sfCopyPath(["",".worldMinute"],[sfCopyParameter(label)])), attitude,
      price: {
        baseValue: integer(price.baseValue, sfCopyPath(["",".price.baseValue"],[sfCopyParameter(label)]), 1, 1_000_000_000),
        vendorMultiplierBasisPoints: integer(price.vendorMultiplierBasisPoints, sfCopyPath(["",".price.vendorMultiplierBasisPoints"],[sfCopyParameter(label)]), 100, 1_000_000),
        relationshipMultiplierBasisPoints: integer(price.relationshipMultiplierBasisPoints, sfCopyPath(["",".price.relationshipMultiplierBasisPoints"],[sfCopyParameter(label)]), 100, 1_000_000),
        rounding, unitPrice, totalPrice,
      },
      before, after,
    } satisfies TextOpenWorldTransactionAuthorizationV1
  }
  if (raw.kind === 'quest-objective') {
    exact(raw, ['kind', 'instanceKey', 'definitionKey', 'stageKey', 'objectiveKey', 'worldMinute', 'fromStatus', 'toStatus'], label)
    if (raw.fromStatus !== 'active' || raw.toStatus !== 'completed') fail(((sfDetailP080)=>new SfProjectCopyText("/source_5a82390a2862d6b242cafd8a",`${sfDetailP080}.objective状态边无效`,{p0:sfDetailP080}))(sfCopyParameter(label)))
    return {
      kind: 'quest-objective', instanceKey: token(raw.instanceKey, sfCopyPath(["",".instanceKey"],[sfCopyParameter(label)])),
      definitionKey: token(raw.definitionKey, sfCopyPath(["",".definitionKey"],[sfCopyParameter(label)])), stageKey: token(raw.stageKey, sfCopyPath(["",".stageKey"],[sfCopyParameter(label)])),
      objectiveKey: token(raw.objectiveKey, sfCopyPath(["",".objectiveKey"],[sfCopyParameter(label)])), worldMinute: integer(raw.worldMinute, sfCopyPath(["",".worldMinute"],[sfCopyParameter(label)])),
      fromStatus: 'active', toStatus: 'completed',
    } satisfies TextOpenWorldObjectiveAuthorizationV1
  }
  if (raw.kind === 'quest-tracking') {
    exact(raw, ['kind', 'instanceKey', 'definitionKey', 'worldMinute', 'operation', 'slot', 'beforePrimaryInstanceKey', 'beforePinnedInstanceKeys'], label)
    if (!Array.isArray(raw.beforePinnedInstanceKeys) || raw.beforePinnedInstanceKeys.length > 3) fail(((sfDetailP081)=>new SfProjectCopyText("/source_8f7df44ebafd15844babf1e9",`${sfDetailP081}.beforePinnedInstanceKeys无效`,{p0:sfDetailP081}))(sfCopyParameter(label)))
    const beforePinnedInstanceKeys = raw.beforePinnedInstanceKeys.map((value, index) => token(value, sfCopyPath(["",".beforePinnedInstanceKeys[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
    if (new Set(beforePinnedInstanceKeys).size !== beforePinnedInstanceKeys.length) fail(((sfDetailP082)=>new SfProjectCopyText("/source_07b427ae5dcd11e0463e79ed",`${sfDetailP082}.beforePinnedInstanceKeys不能重复`,{p0:sfDetailP082}))(sfCopyParameter(label)))
    const operation = raw.operation === 'track' || raw.operation === 'untrack' ? raw.operation : fail(((sfDetailP083)=>new SfProjectCopyText("/source_11b2eb88f1e4d290ac307440",`${sfDetailP083}.operation无效`,{p0:sfDetailP083}))(sfCopyParameter(label)))
    const slot = raw.slot === 'primary' || raw.slot === 'pinned' ? raw.slot : fail(((sfDetailP084)=>new SfProjectCopyText("/source_165ec1b76ecdc46c0f8c69dd",`${sfDetailP084}.slot无效`,{p0:sfDetailP084}))(sfCopyParameter(label)))
    return {
      kind: 'quest-tracking', instanceKey: token(raw.instanceKey, sfCopyPath(["",".instanceKey"],[sfCopyParameter(label)])),
      definitionKey: token(raw.definitionKey, sfCopyPath(["",".definitionKey"],[sfCopyParameter(label)])), worldMinute: integer(raw.worldMinute, sfCopyPath(["",".worldMinute"],[sfCopyParameter(label)])),
      operation, slot, beforePrimaryInstanceKey: raw.beforePrimaryInstanceKey == null ? null : token(raw.beforePrimaryInstanceKey, sfCopyPath(["",".beforePrimaryInstanceKey"],[sfCopyParameter(label)])),
      beforePinnedInstanceKeys,
    } satisfies TextOpenWorldQuestTrackingAuthorizationV1
  }
  if (raw.kind !== 'quest-transition') fail(((sfDetailP085)=>new SfProjectCopyText("/source_84352fce149db8173cca2ab2",`${sfDetailP085}.kind无效`,{p0:sfDetailP085}))(sfCopyParameter(label)))
  exact(raw, ['kind', 'instanceKey', 'definitionKey', 'worldMinute', 'transitions'], label)
  if (!Array.isArray(raw.transitions) || raw.transitions.length < 1 || raw.transitions.length > 8) fail(((sfDetailP086)=>new SfProjectCopyText("/source_061e2aa9d57376582289e5bb",`${sfDetailP086}.transitions无效`,{p0:sfDetailP086}))(sfCopyParameter(label)))
  const statuses = new Set(['locked', 'available', 'revealed', 'accepted', 'active', 'suspended', 'completed', 'failed', 'expired', 'abandoned', 'withdrawn'])
  const intents = new Set(['unlock', 'reveal', 'accept', 'activate', 'suspend', 'resume', 'advance-stage', 'complete', 'fail', 'abandon', 'expire', 'withdraw', 'reoffer'])
  return {
    kind: 'quest-transition',
    instanceKey: token(raw.instanceKey, sfCopyPath(["",".instanceKey"],[sfCopyParameter(label)])),
    definitionKey: token(raw.definitionKey, sfCopyPath(["",".definitionKey"],[sfCopyParameter(label)])),
    worldMinute: integer(raw.worldMinute, sfCopyPath(["",".worldMinute"],[sfCopyParameter(label)])),
    transitions: raw.transitions.map((value, index) => {
      const step = row(value, sfCopyPath(["",".transitions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      exact(step, ['intent', 'actorKind', 'fromStatus', 'toStatus', 'stageKey'], sfCopyPath(["",".transitions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      const actorKind: 'player' | 'system' = step.actorKind === 'player' || step.actorKind === 'system'
        ? step.actorKind
        : fail(((sfDetailP087,sfDetailP121)=>new SfProjectCopyText("/source_450f14739ba6170993a1ceb3",`${sfDetailP087}.transitions[${sfDetailP121}].actorKind无效`,{p0:sfDetailP087,p1:sfDetailP121}))(sfCopyParameter(label),sfCopyParameter(index)))
      return {
        intent: token(step.intent, sfCopyPath(["",".transitions[","].intent"],[sfCopyParameter(label),sfCopyParameter(index)])) as TextOpenWorldQuestTransitionAuthorizationV1['transitions'][number]['intent'],
        actorKind,
        fromStatus: token(step.fromStatus, sfCopyPath(["",".transitions[","].fromStatus"],[sfCopyParameter(label),sfCopyParameter(index)])) as TextOpenWorldQuestTransitionAuthorizationV1['transitions'][number]['fromStatus'],
        toStatus: token(step.toStatus, sfCopyPath(["",".transitions[","].toStatus"],[sfCopyParameter(label),sfCopyParameter(index)])) as TextOpenWorldQuestTransitionAuthorizationV1['transitions'][number]['toStatus'],
        stageKey: step.stageKey == null ? null : token(step.stageKey, sfCopyPath(["",".transitions[","].stageKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
      }
    }).map((step, index) => {
      if (!intents.has(step.intent) || !statuses.has(step.fromStatus) || !statuses.has(step.toStatus)) fail(((sfDetailP088,sfDetailP122)=>new SfProjectCopyText("/source_bfb1d73a96578e7387020fde",`${sfDetailP088}.transitions[${sfDetailP122}]枚举无效`,{p0:sfDetailP088,p1:sfDetailP122}))(sfCopyParameter(label),sfCopyParameter(index)))
      return step
    }),
  }
}

function parsePlan(value: unknown, label: string): TextOpenWorldEffectPlanV1 {
  const parsed = row(value, label); exact(parsed, ['schema', 'version', 'claimKey', 'baseStateHash', 'resultingStateHash', 'effectKeys', 'effects', 'authorization', 'impactDomains', 'previewChanges', 'planHash'], label)
  if (parsed.schema !== 'storyforge.text-open-world.effect-plan' || parsed.version !== 1) fail(((sfDetailP089)=>new SfProjectCopyText("/source_831f2657ca0fe0e20a35a857",`${sfDetailP089} schema/version无效`,{p0:sfDetailP089}))(sfCopyParameter(label)))
  const effectKeys = uniqueStrings(parsed.effectKeys, sfCopyPath(["",".effectKeys"],[sfCopyParameter(label)]))
  if (!Array.isArray(parsed.effects) || parsed.effects.length !== effectKeys.length) fail(((sfDetailP090)=>new SfProjectCopyText("/source_49d9e1b60eb820597c228c79",`${sfDetailP090}.effects无效`,{p0:sfDetailP090}))(sfCopyParameter(label)))
  const effects = parsed.effects.map((value, index) => {
    const effect = row(value, sfCopyPath(["",".effects[","]"],[sfCopyParameter(label),sfCopyParameter(index)])); exact(effect, ['key', 'operation', 'payload'], sfCopyPath(["",".effects[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
    if (token(effect.key, sfCopyPath(["",".effects[","].key"],[sfCopyParameter(label),sfCopyParameter(index)])) !== effectKeys[index]) fail(((sfDetailP091)=>new SfProjectCopyText("/source_33ee9545d6009de0eaf2113d",`${sfDetailP091}.effects与effectKeys顺序不一致`,{p0:sfDetailP091}))(sfCopyParameter(label)))
    token(effect.operation, sfCopyPath(["",".effects[","].operation"],[sfCopyParameter(label),sfCopyParameter(index)])); canonicalProductProductionJsonV2(effect.payload)
    return structuredClone(effect) as TextOpenWorldEffectDefinitionV1
  })
  const impactDomains = uniqueStrings(parsed.impactDomains, sfCopyPath(["",".impactDomains"],[sfCopyParameter(label)]), new Set(IMPACT_DOMAINS)) as TextOpenWorldEffectImpactDomainV1[]
  if (!Array.isArray(parsed.previewChanges)) fail(((sfDetailP092)=>new SfProjectCopyText("/source_6e7408a2f6aa75151bef2a00",`${sfDetailP092}.previewChanges必须是数组`,{p0:sfDetailP092}))(sfCopyParameter(label)))
  return {
    schema: 'storyforge.text-open-world.effect-plan', version: 1,
    claimKey: token(parsed.claimKey, sfCopyPath(["",".claimKey"],[sfCopyParameter(label)]), COMMAND_ID),
    baseStateHash: hash(parsed.baseStateHash, sfCopyPath(["",".baseStateHash"],[sfCopyParameter(label)])), resultingStateHash: hash(parsed.resultingStateHash, sfCopyPath(["",".resultingStateHash"],[sfCopyParameter(label)])),
    effectKeys, effects, authorization: parseAuthorization(parsed.authorization, `${label}.authorization`), impactDomains,
    previewChanges: parsed.previewChanges.map((item, index) => parseChange(item, sfCopyPath(["",".previewChanges[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))),
    planHash: hash(parsed.planHash, sfCopyPath(["",".planHash"],[sfCopyParameter(label)])),
  }
}

function parseReceipt(value: unknown, label: string | SfProjectCopyFragment): TextOpenWorldEffectReceiptV1 {
  const parsed = row(value, label); exact(parsed, ['schema', 'version', 'claimKey', 'planHash', 'baseStateHash', 'resultingStateHash', 'impactDomains', 'changes'], label)
  if (parsed.schema !== 'storyforge.text-open-world.effect-receipt' || parsed.version !== 1) fail(((sfDetailP093)=>new SfProjectCopyText("/source_831f2657ca0fe0e20a35a857",`${sfDetailP093} schema/version无效`,{p0:sfDetailP093}))(sfCopyParameter(label)))
  if (!Array.isArray(parsed.changes)) fail(((sfDetailP094)=>new SfProjectCopyText("/source_798d6f95554d3d2fc7d6d494",`${sfDetailP094}.changes必须是数组`,{p0:sfDetailP094}))(sfCopyParameter(label)))
  return {
    schema: 'storyforge.text-open-world.effect-receipt', version: 1,
    claimKey: token(parsed.claimKey, sfCopyPath(["",".claimKey"],[sfCopyParameter(label)]), COMMAND_ID), planHash: hash(parsed.planHash, sfCopyPath(["",".planHash"],[sfCopyParameter(label)])),
    baseStateHash: hash(parsed.baseStateHash, sfCopyPath(["",".baseStateHash"],[sfCopyParameter(label)])), resultingStateHash: hash(parsed.resultingStateHash, sfCopyPath(["",".resultingStateHash"],[sfCopyParameter(label)])),
    impactDomains: uniqueStrings(parsed.impactDomains, sfCopyPath(["",".impactDomains"],[sfCopyParameter(label)]), new Set(IMPACT_DOMAINS)) as TextOpenWorldEffectImpactDomainV1[],
    changes: parsed.changes.map((item, index) => parseChange(item, sfCopyPath(["",".changes[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))),
  }
}

function parseOutcome(value: unknown, label: string | SfProjectCopyFragment): TextOpenWorldCommandOutcomeV1 {
  if (value !== 'success' && value !== 'failure' && value !== 'degraded') fail(((sfDetailP095)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP095}无效`,{p0:sfDetailP095}))(sfCopyParameter(label)))
  return value
}

function parseDegradation(value: unknown, outcome: TextOpenWorldCommandOutcomeV1, label: string): TextOpenWorldDegradationV1 | null {
  if (value == null) {
    if (outcome === 'degraded') fail(((sfDetailP096)=>new SfProjectCopyText("/source_5a3ef3e50a34eb76bcb3fc14",`${sfDetailP096}在degraded结果中不能为空`,{p0:sfDetailP096}))(sfCopyParameter(label)))
    return null
  }
  if (outcome !== 'degraded') fail(((sfDetailP097)=>new SfProjectCopyText("/source_28478f3e9ce5689eb35b5894",`${sfDetailP097}只能用于degraded结果`,{p0:sfDetailP097}))(sfCopyParameter(label)))
  const parsed = row(value, label); exact(parsed, ['code', 'message', 'unavailableCapability', 'fallback'], label)
  const readable = (child: unknown, childLabel: string, maximum = 2_000) => {
    if (typeof child !== 'string' || !child.trim() || child.length > maximum) fail(((sfDetailP098)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP098}无效`,{p0:sfDetailP098}))(sfCopyParameter(childLabel)))
    return child.trim().normalize('NFC')
  }
  return {
    code: token(parsed.code, sfCopyPath(["",".code"],[sfCopyParameter(label)])),
    message: readable(parsed.message, `${label}.message`),
    unavailableCapability: token(parsed.unavailableCapability, sfCopyPath(["",".unavailableCapability"],[sfCopyParameter(label)])),
    fallback: readable(parsed.fallback, `${label}.fallback`),
  }
}

function parseOutcomeReason(value: unknown, outcome: TextOpenWorldCommandOutcomeV1, label: string | SfProjectCopyFragment): TextOpenWorldOutcomeReasonV1 | null {
  if (value == null) {
    if (outcome === 'failure') fail(((sfDetailP099)=>new SfProjectCopyText("/source_8efbf846961526ac088447c1",`${sfDetailP099}在failure结果中不能为空`,{p0:sfDetailP099}))(sfCopyParameter(label)))
    return null
  }
  if (outcome !== 'failure') fail(((sfDetailP0100)=>new SfProjectCopyText("/source_1e9182446b37a1f66ae6f8d3",`${sfDetailP0100}只能用于failure结果`,{p0:sfDetailP0100}))(sfCopyParameter(label)))
  const parsed = row(value, label); exact(parsed, ['code', 'message'], label)
  if (typeof parsed.message !== 'string' || !parsed.message.trim() || parsed.message.length > 2_000) fail(((sfDetailP0101)=>new SfProjectCopyText("/source_8ecfb15c7b1f86cd47037176",`${sfDetailP0101}.message无效`,{p0:sfDetailP0101}))(sfCopyParameter(label)))
  return { code: token(parsed.code, sfCopyPath(["",".code"],[sfCopyParameter(label)])), message: parsed.message.trim().normalize('NFC') }
}

export function parseTextOpenWorldRandomResolvedEventPayloadV1(value: unknown): TextOpenWorldRandomResolvedEventPayloadV1 {
  const parsed = row(value, 'randomEvent'); exact(parsed, ['schema', 'version', 'commandId', 'commandSequence', 'ruleset', 'evidence'], 'randomEvent')
  if (parsed.schema !== 'storyforge.text-open-world.random-resolved-event' || parsed.version !== 1) fail(new SfProjectCopyText("/source_d0dcee6c940204638dc4489a",'randomEvent schema/version无效'))
  return {
    schema: 'storyforge.text-open-world.random-resolved-event', version: 1,
    commandId: token(parsed.commandId, 'randomEvent.commandId', COMMAND_ID), commandSequence: integer(parsed.commandSequence, 'randomEvent.commandSequence', 1),
    ruleset: parseRuleset(parsed.ruleset, 'randomEvent.ruleset'), evidence: parseTextOpenWorldRandomEvidenceV1(parsed.evidence, 'randomEvent.evidence'),
  }
}

export function parseTextOpenWorldEffectsAppliedEventPayloadV1(value: unknown): TextOpenWorldEffectsAppliedEventPayloadV1 {
  const parsed = row(value, 'effectsEvent'); exact(parsed, ['schema', 'version', 'commandId', 'commandSequence', 'ruleset', 'randomEventSequences', 'outcome', 'reason', 'degradation', 'plan', 'receipt', 'outcomeFingerprint'], 'effectsEvent')
  if (parsed.schema !== 'storyforge.text-open-world.effects-applied-event' || parsed.version !== 1) fail(new SfProjectCopyText("/source_259822b8b72f1320c1559d83",'effectsEvent schema/version无效'))
  const plan = parsePlan(parsed.plan, 'effectsEvent.plan'); const receipt = parseReceipt(parsed.receipt, 'effectsEvent.receipt'); const outcome = parseOutcome(parsed.outcome, 'effectsEvent.outcome'); const reason = parseOutcomeReason(parsed.reason, outcome, 'effectsEvent.reason'); const degradation = parseDegradation(parsed.degradation, outcome, 'effectsEvent.degradation')
  if (receipt.claimKey !== plan.claimKey || receipt.planHash !== plan.planHash || receipt.baseStateHash !== plan.baseStateHash || receipt.resultingStateHash !== plan.resultingStateHash || canonicalProductProductionJsonV2(receipt.impactDomains) !== canonicalProductProductionJsonV2(plan.impactDomains) || canonicalProductProductionJsonV2(receipt.changes) !== canonicalProductProductionJsonV2(plan.previewChanges)) fail(new SfProjectCopyText("/source_551fad4e7cf32a95ea4ddf82",'effectsEvent plan与receipt不一致'))
  return {
    schema: 'storyforge.text-open-world.effects-applied-event', version: 1,
    commandId: token(parsed.commandId, 'effectsEvent.commandId', COMMAND_ID), commandSequence: integer(parsed.commandSequence, 'effectsEvent.commandSequence', 1),
    ruleset: parseRuleset(parsed.ruleset, 'effectsEvent.ruleset'), randomEventSequences: uniqueIntegers(parsed.randomEventSequences, 'effectsEvent.randomEventSequences'),
    outcome, reason, degradation, plan, receipt, outcomeFingerprint: hash(parsed.outcomeFingerprint, 'effectsEvent.outcomeFingerprint'),
  }
}

export async function resolveTextOpenWorldRandomEvidenceV1(input: {
  seed: string
  commandId: string
  commandSequence: number
  drawIndex: number
  request: TextOpenWorldRandomRequestV1 | unknown
}): Promise<TextOpenWorldRandomEvidenceV1> {
  if (typeof input.seed !== 'string' || !input.seed.trim() || input.seed.length > 500) fail(new SfProjectCopyText("/source_75086d9251614f411691e04b",'随机seed无效'))
  const request = parseTextOpenWorldRandomRequestV1(input.request)
  const commandId = token(input.commandId, 'commandId', COMMAND_ID); const commandSequence = integer(input.commandSequence, 'commandSequence', 1); const drawIndex = integer(input.drawIndex, 'drawIndex', 0, 1_000_000)
  const algorithm = 'sha256-range-v1' as const
  const seedHash = await hashProductProductionValueV2(input.seed)
  const inputHash = await hashProductProductionValueV2({ algorithm, seed: input.seed, commandId, commandSequence, drawIndex, ...request })
  const sample = Number.parseInt(inputHash.slice(0, 8), 16)
  const value = request.minimumInclusive + sample % (request.maximumInclusive - request.minimumInclusive + 1)
  return { ...request, algorithm, seedHash, inputHash, drawIndex, value }
}

async function outcomeFingerprint(input: {
  commandId: string
  commandSequence: number
  ruleset: TextOpenWorldRulesetStampV1
  requests: TextOpenWorldRandomRequestV1[]
  plan: TextOpenWorldEffectPlanV1
  receipt: TextOpenWorldEffectReceiptV1
  outcome: TextOpenWorldCommandOutcomeV1
  degradation: TextOpenWorldDegradationV1 | null
  reason: TextOpenWorldOutcomeReasonV1 | null
}) { return hashProductProductionValueV2({ schema: 'storyforge.text-open-world.outcome-batch', version: 1, ...input }) }

export async function createTextOpenWorldOutcomeFingerprintV1(input: {
  commandId: string
  commandSequence: number
  ruleset: TextOpenWorldRulesetStampV1
  randomRequests: TextOpenWorldRandomRequestV1[]
  plan: TextOpenWorldEffectPlanV1
  receipt: TextOpenWorldEffectReceiptV1
  outcome: TextOpenWorldCommandOutcomeV1
  degradation: TextOpenWorldDegradationV1 | null
  reason: TextOpenWorldOutcomeReasonV1 | null
}): Promise<string> {
  const ruleset = parseRuleset(input.ruleset, 'ruleset')
  const requests = input.randomRequests.map((request, index) => parseTextOpenWorldRandomRequestV1(request, `randomRequests[${index}]`))
  const effect = parseTextOpenWorldEffectsAppliedEventPayloadV1({
    schema: 'storyforge.text-open-world.effects-applied-event', version: 1,
    commandId: input.commandId, commandSequence: input.commandSequence, ruleset, randomEventSequences: [],
    outcome: input.outcome, reason: input.reason, degradation: input.degradation,
    plan: input.plan, receipt: input.receipt, outcomeFingerprint: '0'.repeat(64),
  })
  return outcomeFingerprint({ commandId: effect.commandId, commandSequence: effect.commandSequence, ruleset, requests, plan: effect.plan, receipt: effect.receipt, outcome: effect.outcome, reason: effect.reason, degradation: effect.degradation })
}

function payload(event: ProductRuntimeEvent): unknown { try { return JSON.parse(event.payloadJson) } catch { fail(((sfDetailP0102)=>new SfProjectCopyText("/source_b0f074163a85c0b2aa97e3d7",`事件${sfDetailP0102} payload不是合法JSON`,{p0:sfDetailP0102}))(sfCopyParameter(event.sequence))) } }

export async function replayTextOpenWorldEventProtocolV1(events: readonly ProductRuntimeEvent[], seed: string): Promise<TextOpenWorldEventProtocolProjectionV1> {
  const projection: TextOpenWorldEventProtocolProjectionV1 = {
    schema: 'storyforge.text-open-world.event-protocol-projection', version: 1, sessionId: null, lastSequence: 0, batches: [], pendingCommandId: null,
  }
  let pending: TextOpenWorldEventBatchProjectionV1 | null = null
  const randomRequests: TextOpenWorldRandomRequestV1[] = []
  const priorEventsBySequence = new Map<number, ProductRuntimeEvent>()
  for (const event of events) {
    if (event.sequence !== projection.lastSequence + 1) fail(((sfDetailP0103,sfDetailP123)=>new SfProjectCopyText("/source_5b230811522735a2d86d0f19",`事件序号不连续:${sfDetailP0103}->${sfDetailP123}`,{p0:sfDetailP0103,p1:sfDetailP123}))(sfCopyParameter(projection.lastSequence + 1),sfCopyParameter(event.sequence)))
    if (projection.sessionId == null) projection.sessionId = event.sessionId
    else if (projection.sessionId !== event.sessionId) fail(new SfProjectCopyText("/source_25c6f1452d43843324ae3857",'事件流混入其他Session'))
    if (event.type === 'text-open-world.command.committed') {
      if (pending) fail(((sfDetailP0104)=>new SfProjectCopyText("/source_66019d525f81eac7d2a79988",`上一命令尚未终结:${sfDetailP0104}`,{p0:sfDetailP0104}))(sfCopyParameter(pending.commandId)))
      const command = parseTextOpenWorldCommandEventPayloadV1(payload(event))
      if (command.envelope.sessionId !== event.sessionId || command.envelope.commandId !== event.commandId || command.envelope.baseSequence !== projection.lastSequence || command.resultingSequence !== event.sequence) fail(new SfProjectCopyText("/source_e2b35022dfab8f4f51e72165",'命令事件索引或顺序无效'))
      pending = { commandId: command.envelope.commandId, commandSequence: event.sequence, randomEventSequences: [], effectsEventSequence: null, ruleset: null, outcomeFingerprint: null }
      randomRequests.length = 0
    } else if (event.type === 'text-open-world.random.resolved') {
      if (!pending) fail(new SfProjectCopyText("/source_51d869f4a1ea18084f87af02",'随机事件前没有待处理命令'))
      const random = parseTextOpenWorldRandomResolvedEventPayloadV1(payload(event))
      if (random.commandId !== pending.commandId || random.commandSequence !== pending.commandSequence || random.evidence.drawIndex !== pending.randomEventSequences.length) fail(new SfProjectCopyText("/source_4fca79e6ad083de2ce117861",'随机事件命令归属或drawIndex无效'))
      if (pending.ruleset && canonicalProductProductionJsonV2(pending.ruleset) !== canonicalProductProductionJsonV2(random.ruleset)) fail(new SfProjectCopyText("/source_fa70e5cb67e2d40c3391550c",'同一命令批次ruleset不一致'))
      const request = requestFromEvidence(random.evidence)
      const expected = await resolveTextOpenWorldRandomEvidenceV1({ seed, commandId: pending.commandId, commandSequence: pending.commandSequence, drawIndex: random.evidence.drawIndex, request })
      if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(random.evidence)) fail(new SfProjectCopyText("/source_c6b46375b3be1835c1c306fc",'随机证据无法由Session seed重放'))
      pending.ruleset = random.ruleset; pending.randomEventSequences.push(event.sequence); randomRequests.push(request)
    } else if (event.type === 'text-open-world.effects.applied') {
      if (!pending) fail(new SfProjectCopyText("/source_2404b9d36a47f05929c2f3e3",'Effect事件前没有待处理命令'))
      const effect = parseTextOpenWorldEffectsAppliedEventPayloadV1(payload(event))
      if (effect.commandId !== pending.commandId || effect.commandSequence !== pending.commandSequence || canonicalProductProductionJsonV2(effect.randomEventSequences) !== canonicalProductProductionJsonV2(pending.randomEventSequences)) fail(new SfProjectCopyText("/source_48a92804cbc7ca2223845e0c",'Effect事件命令归属或随机证据序列无效'))
      if (pending.ruleset && canonicalProductProductionJsonV2(pending.ruleset) !== canonicalProductProductionJsonV2(effect.ruleset)) fail(new SfProjectCopyText("/source_fa70e5cb67e2d40c3391550c",'同一命令批次ruleset不一致'))
      const { planHash, ...planBody } = effect.plan
      if (await hashProductProductionValueV2(planBody) !== planHash) fail(new SfProjectCopyText("/source_0a4b6e3675711066605eaaf0",'EffectPlan planHash无法重放'))
      const expectedFingerprint = await outcomeFingerprint({ commandId: effect.commandId, commandSequence: effect.commandSequence, ruleset: effect.ruleset, requests: randomRequests, plan: effect.plan, receipt: effect.receipt, outcome: effect.outcome, reason: effect.reason, degradation: effect.degradation })
      if (expectedFingerprint !== effect.outcomeFingerprint) fail(new SfProjectCopyText("/source_59fa49e20b0251e7cec9851b",'命令结果批次指纹无效'))
      pending.ruleset = effect.ruleset; pending.effectsEventSequence = event.sequence; pending.outcomeFingerprint = effect.outcomeFingerprint
      projection.batches.push(structuredClone(pending)); pending = null; randomRequests.length = 0
    } else if (event.type === 'text-open-world.memory.committed') {
      if (pending) fail(new SfProjectCopyText("/source_0f988eadf63196594a5cf4bd",'待处理命令期间不能插入长期记忆事件'))
      const memory = parseTextOpenWorldMemoryCommittedEventPayloadV1(payload(event))
      if (event.commandId != null || event.baseSequence !== projection.lastSequence
        || event.baseStateHash == null || event.actorKey !== 'player'
        || event.targetKey !== memory.actorKey) fail(new SfProjectCopyText("/source_f73f1803967fbf03ed404537",'长期记忆事件索引无效'))
      const { adoptionHash, ...memoryWithoutAdoption } = memory
      if (await createTextOpenWorldMemoryAdoptionHashV1(memoryWithoutAdoption) !== adoptionHash) {
        fail(new SfProjectCopyText("/source_838cba318e6b4e9d2f4c6447",'长期记忆采用Hash无法重放'))
      }
      for (let index = 0; index < memory.coveredEventSequences.length; index += 1) {
        const sequence = memory.coveredEventSequences[index]!
        const evidence = priorEventsBySequence.get(sequence)
        if (!evidence || evidence.type !== 'text-open-world.effects.applied') {
          fail(((sfDetailP0105)=>new SfProjectCopyText("/source_2a6d5b1b7fba41dd05316704",`长期记忆证据不是已提交终态事件:${sfDetailP0105}`,{p0:sfDetailP0105}))(sfCopyParameter(sequence)))
        }
        if (await createTextOpenWorldMemoryEvidenceEventHashV1(evidence) !== memory.coveredEventHashes[index]) {
          fail(((sfDetailP0106)=>new SfProjectCopyText("/source_50e8f9825f0bc7223e46acff",`长期记忆事件指纹无法重放:${sfDetailP0106}`,{p0:sfDetailP0106}))(sfCopyParameter(sequence)))
        }
      }
    }
    // ProductRuntimeSession is a shared event stream. Narrative, interaction
    // and other product events advance the global cursor but do not belong to
    // the vNext command/outcome sub-protocol.
    projection.lastSequence = event.sequence
    priorEventsBySequence.set(event.sequence, event)
  }
  projection.pendingCommandId = pending?.commandId ?? null
  return projection
}
