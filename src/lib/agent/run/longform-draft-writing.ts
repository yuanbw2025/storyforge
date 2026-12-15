import { projectCopyErrorMessage } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfMainConcatError, ProjectCopyText as SfMainDiagnosticText } from "../../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../../i18n/project-copy-value"
import { captureOutlineRequestInstructionsV1 } from "../../outline/prompt-instructions"
import type { LangCode } from "../../../i18n/catalog"
import { prepareProjectCopyLocale } from "../../../i18n/project-copy"
import { formatProjectCopyText as sfMainText } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { useAIConfigStore } from '../../../stores/ai-config'
import { usePromptStore } from '../../../stores/prompt'
import { buildChapterContentRequestV1 } from '../../ai/adapters/chapter-adapter'
import { buildChapterOutlinePrompt } from '../../ai/adapters/outline-adapter'
import { describeResolvedAIRequestSettingsV1, resolveRequestConfig, type ChatRequestOptions, type ChatResult } from '../../ai/client'
import { readAgentRunArtifactExactV1, recordAgentRunArtifactV1 } from '../../memory/artifact-store'
import type { GeneratedOutlineItem } from '../../outline/adopt-generation'
import { assembleContext } from '../../registry/assemble-context'
import type { PromptTemplate } from '../../types/prompt'
import type { ChatMessage, WorkspaceScope } from '../../types'
import type { AgentRunEventPayloadByTypeV1 } from '../../types/agent-run'
import { buildCreativeCallEvidenceV1 } from '../creative-execution'
import { creativeArtifactCanAdoptV1, parseCreativeArtifactV1 } from '../creative-reliability'
import { assertAgentSkillExecutionBindingV1 } from '../execution-binding'
import { executeFrozenFormalAIEntryV1, freezeFormalAIEntryBindingV1 } from '../formal-ai-entry'
import { MAX_OUTLINE_COPILOT_ITEMS_V1, parseOutlineCandidateDraft } from '../outline-copilot'
import { parseProseCandidateDraft } from '../prose-copilot'
import { getAgentSkillV1 } from '../skill-registry'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from './creation-response-evidence'
import { appendAgentRunEventV1, type AgentRunSnapshotV1 } from './event-store'
import { hashCanonicalValue } from './hash'

export const LONGFORM_DRAFT_MODELS = {
  plan: { skillId: 'outline.longform-draft-plan', entryId: 'longform.draft.plan', category: 'outline.chapter' },
  chapter: { skillId: 'prose.longform-draft', entryId: 'longform.draft.chapter', category: 'chapter.content' },
} as const

export const LONGFORM_BOOK_MODELS = {
  foundation: { skillId: 'outline.longform-book-design', entryId: 'longform.book.design', category: 'story.generate' },
  volumes: { skillId: 'outline.longform-book-design', entryId: 'longform.book.design', category: 'outline.volume' },
  outline: { skillId: 'outline.longform-book-design', entryId: 'longform.book.design', category: 'outline.chapter' },
  prose: { skillId: 'prose.longform-book', entryId: 'longform.book.prose', category: 'chapter.content' },
  memory: { skillId: 'prose.longform-book', entryId: 'longform.book.prose', category: 'chapter.memory' },
} as const

export const PLAN_STEP = 'longform-draft.plan'
export const REVIEW_STEP = 'longform-draft.review'
export const MAX_DRAFT_CHAPTERS = MAX_OUTLINE_COPILOT_ITEMS_V1
export const MAX_DRAFT_ATTEMPTS = 2
export const chapterStep = (index: number) => 'longform-draft.chapter-' + (index + 1)

const CANDIDATE_KIND = 'longform-draft-step-v1'
export type LongformDraftModelStageV1 = keyof typeof LONGFORM_DRAFT_MODELS
export type BookModelStage = keyof typeof LONGFORM_BOOK_MODELS
const MODEL_ROUTES = { ...LONGFORM_DRAFT_MODELS, ...LONGFORM_BOOK_MODELS }
type LongformModelStage = keyof typeof MODEL_ROUTES

function modelRoute(stage: LongformModelStage, locale?: LangCode) {
  const { category } = MODEL_ROUTES[stage]
  const template = usePromptStore.getState().getActive(category, locale)
  const meta = {
    category, configOverrides: template.modelOverride,
    transportRetryPolicy: 'none' as const, contextOverflowPolicy: 'reject' as const,
  }
  const resolution = resolveRequestConfig(useAIConfigStore.getState().config, meta)
  return { template, meta, resolution }
}

export async function freezeLongformDraftModelV1(stage: LongformModelStage, locale?: LangCode, route = modelRoute(stage, locale)) {
  const { provider, model, baseUrl, temperature, maxTokens } = route.resolution.config
  const { moduleKey, systemPrompt, userPromptTemplate, parameters, modelOverride, examples, continuityMode } = route.template
  return {
    provider, model, ...(locale === undefined ? {} : { instructionLocale: locale }),
    routeHash: await hashCanonicalValue({ provider, model, baseUrl, temperature, maxTokens, presetId: route.resolution.presetId }),
    templateHash: await hashCanonicalValue({ moduleKey, systemPrompt, userPromptTemplate, parameters, modelOverride, examples, continuityMode }),
    entry: await freezeFormalAIEntryBindingV1(MODEL_ROUTES[stage].entryId),
  }
}

export type LongformDraftModelV1 = Awaited<ReturnType<typeof freezeLongformDraftModelV1>>

/** Confirmation data stays in the live author window. The credential digest is never exported or journaled. */
export async function describeLongformDraftModelV1<Stage extends LongformModelStage>(stage: Stage, route = modelRoute(stage)) {
  const frozen = await freezeLongformDraftModelV1(stage, undefined, route)
  const { config } = route.resolution
  let destination: string = config.provider
  try { destination = new URL(config.baseUrl).origin } catch { /* A local client can have no HTTP origin. */ }
  const fingerprint = await hashCanonicalValue({ routeHash: frozen.routeHash, templateHash: frozen.templateHash, entry: frozen.entry, credential: config.apiKey })
  return { stage, model: frozen.model, provider: frozen.provider, destination, routeHash: frozen.routeHash, templateHash: frozen.templateHash, fingerprint }
}

export type LongformDraftModelReviewV1<Stage extends LongformModelStage = LongformDraftModelStageV1> =
  Awaited<ReturnType<typeof describeLongformDraftModelV1<Stage>>>

export async function appendLongformDraftEventV1<T extends keyof AgentRunEventPayloadByTypeV1>(
  scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T],
) {
  return appendAgentRunEventV1({ scope, runId: snapshot.run.id, expectedLastSequence: snapshot.projection.lastSequence, type, payload })
}

function findStepArtifact(snapshot: AgentRunSnapshotV1, stepId: string, attempt: number, kind: 'raw-response' | 'rendered-request', contentHash?: string) {
  return [...snapshot.events].reverse().find(event => event.type === 'evidence.artifact.recorded'
    && event.payload.stepId === stepId && event.payload.attempt === attempt
    && event.payload.artifactKind === kind && (contentHash === undefined || event.payload.contentHash === contentHash))
}

export function hasUnresolvedLongformDraftRequestV1(snapshot: AgentRunSnapshotV1, stepId: string) {
  const step = snapshot.projection.steps[stepId]
  if (step?.status !== 'running') return false
  return snapshot.events.some(event => event.type === 'model.requested'
    && event.payload.stepId === stepId && event.payload.attempt === step.attempt)
    && !findStepArtifact(snapshot, stepId, step.attempt, 'raw-response')
}

export async function readLongformDraftStepV1(snapshot: AgentRunSnapshotV1, stepId: string) {
  const step = snapshot.projection.steps[stepId]
  if (step?.status !== 'succeeded') return null
  const hash = step.candidateHash
  const stored = snapshot.events.some(event => event.type === 'evidence.artifact.recorded'
    && event.payload.artifactKind === 'tool-result' && event.payload.contentHash === hash
    && event.payload.stepId === stepId && event.payload.attempt === step.attempt)
  if (!hash || !stored || step.outputHash !== hash) throw new SfProjectCopyError("/source_388f5ef6c2f73331fbcdfea6", '找不到已验证的初稿候选。')
  const row = JSON.parse(await readAgentRunArtifactExactV1({ projectId: snapshot.run.projectId, artifactKind: 'tool-result', contentHash: hash }))
  if (row.kind !== CANDIDATE_KIND || row.stepId !== stepId) throw new SfProjectCopyError("/source_3c19a6b3f0831301c4a70153", '初稿候选与原任务不匹配。')
  const artifact = parseCreativeArtifactV1(row.artifact)
  if (!creativeArtifactCanAdoptV1(artifact)) throw new SfProjectCopyError("/source_085097ab875601cb6d9a3f28", '初稿候选未通过验证。')
  const context = [...snapshot.events].reverse().find(event => event.type === 'context.assembled'
    && event.payload.stepId === stepId && event.payload.attempt === step.attempt)
  if (!context || context.type !== 'context.assembled') throw new SfProjectCopyError("/source_90fa54282ee688834add4b9d", '初稿候选缺少原始资料证据。')
  return { text: artifact.editableText, hash, manifestHash: context.payload.manifestHash, truncated: row.truncated === true }
}

export class LongformDraftStepError extends SfNativeDiagnosticError {
  constructor(message: string | SfNativeDiagnosticFragment, readonly canRetry: boolean, readonly cause?: unknown) {
    super(message)
    this.name = 'LongformDraftStepError'
  }
}

export class LongformDraftOutputError extends LongformDraftStepError {
  constructor(message: string | SfNativeDiagnosticFragment, cause?: unknown) {
    super(message, true, cause)
    this.name = 'LongformDraftOutputError'
  }
}

function parseModelDraft(raw: string, stage: LongformDraftModelStageV1, chapterCount: number): string {
  if (stage === 'chapter') return parseProseCandidateDraft(raw)
  const plan = parseOutlineCandidateDraft(raw)
  if (plan.length !== chapterCount) throw ((sfMainDiagP0,sfMainDiagP1)=>new SfMainConcatError("/source_a68fec36dcfe9ccbc568a130", `章纲需要恰好 ${sfMainDiagP0} 章，模型返回了 ${sfMainDiagP1} 章。`, {p0:sfMainDiagP0,p1:sfMainDiagP1}))(`${(chapterCount)}`,`${(plan.length)}`)
  return JSON.stringify(plan)
}

export async function runLongformDraftStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: string
  stage: LongformDraftModelStageV1
  model: LongformDraftModelV1
  chapterCount: number
  wordsPerChapter: number
  volumeTitle: string
  brief: string
  chapter?: { index: number; outline: GeneratedOutlineItem[]; previousText: string }
  assertFresh: () => Promise<void>
  assertModelAuthority?: (model: LongformDraftModelReviewV1) => Promise<void>
  signal?: AbortSignal
}) {
  const { chapter } = input
  const locale = input.model.instructionLocale
  const predecessors = chapter && [
    sfMainText(locale,"/source_a36ec7f5fbda58d40f1f96d1",'【本轮尚未采纳的全书章纲】'),
    ...chapter.outline.map((item, index) => ((sfMainP0,sfMainP1,sfMainP2)=>sfMainText(locale,"/source_443d54dfdee111c8512b74ee",`第 ${sfMainP0} 章 ${sfMainP1}：${sfMainP2}`,{p0:sfMainP0,p1:sfMainP1,p2:sfMainP2}))(`${((index + 1))}`,`${(item.title)}`,`${(item.summary)}`)),
    ...(chapter.previousText ? [sfMainText(locale,"/source_cd48b389cf29b37e11dfb1ba",'【本轮初稿前一章正文，承接其实际结尾】'), chapter.previousText] : []),
  ].join('\n\n')
  return runLongformModelStepV1({
    ...input, predecessors,
    parse: raw => parseModelDraft(raw, input.stage, input.chapterCount),
    render: async (context, template) => {
      const count = input.chapterCount
      if (chapter) {
        const target = chapter.outline[chapter.index]
        const position = ((sfMainP0,sfMainP1)=>sfMainText(locale,"/source_a41437da464d4678c5a23287",`第 ${sfMainP0} 章，共 ${sfMainP1} 章。`,{p0:sfMainP0,p1:sfMainP1}))(`${((chapter.index + 1))}`,`${(count)}`)
        const ending = chapter.index === count - 1 ? sfMainText(locale,"/source_5eed6754d1061aff4e8e35d5",'本章是结局，请解决全书主要冲突，收束人物弧光。') : sfMainText(locale,"/source_29cf8877b2ba163079e18e9c",'只写本章，不提前写后续各章。')
        return buildChapterContentRequestV1(
          target.title, target.summary, context, '',
          chapter.previousText ? sfMainText(locale,"/source_3ce4411a991fcc34e1f09c4f",'（见本轮初稿前一章正文）') : '', '',
          ((sfMainP0,sfMainP1,sfMainP2)=>sfMainText(locale,"/source_5ad21e27e675a4144599f26b",`本章正文目标约 ${sfMainP0} 字。${sfMainP1}${sfMainP2}按上文冻结的作者要求写作，正文直接从场景开始，输出本章正文，不重复章名，不输出提纲或写作说明。`,{p0:sfMainP0,p1:sfMainP1,p2:sfMainP2}))(`${(input.wordsPerChapter)}`,`${(position)}`,`${(ending)}`),
          { requiredGatewayContext: context, locale, template },
        ).messages
      }
      const direction = ((sfMainP0)=>sfMainText(locale,"/source_2c94d13479636fc9029d2d55",`根据本轮作者要求，为一部首尾完整的长篇初稿拟定恰好 ${sfMainP0} 章。第一章建立故事，最后一章收束主要冲突，分配关键转折、伏笔与回收。每章摘要需说明场景目标、行动、结果与交接。仅返回按章序排列的 JSON 数组，每项只有 title 与 summary 两个非空字符串字段。`,{p0:sfMainP0}))(`${(count)}`)
      const messages = buildChapterOutlinePrompt(input.volumeTitle, direction, context, '', direction, {
        instructions: locale === undefined ? undefined : await captureOutlineRequestInstructionsV1("outline.chapter", locale), parameterValues: { ...Object.fromEntries((template.parameters ?? []).map(parameter => [parameter.key, parameter.default])), chapterCount: count },
      })
      if (!messages.some(message => message.content.includes(context))) messages.push({ role: 'user', content: context })
      messages.push({ role: 'user', content: direction })
      return messages
    },
  })
}

export async function runLongformModelStepV1<Stage extends LongformModelStage>(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: string
  stage: Stage
  model: LongformDraftModelV1
  brief: string
  predecessors?: string
  render: (context: string, template: PromptTemplate) => ChatMessage[] | Promise<ChatMessage[]>
  parse: (raw: string, truncated: boolean) => string | Promise<string>
  assertFresh: () => Promise<void>
  assertModelAuthority?: (model: LongformDraftModelReviewV1<Stage>) => Promise<void>
  signal?: AbortSignal
}) {
  const { scope, stepId, stage } = input
  const locale = input.model.instructionLocale
  if (locale !== undefined) await prepareProjectCopyLocale(locale)
  let snapshot = input.snapshot
  const attempt = snapshot.projection.steps[stepId].attempt
  const savedResponse = findStepArtifact(snapshot, stepId, attempt, 'raw-response')
  let raw: string
  let messages: ChatMessage[]
  let result: ChatResult
  let manifestHash: string
  let durationMs: number

  if (savedResponse?.type === 'evidence.artifact.recorded') {
    const response = JSON.parse(await readAgentRunArtifactExactV1({
      projectId: scope.projectId, artifactKind: 'raw-response', contentHash: savedResponse.payload.contentHash,
    }))
    const dispatched = snapshot.events.find(event => event.type === 'model.requested'
      && event.payload.stepId === stepId && event.payload.attempt === attempt)
    const request = findStepArtifact(snapshot, stepId, attempt, 'rendered-request', response.requestArtifactHash)
    if (response.version !== 'creation-model-response-v1' || typeof response.raw !== 'string'
      || dispatched?.type !== 'model.requested' || dispatched.payload.bindingHash !== response.requestArtifactHash
      || request?.type !== 'evidence.artifact.recorded') throw new SfProjectCopyError("/source_40c97ddba9056211f109b6b9", '已收到的初稿无法与原请求核对。')
    const body = JSON.parse(await readAgentRunArtifactExactV1({
      projectId: scope.projectId, artifactKind: 'rendered-request', contentHash: request.payload.contentHash,
    }))
    if (body.contextManifestHash !== response.contextManifestHash || body.contractHash !== snapshot.run.contractHash) {
      throw new SfProjectCopyError("/source_e643ffe3f1f8b0f1f9444137", '已收到的初稿资料证据与原请求不匹配。')
    }
    raw = response.raw
    durationMs = Math.max(0, savedResponse.createdAt - dispatched.createdAt)
    manifestHash = response.contextManifestHash
    messages = body.messages
    result = { finishReason: response.observation.finishReason ?? undefined, usage: response.observation.usage ?? undefined }
  } else {
    if (hasUnresolvedLongformDraftRequestV1(snapshot, stepId)) {
      throw new LongformDraftStepError(new SfMainDiagnosticText("/source_9db525f28c394ae479b72d9c", `上一次请求已发出，结果尚不明确。已保存的初稿可以导出。`), false)
    }
    await input.assertFresh()
    const route = modelRoute(stage, locale)
    const current = await freezeLongformDraftModelV1(stage, locale, route)
    if (current.routeHash !== input.model.routeHash || current.templateHash !== input.model.templateHash) {
      throw new LongformDraftStepError(new SfMainDiagnosticText("/source_93e88242a4fcc03149897c9a", `模型连接或写作模板已变化。恢复原设置后可以继续。`), true)
    }
    const skill = getAgentSkillV1(MODEL_ROUTES[stage].skillId)
    const contract = snapshot.contract
    const binding = contract.version === 1 && contract.executionBindings?.find(row => row.stepId === stepId)
    if (!binding) throw new SfProjectCopyError("/source_af4d5e2b32845a6ada2f1c7e", '本步缺少已冻结的写作 Skill。')
    const { stepId: _boundStep, ...executionBinding } = binding
    assertAgentSkillExecutionBindingV1(executionBinding, skill)
    const assembled = await assembleContext({
      projectId: scope.projectId, scope, worldGroupId: snapshot.run.worldGroupId ?? null,
      modelConfig: route.resolution.config, sourceKeys: [...skill.contextSourceKeys],
      locale, manualSourceText: input.brief, longformDraftPredecessors: input.predecessors,
    })
    if (!assembled.included.includes('manualText') || (input.predecessors && !assembled.included.includes('longformDraftPredecessors'))
      || assembled.trimmed.length) throw new LongformDraftStepError(new SfMainDiagnosticText("/source_8e78af1e9f491a945197d8f1", `本轮写作资料没有完整装配。`), true)
    messages = await input.render(assembled.text, route.template)
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id, stepId, attempt, projectId: scope.projectId, worldGroupId: snapshot.run.worldGroupId ?? null,
      declaredSourceKeys: [...skill.contextSourceKeys], assembled, readerVersion: 'longform-draft-context-v1',
    })
    manifestHash = manifest.manifestHash
    snapshot = (await recordAgentRunArtifactV1({
      scope, runId: snapshot.run.id, stepId, attempt, artifactKind: 'context-manifest',
      content: JSON.stringify(manifest), expectedLastSequence: snapshot.projection.lastSequence,
    })).snapshot
    snapshot = await appendLongformDraftEventV1(scope, snapshot, 'context.assembled', { stepId, attempt, manifestHash })
    const requestOptions: ChatRequestOptions | undefined = stage === 'foundation' || stage === 'memory'
      ? { responseFormat: 'json_object' }
      : undefined
    const prepared = await recordCreationModelRequestV1({
      scope, snapshot, stepId, attempt, contextManifestHash: manifestHash, messages,
      requestSettings: describeResolvedAIRequestSettingsV1(route.resolution, false, requestOptions, messages),
    })
    snapshot = prepared.snapshot
    result = {
      beforeModelDispatch: async () => {
        await input.assertFresh()
        if (input.assertModelAuthority) await input.assertModelAuthority(await describeLongformDraftModelV1(stage, route))
        const maxCalls = snapshot.contract.budget.maxModelCalls
        if (maxCalls == null || snapshot.events.filter(event => event.type === 'model.requested').length >= maxCalls) {
          throw new SfProjectCopyError("/source_ebc58d9033b7cc644cd9e6d5", '本轮授权的模型调用次数已用完。')
        }
        snapshot = await appendLongformDraftEventV1(scope, snapshot, 'model.requested', {
          stepId, attempt, bindingHash: prepared.request.artifactHash,
        })
      },
    }
    const startedAt = Date.now()
    try {
      const meta = { ...route.meta, projectId: scope.projectId }
      if (stage === 'plan') {
        raw = await executeFrozenFormalAIEntryV1('longform.draft.plan', input.model.entry, skill, 'src/lib/agent/run/longform-draft-writing.ts',
          messages, route.resolution.config, { ...meta, category: 'outline.chapter' }, input.signal, result, undefined, route.resolution)
      } else if (stage === 'chapter') {
        raw = await executeFrozenFormalAIEntryV1('longform.draft.chapter', input.model.entry, skill, 'src/lib/agent/run/longform-draft-writing.ts',
          messages, route.resolution.config, { ...meta, category: 'chapter.content' }, input.signal, result, undefined, route.resolution)
      } else if (stage === 'prose' || stage === 'memory') {
        raw = await executeFrozenFormalAIEntryV1('longform.book.prose', input.model.entry, skill, 'src/lib/agent/run/longform-draft-writing.ts',
          messages, route.resolution.config, { ...meta, category: stage === 'prose' ? 'chapter.content' : 'chapter.memory' },
          input.signal, result, requestOptions, route.resolution)
      } else {
        raw = await executeFrozenFormalAIEntryV1('longform.book.design', input.model.entry, skill, 'src/lib/agent/run/longform-draft-writing.ts',
          messages, route.resolution.config, { ...meta, category: stage === 'foundation' ? 'story.generate' : stage === 'volumes' ? 'outline.volume' : 'outline.chapter' },
          input.signal, result, requestOptions, route.resolution)
      }
    } catch (error) {
      const failure = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, error, result })
      const phase = result.requestLifecycle?.phase
      const status = result.requestLifecycle?.responseStatus
      const serviceRejected = phase === 'response-observed' && status != null && status >= 400
      const knownOutcome = !hasUnresolvedLongformDraftRequestV1(snapshot, stepId) || serviceRejected || !!result.finishReason
      const message = !knownOutcome ? new SfMainDiagnosticText("/source_c31a1f859e05c94b22014849", "本次模型请求结果未知。已完成的初稿仍可导出。")
        : serviceRejected ? new SfMainDiagnosticText("/source_315b12de75eb41c2a010d8a1", `模型服务返回 HTTP ${status}。可检查模型设置后继续。`, { p0: `${status}` })
          : projectCopyErrorMessage(error) ?? (error instanceof Error ? error.message : new SfMainDiagnosticText("/source_d6f2b56c23c413729deb82df", "模型请求未完成。"))
      throw new LongformDraftStepError(message, knownOutcome && failure.persistenceFailures.length === 0, failure.report)
    }
    durationMs = Date.now() - startedAt
    snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw, result })
  }

  const truncated = stage === 'prose' && result.finishReason === 'length'
  if (result.finishReason === 'length' && !truncated) throw new LongformDraftOutputError(new SfMainDiagnosticText("/source_ae00b24a149168907e3fec00", `结构化输出达到模型长度上限，请压缩内容并保留必填字段。`))
  if (result.finishReason !== 'stop' && !truncated) throw new LongformDraftStepError(new SfMainDiagnosticText("/source_08600c49a247d5f7b453562a", `模型没有完整写完本步，已保留原始回复。`), true)
  let text: string
  try {
    text = await input.parse(raw, truncated)
  } catch (error) {
    throw new LongformDraftOutputError(projectCopyErrorMessage(error) ?? (error instanceof Error ? error.message : new SfMainDiagnosticText("/source_6b9d0e4afe951c2cac2e6758", "初稿格式无法验证。")), error)
  }
  const observation = await buildCreativeCallEvidenceV1({
    callIndex: 1, purpose: 'generate', messages, modelIdentity: input.model, result: { output: raw, usage: result.usage, durationMs },
  })
  if (!snapshot.events.some(event => event.type === 'model.responded'
    && event.payload.stepId === stepId && event.payload.attempt === attempt)) {
    snapshot = await appendLongformDraftEventV1(scope, snapshot, 'model.responded', { stepId, attempt, outputHash: observation.outputHash! })
  }
  const artifact = parseCreativeArtifactV1({
    version: 1, policyVersion: 'creative-reliability-v1', status: 'ready', qualityMode: 'economy',
    originalText: raw, editableText: text, validFragments: [], rejectedFragments: [], issues: [], assumptions: [],
    canonEvidenceRefs: [manifestHash], callEvidence: [observation], repair: null,
  })
  const saved = await recordAgentRunArtifactV1({
    scope, runId: snapshot.run.id, stepId, attempt, artifactKind: 'tool-result',
    content: JSON.stringify({ kind: CANDIDATE_KIND, stepId, artifact, ...(truncated ? { truncated } : {}) }), expectedLastSequence: snapshot.projection.lastSequence,
  })
  snapshot = await appendLongformDraftEventV1(scope, saved.snapshot, 'candidate.persisted', {
    stepId, attempt, candidateHash: saved.artifact.contentHash, requiresConfirmation: false,
  })
  snapshot = await appendLongformDraftEventV1(scope, snapshot, 'step.succeeded', { stepId, attempt, outputHash: saved.artifact.contentHash })
  return { snapshot, text, candidate: { text, hash: saved.artifact.contentHash, manifestHash, truncated } }
}
