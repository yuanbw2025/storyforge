/** Read-only labels derived from the verified original receipt. Never expose unselected metadata. */
import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import type { TtrpgOpenContextSelectionReceiptV1 } from './open-context-selection'

export const TTRPG_CONTEXT_TIER_LABELS_V1 = {
  rules: '规则', 'authority-state': '权限与当前状态', 'active-situations': '当前预警',
  'known-facts': '已知资料', 'recent-events': '近期叙述', 'memory-summary': '记忆摘要',
  'dynamic-injection': '情境指引', flavor: '氛围资料',
} as const
const sources: Readonly<Record<string, string>> = {
  ttrpgOpenAuthority: '冻结规则与本人状态', ttrpgOpenKnowledge: '本人可见知识',
  ttrpgOpenKpInput: '实际结算与共同可见资料', ttrpgOpenGmOracleInput: '本次主持咨询',
  ttrpgOpenActorContext: '本人情境与已保存叙述', ttrpgOpenPartyContext: '共同情境与已保存叙述',
  ttrpgOpenGmContext: '主持情境与已保存叙述',
}
const reasons: Readonly<Record<string, string>> = {
  'text-match': '本次输入文字匹配', predicate: '可见条件满足', both: '文字与可见条件同时满足',
  always: '作者设置的固定指引', sticky: '延续此前触发的有效期',
}
const labels = {
  originalSource: '原请求的已登记来源',
  frozen: '冻结作品',
  authorized: '本次授权读取的资料',
  originalTrigger: '原请求中记录的触发',
  bothLimits: '正文预算与资料条数上限',
  tokens: '正文预算上限',
  count: '资料条数上限',
} as const
export function projectTtrpgOpenContextInspectionV1(receipt: TtrpgOpenContextSelectionReceiptV1) {
  // Stable ordinals, not authored keys, raw text, resource IDs, or hidden trigger names.
  const resources = receipt.selected.map((row, index) => ({
    label: `资料 ${index + 1}`, category: TTRPG_CONTEXT_TIER_LABELS_V1[row.tierKey],
    source: sources[row.sourceKey] ?? labels.originalSource, tokens: row.tokens,
    origin: row.tierKey === 'rules' || row.tierKey === 'dynamic-injection' ? labels.frozen : labels.authorized,
  }))
  const injections = receipt.deliveredTriggers.map((trigger, index) => ({
    label: `情境指引 ${index + 1}`, reason: reasons[trigger.matchedBy] ?? labels.originalTrigger,
  }))
  const omissions = receipt.tokenBudget.tiers.flatMap(tier => {
    const tokenLimited = tier.demoted
    const countLimited = receipt.resourceCountBudget.tiers.some(row => row.tierKey === tier.tierKey && row.demoted)
    return tokenLimited || countLimited ? [{ category: TTRPG_CONTEXT_TIER_LABELS_V1[tier.tierKey],
      reason: tokenLimited && countLimited ? labels.bothLimits : tokenLimited ? labels.tokens : labels.count }] : []
  })
  return { resources, injections, omissions }
}

// Only the redacted projection above enters this renderer. No raw receipt,
// entity name, trigger key or text from the author is retained for a switch.
export function displayTtrpgOpenContextInspectionV1(
  inspection: ReturnType<typeof projectTtrpgOpenContextInspectionV1>,
  locale: LangCode,
) {
  const copy = readPreparedProjectCopy(locale)
  const tiers: Record<keyof typeof TTRPG_CONTEXT_TIER_LABELS_V1, string> = {
    'rules': copy.text('/source_9d37250106d50dbceb6051c5'),
    'authority-state': copy.text('/source_dde3bf1877f7c7fa195499ce'),
    'active-situations': copy.text('/source_907e7d52642e1c2222d8f835'),
    'known-facts': copy.text('/source_a33cde8313edcf4c06059797'),
    'recent-events': copy.text('/source_86b62c09e7532777fdb8938b'),
    'memory-summary': copy.text('/source_b967309734beff8881030164'),
    'dynamic-injection': copy.text('/source_4b59d91ece60ff5158c86d12'),
    'flavor': copy.text('/source_12c33691139790e22d3805dd'),
  }
  const names = new Map<string, string>([
    [sources.ttrpgOpenAuthority, copy.text('/source_62790ed9f9068a74bb1162a1')],
    [sources.ttrpgOpenKnowledge, copy.text('/source_627a5384ddd97690fa9fd783')],
    [sources.ttrpgOpenKpInput, copy.text('/source_13360eb5df46f564bcfe9fc9')],
    [sources.ttrpgOpenGmOracleInput, copy.text('/source_60662742a61e2e87c9bf9211')],
    [sources.ttrpgOpenActorContext, copy.text('/source_49050c545c3968b2feaf6d90')],
    [sources.ttrpgOpenPartyContext, copy.text('/source_51d5597dc43d23d1fafdb996')],
    [sources.ttrpgOpenGmContext, copy.text('/source_ce18b57c82a497b666a0fc64')],
    [reasons['text-match'], copy.text('/source_36e4b4b2cc27a30e0772a76a')],
    [reasons['predicate'], copy.text('/source_87c3b591671bb88e158a8493')],
    [reasons['both'], copy.text('/source_a3654c079677ef4be0ae1d82')],
    [reasons['always'], copy.text('/source_a2abddef5e114e9ee6883ff8')],
    [reasons['sticky'], copy.text('/source_00832be790cfcc5625107e16')],
    [labels.originalSource, copy.text('/source_89a19139a3ee4194a76552f4')],
    [labels.frozen, copy.text('/source_4a5836795fc346ea3aa701a2')],
    [labels.authorized, copy.text('/source_14704e638b9fc5b149cf014f')],
    [labels.originalTrigger, copy.text('/source_ad87ec187267999173a5b84c')],
    [labels.bothLimits, copy.text('/source_18902f061c33d8f0a15c8f84')],
    [labels.tokens, copy.text('/source_63232dae4cbad9a45b37afad')],
    [labels.count, copy.text('/source_4c76c81c635baf6d6897500a')],
  ])
  for (const tier of Object.keys(tiers) as (keyof typeof tiers)[]) names.set(TTRPG_CONTEXT_TIER_LABELS_V1[tier], tiers[tier])
  const display = (label: string) => {
    const text = names.get(label)
    if (!text) throw new Error('I18N_UNREGISTERED_CONTEXT_INSPECTION_LABEL')
    return text
  }
  return {
    tiers,
    resources: inspection.resources.map((row, i) => ({
      label: copy.text('/source_3bbf6ca8b5458f0fbba13885', {p0: i + 1}), category: display(row.category),
      source: display(row.source), origin: display(row.origin), tokens: row.tokens,
    })),
    injections: inspection.injections.map((row, i) => ({
      label: copy.text('/source_5bae760767cf1a1d46d56dc7', {p0: i + 1}), reason: display(row.reason),
    })),
    omissions: inspection.omissions.map(row => ({ category: display(row.category), reason: display(row.reason) })),
  }
}
