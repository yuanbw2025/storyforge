import { useTranslation } from '../../i18n'
import { characterUiTranslator, characterUiFailureText, characterUiFieldLabel } from '../../i18n/character-ui'
import type { AuthorSaveFailure } from '../../i18n/author-save'
import MasterFailure from '../agent/MasterFailure'
import type { LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import { useEffect, useState } from 'react'
import { Plus, Trash2, ChevronDown, ChevronRight } from 'lucide-react'
import { useCharacterStore } from '../../stores/character'
import type { Project, Character } from '../../lib/types'
import { filterCharactersByRoleWeight } from '../../lib/character/character-axes'
import CharacterDimensionFields, { CharacterDraftField } from './CharacterDimensionFields'
import CharacterReadStatus from './CharacterReadStatus'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import CharacterSupplementAction from './CharacterSupplementAction'
import CharacterLifecycleAction from './CharacterLifecycleAction'
import { useWorldGroupStore } from '../../stores/world-group'
import { filledDimensions } from '../../lib/character/character-dimensions'

interface Props {
  project: Project
}

/** v3 §2.1 — NPC（紧凑列表视图 + 可展开完整设定） */
export default function CharacterNPCPanel({ project }: Props) {
  const { characters, loading, loadError, loadedScope, loadAll, addCharacter, updateCharacter, deleteCharacter } = useCharacterStore()
  const { lang } = useTranslation(), t = characterUiTranslator(lang)
  const [actionError, setActionError] = useState<AuthorSaveFailure | null>(null)
  const guarded = async (action: () => void | Promise<unknown>) => {
    try { await flushPendingEditsV1(); await action(); setActionError(null) }
    catch (cause) { setActionError({ cause }) }
  }
  const activeGroupId = useWorldGroupStore(state => state.activeGroupId)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())

  useEffect(() => { void loadAll(project.id!) }, [project.id, project.activeWorldId, project.activeWorkId, loadAll])

  const toggle = (id: number) => setExpanded(prev => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const list = filterCharactersByRoleWeight(characters, 'npc')

  const handleAdd = () => addCharacter({
    projectId: project.id!,
    name: t('newNpc'),
    roleWeight: 'npc',
    moralAxis: 'neutral',
    orderAxis: 'neutral',
    shortDescription: '',
    appearance: '', personality: '', background: '',
    motivation: '', abilities: '', relationships: '', arc: '',
  })

  const update = (id: number, patch: Partial<Character>, expected?: Partial<Character>, confirmation?: LocalSaveIntentV1) => confirmation && loadedScope
    ? updateCharacter(id, patch, { scope: loadedScope, expected, confirmation }) : updateCharacter(id, patch, { scope: loadedScope ?? undefined, expected })

  return (
    <>
    <CharacterReadStatus projectId={project.id!} />
    {actionError && <MasterFailure className="px-6 text-sm text-error" cause={actionError.cause} message={characterUiFailureText(lang, actionError.cause)} />}
    <div inert={loading || Boolean(loadError)} className="max-w-5xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-text-primary mb-1">{t('npcTitle')}</h2>
          <p className="text-sm text-text-muted">{t('npcHelp')}</p>
        </div>
        <button
          onClick={() => { void guarded(handleAdd) }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-sm rounded hover:bg-accent-hover"
        >
          <Plus className="w-4 h-4" /> {t('add')}
        </button>
      </div>

      {list.length === 0 ? (
        <div className="text-center py-12 text-text-muted text-sm">
          {t('emptyNpcs')}
        </div>
      ) : (
        <div className="bg-bg-surface border border-border rounded-xl divide-y divide-border">
          {list.map(c => {
            const filled = filledDimensions(c).filter(k => k !== 'shortDescription' && k !== 'location').length
            const isOpen = expanded.has(c.id!)
            return (
            <div key={c.id} className="p-3 hover:bg-bg-hover transition-colors">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => { void guarded(() => toggle(c.id!)) }}
                  className="p-0.5 text-text-muted hover:text-accent flex-shrink-0"
                  title={t(isOpen ? 'collapseSettings' : 'expandSettings')}
                >
                  {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                <CharacterDraftField input
                  value={c.name}
                  character={c} field="name"
                  onCommit={(value, expected, confirmation) => update(c.id!, { name: value }, { name: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'name'), rows: 2 }}
                  placeholder={t('name')}
                  className="w-32 flex-shrink-0 px-2 py-1 bg-bg-base border border-border rounded text-sm font-medium text-text-primary focus:outline-none focus:border-accent"
                />
                <CharacterDraftField input
                  value={c.location}
                  character={c} field="location"
                  onCommit={(value, expected, confirmation) => update(c.id!, { location: value }, { location: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'location'), rows: 2 }}
                  placeholder={t('locationShort')}
                  className="w-28 flex-shrink-0 px-2 py-1 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                />
                <CharacterDraftField input
                  value={c.shortDescription}
                  character={c} field="shortDescription"
                  onCommit={(value, expected, confirmation) => update(c.id!, { shortDescription: value }, { shortDescription: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'shortDescription'), rows: 2 }}
                  placeholder={t('npcSummaryPlaceholder')}
                  className="flex-1 px-2 py-1 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                />
                {filled > 0 && !isOpen && (
                  <span className="flex-shrink-0 text-[11px] text-text-muted whitespace-nowrap" title={t('filledSettingsHelp')}>{t('filledCount', { count: filled })}</span>
                )}
                <CharacterSupplementAction
                  character={c}
                  project={project}
                  worldGroupId={c.isCrossWorld ? activeGroupId : (c.homeWorldGroupId ?? null)}
                  onDone={() => loadAll(project.id!)}
                  compact
                />
                <CharacterLifecycleAction
                  character={c}
                  project={project}
                  worldGroupId={c.isCrossWorld ? activeGroupId : (c.homeWorldGroupId ?? null)}
                  onDone={() => loadAll(project.id!)}
                  compact
                />
                <button
                  onClick={() => { void guarded(() => deleteCharacter(c.id!)) }}
                  className="p-1 text-text-muted hover:text-error flex-shrink-0"
                  title={t('delete')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              {isOpen && (
                <div className="mt-3 pl-7">
                  <CharacterDimensionFields character={c} onChange={(patch, expected, confirmation) => update(c.id!, patch, expected, confirmation)} exclude={['shortDescription', 'location']} />
                </div>
              )}
            </div>
            )
          })}
        </div>
      )}
    </div>
    </>
  )
}
