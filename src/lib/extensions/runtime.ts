import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {getLang, subscribeLanguage} from '../../i18n'
import {projectCopyTranslator} from '../../i18n/project-copy'
import {createExtensionLanguageBridgeV1} from './language'
import {localizeReferenceManifest} from './reference-copy'
import { readBoundedResponse } from './response'
import * as react from 'react'
import * as jsxRuntime from 'react/jsx-runtime'
import type { ComponentType } from 'react'
import { createHistory, listHistory } from './domain'
import { activePackages, listExtensionRecords, putExtensionRecord, removeExtensionRecord, scopeOf } from './store'
import { safePath, verifyInstalledPackage } from './package'
import { assertJson } from './schema'
import type { ExtensionContext, ExtensionDefinition, ExtensionFactory, ExtensionPackage, ExtensionReviewRequest, ExtensionScope, Json, RegisteredView } from './types'

export function safeStartup(): boolean { return new URLSearchParams(location.search).get('safe-plugins') === '1' || sessionStorage.getItem('storyforge.plugins.safe') === '1' }
export function setSafeStartup(enabled: boolean): void { if (enabled) sessionStorage.setItem('storyforge.plugins.safe', '1'); else sessionStorage.removeItem('storyforge.plugins.safe') }
export async function loadDefinition(pkg: ExtensionPackage): Promise<{ definition: ExtensionDefinition; dispose(): void }> {
  if (safeStartup()) throw new SfProjectCopyError("/source_e755025d8c22ad28e9853a09", '安全模式不执行插件或迁移代码')
  const { manifest, zip } = await verifyInstalledPackage(pkg)
  if (!manifest.entry) return { definition: { activate() {} }, dispose() {} }
  const bytes = await zip.file(manifest.entry)!.async('arraybuffer')
  const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }))
  try {
    const module = await import(/* @vite-ignore */ url) as { default?: ExtensionFactory }
    if (typeof module.default !== 'function') throw new SfProjectCopyError("/source_c364e65b86de2ba0646642f1", '插件入口必须导出 SDK 工厂函数')
    const definition = module.default({ react, jsxRuntime })
    if (!definition || typeof definition.activate !== 'function') throw new SfProjectCopyError("/source_3dba05a37e9a5d81b2ec677a", '插件缺少 activate 生命周期')
    return { definition, dispose: () => URL.revokeObjectURL(url) }
  } catch (error) { URL.revokeObjectURL(url); throw ((sfErrorP07) => new SfProjectCopyError("/source_b0efd422c54bf53a605efaf3", `加载失败；请检查插件或浏览器 Blob/CSP 支持：${sfErrorP07}`, {p0: sfErrorP07}))(`${(String(error))}`) }
}
export interface ExtensionSession {
  views: RegisteredView[]
  errors: string[]
  dispose(): Promise<void>
}
export async function startExtensions(scope: ExtensionScope, onReview: (request: ExtensionReviewRequest) => void, signal?: AbortSignal): Promise<ExtensionSession> {
  const views: RegisteredView[] = [], errors: string[] = [], cleanups: (() => void | Promise<void>)[] = []
  const services = new Map<string, { pluginId: string; methods: Record<string, (input: Json) => Json | Promise<Json>> }>()
  const completed = new Set<string>()
  const sessionController = new AbortController()
  const dispose = async () => {
    sessionController.abort()
    for (const cleanup of cleanups.splice(0).reverse()) { try { await cleanup() } catch (error) { errors.push(String(error)) } }
    services.clear(); views.splice(0)
  }
  signal?.addEventListener('abort', () => { void dispose() }, { once: true })
  if (safeStartup() || signal?.aborted) return { views, errors, dispose }
  let packages
  try { packages = await activePackages(scope) } catch (error) { errors.push(String(error)); return { views, errors, dispose } }
  for (const { profile, pkg } of packages) {
    if (sessionController.signal.aborted) break
    const localCleanups: (() => void | Promise<void>)[] = [], registered: RegisteredView[] = []
    const controller = new AbortController()
    const stop = async () => { controller.abort(); for (const cleanup of localCleanups.splice(0).reverse()) { try { await cleanup() } catch (error) { errors.push(String(error)) } } }
    const stopOnAbort = () => { void stop() }
    sessionController.signal.addEventListener('abort', stopOnAbort, { once: true })
    localCleanups.push(() => sessionController.signal.removeEventListener('abort', stopOnAbort))
    const assertLive = () => { if (controller.signal.aborted || sessionController.signal.aborted) throw new SfProjectCopyError("/source_9ac692674befdba1ac378a09", '插件已停止') }
    const permit = (permission: typeof pkg.manifest.permissions[number]) => { assertLive(); if (!pkg.manifest.permissions.includes(permission)) throw ((sfErrorP06) => new SfProjectCopyError("/source_cabd3155d159bbcf9940103c", `插件未声明 ${sfErrorP06}`, {p0: sfErrorP06}))(`${(permission)}`) }
    try {
      for (const id of Object.keys(pkg.manifest.dependencies)) if (!completed.has(id)) throw ((sfErrorP05) => new SfProjectCopyError("/source_f10cfa5cd0d363f7d53faa0e", `依赖 ${sfErrorP05} 未成功激活`, {p0: sfErrorP05}))(`${(id)}`)
      const loaded = await loadDefinition(pkg)
      localCleanups.push(loaded.dispose)
      assertLive()
      const context: ExtensionContext = {
        scope: Object.freeze(scopeOf(profile)), manifest: Object.freeze(structuredClone(pkg.manifest)), signal: controller.signal,
        i18n: createExtensionLanguageBridgeV1({getLocale: getLang, subscribe: subscribeLanguage,
          getTranslator: projectCopyTranslator, assertLive,
          onDispose: cleanup => {localCleanups.push(cleanup)},
        }),
        ui: { registerView(id, component: ComponentType) {
          assertLive()
          const declaration = pkg.manifest.views.find(view => view.id === id)
          if (!declaration || registered.some(view => view.id === id) || typeof component !== 'function') throw ((sfErrorP04) => new SfProjectCopyError("/source_ba131a04d8570c58e43f53a7", `界面 ${sfErrorP04} 未声明、重复或无效`, {p0: sfErrorP04}))(`${(id)}`)
          registered.push({ ...declaration, get title() { return localizeReferenceManifest(pkg.manifest, projectCopyTranslator(getLang())).views.find(view=>view.id===id)!.title }, pluginId: pkg.pluginId, component })
        } },
        services: {
          provide(id, methods) { assertLive(); if (!pkg.manifest.provides.includes(id) || services.has(id) || Object.values(methods).some(method => typeof method !== 'function')) throw ((sfErrorP03) => new SfProjectCopyError("/source_78955d43b3c8887c82541c3c", `服务 ${sfErrorP03} 未声明或无效`, {p0: sfErrorP03}))(`${(id)}`); services.set(id, { pluginId: pkg.pluginId, methods }); localCleanups.push(() => { services.delete(id) }) },
          async call(id, method, input) { assertLive(); assertJson(input); if (!pkg.manifest.consumes.includes(id)) throw ((sfErrorP02) => new SfProjectCopyError("/source_407c93974a878ff867909c53", `服务 ${sfErrorP02} 未声明`, {p0: sfErrorP02}))(`${(id)}`); const methods = services.get(id)?.methods; const fn = methods && Object.prototype.hasOwnProperty.call(methods, method) ? methods[method] : undefined; if (typeof fn !== 'function' || ['__proto__', 'constructor', 'prototype'].includes(method)) throw new SfProjectCopyError("/source_df5e1beeccdd620c92af1702", '服务方法不存在'); const result = await fn(structuredClone(input)); assertLive(); assertJson(result); return structuredClone(result) },
        },
        data: {
          list(schemaId) { permit('data'); return listExtensionRecords(profile, schemaId) },
          put(input) { permit('data'); return putExtensionRecord(profile, pkg.manifest, input) },
          remove(key, expectedRevision) { permit('data'); return removeExtensionRecord(profile, key, expectedRevision) },
        },
        domain: { history: { list() { permit('history.read'); return listHistory(profile) }, create(input) { permit('history.write'); return createHistory(profile, input) } } },
        ai: { propose(taskId, recordKey, instruction = '') { permit('ai.tasks'); if (!pkg.manifest.aiTasks?.some(task => task.id === taskId) || !/^[a-zA-Z0-9_-]{1,100}$/.test(recordKey) || typeof instruction !== 'string' || instruction.length > 8000) throw new SfProjectCopyError("/source_4107987964d90527bfd01158", 'AI 任务或目标无效'); onReview({ scope: scopeOf(profile), pluginId: pkg.pluginId, digest: pkg.digest, kind: 'task', taskId, recordKey, instruction, profileId: profile.id }) }, openReview(kind, instruction) { if (kind !== 'history' && kind !== 'timeline') throw new SfProjectCopyError("/source_15f6d735d6a7d03334d829bc", '未知 AI 入口'); permit(kind === 'history' ? 'ai.history' : 'ai.timeline'); if (typeof instruction !== 'string' || instruction.length > 8000 || (kind === 'history' ? !scope.worldId : !scope.workId)) throw new SfProjectCopyError("/source_53cc7975df29d686f0ca04f7", 'AI 请求作用域或说明无效'); onReview({ scope: scopeOf(profile), pluginId: pkg.pluginId, digest: pkg.digest, kind, instruction }) } },
        flows: { open(id) { permit('flows'); const flow = pkg.manifest.flows?.find(flow => flow.id === id); if (!flow) throw new SfProjectCopyError("/source_a7ac659b18d35817d9d779be", '流程未声明'); const name = localizeReferenceManifest(pkg.manifest, projectCopyTranslator(getLang())).flows!.find(flow=>flow.id===id)!.name; onReview({ scope: scopeOf(profile), pluginId: pkg.pluginId, digest: pkg.digest, kind: 'workflow', instruction: name, flowId: id, profileId: profile.id }) } },
        world: { publish(semanticId, recordKeys) { permit('world.publish'); if (!pkg.manifest.worldSemantics?.some(item => item.id === semanticId) || !Array.isArray(recordKeys) || recordKeys.length < 1 || recordKeys.length > 100 || recordKeys.some(key => typeof key !== 'string')) throw new SfProjectCopyError("/source_25b720c1d758ebef039c1222", '世界语义投影或记录选择无效'); onReview({ scope: scopeOf(profile), pluginId: pkg.pluginId, digest: pkg.digest, kind: 'world-semantics', semanticId, recordKeys, profileId: profile.id, instruction: projectCopyTranslator(getLang()).text('/source_eaba5bb918f78201073102d6') }) } },
        rules: { install(ruleId) { permit('product.rules'); if (!pkg.manifest.rulePacks?.some(item=>item.id===ruleId)) throw new SfProjectCopyError("/source_f9bce86424952423b0a45e2f", '规则包未声明'); onReview({ scope: scopeOf(profile), pluginId: pkg.pluginId, digest: pkg.digest, kind: 'rule-pack', ruleId, profileId: profile.id, instruction: projectCopyTranslator(getLang()).text('/source_4a924bfa282cb4ec9154f6f6') }) } },
        tools: { open(connectorId, tool, input) { permit('mcp'); assertJson(input); if (!pkg.manifest.connectors?.find(item => item.id === connectorId)?.tools.includes(tool) || !input || Array.isArray(input) || typeof input !== 'object') throw new SfProjectCopyError("/source_f2f91d99239c09717b3f0570", 'MCP 工具未声明或参数无效'); onReview({ scope: scopeOf(profile), pluginId: pkg.pluginId, digest: pkg.digest, profileId: profile.id, kind: 'tool', connectorId, tool, toolInput: structuredClone(input), instruction: projectCopyTranslator(getLang()).text('/source_25a6c0071b698353e21f9cc2') }) } },
        network: { async fetch(address, options) {
          permit('network'); const url = new URL(address)
          if (options?.method !== undefined && !['GET', 'POST'].includes(options.method)) throw new SfProjectCopyError("/source_3ef3fd23b812380792a5bf57", '连接只支持 GET/POST')
          if (options?.body !== undefined && (typeof options.body !== 'string' || options.body.length > 1_000_000)) throw new SfProjectCopyError("/source_261d34375b0d2f56b2011f6e", '请求内容无效或过大')
          if (!pkg.manifest.networkOrigins.includes(url.origin) || url.username || url.password) throw new SfProjectCopyError("/source_19c93ba9eb929df8be9a7b09", '连接地址未声明')
          const response = await fetch(url, { method: options?.method ?? 'GET', body: options?.body, credentials: 'omit', redirect: 'error', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]), headers: options?.body ? { 'Content-Type': 'application/json' } : undefined })
          if (!response.ok) throw ((sfErrorP0) => new SfProjectCopyError("/source_be75768181f617db95d91bb0", `外部连接失败 ${sfErrorP0}`, {p0: sfErrorP0}))(`${(response.status)}`)
          const text = new TextDecoder().decode(await readBoundedResponse(response, 1_000_000)); if (text.length > 1_000_000) throw new SfProjectCopyError("/source_9a5212b634371593f21a4f9d", '外部响应过大')
          const result: unknown = JSON.parse(text); assertJson(result); assertLive(); return result
        } },
        resources: { async url(path) { assertLive(); if (!safePath(path) || path === 'manifest.json' || path.endsWith('.js')) throw new SfProjectCopyError("/source_497c8dc101b1defe39266b3c", '资源路径无效'); const verified = await verifyInstalledPackage(pkg); const file = verified.zip.file(path); if (!file) throw new SfProjectCopyError("/source_d6559b33d9a22046d09db236", '包内资源不存在'); const bytes = await file.async('arraybuffer'); assertLive(); const url = URL.createObjectURL(new Blob([bytes])); localCleanups.push(() => URL.revokeObjectURL(url)); return url } },
        lifecycle: { onDispose(cleanup) { assertLive(); localCleanups.push(cleanup) } },
      }
      if (loaded.definition.deactivate) localCleanups.push(() => loaded.definition.deactivate!())
      const activation = loaded.definition.activate(context)
      let timeout: ReturnType<typeof setTimeout> | undefined
      try { await Promise.race([Promise.resolve(activation), new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new SfProjectCopyError("/source_cffeae73024ea218351a6c3e", '插件激活超过 10 秒')), 10000) })]) } finally { clearTimeout(timeout) }
      assertLive()
      if (registered.length !== pkg.manifest.views.length || pkg.manifest.provides.some(id => services.get(id)?.pluginId !== pkg.pluginId)) throw new SfProjectCopyError("/source_21fb91cf86a2ebce71311f3e", '插件未注册全部声明的界面或服务')
      completed.add(pkg.pluginId); views.push(...registered); cleanups.push(stop)
    } catch (error) { await stop(); errors.push(`${pkg.manifest.name}：${String(error)}`) }
  }
  if (sessionController.signal.aborted) await dispose()
  return { views, errors, dispose }
}
