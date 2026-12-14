import type { LangCode } from '../../i18n/catalog'
import {
  formatProjectCopyText, ProjectCopyText, projectCopyParts, readPreparedProjectCopy,
  type ProjectCopyFragment, type ProjectCopyTransferNodeV1,
} from '../../i18n/project-copy-value'

/**
 * AI 连接日志系统
 * 记录所有 API 调用的详细信息，方便排错
 */

export interface TokenUsage {
  inputTokens: number
  outputTokens: number
  totalTokens: number
}

export interface AILogEntry {
  id: string
  timestamp: number
  type: 'test' | 'chat' | 'stream'
  provider: string
  url: string
  model: string
  status: 'pending' | 'success' | 'error'
  statusCode?: number
  errorMessage?: string
  responseBody?: string
  responseSummary?: string
  duration?: number
  usage?: TokenUsage
}

/**
 * 仅在内存中伴随日志存在的脱敏上下文；这些值不会进入 AILogEntry，
 * 因而不会被日志面板、格式化输出或未来的导出逻辑读取。
 */
export interface AILogRedactionContext {
  sensitiveValues?: readonly (string | null | undefined)[]
  baseUrl?: string | null
}

const MAX_LOGS = 50
const REDACTED = '[REDACTED]'
const ENDPOINT_UNAVAILABLE = '[endpoint unavailable]'
let logs: AILogEntry[] = []
let logSnapshot: AILogEntry[] = []
let listeners: Array<() => void> = []
type LogContext = {
  sensitiveValues: string[]
  baseUrl: string | null
  errorCopy?: { source: string; detail: ProjectCopyFragment; includeLocalHint: boolean }
}
const redactionContexts = new Map<string, LogContext>()

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 日志 URL 只保留协议、主机和端口，绝不保留凭证、路径、查询或 fragment。 */
export function sanitizeAILogUrl(value: string): string {
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) return ENDPOINT_UNAVAILABLE
    return url.origin
  } catch {
    return ENDPOINT_UNAVAILABLE
  }
}

function sanitizeEmbeddedUrls(value: string): string {
  return value.replace(/https?:\/\/[^\s"'<>]+/gi, (candidate) => {
    return sanitizeAILogUrl(candidate)
  })
}

function sanitizeText(
  value: string,
  context?: { sensitiveValues: readonly string[]; baseUrl: string | null },
): string {
  let sanitized = value

  if (context?.baseUrl) {
    const safeBaseUrl = sanitizeAILogUrl(context.baseUrl)
    sanitized = sanitized.replace(
      new RegExp(escapeRegExp(context.baseUrl), 'g'),
      safeBaseUrl,
    )
  }

  for (const sensitive of [...(context?.sensitiveValues ?? [])].sort((a, b) => b.length - a.length)) {
    sanitized = sanitized.replace(new RegExp(escapeRegExp(sensitive), 'g'), REDACTED)
  }

  sanitized = sanitizeEmbeddedUrls(sanitized)
  sanitized = sanitized
    .replace(/\b(Bearer|Basic)\s+[^\s,"';}\]]+/gi, `$1 ${REDACTED}`)
    .replace(
      /((?:"|')(?:api[-_]?key|x-api-key|authorization|access[-_]?token|secret(?:[-_]?key)?|password|token)(?:"|')\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;&}\]]+)/gi,
      `$1${REDACTED}`,
    )
    .replace(
      /(\b(?:api[-_]?key|x-api-key|authorization|access[-_]?token|secret(?:[-_]?key)?|password|token)\b\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;&}\]]+)/gi,
      `$1${REDACTED}`,
    )
    .replace(/\b(?:sk|ak)-[A-Za-z0-9._-]{8,}\b/g, REDACTED)
    .replace(/\bAIza[A-Za-z0-9_-]{16,}\b/g, REDACTED)

  return sanitized
}

function normalizeRedactionContext(context?: AILogRedactionContext) {
  const sensitiveValues = [...new Set(
    (context?.sensitiveValues ?? [])
      .filter((value): value is string => typeof value === 'string' && value.length > 0),
  )]
  return {
    sensitiveValues,
    baseUrl: typeof context?.baseUrl === 'string' && context.baseUrl.length > 0
      ? context.baseUrl
      : null,
  }
}

function sanitizeLogEntry<T extends Partial<AILogEntry>>(
  entry: T,
  context?: { sensitiveValues: readonly string[]; baseUrl: string | null },
): T {
  const sanitized = { ...entry }
  if (typeof sanitized.url === 'string') {
    const origin = sanitizeAILogUrl(sanitized.url)
    const redactedOrigin = sanitizeText(origin, context)
    sanitized.url = (redactedOrigin.includes(REDACTED) ? ENDPOINT_UNAVAILABLE : redactedOrigin) as T['url']
  }
  for (const key of ['provider', 'model', 'errorMessage', 'responseBody', 'responseSummary'] as const) {
    const value = sanitized[key]
    if (typeof value === 'string') sanitized[key] = sanitizeText(value, context) as T[typeof key]
  }
  if (sanitized.usage) sanitized.usage = { ...sanitized.usage }
  return sanitized
}

function forgetRedactionContext(id: string): void {
  const context = redactionContexts.get(id)
  if (context) {
    context.sensitiveValues.fill('')
    context.baseUrl = null
  }
  redactionContexts.delete(id)
}

function refreshLogSnapshot(): void {
  logSnapshot = logs.map(log => sanitizeLogEntry(log, redactionContexts.get(log.id)))
}

/** 创建一条新日志 */
export function createLog(
  entry: Omit<AILogEntry, 'id' | 'timestamp'>,
  redaction?: AILogRedactionContext,
): AILogEntry {
  const id = generateId()
  const context = normalizeRedactionContext(redaction)
  redactionContexts.set(id, context)
  const log = sanitizeLogEntry<AILogEntry>({
    ...entry,
    id,
    timestamp: Date.now(),
  }, context)
  const nextLogs = [log, ...logs].slice(0, MAX_LOGS)
  for (const dropped of logs) {
    if (!nextLogs.some(candidate => candidate.id === dropped.id)) forgetRedactionContext(dropped.id)
  }
  logs = nextLogs
  refreshLogSnapshot()
  notify()
  return { ...log, ...(log.usage ? { usage: { ...log.usage } } : {}) }
}

// Keep only sanitized parameters for software messages. A log never retains
// an exception, an arbitrary formatter, or a reference to a provider response.
function sanitizedCopy(node: ProjectCopyTransferNodeV1, context: LogContext): ProjectCopyFragment {
  const part = (value: string | ProjectCopyTransferNodeV1) =>
    typeof value === 'string' ? sanitizeText(value, context) : sanitizedCopy(value, context)
  if (node.kind === 'parts') return projectCopyParts(node.values.map(part))
  const params = Object.fromEntries(Object.entries(node.params).map(([key, value]) =>
    [key, typeof value === 'number' ? value : part(value)]))
  return ProjectCopyText.fromTransferV1(node.key, sanitizeText(node.original, context), params)
}

type LogUpdate = Omit<Partial<AILogEntry>, 'errorMessage'> & { errorMessage?: string | ProjectCopyFragment }
export function updateLog(id: string, update: LogUpdate, display?: { detail: string | ProjectCopyFragment; includeLocalHint?: boolean }) {
  const context = redactionContexts.get(id)
  const { errorMessage, ...fields } = update
  const sanitizedUpdate: Partial<AILogEntry> = sanitizeLogEntry(fields, context)
  if ('errorMessage' in update) {
    const source = errorMessage === undefined ? undefined : sanitizeText(String(errorMessage), context)
    sanitizedUpdate.errorMessage = source
    if (context) {
      delete context.errorCopy
      const detail = display?.detail ?? errorMessage
      const node = typeof detail === 'string' ? undefined : detail?.toTransferV1()
      if (node && source) context.errorCopy = {
        source, detail: sanitizedCopy(node, context), includeLocalHint: display?.includeLocalHint ?? false,
      }
    }
  }
  logs = logs.map((l) => (l.id === id ? { ...l, ...sanitizedUpdate, id: l.id, timestamp: l.timestamp } : l))
  refreshLogSnapshot()
  notify()
}

/** 获取所有日志；同一版本必须保持引用稳定，以满足 useSyncExternalStore。 */
export function getLogs(): AILogEntry[] {
  return logSnapshot
}

/** 清空日志 */
export function clearLogs() {
  for (const id of redactionContexts.keys()) forgetRedactionContext(id)
  logs = []
  refreshLogSnapshot()
  notify()
}

/** 订阅日志变化 */
export function subscribeLogs(listener: () => void) {
  listeners.push(listener)
  return () => {
    listeners = listeners.filter((l) => l !== listener)
  }
}

function notify() {
  listeners.forEach((l) => l())
}

/** 格式化日志为可读文本 */
export function formatLog(entry: AILogEntry, locale?: LangCode): string {
  const context = redactionContexts.get(entry.id)
  const safeEntry = sanitizeLogEntry(entry, context)
  const time = new Date(safeEntry.timestamp).toLocaleTimeString(locale ?? 'zh-CN')
  const status = safeEntry.status === 'success' ? '✅' : safeEntry.status === 'error' ? '❌' : '⏳'
  const dur = safeEntry.duration ? ` (${safeEntry.duration}ms)` : ''
  const endpoint = locale && safeEntry.url === ENDPOINT_UNAVAILABLE
    ? readPreparedProjectCopy(locale).text('/source_2d3af752881cec5afadfb51f') : safeEntry.url
  let line = `${status} [${time}] ${safeEntry.type.toUpperCase()} → ${safeEntry.provider} ${endpoint}${dur}`
  if (safeEntry.statusCode) line += ` HTTP ${safeEntry.statusCode}`
  if (safeEntry.usage) line += `\n   Token: ↑${safeEntry.usage.inputTokens} ↓${safeEntry.usage.outputTokens} = ${safeEntry.usage.totalTokens}`
  if (safeEntry.responseSummary) line += formatProjectCopyText(locale, '/source_3f01b140771d07aa7bfdbe9f',
    `\n   响应: ${safeEntry.responseSummary}`, { p0: safeEntry.responseSummary })
  if (safeEntry.errorMessage) {
    const copy = context?.errorCopy
    let message = safeEntry.errorMessage
    if (locale && copy && copy.source === message) {
      const hint = copy.includeLocalHint ? readPreparedProjectCopy(locale).text('/source_cf2d8364b5b3873a62305ef0') : ''
      message = sanitizeText(copy.detail.formatNative(locale) + hint, context)
    }
    line += formatProjectCopyText(locale, '/source_0fbfc2e8883669be25bf307c', `\n   错误: ${message}`, { p0: message })
  }
  return line
}
