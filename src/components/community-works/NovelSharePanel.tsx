import { useEffect, useState } from 'react'
import type { Chapter, OutlineNode } from '../../lib/types/outline'
import type { WorkspaceScope } from '../../lib/types/world-ownership'
import { readOwnedRows } from '../../lib/workspace/scope'
import { loadSelectedNovelPreview } from '../../lib/community-works/local-preview'
import CommunityShareFlow from './CommunityShareFlow'
import { useTranslation } from '../../i18n'
import { displayCommunitySharing, type CommunitySharingKey } from '../../i18n/community-sharing'
import type { MessageParams } from '../../i18n/types'
import { CommunityMessage, CommunitySharingNotice } from './CommunitySharingNotice'

export default function NovelSharePanel({ scope, onClose }: { scope: WorkspaceScope; onClose: () => void }) {
  const { lang, t: core } = useTranslation()
  const text = (key: CommunitySharingKey, params?: MessageParams) => displayCommunitySharing(lang, key, params)
  const { projectId, worldId, workId } = scope
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [selected, setSelected] = useState<number[]>([])
  const [includeDescription, setIncludeDescription] = useState(false)
  const [includeGenres, setIncludeGenres] = useState(false)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [failure, setFailure] = useState<{ cause: unknown } | null>(null)
  useEffect(() => {
    let active = true
    const currentScope = { projectId, worldId, workId }
    setState('loading'); setFailure(null); setSelected([]); setIncludeDescription(false); setIncludeGenres(false)
    void Promise.all([
      readOwnedRows<Chapter>(currentScope, 'chapters', { owner: 'work' }),
      readOwnedRows<OutlineNode>(currentScope, 'outlineNodes', { owner: 'work' }),
    ]).then(([rows, nodes]) => {
      if (!active) return
      const owned = new Set(nodes.flatMap(node => node.id == null ? [] : [node.id]))
      setChapters(rows.filter(row => row.id != null && owned.has(row.outlineNodeId) && row.content.trim())
        .sort((a, b) => a.order - b.order || (a.id ?? 0) - (b.id ?? 0)))
      setState('ready')
    }).catch(cause => { if (active) { setFailure({ cause }); setState('error') } })
    return () => { active = false }
  }, [projectId, worldId, workId])
  const ids = chapters.flatMap(chapter => chapter.id == null ? [] : [chapter.id])
  const chosen = ids.filter(id => selected.includes(id))
  return <section aria-label={text('novelSection')} className="space-y-4 bg-bg-surface border border-border rounded-xl p-4 mt-4">
    <div className="flex justify-between items-center gap-2"><h3 className="font-semibold">{text('novelHeading')}</h3>
      <button type="button" onClick={onClose} aria-label={text('closeNovel')}>{core('common.close')}</button></div>
    <p className="text-xs text-text-muted">{text('novelIntro')}</p>
    {state === 'loading' && <p role="status">{text('chaptersLoading')}</p>}
    {state === 'error' && <CommunitySharingNotice locale={lang} notice={{ cause: failure?.cause, fallback: 'chaptersFailed' }} />}
    {state === 'ready' && <><div className="flex flex-wrap gap-3 text-xs">
      <button type="button" onClick={() => setSelected(ids)}>{text('selectAllChapters', { count: ids.length })}</button>
      <button type="button" onClick={() => setSelected([])}>{text('clearSelections')}</button></div>
      <div className="flex flex-wrap gap-4 text-xs">
        <label className="flex gap-2"><input type="checkbox" checked={includeDescription}
          onChange={event => setIncludeDescription(event.target.checked)} />{text('includeDescription')}</label>
        <label className="flex gap-2"><input type="checkbox" checked={includeGenres}
          onChange={event => setIncludeGenres(event.target.checked)} />{text('includeGenres')}</label>
      </div>
      <div className="max-h-64 overflow-y-auto space-y-1" role="group" aria-label={text('chapterSelection')}>
        {chapters.map((chapter, index) => <label key={chapter.id} className="flex gap-2 items-start text-xs p-2 border border-border rounded">
          <input type="checkbox" className="shrink-0" checked={selected.includes(chapter.id!)} onChange={event => setSelected(current =>
            event.target.checked ? [...current, chapter.id!] : current.filter(id => id !== chapter.id))} />
          <span className="min-w-0 break-words"><CommunityMessage locale={lang} messageKey="chapterCaption" params={{ number: index + 1, title: chapter.title, count: chapter.content.length }} original={['title']} /></span></label>)}
        {chapters.length === 0 && <p>{text('noChapters')}</p>}
      </div>
      {chosen.length > 0 && <CommunityShareFlow selectionRevision={`${chosen.join(',')}:${includeDescription}:${includeGenres}`}
        buildSnapshot={() => loadSelectedNovelPreview({ scope, selectedChapterIds: chosen,
          includeDescription, includeGenres, publicRightsConfirmed: true })} />}
    </>}
  </section>
}
