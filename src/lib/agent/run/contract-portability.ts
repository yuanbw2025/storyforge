import { ProjectCopyText as SfForwardedCopy } from "../../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { AgentRunContract } from '../../types'
import { parseAgentRunContract } from './contract'
import { canonicalStringify, hashCanonicalValue } from './hash'

export interface PortableContractResultV1 {
  contract: AgentRunContract
  contractJson: string
  contractHash: string
}

type IdMaps = ReadonlyMap<string, ReadonlyMap<number, number>>

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_1c69d298daab53bf4c4b6ccc", `[agent-run-portability] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function parseContractJson(contractJson: unknown): AgentRunContract {
  if (typeof contractJson !== 'string') fail(new SfProjectCopyText("/source_950017a9d4a6f7da8502fbf9",'contractJson 不是字符串'))
  try {
    return parseAgentRunContract(JSON.parse(contractJson))
  } catch (error) {
    fail(error instanceof Error ? error.message : new SfForwardedCopy("/source_6e095a0a97f4cbfc7403e13f",'contractJson 无法解析'))
  }
}

function portableId(
  value: number,
  table: string,
  idMaps: IdMaps,
): number {
  const mapped = idMaps.get(table)?.get(value)
  if (mapped == null) fail(((sfDetailP0,sfDetailP1)=>new SfProjectCopyText("/source_df3ac6f445b0acc6b299b6f0",`${sfDetailP0} 本地主键 ${sfDetailP1} 不在项目导出快照中`,{p0:sfDetailP0,p1:sfDetailP1}))(sfCopyParameter(table),sfCopyParameter(value)))
  return mapped + 1
}

function reboundId(
  value: number,
  table: string,
  idMaps: IdMaps,
): number {
  const mapped = idMaps.get(table)?.get(value - 1)
  if (mapped == null) fail(((sfDetailP02,sfDetailP12)=>new SfProjectCopyText("/source_60f37dbb0acb1eaf1f19713b",`${sfDetailP02} 便携编号 ${sfDetailP12} 无法映射到导入项目`,{p0:sfDetailP02,p1:sfDetailP12}))(sfCopyParameter(table),sfCopyParameter(value)))
  return mapped
}

async function assertHash(contract: AgentRunContract, expectedHash: unknown): Promise<void> {
  if (typeof expectedHash !== 'string' || await hashCanonicalValue(contract) !== expectedHash) {
    fail(new SfProjectCopyText("/source_df7259d863a45c84378faa00",'contractHash 与 contractJson 不一致'))
  }
}

export async function portableizeAgentRunContractV1(input: {
  contractJson: unknown
  contractHash: unknown
  idMaps: IdMaps
}): Promise<PortableContractResultV1> {
  const source = parseContractJson(input.contractJson)
  await assertHash(source, input.contractHash)
  const contract = parseAgentRunContract({
    ...source,
    ...(source.ownership ? {
      ownership: {
        ...source.ownership,
        parentRunId: portableId(source.ownership.parentRunId, 'agentRuns', input.idMaps),
      },
    } : {}),
    ...(source.lineage ? {
      lineage: {
        parent: {
          ...source.lineage.parent,
          runId: portableId(source.lineage.parent.runId, 'agentRuns', input.idMaps),
        },
      },
    } : {}),
    scope: {
      ...source.scope,
      // Portable contract IDs are one-based so the strict V1 schema remains
      // valid inside the backup while never exposing a local database key.
      projectId: 1,
      ...(source.scope.worldId === undefined ? {} : { worldId: portableId(source.scope.worldId, 'worlds', input.idMaps) }),
      worldGroupId: source.scope.worldGroupId == null
        ? null
        : portableId(source.scope.worldGroupId, 'worldGroups', input.idMaps),
      chapterIds: source.scope.chapterIds?.map(id => portableId(id, 'chapters', input.idMaps)),
      outlineNodeIds: source.scope.outlineNodeIds?.map(id => portableId(id, 'outlineNodes', input.idMaps)),
      ...(source.scope.runtime ? {
        runtime: {
          ...source.scope.runtime,
          productRuntimeSessionId: portableId(
            source.scope.runtime.productRuntimeSessionId,
            'productRuntimeSessions',
            input.idMaps,
          ),
        },
      } : {}),
      ...(source.scope.productProduction ? {
        productProduction: {
          ...source.scope.productProduction,
          productBuildId: portableId(source.scope.productProduction.productBuildId, 'productBuilds', input.idMaps),
        },
      } : {}),
    },
  })
  const contractHash = await hashCanonicalValue(contract)
  return { contract, contractJson: canonicalStringify(contract), contractHash }
}

export async function rebindPortableAgentRunContractV1(input: {
  contractJson: unknown
  contractHash: unknown
  projectId: number
  idMaps: IdMaps
}): Promise<PortableContractResultV1> {
  const portable = parseContractJson(input.contractJson)
  await assertHash(portable, input.contractHash)
  if (portable.scope.projectId !== 1) fail(new SfProjectCopyText("/source_a404c789e68496ae3786d793",'便携 RunContract.projectId 必须为逻辑根 1'))
  const contract = parseAgentRunContract({
    ...portable,
    ...(portable.ownership ? {
      ownership: {
        ...portable.ownership,
        parentRunId: reboundId(portable.ownership.parentRunId, 'agentRuns', input.idMaps),
      },
    } : {}),
    ...(portable.lineage ? {
      lineage: {
        parent: {
          ...portable.lineage.parent,
          runId: reboundId(portable.lineage.parent.runId, 'agentRuns', input.idMaps),
        },
      },
    } : {}),
    scope: {
      ...portable.scope,
      ...(portable.scope.worldId === undefined ? {} : { worldId: reboundId(portable.scope.worldId, 'worlds', input.idMaps) }),
      projectId: input.projectId,
      worldGroupId: portable.scope.worldGroupId == null
        ? null
        : reboundId(portable.scope.worldGroupId, 'worldGroups', input.idMaps),
      chapterIds: portable.scope.chapterIds?.map(id => reboundId(id, 'chapters', input.idMaps)),
      outlineNodeIds: portable.scope.outlineNodeIds?.map(id => reboundId(id, 'outlineNodes', input.idMaps)),
      ...(portable.scope.runtime ? {
        runtime: {
          ...portable.scope.runtime,
          productRuntimeSessionId: reboundId(
            portable.scope.runtime.productRuntimeSessionId,
            'productRuntimeSessions',
            input.idMaps,
          ),
        },
      } : {}),
      ...(portable.scope.productProduction ? {
        productProduction: {
          ...portable.scope.productProduction,
          productBuildId: reboundId(portable.scope.productProduction.productBuildId, 'productBuilds', input.idMaps),
        },
      } : {}),
    },
  })
  const contractHash = await hashCanonicalValue(contract)
  return { contract, contractJson: canonicalStringify(contract), contractHash }
}
