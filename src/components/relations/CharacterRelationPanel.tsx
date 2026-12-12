import { getProjectCopy as getSfFixedCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfFixedText } from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfFixedMessageState, preserveProjectUiMessage as preserveSfFixedMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfNestedFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfNestedFeedback, projectUiMessageParameter as sfNestedErrorParameter } from "../../i18n/project-message-state"
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState, useRef, useEffect, useCallback, useMemo, useContext } from 'react'
import { Plus, Trash2, ArrowRightLeft, ArrowRight, Users, GitFork, List, Sparkles, Check, X, AlertCircle } from 'lucide-react'
import { useCharacterRelationStore } from '../../stores/character-relation'
import { useCharacterStore } from '../../stores/character'
import type { MatchedRelation } from '../../lib/ai/relation-extractor'
import type { Project, RelationType, CharacterRelation, Character, WorkspaceScope } from '../../lib/types'
import AcknowledgedTextField from '../shared/AcknowledgedTextField'
import { AuthorRecordSaveScopeV1, useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'
import ScopedWorldAuthoringBoundary from '../world-group/ScopedWorldAuthoringBoundary'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useToast } from '../shared/Toast'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveScopeLike } from '../../lib/workspace/scope'
import {
  adoptCharacterRelationshipCandidateV1,
  generateCharacterRelationshipCandidateV1,
  readPendingCharacterRelationshipCandidateV1,
  rejectCharacterRelationshipCandidateV1,
} from '../../lib/agent/run/character-relationship-durable'
import RelationGraph from './RelationGraph'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

const RELATION_TYPES: { value: RelationType; label: string }[] = [
  { value: 'family', get label() { return getSfFixedCopy().text("/source_4db88f7fb092b11d23bbe5e6") } },
  { value: 'lover', get label() { return getSfFixedCopy().text("/source_251d81f6e21a5df241207bc4") } },
  { value: 'friend', get label() { return getSfFixedCopy().text("/source_5f9b2d7d0c0c859c2d4222a2") } },
  { value: 'rival', get label() { return getSfFixedCopy().text("/source_2663cbc1dab11ddda2910d90") } },
  { value: 'enemy', get label() { return getSfFixedCopy().text("/source_9b90b302e560cb73e91cd4fb") } },
  { value: 'master', get label() { return getSfFixedCopy().text("/source_fc4498cd11b6730460340c6e") } },
  { value: 'student', get label() { return getSfFixedCopy().text("/source_5e911d9e05d7c15c08ce998b") } },
  { value: 'ally', get label() { return getSfFixedCopy().text("/source_372ed0b0112932b6860003b1") } },
  { value: 'subordinate', get label() { return getSfFixedCopy().text("/source_7e377d29d6685695a72afb1d") } },
  { value: 'other', get label() { return getSfFixedCopy().text("/source_17036818b128107e79a65be3") } },
]

interface Props {
  project: Project
  worldGroupId: number | null
  initialRelationId?: number | null
}

function RelationTextField({ relation, field, scope }: { relation: CharacterRelation; field: 'description' | 'label'; scope?: WorkspaceScope }) {
  const sfProjectCopy3 = useSfProjectCopy3()

  const admitted = useContext(AuthorRecordSaveScopeV1) !== null
  const localSave = useAuthorRecordSavesV1('characterRelations', relation)
  const update = useCharacterRelationStore(state => state.updateRelation)
  return <AcknowledgedTextField label={field === 'description' ? getSfFixedCopy().text("/source_d581ab2b574796d5b25e52c8") : getSfFixedCopy().text("/source_14b6a7f9c93a46fc07974cf1")} input={field === 'label'} rows={3}
    markdownRead={field === 'description' && admitted} value={relation[field]} localSave={field === 'description' ? localSave(field) : undefined}
    placeholder={field === 'description' ? sfProjectCopy3.text("/source_2adb4ce625817469248f4273") : sfProjectCopy3.text("/source_fc31384aba0692844abd5596")}
    className={field === 'description' ? 'w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary resize-none focus:outline-none focus:border-accent' : 'w-full bg-bg-base border border-border rounded px-2 py-1 text-sm text-text-primary'}
    onCommit={(value, expected, confirmation) => confirmation && scope
      ? update(relation.id!, { [field]: value }, { scope, expected: { [field]: expected, fromCharacterId: relation.fromCharacterId, toCharacterId: relation.toCharacterId }, confirmation })
      : update(relation.id!, { [field]: value }, { scope, expected: { [field]: expected } })} />
}

export default function CharacterRelationPanel(props: Props) {
  const admitted = useContext(AuthorRecordSaveScopeV1) !== null
  return <ScopedWorldAuthoringBoundary project={props.project} activeGroupId={props.worldGroupId}>
    {view => <AuthorRecordSaveScopeV1.Provider value={admitted ? { projectId: view.project.id!, worldId: view.project.activeWorldId!, workId: view.project.activeWorkId! } : null}>
      <ScopedCharacterRelationPanel project={view.project} worldGroupId={view.activeGroupId} initialRelationId={props.initialRelationId} />
    </AuthorRecordSaveScopeV1.Provider>}
  </ScopedWorldAuthoringBoundary>
}

function ScopedCharacterRelationPanel({ project, worldGroupId, initialRelationId }: Props) {
  const sfProjectCopy4 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const confirmed = useContext(AuthorRecordSaveScopeV1) !== null
  const { relations: liveRelations, loadedScope, addRelation, updateRelation, deleteRelation } = useCharacterRelationStore()
  const { characters: liveCharacters, loadedScope: characterScope } = useCharacterStore()
  const retainedRelations = useRef<CharacterRelation[]>([]), retainedCharacters = useRef<Character[]>([])
  if (!confirmed || loadedScope?.projectId === project.id && loadedScope?.worldId === project.activeWorldId) retainedRelations.current = liveRelations
  if (!confirmed || characterScope?.projectId === project.id && characterScope?.worldId === project.activeWorldId) retainedCharacters.current = liveCharacters
  const relations = retainedRelations.current, characters = retainedCharacters.current
  const workspaceScope = useMemo<WorkspaceScope | undefined>(() => project.id != null && project.activeWorldId != null && project.activeWorkId != null
    ? { projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId } : undefined, [project.id, project.activeWorldId, project.activeWorkId])
  const [operationError, setOperationError] = useSfFixedMessageState('')
  const runAfterInputs = (action: () => void | Promise<unknown>) => {
    void flushPendingEditsV1().then(action).then(() => setOperationError('')).catch(cause => setOperationError(preserveSfFixedMessage(cause, cause instanceof Error ? cause.message : new SfFixedText("/source_20a39c74bbbbbe31d69daaaa", "关系输入未保存，请重试。"))))
  }
  const toast = useToast()
  const projectId = project.id!

  const [editingId, setEditingId] = useState<number | null>(null)
  const [view, setView] = useState<'list' | 'graph'>('graph')
  const containerRef = useRef<HTMLDivElement>(null)
  const [graphWidth, setGraphWidth] = useState(700)

  // ── AI 提取相关状态 ──
  const aiConfig = useAIConfigStore(state => state.config)
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useSfFixedMessageState('')
  const [extractRunId, setExtractRunId] = useState<number | null>(null)
  const [extractedRelations, setExtractedRelations] = useState<MatchedRelation[]>([])
  const [selectedExtracted, setSelectedExtracted] = useState<Set<number>>(new Set())
  const [showExtractPanel, setShowExtractPanel] = useState(false)
  const [savingId, setSavingId] = useState<number | null>(null)
  const [savedId, setSavedId] = useState<number | null>(null)
  const metadataRequest = useRef(0)

  const projectCharacters = useMemo(
    () => characters.filter((c) => (
      c.projectId === projectId
      && (c.isCrossWorld || (c.homeWorldGroupId ?? null) === worldGroupId)
    )),
    [characters, projectId, worldGroupId],
  )
  const projectRelations = useMemo(
    () => relations.filter((r) => r.projectId === projectId),
    [relations, projectId],
  )
  const projectCharacterIds = useMemo(
    () => new Set(projectCharacters.map((c) => c.id).filter((id): id is number => id != null)),
    [projectCharacters],
  )
  const validProjectRelations = useMemo(
    () => projectRelations.filter((r) =>
      projectCharacterIds.has(r.fromCharacterId) && projectCharacterIds.has(r.toCharacterId),
    ),
    [projectRelations, projectCharacterIds],
  )

  useEffect(() => {
    if (validProjectRelations.some(relation => relation.id === initialRelationId)) setView('list')
  }, [initialRelationId, validProjectRelations])
  useInitialRecordTarget(
    initialRelationId,
    view === 'list' && validProjectRelations.some(relation => relation.id === initialRelationId),
  )

  useEffect(() => {
    if (!containerRef.current) return
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width
      if (w) setGraphWidth(Math.floor(w))
    })
    ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [])

  // HARNESS-60: recover durable candidate instead of component session output.
  useEffect(() => {
    let active = true
    void resolveScopeLike(projectId).then(scope => readPendingCharacterRelationshipCandidateV1({ scope, worldGroupId }))
      .then(recovered => {
        if (!active || !recovered) return
        setShowExtractPanel(true)
        setExtractRunId(recovered.snapshot.run.id)
        setExtractedRelations(recovered.candidate.relations)
        setSelectedExtracted(new Set(recovered.candidate.relations.flatMap((relation, index) => (
          relation.isDuplicate ? [] : [index]
        ))))
      })
      .catch(error => { if (active) setExtractError(preserveSfFixedMessage(error, error instanceof Error ? error.message : new SfFixedText("/source_6795d3843661e5193c5b798a", "候选恢复失败"))) })
    return () => { active = false }
  }, [projectId, worldGroupId, setExtractError])

  const handleAIExtract = useCallback(async () => {
    setShowExtractPanel(true)
    setExtracting(true)
    setExtractError('')
    setExtractedRelations([])
    setSelectedExtracted(new Set())
    try {
      const scope = await resolveScopeLike(projectId)
      const generated = await generateCharacterRelationshipCandidateV1({
        scope,
        worldGroupId,
        aiConfig,
      })
      setExtractRunId(generated.snapshot.run.id)
      setExtractedRelations(generated.candidate.relations)
      setSelectedExtracted(new Set(generated.candidate.relations.flatMap((relation, index) => (
        relation.isDuplicate ? [] : [index]
      ))))
    } catch (error) {
      setExtractError(preserveSfFixedMessage(error, error instanceof Error ? error.message : new SfFixedText("/source_7bb1320696caf436116a1d35", "角色关系提取失败")))
    } finally {
      setExtracting(false)
    }
  }, [aiConfig, projectId, worldGroupId, setExtractError])

  const handleAcceptExtracted = async () => {
    if (extractRunId == null) return
    try {
      const scope = await resolveScopeLike(projectId)
      const result = await adoptCharacterRelationshipCandidateV1({
        scope, runId: extractRunId, selectedIndexes: [...selectedExtracted],
      })
      await Promise.all([
        useCharacterStore.getState().loadAll(projectId),
        useCharacterRelationStore.getState().loadAll(scope),
      ])
      toast.success({render:renderSfFeedback(((sfFeedbackP0,sfFeedbackP1)=>new SfFeedbackText("/source_ff7af608a28516a288dd55ab",`已导入 ${sfFeedbackP0} 条关系并完成终验；回执 ${sfFeedbackP1}。`,{p0:sfFeedbackP0,p1:sfFeedbackP1}))(`${(result.written)}`,`${(result.receiptHash.slice(0, 12))}`))})
    } catch (err) {
      toast.error({render:renderSfNestedFeedback(((sfNestedP0)=>new SfNestedFeedbackText("/source_e83a322bce613ddadc008130",`导入关系失败：${sfNestedP0}`,{p0:sfNestedP0}))((err instanceof Error ? ((sfNestedCause)=>sfNestedErrorParameter(sfNestedCause,`${(sfNestedCause.message)}`))(err) : new SfNestedFeedbackText("/source_13a46616e16fe5e684349b20",`未知错误`))))})
      return
    }
    setShowExtractPanel(false)
    setExtractedRelations([])
    setExtractRunId(null)
  }

  const handleRejectExtracted = async () => {
    if (extractRunId != null) {
      try {
        await rejectCharacterRelationshipCandidateV1({ scope: await resolveScopeLike(projectId), runId: extractRunId })
      } catch (error) {
        setExtractError(preserveSfFixedMessage(error, error instanceof Error ? error.message : new SfFixedText("/source_79fb42175234aa6e215e7708", "放弃候选失败")))
        return
      }
    }
    setShowExtractPanel(false)
    setExtractedRelations([])
    setSelectedExtracted(new Set())
    setExtractRunId(null)
  }

  // 新建关系
  const handleAdd = async () => {
    if (projectCharacters.length < 2) return
    const relation = {
      projectId,
      fromCharacterId: projectCharacters[0]?.id ?? 0,
      toCharacterId: projectCharacters[1]?.id ?? 0,
      relationType: 'friend' as RelationType,
      get label() { return getSfFixedCopy().text("/source_fb4d3813bfdc8c1c984f19c8") },
      description: '',
      isBidirectional: true,
    }
    try {
      await addRelation(relation, workspaceScope)
      toast.success({render:renderSfFeedback(new SfFeedbackText("/source_d836b16c8641658316122b24",'关系已保存。'))})
    } catch (err) {
      toast.error({render:renderSfNestedFeedback(((sfNestedP02)=>new SfNestedFeedbackText("/source_9c4f09ba6639c19759380809",`保存关系失败：${sfNestedP02}`,{p0:sfNestedP02}))((err instanceof Error ? ((sfNestedCause2)=>sfNestedErrorParameter(sfNestedCause2,`${(sfNestedCause2.message)}`))(err) : new SfNestedFeedbackText("/source_13a46616e16fe5e684349b20",`未知错误`))))})
    }
  }

  const handleUpdateRelation = async (
    id: number,
    data: Parameters<typeof updateRelation>[1],
    options: { notify?: boolean } = {},
  ) => {
    const request = ++metadataRequest.current
    setSavingId(id)
    setSavedId(null)
    try {
      await flushPendingEditsV1()
      await updateRelation(id, data, { scope: workspaceScope })
      if (request !== metadataRequest.current) return
      setSavedId(id)
      window.setTimeout(() => {
        if (request === metadataRequest.current) setSavedId(current => current === id ? null : current)
      }, 1600)
      if (options.notify) toast.success({render:renderSfFeedback(new SfFeedbackText("/source_d836b16c8641658316122b24",'关系已保存。'))})
    } catch (err) {
      toast.error({render:renderSfNestedFeedback(((sfNestedP03)=>new SfNestedFeedbackText("/source_9c4f09ba6639c19759380809",`保存关系失败：${sfNestedP03}`,{p0:sfNestedP03}))((err instanceof Error ? ((sfNestedCause3)=>sfNestedErrorParameter(sfNestedCause3,`${(sfNestedCause3.message)}`))(err) : new SfNestedFeedbackText("/source_13a46616e16fe5e684349b20",`未知错误`))))})
    } finally {
      if (request === metadataRequest.current) setSavingId(null)
    }
  }

  const handleDeleteRelation = async (id: number) => {
    try {
      await deleteRelation(id)
      toast.success({render:renderSfFeedback(new SfFeedbackText("/source_0bf0cd802b69861f87388b81",'关系已删除。'))})
    } catch (err) {
      toast.error({render:renderSfNestedFeedback(((sfNestedP04)=>new SfNestedFeedbackText("/source_5fedf9bc1c0eacfbb5aa968c",`删除关系失败：${sfNestedP04}`,{p0:sfNestedP04}))((err instanceof Error ? ((sfNestedCause4)=>sfNestedErrorParameter(sfNestedCause4,`${(sfNestedCause4.message)}`))(err) : new SfNestedFeedbackText("/source_13a46616e16fe5e684349b20",`未知错误`))))})
    }
  }

  const getCharacterName = (id: number) => {
    return projectCharacters.find((c) => c.id === id)?.name || getSfHelperCopy().text("/source_5d4e2974e0f6a3abf7248bd9",{p0:(`${(id)}`)})
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6" ref={containerRef} onInputCapture={() => setSavedId(null)} onCompositionStartCapture={() => setSavedId(null)}>
      {operationError && <p role="alert" className="text-xs text-error">{operationError}</p>}
      {/* 标题 */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Users className="w-6 h-6 text-accent" />
          <h1 className="text-2xl font-bold text-text-primary"><SfProjectMessage4 id="/source_d2e234f6b5c35621e789a2da" /></h1>
          <span className="text-sm text-text-muted"><SfProjectMessage id="/source_62522fd3704b65501b3a836e" params={{p0: (projectRelations.length)}} /></span>
        </div>
        <div className="flex items-center gap-2">
          {/* 视图切换 */}
          <div className="flex bg-bg-elevated rounded-lg p-0.5">
            <button
              onClick={() => runAfterInputs(() => setView('graph'))}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm transition-colors ${
                view === 'graph' ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
              }`}
            ><SfProjectMessage id="/source_c452c1a654853065726566c4" params={{p0: (<GitFork className="w-3.5 h-3.5" />)}} /></button>
            <button
              onClick={() => runAfterInputs(() => setView('list'))}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm transition-colors ${
                view === 'list' ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
              }`}
            ><SfProjectMessage id="/source_c5aa99edfac338adac49adae" params={{p0: (<List className="w-3.5 h-3.5" />)}} /></button>
          </div>
          <button
            onClick={() => runAfterInputs(handleAIExtract)}
            disabled={projectCharacters.length < 2 || extracting || extractRunId != null}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent/10 text-accent rounded-lg text-sm hover:bg-accent/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title={sfProjectCopy.text("/source_4810f83ff910eadf0adb6fc8")}
          >
            <Sparkles className="w-4 h-4" />
            {extracting ? <SfProjectMessage2 id="/source_942a2be018d30b8cf5eb5e25" /> : <SfProjectMessage2 id="/source_5b150c6ca5a5c5e49f06585a" />}
          </button>
          <button
            onClick={() => runAfterInputs(handleAdd)}
            disabled={projectCharacters.length < 2}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white rounded-lg text-sm hover:bg-accent/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title={projectCharacters.length < 2 ? sfProjectCopy4.text("/source_ea5864d48fdb6f00f2a45650") : sfProjectCopy4.text("/source_c5ab59b3c2d9087a30920bd3")}
          ><SfProjectMessage id="/source_9e1f97091d6f60fc188e07fb" params={{p0: (<Plus className="w-4 h-4" />)}} /></button>
        </div>
      </div>

      {/* ── AI 提取结果面板 ── */}
      {showExtractPanel && (
        <div className="bg-bg-surface border border-accent/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2"><SfProjectMessage id="/source_4e147c84c72d24f27b696e4b" params={{p0: (<Sparkles className="w-4 h-4 text-accent" />)}} /></h3>
            <button
              onClick={() => { void handleRejectExtracted() }}
              className="text-text-muted hover:text-text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {extracting && (
            <div className="flex items-center gap-2 text-sm text-text-muted"><SfProjectMessage id="/source_dcf275cf0fdafa81225f796e" params={{p0: (<span className="animate-spin">⏳</span>)}} /></div>
          )}

          {extractError && (
            <div className="flex items-center gap-2 text-sm text-red-400">
              <AlertCircle className="w-4 h-4" />
              {extractError}
            </div>
          )}

          {extractedRelations.length > 0 && (
            <>
              <div className="text-xs text-text-muted"><SfProjectMessage id="/source_953df98b66a143d186039639" params={{p0: (extractedRelations.length), p1: (extractedRelations.filter(r => r.isDuplicate).length > 0 &&
                  getSfHelperCopy2().text("/source_0e79e484b273bd974fa3751b",{p0:(`${(extractedRelations.filter(r => r.isDuplicate).length)}`)}))}} /></div>
              <div className="max-h-[300px] overflow-y-auto space-y-2">
                {extractedRelations.map((rel, i) => {
                  const fromName = projectCharacters.find(c => c.id === rel.fromCharacterId)?.name || rel.char1
                  const toName = projectCharacters.find(c => c.id === rel.toCharacterId)?.name || rel.char2
                  const typeLabel = RELATION_TYPES.find(t => t.value === rel.type)?.label || rel.type
                  const isSelected = selectedExtracted.has(i)
                  return (
                    <label
                      key={i}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        rel.isDuplicate
                          ? 'border-border/50 bg-bg-base/50 opacity-60'
                          : isSelected
                            ? 'border-accent/40 bg-accent/5'
                            : 'border-border hover:border-border-hover'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          setSelectedExtracted(prev => {
                            const next = new Set(prev)
                            if (next.has(i)) next.delete(i)
                            else next.add(i)
                            return next
                          })
                        }}
                        className="mt-0.5 accent-accent"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-medium text-text-primary">{fromName}</span>
                          <span className="text-accent text-xs">{rel.bidirectional ? '⇄' : '→'}</span>
                          <span className="font-medium text-text-primary">{toName}</span>
                          <span className="px-1.5 py-0.5 bg-accent/10 text-accent rounded text-xs">{typeLabel}</span>
                          {rel.label && <span className="text-xs text-text-muted">「{rel.label}」</span>}
                          {rel.isDuplicate && (
                            <span className="px-1.5 py-0.5 bg-amber-500/10 text-amber-400 rounded text-xs"><SfProjectMessage id="/source_e8b1268c1e3610f2f3734a50" /></span>
                          )}
                        </div>
                        {rel.description && (
                          <p className="text-xs text-text-muted mt-1 line-clamp-2">{rel.description}</p>
                        )}
                      </div>
                    </label>
                  )
                })}
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={() => { void handleRejectExtracted() }}
                  className="px-3 py-1.5 text-sm text-text-muted hover:text-text-primary transition-colors"
                >
                  <SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
                <button
                  onClick={() => runAfterInputs(handleAcceptExtracted)}
                  disabled={selectedExtracted.size === 0}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-accent text-white rounded-lg text-sm hover:bg-accent/90 disabled:opacity-40 transition-colors"
                ><SfProjectMessage id="/source_6017516d79ae51d296f12311" params={{p0: (<Check className="w-3.5 h-3.5" />), p1: (selectedExtracted.size)}} /></button>
              </div>
            </>
          )}

          {!extracting && !extractError && extractedRelations.length === 0 && extractRunId != null && (
            <div className="text-sm text-text-muted py-2">
              <SfProjectMessage id="/source_edd8a2ead5d418c4f65c4175" /></div>
          )}
        </div>
      )}

      {/* 关系图视图 */}
      {view === 'graph' && (
        <RelationGraph characters={projectCharacters} relations={validProjectRelations} width={graphWidth} height={480} />
      )}

      {/* 提示 */}
      {projectCharacters.length < 2 && (
        <div className="bg-accent/10 border border-accent/20 rounded-lg p-4 text-sm text-text-secondary">
          <SfProjectMessage id="/source_3ebaae8a89c9e234ec44b20c" /></div>
      )}

      {/* 列表视图 */}
      {view === 'list' && validProjectRelations.length === 0 && projectCharacters.length >= 2 && (
        <div className="text-center py-16 text-text-muted">
          <Users className="w-12 h-12 mx-auto mb-3 opacity-40" />
          <p><SfProjectMessage id="/source_ab697502b23664c02bef1a79" /></p>
          <p className="text-sm mt-1"><SfProjectMessage id="/source_b807a010d0ded942d55d3535" /></p>
        </div>
      )}

      {view === 'list' && <div className="space-y-3">
        {validProjectRelations.map((rel) => {
          const isEditing = editingId === rel.id
          return (
            <div
              key={rel.id}
              {...initialRecordTargetAttributes(rel.id === initialRelationId, rel.id)}
              className={`bg-bg-surface border border-border rounded-lg p-4 hover:border-accent/30 transition-colors ${
                rel.id === initialRelationId ? INITIAL_RECORD_TARGET_CLASS : ''
              }`}
            >
              {/* 关系概览行 */}
              <div className="flex items-center gap-3 mb-3">
                {/* 角色 A */}
                <select
                  value={rel.fromCharacterId}
                  onChange={(e) =>
                    handleUpdateRelation(rel.id!, { fromCharacterId: Number(e.target.value) }, { notify: true })
                  }
                  className="bg-bg-base border border-border rounded px-2 py-1.5 text-sm text-text-primary flex-1 max-w-[180px]"
                >
                  {projectCharacters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                {/* 方向指示器 */}
                <button
                  onClick={() =>
                    handleUpdateRelation(rel.id!, { isBidirectional: !rel.isBidirectional }, { notify: true })
                  }
                  className="text-accent hover:text-accent/80 transition-colors"
                  title={rel.isBidirectional ? sfProjectCopy4.text("/source_9514a6d3dcdda2b95c25e41e") : sfProjectCopy4.text("/source_0059a8b6b8396fe0f8e0bd80")}
                >
                  {rel.isBidirectional ? (
                    <ArrowRightLeft className="w-5 h-5" />
                  ) : (
                    <ArrowRight className="w-5 h-5" />
                  )}
                </button>

                {/* 角色 B */}
                <select
                  value={rel.toCharacterId}
                  onChange={(e) =>
                    handleUpdateRelation(rel.id!, { toCharacterId: Number(e.target.value) }, { notify: true })
                  }
                  className="bg-bg-base border border-border rounded px-2 py-1.5 text-sm text-text-primary flex-1 max-w-[180px]"
                >
                  {projectCharacters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                {/* 关系类型 */}
                <select
                  value={rel.relationType}
                  onChange={(e) =>
                    handleUpdateRelation(rel.id!, { relationType: e.target.value as RelationType }, { notify: true })
                  }
                  className="bg-bg-base border border-border rounded px-2 py-1.5 text-sm text-text-primary"
                >
                  {RELATION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>

                {/* 展开/折叠 & 删除 */}
                <button
                  onClick={() => runAfterInputs(() => setEditingId(isEditing ? null : rel.id!))}
                  className="text-xs text-text-muted hover:text-text-primary transition-colors"
                >
                  {isEditing ? <SfProjectMessage3 id="/source_7f524904aed1e1dcd37a819a" /> : <SfProjectMessage3 id="/source_03cbeaaf73287ecd5b475030" />}
                </button>
                {savingId === rel.id && <span className="text-xs text-text-muted"><SfProjectMessage4 id="/source_67106ccba464c458192cdb46" /></span>}
                {savingId !== rel.id && savedId === rel.id && <span className="text-xs text-accent"><SfProjectMessage id="/source_e5932f66440940a47f8b08dc" /></span>}
                <button
                  onClick={() => runAfterInputs(() => handleDeleteRelation(rel.id!))}
                  className="text-text-muted hover:text-red-400 transition-colors"
                  title={sfProjectCopy2.text("/source_97340a4187d78c858ad1edff")}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* 关系标签（始终显示） */}
              <div className="flex items-center gap-2 text-sm text-text-secondary">
                <span className="font-medium text-text-primary">{getCharacterName(rel.fromCharacterId)}</span>
                <span className="text-accent">
                  {rel.isBidirectional ? '⇄' : '→'}
                </span>
                <span className="font-medium text-text-primary">{getCharacterName(rel.toCharacterId)}</span>
                <span className="text-text-muted">：</span>
                {isEditing ? (
                  <RelationTextField relation={rel} field="label" scope={workspaceScope} />
                ) : (
                  <span className="text-accent font-medium">{rel.label || <SfProjectMessage2 id="/source_dafa11d18cab1dab12a741ed" />}</span>
                )}
              </div>

              {/* 展开的编辑区域 */}
              {isEditing && (
                <div className="mt-3 pt-3 border-t border-border">
                  <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_3f379e38f98b9c6865c4c38c" /></label>
                  <RelationTextField relation={rel} field="description" scope={workspaceScope} />
                </div>
              )}
            </div>
          )
        })}
      </div>}
    </div>
  )
}
