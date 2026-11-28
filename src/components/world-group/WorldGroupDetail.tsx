import { useTranslation } from '../../i18n'
import { worldGroupTranslator, worldGroupFailure as failure, worldGroupNotice as notice, WorldGroupUiError, type WorldGroupIssue } from '../../i18n/world-group'
import WorldGroupIssueMessage from './WorldGroupIssueMessage'
import { worldGroupTypeText, worldCandidateFieldText } from './world-group-presentation'
/**
 * 世界组详情面板 — 编辑单个世界的基础信息和穿越规则
 */
import { CTextarea, CInput } from '../shared/CompositionInput'
import { useState, useEffect, useCallback, useRef, useContext } from 'react'
import { ArrowLeft, Save, Loader2, Sparkles, Check, X } from 'lucide-react'
import { useWorldGroupStore } from '../../stores/world-group'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  abandonWorldviewExpandRunV1,
  adoptWorldviewExpandCandidateV1,
  generateWorldviewExpandCandidateV1,
  readPendingWorldviewExpandCandidateV1,
  readRecoverableWorldviewExpandRunV1,
  rejectWorldviewExpandCandidateV1,
  type WorldviewExpandCandidateV1,
} from '../../lib/agent/run/worldview-expand-durable'
import { assertRecordInScope, resolveScopeLike } from '../../lib/workspace/scope'
import type { WorkspaceScope, WorldGroup, WorldGroupType } from '../../lib/types'
import { WORLD_GROUP_TYPE_LABELS } from '../../lib/types/world-group'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { coordinatePendingEditV1, flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { WORLDVIEW_EXPAND_FIELDS_V1 } from '../../lib/ai/world-group-ai'
import { FIELD_BY_TARGET } from '../../lib/registry/field-registry'
import { db } from '../../lib/db/schema'
import { isPortableResourceUidV1 } from '../../lib/context-gateway/resource-uid'
import { AuthorRecordSaveScopeV1 } from '../shared/AuthorRecordSaveScope'
import { LocalSaveStatus } from '../shared/InlineEdit'

const TYPE_OPTIONS = Object.keys(WORLD_GROUP_TYPE_LABELS) as WorldGroupType[]

const EMOJI_OPTIONS = ['🏠', '🔥', '⭐', '🗡️', '🌊', '🏔️', '🌙', '⚡', '🎭', '🐉', '🌸', '💎', '🌍', '☀️', '🌑', '🏰']

interface Props {
  group: WorldGroup
  onBack: () => void
}

function groupForm(group: WorldGroup) {
  return {
    name: group.name, description: group.description ?? '', type: group.type,
    icon: group.icon ?? '🌐', color: group.color ?? '#6B7280',
    entryCondition: group.entryCondition ?? '', exitCondition: group.exitCondition ?? '',
    plannedChapterCount: group.plannedChapterCount ?? 0,
    powerRestriction: group.powerRestriction ?? '', takeawayRules: group.takeawayRules ?? '',
  }
}

export default function WorldGroupDetail({ group, onBack }: Props) {
  const { lang } = useTranslation(), t = worldGroupTranslator(lang)
  const authorScope = useContext(AuthorRecordSaveScopeV1)
  const authorProjectId = authorScope?.projectId, authorWorldId = authorScope?.worldId, authorWorkId = authorScope?.workId
  const proofKey = authorScope ? JSON.stringify([authorProjectId, authorWorldId, authorWorkId, group.id]) : null
  const activeProofKey = useRef(proofKey); activeProofKey.current = proofKey
  const proofRevision = useRef(0)
  const [confirmedForm, setConfirmedForm] = useState<{ key: string; resourceUid: string; value: string } | null>(null)
  const composingRef = useRef(false)
  const [composing, setComposing] = useState(false)
  const { updateGroup } = useWorldGroupStore()
  const aiConfig = useAIConfigStore(state => state.config)
  const [form, setForm] = useState(() => groupForm(group))
  const formRef = useRef(form)
  formRef.current = form
  const editBase = useRef(group)
  const baseForm = useRef(form)
  const dirty = JSON.stringify(form) !== JSON.stringify(baseForm.current)
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty
  const pendingSave = useRef<Promise<void> | null>(null)
  const [saveError, setSaveError] = useState<WorldGroupIssue | null>(null)
  const saveErrorRef = useRef<Error | undefined>(undefined)
  const [saving, setSaving] = useState(false)
  const [scope, setScope] = useState<WorkspaceScope | null>(null)
  const [candidate, setCandidate] = useState<WorldviewExpandCandidateV1 | null>(null)
  const [runId, setRunId] = useState<number | null>(null)
  const [unsafeRunId, setUnsafeRunId] = useState<number | null>(null)
  const [resumeAdoption, setResumeAdoption] = useState(false)
  const [expandBusy, setExpandBusy] = useState(false)
  const [expandError, setExpandError] = useState<WorldGroupIssue | null>(null)
  const [expanded, setExpanded] = useState(false)

  useBeforeUnload(dirty || saving || composing || Boolean(saveError))
  useEffect(() => {
    if (!proofKey || authorProjectId == null || authorWorldId == null || authorWorkId == null || group.id == null) return
    let active = true
    const revision = ++proofRevision.current
    const owner = { projectId: authorProjectId, worldId: authorWorldId, workId: authorWorkId }
    void (async () => {
      await resolveScopeLike(owner)
      const actual = await db.worldGroups.get(group.id!)
      if (!actual || !isPortableResourceUidV1(actual.ragDocumentId, 'world-group') || actual.ragDocumentId !== group.ragDocumentId
        || !await assertRecordInScope(owner, 'worldGroups', actual, { owner: 'world' })) throw new WorldGroupUiError('errorWorldSaveUnconfirmed')
      if (active && revision === proofRevision.current) setConfirmedForm({ key: proofKey, resourceUid: actual.ragDocumentId, value: JSON.stringify(groupForm(actual)) })
    })().catch(() => { if (active && revision === proofRevision.current) setConfirmedForm(null) })
    return () => { active = false }
  }, [proofKey, authorProjectId, authorWorldId, authorWorkId, group.id, group.ragDocumentId, group.updatedAt])
  useEffect(() => {
    if (dirtyRef.current || pendingSave.current) return
    const next = groupForm(group)
    editBase.current = group; baseForm.current = next; formRef.current = next
    setForm(next)
  }, [group])

  useEffect(() => {
    if (!group.id || !group.projectId) return
    let cancelled = false
    setCandidate(null)
    setRunId(null)
    setUnsafeRunId(null)
    setResumeAdoption(false)
    setExpandError(null)
    setExpanded(false)
    void (async () => {
      const resolved = await resolveScopeLike(group.projectId)
      if (cancelled) return
      setScope(resolved)
      const pending = await readPendingWorldviewExpandCandidateV1({
        scope: resolved,
        worldGroupId: group.id!,
      })
      if (cancelled) return
      if (pending) {
        setCandidate(pending.candidate)
        setRunId(pending.snapshot.run.id)
        return
      }
      const recoverable = await readRecoverableWorldviewExpandRunV1({
        scope: resolved,
        worldGroupId: group.id!,
      })
      if (!cancelled && recoverable) {
        if (recoverable.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
          setCandidate(recoverable.candidate)
          setRunId(recoverable.snapshot.run.id)
          setResumeAdoption(true)
          setExpandError(notice('expandRecovery'))
        } else if (!recoverable.safeToResume) {
          setUnsafeRunId(recoverable.snapshot.run.id)
          setExpandError(notice('expandUnknown'))
        }
      }
    })().catch(reason => {
      if (!cancelled) setExpandError(failure(reason, 'expandFailed'))
    })
    return () => { cancelled = true }
  }, [group.id, group.projectId])

  const handleSave = useCallback(async function saveGroupDraft(retry = false): Promise<void> {
    if (composingRef.current) throw new WorldGroupUiError('errorCompositionPending')
    if (saveErrorRef.current && !retry) throw saveErrorRef.current
    if (pendingSave.current) {
      await pendingSave.current
      if (dirtyRef.current) return saveGroupDraft(retry)
      return
    }
    if (!dirtyRef.current) return
    const saveScope = authorScope ?? scope
    if (!saveScope || !editBase.current.id) throw new WorldGroupUiError('errorWorldLoading')
    const snapshot = formRef.current, baseline = editBase.current, frozenScope = { ...saveScope }, saveKey = proofKey
    const operation = (async () => {
      setSaving(true); setSaveError(null); saveErrorRef.current = undefined
      try {
        const saved = await coordinatePendingEditV1({ key: `world-group:${baseline.id}`, persist: () => updateGroup(baseline.id!, {
          ...snapshot,
          entryCondition: snapshot.entryCondition || undefined,
          exitCondition: snapshot.exitCondition || undefined,
          plannedChapterCount: snapshot.plannedChapterCount || undefined,
          powerRestriction: snapshot.powerRestriction || undefined,
          takeawayRules: snapshot.takeawayRules || undefined,
        }, { scope: frozenScope, expected: baseline }) })
        editBase.current = saved; baseForm.current = groupForm(saved)
        if (saveKey && activeProofKey.current === saveKey) {
          proofRevision.current++
          setConfirmedForm(isPortableResourceUidV1(saved.ragDocumentId, 'world-group')
            ? { key: saveKey, resourceUid: saved.ragDocumentId, value: JSON.stringify(groupForm(saved)) } : null)
        }
        if (formRef.current === snapshot) dirtyRef.current = false
      } catch (cause) {
        saveErrorRef.current = cause instanceof Error ? cause : new Error(String(cause))
        setSaveError(failure(cause, 'saveFailed'))
        throw cause
      } finally { pendingSave.current = null; setSaving(false) }
    })()
    pendingSave.current = operation
    return operation
  }, [authorScope, scope, proofKey, updateGroup])
  useEffect(() => registerPendingDraftFlusherV1(handleSave), [handleSave])
  const back = async () => {
    try { await flushPendingEditsV1(); onBack() }
    catch (cause) { setSaveError(failure(cause, 'saveFailed')) }
  }
  const hasUnsavedDraft = dirty

  const handleAIExpand = async () => {
    if (!scope || !group.id || expandBusy || candidate || unsafeRunId != null) return
    if (hasUnsavedDraft) {
      setExpandError(notice('unsavedBeforeExpand'))
      return
    }
    setExpandBusy(true)
    setExpandError(null)
    setExpanded(false)
    try {
      const generated = await generateWorldviewExpandCandidateV1({
        scope,
        worldGroupId: group.id,
        aiConfig,
      })
      setCandidate(generated.candidate)
      setRunId(generated.snapshot.run.id)
      setResumeAdoption(false)
    } catch (reason) {
      setExpandError(failure(reason, 'expandFailed'))
      const pending = await readPendingWorldviewExpandCandidateV1({
        scope,
        worldGroupId: group.id,
      }).catch(() => null)
      if (pending) {
        setCandidate(pending.candidate)
        setRunId(pending.snapshot.run.id)
        setExpandError(null)
      } else {
        const recoverable = await readRecoverableWorldviewExpandRunV1({
          scope,
          worldGroupId: group.id,
        }).catch(() => null)
        if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
          setCandidate(recoverable.candidate)
          setRunId(recoverable.snapshot.run.id)
          setResumeAdoption(true)
          setExpandError(notice('expandRecovery'))
        } else if (recoverable && !recoverable.safeToResume) {
          setUnsafeRunId(recoverable.snapshot.run.id)
        }
      }
    } finally {
      setExpandBusy(false)
    }
  }

  const handleAcceptExpand = async () => {
    if (!scope || !group.id || runId == null || !candidate || expandBusy) return
    setExpandBusy(true)
    setExpandError(null)
    try {
      await adoptWorldviewExpandCandidateV1({ scope, worldGroupId: group.id, runId })
      setCandidate(null)
      setRunId(null)
      setResumeAdoption(false)
      setExpanded(true)
    } catch (reason) {
      setExpandError(failure(reason, 'expandFailed'))
      const recoverable = await readRecoverableWorldviewExpandRunV1({
        scope,
        worldGroupId: group.id,
      }).catch(() => null)
      if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
        setCandidate(recoverable.candidate)
        setRunId(recoverable.snapshot.run.id)
        setResumeAdoption(true)
        setExpandError(notice('expandRecovery'))
      }
    } finally {
      setExpandBusy(false)
    }
  }

  const handleRejectExpand = async () => {
    if (!scope || !group.id || runId == null || expandBusy) return
    setExpandBusy(true)
    setExpandError(null)
    try {
      await rejectWorldviewExpandCandidateV1({ scope, worldGroupId: group.id, runId })
      setCandidate(null)
      setRunId(null)
      setResumeAdoption(false)
    } catch (reason) {
      setExpandError(failure(reason, 'expandFailed'))
    } finally {
      setExpandBusy(false)
    }
  }

  const handleAbandonExpand = async () => {
    if (!scope || unsafeRunId == null || expandBusy) return
    setExpandBusy(true)
    try {
      await abandonWorldviewExpandRunV1({ scope, runId: unsafeRunId })
      setUnsafeRunId(null)
      setExpandError(null)
    } catch (reason) {
      setExpandError(failure(reason, 'expandFailed'))
    } finally {
      setExpandBusy(false)
    }
  }

  const isPrimary = group.type === 'primary'
  const saveStatus = saveError ? 'failed' : saving ? 'saving' : dirty || composing ? 'dirty'
    : confirmedForm?.key === proofKey && confirmedForm.resourceUid === group.ragDocumentId && confirmedForm.value === JSON.stringify(form) ? 'saved' : 'unconfirmed'

  return (
    <div className="space-y-5" onCompositionStartCapture={() => { composingRef.current = true; setComposing(true) }} onCompositionEndCapture={() => { composingRef.current = false; setComposing(false) }}>
      {/* 返回 + 标题 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => { void back() }}
          className="flex items-center gap-1.5 text-sm text-text-muted hover:text-text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('backToOverview')}</button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleAIExpand}
            disabled={expandBusy || !scope || !!candidate || unsafeRunId != null}
            title={t('expandTooltip')}
            className="flex items-center gap-1.5 px-3 py-2 bg-bg-elevated text-text-secondary border border-border rounded-lg hover:text-accent hover:border-accent/50 disabled:opacity-50 transition-colors text-sm"
          >
            {expandBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : expanded ? <Check className="w-4 h-4 text-success" /> : <Sparkles className="w-4 h-4" />}
            {expandBusy ? t('recordingRun') : expanded ? t('worldviewSaved') : t('expandWorldview')}
          </button>
          <button
            onClick={() => { void handleSave(true).catch(() => undefined) }}
            disabled={saving || !scope}
            className="flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-50 transition-colors text-sm font-medium"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? t('saving') : t('save')}
          </button>
        </div>
      </div>

      {authorScope ? <LocalSaveStatus status={saveStatus} error={saveError ? <WorldGroupIssueMessage issue={saveError} prefix="saveRefused" /> : undefined} retryLabel={t('retryWorldSave')} retry={() => { void handleSave(true).catch(() => undefined) }} />
        : saveError && <div role="alert" className="text-sm text-error"><WorldGroupIssueMessage issue={saveError} prefix="saveRefused" /></div>}

      {expandError && (
        <div className="rounded-lg border border-error/20 bg-error/10 p-3 text-sm text-error">
          <WorldGroupIssueMessage issue={expandError} />
          {unsafeRunId != null && (
            <button type="button" onClick={() => { void handleAbandonExpand() }} disabled={expandBusy}
              className="ml-3 rounded px-2 py-1 text-xs text-error hover:bg-error/10 disabled:opacity-50">
              {t('abandonUnknown')}</button>
          )}
        </div>
      )}

      {candidate && (
        <div className="rounded-lg border border-accent/20 bg-accent/10 p-3">
          <div className="mb-1 text-xs text-warning">
            {resumeAdoption ? t('expandAwaitingFinal') : t('expandNotSaved')}
          </div>
          <div className="mb-2 text-sm text-text-primary">
            {candidate.values.worldOrigin.slice(0, 120)}{candidate.values.worldOrigin.length > 120 ? '…' : ''}
          </div>
          <div className="mb-2 text-xs text-text-muted">
            {resumeAdoption
              ? t('expandResumeDescription')
              : t('expandCandidateDescription')}
          </div>
          <details className="mb-3 rounded border border-accent/20 p-2 text-sm">
            <summary className="cursor-pointer text-accent">{t('viewSixCandidates')}</summary>
            <dl className="mt-2 space-y-3">
              {WORLDVIEW_EXPAND_FIELDS_V1.map(field => <div key={field}>
                <dt className="mb-1 font-medium">{worldCandidateFieldText(lang, 'worldviews', field, FIELD_BY_TARGET.get('worldviews')?.find(spec => spec.field === field))}</dt>
                <dd className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-text-secondary">{candidate.values[field]}</dd>
              </div>)}
            </dl>
          </details>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => { void handleAcceptExpand() }} disabled={expandBusy}
              className="flex items-center gap-1 rounded bg-accent px-2 py-1 text-xs text-white hover:bg-accent-hover disabled:opacity-50">
              <Check className="h-3 w-3" />{resumeAdoption ? t('continueSave') : t('confirmSixFields')}
            </button>
            {!resumeAdoption && (
              <button type="button" onClick={() => { void handleRejectExpand() }} disabled={expandBusy}
                className="flex items-center gap-1 rounded px-2 py-1 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-50">
                <X className="h-3 w-3" />{t('discardCandidate')}</button>
            )}
          </div>
        </div>
      )}

      <div className="pb-4 border-b border-border/40">
        <h2 className="text-xl font-bold text-text-primary flex items-center gap-2">
          <span className="text-2xl">{form.icon}</span>
          {form.name || t('unnamedWorld')}
        </h2>
        <p className="text-xs text-text-muted mt-0.5">
          {worldGroupTypeText(lang, form.type)}
          {form.plannedChapterCount ? t('plannedChapterSummary', { count: form.plannedChapterCount }) : ''}
        </p>
      </div>

      {/* 基础信息 */}
      <section className="bg-bg-surface border border-border rounded-lg p-4 space-y-4">
        <h3 className="text-sm font-semibold text-text-primary">{t('basicInformation')}</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-text-muted mb-1">{t('worldName')}</label>
            <CInput
              aria-label={t('worldName')}
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs text-text-muted mb-1">{t('worldType')}</label>
            <select
              aria-label={t('worldType')}
              value={form.type}
              onChange={e => setForm(f => ({ ...f, type: e.target.value as WorldGroupType }))}
              disabled={isPrimary}
              className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent transition-colors disabled:opacity-50"
            >
              {!TYPE_OPTIONS.includes(form.type) && <option value={form.type}>{String(form.type)}</option>}
              {TYPE_OPTIONS.filter(value => isPrimary || value !== 'primary').map(value => (
                <option key={value} value={value}>{worldGroupTypeText(lang, value)}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-text-muted mb-1">{t('worldDescription')}</label>
          <CTextarea
            aria-label={t('worldDescription')}
              value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            rows={3}
            placeholder={t('worldDescriptionPlaceholder')}
            className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent transition-colors resize-none"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div>
            <label className="block text-xs text-text-muted mb-1">{t('icon')}</label>
            <div className="flex flex-wrap gap-1">
              {EMOJI_OPTIONS.map(e => (
                <button
                  key={e}
                  aria-label={t('iconChoice', { icon: e })}
                  onClick={() => setForm(f => ({ ...f, icon: e }))}
                  className={`w-8 h-8 rounded text-lg flex items-center justify-center transition-colors ${
                    form.icon === e ? 'bg-accent/20 ring-1 ring-accent' : 'hover:bg-bg-hover'
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs text-text-muted mb-1">{t('plannedChapterCount')}</label>
            <CInput
              type="number"
              min={0}
              value={form.plannedChapterCount || ''}
              onChange={e => setForm(f => ({ ...f, plannedChapterCount: Number(e.target.value) || 0 }))}
              placeholder="0"
              className="w-24 px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent transition-colors"
            />
          </div>
        </div>
      </section>

      {/* 穿越规则（非主世界才显示） */}
      {!isPrimary && (
        <section className="bg-bg-surface border border-border rounded-lg p-4 space-y-4">
          <h3 className="text-sm font-semibold text-text-primary">{t('travelRules')}</h3>

          <div>
            <label className="block text-xs text-text-muted mb-1">{t('entryCondition')}</label>
            <CTextarea
              aria-label={t('entryCondition')}
              value={form.entryCondition}
              onChange={e => setForm(f => ({ ...f, entryCondition: e.target.value }))}
              rows={2}
              placeholder={t('entryPlaceholder')}
              className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent transition-colors resize-none"
            />
          </div>

          <div>
            <label className="block text-xs text-text-muted mb-1">{t('powerRestriction')}</label>
            <CTextarea
              aria-label={t('powerRestriction')}
              value={form.powerRestriction}
              onChange={e => setForm(f => ({ ...f, powerRestriction: e.target.value }))}
              rows={2}
              placeholder={t('powerPlaceholder')}
              className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent transition-colors resize-none"
            />
          </div>

          <div>
            <label className="block text-xs text-text-muted mb-1">{t('takeawayRules')}</label>
            <CTextarea
              aria-label={t('takeawayRules')}
              value={form.takeawayRules}
              onChange={e => setForm(f => ({ ...f, takeawayRules: e.target.value }))}
              rows={2}
              placeholder={t('takeawayPlaceholder')}
              className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent transition-colors resize-none"
            />
          </div>

          <div>
            <label className="block text-xs text-text-muted mb-1">{t('exitCondition')}</label>
            <CTextarea
              aria-label={t('exitCondition')}
              value={form.exitCondition}
              onChange={e => setForm(f => ({ ...f, exitCondition: e.target.value }))}
              rows={2}
              placeholder={t('exitPlaceholder')}
              className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent transition-colors resize-none"
            />
          </div>
        </section>
      )}
    </div>
  )
}
