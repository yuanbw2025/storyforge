import { getProjectCopy } from '../../../i18n/project-copy-browser'
/**
 * 状态候选解析器 — 整理本章共用链路使用。
 * 正式请求由 chapter-organization 构建；旧独立模型提示词入口已下线。
 */
/**
 * 从 AI 输出中解析 StateDiffItem[]
 * 容错处理：尝试多种格式
 */
export function parseStateDiffs(raw: string, allowedCharacterNames: string[] = []): {
  diffs: Array<{
    entityName: string
    category: string
    field: string
    oldValue: string | null
    newValue: string
  }>
  error: string | null
} {
  const trimmed = raw.trim()

  // 去除可能的 markdown 代码块
  let jsonStr = trimmed
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenceMatch) {
    jsonStr = fenceMatch[1].trim()
  }

  // 尝试找到 JSON 数组
  const arrStart = jsonStr.indexOf('[')
  const arrEnd = jsonStr.lastIndexOf(']')
  if (arrStart === -1 || arrEnd === -1 || arrEnd <= arrStart) {
    console.warn('[StateExtract] 未找到 JSON 数组:', jsonStr.slice(0, 200))
    return { diffs: [], error: getProjectCopy().text('/source_e219546a7366623484931e30') }
  }

  jsonStr = jsonStr.slice(arrStart, arrEnd + 1)

  try {
    const parsed = JSON.parse(jsonStr)
    if (!Array.isArray(parsed)) {
      console.error('[StateExtract] 解析结果不是数组:', typeof parsed)
      return { diffs: [], error: getProjectCopy().text('/source_52838c3ad8451cfe8e0a3503') }
    }

    // 验证每个 item 的必要字段
    const allowed = new Set(allowedCharacterNames.map(name => name.trim().toLocaleLowerCase()).filter(Boolean))
    const valid = parsed.filter((item: Record<string, unknown>) => {
      if (!item.entityName || !item.category || !item.field || item.newValue === undefined) {
        console.warn('[StateExtract] 跳过不完整的 diff item:', item)
        return false
      }
      if (item.category !== 'character') {
        console.warn('[StateExtract] 无效的 category:', item.category)
        return false
      }
      if (allowed.size > 0 && !allowed.has(String(item.entityName).trim().toLocaleLowerCase())) {
        console.warn('[StateExtract] 跳过未登记角色:', item.entityName)
        return false
      }
      return true
    })

    console.log(`[StateExtract] 解析成功：${valid.length}/${parsed.length} 条有效`)
    return { diffs: valid, error: null }
  } catch (err) {
    console.error('[StateExtract] JSON 解析失败:', err, jsonStr.slice(0, 300))
    // 尝试修复截断的 JSON
    try {
      const repaired = jsonStr.slice(0, jsonStr.lastIndexOf('}') + 1) + ']'
      const parsed = JSON.parse(repaired)
      if (Array.isArray(parsed)) {
        console.log('[StateExtract] JSON 修复成功，解析到', parsed.length, '条')
        return { diffs: parsed, error: null }
      }
    } catch {
      // 修复也失败了
    }
    return { diffs: [], error: getProjectCopy().text('/source_a6b445b094734b540b7456ab', { p0: `${((err as Error).message)}` }) }
  }
}
