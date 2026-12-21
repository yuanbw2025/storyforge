import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useMemo, useRef } from 'react'
import { useLocationTreeSize } from '../../hooks/useLocationTreeSize'
import { stratify, tree, type HierarchyPointNode } from 'd3-hierarchy'
import type { Location } from '../../lib/types'

type NodeDatum = Location & { id: string; parentId: string | null }
type PointNode = HierarchyPointNode<NodeDatum>

const TYPE_EMOJI: Record<string, string> = {
  continent: '🌍', country: '🏯', city: '🏙️', sect: '⚔️',
  secret: '✨', ruin: '🏚️', battlefield: '🔥', nature: '🌿',
  building: '🏛️', other: '📍',
}

const NODE_COLORS: Record<string, string> = {
  continent: '#f59e0b', country: '#6366f1', city: '#22c55e',
  sect: '#ec4899', secret: '#a78bfa', ruin: '#94a3b8',
  battlefield: '#ef4444', nature: '#14b8a6', building: '#60a5fa', other: '#94a3b8',
}

interface Props {
  locations: Location[]
}

export default function LocationTreeMap({ locations }: Props) {
 const sfDisplayCopy=useSfDisplayCopy()


  const svgRef = useRef<SVGSVGElement>(null)
  const { containerRef, svgSize } = useLocationTreeSize()

  const treeLayout = useMemo(() => {
    if (locations.length === 0) return null

    // 添加虚拟根节点
    const allNodes: NodeDatum[] = [
      { id: '__root__', name: sfDisplayCopy.text('/source_924a5634fba4c68fd3077293'), type: 'continent', description: '', significance: '', parentId: null, order: 0 },
      ...locations.map(l => ({
        ...l,
        parentId: l.parentId || '__root__',
      })),
    ]

    try {
      const root = stratify<NodeDatum>()
        .id(d => d.id)
        .parentId(d => d.parentId)(allNodes)

      const { width, height } = svgSize
      const margin = { top: 40, right: 20, bottom: 40, left: 20 }
      const innerW = width - margin.left - margin.right
      const innerH = height - margin.top - margin.bottom

      const layout = tree<NodeDatum>().size([innerW, innerH])
      const laidOut = layout(root)
      return { root: laidOut, margin }
    } catch {
      return null
    }
  }, [locations, svgSize, sfDisplayCopy])

  if (locations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 text-text-muted text-sm">
        <SfProjectMessage id="/source_b9e9fa0abaf7ab803071f1c3" /></div>
    )
  }

  if (!treeLayout) {
    return (
      <div className="flex flex-col items-center justify-center h-40 text-text-muted text-sm">
        <SfProjectMessage id="/source_38d90279304abfbf05ecf20d" /></div>
    )
  }

  const { root, margin } = treeLayout
  const { width, height } = svgSize

  return (
    <div ref={containerRef} className="rounded-lg overflow-hidden border border-border bg-bg-base">
      <svg ref={svgRef} width={width} height={height}>
        <g transform={`translate(${margin.left},${margin.top})`}>
          {/* 连接线 */}
          {root.links().map((link, i) => {
            const source = link.source as PointNode
            const target = link.target as PointNode
            return (
              <line
                key={i}
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
                stroke="rgba(255,255,255,0.1)"
                strokeWidth={1.5}
              />
            )
          })}

          {/* 节点 */}
          {root.descendants().map((node, i) => {
            const d = node.data
            if (d.id === '__root__') return null
            const cx = node.x
            const cy = node.y
            const color = NODE_COLORS[d.type] ?? '#94a3b8'

            return (
              <g key={i} transform={`translate(${cx},${cy})`}>
                <circle r={16} fill={color} fillOpacity={0.2} stroke={color} strokeWidth={1.5} />
                <text y={1} textAnchor="middle" dominantBaseline="middle"
                  fontSize={14} fill={color}>
                  {TYPE_EMOJI[d.type] ?? '📍'}
                </text>
                <text y={28} textAnchor="middle" fontSize={11}
                  fill="rgba(255,255,255,0.75)" fontFamily="PingFang SC, Microsoft YaHei, sans-serif">
                  {d.name}
                </text>
              </g>
            )
          })}
        </g>
      </svg>

      {/* 图例 */}
      <div className="p-3 border-t border-border flex flex-wrap gap-x-4 gap-y-1">
        {Object.entries(TYPE_EMOJI).map(([key, emoji]) => (
          <div key={key} className="flex items-center gap-1 text-xs text-text-muted">
            <span>{emoji}</span>
            <span style={{ color: NODE_COLORS[key] }}>
              {{ continent:sfDisplayCopy.text("/source_3010a09a9c634b7733edb4e4"), country:sfDisplayCopy.text("/source_0cc659a9f57c24934d08e517"), city:sfDisplayCopy.text("/source_ed84a1665f79b6ca43e821a4"), sect:sfDisplayCopy.text("/source_76c1261afecb0cc8dd2c938b"),
                 secret:sfDisplayCopy.text("/source_61cc0e09dfda1a19d382dab0"), ruin:sfDisplayCopy.text("/source_2b12c4022b2dc316bdfa025d"), battlefield:sfDisplayCopy.text("/source_0d99042570b3f3ac41fe685d"), nature:sfDisplayCopy.text("/source_4f12408398369b19b2617b36"),
                 building:sfDisplayCopy.text("/source_1b2299f1f97fa6200160a53b"), other:sfDisplayCopy.text('/source_a49c2b845353beef18d2328c') }[key]}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
