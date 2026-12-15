import { Fragment } from 'react'
import type { CommunityPublicSnapshotV1 } from '../../lib/community-works/public-snapshot'
import { useTranslation } from '../../i18n'
import { communityDimensionLabel, communityWorkGenreLabel, displayCommunitySharing, type CommunitySharingKey } from '../../i18n/community-sharing'
import { formatNumber } from '../../i18n/format'
import type { MessageParams } from '../../i18n/types'
import { CommunityMessage, CommunityOriginalDiagnostic } from './CommunitySharingNotice'

export default function CommunitySnapshotPreview({ snapshot }: { snapshot: CommunityPublicSnapshotV1 }) {
  const { lang } = useTranslation()
  const text = (key: CommunitySharingKey, params?: MessageParams) => displayCommunitySharing(lang, key, params)
  if (snapshot.kind === 'novel') return <div className="space-y-2">
    <h4 className="font-semibold break-words" data-i18n-origin="snapshot-original">{snapshot.title}</h4><p className="text-xs break-words" data-i18n-origin="snapshot-original">{snapshot.description}</p>
    {snapshot.genres.length > 0 && <p className="text-xs break-words">{text('publicGenres')}{snapshot.genres.map((genre, index) => {
      const display = communityWorkGenreLabel(lang, genre)
      return <Fragment key={index}>{index > 0 && text('genreSeparator')}<span data-i18n-origin={display.original ? 'snapshot-original' : undefined}>{display.label}</span></Fragment>
    })}</p>}
    <p className="text-xs">{text('chapterPreviewHelp', { count: snapshot.chapters.length })}</p>
    {snapshot.chapters.map((chapter, index) => <details key={index} className="border border-border rounded p-2">
      <summary className="break-words"><CommunityMessage locale={lang} messageKey="chapterTitle" params={{ number: index + 1, title: chapter.title }} original={['title']} /></summary><pre className="whitespace-pre-wrap break-words text-xs mt-3" data-i18n-origin="snapshot-original">{chapter.content}</pre>
    </details>)}
  </div>
  return <div className="space-y-2">
    <h4 className="font-semibold break-words"><CommunityMessage locale={lang} messageKey="analysisPreviewTitle" params={{ title: snapshot.book.title }} original={['title']} /></h4>
    <p className="text-xs break-words">{text('bookAuthor')}{snapshot.book.author ? <span data-i18n-origin="snapshot-original">{snapshot.book.author}</span> : text('notFilled')} · {text('bookGenre')}{snapshot.book.genre ? <span data-i18n-origin="snapshot-original">{snapshot.book.genre}</span> : text('notFilled')} · {text('analysisVersion', { version: snapshot.analysis.version })} · {text(snapshot.analysis.depth === 'deep' ? 'depthDeep' : snapshot.analysis.depth === 'quick' ? 'depthQuick' : 'depthUnknown')}</p>
    {!['quick', 'deep'].includes(snapshot.analysis.depth) && <CommunityOriginalDiagnostic locale={lang} text={String(snapshot.analysis.depth)} />}
    {snapshot.dimensions.map((dimension, index) => <details key={dimension.key} className="border border-border rounded p-2">
      <summary className="break-words">{formatNumber(lang, index + 1)}. {communityDimensionLabel(lang, dimension.key)} · {dimension.selected ? text('entryCount', { count: dimension.entries.length }) : text('notSelected')}</summary>
      {dimension.entries.map((entry, position) => <div key={position} className="mt-2"><h5 className="break-words" data-i18n-origin="snapshot-original">{entry.label}</h5>
        <pre className="whitespace-pre-wrap break-words text-xs" data-i18n-origin="snapshot-original">{entry.text}</pre></div>)}
    </details>)}
    {snapshot.authorCommentary && <details><summary>{text('authorCommentary')}</summary><pre className="whitespace-pre-wrap break-words text-xs" data-i18n-origin="snapshot-original">{snapshot.authorCommentary}</pre></details>}
  </div>
}
