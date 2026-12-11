import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import {parseChatOpeningAgencyV2, type ChatOpeningAgencyV2} from './opening-agency'
import type {ChatSituationCandidatesV1} from './narrative-production'

/** A review witness, never a runtime fact or a guaranteed story outcome. */
export const CHAT_OPENING_DEVELOPMENT_GATE_V3 = 'chat.opening-development.v3'
export interface ChatOpeningDevelopmentV3 {
  mode: 'direct' | 'adaptive' | 'conversation' | 'wait'
  possibilityIndex: number
  basisFactKeys: string[]
  expectedChange: string
  unresolved: string
}

export function parseChatOpeningDevelopmentV3(value: unknown, option: ChatSituationCandidatesV1['options'][number], agency: ChatOpeningAgencyV2): ChatOpeningDevelopmentV3 {
  const fail = (message: string | SfProjectCopyFragment): never => {throw ((sfErrorP0) => new SfProjectCopyError("/source_35dc9ab66555e5c0118d0ffd", `[chat-opening-development] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join(',') !== 'basisFactKeys,expectedChange,mode,possibilityIndex,unresolved') fail(new SfProjectCopyText("/source_094a7e94174ecb5b5d552285",'发展依据字段不完整'))
  const row = value as Record<string, unknown>
  if (typeof row.mode !== 'string' || !['direct', 'adaptive', 'conversation', 'wait'].includes(row.mode)) fail(new SfProjectCopyText("/source_252e9a6da260a97be6975fd4",'发展依据模式无效'))
  // Reuse the exact candidate/actor/goal/visible-fact checks of the first entry.
  parseChatOpeningAgencyV2({...row, actorKey: agency.actorKey, goalKey: agency.goalKey, mode: row.mode === 'wait' ? 'wait' : 'act'}, option)
  if ((row.mode === 'wait') !== (agency.mode === 'wait')) fail(new SfProjectCopyText("/source_293e76a37e9c4fc5e68cce84",'合理等待须有当前等待依据，不能假设尝试失败后无路可走'))
  if (row.mode === 'adaptive' && (row.possibilityIndex === agency.possibilityIndex
    || option.situation.possibilities[Number(row.possibilityIndex)].text.trim() === option.situation.possibilities[agency.possibilityIndex].text.trim())) fail(new SfProjectCopyText("/source_b7d0c12102243294b4e19d46",'后续办法不能重复首个方向'))
  return structuredClone(value) as ChatOpeningDevelopmentV3
}

export function chatOpeningDevelopmentReviewRuleV3(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatOpeningInstruction9')
}
export const CHAT_OPENING_DEVELOPMENT_REVIEW_RULE_V3 = chatOpeningDevelopmentReviewRuleV3()
