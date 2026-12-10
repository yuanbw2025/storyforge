import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useTranslation } from '../../i18n'
import { useRef, useEffect, useCallback, useMemo, type ComponentRef } from 'react'
import ForceGraph2D from 'react-force-graph-2d'

type ForceGraphHandle = ComponentRef<typeof ForceGraph2D>
import { moralAxisColor } from '../../lib/character/character-axes'
import type { Character, CharacterRelation } from '../../lib/types'

// 关系类型对应颜色
const RELATION_COLORS: Record<string, string> = {
  family:     '#f59e0b',
  lover:      '#ec4899',
  friend:     '#22c55e',
  rival:      '#f97316',
  enemy:      '#ef4444',
  master:     '#a78bfa',
  student:    '#60a5fa',
  ally:       '#14b8a6',
  subordinate:'#94a3b8',
  other:      '#6b7280',
}

const RELATION_LABELS: Record<string, string> = {
  get family() { return getSfNativeCaptionCopy().text("/source_23546077a2aadda0ac53bafe") }, get lover() { return getSfNativeCaptionCopy().text("/source_cfefb9391ec43e0c203cbeec") }, get friend() { return getSfNativeCaptionCopy().text("/source_677aad1a0ee44cd64f798872") }, get rival() { return getSfNativeCaptionCopy().text("/source_4ea064c4d27d36518a1b211e") },
  get enemy() { return getSfNativeCaptionCopy().text("/source_40a2cbbccefbaab34741d4d2") }, get master() { return getSfNativeCaptionCopy().text("/source_bce5ddf9e29357a025d3d816") }, get student() { return getSfNativeCaptionCopy().text("/source_f19de766368fa9dcc205d64c") }, get ally() { return getSfNativeCaptionCopy().text("/source_97d1c3a3f41beff5946c6b42") },
  get subordinate() { return getSfNativeCaptionCopy().text("/source_d9be61cbb5ba60c9b91f0853") }, get other() { return getSfNativeCaptionCopy().text("/source_2092027f2285e7b62e6a6d31") },
}

interface GraphNode { id: string; name: string; role: string; color: string }
interface GraphLink { source: string; target: string; type: string; bidirectional: boolean; label: string; color: string }

// react-force-graph-2d 在运行时会把 GraphNode / GraphLink 附加上 x/y 坐标属性
type PositionedNode = GraphNode & { x: number; y: number }
type PositionedLink = GraphLink & {
  source: PositionedNode
  target: PositionedNode
}

interface Props {
  characters: Character[]
  relations: CharacterRelation[]
  width?: number
  height?: number
}

export default function RelationGraph({ characters, relations, width = 700, height = 480 }: Props) {
  useTranslation()
  const graphRef = useRef<ForceGraphHandle | undefined>(undefined)

  const graphData = useMemo(() => {
    const nodes: GraphNode[] = characters.map(c => ({
      id: String(c.id),
      name: c.name,
      role: `${c.roleWeight}/${c.orderAxis}/${c.moralAxis}`,
      color: moralAxisColor(c.moralAxis),
    }))

    const links: GraphLink[] = relations.map(r => ({
      source: String(r.fromCharacterId),
      target: String(r.toCharacterId),
      type: r.relationType,
      bidirectional: r.isBidirectional,
      get label() { return r.label ?? RELATION_LABELS[r.relationType] ?? r.relationType },
      color: RELATION_COLORS[r.relationType] ?? '#6b7280',
    }))

    return { nodes, links }
  }, [characters, relations])

  // 初始化时居中
  useEffect(() => {
    if (graphRef.current) {
      setTimeout(() => graphRef.current?.zoomToFit(400, 40), 300)
    }
  }, [graphData.nodes.length])

  const drawNode = useCallback((rawNode: unknown, ctx: CanvasRenderingContext2D, globalScale: number) => {
    const node = rawNode as PositionedNode
    const label = node.name
    const fontSize = Math.max(10, 14 / globalScale)
    const r = Math.max(6, 18 / globalScale)

    // 圆形节点
    ctx.beginPath()
    ctx.arc(node.x, node.y, r, 0, 2 * Math.PI)
    ctx.fillStyle = node.color as string
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'
    ctx.lineWidth = 1 / globalScale
    ctx.stroke()

    // 标签
    ctx.font = `${fontSize}px PingFang SC, Microsoft YaHei, sans-serif`
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, node.x, node.y + r + fontSize * 0.8)
  }, [])

  // A fresh canvas callback redraws native captions without rebuilding graph data.
  const drawLink = (rawLink: unknown, ctx: CanvasRenderingContext2D, globalScale: number) => {
    const link = rawLink as PositionedLink
    const start = link.source
    const end = link.target
    if (!start || !end || !start.x || !end.x) return

    ctx.beginPath()
    ctx.moveTo(start.x, start.y)
    ctx.lineTo(end.x, end.y)
    ctx.strokeStyle = (link.color as string) + 'aa'
    ctx.lineWidth = Math.max(0.5, 1.5 / globalScale)
    ctx.stroke()

    // 链接标签
    const midX = (start.x + end.x) / 2
    const midY = (start.y + end.y) / 2
    const fontSize = Math.max(8, 10 / globalScale)
    ctx.font = `${fontSize}px PingFang SC, sans-serif`
    ctx.fillStyle = link.color + 'cc'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(link.label, midX, midY)
  }

  if (characters.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-text-muted">
        <p className="text-sm"><SfProjectMessage id="/source_baa4de27a29a3c105e65c434" /></p>
      </div>
    )
  }

  if (relations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-text-muted">
        <p className="text-sm"><SfProjectMessage id="/source_63a072ee2affacfcdfd72453" /></p>
      </div>
    )
  }

  return (
    <div className="rounded-lg overflow-hidden border border-border bg-bg-base">
      <ForceGraph2D
        ref={graphRef}
        graphData={graphData}
        width={width}
        height={height}
        backgroundColor="#0a0a0f"
        nodeCanvasObject={drawNode}
        nodeCanvasObjectMode={() => 'replace'}
        linkCanvasObject={drawLink}
        linkCanvasObjectMode={() => 'replace'}
        linkDirectionalArrowLength={(link: object) => ((link as GraphLink).bidirectional ? 0 : Math.max(3, 6))}
        linkDirectionalArrowRelPos={0.85}
        cooldownTicks={100}
        onEngineStop={() => graphRef.current?.zoomToFit(400, 40)}
        enableNodeDrag
        enableZoomInteraction
      />

      {/* 图例 */}
      <div className="p-3 border-t border-border flex flex-wrap gap-x-4 gap-y-1">
        {Object.entries(RELATION_COLORS).map(([key, color]) => (
          <div key={key} className="flex items-center gap-1 text-xs text-text-muted">
            <span className="w-3 h-0.5 inline-block rounded" style={{ backgroundColor: color }} />
            {RELATION_LABELS[key]}
          </div>
        ))}
      </div>
    </div>
  )
}
