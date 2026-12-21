import { useTranslation } from '../../i18n'
import { useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
/**
 * 地点树状图可视化（D3 + SVG）
 */
import { useMemo } from 'react'
import { useLocationTreeSize } from '../../hooks/useLocationTreeSize'
import { stratify, tree } from 'd3-hierarchy'
import type { LocationTreeNode } from '../../stores/location'
import { LocationTagsParseError, readLocationRecordTagsV1, TAG_EMOJI, type LocationTag } from '../../lib/types/location'

interface FlatNode {
  id: number
  parentId: number | null
  name: string
  tags: LocationTag[]
  tagIssue?: string
}

/** 根据第一个标签选颜色 */
function getNodeColor(tags: LocationTag[]): string {
  if (tags.length === 0) return '#94a3b8'
  const tag = tags[0]
  // 自然地形色系
  const terrainColors: Record<string, string> = {
    '大陆': '#f59e0b', '高原': '#a78bfa', '山脉': '#8b5cf6', '山峰': '#8b5cf6',
    '海洋': '#3b82f6', '湖泊': '#06b6d4', '河流': '#06b6d4', '森林': '#22c55e',
    '沙漠': '#f97316', '冰原': '#93c5fd', '草原': '#4ade80', '火山': '#ef4444',
    '岛屿': '#14b8a6', '洞穴': '#6b7280', '浮空岛': '#c084fc', '虚空': '#6366f1',
  }
  // 人文场所色系
  const placeColors: Record<string, string> = {
    '城市': '#f59e0b', '都城': '#eab308', '村庄': '#84cc16', '城镇': '#a3e635',
    '宗门': '#ec4899', '要塞': '#ef4444', '战场': '#dc2626', '神殿': '#c084fc',
    '秘境': '#a78bfa', '集市': '#f97316', '港口': '#06b6d4', '遗迹': '#94a3b8',
  }
  return terrainColors[tag] || placeColors[tag] || '#94a3b8'
}

function getNodeEmoji(tags: LocationTag[]): string {
  if (tags.length === 0) return '📍'
  return TAG_EMOJI[tags[0]] || '📍'
}

interface Props {
  tree: LocationTreeNode[]
  onSelect?: (id: number) => void
}

export default function LocationTreeView({ tree: treeData, onSelect }: Props) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const { containerRef, svgSize } = useLocationTreeSize()

  // 扁平化树
  const flatNodes = useMemo(() => {
    const result: FlatNode[] = []
    const pending = treeData.map(node => ({ node, parentId: null as number | null })).reverse()
    const seen = new Set<number>()
    while (pending.length) {
      const { node, parentId } = pending.pop()!
      if (seen.has(node.id!)) continue
      seen.add(node.id!)
      let tags: LocationTag[] = []
      let tagIssue: string | undefined
      try { tags = readLocationRecordTagsV1(node) }
      catch (error) {
        if (!(error instanceof LocationTagsParseError)) throw error
        tagIssue = error.formatNative(lang)
      }
      // The forest cuts only display edges. Preserve the stored parent field
      // for explicit repair; chart edges follow the actual acyclic traversal.
      result.push({ id: node.id!, parentId, name: node.name, tags, ...(tagIssue ? { tagIssue } : {}) })
      for (let i = node.children.length - 1; i >= 0; i--) {
        pending.push({ node: node.children[i], parentId: node.id! })
      }
    }
    return result
  }, [treeData, lang])

  const treeLayout = useMemo(() => {
    if (flatNodes.length === 0) return null

    const allNodes: FlatNode[] = [
      { id: -1, parentId: null, name: sfProjectCopy.text('/source_924a5634fba4c68fd3077293'), tags: [] },
      ...flatNodes.map(n => ({
        ...n,
        parentId: n.parentId ?? -1,
      })),
    ]

    try {
      const root = stratify<FlatNode>()
        .id(d => String(d.id))
        .parentId(d => d.parentId != null ? String(d.parentId) : null)(allNodes)

      const { width, height } = svgSize
      const margin = { top: 40, right: 20, bottom: 40, left: 20 }
      const innerW = width - margin.left - margin.right
      const innerH = height - margin.top - margin.bottom

      const layout = tree<FlatNode>().size([innerW, innerH])
      return { root: layout(root), margin }
    } catch {
      return null
    }
  }, [flatNodes, svgSize, sfProjectCopy])

  if (flatNodes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 text-text-muted text-sm">
        <SfProjectMessage id="/source_8efc410561b8b8f503bd6cbe" /></div>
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
      <svg width={width} height={height}>
        <g transform={`translate(${margin.left},${margin.top})`}>
          {/* 连接线 */}
          {root.links().map((link, i) => {
            const s = link.source
            const t = link.target
            return (
              <line
                key={i}
                x1={s.x} y1={s.y}
                x2={t.x} y2={t.y}
                stroke="rgba(255,255,255,0.1)"
                strokeWidth={1.5}
              />
            )
          })}

          {/* 节点 */}
          {root.descendants().map((node, i) => {
            const d = node.data
            if (d.id === -1) return null
            const color = getNodeColor(d.tags)
            const emoji = getNodeEmoji(d.tags)

            return (
              <g
                key={i}
                transform={`translate(${node.x},${node.y})`}
                style={{ cursor: onSelect ? 'pointer' : 'default' }}
                onClick={() => onSelect?.(d.id)}
              >
                <title>{d.name}{d.tagIssue ? sfProjectCopy.text("/source_f182985bd5f365bb5e2dec7e", {p0: (`${(d.tagIssue)}`)}) : ''}</title>
                <circle r={16} fill={color} fillOpacity={0.2} stroke={color} strokeWidth={1.5} />
                <text y={1} textAnchor="middle" dominantBaseline="middle" fontSize={14} fill={color}>
                  {d.tagIssue ? '⚠' : emoji}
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
    </div>
  )
}
