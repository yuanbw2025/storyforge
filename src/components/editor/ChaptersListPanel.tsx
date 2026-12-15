/**
 * 章节管理面板 — 合并原"章节列表"+"细纲"+"正文"为一体
 *
 * 左侧栏：按卷或未分卷区段展示章节（从 outlineNodes 读取）
 * 右侧编辑区：场景细纲 + 正文编辑器
 */
import { useState, useEffect, useMemo, useRef } from 'react'
import { ChevronDown, ChevronRight, Search } from 'lucide-react'
import { useOutlineStore } from '../../stores/outline'
import { useChapterStore } from '../../stores/chapter'
import { useWorldGroupStore } from '../../stores/world-group'
import { useCharacterStore } from '../../stores/character'
import PanelLayout from '../shared/PanelLayout'
import ScenePanel from '../outline/ScenePanel'
import ChapterEditor from './ChapterEditor'
import FindReplacePanel from './FindReplacePanel'
import { buildBestChapterByOutlineMap } from '../../lib/chapters/selectors'
import { groupOutlineChaptersByTopLevelVolume } from '../../lib/outline/canonical-outline-walk'
import type { Project, ChapterStatus } from '../../lib/types'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useToast } from '../shared/Toast'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

interface Props {
  project: Project
  /** 外部指定要打开的 outlineNodeId（从大纲跳转过来） */
  initialNodeId?: number | null
  onOpenDetailedOutline?: (nodeId: number) => void
}

const STATUS_LABELS: Record<ChapterStatus, string> = {
  outline:  '仅大纲',
  draft:    '初稿',
  revised:  '已修改',
  polished: '已润色',
  final:    '定稿',
}

const STATUS_DOT: Record<ChapterStatus, string> = {
  outline:  'bg-text-muted/40',
  draft:    'bg-warning',
  revised:  'bg-info',
  polished: 'bg-accent',
  final:    'bg-success',
}

export default function ChaptersListPanel({ project, initialNodeId, onOpenDetailedOutline }: Props) {
  const { nodes, loadAll: loadOutline } = useOutlineStore()
  const { chapters, loadAll: loadChapters } = useChapterStore()
  const activeGroupId = useWorldGroupStore(state => state.activeGroupId)
  const loadCharacters = useCharacterStore(state => state.loadAll)
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(initialNodeId ?? null)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [showFindReplace, setShowFindReplace] = useState(false)
  const selectionRevision = useRef(0)
  const currentProjectId = useRef(project.id)
  currentProjectId.current = project.id
  const toast = useToast()
  const selectNode = async (nodeId: number) => {
    const revision = ++selectionRevision.current
    if (nodeId === selectedNodeId) return
    const sourceProjectId = project.id
    try {
      await flushPendingEditsV1()
      if (revision === selectionRevision.current && currentProjectId.current === sourceProjectId) setSelectedNodeId(nodeId)
    } catch (error) {
      toast.error(`切换前保存失败：${error instanceof Error ? error.message : '修改已保留，请重试。'}`)
    }
  }

  useEffect(() => {
    loadOutline(project.id!)
    loadChapters(project.id!)
    loadCharacters(project.id!)
  }, [project.id, loadOutline, loadChapters, loadCharacters])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'f') return
      event.preventDefault()
      setShowFindReplace(true)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // 外部传入的 initialNodeId 变化时同步
  useEffect(() => {
    if (initialNodeId != null) {
      selectionRevision.current += 1
      setSelectedNodeId(initialNodeId)
    }
  }, [initialNodeId])

  // 按卷或未分卷区段展示章节（从 outlineNodes 读取）
  const chapterGroups = useMemo(() => groupOutlineChaptersByTopLevelVolume(nodes), [nodes])
  const chapterByOutline = useMemo(() => buildBestChapterByOutlineMap(chapters), [chapters])

  // 自动展开包含选中章节的展示区段
  useEffect(() => {
    if (selectedNodeId == null) return
    for (const grp of chapterGroups) {
      if (grp.chapters.some(c => c.id === selectedNodeId)) {
        setExpandedGroups(prev => new Set([...prev, grp.key]))
        break
      }
    }
  }, [selectedNodeId, chapterGroups])

  // 自动选中第一个章节
  useEffect(() => {
    if (selectedNodeId != null) return
    for (const grp of chapterGroups) {
      if (grp.chapters.length > 0) {
        setSelectedNodeId(grp.chapters[0].id!)
        return
      }
    }
  }, [chapterGroups, selectedNodeId])

  const toggleGroup = (groupKey: string) => {
    setExpandedGroups(prev => {
      const s = new Set(prev)
      if (s.has(groupKey)) s.delete(groupKey)
      else s.add(groupKey)
      return s
    })
  }

  // 选中章节的信息
  const selectedNode = nodes.find(n => n.id === selectedNodeId)
  useInitialRecordTarget(initialNodeId, selectedNode?.id === initialNodeId)
  const totalChapters = chapterGroups.reduce((sum, g) => sum + g.chapters.length, 0)
  const totalWords = chapters.reduce((sum, c) => sum + (c.wordCount || 0), 0)

  // ── 侧栏 ──

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* 统计 */}
      <div className="px-3 py-2 text-[10px] text-text-muted border-b border-border">
        共 {totalChapters} 章 · {totalWords.toLocaleString()} 字
        <p className="mt-1">新增、删除与调整章节顺序，请到「大纲与章纲」。</p>
      </div>

      {/* 按卷或未分卷区段展示章节 */}
      <div className="flex-1 overflow-y-auto">
        {chapterGroups.length === 0 ? (
          <div className="text-center py-8 text-text-muted text-xs px-3">
            还没有章节。先在「大纲」里添加章节。
          </div>
        ) : (
          chapterGroups.map(grp => {
            const groupExpanded = expandedGroups.has(grp.key)
            return (
              <div key={grp.key}>
                {/* 卷标题 */}
                <button
                  onClick={() => toggleGroup(grp.key)}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 text-left text-xs font-medium text-text-secondary hover:bg-bg-hover border-b border-border/50"
                >
                  {groupExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  <span className="truncate flex-1">{grp.volume?.title ?? '未分卷章节'}</span>
                  <span className="text-text-muted">{grp.chapters.length}</span>
                </button>

                {/* 章节列表 */}
                {groupExpanded && grp.chapters.map((ch, idx) => {
                  const active = selectedNodeId === ch.id
                  const chRec = ch.id != null ? chapterByOutline.get(ch.id) : undefined
                  const status = chRec?.status || 'outline'
                  const wc = chRec?.wordCount || 0
                  return (
                    <button
                      key={ch.id}
                      {...initialRecordTargetAttributes(ch.id === initialNodeId, ch.id)}
                      onClick={() => void selectNode(ch.id!)}
                      className={`w-full flex items-center gap-2 px-3 py-1.5 text-left transition-all ${
                        active
                          ? 'bg-accent/10 border-l-2 border-accent'
                          : 'hover:bg-bg-hover border-l-2 border-transparent'
                      } ${ch.id === initialNodeId ? INITIAL_RECORD_TARGET_CLASS : ''}`}
                    >
                      <span className="text-[10px] text-text-muted w-4 shrink-0 text-right">{idx + 1}</span>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[status]}`}
                        title={STATUS_LABELS[status]} />
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs truncate ${active ? 'text-accent font-medium' : 'text-text-primary'}`}>
                          {ch.title}
                        </p>
                        <div className="flex items-center gap-1.5">
                          {wc > 0 && (
                            <span className="text-[9px] text-text-muted">{wc.toLocaleString()} 字</span>
                          )}
                          {chRec?.summary && (
                            <span className="text-[9px] text-accent/60" title={chRec.summary}>📝</span>
                          )}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )
          })
        )}
      </div>
    </div>
  )

  // ── 右侧编辑区 ──

  return (
    <PanelLayout
      project={project}
      layoutKind="chapters"
      mobileStack
      sidebar={sidebarContent}
      sidebarTitle="📖 章节"
      defaultWidth={200}
      minWidth={150}
      maxWidth={320}
      className="h-[calc(100vh-8rem)]"
    >
      {selectedNode ? (
        <div className="h-full flex flex-col">
          <div className="px-4 pt-4">
            <div className="mb-2 flex justify-end">
              <button
                onClick={() => setShowFindReplace(value => !value)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs transition-colors ${
                  showFindReplace
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-border bg-bg-elevated text-text-secondary hover:text-text-primary'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                查找替换
              </button>
            </div>
            {showFindReplace && (
              <FindReplacePanel
                key={`${project.id}:${project.activeWorkId}:${project.activeWorldId}:${activeGroupId}`}
                projectId={project.id!}
                worldGroupId={project.enableMultiWorld ? activeGroupId : null}
                chapters={chapters}
                outlineNodes={nodes}
                selectedOutlineNodeId={selectedNodeId}
                onSelectOutlineNode={setSelectedNodeId}
                onClose={() => setShowFindReplace(false)}
              />
            )}
          </div>
          {/* 场景细纲（可折叠） */}
          <div className="px-4 pt-2 pb-2">
            {onOpenDetailedOutline && <button type="button" className="mb-2 text-xs text-accent" onClick={() => onOpenDetailedOutline(selectedNode.id!)}>查看本章细纲</button>}
            <ScenePanel
              key={`${project.id}:${project.activeWorkId}:${selectedNode.id}`}
              project={project}
              outlineNodeId={selectedNode.id!}
              chapterTitle={selectedNode.title}
              chapterSummary={selectedNode.summary}
            />
          </div>

          {/* 正文编辑器 — key 按章节隔离：切章强制重挂载，AI 生成态/草稿不跨章串台（bug G5） */}
          <div className="flex-1 min-h-0">
            <ChapterEditor key={selectedNode.id} project={project} outlineNodeId={selectedNode.id!} />
          </div>
        </div>
      ) : (
        <div className="h-full flex flex-col items-center justify-center text-text-muted gap-3">
          <div className="text-4xl opacity-20">📝</div>
          <p className="text-sm">
            {totalChapters > 0
              ? '从左侧选择一个章节开始写作'
              : '先在「大纲」里生成章节，然后回来写作'}
          </p>
        </div>
      )}
    </PanelLayout>
  )
}
