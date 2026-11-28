import { localizePreparedContinuityContext } from '../ai/chapter-memory/continuity-text'
import { localizeStateFieldsError } from '../../i18n/state-card'
import { prepareRegisteredContextLocale, registeredContextSourceLabel, registeredContextTranslator } from '../../i18n/registered-context'
import { resolveWorldAuthoringOwnershipV1 } from '../workspace/ownership'
import type { AgentRunOwnerScopeV1 } from '../agent/run/owner-scope'
import type { WorkspaceScope } from '../types/world-ownership'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { prepareModelCapacityV1, serviceInputBudgetV1, type ModelCapacityV1 } from '../ai/model-capacity'
/** assembleContext · 当前唯一上下文装配入口。 */
import Dexie from 'dexie'
import { estimateTokens, type ContextLayer, type ContextSegment } from '../ai/context-budget'
import { assertRuntimeContextOwner, CONTEXT_SOURCES, CONTEXT_SOURCE_BY_KEY } from './context-sources'
import type {
  AssembleContextInput,
  AssembleContextResult,
  AssembleContextSourceEvidence,
  ContextSource,
} from './types'
import { AtomicContextSourceBudgetErrorV1 } from './types'
import { prepareContinuityContext } from '../ai/chapter-memory/continuity-context'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { assertRecordInScope, resolveReadScope } from '../workspace/scope'
import { maybeInjectHarnessFaultV1 } from '../agent/dev-fault-injection'

// CTXG contracts share the existing assembleContext/CONTEXT_SOURCES boundary.
// Re-exporting keeps callers away from a parallel context entrypoint.
export {
  assertContextReadPermissionV1,
  assertContextResourceDescriptorV1,
  assertContextSourceRefV1,
  assertResourcePageV1,
  createAgentRunArtifactWireV1,
  createContextGatewayContractSnapshotV1,
  createContextPacketV1,
  createContextSufficiencyReportV1,
  createRetrievalTraceV1,
  filterContextResourcePageV1,
  parseContextGatewayContractSnapshotV1,
} from '../context-gateway/contracts'
export {
  CONTEXT_SELECTION_REASON_CODES_V1,
  CONTEXT_SELECTOR_CATEGORIES_V1,
  CONTEXT_SELECTOR_POLICIES_V1,
  CONTEXT_SELECTOR_VERSION_V1,
  getContextSelectorPolicyV1,
  selectContextResourcesV1,
} from '../context-gateway/selector'

/** Local adoption may recheck registered context under an atomic write lock.
 * Only WebCrypto needs a keep-alive; wrapping DB reads in waitFor would deadlock. */
function hashContextSource(content: string): Promise<string> {
  const pending = sha256Text(content)
  return Dexie.currentTransaction ? Dexie.waitFor(pending) : pending
}

/** Context assembly must not eagerly initialize the Skill/tool registry cycle. */
function isWorkContextOwnerV1(scope: AgentRunOwnerScopeV1): scope is WorkspaceScope { return scope.workId !== undefined }

const LAYERS_BY_TRIM_PRIORITY: ContextLayer[] = ['L3', 'L2', 'L1']

interface KeyedContextSegment {
  key: string
  segment: ContextSegment
  exactContent: string
  sourceHash: string
  originalCharacters: number
  originalTokens: number
  delivery: 'full' | 'compressed' | 'truncated'
  compression?: AssembleContextSourceEvidence['compression']
}

async function assertSourceTransformResult(
  result: NonNullable<Awaited<ReturnType<NonNullable<AssembleContextInput['sourceTransformer']>>>>,
  input: {
    content: string
    originalTokens: number
    sourceBudgetTokens: number
    inputBudgetTokens: number
  },
): Promise<void> {
  const evidence = result.compression
  if (
    evidence.version !== 1
    || evidence.promptVersion !== 'agent-context-compression-v1'
    || evidence.sourceHash !== await hashContextSource(input.content)
    || evidence.targetTokens !== input.sourceBudgetTokens
    || !Number.isInteger(evidence.attempts)
    || evidence.attempts < 0
    || !Number.isInteger(evidence.requiredAnchorCount)
    || evidence.requiredAnchorCount < 1
    || !Number.isInteger(evidence.coveredAnchorCount)
    || evidence.coveredAnchorCount < 0
    || evidence.coveredAnchorCount > evidence.requiredAnchorCount
  ) throw new Error('[assembleContext] 上下文转换证据无效')
  if (evidence.outcome === 'verified') {
    if (
      evidence.fallback !== 'none'
      || !/^[a-f0-9]{64}$/.test(evidence.artifactHash ?? '')
      || evidence.coveredAnchorCount !== evidence.requiredAnchorCount
      || result.delivery !== 'compressed'
      || !result.content
      || estimateTokens(result.content) >= input.originalTokens
      || estimateTokens(result.content) > input.sourceBudgetTokens
      || result.allowSourceBudgetOverflow
    ) throw new Error('[assembleContext] 已验证压缩产物与交付内容不一致')
    return
  }
  if (
    evidence.outcome !== 'fallback'
    || evidence.fallback === 'none'
    || evidence.artifactHash !== undefined
    || !evidence.failureCode?.trim()
  ) throw new Error('[assembleContext] 上下文转换回退证据无效')
  if (evidence.fallback === 'full-source') {
    if (
      result.content !== input.content
      || result.delivery !== 'full'
      || result.allowSourceBudgetOverflow !== true
      || input.originalTokens > input.inputBudgetTokens
    ) throw new Error('[assembleContext] 单来源全文回退越界')
  } else if (result.content !== undefined || result.delivery !== undefined || result.allowSourceBudgetOverflow) {
    throw new Error('[assembleContext] 确定性截断回退不得提供旁路内容')
  }
}

/**
 * 输入预算 = 所选模型的上下文窗口(减输出预留与安全边际)。
 * 这样上下文只在「真的接近模型窗口」时才按优先级软裁,而不是被固定小预算提前砍。
 */
function deriveInputBudget(capacity?: ModelCapacityV1): number {
  // Old role/source budgets are compatibility metadata, not new task quotas.
  // Infinity is local arithmetic only; the returned manifest records actual
  // selected material size when the connection's capacity is unknown.
  return capacity ? serviceInputBudgetV1(capacity) ?? Infinity : Infinity
}

export async function assembleContext(input: AssembleContextInput): Promise<AssembleContextResult> {
  maybeInjectHarnessFaultV1('context.before-assemble')
  input = { ...input, locale: input.locale ?? 'zh-CN', scope: input.scope && { ...input.scope }, sourceKeys: input.sourceKeys && [...input.sourceKeys],
    ...(input.worldHistoryScope ? { worldHistoryScope: { ...input.worldHistoryScope } } : {}),
    ...(input.continuitySnapshot ? { continuitySnapshot: structuredClone(input.continuitySnapshot) } : {}) }
  await prepareRegisteredContextLocale(input.locale!)
  const t = registeredContextTranslator(input.locale!)
  if (input.worldHistoryScope && input.scope) throw new Error(t('worldHistoryMixedScope'))
  const scope: AgentRunOwnerScopeV1 = input.worldHistoryScope ? (await resolveWorldAuthoringOwnershipV1(input.worldHistoryScope, Dexie.currentTransaction ?? undefined)).scope : await resolveReadScope(input)
  const resolvedBase: AssembleContextInput = { ...input, projectId: scope.projectId, ...(isWorkContextOwnerV1(scope) ? { scope } : { worldHistoryScope: { projectId: scope.projectId, worldId: scope.worldId } }) }
  // Connection credentials are used only by capability discovery, never by registered readers.
  delete resolvedBase.modelConfig
  const selected = selectSources(resolvedBase)
  if (input.worldHistoryScope && (!input.sourceKeys?.length || selected.some(source => source.ownerFrom !== 'world' || source.worldAuthoring !== 'history-analysis-v1'))) throw new Error(t('worldHistorySourcesOnly'))
  await assertContextAnchors(resolvedBase, selected)
  const preparedConfig = input.modelConfig ? await prepareModelCapacityV1(input.modelConfig) : undefined
  let inputBudget = deriveInputBudget(preparedConfig?.modelCapacity)
  const needsContinuity = selected.some(source => (
    source.key === 'previousChapterEnding'
    || source.key === 'chapterContinuityHandoff'
    || source.key === 'previousPlanReconciliation'
    || source.key === 'recentChapterSummaries'
  ))
  const workScope = isWorkContextOwnerV1(scope) ? scope : undefined
  if (needsContinuity && !workScope) throw new Error(t('worldHistoryNoContinuity'))
  const continuitySnapshot = needsContinuity && workScope
    ? resolvedBase.continuitySnapshot ?? (resolvedBase.chapterId != null ? await prepareContinuityContext({
        projectId: scope.projectId, chapterId: resolvedBase.chapterId, scope: workScope,
      }) : undefined)
    : undefined
  const resolvedInput: AssembleContextInput = continuitySnapshot && workScope
    ? { ...resolvedBase, continuitySnapshot: localizePreparedContinuityContext(continuitySnapshot, workScope, resolvedBase.chapterId, input.locale!, registeredContextTranslator(input.locale!)) }
    : resolvedBase
  const omitted: string[] = []
  const omittedEvidence: AssembleContextSourceEvidence[] = []
  const keyedSegments: KeyedContextSegment[] = []
  const atomicBudgetTrimmed = new Map<string, AssembleContextSourceEvidence>()

  const omit = (key: string, sourceHash?: string): void => {
    omitted.push(key)
    omittedEvidence.push({
      key,
      status: 'omitted',
      delivery: 'none',
      ...(sourceHash ? { sourceHash } : {}),
      originalCharacters: 0,
      inputCharacters: 0,
      originalTokens: 0,
      inputTokens: 0,
    })
  }

  for (const source of selected) {
    if (source.ownerFrom && source.ownerFrom !== 'workspace' && source.ownerFrom !== 'instance') {
      const ownerId = source.ownerFrom === 'world' ? scope.worldId : scope.workId
      if (!Number.isInteger(ownerId)) {
        omit(source.key)
        continue
      }
    }
    if (!requirementsMet(source, resolvedInput)) {
      omit(source.key)
      continue
    }
    if (source.enabled && !await source.enabled(resolvedInput)) {
      omit(source.key)
      continue
    }
    let content: string
    try { content = await source.read(resolvedInput) }
    catch (cause) { throw localizeStateFieldsError(input.locale!, cause) }
    const sourceHash = await hashContextSource(content)
    if (!content.trim()) {
      omit(source.key, sourceHash)
      continue
    }
    // 单一源也不能突破整个请求预算。L0/protected 只表示不得整段丢弃，
    // 不表示可以绕过总窗口；截断会留下显式标记并进入 tokens 元数据。
    const completeTaskBaseline = source.budgetTokens === null && ['referenceDerivedBaseline', 'referenceAnalysisPrivateChunk'].includes(source.key)
    if (completeTaskBaseline) {
      if (selected.length !== 1) throw new Error('完整任务基线必须由专项执行器单独装配。')
      inputBudget = Math.max(1, estimateTokens(content))
    }
    const sourceBudgetTokens = inputBudget
    const originalTokens = estimateTokens(content)
    if (source.atomic && originalTokens > sourceBudgetTokens) {
      // Atomic forbids partial delivery. Optional sources may still be dropped
      // whole; protected contracts must fail before dispatch instead.
      if (source.layer !== 'L0' && !source.protectedFromTrim) {
        atomicBudgetTrimmed.set(source.key, {
          key: source.key, status: 'trimmed', delivery: 'none', sourceHash,
          originalCharacters: content.length, inputCharacters: 0,
          originalTokens, inputTokens: 0,
        })
        continue
      }
      throw new AtomicContextSourceBudgetErrorV1(source.key, originalTokens, sourceBudgetTokens)
    }
    const transformed = originalTokens > sourceBudgetTokens && input.sourceTransformer
      ? await input.sourceTransformer({
          source: {
            key: source.key,
            label: registeredContextSourceLabel(source.key, input.locale!, source.label),
            layer: source.layer,
            budgetTokens: source.budgetTokens,
            protectedFromTrim: source.protectedFromTrim,
          },
          content,
          originalTokens,
          sourceBudgetTokens,
          inputBudgetTokens: inputBudget,
        })
      : undefined
    if (transformed) {
      await assertSourceTransformResult(transformed, {
        content,
        originalTokens,
        sourceBudgetTokens,
        inputBudgetTokens: inputBudget,
      })
    }
    let preparedContent = content
    let delivery: KeyedContextSegment['delivery'] = 'full'
    if (transformed?.content != null) {
      const transformedTokens = estimateTokens(transformed.content)
      const overflowAllowed = transformed.allowSourceBudgetOverflow === true
        && transformed.delivery === 'full'
        && transformed.content === content
        && transformedTokens <= inputBudget
      if (transformedTokens > sourceBudgetTokens && !overflowAllowed) {
        throw new Error(`[assembleContext] 来源 ${source.key} 转换后仍超出预算`)
      }
      preparedContent = transformed.content
      delivery = transformed.delivery ?? (transformedTokens < originalTokens ? 'compressed' : 'full')
    }
    const capped = delivery === 'full'
      && preparedContent === content
      && originalTokens > sourceBudgetTokens
      && transformed?.allowSourceBudgetOverflow !== true
      ? capContextSourceByBudget(content, sourceBudgetTokens)
      : { content: preparedContent, truncated: false }
    const compression = transformed?.compression ?? (capped.truncated ? {
      version: 1 as const,
      promptVersion: 'agent-context-compression-v1' as const,
      outcome: 'fallback' as const,
      fallback: 'deterministic-truncation' as const,
      sourceHash,
      attempts: 0,
      targetTokens: sourceBudgetTokens,
      requiredAnchorCount: 1,
      coveredAnchorCount: 0,
      failureCode: 'source-budget-exceeded-without-semantic-transformer',
    } : undefined)
    keyedSegments.push({
      key: source.key,
      exactContent: content,
      sourceHash,
      originalCharacters: content.length,
      segment: {
        label: registeredContextSourceLabel(source.key, input.locale!, source.label),
        layer: source.layer,
        content: capped.content,
        tokens: estimateTokens(capped.content),
        trimmable: source.layer !== 'L0' && !source.protectedFromTrim,
      },
      originalTokens,
      delivery: capped.truncated ? 'truncated' : delivery,
      compression,
    })
  }

  const totalBeforeTrim = keyedSegments.reduce((sum, s) => sum + s.segment.tokens, 0)
    + [...atomicBudgetTrimmed.values()].reduce((sum, evidence) => sum + evidence.originalTokens, 0)
  const overBudgetBeforeTrim = totalBeforeTrim > inputBudget
  const { kept, trimmed } = trimToFit(keyedSegments, inputBudget)
  trimmed.push(...atomicBudgetTrimmed.keys())
  const segments = kept.map(s => s.segment)
  const totalInputTokens = segments.reduce((sum, s) => sum + s.tokens, 0)
  const keptKeys = new Set(kept.map(item => item.key))
  const sourceEvidence: AssembleContextSourceEvidence[] = selected.map(source => {
    const atomicTrimmed = atomicBudgetTrimmed.get(source.key)
    if (atomicTrimmed) return atomicTrimmed
    const omittedItem = omittedEvidence.find(item => item.key === source.key)
    if (omittedItem) return omittedItem
    const item = keyedSegments.find(segment => segment.key === source.key)
    if (!item) {
      throw new Error(`[assembleContext] 来源 ${source.key} 缺少装配证据`)
    }
    if (!keptKeys.has(source.key)) {
      return {
        key: source.key,
        status: 'trimmed',
        delivery: 'none',
        sourceHash: item.sourceHash,
        originalCharacters: item.originalCharacters,
        inputCharacters: 0,
        originalTokens: item.originalTokens,
        inputTokens: 0,
      }
    }
    return {
      key: source.key,
      status: 'included',
      delivery: item.delivery,
      sourceHash: item.sourceHash,
      originalCharacters: item.originalCharacters,
      inputCharacters: item.segment.content.length,
      originalTokens: item.originalTokens,
      inputTokens: item.segment.tokens,
      ...(item.compression ? { compression: item.compression } : {}),
    }
  })

  const result: AssembleContextResult = {
    text: segments.map(s => s.content).join('\n\n'),
    segments,
    included: kept.map(s => s.key),
    omitted,
    trimmed,
    sourceEvidence,
    sourceSnapshots: kept.filter(item => (
      item.delivery === 'compressed' || item.delivery === 'truncated'
    )).map(item => ({ key: item.key, content: item.exactContent })),
    totalInputTokens,
    inputBudget: Number.isFinite(inputBudget) ? inputBudget : Math.max(1, totalInputTokens),
    overBudgetBeforeTrim,
    overBudgetAfterTrim: totalInputTokens > inputBudget,
  }
  maybeInjectHarnessFaultV1('context.after-assemble')
  return result
}

async function assertContextAnchors(input: AssembleContextInput, selected: ContextSource[]): Promise<void> {
  if (!input.scope) return
  const detachedContinuity = input.continuitySnapshot != null
    && selected.length > 0
    && selected.every(source => source.acceptsDetachedContinuitySnapshot)
  if (input.chapterId != null && !detachedContinuity) {
    const chapter = await db.chapters.get(input.chapterId)
    if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
      throw new Error('[assembleContext] chapterId 不属于当前 Work')
    }
  }
  if (input.outlineNodeId != null) {
    const node = await db.outlineNodes.get(input.outlineNodeId)
    if (!node || !await assertRecordInScope(input.scope, 'outlineNodes', node, { owner: 'work' })) {
      throw new Error('[assembleContext] outlineNodeId 不属于当前 Work')
    }
  }
  if (input.adaptationProjectId != null) {
    const root = await db.adaptationProjects.get(input.adaptationProjectId)
    if (!root
      || root.projectId !== input.scope.projectId
      || root.worldId !== input.scope.worldId
      || root.workId !== input.scope.workId) {
      throw new Error('[assembleContext] adaptationProjectId 不属于当前目标 Work')
    }
  }
  if (input.screenplaySceneIds?.length) {
    if (new Set(input.screenplaySceneIds).size !== input.screenplaySceneIds.length) throw new Error('[assembleContext] screenplaySceneIds 不得重复')
    for (const sceneId of input.screenplaySceneIds) {
      const scene = await db.screenplayScenes.get(sceneId)
      if (!scene || !await assertRecordInScope(input.scope, 'screenplayScenes', scene, { owner: 'work' })) {
        throw new Error('[assembleContext] screenplaySceneIds 越过当前目标 Work')
      }
      if (input.adaptationProjectId != null && scene.adaptationProjectId !== input.adaptationProjectId) {
        throw new Error('[assembleContext] screenplaySceneIds 不属于指定改编')
      }
    }
  }
  if (input.comicPageIds?.length) {
    if (new Set(input.comicPageIds).size !== input.comicPageIds.length) throw new Error('[assembleContext] comicPageIds 不得重复')
    for (const pageId of input.comicPageIds) {
      const page = await db.comicPages.get(pageId)
      if (!page || !await assertRecordInScope(input.scope, 'comicPages', page, { owner: 'work' })) {
        throw new Error('[assembleContext] comicPageIds 越过当前目标 Work')
      }
      if (input.adaptationProjectId != null && page.adaptationProjectId !== input.adaptationProjectId) {
        throw new Error('[assembleContext] comicPageIds 不属于指定改编')
      }
    }
  }
  if (input.productRuntimeSessionId != null && selected.some(source => source.requiresProductRuntimeSessionId)) {
    await assertRuntimeContextOwner(input)
  }
}

function selectSources(input: AssembleContextInput): ContextSource[] {
  if (!input.sourceKeys?.length) return CONTEXT_SOURCES.filter(source => !source.explicitSelectionOnly)
  return input.sourceKeys
    .map(key => CONTEXT_SOURCE_BY_KEY.get(key))
    .filter((source): source is ContextSource => !!source)
}

function requirementsMet(source: ContextSource, input: AssembleContextInput): boolean {
  if (source.requiresWorldGroupId && !Object.prototype.hasOwnProperty.call(input, 'worldGroupId')) return false
  if (source.requiresProductRuntimeSessionId && input.productRuntimeSessionId == null) return false
  if (source.requiresOutlineNodeId && input.outlineNodeId == null && input.chapterId == null) return false
  if (
    source.requiresChapterId
    && input.chapterId == null
    && !(source.acceptsOutlineNodeAsChapterBoundary && input.outlineNodeId != null)
  ) return false
  if (source.requiresAdaptationProjectId && input.adaptationProjectId == null) return false
  if (source.requiresAdaptationSourceUnits && (
    input.adaptationProjectId == null
    || input.adaptationSourceManifestVersion == null
    || !input.adaptationSourceUnitKeys?.length
  )) return false
  if (source.requiresScreenplayScenes && (!input.adaptationProjectId || !input.screenplaySceneIds?.length)) return false
  if (source.requiresComicPages && (!input.adaptationProjectId || !input.comicPageIds?.length)) return false
  return true
}

/** Shared deterministic source cap used by production assembly and paired evals. */
export function capContextSourceByBudget(
  content: string,
  budgetTokens: number,
): { content: string; truncated: boolean } {
  if (!budgetTokens || estimateTokens(content) <= budgetTokens) {
    return { content, truncated: false }
  }
  const marker = '\n…（该上下文源已按预算截断）'
  let low = 0
  let high = content.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (estimateTokens(`${content.slice(0, middle)}${marker}`) <= budgetTokens) low = middle
    else high = middle - 1
  }
  return { content: `${content.slice(0, low)}${marker}`, truncated: true }
}

function trimToFit(
  segments: KeyedContextSegment[],
  inputBudget: number,
): { kept: KeyedContextSegment[]; trimmed: string[] } {
  let kept = [...segments]
  const trimmed: string[] = []
  let total = kept.reduce((sum, s) => sum + s.segment.tokens, 0)
  if (total <= inputBudget) return { kept, trimmed }

  for (const layer of LAYERS_BY_TRIM_PRIORITY) {
    if (total <= inputBudget) break
    const removed = kept.filter(s => s.segment.layer === layer && s.segment.trimmable)
    if (!removed.length) continue
    kept = kept.filter(s => s.segment.layer !== layer || !s.segment.trimmable)
    total = kept.reduce((sum, s) => sum + s.segment.tokens, 0)
    trimmed.push(...removed.map(s => s.key))
  }

  return { kept, trimmed }
}

/** Registered host material capture is separate from model assembly. It uses
 * the same reader, exact owner, anchors and enablement; no token override. */
export async function captureRegisteredContextSourceV2<K extends 'manualText' | 'codexExtractionBaseline' | 'codexExtractionProgressV2' | 'worldviewFieldBaselineV2' | 'worldviewFieldContextV2'>(input: {
  sourceKey: K
  context: Pick<AssembleContextInput, 'projectId' | 'scope' | 'worldGroupId' | 'codexCategoryId' | 'manualSourceText' | 'codexExtractionProgressV2'>
}) {
  input = structuredClone(input)
  const source = CONTEXT_SOURCE_BY_KEY.get(input.sourceKey)
  if (!source?.fullCapture || source.fullCapture.version !== 'registered-host-full-v2') throw new Error('来源未登记完整捕获能力。')
  if (!input.context.scope) throw new Error('完整来源捕获需要冻结真实作品作用域。')
  const originalScope = Object.freeze({ ...input.context.scope })
  const resolved: AssembleContextInput = { ...input.context, scope: originalScope, sourceKeys: [input.sourceKey] }
  const scope = await resolveReadScope(resolved)
  if (scope.projectId !== originalScope.projectId || scope.worldId !== originalScope.worldId || scope.workId !== originalScope.workId) {
    throw new Error('来源作用域不能追随当前活动作品改绑。')
  }
  await assertContextAnchors(resolved, [source])
  if (!requirementsMet(source, resolved) || source.enabled && !await source.enabled(resolved)) throw new Error('当前来源不满足登记读取条件。')
  const rawText = await source.read(resolved)
  await assertContextAnchors(resolved, [source])
  if (!rawText.trim()) throw new Error('登记来源没有可捕获的完整内容。')
  const body = {
    version: 'registered-context-source-capture-v2' as const,
    protocolVersion: source.fullCapture.version,
    sourceKey: input.sourceKey, sourceVersion: source.fullCapture.sourceVersion,
    scope: { ...scope }, worldGroupId: input.context.worldGroupId ?? null,
    categoryId: input.context.codexCategoryId ?? null,
    rawText, rawUTF16Length: rawText.length, rawBodyHash: await hashContextSource(rawText),
  }
  // Canonical JSON preserves the raw UTF16 domain (including CRLF and unpaired
  // code units). Its capture hash is not the old reader's authority/version hash.
  const sourceAuthorityHash = await hashContextSource(canonicalStringify({ sourceKey: body.sourceKey, sourceVersion: body.sourceVersion,
    scope: body.scope, worldGroupId: body.worldGroupId, categoryId: body.categoryId, rawBodyHash: body.rawBodyHash }))
  const envelope = { ...body, sourceAuthorityHash }
  return Object.freeze({ ...envelope, captureHash: await hashContextSource(canonicalStringify(envelope)) })
}

/** Render only a frozen registered range for a physical request. Full source
 * remains in its capture; the manifest honestly marks range delivery. */
export async function assembleCapturedCodexContextV2(input: {
  source: Awaited<ReturnType<typeof captureRegisteredContextSourceV2>>
  baseline: Awaited<ReturnType<typeof captureRegisteredContextSourceV2>>
  progress?: Awaited<ReturnType<typeof captureRegisteredContextSourceV2>>
  startChar: number
  endChar: number
}): Promise<AssembleContextResult> {
  const source = structuredClone(input.source), baseline = structuredClone(input.baseline), progress = input.progress && structuredClone(input.progress)
  if (source.sourceKey !== 'manualText' || baseline.sourceKey !== 'codexExtractionBaseline'
    || !Number.isSafeInteger(input.startChar) || !Number.isSafeInteger(input.endChar)
    || input.startChar < 0 || input.endChar <= input.startChar || input.endChar > source.rawText.length) throw new Error('登记原文范围无效。')
  const rows = [{ capture: source, text: source.rawText.slice(input.startChar, input.endChar) }, { capture: baseline, text: baseline.rawText },
    ...(progress ? [{ capture: progress, text: progress.rawText }] : [])]
  for (const row of rows) {
    const { captureHash, ...body } = row.capture
    if (await hashCanonicalValue(body) !== captureHash || canonicalStringify(row.capture.scope) !== canonicalStringify(source.scope)) throw new Error('登记材料已经变化或越过原作品。')
  }
  const segments: ContextSegment[] = rows.map(row => ({ label: row.capture.sourceKey, layer: 'L0',
    content: row.text, tokens: estimateTokens(row.text), trimmable: false }))
  const total = segments.reduce((sum, segment) => sum + segment.tokens, 0)
  return { text: rows.map(row => row.text).join('\n\n'), segments,
    included: rows.map(row => row.capture.sourceKey), omitted: [], trimmed: [], totalInputTokens: total,
    inputBudget: Math.max(1, total), overBudgetBeforeTrim: false, overBudgetAfterTrim: false,
    sourceEvidence: rows.map(row => ({ key: row.capture.sourceKey, status: 'included',
      delivery: row.text === row.capture.rawText ? 'full' : 'truncated', sourceHash: row.capture.rawBodyHash,
      originalCharacters: row.capture.rawUTF16Length, inputCharacters: row.text.length,
      originalTokens: estimateTokens(row.capture.rawText), inputTokens: estimateTokens(row.text) })) }
}

/** Same full-capture protocol, closed recipe; all selected bytes are delivered.
 * It cannot turn a different registered reader into an unbounded source. */
export async function assembleCapturedWorldviewContextV2(captures: readonly Awaited<ReturnType<typeof captureRegisteredContextSourceV2>>[]): Promise<AssembleContextResult> {
  const expected = ['manualText', 'worldviewFieldBaselineV2', 'worldviewFieldContextV2']
  if (captures.length !== expected.length || captures.some((capture, index) => capture.sourceKey !== expected[index])) throw new Error('世界基座完整来源集合无效。')
  const first = captures[0]
  for (const capture of captures) {
    const { captureHash, ...body } = capture
    const versions = ['manualText-full-v2','worldview-field-baseline-full-v2','worldview-field-constraints-full-v2']
    const sourceAuthorityHash = await hashCanonicalValue({ sourceKey:capture.sourceKey,sourceVersion:capture.sourceVersion,scope:capture.scope,
      worldGroupId:capture.worldGroupId,categoryId:capture.categoryId,rawBodyHash:capture.rawBodyHash })
    if (capture.version!=='registered-context-source-capture-v2'||capture.protocolVersion!=='registered-host-full-v2'
      ||capture.sourceVersion!==versions[captures.indexOf(capture)]||capture.rawBodyHash!==await hashContextSource(capture.rawText)
      ||sourceAuthorityHash!==capture.sourceAuthorityHash
      ||await hashCanonicalValue(body) !== captureHash || canonicalStringify(capture.scope) !== canonicalStringify(first.scope)
      || capture.worldGroupId !== first.worldGroupId || capture.rawUTF16Length !== capture.rawText.length) throw new Error('完整来源身份或范围不一致。')
  }
  const segments: ContextSegment[] = captures.map(capture => ({ label: capture.sourceKey, layer: 'L0',
    content: capture.rawText, tokens: estimateTokens(capture.rawText), trimmable: false }))
  const total = segments.reduce((sum, item) => sum + item.tokens, 0)
  return { text: captures.map(capture => `【${capture.sourceKey} | ${capture.captureHash}】\n${capture.rawText}`).join('\n\n'),
    segments, included: [...expected], omitted: [], trimmed: [], totalInputTokens: total, inputBudget: Math.max(1,total),
    overBudgetBeforeTrim: false, overBudgetAfterTrim: false,
    sourceEvidence: captures.map(capture => ({ key: capture.sourceKey, status: 'included', delivery: 'full', sourceHash: capture.rawBodyHash,
      originalCharacters: capture.rawUTF16Length, inputCharacters: capture.rawUTF16Length,
      originalTokens: estimateTokens(capture.rawText), inputTokens: estimateTokens(capture.rawText) })) }
}
