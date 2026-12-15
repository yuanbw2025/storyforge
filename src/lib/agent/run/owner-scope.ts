import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie from 'dexie'
import type { AgentRunContract, WorkspaceScope, WorldOwnerScope } from '../../types'
import { resolveScope, assertRecordInScope } from '../../workspace/scope'
import { resolveWorldAuthoringOwnershipV1 } from '../../workspace/ownership'
import { db } from '../../db/schema'
import { getAgentSkillV1 } from '../skill-registry'

export type AgentRunOwnerScopeV1 = WorldOwnerScope & { workId?: number }
export function isWorkAgentRunScopeV1(scope: AgentRunOwnerScopeV1): scope is WorkspaceScope {
  return scope.workId !== undefined
}
/** Return the existing native promise on Work paths; do not introduce an empty
 * async World check into caller-owned Work adoption transactions. */
export function resolveAgentRunOwnerScopeV1(scope: AgentRunOwnerScopeV1) {
  return isWorkAgentRunScopeV1(scope) ? resolveScope({ scope })
    : resolveWorldAuthoringOwnershipV1({ projectId: scope.projectId, worldId: scope.worldId }, Dexie.currentTransaction ?? undefined).then(value => value.scope)
}

// Narrow admission, not another Skill implementation. Definitions, read grants
// and writable fields are still resolved from the original Skill registry.
const WORLD_HISTORY_SKILLS = new Set([
  'world-origin.history-text', 'world-origin.history-events', 'world-origin.history-event-refine',
  'world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content', 'world-origin.history-keyword-refine',
  'world-origin.history-consult', 'world-origin.history-storm',
])

export function assertWorldHistoryRunContractV1(scope: WorldOwnerScope, contract: AgentRunContract): void {
  if (contract.version !== 1 || contract.scope.worldId !== scope.worldId || contract.scope.projectId !== scope.projectId
    || contract.scope.runtime || contract.scope.productProduction || contract.scope.chapterIds?.length || contract.scope.outlineNodeIds?.length
    || contract.ownership || !contract.executionBindings?.length) throw new SfProjectCopyError("/source_915c801aa8f062214b11b3e9", '[agent-run:world_scope] World 历史 Run 必须冻结真实 World 与历史 Skill，不能借用作品、实例或生产作用域')
  const skills = contract.executionBindings.map(binding => {
    if (!WORLD_HISTORY_SKILLS.has(binding.skillId)) throw new SfProjectCopyError("/source_6dc99612575f4927d19a5d90", '[agent-run:world_skill] World Run 目前只开放历史作者 Skill')
    return getAgentSkillV1(binding.skillId, 'world-origin')
  })
  const sources = new Set(skills.flatMap(skill => [...skill.contextSourceKeys, ...(skill.optionalContextSourceKeys ?? []), ...(skill.contextGateway?.providerSourceKeys ?? [])]))
  if (contract.permissions.contextSourceKeys.some(key => !sources.has(key))) throw new SfProjectCopyError("/source_097bbff6fd002f185de52f17", '[agent-run:world_sources] World 历史 Run 不得扩大 Skill 读取授权')
  for (const target of contract.permissions.writeTargets) {
    if (!['histories', 'historicalTimelineEvents', 'historicalKeywords', 'agentEvents'].includes(target.table)
      || !skills.some(skill => skill.writeTargets.some(grant => grant.table === target.table && target.fields.every(field => grant.fields.includes(field))))
      || (target.table === 'agentEvents' && (target.adoptionExtension !== 'history-keyword-suggestions-v1' || target.fields.length !== 0))
      || (target.table !== 'agentEvents' && target.adoptionExtension !== undefined && !(target.table === 'historicalKeywords' && target.adoptionExtension === 'history-keyword-refine-v1' && skills.some(skill => skill.id === 'world-origin.history-keyword-refine')))) {
      throw new SfProjectCopyError("/source_a3b645611ed7dc7091b2fa74", '[agent-run:world_writes] World 历史 Run 不得扩大历史字段或作者草稿的写授权')
    }
  }
}

export function assertWorldHistoryRunScopeV1(scope: WorldOwnerScope, contract: AgentRunContract) {
  assertWorldHistoryRunContractV1(scope, contract)
  return resolveWorldAuthoringOwnershipV1({ projectId: scope.projectId, worldId: scope.worldId }, Dexie.currentTransaction ?? undefined).then(({ project }) => {
    if (project.enableMultiWorld && contract.scope.worldGroupId === null) throw new SfProjectCopyError("/source_df677da69ee2fc05d35c66b3", '[agent-run:world_partition] 请选择具体历史分区')
    if (contract.scope.worldGroupId === null) return
    return db.worldGroups.get(contract.scope.worldGroupId).then(group => assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })).then(valid => {
      if (!valid) throw new SfProjectCopyError("/source_e659935990cfb57220751cc2", '[agent-run:world_partition] 历史 Run 分区不属于当前 World')
    })
  })
}
