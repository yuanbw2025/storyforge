import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {getLang} from '../../i18n'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../i18n/project-copy'
import {localizeReferenceManifest} from './reference-copy'
import { db } from '../db/schema'
import { AUTHORING_NODE_BY_ID, defaultConfigForTemplate } from '../node-authoring/catalog'
import { emptyAuthoringGraph, type AuthoringNodeGraph } from '../node-authoring/contracts'
import { describeAuthoringGraphIssues, authoringGraphFailure } from '../node-authoring/graph'
import { assertOfficialAuthoringGraphUsesFormalActionsV1 } from '../node-authoring/domain-action-registry'
import { useNodeFlowStore, type NodeFlowWriteAuthority } from '../../stores/node-flow'
import { checkActiveProfile, matchesExtensionScope } from './store'
import type { ExtensionFlow, ExtensionReviewRequest } from './types'

export function extensionFlowPath(projectId: number): string {
  return `/workspace/${projectId}?module=visual-workflows&mode=nodes`
}

export function compileExtensionFlow(flow: ExtensionFlow): AuthoringNodeGraph {
  const graph = emptyAuthoringGraph()
  graph.nodes = flow.nodes.map((node, index) => {
    const template = AUTHORING_NODE_BY_ID.get(node.templateId)
    if (!template) throw ((sfErrorP07) => new SfProjectCopyError("/source_132f66d7c9ba735072a4eec0", `当前宿主不支持流程节点 ${sfErrorP07}`, {p0: sfErrorP07}))(`${(node.templateId)}`)
    // Portable templates cannot smuggle local record identities or provider secrets into a new work.
    for (const key of Object.keys(node.config)) {
      if (/(?:record|project|world|work|chapter|outline)(?:Id|Ids)$|api.?key|secret|access.?token|baseurl/i.test(key)) throw ((sfErrorP06) => new SfProjectCopyError("/source_4375110f74c3b3efb592f750", `流程模板不能携带本地绑定或连接设置：${sfErrorP06}`, {p0: sfErrorP06}))(`${(key)}`)
      const parameter = template.parameters?.find(parameter => parameter.key === key)
      if (!parameter) throw ((sfErrorP05, sfErrorP1) => new SfProjectCopyError("/source_608979bdf8d6e48ff4f50d2e", `节点 ${sfErrorP05} 未声明参数 ${sfErrorP1}`, {p0: sfErrorP05, p1: sfErrorP1}))(`${(node.templateId)}`, `${(key)}`)
      const value = node.config[key]
      if (parameter.type === 'number' && (typeof value !== 'number' || value < (parameter.min ?? -Infinity) || value > (parameter.max ?? Infinity))) throw ((sfErrorP04) => new SfProjectCopyError("/source_c52fa054c67ca1950988205c", `节点参数 ${sfErrorP04} 数值越界`, {p0: sfErrorP04}))(`${(key)}`)
      if (parameter.type === 'boolean' && typeof value !== 'boolean') throw ((sfErrorP03) => new SfProjectCopyError("/source_bcefb7ae7abb101591a09610", `节点参数 ${sfErrorP03} 需要布尔值`, {p0: sfErrorP03}))(`${(key)}`)
      if ((parameter.type === 'text' || parameter.type === 'select') && typeof value !== 'string') throw ((sfErrorP02) => new SfProjectCopyError("/source_53385fca91da1ef59badebe2", `节点参数 ${sfErrorP02} 需要文本`, {p0: sfErrorP02}))(`${(key)}`)
      if (parameter.type === 'select' && !parameter.options?.includes(String(value))) throw ((sfErrorP0) => new SfProjectCopyError("/source_c820dbc5492c0b39ff558579", `节点参数 ${sfErrorP0} 不是有效选项`, {p0: sfErrorP0}))(`${(key)}`)
    }
    return { id: node.id, templateId: node.templateId, templateVersion: template.version, title: template.label, x: 80 + index * 340, y: 120, config: { ...defaultConfigForTemplate(template), ...node.config }, inputs: structuredClone(template.inputs), outputs: structuredClone(template.outputs) }
  })
  graph.edges = flow.edges.map((edge, index) => ({ id: `plugin-edge-${index}`, sourceNodeId: edge.source, targetNodeId: edge.target, sourcePortId: edge.sourcePort, targetPortId: edge.targetPort, mapping: { mode: 'full', missingPolicy: 'block', refreshPolicy: 'live' } }))
  assertOfficialAuthoringGraphUsesFormalActionsV1({ templateId: flow.id, nodes: graph.nodes, catalog: AUTHORING_NODE_BY_ID })
  const issues = describeAuthoringGraphIssues(graph)
  if (issues.length) throw authoringGraphFailure(issues)
  return graph
}
export async function inspectExtensionFlow(request: ExtensionReviewRequest) {
  const locale = getLang()
  await prepareProjectCopyLocale(locale)
  const profile = await db.extensionProfiles.get(request.profileId ?? -1)
  if (request.kind !== 'workflow' || !profile || !matchesExtensionScope(profile, request.scope)
    || profile.digest !== request.digest || profile.pluginId !== request.pluginId) throw new SfProjectCopyError("/source_38d097398627fa5a26bcaf83", '插件流程版本已变化')
  await checkActiveProfile(profile)
  const [project, work] = await Promise.all([db.projects.get(profile.projectId), db.works.get(profile.workId ?? -1)])
  if (!project || !work || project.activeWorkId !== work.id || work.kind !== 'novel' || work.novelProfile !== 'long') throw new SfProjectCopyError("/source_db9290c2cdb2eb55bcdcec5c", '流程目前接入分步骤长篇，请先在长篇工作台切换到此作品')
  const contract = await db.extensionContracts.where('[profileId+digest]').equals([profile.id!, profile.digest]).first()
  const flow = contract && matchesExtensionScope(profile, contract) && contract.manifest.permissions.includes('flows')
    ? contract.manifest.flows?.find(flow => flow.id === request.flowId) : undefined
  if (!flow) throw new SfProjectCopyError("/source_a632c36bea16c7e378365f52", '插件流程契约不存在')
  const graph = compileExtensionFlow(flow)
  const copy = projectCopyTranslator(locale)
  const native = localizeReferenceManifest(contract!.manifest, copy).flows!.find(item => item.id === flow.id)!
  return { profile, flow: { ...flow, name: native.name }, graph,
    description: copy.text('/source_693fb7c28584430bcf9779f8', {
      p0: profile.pluginId, p1: profile.version, p2: profile.digest, p3: flow.id,
    }) }
}

/** A host confirmation creates an editable copy; model execution still requires the node workbench's Start action. */
export async function createExtensionFlow(request: ExtensionReviewRequest, authority?: NodeFlowWriteAuthority): Promise<number> {
  const { profile, flow, graph, description } = await inspectExtensionFlow(request)
  if (authority && (authority.scope.projectId !== profile.projectId || authority.scope.workId !== profile.workId)) {
    throw new SfProjectCopyError('/source_abe99dbb2ba80d8128e4b2f7', '插件流程与当前授权作品不匹配')
  }
  return useNodeFlowStore.getState().createFlow(profile.projectId, null, {
    name: flow.name,
    description,
    graph,
  }, authority)
}
