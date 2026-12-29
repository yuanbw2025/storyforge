import { useEffect, useRef, useState } from 'react'
import { liveQuery } from 'dexie'
import { useTranslation } from '../../i18n'
import type { Work } from '../../lib/types'
import { readCanonicalWorkManuscriptWordCount } from '../../lib/workspace/works'

// Count visible Android cards from the saved manuscript, without writing Work
// metadata or loading every novel when the shelf opens.
export function AndroidSavedCount({ work }: { work: Work }) {
  const { lang } = useTranslation()
  const [count, setCount] = useState<number | null>(null)
  const ref = useRef<HTMLSpanElement>(null)
  const { projectId, worldId, id } = work
  useEffect(() => {
    if (!id || !ref.current) return
    setCount(null)
    const subscribe = () => liveQuery(() =>
      readCanonicalWorkManuscriptWordCount({ projectId, worldId, workId: id })
    ).subscribe({ next: setCount, error: () => setCount(null) })
    if (typeof IntersectionObserver === 'undefined') {
      const subscription = subscribe()
      return () => subscription.unsubscribe()
    }
    let sub: ReturnType<typeof subscribe> | undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) sub ??= subscribe()
      else { sub?.unsubscribe(); sub = undefined }
    }, { rootMargin: '160px' })
    observer.observe(ref.current)
    return () => { observer.disconnect(); sub?.unsubscribe() }
  }, [projectId, worldId, id])
  return <span ref={ref}>{count?.toLocaleString(lang) ?? '—'}</span>
}
