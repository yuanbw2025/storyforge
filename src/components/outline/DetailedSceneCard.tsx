import { formatNumber } from '../../i18n/format'
import { useTranslation } from '../../i18n'
import { detailUiTranslator } from '../../i18n/detail-ui-source'
import { detailUiFailureText, detailScenePacesPresentation, detailSceneTaskPresentation, type DetailUiFailure } from '../../i18n/detail-ui'
import MasterFailure from '../agent/MasterFailure'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { DetailedScene, ScenePace } from '../../lib/types'
import { DETAILED_SCENE_TASK_FIELDS } from '../../lib/types/detailed-outline'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import AcknowledgedTextField from '../shared/AcknowledgedTextField'
import type { LocalSaveAckV1, LocalSaveContractV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'

interface Props {
  scene: DetailedScene
  index: number
  localSave?: (field: string, entryId?: string) => LocalSaveContractV1 | undefined
  onUpdate: (patch: Partial<DetailedScene>, expected?: Partial<DetailedScene>, confirmation?: LocalSaveIntentV1) => void | Promise<void | LocalSaveAckV1>
  onDelete: () => void | Promise<void>
}
export default function DetailedSceneCard({ scene, index, onUpdate, onDelete, localSave }: Props) {
  const { lang } = useTranslation(), u = detailUiTranslator(lang)
  const [deleting, setDeleting] = useState(false)
  const [deleteFailure, setDeleteFailure] = useState<DetailUiFailure | null>(null)
  const text = (key: 'title' | 'summary' | 'location' | 'conflict' | 'notes' | typeof DETAILED_SCENE_TASK_FIELDS[number]['key'], label: string, placeholder: string, input = false, rows = 2) => (
    <AcknowledgedTextField localSave={localSave?.(`scenes.${key}`, scene.sceneId)} markdownRead={!input} label={u('sceneField', { index: index + 1, label })} value={scene[key]} placeholder={placeholder} input={input} rows={rows}
      onCommit={(value, expected, confirmation) => confirmation ? onUpdate({ [key]: value }, { [key]: expected }, confirmation) : onUpdate({ [key]: value }, { [key]: expected })} />
  )
  const remove = async () => {
    if (deleting) return
    setDeleting(true); setDeleteFailure(null)
    try { await flushPendingEditsV1(); await onDelete() }
    catch (cause) { setDeleteFailure({ cause, fallback: 'errorDelete' }) }
    finally { setDeleting(false) }
  }
  return (
    <fieldset disabled={deleting} className="bg-bg-surface border border-border rounded-xl p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-text-muted text-xs">#{formatNumber(lang, index + 1)}</span>
        {text('title', u('fieldTitle'), u('titlePlaceholder'), true)}
        <AcknowledgedTextField label={u('scenePace')} value={scene.pace} choices={detailScenePacesPresentation(lang)}
          onCommit={(value, expected) => onUpdate({ pace: value as ScenePace }, { pace: expected as ScenePace })} />
        <AcknowledgedTextField label={u('sceneField', { index: index + 1, label: u('estimatedLength') })} value={scene.estimatedWords ? String(scene.estimatedWords) : ''} input inputType="number" placeholder={u('lengthPlaceholder')}
          onCommit={(value, expected) => onUpdate({ estimatedWords: value === '' ? 0 : Number(value) }, { estimatedWords: expected === '' ? 0 : Number(expected) })} />
        <button type="button" onClick={() => { void remove() }} className="p-1 text-text-muted hover:text-error" aria-label={u('deleteScene', { index: index + 1 })}>
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {text('summary', u('fieldSummary'), u('summaryPlaceholder'))}
      <div className="grid grid-cols-2 gap-2">
        {text('location', u('fieldLocation'), u('locationPlaceholder'), true)}
        {text('conflict', u('fieldConflict'), u('conflictPlaceholder'), true)}
      </div>
      <details>
        <summary className="cursor-pointer text-xs text-text-secondary">{u('taskTitle')}</summary>
        <p className="my-2 text-xs text-text-muted">{u('taskHelp')}</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {detailSceneTaskPresentation(lang).map(({ key, label }) => <label key={key} className="text-xs text-text-secondary">{label}{text(key, label, `${label}…`)}</label>)}
        </div>
      </details>
      {text('notes', u('fieldNotes'), u('notesPlaceholder'), false, 3)}
      {deleting && <p role="status" className="text-xs text-text-muted">{u('deletingScene')}</p>}
      {deleteFailure && <MasterFailure className="text-xs text-error" cause={deleteFailure.cause} message={detailUiFailureText(lang, deleteFailure.cause, deleteFailure.fallback)} />}
    </fieldset>
  )
}
