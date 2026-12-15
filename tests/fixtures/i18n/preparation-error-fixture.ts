import type { LangCode } from '../../../src/i18n/catalog'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../../src/i18n/registered-context'
import { RegisteredContextError } from '../../../src/i18n/registered-context-error'
import { db } from '../../../src/lib/db/schema'
import { useAIConfigStore } from '../../../src/stores/ai-config'
import { prepareProseGatewayAssemblyV1 } from '../../../src/lib/prose/gateway-context'
import { prepareDetailedOutlineGatewayAssemblyV1 } from '../../../src/lib/outline/detail-gateway-context'
import { assertOutlineRequestTargetsUnwrittenFutureV1, assertDetailedOutlineTargetsUnwrittenFutureV1 } from '../../../src/lib/outline/future-boundary'
import { resolveAgentSkillV1 } from '../../../src/lib/agent/skill-registry'
import { seedPlanningContinuityFixture } from './planning-continuity-fixture'

export async function seedPreparationErrorFixture() {
  const f = await seedPlanningContinuityFixture('default')
  await db.chapters.update(f.current.chapterId, { title: '作者 {title} 😀' })
  return f
}

/** Synthetic denied requests only. Every temporary data/registry fault is
 * restored; no model call, author adoption, policy expansion, or real save. */
export async function capturePreparationRefusals(f: Awaited<ReturnType<typeof seedPreparationErrorFixture>>, locale?: LangCode) {
  await prepareRegisteredContextLocale(locale ?? 'zh-CN')
  const t = registeredContextTranslator(locale ?? 'zh-CN'), scope = f.scope
  const config = { ...useAIConfigStore.getState().config, apiKey: 'synthetic-not-used', baseUrl: 'https://synthetic.invalid/v1', model: 'synthetic-model' }
  const prose = { locale, projectId: scope.projectId, scope, worldGroupId: null, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, operation: 'generate' as const, authorRequest: 'Original request', config }
  const detail = { ...prose, operation: 'enhanced' as const }
  const result: Array<{ name: string; message: string; key?: RegisteredContextError['key']; params?: RegisteredContextError['params'] }> = []
  async function capture(name: string, run: () => Promise<unknown>) {
    try { await run() } catch (cause) {
      if (!(cause instanceof Error)) throw cause
      result.push({ name, message: cause.message, ...(cause instanceof RegisteredContextError ? { key: cause.key, params: cause.params } : {}) }); return
    }
    throw new Error(`PREPARATION_FIXTURE_DID_NOT_REJECT:${name}`)
  }
  async function withoutGateway(agentId: 'prose' | 'outline', skillId: string, run: () => Promise<unknown>) {
    const skill = resolveAgentSkillV1(agentId, skillId), original = skill.contextGateway
    Object.assign(skill, { contextGateway: undefined })
    try { return await run() } finally { Object.assign(skill, { contextGateway: original }) }
  }
  await capture('prose-new-policy', () => prepareProseGatewayAssemblyV1({ ...prose, operation: 'review', taskRequestV2: true }))
  await capture('prose-required', () => withoutGateway('prose', 'prose.generate', () => prepareProseGatewayAssemblyV1(prose)))
  await capture('prose-chapter', () => prepareProseGatewayAssemblyV1({ ...prose, chapterId: 900_000 }))
  await capture('prose-outline', () => prepareProseGatewayAssemblyV1({ ...prose, chapterId: null, outlineNodeId: 900_000 }))
  const outline = (await db.outlineNodes.get(f.current.outlineNodeId))!, chapter = (await db.chapters.get(f.current.chapterId))!, storedDetail = (await db.detailedOutlines.get(f.detailId))!, work = (await db.works.get(scope.workId))!
  await db.outlineNodes.update(outline.id!, { summary: '' })
  try { await capture('prose-confirm-outline', () => prepareProseGatewayAssemblyV1(prose)) } finally { await db.outlineNodes.put(outline) }
  await db.detailedOutlines.delete(f.detailId)
  try { await capture('prose-detail', () => prepareProseGatewayAssemblyV1(prose)) } finally { await db.detailedOutlines.put(storedDetail) }
  // A volume has a valid owner/UID/detail but is not a chapter in canonical order.
  await db.outlineNodes.update(outline.id!, { type: 'volume' })
  try { await capture('prose-sequence', () => prepareProseGatewayAssemblyV1(prose)) } finally { await db.outlineNodes.put(outline) }
  await capture('prose-perspective', () => prepareProseGatewayAssemblyV1({ ...prose, perspectiveCharacterId: 900_000 }))
  await db.works.update(scope.workId, { activeNarrativeModuleId: 900_000 })
  try { await capture('prose-blueprint', () => prepareProseGatewayAssemblyV1(prose)) } finally { await db.works.put(work) }
  await db.chapters.update(chapter.id!, { content: '' })
  try {
    await capture('detail-required', () => withoutGateway('outline', 'outline.details', () => prepareDetailedOutlineGatewayAssemblyV1(detail)))
    await db.outlineNodes.update(outline.id!, { ragDocumentId: '' })
    try { await capture('detail-target', () => prepareDetailedOutlineGatewayAssemblyV1(detail)) } finally { await db.outlineNodes.put(outline) }
    await db.works.update(scope.workId, { activeNarrativeModuleId: 900_000 })
    try { await capture('detail-blueprint', () => prepareDetailedOutlineGatewayAssemblyV1(detail)) } finally { await db.works.put(work) }
  } finally { await db.chapters.put(chapter) }
  await capture('future-outline-target', () => assertOutlineRequestTargetsUnwrittenFutureV1({ scope, worldGroupId: null, request: { kind: 'single-chapter', chapterId: 900_000 } }, t))
  await capture('future-detail-target', () => assertDetailedOutlineTargetsUnwrittenFutureV1({ scope, worldGroupId: null, outlineNodeId: 900_000 }, t))
  for (const title of ['作者 {title} 😀', '']) {
    await db.chapters.update(chapter.id!, { title })
    try {
      await capture(title ? 'future-outline-title' : 'future-outline-fallback', () => assertOutlineRequestTargetsUnwrittenFutureV1({ scope, worldGroupId: null, request: { kind: 'single-volume', volumeId: f.volumes[2] } }, t))
      await capture(title ? 'future-detail-title' : 'future-detail-fallback', () => prepareDetailedOutlineGatewayAssemblyV1(detail))
    } finally { await db.chapters.put(chapter) }
  }
  return result
}
