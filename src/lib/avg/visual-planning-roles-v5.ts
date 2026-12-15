import { SUPPORTED_LOCALES, type LangCode } from '../../i18n/catalog'
import { productProductionText, type ProductProductionKey } from '../../i18n/product-production'
import type { MessageParams } from '../../i18n/types'
import { AVG_VISUAL_PLANNING_ROLES_V1,avgVisualPlanningMethodV1,avgVisualPlanningRoleV1 } from './visual-planning-roles'
import type { AvgVisualDesignKindV1 } from './visual-planning-contract'

export const AVG_VISUAL_PLANNING_CONTEXT_V5='product-production.avg-visual-planning-inputs-v5'
export const AVG_VISUAL_PLANNING_ROLES_V5=AVG_VISUAL_PLANNING_ROLES_V1.map(role=>({...role,skillId:role.skillId.replace(/\.v1$/,'.v2')}))
export const avgVisualPlanningRoleV5=(kind:AvgVisualDesignKindV1|null,locale:LangCode='zh-CN')=>{
  const role=AVG_VISUAL_PLANNING_ROLES_V5.find(role=>role.subjectKind===kind)!
  return locale==='zh-CN'?role:{...role,label:avgVisualPlanningRoleV1(kind,locale).label}
}

/** Canonical semantic outputs remain V1. This distinct method freezes the new
 * reference policy; an old sealed request keeps its original method bytes. */
export function avgVisualPlanningMethodV5(kind:AvgVisualDesignKindV1|null, locale: LangCode = 'zh-CN'):string{
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)

  return pt('avgPlanning28', { p0: avgVisualPlanningMethodV1(kind, locale) })
}

/** The original sealed producer remains authoritative; only exact current
 * registered language variants qualify as method-compatible reuse. */
export function isCurrentAvgVisualPlanningMethodV5(system: unknown, kind: AvgVisualDesignKindV1 | null): boolean {
  return typeof system === 'string' && SUPPORTED_LOCALES.some(locale => system === avgVisualPlanningMethodV5(kind, locale))
}
