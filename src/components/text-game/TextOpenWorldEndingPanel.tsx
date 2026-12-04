import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { BookOpen, CheckCircle2, Clock3, Save, Sparkles } from 'lucide-react'
import { useId } from 'react'
import type { TextOpenWorldPlayerEndingProjectionV1 } from '../../lib/open-world/player-ending'

export interface TextOpenWorldEndingPanelProps {
  projection: TextOpenWorldPlayerEndingProjectionV1
}

export default function TextOpenWorldEndingPanel({ projection }: TextOpenWorldEndingPanelProps) {
  const sfProjectCopy = useSfProjectCopy()

  const headingId = useId()
  const summaryId = useId()

  if (projection.phase === 'in-progress') {
    return <article
      aria-labelledby={headingId}
      className="rounded border border-border bg-bg-surface p-5"
      data-ending-phase="in-progress"
      data-testid="text-open-world-ending-panel"
    >
      <div className="flex items-start gap-3">
        <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-text-muted"><SfProjectMessage id="/source_f7fe2628256d58f3f72a2329" /></p>
          <h2 id={headingId} className="mt-1 text-lg font-semibold"><SfProjectMessage id="/source_8b74e864b46a8359ca254860" /></h2>
          <p className="mt-2 text-sm leading-6 text-text-muted"><SfProjectMessage id="/source_e9642c90b8314b498e6a35ba" /></p>
        </div>
      </div>
    </article>
  }

  const isCompleted = projection.phase === 'completed'
  return <article
    aria-describedby={summaryId}
    aria-labelledby={headingId}
    className="overflow-hidden rounded border border-accent/30 bg-bg-surface shadow-sm"
    data-ending-phase={projection.phase}
    data-testid="text-open-world-ending-panel"
  >
    <header className="border-b border-border bg-gradient-to-br from-accent/15 via-bg-surface to-bg-surface px-5 py-6 sm:px-7">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-1 h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
            {isCompleted ? <SfProjectMessage2 id="/source_388c0c276ff91a785ed7c91d" /> : <SfProjectMessage2 id="/source_bb6bef6918a0e130a330e07b" />}
          </p>
          <h2 id={headingId} className="mt-1 text-2xl font-semibold text-text-primary">
            {projection.ending.title}
          </h2>
          <p id={summaryId} className="mt-3 max-w-3xl text-sm leading-7 text-text-muted">
            {projection.ending.summary}
          </p>
        </div>
      </div>
      <p
        className="mt-5 flex items-center gap-2 rounded border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
        role="status"
        aria-live={isCompleted ? undefined : 'polite'}
      >
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        {isCompleted ? <SfProjectMessage2 id="/source_09ddb7920c9e3d12eb1ed7c3" /> : <SfProjectMessage2 id="/source_0d5520141a1894d0eba705f2" />}
      </p>
    </header>

    <div className="grid gap-5 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.8fr)]">
      <section aria-labelledby={`${headingId}-statistics`}>
        <h3 id={`${headingId}-statistics`} className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_6a25e15987c0cbcad499cfed" params={{p0: (<BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></h3>
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded bg-bg-base px-3 py-3">
            <dt className="text-[11px] text-text-muted"><SfProjectMessage id="/source_337717173807004592120874" /></dt>
            <dd className="mt-1 text-lg font-semibold">{projection.statistics.level}</dd>
          </div>
          <div className="rounded bg-bg-base px-3 py-3">
            <dt className="text-[11px] text-text-muted"><SfProjectMessage id="/source_56be09301c39591338998a4d" /></dt>
            <dd className="mt-1 text-lg font-semibold">{projection.statistics.completedQuestCount}</dd>
          </div>
          <div className="rounded bg-bg-base px-3 py-3">
            <dt className="text-[11px] text-text-muted"><SfProjectMessage id="/source_09ff5115bc0f989faff8939b" /></dt>
            <dd className="mt-1 text-lg font-semibold">{projection.statistics.earnedAchievementCount}</dd>
          </div>
          <div className="rounded bg-bg-base px-3 py-3">
            <dt className="text-[11px] text-text-muted"><SfProjectMessage id="/source_0b4a4274c354d8b61cb1fea4" /></dt>
            <dd className="mt-1 text-sm font-semibold">{projection.statistics.worldTimeLabel}</dd>
          </div>
        </dl>
      </section>

      <aside aria-label={sfProjectCopy.text("/source_05d32cfc7252b3282aaecf68")} className="rounded border border-border bg-bg-base/70 p-4 text-xs leading-6 text-text-muted">
        <div className="flex items-start gap-2">
          <Save className="mt-1 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <p className="font-semibold text-text-primary"><SfProjectMessage id="/source_76119a91ce773c89ee31336b" /></p>
            <p className="mt-1"><SfProjectMessage id="/source_3c21fa6238a24df31404fbfc" /></p>
            <p className="mt-2"><SfProjectMessage id="/source_bf0bdcad36e5627c734e0e68" /></p>
          </div>
        </div>
      </aside>
    </div>
  </article>
}
