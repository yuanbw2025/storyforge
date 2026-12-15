import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseAuthoringNodeSystemTextV1, parseAuthoringSystemTextRefV1 } from './system-text-contract'
import {
  AUTHORING_GRAPH_VERSION,
  emptyAuthoringGraph,
  isAuthoringSemantic,
  type AuthoringNodeGraph,
  type AuthoringNodeInstance,
  type AuthoringPortDefinition,
} from './contracts'

function assertObject(value: unknown, label: string | SfProjectCopyFragment): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ((sfErrorP08) => new SfProjectCopyError("/source_4a747097b1adff315666fc8a", `${sfErrorP08} 必须是对象。`, {p0: sfErrorP08}))(sfCopyParameter(label))
  }
}

function parseAuthoringPort(value: unknown, label: string | SfProjectCopyFragment): AuthoringPortDefinition {
  assertObject(value, label)
  if (typeof value.id !== 'string' || typeof value.label !== 'string') {
    throw ((sfErrorP07) => new SfProjectCopyError("/source_bf743e2b3d3f54fbcd6382c0", `${sfErrorP07} 缺少 ID 或名称。`, {p0: sfErrorP07}))(sfCopyParameter(label))
  }
  if (!isAuthoringSemantic(value.semantic)) throw ((sfErrorP06) => new SfProjectCopyError("/source_d0bb254e4644158b94b03368", `${sfErrorP06} 使用未知语义。`, {p0: sfErrorP06}))(sfCopyParameter(label))
  if (value.cardinality !== 'one' && value.cardinality !== 'many') throw ((sfErrorP05) => new SfProjectCopyError("/source_5b8360cc26b74f9e66538ff3", `${sfErrorP05} 基数无效。`, {p0: sfErrorP05}))(sfCopyParameter(label))
  if (!['canon', 'draft', 'candidate', 'control', 'any'].includes(String(value.state))) {
    throw ((sfErrorP04) => new SfProjectCopyError("/source_b2d6c8e904cf814e47ada693", `${sfErrorP04} 状态无效。`, {p0: sfErrorP04}))(sfCopyParameter(label))
  }
  return value as unknown as AuthoringPortDefinition
}

/** Decode only the current domain-node graph contract and reject every other shape. */
export function parseAuthoringGraph(value: string | null | undefined): AuthoringNodeGraph {
  if (!value?.trim()) return emptyAuthoringGraph()
  const parsed = JSON.parse(value) as unknown
  assertObject(parsed, new SfProjectCopyText("/source_76bb381c402dda47b4aea98a",'节点图'))
  if (parsed.version !== AUTHORING_GRAPH_VERSION) {
    throw ((sfErrorP03) => new SfProjectCopyError("/source_cc9120efbecfcd6d53f2647e", `不支持的节点图版本：${sfErrorP03}`, {p0: sfErrorP03}))(`${(String(parsed.version))}`)
  }
  if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
    throw new SfProjectCopyError("/source_2eaa263e0c7a86a71e7f43d4", '领域节点图缺少 nodes 或 edges。')
  }
  const viewport = parsed.viewport && typeof parsed.viewport === 'object'
    ? parsed.viewport as Record<string, unknown>
    : { x: 0, y: 0, zoom: 1 }
  return {
    version: AUTHORING_GRAPH_VERSION,
    nodes: parsed.nodes.map((raw, index) => {
      assertObject(raw, `nodes[${index}]`)
      if (
        typeof raw.id !== 'string'
        || typeof raw.templateId !== 'string'
        || typeof raw.title !== 'string'
        || typeof raw.x !== 'number'
        || typeof raw.y !== 'number'
        || !Array.isArray(raw.inputs)
        || !Array.isArray(raw.outputs)
      ) {
        throw ((sfErrorP02) => new SfProjectCopyError("/source_e115df2e94be2481c6d71799", `nodes[${sfErrorP02}] 结构无效。`, {p0: sfErrorP02}))(`${(index)}`)
      }
      const systemTextV1 = raw.systemTextV1 === undefined ? undefined : parseAuthoringNodeSystemTextV1(raw.systemTextV1)
      if (systemTextV1?.config?.request && (!raw.config || typeof raw.config !== 'object' || Array.isArray(raw.config)
        || typeof (raw.config as Record<string, unknown>).request !== 'string')) throw new Error('I18N_NODE_SYSTEM_TEXT_INVALID')
      return {
        ...raw,
        ...(systemTextV1 === undefined ? {} : { systemTextV1 }),
        templateVersion: 1,
        config: raw.config && typeof raw.config === 'object' && !Array.isArray(raw.config)
          ? raw.config as Record<string, unknown>
          : {},
        inputs: raw.inputs.map((port, portIndex) => parseAuthoringPort(port, `nodes[${index}].inputs[${portIndex}]`)),
        outputs: raw.outputs.map((port, portIndex) => parseAuthoringPort(port, `nodes[${index}].outputs[${portIndex}]`)),
      } as AuthoringNodeInstance
    }),
    edges: parsed.edges.map((raw, index) => {
      assertObject(raw, `edges[${index}]`)
      if (
        typeof raw.id !== 'string'
        || typeof raw.sourceNodeId !== 'string'
        || typeof raw.sourcePortId !== 'string'
        || typeof raw.targetNodeId !== 'string'
        || typeof raw.targetPortId !== 'string'
      ) {
        throw ((sfErrorP0) => new SfProjectCopyError("/source_1e74359f966117f2d7870c50", `edges[${sfErrorP0}] 结构无效。`, {p0: sfErrorP0}))(`${(index)}`)
      }
      return raw as unknown as AuthoringNodeGraph['edges'][number]
    }),
    viewport: {
      x: typeof viewport.x === 'number' ? viewport.x : 0,
      y: typeof viewport.y === 'number' ? viewport.y : 0,
      zoom: typeof viewport.zoom === 'number' ? viewport.zoom : 1,
    },
    groups: Array.isArray(parsed.groups) ? (parsed.groups as NonNullable<AuthoringNodeGraph['groups']>).map(group => {
      if (group?.systemTextV1 !== undefined) {
        if (typeof group.title !== 'string') throw new Error('I18N_NODE_SYSTEM_TEXT_INVALID')
        parseAuthoringSystemTextRefV1(group.systemTextV1)
      }
      return group
    }) : [],
  }
}
