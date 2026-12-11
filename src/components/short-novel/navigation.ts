export const SHORTFORM_PAGES = [
  ['library', '作品库'], ['intent', '创作意图'], ['story', '故事设计'], ['chapters', '章节卡'],
  ['editor', '正文'], ['review', '全篇审校'], ['versions', '版本与导出'],
  ['derive', '扩展与派生'], ['community', '社区与发行'], ['settings', '通用设置'],
] as const

export function shortformPagePath(page: string, projectId?: number | null, workId?: number | null) {
  if (projectId == null) return `/short/${page}`
  return `/short/${page}?project=${projectId}${workId == null ? '' : `&work=${workId}`}`
}
