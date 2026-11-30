import { useTranslation } from '../../i18n'
import { characterUiTranslator, characterUiFailureText, characterUiFieldLabel } from '../../i18n/character-ui'
import type { AuthorSaveFailure } from '../../i18n/author-save'
import MasterFailure from '../agent/MasterFailure'
import type { LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import { useState, useEffect } from 'react'
import { Plus, Trash2, User } from 'lucide-react'
import { useCharacterStore } from '../../stores/character'
import type { Project, Character } from '../../lib/types'
import { filterCharactersByRoleWeight } from '../../lib/character/character-axes'
import CharacterDimensionFields, { CharacterDraftField } from './CharacterDimensionFields'
import CharacterReadStatus from './CharacterReadStatus'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import CharacterSupplementAction from './CharacterSupplementAction'
import CharacterLifecycleAction from './CharacterLifecycleAction'
import { useWorldGroupStore } from '../../stores/world-group'

interface Props {
  project: Project
}

/** v3 §2.1 — 次要角色（小卡片网格视图） */
export default function CharacterMinorPanel({ project }: Props) {
  const { characters, loading, loadError, loadedScope, loadAll, addCharacter, updateCharacter, deleteCharacter } = useCharacterStore()
  const { lang } = useTranslation(), t = characterUiTranslator(lang)
  const [actionError, setActionError] = useState<AuthorSaveFailure | null>(null)
  const guarded = async (action: () => void | Promise<unknown>) => {
    try { await flushPendingEditsV1(); await action(); setActionError(null) }
    catch (cause) { setActionError({ cause }) }
  }
  const activeGroupId = useWorldGroupStore(state => state.activeGroupId)
  const [editing, setEditing] = useState<number | null>(null)

  useEffect(() => { void loadAll(project.id!) }, [project.id, project.activeWorldId, project.activeWorkId, loadAll])

  const list = filterCharactersByRoleWeight(characters, 'secondary')

  const handleAdd = async () => {
    const id = await addCharacter({
      projectId: project.id!,
      name: t('newSecondary'),
      roleWeight: 'secondary',
      moralAxis: 'neutral',
      orderAxis: 'neutral',
      shortDescription: '',
      appearance: '', personality: '', background: '',
      motivation: '', abilities: '', relationships: '', arc: '',
    })
    setEditing(id)
  }

  const update = (id: number, patch: Partial<Character>, expected?: Partial<Character>, confirmation?: LocalSaveIntentV1) => confirmation && loadedScope
    ? updateCharacter(id, patch, { scope: loadedScope, expected, confirmation }) : updateCharacter(id, patch, { scope: loadedScope ?? undefined, expected })

  return (
    <>
    <CharacterReadStatus projectId={project.id!} />
    {actionError && <MasterFailure className="px-6 text-sm text-error" cause={actionError.cause} message={characterUiFailureText(lang, actionError.cause)} />}
    <div inert={loading || Boolean(loadError)} className="max-w-5xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-text-primary mb-1">{t('secondaryTitle')}</h2>
          <p className="text-sm text-text-muted">{t('secondaryHelp')}</p>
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
          {t('emptySecondary')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {list.map(c => (
            <div
              key={c.id}
              className="bg-bg-surface border border-border rounded-xl p-3 hover:border-accent/50 transition-colors"
            >
              <div className="flex items-start gap-2 mb-2">
                <div className="w-8 h-8 rounded-full bg-bg-elevated flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4 text-text-secondary" />
                </div>
                <CharacterDraftField input
                  value={c.name}
                  character={c} field="name"
                  onCommit={(value, expected, confirmation) => update(c.id!, { name: value }, { name: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'name'), rows: 2 }}
                  className="flex-1 px-2 py-1 bg-bg-base border border-border rounded text-sm font-medium text-text-primary focus:outline-none focus:border-accent"
                />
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
                  className="p-1 text-text-muted hover:text-error"
                  title={t('delete')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <CharacterDraftField
                markdownRead
                value={c.shortDescription}
                character={c} field="shortDescription"
                onCommit={(value, expected, confirmation) => update(c.id!, { shortDescription: value }, { shortDescription: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'shortDescription'), rows: 2 }}
                placeholder={t('summaryPlaceholder')}
                className="w-full px-2 py-1 bg-bg-base border border-border rounded text-xs text-text-primary resize-none focus:outline-none focus:border-accent"
              />
              {(editing === c.id) ? (
                <div className="mt-2 space-y-1.5">
                  <CharacterDimensionFields character={c} onChange={(patch, expected, confirmation) => update(c.id!, patch, expected, confirmation)} exclude={['shortDescription']} />
                  <button
                    onClick={() => { void guarded(() => setEditing(null)) }}
                    className="text-xs text-accent hover:underline"
                  >
                    {t('collapse')}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setEditing(c.id!)}
                  className="mt-2 text-xs text-text-secondary hover:text-accent"
                >
                  {t('expandSettingsArrow')}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
    </>
  )
}
