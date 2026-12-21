import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldDirectorDecksV1,
  TextOpenWorldQuestDesignDocumentsV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldSceneScriptsV1,
} from '../types'

type KnowledgeProductionModeV1 = 'legacy' | 'governed-v18'

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_2b4d86474d25814af8d34761", `[text-open-world-knowledge-production] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function same(left: unknown, right: unknown): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)
}

function sameKeys(left: string[], right: string[]): boolean {
  return same([...left].sort(), [...right].sort())
}

function unique(values: string[], label: string | SfProjectCopyFragment): void {
  if (new Set(values).size !== values.length) fail(((sfDetailP0)=>new SfProjectCopyText("/source_746e2ed82c498528e336d3bb",`${sfDetailP0}存在重复稳定键`,{p0:sfDetailP0}))(sfCopyParameter(label)))
}

function contiguousOrders(values: Array<{ order: number }>, label: string | SfProjectCopyFragment): void {
  if (values.some((value, index) => value.order !== index + 1)) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_1c4c245ed26535766ca37088",`${sfDetailP02}必须按连续order排序`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

function validateUniqueEffectExecutionOwner(input: {
  quests: TextOpenWorldQuestDesignDocumentsV1
  director: TextOpenWorldDirectorDecksV1
  ownerKind: 'reward-contract' | 'action'
  ownerKey: string
  effectKey: string
  label: string | SfProjectCopyFragment
}): void {
  const references: Array<{ kind: 'action-cost' | 'action-success' | 'action-failure' | 'reward-contract' | 'director-event'; ownerKey: string }> = []
  for (const action of input.quests.actions) {
    ;(action.costEffectKeys ?? []).forEach(effectKey => {
      if (effectKey === input.effectKey) references.push({ kind: 'action-cost', ownerKey: action.key })
    })
    ;(action.successEffectKeys ?? []).forEach(effectKey => {
      if (effectKey === input.effectKey) references.push({ kind: 'action-success', ownerKey: action.key })
    })
    ;(action.failureEffectKeys ?? []).forEach(effectKey => {
      if (effectKey === input.effectKey) references.push({ kind: 'action-failure', ownerKey: action.key })
    })
  }
  for (const reward of input.quests.catalogBindings.rewards) {
    reward.effectKeys.forEach(effectKey => {
      if (effectKey === input.effectKey) {
        references.push({ kind: 'reward-contract', ownerKey: reward.rewardContractKey })
      }
    })
  }
  for (const event of input.director.randomEvents) {
    event.effectKeys.forEach(effectKey => {
      if (effectKey === input.effectKey) references.push({ kind: 'director-event', ownerKey: event.key })
    })
  }
  const expected = input.ownerKind === 'action'
    ? { kind: 'action-success' as const, ownerKey: input.ownerKey }
    : { kind: 'reward-contract' as const, ownerKey: input.ownerKey }
  if (references.length !== 1
    || references[0]!.kind !== expected.kind
    || references[0]!.ownerKey !== expected.ownerKey) {
    fail(((sfDetailP03,sfDetailP1)=>new SfProjectCopyText("/source_c285f060ca035fa5319f3523",`${sfDetailP03}没有唯一执行归属:${sfDetailP1}`,{p0:sfDetailP03,p1:sfDetailP1}))(sfCopyParameter(input.label),sfCopyParameter(input.effectKey)))
  }
}

function validateConfirmationBinding(input: {
  quests: TextOpenWorldQuestDesignDocumentsV1
  director: TextOpenWorldDirectorDecksV1
  knowledgeKey: string
  binding: NonNullable<TextOpenWorldQuestDesignDocumentsV1['knowledgeBindings']>[number]['confirmationBindings'][number]
}): void {
  const { quests, director, knowledgeKey, binding } = input
  const sourceAction = quests.actions.find(action => action.key === binding.sourceActionKey)
    ?? fail(((sfDetailP04)=>new SfProjectCopyText("/source_c3894217c7b91abe3950e883",`Knowledge确认引用未知Action:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(binding.sourceActionKey)))
  const reveal = quests.effects.find(effect => effect.key === binding.revealEffectKey)
  if (!same(reveal, {
    key: binding.revealEffectKey,
    operation: 'reveal-knowledge',
    payload: { knowledgeKey, visibility: 'known' },
  })) fail(((sfDetailP05)=>new SfProjectCopyText("/source_6e6fe8cf24181f4bbeef275c",`Knowledge确认Effect无效:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(binding.revealEffectKey)))
  validateUniqueEffectExecutionOwner({
    quests,
    director,
    ownerKind: binding.effectOwnerKind,
    ownerKey: binding.effectOwnerKey,
    effectKey: binding.revealEffectKey,
    label: new SfProjectCopyText('/source_d8394b690ddf61e4bb8e1893', 'Knowledge确认Effect'),
  })
  if (binding.sourceKind === 'quest-reward-claim') {
    const quest = quests.quests.find(item => item.key === binding.sourceKey)
      ?? fail(((sfDetailP06)=>new SfProjectCopyText("/source_416cbe0f44875ecf33642fe5",`Knowledge确认引用未知Quest:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(binding.sourceKey)))
    if (binding.effectOwnerKind !== 'reward-contract'
      || binding.effectOwnerKey !== quest.rewardContractKey
      || binding.sourceActionKey !== quest.claimActionKey
      || !quest.rewardEffectKeys.includes(binding.revealEffectKey)
      || sourceAction.category !== 'claim-reward') {
      fail(((sfDetailP07)=>new SfProjectCopyText("/source_77fb74409a719d80d9967ea6",`Knowledge任务确认没有绑定RewardContract:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(knowledgeKey)))
    }
  } else if (binding.effectOwnerKind !== 'action'
    || binding.effectOwnerKey !== binding.sourceActionKey
    || !quests.endingBindings.routes.some(route => (
      route.endingKey === binding.sourceKey && route.actionKey === binding.sourceActionKey
    ))) {
    fail(((sfDetailP08)=>new SfProjectCopyText("/source_c3545ec5d313b9aa0e1016f6",`Knowledge结局确认没有绑定Ending Action:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(knowledgeKey)))
  }
}

function validateAchievementBinding(input: {
  quests: TextOpenWorldQuestDesignDocumentsV1
  director: TextOpenWorldDirectorDecksV1
  binding: NonNullable<TextOpenWorldQuestDesignDocumentsV1['achievementBindings']>[number]
}): void {
  const { quests, director, binding } = input
  const earn = quests.effects.find(item => item.key === binding.earnEffectKey)
  if (binding.achievementKey !== `achievement.${binding.sourceKey}`
    || binding.earnEffectKey !== `effect.achievement.${binding.sourceKey}.earn`
    || !same(earn, {
    key: binding.earnEffectKey,
    operation: 'earn-achievement',
    payload: { achievementKey: binding.achievementKey },
  })) fail(((sfDetailP09)=>new SfProjectCopyText("/source_487e922417ad3f89e79dd098",`成就Earn Effect无效:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(binding.achievementKey)))

  const sourceAction = quests.actions.find(action => action.key === binding.sourceActionKey)
    ?? fail(((sfDetailP010)=>new SfProjectCopyText("/source_faa6cbbcf355e9ffe10a8945",`成就引用未知Action:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(binding.sourceActionKey)))
  validateUniqueEffectExecutionOwner({
    quests,
    director,
    ownerKind: binding.effectOwnerKind,
    ownerKey: binding.effectOwnerKey,
    effectKey: binding.earnEffectKey,
    label: new SfProjectCopyText('/source_12955849cdc4fa844edbd9d9', '成就Earn Effect'),
  })
  if (binding.sourceKind === 'quest-reward-claim') {
    const quest = quests.quests.find(item => item.key === binding.sourceKey)
      ?? fail(((sfDetailP011)=>new SfProjectCopyText("/source_ff134707f5be03f64bfe65e7",`成就引用未知Quest:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(binding.sourceKey)))
    if (binding.effectOwnerKind !== 'reward-contract'
      || binding.effectOwnerKey !== quest.rewardContractKey
      || binding.sourceActionKey !== quest.claimActionKey
      || !quest.rewardEffectKeys.includes(binding.earnEffectKey)
      || sourceAction.category !== 'claim-reward') fail(((sfDetailP012)=>new SfProjectCopyText("/source_d5d59b53a07d473410482867",`任务成就没有绑定RewardContract:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(binding.achievementKey)))
  } else if (binding.effectOwnerKind !== 'action'
    || binding.effectOwnerKey !== binding.sourceActionKey
    || !quests.endingBindings.routes.some(route => (
      route.endingKey === binding.sourceKey && route.actionKey === binding.sourceActionKey
    ))) fail(((sfDetailP013)=>new SfProjectCopyText("/source_ec490d879d2199fcf15bce58",`结局成就没有绑定Ending Action:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(binding.achievementKey)))
}

/**
 * Verifies the P8F → Director → P9 executable Knowledge graph. It intentionally
 * accepts historical artifacts as one all-legacy set, while rejecting mixed
 * fresh/legacy graphs that could silently reintroduce SourceLedger disclosure.
 */
export function validateTextOpenWorldKnowledgeProductionClosureV1(input: {
  quests: TextOpenWorldQuestDesignDocumentsV1
  director: TextOpenWorldDirectorDecksV1
  scenes?: TextOpenWorldSceneScriptsV1
  /** Available during fresh assembly; proves stage gates against their source skeleton. */
  questSkeletons?: TextOpenWorldQuestSkeletonsV1
}): KnowledgeProductionModeV1 {
  const { quests, director, scenes, questSkeletons } = input
  const governed = quests.governance.knowledgeProgressReady === true
  if (!governed) {
    if (quests.knowledgeBindings !== undefined || quests.achievementBindings !== undefined
      || quests.governance.allRumorsHaveUniquePropagationPath !== undefined
      || quests.governance.allKnowledgeHasConfirmationPath !== undefined
      || quests.governance.allAchievementsOneTimeReachable !== undefined
      || director.governance.knowledgeProgressReady !== undefined
      || director.governance.allRumorsHaveUniquePropagationPath !== undefined
      || scenes?.governance.disclosureSafeModelContextV3 !== undefined
      || scenes?.knowledgePresentations !== undefined || scenes?.achievementPresentations !== undefined) {
      fail(new SfProjectCopyText("/source_c6ffd40d8a108cc7feeeb484",'Knowledge生产图混用了legacy与governed字段'))
    }
    return 'legacy'
  }

  if (quests.governance.allRumorsHaveUniquePropagationPath !== true
    || quests.governance.allKnowledgeHasConfirmationPath !== true
    || quests.governance.allAchievementsOneTimeReachable !== true
    || director.governance.knowledgeProgressReady !== true
    || director.governance.allRumorsHaveUniquePropagationPath !== true) {
    fail(new SfProjectCopyText("/source_042a6097db0fb2cd7f95254c",'Knowledge生产治理声明不完整'))
  }
  const knowledge = quests.knowledgeBindings ?? fail(new SfProjectCopyText("/source_8a5ff3db732f139bcaa88523",'P8F缺少Knowledge绑定'))
  const achievements = quests.achievementBindings ?? fail(new SfProjectCopyText("/source_6ee93d09bc3d8fb3fccbd9ea",'P8F缺少成就绑定'))
  if (!knowledge.length) fail(new SfProjectCopyText("/source_11385c758887817d9747c0d3",'受治理Knowledge不能为空'))
  if (achievements.length < 3 || achievements.length > 6) fail(new SfProjectCopyText("/source_9cb6d7d6814e67809bd5abfc",'首版成就必须有3到6项'))
  contiguousOrders(knowledge, new SfProjectCopyText("/source_34c7ca3b27572309fc6279a4",'Knowledge绑定'))
  contiguousOrders(achievements, new SfProjectCopyText("/source_f573420e50d40793d897eb10",'成就绑定'))
  unique(knowledge.map(item => item.sourceRumorKey), new SfProjectCopyText("/source_38c4b50b3c5d0ff6c6a70c6a",'P7传闻'))
  unique(knowledge.map(item => item.knowledgeKey), new SfProjectCopyText("/source_dcb3e1c00e79236dc91f5fd8",'Knowledge'))
  unique(knowledge.map(item => item.rumorKey), new SfProjectCopyText("/source_63246fe8722dc40efbd4e761",'Rumor'))
  unique(knowledge.map(item => item.propagationEventKey), new SfProjectCopyText("/source_3448a308a669d4f770b685af",'Knowledge传播事件'))
  unique(achievements.map(item => item.achievementKey), new SfProjectCopyText("/source_100ce3f2ec074c8328e9b438",'成就'))
  unique(achievements.map(item => `${item.sourceKind}:${item.sourceKey}`), new SfProjectCopyText("/source_b72e4b45ee7e6e1838332f7a",'成就来源'))
  const revealEffectKeys = knowledge.flatMap(item => item.confirmationBindings.map(binding => binding.revealEffectKey))
  const earnEffectKeys = achievements.map(item => item.earnEffectKey)
  unique(revealEffectKeys, new SfProjectCopyText("/source_d8394b690ddf61e4bb8e1893",'Knowledge确认Effect'))
  unique(earnEffectKeys, new SfProjectCopyText("/source_12955849cdc4fa844edbd9d9",'成就Earn Effect'))
  const definedRevealEffectKeys = quests.effects
    .filter(effect => effect.operation === 'reveal-knowledge')
    .map(effect => effect.key)
  const definedEarnEffectKeys = quests.effects
    .filter(effect => effect.operation === 'earn-achievement')
    .map(effect => effect.key)
  if (!sameKeys(definedRevealEffectKeys, revealEffectKeys)
    || !sameKeys(definedEarnEffectKeys, earnEffectKeys)) {
    fail(new SfProjectCopyText("/source_dac96c83dce710c00b102c9b",'Knowledge确认或成就Effect定义与受治理绑定不闭合'))
  }
  if (!sameKeys(quests.coverage.requiredRumorSeedKeys ?? [], knowledge.map(item => item.sourceRumorKey))
    || !sameKeys(quests.coverage.boundRumorSeedKeys ?? [], knowledge.map(item => item.sourceRumorKey))
    || !sameKeys(quests.coverage.requiredKnowledgeKeys ?? [], knowledge.map(item => item.knowledgeKey))
    || !sameKeys(quests.coverage.confirmableKnowledgeKeys ?? [], knowledge.map(item => item.knowledgeKey))
    || !sameKeys(quests.coverage.requiredAchievementKeys ?? [], achievements.map(item => item.achievementKey))
    || !sameKeys(quests.coverage.earnableAchievementKeys ?? [], achievements.map(item => item.achievementKey))) {
    fail(new SfProjectCopyText("/source_c57027b0d7719ec30caa91e7",'P8F Knowledge/成就coverage不闭合'))
  }
  if (!sameKeys(director.coverage.requiredRumorSeedKeys ?? [], knowledge.map(item => item.sourceRumorKey))
    || !sameKeys(director.coverage.boundRumorSeedKeys ?? [], knowledge.map(item => item.sourceRumorKey))) {
    fail(new SfProjectCopyText("/source_0f1108d45573e78a1be8aa7e",'Director传闻coverage不闭合'))
  }

  const conditionKeys = new Set(quests.conditions.map(item => item.key))
  const restAction = quests.actions.find(action => action.key === 'action.rest.standard')
  if (!restAction || restAction.category !== 'rest' || restAction.actorScope !== 'player'
    || restAction.targetScope !== 'none' || restAction.locationKeys.length
    || restAction.requirementConditionKeys.length || restAction.repeatPolicy !== 'repeatable') {
    fail(new SfProjectCopyText("/source_8b99326927f3ec01885f8089",'Knowledge传播缺少可在任意地点执行的编译器休息Action'))
  }
  for (const binding of knowledge) {
    const knowledgeSuffix = binding.knowledgeKey.startsWith('knowledge.')
      ? binding.knowledgeKey.slice('knowledge.'.length) : ''
    if (!binding.truthSummary.trim() || !binding.rumorText.trim() || !binding.sourceClaimKeys.length
      || !knowledgeSuffix || binding.rumorKey !== `rumor.${knowledgeSuffix}`
      || binding.propagationEventKey !== `event.director.rumor.${knowledgeSuffix}`
      || binding.propagationConditionKeys[0] !== `condition.knowledge.${knowledgeSuffix}.unread`
      || binding.confirmationBindings.length < 1 || binding.confirmationBindings.length > 3) {
      fail(((sfDetailP014)=>new SfProjectCopyText("/source_22616fd7c4fd330ea8ef446e",`Knowledge语义或确认路径无效:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(binding.knowledgeKey)))
    }
    contiguousOrders(binding.confirmationBindings, ((sfDetailP015)=>new SfProjectCopyText("/source_6a0f0a8eddc4877e486419e7",`Knowledge确认:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(binding.knowledgeKey)))
    unique(binding.confirmationBindings.map(item => item.revealEffectKey), ((sfDetailP016)=>new SfProjectCopyText("/source_48f3e71752a235c64969000e",`Knowledge确认Effect:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(binding.knowledgeKey)))
    const event = director.randomEvents.find(item => item.key === binding.propagationEventKey)
      ?? fail(((sfDetailP017)=>new SfProjectCopyText("/source_c8d939080b56a54405689808",`Knowledge缺少传播事件:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(binding.knowledgeKey)))
    if (event.sourceSeedKey !== binding.sourceRumorKey || event.rumorKey !== binding.rumorKey
      || event.kind !== 'clue' || !same(event.regionKeys, [binding.regionKey])
      || !same(event.locationKeys, [binding.propagationLocationKey])
      || !same(event.conditionKeys, binding.propagationConditionKeys)
      || event.actionKeys.length || event.effectKeys.length || event.upgradeTemplateKey !== null) {
      fail(((sfDetailP018)=>new SfProjectCopyText("/source_8974a9b16a5944c43cb2aece",`Knowledge传播事件不精确:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(binding.knowledgeKey)))
    }
    const propagationDecks = director.decks.filter(deck => (
      deck.randomEventKeys.includes(binding.propagationEventKey)
    ))
    if (propagationDecks.length !== 1
      || propagationDecks[0]!.regionKey !== binding.regionKey) {
      fail(((sfDetailP019)=>new SfProjectCopyText("/source_695352aaddd6c9ae9b97ee4e",`Knowledge传播事件没有唯一进入对应地区牌组:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(binding.knowledgeKey)))
    }
    if (!propagationDecks[0]!.triggerKinds.includes('rest')) {
      fail(((sfDetailP020)=>new SfProjectCopyText("/source_f2b122eec4c610b0fde99e30",`Knowledge传播地区牌组没有编译器保证可达的rest触发:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(binding.knowledgeKey)))
    }
    if (binding.propagationConditionKeys.some(key => !conditionKeys.has(key))) {
      fail(((sfDetailP021)=>new SfProjectCopyText("/source_cbe55ea9aa14dd4ffeec7f5b",`Knowledge传播引用未知Condition:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(binding.knowledgeKey)))
    }
    unique(binding.propagationConditionKeys, ((sfDetailP022)=>new SfProjectCopyText("/source_eece883e31992ade23e15a9c",`Knowledge传播Condition:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(binding.knowledgeKey)))
    const unread = quests.conditions.find(condition => same(condition.expression, {
      op: 'all',
      conditions: [
        { op: 'knowledge-rumor-read', rumorKey: binding.rumorKey, read: false },
        { op: 'not', condition: { op: 'knowledge-visibility', knowledgeKey: binding.knowledgeKey, minimum: 'known' } },
      ],
    }))
    if (!unread || binding.propagationConditionKeys[0] !== unread.key) {
      fail(((sfDetailP023)=>new SfProjectCopyText("/source_b18fb06c68f00c5f7784425e",`Knowledge传播缺少未读门槛:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(binding.knowledgeKey)))
    }
    const gateConditions = binding.propagationConditionKeys.filter(key => key !== unread.key)
    if (binding.minimumRevealGate.kind === 'regional-public') {
      if (binding.minimumRevealGate.stageKey !== null || gateConditions.length) {
        fail(((sfDetailP024)=>new SfProjectCopyText("/source_2a9e3bc382f7294fce51affa",`Knowledge最早揭示门槛没有保真:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(binding.knowledgeKey)))
      }
    } else {
      const stageKey = binding.minimumRevealGate.stageKey
      const gate = quests.conditions.find(item => item.key === gateConditions[0])
      if (stageKey === null || gateConditions.length !== 1
        || gateConditions[0] !== `condition.knowledge.${knowledgeSuffix}.gate`
        || !gate || gate.expression.op !== 'quest-status') {
        fail(((sfDetailP025)=>new SfProjectCopyText("/source_2a9e3bc382f7294fce51affa",`Knowledge最早揭示门槛没有保真:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(binding.knowledgeKey)))
      }
      const gateExpression = gate.expression
      if (!same(gateExpression.statuses, ['completed'])) {
        fail(((sfDetailP026)=>new SfProjectCopyText("/source_2a9e3bc382f7294fce51affa",`Knowledge最早揭示门槛没有保真:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(binding.knowledgeKey)))
      }
      const gateQuest = quests.quests.find(item => item.key === gateExpression.questKey)
      const expectedQuestType = binding.minimumRevealGate.kind === 'mainline-stage-complete'
        ? 'mainline' : 'significant'
      if (gateQuest?.type !== expectedQuestType) {
        fail(((sfDetailP027)=>new SfProjectCopyText("/source_fac5f3f39963ee993565972e",`Knowledge阶段门槛引用了错误任务类型:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(binding.knowledgeKey)))
      }
      if (questSkeletons) {
        const expectedSourceKind = binding.minimumRevealGate.kind === 'mainline-stage-complete'
          ? 'mainline-stage' : 'significant-stage'
        const matchingSkeletons = questSkeletons.quests.filter(item => (
          item.source.kind === expectedSourceKind && item.source.sourceKey === stageKey
        ))
        if (matchingSkeletons.length !== 1 || matchingSkeletons[0]!.key !== gateQuest.key) {
          fail(((sfDetailP028)=>new SfProjectCopyText("/source_56e1cccfbcc96a715da4021f",`Knowledge阶段门槛没有绑定唯一来源任务:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(binding.knowledgeKey)))
        }
      }
    }
    binding.confirmationBindings.forEach(confirmation => validateConfirmationBinding({
      quests,
      director,
      knowledgeKey: binding.knowledgeKey,
      binding: confirmation,
    }))
    if (binding.minimumRevealGate.kind === 'significant-stage-complete'
      && binding.confirmationBindings.some(confirmation => confirmation.sourceKind === 'ending-action')) {
      fail(((sfDetailP029)=>new SfProjectCopyText("/source_33e6077532c70527b9d043b6",`重要支线阶段Knowledge不能由全局结局提前确认:${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(binding.knowledgeKey)))
    }
    if (questSkeletons && binding.minimumRevealGate.kind !== 'regional-public') {
      const expectedSourceKind = binding.minimumRevealGate.kind === 'mainline-stage-complete'
        ? 'mainline-stage' : 'significant-stage'
      const gateSkeleton = questSkeletons.quests.find(item => (
        item.source.kind === expectedSourceKind
        && item.source.sourceKey === binding.minimumRevealGate.stageKey
      )) ?? fail(((sfDetailP030)=>new SfProjectCopyText("/source_d44794be8d8d8da233f61d19",`Knowledge阶段门槛缺少来源骨架:${sfDetailP030}`,{p0:sfDetailP030}))(sfCopyParameter(binding.knowledgeKey)))
      for (const confirmation of binding.confirmationBindings) {
        if (confirmation.sourceKind === 'ending-action') {
          // Mainline endings are downstream of every mainline gate. Significant
          // gates were rejected above because ending completion says nothing
          // about that independent thread.
          continue
        }
        const confirmationSkeleton = questSkeletons.quests.find(item => item.key === confirmation.sourceKey)
          ?? fail(((sfDetailP031)=>new SfProjectCopyText("/source_ea7ac9e49f7edba901fc6e92",`Knowledge确认缺少来源任务骨架:${sfDetailP031}`,{p0:sfDetailP031}))(sfCopyParameter(binding.knowledgeKey)))
        if (confirmationSkeleton.source.kind !== expectedSourceKind
          || confirmationSkeleton.source.sourceOrder < gateSkeleton.source.sourceOrder
          || (expectedSourceKind === 'significant-stage'
            && confirmationSkeleton.storylineKey !== gateSkeleton.storylineKey)) {
          fail(((sfDetailP032)=>new SfProjectCopyText("/source_97352dd136d3503f23b796f0",`Knowledge确认早于或脱离阶段门槛:${sfDetailP032}`,{p0:sfDetailP032}))(sfCopyParameter(binding.knowledgeKey)))
        }
      }
    }
  }
  const governedDirectorEvents = director.randomEvents.filter(event => event.rumorKey != null)
  if (!sameKeys(governedDirectorEvents.map(event => event.key), knowledge.map(item => item.propagationEventKey))) {
    fail(new SfProjectCopyText("/source_52638665e051b965f4dd67cc",'Director包含额外或缺失的传闻事件'))
  }

  achievements.forEach(binding => validateAchievementBinding({ quests, director, binding }))
  const rewardContractOwnerByKey = new Map<string, string>()
  const claimActionOwnerByKey = new Map<string, string>()
  for (const quest of quests.quests) {
    if (quest.rewardContractKey) {
      const priorRewardOwner = rewardContractOwnerByKey.get(quest.rewardContractKey)
      if (priorRewardOwner) {
        fail(((sfDetailP033,sfDetailP12,sfDetailP2)=>new SfProjectCopyText("/source_35fbaca1c808abce41e4984e",`Quest RewardContract不能跨任务共享:${sfDetailP033}:${sfDetailP12}:${sfDetailP2}`,{p0:sfDetailP033,p1:sfDetailP12,p2:sfDetailP2}))(sfCopyParameter(quest.rewardContractKey),sfCopyParameter(priorRewardOwner),sfCopyParameter(quest.key)))
      }
      rewardContractOwnerByKey.set(quest.rewardContractKey, quest.key)
    }
    if (quest.claimActionKey) {
      const priorActionOwner = claimActionOwnerByKey.get(quest.claimActionKey)
      if (priorActionOwner) {
        fail(((sfDetailP034,sfDetailP13,sfDetailP22)=>new SfProjectCopyText("/source_5f9da5a664c7a5d31c48fd68",`Quest奖励领取Action不能跨任务共享:${sfDetailP034}:${sfDetailP13}:${sfDetailP22}`,{p0:sfDetailP034,p1:sfDetailP13,p2:sfDetailP22}))(sfCopyParameter(quest.claimActionKey),sfCopyParameter(priorActionOwner),sfCopyParameter(quest.key)))
      }
      claimActionOwnerByKey.set(quest.claimActionKey, quest.key)
    }
    const reward = quests.catalogBindings.rewards
      .find(item => item.rewardContractKey === quest.rewardContractKey)
      ?? fail(((sfDetailP035)=>new SfProjectCopyText("/source_7c102441130db51db3ac53d3",`Quest缺少RewardContract:${sfDetailP035}`,{p0:sfDetailP035}))(sfCopyParameter(quest.key)))
    if (!sameKeys(quest.rewardEffectKeys, reward.effectKeys)) {
      fail(((sfDetailP036)=>new SfProjectCopyText("/source_64f5fc05ce23f2047291562c",`Quest奖励Effect镜像与RewardContract不一致:${sfDetailP036}`,{p0:sfDetailP036}))(sfCopyParameter(quest.key)))
    }
  }
  if (!achievements.some(item => item.sourceKind === 'quest-reward-claim')
    || !achievements.some(item => item.sourceKind === 'ending-action')) {
    fail(new SfProjectCopyText("/source_fcc1a1f5c3ca80a9960d0946",'成就必须同时覆盖受保护任务与结局'))
  }

  if (scenes) {
    if (scenes.governance.disclosureSafeModelContextV3 !== true
      || scenes.governance.knowledgePresentationsComplete !== true
      || scenes.governance.achievementPresentationsComplete !== true
      || scenes.governance.rumorFactsCopiedFromQuestDesign !== true
      || scenes.governance.sceneKnowledgeRefsAreRuntimeKnowledgeKeys !== true) {
      fail(new SfProjectCopyText("/source_6d71ec85daf7dd5de251aac1",'P9 Knowledge表现治理声明不完整'))
    }
    const knowledgePresentations = scenes.knowledgePresentations ?? fail(new SfProjectCopyText("/source_7ebb57cf384f356c7b8d20f3",'P9缺少Knowledge表现'))
    const achievementPresentations = scenes.achievementPresentations ?? fail(new SfProjectCopyText("/source_e8d12683ba80a67f121168a6",'P9缺少成就表现'))
    contiguousOrders(knowledgePresentations, new SfProjectCopyText("/source_7131d4557106b068e2f57da9",'Knowledge表现'))
    contiguousOrders(achievementPresentations, new SfProjectCopyText("/source_b127039e1b39c95133d7234d",'成就表现'))
    unique(knowledgePresentations.map(item => item.knowledgeKey), new SfProjectCopyText("/source_7131d4557106b068e2f57da9",'Knowledge表现'))
    unique(achievementPresentations.map(item => item.achievementKey), new SfProjectCopyText("/source_b127039e1b39c95133d7234d",'成就表现'))
    if (!sameKeys(scenes.coverage.requiredKnowledgeKeys ?? [], knowledge.map(item => item.knowledgeKey))
      || !sameKeys(scenes.coverage.presentedKnowledgeKeys ?? [], knowledgePresentations.map(item => item.knowledgeKey))
      || !sameKeys(scenes.coverage.requiredAchievementKeys ?? [], achievements.map(item => item.achievementKey))
      || !sameKeys(scenes.coverage.presentedAchievementKeys ?? [], achievementPresentations.map(item => item.achievementKey))) {
      fail(new SfProjectCopyText("/source_3c73629ae5bfb7f56e93a06c",'P9 Knowledge/成就表现coverage不闭合'))
    }
    knowledgePresentations.forEach((presentation, index) => {
      const binding = knowledge[index]
      if (!binding || presentation.order !== binding.order
        || presentation.knowledgeKey !== binding.knowledgeKey
        || presentation.key !== `presentation.${binding.knowledgeKey}`
        || !presentation.title.trim() || presentation.summary !== binding.truthSummary) {
        fail(((sfDetailP037)=>new SfProjectCopyText("/source_714add7a48a3eda9bd75adca",`Knowledge表现没有一对一绑定:${sfDetailP037}`,{p0:sfDetailP037}))(sfCopyParameter(presentation.knowledgeKey)))
      }
    })
    achievementPresentations.forEach((presentation, index) => {
      const binding = achievements[index]
      if (!binding || presentation.order !== binding.order
        || presentation.achievementKey !== binding.achievementKey
        || presentation.key !== `presentation.${binding.achievementKey}`
        || !presentation.title.trim() || !presentation.description.trim()) {
        fail(((sfDetailP038)=>new SfProjectCopyText("/source_7f0e9d072e6fbe9fdc45ae1b",`成就表现没有一对一绑定:${sfDetailP038}`,{p0:sfDetailP038}))(sfCopyParameter(presentation.achievementKey)))
      }
    })
    const knowledgeKeys = new Set(knowledge.map(item => item.knowledgeKey))
    if (scenes.scenes.some(scene => scene.allowedKnowledgeClaimKeys.some(key => !knowledgeKeys.has(key)))) {
      fail(new SfProjectCopyText("/source_4b002f1596f673525c3d9a5d",'受治理Scene仍引用SourceLedger claim而非Runtime Knowledge'))
    }
    for (const binding of knowledge) {
      const presentation = scenes.randomEventPresentations
        .find(item => item.randomEventKey === binding.propagationEventKey)
        ?? fail(((sfDetailP039)=>new SfProjectCopyText("/source_96cfb26034370b0109941c16",`P9缺少传闻事件表现:${sfDetailP039}`,{p0:sfDetailP039}))(sfCopyParameter(binding.propagationEventKey)))
      if (presentation.rumorKey !== binding.rumorKey
        || presentation.rumorText !== binding.rumorText
        || presentation.reliability !== binding.reliability
        || !same(presentation.sourceClaimKeys, binding.sourceClaimKeys)) {
        fail(((sfDetailP040)=>new SfProjectCopyText("/source_af5ca43ba62132a7bcf76100",`P9改写了P8F传闻事实:${sfDetailP040}`,{p0:sfDetailP040}))(sfCopyParameter(binding.rumorKey)))
      }
    }
  }
  return 'governed-v18'
}
