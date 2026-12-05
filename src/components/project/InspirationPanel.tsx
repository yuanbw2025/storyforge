import PromptRunPanel from '../shared/PromptRunPanel'
import type { GovernedPromptModuleKeyV1 } from '../../lib/agent/prompt-execution'
import { INSPIRATION_PREPARATION_MODULES } from '../../lib/inspiration/preparation-contract'
import { INSPIRATION_PREPARATION_LABELS, isInspirationPreparationMode } from '../../lib/inspiration/preparation'
/**
 * Phase 26.4 — 灵感反推面板
 *
 * 用户写碎片灵感 → AI 反向生成世界观草稿 + 故事核心 + 初始角色卡 → 选择性采纳
 */

import { useState } from 'react'
import {
  Lightbulb, Sparkles, Loader2, Download, Plus,
} from 'lucide-react'
import { commitInspirationAdoptionV1 } from '../../lib/inspiration/adopt-result'
import { requireBackupBefore } from '../../lib/safety/require-backup-before'
import { resolveScopeLike } from '../../lib/workspace/scope'
import AIStreamOutput from '../shared/AIStreamOutput'
import AutoResizeTextarea from '../shared/AutoResizeTextarea'
import type { Project } from '../../lib/types'
import { buildInspirationMarkdownV1 } from '../../lib/inspiration/export-result'
import InspirationMultiWorldResult from './InspirationMultiWorldResult'
import InspirationSingleResult from './InspirationSingleResult'
import InspirationFusionReview from './InspirationFusionReview'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import type { InspirationSourceKind } from '../../lib/types/inspiration-workspace'
import { useIncrementalInspiration } from '../../hooks/useIncrementalInspiration'
import { useInspirationPromptConfig } from '../../hooks/useInspirationPromptConfig'
import { useActiveWork } from '../../hooks/useActiveWork'

interface Props {
  project: Project
}

export default function InspirationPanel({ project }: Props) {
  return <InspirationPanelContent key={`${project.id}:${project.activeWorldId}:${project.activeWorkId}`} project={project} />
}

function InspirationPanelContent({ project }: Props) {
  const activeWork = useActiveWork(project)
  const captureScope = () => {
    if (!project.id || !project.activeWorldId || !project.activeWorkId) throw new Error('未确认当前作品与世界。')
    return resolveScopeLike({ projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId })
  }
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['worldview', 'storyCore', 'characters']))
  const [adoptedSections, setAdoptedSections] = useState<Set<string>>(new Set())
  const [adopting, setAdopting] = useState(false)
  const [adoptionError, setAdoptionError] = useState('')
  const fusion = useIncrementalInspiration(project, () => setAdoptedSections(new Set()))
  const {
    ai,
    action, setAction, preparationResult,
    isMultiWorld: isMW,
    mode,
    workspace: inspirationWorkspace,
    inspiration,
    setInspiration,
    userHint,
    setUserHint,
    result,
    mwResult,
    mwAdopted,
    setMwAdopted,
    selectedChars,
    setSelectedChars,
    fragmentLabel,
    setFragmentLabel,
    sourceKind,
    setSourceKind,
    selectedFragmentIds,
    setSelectedFragmentIds,
    pendingDiff,
    confirmingFusion,
    fusionError,
    addCurrentFragment,
    generate: handleGenerate,
    confirmFusion: handleConfirmFusion,
    discardFusion: handleDiscardFusion,
    removeFragment: handleRemoveFragment,
    copilot,
    pendingCandidate,
  } = fusion
  const preparationModuleKey: GovernedPromptModuleKeyV1 = isInspirationPreparationMode(mode) ? INSPIRATION_PREPARATION_MODULES[mode] : isMW ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'
  const reversePrompt = useInspirationPromptConfig(project, isInspirationPreparationMode(mode) ? null : isMW ? 'inspiration.reverse.multiworld' : 'inspiration.reverse')
  const [promptError, setPromptError] = useState('')
  const [promptEdits, setPromptEdits] = useState<Record<string, { parameters: Record<string, unknown>; system: string | null; user: string | null }>>({})
  const promptEdit = promptEdits[preparationModuleKey ?? ''] ?? { parameters: {}, system: null, user: null }
  const updatePromptEdit = (patch: Partial<typeof promptEdit>) => {
    if (preparationModuleKey) setPromptEdits(current => ({ ...current, [preparationModuleKey]: { ...(current[preparationModuleKey] ?? { parameters: {}, system: null, user: null }), ...patch } }))
  }
  const generateWithPrompt = async () => {
    setPromptError('')
    try {
      const request = reversePrompt.enabled ? await reversePrompt.prepareRequest() : preparationModuleKey ? {
        version: 1 as const, moduleKey: preparationModuleKey, parameterValues: promptEdit.parameters,
        systemOverride: promptEdit.system, userOverride: promptEdit.user,
      } : undefined
      await handleGenerate(request)
    } catch (cause) { setPromptError(cause instanceof Error ? cause.message : String(cause)) }
  }
  const hasOtherPendingCandidates = copilot.pendingCandidates.some(candidate => (
    candidate !== pendingCandidate
      && (candidate.payload.agentId !== 'inspiration' || !['inspiration.reverse', 'inspiration.prepare'].includes(candidate.payload.skillId))
  ))

  const handleAdoptMultiWorld = async () => {
    if (!mwResult || mwAdopted || pendingDiff !== null) return
    setAdopting(true)
    setAdoptionError('')
    try {
      if (!await requireBackupBefore({ operation: '采纳多世界灵感方案', projectId: project.id!,
        details: '将保存世界分组、世界观、历史、故事核心和角色。建议先导出备份。' })) return
      await commitInspirationAdoptionV1(await captureScope(), { kind: 'multiworld', result: mwResult })
      setMwAdopted(true)
    } catch (error) { setAdoptionError(error instanceof Error ? error.message : '多世界灵感方案保存失败。') }
    finally { setAdopting(false) }
  }

  // 导出反推结果为 Markdown 文件
  const handleExportResult = () => {
    const { content, filename } = buildInspirationMarkdownV1({ workTitle: activeWork?.title ?? '当前作品', mode, inspiration,
      preparationResult, multiWorldResult: mwResult, result })
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  const toggleSection = (key: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const toggleChar = (idx: number) => {
    setSelectedChars(prev => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  const adoptSingleWorld = async (sections: ('worldview' | 'storyCore' | 'characters')[]) => {
    if (!result || pendingDiff !== null) return
    const selected = sections.filter(section => !adoptedSections.has(section))
    const worldview = selected.includes('worldview')
    const storyCore = selected.includes('storyCore')
    const characterIndexes = selected.includes('characters') ? [...selectedChars].filter(index => result.characters[index]?.name) : []
    setAdopting(true)
    setAdoptionError('')
    try {
      if (worldview || storyCore || characterIndexes.length) await commitInspirationAdoptionV1(await captureScope(), {
        kind: 'single', result, worldview, storyCore, characterIndexes,
      })
      setAdoptedSections(previous => new Set([...previous, ...selected]))
    } catch (error) { setAdoptionError(error instanceof Error ? error.message : '灵感结果保存失败。') }
    finally { setAdopting(false) }
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 顶部标题 */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-bg-surface">
        <Lightbulb className="w-5 h-5 text-yellow-500" />
        <h2 className="text-lg font-semibold text-text-primary">灵感与创作定位</h2>
        <span className="text-xs text-text-muted ml-2">整理灵感、明确定位、局部深化或完整反推</span>
        {(result || mwResult || preparationResult) && (
          <button
            onClick={handleExportResult}
            className="ml-auto flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-bg-elevated text-text-secondary border border-border hover:text-accent hover:border-accent/50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> 导出结果
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* ── 灵感输入 ────────────────────────────── */}
        <section>
          <label className="block text-sm font-medium text-text-primary mb-1">
            写下你的灵感
          </label>
          {/* CF-5: 明确适用边界，避免用户误把长篇正文粘进来 */}
          <p className="text-xs text-text-muted mb-2">
            适合<strong>短灵感 / 梗概 / 片段想法</strong>（几句到一两段）。要从<strong>整章 / 整本正文</strong>提取设定，请用「文档解析 / 项目参考导入」，效果更完整。
          </p>
          <AutoResizeTextarea
            value={inspiration}
            onChange={e => setInspiration(e.target.value)}
            placeholder={"随便写点什么...\n\n例如：\n- 一个在末世废墟中寻找失踪妹妹的退役军人\n- 古代宫廷里，一个替身公主发现了皇帝的秘密\n- 赛博朋克 + 修仙，用代码修炼的程序员\n- 甚至只是几个关键词：深海、孤岛、失忆、怪物"}
            className="w-full text-sm bg-bg-base border border-border rounded-lg px-4 py-3 text-text-primary placeholder:text-text-muted resize-none"
            minRows={5}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select
              value={sourceKind}
              onChange={event => setSourceKind(event.target.value as InspirationSourceKind)}
              className="rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-secondary"
              aria-label="灵感来源"
            >
              <option value="author">本人灵感</option>
              <option value="reference">参考启发</option>
              <option value="research">研究资料</option>
              <option value="other">其他</option>
            </select>
            <input
              value={fragmentLabel}
              onChange={event => setFragmentLabel(event.target.value)}
              maxLength={80}
              placeholder="碎片标题（可选）"
              className="min-w-44 flex-1 rounded border border-border bg-bg-elevated px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted"
            />
            <button
              onClick={() => { void addCurrentFragment() }}
              disabled={!inspiration.trim()}
              className="flex items-center gap-1 rounded border border-accent/40 px-3 py-1.5 text-xs text-accent hover:bg-accent/10 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" /> 加入素材库
            </button>
          </div>
          <p className="mt-2 text-xs text-text-secondary">
            素材库：{inspirationWorkspace.fragments.length} 条。已选素材会完整交付，确认版本保留全部来源。
          </p>

        </section>

        {adoptionError && <p role="alert" className="text-xs text-warning">{adoptionError}</p>}
        {fusionError && (
          <p role="alert" className="rounded border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-400">
            {fusionError}
          </p>
        )}

        <label className="block text-sm text-text-secondary">
          本轮想做什么
          <select aria-label="灵感任务" value={action ?? 'full'} disabled={ai.isStreaming || inspirationWorkspace.loading || copilot.pendingCandidates.length > 0 || confirmingFusion}
            onChange={event => setAction(event.target.value as typeof action)} className="ml-3 rounded border border-border bg-bg-base p-2">
            <option value="organize">轻量整理</option><option value="compare">方向比较</option><option value="deepen">局部深化</option><option value="position-open">创作定位·方向未定</option><option value="position-defined">创作定位·方向明确</option><option value="full">完整反推</option>
          </select>
        </label>
        {isInspirationPreparationMode(mode) && <p className="text-xs text-text-muted">准备版本只保存本轮想法与提议，不自动创建世界、人物或完整大纲。{mode.startsWith('position-') && '可在素材或补充要求中说明想写给什么兴趣的读者、篇幅、是否连载和最想保留的体验；未知项可以暂留。确认只保存准备版本；若要作为写作方向，可审阅后在基本信息中编辑作品简介。'}</p>}

        <InspirationFusionReview
          fragments={inspirationWorkspace.fragments}
          versions={inspirationWorkspace.versions}
          selectedIds={selectedFragmentIds}
          mode={mode}
          pendingDiff={pendingDiff}
          confirming={confirmingFusion}
          candidateDraft={pendingCandidate?.event.content ?? null}
          wrapCandidateEditor={pendingCandidate ? editor => <CandidateSaveFeedback event={pendingCandidate.event} scope={copilot.candidateLocalSaveScope}
            draftState={copilot.readCandidateLocalDraftState?.(pendingCandidate.event.id!)} busy={copilot.busy}
            onRetry={() => copilot.flushCandidateDraft(pendingCandidate.event.id!)}>{editor}</CandidateSaveFeedback> : undefined}
          candidateInputSummary={pendingCandidate?.payload.contextEvidence
            ? '实际输入：' + (pendingCandidate.payload.contextEvidence.included.join('、') || '无')
              + '；估算 ' + pendingCandidate.payload.contextEvidence.estimatedInputTokens.toLocaleString() + ' tokens'
            : undefined}
          onCandidateChange={draft => {
            if (pendingCandidate?.event.id != null) {
              void copilot.updateCandidate(pendingCandidate.event.id, draft)
            }
          }}
          onToggle={fragmentId => {
            setSelectedFragmentIds(current => {
              const next = new Set(current)
              if (next.has(fragmentId)) next.delete(fragmentId)
              else next.add(fragmentId)
              return next
            })
          }}
          onRemove={fragmentId => { void handleRemoveFragment(fragmentId) }}
          onConfirm={() => { void handleConfirmFusion() }}
          onDiscard={handleDiscardFusion}
        />

        {preparationModuleKey && <PromptRunPanel
          key={preparationModuleKey} moduleKey={preparationModuleKey}
          configuration={reversePrompt.enabled ? reversePrompt.configuration : undefined}
          parameterValues={reversePrompt.enabled ? reversePrompt.parameters : promptEdit.parameters}
          onParamChange={parameters => reversePrompt.enabled ? reversePrompt.onParamChange(parameters) : updatePromptEdit({ parameters })}
          systemOverride={reversePrompt.enabled ? reversePrompt.system : promptEdit.system}
          onSystemOverrideChange={system => reversePrompt.enabled ? reversePrompt.editText('system', system) : updatePromptEdit({ system })}
          userOverride={reversePrompt.enabled ? reversePrompt.user : promptEdit.user}
          onUserOverrideChange={user => reversePrompt.enabled ? reversePrompt.editText('user', user) : updatePromptEdit({ user })}
        />}
        {reversePrompt.enabled && reversePrompt.unapplied && <p className="text-xs text-warning" role="alert">
          保留了一份其他模板版本的文字草稿，尚未应用。
          <button className="ml-2 text-accent" onClick={reversePrompt.reuseDraft}>应用到当前模板</button>
          <button className="ml-2 text-accent" onClick={reversePrompt.clearDraft}>清除文字草稿</button>
        </p>}
        {promptError && <p role="alert" className="text-xs text-warning">{promptError}</p>}

        {/* ── 补充说明 ────────────────────────────── */}
        <section>
          <label className="block text-xs text-text-muted mb-1">补充说明（可选）</label>
          <AutoResizeTextarea
            value={userHint}
            onChange={e => setUserHint(e.target.value)}
            placeholder="例如：偏黑暗风格、需要感情线、主角要有反转..."
            className="w-full text-sm bg-bg-base border border-border rounded px-3 py-2 text-text-primary placeholder:text-text-muted resize-none"
            minRows={2}
          />
        </section>

        {/* ── 生成按钮 ────────────────────────────── */}
        <div className="flex items-center gap-3">
          <button
            onClick={generateWithPrompt}
            disabled={
              (!inspiration.trim() && selectedFragmentIds.size === 0)

              || ai.isStreaming
              || copilot.loading
              || inspirationWorkspace.loading
              || (reversePrompt.enabled && !reversePrompt.ready)
              || copilot.pendingCandidates.length > 0
            }
            className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {ai.isStreaming ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {ai.isStreaming ? '融合中...' : isInspirationPreparationMode(mode) ? INSPIRATION_PREPARATION_LABELS[mode] : inspirationWorkspace.versions.some(version => version.mode === mode) ? '融合并更新' : '开始反推'}
          </button>
          {ai.isStreaming && (
            <button onClick={ai.stop} className="text-xs text-text-muted hover:text-red-500 transition-colors">
              停止
            </button>
          )}
          {copilot.recoveryAvailable && !copilot.busy && (
            <button
              onClick={() => { void copilot.resume() }}
              className="text-xs text-accent hover:text-accent-hover transition-colors"
            >
              恢复中断任务
            </button>
          )}
        </div>
        {hasOtherPendingCandidates && (
          <p className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
            主 Agent 还有其他待确认候选，请先在右侧副驾中处理。
          </p>
        )}

        {/* ── AI 流式输出 ────────────────────────── */}
        {(ai.output || ai.isStreaming || ai.error) && (
          <AIStreamOutput
            output={ai.output}
            isStreaming={ai.isStreaming}
            error={ai.error}
            tokenUsage={ai.tokenUsage}
            onStop={ai.stop}
            onRetry={generateWithPrompt}
            placeholder="等待 AI 反推故事框架..."
            moduleKey={preparationModuleKey ?? (isMW ? 'inspiration.reverse.multiworld' : 'inspiration.reverse')}
          />
        )}

        {preparationResult && !ai.isStreaming && <section className="space-y-3 rounded border border-border p-4" aria-label="灵感准备结果">
          <h3 className="font-semibold">{isInspirationPreparationMode(mode) ? INSPIRATION_PREPARATION_LABELS[mode] : '准备结果'}</h3>
          <p className="whitespace-pre-wrap text-sm">{preparationResult.summary}</p>
          <h4 className="text-sm font-medium">作者原有内容</h4><p className="whitespace-pre-wrap text-sm">{preparationResult.authorMaterial}</p>
          {preparationResult.proposals.map((proposal, index) => <div key={index}><h4 className="text-sm font-medium">{proposal.title}</h4><p className="whitespace-pre-wrap text-sm">{proposal.content}</p>{(mode === 'compare' || mode === 'position-open') && <button type="button" disabled={pendingCandidate != null || inspirationWorkspace.loading} onClick={() => { setUserHint([userHint.replace(/^【准备方向选择】.*(?:\n|$)/gm, ''), `【准备方向选择】灵感方向选择=${index + 1}。从最近已确认${mode === 'position-open' ? '定位' : '方向'}比较中选择第${index + 1}项“${proposal.title}”，沿此方向深化；保留作者原有要求。`].filter(Boolean).join('\n')); setAction(mode === 'position-open' ? 'position-defined' : 'deepen') }} className="mt-2 text-xs text-accent disabled:opacity-40">{mode === 'position-open' ? '采用此定位继续深化（先确认准备版本）' : '沿此方向深化（先确认准备版本）'}</button>}</div>)}
          {preparationResult.openQuestions.length > 0 && <div><h4 className="text-sm font-medium">待决定</h4>{preparationResult.openQuestions.map((question, index) => <p key={index} className="text-sm">{question}</p>)}</div>}
        </section>}

        {/* ── 多世界反推结果预览 ─────────────────────── */}
        {isMW && mwResult && !ai.isStreaming && (
          <InspirationMultiWorldResult
            result={mwResult}
            adopted={mwAdopted}
            adopting={adopting}
            adoptionLocked={pendingDiff !== null}
            onAdopt={handleAdoptMultiWorld}
          />
        )}

        {/* ── 结构化结果预览 ─────────────────────── */}
        {result && !ai.isStreaming && (
          <InspirationSingleResult
            result={result}
            expandedSections={expandedSections}
            adoptedSections={adoptedSections}
            selectedChars={selectedChars}
            adopting={adopting}
            adoptionLocked={pendingDiff !== null}
            onToggleSection={toggleSection}
            onToggleCharacter={toggleChar}
            onAdoptWorldview={() => void adoptSingleWorld(['worldview'])}
            onAdoptStoryCore={() => void adoptSingleWorld(['storyCore'])}
            onAdoptCharacters={() => void adoptSingleWorld(['characters'])}
            onAdoptAll={() => void adoptSingleWorld(['worldview', 'storyCore', 'characters'])}
          />
        )}
      </div>
    </div>
  )
}
