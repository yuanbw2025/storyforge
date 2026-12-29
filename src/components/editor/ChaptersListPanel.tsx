import { getLongformNavigation } from '../../i18n/longform-navigation'
import { useNovelLabels } from './AndroidNovelChrome'
import { lastPlace, rememberChapter, writingOwner } from '../../lib/workspace/android-writing-place'
import { androidBuild, AndroidManuscript } from './AndroidManuscript'
import type { ReactNode } from 'react'
import { shortNovelDefaultTitleV1 } from '../../lib/short-novel/defaults'
import { useActiveWork } from '../../hooks/useActiveWork'
import { shortNovelCardForLocaleV1 } from '../../i18n/short-novel'
import { editorToastNoticeV1, editorNoticeV1, editorFailureNoticeV1 } from '../../i18n/editor-ui'
import { editorUiTextV1 } from '../../i18n/editor-ui'
import type { LangCode } from '../../i18n/catalog'
import { getLang, useTranslation } from '../../i18n'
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
import { buildBestChapterByOutlineMap, chapterContentWordCount } from '../../lib/chapters/selectors'
import { groupOutlineChaptersByTopLevelVolume, walkOutlineChaptersInCanonicalOrder } from '../../lib/outline/canonical-outline-walk'
import type { Project, ChapterStatus } from '../../lib/types'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useToast } from '../shared/Toast'
import { INITIAL_RECORD_TARGET_CLASS, initialRecordTargetAttributes, useInitialRecordTarget } from '../shared/initial-record-target'

interface Props {
  onStartOutline?: () => void
  androidAssist?: ReactNode
  androidShortTask?: ReactNode
  onAndroidSelect?: (nodeId: number) => void
  project: Project
  /** 外部指定要打开的 outlineNodeId（从大纲跳转过来） */
  initialNodeId?: number | null
  onOpenDetailedOutline?: (nodeId: number) => void
}

const STATUS_LABELS = (ownedLocale: LangCode): Record<ChapterStatus, string> => ({
  outline:  editorUiTextV1(ownedLocale, 'ChapterEditorHeader_0db41c9d'),
  draft:    editorUiTextV1(ownedLocale, 'ChapterEditorHeader_32820769'),
  revised:  editorUiTextV1(ownedLocale, 'ChapterEditorHeader_682d211b'),
  polished: editorUiTextV1(ownedLocale, 'ChapterEditorHeader_9989106e'),
  final:    editorUiTextV1(ownedLocale, 'ChapterEditorHeader_d30238cc'),
})

const STATUS_DOT: Record<ChapterStatus, string> = {
  outline:  'bg-text-muted/40',
  draft:    'bg-warning',
  revised:  'bg-info',
  polished: 'bg-accent',
  final:    'bg-success',
}

export default function ChaptersListPanel({ project, initialNodeId, onOpenDetailedOutline, onStartOutline, androidAssist, androidShortTask, onAndroidSelect }: Props) {
  const activeWork = useActiveWork(project)
  useTranslation()

  const { nodes, loadedScope, loadAll: loadOutline } = useOutlineStore()
  const { chapters, loadAll: loadChapters } = useChapterStore()
  const activeGroupId = useWorldGroupStore(state => state.activeGroupId)
  const loadCharacters = useCharacterStore(state => state.loadAll)
  const mobile = androidBuild && (androidAssist != null || !!onAndroidSelect)
  const owner = mobile && activeWork?.id === project.activeWorkId ? writingOwner(activeWork) : ''
  const ready = !mobile || (activeWork?.id === project.activeWorkId && activeWork?.projectId === project.id
    && loadedScope?.projectId === project.id && loadedScope?.workId === project.activeWorkId)
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(initialNodeId ?? null)
  const labels = useNovelLabels()
  const [query, setQuery] = useState('')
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
      if (revision === selectionRevision.current && currentProjectId.current === sourceProjectId) {
        setQuery('')
        setSelectedNodeId(nodeId)
        if (mobile) onAndroidSelect?.(nodeId)
      }
    } catch (error) {
      toast.error(editorToastNoticeV1(editorNoticeV1('ChaptersListPanel_370f39d5', { p0: error instanceof Error ? editorFailureNoticeV1(error) : editorNoticeV1('ChaptersListPanel_54b064da') }), getLang))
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
  const chapterOrdinals = useMemo(() => new Map(walkOutlineChaptersInCanonicalOrder(nodes).chapters.map(item => [item.outlineNode.id, item.ordinal])), [nodes])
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
    if (!ready || selectedNodeId != null) return
    const recent = lastPlace(owner)
    if (recent.node && chapterGroups.length) {
      if (chapterGroups.some(g => g.chapters.some(c => c.id === recent.node && c.createdAt === recent.nodeCreated))) {
        setSelectedNodeId(recent.node)
      }
      return
    }
    for (const grp of chapterGroups) {
      if (grp.chapters.length > 0) {
        setSelectedNodeId(grp.chapters[0].id!)
        return
      }
    }
  }, [chapterGroups, selectedNodeId, owner, mobile, ready])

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
  useEffect(() => {
    if (ready && owner && selectedNode?.id) rememberChapter(owner, selectedNode.id, selectedNode.createdAt)
  }, [owner, ready, selectedNode?.id, selectedNode?.createdAt])
  useInitialRecordTarget(initialNodeId, selectedNode?.id === initialNodeId)
  const totalChapters = chapterGroups.reduce((sum, g) => sum + g.chapters.length, 0)
  const totalWords = chapters.reduce((sum, c) => sum + (c.wordCount || 0), 0)

  // ── 侧栏 ──

  const search = mobile && totalChapters >= 5 ? query.trim().toLowerCase() : ''
  const visibleGroups = !search ? chapterGroups : chapterGroups.filter(group =>
    group.volume?.title.toLowerCase().includes(search) || group.chapters.some(ch =>
      ch.title.toLowerCase().includes(search) || String(chapterOrdinals.get(ch.id)) === search))
  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* 统计 */}
      <div className="px-3 py-2 text-[10px] text-text-muted border-b border-border">
        {editorUiTextV1(getLang(), 'editorChapterCount', { count: totalChapters })}{' · '}{editorUiTextV1(getLang(), 'editorCharacterCount', { count: totalWords })}
        {!onAndroidSelect && <p className="mt-1">{editorUiTextV1(getLang(), 'ChaptersListPanel_5875fae7')}</p>}
      </div>

      {mobile && totalChapters >= 5 && <input type="search" className="an-search"
        aria-label={labels.find} placeholder={labels.find} value={query} onChange={e => setQuery(e.currentTarget.value)} />}
      {/* 按卷或未分卷区段展示章节 */}
      <div className="flex-1 overflow-y-auto">
        {chapterGroups.length === 0 ? (
          <div className="text-center py-8 text-text-muted text-xs px-3">
            {editorUiTextV1(getLang(), 'ChaptersListPanel_9ad10dea')}</div>
        ) : (
          visibleGroups.length === 0 ? <p className="p-4 text-sm" role="status">{labels.empty}</p> :
          visibleGroups.map(grp => {
            const groupExpanded = !!search || expandedGroups.has(grp.key)
            const groupHasContent = grp.chapters.some(chapter => {
              const record = chapter.id == null ? undefined : chapterByOutline.get(chapter.id)
              return Boolean(chapter.summary.trim()) || Boolean(record && chapterContentWordCount(record) > 0)
            })
            const groupTitle = grp.volume
              ? activeWork?.novelProfile === 'short' ? shortNovelDefaultTitleV1(getLang(), activeWork, grp.volume, 0, groupHasContent) : grp.volume.title
              : editorUiTextV1(getLang(), 'ChaptersListPanel_3d4f0aa2')
            return (
              <div key={grp.key}>
                {/* 卷标题 */}
                <button
                  aria-expanded={mobile ? groupExpanded : undefined} disabled={!!search}
                  onClick={() => toggleGroup(grp.key)}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 text-left text-xs font-medium text-text-secondary hover:bg-bg-hover border-b border-border/50"
                >
                  {groupExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  <span className="truncate flex-1">{groupTitle}</span>
                  <span className="text-text-muted">{grp.chapters.length}</span>
                </button>

                {/* 章节列表 */}
                {groupExpanded && grp.chapters.map((ch, idx) => {
                  if (search && !groupTitle.toLowerCase().includes(search) && !ch.title.toLowerCase().includes(search)
                    && String(chapterOrdinals.get(ch.id)) !== search) return null
                  const active = selectedNodeId === ch.id
                  const chRec = ch.id != null ? chapterByOutline.get(ch.id) : undefined
                  const status = chRec?.status || 'outline'
                  const wc = chRec?.wordCount || 0
                  return (
                    <button
                      key={ch.id}
                      aria-current={mobile && active ? 'page' : undefined}
                      {...initialRecordTargetAttributes(ch.id === initialNodeId, ch.id)}
                      onClick={() => void selectNode(ch.id!)}
                      className={`w-full flex items-center gap-2 px-3 py-1.5 text-left transition-all ${
                        active
                          ? 'bg-accent/10 border-l-2 border-accent'
                          : 'hover:bg-bg-hover border-l-2 border-transparent'
                      } ${!mobile && ch.id === initialNodeId ? INITIAL_RECORD_TARGET_CLASS : ''}`}
                    >
                      <span className="text-[10px] text-text-muted w-4 shrink-0 text-right">{idx + 1}</span>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[status]}`}
                        title={STATUS_LABELS(getLang())[status]} />
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs truncate ${active ? 'text-accent font-medium' : 'text-text-primary'}`}>
                          {activeWork?.novelProfile === 'short' ? shortNovelDefaultTitleV1(getLang(), activeWork, ch, chapterOrdinals.get(ch.id) ?? idx + 1, Boolean(chRec && chapterContentWordCount(chRec) > 0)) : ch.title}
                        </p>
                        <div className="flex items-center gap-1.5">
                          {wc > 0 && (
                            <span className="text-[9px] text-text-muted">{wc.toLocaleString(getLang())} {editorUiTextV1(getLang(), 'ChapterEditor_c55038b2')}</span>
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

  const chapterTools = selectedNode && (
    <>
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
            {editorUiTextV1(getLang(), 'ChaptersListPanel_d688f871')}</button>
        </div>
        {showFindReplace && (
          <FindReplacePanel
            key={`${project.id}:${project.activeWorkId}:${project.activeWorldId}:${activeGroupId}`}
            projectId={project.id!}
            worldGroupId={project.enableMultiWorld ? activeGroupId : null}
            chapters={chapters}
            outlineNodes={nodes}
            selectedOutlineNodeId={selectedNodeId}
            onSelectOutlineNode={mobile ? id => void selectNode(id) : setSelectedNodeId}
            onClose={() => setShowFindReplace(false)}
          />
        )}
      </div>
      {/* 场景细纲（可折叠） */}
      <div className="px-4 pt-2 pb-2">
        {onOpenDetailedOutline && <button type="button" className="mb-2 text-xs text-accent" onClick={() => onOpenDetailedOutline(selectedNode.id!)}>{editorUiTextV1(getLang(), 'ChaptersListPanel_cb97f531')}</button>}
        <ScenePanel
          key={`${project.id}:${project.activeWorkId}:${selectedNode.id}`}
          project={project}
          outlineNodeId={selectedNode.id!}
          chapterTitle={selectedNode.title}
          chapterSummary={activeWork?.novelProfile === 'short' ? shortNovelCardForLocaleV1(getLang(), selectedNode.summary) : selectedNode.summary}
        />
      </div>
    </>
  )

  if (!ready) return null
  if (mobile && !totalChapters && onStartOutline) {
    return <div className="an-missing an-empty-chapters">
      <p>{editorUiTextV1(getLang(), 'ChaptersListPanel_9e0bbfaf')}</p>
      <button type="button" onClick={onStartOutline}>
        {getLongformNavigation().steps.find(step => step.modules[0][0] === 'outline')?.label}
      </button>
    </div>
  }
  if (mobile && !selectedNode && totalChapters > 0 && (initialNodeId != null || lastPlace(owner).node)) {
    return <div className="an-missing">
      <p role="status">{getLang() === 'zh-CN' ? '上次的章节已不可用，请重新选择章节。' : 'Chapter unavailable. Choose a chapter to continue.'}</p>
      <div className="an-directory">{sidebarContent}</div>
    </div>
  }
  if (mobile && selectedNode?.id != null) {
    const record = chapterByOutline.get(selectedNode.id)
    const title = activeWork?.novelProfile === 'short'
      ? shortNovelDefaultTitleV1(getLang(), activeWork, selectedNode, chapterOrdinals.get(selectedNode.id) ?? 1, Boolean(record && chapterContentWordCount(record)))
      : selectedNode.title
    return (
      <AndroidManuscript scope={owner ? `${owner}.${selectedNode.id}.${selectedNode.createdAt}` : ''} title={title} workTitle={activeWork?.title}
        directory={sidebarContent} tools={chapterTools} assist={androidAssist} shortTask={androidShortTask}>
        <ChapterEditor onOpenDetailedOutline={onOpenDetailedOutline} key={selectedNode.id} project={project} outlineNodeId={selectedNode.id} />
      </AndroidManuscript>
    )
  }

  return (
    <PanelLayout
      project={project}
      layoutKind="chapters"
      mobileStack
      sidebar={sidebarContent}
      sidebarTitle={editorUiTextV1(getLang(), 'ChaptersListPanel_e22289f8')}
      defaultWidth={200}
      minWidth={150}
      maxWidth={320}
      className="h-[calc(100vh-8rem)]"
    >
      {selectedNode ? (
        <div className="h-full flex flex-col">
          {chapterTools}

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
              ? editorUiTextV1(getLang(), 'ChaptersListPanel_e4d21e9b')
              : editorUiTextV1(getLang(), 'ChaptersListPanel_9e0bbfaf')}
          </p>
        </div>
      )}
    </PanelLayout>
  )
}
