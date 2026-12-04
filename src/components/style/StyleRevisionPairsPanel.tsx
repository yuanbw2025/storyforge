import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { GitCompareArrows, Trash2 } from 'lucide-react'
import type { StyleRevisionPair } from '../../lib/types/user-style'

interface Props {
  pairs: readonly StyleRevisionPair[]
  onUpdateNote: (pairId: string, note: string) => Promise<void>
  onRemove: (pairId: string) => Promise<void>
}

function excerpt(value: string): string {
  return value.length > 180 ? `${value.slice(0, 180)}…` : value
}

export default function StyleRevisionPairsPanel({ pairs, onUpdateNote, onRemove }: Props) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  if (!pairs.length) {
    return (
      <div className="rounded bg-bg-base p-3 text-xs leading-5 text-text-muted">
        <SfProjectMessage id="/source_dacd0b58776873f28ede0009" /></div>
    )
  }

  return (
    <div className="space-y-2">
      {pairs.map(pair => (
        <article key={pair.id} className="rounded-md border border-border bg-bg-base p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-text-primary">
              <GitCompareArrows className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="truncate">{pair.chapterTitle}</span>
            </span>
            <button
              type="button"
              onClick={() => { void onRemove(pair.id) }}
              className="rounded p-1 text-text-muted hover:bg-error/10 hover:text-error"
              title={sfProjectCopy.text("/source_b9400e46e4573589d95a8bcc")}
              aria-label={sfProjectCopy2.text("/source_a03e7dc65b9f8cae4cb365dd", {p0: (`${(pair.chapterTitle)}`)})}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 grid gap-2 text-[11px] leading-5 md:grid-cols-2">
            <div className="rounded border border-border/70 p-2 text-text-muted">
              <span className="mb-1 block font-medium text-text-secondary"><SfProjectMessage id="/source_629ddd02439d58f2f95dd9ad" /></span>
              {excerpt(pair.beforeText)}
            </div>
            <div className="rounded border border-accent/25 bg-accent/5 p-2 text-text-secondary">
              <span className="mb-1 block font-medium text-accent"><SfProjectMessage id="/source_a52cbb58d842979b46bbb6b5" /></span>
              {excerpt(pair.afterText)}
            </div>
          </div>
          <input
            key={`${pair.id}-${pair.authorNote ?? ''}`}
            defaultValue={pair.authorNote ?? ''}
            onBlur={event => {
              if (event.currentTarget.value.trim() !== (pair.authorNote ?? '')) {
                void onUpdateNote(pair.id, event.currentTarget.value)
              }
            }}
            placeholder={sfProjectCopy.text("/source_2203608dc5158e7ce7a27798")}
            className="mt-2 w-full rounded border border-border bg-bg-surface px-2.5 py-1.5 text-xs text-text-secondary focus:border-accent focus:outline-none"
          />
        </article>
      ))}
    </div>
  )
}
