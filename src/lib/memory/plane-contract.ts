import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import type { MemoryPlaneIdV1 } from '../types'

/**
 * MEMINT-0 boundary declaration, not a fourth data registry. Table lifecycle
 * continues to come exclusively from PROJECT_TABLES; this map only prevents a
 * memory consumer from treating evidence/cache/projection as Canon.
 */
export const MEMORY_PLANE_CONTRACT_V1 = {
  version: 1,
  planes: {
    'canon-authority': {
      authority: 'author-confirmed-domain-records',
      mutableBy: 'adopt-only',
      tableNames: [] as const,
    },
    'derived-narrative-memory': {
      authority: 'derived-rebuildable',
      mutableBy: 'deterministic-or-governed-rebuild',
      tableNames: [
        'retrievalChunks',
        'narrativeSummaryNodes',
        'referenceAnalysisRuns',
        'referenceChunkAnalysis',
        'referenceAnalysisSources',
        'aiUsageLog',
      ] as const,
    },
    'execution-evidence': {
      authority: 'immutable-ledger-evidence',
      mutableBy: 'harness-ledger',
      tableNames: [
        'agentConversations',
        'agentEvents',
        'agentRuns',
        'agentRunEvents',
        'agentRunCheckpoints',
        'agentRunArtifacts',
        'nodeFlows',
        'nodeRuns',
        'productRuntimeSessions',
        'productRuntimeEvents',
        'productRuntimeCheckpoints',
      ] as const,
    },
    'bounded-working-context': {
      authority: 'ephemeral-or-checkpointed-projection',
      mutableBy: 'context-gateway',
      tableNames: ['agentRunCheckpoints'] as const,
    },
    'projection-recovery': {
      authority: 'non-canon-projection',
      mutableBy: 'workspace-sync-or-recovery',
      tableNames: [
        'workspaceDocuments',
        'ownershipScopeChanges',
        'snapshots',
        'importSessions',
        'importJobs',
        'importLogs',
        'importFiles',
      ] as const,
    },
  },
} as const

const NON_CANON_TABLE_PLANES = new Map<string, MemoryPlaneIdV1>()
for (const [plane, declaration] of Object.entries(MEMORY_PLANE_CONTRACT_V1.planes)) {
  if (plane === 'canon-authority' || plane === 'bounded-working-context') continue
  for (const tableName of declaration.tableNames) {
    if (NON_CANON_TABLE_PLANES.has(tableName)) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_f2d3a04b9e83a877c15e82e1", `[memory-plane] ${sfErrorP03} 被分配到多个持久记忆平面`, {p0: sfErrorP03}))(`${(tableName)}`)
    }
    NON_CANON_TABLE_PLANES.set(tableName, plane as MemoryPlaneIdV1)
  }
}

/**
 * Classifies registered persistent tables without owning their lifecycle. A
 * table absent from the explicit non-Canon set remains domain authority only
 * if PROJECT_TABLES says it is project/world data.
 */
export function memoryPlaneForTableV1(tableName: string): MemoryPlaneIdV1 | null {
  const spec = REGISTRY_BY_NAME.get(tableName)
  if (!spec) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_6c5edf17cd008e4af6e05e35", `[memory-plane] 未登记 PROJECT_TABLES: ${sfErrorP02}`, {p0: sfErrorP02}))(`${(tableName)}`)
  }
  const explicit = NON_CANON_TABLE_PLANES.get(tableName)
  if (explicit) return explicit
  if (spec.owner === 'global') return null
  if (spec.owner === 'transient' || spec.owner === 'blob') return 'projection-recovery'
  return 'canon-authority'
}

export function assertMemoryPlaneContractV1(): void {
  for (const declaration of Object.values(MEMORY_PLANE_CONTRACT_V1.planes)) {
    for (const tableName of declaration.tableNames) {
      if (!REGISTRY_BY_NAME.has(tableName)) {
        throw ((sfErrorP0) => new SfProjectCopyError("/source_ca5132e74a4a74bcdcce01d3", `[memory-plane] 合同引用未登记表: ${sfErrorP0}`, {p0: sfErrorP0}))(`${(tableName)}`)
      }
    }
  }
  for (const tableName of REGISTRY_BY_NAME.keys()) memoryPlaneForTableV1(tableName)
}
