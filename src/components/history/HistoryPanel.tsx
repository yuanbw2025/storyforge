import HistoryKeywordRefineAuthoring from './HistoryKeywordRefineAuthoring'
import HistoryKeywordDrafts from './HistoryKeywordDrafts'
import HistoryTextAuthoring from './HistoryTextAuthoring'
import HistoryEventAuthoringV1, { HistoryEventAIButtonV1 } from './HistoryEventAuthoring'
import { useState, useEffect, useMemo, useRef } from 'react'
import {
  Plus, Clock,
  BookOpen, Calendar, Loader2, Tag, Filter
} from 'lucide-react'
import { useHistoryStore } from '../../stores/project-singletons'
import { useHistoricalStore } from '../../stores/historical'
import { useChapterStore } from '../../stores/chapter'
import { useWorldGroupStore } from '../../stores/world-group'
import { useAIConfigStore } from '../../stores/ai-config'
import type { Project, HistoricalTimelineEvent, HistoricalEra, HistoricalKeyword, HistoricalKeywordCategory } from '../../lib/types'
import { HISTORICAL_ERA_LABELS, KEYWORD_CATEGORY_LABELS } from '../../lib/types/history'
import type { HistoryAuthorOriginV1, HistoryAuthorSelectionV1 } from '../../lib/types/history'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'
import { KeywordHistoryHelp, TimelineHistoryHelp } from './HistoryHelpPanels'
import HistoryOverviewTab from './HistoryOverviewTab'
import HistoryKeywordCard from './HistoryKeywordCard'
import HistoryTimelineEventCard from './HistoryTimelineEventCard'
import { useHistoryAI } from './useHistoryAI'
import { useWorldSettingsLayout, WorldSettingsToolbar } from '../longform/WorldSettingsLayout'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'

import { readHistoryTextWitnessesV1 } from '../../lib/authoring/history-local-save-evidence'
import { localSaveIdentityKeyV1, type LocalSaveHistoryIdentityV1, type LocalSaveWitnessV1, type LocalSaveContractV1 } from '../../lib/authoring/local-save-evidence'

interface Props {
  confirmedLocalSaves?: boolean
  resizableInputs?: boolean
  project: Project
}

type TabKey = 'overview' | 'timeline' | 'keywords'

export default function HistoryPanel({ project, resizableInputs = false, confirmedLocalSaves = false }: Props) {
  const compact = useWorldSettingsLayout()
  const dialog = useDialog()
  const toast = useToast()
  const readError = useRef(toast.error)
  readError.current = toast.error
  const afterSaved = (action: () => void) => {
    void flushPendingEditsV1().then(action).catch(error => toast.error(error instanceof Error ? error.message : '历史编辑尚未保存，输入已保留。'))
  }
  const [activeTab, setActiveTab] = useState<TabKey>('timeline')

  // ── 多世界：世界标签 ──
  const { groups: allGroups, activeGroupId } = useWorldGroupStore()
  const groups = useMemo(() => allGroups.filter(group => group.projectId === project.id && group.worldId === project.activeWorldId), [allGroups, project.id, project.activeWorldId])
  const isMW = !!project.enableMultiWorld
  const partitionKey = JSON.stringify([project.id, project.activeWorldId, project.workspacePurpose === 'world-engine' ? null : project.activeWorkId])
  const [partitionChoice, setPartitionChoice] = useState<{ key: string; tab: number | 'all' } | null>(null)
  const defaultTab = groups.some(group => group.id === activeGroupId) ? activeGroupId! : 'all'
  const worldTab = partitionChoice?.key === partitionKey && (partitionChoice.tab === 'all' || groups.some(group => group.id === partitionChoice.tab))
    ? partitionChoice.tab : defaultTab
  const setWorldTab = (tab: number | 'all') => setPartitionChoice({ key: partitionKey, tab })
  /** 当前编辑作用域的世界组 id（一览/单世界时为 null） */
  const scopeGroupId: number | null = isMW && typeof worldTab === 'number' ? worldTab : null
  /** 一览标签为只读（避免新建项归属不明） */
  const canEdit = !isMW || worldTab !== 'all'

  // ── 历史总述 Store ──
  const { history, loading: loadingHistory, loadError: historyLoadError, loadedHistoryAuthorOrigin, loadedHistoryAuthorSelection,
    loadForHistoryAuthorV1: loadHistory, saveForHistoryAuthorV1: saveHistory } = useHistoryStore()
  const historyOrigin = useMemo<HistoryAuthorOriginV1>(() => project.workspacePurpose === 'world-engine'
    ? { version: 1, kind: 'world', scope: { projectId: project.id!, worldId: project.activeWorldId! } }
    : { version: 1, kind: 'work', scope: { projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! } },
  [project.id, project.workspacePurpose, project.activeWorldId, project.activeWorkId])
  const historySelection = useMemo<HistoryAuthorSelectionV1>(() => canEdit
    ? { kind: 'partition', worldGroupId: scopeGroupId } : { kind: 'all' }, [canEdit, scopeGroupId])
  const historyViewKey = JSON.stringify([historyOrigin, historySelection])
  const historyReady = historyViewKey === JSON.stringify([loadedHistoryAuthorOrigin, loadedHistoryAuthorSelection])

  // ── 历史时间线与关键词 Store ──
  const {
    events, loading: loadingEvents, loadEvents, addEvent, updateEvent, deleteEvent,
    keywords, loadingKeywords, loadKeywords, addKeyword, updateKeyword, deleteKeyword
  } = useHistoricalStore()
  const { chapters, loadAll: loadChapters } = useChapterStore()
  const saveIdentities = useMemo<LocalSaveHistoryIdentityV1[]>(() => {
    if (!confirmedLocalSaves || historyOrigin.kind !== 'work') return []
    const scope = historyOrigin.scope
    return [
      ...(['overview', 'eraSystem'] as const).map(field => ({ ...scope, table: 'histories' as const, field, worldGroupId: scopeGroupId })),
      ...events.flatMap(row => row.id == null ? [] : (['description', 'conceptNote'] as const).map(field => ({ ...scope,
        table: 'historicalTimelineEvents' as const, field, recordId: row.id!, worldGroupId: row.worldGroupId ?? null }))),
      ...keywords.flatMap(row => row.id == null ? [] : (['description', 'conceptNote'] as const).map(field => ({ ...scope,
        table: 'historicalKeywords' as const, field, recordId: row.id!, worldGroupId: row.worldGroupId ?? null }))),
    ]
  }, [confirmedLocalSaves, historyOrigin, scopeGroupId, events, keywords])
  const identitiesKey = JSON.stringify(saveIdentities)
  const [saveEvidence, setSaveEvidence] = useState<{ key: string; witnesses: Record<string, LocalSaveWitnessV1> } | null>(null)
  useEffect(() => {
    if (!saveIdentities.length || !historyReady) return
    let active = true
    void readHistoryTextWitnessesV1(saveIdentities).then(witnesses => {
      if (active) setSaveEvidence({ key: identitiesKey, witnesses })
    }).catch(() => { if (active) setSaveEvidence({ key: identitiesKey, witnesses: {} }) })
    return () => { active = false }
  }, [saveIdentities, identitiesKey, history, historyReady])
  const localSaveFor = (table: LocalSaveHistoryIdentityV1['table'], field: LocalSaveHistoryIdentityV1['field'], recordId?: number): LocalSaveContractV1 | undefined => {
    const identity = saveIdentities.find(item => item.table === table && item.field === field
      && (!('recordId' in item) || item.recordId === recordId))
    return identity && saveEvidence?.key === identitiesKey ? {
      identity, witness: saveEvidence.witnesses[localSaveIdentityKeyV1(identity)] ?? null,
    } : undefined
  }


  const handleDeleteEvent = async (id: number) => {
    const ok = await dialog.confirm({
      title: '删除该历史事件？',
      message: '此操作不可恢复。',
      confirmText: '删除',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await deleteEvent(id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除历史事件失败，请重试。')
    }
  }

  const handleDeleteKeyword = async (id: number) => {
    const ok = await dialog.confirm({
      title: '删除该关键词？',
      message: '此操作不可恢复。',
      confirmText: '删除',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await deleteKeyword(id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '删除关键词失败，请重试。')
    }
  }

  // ── UI 状态 ──
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [keywordDraftsOpen, setKeywordDraftsOpen] = useState(false)
  const [expandedKeywordId, setExpandedKeywordId] = useState<number | null>(null)
  // ── 筛选状态 ──
  const [filterCategory, setFilterCategory] = useState<HistoricalKeywordCategory | 'all'>('all')
  const [filterEra, setFilterEra] = useState<HistoricalEra | 'all'>('all')

  const aiConfig = useAIConfigStore(state => state.config)
  const historyAI = useHistoryAI({
    worldAuthoring: project.workspacePurpose === 'world-engine',
    projectId: project.id!,
    activeWorldId: project.activeWorldId,
    activeWorkId: project.activeWorkId,
    worldGroupId: scopeGroupId,
    aiConfig,
    reloadEvents: () => loadEvents(project.id!),
    reloadKeywords: () => loadKeywords(project.id!),
    onError: toast.error,
  })

  // 事件/关键词/章节按项目整体加载（一次），在组件内按世界过滤
  useEffect(() => {
    const world = { projectId: project.id!, worldId: project.activeWorldId! }
    void loadEvents(world)
    void loadKeywords(world)
    if (project.activeWorkId != null) {
      void loadChapters({ ...world, workId: project.activeWorkId }).catch(error => readError.current(error instanceof Error ? error.message : '章节读取失败'))
    }
  }, [project.id, project.activeWorldId, project.activeWorkId, loadEvents, loadKeywords, loadChapters])

  // 历史概述单例：随当前世界标签加载（一览/单世界为 null）
  useEffect(() => {
    void loadHistory({ origin: historyOrigin, selection: historySelection }).catch(() => undefined)
  }, [historyOrigin, historySelection, loadHistory])

  // 按当前世界标签过滤事件/关键词（一览或单世界 = 全部）
  const scopedEvents = useMemo(() => (
    events.filter(row => row.projectId === project.id && Reflect.get(row, 'worldId') === project.activeWorldId
      && (!isMW || worldTab === 'all' || row.worldGroupId === worldTab))
  ), [events, project.id, project.activeWorldId, isMW, worldTab])
  const scopedKeywords = useMemo(() => (
    keywords.filter(row => row.projectId === project.id && Reflect.get(row, 'worldId') === project.activeWorldId
      && (!isMW || worldTab === 'all' || row.worldGroupId === worldTab))
  ), [keywords, project.id, project.activeWorldId, isMW, worldTab])

  // ── 时间线操作 ──
  const handleAddEvent = async () => {
    if (!canEdit) return
    try {
      await flushPendingEditsV1()
      const newId = await addEvent({
        projectId: project.id!,
        era: 'custom',
        year: null,
        date: '时间待定',
        title: '新历史事件',
        description: '描述该事件的发生过程...',
        isHistorical: false,
        ...(scopeGroupId != null ? { worldGroupId: scopeGroupId } : {}),
      }, { projectId: project.id!, worldId: project.activeWorldId! })
      setExpandedId(newId)
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : '添加历史事件失败') }
  }

  // ── 关键词操作 ──
  const handleAddKeyword = async () => {
    if (!canEdit) return
    try {
      await flushPendingEditsV1()
      const newId = await addKeyword({
        projectId: project.id!,
        keyword: '新历史关键词',
        category: 'technology',
        era: 'custom',
        description: '输入该关键词的基础概念或您想借鉴的方面...',
        ...(scopeGroupId != null ? { worldGroupId: scopeGroupId } : {}),
      }, { projectId: project.id!, worldId: project.activeWorldId! })
      setExpandedKeywordId(newId)
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : '添加历史关键词失败') }
  }

  const handleAIConsult = (event: HistoricalTimelineEvent) => { void historyAI.run('consult', { kind: 'event', item: event }) }
  const handleAIStorm = (event: HistoricalTimelineEvent) => { void historyAI.run('storm', { kind: 'event', item: event }) }
  const handleAIKeywordConsult = (keyword: HistoricalKeyword) => { void historyAI.run('consult', { kind: 'keyword', item: keyword }) }
  const handleAIKeywordStorm = (keyword: HistoricalKeyword) => { void historyAI.run('storm', { kind: 'keyword', item: keyword }) }
  const handleAcceptConsult = () => { void historyAI.accept('consult') }
  const handleAcceptStorm = () => { void historyAI.accept('storm') }

  const {
    consultEventId,
    stormEventId,
    consultKeywordId,
    stormKeywordId,
  } = historyAI

  // ── 过滤关键词 ──
  const filteredKeywords = useMemo(() => {
    return scopedKeywords.filter((kw: HistoricalKeyword) => {
      const matchCategory = filterCategory === 'all' || kw.category === filterCategory
      const matchEra = filterEra === 'all' || kw.era === filterEra
      return matchCategory && matchEra
    })
  }, [scopedKeywords, filterCategory, filterEra])

  return (
    <HistoryKeywordRefineEntry project={project} worldGroupId={scopeGroupId} canEdit={canEdit} onAdopted={() => loadKeywords({ projectId: project.id!, worldId: project.activeWorldId! })}>
    <div className={compact ? 'lf-world-panel' : 'max-w-5xl mx-auto'}>
      {/* Header */}
      {!compact && <header className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-text-primary">📜 历史年表与时间线</h1>
              <p className="text-xs text-text-muted mt-0.5">
                管理真实历史背景或架空历史事件，支持 AI 历史考证与细节头脑风暴。
              </p>
            </div>
          </div>
        </div>
      </header>}
      {compact && <WorldSettingsToolbar title={{ timeline: '📜 历史时间轴', keywords: '历史细节风暴', overview: '历史总述与纪年' }[activeTab]}
        actions={canEdit && (activeTab === 'timeline' ? <button type="button" onClick={handleAddEvent} className="text-xs text-accent underline">添加事件</button>
          : activeTab === 'keywords' ? <button type="button" onClick={handleAddKeyword} className="text-xs text-accent underline">添加关键词</button> : null)}
      />}

      {/* 多世界：世界标签 */}
      {isMW && (
        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          {groups.map(g => (
            <button
              key={g.id}
              onClick={() => afterSaved(() => setWorldTab(g.id!))}
              className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-full border transition-colors ${
                worldTab === g.id
                  ? 'bg-accent text-white border-accent'
                  : 'bg-bg-base text-text-secondary border-border hover:border-accent/50'
              }`}
            >
              <span>{g.icon || '🌐'}</span>{g.name}
            </button>
          ))}
          <button
            onClick={() => afterSaved(() => setWorldTab('all'))}
            className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
              worldTab === 'all'
                ? 'bg-accent text-white border-accent'
                : 'bg-bg-base text-text-secondary border-border hover:border-accent/50'
            }`}
            title="并排查看所有世界的历史，只读"
          >
            📋 一览
          </button>
        </div>
      )}

      {/* Tabs */}
      <nav className={`flex items-center gap-1 border-b border-border ${compact ? 'lf-world-history-tabs' : 'mb-6'}`}>
        <button
          onClick={() => afterSaved(() => setActiveTab('timeline'))}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm border-b-2 -mb-px transition-colors ${
            activeTab === 'timeline'
              ? 'border-accent text-accent font-medium'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <Clock className="w-4 h-4" />
          历史时间轴
        </button>
        <button
          onClick={() => afterSaved(() => setActiveTab('keywords'))}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm border-b-2 -mb-px transition-colors ${
            activeTab === 'keywords'
              ? 'border-accent text-accent font-medium'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <Tag className="w-4 h-4" />
          历史细节风暴
        </button>
        <button
          onClick={() => afterSaved(() => setActiveTab('overview'))}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm border-b-2 -mb-px transition-colors ${
            activeTab === 'overview'
              ? 'border-accent text-accent font-medium'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          历史总述与纪年
        </button>
      </nav>

      {historyAI.recoveryError && (
        <div role="alert" className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3 text-xs text-text-secondary">
          <p>{historyAI.recoveryError}</p>
          <button type="button" onClick={historyAI.retryRecovery} className="mt-2 rounded-md border border-border px-2.5 py-1 text-[11px]">
            重新检查历史候选
          </button>
        </div>
      )}

      {(historyAI.consult.unsafeRunId != null || historyAI.storm.unsafeRunId != null) && (
        <div className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3 text-xs text-text-secondary">
          <p>检测到停在模型结果不可判定窗口的历史 Agent 运行。系统不会自动重试，以免重复计费或产生冲突候选。</p>
          <div className="mt-2 flex gap-2">
            {historyAI.consult.unsafeRunId != null && (
              <button
                type="button"
                disabled={historyAI.consult.busy}
                onClick={() => { void historyAI.abandonUnsafe('consult') }}
                className="rounded-md border border-border px-2.5 py-1 text-[11px] disabled:opacity-50"
              >放弃旧考据运行</button>
            )}
            {historyAI.storm.unsafeRunId != null && (
              <button
                type="button"
                disabled={historyAI.storm.busy}
                onClick={() => { void historyAI.abandonUnsafe('storm') }}
                className="rounded-md border border-border px-2.5 py-1 text-[11px] disabled:opacity-50"
              >放弃旧风暴运行</button>
            )}
          </div>
        </div>
      )}

      {/* Tab 内容：历史总述 */}
      {activeTab === 'overview' && (
        !canEdit ? <p className="text-sm text-text-muted">请切换到具体世界查看和编辑历史总述与纪年体系。</p>
        : historyLoadError ? <p role="alert" className="text-sm text-error">历史读取失败：{historyLoadError}</p>
        : loadingHistory || !historyReady ? <p role="status" className="text-sm text-text-muted">正在读取历史…</p>
        : <HistoryTextEntry project={project} worldGroupId={scopeGroupId} onAdopted={() => loadHistory({ origin: historyOrigin, selection: historySelection })} key={historyViewKey}><HistoryOverviewTab
          key={historyViewKey}
          resizableInputs={resizableInputs}
          overview={history?.overview ?? ''}
          eraSystem={history?.eraSystem ?? ''}
          localSaves={{ overview: localSaveFor('histories', 'overview'), eraSystem: localSaveFor('histories', 'eraSystem') }}
          onSaveOverview={(overview, confirmation) => confirmation
            ? saveHistory({ origin: historyOrigin, selection: { kind: 'partition', worldGroupId: scopeGroupId }, patch: { overview }, confirmation })
            : saveHistory({ origin: historyOrigin, selection: { kind: 'partition', worldGroupId: scopeGroupId }, patch: { overview } })}
          onSaveEraSystem={(eraSystem, confirmation) => confirmation
            ? saveHistory({ origin: historyOrigin, selection: { kind: 'partition', worldGroupId: scopeGroupId }, patch: { eraSystem }, confirmation })
            : saveHistory({ origin: historyOrigin, selection: { kind: 'partition', worldGroupId: scopeGroupId }, patch: { eraSystem } })}
        /></HistoryTextEntry>
      )}

      {/* Tab 内容：历史时间轴 */}
      {activeTab === 'timeline' && (
        <HistoryEventEntry key={historyViewKey} project={project} worldGroupId={scopeGroupId} canEdit={canEdit} hasEvents={scopedEvents.length > 0} events={scopedEvents} onAdopted={() => loadEvents({ projectId: project.id!, worldId: project.activeWorldId! })}>
        <div className={compact ? 'grid min-w-0 grid-cols-1 gap-4' : 'grid grid-cols-1 lg:grid-cols-3 gap-6'}>
          {/* 左侧/中侧：时间轴列表 */}
          <div className={compact ? 'min-w-0 space-y-4' : 'lg:col-span-2 space-y-4'}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-text-secondary">
                时间轴事件 ({scopedEvents.length})
                {isMW && worldTab === 'all' && <span className="ml-1 text-text-muted">· 一览（只读）</span>}
              </h3>
              <div className="flex items-center gap-3"><HistoryEventAIButtonV1 />
              {canEdit && !compact && (
                <button
                  onClick={handleAddEvent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-xs rounded-lg hover:opacity-90 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加事件
                </button>
              )}
              </div>
            </div>

            {scopedEvents.some(event => event.year === null) && <p className="text-xs text-text-muted">未填数字年份的事件按添加顺序列在后面；具体时间文字保留，不自动推断先后关系。</p>}
            {loadingEvents ? (
              <div className="flex items-center justify-center py-12 text-text-muted">
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                加载时间线中...
              </div>
            ) : scopedEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-bg-elevated/10 p-12 text-center">
                <Clock className="w-8 h-8 text-text-muted mx-auto mb-3 opacity-40" />
                <h4 className="text-sm font-medium text-text-primary mb-1">暂无时间线事件</h4>
                <p className="text-xs text-text-muted mb-4">添加真实历史事件或虚构事件，构建完整的小说时间轴。</p>
                {canEdit && !compact && <button
                  onClick={handleAddEvent}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-xs rounded-lg hover:opacity-90"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加第一个事件
                </button>}
              </div>
            ) : (
              <div className="relative pl-6 border-l border-border/80 space-y-4 ml-3">
                {scopedEvents.map(event => {
                  const expanded = expandedId === event.id
                  const group = event.worldGroupId != null
                    ? groups.find(candidate => candidate.id === event.worldGroupId)
                    : undefined
                  const worldBadge = isMW && worldTab === 'all' && event.worldGroupId != null
                    ? { icon: group?.icon || '🌐', name: group?.name || '未知世界' }
                    : undefined
                  return (
                    <HistoryTimelineEventCard
                      resizableInputs={resizableInputs}
                      key={event.id}
                      event={event}
                      localSaves={{ description: localSaveFor('historicalTimelineEvents', 'description', event.id), conceptNote: localSaveFor('historicalTimelineEvents', 'conceptNote', event.id) }}
                      chapters={project.activeWorkId == null ? [] : chapters}
                      expanded={expanded}
                      canEdit={canEdit}
                      worldBadge={worldBadge}
                      consultActive={consultEventId === event.id}
                      stormActive={stormEventId === event.id}
                      consultAI={historyAI.consult}
                      stormAI={historyAI.storm}
                      onToggle={() => afterSaved(() => setExpandedId(expanded ? null : event.id || null))}
                      onChange={(patch, confirmation) => {
                        if (!event.id) return Promise.reject(new Error('历史事件尚未就绪'))
                        return confirmation ? updateEvent(event.id, patch, { projectId: project.id!, worldId: project.activeWorldId! }, confirmation)
                          : updateEvent(event.id, patch, { projectId: project.id!, worldId: project.activeWorldId! })
                      }}
                      onConsult={() => handleAIConsult(event)}
                      onStorm={() => handleAIStorm(event)}
                      onDelete={() => {
                        if (event.id) void handleDeleteEvent(event.id)
                      }}
                      onAcceptConsult={handleAcceptConsult}
                      onAcceptStorm={handleAcceptStorm}
                      onRejectConsult={() => { void historyAI.reject('consult') }}
                      onRejectStorm={() => { void historyAI.reject('storm') }}
                      onRetryConsult={() => { void historyAI.retry('consult') }}
                      onRetryStorm={() => { void historyAI.retry('storm') }}
                    />
                  )
                })}
              </div>
            )}
          </div>

          {compact ? <details className="text-xs text-text-muted"><summary>历史考证与细节提示</summary><TimelineHistoryHelp /></details> : <TimelineHistoryHelp />}
        </div>
        </HistoryEventEntry>
      )}

      {keywordDraftsOpen && canEdit && (project.workspacePurpose === 'world-engine' || project.activeWorkId != null) && <HistoryKeywordDrafts key={historyViewKey} project={project} worldGroupId={scopeGroupId} keywords={scopedKeywords} onCreated={() => loadKeywords({ projectId: project.id!, worldId: project.activeWorldId! })} onOpen={id => { setActiveTab('keywords'); setFilterCategory('all'); setFilterEra('all'); setExpandedKeywordId(id) }} onClose={() => setKeywordDraftsOpen(false)}/>}

      {/* Tab 内容：历史细节风暴 */}
      {activeTab === 'keywords' && (
        <div className={compact ? 'grid min-w-0 grid-cols-1 gap-4' : 'grid grid-cols-1 lg:grid-cols-3 gap-6'}>
          {/* 左侧/中侧：关键词列表 */}
          <div className={compact ? 'min-w-0 space-y-4' : 'lg:col-span-2 space-y-4'}>
            {/* 筛选与添加工具栏 */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-bg-surface border border-border rounded-xl p-3">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1 text-xs text-text-muted mr-1">
                  <Filter className="w-3.5 h-3.5" />
                  筛选：
                </div>
                <select
                  value={filterCategory}
                  onChange={e => setFilterCategory(e.target.value as any)}
                  className="px-2 py-1 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
                >
                  <option value="all">所有分类</option>
                  {Object.entries(KEYWORD_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <select
                  value={filterEra}
                  onChange={e => setFilterEra(e.target.value as any)}
                  className="px-2 py-1 bg-bg-base border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent"
                >
                  <option value="all">所有时期</option>
                  {Object.entries(HISTORICAL_ERA_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">{canEdit && (project.workspacePurpose === 'world-engine' || project.activeWorkId != null) && <button className="text-xs text-accent" onClick={() => afterSaved(() => setKeywordDraftsOpen(true))}>整理关键词草稿</button>}
              {canEdit && !compact && (
                <button
                  onClick={handleAddKeyword}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-xs rounded-lg hover:opacity-90 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加关键词
                </button>
              )}
              </div>
            </div>

            {loadingKeywords ? (
              <div className="flex items-center justify-center py-12 text-text-muted">
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                加载细节库中...
              </div>
            ) : filteredKeywords.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-bg-elevated/10 p-12 text-center">
                <Tag className="w-8 h-8 text-text-muted mx-auto mb-3 opacity-40" />
                <h4 className="text-sm font-medium text-text-primary mb-1">暂无匹配的关键词</h4>
                <p className="text-xs text-text-muted mb-4">添加您想考证或头脑风暴的关键词（如“织布机”、“科举”），让 AI 帮您补充细节。</p>
                {!compact && keywords.length === 0 && (
                  <button
                    onClick={handleAddKeyword}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-xs rounded-lg hover:opacity-90"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    添加第一个关键词
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredKeywords.map((keyword: HistoricalKeyword) => {
                  const expanded = expandedKeywordId === keyword.id
                  return (
                    <HistoryKeywordCard
                      resizableInputs={resizableInputs}
                      key={keyword.id}
                      keyword={keyword}
                      localSaves={{ description: localSaveFor('historicalKeywords', 'description', keyword.id), conceptNote: localSaveFor('historicalKeywords', 'conceptNote', keyword.id) }}
                      chapters={project.activeWorkId == null ? [] : chapters}
                      expanded={expanded}
                      canEdit={canEdit}
                      consultActive={consultKeywordId === keyword.id}
                      stormActive={stormKeywordId === keyword.id}
                      consultAI={historyAI.consult}
                      stormAI={historyAI.storm}
                      onToggle={() => afterSaved(() => setExpandedKeywordId(expanded ? null : keyword.id || null))}
                      onChange={(patch, confirmation) => {
                        if (!keyword.id) return Promise.reject(new Error('历史关键词尚未就绪'))
                        return confirmation ? updateKeyword(keyword.id, patch, { projectId: project.id!, worldId: project.activeWorldId! }, confirmation)
                          : updateKeyword(keyword.id, patch, { projectId: project.id!, worldId: project.activeWorldId! })
                      }}
                      onConsult={() => handleAIKeywordConsult(keyword)}
                      onStorm={() => handleAIKeywordStorm(keyword)}
                      onDelete={() => {
                        if (keyword.id) void handleDeleteKeyword(keyword.id)
                      }}
                      onAcceptConsult={handleAcceptConsult}
                      onAcceptStorm={handleAcceptStorm}
                      onRejectConsult={() => { void historyAI.reject('consult') }}
                      onRejectStorm={() => { void historyAI.reject('storm') }}
                      onRetryConsult={() => { void historyAI.retry('consult') }}
                      onRetryStorm={() => { void historyAI.retry('storm') }}
                    />
                  )
                })}
              </div>
            )}
          </div>

          {compact ? <details className="text-xs text-text-muted"><summary>历史细节风暴提示</summary><KeywordHistoryHelp /></details> : <KeywordHistoryHelp />}
        </div>
      )}
    </div>
    </HistoryKeywordRefineEntry>
  )
}

function HistoryTextEntry({ project, worldGroupId, onAdopted, children }: { project: Project; worldGroupId: number | null; onAdopted: () => Promise<unknown>; children: React.ReactNode }) {
  return (project.workspacePurpose === 'world-engine' || project.activeWorkId != null)
    ? <HistoryTextAuthoring project={project} worldGroupId={worldGroupId} onAdopted={onAdopted}>{children}</HistoryTextAuthoring> : children
}

function HistoryEventEntry({ project, worldGroupId, canEdit, hasEvents, events, onAdopted, children }: { project: Project; worldGroupId: number | null; canEdit: boolean; hasEvents: boolean; events: HistoricalTimelineEvent[]; onAdopted: () => Promise<unknown>; children: React.ReactNode }) {
  return canEdit && (project.workspacePurpose === 'world-engine' || project.activeWorkId != null)
    ? <HistoryEventAuthoringV1 project={project} worldGroupId={worldGroupId} hasEvents={hasEvents} events={events} onAdopted={onAdopted}>{children}</HistoryEventAuthoringV1> : children
}

function HistoryKeywordRefineEntry({ project, worldGroupId, canEdit, onAdopted, children }: { project: Project; worldGroupId: number | null; canEdit: boolean; onAdopted: () => Promise<unknown>; children: React.ReactNode }) {
  return canEdit && (project.workspacePurpose === 'world-engine' || project.activeWorkId != null)
    ? <HistoryKeywordRefineAuthoring project={project} worldGroupId={worldGroupId} onAdopted={onAdopted}>{children}</HistoryKeywordRefineAuthoring> : children
}
