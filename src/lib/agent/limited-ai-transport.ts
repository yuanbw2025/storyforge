import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import registry from './ai-entry-registry.json'

export interface LimitedAITransport {
  entryId: string
  boundary: 'ephemeral-author-input' | 'ephemeral-player-input' | 'read-only-audio' | 'offline-fixture-audio-eval'
  adoptAllowed: false
  allowedCallers: string[]
  reason: string
}
/** Strict optional extension: frozen creative bindings remain unchanged. */
export function parseLimitedAITransports(value: unknown): LimitedAITransport[] {
  if (!Array.isArray(value)) throw new SfProjectCopyError("/source_c163fbe43e8a1dfd2ad78910", '有限语音入口必须是数组')
  const ids = new Set<string>()
  return value.map((raw: unknown) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new SfProjectCopyError("/source_833f36fecaa0716766c400dd", '有限语音入口无效')
    const entry = raw as Record<string, unknown>
    if (Object.keys(entry).sort().join(',') !== 'adoptAllowed,allowedCallers,boundary,entryId,reason'
      || typeof entry.entryId !== 'string' || !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(entry.entryId)
      || ids.has(entry.entryId) || entry.adoptAllowed !== false
      || !['ephemeral-author-input', 'ephemeral-player-input', 'read-only-audio', 'offline-fixture-audio-eval'].includes(String(entry.boundary))
      || typeof entry.reason !== 'string' || !entry.reason.trim()
      || !Array.isArray(entry.allowedCallers) || !entry.allowedCallers.length
      || entry.allowedCallers.some((item) => typeof item !== 'string' || (entry.boundary === 'offline-fixture-audio-eval'
        ? !/^scripts\/ttrpg-local-tts\/[a-z-]+\.mjs$/.test(item) : !item.startsWith('src/')))
      || new Set(entry.allowedCallers).size !== entry.allowedCallers.length) throw new SfProjectCopyError("/source_306cee6373510cad31972ce4", '有限语音入口边界无效')
    ids.add(entry.entryId)
    return { entryId: entry.entryId, boundary: entry.boundary as LimitedAITransport['boundary'], adoptAllowed: false,
      allowedCallers: [...entry.allowedCallers] as string[], reason: entry.reason }
  })
}

const transports = parseLimitedAITransports(registry.limitedTransports)
export function assertVoiceTransport(entryId: string, caller: string): void {
  const entry = transports.find((value) => value.entryId === entryId)
  if (!entry || !entry.allowedCallers.includes(caller)) throw new SfProjectCopyError("/source_c18c4c6353ce76cffae14cd4", '未登记的语音边界')
}
