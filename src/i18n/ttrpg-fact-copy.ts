import { ProjectCopyText } from './project-copy-value'
import type { TTRPG_FACT_AUDIENCE_LABELS_V1, TTRPG_FACT_KIND_LABELS_V1, TTRPG_FACT_PREDICATE_LABELS_V1 } from '../lib/ttrpg/open-fact-desk-contract'

export function ttrpgFactAudienceCopy(id: keyof typeof TTRPG_FACT_AUDIENCE_LABELS_V1) {
  return ({
    'gm-only': () => new ProjectCopyText("/source_9ab8b5dd3c9df866756d2b86", '仅主持'),
    private: () => new ProjectCopyText("/source_237ee2bfd4076bf61d7a0c4d", '指定角色'),
    party: () => new ProjectCopyText("/source_568d56ef9f4da44592f26d6f", '本次队伍'),
    public: () => new ProjectCopyText("/source_7a73baf0ce9abe54e3b5011d", '公开'),
  })[id]()
}

export function ttrpgFactKindCopy(id: keyof typeof TTRPG_FACT_KIND_LABELS_V1) {
  return ({
    entity: () => new ProjectCopyText("/source_53f92c063963188534b2e9ad", '对象'),
    relation: () => new ProjectCopyText("/source_e29c6b2a2801e659afab62a6", '关系'),
    state: () => new ProjectCopyText("/source_e0a17c9963046f3ca48d2f61", '状态'),
    'event-truth': () => new ProjectCopyText("/source_f80eb0487a30f48277b01d7e", '事件真相'),
    location: () => new ProjectCopyText("/source_55b8aaed71d132f626a13a11", '地点'),
    item: () => new ProjectCopyText("/source_ab42f07de8c8c114c5faf0ea", '物品'),
  })[id]()
}

export function ttrpgFactPredicateCopy(id: keyof typeof TTRPG_FACT_PREDICATE_LABELS_V1) {
  return ({
    exists: () => new ProjectCopyText("/source_0939a1a555dae4a1ccf38302", '存在'),
    'located-at': () => new ProjectCopyText("/source_a850d56fa243424c07eb4727", '位于'),
    owns: () => new ProjectCopyText("/source_a70dafd11ed08c4d52627440", '拥有'),
    knows: () => new ProjectCopyText("/source_aecbe4cbd4449c9ad081a8ff", '了解'),
    'allied-with': () => new ProjectCopyText("/source_45e7a9a2d6f8645856be9174", '结盟'),
    'hostile-to': () => new ProjectCopyText("/source_8db6397674dbed0068b7e8f1", '敌对'),
    owes: () => new ProjectCopyText("/source_b9217db1d0e8ca31948e62e4", '欠有债务'),
    promised: () => new ProjectCopyText("/source_ecbef7367e02302a8929afd3", '有承诺'),
    damaged: () => new ProjectCopyText("/source_cefe31e5adf3561371ec12ed", '受损'),
    destroyed: () => new ProjectCopyText("/source_cf100356257c3e249543b5d5", '已毁坏'),
    blocked: () => new ProjectCopyText("/source_973ea026221e6205651a333b", '受阻'),
    open: () => new ProjectCopyText("/source_c14c915da5fbec642a875ae9", '开放'),
  })[id]()
}

export function ttrpgFactScalarCopy(value: string | number | boolean): string | ProjectCopyText {
  if (typeof value !== 'boolean') return String(value)
  return value ? new ProjectCopyText("/source_a5642d7f87e51dedba2f9bfc", '成立') : new ProjectCopyText("/source_38e361538a014f538e539bb7", '不成立')
}

export function ttrpgFactReferenceCopy(subject: string | ProjectCopyText, predicateId: keyof typeof TTRPG_FACT_PREDICATE_LABELS_V1, originalValue: string | number | boolean) {
  const predicate = ttrpgFactPredicateCopy(predicateId), value = ttrpgFactScalarCopy(originalValue)
  return new ProjectCopyText("/source_9313ee0f9505627e4cbf3a2f", `${subject} · ${predicate}：${value}`, { p0: subject, p1: predicate, p2: value })
}

/** Read-only UI metadata never changes the enumerable desk or its stored evidence. */
export function attachTtrpgFactDeskPresentation<T extends object, P>(view: T, presentation: P): T & { readonly presentation: P } {
  Object.defineProperty(view, 'presentation', { value: presentation })
  return view as T & { readonly presentation: P }
}
