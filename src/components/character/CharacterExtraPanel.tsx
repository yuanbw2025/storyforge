import { useTranslation } from '../../i18n'
import { characterUiTranslator, characterUiFailureText, characterUiFieldLabel } from '../../i18n/character-ui'
import type { AuthorSaveFailure } from '../../i18n/author-save'
import MasterFailure from '../agent/MasterFailure'
import type { LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import { Fragment, useEffect, useState } from 'react'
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
import { filledDimensions, type CharacterDimensionKey } from '../../lib/character/character-dimensions'

interface Props {
  project: Project
}

// 表格列已显示的维度，展开区不重复
const TABLE_DIMS: CharacterDimensionKey[] = ['location', 'storyRole', 'ending']

/** 路人紧凑表格；表格未显示的维度均可展开查看和编辑。 */
export default function CharacterExtraPanel({ project }: Props) {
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

  const list = filterCharactersByRoleWeight(characters, 'extra')

  const handleAdd = () => addCharacter({
    projectId: project.id!,
    name: t('newExtra'),
    roleWeight: 'extra',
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
    <div inert={loading || Boolean(loadError)} className="max-w-6xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-text-primary mb-1">{t('extraTitle')}</h2>
          <p className="text-sm text-text-muted">{t('extraHelp')}</p>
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
          {t('emptyExtras')}
        </div>
      ) : (
        <div className="overflow-x-auto bg-bg-surface border border-border rounded-xl">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-text-secondary">
                <th className="w-8"></th>
                <th className="text-left px-3 py-2 font-medium">{t('name')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('appearanceTime')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('location')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('storyRoleShort')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('endingShort')}</th>
                <th className="w-20"></th>
              </tr>
            </thead>
            <tbody>
              {list.map(c => {
                const isOpen = expanded.has(c.id!)
                const filled = filledDimensions(c).filter(k => !TABLE_DIMS.includes(k)).length
                return (
                  <Fragment key={c.id}>
                    <tr className="border-b border-border/50 last:border-b-0 hover:bg-bg-hover transition-colors">
                      <td className="pl-2">
                        <button
                          onClick={() => { void guarded(() => toggle(c.id!)) }}
                          className="p-0.5 text-text-muted hover:text-accent"
                          title={t(isOpen ? 'collapseSettings' : 'expandSettings')}
                        >
                          {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                      </td>
                      <td className="px-3 py-1.5">
                        <CharacterDraftField input
                          value={c.name}
                          character={c} field="name"
                          onCommit={(value, expected, confirmation) => update(c.id!, { name: value }, { name: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'name'), rows: 2 }}
                          className="w-full px-2 py-1 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <CharacterDraftField input
                          value={c.firstAppearance}
                          character={c} field="firstAppearance"
                          onCommit={(value, expected, confirmation) => update(c.id!, { firstAppearance: value }, { firstAppearance: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'firstAppearance'), rows: 2 }}
                          placeholder={t('appearanceExample')}
                          className="w-full px-2 py-1 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <CharacterDraftField input
                          value={c.location}
                          character={c} field="location"
                          onCommit={(value, expected, confirmation) => update(c.id!, { location: value }, { location: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'location'), rows: 2 }}
                          placeholder={t('locationExample')}
                          className="w-full px-2 py-1 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <CharacterDraftField input
                          value={c.storyRole}
                          character={c} field="storyRole"
                          onCommit={(value, expected, confirmation) => update(c.id!, { storyRole: value }, { storyRole: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'storyRole'), rows: 2 }}
                          placeholder={t('roleExample')}
                          className="w-full px-2 py-1 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                        />
                      </td>
                      <td className="px-3 py-1.5">
                        <CharacterDraftField input
                          value={c.ending}
                          character={c} field="ending"
                          onCommit={(value, expected, confirmation) => update(c.id!, { ending: value }, { ending: expected } as Partial<Character>, confirmation)}
                  dimension={{ label: characterUiFieldLabel(lang, 'ending'), rows: 2 }}
                          placeholder={t('endingExample')}
                          className="w-full px-2 py-1 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                        />
                      </td>
                      <td className="px-2">
                        <div className="flex items-center gap-0.5">
                          {filled > 0 && !isOpen && (
                            <span className="text-[10px] text-text-muted whitespace-nowrap" title={t('filledSettingsHelp')}>{t('fieldCount', { count: filled })}</span>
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
                            className="p-1 text-text-muted hover:text-error"
                            title={t('delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-border/50 bg-bg-base/40">
                        <td></td>
                        <td colSpan={6} className="px-3 py-3">
                          <CharacterDimensionFields
                            character={c}
                            onChange={(patch, expected, confirmation) => update(c.id!, patch, expected, confirmation)}
                            exclude={TABLE_DIMS}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
    </>
  )
}
