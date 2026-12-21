import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldActionDefinitionV1,
  TextOpenWorldConditionExpressionV1,
  TextOpenWorldConditionDefinitionV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldQuestDesignDocumentsV1,
  TextOpenWorldQuestFulfillmentSelectionsV1,
} from '../types'
import { resolveTextOpenWorldVendorServiceV1 } from './npc-runtime-catalog-production'
import type { TextOpenWorldQuestFinalizeInputContextV1 } from './quest-finalize-production'

type Context = TextOpenWorldQuestFinalizeInputContextV1
type Selections = TextOpenWorldQuestFulfillmentSelectionsV1
type Candidate = {
  candidateNumber: number
  kind: 'recipe' | 'interaction' | 'purchase' | 'teaching' | 'skill' | 'dialogue'
  key: string; title: string; actionKey: string; locationKeys: string[]
  actorKey?: string; skillKey?: string; itemKey?: string; vendorKeys?: string[]
}
function actionEvidence(context: Context) { return context.objectiveEvidenceContract === 'action-paths-v2' }
function extraCandidates(context: Context, objective: Context['questSkeletons']['objectives'][number], locale?: LangCode): Omit<Candidate, 'candidateNumber'>[] {
  if (!actionEvidence(context)) return []
  const fulfills = (item: { fulfilledRequirementKeys: string[] }) => item.fulfilledRequirementKeys.some(key => objective.requirementKeys.includes(key))
  const result: Omit<Candidate, 'candidateNumber'>[] = []
  if (objective.playerIntent === 'trade') for (const vendor of context.craftingEconomyCatalog.vendors.filter(fulfills)) {
    const service = resolveTextOpenWorldVendorServiceV1(context.npcRuntimeCatalog, { ...vendor, actorRequirementKey: vendor.runtimeBinding.actorRequirementKey })
    for (const item of context.itemRewardCatalog.items.filter(item => fulfills(item) && vendor.inventoryEntries.some(entry => entry.itemKey === item.key))) result.push({
      kind: 'purchase', key: `${vendor.key}.${item.key}`, title: ((p0, p1) => formatProjectCopyText(locale, '/source_4366b3ff78ba09947ead3e21', `向${p0}购买${p1}`, { p0, p1 }))(`${(vendor.title)}`, `${(item.title)}`),
      actionKey: `action.buy.${vendor.key}`, locationKeys: [vendor.locationKey], itemKey: item.key,
      vendorKeys: [vendor.key, ...(service.replacement ? [`vendor.replacement.${vendor.key}`] : [])],
    })
  }
  const actors = context.npcRuntimeCatalog.actors.filter(fulfills)
  const skills = context.progressionCatalogs.skills.filter(fulfills)
  if (['interact', 'dialogue'].includes(objective.playerIntent) && skills.length) for (const skill of skills) {
    if (!actors.length) result.push({ kind: 'skill', key: skill.key, title: ((p0) => formatProjectCopyText(locale, '/source_76483352b51c0a555bc036f1', `已学会${p0}`, { p0 }))(`${(skill.title)}`), actionKey: '', locationKeys: [], skillKey: skill.key })
    else for (const actor of actors) result.push({ kind: 'teaching', key: `${objective.key}.${actor.key}.${skill.key}`,
      title: ((p0, p1) => formatProjectCopyText(locale, '/source_e98b25cd6f5b222ac092d2f5', `向${p0}请教${p1}`, { p0, p1 }))(`${(actor.name)}`, `${(skill.title)}`), actionKey: `action.teach.${objective.key}.${actor.key}.${skill.key}`,
      locationKeys: [actor.homeLocationKey], actorKey: actor.key, skillKey: skill.key })
  } else if (objective.playerIntent === 'dialogue') for (const actor of actors) result.push({
    kind: 'dialogue', key: `${objective.key}.${actor.key}`, title: ((p0) => formatProjectCopyText(locale, '/source_84e5450273a8d46a2626f01c', `与${p0}核对此任务`, { p0 }))(`${(actor.name)}`),
    actionKey: `action.dialogue.${objective.key}.${actor.key}`, locationKeys: [actor.homeLocationKey], actorKey: actor.key,
  })
  return result
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_44e54a6e9ad6095bb1245a74", `[text-open-world-objective-fulfillment] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function row(value: unknown, fields: string[], label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  const result = value as Record<string, unknown>
  if (Object.keys(result).sort().join(',') !== [...fields].sort().join(',')) fail(((sfDetailP02)=>new SfProjectCopyText("/source_559b923ffc4f3c4ecbfa9331",`${sfDetailP02}字段不精确`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return result
}
function list(value: unknown, maximum: number, label: string | SfProjectCopyFragment): unknown[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_eb1684068d18b25efe192353",`${sfDetailP03}超过数组边界`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}
function integer(value: unknown, maximum: number, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value) || Number(value) < 1 || Number(value) > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_75686dcea988c08d6cf69f6d",`${sfDetailP04}编号或数量越界`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return Number(value)
}
function sorted(values: number[], label: string | SfProjectCopyFragment): number[] {
  if (values.some((value, index) => index > 0 && value <= values[index - 1]!)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_9c2f717c102c6ad83acf0071",`${sfDetailP05}必须严格升序且不重复`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return values
}
function proofFlag(kind: Candidate['kind'], key: string): string {
  return `flag.fulfillment.${kind}.${key}`
}

/** Selection candidates come only from the frozen content requirements. */
export function buildTextOpenWorldObjectiveFulfillmentDemandsV1(context: Context, locale?: LangCode) {
  return context.questSkeletons.objectives.flatMap((objective, index) => {
    const quest = context.questSkeletons.quests.find(item => item.key === objective.questKey)!
    if (quest.type === 'template') return []
    const fulfills = (item: { fulfilledRequirementKeys: string[] }) => item.fulfilledRequirementKeys
      .some(key => objective.requirementKeys.includes(key))
    const candidates: Candidate[] = [
      ...context.craftingEconomyCatalog.recipes.filter(fulfills).map(recipe => ({
        kind: 'recipe' as const, key: recipe.key, title: recipe.title,
        actionKey: `action.craft.${recipe.key}`, locationKeys: recipe.stationLocationKeys,
      })),
      ...context.mapInteractionCatalog.interactions.filter(fulfills).map(interaction => ({
        kind: 'interaction' as const, key: interaction.key, title: interaction.playerPrompt,
        actionKey: `action.interaction.${interaction.key}`, locationKeys: [interaction.locationKey],
      })),
      ...extraCandidates(context, objective, locale),
    ].map((candidate, candidateIndex) => ({ candidateNumber: candidateIndex + 1, ...candidate }))
    return [{
      objectiveNumber: index + 1, objectiveKey: objective.key, questKey: quest.key,
      playerIntent: objective.playerIntent, title: objective.title, candidates,
      itemNumbers: context.itemRewardCatalog.items.flatMap((item, itemIndex) => fulfills(item) ? [itemIndex + 1] : []),
    }]
  })
}

/** Lossless prompt projection; the frozen Context and candidate numbering are unchanged. */
export function projectTextOpenWorldObjectiveFulfillmentTableV1(context: Context, locale?: LangCode) {
  const objectiveFields = ['objectiveNumber', 'objectiveKey', 'questKey', 'playerIntent', 'title', 'candidates', 'itemNumbers'] as const
  const candidateFields = ['candidateNumber', 'kind', 'key', 'title', 'actionKey', 'locationKeys', 'actorKey', 'skillKey', 'itemKey', 'vendorKeys'] as const
  return {
    format: 'objective-fulfillment-table-v1', objectiveFields, candidateFields,
    rows: buildTextOpenWorldObjectiveFulfillmentDemandsV1(context, locale).map(demand => objectiveFields.map(field => field === 'candidates'
      ? demand.candidates.map(candidate => candidateFields.map(key => candidate[key] ?? null))
      : demand[field])),
  }
}

export function parseTextOpenWorldQuestFulfillmentSelectionsV1(value: unknown, context: Context): Selections {
  const root = row(value, ['version', 'objectives', 'interactions', 'endings'], 'fulfillmentSelections')
  const modern = actionEvidence(context)
  if (root.version !== (modern ? 2 : 1)) fail(new SfProjectCopyText("/source_00e763e95f0e5895092af599",'fulfillmentSelections.version无效'))
  const itemRows = (value: unknown, consume: boolean | null, label: string) => {
    const parsed = list(value, 8, label).map((value, index) => {
      const item = row(value, consume === null ? ['itemNumber', 'quantity', 'consume'] : ['itemNumber', 'quantity'], sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      const itemNumber = integer(item.itemNumber, context.itemRewardCatalog.items.length, label)
      const definition = context.itemRewardCatalog.items[itemNumber - 1]!
      const willConsume = consume ?? item.consume
      if (typeof willConsume !== 'boolean') fail(((sfDetailP06)=>new SfProjectCopyText("/source_6ac7226c361e75d984acce79",`${sfDetailP06}.consume必须为布尔值`,{p0:sfDetailP06}))(sfCopyParameter(label)))
      if (willConsume && (definition.critical || (definition.stackPolicy !== 'stacked' && (!modern || definition.unique || definition.kind !== 'equipment')))) fail(((sfDetailP07)=>new SfProjectCopyText("/source_2b1596c74916812431d67dfc",`${sfDetailP07}不能消耗关键物品、唯一装备或旧合同实例装备`,{p0:sfDetailP07}))(sfCopyParameter(label)))
      return { itemNumber, quantity: integer(item.quantity, definition.maximumStack ?? 1, label), consume: willConsume }
    })
    sorted(parsed.map(item => item.itemNumber), label)
    return parsed
  }
  const demands = buildTextOpenWorldObjectiveFulfillmentDemandsV1(context)
  const objectiveRows = list(root.objectives, demands.length, 'fulfillmentSelections.objectives')
  if (objectiveRows.length !== demands.length) fail(new SfProjectCopyText("/source_f0ee5d6903cb76c901d3f766",'固定目标完成证据必须精确覆盖，不能包含模板实例'))
  const objectives = objectiveRows.map((value, index) => {
    const selection = row(value, ['objectiveNumber', 'anyActionGroups', 'items', ...(modern ? ['groupItems'] : [])], `fulfillmentSelections.objectives[${index}]`)
    const demand = demands[index]!
    if (selection.objectiveNumber !== demand.objectiveNumber) fail(new SfProjectCopyText("/source_771814141244c76cc98380e1",'固定目标证据顺序无效'))
    const anyActionGroups = list(selection.anyActionGroups, 4, 'anyActionGroups').map(value => {
      const group = sorted(list(value, 8, new SfProjectCopyText("/source_44d9676c34e84516add8bc44",'action group')).map(value => integer(value, demand.candidates.length, new SfProjectCopyText("/source_4199a3af7b007cc98ff11aa6",'action candidate'))), new SfProjectCopyText("/source_44d9676c34e84516add8bc44",'action group'))
      if (!group.length) fail(new SfProjectCopyText("/source_36b76cdd18a2b97247a5d07a",'操作证据替代组不能为空'))
      if (demand.playerIntent === 'craft' && !group.some(number => demand.candidates[number - 1]!.kind === 'recipe')) {
        fail(new SfProjectCopyText("/source_b5027a9d2657f40ef13330d9",'制作目标每条路径必须含真实制作证据'))
      }
      if (modern) {
        const requiredKind = demand.playerIntent === 'trade' ? 'purchase'
          : demand.candidates.some(candidate => candidate.kind === 'teaching') ? 'teaching'
          : demand.candidates.some(candidate => candidate.kind === 'skill') ? 'skill'
          : demand.playerIntent === 'dialogue' && demand.candidates.some(candidate => candidate.kind === 'dialogue') ? 'dialogue' : null
        if (requiredKind && !group.some(number => demand.candidates[number - 1]!.kind === requiredKind)) fail(new SfProjectCopyText("/source_3ee830207fac92124989b0e6",'每条路径必须包含匹配的真实交易、教学或对话证据'))
      }
      return group
    })
    if (new Set(anyActionGroups.map(group => group.join(','))).size !== anyActionGroups.length) fail(new SfProjectCopyText("/source_0d956bee2c6238fb09692ab5",'操作证据替代组不能重复'))
    if ((demand.playerIntent === 'craft' || demand.candidates.some(candidate => candidate.kind === 'interaction')) && !anyActionGroups.length) {
      fail(new SfProjectCopyText("/source_7391a29be3de1c7f571d2295",'制作或地点交互目标不能跳过实际操作证据'))
    }
    if (modern && ['trade', 'dialogue'].includes(demand.playerIntent) && !anyActionGroups.length) fail(((sfDetailP08,sfDetailP1)=>new SfProjectCopyText("/source_5a322af456ba3311de06a54e",`交易或对话目标不能跳过实际操作:${sfDetailP08}（${sfDetailP1}）`,{p0:sfDetailP08,p1:sfDetailP1}))(sfCopyParameter(demand.objectiveKey),sfCopyParameter(demand.title)))
    if (modern && demand.candidates.some(candidate => ['teaching', 'skill'].includes(candidate.kind)) && !anyActionGroups.length) fail(new SfProjectCopyText("/source_23dd40220dba07c808a457e9",'技能目标不能跳过实际学习'))
    const groupItems = modern ? list(selection.groupItems, 4, 'groupItems').map(value => itemRows(value, false, 'groupItems').map(({ itemNumber, quantity }) => ({ itemNumber, quantity }))) : undefined
    if (groupItems && (groupItems.length !== anyActionGroups.length || groupItems.flat().some(item => !demand.itemNumbers.includes(item.itemNumber)))) fail(new SfProjectCopyText("/source_976e626001ecd25b525a62d5",'路径物品必须逐组对应并来自目标需求'))
    const items = itemRows(selection.items, null, 'objective items')
    if (items.some(item => !demand.itemNumbers.includes(item.itemNumber))) fail(new SfProjectCopyText("/source_c460f33aee0b49bf6caa4205",'目标物品必须来自该目标的冻结需求'))
    if (demand.playerIntent === 'collect' && !items.length) fail(new SfProjectCopyText("/source_db55289d4930df61b2bfc6d5",'收集目标必须核验实际持有物品'))
    return { objectiveNumber: demand.objectiveNumber, anyActionGroups, ...(groupItems ? { groupItems } : {}), items }
  })
  const interactionRows = list(root.interactions, context.mapInteractionCatalog.interactions.length, 'fulfillmentSelections.interactions')
  if (interactionRows.length !== context.mapInteractionCatalog.interactions.length) fail(new SfProjectCopyText("/source_b61548a6bc61d74e922a8406",'交互结算必须逐项覆盖'))
  const interactions = interactionRows.map((value, index) => {
    const selection = row(value, ['interactionNumber', 'consumedItems'], `fulfillmentSelections.interactions[${index}]`)
    if (selection.interactionNumber !== index + 1) fail(new SfProjectCopyText("/source_03c1a35ce852b5b5ca92899d",'交互结算顺序无效'))
    const consumedItems = itemRows(selection.consumedItems, true, 'interaction consumedItems')
      .map(({ itemNumber, quantity }) => ({ itemNumber, quantity }))
    const definition = context.mapInteractionCatalog.interactions[index]!
    const consumerRequirements = new Set(context.questSkeletons.objectives
      .filter(objective => objective.requirementKeys.some(key => definition.fulfilledRequirementKeys.includes(key)))
      .flatMap(objective => objective.requirementKeys))
    if (modern && consumedItems.some(item => !context.itemRewardCatalog.items[item.itemNumber - 1]!.fulfilledRequirementKeys
      .some(key => consumerRequirements.has(key)))) fail(new SfProjectCopyText("/source_ecb35d6ff0c72eb325445274",'交互消耗必须来自该交互消费者的冻结物品需求'))
    if (consumedItems.length && definition.questConsumerKeys.some(key => context.questSkeletons.quests.some(quest => quest.key === key && quest.type === 'template'))) {
      fail(new SfProjectCopyText("/source_9657fa701163b8638c9271aa",'重复模板不能消费全局一次性修复证据'))
    }
    return { interactionNumber: index + 1, consumedItems }
  })
  if (modern) objectives.forEach((selection, index) => {
    const demand = demands[index]!
    selection.anyActionGroups.forEach((group, groupIndex) => {
      const consumed = new Set(group.flatMap(number => {
        const candidate = demand.candidates[number - 1]!
        if (candidate.kind !== 'interaction') return []
        const interactionIndex = context.mapInteractionCatalog.interactions.findIndex(item => item.key === candidate.key)
        return interactions[interactionIndex]!.consumedItems.map(item => item.itemNumber)
      }))
      if ([...selection.items, ...(selection.groupItems?.[groupIndex] ?? [])].some(item => consumed.has(item.itemNumber))) {
        fail(new SfProjectCopyText("/source_c111a322ea3d5c2d13552b00",'同一路径的交互已消耗物品，目标不能再次要求持有或重复交付'))
      }
    })
  })
  const endingRows = list(root.endings, context.mainlineThread.endingRoutes.length, 'fulfillmentSelections.endings')
  if (endingRows.length !== context.mainlineThread.endingRoutes.length) fail(new SfProjectCopyText("/source_90547c911bf682ca3389c65e",'结局操作证据必须逐项声明'))
  const endings = endingRows.map((value, index) => {
    const selection = row(value, ['endingNumber', 'requiredInteractionNumbers'], `fulfillmentSelections.endings[${index}]`)
    if (selection.endingNumber !== index + 1) fail(new SfProjectCopyText("/source_b8e192349076ade80236e028",'结局证据顺序无效'))
    const requiredInteractionNumbers = sorted(list(selection.requiredInteractionNumbers, 8, new SfProjectCopyText("/source_444d40c2c09b93dffa41006c",'ending interactions'))
      .map(value => integer(value, interactions.length, new SfProjectCopyText("/source_2727de5240a321cd56a826ab",'ending interaction'))), new SfProjectCopyText("/source_444d40c2c09b93dffa41006c",'ending interactions'))
    return { endingNumber: index + 1, requiredInteractionNumbers }
  })
  return { version: modern ? 2 : 1, objectives, interactions, endings }
}

/** Extends the generated graph, never mutable runtime state. The existing
 * atomic Effect batch owns material consumption and the success proof. */
export function compileTextOpenWorldObjectiveFulfillmentV1(input: {
  context: Context
  selections: Selections
  conditions: TextOpenWorldConditionDefinitionV1[]
  effects: TextOpenWorldEffectDefinitionV1[]
  actions: TextOpenWorldActionDefinitionV1[]
  objectives: TextOpenWorldQuestDesignDocumentsV1['objectives']
  interactions: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['interactions']
  endings: TextOpenWorldQuestDesignDocumentsV1['endingBindings']['routes']
  actors?: TextOpenWorldQuestDesignDocumentsV1['catalogBindings']['actors']
}, locale?: LangCode): void {
  const { context, selections, conditions, effects, actions } = input
  const action = (key: string) => actions.find(item => item.key === key) ?? fail(((sfDetailP09)=>new SfProjectCopyText("/source_c1c42b3d17a4d8db6c77112f",`操作不存在:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(key)))
  const appendCondition = (owner: TextOpenWorldActionDefinitionV1, condition: TextOpenWorldConditionDefinitionV1) => {
    if (conditions.some(item => item.key === condition.key)) fail(((sfDetailP010)=>new SfProjectCopyText("/source_9f6806cde21984c018b7e271",`条件重复:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(condition.key)))
    conditions.push(condition)
    owner.requirementConditionKeys = [...owner.requirementConditionKeys, condition.key]
  }
  const proof = (kind: Candidate['kind'], key: string, owner: TextOpenWorldActionDefinitionV1) => {
    const effectKey = `effect.fulfillment.${kind}.${key}`
    effects.push({ key: effectKey, operation: 'set-world-flag', payload: { flagKey: proofFlag(kind, key), value: true } })
    owner.successEffectKeys.push(effectKey)
  }
  const requireItems = (owner: TextOpenWorldActionDefinitionV1, items: Array<{ itemNumber: number; quantity: number; consume: boolean }>) => {
    items.forEach(item => {
      const definition = context.itemRewardCatalog.items[item.itemNumber - 1]!
      appendCondition(owner, {
        key: `condition.fulfillment.${owner.key}.${definition.key}`,
        expression: { op: 'inventory-quantity', itemKey: definition.key, comparator: 'gte', value: item.quantity },
        failureMessage: ((p0, p1) => formatProjectCopyText(locale, '/source_9148eb89ac3a02a8d0fac364', `需要持有${p0}份${p1}。`, { p0, p1 }))(`${(item.quantity)}`, `${(definition.title)}`),
      })
      if (item.consume) {
        const key = `effect.fulfillment.${owner.key}.consume.${definition.key}`
        effects.push({ key, operation: 'remove-item', payload: { itemKey: definition.key, quantity: item.quantity, reason: 'fulfillment' } })
        owner.costEffectKeys.push(key)
      }
    })
  }
  context.craftingEconomyCatalog.recipes.forEach(recipe => proof('recipe', recipe.key, action(`action.craft.${recipe.key}`)))
  selections.interactions.forEach(selection => {
    const definition = context.mapInteractionCatalog.interactions[selection.interactionNumber - 1]!
    const owner = action(`action.interaction.${definition.key}`)
    requireItems(owner, selection.consumedItems.map(item => ({ ...item, consume: true })))
    if (selection.consumedItems.length) appendCondition(owner, {
      key: `condition.fulfillment.${definition.key}.unsettled`,
      expression: { op: 'not', condition: { op: 'world-flag', flagKey: proofFlag('interaction', definition.key), value: true } },
      failureMessage: formatProjectCopyText(locale, '/source_d54874b6c33139029ee8da57', '这项实体修复已经结算，无需再次消耗材料。'),
    })
    proof('interaction', definition.key, owner)
    const binding = input.interactions.find(item => item.interactionKey === definition.key)!
    binding.conditionKeys = [...owner.requirementConditionKeys]
    binding.effectKeys = [...owner.costEffectKeys, ...owner.successEffectKeys]
  })
  if (selections.version === 2) actions.filter(owner => owner.category === 'buy').forEach(owner => {
    const transaction = effects.find(effect => owner.successEffectKeys.includes(effect.key) && effect.operation === 'perform-transaction')
    if (transaction?.operation !== 'perform-transaction') fail(new SfProjectCopyText("/source_2a68c33495f7f197f750e5bc",'购买操作缺少真实交易Effect'))
    const key = `effect.fulfillment.purchase.${transaction.payload.vendorKey}`
    effects.push({ key, operation: 'prove-purchase', payload: { vendorKey: transaction.payload.vendorKey } })
    owner.successEffectKeys.push(key)
  })
  const demands = buildTextOpenWorldObjectiveFulfillmentDemandsV1(context, locale)
  selections.objectives.forEach((selection, index) => {
    const demand = demands[index]!
    const objective = input.objectives.find(item => item.key === demand.objectiveKey)!
    const owner = action(objective.completionActionKey)
    if (selections.version === 2) requireItems(owner, selection.items)
    const selected = [...new Set(selection.anyActionGroups.flat())].map(number => demand.candidates[number - 1]!)
    if (selections.version === 2) selected.filter(candidate => candidate.kind === 'teaching' || candidate.kind === 'dialogue').forEach(candidate => {
      const conditionKey = `condition.fulfillment.actor.${candidate.key}`
      conditions.push({ key: conditionKey, expression: { op: 'all', conditions: [
        { op: 'actor-boolean', actorKey: candidate.actorKey!, field: 'alive', value: true },
        { op: 'actor-boolean', actorKey: candidate.actorKey!, field: 'present', value: true },
        ...context.questSkeletons.objectives.filter(other => other.stageKey === objective.stageKey && other.order < objective.order && !other.optional)
          .map(other => ({ op: 'quest-objective' as const, objectiveKey: other.key, status: 'completed' as const })),
      ] }, failureMessage: formatProjectCopyText(locale, '/source_fa3895f60d4a02e17870bfab', '需要在此处与任务指定的人物交谈。') })
      const teaching: TextOpenWorldActionDefinitionV1 = { ...structuredClone(owner), key: candidate.actionKey,
        category: 'talk', label: candidate.title, description: candidate.title, targetScope: 'actor', locationKeys: candidate.locationKeys,
        requirementConditionKeys: [...owner.requirementConditionKeys, conditionKey], costEffectKeys: [], successEffectKeys: [], failureEffectKeys: [],
        timeCostMinutes: 0, confirmationPolicy: 'never', repeatPolicy: 'repeatable', cooldownMinutes: null }
      if (candidate.kind === 'teaching') {
        const key = `effect.teach.${candidate.key}`
        effects.push({ key, operation: 'learn-skill', payload: { skillKey: candidate.skillKey!, ifUnknown: true } })
        teaching.successEffectKeys.push(key)
      }
      proof(candidate.kind, candidate.key, teaching)
      actions.push(teaching)
      const actor = input.actors?.find(item => item.actorKey === candidate.actorKey) ?? fail(new SfProjectCopyText("/source_41db28add062555e46082f4f",'教学或对话缺少固定人物绑定'))
      actor.actionKeys.push(teaching.key)
      if (!objective.supportActionKeys.includes(teaching.key)) objective.supportActionKeys.push(teaching.key)
    })
    const candidateCondition = (candidate: Candidate): TextOpenWorldConditionExpressionV1 => {
      if (candidate.kind === 'skill') return { op: 'player-skill', skillKey: candidate.skillKey!, known: true }
      if (candidate.kind === 'purchase') return { op: 'any', conditions: candidate.vendorKeys!.map(key => ({ op: 'world-flag', flagKey: proofFlag('purchase', `${key}.${candidate.itemKey}`), value: true })) }
      return { op: 'world-flag', flagKey: proofFlag(candidate.kind, candidate.key), value: true }
    }
    if (selection.anyActionGroups.length) appendCondition(owner, {
      key: `condition.fulfillment.${demand.objectiveKey}.operations`,
      expression: { op: 'any', conditions: selection.anyActionGroups.map((group, groupIndex) => ({
        op: 'all', conditions: [
          ...group.map(number => candidateCondition(demand.candidates[number - 1]!)),
          ...(selection.groupItems?.[groupIndex] ?? []).map(item => ({ op: 'inventory-quantity' as const,
            itemKey: context.itemRewardCatalog.items[item.itemNumber - 1]!.key, comparator: 'gte' as const, value: item.quantity })),
        ],
      })) },
      failureMessage: selections.version === 2 ? formatProjectCopyText(locale, '/source_89e38756f793a40aadf3d8af', '需要先完成此目标指定的操作并满足该路径的物品条件。') : formatProjectCopyText(locale, '/source_410692857ed852e84f15ba67', '需要先完成此目标指定的实际制作或地点交互。'),
    })
    if (selections.version === 1) requireItems(owner, selection.items)
    objective.completionConditionKeys = [...owner.requirementConditionKeys]
    // A craft objective cannot depend on learning its recipe only after its
    // own quest reward. Learning stays in the normal accepted/restarted batch.
    const recipeKeys = new Set(selection.anyActionGroups.flat().map(number => demand.candidates[number - 1]!)
      .filter(candidate => candidate.kind === 'recipe').map(candidate => candidate.key))
    recipeKeys.forEach(key => {
      const learnEffectKey = `effect.learn.${key}`
      if (!effects.some(effect => effect.key === learnEffectKey)) return
      for (const actionKey of [`action.accept.${demand.questKey}`, `action.restart.${demand.questKey}`]) {
        const owner = actions.find(item => item.key === actionKey)
        if (owner && !owner.successEffectKeys.includes(learnEffectKey)) owner.successEffectKeys.push(learnEffectKey)
      }
    })
  })
  selections.endings.forEach(selection => {
    const endingKey = context.mainlineThread.thread.endingKeys[selection.endingNumber - 1]!
    if (!selection.requiredInteractionNumbers.length) return
    const route = input.endings.find(item => item.endingKey === endingKey)!
    const eligibility = conditions.find(item => item.key === route.eligibilityConditionKey)
    if (!eligibility || eligibility.expression.op !== 'all') fail(new SfProjectCopyText("/source_9fe673d16bc9fe78a1adce83",'结局缺少受治理资格条件'))
    eligibility.expression.conditions.push(...selection.requiredInteractionNumbers.map(number => ({
        op: 'world-flag', flagKey: proofFlag('interaction', context.mapInteractionCatalog.interactions[number - 1]!.key), value: true,
      } as const)))
  })
}
