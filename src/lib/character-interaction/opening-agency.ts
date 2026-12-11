import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import type {ChatSituationCandidatesV1} from './narrative-production'

/** Frozen plan gate; old plans and review receipts retain their v1 meaning. */
export const CHAT_OPENING_AGENCY_GATE_V2 = 'chat.opening-grounded-agency.v2'
export interface ChatOpeningAgencyV2 {
  actorKey: string
  goalKey: string
  possibilityIndex: number
  basisFactKeys: string[]
  mode: 'act' | 'wait'
  expectedChange: string
  unresolved: string
}
export function parseChatOpeningAgencyV2(value: unknown, option: ChatSituationCandidatesV1['options'][number]): ChatOpeningAgencyV2 {
  const fail = (message: string | SfProjectCopyFragment): never => {throw ((sfErrorP0) => new SfProjectCopyError("/source_0de283e6b8391656dd0adc9b", `[chat-opening-agency] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_e0227ae2b1d9d74d3e1268be",'缺少可核验的行动机会'))
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join(',') !== 'actorKey,basisFactKeys,expectedChange,goalKey,mode,possibilityIndex,unresolved') fail(new SfProjectCopyText("/source_9255bf533e2de1a0ea612eb3",'行动机会字段不完整'))
  const goal = option.situation.goals.find(g => g.goalKey === row.goalKey && g.actorKey === row.actorKey)
  if (!goal || !Number.isInteger(row.possibilityIndex) || Number(row.possibilityIndex) < 0) fail(new SfProjectCopyText("/source_78e92634cebae54a56477b19",'行动机会的角色、目标或方向无效'))
  const direction = option.situation.possibilities[Number(row.possibilityIndex)]
  if (!direction || direction.actorKey !== row.actorKey) fail(new SfProjectCopyText("/source_3d5b6910aba36c91f24426c7",'行动机会必须绑定该角色的实际方向'))
  if (row.mode !== 'act' && row.mode !== 'wait') fail(new SfProjectCopyText("/source_2b8396db3e8c6013d973e379",'行动机会模式无效'))
  if (!Array.isArray(row.basisFactKeys) || !row.basisFactKeys.length || row.basisFactKeys.length > 3 || new Set(row.basisFactKeys).size !== row.basisFactKeys.length) fail(new SfProjectCopyText("/source_d1db42c266a604f89d8296c4",'行动机会需要一至三项不重复的事实依据'))
  for (const key of row.basisFactKeys as unknown[]) {
    const fact = option.situation.facts.find(f => f.factKey === key)
    if (!fact || !fact.audienceKeys.includes(String(row.actorKey)) || !direction.evidenceFactKeys.includes(String(key))) fail(new SfProjectCopyText("/source_2a1716ccc62b321dea2cfe52",'行动机会不得借用未知、其他角色或方向未引用的事实'))
  }
  for (const key of ['expectedChange', 'unresolved'] as const) if (typeof row[key] !== 'string' || !row[key].trim() || row[key].length > 600) fail(new SfProjectCopyText("/source_07536416b6c9feea57d7fca9",'行动机会的预期变化和未知条件必须明确且有界'))
  return structuredClone(value) as ChatOpeningAgencyV2
}

export function chatOpeningAgencyCreationRuleV2(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatOpeningInstruction7')
}
export const CHAT_OPENING_AGENCY_CREATION_RULE_V2 = chatOpeningAgencyCreationRuleV2()
export function chatOpeningAgencyReviewRuleV2(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatOpeningInstruction8')
}
export const CHAT_OPENING_AGENCY_REVIEW_RULE_V2 = chatOpeningAgencyReviewRuleV2()
