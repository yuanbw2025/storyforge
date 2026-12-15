import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { preserveProjectUiMessage, renderProjectUiMessage, useProjectMessageState } from '../../i18n/project-message-state'
import PromptRunPanel from '../shared/PromptRunPanel'
import { getLang, useTranslation } from '../../i18n'
import { inspirationUITranslator, inspirationUIPartsV1 } from '../../i18n/inspiration-ui'
import { inspirationModeLabelV1 } from '../../i18n/inspiration-presentation'
import InspirationFailure from './InspirationFailure'
import PromptFailure from '../shared/PromptFailure'
import type { GovernedPromptModuleKeyV1 } from '../../lib/agent/prompt-execution'
import { INSPIRATION_PREPARATION_MODULES } from '../../lib/inspiration/preparation-contract'
import { isInspirationPreparationMode } from '../../lib/inspiration/preparation'
/**
 * Phase 26.4 — 灵感反推面板
 *
 * 用户写碎片灵感 → AI 反向生成世界观草稿 + 故事核心 + 初始角色卡 → 选择性采纳
 */

import { useRef, useState } from 'react'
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
  const { lang } = useTranslation(), t = inspirationUITranslator(lang)
  const activeWork = useActiveWork(project)
  const captureScope = () => {
    if (!project.id || !project.activeWorldId || !project.activeWorkId) throw new ProjectCopyError('/source_689a99a69a1378323e232555', '未确认当前作品与世界。')
    return resolveScopeLike({ projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId })
  }
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['worldview', 'storyCore', 'characters']))
  const [adoptedSections, setAdoptedSections] = useState<Set<string>>(new Set())
  const [adopting, setAdopting] = useState(false)
  const [adoptionError, setAdoptionError] = useProjectMessageState('')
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
    selectDirectionChoice,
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
    fusionError, fusionFailure, fusionFailureContext,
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
  const [promptFailure, setPromptFailure] = useState<unknown>()
  const [adoptionFailure, setAdoptionFailure] = useState<unknown>()
  const adoptionBusy = useRef(false)
  const performAdoption = async (action: () => Promise<void>) => {
    if (adoptionBusy.current) return
    adoptionBusy.current = true; setAdoptionFailure(undefined)
    try { await action() } catch (cause) { setAdoptionFailure(cause) }
    finally { adoptionBusy.current = false }
  }
  const [promptEdits, setPromptEdits] = useState<Record<string, { parameters: Record<string, unknown>; system: string | null; user: string | null }>>({})
  const promptEdit = promptEdits[preparationModuleKey ?? ''] ?? { parameters: {}, system: null, user: null }
  const updatePromptEdit = (patch: Partial<typeof promptEdit>) => {
    if (preparationModuleKey) setPromptEdits(current => ({ ...current, [preparationModuleKey]: { ...(current[preparationModuleKey] ?? { parameters: {}, system: null, user: null }), ...patch } }))
  }
  const generateWithPrompt = async () => {
    const locale = getLang()
    setPromptFailure(undefined)
    try {
      const request = reversePrompt.enabled ? await reversePrompt.prepareRequest(locale) : preparationModuleKey ? {
        version: 1 as const, moduleKey: preparationModuleKey, parameterValues: promptEdit.parameters,
        systemOverride: promptEdit.system, userOverride: promptEdit.user,
      } : undefined
      await handleGenerate(request, locale)
    } catch (cause) { setPromptFailure(cause) }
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
      if (!await requireBackupBefore({ operation: renderProjectUiMessage(new ProjectCopyText('/source_11b70b08ee181d47b0581104', '采纳多世界灵感方案')), projectId: project.id!,
        details: renderProjectUiMessage(new ProjectCopyText('/source_4917a7d8012a55793371ef29', '将保存世界分组、世界观、历史、故事核心和角色。建议先导出备份。')) })) return
      await commitInspirationAdoptionV1(await captureScope(), { kind: 'multiworld', result: mwResult })
      setMwAdopted(true)
    } catch (error) { setAdoptionError(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText('/source_cd31da60229c6ef4af2ae7fe', '多世界灵感方案保存失败。'))) }
    finally { setAdopting(false) }
  }

  // 导出反推结果为 Markdown 文件
  const handleExportResult = () => {
    const { content, filename } = buildInspirationMarkdownV1({ locale: getLang(), workTitle: activeWork?.title, mode, inspiration,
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
    } catch (error) { setAdoptionError(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText('/source_b14d08ef3a4019addd6eee96', '灵感结果保存失败。'))) }
    finally { setAdopting(false) }
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 顶部标题 */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-border bg-bg-surface">
        <Lightbulb className="w-5 h-5 text-yellow-500" />
        <h2 className="text-lg font-semibold text-text-primary">{t('title')}</h2>
        <span className="min-w-0 text-xs text-text-muted sm:ml-2">{t('subtitle')}</span>
        {(result || mwResult || preparationResult) && (
          <button
            onClick={handleExportResult}
            className="ml-auto flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-bg-elevated text-text-secondary border border-border hover:text-accent hover:border-accent/50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />{t('export')}</button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* ── 灵感输入 ────────────────────────────── */}
        <section>
          <label className="block text-sm font-medium text-text-primary mb-1">{t('writeIdea')}</label>
          {/* CF-5: 明确适用边界，避免用户误把长篇正文粘进来 */}
          <p className="text-xs text-text-muted mb-2">
            {inspirationUIPartsV1(lang, 'inputScope', { short: t('shortIdeas'), long: t('longTexts') }).map((part, index) => part.kind === 'parameter' ? <strong key={index}>{part.text}</strong> : part.text)}
          </p>
          <AutoResizeTextarea
            data-i18n-origin="author-original"
            value={inspiration}
            onChange={e => setInspiration(e.target.value)}
            placeholder={t('ideaPlaceholder')}
            className="w-full text-sm bg-bg-base border border-border rounded-lg px-4 py-3 text-text-primary placeholder:text-text-muted resize-none"
            minRows={5}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select
              value={sourceKind}
              onChange={event => setSourceKind(event.target.value as InspirationSourceKind)}
              className="rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-secondary"
              aria-label={t('sourceKind')}
            >
              <option value="author">{t('source_author')}</option>
              <option value="reference">{t('source_reference')}</option>
              <option value="research">{t('source_research')}</option>
              <option value="other">{t('source_other')}</option>
            </select>
            <input
              value={fragmentLabel}
              onChange={event => setFragmentLabel(event.target.value)}
              maxLength={80}
              placeholder={t('fragmentTitle')}
              className="min-w-44 flex-1 rounded border border-border bg-bg-elevated px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted"
            />
            <button
              onClick={() => { void addCurrentFragment() }}
              disabled={!inspiration.trim()}
              className="flex items-center gap-1 rounded border border-accent/40 px-3 py-1.5 text-xs text-accent hover:bg-accent/10 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />{t('addFragment')}</button>
          </div>
          <p className="mt-2 text-xs text-text-secondary">
            {t('libraryCapacity', { count: inspirationWorkspace.fragments.length })}
          </p>

        </section>

        {adoptionError && <p role="alert" className="text-xs text-warning">{adoptionError}</p>}
        {fusionError && <InspirationFailure cause={fusionFailure ?? fusionError} fallback={fusionFailureContext} className="rounded border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-400" />}
        {adoptionFailure !== undefined && <InspirationFailure cause={adoptionFailure} fallback="adoptFailed" />}

        <label className="flex flex-col gap-2 text-sm text-text-secondary sm:flex-row sm:items-center">{t('task')}<select aria-label={t('taskAria')} value={action ?? 'full'} disabled={ai.isStreaming || inspirationWorkspace.loading || copilot.pendingCandidates.length > 0 || confirmingFusion}
            onChange={event => setAction(event.target.value as typeof action)} className="min-w-0 max-w-full rounded border border-border bg-bg-base p-2">
            <option value="organize">{t('mode_organize')}</option><option value="compare">{t('mode_compare')}</option><option value="deepen">{t('mode_deepen')}</option><option value="position-open">{t('mode_position_open')}</option><option value="position-defined">{t('mode_position_defined')}</option><option value="full">{t('mode_full')}</option>
          </select>
        </label>
        {isInspirationPreparationMode(mode) && <p className="text-xs text-text-muted">{t('preparationHelp')} {mode.startsWith('position-') && t('positionHelp')}</p>}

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
            ? t('actualInput', { sources: pendingCandidate.payload.contextEvidence.included.map(source => source === 'inspirationWorkspace' ? t('libraryTitle') : source).join(', ') || t('none'), tokens: pendingCandidate.payload.contextEvidence.estimatedInputTokens })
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
          onDiscard={() => { void handleDiscardFusion().catch(setPromptFailure) }}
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
        {reversePrompt.enabled && reversePrompt.unapplied && <p className="text-xs text-warning" role="alert">{t('otherTemplateDraft')}<button className="ml-2 text-accent" onClick={reversePrompt.reuseDraft}>{t('reuseDraft')}</button>
          <button className="ml-2 text-accent" onClick={reversePrompt.clearDraft}>{t('clearDraft')}</button>
        </p>}
        {promptFailure !== undefined && <PromptFailure cause={promptFailure} />}

        {/* ── 补充说明 ────────────────────────────── */}
        <section>
          <label className="block text-xs text-text-muted mb-1">{t('additional')}</label>
          <AutoResizeTextarea
            data-i18n-origin="author-original"
            value={userHint}
            onChange={e => setUserHint(e.target.value)}
            placeholder={t('hintPlaceholder')}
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
            {ai.isStreaming ? t('working') : isInspirationPreparationMode(mode) ? inspirationModeLabelV1(lang, mode) : inspirationWorkspace.versions.some(version => version.mode === mode) ? t('update') : t('start')}
          </button>
          {ai.isStreaming && (
            <button onClick={ai.stop} className="text-xs text-text-muted hover:text-red-500 transition-colors">{t('stop')}</button>
          )}
          {copilot.recoveryAvailable && !copilot.busy && (
            <button
              onClick={() => { void copilot.resume() }}
              className="text-xs text-accent hover:text-accent-hover transition-colors"
            >{t('resume')}</button>
          )}
        </div>
        {hasOtherPendingCandidates && (
          <p className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">{t('otherPending')}</p>
        )}

        {/* ── AI 流式输出 ────────────────────────── */}
        {(ai.output || ai.isStreaming || ai.error) && (
          <AIStreamOutput
            output={ai.output}
            isStreaming={ai.isStreaming}
            error={ai.error}
            errorCause={ai.errorCause}
            tokenUsage={ai.tokenUsage}
            onStop={ai.stop}
            onRetry={generateWithPrompt}
            placeholder={t('waiting')}
            moduleKey={preparationModuleKey ?? (isMW ? 'inspiration.reverse.multiworld' : 'inspiration.reverse')}
          />
        )}

        {preparationResult && !ai.isStreaming && <section className="space-y-3 rounded border border-border p-4" aria-label={t('preparationResults')}>
          <h3 className="font-semibold">{isInspirationPreparationMode(mode) ? inspirationModeLabelV1(lang, mode) : t('preparationResult')}</h3>
          <p data-i18n-origin="model-original" className="whitespace-pre-wrap text-sm">{preparationResult.summary}</p>
          <h4 className="text-sm font-medium">{t('authorMaterial')}</h4><p className="whitespace-pre-wrap text-sm" data-i18n-origin="model-original">{preparationResult.authorMaterial}</p>
          {preparationResult.proposals.map((proposal, index) => <div key={index}><h4 className="text-sm font-medium" data-i18n-origin="model-original">{proposal.title}</h4><p className="whitespace-pre-wrap text-sm" data-i18n-origin="model-original">{proposal.content}</p>{(mode === 'compare' || mode === 'position-open') && <button type="button" disabled={pendingCandidate != null || inspirationWorkspace.loading} onClick={() => selectDirectionChoice({ kind: mode as 'compare' | 'position-open', index: index + 1, title: proposal.title })} className="mt-2 text-xs text-accent disabled:opacity-40">{mode === 'position-open' ? t('usePosition') : t('useDirection')}</button>}</div>)}
          {preparationResult.openQuestions.length > 0 && <div><h4 className="text-sm font-medium">{t('openQuestions')}</h4>{preparationResult.openQuestions.map((question, index) => <p key={index} data-i18n-origin="model-original" className="text-sm">{question}</p>)}</div>}
        </section>}

        {/* ── 多世界反推结果预览 ─────────────────────── */}
        {isMW && mwResult && !ai.isStreaming && (
          <InspirationMultiWorldResult
            result={mwResult}
            adopted={mwAdopted}
            adopting={adopting}
            adoptionLocked={pendingDiff !== null}
            onAdopt={() => { void performAdoption(handleAdoptMultiWorld) }}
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
            onAdoptWorldview={() => { void performAdoption(() => adoptSingleWorld(['worldview'])) }}
            onAdoptStoryCore={() => { void performAdoption(() => adoptSingleWorld(['storyCore'])) }}
            onAdoptCharacters={() => { void performAdoption(() => adoptSingleWorld(['characters'])) }}
            onAdoptAll={() => { void performAdoption(() => adoptSingleWorld(['worldview', 'storyCore', 'characters'])) }}
          />
        )}
      </div>
    </div>
  )
}
