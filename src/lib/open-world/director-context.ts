import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import type { TextOpenWorldEffectStateV1, TextOpenWorldParsedModulesV1 } from '../types'

/**
 * Player-visible projection of deterministic Director state. This lives in
 * the product boundary so the shared CONTEXT_SOURCES registry only composes
 * an already-governed view and never learns Director internals.
 */
export function projectTextOpenWorldDirectorContextV1(input: {
  modules: TextOpenWorldParsedModulesV1
  state: TextOpenWorldEffectStateV1
  regionKey: string
  regionTitle: string
  locale?: LangCode
}) {
  const { modules, state, regionKey, regionTitle } = input
  const recentContent = state.director.history.slice(-8).flatMap(entry => {
    if (entry.outcomeKind === 'blank') return []
    const quest = entry.questInstanceKey
      ? modules.quests.quests.find(item => item.key === state.quests.instancesByKey[entry.questInstanceKey!]?.definitionKey)
      : null
    const randomEvent = entry.outcomeKind === 'random-event'
      ? modules.director.randomEvents.find(item => item.key === entry.sourceKey)
      : null
    const variant = entry.variantTextKey
      ? modules.presentation.taskTextVariants.find(item => item.key === entry.variantTextKey)
      : null
    const title = variant?.title ?? quest?.title ?? randomEvent?.title ?? entry.sourceKey ?? formatProjectCopyText(input.locale, '/source_29d4b3415d30d706a99100de', '区域事件')
    const description = variant?.description ?? quest?.description ?? ''
    return [((p0, p1, p2, p3, p4, p5, p6) => formatProjectCopyText(input.locale, '/source_7a8f956e6c947ff78fc73bea', `- 第${p0}天｜${p1}｜${p2}｜${p3}｜${p4}${p5}${p6}`, { p0, p1, p2, p3, p4, p5, p6 }))(`${(Math.floor(entry.worldMinute / 1_440) + 1)}`, `${(entry.regionKey)}`, `${(entry.trigger)}`, `${(entry.outcomeKind)}`, `${(title)}`, `${(description ? `：${description}` : '')}`, `${(entry.questInstanceKey ? ((p0) => formatProjectCopyText(input.locale, '/source_46d0c3232b3f3ab70189ad0a', `｜任务实例=${p0}`, { p0 }))(`${(entry.questInstanceKey)}`) : '')}`)]
  })
  const achievements = state.knowledge.earnedAchievementKeys.flatMap(key => {
    const achievement = modules.knowledge.achievements.find(item => item.key === key)
    return achievement ? [`- ${achievement.key}:${achievement.title}｜${achievement.description}`] : []
  })
  return {
    regionStatus: ((p0, p1, p2) => formatProjectCopyText(input.locale, '/source_760d789c280cf98629dd4d50', `【地区状态】${p0}｜状态=${p1}｜压力=${p2}`, { p0, p1, p2 }))(`${(regionTitle)}`, `${(state.world.regionStateByKey[regionKey] ?? formatProjectCopyText(input.locale, '/source_2ba10dda19bee35124f7ab2a', '未定义'))}`, `${(state.world.regionPressureByKey[regionKey] ?? 0)}`),
    recentContent,
    achievements,
  }
}
