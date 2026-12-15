import { ProjectCopyText, joinProjectCopyMessages, projectCopyParts, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import { tableRow, tableValue, tableColon, tableComma, tableSpace } from '../../i18n/ttrpg-table-view'
import { ttrpgOpenDiscoveryEvidenceV1 } from './open-knowledge-discovery'
import { currentTtrpgOpenPrivateChoiceV1 } from './open-private-choice'
/** Human-only display of a frozen plan. Never exposes the frozen plan itself. */
import type { ProductRuntimeState, TtrpgEffectPrimitiveV2 } from '../types'
import type { TtrpgRuntimeContentV2 } from './content-version'
import type { TtrpgOpenOperationV1 } from './open-operation'
import type { TtrpgOpenEffectPlanTemplateV1, TtrpgOpenEffectPrimitiveV1 } from './open-contract'
import { ttrpgOpenDiscoveryEffectTemplatesV1 } from './open-discovery-effect-templates'
import { nextTtrpgOpenOperationStepV1 } from './open-operation'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'

const degrees: Record<string, ProjectCopyText> = {
  automatic: new ProjectCopyText('/source_532bdbc4da4332f3ff30c316', '免掷骰'),
  'critical-success': new ProjectCopyText('/source_e77baa59efdd48548a77a018', '大成功'),
  'extreme-success': new ProjectCopyText('/source_a64be1a090d67b5365fbe8b9', '极难成功'),
  'hard-success': new ProjectCopyText('/source_3839f4e647558410772bfde9', '困难成功'),
  success: new ProjectCopyText('/source_053461ce86d265729d98285c', '成功'),
  'partial-success': new ProjectCopyText('/source_553dc98d899f39dd3c1c6153', '部分成功'),
  failure: new ProjectCopyText('/source_772d834db49ccda1adb7a8b4', '失败'),
  'critical-failure': new ProjectCopyText('/source_9b3bc71c7bc4ce89d7d36d09', '大失败'),
}
const operations: Record<string, ProjectCopyText> = {
  'resource.gain': new ProjectCopyText('/source_bce53fe72c92f970ff8589d3', '增加'),
  'resource.spend': new ProjectCopyText('/source_10a8a392177db84f56bd1660', '消耗'),
  'resource.set': new ProjectCopyText('/source_7470cc4526d37cd06323f65b', '设为'),
  damage: new ProjectCopyText('/source_30e1196888bd941f65fb60f7', '伤害'),
  healing: new ProjectCopyText('/source_c81995fafdc22cd7c3160066', '治疗'),
  stress: new ProjectCopyText('/source_3dff889fe9697ae8ebfbf9da', '压力变化'),
  currency: new ProjectCopyText('/source_f0f9d84c3ff21c014cdef383', '货币变化'),
  'condition.apply': new ProjectCopyText('/source_e0947d6d80d3c451ca67fdfe', '添加状态'),
  'condition.remove': new ProjectCopyText('/source_d841e863db571c8c10c6501d', '移除状态'),
  'item.grant': new ProjectCopyText('/source_67f449f00d9c6ea6f4db2839', '获得物品'),
  'item.remove': new ProjectCopyText('/source_a564cca8dfaffee4f1152423', '移除物品'),
  'item.transfer': new ProjectCopyText('/source_64adc8f511d5b9f8a0a5a9ba', '转交物品'),
  'item.use': new ProjectCopyText('/source_708bfb0d0883edff0b08af3e', '使用物品'),
  'item.damage': new ProjectCopyText('/source_5c35906bf77f42a2d1fd74dc', '损坏物品'),
  'item.repair': new ProjectCopyText('/source_34d7abf1c4485e5973f925fe', '修复物品'),
  'item.equip': new ProjectCopyText('/source_5a11a3386d025f09752b29f5', '装备物品'),
  'ability.unlock': new ProjectCopyText('/source_e01be2fa44e5d799c135ca65', '解锁能力'),
  'ability.disable': new ProjectCopyText('/source_055519fcb3f384ff94822262', '禁用能力'),
  'usage.consume': new ProjectCopyText('/source_ce1ea0bf49c49c83cc25d750', '消耗次数'),
  'usage.restore': new ProjectCopyText('/source_7b9c56d6cf2bfa421914116f', '恢复次数'),
  'usage.reset': new ProjectCopyText('/source_60208dadb816a73b2e9f1b7b', '重置次数'),
  'cooldown.start': new ProjectCopyText('/source_f0339719e4feae8ca9f88f71', '开始冷却'),
  'cooldown.clear': new ProjectCopyText('/source_39f2eccb717740d82e3a5eb8', '清除冷却'),
}
const pendingReview = new ProjectCopyText('/source_28d1faa6dc5747b2bb46c847', '有待主持人审查的后果')
const reviewRequired = new ProjectCopyText('/source_11a7e9957fd5b173e75025e6', '有未公开或尚不能完整展示的后果，请由主持人先完成审查。')

export function describeTtrpgOpenHumanEffectV1(input: {
  state: ProductRuntimeState; rules: Pick<TtrpgOpenOperationV1['plan']['rulePack'], 'resources' | 'conditions' | 'actions' | 'items'>; actorKey: string;
  effect: TtrpgOpenEffectPrimitiveV1 | TtrpgEffectPrimitiveV2; bindings: Record<string, string | null>; name: (ref: string | null) => string | null; host?: boolean
}) {
  const { state, rules, actorKey, effect, bindings, name, host = false } = input
  let reviewable = true
  const hidden = () => { reviewable = false;return pendingReview }
  const resource = (key: string) => rules.resources.find(r => r.key === key)?.name ?? null
  const condition = (key: string) => rules.conditions.find(c => c.key === key)?.name ?? null
  const describe = () => {
    const ref = effect.targetRef.startsWith('parameter:') ? bindings[effect.targetRef.slice(10)] : effect.targetRef
    if (ref === null) return new ProjectCopyText('/source_0a00060e8f82eea532869763', '此可选参数未绑定，不产生后果')
    const target = ref ? name(ref) : null
    if (!target) return hidden()
    const verb = operations[effect.operation]
    if (effect.family === 'numeric') {
      const label = resource(effect.valueKey)
      return label && verb ? projectCopyParts([target, tableColon, label, tableSpace, verb, ` ${effect.amount}`]) : hidden()
    }
    if (effect.family === 'condition') {
      const label = condition(effect.conditionKey)
      if (!label || !verb) return hidden()
      const duration = effect.duration === null ? new ProjectCopyText('/source_ce719f2b3be750886e32748b', '至明确解除') : new ProjectCopyText('/source_c071c772733066c23ba022d3', `${effect.duration} 轮`, { p0: effect.duration })
      return new ProjectCopyText('/source_213caf0af907b50627eaae89', `${target}：${verb}「${label}」${effect.stacks} 层，持续${duration}`, { p0: target, p1: verb, p2: label, p3: effect.stacks, p4: duration })
    }
    if (effect.family === 'ability') {
      const label = rules.actions.find(a => a.key === effect.abilityKey)?.name
      return label && verb && (effect.clockRef === null || host)
        ? projectCopyParts([target, tableColon, label, tableSpace, verb, effect.amount === null ? '' : ` ${effect.amount}`]) : hidden()
    }
    if (effect.family === 'knowledge' && effect.operation === 'knowledge.discover') return new ProjectCopyText('/source_094f06d12574e1fc3589190b', `${target}：获得一条线索；内容仅在合法发现后向接收者展示`, { p0: target })
    if (effect.family === 'item') {
      const item = effect.itemInstanceRef ? state.ttrpg!.product.inventory.items[effect.itemInstanceRef] : null
      const definition = effect.itemDefinitionRef ?? item?.definitionRef, defined = rules.items.find(i => i.key === definition)
      // The inventory kernel grants identified items; existing unknown items retain their boundary.
      const label = defined ? host || effect.operation === 'item.grant' || item?.ownerRef === actorKey && item.identification === 'identified' ? defined.name : new ProjectCopyText('/source_dd84140d1119c35cfa60a170', '尚未辨识的物品') : null
      const destination = effect.destinationRef === null ? null : name(effect.destinationRef)
      if (!label || !verb || (effect.destinationRef !== null && !destination)) return hidden()
      const recipient = destination ? new ProjectCopyText('/source_1ce5702d3ef2f2f46f5d3e4e', `，接收者：${destination}`, { p0: destination }) : ''
      return projectCopyParts([target, tableColon, verb, '「', label, `」×${effect.amount}`, recipient])
    }
    if (host && effect.family === 'advancement') return new ProjectCopyText('/source_98ef4af94862609ea549247c', `${target}：${effect.operation}（${effect.advancementKey}）变化 ${effect.amount}`, { p0: target, p1: effect.operation, p2: effect.advancementKey, p3: effect.amount })
    if (host && effect.family === 'social') return new ProjectCopyText('/source_98ef4af94862609ea549247c', `${target}：${effect.operation}（${effect.socialKey}）变化 ${effect.amount}`, { p0: target, p1: effect.operation, p2: effect.socialKey, p3: effect.amount })
    if (effect.family === 'story' && effect.operation === 'location.set' && typeof effect.value === 'string') { const destination = name(effect.value);return destination ? new ProjectCopyText('/source_17d986a211f4e07d6e28c442', `${target}：前往${destination}`, { p0: target, p1: destination }) : hidden() }
    return hidden()
  }
  const text = describe()
  return tableRow({ text, reviewable })
}
export function projectTtrpgOpenTableRiskV1(input: { state: ProductRuntimeState; content: TtrpgRuntimeContentV2; operation: TtrpgOpenOperationV1; actorKey: string; seatKey: string; host?: boolean }) {
  const { state, content, operation: op, actorKey, seatKey, host = false } = input, plan = op.plan, rules = plan.rulePack
  const runtime = parseTtrpgRuntimeStateV2(state.ttrpg), selectedActors = new Set(runtime?.authorization?.selectedActorKeys ?? [])
  // Session Zero already displays selected player identities; this grants no profile, location or inventory access.
  const participantName = (ref: string) => selectedActors.has(ref) ? content.campaign.characterTemplates.find(t => t.characterKey === ref && t.role === 'player')?.name ?? null : null
  const blocked = new Set<ProjectCopyText>(), lines: ProjectCopyFragment[] = []
  const permitted = (audience: string) => host || audience === 'public' || audience === 'party' || audience === `actor:${actorKey}`
  const visible = (ref: string) => host || ref === actorKey || ref === state.entities[actorKey]?.locationKey || participantName(ref) !== null || content.campaign.entityBindings.some(b => b.bindingKey === ref && (b.audience === 'public' || b.audience === 'party' || b.audience === 'private' && b.knownByActorKeys.includes(actorKey)))
  const name = (ref: string | null) => ref && visible(ref) ? (host || ref === actorKey ? state.entities[ref]?.name ?? null : participantName(ref) ?? state.entities[ref]?.name ?? null) : null
  const resource = (key: string) => rules.resources.find(r => r.key === key)?.name ?? null
  const condition = (key: string) => rules.conditions.find(c => c.key === key)?.name ?? null
  const hidden = () => { blocked.add(reviewRequired); return pendingReview }
  const describe = (effect: TtrpgOpenEffectPrimitiveV1, bindings: Record<string, string | null>) => {
    const result = describeTtrpgOpenHumanEffectV1({ state, rules, actorKey, effect, bindings, name, host })
    if (!result.reviewable) hidden()
    return tableValue(result, 'text', result.text)
  }
  const templateView = (t: TtrpgOpenEffectPlanTemplateV1, bindings: Record<string, string | null>) => {
    if (!permitted(t.audience)) { hidden();return { templateKey: t.planKey, degree: degrees[t.degree], lines: tableRow([pendingReview]), alternatives: [] as Array<{ alternativeKey: string; title: string; lines: string[] }>, reviewable: false } }
    const before = blocked.size
    const parameters = t.parameters.map(p => {
      const ref = bindings[p.parameterKey]
      if (ref === null) return new ProjectCopyText('/source_817ffdc08c36cf0bdd4db280', '可选参数：不绑定')
      const label = ref ? name(ref) : null
      return label ? new ProjectCopyText('/source_7f851631a0c49dc2c79dae96', `后果对象：${label}`, { p0: label }) : hidden()
    })
    const effects = t.alternatives.length ? [new ProjectCopyText('/source_dfa92739dd0b5cea696ad1cb', '从下列后果中选择一项，不叠加执行')] : t.effects.map(e => describe(e, bindings))
    const alternatives = t.alternatives.map(a => ({ alternativeKey: a.alternativeKey, title: a.title, lines: tableRow(a.effects.map(e => describe(e, bindings))) }))
    return { templateKey: t.planKey, degree: degrees[t.degree], lines: tableRow([...parameters, ...effects]), alternatives, reviewable: blocked.size === before && ![...parameters, ...effects, ...alternatives.flatMap(a => a.lines)].some(s => String(s).includes('待主持人审查')) }
  }
  if (plan.interaction?.kind === 'retreat') lines.push(new ProjectCopyText('/source_1779b20aa3c9144d8d1886af', '撤退会使混乱值增加 1（达到 9 时不再增加）。'))
  const action = plan.request.route === 'existing-action' ? rules.actions.find(a => a.key === plan.request.ruleKey) : null
  if (!name(plan.request.actorKey) || plan.request.targetKey && !name(plan.request.targetKey)) hidden()
  if (action) {
    if (action.costResourceKey && action.costAmount) {
      const key = resource(action.costResourceKey) ?? hidden()
      lines.push(new ProjectCopyText('/source_85fb8657fd95b8dbb406aeb1', `行动者消耗：${key} ${action.costAmount}`, { p0: key, p1: action.costAmount }))
    }
    const u = action.usage
    if (u.mode === 'charges') lines.push(new ProjectCopyText('/source_2508507753a9a0f91ec6ba83', '行动者消耗 1 次能力使用次数'))
    if (u.mode === 'resource-cost') {
      const key = resource(u.resourceKey!) ?? hidden()
      lines.push(new ProjectCopyText('/source_014d76ff20199e11532894df', `能力另消耗：${key} ${u.cost}`, { p0: key, p1: String(u.cost) }))
    }
    if (u.mode === 'cooldown') lines.push(new ProjectCopyText('/source_69fcb106435e3ade19246c6e', `能力进入 ${u.cooldownRounds} 轮冷却`, { p0: String(u.cooldownRounds) }))
    if (u.mode === 'shared-pool') lines.push(new ProjectCopyText('/source_127c3ada6c5b4978606d3a64', `消耗共享次数池 ${u.cost} 次`, { p0: String(u.cost) }))
    for (const effect of action.effects) {
      if (effect.kind === 'check') continue
      const target = name(effect.targetScope === 'actor' ? plan.request.actorKey : plan.request.targetKey ?? plan.request.actorKey)
      const when = effect.appliesOnDegrees?.length ? joinProjectCopyMessages(effect.appliesOnDegrees.map(d => degrees[d]), tableComma) : degrees.success
      if (!target) { lines.push(hidden());continue }
      if (effect.kind === 'resource') {
        const label = resource(effect.resourceKey) ?? hidden(), sign = effect.delta >= 0 ? '+' : ''
        lines.push(new ProjectCopyText('/source_e2a9545e83da1e32e85b7804', `${when}：${target}的${label} ${sign}${effect.delta}`, { p0: when, p1: target, p2: label, p3: sign, p4: effect.delta }))
      }
      if (effect.kind === 'condition') {
        const label = condition(effect.conditionKey) ?? hidden()
        lines.push(new ProjectCopyText('/source_44d0c953b9430829ec20f88d', `${when}：${target}添加「${label}」${effect.stacks} 层`, { p0: when, p1: target, p2: label, p3: effect.stacks }))
      }
      if (effect.kind === 'damage') {
        const dice = rules.diceModels.find(d => d.key === effect.diceModelKey), modifier = effect.modifierAttributeKey ? rules.attributes.find(a => a.key === effect.modifierAttributeKey)?.name : null
        if (!dice || effect.modifierAttributeKey && !modifier) { lines.push(hidden());continue }
        const label = resource(effect.resourceKey) ?? hidden()
        const keep = dice.keep === 'all' ? '' : projectCopyParts([tableSpace, dice.keep === 'highest' ? new ProjectCopyText('/source_d9b7563c78690c8d94dedeec', '取最高骰') : new ProjectCopyText('/source_03da2647f48c07e25427c8d1', '取最低骰')])
        const bonus = modifier ? new ProjectCopyText('/source_d73dba0b3885a48320284f3e', ` 加${modifier}修正`, { p0: modifier }) : ''
        lines.push(new ProjectCopyText('/source_926af0ad4fe65a4510dec041', `${when}：${target}的${label}受到 ${dice.count}d${dice.sides}${keep}${bonus} 伤害`, { p0: when, p1: target, p2: label, p3: dice.count, p4: dice.sides, p5: keep, p6: bonus }))
      }
    }
  } else if (plan.genericCheck) {
    if (!permitted(plan.genericCheck.audience)) hidden()
    else {
      if (plan.rollVisibility === 'public') lines.push(new ProjectCopyText('/source_fa8197c0ee100ea51ac8d939', `检定难度：${plan.genericCheck.difficulty}`, { p0: plan.genericCheck.difficulty }))
      for (const cost of plan.genericCheck.resourceCosts) {
        const label = resource(cost.resourceKey) ?? hidden()
        lines.push(new ProjectCopyText('/source_85fb8657fd95b8dbb406aeb1', `行动者消耗：${label} ${cost.amount}`, { p0: label, p1: cost.amount }))
      }
    }
  }
  const templates = plan.effectTemplates.map(t => {
    const matching = Object.entries(plan.genericCheck?.effectPlanByDegree ?? {}).filter(([, key]) => key === t.planKey)
    const degree = joinProjectCopyMessages(matching.map(([key]) => degrees[key]), tableComma) || degrees[t.degree]
    return tableRow({ ...templateView(t, plan.request.effectBindings[t.planKey]),
      when: plan.interaction ? new ProjectCopyText('/source_15b2702ff793da1db92b2312', '自动成功后') : new ProjectCopyText('/source_be5ad97acc8ded4b2480bae5', `${degree}时`, { p0: degree }) })
  })
  const discoveryEvidence = plan.discoveryPlan ? ttrpgOpenDiscoveryEvidenceV1(plan.discoveryPlan) : undefined
  const discovery = (plan.discoveryPlan?.effectTemplates ?? []).map(t => tableRow({
    ...templateView(t, plan.discoveryPlan!.request.effectBindings[t.planKey]),
    when: discoveryEvidence?.discoveryPolicy.costEffectPlanRef === t.planKey ? new ProjectCopyText('/source_7a74646ed830c1a660e43d81', '尝试发现线索时') : new ProjectCopyText('/source_f47eaa6a1dad0e0189f275ea', '发现检定未成功后的继续推进'),
  }))
  const canChoose = plan.requiredApprovals.some(a => a.actorKey === plan.request.actorKey && a.allowedSeatKeys.includes(seatKey))
  const receipt = runtime?.openRun?.ruleReceipts.find(r => r.operationKey === op.operationKey)
  const next = nextTtrpgOpenOperationStepV1(op)?.kind
  const choices: Array<{ kind: 'effect' | 'knowledge'; templateKey: string; alternatives: Array<{ alternativeKey: string; title: string; lines: string[] }>; canChoose: boolean; disclosureHash?: string }> = []
  if ((host || plan.rollVisibility === 'public') && op.status === 'executing' && next === 'effect' && op.pendingChoice?.selectedAlternativeKey === null) {
    const t = templates.find(t => t.templateKey === op.pendingChoice!.templateKey)
    if (t) choices.push({ kind: 'effect', templateKey: t.templateKey, alternatives: t.alternatives, canChoose: canChoose && t.reviewable })
  }
  if ((host || plan.rollVisibility === 'public') && op.status === 'executing' && next === 'knowledge' && receipt && plan.discoveryPlan) for (const actual of ttrpgOpenDiscoveryEffectTemplatesV1(op, receipt)) {
    const t = discovery.find(t => t.templateKey === actual.planKey)!
    if (actual.alternatives.length && !op.discoveryChoices?.some(c => c.templateKey === actual.planKey)) choices.push({ kind: 'knowledge', templateKey: t.templateKey, alternatives: t.alternatives, canChoose: canChoose && t.reviewable })
  }
  if (plan.rollVisibility !== 'public') {
    const currentRuntime = runtime!
    if (host) for (const choice of choices) {
      const review = currentTtrpgOpenPrivateChoiceV1({ state,runtime: currentRuntime,operation: op,kind: choice.kind,templateKey: choice.templateKey })
      choice.canChoose = choice.canChoose && review !== null
      if (review) choice.disclosureHash = review.reviewHash
    }
    else if (canChoose) for (const candidate of op.privateChoiceDisclosures ?? []) {
      if (choices.some(c => c.kind === candidate.body.kind && c.templateKey === candidate.body.templateKey)) continue
      const review = currentTtrpgOpenPrivateChoiceV1({ state,runtime: currentRuntime,operation: op,kind: candidate.body.kind,templateKey: candidate.body.templateKey })
      if (review) choices.push({ kind: review.body.kind,templateKey: review.body.templateKey,alternatives: structuredClone(review.body.alternatives),canChoose: true,disclosureHash: review.reviewHash })
    }
  }
  return { lines: tableRow(lines), templates: [...templates, ...discovery], blockers: tableRow([...blocked]), reviewable: blocked.size === 0, privateRoll: plan.rollVisibility !== 'public', choices }
}
