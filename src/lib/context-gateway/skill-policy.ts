import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import type { ContextMaterialAllocationV2 } from '../types/agent-run'
import { hashCanonicalValue } from '../agent/run/hash'
import type { AgentSkillDefinitionV1 } from '../agent/skill-registry'
import { AGENT_TOOL_BY_NAME } from '../agent/tool-registry'
import { CONTEXT_SOURCE_BY_KEY } from '../registry/context-sources'
import type { ContextAccessPolicyV1, ContextResourceKind } from '../registry/types'
import { getContextSelectorPolicyV1 } from './selector'

export class ContextGatewaySkillPolicyErrorV1 extends SfNativeDiagnosticError {
  constructor(message: string | SfNativeDiagnosticFragment) {
    super(message, `[context-gateway-skill-policy] `)
    this.name = 'ContextGatewaySkillPolicyErrorV1'
  }
}

function fail(message: string | SfProjectCopyFragment): never {
  throw new ContextGatewaySkillPolicyErrorV1(message)
}

export function assertAgentSkillContextGatewayPolicyV1(
  skill: AgentSkillDefinitionV1,
): NonNullable<AgentSkillDefinitionV1['contextGateway']> {
  const gateway = skill.contextGateway
  if (!gateway) fail(((sfDetailP0)=>new SfProjectCopyText("/source_2b51fd8612927aa55aa59c00",`Skill ${sfDetailP0} 尚未声明 Context Gateway 权限`,{p0:sfDetailP0}))(sfCopyParameter(skill.id)))
  if (gateway.version !== 1 || gateway.rollout !== 'required') {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_a3fab6af27cf9cb192dcceb2",`Skill ${sfDetailP02} 的 Gateway version/rollout 无效`,{p0:sfDetailP02}))(sfCopyParameter(skill.id)))
  }
  const registeredTargets = new Set(skill.writeTargets.flatMap(target => (
    target.fields.map(field => `${target.table}.${field}`)
  )))
  if (
    gateway.requiredWriteTargets !== undefined
    && (
      !Array.isArray(gateway.requiredWriteTargets)
      || new Set(gateway.requiredWriteTargets).size !== gateway.requiredWriteTargets.length
      || gateway.requiredWriteTargets.some(target => !registeredTargets.has(target))
    )
  ) fail(((sfDetailP03)=>new SfProjectCopyText("/source_d96615b4743a3caa1690d96e",`Skill ${sfDetailP03} 的 Gateway requiredWriteTargets 必须是已登记且不重复的写目标`,{p0:sfDetailP03}))(sfCopyParameter(skill.id)))
  for (const sourceKey of gateway.providerSourceKeys) {
    if (!CONTEXT_SOURCE_BY_KEY.get(sourceKey)?.resources) fail(((sfDetailP04,sfDetailP1)=>new SfProjectCopyText("/source_143bbd57665959faaa75b9fe",`Skill ${sfDetailP04} 的 ${sfDetailP1} 未挂 Provider`,{p0:sfDetailP04,p1:sfDetailP1}))(sfCopyParameter(skill.id),sfCopyParameter(sourceKey)))
  }
  for (const name of gateway.additionalReadToolNames) {
    const tool = AGENT_TOOL_BY_NAME.get(name)
    if (!tool || tool.risk !== 'read' || ![
      'list_context_catalog', 'search_context', 'query_world_release', 'read_context_resource', 'read_original_evidence',
    ].includes(name)) {
      fail(((sfDetailP05,sfDetailP12)=>new SfProjectCopyText("/source_302164d187aaf875a7c2cc96",`Skill ${sfDetailP05} 未获 Gateway 工具 ${sfDetailP12}`,{p0:sfDetailP05,p1:sfDetailP12}))(sfCopyParameter(skill.id),sfCopyParameter(name)))
    }
  }
  return gateway
}

export function isContextGatewayRequiredForWriteTargetV1(
  skill: AgentSkillDefinitionV1,
  writeTarget?: string,
): boolean {
  const gateway = skill.contextGateway
  if (!gateway) return false
  if (gateway.rollout === 'required') return true
  return writeTarget != null && gateway.requiredWriteTargets?.includes(writeTarget) === true
}

export function createContextAccessPolicyFromSkillV1(
  skill: AgentSkillDefinitionV1,
): ContextAccessPolicyV1 {
  const gateway = assertAgentSkillContextGatewayPolicyV1(skill)
  return {
    version: 'context-access-policy-v1',
    policyId: `skill-${skill.id}-${skill.promptVersion}-gateway-v1`,
    // A provider may legitimately be empty in a new project. Mandatory evidence
    // is expressed by resource/target obligations, not provider presence.
    mandatorySourceKeys: [],
    allowedSourceKeys: [...gateway.providerSourceKeys],
    allowedResourceKinds: [...gateway.allowedResourceKinds],
    allowedDepths: [...gateway.allowedDepths],
    selectorPolicyId: getContextSelectorPolicyV1(skill.contextTaskKind).selectorPolicyId,
    maxReadCalls: gateway.maxReadCalls,
    ...(gateway.retrievalBudgetMode ? { retrievalBudgetMode: gateway.retrievalBudgetMode } : {}),
    maxRetrievedTokens: gateway.maxRetrievedTokens,
    allowOriginalRead: gateway.allowOriginalRead,
    candidateAccess: 'forbidden',
  }
}

/** Rebuild the exact runtime policy used by a Gateway execution. Callers may
 * only narrow the Skill-declared resource kinds; they cannot grant themselves
 * an undeclared kind. Adoption uses this same function so a legitimate
 * narrowed run is not mistaken for a policy change after refresh. */
export function createContextAccessPolicyForExecutionV1(
  skill: AgentSkillDefinitionV1,
  excludedResourceKinds: readonly ContextResourceKind[] = [],
): ContextAccessPolicyV1 {
  const declared = createContextAccessPolicyFromSkillV1(skill)
  const excluded = new Set(excludedResourceKinds)
  // Adjacent worlds are exposed only by the explicit channel task. Normal
  // worldview/character/story/prose work cannot gain one-hop access merely
  // because a world-link happens to exist in the catalog.
  if (skill.executionMode !== 'world-link-context') excluded.add('world-link')
  return {
    ...declared,
    allowedResourceKinds: declared.allowedResourceKinds.filter(kind => !excluded.has(kind)),
  }
}

export function contextGatewayAdditionalReadToolNamesForSkillV1(
  skill: AgentSkillDefinitionV1,
): readonly string[] {
  return [...assertAgentSkillContextGatewayPolicyV1(skill).additionalReadToolNames]
}

/** Same Skill permissions, finite captured material quantities. The material
 * digest is checked here; caller-supplied model-window flags confer no grant. */
export async function createContextAccessPolicyForExecutionV2(
  skill: AgentSkillDefinitionV1, material: ContextMaterialAllocationV2,
  excludedResourceKinds: readonly ContextResourceKind[] = [],
): Promise<ContextAccessPolicyV1> {
  if (!['world-origin.codex-extract.v2', 'world-origin.worldview-field.v2', 'prose.generate.v2', 'prose.continue.v2'].includes(skill.id) || skill.requestPolicy !== 'task-request-v2') fail(new SfProjectCopyText("/source_54249ef4b3287845d4f82ffa",'完整资料策略只适用于准确登记的新提取Skill'))
  const { allocationHash, ...body } = material
  if (body.version !== 'context-material-allocation-v2' || body.captureProtocolVersion !== 'registered-host-full-v2'
    || !Number.isSafeInteger(body.inputTokenForecast) || body.inputTokenForecast < 0
    || await hashCanonicalValue(body) !== allocationHash) fail(new SfProjectCopyText("/source_9dd24096261125eb5900efbb",'完整资料分配hash或数量无效'))
  const declared = createContextAccessPolicyForExecutionV1(skill, excludedResourceKinds)
  return { ...declared, maxRetrievedTokens: Math.max(1, body.inputTokenForecast) }
}
