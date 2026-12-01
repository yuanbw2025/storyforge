import { useMemo } from 'react'
import { editorNoticeV1, editorFailureNoticeV1 } from '../../i18n/editor-ui'
import { editorUiStateTextV1, type EditorUiStateV1 } from '../../i18n/editor-ui'
import { editorUiTextV1 } from '../../i18n/editor-ui'
import type { LangCode } from '../../i18n/catalog'
import { getLang, useTranslation } from '../../i18n'
/**
 * 表格形式的计划-正文对账组件
 * 支持：本地状态管理、批量保存、撤销更改
 */
import { useState, useCallback, useEffect, useRef } from 'react'
import { Check, X, RefreshCw, HelpCircle, ChevronDown, ChevronUp, AlertTriangle, FileText, Calendar, GitBranch, EyeOff, Bookmark, Sparkles, Save, Undo2, Loader2 } from 'lucide-react'
import type { ChapterPlanReconciliation } from '../../lib/types/outline'

interface Props {
  reconciliation: ChapterPlanReconciliation
  chapterTitle: string
  nextChapterTitle?: string
  onSave: (actions: ReconciliationActionMap) => Promise<void>
  onForeshadow: (item: { section: string; index: number; text: string }) => Promise<void>
}

type ItemAction = 'pending' | 'confirmed' | 'applied' | 'dismissed' | 'foreshadowed'

interface ReconciliationItemWithStatus {
  text: string
  evidenceQuotes: Array<{ quote: string; source?: string }>
  status: ItemAction
}

interface ReconciliationSection {
  key: string
  title: string
  icon: typeof Check
  color: string
  items: ReconciliationItemWithStatus[]
  description: string
  defaultAction?: 'confirm' | 'apply' | 'dismissed'
}

// 用于追踪所有操作的映射
export interface ReconciliationActionMap {
  [key: string]: {
    action: 'confirm' | 'apply' | 'dismiss' | 'foreshadow'
    indices: number[]
  }
}

const SECTION_CONFIGS = (ownedLocale: LangCode): Array<{
  key: string
  title: string
  icon: typeof Check
  color: string
  description: string
  defaultAction?: 'confirm' | 'apply' | 'dismissed'
}> => ([
  {
    key: 'completedGoals',
    title: editorUiTextV1(ownedLocale, 'ReconciliationTable_dcb15d7e'),
    icon: Check,
    color: 'green',
    description: editorUiTextV1(ownedLocale, 'ReconciliationTable_fdc4e07f'),
    defaultAction: 'confirm',
  },
  {
    key: 'unfinishedGoals',
    title: editorUiTextV1(ownedLocale, 'ReconciliationTable_117f0343'),
    icon: X,
    color: 'red',
    description: editorUiTextV1(ownedLocale, 'ReconciliationTable_1eedfec7'),
    defaultAction: 'dismissed',
  },
  {
    key: 'deviations',
    title: editorUiTextV1(ownedLocale, 'ReconciliationTable_727a330f'),
    icon: AlertTriangle,
    color: 'yellow',
    description: editorUiTextV1(ownedLocale, 'ReconciliationTable_22b3e9e2'),
  },
  {
    key: 'newConstraints',
    title: editorUiTextV1(ownedLocale, 'ReconciliationTable_70927acb'),
    icon: FileText,
    color: 'blue',
    description: editorUiTextV1(ownedLocale, 'ReconciliationTable_204aea1a'),
    defaultAction: 'apply',
  },
  {
    key: 'nextChapterImpacts',
    title: editorUiTextV1(ownedLocale, 'ReconciliationTable_c7d7c971'),
    icon: Calendar,
    color: 'purple',
    description: editorUiTextV1(ownedLocale, 'ReconciliationTable_547ebc46'),
    defaultAction: 'apply',
  },
  {
    key: 'foreshadowingRevealed',
    title: editorUiTextV1(ownedLocale, 'ReconciliationTable_eebd10d8'),
    icon: EyeOff,
    color: 'orange',
    description: editorUiTextV1(ownedLocale, 'ReconciliationTable_ca37f218'),
    defaultAction: 'dismissed',
  },
  {
    key: 'delayedPlot',
    title: editorUiTextV1(ownedLocale, 'ReconciliationTable_b1442769'),
    icon: GitBranch,
    color: 'cyan',
    description: editorUiTextV1(ownedLocale, 'ReconciliationTable_c2193fa6'),
    defaultAction: 'apply',
  },
])

const STATUS_COLORS: Record<ItemAction, string> = {
  pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30',
  confirmed: 'bg-green-500/10 text-green-400 border-green-500/30',
  applied: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  dismissed: 'bg-gray-500/10 text-gray-400 border-gray-500/30',
  foreshadowed: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
}

const STATUS_LABELS = (ownedLocale: LangCode): Record<ItemAction, string> => ({
  pending: editorUiTextV1(ownedLocale, 'ReconciliationTable_999a459c'),
  confirmed: editorUiTextV1(ownedLocale, 'ReconciliationTable_f0c489dc'),
  applied: editorUiTextV1(ownedLocale, 'ReconciliationTable_04062edb'),
  dismissed: editorUiTextV1(ownedLocale, 'ReconciliationTable_c6f3c8b8'),
  foreshadowed: editorUiTextV1(ownedLocale, 'ReconciliationTable_27dbc3c4'),
})

export function ReconciliationTable({
  reconciliation,
  chapterTitle,
  nextChapterTitle,
  onSave,
  onForeshadow,
}: Props) {
  const { lang: editorDisplayLocale } = useTranslation()

  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['completedGoals', 'unfinishedGoals', 'deviations'])
  )
  const [showHelp, setShowHelp] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const saveInFlight = useRef(false)
  const [saveErrorNotice, setSaveError] = useState<EditorUiStateV1>(null)
  const saveError = editorUiStateTextV1(getLang(), saveErrorNotice)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [foreshadowSuccessNotice, setForeshadowSuccess] = useState<EditorUiStateV1>(null)
  const foreshadowSuccess = editorUiStateTextV1(getLang(), foreshadowSuccessNotice)

  // 用于追踪更改的状态
  const [sectionsState, setSections] = useState<ReconciliationSection[]>([])
  const sections = useMemo(() => {
    const labels = SECTION_CONFIGS(editorDisplayLocale)
    return sectionsState.map(section => { const label = labels.find(value => value.key === section.key); return { ...section, title: label?.title ?? section.title, description: label?.description ?? section.description } })
  }, [sectionsState, editorDisplayLocale])
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  // 初始化
  useEffect(() => {
    const initSections = (): ReconciliationSection[] => {
      const result: ReconciliationSection[] = []

      // 当前格式以 section:action 为键，支持同一分区内不同条目选择不同动作。
      const savedActions = reconciliation.actions || {}

      for (const config of SECTION_CONFIGS('zh-CN')) {
        const items = (reconciliation[config.key as keyof ChapterPlanReconciliation] || []) as Array<{
          text: string
          evidenceQuotes?: Array<{ quote: string; source?: string }>
        }>

        if (items.length > 0) {
          const actionTypeToStatus: Record<string, ItemAction> = {
            confirm: 'confirmed',
            apply: 'applied',
            dismiss: 'dismissed',
            foreshadow: 'foreshadowed',
          }

          result.push({
            key: config.key,
            title: config.title,
            icon: config.icon,
            color: config.color,
            description: config.description,
            defaultAction: config.defaultAction,
            items: items.map((item, index) => {
              const savedAction = Object.entries(savedActions)
                .filter(([key]) => key.startsWith(`${config.key}:`))
                .map(([, action]) => action)
                .find(action => action.indices.includes(index))
              const status = savedAction
                ? actionTypeToStatus[savedAction.action] || 'pending'
                : 'pending'
              return {
                text: item.text,
                evidenceQuotes: item.evidenceQuotes || [],
                status,
              }
            }),
          })
        }
      }

      return result
    }

    setSections(initSections())
    setSaveError(null)
    setHasUnsavedChanges(false)
    setSaveSuccess(false)
  }, [reconciliation])

  const toggleSection = (key: string) => {
    const newExpanded = new Set(expandedSections)
    if (newExpanded.has(key)) {
      newExpanded.delete(key)
    } else {
      newExpanded.add(key)
    }
    setExpandedSections(newExpanded)
  }

  // 获取所有更改的操作映射
  const getActionMap = useCallback((): ReconciliationActionMap => {
    const actionMap: ReconciliationActionMap = {}

    sections.forEach(section => {
      section.items.forEach((item, index) => {
        if (item.status !== 'pending') {
          const action = item.status === 'confirmed' ? 'confirm' :
                        item.status === 'applied' ? 'apply' :
                        item.status === 'dismissed' ? 'dismiss' :
                        item.status === 'foreshadowed' ? 'foreshadow' : null

          if (action) {
            const actionKey = `${section.key}:${action}`
            if (!actionMap[actionKey]) {
              actionMap[actionKey] = { action, indices: [] }
            }
            actionMap[actionKey].indices.push(index)
          }
        }
      })
    })

    return actionMap
  }, [sections])

  const handleItemAction = async (sectionKey: string, itemIndex: number, action: ItemAction) => {


    if (saveInFlight.current) return
    const section = sections.find(s => s.key === sectionKey)
    const item = section?.items[itemIndex]

    // 如果是设为伏笔操作，先调用 API
    if (action === 'foreshadowed' && item) {
      try {
        await onForeshadow({
          section: sectionKey,
          index: itemIndex,
          text: item.text,
        })
        setForeshadowSuccess(editorNoticeV1('ReconciliationTable_95a7c0eb'))
        setTimeout(() => setForeshadowSuccess(null), 2000)
      } catch (err) {
        console.error('Failed to save foreshadow:', err)
        return // 如果失败，不更新状态
      }
    }

    setSections(prev => prev.map(section => {
      if (section.key === sectionKey) {
        const newItems = section.items.map((item, idx) => {
          if (idx === itemIndex) {
            return { ...item, status: action }
          }
          return item
        })
        return { ...section, items: newItems }
      }
      return section
    }))

    setHasUnsavedChanges(true)
    setSaveSuccess(false)
  }

  const handleSave = async () => {


    if (saveInFlight.current) return
    const actionMap = getActionMap()

    if (Object.keys(actionMap).length === 0) {
      return
    }

    saveInFlight.current = true
    setIsSaving(true)
    setSaveError(null)
    try {
      await onSave(actionMap)
      setHasUnsavedChanges(false)
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch (err) {
      setSaveError(err instanceof Error ? editorFailureNoticeV1(err) : editorNoticeV1('ReconciliationTable_49307e48'))
    } finally {
      saveInFlight.current = false
      setIsSaving(false)
    }
  }

  const handleReset = () => {
    if (saveInFlight.current) return
    setSaveError(null)
    // 重置所有更改
    setSections(prev => prev.map(section => ({
      ...section,
      items: section.items.map(item => ({ ...item, status: 'pending' as ItemAction })),
    })))
    setHasUnsavedChanges(false)
    setSaveSuccess(false)
  }

  const handleGlobalAction = (action: 'confirm-all' | 'apply-all' | 'dismiss-all') => {
    if (saveInFlight.current) return
    const statusMap = {
      'confirm-all': 'confirmed' as ItemAction,
      'apply-all': 'applied' as ItemAction,
      'dismiss-all': 'dismissed' as ItemAction,
    }

    setSections(prev => prev.map(section => ({
      ...section,
      items: section.items.map(item => ({ ...item, status: statusMap[action] })),
    })))

    setHasUnsavedChanges(true)
    setSaveSuccess(false)
  }

  const getPendingCount = () => {
    return sections.reduce((count, section) => {
      return count + section.items.filter(item => item.status === 'pending').length
    }, 0)
  }

  const getTotalChangedCount = () => {
    return sections.reduce((count, section) => {
      return count + section.items.filter(item => item.status !== 'pending').length
    }, 0)
  }

  const renderItemActions = (section: ReconciliationSection, itemIndex: number) => {
    const currentItem = section.items[itemIndex]
    const actions: Array<{ key: ItemAction; label: string; icon: typeof Check; tooltip: string }> = [
      { key: 'confirmed', label: editorUiTextV1(getLang(), 'ReconciliationTable_329fcec6'), icon: Check, tooltip: editorUiTextV1(getLang(), 'ReconciliationTable_1f969322') },
      { key: 'applied', label: editorUiTextV1(getLang(), 'ReconciliationTable_dcfe516d'), icon: RefreshCw, tooltip: editorUiTextV1(getLang(), 'ReconciliationTable_2ac19b9f') },
      { key: 'foreshadowed', label: editorUiTextV1(getLang(), 'ReconciliationTable_0d643c55'), icon: Bookmark, tooltip: editorUiTextV1(getLang(), 'ReconciliationTable_237d4970') },
      { key: 'dismissed', label: editorUiTextV1(getLang(), 'ReconciliationTable_ac83d397'), icon: X, tooltip: editorUiTextV1(getLang(), 'ReconciliationTable_e507ac1a') },
    ]

    return (
      <div className="flex gap-1">
        {actions.map(action => (
          <button
            key={action.key}
            onClick={() => handleItemAction(section.key, itemIndex, action.key)}
            className={`p-1.5 rounded transition-all duration-200 ${
              currentItem.status === action.key
                ? `${STATUS_COLORS[action.key]} scale-110 shadow-md`
                : 'hover:bg-bg-elevated text-text-muted hover:text-text-secondary hover:scale-105'
            }`}
            title={action.tooltip}
          >
            <action.icon className="w-3.5 h-3.5" />
          </button>
        ))}
      </div>
    )
  }

  const renderSection = (section: ReconciliationSection) => {
    const isExpanded = expandedSections.has(section.key)
    const pendingCount = section.items.filter(item => item.status === 'pending').length
    const changedCount = section.items.filter(item => item.status !== 'pending').length

    return (
      <div
        key={section.key}
        className="border border-border rounded-lg overflow-hidden transition-all duration-200 hover:border-accent/30"
      >
        {/* Section Header */}
        <button
          onClick={() => toggleSection(section.key)}
          className="w-full px-3 py-2 bg-bg-card hover:bg-bg-elevated transition-colors flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <section.icon className={`w-4 h-4 text-${section.color}-400`} />
            <span className="text-sm font-medium">{section.title}</span>
            <span className="text-xs text-text-muted">({section.items.length})</span>
          </div>
          <div className="flex items-center gap-2">
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.5 text-xs rounded bg-yellow-500/20 text-yellow-400">
                {pendingCount} {editorUiTextV1(getLang(), 'ReconciliationTable_999a459c')}</span>
            )}
            {changedCount > 0 && (
              <span className="px-1.5 py-0.5 text-xs rounded bg-green-500/20 text-green-400">
                {changedCount} {editorUiTextV1(getLang(), 'ReconciliationTable_59f6c836')}</span>
            )}
            {isExpanded ? (
              <ChevronUp className="w-4 h-4 text-text-muted" />
            ) : (
              <ChevronDown className="w-4 h-4 text-text-muted" />
            )}
          </div>
        </button>

        {/* Section Content */}
        {isExpanded && (
          <div className="p-2 bg-bg-surface space-y-2">
            <p className="text-xs text-text-muted px-2">{section.description}</p>

            {section.items.map((item, index) => (
              <div
                key={index}
                className={`p-2 rounded border transition-all duration-200 ${
                  item.status !== 'pending'
                    ? 'bg-bg-elevated border-accent/20'
                    : 'bg-bg-card border-border hover:border-accent/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-1.5 py-0.5 text-xs rounded ${STATUS_COLORS[item.status]}`}>
                        {STATUS_LABELS(getLang())[item.status]}
                      </span>
                      <span className="text-xs text-text-muted">#{index + 1}</span>
                    </div>
                    <p className="text-sm text-text-secondary">{item.text}</p>

                    {/* Evidence Quotes */}
                    {item.evidenceQuotes.length > 0 && (
                      <div className="mt-1 space-y-1">
                        {item.evidenceQuotes.map((quote, qIndex) => (
                          <div
                            key={qIndex}
                            className="text-xs text-text-muted italic border-l-2 border-accent/30 pl-2"
                          >
                            "{quote.quote}"
                            {quote.source && (
                              <span className="text-text-dim"> — {quote.source}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  {renderItemActions(section, index)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 bg-amber-500/10 border-b border-amber-500/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-amber-300">{editorUiTextV1(getLang(), 'ReconciliationTable_94482e5b')}</span>
              <span className="text-xs text-text-muted">{chapterTitle}</span>
            </div>

            {nextChapterTitle && (
              <span className="text-xs text-text-muted">
                {editorUiTextV1(getLang(), 'ReconciliationTable_5c123ee3')}{nextChapterTitle}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* 状态指示 */}
            {hasUnsavedChanges && (
              <span className="flex items-center gap-1 px-2 py-1 text-xs rounded-full bg-amber-500/20 text-amber-400 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                {editorUiTextV1(getLang(), 'ReconciliationTable_46611c8a')}</span>
            )}
            {saveSuccess && (
              <span className="flex items-center gap-1 px-2 py-1 text-xs rounded-full bg-green-500/20 text-green-400">
                <Check className="w-3 h-3" />
                {editorUiTextV1(getLang(), 'ChapterEditor_1bd91a7d')}</span>
            )}
            {foreshadowSuccess && (
              <div className="flex items-center gap-1 px-2 py-1 text-xs rounded-full bg-purple-500/20 text-purple-400 animate-pulse">
                <Bookmark className="w-3 h-3" />
                <span>{foreshadowSuccess}</span>
              </div>
            )}
            {getPendingCount() > 0 && (
              <span className="px-2 py-1 text-xs rounded-full bg-yellow-500/20 text-yellow-400">
                {getPendingCount()} {editorUiTextV1(getLang(), 'ReconciliationTable_999a459c')}</span>
            )}

            {/* Help Button */}
            <div className="relative">
              <button
                onClick={() => setShowHelp(!showHelp)}
                className="p-1 rounded hover:bg-bg-elevated text-text-muted hover:text-text-secondary transition-colors"
                title={editorUiTextV1(getLang(), 'ReconciliationTable_878a8ab1')}
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              {showHelp && (
                <div className="absolute right-0 z-20 w-80 p-3 mt-2 text-xs rounded-lg bg-bg-card border border-border shadow-xl">
                  <h4 className="mb-2 font-medium text-text-primary">{editorUiTextV1(getLang(), 'ReconciliationTable_51b065eb')}</h4>
                  <div className="space-y-2 text-text-secondary">
                    <p>
                      <strong className="text-green-400">{editorUiTextV1(getLang(), 'ReconciliationTable_dcb15d7e')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_59b5629a')}</p>
                    <p>
                      <strong className="text-red-400">{editorUiTextV1(getLang(), 'ReconciliationTable_117f0343')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_96b35e03')}</p>
                    <p>
                      <strong className="text-yellow-400">{editorUiTextV1(getLang(), 'ReconciliationTable_727a330f')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_9e88c9c9')}</p>
                    <p>
                      <strong className="text-blue-400">{editorUiTextV1(getLang(), 'ReconciliationTable_70927acb')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_bd4cf29e')}</p>
                    <p>
                      <strong className="text-purple-400">{editorUiTextV1(getLang(), 'ReconciliationTable_c7d7c971')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_02b17d67')}</p>
                    <p>
                      <strong className="text-orange-400">{editorUiTextV1(getLang(), 'ReconciliationTable_eebd10d8')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_035b8347')}</p>
                    <p>
                      <strong className="text-cyan-400">{editorUiTextV1(getLang(), 'ReconciliationTable_b1442769')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_7dffe723')}</p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-border">
                    <h5 className="mb-1 font-medium text-text-primary">{editorUiTextV1(getLang(), 'ReconciliationTable_25b37d5c')}</h5>
                    <div className="space-y-2 text-text-secondary">
                      <p>
                        <strong className="text-green-400">{editorUiTextV1(getLang(), 'ReconciliationTable_345e0b88')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_37143e94')}</p>
                      <p>
                        <strong className="text-blue-400">{editorUiTextV1(getLang(), 'ReconciliationTable_74ae95f8')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_44852d78')}</p>
                      <p>
                        <strong className="text-purple-400">{editorUiTextV1(getLang(), 'ReconciliationTable_65eaf0cf')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_0e08aa00')}</p>
                      <p>
                        <strong className="text-gray-400">{editorUiTextV1(getLang(), 'ReconciliationTable_5a54eb2b')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_d46b4944')}</p>
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-border bg-purple-500/10 p-2 rounded">
                    <p className="text-text-secondary">
                      <strong className="text-purple-400">{editorUiTextV1(getLang(), 'ReconciliationTable_5f8bc63f')}</strong>
                      {editorUiTextV1(getLang(), 'ReconciliationTable_d1a7689c')}</p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-border bg-amber-500/10 p-2 rounded">
                    <p className="text-text-secondary">
                      <strong className="text-amber-400">{editorUiTextV1(getLang(), 'ReconciliationTable_1d67ed93')}</strong>
                      {editorUiTextV1(getLang(), 'ReconciliationTable_b7043d59')}<strong>{editorUiTextV1(getLang(), 'ReconciliationTable_ca2ccb69')}</strong>{editorUiTextV1(getLang(), 'ReconciliationTable_923279fd')}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-3">
        {/* Sections */}
        {sections.length > 0 ? (
          <div className="space-y-2">
            {sections.map(renderSection)}
          </div>
        ) : (
          <div className="py-4 text-center text-text-muted">
            <p className="text-sm">{editorUiTextV1(getLang(), 'ReconciliationTable_35ac0902')}</p>
            <p className="text-xs mt-1">{editorUiTextV1(getLang(), 'ReconciliationTable_dfb0f8aa')}</p>
          </div>
        )}

        {/* Action Bar */}
        {sections.length > 0 && (
          <div className="mt-4 pt-3 border-t border-amber-500/20">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs text-text-muted">
                {editorUiTextV1(getLang(), 'ReconciliationTable_59f6c836')}<strong className="text-text-primary">{getTotalChangedCount()}</strong> /
                {sections.reduce((sum, s) => sum + s.items.length, 0)} {editorUiTextV1(getLang(), 'ChapterEditorToolbar_49ccde43')}</div>

              {/* Quick Actions */}
              <div className="flex gap-2">
                <button
                  onClick={() => handleGlobalAction('confirm-all')}
                  className="px-2 py-1 text-xs rounded bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
                  title={editorUiTextV1(getLang(), 'ReconciliationTable_45572cef')}
                >
                  {editorUiTextV1(getLang(), 'ReconciliationTable_084977c8')}</button>
                <button
                  onClick={() => handleGlobalAction('apply-all')}
                  className="px-2 py-1 text-xs rounded bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                  title={editorUiTextV1(getLang(), 'ReconciliationTable_7ad035d8')}
                >
                  {editorUiTextV1(getLang(), 'ReconciliationTable_970783bd')}</button>
                <button
                  onClick={() => handleGlobalAction('dismiss-all')}
                  className="px-2 py-1 text-xs rounded bg-gray-500/10 text-gray-400 hover:bg-gray-500/20 transition-colors"
                  title={editorUiTextV1(getLang(), 'ReconciliationTable_ced2542d')}
                >
                  {editorUiTextV1(getLang(), 'ReconciliationTable_712f5f70')}</button>
              </div>
            </div>

            {saveError && <p role="alert" className="text-xs text-red-400">{saveError}</p>}
            {/* Save & Reset */}
            <div className="flex items-center justify-between">
              <button
                onClick={handleReset}
                disabled={!hasUnsavedChanges}
                className="flex items-center gap-1 px-3 py-1.5 text-xs rounded border border-border text-text-muted hover:text-text-secondary hover:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Undo2 className="w-3 h-3" />
                {editorUiTextV1(getLang(), 'ReconciliationTable_816cfb8d')}</button>

              <button
                onClick={handleSave}
                disabled={!hasUnsavedChanges || isSaving}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs rounded bg-accent text-white hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {editorUiTextV1(getLang(), 'ChapterEditorHeader_917b1c1f')}</>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    {editorUiTextV1(getLang(), 'ReconciliationTable_ecf0ea01')}{getTotalChangedCount() > 0 && (
                      <span className="px-1.5 py-0.5 bg-white/20 rounded">
                        {getTotalChangedCount()}
                      </span>
                    )}
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 bg-bg-surface border-t border-amber-500/20 text-xs text-text-muted">
        <div className="flex items-center justify-between">
          <span>{editorUiTextV1(getLang(), 'ReconciliationTable_a6330ec4')}{new Date(reconciliation.generatedAt).toLocaleString(getLang())}</span>
          {reconciliation.proposedOutlineSummary && (
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-blue-400" />
              {editorUiTextV1(getLang(), 'ReconciliationTable_0eedcd75')}</span>
          )}
        </div>
      </div>
    </div>
  )
}

export default ReconciliationTable
