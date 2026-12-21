import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { useNavigate } from 'react-router'
import type { Project } from '../../lib/types'
import { db } from '../../lib/db/schema'
import { scopeTransactionTables } from '../../lib/workspace/scope'
import { resolveWorkspaceOwnership } from '../../lib/workspace/ownership'
import { readLongformProgressV1 } from '../../lib/agent/longform-progress'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useTranslation } from '../../i18n'
import { masterUITranslator } from '../../i18n/master-ui'
import { formatNumber } from '../../i18n/format'
import { longformNextRequestSpecV1 } from '../../lib/agent/longform-next-request'
import { longformNextRequestTextV1 } from '../../i18n/longform-next-request'
import MasterFailure from '../agent/MasterFailure'

export default function LongformAgentProgress({
  project,
  worldGroupId,
  busy,
  onRequest,
}: {
  project: Project
  worldGroupId: number | null
  busy: boolean
  onRequest: (text: string) => void
}) {
  const navigate = useNavigate()
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  const count = (value: number) => formatNumber(lang, value)
  const [progress, setProgress] = useState<Awaited<ReturnType<typeof readLongformProgressV1>> | null>(null)
  const [error, setError] = useState<{ cause: unknown } | null>(null)
  useEffect(() => {
    setProgress(null); setError(null)
    const sub = liveQuery(async () => {
      // A live query must not share its in-flight ownership read with an adoption
      // writer. The explicit read transaction isolates the active pointers.
      const { scope } = await db.transaction('r', scopeTransactionTables(), transaction =>
        resolveWorkspaceOwnership(project.id!, transaction),
      )
      return readLongformProgressV1(scope, worldGroupId)
    }).subscribe({ next: value => { setProgress(value); setError(null) }, error: cause => setError({ cause }) })
    return () => sub.unsubscribe()
  }, [project.id, worldGroupId])
  const open = async (module: string, chapter?: number) => {
    setError(null)
    try {
      await flushPendingEditsV1()
      navigate(`/workspace/${project.id}?module=${module}${chapter ? `&chapter=${chapter}` : ''}`)
    } catch (cause) {
      setError({ cause })
    }
  }
  if (!progress) return error ? <MasterFailure cause={error.cause} /> : null
  return (
    <details className="lf-agent-progress shrink-0 max-h-48 overflow-auto border-b border-border px-4 py-2">
      <summary className="cursor-pointer font-medium">
        {t('workProgress', { written: count(progress.written), total: count(progress.rows.length), characters: count(progress.words) })}
      </summary>
      <p className="my-2 text-xs text-text-secondary">
        {t('savedStructure', { world: t(progress.worldReady ? 'savedContent' : 'blankContent'), story: t(progress.storyReady ? 'savedContent' : 'blankContent'), characters: count(progress.characterCount), volumes: count(progress.volumes), detailed: count(progress.detailed) })}
      </p>
      <p className="text-xs text-text-muted">
        {t('progressHelp')}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="lf-action"
          disabled={busy}
          onClick={() => onRequest(longformNextRequestTextV1(lang, longformNextRequestSpecV1(progress.rows)))}
        >
          {t('discussNextStep')}
        </button>
        <button type="button" className="lf-action" onClick={() => void open('info')}>
          {t('viewWorkGoals')}
        </button>
        <button type="button" className="lf-action" onClick={() => void open('export')}>
          {t('versionsAndExport')}
        </button>
      </div>
      {progress.rows.length > 0 && (
        <details className="mt-3">
          <summary className="text-xs cursor-pointer">{t('chaptersAndNextSteps')}</summary>
          <ol className="mt-2 max-h-48 overflow-auto text-xs space-y-2">
            {progress.rows.map((row) => (
              <li key={row.outlineNodeId} className="flex justify-between gap-3">
                <span>
                  {row.title} · {row.written ? t('characterCount', { count: count(row.words) }) : row.hasDetails ? t('prosePending') : t('outlineDetailsPending')}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  className="text-accent"
                  onClick={() => void open('chapters-list', row.outlineNodeId)}
                >
                  {t('openProseAftercare')}
                </button>
              </li>
            ))}
          </ol>
        </details>
      )}
      {error && <MasterFailure cause={error.cause} />}
    </details>
  )
}
