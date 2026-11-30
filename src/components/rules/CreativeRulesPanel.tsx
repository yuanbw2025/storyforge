import { CTextarea } from '../shared/CompositionInput'
import { InlineTextarea, LocalSaveStatus } from '../shared/InlineEdit'
import CandidateMarkdownField from '../agent/CandidateMarkdownField'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import { useTranslation } from '../../i18n'
import { formatNumber } from '../../i18n/format'
import { outlineRulesUiTranslator, OutlineRulesUiErrorV1, outlineRulesUiFailureText, outlineRulesFieldLabel, type OutlineRulesUiFailure } from '../../i18n/outline-rules-ui'
import MasterFailure from '../agent/MasterFailure'
import { outlineRulesGenerationTranslator } from '../../i18n/outline-rules-generation'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Check, Loader2, Microscope, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react'
import { useCreativeRulesStore } from '../../stores/project-singletons'
import { useWorldGroupStore } from '../../stores/world-group'
import { useReferenceStore } from '../../stores/reference'
import {
  formatCreativeRulesGenerationRequestV1,
  parseCreativeRulesCandidateDraftV1,
  type CreativeRulesField,
} from '../../lib/agent/creative-rules-copilot'
import { useMasterCopilot, type PendingMasterCandidate } from '../agent/useMasterCopilot'
import type { Project, NarrativePOV, WorkspaceScope } from '../../lib/types'
import type { SystemFictionElementsV1 } from '../../lib/types/creative-rules'
import { createSystemFictionElementsV1, parseSystemFictionElementsV1 } from '../../lib/prose/system-fiction-contract'
import SystemFictionElementsEditor from './SystemFictionElementsEditor'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'
import HarnessEvidencePanel from '../agent/HarnessEvidencePanel'
import { useActiveWork } from '../../hooks/useActiveWork'
import { readCreativeRuleSaveWitnessesV1 } from '../../lib/authoring/creative-rules-local-save-evidence'
import { LOCAL_SAVE_CREATIVE_RULE_FIELDS_V1, localSaveIdentityKeyV1, matchingLocalSaveAckV1, type LocalSaveAckV1, type LocalSaveContractV1, type LocalSaveCreativeRuleFieldV1, type LocalSaveIntentV1, type LocalSaveWitnessV1 } from '../../lib/authoring/local-save-evidence'
import { hashAdoptFieldValueV1 } from '../../lib/registry/adopt'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'

const povOptions = (u: ReturnType<typeof outlineRulesUiTranslator>): { value: NarrativePOV; label: string; desc: string }[] => [
  { value: 'first-person', label: u('pov_firstPerson'), desc: u('pov_firstPersonHelp') },
  { value: 'third-limited', label: u('pov_thirdLimited'), desc: u('pov_thirdLimitedHelp') },
  { value: 'third-omniscient', label: u('pov_thirdOmniscient'), desc: u('pov_thirdOmniscientHelp') },
  { value: 'multi-pov', label: u('pov_multi'), desc: u('pov_multiHelp') },
]

interface Props {
  project: Project
  initialRulesId?: number | null
  confirmedLocalSaves?: boolean
}

export default function CreativeRulesPanel({ project, initialRulesId, confirmedLocalSaves = false }: Props) {
  return <ScopedCreativeRulesPanel key={`${project.id}:${project.activeWorldId}:${project.activeWorkId}`} project={project} initialRulesId={initialRulesId} confirmedLocalSaves={confirmedLocalSaves} />
}

function ScopedCreativeRulesPanel({ project, initialRulesId, confirmedLocalSaves = false }: Props) {
  const { lang } = useTranslation(), t = outlineRulesGenerationTranslator(lang), u = outlineRulesUiTranslator(lang)
  const activeWork = useActiveWork(project)
  const { creativeRules: cachedRules, loadAll, save } = useCreativeRulesStore()
  const scope = useMemo<WorkspaceScope | null>(() => (
    project.id != null && project.activeWorldId != null && project.activeWorkId != null
      ? { projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId }
      : null
  ), [project.id, project.activeWorldId, project.activeWorkId])
  const creativeRules = cachedRules?.projectId === scope?.projectId && cachedRules?.workId === scope?.workId ? cachedRules : null
  const { references, loadAll: loadRefs } = useReferenceStore()
  const activeGroupId = useWorldGroupStore(state => state.activeGroupId)
  const copilot = useMasterCopilot({
    project,
    worldGroupId: project.enableMultiWorld ? activeGroupId : null,
  })
  const [writingStyle, setWritingStyle] = useState('')
  const [narrativePOV, setNarrativePOV] = useState<NarrativePOV>('third-limited')
  const [atmosphere, setAtmosphere] = useState('')
  const [prohibitions, setProhibitions] = useState<string[]>([])
  const [consistencyRules, setConsistencyRules] = useState<string[]>([])
  const [specialRequirements, setSpecialRequirements] = useState('')
  const [citedRefIds, setCitedRefIds] = useState<number[]>([])
  const [elements, setElements] = useState(createSystemFictionElementsV1)
  const [elementsDirty, setElementsDirty] = useState(false)
  const elementsDirtyRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [saveFailure, setSaveFailure] = useState<OutlineRulesUiFailure | null>(null)
  const [savingElements, setSavingElements] = useState(false)
  const [elementsFailure, setElementsFailure] = useState<OutlineRulesUiFailure | null>(null)
  const elementsError = elementsFailure ? outlineRulesUiFailureText(lang, elementsFailure.cause, elementsFailure.fallback) : ''
  const [elementsComposing, setElementsComposing] = useState(false)
  const elementsComposingRef = useRef(false), elementsErrorRef = useRef<unknown>(null)
  const elementsPending = useRef<Promise<void> | null>(null)
  const elementsBase = useRef<LocalSaveWitnessV1 | null>(null)
  const ownFieldWrites = useRef(new Set<Promise<unknown>>())
  const ownCreatedRecord = useRef<LocalSaveWitnessV1 | null>(null)
  const [localWitnesses, setLocalWitnesses] = useState<Partial<Record<LocalSaveCreativeRuleFieldV1, LocalSaveWitnessV1>>>({})
  const [witnessReadComplete, setWitnessReadComplete] = useState(false)
  useBeforeUnload(elementsDirty || savingElements || elementsComposing || Boolean(elementsError))
  useEffect(() => registerPendingDraftFlusherV1(async () => {
    if (elementsPending.current) await elementsPending.current
    if (elementsDirtyRef.current || elementsComposingRef.current || elementsErrorRef.current)
      throw elementsErrorRef.current || new OutlineRulesUiErrorV1('errorElementsUnsaved')
  }), [])
  useInitialRecordTarget(initialRulesId, creativeRules?.id === initialRulesId)

  useEffect(() => {
    if (!scope) return
    let active = true
    void Promise.all([loadAll(scope), loadRefs(scope.projectId)]).then(() => {
      if (active) setReady(true)
    }).catch(error => {
      if (active) setSaveFailure({ cause: error, fallback: 'errorLoadRules' })
    })
    return () => { active = false }
  }, [scope, loadAll, loadRefs])

  useEffect(() => {
    if (creativeRules) {
      setWritingStyle(creativeRules.writingStyle || '')
      setNarrativePOV(creativeRules.narrativePOV || 'third-limited')
      setAtmosphere(creativeRules.atmosphere)
      setSpecialRequirements(creativeRules.specialRequirements || '')
      try { setProhibitions(JSON.parse(creativeRules.prohibitions || '[]')) } catch { setProhibitions([]) }
      try { setConsistencyRules(JSON.parse(creativeRules.consistencyRules || '[]')) } catch { setConsistencyRules([]) }
      try { setCitedRefIds(JSON.parse(creativeRules.citedReferenceIds || '[]')) } catch { setCitedRefIds([]) }
      if (!elementsDirtyRef.current) {
        try { setElements(creativeRules.systemFictionElements === undefined ? createSystemFictionElementsV1() : parseSystemFictionElementsV1(creativeRules.systemFictionElements)) }
        catch (error) { setSaveFailure({ cause: error, fallback: 'errorReadElements' }) }
      }
    }
  }, [creativeRules])

  useEffect(() => {
    if (!confirmedLocalSaves || !scope || !ready) return
    let active = true
    void readCreativeRuleSaveWitnessesV1(scope).then(witnesses => {
      if (active) { setLocalWitnesses(witnesses); setWitnessReadComplete(true) }
    }).catch(error => {
      if (active) { setLocalWitnesses({}); setWitnessReadComplete(true); setSaveFailure({ cause: error, fallback: 'errorWitness' }) }
    })
    return () => { active = false }
  }, [scope, ready, creativeRules, confirmedLocalSaves])

  const localSaveFor = (field: LocalSaveCreativeRuleFieldV1): LocalSaveContractV1 | undefined => confirmedLocalSaves && scope && witnessReadComplete
    ? { identity: { ...scope, table: 'creativeRules', field, worldGroupId: null }, witness: localWitnesses[field] ?? null } : undefined

  const expectedAfterOwnCreation = useCallback(async (expected: LocalSaveWitnessV1, selectedScope: WorkspaceScope) => {
    const created = ownCreatedRecord.current
    if (expected.recordId !== null || expected.resourceUid !== null || expected.present
      || expected.identity.table !== 'creativeRules' || created?.identity.table !== 'creativeRules'
      || created.identity.projectId !== selectedScope.projectId
      || created.identity.worldId !== selectedScope.worldId || created.identity.workId !== selectedScope.workId) return expected
    const current = (await readCreativeRuleSaveWitnessesV1(selectedScope))[expected.identity.field]
    if (!current || current.recordId !== created.recordId || current.resourceUid !== created.resourceUid
      || localSaveIdentityKeyV1(current.identity) !== localSaveIdentityKeyV1(expected.identity)) return expected
    const unchanged = current.present === expected.present && current.value === expected.value && current.valueHash === expected.valueHash
    // The native singleton initializes these existing scalar text fields to
    // empty text. Accept that initialization only after our verified creation;
    // never adopt nonempty remote text or launder a fabricated old preimage.
    const initializedEmptyText = LOCAL_SAVE_CREATIVE_RULE_FIELDS_V1.some(field => field === expected.identity.field)
      && expected.value === undefined && current.present && current.value === ''
      && expected.valueHash === await hashAdoptFieldValueV1(undefined)
    return unchanged || initializedEmptyText ? current : expected
  }, [])

  const commitField = useCallback((data: Record<string, unknown>, intent?: LocalSaveIntentV1) => {
    if (!scope || !ready) return Promise.reject(new OutlineRulesUiErrorV1('errorRulesReading'))
    const preceding = [...ownFieldWrites.current, ...(elementsPending.current ? [elementsPending.current] : [])]
    const operation: Promise<LocalSaveAckV1 | void> = (async () => {
      try {
        await Promise.all(preceding)
        const confirmation = intent ? { ...intent, expected: await expectedAfterOwnCreation(intent.expected, scope) } : undefined
        const ack = confirmation ? await save({ projectId: scope.projectId, ...data }, scope, confirmation)
          : await save({ projectId: scope.projectId, ...data }, scope)
        const field = confirmation?.expected.identity.table === 'creativeRules' ? confirmation.expected.identity.field : undefined
        if (confirmation && field && typeof data[field] === 'string' && confirmation.expected.recordId === null
          && confirmation.expected.resourceUid === null && !confirmation.expected.present
          && matchingLocalSaveAckV1(ack, confirmation, data[field])) {
          // Only this page's verified first write can introduce the singleton
          // to an already edited sibling field. A live-query echo cannot.
          ownCreatedRecord.current = structuredClone(ack.witness)
        }
        setSaveFailure(null)
        return ack
      } catch (error) {
        setSaveFailure({ cause: error, fallback: 'errorSave' })
        throw error
      }
    })().finally(() => { ownFieldWrites.current.delete(operation) })
    ownFieldWrites.current.add(operation)
    return operation
  }, [scope, ready, save, expectedAfterOwnCreation])
  const saveField = useCallback((data: Record<string, unknown>) => { void commitField(data).catch(() => undefined) }, [commitField])

  const changeElements = (next: SystemFictionElementsV1) => {
    if (!elementsDirtyRef.current) elementsBase.current = localWitnesses.systemFictionElements ?? null
    elementsDirtyRef.current = true
    setElementsDirty(true)
    setElements(next)
  }
  const saveElements = () => {
    if (elementsPending.current) return elementsPending.current
    if (!scope || !ready || elementsComposingRef.current) return Promise.resolve()
    const selectedScope = { ...scope }, snapshot = structuredClone(elements), originalExpected = elementsBase.current
    setSavingElements(true)
    setElementsFailure(null); elementsErrorRef.current = null
    const operation = (async () => {
      const validated = parseSystemFictionElementsV1(snapshot)
      if (confirmedLocalSaves) {
        let expected = originalExpected
        if (!expected) throw new OutlineRulesUiErrorV1('errorElementsWitness')
        await Promise.all([...ownFieldWrites.current])
        expected = await expectedAfterOwnCreation(expected, selectedScope)
        if (elementsBase.current === originalExpected) elementsBase.current = expected
        const intent: LocalSaveIntentV1 = { kind: 'natural-field-local-save-v1', expected, session: crypto.randomUUID(), generation: 1 }
        const ack = await save({ projectId: selectedScope.projectId, systemFictionElements: validated }, selectedScope, intent)
        if (!matchingLocalSaveAckV1(ack, intent, JSON.stringify(validated))) throw new OutlineRulesUiErrorV1('errorElementsReceipt')
        if (expected.recordId === null && expected.resourceUid === null && !expected.present)
          ownCreatedRecord.current = structuredClone(ack.witness)
        elementsBase.current = ack.witness
        setLocalWitnesses(current => ({ ...current, systemFictionElements: ack.witness }))
      } else await save({ projectId: selectedScope.projectId, systemFictionElements: validated }, selectedScope)
      elementsDirtyRef.current = false
      setElementsDirty(false)
      setSaveFailure(null)
    })().catch(error => {
      elementsErrorRef.current = error instanceof Error ? error : new OutlineRulesUiErrorV1('errorSave', error)
      setElementsFailure({ cause: elementsErrorRef.current, fallback: 'errorSave' }); setSaveFailure({ cause: elementsErrorRef.current, fallback: 'errorSave' })
    }).finally(() => { elementsPending.current = null; setSavingElements(false) })
    elementsPending.current = operation
    return operation
  }

  const pendingRulesCandidates = copilot.pendingCandidates.filter(candidate => (
    candidate.payload.skillId === 'world-origin.creative-rules'
  ))
  const hasOtherPendingCandidates = copilot.pendingCandidates.some(candidate => (
    candidate.payload.skillId !== 'world-origin.creative-rules'
  ))
  const generationBlocked = !ready || !scope || elementsDirty || copilot.loading
    || copilot.busy
    || copilot.pendingCandidates.length > 0
    || (project.enableMultiWorld === true && activeGroupId == null)

  const generateField = async (target: CreativeRulesField) => {
    const locale = lang, instruction = formatCreativeRulesGenerationRequestV1({ field: target }, locale)
    await copilot.submitTargetedRequest(
      t('defaultRulesWork', { instruction, work: activeWork?.title ?? t('currentWork') }),
      {
        id: `creative-rules-${target}`,
        agentId: 'world-origin',
        skillId: 'world-origin.creative-rules',
        instruction,
      },
      locale,
    )
  }

  const candidateFor = (field: CreativeRulesField) => pendingRulesCandidates.find(candidate => (
    candidate.payload.creativeRulesField === field
  ))

  const adoptCandidate = async (candidate: PendingMasterCandidate) => {
    const adopted = await copilot.adoptCandidate(candidate)
    if (adopted && scope) await loadAll(scope)
  }

  /* ---- 列表操作通用 ---- */
  const handleAddToList = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    field: string,
  ) => {
    const updated = [...list, '']
    setList(updated)
    saveField({ [field]: JSON.stringify(updated) })
  }

  const handleUpdateListItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    _field: string,
    index: number,
    value: string,
  ) => {
    const updated = [...list]
    updated[index] = value
    setList(updated)
    // 仅 blur 时保存，这里先更新本地
  }

  const handleBlurListItem = (
    list: string[],
    field: string,
  ) => {
    saveField({ [field]: JSON.stringify(list) })
  }

  const handleRemoveListItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    field: string,
    index: number,
  ) => {
    const updated = list.filter((_, i) => i !== index)
    setList(updated)
    saveField({ [field]: JSON.stringify(updated) })
  }

  /* ---- 列表渲染 ---- */
  const renderList = (
    title: string,
    placeholder: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    field: string,
  ) => (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm font-medium text-text-secondary">{title} ({formatNumber(lang, list.length)})</label>
        <button
          onClick={() => handleAddToList(list, setList, field)}
          className="flex items-center gap-1 px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          {u('add')}</button>
      </div>
      {list.length === 0 ? (
        <p className="text-text-muted text-xs py-3 text-center border border-dashed border-border rounded-lg">{u('empty')}</p>
      ) : (
        <div className="space-y-1.5">
          {list.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                value={item}
                onChange={e => handleUpdateListItem(list, setList, field, idx, e.target.value)}
                onBlur={() => handleBlurListItem(list, field)}
                placeholder={placeholder}
                className="flex-1 px-2 py-1.5 bg-bg-surface border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
              />
              <button
                onClick={() => handleRemoveListItem(list, setList, field, idx)}
                aria-label={u('removeListItem')}
                className="p-1 text-text-muted hover:text-red-400 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  if (!ready) return saveFailure ? <MasterFailure cause={saveFailure.cause} message={outlineRulesUiFailureText(lang, saveFailure.cause, saveFailure.fallback)} /> : <p role="status" className="text-sm text-text-muted">{u('readingRules')}</p>

  return (
    <div
      {...initialRecordTargetAttributes(creativeRules?.id === initialRulesId, creativeRules?.id)}
      className={`min-w-0 max-w-4xl rounded-xl ${
        creativeRules?.id === initialRulesId ? INITIAL_RECORD_TARGET_CLASS : ''
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-text-primary">{u('rulesTitle')}</h2>
        {copilot.recoveryAvailable && pendingRulesCandidates.length === 0 && (
          <button
            type="button"
            onClick={() => { void copilot.resume() }}
            disabled={copilot.loading || copilot.busy}
            className="flex items-center gap-1.5 px-2.5 py-1.5 border border-border text-text-secondary text-xs rounded disabled:opacity-40 hover:text-accent"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {u('resumeRules')}</button>
        )}
      </div>

      {copilot.error && (
        <MasterFailure className="mb-4 rounded border border-error/30 bg-error/5 px-3 py-2 text-xs text-error" cause={copilot.errorCause ?? copilot.error} message={outlineRulesUiFailureText(lang, copilot.errorCause ?? copilot.error)} />
      )}

      {saveFailure && <MasterFailure className="mb-4 rounded border border-error/30 px-3 py-2 text-xs text-error" cause={saveFailure.cause} message={outlineRulesUiFailureText(lang, saveFailure.cause, saveFailure.fallback)} />}

      <section aria-label={u('elementsConfig')} className="mb-6 space-y-3 rounded-lg border border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-text-primary">{u('elements')}</h3>
          <button type="button" onClick={() => { void generateField('systemFictionElements') }} disabled={generationBlocked} className="flex items-center gap-1 text-xs text-accent disabled:opacity-50">
            <Sparkles className="h-3 w-3" /> {u('suggest')}</button>
        </div>
        <p className="text-xs text-text-secondary">{u('genreHint', { genres: activeWork?.genres.join(t('inputSeparator')) || u('setGenres') })}</p>
        <div onCompositionStartCapture={() => { elementsComposingRef.current = true; setElementsComposing(true) }}
          onCompositionEndCapture={() => { elementsComposingRef.current = false; setElementsComposing(false) }}>
          <SystemFictionElementsEditor value={elements} onChange={changeElements} disabled={!ready || savingElements || confirmedLocalSaves && !localWitnesses.systemFictionElements} />
        </div>
        <div className="flex items-center justify-end gap-3">
          <LocalSaveStatus status={elementsError ? 'failed' : savingElements ? 'saving' : elementsDirty || elementsComposing ? 'dirty'
            : confirmedLocalSaves && localWitnesses.systemFictionElements?.present && localWitnesses.systemFictionElements.value === JSON.stringify(elements) ? 'saved' : 'unconfirmed'}
            failure={elementsFailure ? { cause: elementsFailure.cause } : null} retryLabel={u('retryElements')} retry={() => { void saveElements() }} />
          <button type="button" onClick={() => { void saveElements() }} disabled={!ready || !elementsDirty || savingElements || elementsComposing} className="rounded bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-50">{savingElements ? u('saving') : u('saveElements')}</button>
        </div>
        <CreativeRulesCandidate candidate={candidateFor('systemFictionElements')} copilot={copilot} onAdopt={adoptCandidate} />
      </section>

      {hasOtherPendingCandidates && (
        <p className="mb-4 rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
          {u('otherRules')}</p>
      )}

      {/* 写作风格 */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1">
          <label className="text-sm font-medium text-text-secondary">{u('writingStyle')}</label>
          <button
            onClick={() => generateField('writingStyle')}
            disabled={generationBlocked}
            className="flex items-center gap-1 px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-3 h-3" /> {u('suggest')}</button>
        </div>
        <InlineTextarea markdownRead minRows={3}
          localSave={localSaveFor('writingStyle')}
          value={writingStyle}
          onChange={(writingStyle, intent) => commitField({ writingStyle }, intent)}
          placeholder={u('stylePlaceholder')}
          className="w-full h-24 p-3 bg-bg-surface border border-border rounded-lg text-text-primary text-sm resize-y focus:outline-none focus:border-accent"
        />
        <CreativeRulesCandidate
          candidate={candidateFor('writingStyle')}
          copilot={copilot}
          onAdopt={adoptCandidate}
        />
      </div>

      {/* 叙事视角 */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-text-secondary mb-2">{u('narrativePOV')}</label>
        <div className="grid grid-cols-2 gap-2">
          {povOptions(u).map(opt => (
            <button
              key={opt.value}
              onClick={() => {
                setNarrativePOV(opt.value)
                saveField({ narrativePOV: opt.value })
              }}
              className={`p-3 rounded-lg border text-left transition-all ${
                narrativePOV === opt.value
                  ? 'border-accent bg-accent/10'
                  : 'border-border bg-bg-surface hover:border-text-muted'
              }`}
            >
              <div className="text-sm font-medium text-text-primary">{opt.label}</div>
              <div className="text-xs text-text-muted mt-0.5">{opt.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 基调和氛围 */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1">
          <label className="text-sm font-medium text-text-secondary">{u('atmosphere')}</label>
          <button
            onClick={() => generateField('atmosphere')}
            disabled={generationBlocked}
            className="flex items-center gap-1 px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-3 h-3" /> {u('suggest')}</button>
        </div>
        <InlineTextarea markdownRead minRows={3}
          localSave={localSaveFor('atmosphere')}
          value={atmosphere}
          onChange={(atmosphere, intent) => commitField({ atmosphere }, intent)}
          placeholder={u('atmospherePlaceholder')}
          className="w-full h-20 p-3 bg-bg-surface border border-border rounded-lg text-text-primary text-sm resize-y focus:outline-none focus:border-accent"
        />
        <CreativeRulesCandidate
          candidate={candidateFor('atmosphere')}
          copilot={copilot}
          onAdopt={adoptCandidate}
        />
      </div>

      {/* 禁止事项 */}
      {renderList(u('prohibitions'), u('prohibitionPlaceholder'), prohibitions, setProhibitions, 'prohibitions')}

      {/* 一致性规则 */}
      {renderList(u('consistencyRules'), u('consistencyPlaceholder'), consistencyRules, setConsistencyRules, 'consistencyRules')}

      {/* 引用手法 —— Phase 20 */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-text-secondary flex items-center gap-1.5">
            <Microscope className="w-3.5 h-3.5 text-accent" />
            {u('referenceMethods')}</label>
          <span className="text-[10px] text-text-muted">
            {u('referenceMethodsHelp')}</span>
        </div>
        {(() => {
          const analyzedRefs = references.filter(r => r.analysisStatus === 'done')
          if (analyzedRefs.length === 0) {
            return (
              <p className="text-text-muted text-xs py-3 text-center border border-dashed border-border rounded-lg">
                {u('noReferences')}</p>
            )
          }
          return (
            <div className="space-y-1">
              {analyzedRefs.map(ref => {
                const checked = citedRefIds.includes(ref.id!)
                return (
                  <button
                    key={ref.id}
                    onClick={() => {
                      const next = checked
                        ? citedRefIds.filter(id => id !== ref.id!)
                        : [...citedRefIds, ref.id!]
                      setCitedRefIds(next)
                      saveField({ citedReferenceIds: JSON.stringify(next) })
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-all border ${
                      checked
                        ? 'border-accent/40 bg-accent/8'
                        : 'border-border hover:border-text-muted bg-bg-surface'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                      checked ? 'bg-accent border-accent' : 'border-border'
                    }`}>
                      {checked && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm text-text-primary">{ref.title}</span>
                      {ref.author && <span className="text-xs text-text-muted ml-1.5">— {ref.author}</span>}
                    </div>
                    {ref.totalChars && (
                      <span className="text-[10px] text-text-muted shrink-0">
                        {u('referenceCharacters', { count: ref.totalChars })}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )
        })()}
      </div>

      {/* 特殊创作要求 */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1">
          <label className="text-sm font-medium text-text-secondary">{u('specialRequirements')}</label>
          <button
            onClick={() => generateField('specialRequirements')}
            disabled={generationBlocked}
            className="flex items-center gap-1 px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-3 h-3" /> {u('suggest')}</button>
        </div>
        <InlineTextarea markdownRead minRows={3}
          localSave={localSaveFor('specialRequirements')}
          value={specialRequirements}
          onChange={(specialRequirements, intent) => commitField({ specialRequirements }, intent)}
          placeholder={u('specialPlaceholder')}
          className="w-full h-24 p-3 bg-bg-surface border border-border rounded-lg text-text-primary text-sm resize-y focus:outline-none focus:border-accent"
        />
        <CreativeRulesCandidate
          candidate={candidateFor('specialRequirements')}
          copilot={copilot}
          onAdopt={adoptCandidate}
        />
      </div>
    </div>
  )
}

function CreativeRulesCandidate({
  candidate,
  copilot,
  onAdopt,
}: {
  candidate?: PendingMasterCandidate
  copilot: ReturnType<typeof useMasterCopilot>
  onAdopt: (candidate: PendingMasterCandidate) => Promise<void>
}) {
  const { lang } = useTranslation(), u = outlineRulesUiTranslator(lang)
  const candidateLabel = outlineRulesFieldLabel(lang, candidate?.payload.creativeRulesField)
  const [composing, setComposing] = useState(false), composition = useRef(false)
  if (!candidate) return null
  let parsed: ReturnType<typeof parseCreativeRulesCandidateDraftV1> | null = null
  try {
    parsed = parseCreativeRulesCandidateDraftV1(candidate.event.content)
  } catch {
    // Keep the raw editor available so a malformed restored candidate can be repaired or rejected.
  }
  const updateValue = (value: string | SystemFictionElementsV1) => {
    if (!candidate.payload.creativeRulesField) return
    void copilot.updateCandidate(candidate.event.id!, JSON.stringify({
      field: candidate.payload.creativeRulesField,
      value,
    }, null, 2))
  }
  return (
    <section className="mt-2 border border-accent/30 bg-bg-surface p-3 rounded-lg" onCompositionStartCapture={() => { composition.current = true; setComposing(true) }} onCompositionEndCapture={() => { composition.current = false; setComposing(false) }}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold text-text-primary">{u('candidateTitle', { label: candidateLabel })}</span>
        <span className="text-[11px] text-text-muted">
          {candidate.payload.contextEvidence
            ? u('candidateTokens', { count: candidate.payload.contextEvidence.estimatedInputTokens })
            : u('candidateSources', { count: candidate.payload.contextSources.length })}
        </span>
      </div>
      <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope}
        draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy}
        onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
      {parsed?.field === 'systemFictionElements' ? (
        <SystemFictionElementsEditor value={parsed.value} onChange={updateValue} disabled={copilot.busy} label={u('elementsCandidate')} />
      ) : parsed ? (
        ['writingStyle', 'atmosphere', 'specialRequirements'].includes(parsed.field)
          ? <CandidateMarkdownField key={candidate.event.id} value={parsed.value} disabled={copilot.busy}
              onCommit={() => copilot.flushCandidateDraft(candidate.event.id!)}>
              <CTextarea aria-label={u('candidateContent', { label: candidateLabel })} value={parsed.value} disabled={copilot.busy}
                onChange={event => updateValue(event.target.value)} className="min-h-28 w-full resize-y text-sm leading-5" />
            </CandidateMarkdownField>
          : <CTextarea aria-label={u('candidateContent', { label: candidateLabel })} value={parsed.value} disabled={copilot.busy}
              onChange={event => updateValue(event.target.value)} className="min-h-28 w-full resize-y text-sm leading-5" />
      ) : (
        <>
          <p className="mb-2 text-xs text-error">{u('candidateCorrupt')}</p>
          <CTextarea
            aria-label={u('candidateRaw', { label: candidateLabel })}
            value={candidate.event.content}
            disabled={copilot.busy}
            onChange={event => { void copilot.updateCandidate(candidate.event.id!, event.target.value) }}
            className="min-h-32 w-full resize-y font-mono text-xs leading-5"
          />
        </>
      )}
      </CandidateSaveFeedback>
      <HarnessEvidencePanel
        contextEvidence={candidate.payload.contextEvidence}
        lifecycle={candidate.lifecycle}
        promptExecutionEvidence={candidate.payload.promptExecutionEvidence}
      />
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={copilot.busy || composing}
          onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
          onClick={() => { if (!composition.current) void copilot.rejectCandidate(candidate) }}
          className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary rounded disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" /> {u('reject')}</button>
        <button
          type="button"
          disabled={copilot.busy || !parsed || composing}
          onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
          onClick={() => { if (!composition.current) void onAdopt(candidate) }}
          className="flex items-center gap-1 bg-accent px-3 py-1.5 text-xs text-white hover:opacity-90 rounded disabled:opacity-50"
        >
          {copilot.busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          {u('confirmWrite')}</button>
      </div>
    </section>
  )
}
