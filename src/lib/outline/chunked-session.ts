import { prepareOutlineRequestLocaleV1 } from "../../i18n/outline-request"
import { getLang, type LangCode } from "../../i18n"
import { formatProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { appendAgentEvent, getOrCreateAgentConversation, readAgentEvents } from '../agent/conversations'
import { parseAgentEventPayload, type ChatMessage, type OutlineNode, type WorkspaceScope } from '../types'
import { assertRecordInScope, readOwnedRows, resolveScope, scopeTransactionTables } from '../workspace/scope'
import { assertWorkspaceContentRevisionFreshV1, captureWorkspaceContentRevisionV1, type WorkspaceContentRevisionVectorV1 } from '../authoring/content-revision'
import { useAIConfigStore } from '../../stores/ai-config'
import { executeRegisteredAIEntryV1 } from '../agent/formal-ai-entry'
import type { AIRequestConfigResolution } from '../ai/client'
import { prepareOutlineGatewayAssemblyV1 } from './gateway-context'
import { createOutlineGenerationTraceV1, readOutlineGenerationCandidateV1, readOutlineGenerationRunStateV1, adoptOutlineGenerationCandidateV1, rejectOutlineGenerationCandidateV1, type OutlineGenerationAuthorityV1, type OutlineGenerationCandidateV1 } from './harness'
import { divideChaptersIntoBlocks, getBlockLabels, type ChunkedGenerationConfig } from './generation-modes'
import { parseChapterOutlineOutput } from '../ai/parse-outline-output'
import type { BlockChoice, BlockGenerationResult } from './chunked-generator'

const TYPE = 'outline-chunked-session-v1'
export interface ChunkedOutlineSession {
  type: typeof TYPE
  sessionId: string
  conversationId: number
  sequence: number
  scope: WorkspaceScope
  worldGroupId: number | null
  volumeId: number
  volumeTitle: string
  volumeSummary: string
  config: ChunkedGenerationConfig
  totalChapters: number
  authorHint?: string
  revision: WorkspaceContentRevisionVectorV1
  blocks: BlockGenerationResult[]
  choices: BlockChoice[]
  selectedChoiceId?: string
  favoriteIds?: string[]
  phase: 'ready' | 'direction' | 'choice' | 'chapters' | 'completed' | 'dismissed' | 'adopted'
  candidateRunId?: number
  inFlightRunId?: number
  awaitingDirectionResponse?: boolean
  awaitingChapterResponse?: boolean
  error?: string
}

type Operation = { fingerprint: string; action: string; outcome?: 'saved' | 'stopped' | 'unknown' | 'failed' }
export interface ChunkedOutlineWriteOptions {
  authority?: OutlineGenerationAuthorityV1
  operation?: Operation
}
type Checkpoint = ChunkedOutlineSession & { operation?: Operation }
const isTerminal = (phase: ChunkedOutlineSession['phase']) => phase === 'dismissed' || phase === 'adopted'

/** Checkpoints use the existing Work-owned conversation lifecycle, with an optimistic writer lock. */
export async function saveChunkedOutlineSession(session: ChunkedOutlineSession, options?: ChunkedOutlineWriteOptions): Promise<void> {
  const locale = getLang()
  await prepareOutlineRequestLocaleV1(locale)
  const authority = options?.authority
  const tables = authority ? scopeTransactionTables(db.agentConversations, db.agentEvents) : [db.agentConversations, db.agentEvents]
  await db.transaction('rw', tables, async transaction => {
    const events = await readAgentEvents(session.conversationId, session.scope)
    const latest = [...events].reverse().find(event => parseAgentEventPayload<{ type?: string }>(event, {}).type === TYPE)
    if ((latest?.sequence ?? 0) !== session.sequence) throw new SfProjectCopyError("/source_862371b08ad44d8c68b8d6a4", '精细生成进度已在其他页面更新，请刷新后继续。')
    await authority?.assertCommitAuthority(transaction)
    const event = await appendAgentEvent({ projectId: session.scope.projectId, scope: session.scope, conversationId: session.conversationId, kind: 'plan', content: ((sfP0, sfP1, sfP2, sfP3) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_64bfb430e483f97cb9759799", `精细章纲：${sfP0} · ${sfP1}/${sfP2} 块 · ${sfP3}`, {p0: sfP0, p1: sfP1, p2: sfP2, p3: sfP3}))(`${(session.volumeTitle)}`, `${(session.blocks.length)}`, `${(session.config.blockCount)}`, `${(session.phase)}`), payload: { ...session, operation: options?.operation } }, transaction)
    session.sequence = event.sequence
  })
}

export async function createChunkedOutlineSession(input: { projectId: number; scope?: WorkspaceScope; volumeId: number; config: ChunkedGenerationConfig; totalChapters: number; authorHint?: string; expectedContentRevision?: WorkspaceContentRevisionVectorV1 }, options?: ChunkedOutlineWriteOptions): Promise<ChunkedOutlineSession> {
  const locale = getLang()
  await prepareOutlineRequestLocaleV1(locale)
  if (!Number.isInteger(input.config.blockCount) || input.config.blockCount < 3 || input.config.blockCount > 7
    || !Number.isInteger(input.totalChapters) || input.totalChapters < input.config.blockCount || input.totalChapters > 500) throw new SfProjectCopyError("/source_a600d507bb215bf72f87a033", '精细生成需要 3–7 块，目标章数须不小于分块数且不超过 500。')
  const scope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const volume = await db.outlineNodes.get(input.volumeId)
  if (!volume || volume.type !== 'volume' || !await assertRecordInScope(scope, 'outlineNodes', volume, { owner: 'work' })) throw new SfProjectCopyError("/source_c771d50a16b52231557ed461", '目标卷不属于当前作品。')
  const worldGroupId = volume.worldGroupId ?? null
  const revision = input.expectedContentRevision ?? await captureWorkspaceContentRevisionV1({ scope, worldGroupId })
  if (input.expectedContentRevision) await assertWorkspaceContentRevisionFreshV1(revision, { scope, worldGroupId })
  const conversation = await getOrCreateAgentConversation({ projectId: input.projectId, scope, worldGroupId, purpose: `outline-chunked:${input.volumeId}`, title: ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_18eeca514b15c1e13a0638ea", `精细章纲 · ${sfP0}`, {p0: sfP0}))(`${(volume.title)}`), assertCommitAuthority: options?.authority?.assertCommitAuthority })
  const events = await readAgentEvents(conversation.id!, scope)
  const latest = [...events].reverse().find(event => parseAgentEventPayload<{ type?: string }>(event, {}).type === TYPE)
  if (latest) {
    const previous = parseAgentEventPayload<ChunkedOutlineSession>(latest, {} as ChunkedOutlineSession)
    if (!isTerminal(previous.phase)) throw new SfProjectCopyError("/source_3dc22f3f5a1b79aa360b43db", '该卷已有未处理的精细生成任务，请先继续或关闭它。')
  }
  const session: ChunkedOutlineSession = { type: TYPE, sessionId: `chunked-${crypto.randomUUID()}`, conversationId: conversation.id!, sequence: latest?.sequence ?? 0, scope, worldGroupId, volumeId: input.volumeId, volumeTitle: volume.title, volumeSummary: volume.summary, config: input.config, totalChapters: input.totalChapters, authorHint: input.authorHint, revision, blocks: [], choices: [], phase: 'ready' }
  await saveChunkedOutlineSession(session, options)
  return session
}

async function findChunkedCheckpoint(scope: WorkspaceScope, volumeId: number | undefined, match: (session: Checkpoint) => boolean) {
  const conversations = await readOwnedRows<{ id: number; purpose: string; updatedAt: number; worldGroupId?: number | null }>(scope, 'agentConversations', { owner: 'work' })
  const channels = conversations.filter(row => volumeId != null ? row.purpose === `outline-chunked:${volumeId}` : row.purpose.startsWith('outline-chunked:'))
  for (const channel of channels.sort((a, b) => b.updatedAt - a.updatedAt)) {
    const events = await readAgentEvents(channel.id, scope)
    for (const event of events.reverse()) {
      const payload = parseAgentEventPayload<Checkpoint | null>(event, null)
      if (payload?.type !== TYPE || channel.purpose !== `outline-chunked:${payload.volumeId}` || (channel.worldGroupId ?? null) !== payload.worldGroupId) continue
      // Scope and sequence come from the validated owner channel and event.
      if (match(payload)) return { ...payload, scope, sequence: event.sequence, conversationId: channel.id }
    }
  }
  return null
}

export async function readChunkedOutlineSession(scope: WorkspaceScope, filter: { volumeId?: number; sessionId?: string; includeTerminal?: boolean } = {}) {
  const visited = new Set<string>()
  return findChunkedCheckpoint(scope, filter.volumeId, session => {
    if (filter.sessionId && session.sessionId !== filter.sessionId || visited.has(session.sessionId)) return false
    visited.add(session.sessionId)
    return Boolean(filter.includeTerminal || !isTerminal(session.phase))
  })
}

export async function readChunkedOutlineOperation(scope: WorkspaceScope, fingerprint: string) {
  return findChunkedCheckpoint(scope, undefined, checkpoint => checkpoint.operation?.fingerprint === fingerprint)
}

export async function recoverChunkedOutlineSession(session: ChunkedOutlineSession, options?: ChunkedOutlineWriteOptions) {
  if (!session.inFlightRunId) return false
  const candidate = await readOutlineGenerationCandidateV1(session.scope, session.inFlightRunId)
  if (candidate?.chunked?.sessionId !== session.sessionId) return false
  const { blockIndex, rawOutput } = candidate.chunked
  const choice = session.choices.find(row => row.id === session.selectedChoiceId)
  const block = divideChaptersIntoBlocks(session.totalChapters, session.config.blockCount)[blockIndex]
  const chapters = parseChapterOutlineOutput(rawOutput, candidate.parserLocale)
  if (!choice || blockIndex !== session.blocks.length || chapters.length !== block?.chapterCount) throw new SfProjectCopyError("/source_de706df209c80939c42987a3", '精细章纲的方向 checkpoint 与候选不匹配。')
  session.blocks = [...session.blocks, { blockIndex, blockLabel: getBlockLabels(session.config.blockCount, candidate.parserLocale)[blockIndex], chapterRange: block.chapterRange, chapters, selectedChoiceId: choice.id, selectedChoice: choice }]
  session.candidateRunId = candidate.runId
  session.inFlightRunId = undefined
  session.awaitingChapterResponse = false
  session.choices = []
  session.favoriteIds = []
  session.selectedChoiceId = undefined
  session.error = undefined
  session.phase = session.blocks.reduce((sum, row) => sum + row.chapters.length, 0) === session.totalChapters ? 'completed' : 'ready'
  await saveChunkedOutlineSession(session, options)
  return true
}

export async function restoreChunkedOutlineSession(projectId: number): Promise<ChunkedOutlineSession | null> {
  const session = await readChunkedOutlineSession(await resolveScope({ projectId }))
  if (session) await recoverChunkedOutlineSession(session)
  return session
}

export async function runChunkedChapterModel(session: ChunkedOutlineSession, messages: ChatMessage[], blockIndex: number, signal?: AbortSignal, options?: ChunkedOutlineWriteOptions & { beforeDispatch: () => Promise<void>; model?: AIRequestConfigResolution }, locale: LangCode = getLang()): Promise<string> {
  await prepareOutlineRequestLocaleV1(locale)
  await assertWorkspaceContentRevisionFreshV1(session.revision, { scope: session.scope, worldGroupId: session.worldGroupId })
  const predecessor = session.candidateRunId ? await readOutlineGenerationCandidateV1(session.scope, session.candidateRunId) : null
  const prior = predecessor?.output
  const config = options?.model?.config ?? useAIConfigStore.getState().config
  const request = { kind: 'chapters' as const, volumeId: session.volumeId }
  const assembled = await prepareOutlineGatewayAssemblyV1({ projectId: session.scope.projectId, scope: session.scope, worldGroupId: session.worldGroupId, request, locale, authorRequest: ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_43dcf85d01af4f0eae38618b", `按作者选定的走向生成第 ${sfP0} 块章纲`, {p0: sfP0}))(`${(blockIndex + 1)}`), config, priorOutlineCandidateText: prior, signal })
  const exactMessages: ChatMessage[] = [{ role: 'system', content: ((sfP0) => formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_8c19d11ad523011771e5d6e2", `使用以下注册上下文创作；前序候选仅用于承接，不得重复输出。\n${sfP0}`, {p0: sfP0}))(`${(assembled.text)}`) }, ...messages]
  const trace = await createOutlineGenerationTraceV1({ projectId: session.scope.projectId, scope: session.scope, worldGroupId: session.worldGroupId, request, assembled, parserLocale: locale, priorOutlineCandidateText: prior,
    chunkedStart: { sessionId: session.sessionId, blockIndex }, contentRevision: session.revision, authority: options?.authority })
  session.inFlightRunId = trace.durable!.runId
  session.awaitingChapterResponse = false
  try {
    await saveChunkedOutlineSession(session, options)
    if (signal?.aborted) throw new DOMException(formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_37237cc82a46aeb5a547c31a", '作者停止生成'), 'AbortError')
    await trace.beforeModel({ prepared: { nodeId: 'outline.chapter', kind: 'outline', editableInput: true, messages: exactMessages }, messages: exactMessages })
    const raw = await executeRegisteredAIEntryV1('outline.chapter.generate', exactMessages, config, { category: 'outline.chapter', projectId: session.scope.projectId,
      transportRetryPolicy: options ? 'none' : undefined }, signal, options && { beforeModelDispatch: async () => {
      await options.beforeDispatch()
      session.awaitingChapterResponse = true
      await saveChunkedOutlineSession(session, options)
    } }, undefined, options?.model)
    await trace.modelResponded(raw)
    const expected = divideChaptersIntoBlocks(session.totalChapters, session.config.blockCount)[blockIndex].chapterCount
    if (parseChapterOutlineOutput(raw, locale).length !== expected) {
      const error = ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_7cd12e1c48b99250f14c39ce", `第 ${sfErrorP0} 块需要 ${sfErrorP1} 章，返回内容未通过章数校验。`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(blockIndex + 1)}`, `${(expected)}`)
      await trace.stepFailed({ phase: 'gate', error })
      session.awaitingChapterResponse = false
      throw error
    }
    const candidate = await trace.persistCandidate(JSON.stringify([...(prior ? parseChapterOutlineOutput(prior, predecessor?.parserLocale) : []), ...parseChapterOutlineOutput(raw, locale)]), { sessionId: session.sessionId, blockIndex, blockTotal: session.config.blockCount, predecessorRunId: predecessor?.runId, rawOutput: raw })
    if (!candidate) throw new SfProjectCopyError("/source_df031ef0f4353571c531bb34", '精细章纲候选未能持久化，已停止。')
    session.candidateRunId = candidate.runId
    // Keep inFlightRunId until the block checkpoint commits, so refresh can recover this exact response.
    return raw
  } catch (error) {
    await trace.terminateRun({ status: signal?.aborted ? 'cancelled' : 'failed', code: error instanceof Error ? error.message : String(error) })
    throw error
  }
}

export async function adoptChunkedOutlineSession(session: ChunkedOutlineSession, options?: ChunkedOutlineWriteOptions): Promise<void> {
  const locale = getLang()
  await prepareOutlineRequestLocaleV1(locale)
  if (session.phase !== 'completed' || !session.candidateRunId) throw new SfProjectCopyError("/source_1b035e4cfc5d8ef099fac79d", '没有可采纳的完整章纲候选。')
  const { candidate, snapshot, intent } = await readOutlineGenerationRunStateV1(session.scope, session.candidateRunId)
  if (!candidate || candidate.chunked?.sessionId !== session.sessionId || candidate.chunked.blockIndex !== session.blocks[session.blocks.length - 1]?.blockIndex
    || parseChapterOutlineOutput(candidate.output, candidate.parserLocale).length !== session.totalChapters) throw new SfProjectCopyError("/source_d530ebf68a19265860b4b7b7", '精细章纲候选来源不匹配。')
  if (snapshot.projection.state !== 'completed') {
    const nodes = await readOwnedRows<OutlineNode>(session.scope, 'outlineNodes', { owner: 'work' })
    const siblings = nodes.filter(row => row.type === 'chapter' && row.parentId === session.volumeId)
    await adoptOutlineGenerationCandidateV1({ candidate, authority: options?.authority, intent: intent ?? { version: 1, kind: 'chapters', destinationVolumeId: session.volumeId, items: parseChapterOutlineOutput(candidate.output, candidate.parserLocale), startingOrder: siblings.length, baseExistingTitles: siblings.map(row => row.title) } })
  }
  let previous = candidate.chunked?.predecessorRunId ? await readOutlineGenerationCandidateV1(session.scope, candidate.chunked.predecessorRunId) : null
  const seen = new Set<number>()
  while (previous && !seen.has(previous.runId)) {
    seen.add(previous.runId)
    await rejectOutlineGenerationCandidateV1(previous, formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_66b29339ebf7e048a81138d3", '此中间候选已合入最终精细章纲并采纳，不再单独采纳。'), options?.authority)
    previous = previous.chunked?.predecessorRunId ? await readOutlineGenerationCandidateV1(session.scope, previous.chunked.predecessorRunId) : null
  }
  session.phase = 'adopted'; session.inFlightRunId = undefined
  await saveChunkedOutlineSession(session, options)
}

export async function dismissChunkedOutlineSession(session: ChunkedOutlineSession, options?: ChunkedOutlineWriteOptions): Promise<void> {
  const locale = getLang()
  await prepareOutlineRequestLocaleV1(locale)
  let candidate: OutlineGenerationCandidateV1 | null = session.candidateRunId ? await readOutlineGenerationCandidateV1(session.scope, session.candidateRunId) : null
  const seen = new Set<number>()
  while (candidate?.chunked?.sessionId === session.sessionId && !seen.has(candidate.runId)) {
    if ((await readOutlineGenerationRunStateV1(session.scope, candidate.runId)).step?.adoptionHash) throw new SfProjectCopyError('/source_99a5ba6b3ca8880d6630b05e', '已写入章节，请先恢复原采纳回执。')
    seen.add(candidate.runId)
    await rejectOutlineGenerationCandidateV1(candidate, formatProjectCopyText(locale === "zh-CN" ? undefined : locale, "/source_8db625dfd2b0084f5dc2b39f", '作者关闭精细生成任务，保留历史证据。'), options?.authority)
    candidate = candidate.chunked?.predecessorRunId ? await readOutlineGenerationCandidateV1(session.scope, candidate.chunked.predecessorRunId) : null
  }
  session.phase = 'dismissed'; await saveChunkedOutlineSession(session, options)
}

export async function setChunkedOutlineFavorite(session: ChunkedOutlineSession, choiceId: string, favorite: boolean, options?: ChunkedOutlineWriteOptions) {
  if (session.phase !== 'choice' || !session.choices.some(choice => choice.id === choiceId)) throw new SfProjectCopyError('/source_4853b512a0fb72f377afd51e', '剧情走向已变化，请重新核对。')
  const ids = new Set(session.favoriteIds)
  if (favorite) ids.add(choiceId)
  else ids.delete(choiceId)
  const updated = { ...session, favoriteIds: [...ids] }
  await saveChunkedOutlineSession(updated, options)
  Object.assign(session, updated)
}
