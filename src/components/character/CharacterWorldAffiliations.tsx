import { useTranslation } from '../../i18n'
import { characterUiTranslator, CharacterUiGuardErrorV1 } from '../../i18n/character-ui'
import { authorSaveFailureText, isKnownAuthorSaveFailure, type AuthorSaveFailure } from '../../i18n/author-save'
import MasterFailure from '../agent/MasterFailure'
import { useEffect, useMemo, useState } from 'react'
import type { Character, WorldGroup } from '../../lib/types'
import { parseCultivationStages } from '../../lib/types/cultivation'
import { codexEntryInWorld } from '../../lib/types/codex'
import { useCodexStore } from '../../stores/codex'
import { useCultivationStore } from '../../stores/cultivation'

export default function CharacterWorldAffiliations({
  character,
  projectId,
  worldGroups,
  onChange,
}: {
  character: Character
  projectId: number
  worldGroups: WorldGroup[]
  onChange: (patch: Partial<Character>) => void
}) {
  const { lang } = useTranslation(), t = characterUiTranslator(lang)
  const worldIdValue: unknown = Reflect.get(character, 'worldId')
  const worldId = typeof worldIdValue === 'number' ? worldIdValue : undefined
  const categories = useCodexStore(state => state.categories)
  const entries = useCodexStore(state => state.entries)
  const codexScope = useCodexStore(state => state.loadedScope)
  const systemsScope = useCultivationStore(state => state.loadedScope)
  const loadCodex = useCodexStore(state => state.loadExisting)
  const systems = useCultivationStore(state => state.systems)
  const loadSystems = useCultivationStore(state => state.loadAll)

  const [retry, setRetry] = useState(0)
  const [read, setRead] = useState<{ projectId: number; worldId?: number; ready: boolean; failure: AuthorSaveFailure | null } | null>(null)
  useEffect(() => {
    let active = true
    setRead({ projectId, worldId: worldId, ready: false, failure: null })
    void Promise.all([loadCodex(projectId), loadSystems(projectId)]).then(() => {
      const codex = useCodexStore.getState(), cultivation = useCultivationStore.getState()
      if (codex.loadError || cultivation.loadError) throw new Error(codex.loadError || cultivation.loadError!)
      if (codex.loadedScope?.projectId !== projectId || cultivation.loadedScope?.projectId !== projectId
        || (worldId != null && (codex.loadedScope.worldId !== worldId || cultivation.loadedScope.worldId !== worldId))) {
        throw new CharacterUiGuardErrorV1('errorLinkSources')
      }
      if (active) setRead({ projectId, worldId: worldId, ready: true, failure: null })
    }).catch(error => {
      if (active) setRead({ projectId, worldId: worldId, ready: false, failure: { cause: error } })
    })
    return () => { active = false }
  }, [loadCodex, loadSystems, projectId, worldId, retry])
  const ready = read?.projectId === projectId && read.worldId === worldId && read.ready
    && codexScope?.projectId === projectId && systemsScope?.projectId === projectId
    && (worldId == null || (codexScope.worldId === worldId && systemsScope.worldId === worldId))
  const readError = read?.failure ?? (read?.ready && !ready ? { cause: new CharacterUiGuardErrorV1('errorLinkSources') } : null)
  const owned = <T extends { projectId: number; worldId?: number }>(rows: T[]) => rows.filter(row =>
    row.projectId === projectId && (worldId == null || row.worldId === worldId))

  const raceCategoryIds = useMemo(() => new Set(categories
    .filter(category => category.builtInKey === 'race')
    .map(category => category.id)), [categories])
  const targetWorld = character.homeWorldGroupId ?? null
  const races = (ready ? owned(entries) : [])
    .filter(entry => raceCategoryIds.has(entry.categoryId))
    .filter(entry => character.isCrossWorld || codexEntryInWorld(entry, targetWorld))
  const visibleSystems = (ready ? owned(systems) : []).filter(system =>
    character.isCrossWorld || (system.worldGroupId ?? null) === targetWorld)
  const selectedSystem = (ready ? owned(systems) : []).find(system => system.id === character.cultivationSystemId)
  const stages = parseCultivationStages(selectedSystem?.stages)
  const worldName = (worldGroupId?: number | null) =>
    worldGroups.find(group => group.id === worldGroupId)?.name

  return (
    <div className="grid sm:grid-cols-3 gap-2 rounded-lg border border-border bg-bg-base/40 p-3">
      {!ready && <div className="sm:col-span-3 text-xs text-text-muted">
        {readError ? <MasterFailure className="text-xs text-error" cause={readError.cause} message={t('errorLinksLoad')}>
          {isKnownAuthorSaveFailure(readError.cause) && <p>{authorSaveFailureText(lang, readError.cause)}</p>}
          <p>{t('linksRetained')}</p>
          <button type="button" onClick={() => setRetry(value => value + 1)}>{t('retryLinksRead')}</button>
        </MasterFailure> : <p role="status">{t('readingLinks')}</p>}
      </div>}
      <label className="min-w-0">
        <span className="block text-[11px] text-text-muted mb-1">{t('raceLink')}</span>
        <select
          aria-label={t('raceLink')}
          disabled={!ready}
          value={character.raceEntryId ?? ''}
          onChange={event => ready && onChange({ raceEntryId: event.target.value ? Number(event.target.value) : null })}
          className="w-full px-2 py-1.5 bg-bg-elevated border border-border rounded text-xs text-text-primary"
        >
          <option value="">{t('unlinked')}</option>
          {races.map(entry => (
            <option key={entry.id} value={entry.id}>
              {entry.name}{character.isCrossWorld && worldName(entry.worldGroupId) ? ` · ${worldName(entry.worldGroupId)}` : ''}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-0">
        <span className="block text-[11px] text-text-muted mb-1">{t('cultivationLink')}</span>
        <select
          aria-label={t('cultivationLink')}
          disabled={!ready}
          value={character.cultivationSystemId ?? ''}
          onChange={event => ready && onChange({
            cultivationSystemId: event.target.value ? Number(event.target.value) : null,
            cultivationStageId: null,
          })}
          className="w-full px-2 py-1.5 bg-bg-elevated border border-border rounded text-xs text-text-primary"
        >
          <option value="">{t('unlinked')}</option>
          {visibleSystems.map(system => (
            <option key={system.id} value={system.id}>
              {system.name}{character.isCrossWorld && worldName(system.worldGroupId) ? ` · ${worldName(system.worldGroupId)}` : ''}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-0">
        <span className="block text-[11px] text-text-muted mb-1">{t('cultivationStageLink')}</span>
        <select
          aria-label={t('cultivationStageLink')}
          disabled={!selectedSystem}
          value={character.cultivationStageId ?? ''}
          onChange={event => ready && onChange({ cultivationStageId: event.target.value || null })}
          className="w-full px-2 py-1.5 bg-bg-elevated border border-border rounded text-xs text-text-primary disabled:opacity-40"
        >
          <option value="">{t('unspecified')}</option>
          {stages.map(stage => <option key={stage.id} value={stage.id}>{stage.name}</option>)}
        </select>
      </label>
    </div>
  )
}
