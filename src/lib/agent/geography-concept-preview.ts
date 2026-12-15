import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { preserveProjectUiMessage } from '../../i18n/project-message-state'
import { getLang } from '../../i18n'
import { useAIConfigStore } from '../../stores/ai-config'
import { createAISessionKey, useAIGenerationSessionStore } from '../../stores/ai-generation-session'
import { buildConceptMapPrompt } from '../ai/adapters/geography-adapter'
import { resolveRequestConfig, type StreamResult } from '../ai/client'
import { getAIConfigRequiredError, isAIConfigReady } from '../ai/config-readiness'
import { assembleContext } from '../registry/assemble-context'
import type { AIConfig, ChatMessage, Location, WorkspaceScope } from '../types'
import { sanitizeSvg } from '../utils/sanitize-svg'
import { streamRegisteredAIEntryV1 } from './formal-ai-entry'

export function geographyConceptSessionKey(scope: WorkspaceScope, workspaceUid: string, worldGroupId: number | null) {
  return createAISessionKey(scope.projectId, 'geography.concept-map', `${workspaceUid}:${scope.worldId}:${scope.workId}:${worldGroupId ?? 'global'}`)
}

export async function prepareGeographyConceptPrompt(scope: WorkspaceScope, worldGroupId: number | null, overview: string, locations: Location[]) {
  const locale = getLang()
  const worldview = await assembleContext({ locale, projectId: scope.projectId, scope, worldGroupId,
    sourceKeys: ['worldview'], worldviewProjection: 'geography-concept-map' })
  return { messages: buildConceptMapPrompt(overview, locations, worldview.text, locale), sourceEvidence: worldview.sourceEvidence }
}

export function geographyConceptPreviewSvg(output: string) {
  return sanitizeSvg(output.replace(/^```(?:svg|xml)?\n?/i, '').replace(/\n?```$/i, '').trim())
}

export async function generateGeographyConceptPreview(scope: WorkspaceScope, sessionKey: string, messages: ChatMessage[],
  authority: { operationId?: string; signal?: AbortSignal; beforeDispatch?: (config: AIConfig) => Promise<void>; beforePreview?: () => Promise<void> } = {}) {
  const store = useAIGenerationSessionStore.getState()
  if (store.sessions[sessionKey]?.isStreaming) throw new ProjectCopyError('/source_20a4886d487b4888e19fe3ba', '本作用域的概念地图正在生成。')
  const config = useAIConfigStore.getState().config
  const resolution = resolveRequestConfig(config, { category: 'geography.concept-map', projectId: scope.projectId })
  if (!isAIConfigReady(resolution.config)) throw getAIConfigRequiredError(resolution.config)
  authority.signal?.throwIfAborted()
  store.patchSession(sessionKey, { output: '', error: null, isStreaming: true, tokenUsage: null, operation: authority.operationId ?? null })
  const result: StreamResult = { beforeModelDispatch: () => authority.beforeDispatch?.(resolution.config) ?? Promise.resolve() }
  try {
    let output = ''
    let publishAt = 0
    for await (const chunk of streamRegisteredAIEntryV1(messages, config, {
      formalEntryId: 'world.map.concept', category: 'geography.concept-map', projectId: scope.projectId,
    }, authority.signal, result, resolution)) {
      output += chunk
      if (performance.now() >= publishAt) {
        store.patchSession(sessionKey, { output })
        publishAt = performance.now() + 32
      }
    }
    authority.signal?.throwIfAborted()
    if (result.completion !== 'complete') throw new ProjectCopyError('/source_7811f9b2c6a52c256d7a07ba', '概念地图的模型响应未完整结束。')
    const svg = geographyConceptPreviewSvg(output)
    if (!svg) throw new ProjectCopyError('/source_6a8e167ed935dd3ace434186', '模型没有返回完整的 SVG 概念地图。')
    await authority.beforePreview?.()
    store.patchSession(sessionKey, { output, isStreaming: false, tokenUsage: result.usage ?? null })
    return svg
  } catch (error) {
    store.patchSession(sessionKey, { output: '', isStreaming: false, error: preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText('/source_547520ae3a5abf55e3e21d95', '概念地图生成失败。')) })
    throw error
  }
}
