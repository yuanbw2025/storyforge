import { getLang, type LangCode } from '../../../i18n'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { AIConfig, ChatMessage } from '../../types'
import JSON5 from 'json5'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'

export type ImportParseType = 'character' | 'worldview' | 'outline' | 'all'

/** Retained export for compatibility; zero leaves output capacity with the service. */
export const IMPORT_MAX_TOKENS: Record<ImportParseType, number> = {all: 0, character: 0, worldview: 0, outline: 0}
export function buildImportAIConfigOverride(_type: ImportParseType): Partial<AIConfig> {
  return {maxTokens: 0}
}


const KEY_MAP: Record<ImportParseType,
  'import.parse-character' | 'import.parse-worldview' | 'import.parse-outline' | 'import.parse-all'> = {
  character: 'import.parse-character',
  worldview: 'import.parse-worldview',
  outline:   'import.parse-outline',
  all:       'import.parse-all',
}

/** 构造导入解析提示词 */
export function buildImportParsePrompt(
  type: ImportParseType,
  rawDocument: string,
  locale: LangCode = getLang(),
): ChatMessage[] {
  const tpl = usePromptStore.getState().getActive(KEY_MAP[type], locale)
  const { messages } = renderPrompt(tpl, { rawDocument }, { locale })
  return messages
}

/**
 * 从 AI 输出中抽取 JSON（去掉 ```json 包裹）。
 *
 * 对模型流式输出的常见截断进行有界容错：
 * 1) 优先匹配完整的 ```json ... ``` 代码块；
 * 2) 匹配不到就退化为"找到第一个 ```json 之后的所有内容"（fence 未闭合 = 被截断）；
 * 3) 再退化为从第一个 `{` / `[` 开始截；
 * 4) 解析失败时抛出包含"是否可能被 maxTokens 截断"提示的错误。
 */
export function extractJSON(aiOutput: string): unknown {
  const input = aiOutput.trim()

  // 1. 完整 fence ```json ... ```
  const fullFence = /```(?:json)?\s*([\s\S]*?)```/i.exec(input)
  if (fullFence) {
    return tryParseWithRepair(fullFence[1].trim())
  }

  // 2. 未闭合 fence —— AI 输出被 maxTokens 截断时常见
  const openFence = /```(?:json)?\s*([\s\S]*)$/i.exec(input)
  if (openFence) {
    return tryParseWithRepair(openFence[1].trim(), true)
  }

  // 3. 直接找 { / [ 起点
  const firstBrace = input.search(/[{[]/)
  if (firstBrace >= 0) {
    return tryParseWithRepair(input.slice(firstBrace), true)
  }

  // 4. 全部失败
  throw new SfProjectCopyError("/source_4e27f0d22b80a98730d36dfd", 'AI 输出里没有找到 JSON 代码块（既没有 ```json 包裹，也没有 { / [ 起点）')
}

/** 尝试解析 JSON，失败时给出更友好的中文提示 */
function tryParseWithRepair(jsonStr: string, mightBeTruncated = false): unknown {
  try {
    return JSON.parse(jsonStr)
  } catch (err) {
    // 模型偶发输出合法 JavaScript 对象字面量而非严格 JSON（最常见是单引号或尾逗号）。
    // JSON5 只负责语法容错；上层仍会按闭集字段和枚举重新整形，不能借此写入任意字段。
    try {
      const parsed = JSON5.parse(jsonStr)
      console.warn('[import] AI 输出不是严格 JSON，已按 JSON5 容错解析')
      return parsed
    } catch { /* 继续走既有截断修复 */ }

    // 尝试"修复"被截断的 JSON：从末尾删到最后一个完整字段
    if (mightBeTruncated) {
      const repaired = repairTruncatedJSON(jsonStr)
      if (repaired) {
        try {
          const obj = JSON.parse(repaired)
          console.warn('[import] JSON 被截断，已自动修复到最后一个完整字段')
          return obj
        } catch { /* 继续抛原始错误 */ }
      }
      const diagnostic = (err as Error).message
      throw new SfProjectCopyError('/source_6a6e2ab2eebf716cfb740a03',
        `AI 输出的 JSON 被截断（${diagnostic}）。` +
        `请核对模型服务返回的截断或格式错误。` +
        `原文未在本地缩短；确认服务能力或选择其他连接后由作者重新开始。`, {p0: diagnostic},
      )
    }
    throw err
  }
}

/**
 * 极简 JSON 截断修复：逐字符从后往前吃，直到能 JSON.parse 成功。
 * 对 `{ ..., "arc": "从被迫` 这种被截断在字符串中间的情况，返回 null（交给上层报错）。
 */
function repairTruncatedJSON(s: string): string | null {
  // 去掉尾部的 ``` 残留
  const text = s.replace(/```\s*$/, '').trimEnd()

  // 最多尝试切 10000 字符找最后一个能解析的位置
  const maxTrim = Math.min(10000, text.length)
  for (let trim = 0; trim < maxTrim; trim++) {
    const candidate = text.slice(0, text.length - trim)
    // 找最后的 , 或 { 或 [ 切一下，再补齐括号
    const lastComma = candidate.lastIndexOf(',')
    const lastOpen = Math.max(candidate.lastIndexOf('{'), candidate.lastIndexOf('['))
    const cut = Math.max(lastComma, lastOpen)
    if (cut < 0) continue
    let piece = candidate.slice(0, cut)
    // 统计未关闭的 { [ 然后补上
    piece = closeBrackets(piece)
    try {
      JSON.parse(piece)
      return piece
    } catch {
      continue
    }
  }
  return null
}

/** 给可能的未闭合 JSON 补齐右括号 */
function closeBrackets(s: string): string {
  // 忽略字符串内部的括号
  let inStr = false
  let esc = false
  const stack: string[] = []
  for (const ch of s) {
    if (esc) { esc = false; continue }
    if (ch === '\\') { esc = true; continue }
    if (ch === '"') { inStr = !inStr; continue }
    if (inStr) continue
    if (ch === '{' || ch === '[') stack.push(ch)
    else if (ch === '}' || ch === ']') stack.pop()
  }
  // 如果字符串里还没关闭，先加引号
  let out = s
  if (inStr) out += '"'
  // 按栈倒序补右括号
  while (stack.length) {
    const open = stack.pop()!
    out += open === '{' ? '}' : ']'
  }
  return out
}
