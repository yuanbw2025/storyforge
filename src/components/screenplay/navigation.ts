export const SCREENPLAY_PAGES = [
  ['library', '我的剧本'], ['source', '原作与来源'], ['brief', '改编目标'], ['structure', '结构与节拍'],
  ['scenes', '场次目录'], ['editor', '剧本编辑'], ['grounding', '原作一致性'],
  ['review', '戏剧性审校'], ['versions', '版本与导出'], ['settings', '通用设置'],
] as const

export function screenplayPagePath(page: string, workId?: number | null) {
  return `/script/${page}${workId == null ? '' : `?work=${workId}`}`
}
