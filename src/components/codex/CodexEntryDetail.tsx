import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from '../../i18n'
import { codexUiTranslator } from '../../i18n/codex-ui'
import { codexFieldPresentation } from '../../i18n/codex-fields'
import MasterFailure from '../agent/MasterFailure'
import { ChevronRight, Star } from 'lucide-react'
import { CInput } from '../shared/CompositionInput'
import { InlineTextarea } from '../shared/InlineEdit'
import {
  codexEntryInWorld,
  codexCategoryFormatIssueV1,
  codexEntryFormatIssueV1,
  parseEntryFields,
  parseEntryRefs,
  parseFieldSchema,
  stringifyEntryFields,
  stringifyEntryRefs,
} from '../../lib/types/codex'
import type {
  CodexCategory,
  CodexEntry,
  CodexFieldDef,
} from '../../lib/types/codex'
import { parseCultivationStages } from '../../lib/types/cultivation'
import { useCultivationStore } from '../../stores/cultivation'
import { useLocationStore } from '../../stores/location'
import { useCodexEntryDraft, type SaveCodexDraft } from './useCodexEntryDraft'
import type { CodexLocalSaveContractV1 } from '../../lib/authoring/codex-local-save-evidence'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'

// Preserve the legacy diagnostic; only MasterFailure's folded original shows it.
const CULTIVATION_SOURCE_CHANGED_DIAGNOSTIC = '修炼来源已切换，请重新读取。'

interface Props {
  entry: CodexEntry
  category: CodexCategory
  allCategories: CodexCategory[]
  allEntries: CodexEntry[]
  nameDuplicate?: boolean
  onChange: SaveCodexDraft
  localSave?: CodexLocalSaveContractV1
}

export default function CodexEntryDetail({
  entry: canonicalEntry,
  category,
  allCategories,
  allEntries,
  nameDuplicate,
  onChange: save,
  localSave,
}: Props) {
  const { lang } = useTranslation(), t = codexUiTranslator(lang)
  const { draft: entry, change: onChange, saving, error, flush, composition, localSaveStatus } = useCodexEntryDraft(canonicalEntry, save, localSave)
  const sourceIdentity = `${canonicalEntry.projectId}:${canonicalEntry.id}:${canonicalEntry.ragDocumentId}`
  const [sourceDrafts, setSourceDrafts] = useState<{ identity: string; values: Record<string, string> }>({ identity: sourceIdentity, values: {} })
  const schema = useMemo(() => parseFieldSchema(category.fieldSchema), [category.fieldSchema])
  const fields = useMemo(() => parseEntryFields(entry.fields), [entry.fields])
  const refs = useMemo(() => parseEntryRefs(entry.refs), [entry.refs])
  const sourceDirty = sourceDrafts.identity === sourceIdentity && Object.entries(sourceDrafts.values).some(([key, value]) =>
    key === 'description' ? value !== entry.description
      : schema.some(definition => definition.type === 'longtext' && `field:${definition.key}` === key) && value !== (fields[key.slice(6)] ?? ''))
  const saveStatus = localSaveStatus === 'failed' || localSaveStatus === 'saving' ? localSaveStatus : sourceDirty ? 'dirty' : localSaveStatus
  const tags = useMemo(() => {
    try {
      const parsed = JSON.parse(entry.tags || '[]')
      return Array.isArray(parsed) ? parsed.map(String) : []
    } catch {
      return []
    }
  }, [entry.tags])

  const issue = codexCategoryFormatIssueV1(category, lang) || codexEntryFormatIssueV1(entry, lang)
  if (issue) {
    let original: string
    try { original = JSON.stringify({ entry, fieldSchema: category.fieldSchema }, null, 2) } catch { original = t('entryOriginalUnavailable') }
    return <div className="p-4 text-sm text-amber-400">
      <MasterFailure cause={issue} message={t('entryFormatInvalid')} />
      <details><summary>{t('entryOriginal')}</summary><pre data-i18n-original-diagnostic="codex-entry" className="whitespace-pre-wrap text-xs">{original}</pre></details>
    </div>
  }

  const saveLinkedPatch = (patch: Partial<CodexEntry>) => {
    onChange(patch)
    const operation = flush()
    void operation.catch(() => undefined)
    return operation
  }
  const setField = (key: string, value: string) => {
    onChange(latest => ({ fields: stringifyEntryFields({ ...parseEntryFields(latest.fields), [key]: value }) }))
  }
  const setRef = (key: string, ids: number[]) => {
    onChange(latest => ({ refs: stringifyEntryRefs({ ...parseEntryRefs(latest.refs), [key]: ids }) }))
  }

  return (
    <div className="p-4 space-y-3 max-w-2xl" {...composition}
      // Observe after the editor's input dispatch. A capture-phase state update
      // can restore the old controlled DOM value before React onChange reads it.
      onInput={event => {
        const target = event.target
        if (!(target instanceof HTMLTextAreaElement)) return
        const key = target.closest('[data-codex-source-field]')?.getAttribute('data-codex-source-field')
        if (key) {
          const raw = target.value
          setSourceDrafts(current => ({ identity: sourceIdentity, values: { ...(current.identity === sourceIdentity ? current.values : {}), [key]: raw } }))
        }
      }}
      onKeyDownCapture={event => {
        const target = event.target
        if (event.key !== 'Escape' || event.nativeEvent.isComposing || !(target instanceof HTMLTextAreaElement)) return
        const key = target.closest('[data-codex-source-field]')?.getAttribute('data-codex-source-field')
        // Only a successfully closed source editor cancels this UI draft.
        // Failed/in-flight saves keep their textarea and remain visibly dirty.
        if (key) setTimeout(() => {
          if (!target.isConnected) setSourceDrafts(current => {
            if (current.identity !== sourceIdentity) return current
            const { [key]: _discarded, ...retained } = current.values
            return { identity: sourceIdentity, values: retained }
          })
        }, 0)
      }}>
      {localSave ? <p role="status" data-codex-local-save-status={saveStatus} className="min-h-5 text-xs text-text-muted"
        title={t('localSaveHelp')}>
        {t(saveStatus === 'saved' ? 'localSaved' : saveStatus === 'saving' ? 'entrySaving' : saveStatus === 'failed' ? 'saveFailed' : saveStatus === 'dirty' ? 'unsaved' : 'unconfirmed')}
      </p> : saving && <p role="status" className="text-xs text-text-muted">{t('entrySaving')}</p>}
      {error && <MasterFailure cause={error} message={t('entrySaveFailed')} className="text-xs text-red-400">
        <button type="button" onClick={() => { void flushPendingEditsV1().catch(() => undefined) }} className="ml-2 underline">{t('entrySaveRetry')}</button>
      </MasterFailure>}
      <div className="flex items-center gap-2">
        <CInput
          value={entry.icon || ''}
          onChange={event => onChange({ icon: event.target.value })}
          placeholder={t('icon')}
          className="w-14 text-center px-2 py-2 rounded-lg bg-bg-elevated border border-border text-sm"
        />
        <div className="flex-1">
          <CInput
            value={entry.name}
            onChange={event => onChange({ name: event.target.value })}
            placeholder={t('name')}
            className={`w-full px-3 py-2 rounded-lg bg-bg-elevated border text-sm font-medium ${nameDuplicate ? 'border-amber-400/60' : 'border-border'}`}
          />
          {nameDuplicate && <p className="mt-1 text-[11px] text-amber-400">{t('duplicateName')}</p>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-text-muted w-12">{t('importance')}</span>
        <div className="flex items-center gap-0.5">
          {[1, 2, 3, 4, 5].map(value => (
            <button
              key={value}
              type="button"
              title={t('stars', { count: value })}
              onClick={() => onChange({ importance: entry.importance === value ? 0 : value })}
              className="p-0.5 hover:scale-110 transition-transform"
            >
              <Star className={`w-4 h-4 ${(entry.importance ?? 0) >= value ? 'fill-amber-400 text-amber-400' : 'text-text-muted'}`} />
            </button>
          ))}
        </div>
        {(entry.importance ?? 0) > 0 && <span className="text-[11px] text-amber-400/80">{typeof entry.importance === 'number' && Number.isFinite(entry.importance) ? t('stars', { count: entry.importance }) : t('invalidImportance')}</span>}
      </div>
      <CInput
        value={entry.summary}
        onChange={event => onChange({ summary: event.target.value })}
        placeholder={t('summary')}
        className="w-full px-3 py-2 rounded-lg bg-bg-elevated border border-border text-sm"
      />
      <CInput
        value={tags.join(lang === 'zh-CN' ? '、' : ', ')}
        onChange={event => onChange({
          tags: JSON.stringify(event.target.value.split(/[、,，]/).map(tag => tag.trim()).filter(Boolean)),
        })}
        placeholder={t('tagsPlaceholder')}
        className="w-full px-3 py-2 rounded-lg bg-bg-elevated border border-border text-sm"
      />
      <div data-codex-source-field="description"><InlineTextarea markdownRead
        key={`description:${canonicalEntry.id}`}
        value={entry.description}
        onChange={value => { onChange({ description: value }); return flush() }}
        placeholder={t('description')}
        minRows={3}
        className="w-full px-3 py-2 rounded-lg bg-bg-elevated border border-border text-sm resize-y"
      /></div>

      {category.builtInKey === 'beast' && (
        <CodexCultivationLink entry={entry} onChange={saveLinkedPatch} />
      )}
      {category.builtInKey === 'city' && (
        <CodexImportantLocationLink entry={entry} onChange={saveLinkedPatch} />
      )}

      {schema.length > 0 && <div className="border-t border-border pt-3 text-xs text-text-muted">{t('customProperties')}</div>}
      {schema.map(definition => (
        <CodexFieldRow
          key={definition.key}
          category={category}
          definition={definition}
          value={fields[definition.key] || ''}
          refIds={refs[definition.key] || []}
          allCategories={allCategories}
          allEntries={allEntries}
          currentEntryId={entry.id!}
          worldGroupId={entry.worldGroupId ?? null}
          onValue={value => setField(definition.key, value)}
          onCommit={flush}
          onRef={ids => setRef(definition.key, ids)}
        />
      ))}
    </div>
  )
}

function CodexImportantLocationLink({
  entry,
  onChange,
}: {
  entry: CodexEntry
  onChange: (patch: Partial<CodexEntry>) => void | Promise<void>
}) {
  const { lang } = useTranslation(), t = codexUiTranslator(lang)
  const locations = useLocationStore(state => state.locations)
  const loadAll = useLocationStore(state => state.loadAll)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const saveSequence = useRef(0)
  useEffect(() => { void loadAll(entry.projectId) }, [entry.projectId, loadAll])
  const projectLocations = locations.filter(location => location.projectId === entry.projectId)

  const saveLocation = async (value: string) => {
    const sequence = ++saveSequence.current
    setSaveState('saving')
    try {
      await onChange({ importantLocationId: value ? Number(value) : null })
      if (saveSequence.current === sequence) setSaveState('saved')
    } catch {
      if (saveSequence.current === sequence) setSaveState('failed')
    }
  }

  return (
    <label className="block border-t border-border pt-3">
      <span className="block text-xs text-text-muted mb-1">{t('majorLocation')}</span>
      <select
        aria-label={t('cityLocationAria')}
        value={entry.importantLocationId ?? ''}
        onChange={event => { void saveLocation(event.target.value) }}
        className="w-full px-3 py-1.5 rounded-lg bg-bg-elevated border border-border text-sm"
      >
        <option value="">{t('unlinked')}</option>
        {projectLocations.map(location => (
          <option key={location.id} value={location.id}>{location.name}</option>
        ))}
      </select>
      <span className="block mt-1 text-[11px] text-text-muted">
        {t('locationHelp')}
      </span>
      {saveState !== 'idle' && (
        <span role="status" className={`block mt-1 text-[11px] ${saveState === 'failed' ? 'text-red-400' : 'text-text-muted'}`}>
          {t(saveState === 'saving' ? 'locationSaving' : saveState === 'saved' ? 'locationSaved' : 'locationFailed')}
        </span>
      )}
    </label>
  )
}

function CodexCultivationLink({
  entry,
  onChange,
}: {
  entry: CodexEntry
  onChange: (patch: Partial<CodexEntry>) => void | Promise<void>
}) {
  const { lang } = useTranslation(), t = codexUiTranslator(lang)
  const worldIdValue: unknown = Reflect.get(entry, 'worldId')
  const worldId = typeof worldIdValue === 'number' ? worldIdValue : undefined
  const systems = useCultivationStore(state => state.systems)
  const systemsScope = useCultivationStore(state => state.loadedScope)
  const loadAll = useCultivationStore(state => state.loadAll)
  const [retry, setRetry] = useState(0)
  const identity = `${entry.projectId}:${worldId}`
  const [read, setRead] = useState<{ identity: string; ready: boolean; error: string | null } | null>(null)
  useEffect(() => {
    let active = true
    setRead({ identity, ready: false, error: null })
    void loadAll(entry.projectId).then(() => {
      const state = useCultivationStore.getState()
      if (state.loadError) throw new Error(state.loadError)
      if (state.loadedScope?.projectId !== entry.projectId || (worldId != null && state.loadedScope.worldId !== worldId)) throw new Error(CULTIVATION_SOURCE_CHANGED_DIAGNOSTIC)
      if (active) setRead({ identity, ready: true, error: null })
    }).catch(error => {
      if (active) setRead({ identity, ready: false, error: error instanceof Error ? error.message : String(error) })
    })
    return () => { active = false }
  }, [entry.projectId, worldId, identity, loadAll, retry])
  const ready = read?.identity === identity && read.ready && systemsScope?.projectId === entry.projectId
    && (worldId == null || systemsScope.worldId === worldId)
  const readError = read?.error || (read?.ready && !ready ? CULTIVATION_SOURCE_CHANGED_DIAGNOSTIC : null)
  const visible = (ready ? systems : []).filter(system => system.projectId === entry.projectId
    && (worldId == null || Reflect.get(system, 'worldId') === worldId)
    && (system.worldGroupId ?? null) === (entry.worldGroupId ?? null))
  const selected = visible.find(system => system.id === entry.cultivationSystemId)
  const stages = parseCultivationStages(selected?.stages)
  return (
    <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
      {!ready && <div className="col-span-2 text-xs text-text-muted">
        {readError ? <><MasterFailure cause={readError} message={t('cultivationReadFailed')} /><button type="button" onClick={() => setRetry(value => value + 1)}>{t('reload')}</button></> : <p role="status">{t('cultivationReading')}</p>}
      </div>}
      <label>
        <span className="block text-xs text-text-muted mb-1">{t('cultivationSystem')}</span>
        <select
          aria-label={t('beastSystemAria')}
          disabled={!ready}
          value={entry.cultivationSystemId ?? ''}
          onChange={event => ready && onChange({
            cultivationSystemId: event.target.value ? Number(event.target.value) : null,
            cultivationStageId: null,
          })}
          className="w-full px-3 py-1.5 rounded-lg bg-bg-elevated border border-border text-sm"
        >
          <option value="">{t('unlinked')}</option>
          {visible.map(system => <option key={system.id} value={system.id}>{system.name}</option>)}
        </select>
      </label>
      <label>
        <span className="block text-xs text-text-muted mb-1">{t('cultivationStage')}</span>
        <select
          aria-label={t('beastStageAria')}
          disabled={!selected}
          value={entry.cultivationStageId ?? ''}
          onChange={event => ready && onChange({ cultivationStageId: event.target.value || null })}
          className="w-full px-3 py-1.5 rounded-lg bg-bg-elevated border border-border text-sm disabled:opacity-40"
        >
          <option value="">{t('unspecified')}</option>
          {stages.map(stage => <option key={stage.id} value={stage.id}>{stage.name}</option>)}
        </select>
      </label>
    </div>
  )
}

function CodexFieldRow({
  category,
  definition,
  value,
  refIds,
  allCategories,
  allEntries,
  currentEntryId,
  worldGroupId,
  onValue,
  onCommit,
  onRef,
}: {
  category: CodexCategory
  definition: CodexFieldDef
  value: string
  refIds: number[]
  allCategories: CodexCategory[]
  allEntries: CodexEntry[]
  currentEntryId: number
  worldGroupId: number | null
  onValue: (value: string) => void
  onCommit: () => Promise<void>
  onRef: (ids: number[]) => void
}) {
  const { lang } = useTranslation(), t = codexUiTranslator(lang)
  const display = codexFieldPresentation(lang, category, definition)
  return (
    <div className="grid grid-cols-[minmax(5rem,30%)_minmax(0,1fr)] gap-2 items-start" data-codex-source-field={definition.type === 'longtext' ? `field:${definition.key}` : undefined}>
      <label className="text-xs text-text-muted pt-2 text-right break-words">{display.label}</label>
      <div className="min-w-0">
        {definition.type === 'longtext' && (
          <InlineTextarea markdownRead key={`${currentEntryId}:${definition.key}`} value={value}
            onChange={text => { onValue(text); return onCommit() }} placeholder={display.placeholder} minRows={2}
            className="w-full px-3 py-1.5 rounded-lg bg-bg-elevated border border-border text-sm resize-y" />
        )}
        {definition.type === 'select' && (
          <select value={value} onChange={event => onValue(event.target.value)} aria-label={display.label}
            className="w-full px-3 py-1.5 rounded-lg bg-bg-elevated border border-border text-sm">
            <option value="">{t('unselected')}</option>
            {(definition.options || []).map(option => <option key={option} value={option}>{display.optionLabel(option)}</option>)}
          </select>
        )}
        {definition.type === 'number' && (
          <CInput value={value} onChange={event => onValue(event.target.value)} placeholder={display.placeholder}
            className="w-full px-3 py-1.5 rounded-lg bg-bg-elevated border border-border text-sm" />
        )}
        {definition.type === 'ref' && (
          <CodexRefSelector
            refCategory={definition.refCategory}
            multi={definition.refMulti !== false}
            value={refIds}
            allCategories={allCategories}
            allEntries={allEntries}
            currentEntryId={currentEntryId}
            worldGroupId={worldGroupId}
            onChange={onRef}
          />
        )}
        {definition.type === 'text' && (
          <CInput value={value} onChange={event => onValue(event.target.value)} placeholder={display.placeholder}
            className="w-full px-3 py-1.5 rounded-lg bg-bg-elevated border border-border text-sm" />
        )}
      </div>
    </div>
  )
}

function CodexRefSelector({
  refCategory,
  multi,
  value,
  allCategories,
  allEntries,
  currentEntryId,
  worldGroupId,
  onChange,
}: {
  refCategory?: string
  multi: boolean
  value: number[]
  allCategories: CodexCategory[]
  allEntries: CodexEntry[]
  currentEntryId: number
  worldGroupId: number | null
  onChange: (ids: number[]) => void
}) {
  const { lang } = useTranslation(), t = codexUiTranslator(lang)
  const [open, setOpen] = useState(false)
  const candidates = useMemo(() => {
    const hintCategoryIds = refCategory
      ? allCategories.filter(category => category.builtInKey === refCategory).map(category => category.id)
      : []
    return allEntries
      .filter(entry => entry.id !== currentEntryId)
      .filter(entry => codexEntryInWorld(entry, worldGroupId))
      .filter(entry => hintCategoryIds.length === 0 || hintCategoryIds.includes(entry.categoryId))
      .filter(entry => typeof entry.name === 'string')
      .sort((left, right) => left.name.localeCompare(right.name))
  }, [allCategories, allEntries, currentEntryId, refCategory, worldGroupId])
  const selected = allEntries.filter(entry => value.includes(entry.id!))

  const toggle = (id: number) => {
    if (multi) onChange(value.includes(id) ? value.filter(item => item !== id) : [...value, id])
    else {
      onChange(value.includes(id) ? [] : [id])
      setOpen(false)
    }
  }

  return (
    <div className="rounded-lg bg-bg-elevated border border-border">
      <button onClick={() => setOpen(current => !current)} className="w-full flex items-center gap-1.5 px-3 py-1.5 text-sm text-left">
        <ChevronRight className={`w-3.5 h-3.5 text-text-muted transition ${open ? 'rotate-90' : ''}`} />
        {selected.length > 0 ? (
          <span className="flex flex-wrap gap-1">
            {selected.map(entry => (
              <span key={entry.id} className="px-1.5 py-0.5 rounded bg-accent/10 text-accent text-xs">{entry.icon} {entry.name}</span>
            ))}
          </span>
        ) : <span className="text-text-muted">{t('linkEntry')}</span>}
      </button>
      {open && (
        <div className="border-t border-border max-h-48 overflow-y-auto p-1">
          {candidates.length === 0 && <p className="text-xs text-text-muted px-2 py-2">{t('linkEmpty')}</p>}
          {candidates.map(entry => (
            <label key={entry.id} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-bg-hover cursor-pointer text-sm">
              <input type="checkbox" checked={value.includes(entry.id!)} onChange={() => toggle(entry.id!)} />
              <span>{entry.icon}</span>
              <span className="truncate">{entry.name}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
