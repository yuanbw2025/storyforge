import { getProjectCopy as getSfFixedCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfFixedText } from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfFixedMessageState, preserveProjectUiMessage as preserveSfFixedMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState, useEffect, useCallback, useMemo, useRef, useContext } from 'react'
import { Plus, Trash2, ChevronDown, ChevronRight, MapPin, GitBranch, List, Sparkles, Image, Copy, Check, Loader2 } from 'lucide-react'
import { useGeographyStore } from '../../stores/project-singletons'
import { useWorldGroupStore } from '../../stores/world-group'
import WorldGroupSwitcher from '../world-group/WorldGroupSwitcher'
import { useAIStream } from '../../hooks/useAIStream'
import { createAISessionKey } from '../../stores/ai-generation-session'
import { buildConceptMapPrompt, buildImageMapPrompt } from '../../lib/ai/adapters/geography-adapter'
import type { Project, Location, LocationType } from '../../lib/types'
import { nanoid } from '../../lib/utils/id'
import { sanitizeSvg } from '../../lib/utils/sanitize-svg'
import LocationTreeMap from './LocationTreeMap'
import { useActiveWork } from '../../hooks/useActiveWork'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import ScopedWorldAuthoringBoundary, { worldAuthorViewKey } from '../world-group/ScopedWorldAuthoringBoundary'
import { CInput, CTextarea } from '../shared/CompositionInput'
import { AuthorRecordSaveScopeV1 } from '../shared/AuthorRecordSaveScope'
import { LocalSaveStatus } from '../shared/InlineEdit'
import { readGeographyFormV1, type GeographyFormRecordV1 } from '../../lib/authoring/geography-local-save-evidence'

const LOCATION_TYPES: { value: LocationType; label: string }[] = [
  { value: 'continent', get label() { return getSfFixedCopy().text("/source_3010a09a9c634b7733edb4e4") } },
  { value: 'country', get label() { return getSfFixedCopy().text("/source_0cc659a9f57c24934d08e517") } },
  { value: 'city', get label() { return getSfFixedCopy().text("/source_ed84a1665f79b6ca43e821a4") } },
  { value: 'sect', get label() { return getSfFixedCopy().text("/source_b3152bb47ac05b0087d066a7") } },
  { value: 'secret', get label() { return getSfFixedCopy().text("/source_61cc0e09dfda1a19d382dab0") } },
  { value: 'ruin', get label() { return getSfFixedCopy().text("/source_2b12c4022b2dc316bdfa025d") } },
  { value: 'battlefield', get label() { return getSfFixedCopy().text("/source_0d99042570b3f3ac41fe685d") } },
  { value: 'nature', get label() { return getSfFixedCopy().text("/source_b504be0d6f99ab29769bda9c") } },
  { value: 'building', get label() { return getSfFixedCopy().text("/source_1b2299f1f97fa6200160a53b") } },
  { value: 'other', get label() { return getSfFixedCopy().text("/source_a49c2b845353beef18d2328c") } },
]

export function removeLocationSubtree(locations: Location[], id: string): Location[] {
  const toDelete = new Set<string>()
  const collect = (parentId: string) => {
    toDelete.add(parentId)
    for (const loc of locations) {
      if (loc.parentId === parentId) collect(loc.id)
    }
  }
  collect(id)
  return locations.filter(l => !toDelete.has(l.id))
}

interface Props {
  project: Project
}

export default function GeographyPanel({ project }: Props) {
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  return <ScopedWorldAuthoringBoundary project={project} activeGroupId={activeGroupId}>
    {view => <ScopedGeographyPanel {...view} />}
  </ScopedWorldAuthoringBoundary>
}

function ScopedGeographyPanel({ project, activeGroupId }: Props & { activeGroupId: number | null }) {
  const sfProjectCopy = useSfProjectCopy()

  const confirmedMode = useContext(AuthorRecordSaveScopeV1) !== null
  const activeWork = useActiveWork(project)
  const { geography, loadAll, save, loadedScope, loading, loadError } = useGeographyStore()
  const scope = useMemo(() => ({ projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }), [project.id, project.activeWorldId, project.activeWorkId])
  const groupId = project.enableMultiWorld ? activeGroupId : null
  const readReady = !loading && !loadError && loadedScope?.projectId === scope.projectId
    && loadedScope.worldId === scope.worldId && loadedScope.workId === scope.workId
    && useGeographyStore.getState().activeWorldGroupId === groupId
  const [overview, setOverview] = useState('')
  const [locations, setLocations] = useState<Location[]>([])
  const draft = useRef({ overview: '', locations: [] as Location[] })
  const draftReady = useRef(false)
  const draftGroupId = useRef(groupId)
  const dirtyFields = useRef(new Set<'overview' | 'locations'>())
  const [dirty, setDirty] = useState(false)
  const pendingSave = useRef<Promise<void> | null>(null)
  const [saveError, setSaveError] = useSfFixedMessageState('')
  const [readError, setReadError] = useSfFixedMessageState('')
  const [saving, setSaving] = useState(false)
  const editBase = useRef<GeographyFormRecordV1 | null>(null)
  const [confirmedForm, setConfirmedForm] = useState<{ overview: string; locations: string } | null>(null)
  const [proofReady, setProofReady] = useState(false)
  const proofRevision = useRef(0)
  const saveErrorRef = useRef('')
  const composingRef = useRef(false)
  const [composing, setComposing] = useState(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useBeforeUnload(dirty || saving || composing)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [view, setView] = useState<'list' | 'map' | 'aimap'>('map')
  const [svgContent, setSvgContent] = useState<string>('')
  const [imagePrompt, setImagePrompt] = useState<string>('')
  const [copied, setCopied] = useState(false)
  const ai = useAIStream(createAISessionKey(
    project.id!,
    'geography.concept-map',
    worldAuthorViewKey({ project, activeGroupId }),
  ))

  useEffect(() => {
    void loadAll(scope, groupId).catch(() => undefined)
  }, [scope, groupId, loadAll])

  useEffect(() => {
    if (!readReady) return
    try {
      const nextOverview = geography ? geography.overview : ''
      const nextLocations: unknown = geography ? JSON.parse(geography.locations) : []
      if (typeof nextOverview !== 'string' || !Array.isArray(nextLocations)
        || nextLocations.some(value => !value || typeof value !== 'object' || typeof value.id !== 'string' || typeof value.name !== 'string')) {
        throw new SfProjectCopyError("/source_d497d3bff195193095055c8a", '地理字段格式异常')
      }
      if (!dirtyFields.current.has('overview')) { draft.current.overview = nextOverview; setOverview(nextOverview) }
      if (!dirtyFields.current.has('locations')) { draft.current.locations = nextLocations; setLocations(nextLocations) }
      draftGroupId.current = geography?.worldGroupId ?? groupId
      draftReady.current = true
      setReadError('')
    } catch {
      draftReady.current = false
      setReadError(new SfFixedText("/source_1fe88d8125aa6ef17b1cd954", "地理内容无法读取，原数据已保留。请先导出备份并恢复异常字段。"))
    }
  }, [geography, readReady, groupId, setReadError])

  useEffect(() => {
    if (!confirmedMode || !readReady || readError || dirtyFields.current.size || pendingSave.current) return
    let active = true
    const revision = ++proofRevision.current
    setProofReady(false)
    void readGeographyFormV1(scope, geography?.worldGroupId ?? groupId).then(row => {
      if (!active || revision !== proofRevision.current || dirtyFields.current.size) return
      if (row && (row.overview !== draft.current.overview || JSON.stringify(JSON.parse(row.locations)) !== JSON.stringify(draft.current.locations)))
        throw new SfProjectCopyError("/source_ae48c065680bffeb6a89f286", '地理原文已变化，请重新读取后编辑；当前显示已保留。')
      editBase.current = row
      setConfirmedForm(row ? { overview: row.overview, locations: row.locations } : null)
      setProofReady(true)
    }).catch(cause => {
      if (!active || revision !== proofRevision.current) return
      setConfirmedForm(null); setReadError(preserveSfFixedMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    })
    return () => { active = false }
  }, [confirmedMode, readReady, readError, scope, groupId, geography?.id, geography?.worldGroupId, geography?.updatedAt, setReadError])

  const persistDraft = useCallback(async function persist(retry = false): Promise<void> {
    if (saveErrorRef.current && !retry) throw new Error(saveErrorRef.current)
    if (composingRef.current) throw new SfProjectCopyError("/source_a0368be0d0a2a39e761e8913", '输入法仍在组合文字，请完成输入后再保存地理内容。')
    if (pendingSave.current) { await pendingSave.current; return persist(retry) }
    if (!dirtyFields.current.size) return
    if (!draftReady.current || (confirmedMode && !proofReady)) throw new SfProjectCopyError("/source_ebee645e701e4320d59b84ef", '地理读取未完成，输入已保留')
    const before = { ...draft.current }
    const fields = [...dirtyFields.current]
    setSaving(true)
    const patch = {
      projectId: scope.projectId, worldGroupId: draftGroupId.current,
      ...(fields.includes('overview') ? { overview: before.overview } : {}),
      ...(fields.includes('locations') ? { locations: JSON.stringify(before.locations) } : {}),
    }
    const operation = confirmedMode
      ? save(patch, scope, { kind: 'geography-form-save-v1', expected: editBase.current }).then(row => {
        proofRevision.current++
        editBase.current = row
        setConfirmedForm({ overview: row.overview, locations: row.locations })
      })
      : save(patch, scope)
    pendingSave.current = operation
    try {
      await operation
      for (const field of fields) if (draft.current[field] === before[field]) dirtyFields.current.delete(field)
      setDirty(dirtyFields.current.size > 0)
      setSaveError(''); saveErrorRef.current = ''
    } catch (cause) {
      saveErrorRef.current = cause instanceof Error ? cause.message : getSfFixedCopy().text("/source_633eec2b1a84895e01f9aa2a")
      setSaveError(preserveSfFixedMessage(cause, cause instanceof Error ? saveErrorRef.current : new SfFixedText("/source_633eec2b1a84895e01f9aa2a", "保存失败，输入已保留")))
      throw cause
    } finally { pendingSave.current = null; setSaving(false) }
  }, [scope, save, confirmedMode, proofReady, setSaveError])
  const persistRef = useRef(persistDraft)
  persistRef.current = persistDraft
  useEffect(() => registerPendingDraftFlusherV1(() => persistRef.current(true)), [])
  useEffect(() => () => { void persistRef.current().catch(() => undefined) }, [])

  useEffect(() => {
    if (ai.isStreaming || !ai.output || svgContent) return
    const svg = ai.output
      .replace(/^```(?:svg|xml)?\n?/i, '')
      .replace(/\n?```$/i, '')
      .trim()
    if (svg.includes('<svg')) {
      setSvgContent(sanitizeSvg(svg))
      setView('aimap')
    }
  }, [ai.isStreaming, ai.output, svgContent])

  const saveLocations = (newLocations: Location[]) => {
    if (!readReady || readError) return
    draft.current.locations = newLocations
    dirtyFields.current.add('locations')
    setDirty(true)
    setLocations(newLocations)
    void persistDraft().catch(() => undefined)
  }

  const handleAddLocation = () => {
    if (!readReady || readError) return
    const newLoc: Location = {
      id: nanoid(),
      name: getSfFixedCopy().text("/source_89fa1a396d5bf0b997c13371"),
      type: 'other',
      description: '',
      significance: '',
      parentId: null,
      order: locations.length,
    }
    const updated = [...locations, newLoc]
    setExpandedId(newLoc.id)
    saveLocations(updated)
  }

  const handleUpdateLocation = (id: string, data: Partial<Location>) => {
    const updated = locations.map(l => l.id === id ? { ...l, ...data } : l)
    saveLocations(updated)
  }

  const handleDeleteLocation = (id: string) => {
    saveLocations(removeLocationSubtree(locations, id))
  }

  // AI 概念地图
  const handleGenerateConceptMap = async () => {
    setSvgContent('')
    setView('aimap')
    const messages = buildConceptMapPrompt(overview, locations)
    const result = await ai.start(messages, undefined, {
      formalEntryId: 'world.map.concept', category: 'geography.concept-map', projectId: project.id!,
    })
    if (!mounted.current) return
    // 提取 SVG 代码（去掉可能的 markdown code block）
    const svg = result
      .replace(/^```(?:svg|xml)?\n?/i, '')
      .replace(/\n?```$/i, '')
      .trim()
    // 保留既有净化边界；预览以独立图片显示，SVG 样式留在图片内。
    setSvgContent(sanitizeSvg(svg))
  }

  // AI 图像 prompt
  const handleGenerateImagePrompt = () => {
    const prompt = buildImageMapPrompt(activeWork?.title ?? getSfFixedCopy().text("/source_3affe56c87ba204f25e52534"), overview, locations)
    setImagePrompt(prompt)
  }

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(imagePrompt)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-text-primary"><SfProjectMessage id="/source_df7f5a8acb6e23faf1a3af1e" /></h2>
        {project.enableMultiWorld && <WorldGroupSwitcher />}
      </div>

      {(loadError || readError) && <div role="alert" className="mb-3 text-sm text-error">
        {loadError || readError}
        <button type="button" className="ml-3 underline" onClick={() => { void loadAll(scope, groupId).catch(() => undefined) }}><SfProjectMessage id="/source_14a7df7f345bbc025908f126" /></button>
      </div>}
      {!confirmedMode && saveError && <div role="alert" className="mb-3 text-sm text-error"><SfProjectMessage id="/source_3cbb830782e5c0fa4f5571c7" params={{p0: (saveError), p1: (<button type="button" className="ml-3 underline" onClick={() => { void persistDraft(true).catch(() => undefined) }}><SfProjectMessage4 id="/source_ef8238dcdede1852f566f6c4" /></button>)}} /></div>}
      {!confirmedMode && saving && <p role="status" className="text-xs text-text-muted"><SfProjectMessage3 id="/source_b561848dc52ccfbce27f9067" /></p>}
      {confirmedMode && <LocalSaveStatus status={saveError ? 'failed' : saving ? 'saving' : dirty || composing ? 'dirty'
        : confirmedForm && confirmedForm.overview === overview && confirmedForm.locations === JSON.stringify(locations) ? 'saved' : 'unconfirmed'}
        error={saveError} retryLabel={sfProjectCopy.text("/source_3694cabe713825bc2dd5e591")} retry={() => { void persistDraft(true).catch(() => undefined) }} />}
      <fieldset disabled={!readReady || !!readError || (confirmedMode && !proofReady)} inert={!readReady || !!readError || (confirmedMode && !proofReady)} className="contents" aria-label={sfProjectCopy.text("/source_5cd27e0c5711d72be4c9da1c")}
        onCompositionStartCapture={() => { composingRef.current = true; setComposing(true) }}
        onCompositionEndCapture={() => { composingRef.current = false; setComposing(false) }}>

      {/* 总述 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-text-secondary mb-1"><SfProjectMessage id="/source_74d2d8023c1272e931783032" /></label>
        <CTextarea
          aria-label={sfProjectCopy.text("/source_74d2d8023c1272e931783032")}
          value={overview}
          onChange={e => {
            draft.current.overview = e.target.value
            dirtyFields.current.add('overview')
            setDirty(true)
            setOverview(e.target.value)
          }}
          onBlur={() => { void persistDraft().catch(() => undefined) }}
          placeholder={sfProjectCopy.text("/source_a62d93b36a22913f5af63d1c")}
          className="w-full h-32 p-3 bg-bg-surface border border-border rounded-lg text-text-primary text-sm resize-y focus:outline-none focus:border-accent"
        />
      </div>

      {/* 地点工具栏 */}
      <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-base font-semibold text-text-primary"><SfProjectMessage id="/source_68c3012714b09f2e17b274a9" params={{p0: (locations.length)}} /></h3>
        <div className="flex items-center gap-2 flex-wrap">
          {/* 视图切换 */}
          <div className="flex bg-bg-elevated rounded-lg p-0.5">
            <button
              onClick={() => setView('map')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm transition-colors ${
                view === 'map' ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
              }`}
            ><SfProjectMessage id="/source_c7a50f3d149e14fb7791b110" params={{p0: (<GitBranch className="w-3.5 h-3.5" />)}} /></button>
            <button
              onClick={() => setView('aimap')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm transition-colors ${
                view === 'aimap' ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
              }`}
            ><SfProjectMessage id="/source_ce60228e3e202b983dbde7eb" params={{p0: (<Sparkles className="w-3.5 h-3.5" />)}} /></button>
            <button
              onClick={() => setView('list')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm transition-colors ${
                view === 'list' ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
              }`}
            ><SfProjectMessage id="/source_c5aa99edfac338adac49adae" params={{p0: (<List className="w-3.5 h-3.5" />)}} /></button>
          </div>
          <button
            onClick={handleAddLocation}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-sm rounded-md hover:bg-accent-hover transition-colors"
          ><SfProjectMessage id="/source_c7d802c1fdb033ce5f19bf26" params={{p0: (<Plus className="w-4 h-4" />)}} /></button>
        </div>
      </div>

      {/* 树状图视图 */}
      {view === 'map' && <div className="mb-6"><LocationTreeMap locations={locations} /></div>}

      {/* AI 概念地图视图 */}
      {view === 'aimap' && (
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-3">
            <button
              onClick={handleGenerateConceptMap}
              disabled={ai.isStreaming || locations.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-sm rounded-md hover:bg-accent-hover disabled:opacity-50 transition-colors"
            >
              {ai.isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {ai.isStreaming ? <SfProjectMessage2 id="/source_6d7d18514f244cd4e9c4f4e2" /> : <SfProjectMessage2 id="/source_1e667ca7f77381cba0f16851" />}
            </button>
            <button
              onClick={handleGenerateImagePrompt}
              disabled={locations.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-elevated text-text-secondary text-sm rounded-md hover:text-text-primary disabled:opacity-50 transition-colors"
            ><SfProjectMessage id="/source_83320cc910b7f1bec1fcbaa9" params={{p0: (<Image className="w-4 h-4" />)}} /></button>
            {locations.length === 0 && (
              <span className="text-xs text-text-muted"><SfProjectMessage id="/source_e98abb32254fb654af05a35b" /></span>
            )}
          </div>

          {/* SVG 概念地图输出 */}
          {ai.isStreaming && !svgContent && (
            <div className="flex items-center gap-2 text-text-muted text-sm py-8 justify-center"><SfProjectMessage id="/source_e6cb3c35a6912b03fbd02fe4" params={{p0: (<Loader2 className="w-4 h-4 animate-spin" />), p1: (ai.output.length > 0 && (
                <span className="text-xs"><SfProjectMessage id="/source_df17ae73da0e93f9b73fb14b" params={{p0: (Math.round(ai.output.length * 1.5).toLocaleString())}} /></span>
              ))}} /></div>
          )}
          {ai.tokenUsage && !ai.isStreaming && (
            <div className="text-[10px] text-text-muted mb-2"><SfProjectMessage id="/source_80896ae716237f670cd53315" params={{p0: (ai.tokenUsage.inputTokens.toLocaleString()), p1: (ai.tokenUsage.outputTokens.toLocaleString())}} /></div>
          )}
          {ai.error && (
            <div className="text-error text-sm p-3 bg-error/10 rounded-lg">{ai.error}</div>
          )}
          {svgContent && (
            <GeographySvgPreview svg={svgContent} />
          )}

          {/* 图像生成 Prompt */}
          {imagePrompt && (
            <div className="mt-4 p-3 bg-bg-elevated border border-border rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-text-secondary flex items-center gap-1"><SfProjectMessage id="/source_f7ec19f8abe8c95a0aa4d6eb" params={{p0: (<Image className="w-3.5 h-3.5" />)}} /></span>
                <button
                  onClick={handleCopyPrompt}
                  className="flex items-center gap-1 px-2 py-1 text-xs text-text-muted hover:text-accent transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? <SfProjectMessage3 id="/source_b3d68863cc36e070e42401b1" /> : <SfProjectMessage3 id="/source_783560463001bd59d6919e97" />}
                </button>
              </div>
              <p className="text-xs text-text-muted leading-relaxed break-words select-all">{imagePrompt}</p>
            </div>
          )}
        </div>
      )}

      <div className={`space-y-2 ${view === 'map' ? 'hidden' : ''}`}>
        {locations.length === 0 ? (
          <p className="text-text-muted text-sm py-8 text-center"><SfProjectMessage id="/source_e1b3ccddd040b678b3b74412" /></p>
        ) : (
          locations.map(loc => {
            const isExpanded = expandedId === loc.id
            return (
              <div key={loc.id} className="border border-border rounded-lg bg-bg-surface overflow-hidden">
                {/* 头部 */}
                <button
                  onClick={() => setExpandedId(isExpanded ? null : loc.id)}
                  className="w-full flex items-center gap-2 px-4 py-3 hover:bg-bg-hover transition-colors"
                >
                  {isExpanded ? <ChevronDown className="w-4 h-4 text-text-muted" /> : <ChevronRight className="w-4 h-4 text-text-muted" />}
                  <MapPin className="w-4 h-4 text-accent" />
                  <span className="text-sm font-medium text-text-primary flex-1 text-left">{loc.name}</span>
                  <span className="text-xs text-text-muted bg-bg-elevated px-2 py-0.5 rounded">
                    {LOCATION_TYPES.find(t => t.value === loc.type)?.label || loc.type}
                  </span>
                </button>

                {/* 展开编辑 */}
                {isExpanded && (
                  <div className="px-4 pb-4 space-y-3 border-t border-border pt-3">
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-text-muted mb-1"><SfProjectMessage3 id="/source_f28f5f1437ab025bf0720afa" /></label>
                        <CInput
                          aria-label={sfProjectCopy.text("/source_7bf97d3a48aebf05c062c1ce")}
                          value={loc.name}
                          onChange={e => handleUpdateLocation(loc.id, { name: e.target.value })}
                          className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-text-muted mb-1"><SfProjectMessage3 id="/source_7b656ed69c4053d6ec19aeb6" /></label>
                        <select
                          value={loc.type}
                          onChange={e => handleUpdateLocation(loc.id, { type: e.target.value as LocationType })}
                          className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                        >
                          {LOCATION_TYPES.map(t => (
                            <option key={t.value} value={t.value}>{t.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_ff88dba6f827a1a4054e3f6e" /></label>
                        <select
                          value={loc.parentId ?? ''}
                          onChange={e => handleUpdateLocation(loc.id, { parentId: e.target.value || null })}
                          className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                        >
                          <option value=""><SfProjectMessage id="/source_2c5c8a8d2fcbde8ea51b810e" /></option>
                          {locations.filter(l => l.id !== loc.id).map(l => (
                            <option key={l.id} value={l.id}>{l.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_dc2ba467fc7ac96247845dff" /></label>
                      <CTextarea
                        aria-label={sfProjectCopy.text("/source_4e3a614b089e65fcd658c5ec")}
                        value={loc.description}
                        onChange={e => handleUpdateLocation(loc.id, { description: e.target.value })}
                        className="w-full h-20 p-2 bg-bg-base border border-border rounded text-sm text-text-primary resize-y focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_f26f54dbf91ab4a7466e5a98" /></label>
                      <CInput
                        aria-label={sfProjectCopy.text("/source_f26f54dbf91ab4a7466e5a98")}
                        value={loc.significance}
                        onChange={e => handleUpdateLocation(loc.id, { significance: e.target.value })}
                        className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleDeleteLocation(loc.id)}
                        className="flex items-center gap-1 px-3 py-1.5 text-red-400 hover:bg-red-500/10 text-xs rounded transition-colors"
                      ><SfProjectMessage id="/source_35c5d298fe5c560f2b0c536a" params={{p0: (<Trash2 className="w-3.5 h-3.5" />)}} /></button>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
      </fieldset>
    </div>
  )
}


type SvgPreviewUrl = { source: string; url: string; attempt: number; dispose: () => void }

/** The component owns only its temporary image URL, never stored SVG/media. */
function GeographySvgPreview({ svg }: { svg: string }) {
  const sfProjectCopy2 = useSfProjectCopy()

  const [preview, setPreview] = useState<SvgPreviewUrl | null>(null)
  const owned = useRef<SvgPreviewUrl | null>(null)
  const [failedSource, setFailedSource] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    try {
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
      let disposed = false
      const current: SvgPreviewUrl = { source: svg, url, attempt, dispose: () => {
        if (!disposed) { disposed = true; URL.revokeObjectURL(url) }
      } }
      owned.current = current
      setPreview(current)
      setFailedSource(null)
      return () => {
        if (owned.current === current) owned.current = null
        current.dispose()
      }
    } catch {
      owned.current = null
      setPreview(null)
      setFailedSource(svg)
    }
  }, [svg, attempt])
  const currentUrl = preview?.source === svg && preview.attempt === attempt ? preview.url : undefined
  const handleImageError = () => {
    if (!preview || owned.current !== preview || preview.source !== svg || preview.attempt !== attempt) return
    owned.current = null
    preview.dispose()
    setPreview(null)
    setFailedSource(svg)
  }
  return <div className="rounded-lg overflow-hidden border border-border bg-bg-base">
    {currentUrl ? <img key={`${attempt}:${currentUrl}`} src={currentUrl} onError={handleImageError} alt={sfProjectCopy2.text("/source_7cdfc745c4a197d4234da159")} className="block h-auto w-full" />
      : failedSource === svg && <div role="alert" className="p-3 text-sm text-text-secondary"><SfProjectMessage id="/source_041c06cebea4ad06534cb5c4" params={{p0: (<button type="button" className="ml-3 underline" onClick={() => setAttempt(value => value + 1)}><SfProjectMessage id="/source_0b484155ac5ac8a5bd10ff03" /></button>)}} /></div>}
  </div>
}
