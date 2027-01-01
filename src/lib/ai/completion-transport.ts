import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { getAIConfigRequiredError } from './config-readiness'
import type { AIConfig } from '../types/ai'
import { isOpenCodeGoChatUrl, storyForgeAgent } from './proxy-endpoints'

/** Transport-only scope. Never serialize this into a prompt, config or receipt. */
export type TransportConversation =
  | { kind: 'planner' | 'runtime'; id: number }
  | { kind: 'tools'; owner: object }

const toolSessions = new WeakMap<object, string>()
let pageNonce: string | undefined
const freshId = () => bytesToHex(crypto.getRandomValues(new Uint8Array(16)))

function sessionId(meta?: { transportConversation?: TransportConversation; projectId?: number | null }) {
  const conversation = meta?.transportConversation
  // A probe or independent one-shot task starts its own conversation. The
  // prepared headers are shared by all permitted attempts of that call.
  if (!conversation) return freshId()
  if (conversation.kind === 'tools') {
    const id = toolSessions.get(conversation.owner) ?? freshId()
    toolSessions.set(conversation.owner, id)
    return id
  }
  // Numbered conversations are reloaded into fresh objects between turns.
  // Scope the opaque ID to this app lifetime without storing an ID directory.
  pageNonce ??= freshId()
  const binding = JSON.stringify([pageNonce, meta.projectId, conversation.kind, conversation.id])
  return bytesToHex(sha256(new TextEncoder().encode(binding)).subarray(0, 16))
}

/** Called only for actual chat dispatch, after task routing. Never for a
 * catalog GET, capacity assessment, wire-body measurement or log preview. */
export function completionTransport(config: AIConfig, url: string,
  meta?: { transportConversation?: TransportConversation; projectId?: number | null }) {
  if (config.provider === 'xindu' && !config.apiKey.trim()) throw getAIConfigRequiredError(config)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.apiKey) headers.Authorization = 'Bearer ' + config.apiKey
  const sensitiveValues = [config.apiKey]
  const init: Pick<RequestInit, 'headers' | 'credentials' | 'redirect'> = { headers }
  if (config.provider === 'opencode' && isOpenCodeGoChatUrl(url)) {
    const id = 'ses_' + sessionId(meta)
    headers['x-opencode-session'] = id
    headers['User-Agent'] = storyForgeAgent
    sensitiveValues.push(id)
    init.redirect = 'error'
    init.credentials = 'omit'
  }
  return { init, sensitiveValues }
}
