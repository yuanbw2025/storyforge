import { useTranslation } from '../../i18n'
import { characterUiTranslator, characterUiFailureText, characterRoleLabel, characterAlignmentLabel } from '../../i18n/character-ui'
import type { AuthorSaveFailure } from '../../i18n/author-save'
import MasterFailure from '../agent/MasterFailure'
import type { LocalSaveAckV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Trash2 } from 'lucide-react'
import type { Character, Project, WorldGroup } from '../../lib/types'

import { InlineInput } from '../shared/InlineEdit'
import CharacterAxesPicker from './CharacterAxesPicker'
import CharacterDimensionFields, { CharacterDraftField } from './CharacterDimensionFields'
import CharacterStatusPanel from './CharacterStatusPanel'
import CharacterSupplementAction from './CharacterSupplementAction'
import CharacterLifecycleAction from './CharacterLifecycleAction'
import CharacterWorldAffiliations from './CharacterWorldAffiliations'
import { flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'

interface Props {
  char: Character
  glyphColor: string
  project: Project
  multiWorld?: boolean
  worldGroups?: WorldGroup[]
  activeWorldGroupId?: number | null
  onUpdateField: (field: keyof Character, value: string, confirmation?: LocalSaveIntentV1) => void | Promise<void | LocalSaveAckV1>
  onPatch: (patch: Partial<Character>, expected?: Partial<Character>, confirmation?: LocalSaveIntentV1) => void | Promise<void | LocalSaveAckV1>
  onReload: () => void
  onDelete: () => void
}

export default function CharacterDetailCard({
  char,
  glyphColor,
  project,
  multiWorld,
  worldGroups = [],
  activeWorldGroupId = null,
  onUpdateField,
  onPatch,
  onReload,
  onDelete,
}: Props) {
  const { lang } = useTranslation(), t = characterUiTranslator(lang)
  const localSave = useAuthorRecordSavesV1('characters', char)
  const [expanded, setExpanded] = useState(true)
  const [patchError, setPatchError] = useState<AuthorSaveFailure | null>(null)
  const [patchSaving, setPatchSaving] = useState(false)
  const [actionError, setActionError] = useState<AuthorSaveFailure | null>(null)
  const pendingPatch = useRef<{ data: Partial<Character>; save: Props['onPatch'] } | null>(null)
  const inFlight = useRef<Promise<void> | null>(null)
  const flushPatch = useCallback((): Promise<void> => {
    if (inFlight.current) return inFlight.current
    const pending = pendingPatch.current
    if (!pending) return Promise.resolve()
    setPatchSaving(true)
    const operation = Promise.resolve().then(() => pending.save(pending.data)).then(() => {
      if (pendingPatch.current === pending) pendingPatch.current = null
      setPatchError(null)
    }).catch(cause => { setPatchError({ cause }); throw cause })
      .finally(() => { inFlight.current = null; setPatchSaving(false) })
    inFlight.current = operation
    return operation
  }, [])
  useEffect(() => registerPendingDraftFlusherV1(flushPatch), [flushPatch])
  useBeforeUnload(patchSaving || Boolean(patchError))
  const saveSelection = (data: Partial<Character>) => {
    pendingPatch.current = { data, save: onPatch }
    void flushPatch().catch(() => undefined)
  }
  const displayChar = pendingPatch.current ? { ...char, ...pendingPatch.current.data } : char

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        <div className={`w-16 h-16 rounded-xl flex items-center justify-center text-3xl font-serif font-bold shrink-0 ${glyphColor}`}>
          {typeof char.name === 'string' ? char.name.charAt(0) : '?'}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-text-muted mb-0.5">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium border border-border bg-bg-elevated text-text-secondary">
              {characterRoleLabel(lang, char.roleWeight)}
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium border border-border bg-bg-elevated text-text-secondary">
              {characterAlignmentLabel(lang, char.orderAxis, char.moralAxis)}
            </span>

            {multiWorld && (
              <select
                aria-label={t('worldMembership')}
                disabled={patchSaving}
                value={displayChar.isCrossWorld ? 'cross' : (displayChar.homeWorldGroupId ?? '')}
                onChange={event => {
                  const value = event.target.value
                  saveSelection(value === 'cross'
                    ? { isCrossWorld: true, homeWorldGroupId: null }
                    : {
                        isCrossWorld: false,
                        homeWorldGroupId: value ? Number(value) : null,
                        raceEntryId: null,
                        cultivationSystemId: null,
                        cultivationStageId: null,
                      })
                }}
                className="px-1.5 py-0.5 bg-bg-elevated text-text-secondary text-[10px] rounded border border-border focus:outline-none focus:border-accent cursor-pointer"
                title={t('worldMembership')}
              >
                <option value="cross">{t('crossWorld')}</option>
                {worldGroups.map(group => (
                  <option key={group.id} value={group.id}>{group.icon || '🌐'} {group.name}</option>
                ))}
              </select>
            )}
          </div>

          <InlineInput
            label={t('nameAria')}
            localSave={localSave('name')}
            value={char.name}
            onChange={(value, confirmation) => confirmation ? onUpdateField('name', value, confirmation) : onUpdateField('name', value)}
            className="text-2xl font-bold font-serif text-text-primary"
          />
          <InlineInput
            label={t('summaryAria')}
            localSave={localSave('shortDescription')}
            value={char.shortDescription ?? ''}
            onChange={(value, confirmation) => confirmation ? onUpdateField('shortDescription', value, confirmation) : onUpdateField('shortDescription', value)}
            className={`text-sm mt-1 italic ${char.shortDescription ? 'text-text-secondary' : 'text-text-muted'}`}
            prefix={char.shortDescription ? '“' : undefined}
            suffix={char.shortDescription ? '”' : undefined}
            placeholder={t('summaryClick')}
          />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <CharacterLifecycleAction
            character={char}
            project={project}
            worldGroupId={char.isCrossWorld ? activeWorldGroupId : (char.homeWorldGroupId ?? null)}
            onDone={onReload}
          />
          <CharacterSupplementAction
            character={char}
            project={project}
            worldGroupId={char.isCrossWorld ? activeWorldGroupId : (char.homeWorldGroupId ?? null)}
            onDone={onReload}
          />
          <button
            onClick={() => { void flushPendingEditsV1().then(() => { setExpanded(value => !value); setActionError(null) }).catch(cause => setActionError({ cause })) }}
            className="p-1.5 text-text-muted hover:text-text-primary rounded transition-colors"
            aria-label={t(expanded ? 'collapseDetails' : 'expandDetails')}
          >
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 text-text-muted hover:text-error rounded transition-colors"
            aria-label={t('deleteCharacter')}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {actionError && <MasterFailure className="text-sm text-error" cause={actionError.cause} message={characterUiFailureText(lang, actionError.cause, 'errorUnsaved')} />}
      {patchError && <MasterFailure className="text-sm text-error" cause={patchError.cause} message={characterUiFailureText(lang, patchError.cause, 'errorAffiliationSave')}><p>{t('selectionRetained')}</p>
        <button type="button" className="ml-2 underline" onClick={() => { void flushPatch().catch(() => undefined) }}>{t('retryAffiliationSave')}</button>
      </MasterFailure>}
      <fieldset disabled={patchSaving}>
      <CharacterAxesPicker
        roleWeight={displayChar.roleWeight}
        moralAxis={displayChar.moralAxis}
        orderAxis={displayChar.orderAxis}
        onChange={axes => {
          if (!axes.roleWeight || !axes.moralAxis || !axes.orderAxis) return
          saveSelection(axes as Pick<Character, 'roleWeight' | 'moralAxis' | 'orderAxis'>)
        }}
        compact
      />

      </fieldset>

      <CharacterStatusPanel scope={{ projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }}
        characterId={char.id} characterName={typeof char.name === 'string' ? char.name : ''} />

      <fieldset disabled={patchSaving}>
      <CharacterWorldAffiliations
        character={displayChar}
        projectId={project.id!}
        worldGroups={worldGroups}
        onChange={saveSelection}
      />
      </fieldset>

      {expanded && (
        <div className="space-y-4">
          <CharacterDimensionFields
            character={char}
            onChange={onPatch}
            exclude={['shortDescription']}
          />
          <div className="flex gap-2">
            <span className="w-20 flex-shrink-0 pt-1.5 text-xs text-text-muted">{t('relationships')}</span>
            <div className="flex-1 min-w-0">
              <CharacterDraftField markdownRead character={char} field="relationships" dimension={{ label: t('relationships'), rows: 3 }}
                value={char.relationships}
                onCommit={(value, expected, confirmation) => confirmation ? onPatch({ relationships: value }, { relationships: expected as string }, confirmation)
                  : onPatch({ relationships: value }, { relationships: expected as string })}
                placeholder={t('relationshipsClick')}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
