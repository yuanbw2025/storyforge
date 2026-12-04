import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { ChatMessage, ForeshadowType } from '../../types'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'

export interface RunOptions {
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
  const tpl = usePromptStore.getState().getActive('foreshadow.generate')
  const { messages } = renderPrompt(tpl, {
    projectName,
    genres: genre,
    worldContext,
    characters: characterContext,
    existingForeshadows,
    hasNoForeshadows: existingForeshadows ? '' : '1',
  }, options)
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

const FORESHADOW_STRICT_PROTOCOL_V1 = `

【HARNESS-72 严格输出协议】
只输出一个 JSON 对象，不得输出 Markdown 围栏、解释或其它文字：
{"foreshadows":[{"name":"伏笔名称","type":"chekhov|prophecy|symbol|character|dialogue|environment|timeline|red-herring|parallel|callback","description":"完整描述，包含埋设思路与回收承诺"}]}

foreshadows 可以为空数组，最多 12 项。每项只能有 name、type、description 三个字段；名称不得与登记的已有伏笔重复。不要输出状态、章节 ID、owner ID 或数据库字段；所有候选都由系统固定为 planned，章节关联由作者之后设置。`

export function buildForeshadowSuggestionMessagesV1(input: {
  projectName: string
  genre: string
  worldContext: string
  characterContext: string
  existingForeshadows: string
  options?: RunOptions
}): ChatMessage[] {
  const messages = buildForeshadowSuggestPrompt(
    input.projectName,
    input.genre,
    input.worldContext,
    input.characterContext,
    input.existingForeshadows,
    input.options,
  )
  const firstSystem = messages.findIndex(message => message.role === 'system')
  if (firstSystem >= 0) {
    messages[firstSystem] = {
      ...messages[firstSystem],
      content: `${messages[firstSystem].content}${FORESHADOW_STRICT_PROTOCOL_V1}`,
    }
  } else {
    messages.unshift({ role: 'system', content: FORESHADOW_STRICT_PROTOCOL_V1.trim() })
  }
  return messages
}

export function readForeshadowSuggestionPromptTemplateSnapshotV1() {
  const template = usePromptStore.getState().getActive('foreshadow.generate')
  return {
    moduleKey: template.moduleKey,
    systemPrompt: template.systemPrompt,
    userPromptTemplate: template.userPromptTemplate,
    variables: template.variables,
    modelOverride: template.modelOverride ?? null,
    examples: template.examples ?? null,
    parameters: template.parameters ?? null,
    strictProtocol: FORESHADOW_STRICT_PROTOCOL_V1,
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
export function buildForeshadowStructurePrompt(text: string): ChatMessage[] {
  const system = `你是一个文本结构化助手。用户提供了一段 AI 生成的伏笔建议文本，请把其中每一个伏笔拆分为结构化条目，输出纯 JSON 数组（不要 markdown 代码块，不要解释）：
[{ "name": "伏笔名称", "type": "类型代码", "description": "伏笔描述（含埋设方式与回收建议，尽量完整保留原文要点）" }]

type 只能是以下之一（按伏笔性质选最贴切的）：
chekhov(契诃夫之枪/早埋后用的关键物品或信息) / prophecy(预言暗示) / symbol(象征意象) / character(角色伏笔) / dialogue(对话伏笔) / environment(环境伏笔) / timeline(时间线伏笔) / red-herring(红鲱鱼误导) / parallel(平行伏笔) / callback(回调呼应)
无法判断时用 chekhov。

请完整提取文本中的每一个伏笔，不要遗漏，不要合并。`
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
