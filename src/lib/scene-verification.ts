import { useAIConfigStore } from '../stores/ai-config'
import { createAISessionKey, useAIGenerationSessionStore } from '../stores/ai-generation-session'
import { streamRegisteredAIEntryV1 } from './agent/formal-ai-entry'
import { buildSceneVerifyPrompt } from './ai/adapters/scene-verify-adapter'
import { resolveRequestConfig, type StreamResult } from './ai/client'
import { getAIConfigRequiredMessage, isAIConfigReady } from './ai/config-readiness'
import { db } from './db/schema'
import { assembleContext } from './registry/assemble-context'
import type { AIConfig, WorkspaceScope } from './types'
import { assertRecordInScope, resolveReadScopeLike } from './workspace/scope'

export const SCENE_VERIFY_CATEGORY = 'scene.verify'
const SOURCES = ['canonAssertions', 'worldview', 'storyCore', 'powerSystem', 'codex', 'historical', 'worldRules', 'locations', 'references', 'manualText'] as const

export type SceneVerificationTarget = { scope: WorkspaceScope; worldGroupId: number | null; multiWorld: boolean }
export type SceneVerificationInput = {
  scene: string
  sceneEra?: string
  sceneLocation?: string
  researchMode: 'scene' | 'plan' | 'sources'
  sources?: string
}

type SceneVerificationRun = {
  operationId: string
  state: 'running' | 'complete' | 'cancelled' | 'failed' | 'unknown'
  sourceLabels: string[]
  description: string
  controller: AbortController
  completion: Promise<void>
}

const nativeRuns = new Map<string, SceneVerificationRun>()

export function sceneVerificationSessionKey(target: SceneVerificationTarget) {
  const { projectId, worldId, workId } = target.scope
  return createAISessionKey(projectId, SCENE_VERIFY_CATEGORY, `${worldId}:${workId}:${target.multiWorld ? target.worldGroupId ?? 'global' : 'project'}`)
}

export function currentSceneVerificationRun(target: SceneVerificationTarget) {
  const key = sceneVerificationSessionKey(target)
  const run = nativeRuns.get(key)
  const session = useAIGenerationSessionStore.getState().sessions[key]
  if (!run || session?.operation !== run.operationId) return null
  return { operationId: run.operationId, state: run.state, sourceLabels: run.sourceLabels, description: run.description, output: session.output }
}

export function stopSceneVerification(target: SceneVerificationTarget, operationId?: string) {
  const run = nativeRuns.get(sceneVerificationSessionKey(target))
  if (!run || run.state !== 'running' || (operationId !== undefined && run.operationId !== operationId)) return undefined
  run.controller.abort()
  return run.completion
}

export async function prepareSceneVerification(target: SceneVerificationTarget, input: SceneVerificationInput) {
  if (!input.scene.trim()) throw Error('请填写需要分析的场景。')
  const scope = await resolveReadScopeLike(target.scope)
  if (target.worldGroupId !== null && (!target.multiWorld ||
    !await assertRecordInScope(scope, 'worldGroups', await db.worldGroups.get(target.worldGroupId), { owner: 'world' })))
    throw Error('场景考证的世界分组已变化或不属于当前作品。')
  const sources = input.sources?.trim()
  const assembled = await assembleContext({ projectId: scope.projectId, scope, worldGroupId: target.worldGroupId,
    manualSourceText: sources ? `【作者本轮提供的资料（未经本系统核验）】\n${sources}` : '', sourceKeys: [...SOURCES] })
  if (sources && (!assembled.included.includes('manualText') || assembled.trimmed?.includes('manualText') ||
    assembled.sourceEvidence?.some(source => source.key === 'manualText' && source.delivery === 'truncated')))
    throw Error('本次资料未完整进入上下文预算，请减少材料或缩小研究问题；未发起模型分析。')
  const contextPart = (key: string) => {
    const index = assembled.included.indexOf(key)
    return index >= 0 ? assembled.segments[index]?.content ?? '' : ''
  }
  const messages = buildSceneVerifyPrompt({ ...input, worldContext: assembled.text, historyContext: contextPart('historical'),
    worldRulesContext: contextPart('worldRules'), hasSuppliedSources: !!sources || assembled.included.includes('references') })
  return { messages, sourceLabels: assembled.segments.map(segment => segment.label).filter(Boolean), contextSources: assembled.included }
}

export async function runSceneVerification(target: SceneVerificationTarget, prepared: Awaited<ReturnType<typeof prepareSceneVerification>>,
  execution: { operationId: string; description: string; signal?: AbortSignal; assertDispatch?: (config: AIConfig) => Promise<void> }) {
  const key = sceneVerificationSessionKey(target)
  if (nativeRuns.get(key)?.state === 'running') throw Error('当前作品的这组场景考证正在运行。')
  const controller = new AbortController()
  let settle: () => void = () => undefined
  const completion = new Promise<void>(resolve => { settle = resolve })
  const run: SceneVerificationRun = { operationId: execution.operationId, state: 'running', sourceLabels: prepared.sourceLabels,
    description: execution.description, controller, completion }
  nativeRuns.set(key, run)
  const patch = (data: Parameters<ReturnType<typeof useAIGenerationSessionStore.getState>['patchSession']>[1]) => {
    if (nativeRuns.get(key) === run) useAIGenerationSessionStore.getState().patchSession(key, data)
  }
  patch({ output: '', error: null, tokenUsage: null, operation: run.operationId, isStreaming: true })
  const abort = () => controller.abort(execution.signal?.reason)
  if (execution.signal?.aborted) abort()
  else execution.signal?.addEventListener('abort', abort, { once: true })
  let output = ''
  let publishTimer: ReturnType<typeof setTimeout> | undefined
  const config = useAIConfigStore.getState().config
  const route = resolveRequestConfig(config, { category: SCENE_VERIFY_CATEGORY, projectId: target.scope.projectId })
  const response: StreamResult = execution.assertDispatch ? { beforeModelDispatch: () => execution.assertDispatch!(route.config) } : {}
  try {
    if (controller.signal.aborted) { run.state = 'cancelled'; return run.state }
    if (!isAIConfigReady(route.config)) throw Error(getAIConfigRequiredMessage(route.config))
    for await (const chunk of streamRegisteredAIEntryV1(prepared.messages, config, {
      formalEntryId: 'world.scene.verify', category: 'scene.verify', projectId: target.scope.projectId,
      transportRetryPolicy: execution.assertDispatch ? 'none' : undefined,
    }, controller.signal, response, route)) {
      if (controller.signal.aborted) break
      output += chunk
      if (publishTimer === undefined) publishTimer = setTimeout(() => { publishTimer = undefined; patch({ output }) }, 32)
    }
    run.state = controller.signal.aborted ? 'cancelled' : response.completion ?? 'unknown'
    if (run.state === 'complete' && (response.finishReason === 'length' || response.finishReason === 'content_filter')) run.state = 'failed'
    if (run.state === 'complete' && !output.trim()) run.state = 'failed'
    return run.state
  } catch (error) {
    run.state = controller.signal.aborted ? 'cancelled'
      : response.completion === 'unknown' || response.requestLifecycle?.phase === 'request-dispatched' ? 'unknown' : 'failed'
    if (run.state === 'cancelled') return run.state
    patch({ error: error instanceof Error ? error.message : String(error) })
    throw error
  } finally {
    execution.signal?.removeEventListener('abort', abort)
    if (publishTimer !== undefined) clearTimeout(publishTimer)
    patch({ output, isStreaming: false, tokenUsage: response.usage ?? null })
    settle()
  }
}
