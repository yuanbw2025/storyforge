import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { Project, Work, WorkspaceScope } from '../types'
import type { ChatMessage, PromptTemplate, PromptVariableContext } from '../types'
import { assembleContext } from '../registry/assemble-context'
import { resolveReadScope } from '../workspace/scope'
import { CONTEXT_SOURCE_BY_KEY } from '../registry/context-sources'
import { renderPrompt } from './prompt-engine'
import { effectiveWorkKind } from '../workspace/work-kind'
import { getLang, translate, type LangCode } from '../../i18n'

export function derivePromptLengthMode(targetWordCount: number): 'short' | 'medium' | 'long' {
  if (targetWordCount <= 50_000) return 'short'
  if (targetWordCount <= 200_000) return 'medium'
  return 'long'
}

/** Resolve novel prompt profile from the sole Work owner. */
export function resolveNovelPromptMode(
  work: Pick<Work, 'kind' | 'novelProfile'> | null | undefined,
): 'short' | 'medium' | 'long' {
  if (!work) throw new SfProjectCopyError("/source_8c8e2fc31fe855dd4bb6336f", 'Prompt 匹配需要明确的 Work')
  if (work.kind == null) throw new SfProjectCopyError("/source_93ae95ab7028cf1afa0f6d34", '小说 Work 缺少当前类型或流程配置')
  if (effectiveWorkKind(work) !== 'novel') throw new SfProjectCopyError("/source_4c237937e020d77f5bfbaf88", '非小说 Work 不能匹配小说 Prompt')
  if (work.novelProfile == null) throw new SfProjectCopyError("/source_93ae95ab7028cf1afa0f6d34", '小说 Work 缺少当前类型或流程配置')
  return work.novelProfile === 'short' ? 'short' : 'long'
}

export function derivePromptSerializationMode(work: Pick<Work, 'status'>): 'standalone' | 'serial' {
  return work.status === 'ongoing' ? 'serial' : 'standalone'
}

export function getPromptBindingSourceKeys(template: PromptTemplate): string[] {
  return [...new Set(template.variableBindings?.flatMap(binding => binding.sourceKeys ?? []) ?? [])]
}

export function promptTemplateMatchesWork(template: PromptTemplate, work: Work): boolean {
  if (effectiveWorkKind(work) !== 'novel') return false
  const applicability = template.applicability
  if (!applicability) return true
  if (applicability.lengthModes?.length
    && !applicability.lengthModes.includes(resolveNovelPromptMode(work))) return false
  if (applicability.serializationModes?.length
    && !applicability.serializationModes.includes(derivePromptSerializationMode(work))) return false
  if (applicability.genres?.length
    && !work.genres.some(genre => applicability.genres!.includes(genre))) return false
  return true
}

export interface AssembleBoundPromptInput {
  locale?: LangCode
  template: PromptTemplate
  project?: Project
  work?: Work | null
  scope?: WorkspaceScope
  worldGroupId?: number | null
  outlineNodeId?: number | null
  chapterId?: number | null
  previousOutput?: string
  /** FLOW-1 入边按目标变量分组后的已确认节点输出。 */
  workflowValues?: Record<string, string>
  userHint?: string
  manualValues?: Record<string, string>
  parameterValues?: Record<string, unknown>
}

export interface AssembleBoundPromptResult {
  contextEvidence?: { included: string[]; omitted: string[]; trimmed: string[]; missing: string[] }
  variables: PromptVariableContext
  missingVariables: string[]
  missingScopes: ('project' | 'work' | 'world' | 'outline' | 'chapter')[]
  messages: ChatMessage[]
  modelOverride?: { temperature?: number; maxTokens?: number }
}

/** Scope identifiers remain canonical; only their explanatory labels change. */
export function promptMissingInputLabels(result: Pick<AssembleBoundPromptResult, 'missingVariables' | 'missingScopes'>, locale: LangCode) {
  const scopes = result.missingScopes.map(scope => translate(locale, `promptBinding.scopes.${scope}`))
  const separator = locale === 'zh-CN' ? '、' : ', '
  return { scopes: scopes.join(separator), fields: [...result.missingVariables, ...scopes].join(separator), variables: result.missingVariables.join(separator) }
}

/**
 * 普通 PromptTemplate 的声明式变量装配。只经 CONTEXT_SOURCES 读取项目事实，
 * 同一 source 只进入最终请求一次；变量槽位只保留语义指引和作者补充。
 */
export async function assembleBoundPrompt(input: AssembleBoundPromptInput): Promise<AssembleBoundPromptResult> {
  const locale = input.locale ?? getLang()
  const scope = input.scope ? await resolveReadScope({ projectId: input.project?.id, scope: input.scope }) : undefined
  if (scope && input.work && (input.work.id !== scope.workId || input.work.projectId !== scope.projectId
    || input.work.worldId !== scope.worldId)) throw new SfProjectCopyError("/source_eb60f385bf5a6814d08e22ff", 'Prompt Work 与显式 WorkspaceScope 不一致')
  const bindings = input.template.variableBindings ?? []
  const sourceKeys = getPromptBindingSourceKeys(input.template)
  for (const key of sourceKeys) {
    if (!CONTEXT_SOURCE_BY_KEY.has(key)) {
      throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_fc67ea9caf127d2c2eb5c56f", `Prompt ${sfErrorP0} 声明了未知上下文源：${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(input.template.assetId ?? input.template.name)}`, `${(key)}`)
    }
  }

  const missingScopes = new Set<'project' | 'work' | 'world' | 'outline' | 'chapter'>()
  if (bindings.some(binding => binding.sourceKeys?.length) && !input.project?.id) missingScopes.add('project')
  if (bindings.some(binding => binding.workField) && !input.work) missingScopes.add('work')

  const unresolvedSources = bindings
    .filter(binding => binding.required
      && !input.manualValues?.[binding.variable]?.trim()
      && !input.workflowValues?.[binding.variable]?.trim())
    .flatMap(binding => binding.sourceKeys ?? [])
    .map(key => CONTEXT_SOURCE_BY_KEY.get(key))
    .filter(Boolean)
  if (input.project?.enableMultiWorld && input.worldGroupId == null
    && unresolvedSources.some(source => source!.requiresWorldGroupId)) missingScopes.add('world')
  if (unresolvedSources.some(source => source!.requiresChapterId) && input.chapterId == null) {
    missingScopes.add('chapter')
  }
  if (unresolvedSources.some(source => source!.requiresOutlineNodeId)
    && input.outlineNodeId == null && input.chapterId == null) missingScopes.add('outline')

  const variables: PromptVariableContext = {
    projectName: input.work?.title ?? '',
    genres: input.work?.genres.join(' / ') ?? '',
    description: input.work?.description ?? '',
    targetWordCount: input.work?.targetWordCount,
    worldContext: input.previousOutput?.trim() || '',
    userHint: input.userHint?.trim() || '',
  }
  for (const binding of bindings) {
    const parts: string[] = []
    const workValue = input.work && binding.workField
      ? readPromptWorkField(input.work, binding.workField)
      : ''
    if (workValue) parts.push(workValue)
    if (binding.sourceKeys?.length) {
      parts.push(translate(locale, 'promptBinding.selectKnown', { label: binding.label }))
    }
    const workflowValue = input.workflowValues?.[binding.variable]?.trim() || ''
    if (workflowValue) parts.push(`${translate(locale, 'promptBinding.upstreamTitle')}\n${workflowValue}`)
    const manual = input.manualValues?.[binding.variable]?.trim() || ''
    if (manual) parts.push(`${translate(locale, 'promptBinding.authorInputTitle')}\n${manual}`)
    variables[binding.variable] = parts.join('\n\n')
  }
  for (const [variable, value] of Object.entries(input.workflowValues ?? {})) {
    if (!bindings.some(binding => binding.variable === variable)) {
      variables[variable] = value
    }
  }

  const assembled = input.project?.id && sourceKeys.length && !missingScopes.has('world')
    ? await assembleContext({
        locale,
        projectId: input.project.id,
        ...(scope ? { scope } : {}),
        worldGroupId: input.worldGroupId,
        outlineNodeId: input.outlineNodeId,
        chapterId: input.chapterId,
        sourceKeys,
      })
    : null
  const includedSources = new Set(assembled?.included ?? [])
  const missingVariables = bindings
    .filter(binding => {
      if (!binding.required) return false
      if (input.manualValues?.[binding.variable]?.trim()) return false
      if (input.workflowValues?.[binding.variable]?.trim()) return false
      if (input.work && binding.workField && readPromptWorkField(input.work, binding.workField)) return false
      if (binding.sourceKeys?.some(key => includedSources.has(key))) return false
      return true
    })
    .map(binding => binding.label)
  const rendered = renderPrompt(input.template, variables, { parameterValues: input.parameterValues, locale })
  const messages = appendPromptProjectContext(rendered.messages, assembled?.segments.map(segment => ({
    label: segment.label,
    content: segment.content,
  })) ?? [], locale)

  return {
    variables,
    missingVariables,
    missingScopes: [...missingScopes],
    messages,
    modelOverride: rendered.modelOverride,
    contextEvidence: { included: assembled?.included ?? [], omitted: assembled?.omitted ?? [], trimmed: assembled?.trimmed ?? [], missing: missingVariables },
  }
}

function readPromptWorkField(
  work: Work,
  field: NonNullable<PromptTemplate['variableBindings']>[number]['workField'],
): string {
  if (field === 'title') return work.title
  if (field === 'genres') return work.genres.join(' / ')
  if (field === 'description') return work.description
  if (field === 'targetWordCount') return String(work.targetWordCount)
  if (field === 'lengthMode') return resolveNovelPromptMode(work)
  if (field === 'serializationMode') return derivePromptSerializationMode(work)
  return ''
}

function appendPromptProjectContext(
  messages: ChatMessage[],
  segments: { label: string; content: string }[],
  locale: LangCode,
): ChatMessage[] {
  if (!segments.length) return messages
  const context = [
    '<storyforge_project_context>',
    translate(locale, 'promptBinding.projectContextIntro'),
    ...segments.map(segment => `【${segment.label}】\n${segment.content}`),
    '</storyforge_project_context>',
  ].join('\n\n')
  const userIndex = messages.map(message => message.role).lastIndexOf('user')
  if (userIndex < 0) return [...messages, { role: 'user', content: context }]
  return messages.map((message, index) => index === userIndex
    ? { ...message, content: `${message.content}\n\n${context}` }
    : message)
}
