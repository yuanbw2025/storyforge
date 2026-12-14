import type { LangCode } from '../../i18n/catalog'
import { projectCopyParts } from '../../i18n/project-copy-value'
import { manifest as copyManifest } from '#project-copy-host'
import {
  createResourcePresentationMetadataV1, createResourcePresentationReadV1, type ResourcePresentationBodiesV1,
} from '../context-gateway/resource-presentation'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { estimateTokens } from '../ai/context-budget'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { readVerifiedProductRuntimeHeadV1 } from '../product/runtime-core'
import type {
  ContextResourceDescriptorV1,
  ContextResourceKind,
  ContextResourceProviderV1,
  ContextResourceReadV1,
  ContextSourceRefV1,
  FrozenResourceScopeV1,
  OriginalEvidenceReadInputV1,
  OriginalEvidenceReadV1,
  ResourceListInputV1,
  ResourcePageV1,
  ResourceReadInputV1,
  ResourceSearchInputV1,
} from '../registry/types'
import type {
  ProductRuntimeEvent,
  ProductRuntimeSession,
  TextOpenWorldParsedModulesV1,
} from '../types'
import { createTextOpenWorldActionRegistryV1 } from './action-registry'
import { projectTextOpenWorldActorsV1 } from './actors'
import { projectTextOpenWorldDirectorCandidatesV1 } from './director'
import { deriveTextOpenWorldEquippedItemKeysV1, deriveTextOpenWorldInventoryQuantitiesV1 } from './inventory'
import { projectTextOpenWorldPlayerMapV1 } from './map-view'
import { parseTextOpenWorldModulesV1 } from './modules'
import { projectTextOpenWorldQuestInstancesV1 } from './quests'
import { projectTextOpenWorldScenesV1 } from './scene-projection'
import {
  deriveTextOpenWorldContextsV1,
  parseTextOpenWorldSessionProjectionV1,
} from './session-projection'
import {
  assertTextOpenWorldVNextProjectionBindingV1,
  verifyTextOpenWorldVNextSessionBindingV1,
} from './session-binding'
import { createTextOpenWorldSkillCatalogV1 } from './skills'
import { projectTextOpenWorldClockWeatherV1 } from './weather'
import {
  TEXT_OPEN_WORLD_DIRECTOR_TRIGGERS_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_NORMALIZATION_VERSION_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_ID_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_VERSION_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_RESOURCE_KINDS_V1,
} from './runtime-ai-context-provider-contract'

export {
  TEXT_OPEN_WORLD_DIRECTOR_TRIGGERS_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_NORMALIZATION_VERSION_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_ID_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_VERSION_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_RESOURCE_KINDS_V1,
} from './runtime-ai-context-provider-contract'

type RuntimeSlice = string

type PlayerKnownFactV1 = {
  key: string
  knowledgeKey: string
  kind: TextOpenWorldParsedModulesV1['knowledge']['entries'][number]['kind']
  title: string
  content: string
  visibility: 'known' | 'rumor'
  reliability?: TextOpenWorldParsedModulesV1['knowledge']['rumors'][number]['reliability']
}

export interface TextOpenWorldRuntimeContextResourceV1 {
  descriptor: ContextResourceDescriptorV1
  fullContent: string
  focusedContent: string
  presentationBodies?: ResourcePresentationBodiesV1
  logicalSlices: RuntimeSlice[]
  targetKeys: string[]
}

export interface TextOpenWorldRuntimeContextCatalogV1 {
  session: ProductRuntimeSession & { id: number }
  sequence: number
  stateHash: string
  runtimeSourceHash: string
  visibilityHash: string
  scopeFingerprint: string
  resources: TextOpenWorldRuntimeContextResourceV1[]
}

const CATALOG_CACHE_LIMIT = 16
const catalogCache = new Map<string, TextOpenWorldRuntimeContextCatalogV1>()

class TextOpenWorldRuntimeContextProviderErrorV1 extends SfNativeDiagnosticError {
  constructor(readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[text-open-world-runtime-context:${code}] `)
    this.name = 'TextOpenWorldRuntimeContextProviderErrorV1'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new TextOpenWorldRuntimeContextProviderErrorV1(code, message)
}

function safeKey(value: string | number): string {
  return encodeURIComponent(String(value).normalize('NFC'))
}

function resourceKey(_sessionId: number, suffix: string): string {
  return `fact:tow-runtime:${suffix}`
}

function typedResourceKey(kind: ContextResourceKind, _sessionId: number, suffix: string): string {
  return `${kind}:tow-runtime:${suffix}`
}

function entityAnchor(key: string): string {
  return `fact:tow-entity:${safeKey(key)}`
}

function concise(value: string, maximum = 780): string {
  const normalized = value.trim().replace(/\s+/g, ' ')
  return normalized.length <= maximum ? normalized : `${normalized.slice(0, maximum - 1)}…`
}

function parseEventPayload(event: ProductRuntimeEvent): unknown {
  try { return JSON.parse(event.payloadJson) }
  catch { fail('event-json', ((sfDetailP0)=>new SfProjectCopyText("/source_a9ff1c51bc9dea677dcdd9dd",`事件 ${sfDetailP0} payload 不是合法JSON`,{p0:sfDetailP0}))(sfCopyParameter(event.sequence))) }
}

async function exactSourceRefs(input: {
  session: ProductRuntimeSession & { id: number }
  stateJson: string
  stateHash: string
  sequence: number
  fromCache: boolean
  events: readonly ProductRuntimeEvent[]
  binding: Awaited<ReturnType<typeof verifyTextOpenWorldVNextSessionBindingV1>>
}): Promise<ContextSourceRefV1[]> {
  const stateHash = await sha256Text(input.stateJson)
  const exactCachedHead = input.fromCache
    && input.session.runtimeHeadSequence >= 0
    && input.session.runtimeHeadStateJson === input.stateJson
    && input.session.runtimeHeadStateHash === input.stateHash
  if (stateHash !== input.stateHash || (input.fromCache && !exactCachedHead)) {
    fail('runtime-head', new SfProjectCopyText("/source_069471350bce53bf44726fb3",'正式AI读取的Session运行状态头无法验签'))
  }
  const stateRefs: ContextSourceRefV1[] = exactCachedHead
    ? [{
        table: 'productRuntimeSessions',
        recordId: input.session.id,
        field: 'runtimeHeadStateJson',
        revision: input.session.runtimeHeadSequence,
        contentHash: stateHash,
      }]
    : [{
        table: 'productRuntimeSessions',
        recordId: input.session.id,
        field: 'initialStateJson',
        revision: 0,
        contentHash: await sha256Text(input.session.initialStateJson),
      }, ...await eventSourceRefs(input.events)]
  if (input.binding.formal.source.kind === 'release') {
    const release = input.binding.formal.source.release
    return [...stateRefs, {
      table: 'productReleases',
      recordId: release.id,
      field: 'manifestJson',
      revision: release.version,
      contentHash: await sha256Text(release.manifestJson),
    }]
  }
  const build = input.binding.formal.source.build
  return [...stateRefs, {
    table: 'productBuilds',
    recordId: build.id,
    field: 'previewManifestJson',
    revision: `${build.buildNumber}:${build.stateRevision}`,
    contentHash: await sha256Text(build.previewManifestJson),
  }]
}

async function eventSourceRefs(events: readonly ProductRuntimeEvent[]): Promise<ContextSourceRefV1[]> {
  if (events.length > 64) fail('event-evidence', new SfProjectCopyText("/source_5c70477b3d66279da5774448",'单项终态结果超过64条事件证据，拒绝静默截断'))
  return Promise.all(events.map(async event => {
    if (event.id == null) fail('event-evidence', ((sfDetailP02)=>new SfProjectCopyText("/source_803f054715cb3e6d902aec54",`事件 ${sfDetailP02} 缺少持久化ID`,{p0:sfDetailP02}))(sfCopyParameter(event.sequence)))
    return {
      table: 'productRuntimeEvents',
      recordId: event.id!,
      field: 'payloadJson',
      revision: event.sequence,
      contentHash: await sha256Text(event.payloadJson),
    }
  }))
}

function relationTargets(keys: readonly string[]): ContextResourceDescriptorV1['relations'] {
  return [...new Set(keys)].sort().map(key => ({
    kind: 'same-entity' as const,
    targetResourceKey: entityAnchor(key),
    direction: 'undirected' as const,
  }))
}

function eventGroups(events: readonly ProductRuntimeEvent[]): Array<{
  commandId: string
  events: ProductRuntimeEvent[]
}> {
  const commandIdFor = (event: ProductRuntimeEvent): string | null => {
    if (event.commandId) return event.commandId
    const payload = parseEventPayload(event)
    if (!payload || typeof payload !== 'object') return null
    const raw = payload as Record<string, unknown>
    if (typeof raw.commandId === 'string') return raw.commandId
    if (raw.envelope && typeof raw.envelope === 'object') {
      const envelope = raw.envelope as Record<string, unknown>
      if (typeof envelope.commandId === 'string') return envelope.commandId
    }
    return null
  }
  const commandEvents = events.filter(event => (
    event.type === 'text-open-world.command.committed' && event.commandId
  ))
  return commandEvents.flatMap(command => {
    const terminal = events.find(event => (
      event.type === 'text-open-world.effects.applied'
      && commandIdFor(event) === command.commandId
      && event.sequence >= command.sequence
    ))
    if (!terminal || !command.commandId) return []
    return [{
      commandId: command.commandId,
      events: events.filter(event => (
        commandIdFor(event) === command.commandId
        && event.sequence >= command.sequence
        && event.sequence <= terminal.sequence
      )).sort((left, right) => left.sequence - right.sequence),
    }]
  })
}

async function loadCatalog(scope: FrozenResourceScopeV1, locale: LangCode = 'zh-CN'): Promise<TextOpenWorldRuntimeContextCatalogV1> {
  const { projectId, worldId, workId, worldGroupId, productRuntimeSessionId: sessionId } = scope
  if (sessionId == null || !Number.isSafeInteger(sessionId) || sessionId < 1) {
    fail('scope', new SfProjectCopyText("/source_74203cf85d3113393a4ca508",'冻结资源scope缺少productRuntimeSessionId'))
  }
  if (worldId == null || workId == null) {
    fail('scope', new SfProjectCopyText("/source_77edca226acb544da993fcb1",'冻结资源scope必须包含World和Work'))
  }
  const callerScope = { projectId, worldId, workId }
  const matchesScope = (value: ProductRuntimeSession | undefined): value is ProductRuntimeSession & { id: number } =>
    value?.id === sessionId && value.kind === 'text-open-world'
    && value.projectId === projectId && value.worldId === worldId && value.workId === workId
    && (worldGroupId === undefined || (worldGroupId ?? null) === (value.worldGroupId ?? null))
  if (!matchesScope(await db.productRuntimeSessions.get(sessionId))) {
    fail('scope', new SfProjectCopyText("/source_abe0fdadc356cc19faf22079",'ProductRuntimeSession不存在、产品类型不符或越过WorkspaceScope'))
  }
  const { assertInstanceBinding } = await import('../product/runtime-instances')
  const session = await assertInstanceBinding(sessionId, callerScope)
  if (!matchesScope(session)) fail('scope', new SfProjectCopyText("/source_aeab096357e4d6e99dd09b5d",'运行实例绑定在读取期间发生变化'))
  const beforeVersion = await readVerifiedProductRuntimeHeadV1(session)
  const cacheKey = canonicalStringify({
    locale,
    projectId: session.projectId,
    worldId: session.worldId,
    workId: session.workId,
    worldGroupId: session.worldGroupId ?? null,
    sessionId: session.id,
    productReleaseId: session.productReleaseId,
    productBuildId: session.productBuildId,
    runtimeSourceHash: session.runtimeSourceHash,
    updatedAt: session.updatedAt,
    sequence: beforeVersion.sequence,
    stateHash: beforeVersion.stateHash,
  })
  const cached = catalogCache.get(cacheKey)
  if (cached) return cached
  const [binding, head, events] = await Promise.all([
    verifyTextOpenWorldVNextSessionBindingV1(session),
    readVerifiedProductRuntimeHeadV1(session),
    db.productRuntimeEvents.where('sessionId').equals(session.id).sortBy('sequence'),
  ])
  if (head.sequence !== beforeVersion.sequence || head.stateHash !== beforeVersion.stateHash) {
    fail('runtime-head', new SfProjectCopyText("/source_97413bcce5114d16a3f998a6",'Session运行状态在读取期间发生变化'))
  }
  const projection = parseTextOpenWorldSessionProjectionV1(head.state.textOpenWorld)
  assertTextOpenWorldVNextProjectionBindingV1(projection, binding)
  // ProductRuntimeState also contains the instance-created lifecycle events.
  // The vNext projection records only the latest event that changed its own
  // sub-state, so it may legitimately trail the global product sequence.
  if (projection.lastEventSequence > head.sequence) fail('sequence', new SfProjectCopyText("/source_4b2bd9ce02d53ee5a33e1a91",'vNext投影序号不能超过产品事件序号'))
  const runtimePackage = binding.runtimePackage
  const modules = parseTextOpenWorldModulesV1(runtimePackage)
  const state = projection.state
  const derived = deriveTextOpenWorldContextsV1(projection)
  const baseSourceRefs = await exactSourceRefs({
    session,
    stateJson: head.stateJson,
    stateHash: head.stateHash,
    sequence: head.sequence,
    fromCache: head.fromCache,
    events,
    binding,
  })
  const location = modules.world.locations.find(item => item.key === state.map.currentLocationKey)
    ?? fail('location', new SfProjectCopyText("/source_8cae91eebe07c1b525a33d15",'当前位置不在冻结运行包'))
  const region = modules.world.regions.find(item => item.key === location.regionKey)
    ?? fail('region', new SfProjectCopyText("/source_a4c953723372527d063c8b8a",'当前地区不在冻结运行包'))
  const projectedActions = createTextOpenWorldActionRegistryV1(runtimePackage).project(derived.action)
  const availableActions = projectedActions.filter(item => item.available)
  const sceneProjection = projectTextOpenWorldScenesV1(projection)
  const currentScenes = sceneProjection.status === 'ready' ? sceneProjection.scenes : []
  const availableActionByKey = new Map(availableActions.map(item => [item.action.key, item]))
  const ambientSceneActionKeys = sceneProjection.status === 'ready'
    ? sceneProjection.ambientActionKeys
    : []
  const actors = projectTextOpenWorldActorsV1({
    runtimePackage,
    state,
    parsedModules: modules,
    attitudeByActorKey: derived.condition.relations.attitudeByActorKey,
  })
  const visibleQuestRows = projectTextOpenWorldQuestInstancesV1(modules, state.quests)
    .filter(item => !['locked', 'available'].includes(item.instance.status))
  const currentRegionQuestRows = visibleQuestRows.filter(item => item.definition.regionKeys.includes(region.key))
  const knownFacts: PlayerKnownFactV1[] = modules.knowledge.entries.flatMap<PlayerKnownFactV1>(entry => {
    const visibility = state.knowledge.visibilityByKey[entry.key]
    if (visibility === 'known') return [{
      key: entry.key, knowledgeKey: entry.key, kind: entry.kind, title: entry.title, content: entry.content,
      visibility: 'known' as const,
    }]
    if (visibility !== 'rumor') return []
    return modules.knowledge.rumors
      .filter(rumor => rumor.knowledgeKey === entry.key && state.knowledge.readRumorKeys.includes(rumor.key))
      .map(rumor => ({
        key: rumor.key, knowledgeKey: entry.key, kind: entry.kind, title: entry.title, content: rumor.text,
        reliability: rumor.reliability, visibility: 'rumor' as const,
      }))
  })
  const clockWeather = projectTextOpenWorldClockWeatherV1({ runtimePackage, state, parsedModules: modules })
  const playerMap = projectTextOpenWorldPlayerMapV1({ runtimePackage, state })
  const inventoryQuantities = deriveTextOpenWorldInventoryQuantitiesV1(modules, state.inventory)
  const equippedItemKeys = deriveTextOpenWorldEquippedItemKeysV1(modules, state.inventory)
  const skillCatalog = createTextOpenWorldSkillCatalogV1(runtimePackage)
  const skills = skillCatalog.project({
    learnedSkillKeys: state.player.learnedSkillKeys,
    skillResource: state.player.skillResource,
    conditionResults: Object.fromEntries(Object.entries(derived.action.conditionResults)
      .map(([key, result]) => [key, result.satisfied])),
  }).filter(item => item.learned).map(item => ({
    key: item.skill.key,
    title: item.skill.title,
    activation: item.skill.activation,
    kind: item.skill.kind,
    resourceCost: item.skill.resourceCost,
    available: item.available,
    unavailableReasons: item.unavailableReasons,
  }))
  const statuses = skillCatalog.projectStatuses(state.player.statusKeys)
    .filter(item => item.active)
    .map(item => ({ key: item.status.key, title: item.status.title, polarity: item.status.polarity, description: item.status.description }))

  type Draft = Omit<TextOpenWorldRuntimeContextResourceV1, 'descriptor'> & {
    presentedTitle?: string
    kind: ContextResourceKind
    key: string
    title: string
    summary: string
    sourceRefs?: ContextSourceRefV1[]
    priority?: ContextResourceDescriptorV1['priority']
  }
  const drafts: Draft[] = []
  // Language-specific labels are evidence for the rendered request. The canonical
  // descriptors, state hashes and references continue to use the same source data.
  const catalogVersion = locale === 'zh-CN' ? undefined : await hashCanonicalValue(
    Object.values(copyManifest.buckets).map(bucket => bucket.resourceHashes[locale]),
  )
  const render = (value: string | SfProjectCopyFragment) => typeof value === 'string' ? value : value.formatNative(locale)
  const encode = (content: unknown, translated: boolean) => {
    if (content && typeof content === 'object' && 'rule' in content && content.rule instanceof SfProjectCopyText) {
      return canonicalStringify({ ...content, rule: translated ? content.rule.formatNative(locale) : content.rule.original })
    }
    return canonicalStringify(content)
  }
  const add = (draft: Omit<Draft, 'fullContent' | 'focusedContent' | 'title' | 'summary' | 'presentationBodies' | 'presentedTitle'> & {
    title: string | SfProjectCopyFragment
    summary: string | SfProjectCopyFragment
    summaryLimit?: number
    content: unknown
    focused?: unknown
  }) => {
    const fullContent = encode(draft.content, false)
    const presentedTitle = catalogVersion ? render(draft.title) : undefined
    let presentationBodies: ResourcePresentationBodiesV1 | undefined
    if (presentedTitle !== undefined) {
      const summary = concise(render(draft.summary), draft.summaryLimit)
      const full = encode(draft.content, true)
      presentationBodies = {
        index: presentedTitle + '\n' + summary,
        summary, full, focused: draft.focused == null ? full : encode(draft.focused, true),
      }
    }
    drafts.push({
      kind: draft.kind,
      key: draft.key,
      title: String(draft.title),
      summary: concise(String(draft.summary), draft.summaryLimit),
      fullContent,
      focusedContent: draft.focused == null ? fullContent : encode(draft.focused, false),
      presentedTitle, presentationBodies,
      logicalSlices: [...new Set(draft.logicalSlices)].sort(),
      targetKeys: [...new Set(draft.targetKeys)].sort(),
      sourceRefs: draft.sourceRefs,
      priority: draft.priority,
    })
  }

  add({
    kind: 'fact', key: resourceKey(session.id, 'boundary'), title: new SfProjectCopyText('/source_bdfe58e22ee0e9fc83e5809c', '运行时事实边界'),
    summary: new SfProjectCopyText('/source_485eb5eb308549f78a2740b8', `冻结来源、事件序号 ${head.sequence} 与只读叙事权限。`, { p0: head.sequence }),
    logicalSlices: ['runtime.boundary'], targetKeys: [], priority: 'must-read',
    content: {
      productType: 'text-open-world', sessionTitle: session.title,
      sequence: head.sequence, stateHash: head.stateHash, runtimeSourceHash: binding.formal.packageHash,
      freedomBoundary: runtimePackage.experienceContract.freedomBoundary,
      authority: {
        mayReadPlayerVisibleProjection: true,
        mayProposeStrictJsonCandidate: true,
        mayCommitActionOrEffect: false,
        mayInventFactOrResult: false,
        mayRevealLockedOrFutureContent: false,
      },
    },
  })
  add({
    kind: 'location', key: typedResourceKey('location', session.id, 'scene-current'), title: new SfProjectCopyText('/source_60912cb15e307c53f6908a44', '当前场景'),
    summary: new SfProjectCopyText('/source_9bff27a5421fd457d59d8365', `${region.title}／${location.title}及当前已满足条件的场景。`, { p0: region.title, p1: location.title }),
    logicalSlices: ['scene.current'],
    targetKeys: [region.key, location.key, ...currentScenes.flatMap(scene => scene.participantKeys)],
    content: {
      region: { key: region.key, title: region.title, description: region.description, theme: region.theme },
      location: {
        key: location.key, title: location.title, description: location.description,
        purpose: location.purpose, earlyArrivalDescription: location.earlyArrivalDescription,
      },
      scenes: currentScenes.map(scene => ({
        key: scene.key, sourceKind: scene.sourceKind, sourceKey: scene.sourceKey,
        title: scene.title, openingText: scene.openingText, bodyText: scene.bodyText,
        actor: scene.actor, participantKeys: scene.participantKeys,
        presentationMode: scene.presentationMode, compatibilityNotice: scene.compatibilityNotice,
      })),
      recommendedSceneKey: sceneProjection.status === 'ready' ? sceneProjection.recommendedSceneKey : null,
      compatibility: sceneProjection.status === 'unsupported' ? sceneProjection.message : null,
    },
  })
  add({
    kind: 'fact', key: resourceKey(session.id, 'actions-available'), title: new SfProjectCopyText('/source_ca703ff7606ff234f8d227b3', '当前可执行Action闭集'),
    summary: new SfProjectCopyText('/source_41cbacb81b7778cad3396320', `${availableActions.length}项经代码校验可执行的Action及合法目标。`, { p0: availableActions.length }),
    logicalSlices: ['actions.available'], targetKeys: availableActions.flatMap(item => [item.action.key, ...item.validTargetKeys]),
    content: availableActions.map(item => ({
      key: item.action.key, category: item.action.category, label: item.action.label,
      targetScope: item.targetScope, validTargetKeys: item.validTargetKeys,
      confirmationRequired: item.confirmationRequired,
    })),
  })
  add({
    kind: 'storyline-progress', key: typedResourceKey('storyline-progress', session.id, 'choices-available'), title: new SfProjectCopyText('/source_d83815487832df965dc12b37', '当前固定选择闭集'),
    summary: new SfProjectCopyText('/source_62df043ba5715bf06799e8ff', `${currentScenes.reduce((sum, scene) => sum + scene.fixedChoices.length, 0)}项当前场景固定选择。`, { p0: currentScenes.reduce((sum, scene) => sum + scene.fixedChoices.length, 0) }),
    logicalSlices: ['choices.available'], targetKeys: currentScenes.flatMap(scene => scene.fixedChoices.flatMap(choice => [choice.key, choice.actionKey])),
    content: currentScenes.flatMap(scene => scene.fixedChoices.map(choice => ({ sceneKey: scene.key, ...choice }))),
  })
  for (const scene of currentScenes) {
    const sceneActions = [...scene.actionKeys, ...ambientSceneActionKeys]
      .flatMap(actionKey => availableActionByKey.get(actionKey) ?? [])
      .filter((item, index, all) => all.findIndex(candidate => candidate.action.key === item.action.key) === index)
    add({
      kind: 'location', key: typedResourceKey('location', session.id, `scene:${safeKey(scene.key)}`), title: new SfProjectCopyText('/source_d51dcb4ce3dbbc9c708f3d27', `所选场景·${scene.title}`, { p0: scene.title }),
      summary: new SfProjectCopyText('/source_4f57949065472eb1f92658a1', `${region.title}／${location.title}中场景${scene.title}的精确玩家视图。`, { p0: region.title, p1: location.title, p2: scene.title }),
      logicalSlices: ['scene.current'],
      targetKeys: [scene.key, region.key, location.key, ...scene.participantKeys],
      content: {
        region: { key: region.key, title: region.title, description: region.description, theme: region.theme },
        location: {
          key: location.key, title: location.title, description: location.description,
          purpose: location.purpose, earlyArrivalDescription: location.earlyArrivalDescription,
        },
        scene: {
          key: scene.key, sourceKind: scene.sourceKind, sourceKey: scene.sourceKey,
          title: scene.title, openingText: scene.openingText, bodyText: scene.bodyText,
          actor: scene.actor, participantKeys: scene.participantKeys,
          presentationMode: scene.presentationMode, compatibilityNotice: scene.compatibilityNotice,
        },
      },
    })
    add({
      kind: 'fact', key: resourceKey(session.id, `scene-actions:${safeKey(scene.key)}`), title: new SfProjectCopyText('/source_6fcc6979639d1e5e9cfeb3de', `${scene.title}可执行Action闭集`, { p0: scene.title }),
      summary: new SfProjectCopyText('/source_024f110c23630e12071e3894', `${sceneActions.length}项在所选场景表面可执行的Action及合法目标。`, { p0: sceneActions.length }),
      logicalSlices: ['actions.available'],
      targetKeys: [scene.key, ...sceneActions.flatMap(item => [item.action.key, ...item.validTargetKeys])],
      content: sceneActions.map(item => ({
        key: item.action.key, category: item.action.category, label: item.action.label,
        targetScope: item.targetScope, validTargetKeys: item.validTargetKeys,
        confirmationRequired: item.confirmationRequired,
      })),
    })
    add({
      kind: 'storyline-progress', key: typedResourceKey('storyline-progress', session.id, `scene-choices:${safeKey(scene.key)}`), title: new SfProjectCopyText('/source_89a2dbafe4009ea8071688e2', `${scene.title}固定选择闭集`, { p0: scene.title }),
      summary: new SfProjectCopyText('/source_84ef2efb756f6293597e59a0', `${scene.fixedChoices.length}项属于所选场景的固定选择。`, { p0: scene.fixedChoices.length }),
      logicalSlices: ['choices.available'],
      targetKeys: [scene.key, ...scene.fixedChoices.flatMap(choice => [choice.key, choice.actionKey])],
      content: scene.fixedChoices.map(choice => ({ sceneKey: scene.key, ...choice })),
    })
  }
  add({
    kind: 'fact', key: resourceKey(session.id, 'player-known-facts'), title: new SfProjectCopyText('/source_1a3f733b101f13c54e3514ae', '玩家已知事实'),
    summary: new SfProjectCopyText('/source_9c1800ae6397920a611340c2', `${knownFacts.length}项已知事实或已读传闻；隐藏知识不在资源中。`, { p0: knownFacts.length }),
    logicalSlices: ['player.known-facts'], targetKeys: knownFacts.flatMap(item => [item.key, item.knowledgeKey]),
    content: knownFacts.map(item => ({
      key: item.key,
      knowledgeKey: item.knowledgeKey,
      title: item.title,
      visibility: item.visibility,
      ...('reliability' in item ? { reliability: item.reliability } : {}),
    })),
  })
  for (const fact of knownFacts) {
    add({
      kind: 'fact', key: resourceKey(session.id, `known-fact:${safeKey(fact.key)}`), title: fact.title,
      summary: projectCopyParts([fact.visibility === 'known'
        ? new SfProjectCopyText('/source_772f00210118895c523e2e33', '已知事实')
        : new SfProjectCopyText('/source_37004a314e39a4a8221ba1ae', '已读传闻'), '：', fact.content]),
      summaryLimit: 600,
      logicalSlices: ['player.known-facts'], targetKeys: [fact.key, fact.knowledgeKey],
      content: fact,
    })
  }
  add({
    kind: 'reference', key: typedResourceKey('reference', session.id, 'conversation-boundary'), title: new SfProjectCopyText('/source_341c854e569f0866aeae9207', '当前对话输入边界'),
    summary: new SfProjectCopyText('/source_61571bbed063801e4f38a848', '本轮原文与同场景短窗口由rendered request逐字留证；已确认的长期摘要由独立记忆资源提供。'),
    logicalSlices: ['conversation.recent', 'conversation.closed-window'], targetKeys: [],
    content: {
      persistedConversationWindow: null,
      currentInputSource: 'rendered-request-exact-artifact',
      ephemeralSameSceneWindowSource: 'rendered-request-exact-artifact',
      rule: new SfProjectCopyText('/source_855fd11c0f837639efa7f6e3', '临时短窗口仍不是事实来源；只有text-open-world.memory.committed事件中的最小摘要和知识键可以跨场景读取。'),
    },
  })
  add({
    kind: 'reference', key: typedResourceKey('reference', session.id, 'terminal-window-boundary'), title: new SfProjectCopyText('/source_6ad6a3c75580971a57d763f7', '终态事件窗口边界'),
    summary: new SfProjectCopyText('/source_2263ce75ec637d046afee4a1', '调用方未指定终态命令时窗口为空；不得用相邻或最近事件自行补齐。'),
    logicalSlices: ['events.terminal-receipts'], targetKeys: [],
    content: {
      selection: 'explicit-terminal-command-ids-only',
      emptyWindowAllowed: true,
      rule: new SfProjectCopyText('/source_d92ee01e7b9502a45f844e8a', '只压缩调用方精确授权的终态Receipt；空窗口不得猜测发生过的行动。'),
    },
  })
  add({
    kind: 'storyline-progress', key: typedResourceKey('storyline-progress', session.id, 'player-memory'), title: new SfProjectCopyText('/source_d3cc6cc90df8a28120862ab3', '玩家长期最小记忆'),
    summary: new SfProjectCopyText('/source_e5d1c243a3d97d9bcf5bf48e', `${projection.memory.records.length}项已确认摘要；事件和数值仍以正式投影为准。`, { p0: projection.memory.records.length }),
    logicalSlices: ['memory.player-long-term'],
    targetKeys: projection.memory.records.flatMap(record => [record.subjectKey, ...record.openThreadKeys]),
    content: projection.memory.records.map(record => ({
      memoryKey: record.memoryKey,
      kind: record.kind,
      subjectKey: record.subjectKey,
      summary: record.summary,
      playerKnowledgeKeys: record.playerKnowledgeKeys,
      openThreadKeys: record.openThreadKeys,
      worldMinute: record.worldMinute,
      inherited: record.inherited,
    })),
  })
  add({
    kind: 'fact', key: resourceKey(session.id, 'player-visible-state'), title: new SfProjectCopyText('/source_9aa452ac65d2e0c558ed8de5', '玩家可见角色与资源状态'),
    summary: new SfProjectCopyText('/source_c27a13b1c8d71b16fe68e502', `等级${state.player.level}、生命${state.player.health}、背包装备、技能和当前状态。`, { p0: state.player.level, p1: state.player.health }),
    logicalSlices: ['player.visible-state', 'player.growth-summary'], targetKeys: ['player'],
    content: {
      identity: modules.actors.player.identity,
      progression: derived.progression,
      attributes: state.player.attributes,
      derivedStats: derived.playerStats,
      health: state.player.health,
      skillResource: state.player.skillResource,
      morality: state.relationships.morality,
      factionAffinityByKey: state.relationships.factionAffinityByKey,
      inventory: { quantities: inventoryQuantities, currency: state.inventory.currency },
      equipment: equippedItemKeys,
      skills,
      statuses,
    },
  })
  add({
    kind: 'fact', key: resourceKey(session.id, 'time-weather-current'), title: new SfProjectCopyText('/source_0b17e6d21802a50013bd19e4', '当前时间与天气'),
    summary: new SfProjectCopyText('/source_2c6a04200ea6de8b5ec310d7', `第${clockWeather.day}天，${clockWeather.timePeriodLabel}，${clockWeather.weatherLabel}。`, { p0: clockWeather.day, p1: clockWeather.timePeriodLabel, p2: clockWeather.weatherLabel }),
    logicalSlices: ['time-weather.current'], targetKeys: [clockWeather.timePeriodKey, clockWeather.weatherKey],
    content: clockWeather,
  })
  add({
    kind: 'location', key: typedResourceKey('location', session.id, 'region-current-visible'), title: new SfProjectCopyText('/source_45aaf46ea5d4fedda22d9c1c', '当前地区玩家视图'),
    summary: new SfProjectCopyText('/source_739c96e7357cdcb574bbc99a', `${region.title}当前状态、已发现地点及玩家可见地图布局。`, { p0: region.title }),
    logicalSlices: ['region.current-visible', 'region.current-state'], targetKeys: [region.key, location.key],
    content: {
      region: { key: region.key, title: region.title, description: region.description, theme: region.theme },
      pressure: state.world.regionPressureByKey[region.key] ?? 0,
      state: state.world.regionStateByKey[region.key] ?? null,
      locations: playerMap.locations.filter(item => item.regionKey === region.key),
      layoutSource: playerMap.layoutSource,
    },
  })
  add({
    kind: 'character', key: typedResourceKey('character', session.id, 'actors-present'), title: new SfProjectCopyText('/source_bbc47aee6503b62f3ce68f86', '当前位置公开人物'),
    summary: new SfProjectCopyText('/source_75aa9eb207001cc1819945c6', `${actors.length}名当前在场、存活且可被玩家观察的人物。`, { p0: actors.length }),
    logicalSlices: ['actors.present-public'], targetKeys: actors.map(actor => actor.key),
    content: actors,
  })

  for (const actor of actors) {
    const actorDefinition = modules.actors.actors.find(item => item.key === actor.key)!
    const currentActorScenes = currentScenes.filter(scene => scene.actor?.key === actor.key)
    const allowedClaimKeys = [...new Set(currentActorScenes.flatMap(scene => (
      modules.narrative.version === 2
        ? modules.narrative.scenes.find(item => item.key === scene.key)?.allowedKnowledgeClaimKeys ?? []
        : []
    )))]
    const acquiredKnowledge = new Set(projection.memory.actorKnowledgeByActorKey[actor.key] ?? [])
    const scopedKnowledge = modules.knowledge.entries
      .filter(entry => (entry.actorKeys.includes(actor.key) || acquiredKnowledge.has(entry.key))
        && allowedClaimKeys.includes(entry.key))
      .map(entry => ({ key: entry.key, kind: entry.kind, title: entry.title, content: entry.content }))
    add({
      kind: 'character', key: typedResourceKey('character', session.id, `actor:${safeKey(actor.key)}`), title: new SfProjectCopyText('/source_1a50ac2b7c66f6f25762255c', `${actor.name}公开档案`, { p0: actor.name }),
      summary: new SfProjectCopyText('/source_3abde388b810b50e5d61c8df', `${actor.name}当前在场；层级${actor.tier}，态度${actor.attitude}。`, { p0: actor.name, p1: actor.tier, p2: actor.attitude }),
      logicalSlices: ['actor.present-public-dossier'], targetKeys: [actor.key, ...(actor.factionKey ? [actor.factionKey] : [])],
      content: {
        ...actor,
        portrayal: actorDefinition.tier === 'mainline' || actorDefinition.tier === 'significant'
          ? actorDefinition.portrayal : null,
      },
    })
    const actorMemories = projection.memory.records.filter(record => record.actorKey === actor.key)
    add({
      kind: 'character-relation', key: typedResourceKey('character-relation', session.id, `actor-memory:${safeKey(actor.key)}`), title: new SfProjectCopyText('/source_ea93a45232c2977d000d55e7', `${actor.name}长期最小记忆`, { p0: actor.name }),
      summary: new SfProjectCopyText('/source_a679d79b40a09160bd0f1bf2', `${actorMemories.length}项已确认摘要，${acquiredKnowledge.size}项运行期获得知识。`, { p0: actorMemories.length, p1: acquiredKnowledge.size }),
      logicalSlices: ['memory.actor-long-term'], targetKeys: [actor.key, ...acquiredKnowledge],
      content: {
        actorKey: actor.key,
        summaries: actorMemories.map(record => ({
          memoryKey: record.memoryKey,
          summary: record.summary,
          worldMinute: record.worldMinute,
          openThreadKeys: record.openThreadKeys,
          inherited: record.inherited,
        })),
        acquiredKnowledgeKeys: [...acquiredKnowledge].sort(),
        rule: new SfProjectCopyText('/source_5a0a0ffb0a08d1ac90a5b0e3', '摘要用于保持人物连续性，不覆盖世界真相、当前任务状态或确定性数值。'),
      },
    })
    add({
      kind: 'character-relation', key: typedResourceKey('character-relation', session.id, `attitude:${safeKey(actor.key)}`), title: new SfProjectCopyText('/source_7ef39efd5d23f101334bd488', `${actor.name}当前态度`, { p0: actor.name }),
      summary: new SfProjectCopyText('/source_59ef5acbcef5cbf6cbf00128', `${actor.name}对玩家的三档态度为${actor.attitude}。`, { p0: actor.name, p1: actor.attitude }),
      logicalSlices: ['relationship.attitude'], targetKeys: [actor.key],
      content: {
        actorKey: actor.key, attitude: actor.attitude, greetingTone: actor.greetingTone,
        optionalInteractionPolicy: actor.optionalInteractionPolicy,
        buyPriceMultiplier: actor.buyPriceMultiplier, sellPriceMultiplier: actor.sellPriceMultiplier,
      },
    })
    add({
      kind: 'fact', key: resourceKey(session.id, `actor-knowledge:${safeKey(actor.key)}`), title: new SfProjectCopyText('/source_c8d2d96e183aafc17c12472f', `${actor.name}当前可说知识`, { p0: actor.name }),
      summary: new SfProjectCopyText('/source_8ba48b52dbc3cd1e8aeb93aa', `${scopedKnowledge.length}项同时满足角色知情与当前场景允许声明的事实。`, { p0: scopedKnowledge.length }),
      logicalSlices: ['actor.knowledge', 'actor.scoped-knowledge'], targetKeys: [actor.key, ...scopedKnowledge.map(item => item.key)],
      content: {
        actorKey: actor.key,
        allowedKnowledgeClaimKeys: allowedClaimKeys,
        knowledge: scopedKnowledge,
        rule: new SfProjectCopyText('/source_6529dfb783840e99ebf3f1c3', '不在本资源中的角色私密知识、未来目标和隐藏世界事实不得补全或暗示。'),
      },
    })
    for (const actorScene of currentActorScenes) {
      const sceneAllowedClaimKeys = modules.narrative.version === 2
        ? modules.narrative.scenes.find(item => item.key === actorScene.key)?.allowedKnowledgeClaimKeys ?? []
        : []
      const sceneKnowledge = modules.knowledge.entries
        .filter(entry => (entry.actorKeys.includes(actor.key) || acquiredKnowledge.has(entry.key))
          && sceneAllowedClaimKeys.includes(entry.key))
        .map(entry => ({ key: entry.key, kind: entry.kind, title: entry.title, content: entry.content }))
      add({
        kind: 'fact',
        key: resourceKey(session.id, `actor-knowledge-scene:${safeKey(actor.key)}:${safeKey(actorScene.key)}`),
        title: new SfProjectCopyText('/source_326864c84151920d274e342d', `${actor.name}在${actorScene.title}的可说知识`, { p0: actor.name, p1: actorScene.title }),
        summary: new SfProjectCopyText('/source_07557b10dde12ab5bdac6086', `${sceneKnowledge.length}项同时满足角色知情与所选场景允许声明的事实。`, { p0: sceneKnowledge.length }),
        logicalSlices: ['actor.knowledge', 'actor.scoped-knowledge'],
        targetKeys: [actor.key, actorScene.key, ...sceneKnowledge.map(item => item.key)],
        content: {
          actorKey: actor.key,
          sceneKey: actorScene.key,
          allowedKnowledgeClaimKeys: sceneAllowedClaimKeys,
          knowledge: sceneKnowledge,
          rule: new SfProjectCopyText('/source_91c5a011e13ba9fa5b248f46', '只能声明本资源列出的事实；其他角色知识、未来目标和隐藏世界事实均不得补全或暗示。'),
        },
      })
    }
  }

  const questView = currentRegionQuestRows.map(({ definition, instance }) => {
    const stage = instance.currentStageKey
      ? modules.quests.stages.find(item => item.key === instance.currentStageKey) ?? null
      : null
    return {
      instanceKey: instance.instanceKey,
      definitionKey: definition.key,
      type: definition.type,
      owner: { kind: definition.ownerKind, key: definition.ownerKey },
      title: definition.title,
      description: definition.description,
      status: instance.status,
      currentStage: stage ? {
        key: stage.key, title: stage.title,
        objectives: stage.objectiveKeys.map(key => {
          const objective = modules.quests.objectives.find(item => item.key === key)
          return { key, title: objective?.title ?? key, status: instance.objectiveStatusByKey[key] ?? 'inactive' }
        }),
      } : null,
      deadlineWorldMinute: instance.deadlineWorldMinute,
      rewardClaimed: instance.rewardClaimKey != null,
    }
  })
  add({
    kind: 'storyline-progress', key: typedResourceKey('storyline-progress', session.id, 'quests-active-summary'), title: new SfProjectCopyText('/source_6cc6bc1c574179940b76cc3d', '当前地区可见任务摘要'),
    summary: new SfProjectCopyText('/source_90d2d02d8c07cbf5e602175f', `${questView.length}项当前地区已公开任务；锁定与仅可发放任务不在资源中。`, { p0: questView.length }),
    logicalSlices: ['quests.related-visible', 'quests.active-summary'],
    targetKeys: questView.flatMap(quest => [quest.instanceKey, quest.definitionKey, quest.owner.key].filter((key): key is string => !!key)),
    content: questView.map(quest => ({
      instanceKey: quest.instanceKey,
      definitionKey: quest.definitionKey,
      type: quest.type,
      owner: quest.owner,
      title: quest.title,
      status: quest.status,
      currentStageKey: quest.currentStage?.key ?? null,
      deadlineWorldMinute: quest.deadlineWorldMinute,
      rewardClaimed: quest.rewardClaimed,
    })),
  })
  for (const quest of questView) {
    add({
      kind: 'story-arc', key: typedResourceKey('story-arc', session.id, `quest:${safeKey(quest.instanceKey)}`), title: quest.title,
      summary: new SfProjectCopyText('/source_7e87920b7d829a4f3d7f16cf', `${quest.type}任务，当前状态${quest.status}。`, { p0: quest.type, p1: quest.status }),
      logicalSlices: ['quests.related-visible', 'story.open-visible-threads'],
      targetKeys: [quest.instanceKey, quest.definitionKey, quest.owner.key].filter((key): key is string => !!key),
      content: quest,
    })
  }
  add({
    kind: 'storyline-progress', key: typedResourceKey('storyline-progress', session.id, 'story-open-visible-threads'), title: new SfProjectCopyText('/source_a98e4a36d920124917469bb3', '仍开放的可见故事线'),
    summary: new SfProjectCopyText('/source_cccf46a64b34e476043ec4ca', '只列出已经由任务状态公开的故事线和当前任务，不读取未来阶段内容。'),
    logicalSlices: ['story.open-visible-threads'], targetKeys: questView.flatMap(quest => [quest.instanceKey, quest.definitionKey]),
    content: modules.narrative.storylines.flatMap(storyline => {
      const visible = questView.filter(quest => storyline.stageKeys.some(stageKey => (
        modules.narrative.stages.find(stage => stage.key === stageKey)?.questKeys.includes(quest.definitionKey)
      )))
      return visible.length ? [{
        key: storyline.key, kind: storyline.kind, title: storyline.title,
        ownerKind: storyline.ownerKind, ownerKey: storyline.ownerKey,
        visibleQuestInstanceKeys: visible.map(quest => quest.instanceKey),
      }] : []
    }),
  })

  for (const group of eventGroups(events)) {
    const evidence = group.events.map(event => ({
      id: event.id, sequence: event.sequence, type: event.type,
      actorKey: event.actorKey ?? null, targetKey: event.targetKey ?? null,
      commandId: event.commandId ?? null, payload: parseEventPayload(event),
    }))
    add({
      kind: 'fact', key: resourceKey(session.id, `terminal-receipt:${safeKey(group.commandId)}`), title: new SfProjectCopyText('/source_ab5f7325209af66419507f29', `正式结果 ${group.commandId}`, { p0: group.commandId }),
      summary: new SfProjectCopyText('/source_2700e6488e3d941db3bfb21b', `命令${group.commandId}的${group.events.length}条已提交事件证据。`, { p0: group.commandId, p1: group.events.length }),
      logicalSlices: ['events.terminal-receipts'],
      targetKeys: [group.commandId, ...group.events.flatMap(event => [event.actorKey, event.targetKey].filter((key): key is string => !!key))],
      sourceRefs: await eventSourceRefs(group.events),
      content: { commandId: group.commandId, terminal: true, evidence },
    })
  }

  for (const template of modules.director.templates) {
    const quest = modules.quests.quests.find(item => item.key === template.questKey)
      ?? fail('director-template', ((sfDetailP03)=>new SfProjectCopyText("/source_31978d1755bd3c9536e1581f",`模板${sfDetailP03}缺少任务定义`,{p0:sfDetailP03}))(sfCopyParameter(template.key)))
    const variants = modules.presentation.taskTextVariants.filter(item => template.variantTextKeys.includes(item.key))
    add({
      kind: 'narrative-blueprint', key: typedResourceKey('narrative-blueprint', session.id, `template:${safeKey(template.key)}`), title: new SfProjectCopyText('/source_b18700e9190be3f64a7a792e', `已选任务模板槽 ${template.key}`, { p0: template.key }),
      summary: new SfProjectCopyText('/source_18bea3cba47753dfbc6f3935', `${quest.title}模板槽；仅在调用方精确选择${template.key}时授权。`, { p0: quest.title, p1: template.key }),
      logicalSlices: ['director.selected-template-slot'], targetKeys: [template.key, quest.key, ...template.regionKeys],
      content: {
        template: {
          key: template.key, questKey: template.questKey, regionKeys: template.regionKeys,
          levelBand: template.levelBand, fingerprint: template.fingerprint,
          intensity: template.intensity, cooldownMinutes: template.cooldownMinutes,
        },
        quest: {
          key: quest.key, type: quest.type, ownerKind: quest.ownerKind, ownerKey: quest.ownerKey,
          title: quest.title, description: quest.description,
        },
        variants,
      },
    })
  }
  add({
    kind: 'reference', key: typedResourceKey('reference', session.id, 'quest-packaging-fingerprints'), title: new SfProjectCopyText('/source_c01df51ff0a638165d0a50a6', '地区任务包装去重指纹'),
    summary: new SfProjectCopyText('/source_539c45bb89e46a9405f00232', `${state.director.recentFingerprints.length}项由确定性Director保留的冷却指纹。`, { p0: state.director.recentFingerprints.length }),
    logicalSlices: ['quest-packaging.recent-fingerprints'], targetKeys: [],
    content: state.director.recentFingerprints,
  })
  for (const trigger of TEXT_OPEN_WORLD_DIRECTOR_TRIGGERS_V1) {
    const candidates = projectTextOpenWorldDirectorCandidatesV1({
      runtimePackage, state, trigger,
      conditionResults: Object.fromEntries(Object.entries(derived.action.conditionResults)
        .map(([key, result]) => [key, result.satisfied])),
      parsedModules: modules,
    })
    add({
      kind: 'narrative-blueprint', key: typedResourceKey('narrative-blueprint', session.id, `director-candidates:${trigger}`), title: new SfProjectCopyText('/source_96f8d12ae6a2414fe0ff2f7e', `Director合法候选 ${trigger}`, { p0: trigger }),
      summary: new SfProjectCopyText('/source_006610c1ba6fc86b9ccd503e', `${trigger}触发下${candidates.candidates.length}项代码已筛选候选，另含Blank权重。`, { p0: trigger, p1: candidates.candidates.length }),
      logicalSlices: ['director.legal-candidates'], targetKeys: [trigger, region.key, ...candidates.candidates.map(item => item.sourceKey)],
      content: { trigger, ...candidates },
    })
  }
  add({
    kind: 'storyline-progress', key: typedResourceKey('storyline-progress', session.id, 'director-pacing'), title: new SfProjectCopyText('/source_b9de4800f55c06aa7d816e1f', 'Director节奏摘要'),
    summary: new SfProjectCopyText('/source_faf4bd4268c9604ac8bfda1c', `已抽取${state.director.drawCount}次，当前揭示${state.director.revealedQuestInstanceKeys.length}项、活跃${state.director.activeQuestInstanceKeys.length}项。`, { p0: state.director.drawCount, p1: state.director.revealedQuestInstanceKeys.length, p2: state.director.activeQuestInstanceKeys.length }),
    logicalSlices: ['director.pacing-summary'], targetKeys: [region.key],
    content: {
      worldMinute: state.time.worldMinute,
      drawCount: state.director.drawCount,
      generatedQuestInstanceCount: state.director.generatedQuestInstanceCount,
      revealedQuestInstanceKeys: state.director.revealedQuestInstanceKeys,
      activeQuestInstanceKeys: state.director.activeQuestInstanceKeys,
      highIntensityStreak: state.director.highIntensityStreak,
      history: state.director.history,
    },
  })
  add({
    kind: 'narrative-blueprint', key: typedResourceKey('narrative-blueprint', session.id, 'mainline-protection'), title: new SfProjectCopyText('/source_e331d834556279afd5366646', '主线保护等待窗口'),
    summary: new SfProjectCopyText('/source_611ef4e00e64e2cb3a2f6934', '只投影当前已经公开的主线任务及其安全等待性质，不暴露未来剧情。'),
    logicalSlices: ['mainline.protection-window'], targetKeys: questView.filter(quest => quest.type === 'mainline').map(quest => quest.instanceKey),
    content: questView.filter(quest => quest.type === 'mainline').map(quest => {
      const narrativeStage = modules.narrative.stages.find(stage => stage.questKeys.includes(quest.definitionKey))
      return {
        instanceKey: quest.instanceKey, status: quest.status,
        safeWaitPoint: narrativeStage?.safeWaitPoint ?? true,
        pressurePolicy: 'wait-without-mainline-pressure',
      }
    }),
  })
  add({
    kind: 'fact', key: resourceKey(session.id, 'director-cooldowns-conflicts'), title: new SfProjectCopyText('/source_2a5689b724172902bff409ed', 'Director冷却与冲突输入'),
    summary: new SfProjectCopyText('/source_ba50f0ca2435ab0ad7e73550', '确定性冷却、牌组容量、战斗阻断和当前任务占用。'),
    logicalSlices: ['director.cooldowns-conflicts'], targetKeys: [region.key],
    content: {
      combatActive: state.combat?.status === 'active',
      lastDrawWorldMinute: state.director.lastDrawWorldMinuteByRegionKey[region.key] ?? null,
      lastResolvedWorldMinuteBySourceKey: state.director.lastResolvedWorldMinuteBySourceKey,
      recentFingerprints: state.director.recentFingerprints,
      globalMaximumRevealed: modules.director.rules.globalMaximumRevealed,
      globalMaximumActive: modules.director.rules.globalMaximumActive,
      maximumQuestInstances: modules.director.rules.maximumQuestInstances,
      activeQuestInstanceKeys: state.director.activeQuestInstanceKeys,
      revealedQuestInstanceKeys: state.director.revealedQuestInstanceKeys,
    },
  })

  const descriptorScope: ContextResourceDescriptorV1['scope'] = {
    projectId: session.projectId,
    worldId: session.worldId,
    workId: session.workId,
    worldGroupId: session.worldGroupId ?? null,
    productRuntimeSessionId: session.id,
  }
  const resources = await Promise.all(drafts.map(async draft => {
    const contentHash = await sha256Text(draft.fullContent)
    const descriptor: ContextResourceDescriptorV1 = {
      version: 1,
      resourceKey: draft.key,
      sourceKey: 'openWorldRuntime',
      kind: draft.kind,
      title: draft.title,
      shortSummary: draft.summary,
      authority: 'confirmed-evidence',
      contentRevision: head.sequence,
      contentHash,
      policyRevision: head.sequence,
      policyHash: await hashCanonicalValue({
        providerVersion: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_VERSION_V1,
        resourceKey: draft.key,
        sequence: head.sequence,
        stateHash: head.stateHash,
        runtimeSourceHash: binding.formal.packageHash,
        logicalSlices: draft.logicalSlices,
        targetKeys: draft.targetKeys,
      }),
      scope: descriptorScope,
      relations: relationTargets(draft.targetKeys),
      sourceRefs: draft.sourceRefs ?? baseSourceRefs,
      tokenEstimate: {
        index: estimateTokens(`${draft.title}\n${draft.summary}`),
        summary: estimateTokens(draft.summary),
        focused: estimateTokens(draft.focusedContent),
        full: estimateTokens(draft.fullContent),
      },
      availableDepths: ['index', 'summary', 'focused', 'full'],
      priority: draft.priority ?? 'normal',
    }
    if (catalogVersion && draft.presentationBodies && draft.presentedTitle !== undefined) {
      const bodies = draft.presentationBodies
      descriptor.presentation = await createResourcePresentationMetadataV1(descriptor, {
        locale, catalogVersion, title: draft.presentedTitle,
        shortSummary: bodies.summary, bodies,
      })
    }
    return {
      descriptor,
      ...(draft.presentationBodies ? { presentationBodies: draft.presentationBodies } : {}),
      fullContent: draft.fullContent,
      focusedContent: draft.focusedContent,
      logicalSlices: draft.logicalSlices,
      targetKeys: draft.targetKeys,
    }
  }))
  resources.sort((left, right) => left.descriptor.resourceKey.localeCompare(right.descriptor.resourceKey))
  const visibilityHash = await hashCanonicalValue(resources.map(item => ({
    resourceKey: item.descriptor.resourceKey,
    contentHash: item.descriptor.contentHash,
    policyHash: item.descriptor.policyHash,
  })))
  const scopeFingerprint = await hashCanonicalValue({
    providerId: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_ID_V1,
    providerVersion: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_VERSION_V1,
    projectId: session.projectId,
    worldId: session.worldId,
    workId: session.workId,
    worldGroupId: session.worldGroupId ?? null,
    productRuntimeSessionId: session.id,
    sequence: head.sequence,
    stateHash: head.stateHash,
    runtimeSourceHash: binding.formal.packageHash,
    visibilityHash,
  })
  const current = await db.productRuntimeSessions.get(session.id)
  if (!matchesScope(current)
    || current.runtimeSourceHash !== session.runtimeSourceHash
    || current.productBuildId !== session.productBuildId
    || current.productReleaseId !== session.productReleaseId) {
    fail('scope', new SfProjectCopyText("/source_ecf925de5b8d0d98cae91a08",'运行实例绑定在目录构建期间发生变化'))
  }
  const afterVersion = await readVerifiedProductRuntimeHeadV1(current)
  if (afterVersion.sequence !== beforeVersion.sequence || afterVersion.stateHash !== beforeVersion.stateHash) {
    fail('stale', new SfProjectCopyText("/source_00609f868096f5de0df3edbd",'资源目录构建期间Session已经推进'))
  }
  const catalog = {
    session,
    sequence: head.sequence,
    stateHash: head.stateHash,
    runtimeSourceHash: binding.formal.packageHash,
    visibilityHash,
    scopeFingerprint,
    resources,
  }
  if (catalogCache.size >= CATALOG_CACHE_LIMIT) {
    const oldest = catalogCache.keys().next().value
    if (oldest) catalogCache.delete(oldest)
  }
  catalogCache.set(cacheKey, catalog)
  return catalog
}

function cursorOffset(cursor: string | undefined, fingerprint: string): number {
  if (!cursor) return 0
  const match = cursor.match(/^([a-f0-9]{64}):(\d+)$/)
  if (!match || match[1] !== fingerprint) fail('cursor', new SfProjectCopyText("/source_26aca873d0a1e7a4dd81aad1",'目录cursor不属于当前冻结scope'))
  const offset = Number(match[2])
  if (!Number.isSafeInteger(offset) || offset < 0) fail('cursor', new SfProjectCopyText("/source_3fc8349613d2248569020d0f",'目录cursor偏移无效'))
  return offset
}

function page(input: {
  catalog: TextOpenWorldRuntimeContextCatalogV1
  resources: TextOpenWorldRuntimeContextResourceV1[]
  cursor?: string
  limit: number
}): ResourcePageV1 {
  if (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 1_000) fail('limit', new SfProjectCopyText("/source_2a93c05098c8a27256f0d404",'目录limit必须为1..1000'))
  const offset = cursorOffset(input.cursor, input.catalog.scopeFingerprint)
  const items = input.resources.slice(offset, offset + input.limit).map(item => item.descriptor)
  const nextOffset = offset + items.length
  return {
    version: 1,
    items,
    nextCursor: nextOffset < input.resources.length ? `${input.catalog.scopeFingerprint}:${nextOffset}` : null,
    scopeFingerprint: input.catalog.scopeFingerprint,
  }
}

function filterKinds(resources: readonly TextOpenWorldRuntimeContextResourceV1[], kinds?: readonly ContextResourceKind[]) {
  const allowed = kinds?.length ? new Set(kinds) : null
  return resources.filter(item => !allowed || allowed.has(item.descriptor.kind))
}

function matchesQuery(resource: TextOpenWorldRuntimeContextResourceV1, input: ResourceSearchInputV1): boolean {
  const queryTerms = input.query.toLocaleLowerCase('zh-CN').split(/[\s,，。；;、]+/).filter(Boolean)
  const haystack = `${resource.descriptor.resourceKey}\n${resource.descriptor.title}\n${resource.descriptor.shortSummary}`.toLocaleLowerCase('zh-CN')
  const queryMatches = queryTerms.length === 0 || queryTerms.some(term => haystack.includes(term))
  const requestedKeys = new Set([...(input.entityKeys ?? []), ...(input.storyArcKeys ?? [])])
  const entityMatches = requestedKeys.size === 0 || resource.descriptor.relations.some(relation => requestedKeys.has(relation.targetResourceKey))
  if (!queryMatches || !entityMatches) return false
  if (!input.timeRange) return true
  const range = resource.descriptor.timeRange
  if (!range) return false
  if (input.timeRange.start != null && range.end != null && String(range.end) < String(input.timeRange.start)) return false
  if (input.timeRange.end != null && range.start != null && String(range.start) > String(input.timeRange.end)) return false
  return true
}

function capped(content: string, maxTokens: number, _depth: ResourceReadInputV1['depth']): string {
  if (!Number.isSafeInteger(maxTokens) || maxTokens < 1) fail('read-budget', new SfProjectCopyText("/source_7b3938329084d8f87ac5df30",'maxTokens必须为正安全整数'))
  return content
}

async function listMetadata(input: ResourceListInputV1): Promise<ResourcePageV1> {
  const catalog = await loadCatalog(input.scope, input.locale)
  return page({
    catalog,
    resources: filterKinds(catalog.resources, input.kinds),
    cursor: input.cursor,
    limit: input.limit,
  })
}

async function searchMetadata(input: ResourceSearchInputV1): Promise<ResourcePageV1> {
  const catalog = await loadCatalog(input.scope, input.locale)
  const resources = filterKinds(catalog.resources, input.kinds).filter(resource => matchesQuery(resource, input))
  return page({ catalog, resources, cursor: input.cursor, limit: input.limit })
}

async function read(input: ResourceReadInputV1): Promise<ContextResourceReadV1> {
  const catalog = await loadCatalog(input.scope, input.locale)
  const resource = catalog.resources.find(item => item.descriptor.resourceKey === input.resourceKey)
    ?? fail('not-found', ((sfDetailP04)=>new SfProjectCopyText("/source_59bd7fabcd141559f13ab413",`资源不存在或已不再可见:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(input.resourceKey)))
  const source = input.depth === 'index'
    ? `${resource.descriptor.title}\n${resource.descriptor.shortSummary}`
    : input.depth === 'summary'
      ? resource.descriptor.shortSummary
      : input.depth === 'focused'
        ? resource.focusedContent
        : resource.fullContent
  const content = capped(source, input.maxTokens, input.depth)
  const result: ContextResourceReadV1 = {
    version: 1,
    descriptor: resource.descriptor,
    depth: input.depth,
    content,
    contentHash: await sha256Text(content),
    tokenCount: estimateTokens(content),
    sourceRefs: resource.descriptor.sourceRefs,
  }
  if (resource.presentationBodies) {
    result.presentation = await createResourcePresentationReadV1(result, resource.presentationBodies, '', input.maxTokens)
  }
  return result
}

async function readOriginal(_input: OriginalEvidenceReadInputV1): Promise<OriginalEvidenceReadV1> {
  return fail('original-forbidden', new SfProjectCopyText("/source_54128d6a946a7431090142ec",'运行时派生投影不提供original读取；精确状态与事件字段由SourceRef和source-snapshot留证'))
}

export async function loadTextOpenWorldRuntimeContextCatalogV1(
  scope: FrozenResourceScopeV1,
  locale?: LangCode,
): Promise<TextOpenWorldRuntimeContextCatalogV1> {
  return loadCatalog(scope, locale)
}

export const TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_V1: ContextResourceProviderV1 = {
  version: 'context-resource-provider-v1',
  providerId: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_ID_V1,
  providerVersion: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_VERSION_V1,
  normalizationVersion: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_NORMALIZATION_VERSION_V1,
  kinds: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_RESOURCE_KINDS_V1,
  listMetadata,
  searchMetadata,
  read,
  readOriginal,
  fingerprint: async scope => (await loadCatalog(scope)).scopeFingerprint,
}

export function textOpenWorldRuntimeContextEntityAnchorV1(key: string): string {
  return entityAnchor(key)
}
