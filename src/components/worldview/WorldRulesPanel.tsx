import { estimateTokens } from '../../lib/ai/context-budget'
import { useTranslation } from '../../i18n'
import { worldRulesUiTranslator, worldRulesMessage, WorldRulesGuardErrorV1, worldRulesFailureText, worldRuleTreePresentation, worldRulesDisplayContextTranslator } from '../../i18n/world-rules-ui'
import MasterFailure from '../agent/MasterFailure'
/**
 * Phase 32.4 — 世界规则面板（真实与幻想）
 *
 * 三列布局：L1 大类导航 → L2 子类列表 → 编辑区（双文本框 + 优先级）
 * 底部：规则预览 + Token 估算
 */
import ResizableInputArea, { type AreaControlV1 } from '../shared/ResizableInputArea'
import { inputAreaLayoutV1 } from '../../lib/input-area-layout'
import { useState, useEffect, useCallback, useMemo, useRef, useContext } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useWorldSettingsLayout } from '../longform/WorldSettingsLayout'
import { useWorldRulesStore, matchesWorldRulesLocalSaveV1 } from '../../stores/world-rules'
import { AuthorRecordSaveScopeV1 } from '../shared/AuthorRecordSaveScope'
import { LocalSaveStatus } from '../shared/InlineEdit'
import { CTextarea } from '../shared/CompositionInput'
import { useWorldGroupStore } from '../../stores/world-group'
import {
  WORLD_RULE_TREE,
  isEntryEmpty,
  createEmptyEntry,
} from '../../lib/types/world-rules'
import type {
  WorldRuleNodeDef,
  CustomWorldRuleNode,
  ConflictPriority,
  WorldRuleEntry,
} from '../../lib/types/world-rules'
import {
  buildWorldRulesManifest,
  estimateManifestTokens,
} from '../../lib/ai/world-rules-manifest'
import type { Project } from '../../lib/types'
import type { HistoricalTimelineEvent, HistoricalKeyword } from '../../lib/types/history'
import { readOwnedRows } from '../../lib/workspace/scope'
import { compareHistoricalDatesV1 } from '../../lib/history/year-format'
import { useDialog } from '../shared/Dialog'
import WorldRuleEntryEditor from './WorldRuleEntryEditor'
import WorldRulesNavigation from './WorldRulesNavigation'
import type { WorldRuleNavigationNode } from './WorldRulesNavigation'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

interface Props {
  resizableInputs?: boolean
  project: Project
  initialProfileId?: number | null
}

// ── 辅助 ──────────────────────────────────────────────────────────

/** 获取 L1 节点下所有 L2 子节点（预定义 + 自定义） */
function getL2Nodes(
  l1Id: string,
  predefined: WorldRuleNodeDef | undefined,
  customNodes: CustomWorldRuleNode[],
): { id: string; label: string; icon: string; hints?: string[]; isCustom: boolean }[] {
  const result: WorldRuleNavigationNode[] = []
  // 预定义 L2
  if (predefined?.children) {
    for (const l2 of predefined.children) {
      result.push({ id: l2.id, label: l2.label, icon: l2.icon, hints: l2.hints, isCustom: false })
    }
  }
  // 自定义 L2（parentId = l1Id）
  for (const n of customNodes) {
    if (n.parentId === l1Id) {
      result.push({ id: n.id, label: n.label, icon: n.icon || '🔖', hints: n.hints, isCustom: true })
    }
  }
  return result
}

// ── 主面板 ─────────────────────────────────────────────────────────

export default function WorldRulesPanel({ project, initialProfileId, resizableInputs = false }: Props) {
  const { lang } = useTranslation(), t = worldRulesUiTranslator(lang)
  const displayTree = useMemo(() => worldRuleTreePresentation(lang), [lang])
  const compact = useWorldSettingsLayout()
  const dialog = useDialog()
  const {
    profile, loading, loadProfile, loadedScope,
    updateEntry, deleteEntry,
    updateGlobalNote,
    addCustomNode, deleteCustomNode,
    filledCount, dirty, pendingSaves, saveError, failureCause, _persist, discardDraft, localSaveEvidence,
  } = useWorldRulesStore()
  const {
    groups: worldGroups,
    activeGroupId,
    loadAll: loadWorldGroups,
  } = useWorldGroupStore()

  const [selectedL1, setSelectedL1] = useState<string>(WORLD_RULE_TREE[0].id)
  const [selectedNode, setSelectedNode] = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [worldTab, setWorldTab] = useState<number | null>(null)
  const [actionError, setActionError] = useState<unknown>(null)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [discarded, setDiscarded] = useState(false)
  const authorScope = useContext(AuthorRecordSaveScopeV1)
  const [composing, setComposing] = useState(false)
  const composingRef = useRef(false)
  const actionSequence = useRef(0)
  const activeLoad = useRef<symbol | null>(null)
  const reportError = useCallback((cause: unknown) => {
    actionSequence.current++
    setActionError(cause)
  }, [])
  const runEdit = useCallback(async (operation: () => Promise<unknown>) => {
    const action = ++actionSequence.current
    setActionError(null)
    try {
      if (composingRef.current) throw new WorldRulesGuardErrorV1('errorComposingAction')
      await operation()
      if (action === actionSequence.current) setActionError(null)
    } catch (cause) {
      if (action === actionSequence.current) setActionError(cause)
    }
  }, [])
  useEffect(() => registerPendingDraftFlusherV1(() => {
    if (composingRef.current) throw new WorldRulesGuardErrorV1('errorComposingSwitch')
    const state = useWorldRulesStore.getState()
    if (state.dirty && state.pendingSaves === 0) throw state.failureCause ?? new WorldRulesGuardErrorV1('errorUnsavedDraft', state.saveError)
  }), [])
  useBeforeUnload(dirty || pendingSaves > 0 || composing)
  const loadRules = useCallback(async () => {
    if (project.enableMultiWorld && worldTab == null) return
    const request = Symbol('loadRules')
    activeLoad.current = request
    try {
      await loadProfile(project.id!, project.enableMultiWorld ? worldTab : null)
      if (request === activeLoad.current) setLoadError(null)
    } catch (cause) {
      if (request === activeLoad.current) setLoadError(cause)
      throw cause
    }
  }, [project.id, project.enableMultiWorld, worldTab, loadProfile])

  // 时间线 & 关键词（用于预览）
  const [timelineEvents, setTimelineEvents] = useState<HistoricalTimelineEvent[]>([])
  const [keywords, setKeywords] = useState<HistoricalKeyword[]>([])
  useInitialRecordTarget(initialProfileId, profile?.id === initialProfileId)

  const projectWorldGroups = useMemo(
    () => worldGroups.filter(group => group.projectId === project.id),
    [project.id, worldGroups],
  )

  // 多世界项目先加载世界组，再按当前世界加载规则 profile。
  useEffect(() => {
    if (!project.enableMultiWorld) return
    loadWorldGroups(project.id!)
  }, [project.id, project.enableMultiWorld, loadWorldGroups])

  useEffect(() => {
    if (!project.enableMultiWorld) {
      setWorldTab(null)
      return
    }
    if (worldTab != null) return
    const activeGroupBelongsToProject = projectWorldGroups.some(group => group.id === activeGroupId)
    const nextWorldGroupId = activeGroupBelongsToProject ? activeGroupId : projectWorldGroups[0]?.id ?? null
    if (nextWorldGroupId != null) setWorldTab(nextWorldGroupId)
  }, [activeGroupId, project.enableMultiWorld, projectWorldGroups, worldTab])

  useEffect(() => {
    void loadRules().catch(() => undefined)
    return () => { activeLoad.current = null }
  }, [loadRules])

  useEffect(() => {
    let active = true
    const scope = loadedScope && { ...loadedScope }
    if (!scope) { setTimelineEvents([]); setKeywords([]); return }
    const loadExtras = async () => {
      const [events, kws] = await Promise.all([
        readOwnedRows<HistoricalTimelineEvent>(scope, 'historicalTimelineEvents', { owner: 'world' }),
        readOwnedRows<HistoricalKeyword>(scope, 'historicalKeywords', { owner: 'world' }),
      ])
      if (!active) return
      setTimelineEvents(events.sort(compareHistoricalDatesV1))
      setKeywords(kws)
    }
    void loadExtras().catch(cause => { if (active) { setTimelineEvents([]); setKeywords([]); setLoadError(cause) } })
    return () => { active = false }
  }, [loadedScope])

  const scopedTimelineEvents = useMemo(() => {
    if (!project.enableMultiWorld) return timelineEvents
    return timelineEvents.filter(e => (e.worldGroupId ?? null) === (worldTab ?? null))
  }, [project.enableMultiWorld, timelineEvents, worldTab])

  const scopedKeywords = useMemo(() => {
    if (!project.enableMultiWorld) return keywords
    return keywords.filter(k => (k.worldGroupId ?? null) === (worldTab ?? null))
  }, [project.enableMultiWorld, keywords, worldTab])

  const previewText = useMemo(() => showPreview ? buildWorldRulesManifest(profile, {
    timelineEvents: scopedTimelineEvents, keywords: scopedKeywords, translator: worldRulesDisplayContextTranslator(lang),
  }) : '', [showPreview, profile, scopedTimelineEvents, scopedKeywords, lang])
  const previewTokens = lang === 'zh-CN' ? estimateManifestTokens(previewText) : estimateTokens(previewText)

  // 所有 L1 节点（预定义 + 自定义顶级）
  const l1Nodes = useMemo(() => {
    const nodes: WorldRuleNavigationNode[] = []
    for (const l1 of displayTree) {
      nodes.push({ id: l1.id, label: l1.label, icon: l1.icon, isCustom: false, hints: l1.hints })
    }
    // 自定义 L1（parentId = null）
    if (profile) {
      for (const n of profile.customNodes) {
        if (!n.parentId) {
          nodes.push({ id: n.id, label: n.label, icon: n.icon || '🔖', isCustom: true, hints: n.hints })
        }
      }
    }
    return nodes
  }, [profile, displayTree])

  // 当前 L1 下的 L2 列表
  const l2Nodes = useMemo(() => {
    const predefined = displayTree.find(l1 => l1.id === selectedL1)
    return getL2Nodes(selectedL1, predefined, profile?.customNodes || [])
  }, [selectedL1, profile, displayTree])

  // 当前选中节点的 entry
  const currentEntry = useMemo<WorldRuleEntry>(() => {
    if (!selectedNode || !profile) return createEmptyEntry()
    return profile.entries[selectedNode] || createEmptyEntry()
  }, [selectedNode, profile])

  // 当前选中节点的 hints
  const currentHints = useMemo<string[]>(() => {
    if (!selectedNode) return []
    // L1 级别
    const l1 = displayTree.find(n => n.id === selectedNode)
    if (l1?.hints) return l1.hints
    // L2 预定义
    for (const l1Node of displayTree) {
      const l2 = l1Node.children?.find(n => n.id === selectedNode)
      if (l2?.hints) return l2.hints
    }
    // 自定义
    const custom = profile?.customNodes.find(n => n.id === selectedNode)
    if (custom?.hints) return custom.hints
    return []
  }, [selectedNode, profile, displayTree])

  // 当前选中节点的标签
  const currentLabel = useMemo<string>(() => {
    if (!selectedNode) return ''
    // L1
    const l1 = displayTree.find(n => n.id === selectedNode)
    if (l1) return `${l1.icon} ${l1.label}`
    // L2 预定义
    for (const l1Node of displayTree) {
      const l2 = l1Node.children?.find(n => n.id === selectedNode)
      if (l2) return `${l2.icon} ${l2.label}`
    }
    // 自定义
    const custom = profile?.customNodes.find(n => n.id === selectedNode)
    if (custom) return `${custom.icon || '🔖'} ${custom.label}`
    return selectedNode
  }, [selectedNode, profile, displayTree])

  // 统计某个 L1 下已填节点数
  const countL1Filled = useCallback((l1Id: string): number => {
    if (!profile) return 0
    let count = 0
    // L1 自身
    if (!isEntryEmpty(profile.entries[l1Id])) count++
    // L2 预定义
    const predefined = WORLD_RULE_TREE.find(l1 => l1.id === l1Id)
    if (predefined?.children) {
      for (const l2 of predefined.children) {
        if (!isEntryEmpty(profile.entries[l2.id])) count++
      }
    }
    // 自定义 L2
    for (const n of profile.customNodes) {
      if (n.parentId === l1Id && !isEntryEmpty(profile.entries[n.id])) count++
    }
    return count
  }, [profile])

  // 保存字段
  const handleFieldChange = useCallback(async (
    field: keyof WorldRuleEntry,
    value: string | ConflictPriority,
  ) => {
    if (!selectedNode) return
    await runEdit(() => updateEntry(selectedNode, field, value))
  }, [selectedNode, updateEntry, runEdit])

  const handleDeleteCustomNode = useCallback(async (nodeId: string, label: string) => {
    const ok = await dialog.confirm({
      title: worldRulesMessage('deleteNodeTitle', { label }),
      message: worldRulesMessage('irreversible'),
      confirmText: worldRulesMessage('delete'),
      tone: 'danger',
    })
    if (!ok) return
    await runEdit(async () => {
      await deleteCustomNode(nodeId)
      if (selectedNode === nodeId) setSelectedNode(null)
    })
  }, [deleteCustomNode, dialog, selectedNode, runEdit])

  const handleClearEntry = useCallback(async (nodeId: string) => {
    const ok = await dialog.confirm({
      title: worldRulesMessage('clearTitle'),
      message: worldRulesMessage('irreversible'),
      confirmText: worldRulesMessage('clear'),
      tone: 'danger',
    })
    if (ok) await runEdit(() => deleteEntry(nodeId))
  }, [deleteEntry, dialog, runEdit])

  // 预览清单
  const handleTogglePreview = useCallback(() => setShowPreview(current => !current), [])

  const handleSwitchWorld = useCallback((worldGroupId: number) => {
    void runEdit(async () => {
      await flushPendingEditsV1()
      setWorldTab(worldGroupId)
      setSelectedNode(null)
      setShowPreview(false)
    })
  }, [runEdit])

  // 新增自定义 L1
  const handleAddL1 = useCallback(async (label: string) => {
    await runEdit(() => addCustomNode({ parentId: null, label, icon: '🔖' }))
  }, [addCustomNode, runEdit])

  // 新增自定义 L2
  const handleAddL2 = useCallback(async (label: string) => {
    await runEdit(async () => {
      const id = await addCustomNode({ parentId: selectedL1, label, icon: '📝' })
      if (id) setSelectedNode(id)
    })
  }, [addCustomNode, selectedL1, runEdit])

  const exportDraft = () => {
    try {
      const state = useWorldRulesStore.getState()
      const url = URL.createObjectURL(new Blob([JSON.stringify({ format: 'storyforge-world-rules-draft-v1', scope: state.loadedScope, profile: state.profile }, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url; link.download = 'storyforge-world-rules-draft.json'; link.click()
      URL.revokeObjectURL(url)
    } catch (cause) { reportError(cause) }
  }

  // 检查节点是否为自定义节点
  const isCustomNode = useCallback((nodeId: string): boolean => {
    return profile?.customNodes.some(n => n.id === nodeId) || false
  }, [profile])

  const targetGroup = project.enableMultiWorld ? worldTab : null
  if (loading || !profile || profile.projectId !== project.id || (profile.worldGroupId ?? null) !== targetGroup) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 h-64">
        <div className="text-text-muted">{(actionError || saveError || loadError) ? <MasterFailure cause={actionError || failureCause || loadError || saveError} message={worldRulesFailureText(lang, actionError || failureCause || loadError || saveError, loadError ? 'errorLoad' : saveError ? 'errorSave' : 'errorAction')}/> : (discarded ? t('discarded') : t('loading'))}</div>
        {!!loadError && !loading && <button type="button" className="text-accent underline" onClick={() => { void runEdit(loadRules) }}>{t('retryLoad')}</button>}
      </div>
    )
  }

  const noteLayout = inputAreaLayoutV1(resizableInputs, 'rules.note')
  const retrySave = () => {
    if (composingRef.current) { reportError(new WorldRulesGuardErrorV1('errorComposingRetry')); return }
    void runEdit(() => _persist())
  }
  const saveFeedback = authorScope ? <LocalSaveStatus status={saveError ? 'failed' : pendingSaves > 0 ? 'saving'
    : dirty || composing ? 'dirty' : matchesWorldRulesLocalSaveV1(profile, authorScope, localSaveEvidence) ? 'saved' : 'unconfirmed'}
    failure={saveError ? { cause: failureCause ?? saveError } : undefined} retryLabel={t('retrySave')} retry={retrySave} /> : null
  const renderNote = (control?: AreaControlV1) => (
    <CTextarea
      ref={control?.ref}
      style={control?.style}
      onCompositionStartCapture={control?.compositionStart}
      onCompositionEndCapture={control?.compositionEnd}
      value={profile.globalNote || ''}
      onChange={event => { const note = event.target.value; void runEdit(() => updateGlobalNote(note)) }}
      placeholder={t('notePlaceholder')}
      rows={3}
      className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-bg-base text-text-primary placeholder:text-text-muted/50 focus:ring-1 focus:ring-accent focus:border-accent resize-y"
    />
  )

  const filled = filledCount()

  return (
    <div
      onCompositionStartCapture={() => { composingRef.current = true; setComposing(true) }}
      onCompositionEndCapture={() => { composingRef.current = false; setComposing(false) }}
      {...initialRecordTargetAttributes(profile.id === initialProfileId, profile.id)}
      className={`${compact ? 'lf-world-panel' : 'max-w-7xl mx-auto'} space-y-4 rounded-xl ${
        profile.id === initialProfileId ? INITIAL_RECORD_TARGET_CLASS : ''
      }`}
    >
      {/* 标题栏 */}
      {!compact && <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-text-primary flex items-center gap-2">
            <span>⚖️</span>{t('pageTitle')}</h2>
          <p className="text-sm text-text-muted mt-1">{t('pageHelp')}<span className="ml-2 text-accent">{t('filledCount', { count: filled })}</span>
          </p>
        </div>
        <button
          onClick={handleTogglePreview}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-bg-elevated hover:bg-bg-hover text-text-secondary transition-colors"
        >
          {showPreview ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showPreview ? t('closePreview') : t('preview')}
        </button>
      </div>}

      {!!(dirty || pendingSaves > 0 || actionError || saveError || loadError) && <div className="space-y-2 rounded border border-amber-500/30 p-3 text-xs">
        {!!(actionError || saveError) && <MasterFailure cause={actionError || failureCause || saveError} message={worldRulesFailureText(lang, actionError || failureCause || saveError, saveError ? 'errorSave' : 'errorAction')} className="text-amber-400"><p>{t('retainedHelp')}</p></MasterFailure>}
        {!(actionError || saveError) && (dirty || pendingSaves > 0) && <p role="status" className="text-amber-400">{t(pendingSaves ? 'saving' : 'unsaved')}</p>}
        {!!loadError && <MasterFailure cause={loadError} message={worldRulesFailureText(lang, loadError, 'errorLoad')} className="text-amber-400"/>}
        <div className="flex gap-3">
          <button type="button" className="text-accent underline" onClick={exportDraft}>{t('exportDraft')}</button>
          <button type="button" disabled={pendingSaves > 0 || composing} className="text-accent underline" onClick={retrySave}>{t('retrySave')}</button>
          {!!loadError && <button type="button" disabled={pendingSaves > 0} className="text-accent underline" onClick={() => {
            void runEdit(async () => {
              await flushPendingEditsV1()
              await loadRules()
            })
          }}>{t('retryLoad')}</button>}
          <button type="button" disabled={pendingSaves > 0} className="text-text-muted underline" onClick={() => {
            try { discardDraft(); actionSequence.current++; setActionError(null); setDiscarded(true) } catch (cause) { reportError(cause) }
          }}>{t('discardDraft')}</button>
        </div>
      </div>}

      {project.enableMultiWorld && projectWorldGroups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {projectWorldGroups.map(group => (
            <button
              key={group.id}
              onClick={() => group.id && handleSwitchWorld(group.id)}
              className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                worldTab === group.id
                  ? 'bg-accent/15 border-accent/40 text-accent'
                  : 'bg-bg-base border-border text-text-secondary hover:bg-bg-hover'
              }`}
            >
              <span className="mr-1">{group.icon || '🌐'}</span>
              {group.name}
            </button>
          ))}
        </div>
      )}

      {/* 三列布局 */}
      <div className={`flex gap-0 border border-border rounded-xl overflow-hidden bg-bg-base ${compact ? 'lf-world-rules-layout' : ''}`} style={{ minHeight: 520 }}>
        <WorldRulesNavigation
          l1Nodes={l1Nodes}
          l2Nodes={l2Nodes}
          entries={profile.entries}
          selectedL1={selectedL1}
          selectedNode={selectedNode}
          countL1Filled={countL1Filled}
          onSelectL1={l1Id => { void flushPendingEditsV1().then(() => { setSelectedL1(l1Id); setSelectedNode(null) }).catch(reportError) }}
          onSelectNode={nodeId => { void flushPendingEditsV1().then(() => setSelectedNode(nodeId)).catch(reportError) }}
          onAddL1={handleAddL1}
          onAddL2={handleAddL2}
          onDeleteCustomNode={(nodeId, label) => { void handleDeleteCustomNode(nodeId, label) }}
        />
        <WorldRuleEntryEditor
          resizableInputs={resizableInputs}
          selectedNode={selectedNode}
          currentLabel={currentLabel}
          currentHints={currentHints}
          currentEntry={currentEntry}
          isCustomNode={selectedNode ? isCustomNode(selectedNode) : false}
          onFieldChange={(field, value) => { void handleFieldChange(field, value) }}
          saveFeedback={saveFeedback}
          onDeleteNode={() => { if (selectedNode) void handleDeleteCustomNode(selectedNode, currentLabel) }}
          onClearEntry={() => { if (selectedNode) void handleClearEntry(selectedNode) }}
          toolbarActions={compact && <button type="button" onClick={handleTogglePreview} className="text-xs text-accent underline">
            {showPreview ? t('closePreview') : t('preview')}
          </button>}
        />
      </div>

      {/* 全局补充说明 */}
      <div className="border border-border rounded-xl p-4 bg-bg-base">
        <label className="block text-sm font-medium text-text-secondary mb-1.5">{t('noteLabel')}</label>
        {noteLayout ? <ResizableInputArea options={noteLayout}>{renderNote}</ResizableInputArea> : renderNote()}
        {saveFeedback}
      </div>

      {/* 预览面板 */}
      {showPreview && (
        <div className="border border-border rounded-xl p-4 bg-bg-elevated">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-text-secondary">{t('preview')}</h3>
            <span className="text-xs text-text-muted">
              {t('previewMetrics', { tokens: previewTokens, characters: previewText.length })}
            </span>
          </div>
          {previewText ? (
            <pre className="text-xs text-text-primary/80 whitespace-pre-wrap font-mono bg-bg-base rounded-lg p-3 max-h-96 overflow-y-auto border border-border">
              {previewText}
            </pre>
          ) : (
            <p className="text-sm text-text-muted italic">{t('emptyPreview')}</p>
          )}
        </div>
      )}
    </div>
  )
}
