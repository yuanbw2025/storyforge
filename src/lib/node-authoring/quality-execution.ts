import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { getLang } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { prepareProseGenerationLocale, translateProseGeneration } from '../../i18n/prose-generation'
import type { Chapter, OutlineNode, WorkspaceScope } from '../types'
import { readOwnedRows, resolveScopeLike } from '../workspace/scope'
import { readLatestWholeChapterQualityReviewV1, runWholeChapterQualityReviewV1, wholeChapterQualityReviewCategoryV1,
  type DurableQualityReviewV1 } from '../agent/run/quality-review-durable'
import { createWholeChapterQualityCallV1, createQualityRevisionCallV1 } from '../prose/quality-transport'
import { runQualityRevisionV1, readLatestQualityRevisionV1, adoptQualityRevisionV1, rejectQualityRevisionV1 } from '../agent/run/quality-revision-durable'
import { htmlToPlainText } from '../utils/html'
import type { AuthoringInputEnvelope, AuthoringNodeInstance, AuthoringCandidateDomain } from './contracts'
import type { DomainExecutionInput, DomainExecutionResult } from './domain-execution'
import { readAuthoringCanonBinding } from './bindings'
import { describeResolvedAIRequestSettingsV1, resolveRequestConfig } from '../ai/client'
import { prepareQualityResolutionV1 } from '../prose/quality-request-budget'
import { wholeChapterQualityRequestOptionsV1 } from '../prose/quality-review-request-options'
import { hashCanonicalValue } from '../agent/run/hash'
import { freezeQualityRevisionPlanV1 } from '../prose/quality-revision'
import { verifyContextGatewayCandidateEvidenceV1 } from '../context-gateway/attempt-evidence'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'

export function qualityAuthoringModeV1(value: unknown): 'quality' | 'style' | 'readability' {
  if (value == null || value === 'quality' || value === '审校') return 'quality'
  if (value === 'style' || value === '表达与重复') return 'style'
  if (value === 'readability' || value === '追读力') return 'readability'
  throw new SfProjectCopyError("/source_54a13d00f9027136c73ca43d", '评审侧重无效。')
}

export async function resolveQualityAuthoringChapterV1(input: { projectId: number; scope?: WorkspaceScope; worldGroupId: number | null; node: Pick<AuthoringNodeInstance, 'config'> }) {
  const scope = input.scope ?? await resolveScopeLike(input.projectId)
  const title = typeof input.node.config.chapterTitle === 'string' ? input.node.config.chapterTitle.trim() : ''
  if (!title) throw new SfProjectCopyError("/source_6e0d9d226268c6b8ad886a7a", '请指定全文评审的目标章节。')
  const [chapters, outlines] = await Promise.all([readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }), readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })])
  const allowedOutlines = new Set(outlines.filter(row => (row.worldGroupId ?? null) === input.worldGroupId).map(row => row.id))
  const matches = chapters.filter(row => row.title === title && allowedOutlines.has(row.outlineNodeId))
  if (matches.length !== 1 || matches[0].id == null) throw ((sfErrorP0) => new SfProjectCopyError("/source_da154cb6b732849cd19aab1e", `找不到唯一的目标章节《${sfErrorP0}》，未回退到其它章节。`, {p0: sfErrorP0}))(`${(title)}`)
  return { scope, chapter: matches[0] }
}

/** A visual adapter only: all model/context/evidence belongs to the shared service. */
export function qualityAuthoringRequestV1(node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[], locale: LangCode = 'zh-CN') {
  const request = typeof node.config.request === 'string' ? node.config.request : ''
  const prompt = inputs.find(row => row.semantic === 'control.prompt')?.content.trim()
  return prompt ? translateProseGeneration(locale, 'qualityAuthoringPrompt', { request, prompt }) : request
}

export function qualityAuthoringGenerationOverridesV1(node: AuthoringNodeInstance, inputs: AuthoringInputEnvelope[]) {
  const parameter = (semantic: string) => {
    const text = inputs.find(row => row.semantic === semantic)?.content.trim()
    return text == null || text === '' ? undefined : Number(text)
  }
  const values = { temperature: parameter('control.temperature') ?? (typeof node.config.temperature === 'number' ? node.config.temperature : undefined), maxTokens: parameter('control.max-tokens') ?? (typeof node.config.maxTokens === 'number' ? node.config.maxTokens : undefined) }
  if (Object.values(values).some(value => value != null && !Number.isFinite(value))) throw new SfProjectCopyError("/source_9a5f22e9d4f78186f54d042a", '评审节点模型参数无效。')
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value != null)) as { temperature?: number; maxTokens?: number }
}

export async function executeQualityAuthoringNodeV1(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const locale = input.instructionLanguage?.locale ?? getLang()
  await prepareProseGenerationLocale(locale)
  const { scope, chapter } = await resolveQualityAuthoringChapterV1(input)
  const mode = qualityAuthoringModeV1(input.node.config.mode)
  const prose = input.inputs.filter(row => row.semantic === 'chapter.prose')
  if (prose.some(row => row.state !== 'canon' || ![htmlToPlainText(chapter.content).trim(), chapter.content.trim()].some(text => text && row.content.includes(text)))) throw new SfProjectCopyError("/source_8e3a2250b3095aa051310079", '评审只读取当前已保存的本章正文；请先确认上游候选。')
  const cached = input.node.config.newReport === true ? null : await readLatestWholeChapterQualityReviewV1({ scope, chapterId: chapter.id!, mode })
  const generationOverrides = qualityAuthoringGenerationOverridesV1(input.node, input.inputs)
  const authorRequest = qualityAuthoringRequestV1(input.node, input.inputs, locale)
  const resolution = await prepareQualityResolutionV1(resolveRequestConfig(input.aiConfig, { category: wholeChapterQualityReviewCategoryV1(mode), projectId: input.projectId, configOverrides: generationOverrides }))
  const settings = describeResolvedAIRequestSettingsV1(resolution, false, wholeChapterQualityRequestOptionsV1(resolution.config))
  const identity = (value: typeof settings) => ({ provider: value.provider, model: value.model, parameters: value.parameters })
  const reusable = cached?.current && (cached.authorRequest ?? '') === authorRequest.trim() && await hashCanonicalValue(identity(cached.report.reviewer.settings)) === await hashCanonicalValue(identity(settings))
  const beforeDispatch: Parameters<typeof createWholeChapterQualityCallV1>[3] = input.assertResumeSourcesCurrent || input.authorizeFieldDispatch ? async config => {
    await input.assertResumeSourcesCurrent?.()
    await input.authorizeFieldDispatch?.(config, 0)
  } : undefined
  const result = reusable ? cached : await runWholeChapterQualityReviewV1({ locale, scope, chapterId: chapter.id!, outlineNodeId: chapter.outlineNodeId,
    worldGroupId: input.worldGroupId, mode, configOverride: input.aiConfig, generationOverrides, authorRequest, signal: input.signal,
    assertMayPersist: input.assertMayPersist, call: createWholeChapterQualityCallV1(input.projectId, mode, input.signal, beforeDispatch) })
  const binding = await readAuthoringCanonBinding({ ...input, scope })
  return { output: JSON.stringify(result.report), semantic: 'chapter.quality-review', domain: { kind: 'quality-review', chapterTitle: chapter.title,
    chapterId: chapter.id, reviewRunId: result.runId, mode, reportHash: result.report.artifactHash },
  sourceKeys: binding.sourceKeys, sourceHash: binding.sourceHash, sourceEvidence: binding }
}

export async function isQualityAuthoringReportCurrentV1(input: { projectId: number; scope?: WorkspaceScope; worldGroupId: number | null; node: AuthoringNodeInstance; reportHash: string; mode: 'quality' | 'style' | 'readability' }) {
  const { scope, chapter } = await resolveQualityAuthoringChapterV1(input)
  const result = await readLatestWholeChapterQualityReviewV1({ scope, chapterId: chapter.id!, mode: input.mode })
  return result?.current === true && result.report.artifactHash === input.reportHash
}

export function bindQualityAuthoringRevisionV1(config: Record<string, unknown>, reportHash: string,
  changes: { selectedIssueIds?: string[]; additionalParagraphs?: number[]; protectedText?: string }) {
  const selection = config.reportHash === reportHash ? {} : { selectedIssueIds: [], additionalParagraphs: [], protectedText: '' }
  return { ...config, ...selection, ...changes, reportHash }
}

export async function readQualityAuthoringRevisionTargetV1(input: Parameters<typeof resolveQualityAuthoringChapterV1>[0]) {
  const { scope, chapter } = await resolveQualityAuthoringChapterV1(input)
  const mode = qualityAuthoringModeV1(input.node.config.mode)
  const report = await readLatestWholeChapterQualityReviewV1({ scope, chapterId: chapter.id!, mode })
  return { scope, chapter, mode, report }
}

export async function freezeQualityAuthoringRevisionV1(input: { scope: WorkspaceScope; chapter: Chapter; report: DurableQualityReviewV1;
  node: AuthoringNodeInstance; authorRequest: string }) {
  const { scope, chapter, report, node, authorRequest } = input
  const issueIds = node.config.selectedIssueIds
  const paragraphs = node.config.additionalParagraphs ?? []
  if (!Array.isArray(issueIds) || issueIds.some(value => typeof value !== 'string') || !Array.isArray(paragraphs) || paragraphs.some(value => typeof value !== 'number')) throw new SfProjectCopyError("/source_ff8858d2981efd3f93e07ff6", '请在节点设置里选择要处理的问题及允许范围。')
  const protectedQuotes = typeof node.config.protectedText === 'string' ? node.config.protectedText.split('\n').filter(line => line.trim()) : []
  const plan = await freezeQualityRevisionPlanV1({ scope, chapterId: chapter.id!, reportRunId: report.runId, report: report.report,
    reviewMessages: report.messages, reviewCurrent: report.current, originalText: htmlToPlainText(chapter.content),
    selectedIssueIds: issueIds, additionalParagraphs: paragraphs, protectedQuotes, previousCalls: 2, authorRequest })
  return { issueIds, paragraphs, protectedQuotes, plan }
}

export async function executeQualityRevisionAuthoringNodeV1(input: DomainExecutionInput): Promise<DomainExecutionResult> {
  const locale = input.instructionLanguage?.locale ?? getLang()
  await prepareProseGenerationLocale(locale)
  const { scope, chapter, mode, report } = await readQualityAuthoringRevisionTargetV1(input)
  if (!report?.current || input.node.config.reportHash !== report.report.artifactHash) throw new SfProjectCopyError("/source_82e4054a786352f0d2b28f38", '阅读报告已变化，请重新选择本轮问题。')
  const upstream = input.inputs.filter(row => row.targetPortId === 'report')
  if (upstream.length !== 1 || upstream[0].semantic !== 'chapter.quality-review' || await hashCanonicalValue(JSON.parse(upstream[0].content)) !== await hashCanonicalValue(report.report)) throw new SfProjectCopyError("/source_ae03b5c0f485fbb28367f8a4", '上游报告与本章已验证报告不一致，未发起修订。')
  const binding = await readAuthoringCanonBinding({ ...input, scope })
  const generationOverrides = qualityAuthoringGenerationOverridesV1(input.node, input.inputs)
  const authorRequest = qualityAuthoringRequestV1(input.node, input.inputs, locale)
  const { issueIds, paragraphs, protectedQuotes, plan } = await freezeQualityAuthoringRevisionV1({ scope, chapter, report, node: input.node, authorRequest })
  const saved = await readLatestQualityRevisionV1({ scope, chapterId: chapter.id! })
  let result = saved?.current && saved.state === 'awaiting_confirmation' && saved.candidate && saved.draft.plan.planHash === plan.planHash ? saved : null
  if (result?.candidate) {
    const evidence = await verifyContextGatewayCandidateEvidenceV1({ scope, runId: result.candidate.durable.runId, stepId: result.candidate.durable.stepId, attempt: result.candidate.durable.attempt, candidateHash: result.candidate.durable.candidateHash })
    const ref = evidence.manifest.artifacts.find(row => row.role === 'rendered-request')
    if (!ref) throw new SfProjectCopyError("/source_fe04ca4a53fc20e0d43244a4", '修订实际参数证据缺失，不能恢复。')
    const writer = JSON.parse(await readAgentRunArtifactExactV1({ projectId: input.projectId, artifactKind: 'rendered-request', contentHash: ref.contentHash })).settings
    const reader = result.candidate.qualityRevision!.recheck.review.reviewer.settings
    const identity = (value: { provider: string; model: string; parameters: unknown }) => ({ provider: value.provider, model: value.model, parameters: value.parameters })
    for (const [category, actual] of [['review.revise', writer], ['review.quality', reader]] as const) {
      const expected = describeResolvedAIRequestSettingsV1(await prepareQualityResolutionV1(resolveRequestConfig(input.aiConfig, { category, projectId: input.projectId, configOverrides: generationOverrides })), false, { responseFormat: 'json_object' })
      if (await hashCanonicalValue(identity(expected)) !== await hashCanonicalValue(identity(actual))) throw new SfProjectCopyError("/source_05bd202c08da88fd0a7d2e85", '已保存修订的模型参数与当前选择不同，请先处理原候选，再明确开启新一轮。')
    }
  }
  const beforeDispatch = (index: number): Parameters<typeof createQualityRevisionCallV1>[3] => input.assertResumeSourcesCurrent || input.authorizeFieldDispatch ? async config => {
    await input.assertResumeSourcesCurrent?.()
    await input.authorizeFieldDispatch?.(config, index)
  } : undefined
  result ??= await runQualityRevisionV1({ locale, scope, chapterId: chapter.id!, outlineNodeId: chapter.outlineNodeId, worldGroupId: input.worldGroupId, mode,
    reportRunId: report.runId, reportHash: report.report.artifactHash, selectedIssueIds: issueIds, additionalParagraphs: paragraphs, protectedQuotes,
    configOverride: input.aiConfig, generationOverrides, authorRequest, signal: input.signal, assertMayPersist: input.assertMayPersist,
    revise: createQualityRevisionCallV1(input.projectId, 'revision', input.signal, beforeDispatch(0)),
    recheck: createQualityRevisionCallV1(input.projectId, 'recheck', input.signal, beforeDispatch(1)) })
  if (!result.candidate) throw new SfProjectCopyError("/source_4f15848ff88fedcccbd09dae", '修订复核未完成，已收到预演只供查看。')
  return { output: result.candidate.outputText, semantic: 'chapter.prose', domain: { kind: 'quality-revision', chapterTitle: chapter.title,
    chapterId: chapter.id, revisionRunId: result.candidate.durable.runId, reportHash: report.report.artifactHash, candidateHash: result.candidate.durable.candidateHash },
  sourceKeys: binding.sourceKeys, sourceHash: binding.sourceHash, sourceEvidence: binding }
}

export async function readQualityAuthoringRevisionV1(input: { projectId: number; scope?: WorkspaceScope; worldGroupId: number | null; node: AuthoringNodeInstance; domain: Extract<AuthoringCandidateDomain, { kind: 'quality-revision' }> }) {
  if (input.node.config.chapterTitle !== input.domain.chapterTitle) throw new SfProjectCopyError("/source_7afa5f68cfde0bca21c70665", '修订目标已变化，不能处理旧节点候选。')
  const { scope, chapter } = await resolveQualityAuthoringChapterV1(input)
  const view = await readLatestQualityRevisionV1({ scope, chapterId: chapter.id! })
  if (!view?.candidate || view.candidate.durable.candidateHash !== input.domain.candidateHash || view.draft.plan.reportHash !== input.domain.reportHash
    || (input.domain.chapterId != null && input.domain.chapterId !== chapter.id)
    || (input.domain.revisionRunId != null && input.domain.revisionRunId !== view.runId)) throw new SfProjectCopyError("/source_6c99e15814b1084e4b7af324", '当前作品中找不到匹配的正式修订证据。')
  return { scope, chapter, view }
}

export async function adoptQualityAuthoringRevisionV1(input: { projectId: number; worldGroupId: number | null; node: AuthoringNodeInstance; domain: Extract<AuthoringCandidateDomain, { kind: 'quality-revision' }>; output: string }) {
  const { scope, chapter, view } = await readQualityAuthoringRevisionV1(input)
  if (input.output !== view.candidate!.outputText) throw new SfProjectCopyError("/source_5e7df786d1907c2df476b3cf", '范围修订输出只读，不能把未经复核的编辑作为原候选采纳。')
  if (view.state === 'completed' && chapter.content === view.draft.contentHtml) return { chapterId: chapter.id! }
  if (!view.current || view.state !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_5031997e0bd02e3ab2d694e9", '修订已过期或已处理，不能采纳。')
  await adoptQualityRevisionV1({ scope, candidate: view.candidate! })
  return { chapterId: chapter.id! }
}

export async function rejectQualityAuthoringRevisionV1(input: { projectId: number; worldGroupId: number | null; node: AuthoringNodeInstance; domain: Extract<AuthoringCandidateDomain, { kind: 'quality-revision' }> }) {
  const { scope, view } = await readQualityAuthoringRevisionV1(input)
  if (view.state === 'cancelled') return
  if (view.state !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_df32ba760e943443c1cd3697", '该修订已处理，不能重复拒绝。')
  await rejectQualityRevisionV1({ scope, candidate: view.candidate! })
}
