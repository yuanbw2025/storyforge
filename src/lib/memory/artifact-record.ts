import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { hashCanonicalValue } from '../agent/run/hash'
import type {
  AgentRunArtifactRecordV1,
  ExactRunArtifactKindV1,
  ExactRunArtifactPruneReceiptV1,
} from '../types'
import { assertExactRunArtifactBodySafeV1 } from './evidence-policy'

const HASH = /^[a-f0-9]{64}$/
const KINDS = new Set<ExactRunArtifactKindV1>([
  'context-manifest', 'selector-result', 'context-packet', 'source-snapshot', 'tool-result', 'rendered-request', 'raw-response',
])

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_d7d3ae4bf355a83ea6c5e19c", `[agent-run-artifact:integrity] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function bytes(value: string): number {
  return new TextEncoder().encode(value).byteLength
}

export async function assertAgentRunArtifactRecordIntegrityV1(
  row: AgentRunArtifactRecordV1,
  options: { requireProjectId?: boolean } = {},
): Promise<void> {
  if ((options.requireProjectId ?? true) && (!Number.isSafeInteger(row.projectId) || row.projectId <= 0)) {
    fail(new SfProjectCopyText("/source_042786fbe6e981ff9ae279db",'projectId 非法'))
  }
  if (!KINDS.has(row.artifactKind) || !HASH.test(row.contentHash)) fail(new SfProjectCopyText("/source_76a4db0096104e1795c3d6a5",'identity 非法'))
  if (row.encoding !== 'utf-8' || !Number.isSafeInteger(row.byteLength) || row.byteLength < 0) {
    fail(new SfProjectCopyText("/source_cd07d7deaa1d41408ced6ab2",'encoding/byteLength 非法'))
  }
  if (row.retentionState === 'available') {
    if (typeof row.content !== 'string' || row.pruneReceiptJson != null || row.pruneReceiptHash != null) {
      fail(new SfProjectCopyText("/source_27f209123f7afefb7a06331d",'available artifact 的正文或 tombstone 状态非法'))
    }
    assertExactRunArtifactBodySafeV1({ artifactKind: row.artifactKind, body: row.content })
    try {
      assertExactRunArtifactBodySafeV1({ artifactKind: row.artifactKind, body: JSON.parse(row.content) })
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
    if (await sha256Text(row.content) !== row.contentHash || bytes(row.content) !== row.byteLength) {
      fail(new SfProjectCopyText("/source_445da062a3e44ee85debf617",'正文 hash/byteLength 不匹配'))
    }
    return
  }
  if (row.retentionState !== 'evidence-pruned' || row.content !== null
    || typeof row.pruneReceiptJson !== 'string' || !HASH.test(row.pruneReceiptHash ?? '')) {
    fail(new SfProjectCopyText("/source_47723926bf33cde74fcc69ae",'pruned artifact 缺少合法 tombstone'))
  }
  let receipt: ExactRunArtifactPruneReceiptV1
  try {
    receipt = JSON.parse(row.pruneReceiptJson) as ExactRunArtifactPruneReceiptV1
  } catch {
    fail(new SfProjectCopyText("/source_f080f3ee227ed48b0c4e15db",'prune receipt JSON 损坏'))
  }
  const { receiptHash, ...body } = receipt
  if (receipt.version !== 1 || receipt.state !== 'evidence-pruned'
    || receipt.artifactKind !== row.artifactKind || receipt.contentHash !== row.contentHash
    || receiptHash !== row.pruneReceiptHash || await hashCanonicalValue(body) !== receiptHash) {
    fail(new SfProjectCopyText("/source_dfbe013f40e967822d93b5cf",'prune receipt hash 或 identity 不匹配'))
  }
}
