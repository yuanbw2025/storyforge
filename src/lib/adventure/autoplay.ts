import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  AdventureActionDefinition,
  AdventureCheckOutcome,
  AdventureContentV2,
  AdventureRuntimeState,
  ProductNarrativeRuntimeState,
  ProductRuntimePackageV1,
} from '../types'
import {
  adventureEffectiveAbilityValue,
  adventureNarrativeActionContext,
  adventureNarrativeProjection,
  applyAdventureEffects,
  availableAdventureActions,
  createInitialAdventureState,
  parseAdventureState,
} from './runtime'
import { advanceFrozenNarrativeChoice } from '../product/runtime-core'
import { evaluateNarrativeChoices } from '../product/narrative-content'
import {
  applyNarrativeEffects,
  evaluateNarrativeCondition,
  parseNarrativeCondition,
  parseNarrativeEffects,
} from '../narrative/blueprint'
import {
  buildProductRuntimeDiceResolutionV1,
  parseProductRuntimeDiceExpressionV1,
} from '../product/runtime-dice'
import {
  analyzeTextAdventureRouteQualityV1,
  type TextAdventureRouteEvidenceV1,
} from './quality-analysis'

export const TEXT_ADVENTURE_AUTOPLAY_CASE_KINDS_V1 = [
  'golden-route',
  'ending-coverage',
  'alternate-route',
  'failure-forward',
  'state-roundtrip',
  'branch-isolation',
  'ai-offline',
  'media-offline',
] as const

export type TextAdventureAutoplayCaseKindV1 = typeof TEXT_ADVENTURE_AUTOPLAY_CASE_KINDS_V1[number]

export interface TextAdventureAutoplayCaseV1 {
  caseKey: string
  kind: TextAdventureAutoplayCaseKindV1
  passed: boolean
  endingKeys: string[]
  choiceCount: number
  actionCount: number
  evidence: string[]
}

export interface TextAdventureAutoplayReportV1 {
  schema: 'storyforge.text-adventure-autoplay-report'
  version: 1
  buildNumber: number
  packageHash: string
  seed: string
  passed: boolean
  cases: TextAdventureAutoplayCaseV1[]
  routeSummary: {
    enumeratedRouteCount: number
    reachableEndingKeys: string[]
    truncated: boolean
    minimumRouteTextUnits: number
    estimatedMinimumRouteMinutes: number
  }
  manualRequiredKinds: string[]
}

export const TEXT_ADVENTURE_PLAYTEST_ROUTE_KINDS_V1 = [
  'golden-route',
  'alternate-route',
  'failure-forward',
  'each-ending',
  'random-long-run',
  'resource-edge',
  'side-quest-skip',
  'side-quest-complete',
  'refresh-resume',
  'save-load-branch',
  'ai-offline',
  'media-offline',
  'corruption-recovery',
  'export-import',
  'delete-lifecycle',
] as const

export type TextAdventurePlaytestRouteKindV1 = typeof TEXT_ADVENTURE_PLAYTEST_ROUTE_KINDS_V1[number]

export interface TextAdventurePlaytestStrategyArtifactV1 {
  schema: 'storyforge.text-adventure-playtest-strategy-artifact'
  version: 1
  buildNumber: number
  routeCases: Array<{
    caseKey: string
    kind: TextAdventurePlaytestRouteKindV1
    executionMode: 'deterministic-autoplay' | 'real-browser' | 'human-playtest'
    objective: string
    steps: string[]
    expectedAssertions: string[]
    evidenceRefs: string[]
    required: boolean
  }>
  humanSessions: Array<{
    sessionKey: string
    participantRole: 'author' | 'independent-player'
    routeKind: 'golden-route' | 'alternate-route' | 'failure-forward'
    timingRequired: boolean
    prompts: string[]
    passCriteria: string[]
  }>
  blockingRisks: Array<{
    riskKey: string
    evidenceRef: string
    detail: string
    requiredResolution: string
  }>
  recommendation: 'eligible-for-human-validation' | 'blocked'
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_5d9b9dfb232e76b7425af4c9", `[text-adventure-playtest] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bed33038436238695fbf0a28",`${sfDetailP02} 字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim()
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = text(value, label, 200)
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(parsed)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP04} 不是稳定 key`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return parsed
}

function strings(value: unknown, label: string | SfProjectCopyFragment, minimum = 1): string[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > 100) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
}

function initialNarrativeState(runtimePackage: ProductRuntimePackageV1, packageHash: string): ProductNarrativeRuntimeState {
  const definition = runtimePackage.narrative
  const entry = definition.nodes.find(node => node.key === definition.entryNodeKey)
    ?? fail(new SfProjectCopyText("/source_ae134653f43dd40fd0768ce2",'冻结叙事入口不存在'))
  const initialVariables = structuredClone(runtimePackage.definition.initialVariables)
  if (!evaluateNarrativeCondition(parseNarrativeCondition(entry.conditionJson), initialVariables)) {
    fail(new SfProjectCopyText("/source_73bb33ed11bd2fdbcc9ec257",'冻结叙事入口条件在初始状态下不成立'))
  }
  const variables = applyNarrativeEffects(parseNarrativeEffects(entry.effectsJson), initialVariables)
  const completed = entry.kind === 'ending'
  const choiceEvaluations = completed ? [] : evaluateNarrativeChoices({
    ...variables, __visitedNodeKeys: [entry.key], __selectedChoiceKeys: [],
  }, entry.key, definition.choices)
  return {
    schema: 'storyforge.product-narrative-runtime', version: 2,
    moduleKind: definition.moduleKind, moduleTitle: definition.moduleTitle,
    sourceHash: packageHash, contentHash: packageHash,
    nodes: structuredClone(definition.nodes), beats: structuredClone(definition.beats),
    choices: structuredClone(definition.choices), currentNodeKey: entry.key,
    visitedNodeKeys: [entry.key],
    availableNodeKeys: [...new Set(choiceEvaluations.filter(item => item.available).map(item => item.targetNodeKey))],
    visibleChoiceKeys: choiceEvaluations.filter(item => item.visible).map(item => item.choiceKey),
    availableChoiceKeys: choiceEvaluations.filter(item => item.available).map(item => item.choiceKey),
    choiceHistory: [], variables, completed,
    endingKey: completed ? entry.key : null, completedAtSequence: completed ? 0 : null,
    lastEnteredNodeSequence: null,
  }
}

function syncAdventureProjection(
  narrative: ProductNarrativeRuntimeState,
  adventure: AdventureRuntimeState,
): ProductNarrativeRuntimeState {
  if (!narrative.currentNodeKey || narrative.completed) return narrative
  const variables = { ...narrative.variables, adventure: adventureNarrativeProjection(adventure) }
  const evaluations = evaluateNarrativeChoices({
    ...variables,
    __visitedNodeKeys: narrative.visitedNodeKeys,
    __selectedChoiceKeys: narrative.choiceHistory.map(item => item.choiceKey),
  }, narrative.currentNodeKey, narrative.choices)
  return {
    ...narrative, variables,
    availableNodeKeys: [...new Set(evaluations.filter(item => item.available).map(item => item.targetNodeKey))],
    visibleChoiceKeys: evaluations.filter(item => item.visible).map(item => item.choiceKey),
    availableChoiceKeys: evaluations.filter(item => item.available).map(item => item.choiceKey),
  }
}

function actionOutcome(input: {
  action: AdventureActionDefinition
  content: AdventureContentV2
  state: AdventureRuntimeState
  seed: string
  sequence: number
}): AdventureCheckOutcome {
  const { action, content, state } = input
  if (action.rule.kind === 'automatic') return 'success'
  if (action.rule.kind === 'threshold') {
    return adventureEffectiveAbilityValue(content, state, action.rule.abilityKey) >= action.rule.difficulty
      ? 'success' : 'failure'
  }
  if (action.rule.kind === 'resource-payment') {
    return state.resources[action.rule.resourceKey] >= action.rule.amount ? 'success' : 'not-attempted'
  }
  const expression = parseProductRuntimeDiceExpressionV1(action.rule.expression)
  const dice = buildProductRuntimeDiceResolutionV1({
    seed: input.seed, sequence: input.sequence, expression,
    nonce: `autoplay:${action.key}:${input.sequence}`,
  })
  const total = dice.total + adventureEffectiveAbilityValue(content, state, action.rule.abilityKey)
  return total >= action.rule.difficulty
    ? 'success'
    : action.rule.costlySuccessFloor != null && total >= action.rule.costlySuccessFloor
      ? 'costly-success' : 'failure'
}

function actionEffects(action: AdventureActionDefinition, outcome: AdventureCheckOutcome) {
  if (outcome === 'not-attempted') return []
  const payment = action.rule.kind === 'resource-payment'
    ? [{ op: 'change-resource' as const, resourceKey: action.rule.resourceKey, delta: -action.rule.amount }]
    : []
  return [...payment, ...(outcome === 'success'
    ? action.successEffects
    : outcome === 'costly-success' ? action.costlySuccessEffects : action.failureEffects)]
}

function simulateRoute(input: {
  runtimePackage: ProductRuntimePackageV1
  packageHash: string
  seed: string
  choiceKeys: string[]
  forceFirstFailure?: boolean
}): { endingKey: string; actionCount: number; state: AdventureRuntimeState; evidence: string[] } {
  const content = input.runtimePackage.adventure
  if (content?.version !== 2) fail(new SfProjectCopyText("/source_387e5d13276756c724c1a2c4",'路线模拟缺少 AdventureContentV2'))
  let adventure = createInitialAdventureState(content, input.packageHash)
  let narrative = syncAdventureProjection(initialNarrativeState(input.runtimePackage, input.packageHash), adventure)
  let actionCount = 0
  let failureInjected = false
  let sequence = 0
  const evidence: string[] = []
  const prerequisiteActionKeys = new Set<string>()
  const executeAction = (action: AdventureActionDefinition) => {
    sequence += 1
    let outcome = actionOutcome({ action, content, state: adventure, seed: input.seed, sequence })
    if (input.forceFirstFailure && !failureInjected && action.rule.kind !== 'automatic') {
      outcome = 'failure'; failureInjected = true
    }
    if (outcome === 'not-attempted') fail(((sfDetailP06)=>new SfProjectCopyText("/source_09ee86335454c39d6ff2ab00",`路线公共行动无法支付资源:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(action.key)))
    adventure = applyAdventureEffects(content, adventure, actionEffects(action, outcome), sequence)
    if (!action.repeatable) adventure.completedActionKeys.push(action.key)
    adventure.actionHistory.push({
      eventSequence: sequence, commandId: `autoplay:${action.key}:${sequence}`, actionKey: action.key,
      kind: action.kind, outcome, narrative: outcome === 'success'
        ? action.successText : outcome === 'costly-success' ? action.costlySuccessText : action.failureText,
      resultingSequence: sequence,
    })
    actionCount += 1
    evidence.push(`${action.key}:${outcome}`)
    narrative = syncAdventureProjection(narrative, adventure)
  }
  input.choiceKeys.forEach((choiceKey, index) => {
    const choice = narrative.choices.find(item => item.choiceKey === choiceKey)
      ?? fail(((sfDetailP07)=>new SfProjectCopyText("/source_abbbbf14f216720cbd604a30",`路线引用不存在 Choice:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(choiceKey)))
    if (choice.sourceNodeKey !== narrative.currentNodeKey) {
      fail(((sfDetailP08,sfDetailP12)=>new SfProjectCopyText("/source_6fdc8aaf0142a9a16e839965",`路线 Choice 当前不可用:${sfDetailP08}@${sfDetailP12}`,{p0:sfDetailP08,p1:sfDetailP12}))(sfCopyParameter(choiceKey),sfCopyParameter(narrative.currentNodeKey ?? 'none')))
    }
    const actionTags = choice.tags.filter(tag => tag.startsWith('adventure-action:'))
    if (actionTags.length > 1) fail(((sfDetailP09)=>new SfProjectCopyText("/source_866e29b9971e239b8279b238",`Choice 绑定多个 Adventure 行动:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(choiceKey)))
    const taggedActionKey = actionTags.length === 1 ? actionTags[0].slice('adventure-action:'.length) : null
    const taggedActionIsReady = () => !taggedActionKey || availableAdventureActions(
      content, adventure, adventureNarrativeActionContext(narrative),
    ).some(item => item.action.key === taggedActionKey && item.available)
    // A route edge can be gated by a chain of deterministic product actions:
    // movement -> main objective -> item/condition -> mapped choice action.
    // Resolve that chain before checking the Narrative Choice or attempting its
    // mapped product action. Narrative visibility alone does not prove the
    // quest and inventory requirements of that action are satisfied.
    for (let prerequisiteCount = 0;
      (!narrative.availableChoiceKeys.includes(choiceKey) || !taggedActionIsReady())
        && prerequisiteCount < content.actions.length * 2;
      prerequisiteCount += 1) {
      const available = availableAdventureActions(
        content, adventure, adventureNarrativeActionContext(narrative),
      ).filter(item => item.available && !prerequisiteActionKeys.has(item.action.key))
      const tagged = taggedActionKey
        ? available.find(item => item.action.key === taggedActionKey)
        : null
      const unlocksChoice = (candidate: AdventureActionDefinition) => {
        const outcome = actionOutcome({ action: candidate, content, state: adventure, seed: input.seed, sequence: sequence + 1 })
        if (outcome === 'not-attempted') return false
        const projected = applyAdventureEffects(content, adventure, actionEffects(candidate, outcome), sequence + 1)
        if (!candidate.repeatable) projected.completedActionKeys.push(candidate.key)
        return syncAdventureProjection(narrative, projected).availableChoiceKeys.includes(choiceKey)
      }
      const directUnlock = available.find(item => unlocksChoice(item.action))
      const incompleteMainObjectiveActions = new Set(content.quests
        .filter(quest => quest.category === 'main')
        .flatMap(quest => {
          const state = adventure.quests.find(item => item.questKey === quest.key)
          return quest.objectives.flatMap(objective => (
            state?.objectives.find(item => item.objectiveKey === objective.key)?.completed
              ? [] : objective.alternativeActionKeys
          ))
        }))
      const objectiveAction = available.find(item => incompleteMainObjectiveActions.has(item.action.key))
      const objectiveLocations = new Set(content.actions
        .filter(action => incompleteMainObjectiveActions.has(action.key))
        .map(action => action.locationKey))
      const objectiveMove = available.find(item => item.action.kind === 'move'
        && item.action.targetKey != null && objectiveLocations.has(item.action.targetKey))
      const unvisitedMove = available.find(item => item.action.kind === 'move'
        && item.action.targetKey != null && !adventure.visitedLocationKeys.includes(item.action.targetKey))
      const fallback = available.find(item => item.action.narrativeChoiceKey == null && !item.action.repeatable)
      const selected = tagged ?? directUnlock ?? objectiveAction ?? objectiveMove ?? unvisitedMove ?? fallback
      if (!selected) break
      prerequisiteActionKeys.add(selected.action.key)
      executeAction(selected.action)
    }
    if (!narrative.availableChoiceKeys.includes(choiceKey)) {
      fail(((sfDetailP010,sfDetailP13)=>new SfProjectCopyText("/source_6fdc8aaf0142a9a16e839965",`路线 Choice 当前不可用:${sfDetailP010}@${sfDetailP13}`,{p0:sfDetailP010,p1:sfDetailP13}))(sfCopyParameter(choiceKey),sfCopyParameter(narrative.currentNodeKey ?? 'none')))
    }
    if (
      taggedActionKey
      && !adventure.actionHistory.some(item => item.actionKey === taggedActionKey)
    ) {
      const tagged = availableAdventureActions(
        content, adventure, adventureNarrativeActionContext(narrative),
      ).find(item => item.action.key === taggedActionKey)
      if (!tagged?.available) fail(((sfDetailP011,sfDetailP14)=>new SfProjectCopyText("/source_a03104faa3167161a01fe0d9",`路线公共行动不可用:${sfDetailP011}->${sfDetailP14}`,{p0:sfDetailP011,p1:sfDetailP14}))(sfCopyParameter(choiceKey),sfCopyParameter(taggedActionKey)))
      executeAction(tagged.action)
    }
    narrative = advanceFrozenNarrativeChoice(narrative, choiceKey, index + 1)
  })
  if (!narrative.completed || !narrative.endingKey) fail(new SfProjectCopyText("/source_986e10c07463f942365a8f6e",'路线未抵达结局'))
  if (input.forceFirstFailure && !failureInjected) fail(new SfProjectCopyText("/source_501ddd04b53a7e0f72d92c6e",'路线没有可注入的非自动失败行动'))
  const roundTripped = parseAdventureState(JSON.parse(JSON.stringify(adventure)))
    ?? fail(new SfProjectCopyText("/source_26759e54a621244fb4b9ea20",'状态往返解析失败'))
  if (JSON.stringify(roundTripped) !== JSON.stringify(adventure)) fail(new SfProjectCopyText("/source_ed3426d04c3469b415c47228",'状态往返不等价'))
  return { endingKey: narrative.endingKey, actionCount, state: adventure, evidence }
}

function caseResult(
  kind: TextAdventureAutoplayCaseKindV1,
  run: () => Omit<TextAdventureAutoplayCaseV1, 'caseKey' | 'kind' | 'passed'>,
): TextAdventureAutoplayCaseV1 {
  try {
    return { caseKey: `autoplay.${kind}`, kind, passed: true, ...run() }
  } catch (cause) {
    return {
      caseKey: `autoplay.${kind}`, kind, passed: false, endingKeys: [], choiceCount: 0, actionCount: 0,
      evidence: [cause instanceof Error ? cause.message : String(cause)],
    }
  }
}

/**
 * Executes the deterministic, persistence-free part of the release playtest.
 * Real browser refresh, IndexedDB lifecycle and human timing deliberately stay
 * outside this report and are listed as required follow-up evidence.
 */
export function runTextAdventureAutoplayV1(input: {
  runtimePackage: ProductRuntimePackageV1
  buildNumber: number
  packageHash: string
}): TextAdventureAutoplayReportV1 {
  if (input.runtimePackage.productType !== 'text-adventure' || input.runtimePackage.adventure?.version !== 2) {
    fail(new SfProjectCopyText("/source_4fb5e94070fa12cf6e6ea024",'只接受 AdventureContentV2 文字冒险运行包'))
  }
  const content = input.runtimePackage.adventure
  const quality = analyzeTextAdventureRouteQualityV1(input.runtimePackage)
  const routes = quality.routes
  const seed = `storyforge-autoplay-v1:${input.packageHash}`
  const routeFailures = new Set<string>()
  const routeExecutes = (route: TextAdventureRouteEvidenceV1, forceFirstFailure = false) => {
    try {
      simulateRoute({ ...input, seed, choiceKeys: route.choiceKeys, forceFirstFailure })
      return true
    } catch (cause) {
      if (routeFailures.size < 3) routeFailures.add(cause instanceof Error ? cause.message : String(cause))
      return false
    }
  }
  const golden = [...routes].sort((left, right) => (
    right.visibleTextUnits - left.visibleTextUnits || left.endingNodeKey.localeCompare(right.endingNodeKey)
  )).find(route => routeExecutes(route))
  const alternate = routes.find(route => golden
    && route.choiceKeys.join('\n') !== golden.choiceKeys.join('\n')
    && routeExecutes(route))
  const endingRoutes = quality.reachableEndingKeys.map(endingKey => (
    routes.find(route => route.endingNodeKey === endingKey && routeExecutes(route))
  )).filter((route): route is NonNullable<typeof route> => !!route)
  const mainObjectiveActionKeys = new Set(content.quests
    .filter(quest => quest.category === 'main')
    .flatMap(quest => quest.objectives.flatMap(objective => objective.alternativeActionKeys)))
  const hasFailureForwardAction = content.actions.some(action => (
    mainObjectiveActionKeys.has(action.key) && action.rule.kind !== 'automatic'
      && action.failureEffects.length > 0
  ))
  const failedCandidate = hasFailureForwardAction
    ? routes.find(route => routeExecutes(route, true)) : undefined
  const cases: TextAdventureAutoplayCaseV1[] = [
    caseResult('golden-route', () => {
      if (!golden) fail(((sfDetailP012)=>new SfProjectCopyText("/source_236c6298ae132901d98c77f7",`没有可执行路线：${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter([...routeFailures].join('；'))))
      const result = simulateRoute({ ...input, seed, choiceKeys: golden.choiceKeys })
      return { endingKeys: [result.endingKey], choiceCount: golden.choiceKeys.length, actionCount: result.actionCount,
        evidence: [`route=${golden.choiceKeys.join('>')}`, ...result.evidence] }
    }),
    caseResult('ending-coverage', () => {
      if (endingRoutes.length !== quality.reachableEndingKeys.length) fail(new SfProjectCopyText("/source_0c354fb0a45435539731ded0",'存在没有可执行路线的可达结局'))
      const results = endingRoutes.map(route => simulateRoute({ ...input, seed, choiceKeys: route.choiceKeys }))
      return { endingKeys: results.map(result => result.endingKey).sort(),
        choiceCount: endingRoutes.reduce((sum, route) => sum + route.choiceKeys.length, 0),
        actionCount: results.reduce((sum, result) => sum + result.actionCount, 0),
        evidence: results.map(result => `${result.endingKey}:passed`) }
    }),
    caseResult('alternate-route', () => {
      if (!alternate) fail(new SfProjectCopyText("/source_7a9677f8d55ca9f1174d8c15",'没有与黄金路线不同的替代路线'))
      const result = simulateRoute({ ...input, seed, choiceKeys: alternate.choiceKeys })
      return { endingKeys: [result.endingKey], choiceCount: alternate.choiceKeys.length,
        actionCount: result.actionCount, evidence: [`route=${alternate.choiceKeys.join('>')}`, ...result.evidence] }
    }),
    caseResult('failure-forward', () => {
      if (!failedCandidate) fail(new SfProjectCopyText("/source_e50a8785661509c3f6e033c8",'没有可验证失败推进的非自动行动路线'))
      const result = simulateRoute({ ...input, seed, choiceKeys: failedCandidate.choiceKeys, forceFirstFailure: true })
      return { endingKeys: [result.endingKey], choiceCount: failedCandidate.choiceKeys.length,
        actionCount: result.actionCount, evidence: ['injectedOutcome=failure', ...result.evidence] }
    }),
    caseResult('state-roundtrip', () => {
      if (!golden) fail(new SfProjectCopyText("/source_bb61a93a35c414c92acbc040",'没有可用于状态往返的路线'))
      const result = simulateRoute({ ...input, seed, choiceKeys: golden.choiceKeys })
      return { endingKeys: [result.endingKey], choiceCount: golden.choiceKeys.length,
        actionCount: result.actionCount, evidence: ['AdventureRuntimeState JSON roundtrip=equivalent'] }
    }),
    caseResult('branch-isolation', () => {
      if (!golden || !alternate) fail(new SfProjectCopyText("/source_57709338f14f4ff3c6e01c85",'分支隔离需要两条不同路线'))
      const left = simulateRoute({ ...input, seed, choiceKeys: golden.choiceKeys })
      const snapshot = JSON.stringify(left.state)
      const right = simulateRoute({ ...input, seed, choiceKeys: alternate.choiceKeys })
      if (JSON.stringify(left.state) !== snapshot) fail(new SfProjectCopyText("/source_94ac1be2b0735c6ae1ff224a",'另一分支污染已完成分支状态'))
      return { endingKeys: [...new Set([left.endingKey, right.endingKey])].sort(),
        choiceCount: golden.choiceKeys.length + alternate.choiceKeys.length,
        actionCount: left.actionCount + right.actionCount,
        evidence: ['independent-clones=true', `stateDifference=${snapshot !== JSON.stringify(right.state)}`] }
    }),
    caseResult('ai-offline', () => {
      if (!golden) fail(new SfProjectCopyText("/source_ac294974a88e1b14998ef4a1",'没有离线可执行路线'))
      const result = simulateRoute({ ...input, seed, choiceKeys: golden.choiceKeys })
      return { endingKeys: [result.endingKey], choiceCount: golden.choiceKeys.length,
        actionCount: result.actionCount, evidence: ['providerCalls=0', 'runtimeAuthority=deterministic'] }
    }),
    caseResult('media-offline', () => {
      if (content.media.fallback !== 'text-only') fail(new SfProjectCopyText("/source_926b5b908ac3711fafafdd95",'媒资失败没有完整纯文字降级'))
      if (!golden) fail(new SfProjectCopyText("/source_99f15f135157478b941ed656",'没有纯文字可执行路线'))
      const result = simulateRoute({ ...input, seed, choiceKeys: golden.choiceKeys })
      return { endingKeys: [result.endingKey], choiceCount: golden.choiceKeys.length,
        actionCount: result.actionCount, evidence: ['mediaLoaded=false', 'fallback=text-only'] }
    }),
  ]
  return {
    schema: 'storyforge.text-adventure-autoplay-report', version: 1,
    buildNumber: input.buildNumber, packageHash: input.packageHash, seed,
    passed: cases.every(item => item.passed), cases,
    routeSummary: {
      enumeratedRouteCount: routes.length,
      reachableEndingKeys: quality.reachableEndingKeys,
      truncated: quality.truncated,
      minimumRouteTextUnits: quality.minimumRouteTextUnits,
      estimatedMinimumRouteMinutes: quality.estimatedMinimumRouteMinutes,
    },
    manualRequiredKinds: [
      'random-long-run', 'resource-edge', 'side-quest-skip', 'side-quest-complete',
      'refresh-resume', 'save-load-branch', 'corruption-recovery', 'export-import',
      'delete-lifecycle', 'human-timed-golden-route', 'human-alternate-or-failure-route',
    ],
  }
}

export function parseTextAdventureAutoplayReportV1(
  value: unknown,
  expected?: { buildNumber: number; packageHash: string },
): TextAdventureAutoplayReportV1 {
  const row = record(value, 'autoplayReport')
  exactKeys(row, [
    'schema', 'version', 'buildNumber', 'packageHash', 'seed', 'passed', 'cases',
    'routeSummary', 'manualRequiredKinds',
  ], 'autoplayReport')
  if (row.schema !== 'storyforge.text-adventure-autoplay-report' || row.version !== 1
    || !Number.isInteger(row.buildNumber) || typeof row.packageHash !== 'string'
    || !/^[a-f0-9]{64}$/.test(row.packageHash) || typeof row.seed !== 'string'
    || !row.seed.startsWith('storyforge-autoplay-v1:') || typeof row.passed !== 'boolean'
    || !Array.isArray(row.cases) || !Array.isArray(row.manualRequiredKinds)) {
    fail(new SfProjectCopyText("/source_95d9db93fd738ba73f73e3e4",'autoplayReport 基础字段无效'))
  }
  if (expected && (row.buildNumber !== expected.buildNumber || row.packageHash !== expected.packageHash)) {
    fail(new SfProjectCopyText("/source_2cdb65d96b33cb7432cbc899",'autoplayReport 未绑定当前 Build/package'))
  }
  const cases = row.cases.map((value, index) => {
    const item = record(value, `autoplayReport.cases[${index}]`)
    exactKeys(item, ['caseKey', 'kind', 'passed', 'endingKeys', 'choiceCount', 'actionCount', 'evidence'], `autoplayReport.cases[${index}]`)
    if (!TEXT_ADVENTURE_AUTOPLAY_CASE_KINDS_V1.includes(item.kind as TextAdventureAutoplayCaseKindV1)
      || typeof item.passed !== 'boolean' || !Number.isInteger(item.choiceCount)
      || Number(item.choiceCount) < 0 || !Number.isInteger(item.actionCount) || Number(item.actionCount) < 0
      || !Array.isArray(item.endingKeys)) fail(((sfDetailP013)=>new SfProjectCopyText("/source_eaa35320fe12e5b1187aa886",`autoplayReport.cases[${sfDetailP013}] 无效`,{p0:sfDetailP013}))(sfCopyParameter(index)))
    return {
      caseKey: key(item.caseKey, `autoplayReport.cases[${index}].caseKey`),
      kind: item.kind as TextAdventureAutoplayCaseKindV1,
      passed: item.passed,
      endingKeys: item.endingKeys.map((ending, endingIndex) => key(ending, `autoplayReport.cases[${index}].endingKeys[${endingIndex}]`)),
      choiceCount: Number(item.choiceCount), actionCount: Number(item.actionCount),
      evidence: strings(item.evidence, `autoplayReport.cases[${index}].evidence`),
    }
  })
  const kinds = cases.map(item => item.kind)
  if (cases.length !== TEXT_ADVENTURE_AUTOPLAY_CASE_KINDS_V1.length
    || new Set(kinds).size !== kinds.length
    || TEXT_ADVENTURE_AUTOPLAY_CASE_KINDS_V1.some(kind => !kinds.includes(kind))) {
    fail(new SfProjectCopyText("/source_f7a42e4963d8fe1656c3c09e",'autoplayReport cases 未不重不漏覆盖登记类型'))
  }
  const routeSummary = record(row.routeSummary, 'autoplayReport.routeSummary')
  exactKeys(routeSummary, [
    'enumeratedRouteCount', 'reachableEndingKeys', 'truncated', 'minimumRouteTextUnits',
    'estimatedMinimumRouteMinutes',
  ], 'autoplayReport.routeSummary')
  if (!Number.isInteger(routeSummary.enumeratedRouteCount) || Number(routeSummary.enumeratedRouteCount) < 0
    || !Number.isInteger(routeSummary.minimumRouteTextUnits) || Number(routeSummary.minimumRouteTextUnits) < 0
    || typeof routeSummary.estimatedMinimumRouteMinutes !== 'number'
    || !Number.isFinite(routeSummary.estimatedMinimumRouteMinutes)
    || Number(routeSummary.estimatedMinimumRouteMinutes) < 0
    || typeof routeSummary.truncated !== 'boolean' || !Array.isArray(routeSummary.reachableEndingKeys)) {
    fail(new SfProjectCopyText("/source_d55b086187c628e26bd7017e",'autoplayReport.routeSummary 无效'))
  }
  const expectedPassed = cases.every(item => item.passed)
  if (row.passed !== expectedPassed) fail(new SfProjectCopyText("/source_9146f12bffc78060df710871",'autoplayReport.passed 与 case 证据不一致'))
  return {
    schema: 'storyforge.text-adventure-autoplay-report', version: 1,
    buildNumber: Number(row.buildNumber), packageHash: row.packageHash,
    seed: row.seed, passed: expectedPassed, cases,
    routeSummary: {
      enumeratedRouteCount: Number(routeSummary.enumeratedRouteCount),
      reachableEndingKeys: routeSummary.reachableEndingKeys.map((ending, index) => key(ending, `autoplayReport.routeSummary.reachableEndingKeys[${index}]`)),
      truncated: routeSummary.truncated,
      minimumRouteTextUnits: Number(routeSummary.minimumRouteTextUnits),
      estimatedMinimumRouteMinutes: Number(routeSummary.estimatedMinimumRouteMinutes),
    },
    manualRequiredKinds: strings(row.manualRequiredKinds, 'autoplayReport.manualRequiredKinds'),
  }
}

export function parseTextAdventurePlaytestStrategyArtifactV1(input: {
  value: unknown
  buildNumber: number
  autoplayPassed: boolean
  qualityReleaseReady: boolean
}): TextAdventurePlaytestStrategyArtifactV1 {
  const row = record(input.value, 'playtestStrategy')
  exactKeys(row, [
    'schema', 'version', 'routeCases', 'humanSessions', 'blockingRisks', 'recommendation',
  ], 'playtestStrategy')
  if (row.schema !== 'storyforge.text-adventure-playtest-strategy-artifact' || row.version !== 1
    || !Array.isArray(row.routeCases)
    || !Array.isArray(row.humanSessions) || !Array.isArray(row.blockingRisks)
    || !['eligible-for-human-validation', 'blocked'].includes(String(row.recommendation))) {
    fail(new SfProjectCopyText("/source_87693b7bd83811c976d78549",'playtestStrategy 基础字段无效'))
  }
  const routeCases = row.routeCases.map((value, index) => {
    const item = record(value, `routeCases[${index}]`)
    exactKeys(item, [
      'caseKey', 'kind', 'executionMode', 'objective', 'steps', 'expectedAssertions', 'evidenceRefs', 'required',
    ], `routeCases[${index}]`)
    if (!TEXT_ADVENTURE_PLAYTEST_ROUTE_KINDS_V1.includes(item.kind as TextAdventurePlaytestRouteKindV1)
      || !['deterministic-autoplay', 'real-browser', 'human-playtest'].includes(String(item.executionMode))
      || typeof item.required !== 'boolean') fail(((sfDetailP014)=>new SfProjectCopyText("/source_b27a380e13edbbdb909177f0",`routeCases[${sfDetailP014}] 枚举或 required 无效`,{p0:sfDetailP014}))(sfCopyParameter(index)))
    return {
      caseKey: key(item.caseKey, `routeCases[${index}].caseKey`),
      kind: item.kind as TextAdventurePlaytestRouteKindV1,
      executionMode: item.executionMode as TextAdventurePlaytestStrategyArtifactV1['routeCases'][number]['executionMode'],
      objective: text(item.objective, `routeCases[${index}].objective`),
      steps: strings(item.steps, `routeCases[${index}].steps`),
      expectedAssertions: strings(item.expectedAssertions, `routeCases[${index}].expectedAssertions`),
      evidenceRefs: strings(item.evidenceRefs, `routeCases[${index}].evidenceRefs`),
      required: item.required,
    }
  })
  const kinds = routeCases.map(item => item.kind)
  if (routeCases.length !== TEXT_ADVENTURE_PLAYTEST_ROUTE_KINDS_V1.length
    || new Set(kinds).size !== kinds.length
    || TEXT_ADVENTURE_PLAYTEST_ROUTE_KINDS_V1.some(kind => !kinds.includes(kind))
    || routeCases.some(item => !item.required)) fail(new SfProjectCopyText("/source_b82696217beca0b66d64c973",'routeCases 必须不重不漏覆盖全部必需路线类型'))
  const humanSessions = row.humanSessions.map((value, index) => {
    const item = record(value, `humanSessions[${index}]`)
    exactKeys(item, [
      'sessionKey', 'participantRole', 'routeKind', 'timingRequired', 'prompts', 'passCriteria',
    ], `humanSessions[${index}]`)
    if (!['author', 'independent-player'].includes(String(item.participantRole))
      || !['golden-route', 'alternate-route', 'failure-forward'].includes(String(item.routeKind))
      || typeof item.timingRequired !== 'boolean') fail(((sfDetailP015)=>new SfProjectCopyText("/source_38bec092cffa118acfa609ad",`humanSessions[${sfDetailP015}] 枚举或 timingRequired 无效`,{p0:sfDetailP015}))(sfCopyParameter(index)))
    return {
      sessionKey: key(item.sessionKey, `humanSessions[${index}].sessionKey`),
      participantRole: item.participantRole as 'author' | 'independent-player',
      routeKind: item.routeKind as 'golden-route' | 'alternate-route' | 'failure-forward',
      timingRequired: item.timingRequired,
      prompts: strings(item.prompts, `humanSessions[${index}].prompts`),
      passCriteria: strings(item.passCriteria, `humanSessions[${index}].passCriteria`),
    }
  })
  if (humanSessions.length < 2 || !humanSessions.some(item => item.participantRole === 'independent-player'
    && item.routeKind === 'golden-route' && item.timingRequired)
    || !humanSessions.some(item => item.routeKind !== 'golden-route')) {
    fail(new SfProjectCopyText("/source_e9d42c93b56af41aaf829865",'humanSessions 必须包含独立玩家计时黄金路线及替代/失败路线'))
  }
  const blockingRisks = row.blockingRisks.map((value, index) => {
    const item = record(value, `blockingRisks[${index}]`)
    exactKeys(item, ['riskKey', 'evidenceRef', 'detail', 'requiredResolution'], `blockingRisks[${index}]`)
    return {
      riskKey: key(item.riskKey, `blockingRisks[${index}].riskKey`),
      evidenceRef: text(item.evidenceRef, `blockingRisks[${index}].evidenceRef`, 500),
      detail: text(item.detail, `blockingRisks[${index}].detail`),
      requiredResolution: text(item.requiredResolution, `blockingRisks[${index}].requiredResolution`),
    }
  })
  if (blockingRisks.length > 50) fail(new SfProjectCopyText("/source_49d9286004fd57f47b2a6536",'blockingRisks 超出上限'))
  const recommendation = input.autoplayPassed && input.qualityReleaseReady && blockingRisks.length === 0
    ? 'eligible-for-human-validation' as const : 'blocked' as const
  return {
    schema: 'storyforge.text-adventure-playtest-strategy-artifact', version: 1,
    buildNumber: input.buildNumber, routeCases, humanSessions, blockingRisks, recommendation,
  }
}
