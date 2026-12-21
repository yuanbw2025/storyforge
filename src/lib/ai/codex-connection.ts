import { ProjectCopyError } from '../../i18n/project-copy-value'
import { codexRequest } from './codex-transport'

type LocalHandoff = { kind: 'idle' } | { kind: 'login-ready'; url: string } | { kind: 'disconnected' }
let handoff: LocalHandoff = { kind: 'idle' }
const listeners = new Set<() => void>()

export const readLocalCodexHandoff = () => handoff

export function subscribeLocalCodexHandoff(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function updateHandoff(next: LocalHandoff) {
  handoff = next
  listeners.forEach(listener => listener())
}

export function clearLocalCodexHandoff() {
  if (handoff.kind !== 'idle') updateHandoff({ kind: 'idle' })
}

export async function startLocalCodexLogin(signal?: AbortSignal) {
  const { url } = await codexRequest<{ url: string }>('/login', {}, signal)
  signal?.throwIfAborted()
  const target = new URL(url)
  if (target.protocol !== 'https:' || !['auth.openai.com', 'auth0.openai.com', 'chatgpt.com'].includes(target.hostname)) {
    throw new ProjectCopyError('/source_ec9ac728ec06becbc87a2316', '本机 Codex 未提供有效的登录入口。')
  }
  updateHandoff({ kind: 'login-ready', url: target.href })
}

export function readLocalCodexConnectionHead(signal?: AbortSignal) {
  return codexRequest<{ activeRequestCount: number; revision: string }>('/connection', undefined, signal)
}

export async function disconnectLocalCodex(expectedRevision?: string, signal?: AbortSignal) {
  const response = await codexRequest<{ disconnected: boolean }>('/disconnect', { expectedRevision }, signal)
  if (response.disconnected !== true) throw new ProjectCopyError('/source_f19a3832f50f53da6418fb66', '本机 Codex 未确认断开。')
  updateHandoff({ kind: 'disconnected' })
  return response
}
