import { copyStateFieldsErrorIdentity, renderStateFieldsErrorIdentity, type StateFieldsErrorIdentity, type StateFieldBaseErrorKey } from '../../i18n/state-card-source'
import type { MessageParams } from '../../i18n/types'
/**
 * 状态表 — 跟踪角色/地点/物品/势力的当前状态
 * 每个实体一张状态卡，包含多个字段（key-value）
 * 章节完成后可 AI 自动提取变更 diff，用户审核后写入
 */

export type StateCategory = 'character' | 'location' | 'item' | 'faction' | 'event'

export const STATE_CATEGORY_LABELS: Record<StateCategory, string> = {
  character: '角色',
  location:  '地点',
  item:      '物品',
  faction:   '势力',
  event:     '事件',
}

/** 状态卡的单个字段 */
export interface StateField {
  key: string    // 如"位置"、"状态"、"持有物"
  value: string  // 如"长安"、"受伤"、"残破令牌"
}

/** 一张实体状态卡 */
export interface StateCard {
  id?: number
  projectId: number
  category: StateCategory
  entityName: string
  /** JSON 序列化的 StateField[]，DB 存储为字符串 */
  fields: string
  /** 最后修改此卡的章节 ID */
  lastChapterId?: number
  createdAt: number
  updatedAt: number
}

/** Diff 单条变更（不持久化，仅用于 UI 审核） */
export interface StateDiffItem {
  entityName: string
  category: StateCategory
  field: string
  oldValue: string | null
  newValue: string
}

// ── 工具函数 ──

/** Invalid data stays in storage until the author explicitly repairs it. */
export class StateFieldsParseError extends Error {
  readonly identity?: StateFieldsErrorIdentity
  constructor(message: string, identity?: StateFieldsErrorIdentity, readonly cause?: unknown) {
    super(message)
    this.name = 'StateFieldsParseError'
    this.identity = identity ? copyStateFieldsErrorIdentity(identity) : undefined
  }
}

function failStateField(key: StateFieldBaseErrorKey, params?: MessageParams): never {
  const identity = copyStateFieldsErrorIdentity({ kind: 'message', key, params })
  throw new StateFieldsParseError(renderStateFieldsErrorIdentity(identity), identity)
}

function assertStateFields(value: unknown): asserts value is StateField[] {
  if (!Array.isArray(value)) failStateField('errorArray')
  for (let index = 0; index < value.length; index++) {
    const field = value[index]
    if (!field || typeof field !== 'object' || Array.isArray(field)) {
      failStateField('errorItem', { index: index + 1 })
    }
    if (typeof field.key !== 'string' || typeof field.value !== 'string') {
      failStateField('errorFieldTypes', { index: index + 1 })
    }
  }
}

/** Strict reader: never convert malformed records into an apparently empty list. */
export function parseFields(fieldsJson: unknown): StateField[] {
  if (typeof fieldsJson !== 'string') failStateField('errorJSONText')
  let parsed: unknown
  try { parsed = JSON.parse(fieldsJson) }
  catch { failStateField('errorJSONInvalid') }
  assertStateFields(parsed)
  return parsed
}

/** Registry write validation also accepts the structured array before JSON storage. */
export function validateStateFields(value: unknown): void {
  if (typeof value === 'string') parseFields(value)
  else assertStateFields(value)
}

/** UI inspection is explicit about corruption; failure never means an empty card. */
export function inspectStateFields(value: unknown):
  | { ok: true; fields: StateField[] }
  | { ok: false; error: string } {
  try { return { ok: true, fields: parseFields(value) } }
  catch (error) {
    if (!(error instanceof StateFieldsParseError)) throw error
    return { ok: false, error: error.message }
  }
}

/** Add identity to recoverable context failures without logging field contents. */
export function readStateCardFields(card: { entityName?: unknown; fields?: unknown }): StateField[] {
  try { return parseFields(card.fields) }
  catch (error) {
    if (!(error instanceof StateFieldsParseError)) throw error
    if (!error.identity) throw error
    const identity: StateFieldsErrorIdentity = { kind: 'card', name: typeof card.entityName === 'string' ? card.entityName : undefined, detail: error.identity }
    throw new StateFieldsParseError(renderStateFieldsErrorIdentity(identity), identity, error)
  }
}

/** 将 StateField[] 序列化为 JSON 字符串 */
export function stringifyFields(fields: StateField[]): string {
  return JSON.stringify(fields)
}

export function prepareAuthoredStateFields(fields: StateField[]): StateField[] | null {
  const active = fields.filter(field => field.key.trim() || field.value.trim())
  return active.some(field => !field.key.trim()) ? null : active
}

export function stateFieldsOriginalText(fields: unknown): string {
  return typeof fields === 'string' ? fields : JSON.stringify(fields, null, 2) ?? ''
}

export interface StateContextPresentation {
  title: string
  categoryLabels: Readonly<Record<StateCategory, string>>
}
export interface StateSelectiveContextPresentation extends StateContextPresentation {
  selectiveTitle: string
}

export function formatStateCardContext(cards: StateCard[], presentation?: StateContextPresentation): string {
  if (!cards.length) return ''
  const grouped = new Map<StateCategory, StateCard[]>()
  for (const card of cards) {
    const group = grouped.get(card.category) ?? []
    group.push(card)
    grouped.set(card.category, group)
  }
  const parts = [presentation?.title ?? '【当前状态表】']
  for (const [category, group] of grouped) {
    parts.push(`\n[${(presentation?.categoryLabels ?? STATE_CATEGORY_LABELS)[category]}]`)
    for (const card of group) parts.push(`- ${card.entityName} | ${readStateCardFields(card).map(field => `${field.key}：${field.value}`).join(' | ')}`)
  }
  return parts.join('\n')
}

/** Apply the native organization focus rules to the current Work’s cards. */
export function selectStateCardContextV1(cards: StateCard[], referenceText: string, extraIds?: readonly number[], presentation?: StateSelectiveContextPresentation) {
  if (!cards.length) {
    console.log('[StateCard] buildSelectiveStateContext: 无状态卡')
    return { text: '', matchedIds: [], allIds: [] }
  }

  const allIds = cards.map(c => c.id!).filter(Boolean)
  const refLower = referenceText.toLowerCase()
  const extraSet = new Set(extraIds || [])

  // 匹配规则：实体名出现在参考文本中，或者字段值中有关键词出现在参考文本中
  const matched: StateCard[] = []
  const matchedIds: number[] = []

  for (const card of cards) {
    // 强制包含用户手动勾选的
    if (card.id && extraSet.has(card.id)) {
      matched.push(card)
      matchedIds.push(card.id)
      continue
    }

    // 实体名匹配
    if (refLower.includes(card.entityName.toLowerCase())) {
      matched.push(card)
      if (card.id) matchedIds.push(card.id)
      continue
    }

    // 字段值匹配（如位置名、物品名等出现在文本中）
    const fields = readStateCardFields(card)
    const fieldMatch = fields.some(f =>
      f.value.length >= 2 && refLower.includes(f.value.toLowerCase())
    )
    if (fieldMatch) {
      matched.push(card)
      if (card.id) matchedIds.push(card.id)
    }
  }

  // 如果匹配为空，回退到全量注入
  if (matched.length === 0) {
    console.log('[StateCard] selectiveContext: 无匹配，回退全量注入', cards.length, '张')
    return { text: formatStateCardContext(cards, presentation), matchedIds: allIds, allIds }
  }

  console.log(`[StateCard] selectiveContext: 匹配 ${matched.length}/${cards.length} 张卡片`)

  const grouped = new Map<StateCategory, StateCard[]>()
  for (const c of matched) {
    const list = grouped.get(c.category) || []
    list.push(c)
    grouped.set(c.category, list)
  }

  const parts: string[] = [presentation?.selectiveTitle ?? '【当前状态表（按需召回）】']
  for (const [cat, catCards] of grouped) {
    parts.push(`\n[${(presentation?.categoryLabels ?? STATE_CATEGORY_LABELS)[cat]}]`)
    for (const card of catCards) {
      const fields = readStateCardFields(card)
      const fieldStr = fields.map(f => `${f.key}：${f.value}`).join(' | ')
      parts.push(`- ${card.entityName} | ${fieldStr}`)
    }
  }

  return { text: parts.join('\n'), matchedIds, allIds }
}
