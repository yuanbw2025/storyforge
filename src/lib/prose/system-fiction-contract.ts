import { OutlineRulesGuardErrorV1, outlineRulesGuardLabelV1 } from '../authoring/outline-rules-errors'
import type { SystemFictionElementsV1 } from '../types/creative-rules'
import type { LangCode } from '../../i18n/catalog'
import { outlineRulesGenerationTranslator, OUTLINE_RULES_GENERATION_CATALOGS, OutlineRulesInstructionErrorV1, type OutlineRulesGenerationKey } from '../../i18n/outline-rules-generation-source'

export const SYSTEM_FICTION_ELEMENT_FIELDS = [
  { key: 'protagonistIntent', label: '主角处境与目标', placeholder: '主角想争取什么，为什么现在行动？已有角色资料继续保留。' },
  { key: 'systemMechanism', label: '系统机制', placeholder: '签到、任务、经营、抽取……能做什么，怎样触发？' },
  { key: 'rewardGrowth', label: '奖励与成长', placeholder: '想安排怎样的回报与成长？这些是计划，尚未成为库存或已发生事实。' },
  { key: 'limitsCosts', label: '限制与代价', placeholder: '能力范围、资源、时间、关系等条件；也可以明确无惩罚、免费奖励。' },
  { key: 'oppositionRelations', label: '对抗力量与人物关系', placeholder: '谁有不同诉求？也可以是日常协作，不必每章出现敌人。' },
] as const

export type SystemFictionElementField = typeof SYSTEM_FICTION_ELEMENT_FIELDS[number]['key']

export function createSystemFictionElementsV1(): SystemFictionElementsV1 {
  return { version: 1, enabled: false, protagonistIntent: '', systemMechanism: '', rewardGrowth: '', limitsCosts: '', oppositionRelations: '' }
}

/** 严格版本/键/类型验证；保留作者空白与原文，不猜测字段或自动升级未知版本。 */
export function parseSystemFictionElementsV1(value: unknown): SystemFictionElementsV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new OutlineRulesGuardErrorV1('systemObject')
  const row = value as Record<string, unknown>
  const keys = new Set<string>(['version', 'enabled', ...SYSTEM_FICTION_ELEMENT_FIELDS.map(field => field.key)])
  if (Object.keys(row).some(key => !keys.has(key))) throw new OutlineRulesGuardErrorV1('systemFields')
  if (row.version !== 1) throw new OutlineRulesGuardErrorV1('systemVersion')
  if (typeof row.enabled !== 'boolean') throw new OutlineRulesGuardErrorV1('systemEnabled')
  for (const { key } of SYSTEM_FICTION_ELEMENT_FIELDS) {
    if (typeof row[key] !== 'string') throw new OutlineRulesGuardErrorV1('systemText', { label: outlineRulesGuardLabelV1(key) })
    if ((row[key] as string).length > 8_000) throw new OutlineRulesGuardErrorV1('systemFieldLength', { label: outlineRulesGuardLabelV1(key) })
  }
  if (JSON.stringify(row).length > 40_000) throw new OutlineRulesGuardErrorV1('systemTotalLength')
  return { version: 1, enabled: row.enabled, ...Object.fromEntries(SYSTEM_FICTION_ELEMENT_FIELDS.map(({ key }) => [key, row[key]])) } as SystemFictionElementsV1
}

export function formatSystemFictionElementsV1(value: unknown, locale: LangCode = 'zh-CN'): string {
  if (value === undefined) return ''
  const elements = parseSystemFictionElementsV1(value)
  if (!elements.enabled) return ''
  const t = outlineRulesGenerationTranslator(locale)
  const fields = SYSTEM_FICTION_ELEMENT_FIELDS.flatMap(({ key, label }) => {
    const messageKey = ('system_' + key) as OutlineRulesGenerationKey
    if (OUTLINE_RULES_GENERATION_CATALOGS['zh-CN'][messageKey] !== label) throw new OutlineRulesInstructionErrorV1(locale)
    return elements[key].trim() ? [t('systemField', { label: t(messageKey), value: elements[key] })] : []
  })
  return [
    t('systemHeader'),
    t('systemBoundary'),
    ...fields,
    t('systemChoice'),
  ].join('\n')
}
