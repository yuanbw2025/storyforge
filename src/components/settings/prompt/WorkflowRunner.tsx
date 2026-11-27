import { useState, useEffect, useMemo, useRef } from 'react'
import { Play, Square } from 'lucide-react'
import { usePromptStore } from '../../../stores/prompt'
import { getLang, translate, useTranslation, type LangCode } from '../../../i18n'
import { builtinWorkflowView, resolveBuiltinWorkflow } from '../../../i18n/builtin-workflows'
import { LocalizedMessageError } from '../../../i18n/message-error'
import { useWorldviewStore } from '../../../stores/worldview'
import { useCreativeRulesStore } from '../../../stores/project-singletons'
import { useCharacterStore } from '../../../stores/character'
import { useOutlineStore } from '../../../stores/outline'
import { useForeshadowStore } from '../../../stores/foreshadow'
import { useWorldGroupStore } from '../../../stores/world-group'
import { useAIStream } from '../../../hooks/useAIStream'
import { renderPrompt } from '../../../lib/ai/prompt-engine'
import { assembleBoundPrompt, promptMissingInputLabels } from '../../../lib/ai/prompt-variable-bindings'
import { assembleContext } from '../../../lib/registry/assemble-context'
import CodexPanel from '../../codex/CodexPanel'
import type { PromptWorkflow, PromptWorkflowStep } from '../../../lib/types/workflow'
import type { Project } from '../../../lib/types'
import { useActiveWork } from '../../../hooks/useActiveWork'
import { assembleWorkflowStepVars } from './workflow-helpers'
import {
  prepareGenerationNode,
  runGenerationNode,
} from '../../../lib/generation/generation-node'
import { createWorkflowGenerationNode } from '../../../lib/generation/workflow-generation-node'
import WorkflowStepCard from './WorkflowStepCard'
import type { StepResult } from './WorkflowStepCard'
import WorkflowExecutionGraph from './WorkflowExecutionGraph'
import {
  collectWorkflowUpstreamInputs,
  compileWorkflowGraph,
  formatWorkflowUpstreamContext,
  groupWorkflowInputsByVariable,
  type CompiledWorkflowGraph,
} from '../../../lib/workflow/graph'

export { WorkflowStepCard as StepCard } from './WorkflowStepCard'
export type { StepResult } from './WorkflowStepCard'

interface RunnerProps {
  workflow: PromptWorkflow
  project?: Project
  onClose: () => void
}

/**
 * 工作流执行器：按顺序运行一个 PromptWorkflow 的所有步骤，
 * 每步可暂停让用户审核、重试或跳过；输出只作草稿，不直接写入 SaveTarget。
 * 从 PromptWorkflowsPanel.tsx 抽出。
 */
export default function WorkflowRunner({ workflow, project, onClose }: RunnerProps) {
  const { lang } = useTranslation()
  const [runSource, setRunSource] = useState<PromptWorkflow | null>(null)
  const [startFailure, setStartFailure] = useState<unknown>(null)
  const rawWorkflow = runSource ?? workflow
  const display = builtinWorkflowView(rawWorkflow, lang)
  const displayedWorkflow = display.workflow ?? { ...rawWorkflow,
    name: translate(lang, 'workflowLibrary.translationUnavailableName', { id: rawWorkflow.assetId ?? String(rawWorkflow.id) }),
    description: display.issue!, steps: rawWorkflow.steps.map(step => ({ ...step,
      label: translate(lang, 'workflowLibrary.translationUnavailableName', { id: step.stepId }), userHint: undefined })) }
  const activeWork = useActiveWork(project)
  const ai = useAIStream()
  const { loadAll: loadWorldview } = useWorldviewStore()
  const { loadAll: loadCreativeRules } = useCreativeRulesStore()
  const { loadAll: loadCharacters } = useCharacterStore()
  const { loadAll: loadOutline } = useOutlineStore()
  const { loadAll: loadForeshadows } = useForeshadowStore()
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  const [extractSource, setExtractSource] = useState<string | null>(null)
  const graphCompilation = useMemo(() => {
    try {
      return { compiled: compileWorkflowGraph(rawWorkflow), error: null as string | null }
    } catch (error) {
      return {
        compiled: null,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }, [rawWorkflow])
  const executionSteps = graphCompilation.compiled?.orderedSteps ?? []

  /**
   * 步骤输出累加器(FB-1 修复 · 缺陷 A)。
   * 用 ref 存每一步的输出,而非读 React state `results`——递归推进下一步时
   * `results` 闭包是上一次渲染的旧值(setResults 异步),会导致 previousOutput 永远取空。
   * ref.current 始终是最新值,且能跨「暂停/继续/重试」存活。
   */
  const stepOutputsRef = useRef<Map<string, string>>(new Map())
  const runLocaleRef = useRef<LangCode | null>(null)
  const runCompilationRef = useRef<CompiledWorkflowGraph | null>(null)

  /**
   * FB-7(BUG-INPUT-WITH-GEN):每个步骤的「用户输入」。
   * 此前步骤卡完全没有输入框,用户连「一句话故事」都没法自己敲。现在每步可预先输入,
   * 点生成时并入 ctx(作为 userHint/seed)。用 ref 读取避免闭包陈旧(同 FB-1 教训)。
   */
  const userInputsRef = useRef<Map<string, string>>(new Map())

  useEffect(() => {
    if (project?.id) {
      loadWorldview(project.id)
      loadCreativeRules(project.id)
      loadCharacters(project.id)
      loadOutline(project.id)
      loadForeshadows(project.id)
    }
  }, [project?.id, loadWorldview, loadCreativeRules, loadCharacters, loadOutline, loadForeshadows])

  const [results, setResults] = useState<Map<string, StepResult>>(() => {
    const m = new Map<string, StepResult>()
    executionSteps.forEach(s => m.set(s.stepId, { stepId: s.stepId, output: '', status: 'pending' }))
    return m
  })
  const [currentIndex, setCurrentIndex] = useState(0)
  const [globalStatus, setGlobalStatus] = useState<'idle' | 'running' | 'paused' | 'completed' | 'aborted'>('idle')

  const updateResult = (stepId: string, patch: Partial<StepResult>) => {
    setResults(prev => {
      const next = new Map(prev)
      const old = next.get(stepId)
      if (old) next.set(stepId, { ...old, ...patch })
      return next
    })
  }

  /**
   * 重新生成或改写较早节点后，旧的后序候选已经基于过期输入，不能继续展示为可保存结果。
   * v1 仍按稳定拓扑顺序串行执行，因此保守地作废该位置之后的全部候选，避免为省调用
   * 错把独立分支与过期依赖结果混在同一次运行里。
   */
  const invalidateFromIndex = (startIndex: number) => {
    const invalidated = executionSteps.slice(startIndex)
    if (!invalidated.length) return
    const invalidatedIds = new Set(invalidated.map(step => step.stepId))
    invalidatedIds.forEach(stepId => stepOutputsRef.current.delete(stepId))
    setResults(current => {
      const next = new Map(current)
      invalidated.forEach(step => {
        next.set(step.stepId, {
          stepId: step.stepId,
          output: '',
          status: 'pending',
        })
      })
      return next
    })
    setCurrentIndex(startIndex)
  }

  /**
   * 为第 idx 步装配上下文(FB-1 修复 · 缺陷 B：走 assembleContext,不再裸 renderPrompt)。
   * - 项目元信息 projectName/genres + 维度 dimension + userHint(此前全空,AI 失去依据)
   * - 经注册表 assembleContext 拉取已存项目设定(故事核心/世界观/角色/力量/词条)+ 真实与幻想规则
   * - 上一步输出经 ref 累加器取得(缺陷 A),与已存设定一起注入「通用前序上下文」槽位 worldContext
   *   (worldContext 是所有工作流步骤模板都读取的通用槽位,因此 step2 世界起源也能拿到 step1 一句话故事)
   * - 同时保留步骤声明的 inputMapping(供 chapter.content 的 chapterSummary 等特定变量)
   */
  const buildStepContext = async (
    step: PromptWorkflowStep,
    locale: LangCode,
    authorInput: string | undefined,
  ): Promise<Record<string, string | number | undefined>> => {
    // ① 所有工作流都只读取显式图中指向自己的入边。
    const compiled = runCompilationRef.current ?? graphCompilation.compiled
    const upstreamInputs = compiled
      ? collectWorkflowUpstreamInputs(compiled, step.stepId, stepOutputsRef.current)
      : []

    // ② 走注册表拉取已存项目设定 + 真实与幻想规则(单一事实源,不在此手挑 buildXxxContext · 缺陷 B)
    let assembledText = ''
    let worldRulesText = ''
    if (project?.id) {
      const wg = project.enableMultiWorld ? activeGroupId : null
      try {
        assembledText = (await assembleContext({
          projectId: project.id,
          worldGroupId: wg,
          sourceKeys: ['canonAssertions', 'storyCore', 'worldview', 'powerSystem', 'cultivationProgress', 'characters', 'codex'],
        })).text
      } catch { /* 上下文装配失败不应阻断生成 */ }
      try {
        worldRulesText = (await assembleContext({
          projectId: project.id,
          worldGroupId: wg,
          sourceKeys: ['worldRules'],
        })).text
      } catch { /* ignore */ }
    }

    // ③ 纯逻辑整形(可单测,见 tests/regression/R-WF-*)
    const ctx = assembleWorkflowStepVars({
      locale,
      step,
      projectName: activeWork?.title,
      genres: activeWork?.genres.join('、'),
      assembledContext: assembledText,
      worldRulesContext: worldRulesText,
      userInput: authorInput,
      upstreamInputs,
    })
    return ctx
  }

  /** 执行第 idx 步 */
  const runStep = async (idx: number) => {
    const compiled = runCompilationRef.current
    const step = compiled?.orderedSteps[idx]
    if (!compiled || !step) return
    const authorInput = userInputsRef.current.get(step.stepId)
    updateResult(step.stepId, { status: 'running', output: '', error: undefined })

    try {
      // Freeze this step's template before the first asynchronous context read.
      const locale = runLocaleRef.current ?? getLang()
      const promptState = usePromptStore.getState()
      const selected = step.templateId != null ? promptState.templates.find(template => template.id === step.templateId) : undefined
      if (step.templateId != null && !selected) throw new LocalizedMessageError(getLang(), 'promptLibrary.notFound', { id: step.templateId })
      const tpl = selected ? promptState.resolveTemplate(selected, locale) : promptState.getActive(step.promptModuleKey, locale)
      let messages
      if (tpl.variableBindings?.length) {
        const wg = project?.enableMultiWorld ? activeGroupId : null
        const upstreamInputs = compiled
          ? collectWorkflowUpstreamInputs(compiled, step.stepId, stepOutputsRef.current)
          : []
        const workflowContext = formatWorkflowUpstreamContext(upstreamInputs, locale)
        const bound = await assembleBoundPrompt({
          template: tpl,
          locale,
          project,
          work: activeWork,
          worldGroupId: wg,
          previousOutput: workflowContext,
          workflowValues: groupWorkflowInputsByVariable(upstreamInputs, locale),
          userHint: [step.userHint?.trim(), authorInput?.trim()].filter(Boolean).join('\n'),
          manualValues: step.inputValues,
          parameterValues: step.parameterValues,
        })
        if (bound.missingScopes.length) {
          const displayLocale = getLang()
          throw new Error(translate(displayLocale, 'promptBinding.requiredScopes', { scopes: promptMissingInputLabels(bound, displayLocale).scopes }))
        }
        if (bound.missingVariables.length) {
          const displayLocale = getLang()
          throw new Error(translate(displayLocale, 'promptBinding.requiredVariables', { fields: promptMissingInputLabels(bound, displayLocale).variables }))
        }
        messages = bound.messages
      } else {
        const ctx = await buildStepContext(step, locale, authorInput)
        messages = renderPrompt(tpl, ctx, { parameterValues: step.parameterValues, locale }).messages
      }
      const generationNode = createWorkflowGenerationNode({
        workflowId: rawWorkflow.id ?? (rawWorkflow.scope === 'system' && rawWorkflow.assetId ? rawWorkflow.assetId : rawWorkflow.name),
        stepId: step.stepId,
        category: step.promptModuleKey,
        projectId: project?.id,
        ai,
      })
      const output = (
        await runGenerationNode(
          generationNode,
          prepareGenerationNode(generationNode, messages),
        )
      ).output
      // FB-1 修复 · 缺陷 A：把本步输出存进 ref(而非只存 React state),供下一步取用
      stepOutputsRef.current.set(step.stepId, output)
      updateResult(step.stepId, { status: 'done', output, tokenUsage: ai.tokenUsage })
      setCurrentIndex(idx + 1)

      // 是否暂停等用户确认
      if (step.userConfirmRequired && idx < compiled.orderedSteps.length - 1) {
        setGlobalStatus('paused')
      } else if (idx === compiled.orderedSteps.length - 1) {
        setGlobalStatus('completed')
      } else {
        // 继续下一步
        await runStep(idx + 1)
      }
    } catch (e) {
      updateResult(step.stepId, {
        status: 'failed',
        error: e instanceof Error ? e.message : String(e),
      })
      setGlobalStatus('paused')
    }
  }

  const handleStart = () => {
    if (!graphCompilation.compiled) return
    const locale = getLang()
    try {
      const source = structuredClone(workflow)
      const task = resolveBuiltinWorkflow(source, locale)
      const compiled = compileWorkflowGraph(task)
      runCompilationRef.current = compiled
      runLocaleRef.current = locale
      setRunSource(source)
      setStartFailure(null)
      setResults(new Map(compiled.orderedSteps.map(step => [step.stepId, { stepId: step.stepId, output: '', status: 'pending' as const }])))
    } catch (cause) { setStartFailure(cause); return }
    stepOutputsRef.current.clear() // 全新运行:清空上一轮的步骤输出累加器
    setGlobalStatus('running')
    runStep(currentIndex)
  }

  const handleContinue = () => {
    if (!graphCompilation.compiled) return
    setGlobalStatus('running')
    runStep(currentIndex)
  }

  const handleSkip = (stepId: string) => {
    updateResult(stepId, { status: 'skipped' })
    setCurrentIndex(prev => prev + 1)
  }

  const handleRetryStep = (idx: number) => {
    invalidateFromIndex(idx)
    setGlobalStatus('running')
    runStep(idx)
  }

  const handleAbort = () => {
    ai.stop()
    setGlobalStatus('aborted')
  }

  return (
    <div className="p-5 space-y-3">
      <p className="text-xs text-warning">提示词实验：输出仅保留为可编辑草稿，请及时复制或导出。正式保存请转换流程到长篇节点，或通过设定提取生成可确认候选。</p>
      {extractSource !== null && project && <section className="rounded border border-border p-3"><button onClick={() => setExtractSource(null)}>关闭设定提取</button><CodexPanel project={project} embedded compact extractionSourceText={extractSource} /></section>}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-text-primary">▶ 运行：{displayedWorkflow.name}</h2>
          <p className="mt-0.5 text-xs text-text-muted">{displayedWorkflow.description}</p>
        </div>
        <div className="flex items-center gap-2">
          {globalStatus === 'idle' && (
            <button
              onClick={handleStart}
              disabled={!display.workflow || !graphCompilation.compiled || executionSteps.length === 0}
              className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-sm rounded hover:bg-accent-hover"
            >
              <Play className="w-4 h-4" /> 开始
            </button>
          )}
          {globalStatus === 'running' && (
            <button
              onClick={handleAbort}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-error/10 text-error text-sm rounded hover:bg-error/20"
            >
              <Square className="w-4 h-4" /> 中止
            </button>
          )}
          {globalStatus === 'paused' && (
            <button
              onClick={handleContinue}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-sm rounded hover:bg-accent-hover"
            >
              <Play className="w-4 h-4" /> 继续
            </button>
          )}
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-text-secondary text-sm rounded hover:bg-bg-hover"
          >
            返回列表
          </button>
        </div>
      </div>

      {startFailure != null && <div role="alert" className="text-error text-sm">
        <p>{startFailure instanceof LocalizedMessageError ? translate(lang, startFailure.key, startFailure.params) : translate(lang, 'common.unavailable')}</p>
        <details><summary>{translate(lang, 'startup.diagnostics')}</summary><pre data-i18n-original-diagnostic="workflow-start">{startFailure instanceof Error ? startFailure.message : String(startFailure)}</pre></details>
      </div>}

      {graphCompilation.error && (
        <div role="alert" className="px-3 py-2 rounded bg-error/10 text-error text-xs whitespace-pre-wrap">
          工作流图无法执行：{graphCompilation.error}
        </div>
      )}

      {/* 全局状态 */}
      {globalStatus !== 'idle' && (
        <div className={`px-3 py-2 rounded text-xs ${
          globalStatus === 'completed' ? 'bg-success/10 text-success' :
          globalStatus === 'aborted' ? 'bg-error/10 text-error' :
          globalStatus === 'paused' ? 'bg-warning/10 text-warning' :
          'bg-info/10 text-info'
        }`}>
          {globalStatus === 'running' && `▶ 正在运行第 ${currentIndex + 1} / ${executionSteps.length} 步...`}
          {globalStatus === 'paused' && `⏸ 已暂停（第 ${currentIndex + 1} 步等待你审核）`}
          {globalStatus === 'completed' && `✓ 工作流完成`}
          {globalStatus === 'aborted' && `✗ 已中止`}
        </div>
      )}

      <WorkflowExecutionGraph workflow={displayedWorkflow} results={results} />

      {/* 步骤列表 */}
      <div className="space-y-2">
        {executionSteps.map((step, idx) => (
          <WorkflowStepCard
            key={step.stepId}
            step={displayedWorkflow.steps.find(displayed => displayed.stepId === step.stepId) ?? step}
            index={idx}
            result={results.get(step.stepId)!}
            isCurrent={idx === currentIndex && globalStatus === 'running'}
            onSkip={() => handleSkip(step.stepId)}
            onRetry={() => handleRetryStep(idx)}
            onExtract={output => setExtractSource(output)}
            onUserInputChange={(v) => userInputsRef.current.set(step.stepId, v)}
            onOutputChange={(output) => {
              stepOutputsRef.current.set(step.stepId, output)
              updateResult(step.stepId, { output })
              if (idx < executionSteps.length - 1) {
                invalidateFromIndex(idx + 1)
                setGlobalStatus('paused')
              }
            }}
            hasProject={!!project?.id}
            actionsDisabled={globalStatus === 'running'}
          />
        ))}
      </div>

      {globalStatus === 'completed' && (
        <div className="bg-bg-surface border border-success/30 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-success mb-2">✓ 全部完成</h3>
          <p className="text-xs text-text-secondary mb-3">
            每步输出都是可编辑草稿，可以复制、导出，或提取为设定候选。
            候选需由你确认采纳后才会写入作品。
          </p>
        </div>
      )}
    </div>
  )
}
