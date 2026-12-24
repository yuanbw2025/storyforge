import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { normalizeOpenAIBaseUrl } from '../openai-endpoint'
/**
 * NS-5 · Embedding 适配器 — 语义检索通道的唯一出口。
 *
 * 走 OpenAI 兼容 /embeddings 端点（{model, input:[...]} → {data:[{embedding:[...]}]}）。
 * 批量嵌入（一次多段省往返）；带超时与取消；消耗记到 'retrieval.embed' 分类。
 * 失败抛错由调用方决定降级——绝不污染主流程。
 */
import type { EmbeddingConfig } from '../../types'
import { IS_MODEL_DISABLED_BUILD, assertGenerationAvailable } from '../../showcase/policy'
import { recordUsage } from '../usage-log'
import { estimateTokens } from '../context-budget'

/** 当前向量所属连接标识（模型、端点及凭据作用域隔离；旧标签只作不可复用缓存）。 */
export function embeddingModelTag(cfg: EmbeddingConfig): string {
  return `embedding-v2:${bytesToHex(sha256(new TextEncoder().encode(JSON.stringify([cfg.provider, cfg.model, normalizeOpenAIBaseUrl(cfg.baseUrl).baseUrl, cfg.apiKey]))))}`
}

/** 配置是否可用于真正发起嵌入调用。 */
export function isEmbeddingReady(cfg: EmbeddingConfig | null | undefined): cfg is EmbeddingConfig {
  return !IS_MODEL_DISABLED_BUILD && !!(cfg && cfg.provider !== 'codex' && cfg.enabled && cfg.baseUrl && cfg.model && (cfg.apiKey || cfg.provider === 'ollama'))
}

const EMBED_TIMEOUT_MS = 60_000

/**
 * 批量把文本嵌成向量。返回与 input 等长、同序的向量数组。
 * 任一失败抛错（调用方据此降级到纯关键词）。
 */
export async function embedTexts(
  texts: string[],
  cfg: EmbeddingConfig,
  projectId?: number | null,
  signal?: AbortSignal,
): Promise<number[][]> {
  assertGenerationAvailable()
  if (cfg.provider === 'codex') throw new SfProjectCopyError("/source_5a9aaad5d3053cbf1e5290bd", 'Codex 本机订阅连接不提供向量嵌入；请配置独立的 Embedding API。')
  if (!texts.length) return []
  signal?.throwIfAborted()
  const baseUrl = cfg.baseUrl.replace(/\/+$/, '')
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  if (signal) signal.addEventListener('abort', onAbort, { once: true })
  const timer = setTimeout(() => controller.abort(), EMBED_TIMEOUT_MS)
  try {
    const res = await fetch(`${baseUrl}/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify({ model: cfg.model, input: texts }),
      signal: controller.signal,
    })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw ((sfErrorP02, sfErrorP12) => new SfProjectCopyError("/source_44d8269a2cb55ac04bb0cb0f", `embedding HTTP ${sfErrorP02}: ${sfErrorP12}`, {p0: sfErrorP02, p1: sfErrorP12}))(`${(res.status)}`, `${(body.slice(0, 200))}`)
    }
    const json: unknown = await res.json()
    const data = json && typeof json === 'object' && 'data' in json ? json.data : undefined
    if (!Array.isArray(data) || data.length !== texts.length) {
      throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_062ef68a1b28f86e25b26b0d", `embedding 返回条数不符：期望 ${sfErrorP0}，实得 ${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(texts.length)}`, `${(Array.isArray(data) ? data.length : 0)}`)
    }
    // 整批未提供 index 时按响应顺序兼容；一旦提供，必须是完整的一一映射。
    const rows: unknown[] = data
    const indexed = rows.some(row => row != null && typeof row === 'object' && 'index' in row)
    const out: number[][] = new Array(texts.length)
    const seen = new Set<number>()
    let dimensions = 0
    for (const [position, row] of rows.entries()) {
      if (!row || typeof row !== 'object' || !('embedding' in row)) throw new SfProjectCopyError("/source_eddb10d52bdb404764cd22b4", 'embedding 响应条目无效')
      const vec = row.embedding
      if (!Array.isArray(vec) || !vec.length) throw new SfProjectCopyError("/source_f51dd59f9885ce7e2e990f24", 'embedding 向量为空')
      for (const value of vec) {
        if (typeof value !== 'number' || !Number.isFinite(value)) throw new SfProjectCopyError("/source_2e5c9ccdf0c0ddcec95927fd", 'embedding 向量必须由有限数值组成')
      }
      if (dimensions && vec.length !== dimensions) throw new SfProjectCopyError("/source_24e07db27e36c064650efb64", 'embedding 向量维度不一致')
      dimensions = vec.length
      const at = indexed ? ('index' in row ? row.index : undefined) : position
      if (typeof at !== 'number' || !Number.isInteger(at) || at < 0 || at >= texts.length || seen.has(at)) {
        throw new SfProjectCopyError("/source_b894b019c60f2cb45a3a2338", 'embedding index 必须为范围内、不重复且完整的整数')
      }
      seen.add(at)
      out[at] = vec
    }
    // 消耗记账（嵌入只有输入，无输出）
    const inputTokens = texts.reduce((s, t) => s + estimateTokens(t), 0)
    void recordUsage({
      projectId: projectId ?? null,
      timestamp: Date.now(),
      category: 'retrieval.embed',
      provider: cfg.provider,
      model: cfg.model,
      taskKind: 'analysis',
      inputTokens,
      outputTokens: 0,
    })
    return out
  } finally {
    clearTimeout(timer)
    if (signal) signal.removeEventListener('abort', onAbort)
  }
}
