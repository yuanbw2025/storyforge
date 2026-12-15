/**
 * AI 消耗统计 — 持久化每次 AI 调用的 token 用量与费用
 *
 * 在 AI 调用链路（client.ts streamChat/chat）的唯一出口记录，按「消耗类型」分类。
 * 类型来源于各 AI 行为的 moduleKey（如 chapter.content / worldview.dimension），
 * 映射为友好中文标签展示。
 */
import { db } from '../db/schema'
import type { AIProvider } from '../types'
import type { AITaskKind } from './task-routing'

/** 一条 AI 消耗记录 */
export interface AIUsageEntry {
  id?: number
  projectId?: number | null
  timestamp: number
  /** 消耗类型标识（moduleKey 或显式 category，如 'chapter.content'） */
  category: string
  /** 实际发出请求的 provider。 */
  provider: AIProvider
  model: string
  /** 统一任务路由分类；显式请求未进入任务路由时为 null。 */
  taskKind: AITaskKind | null
  inputTokens: number
  outputTokens: number
  /** 计算所得费用（美元） */
  costUsd: number | null
}

export type AIUsageClearTarget = { kind: 'device' } | { kind: 'project'; projectId: number }

export interface AIUsageClearReceiptV1 {
  operationId: string
  actorKey: string
  expiresAt: number
  target: { kind: 'device' } | { kind: 'project'; projectId: number; workspaceUid: string }
  revision: string
  clearedEntries: number
  clearedAt: number
}

export function readAIUsageEntries(input: { projectId?: number | null; since?: number } = {}) {
  const ordered = input.since === undefined
    ? db.aiUsageLog.orderBy('timestamp').reverse()
    : db.aiUsageLog.where('timestamp').aboveOrEqual(input.since).reverse()
  return (input.projectId == null ? ordered : ordered.filter(entry => entry.projectId === input.projectId)).toArray()
}

function usageRecords(projectId?: number | null) {
  return projectId == null ? db.aiUsageLog.toCollection() : db.aiUsageLog.where('projectId').equals(projectId)
}

export function readAIUsageRecordKeys(projectId?: number | null) {
  return usageRecords(projectId).primaryKeys()
}

export function clearAIUsageEntries(projectId?: number | null) {
  return usageRecords(projectId).delete()
}

export function summarizeAIUsage(entries: readonly AIUsageEntry[]) {
  return entries.reduce((total, entry) => {
    total.input += entry.inputTokens
    total.output += entry.outputTokens
    total.usd += entry.costUsd ?? 0
    total.count += 1
    total.unpricedCount += Number(entry.costUsd == null)
    return total
  }, { input: 0, output: 0, usd: 0, count: 0, unpricedCount: 0 })
}

// ── 消耗类型 → 友好标签 + 配色 ────────────────────────────────

interface CategoryMeta { label: string; color: string }
type UsageCopy = ReturnType<typeof import('../../i18n/project-copy-value').readPreparedProjectCopy>
type CategoryEntry = { label: (copy: UsageCopy) => string; color: string }

/** moduleKey 前缀 → 类型标签。未命中归「其他」。 */
const CATEGORY_RULES: Array<{ test: (k: string) => boolean; meta: CategoryEntry }> = [
  { test: k => k.startsWith('chapter.content') || k.startsWith('chapter.continue'), meta: { label: copy => copy.text('/source_df122bf937d0c97f57228cf9'), color: '#6E8BdE' } },
  { test: k => k.startsWith('chapter.'), meta: { label: copy => copy.text('/source_5e037458a9c4474ae16c4cd7'), color: '#7BA0C8' } },
  { test: k => k.startsWith('outline.'), meta: { label: copy => copy.text('/source_1023df59861bc201d8847366'), color: '#C8956E' } },
  { test: k => k.startsWith('detail.'), meta: { label: copy => copy.text('/source_dd452055696ddcd2f298f7e5'), color: '#C8A86E' } },
  { test: k => k.startsWith('worldview.'), meta: { label: copy => copy.text('/source_e0ac1d43f17dd3d245b5676f'), color: '#5EA88A' } },
  { test: k => k.startsWith('story.timeline'), meta: { label: copy => copy.text('/source_9d960a885db9f5c09111d885'), color: '#9B8BC0' } },
  { test: k => k.startsWith('story.'), meta: { label: copy => copy.text('/source_4db803a0decdf5836c8c1eec'), color: '#7B9BC0' } },
  { test: k => k.startsWith('rules.'), meta: { label: copy => copy.text('/source_9fbb921b2c4f2035870b6c1b'), color: '#B0926E' } },
  { test: k => k.startsWith('character.'), meta: { label: copy => copy.text('/source_0932e02c28cdf1e2d46b4d1f'), color: '#B06B9B' } },
  { test: k => k.startsWith('foreshadow.'), meta: { label: copy => copy.text('/source_7457de28651293b796efae6e'), color: '#6EB0A8' } },
  { test: k => k.startsWith('storyArc') || k.startsWith('story-arc'), meta: { label: copy => copy.text('/source_3099da1b2fd437e3b2322ab3'), color: '#8BA86E' } },
  { test: k => k.startsWith('state.extract'), meta: { label: copy => copy.text('/source_50a35199eb951987c6783d20'), color: '#C07B7B' } },
  { test: k => k.startsWith('fact.extract'), meta: { label: copy => copy.text('/source_6eb91d9110f5d4cf505ddee9'), color: '#7B9BC0' } },
  { test: k => k.startsWith('retrieval.embed'), meta: { label: copy => copy.text('/source_1082e7dc7f68ba438c272cc8'), color: '#6EA8B0' } },
  { test: k => k.startsWith('inventory'), meta: { label: copy => copy.text('/source_0235ab201c7a0b7611846adb'), color: '#C09B6E' } },
  { test: k => k.startsWith('relation'), meta: { label: copy => copy.text('/source_986a5400ea44ebad82ad5a0d'), color: '#9B6EB0' } },
  { test: k => k.startsWith('scene.verify'), meta: { label: copy => copy.text('/source_8bc906f2a5e7781e01c7f531'), color: '#6E9BC0' } },
  { test: k => k.startsWith('agent.'), meta: { label: copy => copy.text('/source_0e1bae54fc323ea472f1c4c0'), color: '#6E8FA8' } },
  { test: k => k.startsWith('review') || k.startsWith('readability'), meta: { label: copy => copy.text('/source_4dde98a93e01a7ae77c38455'), color: '#A88B5E' } },
  { test: k => k.startsWith('codex'), meta: { label: copy => copy.text('/source_3bd0346aae4f3a195d9196c3'), color: '#5E9BA8' } },
  { test: k => k.startsWith('summary'), meta: { label: copy => copy.text('/source_2834cf755087f50d8d353566'), color: '#8B8B8B' } },
  { test: k => k.startsWith('inspiration'), meta: { label: copy => copy.text('/source_1395d809448e11a094a2c1d4'), color: '#C0A05E' } },
  { test: k => k.startsWith('world-group'), meta: { label: copy => copy.text('/source_57024cca04e09217b21ccc69'), color: '#5EA8A0' } },
  { test: k => k.startsWith('import'), meta: { label: copy => copy.text('/source_a3edf2868c6847e5383dcff9'), color: '#8B7BB0' } },
  { test: k => k.startsWith('reference') || k.startsWith('master'), meta: { label: copy => copy.text('/source_8cf96513736c1f70c9190777'), color: '#A07B8B' } },
  { test: k => k === 'test', meta: { label: copy => copy.text('/source_200f465659c179b32a7b0649'), color: '#888888' } },
]

const OTHER_META: CategoryEntry = { label: copy => copy.text('/source_a49c2b845353beef18d2328c'), color: '#999999' }

export function categoryMeta(category: string | undefined, copy: UsageCopy): CategoryMeta {
  const meta = (category ? CATEGORY_RULES.find(rule => rule.test(category))?.meta : undefined) ?? OTHER_META
  return { label: meta.label(copy), color: meta.color }
}

// ── 价格表（每 1M token 的美元单价；按模型名子串匹配，估算值，可在页面调汇率） ──

export interface ModelPrice { input: number; output: number }

/**
 * Versioned engineering estimate catalog. These figures are not a provider
 * invoice: production must bind the provider/model pair and make the author
 * confirm a snapshot before any paid Build starts.
 */
export const AI_MODEL_PRICE_CATALOG_VERSION_V1 = 'storyforge-ai-price-catalog-2026-09-09' as const
export const AI_MODEL_PRICE_CATALOG_AS_OF_V1 = '2026-09-09' as const

const MODEL_PRICING: Array<{ match: (m: string) => boolean; price: ModelPrice }> = [
  { match: m => /^gemini-3\.5-flash$/i.test(m), price: { input: 1.5, output: 9.0 } },
  { match: m => /gemini.*flash/i.test(m), price: { input: 0.3, output: 2.5 } },
  { match: m => /gemini/i.test(m), price: { input: 1.6, output: 6.0 } },        // 截图：$1.6/1M 输入
  { match: m => /gpt-4o-mini|4o-mini/i.test(m), price: { input: 0.15, output: 0.6 } },
  { match: m => /gpt-4o|gpt-4\.1/i.test(m), price: { input: 2.5, output: 10 } },
  { match: m => /o1|o3/i.test(m), price: { input: 15, output: 60 } },
  { match: m => /claude.*haiku/i.test(m), price: { input: 0.8, output: 4 } },
  { match: m => /claude.*opus/i.test(m), price: { input: 15, output: 75 } },
  { match: m => /claude/i.test(m), price: { input: 3, output: 15 } },
  { match: m => /^deepseek-v4-pro$/i.test(m), price: { input: 0.435, output: 0.87 } },
  { match: m => /^deepseek-v4-flash$/i.test(m), price: { input: 0.14, output: 0.28 } },
  // NVIDIA NIM 上的同名模型使用免费开发端点和平台限速，不能套用 DeepSeek 直连价格。
  { match: m => /^deepseek-(chat|reasoner)$/i.test(m), price: { input: 0.14, output: 0.28 } },
  { match: m => /qwen|通义/i.test(m), price: { input: 0.5, output: 2 } },
  { match: m => /kimi|moonshot/i.test(m), price: { input: 1, output: 3 } },
  { match: m => /doubao|豆包/i.test(m), price: { input: 0.3, output: 1 } },
]

const DEFAULT_PRICE: ModelPrice = { input: 1.0, output: 3.0 }

export function modelPrice(model: string): ModelPrice {
  return MODEL_PRICING.find(p => p.match(model || ''))?.price ?? DEFAULT_PRICE
}

/**
 * Returns null when StoryForge has no explicit price entry. Creative evidence
 * must not present the generic estimate as if it were the provider's bill.
 */
export function knownModelPrice(model: string): ModelPrice | null {
  return MODEL_PRICING.find(p => p.match(model || ''))?.price ?? null
}

/**
 * Only these provider-owned model IDs may use the built-in author-facing
 * quote. Keep this deliberately narrower than MODEL_PRICING: that legacy
 * table also powers best-effort usage displays, while a production preflight
 * must fail closed when a new alias/version has not been reviewed.
 */
const PROVIDER_MODEL_PRICE_IDS: Partial<Record<AIProvider, ReadonlySet<string>>> = {
  deepseek: new Set([
    'deepseek-v4-flash', 'deepseek-v4-pro', 'deepseek-chat', 'deepseek-reasoner',
  ]),
  openai: new Set([
    'gpt-4o-mini', 'gpt-4o', 'gpt-4.1', 'gpt-4.1-2025-04-14', 'o1', 'o3',
  ]),
  qwen: new Set(['qwen-max', 'qwen-plus']),
  doubao: new Set(['doubao-1-5-pro-32k-250115']),
  gemini: new Set([
    'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro',
    'gemini-3.1-flash-lite', 'gemini-3.1-pro-preview', 'gemini-3.5-flash',
    'gemini-3.5-flash-lite', 'gemini-3.7-flash',
  ]),
  kimi: new Set(['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k']),
  claude: new Set([
    'claude-3-haiku-20240307', 'claude-3-opus-20240229', 'claude-3-5-haiku-20241022',
    'claude-3-5-sonnet-20240620', 'claude-3-5-sonnet-20241022',
    'claude-3-7-sonnet-20250219', 'claude-sonnet-4-20250514', 'claude-opus-4-20250514',
  ]),
}

/**
 * Provider-aware lookup used for author-facing production quotes. A model name
 * alone is insufficient because OpenAI-compatible gateways can expose the same
 * model under a different commercial contract.
 */
export function knownProviderModelPrice(
  provider: AIProvider,
  model: string,
): ModelPrice | null {
  const normalizedModel = model.trim()
  const ids = PROVIDER_MODEL_PRICE_IDS[provider]
  if (!ids?.has(normalizedModel)) return null
  const price = knownModelPrice(normalizedModel)
  return price ? { ...price } : null
}

/** 按 token 数 + 模型计算美元费用 */
export function computeCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const p = modelPrice(model)
  return (inputTokens / 1_000_000) * p.input + (outputTokens / 1_000_000) * p.output
}

export function computeKnownCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number | null {
  const p = knownModelPrice(model)
  return p
    ? (inputTokens / 1_000_000) * p.input + (outputTokens / 1_000_000) * p.output
    : null
}

// ── 汇率（美元→人民币），可在页面调整，存 localStorage ──

const RATE_KEY = 'sf-usd-cny-rate'
const RATE_CHANGED = 'storyforge-usage-exchange-rate-changed'
const DEFAULT_RATE = 7.2

export function getUsdCnyRate(): number {
  const v = Number(localStorage.getItem(RATE_KEY))
  return Number.isFinite(v) && v > 0 ? v : DEFAULT_RATE
}
export function setUsdCnyRate(rate: number) {
  localStorage.setItem(RATE_KEY, String(rate))
  window.dispatchEvent(new Event(RATE_CHANGED))
}

export function subscribeUsdCnyRate(update: () => void): () => void {
  const onStorage = (event: StorageEvent) => { if (event.key === RATE_KEY || event.key === null) update() }
  window.addEventListener(RATE_CHANGED, update)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(RATE_CHANGED, update)
    window.removeEventListener('storage', onStorage)
  }
}

// ── 记录入口（client.ts 在拿到 usage 后调用，失败静默不影响主流程） ──

let _enabled = true
export function setUsageLoggingEnabled(on: boolean) { _enabled = on }

export async function recordUsage(entry: Omit<AIUsageEntry, 'id' | 'costUsd'> & { costUsd?: number }): Promise<void> {
  if (!_enabled) return
  try {
    const costUsd = entry.provider === 'codex' ? null : entry.costUsd ?? computeCostUsd(entry.model, entry.inputTokens, entry.outputTokens)
    await db.aiUsageLog.add({ ...entry, costUsd })
  } catch (err) {
    console.warn('[UsageLog] 记录失败（不影响生成）:', err)
  }
}
