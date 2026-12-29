/**
 * Phase 35-a — 通用词条面板
 *
 * 三栏：领域分类树（左） → 词条列表（中） → 词条详情表单（右，由 fieldSchema 驱动）。
 * 支持内置分类播种、自定义分类增删、词条 CRUD、词条间 ref 关联。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getLang, useTranslation } from '../../i18n'
import { codexCategoryDisplayName, codexDomainDisplayName, codexUiTranslator, type CodexUiKey } from '../../i18n/codex-ui'
import { codexFieldPresentation } from '../../i18n/codex-fields'
import { CodexPanelGuardErrorV1, codexPanelConfigMessage, codexPanelErrorText, codexPanelMessage } from '../../i18n/codex-panel-ui'
import MasterFailure from '../agent/MasterFailure'
import { CInput, CTextarea } from '../shared/CompositionInput'
import {
  Plus, Trash2, EyeOff, Eye, FolderPlus, Boxes, Settings2, X,
  Sparkles, Loader2,
} from 'lucide-react'
import { useCodexStore } from '../../stores/codex'
import {
  parseFieldSchema, filterCodexEntriesByWorld,
  type CodexDomain, type CodexCategory, type CodexEntry,
} from '../../lib/types/codex'
import type { Project, WorkspaceScope } from '../../lib/types'
import { useDialog } from '../shared/Dialog'
import { useAIConfigStore } from '../../stores/ai-config'
import { useWorldGroupStore } from '../../stores/world-group'
import { resolveRequestConfig } from '../../lib/ai/client'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import type { ExtractedCodexEntry } from '../../lib/ai/adapters/structured-extract-adapter'
import { useToast } from '../shared/Toast'
import { resolveScopeLike } from '../../lib/workspace/scope'
import { db } from '../../lib/db/schema'
import { CodexExtractionAdmissionUnavailableV2 } from '../../lib/agent/run/codex-extraction-v2-contract'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import {
  abandonCodexExtractionV1,
  abandonCodexExtractionV2, adoptCodexExtractionCandidateV2, generateCodexExtractionCandidateV2,
  readPendingCodexExtractionCandidateV2, readRecoverableCodexExtractionV2, resumeCodexExtractionCandidateV2,
  saveCodexExtractionAuthorDraftV2,
  type BlockedCodexExtractionRunV2,
  adoptCodexExtractionCandidateV1,
  generateCodexEnrichmentCandidateV1,
  readPendingCodexExtractionCandidateV1,
  readRecoverableCodexExtractionV1,
  resumeCodexExtractionCandidateV1,
} from '../../lib/agent/run/codex-extraction-durable'
import CodexCategoryFieldsEditor from './CodexCategoryFieldsEditor'
import CodexEntryDetail from './CodexEntryDetail'

interface Props {
  /** Deprecated compatibility prop; ordinary new extraction uses frozen V2 admission. */
  experimentalExtractionV2?: boolean
  project: Project
  /** B3:嵌入自然/人文面板时锁定领域并隐藏顶部切换标签(独立面板不传=完整两栏切换) */
  fixedDomain?: CodexDomain
  /**
   * 锁定到指定内置分类(builtInKey 列表)——用于"世界观每个方面下面只显示对应那一类词条"。
   * 传 1 个 key:单分类模式(隐藏左侧分类树,只剩该类的词条)。
   * 传多个 key(如自然资源 mineral/herb/beast):只显示这几类,可在它们间切换。
   */
  fixedCategoryKeys?: string[]
  /** 嵌入模式:去掉外层标题/高度占满,适配面板内嵌 */
  embedded?: boolean
  /** 当前方面上方的整段全貌，作为 AI 拆分词条的默认来源。 */
  extractionSourceText?: string
  compact?: boolean
  androidReview?: boolean
  /** Compatibility view: maintain existing legacy records without new production. */
  existingOnly?: boolean
  initialCategoryKey?: string
}

import { AndroidReview } from '../editor/AndroidReview'

function ExtractionSurface({ android, title, onBack, children }: {
  android: boolean; title: string; onBack: () => void; children: React.ReactNode
}) {
  return android ? <AndroidReview title={title} onBack={onBack}>{children}</AndroidReview> : <>{children}</>
}

const selectionHelp = {
  'zh-CN': '请勾选要写入的词条。保存作者稿会保留改动，重新打开后需再次勾选。',
  en: 'Choose the entries to write. Edits are saved in the draft. Select entries again after reopening.',
  fr: 'Cochez les entrées à enregistrer. Le brouillon conserve les modifications. Refaites votre sélection à la réouverture.',
  de: 'Einträge zur Übernahme auswählen. Der Entwurf speichert Änderungen. Beim erneuten Öffnen bitte neu auswählen.',
  es: 'Marca las entradas que quieras guardar. El borrador conserva los cambios. Vuelve a marcarlas al abrirlo.',
  it: 'Seleziona le voci da inserire. La bozza conserva le modifiche. Riaprendola dovrai selezionare di nuovo le voci.',
}
const DOMAINS: CodexDomain[] = ['natural', 'humanity']

export default function CodexPanel({ project, fixedDomain, fixedCategoryKeys, embedded, extractionSourceText = '', compact = false, androidReview = false, existingOnly = false, initialCategoryKey }: Props) {
  const { lang } = useTranslation()
  const t = codexUiTranslator(lang)
  const dialog = useDialog()
  const toast = useToast()
  const aiConfig = useAIConfigStore(s => s.config)
  const activeGroupId = useWorldGroupStore(s => s.activeGroupId)
  const worldGroups = useWorldGroupStore(s => s.groups)
  const projectId = project.id!
  const {
    categories, entries, loadAll, loading, loadError, loadedScope, localSaveWitnesses,
    addCategory, deleteCategory, setCategoryHidden, updateCategory,
    addEntry, updateEntry, deleteEntry,
  } = useCodexStore()

  // 锁定单一分类:隐藏分类树,只展示该类词条
  const lockedKeys = fixedCategoryKeys
  const lockedSingle = (lockedKeys?.length ?? 0) === 1

  const [domainState, setDomain] = useState<CodexDomain>(fixedDomain ?? 'natural')
  const domain = fixedDomain ?? domainState
  const [activeCatId, setActiveCatId] = useState<number | null>(null)
  const [activeEntryId, setActiveEntryId] = useState<number | null>(null)
  const [showHidden, setShowHidden] = useState(existingOnly)
  // B1:自定义字段管理弹窗
  const [fieldsEditor, setFieldsEditor] = useState<{ category: CodexCategory; scope: NonNullable<typeof loadedScope> } | null>(null)
  // 词条排序方式:order=手动顺序 / importance=重要度降序 / pinyin=拼音首字母
  const [sortMode, setSortMode] = useState<'order' | 'importance' | 'pinyin'>('order')
  const [extractOpen, setExtractOpen] = useState(false)
  const [extractSessionEpoch, setExtractSessionEpoch] = useState(0)
  const [candidateOperation, setCandidateOperation] = useState<'extract' | 'enrich'>('extract')
  const [extractText, setExtractText] = useState('')
  const [supplementTags, setSupplementTags] = useState(true)
  const [extracting, setExtracting] = useState(false)
  const [composing, setComposing] = useState(false)
  const [admitting, setAdmitting] = useState(false)
  const [candidates, setCandidates] = useState<ExtractedCodexEntry[]>([])
  const [selectedCandidates, setSelectedCandidates] = useState<Set<number>>(new Set())
  const [selectionFrozen, setSelectionFrozen] = useState(false)
  const [extractRunId, setExtractRunId] = useState<number | null>(null)
  const [recoverable, setRecoverable] = useState<{
    version?: 2
    canReadOriginal?: boolean
    runId: number
    nextCallIndex: number
    totalCalls: number
    safeToResume: boolean
    requiresNewRequestBinding?: boolean
  } | null>(null)
  const [extractError, setExtractError] = useState<{ key: CodexUiKey; cause?: unknown } | null>(null)
  const [blockedRuns, setBlockedRuns] = useState<BlockedCodexExtractionRunV2[]>([])
  const [candidateVersion, setCandidateVersion] = useState<1 | 2>(1)
  const [draftDirty, setDraftDirty] = useState(false)
  const [authorEdited, setAuthorEdited] = useState<Set<number>>(new Set())
  const extractionEpoch = useRef(0)
  const [v2Prefix, setV2Prefix] = useState<number | null>(null)
  const extractionOwner = useRef<WorkspaceScope | null>(null)
  const generationAbort = useRef<AbortController | null>(null)
  const extractionView = useRef({ project, loadedScope, loading, loadError })
  extractionView.current = { project, loadedScope, loading, loadError }
  const newStartAdmission = useRef<{ operation: 'extract' | 'enrich'; version: 1 | 2; scope: WorkspaceScope } | null>(null)
  const pendingAdmission = useRef<{ epoch: number; scope: WorkspaceScope } | null>(null)
  const assertExtractionScope = useCallback(async (expected: WorkspaceScope) => {
    const check = () => {
      const view = extractionView.current
      if (view.loading || view.loadError || [expected.projectId, expected.worldId, expected.workId].some(id => !Number.isSafeInteger(id) || id < 1)
        || view.project.id !== expected.projectId || view.project.activeWorldId !== expected.worldId || view.project.activeWorkId !== expected.workId
        || view.loadedScope?.projectId !== expected.projectId || view.loadedScope.worldId !== expected.worldId || view.loadedScope.workId !== expected.workId) {
        throw new CodexPanelGuardErrorV1('panelScopeNotReady')
      }
    }
    check()
    const actual = await resolveScopeLike({ ...expected })
    check()
    if (actual.projectId !== expected.projectId || actual.worldId !== expected.worldId || actual.workId !== expected.workId) throw new CodexPanelGuardErrorV1('panelScopeChanged')
    const storedProject = await db.projects.get(expected.projectId)
    check()
    if (storedProject?.activeWorldId !== expected.worldId || storedProject.activeWorkId !== expected.workId) throw new CodexPanelGuardErrorV1('panelPointerChanged')
    return { ...expected }
  }, [])
  const extractionScope = useCallback(async () => {
    const original = extractionOwner.current ?? extractionView.current.loadedScope
    if (!original) throw new CodexPanelGuardErrorV1('panelOwnerMissing')
    const expected = await assertExtractionScope({ ...original })
    extractionOwner.current = expected
    return expected
  }, [assertExtractionScope])
  useEffect(() => {
    const original = pendingAdmission.current?.scope ?? extractionOwner.current
    if (original && (original.projectId !== projectId || original.worldId !== project.activeWorldId || original.workId !== project.activeWorkId)) {
      extractionEpoch.current++
      pendingAdmission.current = null
      newStartAdmission.current = null
      setAdmitting(false)
      generationAbort.current?.abort()
      setExtractError({ key: 'panelWorkChanged' })
    }
  }, [projectId, project.activeWorldId, project.activeWorkId])

  const authorScope = useMemo(() => project.activeWorldId && project.activeWorkId
    ? { projectId, worldId: project.activeWorldId, workId: project.activeWorkId } : projectId,
  [projectId, project.activeWorldId, project.activeWorkId])
  useEffect(() => { void loadAll(authorScope) }, [authorScope, loadAll])
  const [manualError, setManualError] = useState<{ key: CodexUiKey; cause?: unknown } | null>(null)
  const [manualBusy, setManualBusy] = useState(false)
  const perform = async (action: () => void | Promise<void>) => {
    if (manualBusy) return
    setManualBusy(true); setManualError(null)
    try { await flushPendingEditsV1(); await action() }
    catch (cause) { setManualError({ key: 'panelOperationFailed', cause }) }
    finally { setManualBusy(false) }
  }
  const ownerReady = loadedScope?.projectId === projectId
    && (typeof authorScope === 'number' || loadedScope.worldId === authorScope.worldId)
  const dataReady = ownerReady && !loading && !loadError


  const activeGroupBelongsToProject = worldGroups.some(group =>
    group.projectId === projectId && group.id === activeGroupId)
  const scopedWorldGroupId = project.enableMultiWorld
    ? (activeGroupBelongsToProject ? activeGroupId! : undefined)
    : null
  const scopeReady = dataReady && scopedWorldGroupId !== undefined
  const scopedEntries = useMemo(
    () => ownerReady && scopedWorldGroupId !== undefined ? filterCodexEntriesByWorld(entries, scopedWorldGroupId) : [],
    [entries, ownerReady, scopedWorldGroupId],
  )

  // 当前领域的分类（按 order）。若锁定了 builtInKey 列表,则只取那几类(跨域亦可)。
  const domainCats = useMemo(
    () => {
      if (lockedKeys && lockedKeys.length) {
        return categories
          .filter(c => c.builtInKey && lockedKeys.includes(c.builtInKey))
          .sort((a, b) => lockedKeys.indexOf(a.builtInKey!) - lockedKeys.indexOf(b.builtInKey!))
      }
      return categories.filter(c => c.domain === domain).sort((a, b) => a.order - b.order)
    },
    [categories, domain, lockedKeys],
  )
  const visibleCats = useMemo(
    () => domainCats.filter(c => showHidden || !c.hidden),
    [domainCats, showHidden],
  )

  // 默认选中第一个可见分类
  useEffect(() => {
    if (activeCatId && visibleCats.some(c => c.id === activeCatId)) return
    setActiveCatId((visibleCats.find(category => category.builtInKey === initialCategoryKey) ?? visibleCats[0])?.id ?? null)
    setActiveEntryId(null)
  }, [visibleCats, activeCatId, initialCategoryKey])

  const activeCat = categories.find(c => c.id === activeCatId) || null
  const catEntries = useMemo(() => {
    const list = scopedEntries.filter(e => e.categoryId === activeCatId)
    if (sortMode === 'importance') {
      return [...list].sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0) || a.order - b.order)
    }
    if (sortMode === 'pinyin') {
      // localeCompare('zh') 按拼音排序,无需拼音库
      return [...list].sort((a, b) => (typeof a.name === 'string' ? a.name : '').localeCompare(typeof b.name === 'string' ? b.name : '', lang === 'zh-CN' ? 'zh-Hans-CN' : lang))
    }
    return [...list].sort((a, b) => a.order - b.order)
  }, [scopedEntries, activeCatId, sortMode, lang])
  // 同分类内重名的词条名集合(用于"已有同名"提示)
  const dupNames = useMemo(() => {
    const count = new Map<string, number>()
    for (const e of scopedEntries) {
      if (e.categoryId !== activeCatId) continue
      const n = typeof e.name === 'string' ? e.name.trim() : ''
      if (n) count.set(n, (count.get(n) ?? 0) + 1)
    }
    return new Set([...count.entries()].filter(([, n]) => n > 1).map(([k]) => k))
  }, [scopedEntries, activeCatId])
  const activeEntry = catEntries.find(e => e.id === activeEntryId) || null

  // ── 分类操作 ──
  const handleAddCategory = async () => {
    const name = (await dialog.prompt({
      title: () => codexUiTranslator(getLang())('panelNewCategory', { domain: codexDomainDisplayName(getLang(), domain) }),
      placeholder: codexPanelMessage('panelCategoryPlaceholder'),
    }))?.trim()
    if (!name) return
    const id = await addCategory({
      projectId, domain, parentId: null, name, icon: '📁',
      fieldSchema: '[]', hidden: false,
      order: domainCats.length,
    })
    setActiveCatId(id)
    setActiveEntryId(null)
  }

  const handleDeleteCategory = async (cat: CodexCategory) => {
    if (cat.builtInKey) return
    const ok = await dialog.confirm({
      title: () => codexUiTranslator(getLang())('panelDeleteCategory', { name: codexCategoryDisplayName(getLang(), cat) }),
      message: codexPanelMessage('panelDeleteCategoryHelp'),
      confirmText: codexPanelMessage('delete'),
      tone: 'danger',
    })
    if (!ok) return
    await deleteCategory(cat.id!)
  }

  // ── 词条操作 ──
  const handleAddEntry = async () => {
    if (!activeCatId) return
    if (!scopeReady) {
      toast.error({ render: codexPanelMessage('panelDataNotReady') })
      return
    }
    const id = await addEntry({
      projectId, categoryId: activeCatId,
      name: t('newEntry'), summary: '', description: '',
      fields: '{}', refs: '{}',
      order: catEntries.length, worldGroupId: scopedWorldGroupId,
    })
    setActiveEntryId(id)
  }

  const handleDeleteEntry = async (entry: CodexEntry) => {
    const ok = await dialog.confirm({
      title: codexPanelMessage('panelDeleteEntry', { name: entry.name }),
      message: codexPanelMessage('panelDeleteEntryHelp'),
      confirmText: codexPanelMessage('delete'),
      tone: 'danger',
    })
    if (!ok) return
    await deleteEntry(entry.id!)
    if (activeEntryId === entry.id) setActiveEntryId(null)
  }

  const openExtractor = async (operation: 'extract' | 'enrich') => {
    if (extracting || admitting) return
    if (operation === 'extract' && typeof extractionSourceText !== 'string') {
      toast.error({ render: codexPanelMessage('extractSourceInvalid') })
      return
    }
    if (!scopeReady) {
      toast.error({ render: codexPanelMessage('panelDataNotReady') })
      return
    }
    const epoch = ++extractionEpoch.current
    newStartAdmission.current = null
    setAdmitting(true)
    let owner: WorkspaceScope
    try {
      const loaded = extractionView.current.loadedScope
      if (!loaded) throw new CodexPanelGuardErrorV1('panelAdmissionOwnerMissing')
      pendingAdmission.current = { epoch, scope: { ...loaded } }
      owner = await assertExtractionScope({ ...loaded })
    } catch (error) {
      if (epoch === extractionEpoch.current) {
        setManualError({ key: 'extractOwnerNotReady', cause: error })
        toast.error({ render: () => codexPanelErrorText(getLang(), error, 'extractOwnerNotReady') })
      }
      return
    } finally {
      if (pendingAdmission.current?.epoch === epoch) pendingAdmission.current = null
      if (epoch === extractionEpoch.current) setAdmitting(false)
    }
    if (epoch !== extractionEpoch.current) return
    const admission = { operation, version: operation === 'extract' ? 2 as const : 1 as const, scope: Object.freeze({ ...owner }) }
    newStartAdmission.current = Object.freeze(admission)
    setComposing(false)
    setExtractSessionEpoch(epoch)
    extractionOwner.current = { ...owner }
    setAuthorEdited(new Set())
    setCandidateVersion(admission.version)
    setDraftDirty(false)
    setV2Prefix(null)
    setBlockedRuns([])
    setCandidateOperation(operation)
    setExtractText(operation === 'extract' ? extractionSourceText : '')
    setCandidates([])
    setSelectedCandidates(new Set())
    setSelectionFrozen(false)
    setExtractRunId(null)
    setRecoverable(null)
    setExtractError(null)
    setExtractOpen(true)
  }

  const reconciliationCategoryId = activeCat?.id
  const reconcileExtractionState = useCallback(async (options?: { stillCurrent?: () => boolean; preserveLocalDraft?: boolean }) => {
    const epoch = extractionEpoch.current
    const stillCurrent = () => epoch === extractionEpoch.current && (options?.stillCurrent?.() ?? true)
    if (!reconciliationCategoryId || !scopeReady) return
    const scope = await extractionScope()
    if (!stillCurrent()) return
    const filter = { scope, categoryId: reconciliationCategoryId, worldGroupId: scopedWorldGroupId ?? null }
    if (candidateOperation === 'extract') {
      const blocked = new Map<number, BlockedCodexExtractionRunV2>()
      const lookup = { onBlockedRun: (run: BlockedCodexExtractionRunV2) => { blocked.set(run.runId, run) } }
      const pending = await readPendingCodexExtractionCandidateV2(filter, lookup)
      if (!stillCurrent()) return
      setBlockedRuns([...blocked.values()])
      if (pending?.candidate) {
        setCandidateVersion(2); setExtractRunId(pending.snapshot.run.id); setRecoverable(null)
        if (options?.preserveLocalDraft && !pending.selectionFrozen) {
          setSelectionFrozen(false); setV2Prefix(pending.snapshot.projection.lastSequence); return
        }
        setCandidates(pending.draft?.entries ?? pending.candidate.entries)
        setAuthorEdited(new Set((pending.draft?.editPaths ?? []).map(path => Number(path.split('.')[1]))))
        setExtractText(pending.materials.source.rawText); setSupplementTags(pending.materials.root.supplementTags)
        setSelectedCandidates(new Set(pending.intent?.review.selectedIndexes ?? (androidReview ? [] : pending.candidate.entries.map((_, index) => index))))
        setSelectionFrozen(pending.selectionFrozen); setV2Prefix(pending.snapshot.projection.lastSequence); setDraftDirty(false)
        return
      }
      const recovery = await readRecoverableCodexExtractionV2(filter, lookup)
      if (!stillCurrent()) return
      setBlockedRuns([...blocked.values()])
      if (recovery) {
        setCandidateVersion(2); setExtractRunId(null); setCandidates([]); setSelectionFrozen(false)
        setExtractText(recovery.materials.source.rawText); setSupplementTags(recovery.materials.root.supplementTags)
        const pendingCalls = recovery.calls.filter(call => !recovery.results.some(result => result.body.callId === call.body.callId))
        const canPostprocess = (call: typeof pendingCalls[number]) => recovery.responses.some(row => row.body.callId === call.body.callId
          && ['complete','incomplete'].includes(row.body.response.completion))
        const unknownHTTP = pendingCalls.some(call => !call.body.nativeRequest && !canPostprocess(call))
        setRecoverable({ version: 2, runId: recovery.snapshot.run.id, nextCallIndex: recovery.results.length,
          totalCalls: recovery.plan.frames.length, safeToResume: !unknownHTTP && ['running','planned'].includes(recovery.snapshot.projection.state),
          canReadOriginal: pendingCalls.some(call => Boolean(call.body.nativeRequest)), requiresNewRequestBinding: false })
        setV2Prefix(recovery.snapshot.projection.lastSequence)
        return
      }
    }
    const legacyFilter = { ...filter, operation: candidateOperation }
    const pending = await readPendingCodexExtractionCandidateV1(legacyFilter)
    if (!stillCurrent()) return
    if (pending) {
      setCandidateVersion(1); setExtractRunId(pending.snapshot.run.id); setRecoverable(null); setCandidates(pending.candidate.entries)
      setExtractText((pending.candidate.plan.request.operation ?? 'extract') === 'extract' ? pending.candidate.plan.request.sourceText : pending.candidate.plan.request.authorRequest)
      setSupplementTags(pending.candidate.plan.request.supplementTags)
      setSelectedCandidates(new Set(pending.selectedIndexes ?? (androidReview ? [] : pending.candidate.entries.map((_, index) => index))))
      setSelectionFrozen(pending.selectedIndexes != null)
      return
    }
    setExtractRunId(null); setCandidates([]); setSelectedCandidates(new Set()); setSelectionFrozen(false)
    const recovery = await readRecoverableCodexExtractionV1(legacyFilter)
    if (!stillCurrent()) return
    setRecoverable(recovery ? { runId: recovery.snapshot.run.id, nextCallIndex: recovery.nextCallIndex, totalCalls: recovery.totalCalls,
      safeToResume: recovery.safeToResume && !recovery.requiresNewRequestBinding, requiresNewRequestBinding: recovery.requiresNewRequestBinding } : null)
    if (recovery?.request) {
      setCandidateVersion(1)
      setExtractText((recovery.request.operation ?? 'extract') === 'extract' ? recovery.request.sourceText : recovery.request.authorRequest ?? '')
      setSupplementTags(recovery.request.supplementTags)
    }
  }, [reconciliationCategoryId, candidateOperation, extractionScope, scopeReady, scopedWorldGroupId, androidReview])
  useEffect(() => {
    if (!extractOpen || !reconciliationCategoryId || !scopeReady) return
    const epoch = extractionEpoch.current
    let active = true
    // Read-only consumers have their own immutable scope/ref checks. React's
    // epoch/cleanup suppress stale view updates without altering durable data.
    void reconcileExtractionState({ stillCurrent: () => active }).catch(error => { if (active && epoch === extractionEpoch.current) setExtractError({ key: 'extractRestoreFailed', cause: error }) })
    return () => { active = false }
  }, [extractOpen, extractSessionEpoch, reconciliationCategoryId, reconcileExtractionState, scopeReady, projectId, project.activeWorldId, project.activeWorkId, loadedScope?.projectId, loadedScope?.worldId, loadedScope?.workId])

  const blocksCurrentExtraction = candidateOperation === 'extract' && blockedRuns.some(run => !run.target
    || run.target.categoryId === activeCatId && run.target.worldGroupId === (scopedWorldGroupId ?? null))
  const handleExtractEntries = async () => {
    if (composing || admitting || pendingAdmission.current || extracting || !activeCat || !extractText.trim() || blocksCurrentExtraction) return
    const effectiveConfig = resolveRequestConfig(aiConfig, {
      category: candidateOperation === 'extract' ? 'codex.extract' : 'codex.enrich',
    }).config
    if (!isAIConfigReady(effectiveConfig)) { toast.error({ render: () => codexPanelConfigMessage(getLang(), { provider: effectiveConfig.provider }) }); return }
    // A new dispatch owns the view; an older empty lookup cannot erase its candidate.
    const epoch = ++extractionEpoch.current
    setExtracting(true)
    setExtractError(null)
    try {
      const admission = newStartAdmission.current
      if (!admission || admission.operation !== candidateOperation || admission.version !== (candidateOperation === 'extract' ? 2 : 1)) throw new CodexPanelGuardErrorV1('panelAdmissionMissing')
      if (candidateOperation === 'extract') {
        // Re-read before either V1 or V2 starts. A readonly lookup failure is
        // never converted into permission to replace a possibly paid request.
        const scope = await extractionScope(), blocked: BlockedCodexExtractionRunV2[] = []
        const filter = { scope, categoryId: activeCat.id!, worldGroupId: scopedWorldGroupId ?? null }
        const lookup = { onBlockedRun: (run: BlockedCodexExtractionRunV2) => { blocked.push(run) } }
        const pending = await readPendingCodexExtractionCandidateV2(filter, lookup)
        const recovery = await readRecoverableCodexExtractionV2(filter, lookup)
        const legacyPending = await readPendingCodexExtractionCandidateV1({ ...filter, operation: 'extract' })
        const legacyRecovery = await readRecoverableCodexExtractionV1({ ...filter, operation: 'extract' })
        await extractionScope()
        if (epoch !== extractionEpoch.current) return
        setBlockedRuns([...new Map(blocked.map(run => [run.runId, run])).values()])
        if (pending || recovery || legacyPending || legacyRecovery || blocked.some(run => !run.target || run.target.categoryId === filter.categoryId && run.target.worldGroupId === filter.worldGroupId)) {
          // This page has not dispatched: preserve its edited input rather than
          // auto-restoring a different tab's paid source over it.
          setExtractError({ key: 'panelPendingRun' })
          return
        }
      }
      if (candidateOperation === 'extract') {
        const frozenScope = await assertExtractionScope(admission.scope)
        if (epoch !== extractionEpoch.current) return
        const controller = new AbortController(); generationAbort.current = controller
        const generated = await generateCodexExtractionCandidateV2({ scope: frozenScope, aiConfig,
          request: { categoryId: activeCat.id!, worldGroupId: scopedWorldGroupId ?? null, sourceText: extractText, supplementTags }, signal: controller.signal })
        if (epoch !== extractionEpoch.current) return
        setCandidateVersion(2); setExtractRunId(generated.snapshot.run.id); setRecoverable(null); setCandidates(generated.candidate.entries)
        setSelectedCandidates(new Set<number>(androidReview ? [] : generated.candidate.entries.map((_, index) => index))); setSelectionFrozen(false)
        setV2Prefix(generated.snapshot.projection.lastSequence); setDraftDirty(false)
        return
      }
      const shared = {
        scope: await extractionScope(), aiConfig,
      }
      const generated = await generateCodexEnrichmentCandidateV1({
        ...shared,
        request: { categoryId: activeCat.id!, worldGroupId: scopedWorldGroupId ?? null, authorRequest: extractText, supplementTags },
      })
      if (epoch !== extractionEpoch.current) return
      setExtractRunId(generated.snapshot.run.id)
      setRecoverable(null)
      setCandidates(generated.candidate.entries)
      setSelectedCandidates(new Set<number>(androidReview ? [] : generated.candidate.entries.map((_, index) => index)))
      setSelectionFrozen(false)
      if (!generated.candidate.entries.length) toast.info({ render: codexPanelMessage('enrichEmpty') })
    } catch (error) {
      if (epoch !== extractionEpoch.current) return
      setExtractError({ key: 'extractFailed', cause: error })
      if (error instanceof CodexExtractionAdmissionUnavailableV2) return
      try {
        await reconcileExtractionState()
      } catch { /* Preserve original failure. */ }
    } finally {
      generationAbort.current = null
      setExtracting(false)
    }
  }

  const handleResumeExtraction = async () => {
    if (!recoverable || (!recoverable.safeToResume && !recoverable.canReadOriginal) || extracting) return
    const epoch = extractionEpoch.current
    setExtracting(true)
    setExtractError(null)
    try {
      if (recoverable.version === 2) {
        await resumeCodexExtractionCandidateV2({ scope: await extractionScope(), runId: recoverable.runId, aiConfig })
        if (epoch !== extractionEpoch.current) return
        await reconcileExtractionState()
        return
      }
      const resumed = await resumeCodexExtractionCandidateV1({
        scope: await extractionScope(), runId: recoverable.runId, aiConfig,
      })
      if (epoch !== extractionEpoch.current) return
      setExtractRunId(resumed.snapshot.run.id)
      setRecoverable(null)
      setCandidates(resumed.candidate.entries)
      setSelectedCandidates(new Set<number>(androidReview ? [] : resumed.candidate.entries.map((_, index) => index)))
      setSelectionFrozen(false)
    } catch (error) {
      if (epoch !== extractionEpoch.current) return
      setExtractError({ key: 'extractResumeFailed', cause: error })
      try { await reconcileExtractionState() } catch { /* Preserve original failure. */ }
    } finally {
      setExtracting(false)
    }
  }

  const handleAdoptCandidates = async () => {
    if (!activeCat || !scopeReady || extractRunId == null || extracting || composing) return
    const epoch = extractionEpoch.current
    setExtracting(true)
    if (candidateVersion === 2) setSelectionFrozen(true)
    setExtractError(null)
    let result: Awaited<ReturnType<typeof adoptCodexExtractionCandidateV1>>
    try {
      const frozenScope = await extractionScope()
      result = candidateVersion === 2 ? await adoptCodexExtractionCandidateV2({ scope: frozenScope, runId: extractRunId,
        selectedIndexes: [...selectedCandidates], entries: structuredClone(candidates) }) : await adoptCodexExtractionCandidateV1({
        scope: frozenScope, runId: extractRunId, selectedIndexes: [...selectedCandidates] })
    } catch (error) {
      if (epoch !== extractionEpoch.current) { setExtracting(false); return }
      setExtractError({ key: 'extractAdoptFailed', cause: error })
      try { await reconcileExtractionState({ preserveLocalDraft: candidateVersion === 2 }) } catch { /* Preserve original failure. */ }
      setExtracting(false)
      return
    }
    if (epoch !== extractionEpoch.current) { setExtracting(false); return }
    setExtractOpen(false)
    setExtractRunId(null)
    setCandidates([])
    setSelectionFrozen(false)
    try {
      await loadAll(projectId)
      toast.success({ render: codexPanelMessage('extractWritten', { count: result.written }) })
    } catch {
      toast.error({ render: codexPanelMessage('extractWrittenRefreshFailed', { count: result.written }) })
    } finally {
      setExtracting(false)
    }
  }

  const handleAbandonExtraction = async (close = true) => {
    const runId = extractRunId ?? recoverable?.runId
    if (runId == null || extracting) return
    if (candidateVersion === 2 && draftDirty && !await dialog.confirm({ title: codexPanelMessage('extractDraftUnsaved'),
      message: codexPanelMessage('extractDiscardHelp'), confirmText: codexPanelMessage('extractDiscard'), tone: 'danger' })) return
    const original = extractionOwner.current
    if (close && original && (original.worldId !== project.activeWorldId || original.workId !== project.activeWorkId)) {
      setExtractOpen(false); return
    }
    const epoch = extractionEpoch.current
    setExtracting(true)
    try {
      if (candidateVersion === 2) {
        await abandonCodexExtractionV2({ scope: await extractionScope(), runId })
      } else {
        await abandonCodexExtractionV1({ scope: await extractionScope(), runId })
      }
      if (epoch !== extractionEpoch.current) return
      setExtractRunId(null)
      setRecoverable(null)
      setCandidates([])
      setSelectedCandidates(new Set())
      setSelectionFrozen(false)
      setExtractError(null)
      if (close) setExtractOpen(false)
    } catch (error) {
      if (epoch !== extractionEpoch.current) return
      setExtractError({ key: 'extractAbandonFailed', cause: error })
    } finally {
      setExtracting(false)
    }
  }

  const updateCandidateDraft = (index: number, patch: Partial<ExtractedCodexEntry>) => {
    if (candidateVersion !== 2 || selectionFrozen || extracting) return
    setCandidates(previous => previous.map((entry, at) => at === index ? { ...entry, ...patch } : entry))
    setAuthorEdited(previous => new Set([...previous, index])); setDraftDirty(true)
  }
  const handleSaveCandidateDraft = async () => {
    if (candidateVersion !== 2 || selectionFrozen || extracting || composing || extractRunId == null || v2Prefix == null) return
    const epoch = extractionEpoch.current
    setExtracting(true); setExtractError(null)
    try {
      const saved = await saveCodexExtractionAuthorDraftV2({ scope: await extractionScope(), runId: extractRunId,
        expectedLastSequence: v2Prefix, entries: structuredClone(candidates), selectedIndexes: [...selectedCandidates] })
      if (epoch !== extractionEpoch.current) return
      setCandidates(saved.draft.entries); setV2Prefix(saved.snapshot.projection.lastSequence); setDraftDirty(false)
      setAuthorEdited(new Set(saved.draft.editPaths.map(path => Number(path.split('.')[1]))))
      return true
    } catch (error) { if (epoch === extractionEpoch.current) setExtractError({ key: 'extractDraftSaveFailed', cause: error }) }
    finally { setExtracting(false) }
  }

  const leaveReview = async () => {
    if (extracting || composing || admitting) return
    if (draftDirty && candidateVersion === 2 && !selectionFrozen && !await handleSaveCandidateDraft()) return
    setExtractOpen(false)
  }

  const candidateFieldDisplay = (category: CodexCategory, key: string) => {
    const field = parseFieldSchema(category.fieldSchema).find(field => field.key === key)
    return field ? codexFieldPresentation(lang, category, field) : { label: key, optionLabel: (value: string) => value }
  }

  return (
    <div className={embedded
      ? `flex min-w-0 flex-col ${compact ? 'max-h-[40rem] overflow-y-auto' : lockedSingle ? 'h-80 overflow-hidden' : 'h-[30rem] overflow-hidden'} border border-border rounded-xl`
      : 'h-full flex flex-col'}>
      {loadError && <MasterFailure cause={loadError} message={t('panelLoadFailed')} className="p-2 text-xs text-red-400">
        <button type="button" onClick={() => { void loadAll(authorScope) }} className="ml-2 underline">{t('panelReload')}</button>
      </MasterFailure>}
      {manualError && <MasterFailure cause={manualError.cause} message={codexPanelErrorText(lang, manualError.cause, manualError.key)} className="p-2 text-xs text-red-400" />}
      <div className="contents" inert={!dataReady}>
      {/* 顶部：领域切换(嵌入且锁定领域时隐藏;单分类锁定时整条隐藏) */}
      {!lockedSingle && (
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-border">
        {!fixedDomain && !lockedKeys && (
          <>
            <Boxes className="w-5 h-5 text-accent" />
            <h2 className="text-base font-semibold text-text-primary mr-2">{t('panelTitle')}</h2>
            <div className="flex rounded-lg bg-bg-elevated p-0.5">
              {DOMAINS.map(d => (
                <button
                  key={d}
                  onClick={() => { void perform(() => { setDomain(d); setActiveEntryId(null) }) }}
                  className={`px-3 py-1 text-sm rounded-md transition ${
                    domain === d ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
                  }`}
                >
                  {codexDomainDisplayName(lang, d)}
                </button>
              ))}
            </div>
          </>
        )}
        {fixedDomain && <span className="text-sm font-medium text-text-secondary">{t('panelDomainTitle', { domain: codexDomainDisplayName(lang, fixedDomain) })}</span>}
        <button
          onClick={() => setShowHidden(v => !v)}
          className="ml-auto text-xs text-text-muted hover:text-text-primary inline-flex items-center gap-1"
          title={t('panelHiddenToggle')}
        >
          {showHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          {showHidden ? t('panelHiddenShown') : t('panelShowHidden')}
        </button>
      </div>
      )}

      <div className={compact ? 'flex flex-col min-w-0' : 'flex-1 flex min-h-0'}>
        {/* 左：分类列表(单分类锁定时隐藏) */}
        {!lockedSingle && (
        <div className={compact ? 'min-w-0 border-b border-border flex flex-col' : 'w-44 shrink-0 border-r border-border flex flex-col'}>
          <div className={compact ? 'flex flex-wrap gap-1 p-2 max-h-40 overflow-y-auto' : 'flex-1 overflow-y-auto p-2 space-y-0.5'}>
            {visibleCats.map(cat => (
              <div
                key={cat.id}
                onClick={() => { void perform(() => { setActiveCatId(cat.id!); setActiveEntryId(null) }) }}
                className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer text-sm transition ${
                  activeCatId === cat.id ? 'bg-accent/10 text-accent' : 'hover:bg-bg-hover text-text-primary'
                } ${cat.hidden ? 'opacity-50' : ''}`}
              >
                <span>{cat.icon || '📁'}</span>
                <span className="truncate flex-1">{codexCategoryDisplayName(lang, cat)}</span>
                <span className="text-[10px] text-text-muted">
                  {scopedEntries.filter(e => e.categoryId === cat.id).length || ''}
                </span>
                {cat.builtInKey ? (
                  <button
                    onClick={(e) => { e.stopPropagation(); void perform(() => setCategoryHidden(cat.id!, !cat.hidden)) }}
                    className="opacity-0 group-hover:opacity-100 text-text-muted hover:text-text-primary"
                    title={cat.hidden ? t('panelUnhide') : t('panelHideBuiltin')}
                  >
                    {cat.hidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                ) : (
                  <button
                    onClick={(e) => { e.stopPropagation(); void perform(() => handleDeleteCategory(cat)) }}
                    className="opacity-0 group-hover:opacity-100 text-text-muted hover:text-red-400"
                    title={t('panelDeleteCategoryAction')}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {!lockedKeys && (
            <button
              onClick={() => { void perform(handleAddCategory) }}
              className="m-2 px-2 py-1.5 text-xs rounded-lg border border-dashed border-border text-text-muted hover:text-accent hover:border-accent/50 inline-flex items-center justify-center gap-1"
            >
              <FolderPlus className="w-3.5 h-3.5" /> {t('panelAddCategory')}
            </button>
          )}
        </div>
        )}

        {/* 中：词条列表 */}
        <div className={compact ? 'min-w-0 border-b border-border flex flex-col' : 'w-52 shrink-0 border-r border-border flex flex-col'}>
          {/* 排序下拉 */}
          <div className="px-2 pt-2 pb-1 flex items-center gap-1.5">
            <span className="text-[10px] text-text-muted shrink-0">{t('sort')}</span>
            <select
              value={sortMode}
              onChange={e => setSortMode(e.target.value as typeof sortMode)}
              className="flex-1 text-[11px] bg-bg-elevated border border-border rounded px-1.5 py-1 text-text-secondary"
            >
              <option value="order">{t('sortDefault')}</option>
              <option value="importance">{t('sortImportance')}</option>
              <option value="pinyin">{t('sortName')}</option>
            </select>
          </div>
          <div className="flex-1 overflow-y-auto p-2 pt-1 space-y-0.5">
            {catEntries.length === 0 && (
              <p className="text-xs text-text-muted px-2 py-3 text-center">{t('panelEmpty')}</p>
            )}
            {catEntries.map(entry => (
              <div
                key={entry.id}
                onClick={() => { void perform(() => setActiveEntryId(entry.id!)) }}
                className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer text-sm transition ${
                  activeEntryId === entry.id ? 'bg-accent/10 text-accent' : 'hover:bg-bg-hover text-text-primary'
                }`}
              >
                <span>{typeof entry.icon === 'string' ? entry.icon : activeCat?.icon || '•'}</span>
                <span className="truncate flex-1">{typeof entry.name === 'string' ? entry.name || t('unnamed') : t('invalidName')}</span>
                {typeof entry.name === 'string' && entry.name && dupNames.has(entry.name.trim()) && (
                  <span className="text-amber-400 shrink-0" title={t('panelDuplicate')}>⚠</span>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); void perform(() => handleDeleteEntry(entry)) }}
                  className="opacity-0 group-hover:opacity-100 text-text-muted hover:text-red-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
          {!existingOnly && <div className="m-2 space-y-1.5">
            <button
              onClick={() => openExtractor('extract')}
              disabled={!activeCatId || !scopeReady}
              className="w-full px-2 py-1.5 text-xs rounded-lg border border-accent/30 text-accent hover:bg-accent/10 disabled:opacity-40 inline-flex items-center justify-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" /> {t('panelExtract')}
            </button>
            <button
              onClick={() => openExtractor('enrich')}
              disabled={!activeCatId || !scopeReady}
              className="w-full px-2 py-1.5 text-xs rounded-lg border border-violet-500/30 text-violet-400 hover:bg-violet-500/10 disabled:opacity-40 inline-flex items-center justify-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" /> {t('panelEnrich')}
            </button>
            <button
              onClick={() => { void perform(handleAddEntry) }}
              disabled={!activeCatId || !scopeReady}
              className="w-full px-2 py-1.5 text-xs rounded-lg bg-accent text-white hover:bg-accent/90 disabled:opacity-40 inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> {t('panelAddEntry')}
            </button>
            {/* B1:管理本分类的专属字段(增删改字段 schema) */}
            <button
              onClick={() => { if (activeCat && loadedScope) setFieldsEditor({ category: activeCat, scope: loadedScope }) }}
              disabled={!activeCat}
              className="w-full px-2 py-1.5 text-xs rounded-lg border border-border text-text-secondary hover:text-accent hover:border-accent/50 disabled:opacity-40 inline-flex items-center justify-center gap-1"
              title={t('panelFieldsHelp')}
            >
              <Settings2 className="w-3.5 h-3.5" /> {t('panelFields')}
            </button>
          </div>}
        </div>

        {/* 右：词条详情 */}
        <div className={compact ? 'min-w-0 min-h-24' : 'flex-1 overflow-y-auto min-w-0'}>
          {activeEntry && activeCat ? (
            <CodexEntryDetail
              key={activeEntry.id}
              entry={activeEntry}
              category={activeCat}
              allCategories={categories}
              allEntries={scopedEntries}
              nameDuplicate={typeof activeEntry.name === 'string' && !!activeEntry.name && dupNames.has(activeEntry.name.trim())}
              localSave={localSaveWitnesses && loadedScope ? { scope: loadedScope, witness: localSaveWitnesses[activeEntry.id!] ?? null } : undefined}
              onChange={(patch, expected) => updateEntry(activeEntry.id!, patch, { scope: loadedScope!, expected })}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-text-muted text-sm">
              {activeCat ? t('panelSelectEntry') : t('panelSelectCategory')}
            </div>
          )}
        </div>
      </div>

      {/* B1:自定义字段管理弹窗 — 编辑本分类的 fieldSchema(内置类也可改) */}
      {fieldsEditor && (
        <CodexCategoryFieldsEditor
          category={fieldsEditor.category}
          onClose={() => setFieldsEditor(null)}
          onSave={async fieldSchema => { await updateCategory(fieldsEditor.category.id!, { fieldSchema }, { scope: fieldsEditor.scope, expected: fieldsEditor.category }); setFieldsEditor(null) }}
        />
      )}
      {extractOpen && activeCat && (
        <ExtractionSurface android={androidReview} title={codexCategoryDisplayName(lang, activeCat)} onBack={() => void leaveReview()}>
        <div data-an-extraction={androidReview ? (candidates.length ? 'results' : 'source') : undefined} className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-bg-surface border border-border rounded-xl p-4 space-y-3" onCompositionStartCapture={() => setComposing(true)} onCompositionEndCapture={() => setComposing(false)} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-text-primary">
                  {t(candidateOperation === 'extract' ? (candidateVersion === 2 ? 'extractTitleV2' : 'extractTitleV1') : 'enrichTitle', { name: codexCategoryDisplayName(lang, activeCat) })}
                </h3>
                <p className="text-xs text-text-muted">
                  {candidateOperation === 'extract'
                    ? candidateVersion === 2 ? t('extractIntroV2') : t('extractIntroV1')
                    : t('enrichIntro')}
                  {' '}{t('confirmBeforeWrite')}
                </p>
              </div>
              <button aria-label={t('extractClose')} disabled={extracting} className="disabled:opacity-40" onClick={() => {
                if (androidReview && !admitting) { void leaveReview(); return }
                if (admitting) {
                  extractionEpoch.current++
                  pendingAdmission.current = null
                  newStartAdmission.current = null
                  setAdmitting(false)
                  setExtractOpen(false)
                  return
                }
                if (extracting) return
                if (selectionFrozen) setExtractOpen(false)
                else if (extractRunId != null || recoverable) void handleAbandonExtraction(true)
                else setExtractOpen(false)
              }}><X className="w-4 h-4 text-text-muted" /></button>
            </div>
            <CTextarea value={extractText} onChange={e => setExtractText(e.target.value)} rows={8}
              disabled={extractRunId != null || recoverable != null}
              placeholder={candidateOperation === 'extract'
                ? t('extractPlaceholder')
                : t('enrichPlaceholder')}
              className="w-full p-3 bg-bg-base border border-border rounded-lg text-sm text-text-primary resize-y disabled:opacity-60" />
            <label className="flex items-start gap-2 text-xs text-text-secondary">
              <input type="checkbox" checked={supplementTags} onChange={e => setSupplementTags(e.target.checked)}
                disabled={extractRunId != null || recoverable != null} className="mt-0.5 accent-accent disabled:opacity-60" />
              <span>{t('extractSupplementTags')} <span className="text-amber-400">{t('extractTokenWarning')}</span></span>
            </label>
            <button onClick={handleExtractEntries} disabled={composing || admitting || !newStartAdmission.current || extracting || !extractText.trim() || extractRunId != null || recoverable != null || blocksCurrentExtraction}
              className="px-3 py-1.5 bg-accent text-white rounded-lg text-sm disabled:opacity-40 inline-flex items-center gap-1.5">
              {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {extracting
                ? candidateOperation === 'extract' ? t('extracting') : t('enriching')
                : candidateOperation === 'extract' ? t('extractStart') : t('enrichStart')}
            </button>
            {candidateVersion === 2 && extracting && generationAbort.current && !selectionFrozen && <button
              onClick={() => generationAbort.current?.abort()} className="rounded border border-border px-3 py-1.5 text-xs">{t('extractStop')}</button>}
            {recoverable && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-text-secondary">
                <p>
                  {t('recoveryProgress', { done: recoverable.nextCallIndex, total: recoverable.totalCalls })}{' '}
                  {recoverable.version === 2 ? t('recoveryV2') : recoverable.requiresNewRequestBinding ? t('recoveryLegacyBinding')
                    : recoverable.safeToResume ? t('recoverySafe') : t('recoveryUnknown')}
                </p>
                <div className="mt-2 flex gap-2">
                  {(recoverable.safeToResume || recoverable.canReadOriginal) && (
                    <button onClick={() => void handleResumeExtraction()} disabled={extracting}
                      className="rounded bg-accent px-2.5 py-1 text-white disabled:opacity-40">{recoverable.version === 2 ? t('recoveryVerifyContinue') : t('recoveryContinue')}</button>
                  )}
                  <button onClick={() => void handleAbandonExtraction(false)} disabled={extracting}
                    className="rounded border border-border px-2.5 py-1 text-text-muted disabled:opacity-40">{t('recoveryAbandon')}</button>
                </div>
              </div>
            )}
            {blockedRuns.length > 0 && <aside aria-label={t('blockedAria')} className="rounded border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-text-secondary">
              <p>{t('blockedCount', { count: blockedRuns.length })}</p>
              {blocksCurrentExtraction && <p>{t('blockedCurrent')}</p>}
              {blockedRuns.slice(0, 8).map(run => <details key={`${run.scope.workId}:${run.runId}`} className="mt-2">
                <summary>{t('blockedRunTitle', { id: run.runId, target: run.target ? t('blockedTarget', { category: run.target.categoryId, group: run.target.worldGroupId ?? t('blockedDefaultGroup') }) : t('blockedTargetUnknown') })}</summary>
                <MasterFailure cause={run.message} message={t(run.reason === 'incomplete-or-corrupt-evidence' ? 'blockedEvidence' : 'blockedUnverified')} className="text-xs" /><p>{t('blockedDetails', { work: run.scope.workId, sequence: run.lastSequence ?? t('blockedUnknown'), refs: run.evidenceRefCount })}</p>
                <ul>{run.originalRefs.map((ref, index) => <li key={index}><code>{ref.artifactKind}: {ref.contentHash}</code></li>)}</ul>
                {run.evidenceRefCount > run.originalRefs.length && <p>{t('blockedPartialRefs')}</p>}
              </details>)}
              {blockedRuns.length > 8 && <p>{t('blockedRecent')}</p>}
            </aside>}
            {extractError && <MasterFailure cause={extractError.cause} message={codexPanelErrorText(lang, extractError.cause, extractError.key)} className="rounded bg-error/10 p-2 text-xs text-error" />}
            {extractRunId != null && (
              <div className="space-y-2 border-t border-border pt-3">
                {candidates.length === 0 && (
                  <p className="rounded-lg border border-border bg-bg-base p-3 text-xs text-text-muted">
                    {t('extractNoNew')}
                  </p>
                )}
                {selectionFrozen && (
                  <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-text-secondary">
                    {t('extractSelectionFrozen')}
                  </p>
                )}
                {androidReview && candidates.length > 0 && !selectionFrozen && <p className="text-sm text-text-secondary">{selectionHelp[lang] ?? selectionHelp.en}</p>}
                {candidates.map((item, index) => (
                  <div key={index}><label className="flex gap-3 p-3 border border-border rounded-lg bg-bg-base">
                    <input type="checkbox" checked={selectedCandidates.has(index)} disabled={selectionFrozen} onChange={() => {
                      setSelectedCandidates(prev => {
                        const next = new Set(prev)
                        if (next.has(index)) next.delete(index); else next.add(index)
                        return next
                      })
                    }} className="mt-1 accent-accent" />
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-text-primary">{item.name}</div>
                      <div className="text-xs text-text-muted">{item.summary}</div>
                      <details className="mt-2 text-xs text-text-secondary">
                        <summary className="cursor-pointer text-accent">{t('candidateFull')}</summary>
                        <p className="mt-2 whitespace-pre-wrap break-words">{item.description}</p>
                        <dl className="mt-2 space-y-1">
                          {Object.entries(item.fields).map(([key, value]) => <div key={key}>
                            <dt className="text-text-muted">{candidateFieldDisplay(activeCat, key).label}</dt>
                            <dd className="whitespace-pre-wrap break-words">{value ? candidateFieldDisplay(activeCat, key).optionLabel(value) : t('candidateEmptyField')}</dd>
                          </div>)}
                        </dl>
                        <p className="mt-2">{t('candidateFacts', { icon: item.icon || t('none'), importance: item.importance ?? 0 })}</p>
                        <p>{t('candidateTags', { tags: item.tags.length ? item.tags.join(lang === 'zh-CN' ? '、' : ', ') : t('none') })}</p>
                      </details>
                      {item.provenance === 'ai-created-suggestion' ? (
                        <div className="mt-1 text-[10px] text-violet-400">{t('candidateSuggestion')}</div>
                      ) : item.evidenceQuotes?.length ? (
                        <div className="mt-1 space-y-0.5 text-[10px] text-emerald-400">
                          {item.evidenceQuotes.map((quote, quoteIndex) => (
                            <div key={quoteIndex}>{t('candidateEvidence', { quote })}</div>
                          ))}
                        </div>
                      ) : null}
                      {item.tags.length > 0 && <div className="mt-1 text-[10px] text-accent">{item.tags.map(t => `#${t}`).join(' ')}</div>}
                    </div>
                  </label>
                  {candidateVersion === 2 && (
                    <details className="mt-1 rounded border border-border p-3 text-xs text-text-secondary">
                      <summary className="cursor-pointer text-accent">{authorEdited.has(index) ? t('candidateEdited') : t('candidateEdit')}</summary>
                      <div className="mt-2 grid gap-2">
                        <label>{t('name')}<CInput aria-label={t('candidateName', { index: index + 1 })} value={item.name} disabled={selectionFrozen || extracting}
                          onChange={event => updateCandidateDraft(index, { name: event.target.value })} className="block w-full rounded border border-border bg-bg-base p-2" /></label>
                        <label>{t('summaryLabel')}<CTextarea aria-label={t('candidateSummary', { index: index + 1 })} value={item.summary} disabled={selectionFrozen || extracting}
                          onChange={event => updateCandidateDraft(index, { summary: event.target.value })} className="block w-full rounded border border-border bg-bg-base p-2" /></label>
                        <label>{t('description')}<CTextarea aria-label={t('candidateDescription', { index: index + 1 })} value={item.description} rows={5} disabled={selectionFrozen || extracting}
                          onChange={event => updateCandidateDraft(index, { description: event.target.value })} className="block w-full rounded border border-border bg-bg-base p-2" /></label>
                        {parseFieldSchema(activeCat.fieldSchema).filter(field => field.type !== 'ref').map(field => {
                          const display = codexFieldPresentation(lang, activeCat, field)
                          const value = item.fields[field.key] ?? ''
                          const setValue = (value: string) => {
                            const fields = { ...item.fields }; if (value.trim()) fields[field.key] = value; else delete fields[field.key]
                            updateCandidateDraft(index, { fields })
                          }
                          return <label key={field.key}>{display.label}
                            {field.type === 'select' ? <select aria-label={display.label} value={value} disabled={selectionFrozen || extracting}
                              onChange={event => setValue(event.target.value)} className="block w-full rounded border border-border bg-bg-base p-2">
                              <option value="">{t('unselected')}</option>
                              {value && !field.options?.includes(value) && <option value={value}>{value}</option>}
                              {(field.options || []).map(option => <option key={option} value={option}>{display.optionLabel(option)}</option>)}
                            </select> : <CTextarea value={value} disabled={selectionFrozen || extracting} onChange={event => setValue(event.target.value)}
                              className="block w-full rounded border border-border bg-bg-base p-2" />}
                          </label>
                        })}
                        <label>{t('icon')}<CInput value={item.icon} disabled={selectionFrozen || extracting} onChange={event => updateCandidateDraft(index, { icon: event.target.value })}
                          className="ml-2 rounded border border-border bg-bg-base p-1" /></label>
                        <label>{t('importance')}<input type="number" min={0} max={5} value={item.importance} disabled={selectionFrozen || extracting}
                          onChange={event => updateCandidateDraft(index, { importance: Number(event.target.value) })} className="ml-2 rounded border border-border bg-bg-base p-1" /></label>
                        {item.tags.map((tag, at) => <label key={at}>{t('candidateTag', { index: at + 1 })}<CInput value={tag} disabled={selectionFrozen || extracting}
                          onChange={event => updateCandidateDraft(index, { tags: item.tags.map((value, i) => i === at ? event.target.value : value) })} className="ml-2 rounded border border-border bg-bg-base p-1" />
                          <button disabled={selectionFrozen || extracting} onClick={() => updateCandidateDraft(index, { tags: item.tags.filter((_, i) => i !== at) })}>{t('remove')}</button></label>)}
                        <button disabled={selectionFrozen || extracting} onClick={() => updateCandidateDraft(index, { tags: [...item.tags, ''] })}>{t('candidateAddTag')}</button>
                        {(item.evidenceQuotes ?? []).map((quote, at) => <label key={at}>{t('candidateQuote', { index: at + 1 })}<CTextarea value={quote} disabled={selectionFrozen || extracting}
                          onChange={event => updateCandidateDraft(index, { evidenceQuotes: (item.evidenceQuotes ?? []).map((value, i) => i === at ? event.target.value : value) })} className="block w-full rounded border border-border bg-bg-base p-2" />
                          <button disabled={selectionFrozen || extracting} onClick={() => updateCandidateDraft(index, { evidenceQuotes: (item.evidenceQuotes ?? []).filter((_, i) => i !== at) })}>{t('candidateRemoveQuote')}</button></label>)}
                        <button disabled={selectionFrozen || extracting} onClick={() => updateCandidateDraft(index, { evidenceQuotes: [...(item.evidenceQuotes ?? []), ''] })}>{t('candidateAddQuote')}</button>
                      </div>
                    </details>
                  )}
                  </div>
                ))}
                {candidateVersion === 2 && draftDirty && <p className="text-xs text-amber-400">{t('candidateUnsavedHelp')}</p>}
                <div data-an-decision={androidReview || undefined} className="flex justify-end gap-2">
                  {candidateVersion === 2 && !selectionFrozen && <button onClick={() => void handleSaveCandidateDraft()} disabled={extracting || composing || !draftDirty}
                    className="rounded border border-border px-3 py-1.5 text-xs disabled:opacity-40">{t('candidateSave')}</button>}
                  {!selectionFrozen && (
                    <button onClick={() => void handleAbandonExtraction(true)} disabled={extracting}
                      className="px-3 py-1.5 text-xs text-text-muted disabled:opacity-40">{t('candidateReject')}</button>
                  )}
                  <button onClick={handleAdoptCandidates}
                    disabled={(candidates.length > 0 && !selectedCandidates.size) || extracting || composing}
                    className="px-3 py-1.5 text-xs bg-accent text-white rounded disabled:opacity-40">
                    {selectionFrozen
                      ? t('candidateContinueWrite')
                      : candidates.length > 0 ? t('candidateWriteSelected', { count: selectedCandidates.size }) : t('candidateConfirmEmpty')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        </ExtractionSurface>
      )}
      </div>
    </div>
  )
}
