export const TEXT_OPEN_WORLD_FEEDBACK_CATEGORIES_V1 = {
  narrative: '叙事与节奏', quest: '任务与引导', balance: '战斗与成长',
  map: '地图与旅行', 'free-input': '自由输入', repetition: '重复内容',
  media: '画面与声音', accessibility: '界面与无障碍', 'save-recovery': '存档与恢复', other: '其他',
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
