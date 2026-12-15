import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProductBuildCompatibilityReportV1, AnyProductRuntimePackage } from '../types'
import { TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1 } from '../types'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from './hash'

interface RuntimePackageBuildRefV1 {
  buildNumber: number
  packageHash: string
  runtimePackage: AnyProductRuntimePackage
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_64618366677946e35dbf96a1", `[product-production-compatibility] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function stableValues(pkg: AnyProductRuntimePackage): Map<string, string> {
  const values = new Map<string, string>()
  const add = (prefix: string, key: string, value: unknown) => {
    const stableKey = `${prefix}:${key}`
    if (values.has(stableKey)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_6614a32b031f852a6d2ae7ca",`重复 stable key:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(stableKey)))
    values.set(stableKey, canonicalProductProductionJsonV2(value))
  }
  add('runtime', 'contract', {
    schema: pkg.schema, version: pkg.version, productType: pkg.productType,
    capabilities: pkg.definition.enabledCapabilities, rulesetVersion: pkg.definition.rulesetVersion,
    entryNodeKey: pkg.narrative.entryNodeKey,
    narrativeModuleKind: pkg.narrative.moduleKind,
    ...(pkg.ttrpg?.campaign.version === 2 ? { ttrpgProtocol: 2, runFormat: 'open' } : {}),
  })
  if (pkg.ttrpg?.campaign.version === 2) {
    // Conservative until an explicit open-save migration contract is available.
    // No rule, owner, knowledge, pressure or source change may be mislabeled as cosmetic.
    add('ttrpg-open', 'rule-pack', pkg.ttrpg.rulePack)
    add('ttrpg-open', 'campaign', pkg.ttrpg.campaign)
    add('ttrpg-open', 'source', pkg.sourceWorld)
  }
  for (const [key, value] of Object.entries(pkg.definition.initialVariables)) {
    add('runtime.initial-variable', key, value)
  }
  for (const node of pkg.narrative.nodes) add('narrative.node', node.key, {
    kind: node.kind, conditionJson: node.conditionJson, effectsJson: node.effectsJson,
    successorKeys: [...node.successorKeys],
  })
  for (const choice of pkg.narrative.choices) add('narrative.choice', choice.choiceKey, {
    sourceNodeKey: choice.sourceNodeKey, targetNodeKey: choice.targetNodeKey,
    displayConditionJson: choice.displayConditionJson, availableConditionJson: choice.availableConditionJson,
    effectsJson: choice.effectsJson,
  })
  if (pkg.version === 2) {
    // Native AVG reading/history, typed rules and media remain bound to their
    // exact immutable package. No automatic cross-package save migration exists.
    add('avg.native', 'frozen-package', pkg)
    return values
  }
  for (const profile of pkg.interaction?.profiles ?? []) add('interaction.profile', profile.participantKey, {
    characterKey: profile.characterKey, relationshipDimensions: profile.relationshipDimensions,
  })
  for (const scene of pkg.interaction?.sceneTemplates ?? []) add('interaction.scene', scene.sceneKey, {
    participantKeys: scene.participantKeys, relationshipRules: scene.relationshipRules,
    openingNodeKey: scene.openingNodeKey, endingNodeKey: scene.endingNodeKey, maxTurns: scene.maxTurns,
  })
  for (const location of pkg.adventure?.locations ?? []) add('adventure.location', location.key, location)
  for (const object of pkg.adventure?.objects ?? []) add('adventure.object', object.key, object)
  for (const item of pkg.adventure?.items ?? []) add('adventure.item', item.key, item)
  for (const quest of pkg.adventure?.quests ?? []) add('adventure.quest', quest.key, quest)
  for (const action of pkg.adventure?.actions ?? []) add('adventure.action', action.key, action)
  for (const resource of pkg.openWorldEvolution?.resources ?? []) add('open-world-evolution.resource', resource.key, resource)
  for (const metric of pkg.openWorldEvolution?.metrics ?? []) add('open-world-evolution.metric', metric.key, metric)
  for (const actor of pkg.openWorldEvolution?.actors ?? []) add('open-world-evolution.actor', actor.key, actor)
  for (const issue of pkg.openWorldEvolution?.issues ?? []) add('open-world-evolution.issue', issue.key, issue)
  for (const action of pkg.openWorldEvolution?.actions ?? []) add('open-world-evolution.action', action.key, action)
  for (const ending of pkg.openWorldEvolution?.endings ?? []) add('open-world-evolution.ending', ending.key, ending)
  for (const region of pkg.openWorld?.regions ?? []) add('open-world.region', region.key, region)
  for (const edge of pkg.openWorld?.travelEdges ?? []) add('open-world.edge', edge.key, edge)
  for (const channel of pkg.openWorld?.discoveryChannels ?? []) add('open-world.channel', channel.key, channel)
  for (const card of pkg.openWorld?.fixedTaskCards ?? []) add('open-world.card', card.key, card)
  for (const template of pkg.openWorld?.taskTemplates ?? []) add('open-world.template', template.key, template)
  for (const resident of pkg.town?.residents ?? []) add('ai-town.resident', resident.residentKey, resident)
  for (const location of pkg.town?.map.locations ?? []) add('ai-town.location', location.key, location)
  for (const route of pkg.town?.map.routes ?? []) add('ai-town.route', route.key, route)
  for (const thread of pkg.town?.lifeThreads ?? []) add('ai-town.thread', thread.key, thread)
  for (const seed of pkg.town?.eventSeeds ?? []) add('ai-town.event-seed', seed.key, seed)
  if (pkg.town) add('ai-town.economy', pkg.town.economy.sharedProject.key, pkg.town.economy)
  if (pkg.textOpenWorldVNext) {
    add('text-open-world', 'contract', {
      rulesetKey: pkg.textOpenWorldVNext.metadata.rulesetKey,
      rulesetVersion: pkg.textOpenWorldVNext.metadata.rulesetVersion,
    })
    for (const moduleKey of TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1) {
      const envelope = pkg.textOpenWorldVNext.modules[moduleKey]
      add('text-open-world.module', moduleKey, {
        moduleKey: envelope.moduleKey,
        schemaVersion: envelope.schemaVersion,
        // Presentation payloads do not own runtime state. Text, map layout and
        // media presentation may change while stable gameplay contracts remain
        // identical; schema/dependency changes are still treated as breaking.
        ...(moduleKey === 'presentation' ? {} : { contentHash: envelope.contentHash }),
        dependencies: [...envelope.dependencies].sort(),
      })
    }
  }
  return values
}

function validateRef(ref: RuntimePackageBuildRefV1, label: string | SfProjectCopyFragment): void {
  if (!Number.isInteger(ref.buildNumber) || ref.buildNumber < 1 || !isSha256Hash(ref.packageHash)) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_fe0980da90662fc504aae686",`${sfDetailP02} Build ref 无效`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

export async function createProductBuildCompatibilityReportV1(input: {
  previous: RuntimePackageBuildRefV1 | null
  current: RuntimePackageBuildRefV1
}): Promise<ProductBuildCompatibilityReportV1> {
  validateRef(input.current, 'current')
  if (input.previous) validateRef(input.previous, 'previous')
  if (!input.previous) {
    const core = {
      schema: 'storyforge.product-build-compatibility' as const, version: 1 as const,
      level: 'compatible' as const, fromBuildNumber: null, fromPackageHash: null,
      toBuildNumber: input.current.buildNumber, toPackageHash: input.current.packageHash,
      addedStableKeys: [...stableValues(input.current.runtimePackage).keys()].sort(),
      removedStableKeys: [], changedStableKeys: [], unchangedStableKeyCount: 0,
      migrationPolicy: 'initial-session' as const, reasons: ['首个 Build 没有需要迁移的旧存档。'],
    }
    return { ...core, reportHash: await hashProductProductionValueV2(core) }
  }
  const previousValues = stableValues(input.previous.runtimePackage)
  const currentValues = stableValues(input.current.runtimePackage)
  const addedStableKeys = [...currentValues.keys()].filter(key => !previousValues.has(key)).sort()
  const removedStableKeys = [...previousValues.keys()].filter(key => !currentValues.has(key)).sort()
  const changedStableKeys = [...currentValues.keys()]
    .filter(key => previousValues.has(key) && previousValues.get(key) !== currentValues.get(key)).sort()
  const unchangedStableKeyCount = [...currentValues.keys()]
    .filter(key => previousValues.get(key) === currentValues.get(key)).length
  const exactPackage = input.previous.packageHash === input.current.packageHash
  const breaking = removedStableKeys.length > 0 || changedStableKeys.length > 0
  const level = breaking ? 'breaking' as const : 'compatible' as const
  const migrationPolicy = breaking ? 'pin-old-save' as const
    : exactPackage ? 'identity' as const : addedStableKeys.length ? 'additive' as const : 'identity' as const
  const reasons = breaking
    ? [
        removedStableKeys.length ? `删除了 ${removedStableKeys.length} 个存档稳定键。` : '',
        changedStableKeys.length ? `改变了 ${changedStableKeys.length} 个既有规则/状态稳定键。` : '',
        '旧存档必须继续固定在旧 packageHash，不能静默迁移。',
      ].filter(Boolean)
    : exactPackage
      ? ['RuntimePackage 未变化，旧存档可继续使用同一 packageHash。']
      : addedStableKeys.length
        ? [`仅新增 ${addedStableKeys.length} 个稳定键，既有规则/状态语义未变化。`]
        : ['变化只涉及不进入存档语义的表现内容。']
  const core = {
    schema: 'storyforge.product-build-compatibility' as const, version: 1 as const, level,
    fromBuildNumber: input.previous.buildNumber, fromPackageHash: input.previous.packageHash,
    toBuildNumber: input.current.buildNumber, toPackageHash: input.current.packageHash,
    addedStableKeys, removedStableKeys, changedStableKeys, unchangedStableKeyCount,
    migrationPolicy, reasons,
  }
  return { ...core, reportHash: await hashProductProductionValueV2(core) }
}
