import PromptRunPanel from '../shared/PromptRunPanel'
import { getLang, useTranslation } from '../../i18n'
import { inspirationUITranslator, inspirationUIPartsV1 } from '../../i18n/inspiration-ui'
import { inspirationModeLabelV1 } from '../../i18n/inspiration-presentation'
import { formatInspirationExportV1 } from '../../i18n/inspiration-export'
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
import { useWorldGroupStore } from '../../stores/world-group'
import { adopt } from '../../lib/registry/adopt'
import { CHARACTER_DIMENSIONS } from '../../lib/character/character-dimensions'
import AIStreamOutput from '../shared/AIStreamOutput'
import AutoResizeTextarea from '../shared/AutoResizeTextarea'
import type { Project } from '../../lib/types'
import InspirationMultiWorldResult from './InspirationMultiWorldResult'
import InspirationSingleResult from './InspirationSingleResult'
import InspirationFusionReview from './InspirationFusionReview'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import type { InspirationSourceKind } from '../../lib/types/inspiration-workspace'
import { useIncrementalInspiration } from '../../hooks/useIncrementalInspiration'
import { useInspirationPromptConfig } from '../../hooks/useInspirationPromptConfig'
import { MAX_INSPIRATION_FRAGMENT_CHARS, MAX_INSPIRATION_FRAGMENTS } from '../../lib/inspiration/workspace'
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
  const wgStore = useWorldGroupStore()
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['worldview', 'storyCore', 'characters']))
  const [adoptedSections, setAdoptedSections] = useState<Set<string>>(new Set())
  const [adopting, setAdopting] = useState(false)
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
    directionChoice, selectDirectionChoice, clearDirectionChoice,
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

  // ── 多世界：一键采纳（创建世界组 + 各世界世界观 + 故事核心 + 角色归属）──
  const handleAdoptMultiWorld = async () => {
    if (!mwResult || mwAdopted) return
    setAdopting(true)
    try {
      // 确保多世界已开启 + 主世界组存在
      const enabled = await wgStore.enableMultiWorld(project.id!)
      if (!enabled) return

      // 1. 故事核心（项目级）
      const sc = mwResult.storyCore
      await adopt({
        projectId: project.id!,
        target: 'storyCores',
        mode: 'replace',
        data: {
          theme: sc.theme || undefined,
          centralConflict: sc.centralConflict || undefined,
          plotPattern: sc.plotPattern || undefined,
          mainPlot: sc.mainPlot || undefined,
          logline: sc.logline || undefined,
        },
      })

      // 2. 逐个世界：创建世界组 + 写入该世界的世界观（字段严格对齐 Worldview）
      const nameToGroupId = new Map<string, number>()
      // 复用现有主世界组给输出中的 primary 世界（读取最新 Store 状态）。
      const primaryGroupId = useWorldGroupStore.getState().groups.find(g => g.type === 'primary')?.id ?? null
      let primaryClaimed = false
      for (let i = 0; i < mwResult.worlds.length; i++) {
        const w = mwResult.worlds[i]
        let groupId: number
        if (w.type === 'primary' && primaryGroupId != null && !primaryClaimed) {
          groupId = primaryGroupId
          primaryClaimed = true
          await wgStore.updateGroup(groupId, {
            name: w.name, description: w.worldOrigin?.slice(0, 100) || '',
          })
        } else {
          groupId = await wgStore.createGroup({
            projectId: project.id!,
            name: w.name,
            description: w.worldOrigin?.slice(0, 100) || '',
            type: w.type,
            icon: '🌐',
            order: i,
            entryCondition: w.entryCondition || undefined,
            powerRestriction: w.powerRestriction || undefined,
          })
        }
        nameToGroupId.set(w.name, groupId)
        await adopt({
          projectId: project.id!,
          worldGroupId: groupId,
          target: 'worldviews',
          mode: 'replace',
          data: {
            worldOrigin: w.worldOrigin || '',
            powerHierarchy: w.powerHierarchy || '',
            continentLayout: w.continentLayout || '',
            climateByRegion: w.climateByRegion || '',
            races: w.races || '',
            factionLayout: w.factionLayout || '',
          },
        })
        if (w.historyOverview) {
          await adopt({
            projectId: project.id!,
            worldGroupId: groupId,
            target: 'histories',
            mode: 'replace',
            data: { overview: w.historyOverview },
          })
        }
      }

      // 3. 角色：按 homeWorld 归属，跨世界角色标记
      for (const c of mwResult.characters) {
        if (!c.name) continue
        const homeGroupId = c.isCrossWorld ? null : (nameToGroupId.get(c.homeWorld) ?? null)
        await adopt({
          projectId: project.id!,
          worldGroupId: homeGroupId,
          target: 'characters',
          mode: 'add',
          data: {
            name: c.name,
            roleWeight: c.roleWeight,
            moralAxis: c.moralAxis,
            orderAxis: c.orderAxis,
            isCrossWorld: c.isCrossWorld,
            // 维度字段从 CHARACTER_DIMENSIONS 单源派生：解析对象带什么就写什么，
            // 不硬编码字段表(空值由 adopt 跳过；缺的维度用户可后续 C1 补全)。
            ...Object.fromEntries(
              CHARACTER_DIMENSIONS
                .map(d => [d.key, (c as unknown as Record<string, unknown>)[d.key]])
                .filter(([, v]) => typeof v === 'string' && v),
            ),
          },
        })
      }

      // 刷新世界组 store
      await wgStore.loadAll(project.id!)
      setMwAdopted(true)
    } finally {
      setAdopting(false)
    }
  }

  // 导出反推结果为 Markdown 文件
  const handleExportResult = () => {
    const exported = formatInspirationExportV1({ locale: getLang(), workTitle: activeWork?.title, mode, inspiration, result, mwResult, preparationResult })
    const url = URL.createObjectURL(new Blob([exported.markdown], { type: 'text/markdown' }))
    const a = document.createElement('a'); a.href = url; a.download = exported.filename; a.click(); URL.revokeObjectURL(url)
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

  // ── 采纳世界基础与独立历史 ─────────────────────
  const handleAdoptWorldview = async () => {
    if (!result || adoptedSections.has('worldview')) return
    setAdopting(true)
    const wv = result.worldview
    await adopt({
      projectId: project.id!,
      target: 'worldviews',
      mode: 'replace',
      data: {
        worldOrigin: wv.worldOrigin || undefined,
        powerHierarchy: wv.powerHierarchy || undefined,
        continentLayout: wv.continentLayout || undefined,
        climateByRegion: wv.climateByRegion || undefined,
        races: wv.races || undefined,
        factionLayout: wv.factionLayout || undefined,
      },
    })
    if (result.history.overview) {
      await adopt({
        projectId: project.id!,
        target: 'histories',
        mode: 'replace',
        data: { overview: result.history.overview },
      })
    }
    setAdoptedSections(prev => new Set(prev).add('worldview'))
    setAdopting(false)
  }

  // ── 采纳故事核心 ─────────────────────────────────
  const handleAdoptStoryCore = async () => {
    if (!result || adoptedSections.has('storyCore')) return
    setAdopting(true)
    const sc = result.storyCore
    await adopt({
      projectId: project.id!,
      target: 'storyCores',
      mode: 'replace',
      data: {
        theme: sc.theme || undefined,
        centralConflict: sc.centralConflict || undefined,
        plotPattern: sc.plotPattern || undefined,
        mainPlot: sc.mainPlot || undefined,
        logline: sc.logline || undefined,
      },
    })
    setAdoptedSections(prev => new Set(prev).add('storyCore'))
    setAdopting(false)
  }

  // ── 采纳角色 ─────────────────────────────────────
  const handleAdoptCharacters = async () => {
    if (!result || adoptedSections.has('characters')) return
    setAdopting(true)
    for (const idx of Array.from(selectedChars).sort()) {
      const c = result.characters[idx]
      if (!c || !c.name) continue
      await adopt({
        projectId: project.id!,
        target: 'characters',
        mode: 'add',
        data: {
          name: c.name,
          roleWeight: c.roleWeight,
          moralAxis: c.moralAxis,
          orderAxis: c.orderAxis,
          // 维度字段从 CHARACTER_DIMENSIONS 单源派生（同上：不硬编码字段表）
          ...Object.fromEntries(
            CHARACTER_DIMENSIONS
              .map(d => [d.key, (c as unknown as Record<string, unknown>)[d.key]])
              .filter(([, v]) => typeof v === 'string' && v),
          ),
        },
      })
    }
    setAdoptedSections(prev => new Set(prev).add('characters'))
    setAdopting(false)
  }

  // ── 一键全部采纳 ─────────────────────────────────
  const handleAdoptAll = async () => {
    if (!result) return
    setAdopting(true)
    if (!adoptedSections.has('worldview')) await handleAdoptWorldview()
    if (!adoptedSections.has('storyCore')) await handleAdoptStoryCore()
    if (!adoptedSections.has('characters')) await handleAdoptCharacters()
    setAdopting(false)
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
              disabled={!inspiration.trim() || inspiration.trim().length > MAX_INSPIRATION_FRAGMENT_CHARS}
              className="flex items-center gap-1 rounded border border-accent/40 px-3 py-1.5 text-xs text-accent hover:bg-accent/10 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />{t('addFragment')}</button>
          </div>
          <p className="mt-2 text-xs text-text-secondary">
            {t('libraryCapacity', { count: inspirationWorkspace.fragments.length, limit: MAX_INSPIRATION_FRAGMENTS })}
          </p>
          {/* CF-5: 超长非阻断提示——不静默截断，明确告知只适合短文本 */}
          {inspiration.trim().length > 1500 && (
            <p className={`mt-1.5 text-xs ${
              inspiration.trim().length > MAX_INSPIRATION_FRAGMENT_CHARS ? 'text-red-400' : 'text-warning'
            }`}>
              {inspiration.trim().length > MAX_INSPIRATION_FRAGMENT_CHARS
                ? t('inputTooLong', { count: inspiration.trim().length, limit: MAX_INSPIRATION_FRAGMENT_CHARS })
                : t('inputLong', { count: inspiration.trim().length })}
            </p>
          )}
        </section>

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
          {directionChoice && <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary"><span>{inspirationUIPartsV1(lang, 'selectedDirection', { index: directionChoice.index, title: directionChoice.title }).map((part, index) => part.kind === 'parameter' && part.name === 'title' ? <span key={index} data-i18n-origin="model-original">{part.text}</span> : part.text)}</span><button onClick={clearDirectionChoice} className="text-accent">{t('clearDirection')}</button></div>}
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
              || inspiration.trim().length > MAX_INSPIRATION_FRAGMENT_CHARS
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
            onAdoptWorldview={() => { void performAdoption(handleAdoptWorldview) }}
            onAdoptStoryCore={() => { void performAdoption(handleAdoptStoryCore) }}
            onAdoptCharacters={() => { void performAdoption(handleAdoptCharacters) }}
            onAdoptAll={() => { void performAdoption(handleAdoptAll) }}
          />
        )}
      </div>
    </div>
  )
}
