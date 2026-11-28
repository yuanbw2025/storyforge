import { getLang, useTranslation } from '../../i18n'
import { worldEngineTranslator, displayWorldEngine, type WorldEngineFailure } from '../../i18n/world-engine'
import { workStatusLabel } from '../../i18n/work-info'
import WorldEngineIssueMessage from './WorldEngineIssueMessage'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useCallback, useEffect, useState } from 'react'
import { BookOpenText, Check, Plus, Trash2, X } from 'lucide-react'
import type { Work } from '../../lib/types/world-ownership'
import { createWorldWork, listWorldWorks, switchActiveWork } from '../../lib/workspace/works'
import { deleteWork } from '../../lib/workspace/lifecycle'
import { useDialog } from '../shared/Dialog'
import WorkKindBadge from '../work/WorkKindBadge'

interface Props {
  projectId: number
  activeWorkId?: number | null
  onChanged: () => Promise<void> | void
}

export default function WorldWorkManager({ projectId, activeWorkId, onChanged }: Props) {
  const dialog = useDialog()
  const { lang } = useTranslation(), t = worldEngineTranslator(lang)
  const [works, setWorks] = useState<Work[]>([])
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<WorldEngineFailure | null>(null)

  const reload = useCallback(async () => {
    setWorks(await listWorldWorks(projectId))
  }, [projectId])

  useEffect(() => { void reload().catch(cause => setError({ cause, fallback: 'loadFailed' })) }, [reload])

  const choose = async (workId: number) => {
    if (workId === activeWorkId || busy) return
    setBusy(true); setError(null)
    try {
      await flushPendingEditsV1()
      await switchActiveWork(projectId, workId)
      await onChanged()
      await reload()
    } catch (cause) {
      setError({ cause, fallback: 'switchFailed' })
    } finally { setBusy(false) }
  }

  const create = async () => {
    if (!title.trim() || busy) return
    setBusy(true); setError(null)
    try {
      await flushPendingEditsV1()
      const work = await createWorldWork(projectId, { title })
      await switchActiveWork(projectId, work.id!)
      setTitle(''); setCreating(false)
      await onChanged()
      await reload()
    } catch (cause) {
      setError({ cause, fallback: 'createFailed' })
    } finally { setBusy(false) }
  }

  const remove = async (work: Work) => {
    if (!work.id || works.length <= 1 || busy) return
    const confirmed = await dialog.confirm({
      title: () => displayWorldEngine(getLang(), 'deleteWorkQuestion', { title: work.title }),
      message: () => displayWorldEngine(getLang(), 'deleteWorkHelp'),
      confirmText: () => displayWorldEngine(getLang(), 'delete'),
      tone: 'danger',
    })
    if (!confirmed) return
    setBusy(true); setError(null)
    try {
      await flushPendingEditsV1()
      await deleteWork(work.id)
      await onChanged()
      await reload()
    } catch (cause) {
      setError({ cause, fallback: 'deleteFailed' })
    } finally { setBusy(false) }
  }

  return (
    <section className="sf-world-work-manager" aria-label={t('worldWorks')}>
      <div className="sf-world-work-heading">
        <div><span className="sf-card-kicker"><BookOpenText className="h-4 w-4" /> {t('worldWorks')}</span><h3>{t('worksHeading')}</h3></div>
        <button className="sf-icon-button" onClick={() => setCreating(value => !value)} title={creating ? t('cancelNewWork') : t('newWork')} aria-label={creating ? t('cancelNewWork') : t('newWork')}>
          {creating ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        </button>
      </div>
      {creating && <div className="sf-world-work-create"><input value={title} onChange={event => setTitle(event.target.value)} placeholder={t('workTitle')} aria-label={t('workTitle')} autoFocus onKeyDown={event => { if (event.key === 'Enter') void create() }} /><button className="sf-icon-button" onClick={() => void create()} disabled={!title.trim() || busy} title={t('createAndSwitch')} aria-label={t('createAndSwitch')}><Check className="h-4 w-4" /></button></div>}
      <div className="sf-world-work-list">
        {works.map(work => <div key={work.id} className={`sf-world-work-row ${work.id === activeWorkId ? 'active' : ''}`}><button onClick={() => void choose(work.id!)} disabled={busy}><span><strong>{work.title}</strong><small><WorkKindBadge work={work} /> · {work.status === 'drafting' ? t('workDrafting') : workStatusLabel(lang, work.status)}</small></span>{work.id === activeWorkId && <Check className="h-4 w-4" />}</button><button className="sf-icon-button" onClick={() => void remove(work)} disabled={busy || works.length <= 1} title={t('deleteWork')} aria-label={t('deleteWorkLabel', { title: work.title })}><Trash2 className="h-3.5 w-3.5" /></button></div>)}
      </div>
      {error && <div className="sf-world-work-error" role="alert"><WorldEngineIssueMessage failure={error}/></div>}
    </section>
  )
}
