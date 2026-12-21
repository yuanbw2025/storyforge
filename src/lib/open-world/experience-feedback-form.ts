import { ProjectCopyText } from '../../i18n/project-copy-value'

export const TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1 = {
  narrative: new ProjectCopyText('/source_79f0ef50f79e85ad15203c12', '叙事与节奏'),
  quest: new ProjectCopyText('/source_080d941a97f6d2ee2ebfdef5', '任务与引导'),
  balance: new ProjectCopyText('/source_8ba03b454463f448620cd8f7', '战斗与成长'),
  map: new ProjectCopyText('/source_6d0207fe6555dce77850420d', '地图与旅行'),
  'free-input': new ProjectCopyText('/source_248b7c46d4827ed2d943c833', '自由输入'),
  repetition: new ProjectCopyText('/source_67b1ed54eefd0fb1de4c903a', '重复内容'),
  media: new ProjectCopyText('/source_fb93c3be1bfcf90aa1fc4f69', '画面与声音'),
  accessibility: new ProjectCopyText('/source_741c1164ae07b3581c3e63b9', '界面与无障碍'),
  'save-recovery': new ProjectCopyText('/source_c52cd54c18ba79043aa7fb32', '存档与恢复'),
  other: new ProjectCopyText('/source_a49c2b845353beef18d2328c', '其他'),
} as const

export const TEXT_OPEN_WORLD_FEEDBACK_CATEGORIES_V1 = {
  narrative: TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['narrative'].original,
  quest: TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['quest'].original,
  balance: TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['balance'].original,
  map: TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['map'].original,
  'free-input': TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['free-input'].original,
  repetition: TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['repetition'].original,
  media: TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['media'].original,
  accessibility: TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['accessibility'].original,
  'save-recovery': TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['save-recovery'].original,
  other: TEXT_OPEN_WORLD_FEEDBACK_MESSAGES_V1['other'].original,
} as const

export type TextOpenWorldFeedbackCategoryV1 = keyof typeof TEXT_OPEN_WORLD_FEEDBACK_CATEGORIES_V1

export type TextOpenWorldExperienceFeedbackDraftV1 = {
  category: TextOpenWorldFeedbackCategoryV1
  note: string
  sourceTextExcluded: boolean
}

export function isTextOpenWorldExperienceFeedbackConfirmedV1(draft?: TextOpenWorldExperienceFeedbackDraftV1):
  draft is TextOpenWorldExperienceFeedbackDraftV1 & { sourceTextExcluded: true } {
  return !!draft && Object.prototype.hasOwnProperty.call(TEXT_OPEN_WORLD_FEEDBACK_CATEGORIES_V1, draft.category)
    && draft.sourceTextExcluded === true && draft.note.trim().length >= 5 && draft.note.length <= 2000
}
