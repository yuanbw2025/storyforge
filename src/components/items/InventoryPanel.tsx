import { getProjectCopy as getSfFixedCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfFixedText } from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfFixedMessageState, preserveProjectUiMessage as preserveSfFixedMessage } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * 物品栏 — INV-1（按角色归属）
 *
 * AI 从已写章节正文中提取各角色的物品获得/消耗，
 * 聚合为「当前持有数量 + 获得/消耗历程」，支持按角色切换查看。
 */
import { useState, useEffect, useMemo } from 'react'
import { Package, Sparkles, Loader2, Trash2, ChevronDown, ChevronRight, Plus, ArrowUpCircle, ArrowDownCircle, RotateCcw, AlertTriangle } from 'lucide-react'
import { useItemLedgerStore } from '../../stores/item-ledger'
import { useChapterStore } from '../../stores/chapter'
import { useCharacterStore } from '../../stores/character'
import { useOutlineStore } from '../../stores/outline'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveRequestConfig } from '../../lib/ai/client'
import { getAIConfigRequiredMessage, isAIConfigReady } from '../../lib/ai/config-readiness'
import { aggregateInventory, ITEM_LEDGER_ACTION_LABELS } from '../../lib/types/item-ledger'
import type { CharacterRoleWeight } from '../../lib/types/character'
import type { Project, ItemLedgerAction } from '../../lib/types'
import {
  listInventoryExtractionChapters,
  type InventoryExtractionMode,
} from '../../lib/inventory/extraction-range'
import { resolveScopeLike } from '../../lib/workspace/scope'
import ExtractionReviewPanel from '../shared/ExtractionReviewPanel'
import { readExtractionPanelRecovery } from '../shared/readExtractionPanelRecovery'
import {
  abandonInventoryExtractionV1,
  adoptInventoryExtractionCandidateV1,
  generateInventoryExtractionCandidateV1,
  readPendingInventoryExtractionCandidateV1,
  readRecoverableInventoryExtractionV1,
  resumeInventoryExtractionCandidateV1,
  type InventoryExtractionCandidateItemV1,
} from '../../lib/agent/run/inventory-extraction-durable'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

interface Props {
  project: Project
  initialEntryId?: number | null
}

const ROLE_WEIGHT_GROUPS: { weight: CharacterRoleWeight; label: string }[] = [
  { weight: 'main', get label() { return getSfFixedCopy().text("/source_00257b3466dbc02adc5d9a29") } },
  { weight: 'secondary', get label() { return getSfFixedCopy().text("/source_bb9f7713c1af14ee0e84eba6") } },
  { weight: 'npc', get label() { return getSfFixedCopy().text("/source_9e2327b0db0bb334ed344e5b") } },
  { weight: 'extra', get label() { return getSfFixedCopy().text("/source_40f04b0e31b73c2ba4d1b472") } },
]

export default function InventoryPanel({ project, initialEntryId }: Props) {
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { entries, loading, loadAll, addEntry, updateEntry, deleteEntry } = useItemLedgerStore()
  const { chapters, loadAll: loadChapters } = useChapterStore()
  const { characters, loadAll: loadCharacters } = useCharacterStore()
  const { nodes: outlineNodes, loadAll: loadOutline } = useOutlineStore()
  const aiConfig = useAIConfigStore(s => s.config)

  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useSfFixedMessageState('')
  const [extractRunId, setExtractRunId] = useState<number | null>(null)
  const [candidateAction, setCandidateAction] = useState<'adopt' | 'abandon' | null>(null)
  const [recoverable, setRecoverable] = useState<{
    runId: number
    nextCallIndex: number
    totalCalls: number
    safeToResume: boolean
  } | null>(null)
  const [candidates, setCandidates] = useState<InventoryExtractionCandidateItemV1[]>([])
  const [selectedCandidates, setSelectedCandidates] = useState<Set<number>>(new Set())
  const [selectionFrozen, setSelectionFrozen] = useState(false)
  const [adoptionStarted, setAdoptionStarted] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [selectedCharacterId, setSelectedCharacterId] = useState<number | null>(null)
  const [extractMode, setExtractMode] = useState<InventoryExtractionMode>('all')
  const [extractStart, setExtractStart] = useState<number>(1)
  const [extractEnd, setExtractEnd] = useState<number>(1)

  useEffect(() => {
    loadAll(project.id!)
    loadChapters(project.id!)
    loadCharacters(project.id!)
    loadOutline(project.id!)
  }, [project.id, loadAll, loadChapters, loadCharacters, loadOutline])

  // HARNESS-63: candidate, range and per-chunk progress survive refresh.
  useEffect(() => {
    let active = true
    setExtractRunId(null)
    setRecoverable(null)
    setCandidates([])
    setSelectedCandidates(new Set())
    setSelectionFrozen(false)
    setAdoptionStarted(false)
    void readExtractionPanelRecovery(
      project.id!, readPendingInventoryExtractionCandidateV1, readRecoverableInventoryExtractionV1,
    ).then(result => {
      if (!active) return
      if (result.pending) {
        setExtractRunId(result.pending.runId)
        setCandidates(result.pending.events)
        setSelectedCandidates(result.pending.selectedCandidates)
        setSelectionFrozen(result.pending.selectionFrozen)
        setAdoptionStarted(result.pending.adoptionStarted)
      } else if (result.recoverable) {
        setRecoverable(result.recoverable)
      }
    }).catch(error => {
      if (active) setExtractError(preserveSfFixedMessage(error, error instanceof Error ? error.message : new SfFixedText("/source_884690f88353eed6399021f0", "物品提取运行恢复失败")))
    })
    return () => { active = false }
  }, [project.id, setExtractError])

  const inventory = useMemo(
    () => aggregateInventory(entries, selectedCharacterId ?? undefined),
    [entries, selectedCharacterId],
  )

  const inventoryStats = useMemo(() => ({
    activeKinds: inventory.filter(item => item.quantity > 0).length,
    totalHeld: inventory.reduce((sum, item) => sum + Math.max(0, item.quantity), 0),
    movements: inventory.reduce((sum, item) => sum + item.entries.length, 0),
  }), [inventory])

  const extractionChapters = useMemo(
    () => listInventoryExtractionChapters(chapters, outlineNodes),
    [chapters, outlineNodes],
  )

  useEffect(() => {
    if (extractionChapters.length === 0) return
    setExtractStart(current => Math.min(Math.max(current, 1), extractionChapters.length))
    setExtractEnd(current => current <= 1 ? extractionChapters.length : Math.min(current, extractionChapters.length))
  }, [extractionChapters.length])

  // 角色列表按 roleWeight 分组
  const groupedCharacters = useMemo(() => {
    const result: { weight: CharacterRoleWeight; label: string; chars: typeof characters }[] = []
    for (const group of ROLE_WEIGHT_GROUPS) {
      const chars = characters.filter(c => c.roleWeight === group.weight)
      if (chars.length > 0) result.push({ ...group, chars, get label() { return group.label } })
    }
    return result
  }, [characters])

  const targetEntry = entries.find(entry => entry.id === initialEntryId) ?? null
  const targetInventoryKey = targetEntry
    ? JSON.stringify([targetEntry.characterId ?? targetEntry.heldByName, targetEntry.itemName.trim()])
    : null

  useEffect(() => {
    if (!targetEntry || !targetInventoryKey) return
    setSelectedCharacterId(targetEntry.characterId ?? null)
    setExpanded(targetInventoryKey)
  }, [targetEntry, targetInventoryKey])
  useInitialRecordTarget(
    initialEntryId,
    targetEntry != null && expanded === targetInventoryKey,
  )

  const handleExtract = async () => {
    const effectiveConfig = resolveRequestConfig(aiConfig, { category: 'inventory.extract' }).config
    if (!isAIConfigReady(effectiveConfig)) {
      setExtractError(getAIConfigRequiredMessage(effectiveConfig))
      return
    }
    setExtracting(true)
    setExtractError('')
    setExtractRunId(null)
    setCandidates([])
    setSelectedCandidates(new Set())
    setSelectionFrozen(false)
    try {
      const generated = await generateInventoryExtractionCandidateV1({
        scope: await resolveScopeLike(project.id!),
        request: {
          mode: extractMode,
          startOrdinal: extractMode === 'range' ? extractStart : undefined,
          endOrdinal: extractMode === 'range' ? extractEnd : undefined,
        },
        aiConfig,
      })
      setExtractRunId(generated.snapshot.run.id)
      setRecoverable(null)
      setCandidates(generated.candidate.events)
      setSelectedCandidates(new Set(generated.candidate.events.map((_, index) => index)))
      setSelectionFrozen(false)
      setAdoptionStarted(false)
    } catch (error) {
      setExtractError(preserveSfFixedMessage(error, error instanceof Error ? error.message : new SfFixedText("/source_3956f1bae7bd02bb130cec7c", "物品提取失败")))
      try {
        const recovery = await readRecoverableInventoryExtractionV1({ scope: await resolveScopeLike(project.id!) })
        setRecoverable(recovery ? {
          runId: recovery.snapshot.run.id,
          nextCallIndex: recovery.nextCallIndex,
          totalCalls: recovery.totalCalls,
          safeToResume: recovery.safeToResume,
        } : null)
      } catch { /* Preserve the original extraction failure. */ }
    } finally {
      setExtracting(false)
    }
  }

  const handleResumeExtraction = async () => {
    if (!recoverable?.safeToResume) return
    const effectiveConfig = resolveRequestConfig(aiConfig, { category: 'inventory.extract' }).config
    if (!isAIConfigReady(effectiveConfig)) {
      setExtractError(getAIConfigRequiredMessage(effectiveConfig))
      return
    }
    setExtracting(true)
    setExtractError('')
    try {
      const generated = await resumeInventoryExtractionCandidateV1({
        scope: await resolveScopeLike(project.id!), runId: recoverable.runId, aiConfig,
      })
      setExtractRunId(generated.snapshot.run.id)
      setRecoverable(null)
      setCandidates(generated.candidate.events)
      setSelectedCandidates(new Set(generated.candidate.events.map((_, index) => index)))
      setSelectionFrozen(false)
      setAdoptionStarted(false)
    } catch (error) {
      setExtractError(preserveSfFixedMessage(error, error instanceof Error ? error.message : new SfFixedText("/source_e1d1e38e3f55d3df7c6349fa", "继续物品提取失败")))
      try {
        const recovery = await readRecoverableInventoryExtractionV1({ scope: await resolveScopeLike(project.id!) })
        setRecoverable(recovery ? {
          runId: recovery.snapshot.run.id,
          nextCallIndex: recovery.nextCallIndex,
          totalCalls: recovery.totalCalls,
          safeToResume: recovery.safeToResume,
        } : null)
      } catch { /* Preserve the original resume failure. */ }
    } finally {
      setExtracting(false)
    }
  }

  const handleAdoptCandidates = async () => {
    if (extractRunId == null || candidateAction) return
    setCandidateAction('adopt')
    setExtractError('')
    try {
      const scope = await resolveScopeLike(project.id!)
      await adoptInventoryExtractionCandidateV1({
        scope, runId: extractRunId, selectedIndexes: [...selectedCandidates],
        onDurableBoundary: boundary => {
          if (boundary === 'intent.checkpoint') setSelectionFrozen(true)
          if (boundary === 'confirmation.recorded') setAdoptionStarted(true)
        },
      })
      await loadAll(scope)
      setCandidates([])
      setSelectedCandidates(new Set())
      setSelectionFrozen(false)
      setExtractRunId(null)
      setAdoptionStarted(false)
    } catch (error) {
      setExtractError(preserveSfFixedMessage(error, error instanceof Error ? error.message : new SfFixedText("/source_23685acb2256e670f123e216", "物品采纳与终验失败")))
    } finally {
      setCandidateAction(null)
    }
  }

  const handleAbandonExtraction = async () => {
    const runId = extractRunId ?? recoverable?.runId
    if (candidateAction || adoptionStarted) return
    if (runId == null) {
      setCandidates([])
      setSelectedCandidates(new Set())
      setSelectionFrozen(false)
      setExtractError('')
      return
    }
    setCandidateAction('abandon')
    setExtractError('')
    try {
      await abandonInventoryExtractionV1({ scope: await resolveScopeLike(project.id!), runId })
      setCandidates([])
      setSelectedCandidates(new Set())
      setSelectionFrozen(false)
      setExtractRunId(null)
      setRecoverable(null)
    } catch (error) {
      setExtractError(preserveSfFixedMessage(error, error instanceof Error ? error.message : new SfFixedText("/source_c8b5c31008990a4247588db3", "放弃物品提取运行失败")))
    } finally {
      setCandidateAction(null)
    }
  }

  const selectedCharacter = selectedCharacterId != null ? characters.find(c => c.id === selectedCharacterId) : null

  const handleManualAdd = async () => {
    if (!selectedCharacter) {
      setExtractError(new SfFixedText("/source_7da998209755c0e8d8575bac", "请先选择一个角色，再手动添加其物品"))
      return
    }
    await addEntry({
      projectId: project.id!,
      itemName: getSfFixedCopy().text("/source_b66f478587fb63a6029d3873"),
      heldByName: selectedCharacter.name,
      characterId: selectedCharacter.id ?? null,
      action: 'gain',
      quantity: 1,
      note: getSfFixedCopy().text("/source_ddfe2c796c7eb71b8ac250d3"),
    })
  }

  const handleUpdateQuantity = (id: number, value: string, fallback: number) => {
    const parsed = Number(value)
    if (!Number.isFinite(parsed) || parsed < 0) return fallback
    const quantity = Math.max(0, Math.floor(parsed))
    void updateEntry(id, { quantity })
    return quantity
  }

  const handleUpdateItemName = (id: number, value: string, fallback: string) => {
    const itemName = value.trim()
    if (!itemName) return fallback
    void updateEntry(id, { itemName })
    return itemName
  }

  const handleUpdateHeldByName = (id: number, value: string) => {
    const heldByName = value.trim()
    if (!heldByName) return
    const match = characters.find(c => c.name.trim() === heldByName)
    void updateEntry(id, { heldByName, characterId: match?.id ?? null })
  }

  return (
    <div className="max-w-3xl space-y-5">
      {/* 顶部 */}
      <div className="pb-4 border-b border-border/40">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-text-primary flex items-center gap-2"><SfProjectMessage id="/source_2a6fab901a1fc7e6296682ec" params={{p0: (<Package className="w-5 h-5" />)}} /></h2>
            <p className="text-xs text-text-muted mt-0.5">
              <SfProjectMessage id="/source_e016c4aa581eec78a8e49d2d" /></p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleManualAdd}
              disabled={!selectedCharacter}
              title={selectedCharacter ? sfProjectCopy3.text("/source_d1af15050bbe0607f5667f14", {p0: (`${(selectedCharacter.name)}`)}) : sfProjectCopy3.text("/source_8db35927be03c69caecf4e48")}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-bg-elevated text-text-secondary border border-border hover:text-text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            ><SfProjectMessage id="/source_14b4005bc2f12eb3485dbe0b" params={{p0: (<Plus className="w-3.5 h-3.5" />)}} /></button>
            <button
              onClick={handleExtract}
              disabled={extracting || candidateAction != null || extractRunId != null || recoverable != null}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-50 transition-colors"
            >
              {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {extracting ? <SfProjectMessage2 id="/source_36319fedcc837308386c5222" /> : <SfProjectMessage2 id="/source_11155292edbda99326c56547" />}
            </button>
          </div>
        </div>

        {/* 角色切换器 */}
        {characters.length > 0 && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs text-text-muted shrink-0"><SfProjectMessage id="/source_ec882efcea23df1892328a25" /></span>
            <select
              value={selectedCharacterId ?? ''}
              onChange={ev => setSelectedCharacterId(ev.target.value ? Number(ev.target.value) : null)}
              className="flex-1 max-w-xs bg-bg-base border border-border rounded-lg text-xs px-2 py-1.5 text-text-secondary"
            >
              <option value=""><SfProjectMessage id="/source_2878fe586472028e59c5c4c2" /></option>
              {groupedCharacters.map(group => (
                <optgroup key={group.weight} label={group.label}>
                  {group.chars.map(c => (
                    <option key={c.id} value={c.id}>{c.name}{c.roleWeight === 'main' ? <SfProjectMessage2 id="/source_1202794e6c786932529d7159" /> : ''}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            {selectedCharacter && (
              <span className="text-xs text-accent"><SfProjectMessage id="/source_2e05be27aec726a92f725a25" params={{p0: (selectedCharacter.name)}} /></span>
            )}
          </div>
        )}

        {/* 提取范围选择（QUICKWIN-3） */}
        {extractionChapters.length > 0 && (
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span className="text-text-muted"><SfProjectMessage id="/source_1b5207928d161cb91cbc7d50" /></span>
            <select
              value={extractMode}
              onChange={ev => setExtractMode(ev.target.value as InventoryExtractionMode)}
              className="bg-bg-base border border-border rounded px-1.5 py-0.5 text-text-secondary"
            >
              <option value="all"><SfProjectMessage id="/source_043cf6aa4b656bb656036cb8" /></option>
              <option value="range"><SfProjectMessage id="/source_e9b5713792c0644d4b1e82d2" /></option>
            </select>
            {extractMode === 'range' && (
              <>
                <select
                  value={extractStart}
                  onChange={ev => setExtractStart(Number(ev.target.value))}
                  className="bg-bg-base border border-border rounded px-1.5 py-0.5 text-text-secondary max-w-40"
                >
                  {extractionChapters.map(item => (
                    <option key={item.chapter.id ?? item.ordinal} value={item.ordinal}><SfProjectMessage id="/source_879a2f0d15774e8407c0960d" params={{p0: (item.ordinal), p1: (item.chapter.title), p2: (item.hasWrittenContent ? '' : getSfHelperCopy().text("/source_45248cc19c3328236b043c0c"))}} /></option>
                  ))}
                </select>
                <span className="text-text-muted"><SfProjectMessage id="/source_65edbf9f1c677e70a6485189" /></span>
                <select
                  value={extractEnd}
                  onChange={ev => setExtractEnd(Number(ev.target.value))}
                  className="bg-bg-base border border-border rounded px-1.5 py-0.5 text-text-secondary max-w-40"
                >
                  {extractionChapters.map(item => (
                    <option key={item.chapter.id ?? item.ordinal} value={item.ordinal}><SfProjectMessage id="/source_879a2f0d15774e8407c0960d" params={{p0: (item.ordinal), p1: (item.chapter.title), p2: (item.hasWrittenContent ? '' : getSfHelperCopy().text("/source_45248cc19c3328236b043c0c"))}} /></option>
                  ))}
                </select>
              </>
            )}
          </div>
        )}
      </div>

      {extractError && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">{extractError}</div>
      )}

      {recoverable && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
          <div className="flex items-start gap-2 text-sm text-text-primary">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <div className="font-medium">
                {recoverable.safeToResume ? <SfProjectMessage2 id="/source_87e38c10e410ad70ef3edc10" /> : <SfProjectMessage2 id="/source_ffcf1e75cf8f49e8407b7815" />}
              </div>
              <p className="mt-0.5 text-xs text-text-muted">
                {recoverable.safeToResume
                  ? <SfProjectMessage2 id="/source_15e7e63889de21763208c90c" params={{p0: (`${(recoverable.nextCallIndex)}`), p1: (`${(recoverable.totalCalls)}`)}} />
                  : <SfProjectMessage2 id="/source_8aa8a5bb07393dbb04dfe2fe" />}
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={handleAbandonExtraction}
              disabled={extracting || candidateAction != null}
              className="px-3 py-1.5 text-xs text-text-muted hover:text-text-primary disabled:opacity-40"
            >
              {candidateAction === 'abandon' ? <SfProjectMessage2 id="/source_1d7303ea3ce1416c84f44541" /> : <SfProjectMessage2 id="/source_9bc414b83bc70599d1295f0e" />}
            </button>
            {recoverable.safeToResume && (
              <button
                onClick={handleResumeExtraction}
                disabled={extracting || candidateAction != null}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40"
              ><SfProjectMessage id="/source_57156f0b544a9a2ee50f36d8" params={{p0: (extracting
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <RotateCcw className="h-3.5 w-3.5" />)}} /></button>
            )}
          </div>
        </div>
      )}

      {(extracting || extractRunId != null || candidates.length > 0) && (
        <ExtractionReviewPanel
          title={sfProjectCopy.text("/source_6168e92ee9acc41e11bb8f4a")}
          items={candidates}
          selected={selectedCandidates}
          loading={extracting}
          busy={candidateAction != null}
          selectionLocked={selectionFrozen}
          closeDisabled={adoptionStarted}
          allowEmptyConfirm={extractRunId != null}
          confirmLabel={adoptionStarted ? getSfFixedCopy().text("/source_d5c909f3df78e93a907b56f2") : getSfFixedCopy().text("/source_b068964e9beab44d45d24ee9", {p0: selectedCandidates.size})}
          error={extractError}
          onToggle={index => {
            if (selectionFrozen) return
            setSelectedCandidates(previous => {
              const next = new Set(previous)
              if (next.has(index)) next.delete(index)
              else next.add(index)
              return next
            })
          }}
          onConfirm={handleAdoptCandidates}
          onClose={handleAbandonExtraction}
          renderItem={item => (
            <div>
              <div className="flex items-center gap-2 text-sm text-text-primary">
                <span className="font-medium">{item.itemName}</span>
                <span className="text-[10px] text-text-muted">{item.heldByName}</span>
                <span className={item.action === 'gain' ? 'text-green-400' : 'text-red-400'}>
                  {ITEM_LEDGER_ACTION_LABELS[item.action]} ×{item.quantity}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-text-muted">{item.chapterTitle}{item.note ? ` · ${item.note}` : ''}</p>
            </div>
          )}
        />
      )}

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-border bg-bg-surface p-3">
          <p className="text-[10px] uppercase tracking-wide text-text-muted"><SfProjectMessage id="/source_fdce398c195fe2061af9c459" /></p>
          <p className="text-xl font-semibold text-text-primary mt-1">{inventoryStats.activeKinds}</p>
        </div>
        <div className="rounded-xl border border-border bg-bg-surface p-3">
          <p className="text-[10px] uppercase tracking-wide text-text-muted"><SfProjectMessage id="/source_e8ba2f8bd0334f973fa8a701" /></p>
          <p className="text-xl font-semibold text-green-400 mt-1">{inventoryStats.totalHeld}</p>
        </div>
        <div className="rounded-xl border border-border bg-bg-surface p-3">
          <p className="text-[10px] uppercase tracking-wide text-text-muted"><SfProjectMessage id="/source_9b7c356caa915194f8db3ece" /></p>
          <p className="text-xl font-semibold text-accent mt-1">{inventoryStats.movements}</p>
        </div>
      </div>

      {/* 物品栏 */}
      {loading ? (
        <div className="text-text-muted text-sm py-8 text-center"><SfProjectMessage3 id="/source_107449d11303ee01cfa5d80b" /></div>
      ) : inventory.length === 0 ? (
        <div className="text-center py-12 text-text-muted">
          <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm"><SfProjectMessage id="/source_0b3a256e72471353b1bafbcc" /></p>
          <p className="text-xs mt-1"><SfProjectMessage id="/source_7eff39c03cabd92d1969f05c" /></p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          {inventory.map(item => {
            const inventoryKey = JSON.stringify([item.characterId ?? item.heldByName, item.itemName])
            const isOpen = expanded === inventoryKey
            const containsTarget = item.entries.some(entry => entry.id === initialEntryId)
            const gained = item.entries.filter(entry => entry.action === 'gain').reduce((sum, entry) => sum + entry.quantity, 0)
            const consumed = item.entries.filter(entry => entry.action === 'consume').reduce((sum, entry) => sum + entry.quantity, 0)
            return (
              <div key={inventoryKey} className={`bg-bg-surface border rounded-xl overflow-hidden ${
                item.quantity > 0 ? 'border-border' : 'border-border/60 opacity-80'
              } ${containsTarget ? 'border-amber-400/60' : ''}`}>
                {/* 物品头部 */}
                <button
                  onClick={() => setExpanded(isOpen ? null : inventoryKey)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-bg-hover/40 transition-colors"
                >
                  {isOpen ? <ChevronDown className="w-4 h-4 text-text-muted shrink-0" /> : <ChevronRight className="w-4 h-4 text-text-muted shrink-0" />}
                  <span className="text-sm font-semibold text-text-primary min-w-0 truncate">{item.itemName}</span>
                  {item.heldByName && (
                    <span className="text-[10px] text-text-muted bg-bg-elevated px-1.5 py-0.5 rounded shrink-0">{item.heldByName}</span>
                  )}
                  <span className="text-[10px] text-text-muted flex-1"><SfProjectMessage id="/source_f3c227626a5e53ecfab7c3f3" params={{p0: (gained), p1: (consumed)}} /></span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-mono ${
                    item.quantity > 0 ? 'bg-green-500/10 text-green-400'
                      : item.quantity === 0 ? 'bg-bg-elevated text-text-muted'
                      : 'bg-red-500/10 text-red-400'
                  }`}>
                    ×{item.quantity}
                  </span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                    item.quantity > 0 ? 'bg-green-500/10 text-green-400' : 'bg-bg-elevated text-text-muted'
                  }`}>
                    {item.quantity > 0 ? <SfProjectMessage2 id="/source_b5d6d0813cd5a0fb33325a69" /> : item.quantity === 0 ? <SfProjectMessage2 id="/source_ab7e26edb09987e0ad21466d" /> : <SfProjectMessage2 id="/source_db6343cfca183fea2565fde7" />}
                  </span>
                </button>

                {/* 流水历程 */}
                {isOpen && (
                  <div className="border-t border-border/50 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-text-muted mb-2"><SfProjectMessage id="/source_0444c16ea3d9eb065501d16e" /></p>
                    <div className="relative ml-1 border-l border-border/70">
                    {item.entries.map(e => (
                      <div
                        key={e.id}
                        {...initialRecordTargetAttributes(e.id === initialEntryId, e.id)}
                        className={`relative flex flex-wrap items-center gap-2 pl-4 py-2 text-xs group rounded ${
                          e.id === initialEntryId ? INITIAL_RECORD_TARGET_CLASS : ''
                        }`}
                      >
                        <span className={`absolute -left-1.5 w-3 h-3 rounded-full border-2 bg-bg-surface ${
                          e.action === 'gain' ? 'border-green-400' : 'border-red-400'
                        }`} />
                        {e.action === 'gain'
                          ? <ArrowUpCircle className="w-3.5 h-3.5 text-green-400 shrink-0" />
                          : <ArrowDownCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                        <span className={`shrink-0 ${e.action === 'gain' ? 'text-green-400' : 'text-red-400'}`}>
                          {ITEM_LEDGER_ACTION_LABELS[e.action]} ×{e.quantity}
                        </span>
                        {e.chapterTitle && <span className="text-text-muted min-w-0 truncate">· {e.chapterTitle}</span>}
                        <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                          <input
                            defaultValue={e.itemName}
                            onBlur={ev => {
                              ev.currentTarget.value = handleUpdateItemName(e.id!, ev.currentTarget.value, e.itemName)
                            }}
                            onKeyDown={ev => {
                              if (ev.key === 'Enter') ev.currentTarget.blur()
                            }}
                            title={sfProjectCopy.text("/source_90b45c6ea61e17b8368a4152")}
                            aria-label={sfProjectCopy.text("/source_90b45c6ea61e17b8368a4152")}
                            className="w-24 sm:w-28 bg-bg-base border border-border rounded text-[10px] px-1 py-0.5 text-text-secondary focus:outline-none focus:border-accent"
                          />
                          <input
                            defaultValue={e.heldByName ?? ''}
                            onBlur={ev => handleUpdateHeldByName(e.id!, ev.currentTarget.value)}
                            onKeyDown={ev => { if (ev.key === 'Enter') ev.currentTarget.blur() }}
                            placeholder={sfProjectCopy.text("/source_b2bd2ee5fb35bd135eaa053e")}
                            title={sfProjectCopy.text("/source_560028bfdb90ff44fe084849")}
                            aria-label={sfProjectCopy.text("/source_560028bfdb90ff44fe084849")}
                            className="w-16 bg-bg-base border border-border rounded text-[10px] px-1 py-0.5 text-text-secondary focus:outline-none focus:border-accent"
                          />
                          <input
                            type="number"
                            min={0}
                            step={1}
                            defaultValue={e.quantity}
                            onBlur={ev => {
                              ev.currentTarget.value = String(handleUpdateQuantity(e.id!, ev.currentTarget.value, e.quantity))
                            }}
                            onKeyDown={ev => {
                              if (ev.key === 'Enter') ev.currentTarget.blur()
                            }}
                            title={sfProjectCopy.text("/source_88c1795790cfe9f71484f459")}
                            aria-label={sfProjectCopy.text("/source_88c1795790cfe9f71484f459")}
                            className="w-14 bg-bg-base border border-border rounded text-[10px] px-1 py-0.5 text-text-secondary focus:outline-none focus:border-accent"
                          />
                          <select
                            value={e.action}
                            onChange={ev => updateEntry(e.id!, { action: ev.target.value as ItemLedgerAction })}
                            className="bg-bg-base border border-border rounded text-[10px] px-1 py-0.5 text-text-secondary"
                          >
                            <option value="gain"><SfProjectMessage4 id="/source_fd227893257a278bc14e7a06" /></option>
                            <option value="consume"><SfProjectMessage4 id="/source_e6a17358a88d9607a415af64" /></option>
                          </select>
                          <button
                            onClick={() => deleteEntry(e.id!)}
                            title={sfProjectCopy.text("/source_3f354714405c96d88126b365")}
                            aria-label={sfProjectCopy.text("/source_3f354714405c96d88126b365")}
                            className="p-0.5 text-text-muted hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          <input
                            defaultValue={e.note ?? ''}
                            onBlur={ev => updateEntry(e.id!, { note: ev.target.value.trim() })}
                            onKeyDown={ev => {
                              if (ev.key === 'Enter') ev.currentTarget.blur()
                            }}
                            placeholder={sfProjectCopy2.text("/source_49c08d4f97c7ace3f1eff711")}
                            title={sfProjectCopy.text("/source_7886e13b90d0c33be41be77c")}
                            aria-label={sfProjectCopy.text("/source_7886e13b90d0c33be41be77c")}
                            className="w-24 sm:w-32 bg-bg-base border border-border rounded text-[10px] px-1 py-0.5 text-text-muted focus:outline-none focus:border-accent"
                          />
                        </div>
                      </div>
                    ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

    </div>
  )
}
