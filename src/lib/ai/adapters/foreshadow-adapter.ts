import { getLang, type LangCode } from '../../../i18n'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { ChatMessage, ForeshadowType } from '../../types'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'

export interface RunOptions {
  locale?: LangCode
  parameterValues?: Record<string, unknown>
  overrides?: { systemPrompt?: string; userPromptTemplate?: string }
}

export function buildForeshadowSuggestPrompt(
  projectName: string,
  genre: string,
  worldContext: string,
  characterContext: string,
  existingForeshadows: string,
  options?: RunOptions,
): ChatMessage[] {
  const locale = options?.locale ?? getLang()
  const tpl = usePromptStore.getState().getActive('foreshadow.generate', locale)
  const { messages } = renderPrompt(tpl, {
    projectName,
    genres: genre,
    worldContext,
    characters: characterContext,
    existingForeshadows,
    hasNoForeshadows: existingForeshadows ? '' : '1',
  }, { ...options, locale })
  return messages
}

// ── 把 AI 自由文本建议结构化为可入库的伏笔条目（用 AI 解析，不用正则） ──

const VALID_FORESHADOW_TYPES: ForeshadowType[] = [
  'chekhov', 'prophecy', 'symbol', 'character', 'dialogue',
  'environment', 'timeline', 'red-herring', 'parallel', 'callback',
]

export interface StructuredForeshadow {
  name: string
  type: ForeshadowType
  description: string
}

function foreshadowProtocol(locale: LangCode) {
  return getProjectCopy(locale).text('/source_45062e0dfcc0a8d985a57305')
}

export function buildForeshadowSuggestionMessagesV1(input: {
  projectName: string
  genre: string
  worldContext: string
  characterContext: string
  existingForeshadows: string
  options?: RunOptions
}): ChatMessage[] {
  const locale = input.options?.locale ?? getLang()
  const protocol = foreshadowProtocol(locale)
  const messages = buildForeshadowSuggestPrompt(
    input.projectName,
    input.genre,
    input.worldContext,
    input.characterContext,
    input.existingForeshadows,
    { ...input.options, locale },
  )
  const firstSystem = messages.findIndex(message => message.role === 'system')
  if (firstSystem >= 0) {
    messages[firstSystem] = {
      ...messages[firstSystem],
      content: `${messages[firstSystem].content}${protocol}`,
    }
  } else {
    messages.unshift({ role: 'system', content: protocol.trim() })
  }
  return messages
}

export function readForeshadowSuggestionPromptTemplateSnapshotV1(locale: LangCode = getLang()) {
  const template = usePromptStore.getState().getActive('foreshadow.generate', locale)
  return {
    moduleKey: template.moduleKey,
    systemPrompt: template.systemPrompt,
    userPromptTemplate: template.userPromptTemplate,
    variables: template.variables,
    modelOverride: template.modelOverride ?? null,
    examples: template.examples ?? null,
    parameters: template.parameters ?? null,
    strictProtocol: foreshadowProtocol(locale),
  }
}

export function parseForeshadowSuggestionsStrictV1(
  raw: string,
  existingNames: readonly string[],
): StructuredForeshadow[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.trim())
  } catch {
    throw new SfProjectCopyError("/source_6d85e99087a31ebfba0577f9", '伏笔建议输出不是严格 JSON。')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_4b9f1695c91eff30ca924427", '伏笔建议输出必须是 JSON 对象。')
  }
  const root = parsed as Record<string, unknown>
  if (Object.keys(root).length !== 1 || !Object.prototype.hasOwnProperty.call(root, 'foreshadows')) {
    throw new SfProjectCopyError("/source_1db80bf037ed8da158c156db", '伏笔建议根字段不在允许闭集。')
  }
  if (!Array.isArray(root.foreshadows) || root.foreshadows.length > 12) {
    throw new SfProjectCopyError("/source_d1991be9c482c03107173a85", '伏笔建议必须包含 0 到 12 个条目。')
  }
  const used = new Set(existingNames.map(name => name.trim().toLocaleLowerCase()).filter(Boolean))
  return root.foreshadows.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_07077e1ed188632fdd30ccd1", `伏笔候选 ${sfErrorP04} 不是对象。`, {p0: sfErrorP04}))(`${(index + 1)}`)
    }
    const row = value as Record<string, unknown>
    const keys = ['name', 'type', 'description'] as const
    if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key as typeof keys[number]))) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_882bade1e7e3321caeaa89e8", `伏笔候选 ${sfErrorP03} 字段不在允许闭集。`, {p0: sfErrorP03}))(`${(index + 1)}`)
    }
    if (typeof row.name !== 'string' || row.name !== row.name.trim() || !row.name || row.name.length > 120
      || typeof row.description !== 'string' || row.description !== row.description.trim()
      || !row.description || row.description.length > 8_000
      || typeof row.type !== 'string' || !VALID_FORESHADOW_TYPES.includes(row.type as ForeshadowType)) {
      throw ((sfErrorP02) => new SfProjectCopyError("/source_eeb635bd69dce41055f9be72", `伏笔候选 ${sfErrorP02} 字段类型、长度或枚举无效。`, {p0: sfErrorP02}))(`${(index + 1)}`)
    }
    const normalizedName = row.name.toLocaleLowerCase()
    if (used.has(normalizedName)) throw ((sfErrorP0) => new SfProjectCopyError("/source_2b38189c02c41a6d33a6ec3a", `伏笔候选 ${sfErrorP0} 名称与已有或本批伏笔重复。`, {p0: sfErrorP0}))(`${(index + 1)}`)
    used.add(normalizedName)
    return { name: row.name, type: row.type as ForeshadowType, description: row.description }
  })
}

/** 构建"把伏笔建议文本拆成结构化 JSON"的二次解析 prompt */
export function buildForeshadowStructurePrompt(text: string, locale: LangCode = getLang()): ChatMessage[] {
  const system = getProjectCopy(locale).text('/source_5d88a20b3615c7c9a3a37210')
  return [
    { role: 'system', content: system },
    { role: 'user', content: text },
  ]
}

/** 解析结构化输出 */
export function parseForeshadowStructured(raw: string): StructuredForeshadow[] {
  const trimmed = raw.trim()
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  let jsonStr = fence ? fence[1].trim() : trimmed
  const start = jsonStr.indexOf('[')
  const end = jsonStr.lastIndexOf(']')
  if (start >= 0 && end > start) jsonStr = jsonStr.slice(start, end + 1)
  try {
    const arr = JSON.parse(jsonStr)
    if (!Array.isArray(arr)) return []
    return arr
      .map((f: Record<string, unknown>): StructuredForeshadow => ({
        name: String(f.name || '').trim(),
        type: VALID_FORESHADOW_TYPES.includes(f.type as ForeshadowType) ? (f.type as ForeshadowType) : 'chekhov',
        description: String(f.description || '').trim(),
      }))
      .filter(f => f.name)
  } catch {
    return []
  }
}
