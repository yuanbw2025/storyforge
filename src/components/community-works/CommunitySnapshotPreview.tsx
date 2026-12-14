import type { CommunityPublicSnapshotV1 } from '../../lib/community-works/public-snapshot'

export default function CommunitySnapshotPreview({ snapshot }: { snapshot: CommunityPublicSnapshotV1 }) {
  if (snapshot.kind === 'novel') return <div className="space-y-2">
    <h4 className="font-semibold">{snapshot.title}</h4><p className="text-xs">{snapshot.description}</p>
    {snapshot.genres.length > 0 && <p className="text-xs">公开流派：{snapshot.genres.join('、')}</p>}
    <p className="text-xs">共 {snapshot.chapters.length} 章；展开可逐字检查实际公开正文。</p>
    {snapshot.chapters.map((chapter, index) => <details key={index} className="border border-border rounded p-2">
      <summary>{index + 1}. {chapter.title}</summary><pre className="whitespace-pre-wrap break-words text-xs mt-3">{chapter.content}</pre>
    </details>)}
  </div>
  return <div className="space-y-2">
    <h4 className="font-semibold">《{snapshot.book.title}》拆书分析</h4>
    <p className="text-xs">作者：{snapshot.book.author || '未填写'} · 流派：{snapshot.book.genre || '未填写'} · 分析 v{snapshot.analysis.version} · {snapshot.analysis.depth === 'deep' ? '深层' : '浅层'}</p>
    {snapshot.dimensions.map((dimension, index) => <details key={dimension.key} className="border border-border rounded p-2">
      <summary>{index + 1}. {dimension.key} · {dimension.selected ? `${dimension.entries.length} 条` : '未选'}</summary>
      {dimension.entries.map((entry, position) => <div key={position} className="mt-2"><h5>{entry.label}</h5>
        <pre className="whitespace-pre-wrap break-words text-xs">{entry.text}</pre></div>)}
    </details>)}
    {snapshot.authorCommentary && <details><summary>作者点评</summary><pre className="whitespace-pre-wrap break-words text-xs">{snapshot.authorCommentary}</pre></details>}
  </div>
}
