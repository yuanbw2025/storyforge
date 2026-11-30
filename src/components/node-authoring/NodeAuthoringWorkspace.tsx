import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import PromptControlEditor from './PromptControlEditor'
import QualityNodeActions from './QualityNodeActions'
import RevisionNodeSelection from './RevisionNodeSelection'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleStop,
  AlignCenterHorizontal,
  AlignCenterVertical,
  Copy,
  Database,
  GitBranch,
  GripVertical,
  History,
  LayoutTemplate,
  LayoutDashboard,
  Loader2,
  Map as MapIcon,
  Pause,
  Play,
  Plus,
  Save,
  Star,
  RotateCcw,
  Users,
  Trash2,
  Workflow,
  X,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { liveQuery } from 'dexie'
import { coordinatePendingEditV1, flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import './node-authoring.css'
import { authoringDomainActionBindingV1 } from '../../lib/node-authoring/domain-action-registry'
import type { Project, NodeFlow, NodeRunRecord } from '../../lib/types'
import {
  AUTHORING_NODE_BY_ID,
  defaultConfigForTemplate,
} from '../../lib/node-authoring/catalog'
import {
  emptyAuthoringGraph,
  type AuthoringNodeGraph,
  type AuthoringNodeInstance,
  type AuthoringNodeTemplate,
  type AuthoringInputEnvelope,
} from '../../lib/node-authoring/contracts'
import { parseAuthoringGraph } from '../../lib/node-authoring/graph-codec'
import { suggestAuthoringConnections } from '../../lib/node-authoring/compatibility'
import { authoringExecutionSubgraph, topologicalAuthoringOrder, validateAuthoringGraph } from '../../lib/node-authoring/graph'
import {
  adoptAuthoringCandidate,
  buildAuthoringExecutionPlan,
  canRefreshAuthoringNodeLocally,
  parseAuthoringExecutionPlan,
  persistAdoptedAuthoringCandidate,
  reviseAuthoringCandidate,
  recoverInterruptedAuthoringRun,
  readAuthoringFieldAdoptionViewsV1,
  runAuthoringGraph,
  type AuthoringFieldAdoptionViewV1,
  type AuthoringCandidateMap,
  type AuthoringRunSnapshotMap,
} from '../../lib/node-authoring/executor'
import CreativeArtifactSummary from '../agent/CreativeArtifactSummary'
import { buildAuthoringOverviewGraph } from '../../lib/node-authoring/overview'
import { buildAuthoringCreationChainGraph } from '../../lib/node-authoring/creation-chain'
import { compareCandidateVariants } from '../../lib/node-authoring/candidate-diff'
import { inspectAuthoringGraphFreshness, type AuthoringFreshnessMap } from '../../lib/node-authoring/freshness'
import {
  alignAuthoringNodes,
  autoLayoutAuthoringGraph,
  authoringGraphBounds,
  compareAuthoringGraphs,
  copyAuthoringSubgraph,
  groupAuthoringNodes,
} from '../../lib/node-authoring/productivity'
import {
  AUTHORING_OFFICIAL_TEMPLATES,
  buildOfficialAuthoringTemplate,
} from '../../lib/node-authoring/templates'
import { useNodeFlowStore } from '../../stores/node-flow'
import { useAIConfigStore } from '../../stores/ai-config'
import { CONTEXT_SOURCES } from '../../lib/registry/context-sources'
import { buildRagLibrary } from '../../lib/retrieval/rag-library'
import type { RagLibraryEntry } from '../../lib/types'
import RagEntrySelector from '../retrieval/RagEntrySelector'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'
import { useActiveWork } from '../../hooks/useActiveWork'
import { useNavigate } from 'react-router'
import { isLongformMarkdownAdmissionV1, resolveNodeAuthoringChapterHandoffV1 } from '../../lib/authoring/longform-markdown-admission'
import { useTranslation } from '../../i18n'
import { authoringCatalogPresentation, authoringTemplatePresentation, authoringPortPresentationLabel, nodeCatalogTranslator } from '../../i18n/node-catalog'

const NODE_WIDTH = 238
const NODE_HEIGHT = 168
const HEADER_HEIGHT = 38
const PORT_HEIGHT = 24

function templateColor(template: AuthoringNodeTemplate): string {
  if (template.class === 'control') return 'border-amber-400/60 bg-amber-50/80'
  if (template.class === 'processor') return 'border-sky-400/60 bg-sky-50/80'
  if (template.class === 'output') return 'border-emerald-400/60 bg-emerald-50/80'
  return 'border-violet-400/60 bg-violet-50/80'
}

function addEdge(graph: AuthoringNodeGraph, sourceNodeId: string, sourcePortId: string, targetNodeId: string, targetPortId: string): AuthoringNodeGraph {
  return {
    ...graph,
    edges: [...graph.edges, {
      id: nanoid(), sourceNodeId, sourcePortId, targetNodeId, targetPortId,
      mapping: { mode: 'full', missingPolicy: 'block', refreshPolicy: 'live' },
    }],
  }
}

function portPosition(node: AuthoringNodeInstance, direction: 'input' | 'output', index: number, zoom: number) {
  return {
    x: node.x + (direction === 'output' ? NODE_WIDTH : 0),
    y: node.y + HEADER_HEIGHT + index * PORT_HEIGHT + 16,
    screenX: (node.x + (direction === 'output' ? NODE_WIDTH : 0)) * zoom,
    screenY: (node.y + HEADER_HEIGHT + index * PORT_HEIGHT + 16) * zoom,
  }
}

function nodeFromTemplate(template: AuthoringNodeTemplate, index: number, title: string): AuthoringNodeInstance {
  const config = defaultConfigForTemplate(template)
  if (template.id === 'source.project-context') {
    config.sourceKeys = ['worldview', 'storyCore']
    config.ragEntryKeys = []
    config.contextBudget = 12_000
  }
  if (template.id === 'input.manual-text') config.text = ''
  return {
    id: nanoid(), templateId: template.id, templateVersion: template.version,
    title, x: 80 + (index % 3) * 330, y: 80 + Math.floor(index / 3) * 240,
    config, inputs: structuredClone(template.inputs), outputs: structuredClone(template.outputs),
  }
}

function runData(run: NodeRunRecord | null) {
  if (!run) return { snapshots: {} as AuthoringRunSnapshotMap, candidates: {} as AuthoringCandidateMap }
  try {
    return {
      snapshots: JSON.parse(run.inputSnapshotsJson || '{}') as AuthoringRunSnapshotMap,
      candidates: JSON.parse(run.nodeResultsJson || '{}') as AuthoringCandidateMap,
    }
  } catch {
    return { snapshots: {}, candidates: {} }
  }
}

function NodeLibrary(props: {
  readOnly?: boolean
  graph?: AuthoringNodeGraph
  onAdd: (template: AuthoringNodeTemplate) => void
  onSelectNode?: (id: string) => void
}) {
  const { lang } = useTranslation(), u = nodeCatalogTranslator(lang)
  const [search, setSearch] = useState('')
  const [showExperimental, setShowExperimental] = useState(false)
  const available = useMemo(() => authoringCatalogPresentation(lang).filter(template => (
    (showExperimental || authoringDomainActionBindingV1(template)?.mode !== 'experimental-draft')
    && `${template.label} ${template.description} ${template.category}`.toLocaleLowerCase(lang).includes(search.trim().toLocaleLowerCase(lang))
  )), [lang, search, showExperimental])
  const categories = useMemo(() => Array.from(new Map(available.map(template => [AUTHORING_NODE_BY_ID.get(template.id)!.category, template.category]))), [available])
  const graph = props.graph ?? emptyAuthoringGraph()
  const favorites = graph.nodes.filter(node => node.favorite)
  const recent = [...graph.nodes]
    .filter(node => !node.favorite && node.lastOpenedAt)
    .sort((left, right) => (right.lastOpenedAt ?? 0) - (left.lastOpenedAt ?? 0))
    .slice(0, 5)
  return (
    <aside className="flex w-60 shrink-0 flex-col overflow-y-auto border-r border-border bg-bg-surface p-3">
      <div className="mb-3 flex items-center gap-2">
        <Workflow className="h-4 w-4 text-accent" />
        <div><p className="text-xs font-semibold text-text-primary">{u('libraryTitle')}</p><p className="text-[10px] text-text-muted">{u('libraryHint')}</p></div>
      </div>
      <label className="mb-2 text-xs text-text-secondary">{u('searchLabel')}<input aria-label={u('searchLabel')} value={search} onChange={event => setSearch(event.target.value)} placeholder={u('searchPlaceholder')} className="mt-1 w-full rounded border border-border bg-bg-base p-2 text-sm" /></label>
      <label className="mb-3 flex items-center gap-2 text-xs text-text-muted"><input type="checkbox" checked={showExperimental} onChange={event => setShowExperimental(event.target.checked)} />{u('showExperimental')}</label>
      {!available.length && <p className="p-2 text-sm text-text-muted">{u('libraryEmpty')}</p>}
      {(favorites.length > 0 || recent.length > 0) && <div className="mb-3 space-y-2 border-b border-border pb-3">
        {favorites.length > 0 && <section><h3 className="mb-1 flex items-center gap-1 px-1 text-[10px] font-semibold text-amber-700"><Star className="h-3 w-3" />{u('favorites')}</h3>{favorites.map(node => <button key={node.id} type="button" onClick={() => props.onSelectNode?.(node.id)} className="block w-full truncate rounded px-2 py-1 text-left text-[10px] text-text-secondary hover:bg-bg-hover">{node.title}</button>)}</section>}
        {recent.length > 0 && <section><h3 className="mb-1 flex items-center gap-1 px-1 text-[10px] font-semibold text-text-muted"><History className="h-3 w-3" />{u('recent')}</h3>{recent.map(node => <button key={node.id} type="button" onClick={() => props.onSelectNode?.(node.id)} className="block w-full truncate rounded px-2 py-1 text-left text-[10px] text-text-secondary hover:bg-bg-hover">{node.title}</button>)}</section>}
      </div>}
      <div className="space-y-3">
        {categories.map(([category, categoryLabel]) => (
          <section key={category}>
            <h3 className="mb-1 px-1 text-[10px] font-semibold tracking-wide text-text-muted">{categoryLabel}</h3>
            <div className="space-y-1">
              {available.filter(template => AUTHORING_NODE_BY_ID.get(template.id)!.category === category).map(template => (
                <button key={template.id} type="button" disabled={props.readOnly} draggable={!props.readOnly} onDragStart={event => { event.dataTransfer.setData('application/storyforge-node', template.id); event.dataTransfer.effectAllowed = 'copy' }} onClick={() => props.onAdd(AUTHORING_NODE_BY_ID.get(template.id)!)} className="group flex w-full items-start gap-2 rounded border border-transparent px-2 py-1.5 text-left hover:border-accent/40 hover:bg-bg-hover">
                  <GripVertical className="mt-0.5 h-3 w-3 shrink-0 text-text-muted group-hover:text-accent" />
                  <span className="min-w-0"><span className="block truncate text-[11px] font-medium text-text-primary">{template.label}{authoringDomainActionBindingV1(template)?.mode === 'experimental-draft' ? ` · ${u('experimental')}` : ''}</span><span className="mt-0.5 block text-[9px] leading-3 text-text-muted">{template.description}</span></span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </aside>
  )
}

function AuthoringCanvas(props: {
  readOnly?: boolean
  graph: AuthoringNodeGraph
  selectedNodeId: string | null
  selectedNodeIds: ReadonlySet<string>
  candidates: AuthoringCandidateMap
  freshness: AuthoringFreshnessMap
  onSelectNode: (id: string) => void
  onSelectionChange: (ids: string[]) => void
  onToggleFavorite: (id: string) => void
  onChange: (graph: AuthoringNodeGraph) => void
  onBeginConnection: (nodeId: string, portId: string, direction: 'input' | 'output') => void
  onCanvasConnection: (x: number, y: number, menuX: number, menuY: number) => void
  onCancelConnection: () => void
  onAddTemplate: (template: AuthoringNodeTemplate, position: { x: number; y: number }) => void
  onRemoveNode: (id: string) => void
}) {
  const { lang } = useTranslation()
  const dragRef = useRef<{ nodeId: string; startX: number; startY: number; nodeX: number; nodeY: number } | null>(null)
  const selectionRef = useRef<{ x: number; y: number } | null>(null)
  const selectionMovedRef = useRef(false)
  const canvasRef = useRef<HTMLDivElement>(null)
  const [selectionBox, setSelectionBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null)
  const portDrag = useRef<{ nodeId: string; portId: string; direction: 'input' | 'output'; startX: number; startY: number; moved: boolean } | null>(null)
  const [wire, setWire] = useState<{ from: { x: number; y: number }; to: { x: number; y: number } } | null>(null)
  const portDown = (event: React.PointerEvent<HTMLButtonElement>, nodeId: string, portId: string, direction: 'input' | 'output') => {
    if (props.readOnly || event.button !== 0) return
    event.stopPropagation()
    portDrag.current = { nodeId, portId, direction, startX: event.clientX, startY: event.clientY, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
    props.onBeginConnection(nodeId, portId, direction)
  }
  const blankCanvas = (target: EventTarget) => target instanceof Element && !target.closest('[data-authoring-node-template], button, input')
  const zoom = props.graph.viewport.zoom
  const height = 120 + Math.max(0, ...props.graph.nodes.map(node => node.y + HEADER_HEIGHT + Math.max(node.inputs.length, node.outputs.length) * PORT_HEIGHT))
  const width = Math.max(1900, 180 + Math.max(0, ...props.graph.nodes.map(node => node.x + NODE_WIDTH)))
  const bounds = authoringGraphBounds(props.graph)

  const canvasPoint = (event: { clientX: number; clientY: number }) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return {
      x: (event.clientX - rect.left + (canvasRef.current?.scrollLeft ?? 0) - props.graph.viewport.x) / zoom,
      y: (event.clientY - rect.top + (canvasRef.current?.scrollTop ?? 0) - props.graph.viewport.y) / zoom,
    }
  }

  const moveNode = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    props.onChange({ ...props.graph, nodes: props.graph.nodes.map(node => node.id === drag.nodeId ? {
      ...node,
      x: Math.max(20, drag.nodeX + (event.clientX - drag.startX) / zoom),
      y: Math.max(20, drag.nodeY + (event.clientY - drag.startY) / zoom),
    } : node) })
  }

  return (
    <div
      ref={canvasRef}
      data-authoring-canvas
      onDragOver={event => { if (event.dataTransfer.types.includes('application/storyforge-node')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' } }}
      onDrop={event => { const template = AUTHORING_NODE_BY_ID.get(event.dataTransfer.getData('application/storyforge-node')); if (!template) return; event.preventDefault(); props.onAddTemplate(template, canvasPoint(event)) }}
      onKeyDown={event => { if (event.key === 'Escape') { portDrag.current = null; setWire(null); props.onCancelConnection() } }}
      className="relative min-w-0 flex-1 overflow-auto bg-[#f7f7f5]"
      onPointerDown={event => {
        if (event.button !== 0 || !blankCanvas(event.target)) return
        const point = canvasPoint(event)
        selectionRef.current = point
        selectionMovedRef.current = false
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        const drag = portDrag.current
        if (drag) {
          drag.moved ||= Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 5
          const node = props.graph.nodes.find(item => item.id === drag.nodeId)
          const index = (drag.direction === 'input' ? node?.inputs : node?.outputs)?.findIndex(port => port.id === drag.portId) ?? -1
          if (node && index >= 0) setWire({ from: portPosition(node, drag.direction, index, 1), to: canvasPoint(event) })
          return
        }
        moveNode(event)
        if (!selectionRef.current) return
        const point = canvasPoint(event)
        const start = selectionRef.current
        const box = { x: Math.min(start.x, point.x), y: Math.min(start.y, point.y), width: Math.abs(point.x - start.x), height: Math.abs(point.y - start.y) }
        if (box.width > 4 || box.height > 4) selectionMovedRef.current = true
        setSelectionBox(box)
      }}
      onPointerUp={event => {
        const drag = portDrag.current
        if (drag) {
          portDrag.current = null
          setWire(null)
          if (drag.moved) {
            const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-authoring-port]')
            if (target && target.dataset.direction !== drag.direction && target.dataset.nodeId !== drag.nodeId) {
              props.onBeginConnection(target.dataset.nodeId!, target.dataset.authoringPort!, target.dataset.direction as 'input' | 'output')
            } else {
              const rect = canvasRef.current!.getBoundingClientRect()
              if (event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom && !target) {
                const point = canvasPoint(event)
                props.onCanvasConnection(point.x, point.y, event.clientX - rect.left, event.clientY - rect.top)
              } else props.onCancelConnection()
            }
          }
          return
        }
        if (selectionRef.current) {
          const point = canvasPoint(event)
          const start = selectionRef.current
          const box = { x: Math.min(start.x, point.x), y: Math.min(start.y, point.y), width: Math.abs(point.x - start.x), height: Math.abs(point.y - start.y) }
          if (selectionMovedRef.current) {
            props.onSelectionChange(props.graph.nodes.filter(node => (
              node.x < box.x + box.width && node.x + NODE_WIDTH > box.x
              && node.y < box.y + box.height && node.y + NODE_HEIGHT > box.y
            )).map(node => node.id))
          } else {
            props.onSelectionChange([])
          }
          selectionRef.current = null
          setSelectionBox(null)
        }
        dragRef.current = null
      }}
      onPointerCancel={() => { portDrag.current = null; dragRef.current = null; selectionRef.current = null; setWire(null); setSelectionBox(null); props.onCancelConnection() }}
      onPointerLeave={event => { if (!event.buttons) { dragRef.current = null; selectionRef.current = null; setSelectionBox(null) } }}
      onContextMenu={event => { if (!blankCanvas(event.target)) return; event.preventDefault(); props.onCancelConnection(); const rect = canvasRef.current!.getBoundingClientRect(); const point = canvasPoint(event); props.onCanvasConnection(point.x, point.y, event.clientX - rect.left, event.clientY - rect.top) }}
      onDoubleClick={event => { if (!blankCanvas(event.target)) return; const rect = canvasRef.current!.getBoundingClientRect(); const point = canvasPoint(event); props.onCanvasConnection(point.x, point.y, event.clientX - rect.left, event.clientY - rect.top) }}
      onClick={event => {
        if (!blankCanvas(event.target) || selectionMovedRef.current || portDrag.current) return
        const rect = canvasRef.current?.getBoundingClientRect()
        if (!rect) return
        const point = canvasPoint(event)
        props.onCanvasConnection(point.x, point.y, event.clientX - rect.left, event.clientY - rect.top)
      }}
    >
      <div className="relative" style={{ width, height, transform: `translate(${props.graph.viewport.x}px, ${props.graph.viewport.y}px) scale(${zoom})`, transformOrigin: 'top left' }}>
        {(props.graph.groups ?? []).map(group => {
          const members = props.graph.nodes.filter(node => node.groupId === group.id)
          if (!members.length) return null
          const left = Math.min(...members.map(node => node.x)) - 16
          const top = Math.min(...members.map(node => node.y)) - 28
          const right = Math.max(...members.map(node => node.x + NODE_WIDTH)) + 16
          const bottom = Math.max(...members.map(node => node.y + NODE_HEIGHT)) + 16
          return <div key={group.id} className="pointer-events-none absolute rounded-lg border border-dashed border-accent/30 bg-accent/5" style={{ left, top, width: right - left, height: bottom - top }}><span className="absolute -top-5 left-1 text-[10px] font-semibold text-accent">{group.title}</span></div>
        })}
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          {wire && <path data-authoring-wire-preview d={`M ${wire.from.x} ${wire.from.y} C ${wire.from.x + 60} ${wire.from.y}, ${wire.to.x - 60} ${wire.to.y}, ${wire.to.x} ${wire.to.y}`} fill="none" stroke="var(--accent)" strokeWidth="2" strokeDasharray="5 3" />}
          {props.graph.edges.map(edge => {
            const source = props.graph.nodes.find(node => node.id === edge.sourceNodeId)
            const target = props.graph.nodes.find(node => node.id === edge.targetNodeId)
            if (!source || !target) return null
            const sourceIndex = source.outputs.findIndex(port => port.id === edge.sourcePortId)
            const targetIndex = target.inputs.findIndex(port => port.id === edge.targetPortId)
            if (sourceIndex < 0 || targetIndex < 0) return null
            const from = portPosition(source, 'output', sourceIndex, 1)
            const to = portPosition(target, 'input', targetIndex, 1)
            const bend = Math.max(60, Math.abs(to.x - from.x) * 0.45)
            return <path key={edge.id} d={`M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`} fill="none" stroke="var(--accent)" strokeWidth="2" strokeOpacity=".7" />
          })}
        </svg>
        {props.graph.nodes.map(node => {
          const sourceTemplate = AUTHORING_NODE_BY_ID.get(node.templateId)
          const template = sourceTemplate ? authoringTemplatePresentation(lang, sourceTemplate.id) : undefined
          if (!template) return null
          const result = props.candidates[node.id]
          const freshness = props.freshness[node.id]
          const freshnessLabel = freshness?.status === 'stale'
            ? freshness.reasons.includes('source-missing') ? '来源缺失' : '需要重跑'
            : freshness?.status === 'fresh' ? '输入未变化' : undefined
          return (
            <div key={node.id} data-authoring-node-template={node.templateId} role="button" tabIndex={0} aria-label={`节点 ${node.title}`} className={`absolute rounded-md border shadow-sm ${templateColor(template)} ${props.selectedNodeIds.has(node.id) ? 'ring-2 ring-accent ring-offset-1' : ''}`} style={{ left: node.x, top: node.y, width: NODE_WIDTH }} onClick={event => { event.stopPropagation(); props.onSelectNode(node.id) }} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); props.onSelectNode(node.id) } }}>
              <div
                data-authoring-node-header className="flex h-[38px] cursor-grab items-center gap-2 rounded-t-md border-b border-black/10 px-2 active:cursor-grabbing"
                onPointerDown={event => { event.stopPropagation(); dragRef.current = { nodeId: node.id, startX: event.clientX, startY: event.clientY, nodeX: node.x, nodeY: node.y }; event.currentTarget.setPointerCapture(event.pointerId) }}
              >
                <GripVertical className="h-3.5 w-3.5 text-text-muted" /><span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-text-primary">{node.title}</span><button type="button" disabled={props.readOnly} title={node.favorite ? '取消收藏节点' : '收藏节点'} aria-label={node.favorite ? '取消收藏节点' : '收藏节点'} onClick={event => { event.stopPropagation(); props.onToggleFavorite(node.id) }} className={`rounded p-0.5 ${node.favorite ? 'text-amber-600' : 'text-text-muted'} hover:bg-amber-100`}><Star className="h-3 w-3" fill={node.favorite ? 'currentColor' : 'none'} /></button><button type="button" disabled={props.readOnly} title="删除节点" onClick={event => { event.stopPropagation(); props.onRemoveNode(node.id) }} className="rounded p-0.5 text-text-muted hover:bg-error/10 hover:text-error"><X className="h-3 w-3" /></button>
              </div>
              <div className="grid grid-cols-2 gap-2 px-1 py-1.5">
                <div className="space-y-1">{node.inputs.map(port => <button key={port.id} type="button" aria-label={`输入 ${node.title} · ${authoringPortPresentationLabel(lang, node.templateId, 'inputs', port)}`} style={{ height: PORT_HEIGHT - 4 }} data-authoring-port={port.id} data-node-id={node.id} data-direction="input" onPointerDown={event => portDown(event, node.id, port.id, 'input')} onClick={event => { event.stopPropagation(); if (event.detail === 0) props.onBeginConnection(node.id, port.id, 'input') }} className="flex w-full items-center gap-1 text-left text-[9px] text-text-secondary hover:text-accent"><span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-accent bg-white" /><span className="truncate">{authoringPortPresentationLabel(lang, node.templateId, 'inputs', port)}{port.required ? ' *' : ''}</span></button>)}</div>
                <div className="space-y-1">{node.outputs.map(port => <button key={port.id} type="button" aria-label={`输出 ${node.title} · ${authoringPortPresentationLabel(lang, node.templateId, 'outputs', port)}`} style={{ height: PORT_HEIGHT - 4 }} data-authoring-port={port.id} data-node-id={node.id} data-direction="output" onPointerDown={event => portDown(event, node.id, port.id, 'output')} onClick={event => { event.stopPropagation(); if (event.detail === 0) props.onBeginConnection(node.id, port.id, 'output') }} className="flex w-full items-center justify-end gap-1 text-right text-[9px] text-text-secondary hover:text-accent"><span className="truncate">{authoringPortPresentationLabel(lang, node.templateId, 'outputs', port)}</span><span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-accent bg-white" /></button>)}</div>
              </div>
              <div className={`border-t border-black/10 px-2 py-1 text-[9px] ${freshness?.status === 'stale' ? 'text-error' : 'text-text-muted'}`}>{result ? (result.status === 'blocked' ? '运行阻塞' : result.status === 'adopted' ? '已采纳 / 资料快照' : result.status === 'rejected' ? '已拒绝' : `${result.output.length.toLocaleString()} 字候选${freshnessLabel ? ` · ${freshnessLabel}` : ''}`) : `${template.category} · ${template.capability}`}</div>
            </div>
          )
        })}
      </div>
      {selectionBox && <div className="pointer-events-none absolute border border-accent bg-accent/10" style={{ left: selectionBox.x * zoom + props.graph.viewport.x, top: selectionBox.y * zoom + props.graph.viewport.y, width: selectionBox.width * zoom, height: selectionBox.height * zoom }} />}
      <div className="pointer-events-none absolute right-3 top-3 z-10 w-40 rounded border border-border bg-bg-surface/90 p-2 shadow-sm"><div className="mb-1 flex items-center gap-1 text-[9px] font-semibold text-text-muted"><MapIcon className="h-3 w-3" />小地图 · {props.graph.nodes.length} 节点</div><div className="relative h-20 overflow-hidden rounded bg-bg-base"><div className="absolute inset-1" style={{ transform: `scale(${Math.min(1, 150 / Math.max(150, bounds.width))}, ${Math.min(1, 72 / Math.max(72, bounds.height))})`, transformOrigin: 'top left' }}>{props.graph.nodes.map(node => <span key={node.id} className={`absolute h-1.5 w-3 rounded-sm ${props.selectedNodeIds.has(node.id) ? 'bg-accent' : 'bg-text-muted/50'}`} style={{ left: node.x - bounds.minX, top: node.y - bounds.minY }} />)}</div></div></div>
      {!props.graph.nodes.length && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center"><div><Workflow className="mx-auto h-9 w-9 text-accent/50" /><p className="mt-2 text-sm font-medium text-text-secondary">从左侧添加第一个领域节点</p><p className="mt-1 text-xs text-text-muted">从世界观、故事、角色或控制节点开始编排。</p></div></div>}
    </div>
  )
}

function CharacterBindingSelector(props: {
  node: AuthoringNodeInstance
  projectId: number
  worldGroupId: number | null
  fieldKey: string
  onChange: (binding: AuthoringNodeInstance['binding'] | undefined) => void
}) {
  const [entries, setEntries] = useState<RagLibraryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const selectedDocumentId = props.node.binding?.ref?.documentId ?? ''

  useEffect(() => {
    let active = true
    setLoading(true)
    void buildRagLibrary({ projectId: props.projectId, worldGroupId: props.worldGroupId })
      .then(next => {
        if (active) setEntries(next.filter(entry => entry.tableName === 'characters'))
      })
      .catch(() => {
        if (active) setEntries([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [props.projectId, props.worldGroupId, props.fieldKey])

  const characters = useMemo(() => {
    const seen = new Set<string>()
    return entries.filter(entry => {
      if (seen.has(entry.documentId)) return false
      seen.add(entry.documentId)
      return true
    })
  }, [entries])

  return (
    <section className="mb-4 rounded border border-amber-300/70 bg-amber-50/60 p-2">
      <p className="text-[10px] font-semibold text-amber-900">目标角色</p>
      <p className="mt-1 text-[9px] leading-4 text-amber-800/80">角色维度必须绑定明确的角色记录，采纳时只更新这个角色。</p>
      <select
        aria-label="绑定目标角色"
        value={selectedDocumentId}
        onChange={event => {
          const documentId = event.target.value
          props.onChange(documentId
            ? { mode: 'snapshot', ref: { documentId, fieldKey: props.fieldKey, target: 'characters' }, capturedAt: Date.now() }
            : undefined)
        }}
        className="mt-2 w-full rounded border border-amber-300 bg-bg-base px-2 py-1.5 text-[11px] text-text-primary"
        disabled={loading}
      >
        <option value="">{loading ? '正在读取角色…' : characters.length ? '请选择角色' : '暂无可绑定角色'}</option>
        {characters.map(entry => <option key={entry.documentId} value={entry.documentId}>{entry.title}</option>)}
      </select>
    </section>
  )
}

function hasAuthoringAdoptionBoundary(
  template: AuthoringNodeTemplate,
  action: ReturnType<typeof authoringDomainActionBindingV1>,
): boolean {
  return action == null ? Boolean(template.writes)
    : action.mode === 'formal-domain-action' && action.adoptionBoundary !== 'read-only-report'
}

function NodeInspector(props: { readOnly?: boolean; node: AuthoringNodeInstance | null; graph: AuthoringNodeGraph; projectId: number; worldGroupId: number | null; onChange: (graph: AuthoringNodeGraph) => void; onRemove: () => void; onRun: (nodeId: string) => void; qualityInputs: AuthoringInputEnvelope[]; qualityReady: boolean }) {
  const { lang } = useTranslation(), u = nodeCatalogTranslator(lang)
  const presets = useAIConfigStore(state => state.presets)
  if (!props.node) return <aside className="flex w-80 shrink-0 items-center justify-center border-l border-border bg-bg-surface p-6 text-center text-xs text-text-muted">选择节点后编辑参数、上下文来源和端口。</aside>
  const node = props.node
  const template = authoringTemplatePresentation(lang, node.templateId)
  const action = authoringDomainActionBindingV1(template)
  const updateNode = (patch: Partial<AuthoringNodeInstance>) => props.onChange({ ...props.graph, nodes: props.graph.nodes.map(item => item.id === node.id ? { ...item, ...patch } : item) })
  const updateConfig = (key: string, value: unknown) => updateNode({ config: { ...node.config, [key]: value } })
  const sourceKeys = Array.isArray(node.config.sourceKeys) ? node.config.sourceKeys.filter((item): item is string => typeof item === 'string') : []
  const ragEntryKeys = Array.isArray(node.config.ragEntryKeys) ? node.config.ragEntryKeys.filter((item): item is string => typeof item === 'string') : []
  const selectionMode = node.config.selectionMode === 'exact' || (node.config.selectionMode == null && sourceKeys.includes('ragSelection')) ? 'exact' : 'registered'
  return (
    <aside className="w-80 shrink-0 overflow-y-auto border-l border-border bg-bg-surface p-4">
      <fieldset disabled={props.readOnly} className="m-0 min-w-0 border-0 p-0">
      <div className="mb-4 flex items-start justify-between gap-2"><div><p className="text-[10px] font-semibold tracking-wide text-accent">{template.category}</p><h3 className="mt-1 text-sm font-semibold text-text-primary">{template.label}</h3></div><div className="flex items-center gap-1"><button type="button" title="收藏节点" aria-label="收藏节点" onClick={() => updateNode({ favorite: !node.favorite })} className={`rounded p-1 ${node.favorite ? 'text-amber-600' : 'text-text-muted'} hover:bg-amber-100`}><Star className="h-3.5 w-3.5" fill={node.favorite ? 'currentColor' : 'none'} /></button><button type="button" title="运行到此节点" aria-label="运行到此节点" onClick={() => props.onRun(node.id)} className="rounded p-1 text-accent hover:bg-accent/10"><Play className="h-3.5 w-3.5" /></button><button type="button" disabled={props.readOnly} title="删除节点" onClick={props.onRemove} className="rounded p-1 text-text-muted hover:bg-error/10 hover:text-error"><Trash2 className="h-3.5 w-3.5" /></button></div></div>
      <label className="mb-4 block"><span className="mb-1 block text-[10px] text-text-secondary">节点名称</span><input value={node.title} onChange={event => updateNode({ title: event.target.value })} className="w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary outline-none focus:border-accent" /></label>
      <p className="mb-3 text-sm leading-6 text-text-muted">{template.description}</p>
      <p className="mb-3 rounded border border-border p-2 text-xs leading-5 text-text-secondary">{node.binding?.mode === 'live' ? '读取同一作品的已保存资料；此节点只读。' : action?.mode === 'experimental-draft' ? '实验草稿：可以讨论和组合，不能直接采纳为正式作品。' : hasAuthoringAdoptionBoundary(template, action) ? '生成同一作品的正式候选；作者确认采纳后才写入。' : '提供输入或处理材料，不直接写入正式作品。'}</p>
      {template.writes?.target === 'characters' && template.writes.fields?.length === 1 && <CharacterBindingSelector node={node} projectId={props.projectId} worldGroupId={props.worldGroupId} fieldKey={template.writes.fields[0]} onChange={binding => updateNode({ binding })} />}
      {template.id === 'source.project-context' && <section className="mb-4 rounded border border-border bg-bg-base p-2">
        <div className="mb-2 grid grid-cols-2 rounded border border-border bg-bg-surface p-0.5 text-[10px]">
          <button type="button" onClick={() => updateNode({ config: { ...node.config, selectionMode: 'exact', sourceKeys: ['ragSelection'] } })} className={`rounded px-2 py-1 ${selectionMode === 'exact' ? 'bg-accent text-white' : 'text-text-muted hover:bg-bg-hover'}`}>精确资料</button>
          <button type="button" onClick={() => updateNode({ config: { ...node.config, selectionMode: 'registered', sourceKeys: sourceKeys.includes('ragSelection') ? ['worldview', 'storyCore'] : sourceKeys } })} className={`rounded px-2 py-1 ${selectionMode === 'registered' ? 'bg-accent text-white' : 'text-text-muted hover:bg-bg-hover'}`}>注册来源</button>
        </div>
        {selectionMode === 'exact' ? <RagEntrySelector projectId={props.projectId} worldGroupId={props.worldGroupId} selectedKeys={ragEntryKeys} onChange={keys => updateNode({ config: { ...node.config, selectionMode: 'exact', sourceKeys: ['ragSelection'], ragEntryKeys: keys } })} /> : <section>
          <p className="mb-2 text-[10px] font-medium text-text-secondary">读取哪些登记来源</p>
          <div className="max-h-48 space-y-1 overflow-y-auto">{CONTEXT_SOURCES.filter(source => source.key !== 'ragSelection').map(source => <label key={source.key} className="flex items-start gap-2 text-[10px] text-text-secondary"><input type="checkbox" checked={sourceKeys.includes(source.key)} onChange={() => updateConfig('sourceKeys', sourceKeys.includes(source.key) ? sourceKeys.filter(item => item !== source.key) : [...sourceKeys, source.key])} className="mt-0.5 accent-[var(--accent)]" /><span><span className="block">{source.label}</span><span className="block text-[9px] text-text-muted">{source.key}</span></span></label>)}</div>
        </section>}
      </section>}
      {node.templateId === 'chapter.quality-review' && <QualityNodeActions projectId={props.projectId} worldGroupId={props.worldGroupId} node={node} inputs={props.qualityInputs} ready={props.qualityReady} />}
      {node.templateId === 'control.prompt' && <PromptControlEditor key={node.id} node={node} onChange={config => updateNode({ config })} />}
      <div className="space-y-3">{(node.templateId === 'control.prompt' ? [] : template.parameters ?? []).map(parameter => {
        const value = node.config[parameter.key] ?? parameter.defaultValue ?? ''
        if (parameter.key === 'presetId') return <label key={parameter.key} className="block"><span className="mb-1 block text-[10px] text-text-secondary">{parameter.label}</span><select value={String(value)} onChange={event => updateConfig(parameter.key, event.target.value)} className="w-full rounded border border-border bg-bg-base px-2 py-1.5 text-[11px] text-text-primary"><option value="">{u('useGlobalConfig')}</option>{presets.map(preset => <option key={preset.id} value={preset.id}>{preset.name}</option>)}</select></label>
        if (parameter.type === 'text') return <label key={parameter.key} className="block"><span className="mb-1 block text-[10px] text-text-secondary">{parameter.label}</span><textarea rows={parameter.key === 'text' || parameter.key === 'instruction' || parameter.key === 'template' ? 6 : 3} value={String(value)} onChange={event => updateConfig(parameter.key, event.target.value)} className="w-full resize-y rounded border border-border bg-bg-base px-2 py-1.5 text-[11px] leading-4 text-text-primary outline-none focus:border-accent" /></label>
        if (parameter.type === 'select') return <label key={parameter.key} className="block">{parameter.label}<select aria-label={parameter.label} value={String(value)} onChange={event => updateConfig(parameter.key, event.target.value)} className="w-full rounded border border-border bg-bg-base p-2">{String(value) && !parameter.options?.includes(String(value)) && <option value={String(value)}>{String(value)}</option>}{parameter.options?.map(option => <option key={option} value={option}>{parameter.optionLabels[option]}</option>)}</select></label>
        if (parameter.type === 'boolean') return <label key={parameter.key} className="flex items-center gap-2 text-[11px] text-text-secondary"><input type="checkbox" checked={Boolean(value)} onChange={event => updateConfig(parameter.key, event.target.checked)} className="accent-[var(--accent)]" />{parameter.label}</label>
        return <label key={parameter.key} className="block"><span className="mb-1 flex justify-between text-[10px] text-text-secondary"><span>{parameter.label}</span><span className="text-text-muted">{String(value)}</span></span><input aria-label={parameter.label} type="number" min={parameter.min} max={parameter.max} step={parameter.step} value={Number(value)} onChange={event => updateConfig(parameter.key, Number(event.target.value))} className="w-full rounded border border-border bg-bg-base px-2 py-1.5 text-[11px] text-text-primary outline-none focus:border-accent" /></label>
      })}</div>
      {props.graph.edges.some(edge => edge.sourceNodeId === node.id || edge.targetNodeId === node.id) && <section className="mt-4 border-t border-border pt-3"><p className="mb-2 text-xs font-semibold">已连接的线</p>{props.graph.edges.filter(edge => edge.sourceNodeId === node.id || edge.targetNodeId === node.id).map(edge => <button key={edge.id} type="button" aria-label={`断开连线 ${edge.id}`} onClick={() => props.onChange({ ...props.graph, edges: props.graph.edges.filter(item => item.id !== edge.id) })} className="mb-1 block w-full rounded border border-border p-2 text-left text-xs hover:bg-bg-hover">{props.graph.nodes.find(item => item.id === edge.sourceNodeId)?.title} → {props.graph.nodes.find(item => item.id === edge.targetNodeId)?.title} · 断开</button>)}</section>}
      <div className="mt-5 border-t border-border pt-3"><p className="mb-2 text-[10px] font-semibold text-text-secondary">输入端口</p>{node.inputs.length ? node.inputs.map(port => <div key={port.id} className="flex items-center justify-between border-b border-border/60 py-1.5 text-[10px]"><span className="text-text-secondary">{authoringPortPresentationLabel(lang, node.templateId, 'inputs', port)}{port.required ? ' *' : ''}</span><span className="text-text-muted">{props.graph.edges.some(edge => edge.targetNodeId === node.id && edge.targetPortId === port.id) ? '已连接' : port.required ? '需要连接上游' : '可留空'}</span></div>) : <p className="text-[10px] text-text-muted">无输入</p>}<p className="mb-2 mt-3 text-[10px] font-semibold text-text-secondary">输出端口</p>{node.outputs.map(port => <div key={port.id} className="flex items-center justify-between border-b border-border/60 py-1.5 text-[10px]"><span className="text-text-secondary">{authoringPortPresentationLabel(lang, node.templateId, 'outputs', port)}</span><span className="text-text-muted">{port.semantic}</span></div>)}</div>
      </fieldset>
      {node.templateId === 'chapter.quality-revision' && <RevisionNodeSelection projectId={props.projectId} worldGroupId={props.worldGroupId} node={node} onConfigChange={config => updateNode({ config })} />}
    </aside>
  )
}

function SmartConnectionMenu(props: {
  anchor: { nodeId: string; portId: string; direction: 'input' | 'output' } | null
  position: { x: number; y: number }
  graph: AuthoringNodeGraph
  onPick: (template: AuthoringNodeTemplate, portId?: string) => void
  onClose: () => void
}) {
  const { lang } = useTranslation(), u = nodeCatalogTranslator(lang)
  const [query, setQuery] = useState('')
  const [experimental, setExperimental] = useState(false)
  const element = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    search.current?.focus()
    const menu = element.current
    const parent = menu?.parentElement
    if (menu && parent) {
      menu.style.left = `${Math.max(8, Math.min(props.position.x, parent.clientWidth - menu.offsetWidth - 8))}px`
      menu.style.top = `${Math.max(8, Math.min(props.position.y, parent.clientHeight - menu.offsetHeight - 8))}px`
    }
  }, [props.position.x, props.position.y])
  const node = props.anchor ? props.graph.nodes.find(item => item.id === props.anchor!.nodeId) : undefined
  const template = node ? AUTHORING_NODE_BY_ID.get(node.templateId) : undefined
  const port = node && props.anchor ? (props.anchor.direction === 'input' ? node.inputs : node.outputs).find(item => item.id === props.anchor!.portId) : undefined
  const catalog = authoringCatalogPresentation(lang).filter(item => experimental || authoringDomainActionBindingV1(item)?.mode !== 'experimental-draft')
  const choices = port && props.anchor
    ? suggestAuthoringConnections({ catalog, anchorTemplate: template, anchorPort: port, direction: props.anchor.direction === 'output' ? 'after' : 'before', query })
    : catalog.filter(item => `${item.label} ${item.description} ${item.category}`.toLowerCase().includes(query.toLowerCase())).map(item => ({ template: item, port: undefined, reason: '' }))
  return <div ref={element} role="dialog" aria-label={u('selectNode')} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); props.onClose() } }} className="absolute z-20 flex max-h-[calc(100%-16px)] w-72 max-w-[calc(100%-16px)] flex-col rounded-md border border-border bg-bg-surface p-3 shadow-xl" style={{ left: props.position.x, top: props.position.y }}>
    <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">{props.anchor ? props.anchor.direction === 'output' ? u('addAfter') : u('addBefore') : u('newNode')}</p><button type="button" aria-label={u('closeNodeMenu')} onClick={props.onClose}><X className="h-4 w-4" /></button></div>
    <input ref={search} aria-label={u('searchChoices')} value={query} onChange={event => setQuery(event.target.value)} placeholder={u('searchPlaceholder')} className="mb-2 rounded border border-border bg-bg-base p-2 text-sm" />
    <label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={experimental} onChange={event => setExperimental(event.target.checked)} />{u('includeExperimental')}</label>
    <div className="min-h-0 overflow-y-auto">{choices.length ? choices.map(item => <button key={`${item.template.id}:${item.port?.id ?? ''}`} type="button" onClick={() => props.onPick(AUTHORING_NODE_BY_ID.get(item.template.id)!, item.port?.id)} className="flex w-full items-start gap-2 rounded px-2 py-2 text-left hover:bg-bg-hover"><ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-accent" /><span><span className="block text-xs">{item.template.label}{authoringDomainActionBindingV1(item.template)?.mode === 'experimental-draft' ? ` · ${u('experimental')}` : ''}</span><span className="block text-[11px] text-text-muted">{item.reason === 'recommended' ? `${u('recommendedConnection')} · ` : ''}{item.port?.label ?? item.template.category}</span></span></button>) : <p className="p-2 text-xs text-text-muted">{u('noCompatible')}</p>}</div>
  </div>
}

export default function NodeAuthoringWorkspace(props: { project: Project; worldGroupId: number | null }) {
  const { lang } = useTranslation()
  const projectId = props.project.id!
  const entryDecision = evaluateCurrentProductEntryV1('authoring.nodes')
  const canAuthor = entryDecision.enterable
  const activeWork = useActiveWork(props.project)
  const dialog = useDialog()
  const toast = useToast()
  const navigate = useNavigate()
  const storedFlows = useNodeFlowStore(state => state.flows)
  const loadedProjectId = useNodeFlowStore(state => state.projectId)
  const loadedWorkId = useNodeFlowStore(state => state.workId)
  const flows = useMemo(() => loadedProjectId === projectId && loadedWorkId === props.project.activeWorkId ? storedFlows.filter(flow => (flow.worldGroupId ?? null) === props.worldGroupId) : [], [storedFlows, loadedProjectId, loadedWorkId, projectId, props.project.activeWorkId, props.worldGroupId])
  const runs = useNodeFlowStore(state => state.runs)
  const loading = useNodeFlowStore(state => state.loading)
  const [selectedFlowId, setSelectedFlowId] = useState<number | null>(null)
  const [draft, setDraft] = useState<NodeFlow | null>(null)
  const [graph, setGraph] = useState<AuthoringNodeGraph>(emptyAuthoringGraph())
  const [savedGraph, setSavedGraph] = useState<AuthoringNodeGraph>(emptyAuthoringGraph())
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([])
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [run, setRun] = useState<NodeRunRecord | null>(null)
  const [snapshots, setSnapshots] = useState<AuthoringRunSnapshotMap>({})
  const [candidates, setCandidates] = useState<AuthoringCandidateMap>({})
  const [freshness, setFreshness] = useState<AuthoringFreshnessMap>({})
  const [fieldAdoptions, setFieldAdoptions] = useState<Record<string, AuthoringFieldAdoptionViewV1>>({})
  const [connection, setConnection] = useState<{ nodeId: string; portId: string; direction: 'input' | 'output' } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; nodeX: number; nodeY: number } | null>(null)
  const [showRuns, setShowRuns] = useState(true)
  const [showTemplates, setShowTemplates] = useState(false)
  const [isRunning, setIsRunning] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const [mobilePane, setMobilePane] = useState('canvas')
  const [saveError, setSaveError] = useState('')
  const [handoffError, setHandoffError] = useState('')
  const [adopting, setAdopting] = useState(false)
  const adoptingRef = useRef(false)
  const dirtyRef = useRef(false)
  const scope = activeWork?.id != null && activeWork.worldId != null
    ? { projectId, worldId: activeWork.worldId, workId: activeWork.id } : undefined
  const viewKey = `${projectId}:${props.project.activeWorkId}:${selectedFlowId}:${run?.id}`
  const currentRef = useRef({ draft, graph, candidates, run, selectedFlowId, scope, viewKey })
  currentRef.current = { draft, graph, candidates, run, selectedFlowId, scope, viewKey }
  const pendingRevisions = useRef(new Map<string, Parameters<typeof reviseAuthoringCandidate>[0]>())
  const [revisionTick, setRevisionTick] = useState(0)
  useBeforeUnload(dirty || saving || pendingRevisions.current.size > 0)
  useEffect(() => () => { abortRef.current?.abort('paused'); abortRef.current = null }, [projectId, props.project.activeWorkId])

  useEffect(() => {
    setSelectedFlowId(null); setDraft(null); setRun(null); setSnapshots({}); setCandidates({}); setDirty(false); dirtyRef.current = false
    void useNodeFlowStore.getState().load(projectId).catch(cause => setSaveError(`节点图加载失败：${String(cause)}`))
  }, [projectId, props.project.activeWorkId, props.worldGroupId])
  useEffect(() => { if (selectedFlowId == null && flows.length) setSelectedFlowId(flows[0].id!) }, [flows, selectedFlowId])
  useEffect(() => {
    if (selectedFlowId == null) { setDraft(null); setGraph(emptyAuthoringGraph()); setSavedGraph(emptyAuthoringGraph()); return }
    const flow = flows.find(item => item.id === selectedFlowId)
    if (!flow) return
    try { const parsed = parseAuthoringGraph(flow.graphJson); setDraft(flow); setGraph(parsed); setSavedGraph(structuredClone(parsed)); setSelectedNodeId(null); setSelectedNodeIds([]); setDirty(false); dirtyRef.current = false; void useNodeFlowStore.getState().loadRuns(projectId, selectedFlowId) } catch (error) { toast.error(`节点图读取失败：${error instanceof Error ? error.message : String(error)}。`) }
  // A store refresh must not replace an in-progress local graph edit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFlowId, projectId])
  useEffect(() => { const latest = runs.find(item => item.flowId === selectedFlowId) ?? null; setRun(latest); const data = runData(latest); setSnapshots(data.snapshots); setCandidates(data.candidates) }, [runs, selectedFlowId])
  useEffect(() => {
    setFieldAdoptions(Object.fromEntries(Object.values(runData(run).candidates)
      .filter(candidate => candidate.domain?.kind === 'worldview-field' || candidate.domain?.kind === 'story-core-field')
      .map(candidate => [candidate.nodeId, { locked: true as const, completed: false, canContinue: false,
        message: '正在核验原采纳状态；原版本和作者稿保留。' }])))
    if (!draft || run?.id == null || !scope) return
    const subscription = liveQuery(async () => readAuthoringFieldAdoptionViewsV1({ flow: draft, runId: run.id!, scope })).subscribe({
      next: setFieldAdoptions,
      error: cause => {
        const message = `原采纳状态暂不能核验：${cause instanceof Error ? cause.message : String(cause)}`
        setFieldAdoptions(Object.fromEntries(Object.values(runData(run).candidates)
          .filter(candidate => candidate.domain?.kind === 'worldview-field' || candidate.domain?.kind === 'story-core-field')
          .map(candidate => [candidate.nodeId, { locked: true as const, completed: false, canContinue: false, message }])))
      },
    })
    return () => subscription.unsubscribe()
  // Native Run/Node/Flow reads in liveQuery track adoption and persisted edits.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, props.project.activeWorkId, activeWork?.worldId, draft?.id, run?.id])
  useEffect(() => {
    if (!draft || !run || !Object.keys(candidates).length) { setFreshness({}); return }
    const subscription = liveQuery(() => inspectAuthoringGraphFreshness({ flow: { ...draft, graphJson: JSON.stringify(graph) }, scope, snapshots, candidates })).subscribe({
      next: setFreshness,
      error: cause => { setFreshness({}); setSaveError(`资料状态读取失败：${cause instanceof Error ? cause.message : String(cause)}`) },
    })
    return () => subscription.unsubscribe()
  // The explicit tuple follows this view; an old view must not read a newly active Work.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, graph, run, snapshots, candidates, projectId, activeWork?.id, activeWork?.worldId])

  const selectedNode = selectedNodeId ? graph.nodes.find(node => node.id === selectedNodeId) ?? null : null
  const save = useCallback(async (notify = false): Promise<NodeFlow | null> => {
    const current = currentRef.current
    if (!current.draft) return null
    if (!dirtyRef.current && !notify) return { ...current.draft, graphJson: JSON.stringify(current.graph) }
    assertCurrentProductEntryV1('authoring.nodes')
    const next = { ...current.draft, graphJson: JSON.stringify(current.graph), updatedAt: Date.now() }
    setSaving(true)
    try {
      const id = await coordinatePendingEditV1({ key: `node-flow:${next.id}`, persist: () => useNodeFlowStore.getState().saveFlow(next) })
      const saved = { ...next, id }
      if (currentRef.current.selectedFlowId === id) {
        setSavedGraph(structuredClone(current.graph))
        if (currentRef.current.graph === current.graph && currentRef.current.draft === current.draft) {
          setDraft(saved); setDirty(false); dirtyRef.current = false
        }
        setSaveError('')
      }
      if (notify) toast.success('节点图已保存。')
      return saved
    } catch (cause) {
      const message = `节点图保存失败：${cause instanceof Error ? cause.message : String(cause)}；编辑已保留，请重试。`
      setSaveError(message)
      throw cause
    } finally { setSaving(false) }
  }, [toast])
  const flushCandidates = useCallback(async () => {
    if (pendingRevisions.current.size) assertCurrentProductEntryV1('authoring.nodes')
    for (const [key, revision] of [...pendingRevisions.current]) {
      try {
        const updated = await coordinatePendingEditV1({ key: `node-candidate:${key}`, persist: () => reviseAuthoringCandidate(revision) })
        if (pendingRevisions.current.get(key) === revision) pendingRevisions.current.delete(key)
        if (currentRef.current.run?.id === updated.id) setRun(updated)
        setSaveError('')
      } catch (cause) {
        setSaveError(`候选保存失败：${cause instanceof Error ? cause.message : String(cause)}；修改已保留，请重试。`)
        throw cause
      }
    }
  }, [])
  useEffect(() => registerPendingDraftFlusherV1(async () => {
    do { await save(); await flushCandidates() }
    while (dirtyRef.current || pendingRevisions.current.size > 0)
  }), [save, flushCandidates])
  useEffect(() => {
    if (!dirty) return
    const timer = window.setTimeout(() => { void save().catch(() => undefined) }, 700)
    return () => window.clearTimeout(timer)
  }, [dirty, graph, draft?.name, draft?.description, save])
  useEffect(() => {
    const timer = window.setTimeout(() => { void flushCandidates().catch(() => undefined) }, 350)
    return () => window.clearTimeout(timer)
  }, [revisionTick, flushCandidates])
  const reviseCandidate = (nodeId: string, patch: { output?: string; selectedVariantIndex?: number }) => {
    const current = currentRef.current
    if (!canAuthor || !current.run?.id || !current.draft || isRunning || adoptingRef.current || fieldAdoptions[nodeId]?.locked) return
    const candidate = current.candidates[nodeId]
    if (!candidate || candidate.status === 'adopted' || candidate.status === 'rejected') return
    const index = patch.selectedVariantIndex
    const output = index == null ? patch.output ?? candidate.output : candidate.variants?.[index]
    if (output == null) return
    const artifact = candidate.creativeArtifacts?.[index ?? candidate.selectedVariantIndex ?? 0]
    setCandidates(value => ({ ...value, [nodeId]: { ...candidate, output, ...(index == null ? { status: candidate.status === 'blocked' || artifact?.status === 'blocked' || artifact?.status === 'manual-repair' ? 'blocked' : 'draft', authorEditedAfterArtifact: true } : { status: artifact?.status === 'blocked' || artifact?.status === 'manual-repair' ? 'blocked' : 'candidate', selectedVariantIndex: index, authorEditedAfterArtifact: false }) } }))
    const key = `${current.run.id}:${nodeId}`
    const previous = pendingRevisions.current.get(key)
    pendingRevisions.current.set(key, { flow: current.draft, runId: current.run.id, nodeId, ...(patch.selectedVariantIndex == null ? previous : {}), ...patch, scope: current.scope })
    setRevisionTick(value => value + 1)
  }
  const switchFlow = async (id: number) => {
    if (isRunning || adoptingRef.current) { toast.error('请先停止当前运行。'); return }
    try { await flushPendingEditsV1(); setSelectedFlowId(id) } catch (cause) { toast.error(String(cause)) }
  }
  const changeGraph = (next: AuthoringNodeGraph) => { if (!canAuthor || isRunning || adoptingRef.current) return; setGraph(next); setDirty(true); dirtyRef.current = true }
  const changeViewport = (next: AuthoringNodeGraph) => { if (canAuthor) changeGraph(next); else setGraph(current => ({ ...current, viewport: next.viewport })) }
  const createFlow = async () => { if (!canAuthor || abortRef.current || adoptingRef.current) return; try { await flushPendingEditsV1(); const id = await useNodeFlowStore.getState().createFlow(projectId, props.worldGroupId); setSelectedFlowId(id) } catch (cause) { toast.error(`创建失败：${String(cause)}`) } }
  const createOfficialTemplate = async (templateId: Parameters<typeof buildOfficialAuthoringTemplate>[0]) => {
    if (!canAuthor) return
    const template = AUTHORING_OFFICIAL_TEMPLATES.find(item => item.id === templateId)
    if (!template || abortRef.current || adoptingRef.current) return
    try {
      await flushPendingEditsV1()
      const id = await useNodeFlowStore.getState().createFlow(projectId, props.worldGroupId, {
        name: template.name,
        description: template.description,
        graph: buildOfficialAuthoringTemplate(templateId, {
          targetWordCount: activeWork && activeWork.targetWordCount >= 5_000 && activeWork.targetWordCount <= 25_000
            ? activeWork.targetWordCount
            : undefined,
        }),
      })
      setSelectedFlowId(id)
      toast.success(`${template.name}已创建。`)
    } catch (error) {
      toast.error(`模板创建失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const createOverview = async () => {
    if (!canAuthor) return
    if (abortRef.current || adoptingRef.current) return
    try {
      await flushPendingEditsV1()
      const overview = await buildAuthoringOverviewGraph({ projectId, worldGroupId: props.worldGroupId })
      const id = await useNodeFlowStore.getState().createFlow(projectId, props.worldGroupId, {
        name: '项目资料概览',
        description: `从当前项目生成的实时绑定概览：${overview.entryCount} 个资料字段。`,
        graph: overview.graph,
      })
      setSelectedFlowId(id)
      toast.success(`已生成项目资料概览：${overview.entryCount} 个实时绑定节点。`)
    } catch (error) {
      toast.error(`概览生成失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const createCreationChain = async () => {
    if (!canAuthor) return
    if (abortRef.current || adoptingRef.current) return
    try {
      await flushPendingEditsV1()
      const { graph } = buildAuthoringCreationChainGraph()
      const id = await useNodeFlowStore.getState().createFlow(projectId, props.worldGroupId, {
        name: '完整创作链',
        description: '世界与故事 → 角色 → 卷纲 → 章纲 → 细纲 → 正文；每一步都需作者确认后写回。',
        graph,
      })
      setSelectedFlowId(id)
      toast.success('完整创作链已创建，请按上游到下游逐步运行并确认采纳。')
    } catch (error) {
      toast.error(`完整创作链创建失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const removeFlow = async () => {
    if (!canAuthor) return
    if (!draft?.id || abortRef.current || adoptingRef.current) return
    const confirmed = await dialog.confirm({
      title: `删除节点图“${draft.name}”？`,
      message: '节点图及其所有运行输入、输出记录将一并删除，且不可恢复。',
      confirmText: '删除',
      tone: 'danger',
    })
    if (!confirmed || abortRef.current || adoptingRef.current) return
    try {
      await flushPendingEditsV1()
      await useNodeFlowStore.getState().removeFlow(draft.id)
      setSelectedFlowId(null)
      setDraft(null)
      setGraph(emptyAuthoringGraph())
      setSavedGraph(emptyAuthoringGraph())
      setSelectedNodeId(null)
      setSelectedNodeIds([])
      setCandidates({})
      setSnapshots({})
      setRun(null)
      toast.success('节点图及其运行记录已删除。')
    } catch (error) {
      toast.error(`删除失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const selectedNodeSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds])
  const selectNode = (id: string) => {
    setSelectedNodeId(id)
    setSelectedNodeIds([id])
    changeGraph({ ...graph, nodes: graph.nodes.map(node => node.id === id ? { ...node, lastOpenedAt: Date.now() } : node) })
  }
  const addTemplate = (template: AuthoringNodeTemplate, position?: { x: number; y: number }) => { const node = nodeFromTemplate(template, graph.nodes.length, authoringTemplatePresentation(lang, template.id).label); if (position) { node.x = position.x; node.y = position.y } changeGraph({ ...graph, nodes: [...graph.nodes, node] }); setSelectedNodeId(node.id); setSelectedNodeIds([node.id]); return node }
  const removeNode = (id: string) => { changeGraph({ ...graph, nodes: graph.nodes.filter(node => node.id !== id), edges: graph.edges.filter(edge => edge.sourceNodeId !== id && edge.targetNodeId !== id) }); if (selectedNodeId === id) setSelectedNodeId(null); setSelectedNodeIds(current => current.filter(item => item !== id)) }
  const toggleFavorite = (id: string) => changeGraph({ ...graph, nodes: graph.nodes.map(node => node.id === id ? { ...node, favorite: !node.favorite } : node) })
  const applyOfficialTemplate = async (templateId: Parameters<typeof buildOfficialAuthoringTemplate>[0]) => {
    if (!canAuthor) return
    if (isRunning || adoptingRef.current) return
    if (graph.nodes.length && !await dialog.confirm({ title: '替换当前节点图？', message: '现有节点和连线将被模板替换。已保存的作品内容与运行记录保留。', confirmText: '替换节点图', tone: 'danger' })) return
    const nextGraph = buildOfficialAuthoringTemplate(templateId, {
      targetWordCount: activeWork && activeWork.targetWordCount >= 5_000 && activeWork.targetWordCount <= 25_000
        ? activeWork.targetWordCount
        : undefined,
    })
    const template = AUTHORING_OFFICIAL_TEMPLATES.find(item => item.id === templateId)!
    changeGraph(nextGraph)
    setSelectedNodeId(nextGraph.nodes[0]?.id ?? null)
    setSelectedNodeIds(nextGraph.nodes[0] ? [nextGraph.nodes[0].id] : [])
    if (draft) setDraft({ ...draft, name: template.name, description: template.description })
    setShowTemplates(false)
  }
  const beginConnection = (nodeId: string, portId: string, direction: 'input' | 'output') => {
    if (connection && connection.direction !== direction && connection.nodeId !== nodeId) {
      const source = direction === 'input' ? connection : { nodeId, portId }
      const target = direction === 'input' ? { nodeId, portId } : connection
      const next = addEdge(graph, source.nodeId, source.portId, target.nodeId, target.portId)
      const issue = validateAuthoringGraph(next).find(item => item.code === 'cycle' || item.code === 'type-mismatch' || item.code === 'duplicate-edge' || item.code === 'single-port')
      if (issue) toast.error(issue.message)
      else changeGraph(next)
      setConnection(null); setMenu(null)
      return
    }
    setConnection({ nodeId, portId, direction }); setMenu(null)
  }
  const openConnectionMenu = (nodeX: number, nodeY: number, x: number, y: number) => setMenu({ x, y, nodeX, nodeY })
  const pickConnectionTemplate = (template: AuthoringNodeTemplate, portId?: string) => {
    if (!connection) { addTemplate(template, { x: Math.max(20, menu?.nodeX ?? 30), y: Math.max(20, menu?.nodeY ?? 30) }); setMenu(null); return }
    const anchorNode = graph.nodes.find(node => node.id === connection.nodeId)
    if (!anchorNode) return
    const node = nodeFromTemplate(template, graph.nodes.length, authoringTemplatePresentation(lang, template.id).label)
    node.x = Math.max(20, menu?.nodeX ?? anchorNode.x + (connection.direction === 'output' ? 330 : -330))
    node.y = Math.max(20, menu?.nodeY ?? anchorNode.y)
    const anchorPort = (connection.direction === 'output' ? anchorNode.outputs : anchorNode.inputs).find(port => port.id === connection.portId)
    const newPort = (connection.direction === 'output' ? template.inputs : template.outputs).find(port => port.id === portId)
    if (!anchorPort || !newPort) { toast.error('请选择兼容的节点端口。'); return }
    const next = addEdge({ ...graph, nodes: [...graph.nodes, node] }, connection.direction === 'output' ? anchorNode.id : node.id, connection.direction === 'output' ? anchorPort.id : newPort.id, connection.direction === 'output' ? node.id : anchorNode.id, connection.direction === 'output' ? newPort.id : anchorPort.id)
    const issue = validateAuthoringGraph(next).find(item => item.code === 'cycle' || item.code === 'type-mismatch' || item.code === 'duplicate-edge' || item.code === 'single-port')
    if (issue) { toast.error(issue.message); return }
    changeGraph(next); setSelectedNodeId(node.id); setSelectedNodeIds([node.id]); setConnection(null); setMenu(null)
  }
  const staleNodeIds = useMemo(() => new Set(Object.values(freshness).filter(item => candidates[item.nodeId]?.status !== 'rejected' && (item.status === 'stale' || item.status === 'never-run' || item.status === 'blocked')).map(item => item.nodeId)), [freshness, candidates])
  const graphDiff = useMemo(() => compareAuthoringGraphs(savedGraph, graph), [savedGraph, graph])
  const runGraph = async (targetNodeId?: string, mode: 'normal' | 'stale' | 'resume' = 'normal') => {
    if (!canAuthor) { toast.error('节点创作尚未开放；已保存内容可以只读查看。'); return }
    if (!draft || abortRef.current || adoptingRef.current) return
    if (mode === 'resume') targetNodeId = parseAuthoringExecutionPlan(run?.executionPlanJson)?.targetNodeId ?? undefined
    const issues = validateAuthoringGraph(authoringExecutionSubgraph(graph, targetNodeId))
    if (issues.length) { toast.error(issues[0].message); return }
    const controller = new AbortController()
    abortRef.current = controller
    setIsRunning(true)
    try {
      await flushPendingEditsV1()
      const saved = await save()
      if (!saved?.id) return
      const reusableTargetRun = mode === 'normal' && targetNodeId && run?.id != null
        ? topologicalAuthoringOrder(graph, targetNodeId).slice(0, -1).every(node => {
            const candidate = candidates[node.id]
            // Current source reads are local work. Let the shared executor
            // validate saved candidates instead of falling back to rerunning AI.
            return canRefreshAuthoringNodeLocally(node) || Boolean(candidate)
              && candidate.status !== 'blocked'
              && candidate.status !== 'stale'
              && candidate.status !== 'draft'
              && candidate.status !== 'rejected'
          })
        : false
      assertCurrentProductEntryV1('authoring.nodes')
      const result = await runAuthoringGraph({
        flow: saved,
        ...(mode === 'resume' ? {} : { instructionLocale: lang }),
        ...(targetNodeId ? { targetNodeId } : {}),
        ...(mode === 'resume' && run?.id ? { resumeRunId: run.id } : {}),
        ...(mode === 'stale' && run?.id ? { baseRunId: run.id, runNodeIds: staleNodeIds } : {}),
        ...(reusableTargetRun && run?.id != null && targetNodeId
          ? { baseRunId: run.id, runNodeIds: new Set([targetNodeId]) }
          : {}),
        signal: controller.signal,
        onUpdate: update => { if (currentRef.current.selectedFlowId !== saved.id || abortRef.current !== controller) return; setRun(update.run); setSnapshots(update.snapshots); setCandidates(update.candidates); setShowRuns(true) },
      })
      if (currentRef.current.selectedFlowId !== saved.id || abortRef.current !== controller) return
      setRun(result.run)
      setSnapshots(result.snapshots)
      setCandidates(result.candidates)
      await useNodeFlowStore.getState().loadRuns(projectId, saved.id)
      if (result.run.status === 'completed') toast.success(mode === 'stale' ? '过期下游已批量重跑。' : '节点图运行完成，候选已保存。')
      if (result.run.status === 'paused') toast.success('运行已暂停，可从运行记录继续。')
      if (result.run.status === 'failed' && Object.values(result.candidates).some(candidate => candidate.status === 'blocked')) {
        toast.error('自动调用已停止并保留原稿；请编辑阻断候选并确认采纳后再继续。')
      }
    } catch (error) {
      toast.error(`运行失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      abortRef.current = null
      setIsRunning(false)
    }
  }
  const recoverableFieldPrefix = (() => {
    if (!run || (run.status !== 'failed' && run.status !== 'paused')) return false
    try {
      return parseAuthoringGraph(run.graphSnapshotJson ?? draft?.graphJson).nodes.some(node => {
        const template = AUTHORING_NODE_BY_ID.get(node.templateId)
        const action = template ? authoringDomainActionBindingV1(template) : null
        return !node.disabled && node.binding?.mode !== 'live' && action?.mode === 'formal-domain-action'
          && (action.actionId === 'worldview-field-copilot' || action.actionId === 'story-core-field-copilot')
      })
    } catch { return false }
  })()
  const selectedPlan = parseAuthoringExecutionPlan(run?.executionPlanJson)
  const executionEstimate = useMemo(() => {
    try { return buildAuthoringExecutionPlan({ graph }) } catch { return null }
  }, [graph])
  const pauseRun = () => abortRef.current?.abort('paused')
  const cancelRun = () => abortRef.current?.abort('cancelled')
  const selectMany = (ids: string[]) => {
    setSelectedNodeIds(ids)
    setSelectedNodeId(ids[0] ?? null)
  }
  const copySelection = () => {
    const copied = copyAuthoringSubgraph(graph, selectedNodeSet)
    if (!copied.copiedNodeIds.length) { toast.error('请先框选要复制的节点。'); return }
    changeGraph(copied.graph)
    selectMany(copied.copiedNodeIds)
    toast.success(`已复制 ${copied.copiedNodeIds.length} 个节点及内部连线。`)
  }
  const groupSelection = () => {
    if (!selectedNodeSet.size) { toast.error('请先框选要分组的节点。'); return }
    changeGraph(groupAuthoringNodes(graph, selectedNodeSet))
  }
  const alignSelection = (axis: 'x' | 'y') => {
    if (selectedNodeSet.size < 2) { toast.error('对齐至少需要两个节点。'); return }
    changeGraph(alignAuthoringNodes(graph, selectedNodeSet, axis))
  }
  const adoptCandidate = async (nodeId: string) => {
    if (!canAuthor) {
      if (fieldAdoptions[nodeId]?.completed) await recoverRun()
      else toast.error('节点创作尚未开放；请保留原候选只读核对。')
      return
    }
    const action = currentRef.current, candidate = action.candidates[nodeId]
    if (!action.draft || !candidate || !action.run?.id || isRunning || adoptingRef.current || candidate.status === 'adopted' || candidate.status === 'rejected') return
    if (candidate.status === 'blocked' && !candidate.authorEditedAfterArtifact) {
      toast.error('这个候选仍有阻断问题；请先编辑原稿，再进行本地校验和采纳。')
      return
    }
    adoptingRef.current = true
    setAdopting(true)
    try {
      await flushPendingEditsV1()
      const current = currentRef.current
      const latest = current.candidates[nodeId]
      if (current.viewKey !== action.viewKey || !current.draft || !current.run?.id || !current.scope || !latest) {
        throw new Error('保存期间已切换作品或运行，未按旧页面继续采纳。')
      }
      const flow = { ...current.draft, graphJson: JSON.stringify(current.graph) }
      assertCurrentProductEntryV1('authoring.nodes')
      const result = await adoptAuthoringCandidate({ flow, scope: current.scope,
        runId: current.run.id, nodeId, output: latest.output })
      if (currentRef.current.viewKey !== action.viewKey) return
      const persistedRun = await persistAdoptedAuthoringCandidate({ flow, scope: current.scope,
        runId: current.run.id, nodeId, output: latest.output })
      if (currentRef.current.viewKey !== action.viewKey) return
      setRun(persistedRun)
      const saved = runData(persistedRun); setCandidates(saved.candidates); setSnapshots(saved.snapshots)
      toast.success(result.recovered ? '已恢复原采纳回执，没有重复生成或写入。' : `已采纳：写入 ${result.written.length} 条记录。`)
    } catch (error) {
      toast.error(`采纳失败：${error instanceof Error ? error.message : String(error)}`)
    } finally { adoptingRef.current = false; setAdopting(false) }
  }
  const recoverRun = async () => {
    const action = currentRef.current
    if (!action.draft || !action.run?.id || isRunning || adoptingRef.current) return
    try {
      const recovered = await recoverInterruptedAuthoringRun({ flow: action.draft, runId: action.run.id, scope: action.scope })
      if (currentRef.current.viewKey !== action.viewKey) return
      setRun(recovered)
      const data = runData(recovered); setSnapshots(data.snapshots); setCandidates(data.candidates); setShowRuns(true)
      toast.success('已恢复保存的结果；没有重新调用模型。')
    } catch (cause) { toast.error(`恢复失败：${String(cause)}`) }
  }
  const rejectCandidate = async (nodeId: string) => {
    const action = currentRef.current
    if (!draft || !run?.id || isRunning || adoptingRef.current) return
    adoptingRef.current = true; setAdopting(true)
    try {
      await flushPendingEditsV1()
      const current = currentRef.current
      if (current.viewKey !== action.viewKey || !current.draft || !current.run?.id) throw new Error('当前作品或节点运行已变化。')
      const updated = await reviseAuthoringCandidate({ flow: current.draft, scope: current.scope, runId: current.run.id, nodeId, reject: true })
      if (currentRef.current.viewKey !== current.viewKey) return
      setRun(updated); setCandidates(runData(updated).candidates)
      toast.success('已拒绝候选，作品内容未改变。')
    } catch (cause) { toast.error(`拒绝失败：${String(cause)}`) }
    finally { adoptingRef.current = false; setAdopting(false) }
  }

  if (loading && !flows.length) return <div className="flex min-h-[720px] items-center justify-center text-sm text-text-muted"><Loader2 className="mr-2 h-4 w-4 animate-spin" />加载节点图…</div>
  if (!draft && !canAuthor) return <p role="status" className="p-6 text-sm text-text-secondary">节点创作尚未开放。当前作品没有已保存的节点图；分步骤创作仍可使用。</p>
  if (!draft) return <div className="flex min-h-[720px] items-center justify-center overflow-y-auto bg-[#f7f7f5] p-6"><div className="w-full max-w-4xl rounded-lg border border-border bg-bg-surface p-8 text-center shadow-sm"><Workflow className="mx-auto h-10 w-10 text-accent" /><h2 className="mt-3 text-lg font-semibold text-text-primary">领域节点创作</h2><p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-text-secondary">把世界观、故事、角色和执行参数编排成一张可观察、可回放的创作图。每个结果先作为候选保存，确认后才写入项目。</p><div className="mt-5 grid gap-2 sm:grid-cols-3"><button type="button" onClick={() => void createCreationChain()} className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"><GitBranch className="h-4 w-4" />创建完整创作链</button><button type="button" onClick={() => void createOverview()} className="inline-flex items-center justify-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-hover"><LayoutTemplate className="h-4 w-4" />从项目生成概览</button><button type="button" onClick={() => void createFlow()} className="inline-flex items-center justify-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium text-text-secondary hover:bg-bg-hover"><Plus className="h-4 w-4" />创建空白节点图</button></div><div className="mt-7 border-t border-border pt-5 text-left"><div className="mb-3 flex items-center gap-2"><LayoutTemplate className="h-4 w-4 text-accent" /><h3 className="text-xs font-semibold text-text-primary">官方起始模板</h3><span className="text-[10px] text-text-muted">直接创建后即可编辑</span></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{AUTHORING_OFFICIAL_TEMPLATES.map(template => <button key={template.id} type="button" onClick={() => void createOfficialTemplate(template.id)} className="rounded-md border border-border p-3 text-left transition-colors hover:border-accent/50 hover:bg-bg-hover"><span className="block text-[11px] font-semibold text-text-primary">{template.name}</span><span className="mt-1 block text-[10px] leading-4 text-text-muted">{template.description}</span></button>)}</div></div><p className="mt-4 text-[11px] leading-5 text-text-muted">运行节点后先确认采纳，再继续运行下游节点；模板不会自动写入项目资料。</p></div></div>

  const selectedSnapshot = selectedNodeId ? snapshots[selectedNodeId] : undefined
  const selectedCandidate = selectedNodeId ? candidates[selectedNodeId] : undefined
  const savedFieldReadOnly = Boolean(selectedCandidate?.creativeArtifacts?.length && !selectedCandidate.signature
    && (selectedCandidate.domain?.kind === 'worldview-field' || selectedCandidate.domain?.kind === 'story-core-field'))
  const selectedTemplate = selectedNode && AUTHORING_NODE_BY_ID.get(selectedNode.templateId)
  const selectedAction = selectedTemplate ? authoringDomainActionBindingV1(selectedTemplate) : null
  const showCandidateAdoption = Boolean(selectedNode && selectedCandidate && selectedTemplate
    && selectedNode.binding?.mode !== 'live' && selectedCandidate.domain?.kind !== 'quality-review'
    && hasAuthoringAdoptionBoundary(selectedTemplate, selectedAction)
    && (selectedAction == null || selectedCandidate.domain && (selectedCandidate.signature || savedFieldReadOnly)))
  const selectedAdoption = selectedNodeId ? fieldAdoptions[selectedNodeId] : undefined
  const candidateReadOnly = !canAuthor || savedFieldReadOnly || selectedAdoption?.locked === true
  const selectedVariantIndex = selectedCandidate
    ? selectedCandidate.selectedVariantIndex
      ?? Math.max(0, selectedCandidate.variants?.findIndex(item => item === selectedCandidate.output) ?? 0)
    : 0
  const selectedArtifact = selectedCandidate?.creativeArtifacts?.[selectedVariantIndex]
  const longformMarkdownAdmitted = isLongformMarkdownAdmissionV1({
    workspacePurpose: props.project.workspacePurpose,
    workKind: activeWork?.kind,
    novelProfile: activeWork?.novelProfile,
  })
  const selectedNodeIsAdoptedProse = selectedCandidate?.status === 'adopted' && selectedCandidate.domain?.kind === 'prose'
  const selectedNodeIsLiveChapterBinding = selectedNode?.binding?.mode === 'live'
  const canOpenChapterInEditor = Boolean(scope && canAuthor && longformMarkdownAdmitted && selectedNode && (selectedNodeIsAdoptedProse || selectedNodeIsLiveChapterBinding))
  const openChapterInEditor = async () => {
    if (!scope || !selectedNode || !activeWork) return
    setHandoffError('')
    try {
      // 跳转前先落盘待编辑，失败即阻断，不带着未保存草稿切章。
      await flushPendingEditsV1()
      const target = await resolveNodeAuthoringChapterHandoffV1({
        scope,
        project: props.project,
        work: activeWork,
        node: selectedNode,
        candidate: selectedCandidate ?? null,
      })
      navigate(target)
    } catch (cause) {
      setHandoffError(cause instanceof Error ? cause.message : String(cause))
    }
  }
  return <div data-node-pane={mobilePane} className="node-workspace flex h-[760px] min-h-[560px] max-h-[calc(100vh-180px)] flex-col overflow-hidden bg-bg-base">
    {!canAuthor && <p role="status" className="border-b border-border p-3 text-sm text-text-secondary">节点创作尚未开放；当前为只读查看，可恢复已保存结果和原回执。</p>}
    <header className="node-workspace-header flex min-h-12 shrink-0 items-center gap-2 border-b border-border bg-bg-surface px-3"><Workflow className="h-4 w-4 text-accent" /><input disabled={!canAuthor} aria-label="节点图名称" value={draft.name} onChange={event => { setDraft({ ...draft, name: event.target.value }); setDirty(true); dirtyRef.current = true }} className="node-flow-name w-56 rounded border border-transparent bg-transparent px-2 py-1 text-sm font-medium text-text-primary hover:border-border focus:border-accent focus:outline-none" /><span className="text-[10px] text-text-muted">{saving ? '保存中…' : dirty ? '待保存' : '已保存'}</span><div className="ml-auto flex items-center gap-2"><button type="button" disabled={!canAuthor} onClick={() => void save(true).catch(() => undefined)} className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs text-text-secondary hover:bg-bg-hover"><Save className="h-3.5 w-3.5" />保存</button>{isRunning ? <><button type="button" onClick={pauseRun} title="暂停运行" aria-label="暂停运行" className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-1.5 text-xs text-amber-800"><Pause className="h-3.5 w-3.5" />暂停</button><button type="button" onClick={cancelRun} title="取消运行" aria-label="取消运行" className="inline-flex items-center gap-1 rounded bg-error/10 px-2 py-1.5 text-xs text-error"><CircleStop className="h-3.5 w-3.5" />取消</button></> : run?.status === 'running' ? <button type="button" onClick={() => void recoverRun()} className="rounded bg-accent px-3 py-1.5 text-xs text-white">恢复已保存结果</button> : run?.status === 'paused' || run?.status === 'failed' ? <>{recoverableFieldPrefix && <button type="button" onClick={() => void recoverRun()} className="rounded bg-accent px-3 py-1.5 text-xs text-white">恢复已保存结果</button>}<button type="button" disabled={!canAuthor} onClick={() => void runGraph(undefined, 'resume')} className="inline-flex items-center gap-1 rounded bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"><RotateCcw className="h-3.5 w-3.5" />继续运行</button></> : <button type="button" disabled={!canAuthor} onClick={() => void runGraph()} className="inline-flex items-center gap-1 rounded bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"><Play className="h-3.5 w-3.5" />运行全部</button>}</div></header>
    <section className="flex flex-wrap items-center gap-1 border-b border-border bg-bg-surface px-3 py-1.5 text-[10px] text-text-muted"><button type="button" disabled={!canAuthor} title="选择官方模板" aria-label="选择官方模板" onClick={() => setShowTemplates(value => !value)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-text-secondary hover:bg-bg-hover"><LayoutTemplate className="h-3 w-3" />模板</button><button type="button" disabled={!canAuthor} title="自动布局" aria-label="自动布局" onClick={() => changeGraph(autoLayoutAuthoringGraph(graph))} className="inline-flex items-center gap-1 rounded px-2 py-1 text-text-secondary hover:bg-bg-hover"><LayoutDashboard className="h-3 w-3" />自动布局</button><button type="button" disabled={!canAuthor} title="复制选区" aria-label="复制选区" onClick={copySelection} className="inline-flex items-center gap-1 rounded px-2 py-1 text-text-secondary hover:bg-bg-hover"><Copy className="h-3 w-3" />复制</button><button type="button" disabled={!canAuthor} title="水平对齐" aria-label="水平对齐" onClick={() => alignSelection('y')} className="rounded p-1 text-text-secondary hover:bg-bg-hover"><AlignCenterHorizontal className="h-3 w-3" /></button><button type="button" disabled={!canAuthor} title="垂直对齐" aria-label="垂直对齐" onClick={() => alignSelection('x')} className="rounded p-1 text-text-secondary hover:bg-bg-hover"><AlignCenterVertical className="h-3 w-3" /></button><button type="button" disabled={!canAuthor} title="分组" aria-label="分组" onClick={groupSelection} className="inline-flex items-center gap-1 rounded px-2 py-1 text-text-secondary hover:bg-bg-hover"><Users className="h-3 w-3" />分组</button><div className="ml-auto flex items-center gap-1"><button type="button" aria-label="缩小画布" onClick={() => changeViewport({ ...graph, viewport: { ...graph.viewport, zoom: Math.max(0.3, Number((graph.viewport.zoom - 0.1).toFixed(1))) } })} className="rounded border border-border px-2 py-1">−</button><button type="button" aria-label="重置画布缩放" onClick={() => changeViewport({ ...graph, viewport: { ...graph.viewport, zoom: 1 } })} className="px-2">{Math.round(graph.viewport.zoom * 100)}%</button><button type="button" aria-label="放大画布" onClick={() => changeViewport({ ...graph, viewport: { ...graph.viewport, zoom: Math.min(2, Number((graph.viewport.zoom + 0.1).toFixed(1))) } })} className="rounded border border-border px-2 py-1">+</button></div><span>选中 {selectedNodeIds.length} · 节点 {graph.nodes.length} · 连线 {graph.edges.length} · 变更 {graphDiff.nodesChanged + graphDiff.nodesAdded + graphDiff.nodesRemoved + graphDiff.edgesAdded + graphDiff.edgesRemoved}</span>{showTemplates && <div className="absolute z-30 mt-32 grid w-80 gap-1 rounded border border-border bg-bg-surface p-2 shadow-xl sm:grid-cols-2">{AUTHORING_OFFICIAL_TEMPLATES.map(template => <button key={template.id} type="button" onClick={() => void applyOfficialTemplate(template.id)} className="rounded p-2 text-left hover:bg-bg-hover"><span className="block text-[10px] font-semibold text-text-primary">{template.name}</span><span className="mt-0.5 block text-[9px] text-text-muted">{template.description}</span></button>)}</div>}</section>
    {run?.status === 'running' && !isRunning && <p role="status" className="border-b border-border p-3 text-sm text-warning">上次运行中断。先恢复已保存结果，再决定是否继续；刷新不会重新调用模型。</p>}
    {saveError && <div role="alert" className="p-3 text-sm text-error">{saveError}<button type="button" onClick={() => void flushPendingEditsV1().catch(() => undefined)} className="ml-3 underline">重试保存</button></div>}
    <nav aria-label="节点工作区视图" className="node-pane-nav">{[['library', '节点库'], ['canvas', '画布'], ['inspector', '节点设置'], ['results', '候选与证据']].map(([key, label]) => <button key={key} type="button" aria-pressed={mobilePane === key} onClick={() => { setMobilePane(key); if (key === 'results') setShowRuns(true) }}>{label}</button>)}</nav>
    <div className="node-workspace-body flex min-h-0 flex-1"><div className="node-library flex w-60 shrink-0 flex-col border-r border-border bg-bg-surface"><div className="border-b border-border p-3"><div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-semibold tracking-wide text-text-muted">我的节点图</span><div className="flex items-center gap-1"><button type="button" disabled={!canAuthor} title="删除当前节点图" aria-label="删除当前节点图" onClick={() => void removeFlow()} className="rounded p-1 text-text-muted hover:bg-error/10 hover:text-error"><Trash2 className="h-3.5 w-3.5" /></button><button type="button" disabled={!canAuthor} title="从项目生成概览" aria-label="从项目生成概览" onClick={() => void createOverview()} className="rounded p-1 text-text-muted hover:bg-bg-hover"><LayoutTemplate className="h-3.5 w-3.5" /></button><button type="button" disabled={!canAuthor} title="新建节点图" aria-label="新建节点图" onClick={() => void createFlow()} className="rounded p-1 text-accent hover:bg-accent/10"><Plus className="h-3.5 w-3.5" /></button></div></div>{flows.map(flow => <button key={flow.id} type="button" onClick={() => void switchFlow(flow.id!)} className={`mb-1 w-full truncate rounded px-2 py-1.5 text-left text-[11px] ${flow.id === selectedFlowId ? 'bg-accent/15 text-accent' : 'text-text-secondary hover:bg-bg-hover'}`}>{flow.name}</button>)}</div><NodeLibrary readOnly={!canAuthor} graph={graph} onAdd={template => addTemplate(template)} onSelectNode={selectNode} /></div><div className="node-canvas relative flex min-w-0 flex-1"><AuthoringCanvas readOnly={!canAuthor} graph={graph} selectedNodeId={selectedNodeId} selectedNodeIds={selectedNodeSet} candidates={candidates} freshness={freshness} onSelectNode={selectNode} onSelectionChange={selectMany} onToggleFavorite={toggleFavorite} onChange={changeGraph} onBeginConnection={beginConnection} onCanvasConnection={openConnectionMenu} onAddTemplate={addTemplate} onCancelConnection={() => { setConnection(null); setMenu(null) }} onRemoveNode={removeNode} />{menu && <SmartConnectionMenu key={`${connection?.nodeId}:${connection?.portId}:${menu.x}:${menu.y}`} anchor={connection} position={menu} graph={graph} onPick={pickConnectionTemplate} onClose={() => { setConnection(null); setMenu(null) }} />}</div><div className="node-inspector"><NodeInspector readOnly={!canAuthor} qualityInputs={selectedNodeId ? snapshots[selectedNodeId]?.inputs ?? [] : []} qualityReady={Boolean(selectedNodeId && candidates[selectedNodeId]?.domain?.kind === 'quality-review' && freshness[selectedNodeId]?.status === 'fresh')} node={selectedNode} graph={graph} projectId={projectId} worldGroupId={props.worldGroupId} onChange={changeGraph} onRemove={() => selectedNode && removeNode(selectedNode.id)} onRun={nodeId => void runGraph(nodeId)} /></div></div>
    <section className="node-results shrink-0 border-t border-border bg-bg-surface">
      <button type="button" onClick={() => setShowRuns(value => !value)} className="flex h-9 w-full items-center gap-2 px-4 text-left text-[11px] text-text-secondary hover:bg-bg-hover">
        <History className="h-3.5 w-3.5" />
        <span>运行记录</span>
        <span className="text-text-muted">{run ? `${({ running: '运行中', completed: '候选已生成', paused: '已暂停', failed: '运行失败', cancelled: '已取消' }[run.status])} · ${new Date(run.startedAt).toLocaleString()}` : '尚未运行'}</span>
        <span className="ml-auto">{showRuns ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}</span>
      </button>
      <div className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-2 text-[10px] text-text-muted"><span>本次计划：常规 {selectedPlan?.estimatedAiCalls ?? executionEstimate?.estimatedAiCalls ?? '—'} 次，最多 {selectedPlan?.estimatedMaxAiCalls ?? executionEstimate?.estimatedMaxAiCalls ?? '—'} 次模型调用 · 最多 {(selectedPlan?.estimatedMaxOutputTokens ?? executionEstimate?.estimatedMaxOutputTokens ?? 0).toLocaleString()} 输出 tokens</span>{run && staleNodeIds.size > 0 && !isRunning && <button type="button" disabled={!canAuthor} onClick={() => void runGraph(undefined, 'stale')} className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-1 text-amber-800 hover:bg-amber-200"><RotateCcw className="h-3 w-3" />重跑 {staleNodeIds.size} 个过期节点</button>}<span className="ml-auto">保存差异：+{graphDiff.nodesAdded}/-{graphDiff.nodesRemoved} 节点 · +{graphDiff.edgesAdded}/-{graphDiff.edgesRemoved} 连线</span></div>
      {showRuns && (
        <div className="node-result-grid grid max-h-80 grid-cols-2 gap-0 overflow-y-auto border-t border-border">
          <div className="border-r border-border p-3">
            <div className="mb-2 flex items-center gap-1 text-[10px] font-semibold text-text-secondary"><Database className="h-3 w-3" />实际输入快照</div>
            {selectedSnapshot ? <><p className="text-[10px] text-text-muted">估算输入：{selectedSnapshot.totalTokens.toLocaleString()} tokens</p>{selectedSnapshot.inputs.map(input => <details key={`${input.sourceNodeId}:${input.targetPortId}`} className="mt-2 rounded border border-border bg-bg-base p-2"><summary className="cursor-pointer text-[10px]">{input.targetPortId} ← {input.sourceNodeId} · {input.tokens} tokens</summary><pre className="mt-2 max-h-24 overflow-auto whitespace-pre-wrap text-[9px] text-text-muted">{input.content}</pre></details>)}</> : <p className="text-[10px] text-text-muted">选择已运行节点查看它实际收到的输入。</p>}
          </div>
          <div className="p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold text-text-secondary">候选输出</span>
              <div className="flex items-center gap-2">
                {canOpenChapterInEditor && <button type="button" onClick={() => void openChapterInEditor()} className="rounded border border-accent px-2 py-1 text-[10px] font-medium text-accent hover:bg-accent/10">在正文编辑器打开</button>}
                {selectedCandidate?.variants && selectedCandidate.variants.length > 1 && (
                  <label className="flex items-center gap-1 text-[10px] text-text-muted">
                    <span>候选</span>
                    <select
                      aria-label="选择候选版本"
                      value={selectedVariantIndex}
                      disabled={isRunning || adopting || candidateReadOnly || selectedCandidate.status === 'adopted' || selectedCandidate.status === 'rejected'}
                      onChange={event => {
                        reviseCandidate(selectedCandidate.nodeId, { selectedVariantIndex: Number(event.target.value) })
                      }}
                      className="rounded border border-border bg-bg-base px-1 py-0.5 text-[10px] text-text-secondary"
                    >
                      {selectedCandidate.variants.map((_, index) => <option key={index} value={index}>版本 {index + 1}</option>)}
                    </select>
                  </label>
                )}
                {selectedCandidate && showCandidateAdoption && <button type="button" onClick={() => void adoptCandidate(selectedNodeId!)} disabled={(!canAuthor && !selectedAdoption?.completed) || isRunning || adopting || savedFieldReadOnly || selectedAdoption?.canContinue === false || selectedCandidate.status === 'adopted' || selectedCandidate.status === 'rejected' || (selectedCandidate.status === 'blocked' && !selectedCandidate.authorEditedAfterArtifact)} className="inline-flex items-center gap-1 rounded bg-accent px-2 py-1 text-[10px] font-medium text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"><Check className="h-3 w-3" />{adopting ? '处理中…' : selectedCandidate.status === 'rejected' ? '已拒绝' : selectedCandidate.status === 'adopted' ? '已采纳' : savedFieldReadOnly ? '只读核对' : selectedAdoption?.completed ? '恢复已完成采纳' : selectedAdoption?.locked ? '继续完成采纳' : selectedCandidate.status === 'blocked' && !selectedCandidate.authorEditedAfterArtifact ? '请先编辑' : selectedCandidate.authorEditedAfterArtifact ? '本地校验并采纳' : '确认采纳'}</button>}
                {selectedCandidate && selectedNode?.binding?.mode !== 'live' && selectedCandidate.status !== 'adopted' && selectedCandidate.status !== 'rejected' && <button type="button" disabled={isRunning || adopting || candidateReadOnly} onClick={() => void rejectCandidate(selectedCandidate.nodeId)} className="rounded border border-border px-3 py-1.5 text-xs">拒绝候选</button>}
              </div>
            </div>
            {selectedNodeId && freshness[selectedNodeId]?.status === 'stale' && <p role="status" className="mb-2 text-sm text-warning">输入或来源已变化；旧结果保留，请核对后重新运行。</p>}
            {handoffError && <p role="alert" className="mb-2 text-sm text-error">{handoffError}</p>}
            {selectedCandidate ? <>
              <p className="mb-2 text-xs text-text-secondary">{selectedNode?.binding?.mode === 'live' ? '当前资料的读取快照' : selectedCandidate.domain?.kind === 'quality-review' ? '阅读报告只读；在节点设置中打开问题与修订。' : selectedCandidate.domain?.kind === 'quality-revision' ? (selectedCandidate.status === 'adopted' ? '已写入作品；再次修改请生成新候选。' : selectedCandidate.status === 'rejected' ? '已拒绝；原稿保留。' : '范围修订候选只读；前后对照与复核在节点设置中。确认采纳后才写回。') : selectedCandidate.status === 'adopted' ? '已写入作品；再次修改请生成新候选。' : selectedCandidate.status === 'rejected' ? '已拒绝；保留原始证据，未写入作品。' : selectedAdoption ? selectedAdoption.message : savedFieldReadOnly ? '已保存候选只读核对；来源是否仍有效尚未核验，未写入作品。' : '候选尚未写入作品，修改会自动保存。'}</p>
              {selectedCandidate.errors?.length ? <div role="alert" className="mb-2 text-sm text-error">{selectedCandidate.errors.join('；')}</div> : null}
              <textarea aria-label="候选输出" value={selectedCandidate.output} readOnly={isRunning || adopting || candidateReadOnly || selectedNode?.binding?.mode === 'live' || (selectedCandidate.domain?.kind === 'quality-review' || selectedCandidate.domain?.kind === 'quality-revision') || selectedCandidate.status === 'adopted' || selectedCandidate.status === 'rejected'} onChange={event => reviseCandidate(selectedCandidate.nodeId, { output: event.target.value })} className="h-48 w-full resize-y rounded border border-border bg-bg-base p-3 text-sm leading-6 text-text-primary outline-none focus:border-accent" />
              {selectedArtifact && <>
                <CreativeArtifactSummary artifact={selectedArtifact} readOnly={candidateReadOnly} />
                {selectedCandidate.authorEditedAfterArtifact && <p className="mt-1 text-[9px] text-warning">{candidateReadOnly ? '上方证据对应模型原稿；当前内容已由作者修改，仅供只读核对。' : '上方证据对应模型原稿；当前内容已由作者修改，点击“本地校验并采纳”时会按正式领域合同重新验证，不会追加模型调用。'}</p>}
              </>}
              {selectedCandidate.variants && selectedCandidate.variants.length > 1 && (
                <details className="mt-2 rounded border border-border bg-bg-base">
                  <summary className="cursor-pointer px-2 py-1.5 text-[10px] font-medium text-text-secondary">展开原始候选对照（{selectedCandidate.variants.length} 个版本）</summary>
                  <div className="border-t border-border px-2 py-1.5 text-[9px] text-text-muted">
                    {compareCandidateVariants(selectedCandidate.output, selectedCandidate.variants).filter(diff => selectedCandidate.variants?.[diff.variantIndex] !== selectedCandidate.output).map(diff => <span key={diff.variantIndex} className="mr-3">版本 {diff.variantIndex + 1}：{diff.changedLines} 行变化（+{diff.addedLines}/-{diff.removedLines}）</span>)}
                  </div>
                  <div className="grid max-h-52 grid-cols-2 gap-2 overflow-y-auto border-t border-border p-2">
                    {selectedCandidate.variants.map((variant, index) => (
                      <article key={`${selectedCandidate.nodeId}:variant:${index}`} aria-label={candidateReadOnly ? `封存候选版本 ${index + 1}，只读` : undefined} className="min-w-0 rounded border border-border/70 bg-bg-surface p-2">
                        <p className="mb-1 text-[9px] font-semibold text-accent">版本 {index + 1}</p>
                        <pre className="max-h-36 overflow-auto whitespace-pre-wrap text-[9px] leading-4 text-text-secondary">{variant}</pre>
                        {candidateReadOnly && selectedCandidate.creativeArtifacts?.[index] && <><p className="mt-2 text-[9px] text-text-muted">当前只读；以下为该版本的原封存产物证据。</p><CreativeArtifactSummary artifact={selectedCandidate.creativeArtifacts[index]} readOnly={candidateReadOnly} /></>}
                      </article>
                    ))}
                  </div>
                </details>
              )}
            </> : <p className="text-[10px] text-text-muted">选择已运行节点查看候选输出。</p>}
          </div>
        </div>
      )}
    </section>
  </div>
}
