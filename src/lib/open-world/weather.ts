import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRandomEvidenceV1,
  TextOpenWorldRandomRequestV1,
  TextOpenWorldRuntimePackageV1,
  TextOpenWorldWeatherSettlementAuthorizationV1,
} from '../types'
import { parseTextOpenWorldRandomEvidenceV1 } from './event-contract'
import { parseTextOpenWorldModulesV1 } from './modules'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_7dd4c5e1c71a874196d813fe", `[text-open-world-weather] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

function requestFor(modules: TextOpenWorldParsedModulesV1, regionKey: string, weatherEpoch: number): TextOpenWorldRandomRequestV1 {
  const table = modules['time-weather'].regionWeatherTables.find(candidate => candidate.regionKey === regionKey)
    ?? fail(((sfDetailP0)=>new SfProjectCopyText("/source_5edfc34e55fd0bc3d1563ce7",`地区缺少天气表:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(regionKey)))
  const maximumInclusive = table.entries.reduce((total, entry) => total + entry.weight, 0)
  if (!Number.isSafeInteger(maximumInclusive) || maximumInclusive < 1) fail(((sfDetailP02)=>new SfProjectCopyText("/source_0900f826cd8281c2b87b6545",`地区天气权重无效:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(regionKey)))
  return {
    drawKey: `weather.${regionKey}.epoch.${weatherEpoch}`,
    minimumInclusive: 1,
    maximumInclusive,
  }
}

function weatherForDraw(modules: TextOpenWorldParsedModulesV1, regionKey: string, drawValue: number): string {
  const table = modules['time-weather'].regionWeatherTables.find(candidate => candidate.regionKey === regionKey)
    ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_5edfc34e55fd0bc3d1563ce7",`地区缺少天气表:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(regionKey)))
  let cursor = 0
  for (const entry of table.entries) {
    cursor += entry.weight
    if (drawValue <= cursor) return entry.weatherKey
  }
  return fail(((sfDetailP04,sfDetailP1)=>new SfProjectCopyText("/source_fde6aa2cd865d09bd03a04b6",`天气随机值超出权重表:${sfDetailP04}:${sfDetailP1}`,{p0:sfDetailP04,p1:sfDetailP1}))(sfCopyParameter(regionKey),sfCopyParameter(drawValue)))
}

function requestFromEvidence(evidence: TextOpenWorldRandomEvidenceV1): TextOpenWorldRandomRequestV1 {
  return {
    drawKey: evidence.drawKey,
    minimumInclusive: evidence.minimumInclusive,
    maximumInclusive: evidence.maximumInclusive,
  }
}

export interface TextOpenWorldClockWeatherProjectionV1 {
  day: number
  timePeriodKey: string
  timePeriodLabel: string
  regionKey: string
  weatherKey: string
  weatherLabel: string
  weatherDescription: string
}

export function projectTextOpenWorldClockWeatherV1(input: {
  runtimePackage: TextOpenWorldRuntimePackageV1
  state: TextOpenWorldEffectStateV1
  parsedModules?: TextOpenWorldParsedModulesV1
}): TextOpenWorldClockWeatherProjectionV1 {
  const modules = input.parsedModules ?? parseTextOpenWorldModulesV1(input.runtimePackage)
  const minuteOfDay = input.state.time.worldMinute % modules['time-weather'].minutesPerDay
  const period = modules['time-weather'].timePeriods.find(candidate => minuteOfDay >= candidate.startMinute && minuteOfDay < candidate.endMinute)
    ?? fail(((sfDetailP05)=>new SfProjectCopyText("/source_8517ad414a868a5ca744edf0",`世界时间无法映射时间段:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(input.state.time.worldMinute)))
  const regionKey = modules.world.locations.find(location => location.key === input.state.map.currentLocationKey)?.regionKey
    ?? fail(((sfDetailP06)=>new SfProjectCopyText("/source_176f2add1a8e881f945a5c11",`当前位置没有所属地区:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(input.state.map.currentLocationKey)))
  const weatherKey = input.state.time.currentWeatherByRegionKey[regionKey] ?? fail(((sfDetailP07)=>new SfProjectCopyText("/source_cbd5ffd77549ae56fa6de354",`当前地区缺少天气状态:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(regionKey)))
  const weather = modules['time-weather'].weather.find(candidate => candidate.key === weatherKey)
    ?? fail(((sfDetailP08)=>new SfProjectCopyText("/source_6045a70c4d963fae828ef339",`当前天气不存在于Release:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(weatherKey)))
  return {
    day: Math.floor(input.state.time.worldMinute / modules['time-weather'].minutesPerDay) + 1,
    timePeriodKey: period.key,
    timePeriodLabel: period.label,
    regionKey,
    weatherKey,
    weatherLabel: weather.label,
    weatherDescription: weather.description,
  }
}

export function createTextOpenWorldWeatherCatalogV1(
  runtimePackage: TextOpenWorldRuntimePackageV1 | string | unknown,
  parsedModules?: TextOpenWorldParsedModulesV1,
) {
  const modules = parsedModules ?? parseTextOpenWorldModulesV1(runtimePackage)
  const timeWeather = modules['time-weather']

  function requestsFor(state: TextOpenWorldEffectStateV1): TextOpenWorldRandomRequestV1[] {
    if (timeWeather.version < 2) fail(new SfProjectCopyText("/source_54f57125c42271c7a79e4855",'旧版时间天气模块不支持自动天气结算'))
    const weatherEpoch = Math.floor(state.time.worldMinute / timeWeather.weatherUpdateIntervalMinutes)
    if (weatherEpoch <= state.time.lastWeatherSettlementEpoch) fail(new SfProjectCopyText("/source_044b0b02a74aab965b4e8e81",'当前天气周期已经结算'))
    return [...modules.world.regions]
      .sort((left, right) => left.key.localeCompare(right.key))
      .map(region => requestFor(modules, region.key, weatherEpoch))
  }

  function resolve(input: {
    state: TextOpenWorldEffectStateV1
    evidence: TextOpenWorldRandomEvidenceV1[]
  }): TextOpenWorldWeatherSettlementAuthorizationV1 {
    const randomRequests = requestsFor(input.state)
    if (input.evidence.length !== randomRequests.length) fail(new SfProjectCopyText("/source_3424d0e0ad53256a824f17ff",'天气随机证据数量不一致'))
    const evidence = input.evidence.map((item, index) => parseTextOpenWorldRandomEvidenceV1(item, `weather.evidence[${index}]`))
    evidence.forEach((item, index) => {
      if (item.drawIndex !== index) fail(((sfDetailP09)=>new SfProjectCopyText("/source_44122c323f17729eb50ab980",`天气随机证据序号不一致:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(index)))
      if (canonicalProductProductionJsonV2(requestFromEvidence(item)) !== canonicalProductProductionJsonV2(randomRequests[index])) {
        fail(((sfDetailP010)=>new SfProjectCopyText("/source_222e500fbababffa71f747f0",`天气随机证据请求不一致:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(index)))
      }
    })
    const weatherEpoch = Math.floor(input.state.time.worldMinute / timeWeather.weatherUpdateIntervalMinutes)
    const regions = [...modules.world.regions].sort((left, right) => left.key.localeCompare(right.key))
    return {
      kind: 'weather-settlement',
      worldMinute: input.state.time.worldMinute,
      weatherEpoch,
      randomRequests,
      changes: evidence.map((item, index) => {
        const regionKey = regions[index].key
        return {
          regionKey,
          fromWeatherKey: input.state.time.currentWeatherByRegionKey[regionKey] ?? fail(((sfDetailP011)=>new SfProjectCopyText("/source_50180bd4d719a7e879267c98",`地区缺少当前天气:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(regionKey))),
          toWeatherKey: weatherForDraw(modules, regionKey, item.value),
          drawKey: item.drawKey,
          drawValue: item.value,
        }
      }),
    }
  }

  function assertAuthorization(input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldWeatherSettlementAuthorizationV1
    evidence?: TextOpenWorldRandomEvidenceV1[]
  }): void {
    if (input.authorization.kind !== 'weather-settlement') fail(new SfProjectCopyText("/source_5fba8d4fbb79e8917248f5d4",'天气授权kind无效'))
    if (input.authorization.worldMinute !== input.state.time.worldMinute) fail(new SfProjectCopyText("/source_39462d4b9560d9bd3d1283b0",'天气授权世界时间已经过期'))
    const expectedEpoch = Math.floor(input.state.time.worldMinute / timeWeather.weatherUpdateIntervalMinutes)
    if (input.authorization.weatherEpoch !== expectedEpoch) fail(new SfProjectCopyText("/source_7f34ac20b8750390d452fb77",'天气授权周期已经过期'))
    if (input.authorization.weatherEpoch <= input.state.time.lastWeatherSettlementEpoch) fail(new SfProjectCopyText("/source_990b01382589563e82ef809b",'天气授权周期已经结算'))
    const expectedRequests = requestsFor(input.state)
    if (canonicalProductProductionJsonV2(input.authorization.randomRequests) !== canonicalProductProductionJsonV2(expectedRequests)) fail(new SfProjectCopyText("/source_2747f7a1b5e9557a02c7d34d",'天气授权随机请求不一致'))
    const values = input.authorization.changes.map((change, drawIndex) => ({
      drawKey: change.drawKey,
      minimumInclusive: expectedRequests.find(request => request.drawKey === change.drawKey)?.minimumInclusive ?? 0,
      maximumInclusive: expectedRequests.find(request => request.drawKey === change.drawKey)?.maximumInclusive ?? 0,
      algorithm: 'sha256-range-v1' as const,
      seedHash: '0'.repeat(64),
      inputHash: '0'.repeat(64),
      drawIndex,
      value: change.drawValue,
    }))
    const expected = resolve({ state: input.state, evidence: values })
    if (canonicalProductProductionJsonV2(input.authorization) !== canonicalProductProductionJsonV2(expected)) fail(new SfProjectCopyText("/source_e8593818fbb1f24abd6bee10",'天气授权变化与权重表不一致'))
    if (input.evidence) {
      const actual = resolve({ state: input.state, evidence: input.evidence })
      if (canonicalProductProductionJsonV2(input.authorization) !== canonicalProductProductionJsonV2(actual)) fail(new SfProjectCopyText("/source_09d2a3557537974e4f840578",'天气授权与事件随机证据不一致'))
    }
  }

  return {
    prepare: ({ state }: { state: TextOpenWorldEffectStateV1 }) => requestsFor(state),
    resolve,
    assertAuthorization,
  }
}

export type TextOpenWorldWeatherCatalogV1 = ReturnType<typeof createTextOpenWorldWeatherCatalogV1>
