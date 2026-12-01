import type { AtlasQuality } from '../../lib/world-map/atlas/source-plan'

export default function AtlasQualitySummary({ quality, plane, compact = false }: { quality?: AtlasQuality; plane?: string; compact?: boolean }) {
  if (!quality) return compact ? null : <p className="text-xs text-text-muted">当前地图尚无地理关系核对记录。</p>
  const changes = quality.changes.filter(c => !plane || c.plane === plane)
  const issues = quality.issues.filter(i => !plane || !i.plane || i.plane === plane)
  return <details className={compact ? 'relative' : 'text-sm'}><summary title={compact ? `${quality.sourcePlaces}处有据地点 · ${changes.length}项制图处理` : undefined}>
    {compact ? `地理核对${issues.length ? ' · ' + issues.length : ''}` : `地理核对：${quality.sourcePlaces}处有据地点 · ${changes.length}项制图处理 · ${issues.length}项待核对`}
  </summary>
    <div className={compact ? 'sf-atlas-popover w-[480px] text-xs leading-5' : 'max-h-72 overflow-auto py-2'}>
      <p>引文保留来源；坐标、轮廓和无名地形仍为制图推测，需作者核对。</p>
      {issues.map((issue,i) => <p key={'issue'+i} className={issue.severity === 'error' ? 'text-red-500' : 'text-amber-600'}>{issue.plane} · {issue.name}：{issue.message}</p>)}
      {changes.map((change,i) => <p key={'change'+i} className="mt-2">{change.plane} · {change.name}：{change.action}<br/><q>{change.quote}</q></p>)}
    </div>
  </details>
}
