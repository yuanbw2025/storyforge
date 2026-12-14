import type { ChatMessage, PromptTemplate } from '../../types'
import type { TaskLengthPlanV1 } from '../../types/agent-run'
import { parseTaskLengthPlanV1 } from '../author-length-intent'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'
import {
  CONTINUITY_CORE_END,
  CONTINUITY_CORE_START,
} from '../chapter-memory/continuity-envelope'
import { appendLanguageOutputConstraint, appendSimplifiedChineseOutputConstraint } from './prompt-guards'
import { proseLengthExpectationV1 } from '../../prose/length-observation'
import { SCENE_EXECUTION_GUIDANCE_V1 } from '../../prose/scene-craft'
import { getLang, type LangCode } from '../../../i18n'
import { describeProseLengthPlan, ProseGenerationError, translateProseGeneration } from '../../../i18n/prose-generation'
import { proseAuthoringTranslatorV1 } from '../../../i18n/prose-authoring-source'

export interface RunOptions {
  locale?: LangCode
  /** Detached template selected by the owning run before asynchronous work. */
  template?: PromptTemplate
  parameterValues?: Record<string, unknown>
  overrides?: { systemPrompt?: string; userPromptTemplate?: string }
  continuity?: {
    handoff?: string
    planReconciliation?: string
    previousTail?: string
    recentSummaries?: string
  }
  continuityBudgetTokens?: number
  /** 仅用于冻结旧生产基线，正常创作不得设置。 */
  skipContinuityEnvelope?: boolean
  /** 正式路径的原 Gateway packet；不得靠词语过滤删掉已声明读取的资料。 */
  requiredGatewayContext?: string
}

export interface ChapterPromptRequestV1 {
  messages: ChatMessage[]
  modelOverride?: { temperature?: number; maxTokens?: number }
}

export interface ChapterPromptRequestV2 extends ChapterPromptRequestV1 {
  version: 'chapter-task-prompt-v2'
  lengthPlan: TaskLengthPlanV1
}

/** New chapter starts use the already selected Gateway packet exactly once.
 * The legacy adapter below remains a reader/renderer for frozen old requests. */
export function buildChapterTaskRequestV2(input: {
  operation: 'generate' | 'continue'
  lengthPlan: TaskLengthPlanV1
  chapterTitle: string
  chapterSummary: string
  gatewayContext: string
  existingContent?: string
  userHint?: string
  parameterValues?: Record<string, unknown>
  overrides?: RunOptions['overrides']
  locale?: LangCode
  template?: PromptTemplate
}): ChapterPromptRequestV2 {
  const locale = input.locale ?? getLang()
  let plan: TaskLengthPlanV1
  try { plan = parseTaskLengthPlanV1(input.lengthPlan) }
  catch (cause) { throw new ProseGenerationError(locale, 'planInvalid', cause) }
  if (plan.taskKind !== 'chapter' || plan.operation !== (input.operation === 'continue' ? 'continue' : 'create')
    || plan.basis !== (input.operation === 'continue' ? 'additional-text' : 'final-text')) {
    throw new ProseGenerationError(locale, 'planMismatch')
  }
  const template = input.template ?? usePromptStore.getState().getActive(input.operation === 'continue' ? 'chapter.continue' : 'chapter.content', locale)
  const key = input.operation === 'continue' ? 'continueLength' : 'chapterLength'
  const parameterValues = input.parameterValues ? { ...input.parameterValues }
    : Object.fromEntries((template.parameters ?? []).map(item => [item.key, item.default]))
  const described = describeProseLengthPlan(locale, plan)
  if (template.parameters?.some(item => item.key === key)) {
    // The managed template variable cannot reintroduce its 2500/1500 default.
    // This is text guidance, never a transport max-output value.
    parameterValues[key] = plan.mode === 'automatic' ? translateProseGeneration(locale, 'managedAutomatic') + (plan.referenceWords === null ? '' : translateProseGeneration(locale, 'managedReference', { count: String(plan.referenceWords) }))
      : plan.intent.acceptance.minWords === null ? `≤${plan.intent.acceptance.maxWords}`
        : plan.intent.acceptance.maxWords === null ? `≥${plan.intent.acceptance.minWords}`
          : plan.intent.acceptance.minWords === plan.intent.acceptance.maxWords ? String(plan.intent.acceptance.minWords)
            : translateProseGeneration(locale, 'lengthRange', { min: String(plan.intent.acceptance.minWords), max: String(plan.intent.acceptance.maxWords) })
  }
  const rendered = renderPrompt(template, {
    chapterTitle: input.chapterTitle, chapterSummary: input.chapterSummary,
    worldContext: translateProseGeneration(locale, 'requiredMaterialsPlaceholder'), characters: '', worldRulesContext: '', previousChapterEnding: '',
    existingContent: input.existingContent ?? '', userHint: input.userHint ?? '',
  }, { locale, parameterValues, overrides: input.overrides, contentPolicy: 'task-content-unbounded-v2' })
  let messages = appendLanguageOutputConstraint(rendered.messages, locale)
  messages = deliverAuthorHint(messages, input.userHint, locale)
  messages = deliverRequiredGatewayContext(messages, input.gatewayContext, locale)
  // A custom template may omit existingContent; continuation still receives the
  // entire current draft, not a fixed 3000-character prefix/tail approximation.
  if (input.operation === 'continue' && input.existingContent
    && !messages.some(message => message.content.includes(input.existingContent!))) {
    messages.push({ role: 'user', content: translateProseGeneration(locale, 'currentDraft', { text: input.existingContent }) })
  }
  messages.push({ role: 'system', content: [
    translateProseGeneration(locale, 'effectivePlan', { plan: described }),
    translateProseGeneration(locale, 'planPriority'),
    translateProseGeneration(locale, input.operation === 'continue' ? 'countContinuation' : 'countChapter'),
    translateProseGeneration(locale, 'sceneExecution'),
    translateProseGeneration(locale, 'sceneEndCheck'),
  ].join('\n') })
  // Preserve sampling, but a template default is not author consumption consent.
  const temperature = rendered.modelOverride?.temperature
  return { version: 'chapter-task-prompt-v2', lengthPlan: plan, messages,
    ...(temperature === undefined ? {} : { modelOverride: { temperature } }) }
}

const QUARANTINED_GENERATION_MARKERS = ['未来计划', '尚未发生', '异世界档案']

/**
 * Planning-only and foreign-world sentences can remain available to planning
 * tools, but prose generation must not see them as competing current canon.
 */
export function sanitizeProseGenerationContext(text: string): string {
  if (!text) return text
  const chunks = text.match(/[^。！？\n]*[。！？\n]?/gu) ?? [text]
  return chunks
    .filter(chunk => !QUARANTINED_GENERATION_MARKERS.some(marker => chunk.includes(marker)))
    .join('')
    .trim()
}

function trimPart(text: string, maxChars: number, keepTail = false, locale?: LangCode): string {
  if (!text || text.length <= maxChars) return text
  if (locale !== undefined) return proseAuthoringTranslatorV1(locale)(keepTail ? 'compressedFront' : 'compressedBack', { text: keepTail ? text.slice(-maxChars) : text.slice(0, maxChars) })
  return keepTail
    ? `…（前部压缩）\n${text.slice(-maxChars)}`
    : `${text.slice(0, maxChars)}\n…（后部压缩）`
}

function buildContinuityEnvelope(args: {
  task: string
  continuity?: RunOptions['continuity']
  currentDraftTail?: string
  budgetTokens?: number
  locale?: LangCode
}): string {
  const t = proseAuthoringTranslatorV1(args.locale ?? 'zh-CN')
  const part = (key: 'continuityTask' | 'continuityHandoff' | 'continuityReconciliation' | 'continuityPrevious' | 'continuityCurrent' | 'continuitySummaries', text: string, maxChars: number, keepTail = false) =>
    t(key, { text: trimPart(text, maxChars, keepTail, args.locale) })
  const budget = Math.max(1200, args.budgetTokens ?? 3200)
  const approxChars = Math.floor(budget * 0.62)
  const taskChars = Math.max(180, Math.floor(approxChars * 0.15))
  const memoryCount = Number(!!args.continuity?.handoff) + Number(!!args.continuity?.planReconciliation)
  const memoryPoolChars = Math.max(240, Math.floor(approxChars * 0.25))
  const memoryPartChars = memoryCount > 0 ? Math.floor(memoryPoolChars / memoryCount) : 0
  const tailPoolChars = Math.max(400, Math.floor(approxChars * 0.4))
  const hasPreviousTail = !!args.continuity?.previousTail
  const hasCurrentDraftTail = !!args.currentDraftTail
  const tailCount = Number(hasPreviousTail) + Number(hasCurrentDraftTail)
  const tailChars = tailCount > 0 ? Math.floor(tailPoolChars / tailCount) : 0
  const summaryChars = Math.max(180, approxChars - taskChars - memoryPoolChars - tailPoolChars)
  const parts = [
    CONTINUITY_CORE_START,
    part('continuityTask', args.task, taskChars),
  ]
  if (args.continuity?.handoff) {
    parts.push(part('continuityHandoff', args.continuity.handoff, memoryPartChars))
  }
  if (args.continuity?.planReconciliation) {
    parts.push(part('continuityReconciliation', args.continuity.planReconciliation, memoryPartChars))
  }
  if (args.continuity?.previousTail) {
    parts.push(part('continuityPrevious', args.continuity.previousTail, tailChars, true))
  }
  if (args.currentDraftTail) {
    parts.push(part('continuityCurrent', args.currentDraftTail, tailChars, true))
  }
  if (args.continuity?.recentSummaries) {
    parts.push(part('continuitySummaries', args.continuity.recentSummaries, summaryChars))
  }
  parts.push(
    t('continuityProtocol'),
    args.locale === undefined ? SCENE_EXECUTION_GUIDANCE_V1 : translateProseGeneration(args.locale, 'sceneExecution'),
    t('continuityLength'),
    t('continuityNoOverride'),
    CONTINUITY_CORE_END,
  )
  return parts.join('\n\n')
}

/** 保留作者模板；模板缺少 worldContext 时，仍交付同一份已冻结的必读 packet。 */
function deliverRequiredGatewayContext(messages: ChatMessage[], content: string | undefined, locale: LangCode = 'zh-CN'): ChatMessage[] {
  if (content === undefined || messages.some(message => message.content.includes(content))) return messages
  const required = translateProseGeneration(locale, 'requiredGateway', { text: content })
  return [...messages, { role: 'user', content: required }]
}

/** A custom template may omit userHint; explicit author requirements must still reach this request. */
function deliverAuthorHint(messages: ChatMessage[], hint: string | undefined, locale: LangCode = 'zh-CN'): ChatMessage[] {
  const content = hint?.trim()
  if (!content || messages.some(message => message.content.includes(content))) return messages
  return [...messages, { role: 'user', content: translateProseGeneration(locale, 'authorHint', { text: content }) }]
}

function injectContinuityEnvelope(
  messages: ChatMessage[],
  mode: 'inherit' | 'required' | 'off' | undefined,
  envelope: string,
): ChatMessage[] {
  if (mode === 'off') return messages
  return messages.map((message, index) => (
    index === messages.length - 1 && message.role === 'user'
      ? { ...message, content: `${message.content}\n\n${envelope}` }
      : message
  ))
}

/** Align the managed length variable with this request, without changing the
 * stored template, literal prose, or the author's optional-parameter choices. */
function authorLengthOptionsV1(template: PromptTemplate, userHint: string | undefined, options: RunOptions | undefined): RunOptions | undefined {
  const length = proseLengthExpectationV1(userHint ?? '')
  const parameterKey = template.moduleKey === 'chapter.continue' ? 'continueLength' : 'chapterLength'
  const parameter = template.parameters?.find(item => item.key === parameterKey)
  if (!length || !parameter) return options
  const current = options?.parameterValues ? options.parameterValues[parameterKey] : parameter.default
  if (parameter.optional && (current === undefined || current === null || current === '' || current === false || current === 0)) return options
  const value = length.target ?? (length.min !== null && length.max !== null
    ? `${length.min}～${length.max}` : length.min !== null ? `≥${length.min}` : `≤${length.max}`)
  const parameterValues = options?.parameterValues ? { ...options.parameterValues }
    : Object.fromEntries((template.parameters ?? []).map(item => [item.key, item.default]))
  return { ...options, parameterValues: { ...parameterValues, [parameterKey]: value } }
}

export function buildChapterContentRequestV1(
  chapterTitle: string,
  chapterSummary: string,
  worldContext: string,
  characterContext: string,
  previousChapterEnding: string,
  worldRulesContext?: string,
  userHint?: string,
  options?: RunOptions,
): ChapterPromptRequestV1 {
  const selected = options?.locale ?? getLang()
  const locale = options?.locale === undefined && selected === 'zh-CN' ? undefined : selected
  const t = proseAuthoringTranslatorV1(selected)
  const tpl = options?.template ?? usePromptStore.getState().getActive('chapter.content', selected)
  const safeWorldContext = options?.skipContinuityEnvelope || options?.requiredGatewayContext !== undefined
    ? worldContext
    : sanitizeProseGenerationContext(worldContext)
  const { messages, modelOverride } = renderPrompt(tpl, {
    chapterTitle,
    chapterSummary,
    worldContext: safeWorldContext || t('empty'),
    characters: characterContext || t('emptyCharacters'),
    previousChapterEnding: options?.continuity ? t('continuityReference') : (previousChapterEnding || t('firstChapter')),
    worldRulesContext: worldRulesContext || '',
    userHint,
  }, authorLengthOptionsV1(tpl, userHint, { ...options, locale: selected }))
  const envelope = buildContinuityEnvelope({
    task: `${chapterTitle}\n${chapterSummary}`,
    continuity: options?.continuity,
    budgetTokens: options?.continuityBudgetTokens,
    locale,
  })
  const prioritized = userHint?.trim() ? messages.map(message => message.role === 'system'
    ? { ...message, content: `${message.content}\n\n${t('authorPriority')}` } : message) : messages
  const guarded = locale === undefined ? appendSimplifiedChineseOutputConstraint(prioritized) : appendLanguageOutputConstraint(prioritized, locale)
  const result = options?.skipContinuityEnvelope
    ? guarded
    : injectContinuityEnvelope(guarded, tpl.continuityMode, envelope)
  return { messages: deliverRequiredGatewayContext(deliverAuthorHint(result, userHint, locale), options?.requiredGatewayContext, locale), ...(modelOverride ? { modelOverride: { ...modelOverride } } : {}) }
}

export function buildChapterContentPrompt(...args: Parameters<typeof buildChapterContentRequestV1>): ChatMessage[] {
  return buildChapterContentRequestV1(...args).messages
}

export function buildContinueRequestV1(
  existingContent: string,
  chapterSummary: string,
  worldContext: string,
  userHint?: string,
  options?: RunOptions,
): ChapterPromptRequestV1 {
  const selected = options?.locale ?? getLang()
  const locale = options?.locale === undefined && selected === 'zh-CN' ? undefined : selected
  const t = proseAuthoringTranslatorV1(selected)
  const tpl = options?.template ?? usePromptStore.getState().getActive('chapter.continue', selected)
  const safeWorldContext = options?.skipContinuityEnvelope || options?.requiredGatewayContext !== undefined
    ? worldContext
    : sanitizeProseGenerationContext(worldContext)
  const { messages, modelOverride } = renderPrompt(tpl, {
    chapterSummary,
    worldContext: safeWorldContext || t('empty'),
    existingContent: existingContent,
    userHint,
  }, authorLengthOptionsV1(tpl, userHint, { ...options, locale: selected }))
  const envelope = buildContinuityEnvelope({
    task: chapterSummary,
    continuity: options?.continuity,
    currentDraftTail: existingContent,
    budgetTokens: options?.continuityBudgetTokens,
    locale,
  })
  const prioritized = userHint?.trim() ? messages.map(message => message.role === 'system'
    ? { ...message, content: `${message.content}\n\n${t('authorPriority')}` } : message) : messages
  const guarded = locale === undefined ? appendSimplifiedChineseOutputConstraint(prioritized) : appendLanguageOutputConstraint(prioritized, locale)
  const result = options?.skipContinuityEnvelope
    ? guarded
    : injectContinuityEnvelope(guarded, tpl.continuityMode, envelope)
  return { messages: deliverRequiredGatewayContext(deliverAuthorHint(result, userHint, locale), options?.requiredGatewayContext, locale), ...(modelOverride ? { modelOverride: { ...modelOverride } } : {}) }
}

export function buildContinuePrompt(...args: Parameters<typeof buildContinueRequestV1>): ChatMessage[] {
  return buildContinueRequestV1(...args).messages
}

export function buildPolishPrompt(text: string, instruction: string, options?: RunOptions): ChatMessage[] {
  const locale = options?.locale ?? getLang()
  const tpl = usePromptStore.getState().getActive('chapter.polish', locale)
  const { messages } = renderPrompt(tpl, { text, instruction }, { ...options, locale })
  return messages
}

export function buildExpandPrompt(text: string, hint?: string, options?: RunOptions): ChatMessage[] {
  const locale = options?.locale ?? getLang()
  const tpl = usePromptStore.getState().getActive('chapter.expand', locale)
  const { messages } = renderPrompt(tpl, { text, userHint: hint }, { ...options, locale })
  return messages
}

export function buildDeAIPrompt(text: string, options?: RunOptions): ChatMessage[] {
  const locale = options?.locale ?? getLang()
  const tpl = usePromptStore.getState().getActive('chapter.de-ai', locale)
  const { messages } = renderPrompt(tpl, { text }, { ...options, locale })
  return messages
}
