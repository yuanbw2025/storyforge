import { androidBuild, useNovelBack } from '../components/editor/AndroidManuscript'
import { useProjectMessageState as useRemainingMessageState } from "../i18n/project-message-state"
import { getLang } from '../i18n'
import { ProjectCopyText } from '../i18n/project-copy-value'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../i18n/project-message-state'
import { useProjectCopy as useSfDisplayCopy } from "../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy} from "../i18n/project-copy-browser"
import { useProjectCopy as useSfProjectCopy3 } from "../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../i18n/project-copy-react"
import { AuthorRecordSaveScopeV1 } from '../components/shared/AuthorRecordSaveScope'
import { createPortal } from 'react-dom'
import ExtensionSurface from '../components/extensions/ExtensionOutlet'
import { canonicalPowerModule } from '../lib/workspace/module-alias'
import { resolveLongformChapterNavigationV1, type LongformChapterModuleV1 } from '../lib/authoring/longform-chapter-navigation'
import ShortNovelHistory from '../components/short-novel/ShortNovelHistory'
import LongformCompletion from '../components/longform/LongformCompletion'
import { worldModulePath } from '../components/world-engine/navigation'
import { useCallback, useEffect, useRef, useState, useMemo, lazy, Suspense, Fragment } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { useProjectStore } from '../stores/project'
import { useWorldviewStore } from '../stores/worldview'
import { useCharacterStore } from '../stores/character'
import { useOutlineStore } from '../stores/outline'
import { useChapterStore } from '../stores/chapter'
import { useForeshadowStore } from '../stores/foreshadow'
import { useGeographyStore } from '../stores/project-singletons'
import { useHistoryStore } from '../stores/project-singletons'
import { useCreativeRulesStore } from '../stores/project-singletons'
import { useCharacterRelationStore } from '../stores/character-relation'
import { useReferenceStore } from '../stores/reference'
import { useEmotionBeatStore } from '../stores/emotion-beat'
import { useAutoBackup } from '../hooks/useAutoBackup'
import { useGistAutoBackup } from '../hooks/useGistAutoBackup'
import { MessageSquare, PanelRight } from 'lucide-react'
import type { SidebarModule } from '../components/layout/sidebar-tree'
import ContentTypeBadge from '../components/layout/ContentTypeBadge'
import { getModuleContentType, MODULE_CONTENT_TYPES } from '../components/layout/sidebar-tree'
import PropertiesPanel from '../components/layout/PropertiesPanel'
import ProjectInfoPanel from '../components/project/ProjectInfoPanel'
const ReferencePanel = lazy(() => import('../components/project/ReferencePanel'))
const SettingsPage = lazy(() => import('../components/settings/SettingsPage'))
const UsageStatsPage = lazy(() => import('../components/settings/UsageStatsPage'))
const VersionHistoryPanel = lazy(() => import('../components/system/VersionHistoryPanel'))
const ImportDocPanel = lazy(() => import('../components/system/ImportDocPanel'))
const PromptManagerPanel = lazy(() => import('../components/settings/prompt/PromptManagerPanel'))
const NodeAuthoringWorkspace = lazy(() => import('../components/node-authoring/NodeAuthoringWorkspace'))
const RagLibraryPanel = lazy(() => import('../components/retrieval/RagLibraryPanel'))
const DataManagementPanel = lazy(() => import('../components/data/DataManagementPanel'))
const WorldRulesPanel = lazy(() => import('../components/worldview/WorldRulesPanel'))
const StoryCorePanel = lazy(() => import('../components/worldview/StoryCorePanel'))
const WorldviewOriginPanel = lazy(() => import('../components/worldview/WorldviewOriginPanel'))
const WorldviewNaturalPanel = lazy(() => import('../components/worldview/WorldviewNaturalPanel'))
const WorldviewHumanityPanel = lazy(() => import('../components/worldview/WorldviewHumanityPanel'))
const CharacterPanel = lazy(() => import('../components/character/CharacterPanel'))
const CharacterMainPanel = lazy(() => import('../components/character/CharacterMainPanel'))
const CharacterMinorPanel = lazy(() => import('../components/character/CharacterMinorPanel'))
const CharacterNPCPanel = lazy(() => import('../components/character/CharacterNPCPanel'))
const CharacterExtraPanel = lazy(() => import('../components/character/CharacterExtraPanel'))
const OutlinePanel = lazy(() => import('../components/outline/OutlinePanel'))
const DetailedOutlinePanel = lazy(() => import('../components/outline/DetailedOutlinePanel'))
const ChaptersListPanel = lazy(() => import('../components/editor/ChaptersListPanel'))
const ForeshadowPanel = lazy(() => import('../components/foreshadow/ForeshadowPanel'))
const StyleLearningPanel = lazy(() => import('../components/style/StyleLearningPanel'))
const PlacesWorkspace = lazy(() => import('../components/location/PlacesWorkspace'))
import type { PlacesTab } from '../components/location/PlacesWorkspace'
const HistoryPanel = lazy(() => import('../components/history/HistoryPanel'))
const CreativeRulesPanel = lazy(() => import('../components/rules/CreativeRulesPanel'))
const CharacterRelationPanel = lazy(() => import('../components/relations/CharacterRelationPanel'))
const StatePanel = lazy(() => import('../components/state/StatePanel'))
const StoryArcPanel = lazy(() => import('../components/outline/StoryArcPanel'))
const CharacterDrivenPlotPanel = lazy(() => import('../components/outline/CharacterDrivenPlotPanel'))
const InspirationPanel = lazy(() => import('../components/project/InspirationPanel'))
const InventoryPanel = lazy(() => import('../components/items/InventoryPanel'))
const FactLibraryPanel = lazy(() => import('../components/facts/FactLibraryPanel'))
const StoryTimelinePanel = lazy(() => import('../components/timeline/StoryTimelinePanel'))
const CultivationProgressPanel = lazy(() => import('../components/cultivation/CultivationProgressPanel'))
const SceneVerifyPanel = lazy(() => import('../components/scene/SceneVerifyPanel'))
const WorldGroupOverview = lazy(() => import('../components/world-group/WorldGroupOverview'))
const GlobalReplacePanel = lazy(() => import('../components/tools/GlobalReplacePanel'))
const ChatCopilotPanel = lazy(() => import('../components/agent/ChatCopilotPanel'))
import { useLocationStore } from '../stores/location'
import { useWorldGroupStore } from '../stores/world-group'
import { resolveScopeLike } from '../lib/workspace/scope'
import {
  isImpactHandoffRouteModuleV2,
  parseImpactHandoffV2,
  type ImpactHandoffV2,
} from '../lib/consistency/impact-handoff'
import {
  type CurrentImpactHandoffTargetV2,
} from '../lib/agent/run/impact-handoff-durable'
import {
  beginImpactManualCorrectionV1,
  completeImpactManualCorrectionV1,
} from '../lib/agent/run/impact-manual-correction-durable'
import { executeImpactPostCorrectionReplanV1 } from '../lib/agent/run/impact-post-correction-replan-durable'
import { flushPendingEditsV1 } from '../lib/authoring/pending-edit-coordinator'
import { useToast } from '../components/shared/Toast'
import { useActiveWork } from '../hooks/useActiveWork'
import WorkKindBadge from '../components/work/WorkKindBadge'
import { WorldSettingsLayoutProvider } from '../components/longform/WorldSettingsLayout'
import { effectiveNovelProfile, effectiveWorkKind } from '../lib/workspace/work-kind'

import LongformLayout from '../components/longform/LongformLayout'
import { LONGFORM_SECTIONS, LONGFORM_SETTINGS, LONGFORM_VERSIONS, longformWorkspacePath, sectionForModule, type LongformSection, type LongformMode } from '../components/longform/navigation'
import { useMountedProjectSection } from '../lib/workspace/mounted-project-section'
import { MarkdownProjectScope } from '../lib/editor/mounted-markdown-source'
const LongformWorlds = lazy(() => import('../components/longform/LongformWorlds'))

export default function WorkspacePage({ embeddedProjectId, embeddedModule, embeddedToolsTarget }: { embeddedProjectId?: number; embeddedModule?: SidebarModule; embeddedToolsTarget?: HTMLElement | null } = {}) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const routeParams = useParams()
  const projectId = embeddedProjectId != null ? String(embeddedProjectId) : routeParams.projectId
  const location = useLocation()
  const routerNavigate = useNavigate()
  const navigate = useCallback((path:string, options?:{replace?:boolean}) => {
    const match = path.match(/^\/workspace\/(\d+)\?(.*)$/)
    if (embeddedProjectId && match && Number(match[1]) === embeddedProjectId) {
      const params = new URLSearchParams(match[2])
      return routerNavigate(worldModulePath(match[1], params.get('module') ?? 'info', params), options)
    }
    return routerNavigate(path, options)
  }, [routerNavigate, embeddedProjectId])
  const toast = useToast()
  const { loadProject, projects, currentProjectId } = useProjectStore()
  const rawModule = embeddedModule ?? new URLSearchParams(location.search).get('module')
  const initialModule = canonicalPowerModule(rawModule)
  const initialSidebarModule = initialModule && Object.prototype.hasOwnProperty.call(MODULE_CONTENT_TYPES, initialModule)
    ? initialModule as SidebarModule
    : null
  const query = new URLSearchParams(location.search)
  const explicitSection = query.get('section')
  const longSection: LongformSection = LONGFORM_SECTIONS.some(([id]) => id === explicitSection) ? explicitSection as LongformSection : sectionForModule(initialSidebarModule ?? 'info')
  const longMode: LongformMode = query.get('mode') === 'agent' ? 'agent' : initialSidebarModule === 'visual-workflows' ? 'nodes' : 'steps'
  const [activeModule, setActiveModule] = useState<SidebarModule>(initialSidebarModule ?? 'info')
  const [loading, setLoading] = useState(true)
  const [editorNodeId, setEditorNodeId] = useState<number | null>(() => { const id = Number(query.get('chapter')); return Number.isInteger(id) && id > 0 ? id : null })
  const [showProperties, setShowProperties] = useState(false)
  const [showCopilot, setShowCopilot] = useState(false)
  const [impactHandoff, setImpactHandoff] = useState<ImpactHandoffV2 | null>(null)
  const [impactHandoffTarget, setImpactHandoffTarget] = useState<CurrentImpactHandoffTargetV2 | null>(null)
  const [impactCorrectionStatus, setImpactCorrectionStatus] = useState<'idle' | 'pending' | 'verifying' | 'completed'>('idle')
  const [impactCorrectionError, setImpactCorrectionError] = useRemainingMessageState('')
  const [impactCorrectionRecovering, setImpactCorrectionRecovering] = useState(false)
  const navigationTail = useRef<Promise<void>>(Promise.resolve())
  const activeWorldGroupId = useWorldGroupStore(state => state.activeGroupId)
  const worldGroups = useWorldGroupStore(state => state.groups)

  const afterPendingEdits = useCallback((action: () => void | Promise<void>, failureMessage: ProjectCopyText) => {
    const transition = navigationTail.current
      .catch(() => undefined)
      .then(async () => {
        await flushPendingEditsV1()
        await action()
      })
    navigationTail.current = transition
    void transition.catch(error => {
      const detail = error instanceof Error ? error.message : String(error)
      toast.error({
        diagnostic: `${failureMessage}：${detail}`,
        render: () => {
          const lang = getLang()
          return failureMessage.formatNative(lang) + (lang === 'zh-CN' ? '：' : ': ')
            + renderProjectUiMessage(preserveProjectUiMessage(error, detail))()
        },
      })
    })
  }, [toast])

  const selectModule = useCallback((module: SidebarModule) => {
    afterPendingEdits(() => {
      setImpactHandoff(null)
      setImpactHandoffTarget(null)
      setActiveModule(module)
      if (module !== 'editor') setEditorNodeId(null)
      navigate(longformWorkspacePath(String(projectId), module))
    }, new ProjectCopyText("/source_3389f17b79d2ddb6eda6bc15", '当前编辑未能保存，已阻止切换页面'))
  }, [afterPendingEdits, navigate, projectId])

  // 从 Zustand Store 中动态获取当前项目，实现全局响应式更新
  const project = useMemo(() => {
    if (!currentProjectId) return null
    return projects.find(p => p.id === currentProjectId) || null
  }, [projects, currentProjectId])
  const activeWork = useActiveWork(project)
  const isLongform = !embeddedProjectId && project?.workspacePurpose === 'independent-work' && activeWork != null && effectiveWorkKind(activeWork) === 'novel' && effectiveNovelProfile(activeWork) === 'long'
  const unsentRequest = useRef<{ scope: string; text: string } | null>(null)
  const androidNovel = androidBuild && isLongform
  useNovelBack(androidNovel && showCopilot, () => setShowCopilot(false))
  const viewedSection = longSection === 'derive' || longSection === 'community' ? longSection
    : longMode === 'agent' ? 'agent' : activeModule
  useMountedProjectSection(!loading && isLongform && project.id === Number(projectId) && activeWork.id != null
    && (!initialSidebarModule || initialSidebarModule === activeModule)
    ? { projectId: project.id, worldId: activeWork.worldId, workId: activeWork.id } : null, viewedSection)
  // Product admission also covers StoryCore and node-side settings. The compact
  // five-module layout below is a separate visual choice, not this permission.
  const resizableInputs = isLongform && activeWork.id === project?.activeWorkId && activeWork.projectId === project.id
  const changeLongSection = (section: LongformSection) => afterPendingEdits(() => {
    if (section === 'library') { navigate('/long'); return }
    const module = section === 'versions' ? 'version-history' : section === 'import' ? 'import-doc' : section === 'settings' ? 'settings' : 'info'
    setActiveModule(module)
    setShowCopilot(false)
    navigate(longformWorkspacePath(String(projectId), module, { section }))
  }, new ProjectCopyText("/source_3389f17b79d2ddb6eda6bc15", '当前编辑未能保存，已阻止切换页面'))
  const changeLongMode = (mode: LongformMode) => afterPendingEdits(() => {
    const module = mode === 'nodes' ? 'visual-workflows' : 'info'
    setActiveModule(module)
    setShowCopilot(false)
    navigate(longformWorkspacePath(String(projectId), module, { mode }))
  }, new ProjectCopyText("/source_65176f041d7407252ff68a11", '当前编辑未能保存，已阻止切换模式'))

  // 侧栏隐藏模块（多世界关闭时隐藏世界总览）。必须在所有提前 return 之前调用，
  // 否则 hook 数量在不同渲染间不一致，会报 "Rendered more hooks than..."
  const hiddenModules = useMemo(() => {
    const hidden = new Set<SidebarModule>()
    if (!project?.enableMultiWorld) hidden.add('world-overview')
    return hidden
  }, [project?.enableMultiWorld])

  useEffect(() => {
    const id = Number(new URLSearchParams(location.search).get('chapter'))
    setEditorNodeId(Number.isInteger(id) && id > 0 ? id : null)
  }, [location.search])

  // 自动定时备份（每 5 分钟本地快照）
  useAutoBackup(project?.id ?? null)
  // 云自动备份（开关开启时每 10 分钟推 GitHub Gist）
  useGistAutoBackup(project?.id ?? null)
  // 加载项目 + 所有关联数据
  useEffect(() => {
    if (initialSidebarModule) setActiveModule(initialSidebarModule)
  }, [initialSidebarModule])

  useEffect(() => {
    let active = true
    setImpactHandoff(null)
    setImpactHandoffTarget(null)
    setImpactCorrectionStatus('idle')
    setImpactCorrectionRecovering(false)
    setImpactCorrectionError('')
    const params = new URLSearchParams(location.search)
    const parsed = parseImpactHandoffV2(params.get('impactHandoff'))
    if (
      !parsed
      || project?.id == null
      || !isImpactHandoffRouteModuleV2(params.get('module'), parsed)
      || activeModule !== canonicalPowerModule(parsed.targetModule)
    ) return () => { active = false }
    void resolveScopeLike(project.id)
      .then(async scope => {
        const state = await beginImpactManualCorrectionV1({ scope, handoff: parsed })
        if (state.snapshot.projection.state === 'completed') {
          await executeImpactPostCorrectionReplanV1({ scope, handoff: parsed })
        }
        return state
      })
      .then(state => {
        if (active && state) {
          setImpactHandoff(parsed)
          setImpactHandoffTarget(state.baseline.target)
          setImpactCorrectionStatus(state.snapshot.projection.state === 'completed' ? 'completed' : 'pending')
          setImpactCorrectionRecovering(state.baseline.completionPostStateHash != null
            || ['recovering', 'running', 'verifying'].includes(state.snapshot.projection.state))
        }
      })
      .catch(error => {
        if (active) console.warn('[ImpactHandoff] 交接证据无效:', error)
      })
    return () => { active = false }
  }, [activeModule, location.search, project?.id, setImpactCorrectionError])

  const handoffChapterNodeId = useMemo(() => {
    if (!impactHandoff || impactHandoff.targetModule !== 'chapters-list') return null
    return impactHandoffTarget?.moduleRecordId ?? null
  }, [impactHandoff, impactHandoffTarget])

  useEffect(() => {
    const load = async () => {
      if (!projectId || isNaN(Number(projectId))) {
        navigate('/')
        return
      }
      setLoading(true)
      let p
      try {
        p = await loadProject(Number(projectId))
      } catch (err) {
        console.error('[Workspace] loadProject 抛错:', err)
        setLoading(false)
        return
      }
      if (!p) {
        navigate('/')
        return
      }

      // 修复:直链/刷新进入工作区时 projects 列表可能为空(没经首页加载过),
      // 导致 `project = projects.find(...)` 恒为 null、永久卡"加载中"。这里补加载项目列表。
      if (useProjectStore.getState().projects.length === 0) {
        await useProjectStore.getState().loadProjects().catch(() => {})
      }

      // 并行加载所有数据。用 allSettled:任一 store 加载失败也不连累整体、
      // 不会让 setLoading(false) 漏执行而永久卡"加载中"(健壮性,防单点 store 抛错锁死工作区)。
      const pid = p.id!
      const scope = await resolveScopeLike(pid)
      const loaders: { name: string; run: () => Promise<unknown> }[] = [
        { name: 'worldview', run: () => useWorldviewStore.getState().loadAll(scope) },
        { name: 'character', run: () => useCharacterStore.getState().loadAll(scope) },
        { name: 'outline', run: () => useOutlineStore.getState().loadAll(scope) },
        { name: 'chapter', run: () => useChapterStore.getState().loadAll(scope) },
        { name: 'foreshadow', run: () => useForeshadowStore.getState().loadAll(scope) },
        { name: 'geography', run: () => useGeographyStore.getState().loadAll(scope) },
        { name: 'history', run: () => useHistoryStore.getState().loadAll(scope) },
        { name: 'creativeRules', run: () => useCreativeRulesStore.getState().loadAll(scope) },
        { name: 'characterRelation', run: () => useCharacterRelationStore.getState().loadAll(scope) },
        { name: 'reference', run: () => useReferenceStore.getState().loadAll(scope) },
        { name: 'emotionBeat', run: () => useEmotionBeatStore.getState().loadAll(pid) },
        { name: 'location', run: () => useLocationStore.getState().loadAll(scope) },
        { name: 'worldGroup', run: () => useWorldGroupStore.getState().loadAll(scope) },
      ]
      const results = await Promise.allSettled(loaders.map(l => l.run()))
      results.forEach((r, i) => {
        if (r.status === 'rejected') console.error(`[Workspace] ${loaders[i].name} 加载失败:`, r.reason)
      })

      setLoading(false)
    }
    load()
  }, [projectId, loadProject, navigate])

  if (loading || !project || (project.activeWorkId != null && !activeWork)) {
    return (
      <div className="min-h-screen bg-bg-base flex items-center justify-center">
        <span className="text-text-muted"><SfProjectMessage3 id="/source_107449d11303ee01cfa5d80b" /></span>
      </div>
    )
  }

  const handleOpenChapterModule = (module: LongformChapterModuleV1, nodeId: number) => {
    const scope = { projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }
    afterPendingEdits(async () => {
      const target = await resolveLongformChapterNavigationV1({ scope, module, outlineNodeId: nodeId })
      setEditorNodeId(nodeId)
      setActiveModule(module)
      navigate(target)
    }, new ProjectCopyText("/source_aa6df2671de988e23698730e", '当前编辑未能保存，已阻止打开章节'))
  }
  const handleOpenChapter = (nodeId: number) => handleOpenChapterModule('chapters-list', nodeId)
  const handleOpenDetailedOutline = (nodeId: number) => handleOpenChapterModule('detailed-outline', nodeId)
  const handleOpenOutline = (nodeId: number) => handleOpenChapterModule('outline', nodeId)


  const immersiveModules = new Set<SidebarModule>([
    'chapters-list',
    'editor',
    'foreshadow',
    'visual-workflows',
  ])
  const isImmersiveModule = immersiveModules.has(activeModule)
  const copilotWorldGroupId = project.enableMultiWorld ? activeWorldGroupId : null
  const copilotWorldName = project.enableMultiWorld
    ? (worldGroups.find(group => group.id === activeWorldGroupId)?.name ?? getSfHelperCopy().text("/source_5919067f6134dd6de025adbd"))
    : getSfHelperCopy().text("/source_a323c62c3f5dee22f315b094")

  const handoffTargetLabel = impactHandoff
    ? ({
      'chapters-list': getSfHelperCopy().text("/source_ecd5bc891da7a910247456f5"),
      'fact-library': getSfHelperCopy().text("/source_8c95b60a21272ea7735a8348"),
      'state-table': getSfHelperCopy().text("/source_71365c42b05b63e5ab86c4a8"),
      inventory: getSfHelperCopy().text("/source_f479357e2e04f546c2b97439"),
      'story-arc': getSfHelperCopy().text("/source_346e8c29ab55902d2596f066"),
      'story-timeline': getSfHelperCopy().text("/source_6d526948e4a7ceb1954906c0"),
      relations: getSfHelperCopy().text("/source_0fab15eda769bf1852396036"),
      characters: getSfHelperCopy().text("/source_0d70f731767e1cccfaf2fc87"),
      'world-rules': getSfHelperCopy().text("/source_3ecb206867f8f1ebcaf3db25"),
      'worldview-origin': getSfHelperCopy().text("/source_b04616e3a0a65c3d40427716"),
      'worldview-natural': getSfHelperCopy().text("/source_e168e7898aa4e6cb73c295a4"),
      'worldview-humanity': getSfHelperCopy().text("/source_7ce491e620d417e76f651a3c"),
      'power-system': getSfHelperCopy().text("/source_f30ab531e0b5a75312864797"),
      'story-design': getSfHelperCopy().text("/source_a4b297949d88da35cc5df7a5"),
      outline: getSfHelperCopy().text("/source_dbd2d7ec9164bc7885374631"),
      'detailed-outline': getSfHelperCopy().text("/source_91fd6216ac904fb779664963"),
      rules: getSfHelperCopy().text("/source_801120d9e3234330b810455f"),
      references: getSfHelperCopy().text("/source_8814b0af93fd02b3a31e9083"),
    } as Record<string, string>)[impactHandoff.targetModule]
    : null

  const dismissImpactHandoff = () => {
    setImpactHandoff(null)
    setImpactHandoffTarget(null)
    setImpactCorrectionStatus('idle')
    setImpactCorrectionRecovering(false)
    setImpactCorrectionError('')
    navigate(`/workspace/${project.id}?module=${activeModule}`, { replace: true })
  }

  const returnFromImpactHandoff = () => {
    if (!impactHandoff) return
    setImpactHandoff(null)
    setImpactHandoffTarget(null)
    setImpactCorrectionStatus('idle')
    setImpactCorrectionRecovering(false)
    setImpactCorrectionError('')
    setEditorNodeId(impactHandoff.returnNodeId)
    setActiveModule('chapters-list')
    navigate(`/workspace/${project.id}?module=chapters-list`, { replace: true })
  }

  const verifyImpactManualCorrection = async () => {
    if (!impactHandoff || impactCorrectionStatus === 'verifying') return
    setImpactCorrectionStatus('verifying')
    setImpactCorrectionError('')
    try {
      const scope = await resolveScopeLike(project.id!)
      await completeImpactManualCorrectionV1({ scope, handoff: impactHandoff })
      await executeImpactPostCorrectionReplanV1({ scope, handoff: impactHandoff })
      setImpactCorrectionStatus('completed')
      setImpactCorrectionRecovering(false)
    } catch (error) {
      // The first request may have durably frozen completion before its ack.
      const current = await resolveScopeLike(project.id!)
        .then(scope => beginImpactManualCorrectionV1({ scope, handoff: impactHandoff }))
        .catch(() => null)
      setImpactCorrectionRecovering(current?.baseline.completionPostStateHash != null
        || (current != null && ['recovering', 'running', 'verifying'].includes(current.snapshot.projection.state)))
      setImpactCorrectionStatus('pending')
      setImpactCorrectionError(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText("/source_fe6cc8eb3e2959ac9f865571", '人工修正完成验证失败。')))
    }
  }

  /** 根据当前模块渲染主面板内容 */
  const renderMainPanel = () => {
    if (['outline', 'detailed-outline', 'chapters-list', 'editor'].includes(activeModule) && query.has('work') && Number(query.get('work')) !== project.activeWorkId) {
      return <p role="alert" className="p-4 text-error"><SfProjectMessage id="/source_c7b051fc9f62cdd3fdc5face" /></p>
    }
    switch (activeModule) {
      case 'info':
        return <ProjectInfoPanel project={project} onUpdate={() => useProjectStore.getState().loadProjects()} />
      case 'references':
        return <ReferencePanel
          project={project}
          initialReferenceId={impactHandoff?.targetModule === 'references' && impactHandoffTarget?.table === 'references'
            ? impactHandoffTarget.moduleRecordId
            : null}
        />
      case 'inspiration':
        return <InspirationPanel project={project} />

      // ── 设定库 - 多世界 ─────────────────────────────────────────────
      case 'world-overview':
        return <WorldGroupOverview project={project} />

      // ── 设定库 - 世界观 ─────────────────────────────────────────────
      case 'world-rules':
        return <WorldRulesPanel
          resizableInputs={resizableInputs}
          project={project}
          initialProfileId={impactHandoff?.targetModule === 'world-rules' && impactHandoffTarget?.table === 'worldRules'
            ? impactHandoffTarget.moduleRecordId
            : null}
        />
      case 'power-system': // Read-only route alias; no separate editing surface.
      case 'worldview-origin':
        return <WorldviewOriginPanel
          resizableInputs={resizableInputs}
          project={project}
          confirmedLocalSaves={isLongform && activeWork.id === project.activeWorkId && activeWork.projectId === project.id}
          initialWorldviewId={impactHandoff?.targetModule === 'worldview-origin' && impactHandoffTarget?.table === 'worldviews'
            ? impactHandoffTarget.moduleRecordId
            : null}
          initialField={rawModule === 'power-system' || query.get('module') === 'power-system' || query.get('originField') === 'power'
            ? 'power' : query.get('originField') === 'divine' ? 'divine' : 'origin'}
          onFieldChange={(field, activate) => afterPendingEdits(() => {
            const next = new URLSearchParams(location.search)
            next.set('module', 'worldview-origin'); next.set('originField', field)
            navigate(`/workspace/${projectId}?${next}`, { replace: true })
            activate()
          }, new ProjectCopyText("/source_b996c2e1e5569e425438c261", '当前编辑未能保存，已阻止切换设定'))}
          initialPowerTarget={impactHandoffTarget && (impactHandoffTarget.table === 'powerSystems' || impactHandoffTarget.table === 'cultivationSystems')
            ? { table: impactHandoffTarget.table, recordId: impactHandoffTarget.moduleRecordId } : null}
        />
      case 'worldview-natural':
        return <WorldviewNaturalPanel project={project} resizableInputs={resizableInputs} confirmedLocalSaves={isLongform && activeWork.id === project.activeWorkId && activeWork.projectId === project.id} />
      case 'worldview-humanity':
        return <WorldviewHumanityPanel project={project} resizableInputs={resizableInputs} confirmedLocalSaves={isLongform && activeWork.id === project.activeWorkId && activeWork.projectId === project.id} />
      case 'geography':
      case 'world-map':
      case 'locations': {
        const requestedTab = query.get('placeTab')
        const tab: PlacesTab = activeModule !== 'locations' ? activeModule : ['geography', 'world-map', 'city', 'links'].includes(requestedTab ?? '') ? requestedTab as PlacesTab : 'locations'
        return <PlacesWorkspace project={project} tab={tab} onTab={next => afterPendingEdits(() => navigate(`/workspace/${project.id}?module=locations&placeTab=${next}`), new ProjectCopyText("/source_e5b4dff9ee45a8f972ca12c0", '地点编辑保存失败'))} />
      }
      case 'history':
        return <HistoryPanel project={project} resizableInputs={resizableInputs} confirmedLocalSaves={isLongform && activeWork.id === project.activeWorkId && activeWork.projectId === project.id} />
      // ── 设定库 - 故事设计 ─────────────────────────────────────────
      case 'story-design':
        return <StoryCorePanel
          resizableInputs={resizableInputs}
          project={project}
          confirmedLocalSaves={isLongform && activeWork.id === project.activeWorkId && activeWork.projectId === project.id}
          initialStoryCoreId={impactHandoff?.targetModule === 'story-design' && impactHandoffTarget?.table === 'storyCores'
            ? impactHandoffTarget.moduleRecordId
            : null}
        />

      // ── 设定库 - 角色设计 ──────────────────────────────────────────
      case 'characters':
        return <CharacterPanel
          project={project}
          initialCharacterId={impactHandoff?.targetModule === 'characters' && impactHandoffTarget?.table === 'characters'
            ? impactHandoffTarget.moduleRecordId
            : null}
        />
      case 'characters-main':
        return <CharacterMainPanel project={project} />
      case 'characters-minor':
        return <CharacterMinorPanel project={project} />
      case 'characters-npc':
        return <CharacterNPCPanel project={project} />
      case 'characters-extra':
        return <CharacterExtraPanel project={project} />
      case 'relations':
        return <CharacterRelationPanel
          project={project}
          worldGroupId={copilotWorldGroupId}
          initialRelationId={impactHandoff?.targetModule === 'relations' && impactHandoffTarget?.table === 'characterRelations'
            ? impactHandoffTarget.moduleRecordId
            : null}
        />

      // ── 创作区 ─────────────────────────────────────────────────────
      case 'rules':
        return <CreativeRulesPanel
          project={project}
          confirmedLocalSaves={isLongform && activeWork.id === project.activeWorkId && activeWork.projectId === project.id}
          initialRulesId={impactHandoff?.targetModule === 'rules' && impactHandoffTarget?.table === 'creativeRules'
            ? impactHandoffTarget.moduleRecordId
            : null}
        />
      case 'outline':
        return <OutlinePanel
          project={project}
          onOpenChapter={handleOpenChapter}
          onOpenDetailedOutline={handleOpenDetailedOutline}
          initialNodeId={impactHandoff?.targetModule === 'outline' && impactHandoffTarget?.table === 'outlineNodes'
            ? impactHandoffTarget.moduleRecordId
            : editorNodeId}
        />
      case 'character-driven-plot':
        return <CharacterDrivenPlotPanel project={project} worldGroupId={copilotWorldGroupId} />
      case 'visual-workflows':
        return <NodeAuthoringWorkspace project={project} worldGroupId={copilotWorldGroupId} />
      case 'rag-library':
        return <RagLibraryPanel project={project} />
      case 'detailed-outline':
        return <DetailedOutlinePanel
          project={project}
          onOpenChapter={handleOpenChapter}
          onOpenOutline={handleOpenOutline}
          initialNodeId={impactHandoff?.targetModule === 'detailed-outline'
            ? impactHandoffTarget?.moduleRecordId ?? null
            : editorNodeId}
        />
      case 'chapters-list':
        return <ChaptersListPanel key={`${project.id}:${project.activeWorkId}`} project={project} androidAssist={androidNovel ? copilotButton : undefined}
          onStartOutline={androidNovel ? () => selectModule('outline') : undefined} initialNodeId={handoffChapterNodeId ?? editorNodeId} onOpenDetailedOutline={handleOpenDetailedOutline} />
      case 'editor':
        if (androidNovel) return <ChaptersListPanel key={`${project.id}:${project.activeWorkId}`} project={project}
          androidAssist={copilotButton} onStartOutline={() => selectModule('outline')} initialNodeId={handoffChapterNodeId ?? editorNodeId} onOpenDetailedOutline={handleOpenDetailedOutline} />
        return <div className="h-full flex flex-col"><section className="p-4 border-b border-border"><h3 className="text-xl"><SfProjectMessage id="/source_7440f72812a56473ee9640c9" /></h3><p className="mt-2 text-sm text-text-secondary"><SfProjectMessage id="/source_2bccdf813e17cff1fcb71bf0" /></p></section><div className="min-h-0 flex-1"><ChaptersListPanel project={project} initialNodeId={handoffChapterNodeId ?? editorNodeId} /></div></div>
      case 'foreshadow':
        return <ForeshadowPanel project={project} />
      case 'style-learning':
        return <StyleLearningPanel project={project} />
      case 'story-arc':
        return <StoryArcPanel
          project={project}
          worldGroupId={copilotWorldGroupId}
          initialRecordTarget={impactHandoff?.targetModule === 'story-arc'
            && (impactHandoffTarget?.table === 'storyArcs'
              || impactHandoffTarget?.table === 'storylineProgress'
              || impactHandoffTarget?.table === 'storylineCrossings')
            ? { table: impactHandoffTarget.table, recordId: impactHandoffTarget.moduleRecordId }
            : null}
        />
      case 'state-table':
        return <StatePanel
          project={project}
          onOpenInventory={() => selectModule('inventory')}
          initialStateCardId={impactHandoff?.targetModule === 'state-table' && impactHandoffTarget?.table === 'stateCards'
            ? impactHandoffTarget.moduleRecordId
            : null}
        />
      case 'inventory':
        return <InventoryPanel
          project={project}
          initialEntryId={impactHandoff?.targetModule === 'inventory' && impactHandoffTarget?.table === 'itemLedger'
            ? impactHandoffTarget.moduleRecordId
            : null}
        />
      case 'fact-library':
        return <FactLibraryPanel
          project={project}
          initialFactId={impactHandoff?.targetModule === 'fact-library' && impactHandoffTarget?.table === 'temporalFacts'
            ? impactHandoffTarget.moduleRecordId
            : null}
        />
      case 'story-timeline':
        return <StoryTimelinePanel
          project={project}
          initialEventId={impactHandoff?.targetModule === 'story-timeline' && impactHandoffTarget?.table === 'storyTimelineEvents'
            ? impactHandoffTarget.moduleRecordId
            : null}
          onOpenChapter={(chapterId) => {
            const chapter = useChapterStore.getState().chapters.find(item => item.id === chapterId)
            if (chapter) handleOpenChapter(chapter.outlineNodeId)
          }}
        />
      case 'cultivation-progress':
        return <CultivationProgressPanel project={project} />
      case 'scene-verify':
        return <SceneVerifyPanel project={project} />
      case 'global-replace':
        return <GlobalReplacePanel project={project} />

      // ── 提示词库（一级） ───────────────────────────────────────────
      case 'prompts':
        return <PromptManagerPanel androidNovel={androidNovel} project={project} />

      // ── 设置区 ─────────────────────────────────────────────────────
      case 'version-history':
        return <VersionHistoryPanel project={project} />
      case 'import-doc':
        return <ImportDocPanel project={project} onNavigate={selectModule}
          allowCurrentOriginalImport={isLongform}
          onOpenWorkspace={id => navigate(`/workspace/${id}?module=chapters-list`)} />
      case 'settings':
        return <SettingsPage
          project={project}
          onOpenDataManagement={() => selectModule('data-management')}
        />
      case 'usage-stats':
        return <UsageStatsPage project={project} />
      case 'data-management':
      case 'export':
        return <DataManagementPanel androidNovel={androidNovel}
          project={project}
          onImported={(newId) => navigate(`/workspace/${newId}`)}
          onOpenStorageSettings={() => selectModule('settings')}
        />
      default:
        return null
    }
  }

  if (activeWork && effectiveWorkKind(activeWork)==='screenplay') return <Navigate replace to={`/script/editor?work=${activeWork.id}`}/>
  if (project.workspacePurpose === 'independent-work' && activeWork && effectiveWorkKind(activeWork) === 'novel' && effectiveNovelProfile(activeWork) === 'short') return <Navigate replace to={`/short/${activeModule === 'chapters-list' ? 'editor' : activeModule === 'version-history' || activeModule === 'export' ? 'versions' : 'intent'}?project=${project.id}`}/>

  if (!embeddedProjectId && project.workspacePurpose === 'world-engine') return <Navigate replace to={worldModulePath(project.id!, activeModule, query)}/>
  if (!embeddedProjectId && !isLongform) {
    const product = activeWork ? ({ comic: 'comic', 'motion-drama': 'motion', avg: 'avg', ttrpg: 'ttrpg', 'character-interaction': 'chat', 'ai-town': 'town', 'text-adventure': 'adventure', 'text-open-world': 'openworld' } as Record<string,string>)[effectiveWorkKind(activeWork)] : undefined
    return <Navigate replace to={product ? `/${product}/library?project=${project.id}&work=${activeWork?.id}` : '/long'}/>
  }
  const copilotButton = (
    <button
      onClick={() => {
        if (!androidNovel && isLongform && window.matchMedia('(max-width: 1050px)').matches) { changeLongMode('agent'); return }
        setShowCopilot(value => {
          if (!value) setShowProperties(false)
          return !value
        })
      }}
      title={showCopilot ? sfProjectCopy3.text("/source_15cb81e997e872e07a6d5021") : sfProjectCopy3.text("/source_e6c360b1f2d4b4b7f5b6304b")}
      aria-label={showCopilot ? sfProjectCopy3.text("/source_15cb81e997e872e07a6d5021") : sfProjectCopy3.text("/source_e6c360b1f2d4b4b7f5b6304b")}
      className={`shrink-0 rounded p-1.5 text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary ${showCopilot ? 'text-accent' : ''}`}
    >
      <MessageSquare className="h-4 w-4" />
    </button>
  )
  const Layout = isLongform ? LongformLayout : Fragment
  const compactWorldSettings = isLongform
    && activeWork.id === project?.activeWorkId && activeWork.projectId === project.id
    && longMode === 'steps'
    && ['world-rules', 'worldview-origin', 'worldview-natural', 'worldview-humanity', 'history'].includes(activeModule)
  const layoutProps = isLongform ? { title: activeWork.title, section: longSection, mode: longMode, module: activeModule, hiddenModules, onSection: changeLongSection, onMode: changeLongMode, onModule: selectModule, onNavigate: (path: string) => afterPendingEdits(() => navigate(path), new ProjectCopyText("/source_9553cb3d7d3f9debc672944a", '编辑保存失败')), onHome: () => afterPendingEdits(() => navigate('/'), new ProjectCopyText("/source_9553cb3d7d3f9debc672944a", '编辑保存失败')) } : {}
  const markdownScope = activeWork?.id != null && project.id != null && activeWork.projectId === project.id
    && activeWork.worldId === project.activeWorldId && activeWork.id === project.activeWorkId
    ? { projectId: project.id, worldId: activeWork.worldId, workId: activeWork.id } : null
  return (
    <MarkdownProjectScope.Provider value={markdownScope}>
    <Layout {...layoutProps as React.ComponentProps<typeof LongformLayout>}>
    <div data-workspace-ready={embeddedProjectId ? 'world' : 'longform'} className={isLongform || embeddedProjectId ? 'h-full flex min-w-0' : 'h-screen bg-bg-base flex overflow-hidden'}>
      {/* 左侧导航 */}

      {/* 主面板 */}
      <main
        className={`relative flex min-w-0 flex-1 flex-col overflow-hidden ${
          isImmersiveModule
            ? 'bg-[radial-gradient(circle_at_top_left,var(--border-subtle)_1px,transparent_1px)] [background-size:32px_32px]'
            : ''
        }`}
      >
        {embeddedProjectId ? (embeddedToolsTarget ? createPortal(copilotButton, embeddedToolsTarget) : null) : !compactWorldSettings && (
        <div data-novel-work-header="" className={`${isLongform && longMode === 'agent' ? 'hidden' : 'flex'} h-11 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-bg-surface/70 px-4`}>
          <div className="flex min-w-0 items-center gap-2">
            <ContentTypeBadge contentType={getModuleContentType(activeModule)} showDescription />
            {activeWork && !embeddedProjectId && <WorkKindBadge work={activeWork} />}
          </div>
          <div className="flex items-center gap-1">
            {copilotButton}
            <button
              onClick={() => {
                setShowProperties(value => {
                  if (!value) setShowCopilot(false)
                  return !value
                })
              }}
              title={showProperties ? sfProjectCopy3.text("/source_62a89bcee1ce225050fa564a") : sfProjectCopy3.text("/source_965ae7120f10ad2d0594bbaa")}
              aria-label={showProperties ? sfProjectCopy3.text("/source_62a89bcee1ce225050fa564a") : sfProjectCopy3.text("/source_965ae7120f10ad2d0594bbaa")}
              className={`shrink-0 rounded p-1.5 text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary ${showProperties ? 'text-accent' : ''}`}
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        )}
        {impactHandoff && (
          <div className="shrink-0 border-b border-amber-400/25 bg-amber-400/5 px-4 py-2 text-xs text-text-secondary">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-amber-200"><SfProjectMessage id="/source_0fd95d04be16e9bd01f6a285" /></span>
              <span><SfProjectMessage id="/source_1db6dcbaa44d0bd80b00baa5" params={{p0: (handoffTargetLabel ?? impactHandoff.targetModule)}} /></span>
              <span className="text-text-muted"><SfProjectMessage id="/source_ee5822bee9dd12952a88a2a3" params={{p0: (impactHandoff.table), p1: (impactHandoff.recordId ?? getSfHelperCopy().text("/source_bcdf9b4f7a9e537754552f27")), p2: (impactHandoff.planHash.slice(0, 12))}} /></span>
              <span className={impactCorrectionStatus === 'completed' ? 'text-emerald-300' : 'text-amber-200'}>
                {impactCorrectionStatus === 'completed' ? <SfProjectMessage2 id="/source_4164177fb4d7a78e42c223ef" />
                  : impactCorrectionRecovering ? <SfProjectMessage2 id="/source_ad595419066ce1b0ee4ff73a" /> : <SfProjectMessage2 id="/source_4389ab2849a0883a76963d33" />}
              </span>
              <span className="ml-auto flex items-center gap-2">
                {impactCorrectionStatus !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => { void verifyImpactManualCorrection() }}
                    disabled={impactCorrectionStatus === 'verifying'}
                    className="rounded border border-amber-300/40 bg-amber-300/10 px-2 py-1 text-[11px] text-amber-100 hover:bg-amber-300/15 disabled:cursor-wait disabled:opacity-60"
                  >
                    {impactCorrectionStatus === 'verifying' ? <SfProjectMessage2 id="/source_c725500abce15983d1566d98" />
                      : impactCorrectionRecovering ? <SfProjectMessage2 id="/source_9cba1dcb5ceb13ededb3d40c" /> : <SfProjectMessage2 id="/source_2aa3b55ebdd097bbd81656e2" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={returnFromImpactHandoff}
                  className="rounded border border-border bg-bg-elevated px-2 py-1 text-[11px] text-text-secondary hover:text-text-primary"
                >
                  <SfProjectMessage id="/source_60f92e74d1796415bdc457fb" /></button>
                <button
                  type="button"
                  onClick={dismissImpactHandoff}
                  className="rounded border border-border bg-bg-elevated px-2 py-1 text-[11px] text-text-secondary hover:text-text-primary"
                >
                  <SfProjectMessage id="/source_11e76f8d24a975a78a178dea" /></button>
              </span>
            </div>
            <p className="mt-1 text-[10px] text-text-muted">
              <SfProjectMessage id="/source_0adb564a783ba7849212723e" /></p>
            {impactCorrectionError && (
              <p role="alert" className="mt-1 text-[10px] text-rose-300">{impactCorrectionError}</p>
            )}
          </div>
        )}
        <div data-novel-module={androidNovel ? activeModule : undefined} className={`workspace-module-body min-h-0 flex-1 overflow-y-auto ${isImmersiveModule ? '' : 'p-3'} ${compactWorldSettings ? 'lf-world-settings' : ''}`}>
          {/* Phase 3.5: 懒加载面板(地图类)加载时显示 fallback */}
          <Suspense fallback={<div className="flex items-center justify-center h-64 text-text-muted text-sm"><SfProjectMessage3 id="/source_8e69e1b3f0af3bc912c28038" /></div>}>
            {isLongform && longSection === 'versions' && <nav className="lf-subtabs" aria-label={sfProjectCopy2.text("/source_51b1e19fed424461901480af")}>{LONGFORM_VERSIONS.map(([id]) => <button key={id} aria-current={activeModule === id ? 'page' : undefined} onClick={() => selectModule(id)}>{id === 'version-history' ? sfDisplayCopy.text('/source_bb58d709f19dedbfee7df2da') : sfDisplayCopy.text('/source_e5627a760b0f1da180375ba2')}</button>)}</nav>}
            {isLongform && longSection === 'versions' && <><LongformCompletion compact={androidNovel && activeModule === 'export'} project={project}/><ShortNovelHistory project={project}/></>}
            {isLongform && longSection === 'settings' && <nav className="lf-subtabs" aria-label={sfProjectCopy.text("/source_6f0841bfad97cb0b2b72b8ba")}>{LONGFORM_SETTINGS.map(([id]) => <button key={id} aria-current={activeModule === id ? 'page' : undefined} onClick={() => selectModule(id)}>{id === 'settings' ? sfDisplayCopy.text('/source_6f0841bfad97cb0b2b72b8ba') : sfDisplayCopy.text('/source_baa3fd6cfa2e66de2206a6d0')}</button>)}</nav>}
            <AuthorRecordSaveScopeV1.Provider value={isLongform && project.activeWorldId != null && project.activeWorkId != null ? { projectId: project.id!, worldId: project.activeWorldId, workId: project.activeWorkId } : null}>
            <WorldSettingsLayoutProvider value={compactWorldSettings ? { tools: copilotButton } : null}>
            <ExtensionSurface projectId={project.id!} owner={activeModule === 'history' || project.workspacePurpose === 'world-engine' && activeModule !== 'story-timeline' ? 'world' : 'work'} workId={activeWork?.id} target={activeModule}>
            {isLongform && ['derive', 'community'].includes(longSection) ? <LongformWorlds project={project} community={longSection === 'community'} onOpen={id => navigate(`/workspace/${id}`)} /> : isLongform && longMode === 'agent' ? <ChatCopilotPanel unsent={androidNovel ? unsentRequest : undefined} initialDiscussionMode={query.get('discussion') === 'free' ? 'free' : 'plan'} embedded project={project} worldGroupId={copilotWorldGroupId} worldName={copilotWorldName} onClose={() => changeLongMode('steps')} onOpenModule={(module, chapter) => afterPendingEdits(() => navigate(`/workspace/${project.id}?module=${module}${chapter ? `&chapter=${chapter}` : ''}`), new ProjectCopyText("/source_9553cb3d7d3f9debc672944a", '编辑保存失败'))} /> : renderMainPanel()}
            </ExtensionSurface>
            </WorldSettingsLayoutProvider>
            </AuthorRecordSaveScopeV1.Provider>
          </Suspense>
        </div>
      </main>

      {/* 右侧属性面板 */}
      {!embeddedProjectId && !compactWorldSettings && showProperties && (
        <PropertiesPanel
          activeModule={activeModule}
          onClose={() => setShowProperties(false)}
        />
      )}
      {showCopilot && longMode !== 'agent' && (
        <Suspense fallback={(
          <aside className="fixed inset-y-0 right-0 z-30 flex h-full w-[min(24rem,calc(100vw-3rem))] shrink-0 items-center justify-center border-l border-border bg-bg-surface text-xs text-text-muted shadow-xl lg:static lg:z-auto lg:w-[24rem] lg:shadow-none">
            <SfProjectMessage id="/source_72346f887fd73a15173bb9c6" /></aside>
        )}>
          <ChatCopilotPanel
            unsent={androidNovel ? unsentRequest : undefined}
            project={project}
            worldGroupId={copilotWorldGroupId}
            worldName={copilotWorldName}
            onClose={() => setShowCopilot(false)}
            onOpenModule={(module, chapter) => afterPendingEdits(() => navigate(`/workspace/${project.id}?module=${module}${chapter ? `&chapter=${chapter}` : ''}`), new ProjectCopyText("/source_9553cb3d7d3f9debc672944a", '编辑保存失败'))}
          />
        </Suspense>
      )}
    </div>
    </Layout>
    </MarkdownProjectScope.Provider>
  )
}
