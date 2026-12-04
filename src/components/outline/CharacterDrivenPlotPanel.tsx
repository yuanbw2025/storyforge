import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
/**
 * Phase 26.3 — 角色驱动剧情面板
 *
 * 用户为选中的角色设定初始/目标状态 → AI 生成中间情节大纲 → 可批量导入到大纲
 */

import { useState, useEffect, useMemo, useRef, useContext } from 'react'
import {
  Sparkles, Trash2, Check, ChevronDown, ChevronRight,
  Users, BookOpen, Loader2, ArrowRight, Copy, Plus, Pencil, Power,
} from 'lucide-react'
import { useCharacterStore } from '../../stores/character'
import { useOutlineStore } from '../../stores/outline'
import { useCharacterDrivenPlanStore } from '../../stores/character-driven-plan'
import AutoResizeTextarea from '../shared/AutoResizeTextarea'
import { useDialog } from '../shared/Dialog'
import type { Project, WorkspaceScope, CharacterDrivenPlan, Character } from '../../lib/types'
import {
  parseCharacterDrivenPlotVolumes,
  type CharacterDrivenPlanArc,
  type CharacterDrivenPlotVolume,
} from '../../lib/types'
import { adoptCharacterDrivenVolumes } from '../../lib/story-planning/character-driven-adoption'
import CharacterRevisionPanel from './CharacterRevisionPanel'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import HarnessEvidencePanel from '../agent/HarnessEvidencePanel'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import { AuthorRecordSaveScopeV1 } from '../shared/AuthorRecordSaveScope'
import ScopedWorldAuthoringBoundary from '../world-group/ScopedWorldAuthoringBoundary'
import { LocalSaveStatus } from '../shared/InlineEdit'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useCharacterDrivenInputDraft } from './useCharacterDrivenInputDraft'
import { useTranslation } from '../../i18n'
import { formatNumber } from '../../i18n/format'
import { characterAxesSummary } from '../../i18n/character-ui'
import { outlineRulesUiTranslator, outlineRulesUiText, outlineRulesUiFailureText, outlineRulesPlanStatus, type OutlineRulesUiFailure } from '../../i18n/outline-rules-ui'
import MasterFailure from '../agent/MasterFailure'
import { outlineRulesGenerationTranslator } from '../../i18n/outline-rules-generation'

type CharacterArcInput = CharacterDrivenPlanArc
type PlotVolume = CharacterDrivenPlotVolume

interface Props {
  project: Project
  worldGroupId: number | null
}

export function applyCharacterArcAutoFill(
  arc: CharacterArcInput,
  character: { background?: string; arc?: string },
): CharacterArcInput {
  return {
    ...arc,
    initialState: arc.initialState || character.background || '',
    targetState: arc.targetState || character.arc || '',
  }
}

export default function CharacterDrivenPlotPanel({ project, worldGroupId }: Props) {
  const admitted = useContext(AuthorRecordSaveScopeV1) !== null
  return <ScopedWorldAuthoringBoundary project={project} activeGroupId={worldGroupId}>
    {view => <AuthorRecordSaveScopeV1.Provider value={admitted ? { projectId: view.project.id!, worldId: view.project.activeWorldId!, workId: view.project.activeWorkId! } : null}>
      <ScopedCharacterDrivenPlotPanel project={view.project} worldGroupId={view.activeGroupId} />
    </AuthorRecordSaveScopeV1.Provider>}
  </ScopedWorldAuthoringBoundary>
}
function ScopedCharacterDrivenPlotPanel({ project, worldGroupId }: Props) {
  const { lang } = useTranslation(), t = outlineRulesGenerationTranslator(lang), u = outlineRulesUiTranslator(lang)
  const confirmed = useContext(AuthorRecordSaveScopeV1) !== null
  const { characters: liveCharacters, loadedScope: characterScope, loadAll: loadChars } = useCharacterStore()
  const retainedCharacters = useRef<Character[]>([])
  const ownCharacters = !confirmed || characterScope?.projectId === project.id && characterScope?.worldId === project.activeWorldId
  if (ownCharacters) retainedCharacters.current = liveCharacters
  const characters = ownCharacters ? liveCharacters : retainedCharacters.current
  const { loadAll: loadOutline } = useOutlineStore()
  const {
    plans: livePlans,
    currentPlanId: liveCurrentPlanId,
    activePlanId: liveActivePlanId,
    loadedScope,
    loading: plansLoading,
    loadAll: loadPlans,
    selectPlan,
    createPlan,
    copyAsNewVersion,
    renamePlan,
    markAdopted,
    setActivePlan,
    deletePlan,
  } = useCharacterDrivenPlanStore()
  const retainedPlans = useRef<{ plans: CharacterDrivenPlan[]; currentPlanId: number | null; activePlanId: number | null }>({ plans: [], currentPlanId: null, activePlanId: null })
  const ownPlans = !confirmed || loadedScope?.projectId === project.id && loadedScope?.worldId === project.activeWorldId && loadedScope?.workId === project.activeWorkId
  if (ownPlans) retainedPlans.current = { plans: livePlans, currentPlanId: liveCurrentPlanId, activePlanId: liveActivePlanId }
  const { plans, currentPlanId, activePlanId } = retainedPlans.current
  const workspaceScope = useMemo<WorkspaceScope | undefined>(() => (
    project.id != null && project.activeWorldId != null && project.activeWorkId != null
      ? { projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId }
      : undefined
  ), [project.activeWorkId, project.activeWorldId, project.id])
  const scopeInput = workspaceScope ?? project.id!
  const copilot = useMasterCopilot({ project, worldGroupId })
  const dialog = useDialog()

  const [mode, setMode] = useState<'planning' | 'revision'>('planning')
  const [parsedVolumes, setParsedVolumes] = useState<PlotVolume[] | null>(null)
  const [volumeReadFailure, setVolumeReadFailure] = useState<OutlineRulesUiFailure | null>(null)
  const [selectedVolumes, setSelectedVolumes] = useState<Set<number>>(new Set())
  const [expandedVolumes, setExpandedVolumes] = useState<Set<number>>(new Set())
  const [importing, setImporting] = useState(false)
  const [importDone, setImportDone] = useState(false)
  const [candidateComposing, setCandidateComposing] = useState(false)
  const candidateComposition = useRef(false)

  useEffect(() => { let active = true; void loadChars(scopeInput).catch(cause => { if (active) setOperationFailure({ cause, fallback: 'errorOperation' }) }); return () => { active = false } }, [loadChars, scopeInput])
  useEffect(() => { let active = true; void loadOutline(scopeInput).catch(cause => { if (active) setOperationFailure({ cause, fallback: 'errorOperation' }) }); return () => { active = false } }, [loadOutline, scopeInput])
  useEffect(() => { let active = true; void loadPlans(scopeInput).catch(cause => { if (active) setOperationFailure({ cause, fallback: 'errorOperation' }) }); return () => { active = false } }, [loadPlans, scopeInput])

  const currentPlan = useMemo(
    () => plans.find(plan => plan.id === currentPlanId) ?? null,
    [plans, currentPlanId],
  )
  const inputDraft = useCharacterDrivenInputDraft(currentPlan, workspaceScope, confirmed)
  const { arcs, userHint, setArcs, setUserHint } = inputDraft
  const [operationFailure, setOperationFailure] = useState<OutlineRulesUiFailure | null>(null)
  const runAfterInputs = (action: () => void | Promise<unknown>) => {
    void flushPendingEditsV1().then(action).then(() => setOperationFailure(null)).catch(cause => setOperationFailure({ cause, fallback: 'errorOperation' }))
  }
  const selectedPlanId = currentPlan?.id ?? null
  const selectedPlanGeneratedVolumes = currentPlan?.generatedVolumes ?? null
  const selectedPlanStatus = currentPlan?.status ?? null
  useEffect(() => {
    setVolumeReadFailure(null)
    if (selectedPlanGeneratedVolumes == null) {
      setParsedVolumes(null)
      return
    }
    try {
      const nextVolumes = parseCharacterDrivenPlotVolumes(selectedPlanGeneratedVolumes)
      setParsedVolumes(nextVolumes.length ? nextVolumes : null)
      setSelectedVolumes(new Set(nextVolumes.map((_, index) => index)))
      setExpandedVolumes(new Set(nextVolumes.map((_, index) => index)))
      setImportDone(selectedPlanStatus === 'adopted')
    } catch (cause) {
      setParsedVolumes(null)
      setSelectedVolumes(new Set())
      setExpandedVolumes(new Set())
      setImportDone(false)
      setVolumeReadFailure({ cause, fallback: 'errorRead' })
    }
  }, [selectedPlanGeneratedVolumes, selectedPlanId, selectedPlanStatus])

  const persistInputs = () => { void inputDraft.flush().catch(() => undefined) }

  // 可选角色列表（排除已添加的）
  const availableChars = useMemo(() => {
    const addedIds = new Set(arcs.map(a => a.characterId))
    return characters.filter(c =>
      c.id != null && !addedIds.has(c.id) &&
      (c.roleWeight === 'main' || c.roleWeight === 'secondary'),
    )
  }, [characters, arcs])

  // 添加角色弧光
  const handleAddArc = (charId: number) => {
    const ch = characters.find(c => c.id === charId)
    if (!ch) return
    const next = [...arcs, {
      characterId: charId,
      name: ch.name,
      role: characterAxesSummary(lang, ch),
      initialState: '',
      targetState: '',
    }]
    setArcs(next)
    persistInputs()
  }

  // 从角色已有信息预填
  const handleAutoFill = (index: number) => {
    const arc = arcs[index]
    const ch = characters.find(c => c.id === arc.characterId)
    if (!ch) return
    const updates = applyCharacterArcAutoFill(arc, ch)
    const next = arcs.map((a, i) => i === index ? updates : a)
    setArcs(next)
    persistInputs()
  }

  // 删除弧光
  const handleRemoveArc = (index: number) => {
    const next = arcs.filter((_, i) => i !== index)
    setArcs(next)
    persistInputs()
  }

  // 更新弧光字段
  const handleUpdateArc = (index: number, field: 'initialState' | 'targetState', value: string) => {
    const next = arcs.map((a, i) => i === index ? { ...a, [field]: value } : a)
    setArcs(next)
  }

  // 开始生成
  const handleGenerate = async () => {
    if (!currentPlan?.id || arcs.length === 0 || arcs.some(a => !a.initialState.trim() || !a.targetState.trim())) return
    const locale = lang, instruction = t('defaultDriven'), planId = currentPlan.id
    await inputDraft.flush(false, true)
    await copilot.submitTargetedRequest(
      instruction,
      {
        agentId: 'outline',
        skillId: 'outline.character-driven',
        instruction,
        characterDrivenPlanId: planId,
      },
      locale,
    )
  }

  // 采纳 → 写入大纲
  const handleAcceptToOutline = async () => {
    if (!parsedVolumes || selectedVolumes.size === 0) return
    const locale = lang
    setImporting(true)
    try {
      const selected = Array.from(selectedVolumes)
        .sort((a, b) => a - b)
        .flatMap(index => parsedVolumes[index] ? [parsedVolumes[index]] : [])
      await adoptCharacterDrivenVolumes({ projectId: project.id!, scope: workspaceScope, volumes: selected, locale })
      if (currentPlan?.id != null) await markAdopted(currentPlan.id)
      await loadOutline(scopeInput)
      setImportDone(true)
    } finally {
      setImporting(false)
    }
  }

  // 切换卷展开
  const toggleExpand = (idx: number) => {
    setExpandedVolumes(prev => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  // 切换卷选中
  const toggleSelect = (idx: number) => {
    setSelectedVolumes(prev => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  const canGenerate = inputDraft.sourceReady && currentPlan != null
    && arcs.length > 0
    && arcs.every(a => a.initialState.trim() && a.targetState.trim())
    && !copilot.loading
    && !copilot.busy
    && copilot.pendingCandidates.length === 0
    && (project.enableMultiWorld !== true || worldGroupId != null)

  const pendingCharacterDrivenCandidates = copilot.pendingCandidates.filter(candidate => (
    candidate.payload.skillId === 'outline.character-driven'
    && candidate.payload.characterDrivenPlanId === currentPlan?.id
  ))
  const hasOtherPendingCandidates = copilot.pendingCandidates.some(candidate => (
    candidate.payload.skillId !== 'outline.character-driven'
    || candidate.payload.characterDrivenPlanId !== currentPlan?.id
  ))
  const planSelectionDisabled = copilot.busy
  const planMutationDisabled = copilot.busy || copilot.pendingCandidates.length > 0

  const handleConfirmCandidate = async (
    candidate: typeof pendingCharacterDrivenCandidates[number],
  ) => {
    await copilot.adoptCandidate(candidate)
    await loadPlans(scopeInput)
  }

  const handleCreatePlan = async () => {
    await createPlan(project.id!, u('defaultPlan', { number: String(plans.length + 1) }))
  }

  const handleCopyPlan = async () => {
    if (!currentPlan?.id) return
    await copyAsNewVersion(currentPlan.id)
  }

  const handleRenamePlan = async () => {
    if (!currentPlan?.id) return
    const name = await dialog.prompt({
      title: outlineRulesUiText('renameTitle'),
      defaultValue: currentPlan.name,
      placeholder: outlineRulesUiText('planName'),
    })
    if (name?.trim()) await renamePlan(currentPlan.id, name)
  }

  const handleDeletePlan = async () => {
    if (!currentPlan?.id || !await dialog.confirm({
      title: outlineRulesUiText('deleteTitle', { name: currentPlan.name }),
      message: outlineRulesUiText('deleteHelp'),
      confirmText: outlineRulesUiText('delete'),
      tone: 'danger',
    })) return
    await deletePlan(currentPlan.id)
  }

  if (mode === 'revision') {
    return (
      <CharacterRevisionPanel
        project={project}
        plan={currentPlan}
        copilot={copilot}
        onSwitchToPlanning={() => setMode('planning')}
      />
    )
  }

  if (!currentPlan) {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-border bg-bg-surface">
          <Users className="w-5 h-5 text-accent" />
          <h2 className="text-lg font-semibold text-text-primary">{u('title')}</h2>
          <span className="text-xs text-text-muted ml-2">{u('workspace')}</span>
          <div className="ml-auto flex rounded-lg border border-border bg-bg-base p-0.5">
            <button className="px-3 py-1.5 text-xs bg-accent text-white rounded">{u('planning')}</button>
            <button onClick={() => runAfterInputs(() => setMode('revision'))} className="px-3 py-1.5 text-xs text-text-muted rounded">
              {u('revision')}</button>
          </div>
        </div>
        <div className="flex-1 grid place-items-center p-6">
          {operationFailure && <MasterFailure cause={operationFailure.cause} message={outlineRulesUiFailureText(lang, operationFailure.cause, operationFailure.fallback)} />}
          <div className="max-w-md text-center border border-dashed border-border rounded-xl p-8">
            <BookOpen className="w-10 h-10 mx-auto mb-3 text-accent opacity-70" />
            <h3 className="text-base font-medium text-text-primary">{u('firstPlan')}</h3>
            <p className="text-xs text-text-muted mt-2 mb-4">
              {u('firstPlanHelp')}</p>
            <button
              onClick={() => runAfterInputs(handleCreatePlan)}
              disabled={plansLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent text-white rounded-lg text-sm disabled:opacity-40"
            >
              {plansLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {u('newPlan')}</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden" onCompositionStartCapture={inputDraft.compositionStart} onCompositionEndCapture={inputDraft.compositionEnd}>
      {/* 顶部标题 */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-border bg-bg-surface">
        <Users className="w-5 h-5 text-accent" />
        <h2 className="text-lg font-semibold text-text-primary">{u('title')}</h2>
        <span className="text-xs text-text-muted ml-2">{u('workspace')}</span>
        <div className="ml-auto flex rounded-lg border border-border bg-bg-base p-0.5">
          <button className="px-3 py-1.5 text-xs bg-accent text-white rounded">{u('planning')}</button>
          <button onClick={() => runAfterInputs(() => setMode('revision'))} className="px-3 py-1.5 text-xs text-text-muted rounded">
            {u('revision')}</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-border bg-bg-base">
        <select
          value={currentPlan.id}
          disabled={planSelectionDisabled}
          onChange={event => { const id = Number(event.target.value); runAfterInputs(() => selectPlan(id)) }}
          className="min-w-0 w-full sm:w-auto max-w-full sm:flex-1 sm:min-w-48 text-xs bg-bg-surface border border-border rounded px-2 py-1.5 text-text-primary"
          aria-label={u('currentPlan')}
        >
          {plans.map(plan => (
            <option key={plan.id} value={plan.id}><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (plan.name), p1: (plan.version), p2: (outlineRulesPlanStatus(lang, plan.status))}} /></option>
          ))}
        </select>
        <button onClick={() => runAfterInputs(handleCreatePlan)} disabled={planMutationDisabled} className="inline-flex items-center gap-1 text-xs text-accent disabled:opacity-40">
          <Plus className="w-3.5 h-3.5" />{u('new')}</button>
        <button onClick={() => runAfterInputs(handleCopyPlan)} disabled={planMutationDisabled} className="inline-flex items-center gap-1 text-xs text-accent disabled:opacity-40">
          <Copy className="w-3.5 h-3.5" />{u('copyVersion')}</button>
        <button onClick={() => runAfterInputs(handleRenamePlan)} disabled={planMutationDisabled} className="inline-flex items-center gap-1 text-xs text-text-muted disabled:opacity-40">
          <Pencil className="w-3.5 h-3.5" />{u('rename')}</button>
        <button onClick={() => runAfterInputs(handleDeletePlan)} disabled={planMutationDisabled} className="inline-flex items-center gap-1 text-xs text-red-500 disabled:opacity-40">
          <Trash2 className="w-3.5 h-3.5" />{u('delete')}</button>
        <button
          onClick={() => runAfterInputs(() => setActivePlan(project.id!, activePlanId === currentPlan.id ? null : currentPlan.id!))}
          className={`ml-auto inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${
            activePlanId === currentPlan.id
              ? 'bg-green-500/15 text-green-600'
              : 'bg-bg-surface text-text-muted border border-border'
          }`}
          title={u('referenceHelp')}
        >
          <Power className="w-3.5 h-3.5" />
          {activePlanId === currentPlan.id ? u('referenceActive') : u('setReference')}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {volumeReadFailure && <>
          <MasterFailure cause={volumeReadFailure.cause} message={outlineRulesUiFailureText(lang, volumeReadFailure.cause, volumeReadFailure.fallback)} />
          <textarea aria-label={u('drivenCandidate')} readOnly value={selectedPlanGeneratedVolumes ?? ''} className="w-full min-h-24 font-mono text-xs" />
        </>}
        {(operationFailure || inputDraft.readError) && <MasterFailure className="text-xs text-error" cause={operationFailure?.cause ?? inputDraft.readErrorCause ?? inputDraft.readError} message={outlineRulesUiFailureText(lang, operationFailure?.cause ?? inputDraft.readErrorCause, operationFailure?.fallback ?? 'errorRead')} />}
        {inputDraft.readError && <textarea aria-label={u('rawPlan')} readOnly value={currentPlan.arcs} className="w-full min-h-24 font-mono text-xs" />}
        <fieldset disabled={!inputDraft.sourceReady} className="min-w-0 border-0 p-0 space-y-6" aria-label={u('planInputs')}>
        {/* ── 角色弧光设定区 ─────────────────────────── */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-medium text-text-primary">{u('arcs')}</h3>
            {availableChars.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  className="text-xs bg-bg-base border border-border rounded px-2 py-1 text-text-primary"
                  value=""
                  onChange={e => {
                    const id = Number(e.target.value)
                    if (id) handleAddArc(id)
                  }}
                >
                  <option value="">{u('addCharacter')}</option>
                  {availableChars.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({characterAxesSummary(lang, c)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {arcs.length === 0 ? (
            <div className="text-center py-8 text-text-muted text-sm border border-dashed border-border rounded-lg">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p>{u('addCharacterHelp')}</p>
              <p className="text-xs mt-1">{u('arcHelp')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {arcs.map((arc, i) => (
                <div key={`${arc.characterId ?? 'snapshot'}-${i}`} className="bg-bg-surface border border-border rounded-lg p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="min-w-0 flex flex-wrap items-center gap-2">
                      {(() => {
                        const current = arc.characterId == null
                          ? null
                          : characters.find(character => character.id === arc.characterId)
                        return (
                          <>
                            <span className="text-sm font-medium text-text-primary">{current?.name ?? arc.name}</span>
                            {current && current.name !== arc.name && (
                              <span className="text-[11px] text-text-muted">{u('snapshotPrefix')}{arc.name}</span>
                            )}
                            {!current && (
                              <span className="text-[11px] text-amber-600">{u('deletedCharacter')}</span>
                            )}
                          </>
                        )
                      })()}
                      <span className="text-xs px-1.5 py-0.5 bg-bg-hover rounded text-text-muted">{arc.role}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleAutoFill(i)}
                        className="text-xs text-accent hover:underline"
                        title={u('autoFillTitle')}
                      >
                        {u('autoFill')}</button>
                      <button
                        onClick={() => handleRemoveArc(i)}
                        aria-label={u('removeArc')}
                        className="p-1 text-text-muted hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-text-muted mb-1">
                        {u('startState')}</label>
                      <AutoResizeTextarea
                        value={arc.initialState}
                        onChange={e => handleUpdateArc(i, 'initialState', e.target.value)}
                        onBlur={persistInputs}
                        placeholder={u('startPlaceholder')}
                        className="w-full text-sm bg-bg-base border border-border rounded px-3 py-2 text-text-primary placeholder:text-text-muted resize-none"
                        minRows={2}
                      />
                      {confirmed && <LocalSaveStatus status={inputDraft.status} failure={inputDraft.error ? { cause: inputDraft.errorCause ?? inputDraft.error } : null} retryLabel={u('retryInputs')} retry={() => { void inputDraft.flush(true).catch(() => undefined) }} />}
                    </div>
                    <div>
                      <label className="block text-xs text-text-muted mb-1">
                        {u('targetState')}</label>
                      <AutoResizeTextarea
                        value={arc.targetState}
                        onChange={e => handleUpdateArc(i, 'targetState', e.target.value)}
                        onBlur={persistInputs}
                        placeholder={u('targetPlaceholder')}
                        className="w-full text-sm bg-bg-base border border-border rounded px-3 py-2 text-text-primary placeholder:text-text-muted resize-none"
                        minRows={2}
                      />
                      {confirmed && <LocalSaveStatus status={inputDraft.status} failure={inputDraft.error ? { cause: inputDraft.errorCause ?? inputDraft.error } : null} retryLabel={u('retryInputs')} retry={() => { void inputDraft.flush(true).catch(() => undefined) }} />}
                    </div>
                  </div>

                  {/* 弧光方向指示 */}
                  {arc.initialState && arc.targetState && (
                    <div className="mt-2 flex items-center gap-2 text-xs text-text-muted">
                      <span className="truncate max-w-[40%]">{arc.initialState.slice(0, 30)}...</span>
                      <ArrowRight className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                      <span className="truncate max-w-[40%]">{arc.targetState.slice(0, 30)}...</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── 额外提示 ─────────────────────────────── */}
        {arcs.length > 0 && (
          <section>
            <label className="block text-xs text-text-muted mb-1">{u('extraOptional')}</label>
            <AutoResizeTextarea
              value={userHint}
              onChange={e => {
                const next = e.target.value
                setUserHint(next)
              }}
              onBlur={persistInputs}
              placeholder={u('extraPlaceholder')}
              className="w-full text-sm bg-bg-base border border-border rounded px-3 py-2 text-text-primary placeholder:text-text-muted resize-none"
              minRows={2}
            />
            {confirmed && <LocalSaveStatus status={inputDraft.status} failure={inputDraft.error ? { cause: inputDraft.errorCause ?? inputDraft.error } : null} retryLabel={u('retryInputs')} retry={() => { void inputDraft.flush(true).catch(() => undefined) }} />}
          </section>
        )}

        </fieldset>
        {/* ── 生成按钮 ──────────────────────────────── */}
        {arcs.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => runAfterInputs(handleGenerate)}
              disabled={!canGenerate}
              className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {copilot.busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {copilot.busy ? u('generating') : u('generatePlot')}
            </button>
            {copilot.busy && (
              <button
                onClick={copilot.stop}
                className="text-xs text-text-muted hover:text-red-500 transition-colors"
              >
                {u('stop')}</button>
            )}
            {copilot.recoveryAvailable && !copilot.busy && (
              <button
                onClick={() => { void copilot.resume() }}
                className="text-xs text-accent hover:underline"
              >
                {u('resume')}</button>
            )}
          </div>
        )}

        {copilot.error && (
          <MasterFailure className="rounded border border-error/30 bg-error/5 px-3 py-2 text-xs text-error" cause={copilot.errorCause ?? copilot.error} message={outlineRulesUiFailureText(lang, copilot.errorCause ?? copilot.error)} />
        )}

        {hasOtherPendingCandidates && (
          <p className="rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
            {u('otherDriven')}</p>
        )}

        {pendingCharacterDrivenCandidates.map(candidate => (
          <section
            key={candidate.event.id}
            onCompositionStartCapture={() => { candidateComposition.current = true; setCandidateComposing(true) }}
            onCompositionEndCapture={() => { candidateComposition.current = false; setCandidateComposing(false) }}
            className="border border-accent/30 bg-bg-surface p-4 rounded-lg"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-text-primary">{u('candidateTitle', { label: t('labelDriven') })}</h3>
              <span className="text-[11px] text-text-muted">
                {candidate.payload.contextEvidence
                  ? u('candidateTokens', { count: candidate.payload.contextEvidence.estimatedInputTokens })
                  : u('candidateSources', { count: candidate.payload.contextSources.length })}
              </span>
            </div>
            <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope}
              draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy}
              onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
            <AutoResizeTextarea
              aria-label={u('drivenCandidate')}
              value={candidate.event.content}
              disabled={copilot.busy}
              onChange={event => {
                void copilot.updateCandidate(candidate.event.id!, event.target.value)
              }}
              className="min-h-72 w-full resize-y bg-bg-base border border-border px-3 py-2 font-mono text-xs leading-5 text-text-primary rounded"
              minRows={14}
            />
            </CandidateSaveFeedback>
            <HarnessEvidencePanel
              contextEvidence={candidate.payload.contextEvidence}
              lifecycle={candidate.lifecycle}
              promptExecutionEvidence={candidate.payload.promptExecutionEvidence}
            />
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={copilot.busy || candidateComposing}
                onClick={() => { if (!candidateComposition.current) void copilot.rejectCandidate(candidate) }}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary rounded disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {u('reject')}</button>
              <button
                type="button"
                disabled={copilot.busy || candidateComposing}
                onClick={() => { if (!candidateComposition.current) void handleConfirmCandidate(candidate) }}
                className="flex items-center gap-1 bg-accent px-3 py-1.5 text-xs text-white hover:opacity-90 rounded disabled:opacity-50"
              >
                {copilot.busy
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <Check className="h-3.5 w-3.5" />}
                {u('saveToPlan')}</button>
            </div>
          </section>
        ))}

        {/* ── 解析结果预览 ─────────────────────────── */}
        {parsedVolumes && parsedVolumes.length > 0 && (
          <section className="border border-border rounded-lg overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-bg-surface border-b border-border">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-accent" />
                <span className="text-sm font-medium text-text-primary">
                  {u('resultCount', { volumes: u('resultVolumes', { count: parsedVolumes.length }), chapters: u('resultChapters', { count: parsedVolumes.reduce((s, v) => s + v.chapters.length, 0) }) })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedVolumes(
                    selectedVolumes.size === parsedVolumes.length
                      ? new Set()
                      : new Set(parsedVolumes.map((_, i) => i)),
                  )}
                  className="text-xs text-accent hover:underline"
                >
                  {selectedVolumes.size === parsedVolumes.length ? u('deselectAll') : u('selectAll')}
                </button>
              </div>
            </div>

            <div className="divide-y divide-border max-h-[400px] overflow-y-auto">
              {parsedVolumes.map((vol, vi) => (
                <div key={vi}>
                  {/* 卷标题行 */}
                  <div
                    className="flex items-center gap-2 px-4 py-2 cursor-pointer hover:bg-bg-hover transition-colors"
                    onClick={() => toggleExpand(vi)}
                  >
                    <input
                      type="checkbox"
                      aria-label={u('volumeSelection', { title: vol.volumeTitle })}
                      checked={selectedVolumes.has(vi)}
                      onChange={() => toggleSelect(vi)}
                      onClick={e => e.stopPropagation()}
                      className="accent-accent"
                    />
                    {expandedVolumes.has(vi) ? (
                      <ChevronDown className="w-3.5 h-3.5 text-text-muted" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
                    )}
                    <span className="text-sm font-medium text-text-primary">{vol.volumeTitle}</span>
                    <span className="text-xs text-text-muted">{u('chapterCount', { count: vol.chapters.length })}</span>
                  </div>

                  {/* 卷摘要 + 角色弧光 */}
                  {expandedVolumes.has(vi) && (
                    <div className="px-4 pb-2">
                      {vol.volumeSummary && (
                        <p className="text-xs text-text-muted mb-1 pl-8">{vol.volumeSummary}</p>
                      )}
                      {vol.characterArcs && (
                        <p className="text-xs text-text-muted mb-2 pl-8 italic">{u('arcsPrefix')}{vol.characterArcs}</p>
                      )}
                      {/* 章节列表 */}
                      <div className="pl-8 space-y-1">
                        {vol.chapters.map((ch, ci) => (
                          <div key={ci} className="flex items-start gap-2 text-xs">
                            <span className="text-text-muted w-6 text-right flex-shrink-0">{formatNumber(lang, ci + 1)}.</span>
                            <div className="flex-1 min-w-0">
                              <span className="text-text-primary font-medium">{ch.title}</span>
                              {ch.summary && (
                                <span className="text-text-muted ml-1">— {ch.summary}</span>
                              )}
                              {ch.keyCharacters.length > 0 && (
                                <span className="text-accent ml-1">
                                  [{ch.keyCharacters.join(', ')}]
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* 导入按钮 */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-bg-surface border-t border-border">
              {importDone ? (
                <div className="flex items-center gap-1.5 text-green-600 text-sm">
                  <Check className="w-4 h-4" />
                  {u('imported')}</div>
              ) : (
                <button
                  onClick={() => runAfterInputs(handleAcceptToOutline)}
                  disabled={selectedVolumes.size === 0 || importing}
                  className="flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {importing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  {u('importSelected', { count: selectedVolumes.size })}
                </button>
              )}
              <span className="text-xs text-text-muted">
                {u('importHelp')}</span>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
