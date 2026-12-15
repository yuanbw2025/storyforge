import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { freezeWorldviewExpansionBaseV1, freezeWorldviewExpansionAuthorizationV1,
  materializeWorldviewExpansionV1 } from './worldview-expansion-contract'
import { parseWorldviewFieldCandidateDraftV2, type WorldviewFieldCopilotSnapshot } from './worldview-field-copilot'
import type { WorldviewFieldRootV2 } from './worldview-field-v2-contract'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { prepareWorldFieldGenerationLocale, worldFieldGenerationTranslator } from '../../i18n/world-field-generation'

/** Only new expand runs opt in. Older frozen roots keep their original codec. */
export function readWorldviewCandidateV2(root: WorldviewFieldRootV2, draft: string) {
  return parseWorldviewFieldCandidateDraftV2(draft, { preserveText: root.expansionPolicy === 'retain-original-v1' })
}

export async function freezeWorldviewExpansionRuntimeV1(root: WorldviewFieldRootV2, snapshot: WorldviewFieldCopilotSnapshot) {
  if (root.expansionPolicy !== 'retain-original-v1' || root.operation !== 'expand' || snapshot.id == null) {
    throw new SfProjectCopyError("/source_b3931e0509b7fdd5329e02db", '扩写增补缺少原运行与已冻结原文。')
  }
  // Pure protocol bounds only. Actual complete messages, anchors and output
  // go through the existing routed-model preflight; no character/token cap,
  // truncation, baseline compression or extra model call is introduced here.
  const bound = Number.MAX_SAFE_INTEGER
  const base = freezeWorldviewExpansionBaseV1({
    scope: { ...root.scope, worldGroupId: root.worldGroupId },
    source: { recordId: snapshot.id, serializedSnapshotHash: await sha256Text(snapshot.serialized) },
    field: root.task.targetField, value: snapshot.values[root.task.targetField],
    limits: { maxRawUtf16: bound, maxOperations: bound, maxResultUtf16: bound, maxLeafUtf16: bound },
  })
  const authorization = freezeWorldviewExpansionAuthorizationV1(base, {
    mode: 'insert-only', leaves: base.leaves.map(leaf => leaf.leaf), ranges: [],
    // Protocol nonempty-addition metric only, never the author's word goal.
    // The original TaskLengthPlan/observation remains the sole length policy.
    goal: { metric: 'non-whitespace-utf16-v1', scope: 'added', distribution: 'aggregate-selected-leaves', quantity: 1 },
  })
  return { base, authorization }
}

export async function worldviewExpansionOutputContractV1(root: WorldviewFieldRootV2, snapshot: WorldviewFieldCopilotSnapshot) {
  const locale = root.task.worldviewFieldPromptV2?.instructionLanguage?.locale ?? 'zh-CN'
  await prepareWorldFieldGenerationLocale(locale)
  const t = worldFieldGenerationTranslator(locale)
  const { base, authorization } = await freezeWorldviewExpansionRuntimeV1(root, snapshot)
  const anchors = base.leaves.map(({ leaf, segments }) => ({ leaf,
    segments: segments.map(({ id, index, from, to }) => ({ id, index, from, to })) }))
  return t('expansion_intro') + '\n'
    + JSON.stringify({ version: base.version, field: base.field, baseHash: base.baseHash, authorizationHash: authorization.authorizationHash, anchors }) + '\n'
    + t('expansion_format') + '\n'
    + JSON.stringify({ version: base.version, field: base.field, baseHash: base.baseHash,
      authorizationHash: authorization.authorizationHash, edits: [{ id: 'addition-1', kind: 'insert',
        leaf: base.leaves[0].leaf, segmentId: base.leaves[0].segments[base.leaves[0].segments.length - 1].id,
        side: 'after', order: 0, text: '\n' + t('expansion_example') }] })
}

export async function parseWorldviewResponseV2(root: WorldviewFieldRootV2, snapshot: WorldviewFieldCopilotSnapshot, raw: string) {
  if (root.expansionPolicy !== 'retain-original-v1') return { candidate: parseWorldviewFieldCandidateDraftV2(raw), expansion: null }
  const { base, authorization } = await freezeWorldviewExpansionRuntimeV1(root, snapshot)
  const expansion = materializeWorldviewExpansionV1(base, authorization, raw)
  // Same registered whole-field admission after deterministic derivation.
  const candidate = readWorldviewCandidateV2(root, JSON.stringify(expansion.candidate))
  return { candidate, expansion }
}
