import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { createNewBranchProjectionAuthorityV1 } from './runtime-new-branch-projection'
import { captureFormalRuntimeSourceRecordsV1, assertFormalRuntimeSourceRecordsUnchangedV1,
  verifyFormalRuntimeSourceV1, assertFormalRuntimeSourceUnchangedV1, type VerifiedFormalRuntimeSourceV1 } from './runtime-source-authority'
export { verifyFormalRuntimeSourceV1, assertFormalRuntimeSourceUnchangedV1, type VerifiedFormalRuntimeSourceV1 } from './runtime-source-authority'
import { bindPreparedProductRuntimeBranchLineageV1 } from './runtime-branch-lineage'
import { normalizeProductRuntimeCheckpointPurposeV1 } from "./runtime-checkpoint-purpose";
export { normalizeProductRuntimeCheckpointPurposeV1 } from "./runtime-checkpoint-purpose";
import { assertProductOwnedRuntimeInvariantsV1 } from './runtime-product-adapters'
/** Product-neutral session, event-log, checkpoint and projection infrastructure. */
import Dexie from "dexie";
import { createProductRuntimeHeadParsingV1 } from "./runtime-head-parsing";
import { assertProductReleaseUnchanged } from "./releases";
import { cascadeRegisteredReferences } from "../workspace/lifecycle";
import { resolveScope, scopeTransactionTables } from "../workspace/scope";
import { db } from "../db/schema";
import { evaluateNarrativeChoices, applyNarrativeChoiceEffects } from "./narrative-content";
import { normalizeProductRuntimeCommandIdV1 } from "./runtime-command-id";
import { assertProductRuntimeIntegerV1, isProductRuntimeJsonObjectV1, stableProductRuntimeJsonV1, type ProductRuntimeJsonObjectV1 } from "./runtime-values";
import { parseNarrativeCondition, parseNarrativeEffects, evaluateNarrativeCondition, applyNarrativeEffects } from "../narrative/blueprint";
import { runtimeInstanceTablesV1, transactionTablesForReferenceCascade } from "../registry/lifecycle";
import { type ProductRuntimeKind, type ProductRuntimeState, type FrozenNarrativeBeat, NARRATIVE_BEAT_KINDS, type FrozenNarrativeChoice, type ProductNarrativeRuntimeNodeSnapshot, NARRATIVE_NODE_KINDS, type ProductNarrativeRuntimeState, NARRATIVE_MODULE_KINDS, type NarrativeChoiceHistoryEntry, type RuntimeAttributes, type RuntimeEntityState, RUNTIME_ENTITY_KINDS, RUNTIME_LIFECYCLE_STATUSES, type RuntimeMemory, type ProductRuntimeEvent, PRODUCT_RUNTIME_EVENT_TYPES, type ProductRuntimeSession, PRODUCT_RUNTIME_KINDS, EMPTY_PRODUCT_RUNTIME_STATE, type AnyProductRuntimePackage, type ProductRuntimeEventType, type ProductRelease, type ProductRuntimeCheckpoint, type ProductRuntimeCheckpointPurposeV1 } from "../types";
import { verifyProductReleaseManifest, requirePlayableProductRuntimePackage } from "../product-production/runtime-package";
import { verifyProductRuntimeSource, verifyProductRuntimeSessionSourceV1 } from "../product-production/preview-source";
import { productRuntimeSourceSnapshotV2,
  runtimeSourceManifestFromReleaseV1 } from './runtime-source-manifest';
import { assertProductRuntimeSourceSnapshotV3 } from './runtime-source-branch';
import {
  applyProductOwnedRuntimeEventV1,
  assertProductNarrativeChoiceReadyV1,
  assertProductOwnedRuntimeNewWorkV1,
  assertFrozenProductRuntimeStateV1,
  cloneProductRuntimeBranchExtensionsV1,
  parseProductOwnedRuntimeStateV1,
  rebaseProductRuntimeStateForBranchV1,
  createProductOwnedBranchOriginV1,
  verifyProductOwnedBranchOriginV1,
  prepareProductRuntimeBranchIntentV1,
  type ProductRuntimeBranchIntentV1,
  prepareProductRuntimeStateForBranchV1,
  consumeProductRuntimeBranchPreparationV1,
  createProductOwnedRuntimeBranchV1,
  productRuntimeContentReaderV1,
} from "./runtime-product-adapters";
export type JsonObject = ProductRuntimeJsonObjectV1;
export const stableJson = stableProductRuntimeJsonV1;

export interface CreateProductRuntimeSessionInput {
  projectId: number;
  worldGroupId?: number | null;
  kind: ProductRuntimeKind;
  title: string;
  seed?: string;
  canonSnapshot?: unknown;
  initialState?: ProductRuntimeState;
}

export interface CreateReleasedProductRuntimeSessionInput extends CreateProductRuntimeSessionInput {
  worldId: number;
  workId: number;
  productReleaseId: number;
  /** New games must match the release entry state; validated branches preserve a replayed mid-game state. */
  origin: "release" | "branch";
}

export interface CreatePreviewProductRuntimeSessionInput extends CreateProductRuntimeSessionInput {
  worldId: number;
  workId: number;
  productBuildId: number;
  expectedPreviewHash: string;
  runtimeSourceHash: string;
  /** New previews start at entry; branches preserve an already replayed state. */
  origin: "preview" | "branch";
}

export const isObject = isProductRuntimeJsonObjectV1;

function parseJsonObject(value: string, label: string | SfProjectCopyFragment): JsonObject {
  try {
    const parsed = JSON.parse(value);
    if (!isObject(parsed)) throw ((sfErrorP033) => new SfProjectCopyError("/source_df5b7519044da2883ede1da2", `${sfErrorP033} 必须是 JSON 对象。`, {p0: sfErrorP033}))(sfCopyParameter(label));
    return parsed;
  } catch (error) {
    if (error instanceof Error && error.message.endsWith("必须是 JSON 对象。"))
      throw error;
    throw ((sfErrorP032) => new SfProjectCopyError("/source_0e6205d5f1e3deed28161931", `${sfErrorP032} 不是合法 JSON。`, {p0: sfErrorP032}))(sfCopyParameter(label));
  }
}

export const assertFiniteInteger = assertProductRuntimeIntegerV1;

function narrativeKeyArray(
  value: unknown,
  label: string | SfProjectCopyFragment,
  keys?: Set<string>,
  allowDuplicates = false,
): string[] {
  if (!Array.isArray(value)) throw ((sfErrorP031) => new SfProjectCopyError("/source_847a7971697d5adf3fe80b26", `${sfErrorP031} 必须是数组。`, {p0: sfErrorP031}))(sfCopyParameter(label));
  const result = value.map((item) => String(item).trim());
  if (
    result.some((item) => !item || item.length > 200) ||
    (!allowDuplicates && new Set(result).size !== result.length)
  ) {
    throw ((sfErrorP030) => new SfProjectCopyError("/source_07631e4bd43900fab1cc4926", `${sfErrorP030} 包含空值、超长值或重复值。`, {p0: sfErrorP030}))(sfCopyParameter(label));
  }
  if (keys && result.some((item) => !keys.has(item)))
    throw ((sfErrorP029) => new SfProjectCopyError("/source_9888da4e605695a592a87346", `${sfErrorP029} 引用了不存在的叙事节点。`, {p0: sfErrorP029}))(sfCopyParameter(label));
  return result;
}

function narrativeTextArray(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value)) throw ((sfErrorP028) => new SfProjectCopyError("/source_847a7971697d5adf3fe80b26", `${sfErrorP028} 必须是数组。`, {p0: sfErrorP028}))(sfCopyParameter(label));
  const result = value.map((item) => String(item).trim());
  if (
    result.some((item) => !item || item.length > 100) ||
    new Set(result).size !== result.length
  ) {
    throw ((sfErrorP027) => new SfProjectCopyError("/source_07631e4bd43900fab1cc4926", `${sfErrorP027} 包含空值、超长值或重复值。`, {p0: sfErrorP027}))(sfCopyParameter(label));
  }
  return result;
}

function parseFrozenNarrativeBeat(
  value: unknown,
  nodeKeys: Set<string>,
): FrozenNarrativeBeat {
  if (!isObject(value)) throw new SfProjectCopyError("/source_3dee0cdc24ed556fd2b813bb", "冻结 Beat 必须是对象。");
  const beatKey = String(value.beatKey ?? "").trim();
  const nodeKey = String(value.nodeKey ?? "").trim();
  const kind = String(value.kind ?? "");
  const speakerKey =
    value.speakerKey == null ? null : String(value.speakerKey).trim();
  const text = String(value.text ?? "");
  if (!beatKey || beatKey.length > 200 || !/^[a-zA-Z0-9._:-]+$/.test(beatKey))
    throw new SfProjectCopyError("/source_9766034cb15418c7b5125930", "冻结 Beat key 无效。");
  if (!nodeKeys.has(nodeKey))
    throw ((sfErrorP026) => new SfProjectCopyError("/source_87f4bbc9fb029b73d33b4acf", `冻结 Beat 节点不存在: ${sfErrorP026}`, {p0: sfErrorP026}))(`${(beatKey)}`);
  if (!NARRATIVE_BEAT_KINDS.includes(kind as FrozenNarrativeBeat["kind"]))
    throw ((sfErrorP025) => new SfProjectCopyError("/source_34ac8010639e217712a3369d", `冻结 Beat 类型无效: ${sfErrorP025}`, {p0: sfErrorP025}))(`${(beatKey)}`);
  if (kind === "dialogue" && !speakerKey)
    throw ((sfErrorP024) => new SfProjectCopyError("/source_f0a1f6c47c9b75abd81f9e08", `冻结对话 Beat 缺少 speaker: ${sfErrorP024}`, {p0: sfErrorP024}))(`${(beatKey)}`);
  if (!text.trim() || text.length > 40_000)
    throw ((sfErrorP023) => new SfProjectCopyError("/source_de5fcc0d683944e948617dda", `冻结 Beat 文本无效: ${sfErrorP023}`, {p0: sfErrorP023}))(`${(beatKey)}`);
  return {
    beatKey,
    nodeKey,
    kind: kind as FrozenNarrativeBeat["kind"],
    speakerKey,
    text,
    order: assertFiniteInteger(
      value.order,
      `${beatKey}.order`,
      -1_000_000,
      1_000_000,
    ),
  };
}

function parseFrozenNarrativeChoice(
  value: unknown,
  nodeKeys: Set<string>,
): FrozenNarrativeChoice {
  if (!isObject(value)) throw new SfProjectCopyError("/source_a9aa01c3078cc096a911b69c", "冻结 Choice 必须是对象。");
  const choiceKey = String(value.choiceKey ?? "").trim();
  const sourceNodeKey = String(value.sourceNodeKey ?? "").trim();
  const targetNodeKey = String(value.targetNodeKey ?? "").trim();
  const text = String(value.text ?? "");
  const description = String(value.description ?? "");
  const unavailableReason = String(value.unavailableReason ?? "");
  const displayConditionJson = String(value.displayConditionJson ?? "{}");
  const availableConditionJson = String(value.availableConditionJson ?? "{}");
  const effectsJson = String(value.effectsJson ?? "[]");
  if (
    !choiceKey ||
    choiceKey.length > 200 ||
    !/^[a-zA-Z0-9._:-]+$/.test(choiceKey)
  )
    throw new SfProjectCopyError("/source_302bbf2e483375fadcdf7097", "冻结 Choice key 无效。");
  if (!nodeKeys.has(sourceNodeKey) || !nodeKeys.has(targetNodeKey))
    throw ((sfErrorP022) => new SfProjectCopyError("/source_159eb36de11c4ec72e5b0157", `冻结 Choice 节点不存在: ${sfErrorP022}`, {p0: sfErrorP022}))(`${(choiceKey)}`);
  if (
    !text.trim() ||
    text.length > 4_000 ||
    description.length > 20_000 ||
    unavailableReason.length > 4_000
  ) {
    throw ((sfErrorP021) => new SfProjectCopyError("/source_f2c0223e215a7eb71ceb617e", `冻结 Choice 内容无效: ${sfErrorP021}`, {p0: sfErrorP021}))(`${(choiceKey)}`);
  }
  parseNarrativeCondition(displayConditionJson);
  parseNarrativeCondition(availableConditionJson);
  parseNarrativeEffects(effectsJson);
  const tags = narrativeTextArray(value.tags, sfCopyPath(["",".tags"],[sfCopyParameter(choiceKey)]));
  return {
    choiceKey,
    sourceNodeKey,
    text,
    description,
    unavailableReason,
    targetNodeKey,
    displayConditionJson,
    availableConditionJson,
    effectsJson,
    tags,
    order: assertFiniteInteger(
      value.order,
      `${choiceKey}.order`,
      -1_000_000,
      1_000_000,
    ),
  };
}

function parseProductNarrativeRuntimeNode(
  value: unknown,
): ProductNarrativeRuntimeNodeSnapshot {
  if (!isObject(value)) throw new SfProjectCopyError("/source_212c8259b68a87d28415d96b", "冻结叙事节点必须是对象。");
  const key = String(value.key ?? "").trim();
  const kind = String(value.kind ?? "");
  const title = String(value.title ?? "").trim();
  const summary = String(value.summary ?? "").trim();
  const conditionJson = String(value.conditionJson ?? "{}");
  const effectsJson = String(value.effectsJson ?? "[]");
  if (!key || key.length > 200 || !/^[a-zA-Z0-9._:-]+$/.test(key))
    throw new SfProjectCopyError("/source_5f4f83ea5a216bb474b4f305", "冻结叙事节点 key 无效。");
  if (
    !NARRATIVE_NODE_KINDS.includes(
      kind as (typeof NARRATIVE_NODE_KINDS)[number],
    )
  )
    throw ((sfErrorP020) => new SfProjectCopyError("/source_3ee4988fcf2f4ed33874e7ac", `冻结叙事节点类型无效: ${sfErrorP020}`, {p0: sfErrorP020}))(`${(kind)}`);
  if (!title || title.length > 500 || summary.length > 20_000)
    throw ((sfErrorP019) => new SfProjectCopyError("/source_9fd840cb6ff6fb9cfa54970a", `冻结叙事节点内容无效: ${sfErrorP019}`, {p0: sfErrorP019}))(`${(key)}`);
  parseNarrativeCondition(conditionJson);
  parseNarrativeEffects(effectsJson);
  return {
    key,
    kind: kind as ProductNarrativeRuntimeNodeSnapshot["kind"],
    title,
    summary,
    conditionJson,
    effectsJson,
    successorKeys: narrativeKeyArray(
      value.successorKeys,
      sfCopyPath(["",".successorKeys"],[sfCopyParameter(key)]),
    ),
  };
}

function parseProductNarrativeRuntimeState(
  value: unknown,
): ProductNarrativeRuntimeState | null {
  if (value == null) return null;
  if (
    !isObject(value) ||
    value.schema !== "storyforge.product-narrative-runtime" ||
    value.version !== 2
  ) {
    throw new SfProjectCopyError("/source_ab653296131da4c915eea93f", "不支持的冻结叙事状态。");
  }
  if (
    !Array.isArray(value.nodes) ||
    value.nodes.length === 0 ||
    value.nodes.length > 5_000
  ) {
    throw new SfProjectCopyError("/source_f2f919f6349d4f77c88dfada", "冻结叙事必须包含 1..5000 个节点。");
  }
  const nodes = value.nodes.map(parseProductNarrativeRuntimeNode);
  const keys = new Set(nodes.map((node) => node.key));
  if (keys.size !== nodes.length)
    throw new SfProjectCopyError("/source_779016d2a8111be7f5bcd7a8", "冻结叙事节点 key 不能重复。");
  for (const node of nodes) {
    if (node.successorKeys.some((key) => !keys.has(key)))
      throw ((sfErrorP018) => new SfProjectCopyError("/source_c4122bcf1115c266ee1ece07", `冻结叙事节点 ${sfErrorP018} 存在悬空后继。`, {p0: sfErrorP018}))(`${(node.key)}`);
  }
  const moduleKind = String(value.moduleKind ?? "");
  const moduleTitle = String(value.moduleTitle ?? "").trim();
  const sourceHash = String(value.sourceHash ?? "").trim();
  if (
    !NARRATIVE_MODULE_KINDS.includes(
      moduleKind as (typeof NARRATIVE_MODULE_KINDS)[number],
    )
  )
    throw new SfProjectCopyError("/source_4bc1a3574eb3b99119da7713", "冻结叙事模块类型无效。");
  if (
    !moduleTitle ||
    moduleTitle.length > 500 ||
    !sourceHash ||
    sourceHash.length > 128
  )
    throw new SfProjectCopyError("/source_498f9c11d11d286ca6b2e830", "冻结叙事模块身份无效。");
  const currentNodeKey =
    value.currentNodeKey == null ? null : String(value.currentNodeKey).trim();
  if (currentNodeKey != null && !keys.has(currentNodeKey))
    throw new SfProjectCopyError("/source_146c8bb4cd15ac1c7fa1aa59", "冻结叙事当前节点不存在。");
  if (!isObject(value.variables)) throw new SfProjectCopyError("/source_f8219d0192cdd84c5f9f10fe", "冻结叙事变量必须是对象。");
  if (typeof value.completed !== "boolean")
    throw new SfProjectCopyError("/source_cb696a46ef35581900dc42f2", "冻结叙事完成状态无效。");
  const common = {
    schema: "storyforge.product-narrative-runtime" as const,
    version: 2 as const,
    moduleKind: moduleKind as ProductNarrativeRuntimeState["moduleKind"],
    moduleTitle,
    sourceHash,
    nodes,
    currentNodeKey,
    visitedNodeKeys: narrativeKeyArray(
      value.visitedNodeKeys,
      new SfProjectCopyText("/source_959b759e04a0a5a702ea6ccc","叙事已访问节点"),
      keys,
      true,
    ),
    availableNodeKeys: narrativeKeyArray(
      value.availableNodeKeys,
      new SfProjectCopyText("/source_3830cdbd0bbd691017c53a40","叙事可选节点"),
      keys,
    ),
    variables: structuredClone(value.variables),
    completed: value.completed,
  };
  const contentHash = String(value.contentHash ?? "").trim();
  if (!/^[a-f0-9]{64}$/.test(contentHash))
    throw new SfProjectCopyError("/source_7d42042c79b7e5e330b5feb0", "冻结游戏发布身份无效。");
  if (!Array.isArray(value.beats) || value.beats.length > 50_000)
    throw new SfProjectCopyError("/source_8078f6dbb510988d9e2e8281", "冻结 Beat 列表无效。");
  if (!Array.isArray(value.choices) || value.choices.length > 50_000)
    throw new SfProjectCopyError("/source_7c7ce2f5e3ae85b8d30c4d49", "冻结 Choice 列表无效。");
  const beats = value.beats.map((beat) => parseFrozenNarrativeBeat(beat, keys));
  const choices = value.choices.map((choice) =>
    parseFrozenNarrativeChoice(choice, keys),
  );
  const choiceKeys = new Set(choices.map((choice) => choice.choiceKey));
  if (choiceKeys.size !== choices.length)
    throw new SfProjectCopyError("/source_d8fcd0283d2f80e385563d41", "冻结 Choice key 不能重复。");
  const visibleChoiceKeys = narrativeKeyArray(
    value.visibleChoiceKeys,
    new SfProjectCopyText("/source_f25f5241210736357aa3ac94","可见 Choice"),
  );
  const availableChoiceKeys = narrativeKeyArray(
    value.availableChoiceKeys,
    new SfProjectCopyText("/source_627b5031e0449dfc435e52a1","可用 Choice"),
  );
  if (
    visibleChoiceKeys.some((key) => !choiceKeys.has(key)) ||
    availableChoiceKeys.some((key) => !choiceKeys.has(key))
  ) {
    throw new SfProjectCopyError("/source_23bb4eb67b005846bed00604", "冻结叙事 Choice 状态引用不存在。");
  }
  if (availableChoiceKeys.some((key) => !visibleChoiceKeys.includes(key)))
    throw new SfProjectCopyError("/source_d13b69a28febb09d098e45c8", "可用 Choice 必须可见。");
  if (!Array.isArray(value.choiceHistory))
    throw new SfProjectCopyError("/source_3f01f67773829e867d86737a", "冻结叙事选择历史必须是数组。");
  const choiceHistory: NarrativeChoiceHistoryEntry[] = value.choiceHistory.map(
    (raw) => {
      if (!isObject(raw)) throw new SfProjectCopyError("/source_c5ee4f5d659048ba2a120196", "冻结叙事选择历史记录无效。");
      const choiceKey = String(raw.choiceKey ?? "").trim();
      const fromNodeKey = String(raw.fromNodeKey ?? "").trim();
      const toNodeKey = String(raw.toNodeKey ?? "").trim();
      if (
        !choiceKeys.has(choiceKey) ||
        !keys.has(fromNodeKey) ||
        !keys.has(toNodeKey)
      ) {
        throw new SfProjectCopyError("/source_529ad6c23d75b29f0ded39ad", "冻结叙事选择历史引用不存在。");
      }
      return {
        eventSequence: assertFiniteInteger(
          raw.eventSequence,
          new SfForwardedCopy("/source_2161acefe63d369fdeb8dd75","选择事件序号"),
          1,
          Number.MAX_SAFE_INTEGER,
        ),
        choiceKey,
        fromNodeKey,
        toNodeKey,
      };
    },
  );
  const endingKey =
    value.endingKey == null ? null : String(value.endingKey).trim();
  if (endingKey != null && !keys.has(endingKey))
    throw new SfProjectCopyError("/source_0ee49192c085fad5e2c25a63", "冻结叙事结局节点不存在。");
  const completedAtSequence =
    value.completedAtSequence == null
      ? null
      : assertFiniteInteger(
          value.completedAtSequence,
          new SfForwardedCopy("/source_f0f273ec552fd27fe48916fd","叙事完成事件序号"),
          0,
          Number.MAX_SAFE_INTEGER,
        );
  if (
    value.completed !== (endingKey != null) ||
    (value.completed && completedAtSequence == null)
  ) {
    throw new SfProjectCopyError("/source_b86147c074a28d23072ab327", "冻结叙事完成状态不一致。");
  }
  const lastEnteredNodeSequence =
    value.lastEnteredNodeSequence == null
      ? null
      : assertFiniteInteger(
          value.lastEnteredNodeSequence,
          new SfForwardedCopy("/source_e3e8f79537a0a81257bbb6d9","最后节点进入序号"),
          1,
          Number.MAX_SAFE_INTEGER,
        );
  const evaluations =
    currentNodeKey == null || value.completed
      ? []
      : evaluateNarrativeChoices(
          {
            ...common.variables,
            __visitedNodeKeys: common.visitedNodeKeys,
            __selectedChoiceKeys: choiceHistory.map((item) => item.choiceKey),
          },
          currentNodeKey,
          choices,
        );
  const expectedVisible = evaluations
    .filter((choice) => choice.visible)
    .map((choice) => choice.choiceKey);
  const expectedAvailable = evaluations
    .filter((choice) => choice.available)
    .map((choice) => choice.choiceKey);
  if (
    JSON.stringify(visibleChoiceKeys) !== JSON.stringify(expectedVisible) ||
    JSON.stringify(availableChoiceKeys) !== JSON.stringify(expectedAvailable)
  ) {
    throw new SfProjectCopyError("/source_ee7a066959d4b868a03fb753", "冻结叙事 Choice 投影与变量状态不一致。");
  }
  return {
    ...common,
    contentHash,
    beats,
    choices,
    visibleChoiceKeys,
    availableChoiceKeys,
    choiceHistory,
    endingKey,
    completedAtSequence,
    lastEnteredNodeSequence,
  };
}

export function enterFrozenNarrativeNode(
  narrative: ProductNarrativeRuntimeState,
  targetKey: string,
  options: {
    variables?: Record<string, unknown>;
    eventSequence?: number;
    selectedChoiceKey?: string;
  } = {},
): ProductNarrativeRuntimeState {
  const target = narrative.nodes.find((node) => node.key === targetKey);
  if (!target) throw ((sfErrorP017) => new SfProjectCopyError("/source_f6e1b08a9a4aeb5e8600dc69", `冻结叙事节点不存在: ${sfErrorP017}`, {p0: sfErrorP017}))(`${(targetKey)}`);
  const sourceVariables = options.variables ?? narrative.variables;
  const predicateVariables = {
    ...sourceVariables,
    __visitedNodeKeys: narrative.visitedNodeKeys,
    __selectedChoiceKeys: [
      ...(narrative.choiceHistory ?? []).map((item) => item.choiceKey),
      ...(options.selectedChoiceKey ? [options.selectedChoiceKey] : []),
    ],
  };
  if (
    !evaluateNarrativeCondition(
      parseNarrativeCondition(target.conditionJson),
      predicateVariables,
    )
  ) {
    throw ((sfErrorP016) => new SfProjectCopyError("/source_5877a42dcc0549d7b36820d1", `冻结叙事节点条件未满足: ${sfErrorP016}`, {p0: sfErrorP016}))(`${(targetKey)}`);
  }
  const variables = applyNarrativeEffects(
    parseNarrativeEffects(target.effectsJson),
    sourceVariables,
  );
  const choiceVariables = {
    ...variables,
    __visitedNodeKeys: [...narrative.visitedNodeKeys, targetKey],
    __selectedChoiceKeys: predicateVariables.__selectedChoiceKeys,
  };
  const completed = target.kind === "ending";
  const choiceEvaluations =
    narrative.version === 2 && !completed
      ? evaluateNarrativeChoices(
          choiceVariables,
          targetKey,
          narrative.choices ?? [],
        )
      : [];
  const availableNodeKeys =
    narrative.version === 2
      ? [
          ...new Set(
            choiceEvaluations
              .filter((choice) => choice.available)
              .map((choice) => choice.targetNodeKey),
          ),
        ]
      : target.successorKeys.filter((key) => {
          const node = narrative.nodes.find(
            (candidate) => candidate.key === key,
          )!;
          return evaluateNarrativeCondition(
            parseNarrativeCondition(node.conditionJson),
            variables,
          );
        });
  return {
    ...narrative,
    currentNodeKey: targetKey,
    visitedNodeKeys: [...narrative.visitedNodeKeys, targetKey],
    availableNodeKeys,
    variables,
    completed,
    ...(narrative.version === 2
      ? {
          visibleChoiceKeys: choiceEvaluations
            .filter((choice) => choice.visible)
            .map((choice) => choice.choiceKey),
          availableChoiceKeys: choiceEvaluations
            .filter((choice) => choice.available)
            .map((choice) => choice.choiceKey),
          endingKey: completed ? targetKey : null,
          completedAtSequence: completed
            ? (options.eventSequence ?? null)
            : null,
        }
      : {}),
  };
}

/**
 * Apply one choice with the exact same deterministic semantics used by the
 * persisted event reducer. Authoring preview reuses this helper but never
 * writes a session or an event.
 */
export function advanceFrozenNarrativeChoice(
  narrative: ProductNarrativeRuntimeState,
  choiceKey: string,
  eventSequence: number,
): ProductNarrativeRuntimeState {
  if (
    narrative.version !== 2 ||
    narrative.completed ||
    !narrative.currentNodeKey
  ) {
    throw new SfProjectCopyError("/source_ff5439f0179db5cf5ad38c50", "当前叙事没有可提交选择的内容。");
  }
  if (!narrative.availableChoiceKeys?.includes(choiceKey))
    throw new SfProjectCopyError("/source_3fc0b41a3abb6947ddf6a560", "所选 Choice 当前不可用。");
  const choice = narrative.choices?.find(
    (item) => item.choiceKey === choiceKey,
  );
  if (!choice || choice.sourceNodeKey !== narrative.currentNodeKey)
    throw new SfProjectCopyError("/source_429bf1d95e6f411ce9bbfb6a", "所选 Choice 不属于当前节点。");
  const fromNodeKey = narrative.currentNodeKey;
  const variables = applyNarrativeChoiceEffects(choice, narrative.variables);
  const entered = enterFrozenNarrativeNode(narrative, choice.targetNodeKey, {
    variables,
    eventSequence,
    selectedChoiceKey: choiceKey,
  });
  return {
    ...entered,
    choiceHistory: [
      ...(narrative.choiceHistory ?? []),
      {
        eventSequence,
        choiceKey,
        fromNodeKey,
        toNodeKey: choice.targetNodeKey,
      },
    ],
  };
}

function assertRuntimeAttributes(value: unknown): RuntimeAttributes {
  if (!isObject(value)) throw new SfProjectCopyError("/source_35f887d9d0080bc068bd6aef", "运行时 attributes 必须是对象。");
  const result: RuntimeAttributes = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!key.trim() || key.length > 80) throw new SfProjectCopyError("/source_00bf8b05c471e033c2f78a5f", "运行时属性键无效。");
    if (raw !== null && !["string", "number", "boolean"].includes(typeof raw)) {
      throw ((sfErrorP015) => new SfProjectCopyError("/source_7ac3e0a81911b663794e2b21", `运行时属性 ${sfErrorP015} 只能是标量。`, {p0: sfErrorP015}))(`${(key)}`);
    }
    if (typeof raw === "number" && !Number.isFinite(raw)) {
      throw ((sfErrorP014) => new SfProjectCopyError("/source_1482123cf5cbdc8a669ace79", `运行时属性 ${sfErrorP014} 不是有限数字。`, {p0: sfErrorP014}))(`${(key)}`);
    }
    result[key] = raw as RuntimeAttributes[string];
  }
  return result;
}

function assertRuntimeEntity(value: unknown): RuntimeEntityState {
  if (!isObject(value)) throw new SfProjectCopyError("/source_74dbbca05d0824fb2e7e611a", "运行时实体必须是对象。");
  const entityKey = String(value.entityKey ?? "").trim();
  const name = String(value.name ?? "").trim();
  const kind = String(value.kind ?? "");
  const lifecycleStatus = String(value.lifecycleStatus ?? "");
  if (!entityKey || entityKey.length > 160)
    throw new SfProjectCopyError("/source_d2933382d1d55d26e72e77f6", "运行时实体缺少有效 entityKey。");
  if (!name || name.length > 200) throw new SfProjectCopyError("/source_b505cf75b36c2663dbac774d", "运行时实体缺少有效名称。");
  if (!RUNTIME_ENTITY_KINDS.includes(kind as RuntimeEntityState["kind"])) {
    throw ((sfErrorP013) => new SfProjectCopyError("/source_3024ae5db5b01c45df839caf", `未知运行时实体类型: ${sfErrorP013}`, {p0: sfErrorP013}))(`${(kind)}`);
  }
  if (
    !RUNTIME_LIFECYCLE_STATUSES.includes(
      lifecycleStatus as RuntimeEntityState["lifecycleStatus"],
    )
  ) {
    throw ((sfErrorP012) => new SfProjectCopyError("/source_9a91544c5ad5dff0f856034a", `未知运行时生命周期: ${sfErrorP012}`, {p0: sfErrorP012}))(`${(lifecycleStatus)}`);
  }
  const sourceId =
    value.sourceId == null
      ? null
      : assertFiniteInteger(
          value.sourceId,
          "sourceId",
          1,
          Number.MAX_SAFE_INTEGER,
        );
  const locationKey =
    value.locationKey == null ? null : String(value.locationKey).trim() || null;
  return {
    entityKey,
    kind: kind as RuntimeEntityState["kind"],
    sourceId,
    name,
    locationKey,
    lifecycleStatus: lifecycleStatus as RuntimeEntityState["lifecycleStatus"],
    attributes: assertRuntimeAttributes(value.attributes ?? {}),
  };
}

function assertRuntimeMemory(value: unknown): RuntimeMemory {
  if (!isObject(value)) throw new SfProjectCopyError("/source_fdc73996dd9a752217794835", "运行时记忆必须是对象。");
  const id = String(value.id ?? "").trim();
  const subjectKey = String(value.subjectKey ?? "").trim();
  const content = String(value.content ?? "").trim();
  const status = String(value.status ?? "");
  if (!id || id.length > 160) throw new SfProjectCopyError("/source_c187368c294c7733ae1f39de", "运行时记忆缺少有效 id。");
  if (!subjectKey || subjectKey.length > 160)
    throw new SfProjectCopyError("/source_e925e1d3f4097ac792e647aa", "运行时记忆缺少主体。");
  if (!content || content.length > 4_000)
    throw new SfProjectCopyError("/source_a77f73182b1ddc125d5b7fc5", "运行时记忆内容无效。");
  if (!["known", "mistaken", "forgotten"].includes(status)) {
    throw ((sfErrorP011) => new SfProjectCopyError("/source_8a786f3f98a0a9b6cc4e5ec8", `未知运行时记忆状态: ${sfErrorP011}`, {p0: sfErrorP011}))(`${(status)}`);
  }
  return {
    id,
    subjectKey,
    content,
    status: status as RuntimeMemory["status"],
    sourceEventSequence: assertFiniteInteger(
      value.sourceEventSequence,
      "sourceEventSequence",
      1,
      Number.MAX_SAFE_INTEGER,
    ),
  };
}

export function parseProductRuntimeState(
  value: string | ProductRuntimeState,
): ProductRuntimeState {
  const parsed =
    typeof value === "string" ? parseJsonObject(value, new SfProjectCopyText("/source_74193c6157d2706e814e9d5d","运行时状态")) : value;
  if (parsed.version !== 1) throw new SfProjectCopyError("/source_ea424b882127eadc787f453b", "不支持的运行时状态版本。");
  const clock = assertFiniteInteger(
    parsed.clock,
    new SfForwardedCopy("/source_84e86fbf043e53b37b38466b","运行时时钟"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  const lastSequence = assertFiniteInteger(
    parsed.lastSequence,
    "lastSequence",
    0,
    Number.MAX_SAFE_INTEGER,
  );
  if (!isObject(parsed.entities))
    throw new SfProjectCopyError("/source_5ea059151ca08697a2401905", "运行时 entities 必须是对象。");
  const entities: Record<string, RuntimeEntityState> = {};
  for (const [key, raw] of Object.entries(parsed.entities)) {
    const entity = assertRuntimeEntity(raw);
    if (entity.entityKey !== key)
      throw ((sfErrorP010) => new SfProjectCopyError("/source_c98a2b3e6ac02f66d5c32a7b", `实体索引与 entityKey 不一致: ${sfErrorP010}`, {p0: sfErrorP010}))(`${(key)}`);
    entities[key] = entity;
  }
  if (!Array.isArray(parsed.memories))
    throw new SfProjectCopyError("/source_bcfb553d873915a2d3c7ce71", "运行时 memories 必须是数组。");
  if (!Array.isArray(parsed.narratives))
    throw new SfProjectCopyError("/source_cfe70d0df83c118ad3b66bb8", "运行时 narratives 必须是数组。");
  const memories = parsed.memories.map(assertRuntimeMemory);
  const narratives = parsed.narratives.map((raw) => {
    if (!isObject(raw)) throw new SfProjectCopyError("/source_c62efc5bfe4cf3ec600c3e01", "运行时叙事记录必须是对象。");
    const text = String(raw.text ?? "").trim();
    if (!text || text.length > 20_000) throw new SfProjectCopyError("/source_5075a8984ca642d926255d75", "运行时叙事文本无效。");
    return {
      eventSequence: assertFiniteInteger(
        raw.eventSequence,
        "narrative.eventSequence",
        1,
        Number.MAX_SAFE_INTEGER,
      ),
      text,
    };
  });
  return {
    version: 1,
    clock,
    entities,
    memories,
    narratives,
    narrative: parseProductNarrativeRuntimeState(parsed.narrative),
    ...parseProductOwnedRuntimeStateV1(parsed as ProductRuntimeState),
    lastSequence,
  };
}

export function cloneState(state: ProductRuntimeState): ProductRuntimeState {
  return structuredClone(state);
}

export function parseEventPayload(event: ProductRuntimeEvent): JsonObject {
  if (!PRODUCT_RUNTIME_EVENT_TYPES.includes(event.type)) {
    throw ((sfErrorP09) => new SfProjectCopyError("/source_d3dbd268745f30d9f37a1edc", `未知演化事件类型: ${sfErrorP09}`, {p0: sfErrorP09}))(`${(event.type)}`);
  }
  return parseJsonObject(event.payloadJson, ((sfDetailP0)=>new SfProjectCopyText("/source_85ad8b86d988da78de625702",`演化事件 ${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(event.type)));
}

function reduceProductRuntimeEvent(
  current: ProductRuntimeState,
  event: ProductRuntimeEvent,
  trustedMutableState: boolean,
): ProductRuntimeState {
  // Public single-event application remains immutable and validates its input.
  // replayProductRuntimeEvents owns a freshly parsed clone, so parsing and
  // cloning that entire state again for every event would make replay O(events
  // * state-size). Its private mutable path keeps the same event validation and
  // reducer logic while reducing an exclusively owned state in place.
  const state = trustedMutableState
    ? current
    : cloneState(parseProductRuntimeState(current));
  if (event.sequence !== state.lastSequence + 1) {
    throw ((sfErrorP08, sfErrorP12) => new SfProjectCopyError("/source_ea68d5101e56cefa45ec046b", `演化事件序号不连续: 期望 ${sfErrorP08}，收到 ${sfErrorP12}`, {p0: sfErrorP08, p1: sfErrorP12}))(`${(state.lastSequence + 1)}`, `${(event.sequence)}`);
  }
  const payload = parseEventPayload(event);
  const productState = applyProductOwnedRuntimeEventV1(state, event, payload);
  if (productState) { assertProductOwnedRuntimeInvariantsV1(productState); return productState; }
  switch (event.type) {
    case "time.advanced": {
      const amount = assertFiniteInteger(
        payload.amount,
        new SfForwardedCopy("/source_9103b2cb32738d005f86cd42","时间推进量"),
        1,
        1_000_000_000,
      );
      if (state.clock + amount > Number.MAX_SAFE_INTEGER)
        throw new SfProjectCopyError("/source_5bd86882f04db7530171021c", "运行时时钟溢出。");
      state.clock += amount;
      break;
    }
    case "entity.upserted": {
      const entity = assertRuntimeEntity(payload.entity);
      state.entities[entity.entityKey] = entity;
      break;
    }
    case "entity.patched": {
      const entityKey = String(payload.entityKey ?? "").trim();
      const existing = state.entities[entityKey];
      if (!existing) throw ((sfErrorP07) => new SfProjectCopyError("/source_ec957c41451d3148a4efd77a", `运行时实体不存在: ${sfErrorP07}`, {p0: sfErrorP07}))(`${(entityKey)}`);
      if (!isObject(payload.patch)) throw new SfProjectCopyError("/source_cc4961ed833f6871d65b58c4", "实体补丁必须是对象。");
      const allowed = new Set([
        "name",
        "locationKey",
        "lifecycleStatus",
        "attributes",
      ]);
      for (const key of Object.keys(payload.patch)) {
        if (!allowed.has(key)) throw ((sfErrorP06) => new SfProjectCopyError("/source_1b5f991e6eeeac46e2a9d409", `实体补丁禁止字段: ${sfErrorP06}`, {p0: sfErrorP06}))(`${(key)}`);
      }
      state.entities[entityKey] = assertRuntimeEntity({
        ...existing,
        ...payload.patch,
        entityKey,
        kind: existing.kind,
        sourceId: existing.sourceId,
        attributes:
          payload.patch.attributes == null
            ? existing.attributes
            : {
                ...existing.attributes,
                ...assertRuntimeAttributes(payload.patch.attributes),
              },
      });
      break;
    }
    case "entity.removed": {
      const entityKey = String(payload.entityKey ?? "").trim();
      if (!state.entities[entityKey])
        throw ((sfErrorP05) => new SfProjectCopyError("/source_ec957c41451d3148a4efd77a", `运行时实体不存在: ${sfErrorP05}`, {p0: sfErrorP05}))(`${(entityKey)}`);
      delete state.entities[entityKey];
      break;
    }
    case "memory.recorded": {
      const memory = assertRuntimeMemory(payload.memory);
      if (memory.sourceEventSequence !== event.sequence) {
        throw new SfProjectCopyError("/source_23a2744de88d9cf6bf4cf15d", "运行时记忆必须引用自身事件序号。");
      }
      const index = state.memories.findIndex((row) => row.id === memory.id);
      if (index >= 0) state.memories[index] = memory;
      else state.memories.push(memory);
      break;
    }
    case "narrative.recorded": {
      const text = String(payload.text ?? "").trim();
      if (!text || text.length > 20_000)
        throw new SfProjectCopyError("/source_5075a8984ca642d926255d75", "运行时叙事文本无效。");
      state.narratives.push({ eventSequence: event.sequence, text });
      break;
    }
    case "narrative.started": {
      const narrative = state.narrative;
      if (
        !narrative ||
        narrative.version !== 2 ||
        !narrative.currentNodeKey ||
        event.sequence !== 1
      ) {
        throw new SfProjectCopyError("/source_09057f145124fec24d575954", "ProductRelease 叙事启动事件无效。");
      }
      if (
        String(payload.entryNodeKey ?? "").trim() !==
          narrative.currentNodeKey ||
        String(payload.contentHash ?? "").trim() !== narrative.contentHash
      ) {
        throw new SfProjectCopyError("/source_2b82737490df5b043761b69f", "叙事启动事件与冻结发布不一致。");
      }
      break;
    }
    case "narrative.node.entered": {
      const narrative = state.narrative;
      if (!narrative || narrative.version !== 2 || !narrative.currentNodeKey) {
        throw new SfProjectCopyError("/source_6f16c3c65caea461f5a2f552", "ProductRelease 节点进入事件无效。");
      }
      const nodeKey = String(payload.nodeKey ?? "").trim();
      const causeSequence = assertFiniteInteger(
        payload.causeSequence,
        new SfForwardedCopy("/source_680ed295b2d7e599446872ae","节点进入原因序号"),
        1,
        event.sequence - 1,
      );
      if (nodeKey !== narrative.currentNodeKey)
        throw new SfProjectCopyError("/source_50b83c4be5d3489b02ab47a6", "节点进入事件与当前冻结节点不一致。");
      if (event.sequence !== causeSequence + 1)
        throw new SfProjectCopyError("/source_6515c84e4646a46076dc87aa", "节点进入事件没有紧随其状态变更。");
      if (
        causeSequence > 1 &&
        narrative.choiceHistory?.[narrative.choiceHistory.length - 1]
          ?.eventSequence !== causeSequence
      ) {
        throw new SfProjectCopyError("/source_ef62af6f6127440bbfeb30a8", "节点进入事件缺少对应的 Choice。");
      }
      narrative.lastEnteredNodeSequence = event.sequence;
      // A node may legally point back to itself. Narrative state records a new
      // visit even when the stable node key is unchanged, so AVG presentation
      // must also start that visit before its first Beat. Without this reset a
      // self-loop inherited the prior visit's currentBeatKey and skipped the
      // entire scene on replay and in the live player.
      if (state.presentation) {
        state.presentation.currentNodeKey = nodeKey;
        state.presentation.currentBeatKey = null;
      }
      break;
    }
    case "narrative.choice.committed": {
      const narrative = state.narrative;
      if (
        !narrative ||
        narrative.version !== 2 ||
        narrative.completed ||
        !narrative.currentNodeKey
      ) {
        throw new SfProjectCopyError("/source_28d0a410e92278a992573c55", "当前会话没有可提交选择的 ProductRelease 叙事。");
      }
      const commandId = String(payload.commandId ?? "").trim();
      const baseSequence = assertFiniteInteger(
        payload.baseSequence,
        new SfForwardedCopy("/source_8b1ab33252b2b74a11fde0be","选择基准序号"),
        0,
        Number.MAX_SAFE_INTEGER,
      );
      const baseStateHash = String(payload.baseStateHash ?? "").trim();
      const fromNodeKey = String(payload.fromNodeKey ?? "").trim();
      const choiceKey = String(payload.choiceKey ?? "").trim();
      const toNodeKey = String(payload.toNodeKey ?? "").trim();
      if (
        !commandId ||
        commandId.length > 200 ||
        !/^[a-zA-Z0-9._:-]+$/.test(commandId)
      )
        throw new SfProjectCopyError("/source_5b8ca3bcba9873e2183a387f", "选择 commandId 无效。");
      if (!/^[a-f0-9]{64}$/.test(baseStateHash))
        throw new SfProjectCopyError("/source_18852f94f5bcd5895485b34a", "选择 baseStateHash 无效。");
      if (baseSequence !== event.sequence - 1)
        throw new SfProjectCopyError("/source_436ac71548402acdf58fc549", "选择基准序号与事件位置不一致。");
      if (fromNodeKey !== narrative.currentNodeKey)
        throw new SfProjectCopyError("/source_7ef72735690b2c70fe2be3f6", "选择来源节点已变化。");
      if (!narrative.availableChoiceKeys?.includes(choiceKey))
        throw new SfProjectCopyError("/source_3fc0b41a3abb6947ddf6a560", "所选 Choice 当前不可用。");
      const choice = narrative.choices?.find(
        (item) => item.choiceKey === choiceKey,
      );
      if (
        !choice ||
        choice.sourceNodeKey !== fromNodeKey ||
        choice.targetNodeKey !== toNodeKey
      ) {
        throw new SfProjectCopyError("/source_fca664c138252f38693c1d08", "选择与冻结内容不一致。");
      }
      state.narrative = advanceFrozenNarrativeChoice(
        narrative,
        choiceKey,
        event.sequence,
      );
      break;
    }
    case "narrative.ending.reached": {
      const narrative = state.narrative;
      const endingKey = String(payload.endingKey ?? "").trim();
      const enteredSequence = assertFiniteInteger(
        payload.enteredSequence,
        new SfForwardedCopy("/source_fa33b6cba7f421d8fdedc3de","结局进入序号"),
        1,
        event.sequence - 1,
      );
      if (
        !narrative ||
        narrative.version !== 2 ||
        !narrative.completed ||
        narrative.currentNodeKey !== endingKey ||
        narrative.endingKey !== endingKey
      ) {
        throw new SfProjectCopyError("/source_9d24d1721cda12a9c3962e40", "结局事件与冻结叙事状态不一致。");
      }
      if (event.sequence !== enteredSequence + 1)
        throw new SfProjectCopyError("/source_49526642ec1cf619ef65a476", "结局事件没有紧随节点进入。");
      if (narrative.lastEnteredNodeSequence !== enteredSequence)
        throw new SfProjectCopyError("/source_0c8f02e301c52fffc8635b34", "结局事件引用的节点尚未正式进入。");
      narrative.completedAtSequence = event.sequence;
      break;
    }
  }
  state.lastSequence = event.sequence;
  assertProductOwnedRuntimeInvariantsV1(state);
  return state;
}

export function applyProductRuntimeEvent(
  current: ProductRuntimeState,
  event: ProductRuntimeEvent,
): ProductRuntimeState {
  return reduceProductRuntimeEvent(current, event, false);
}

interface VerifiedRuntimeReplayPrefixV1 {
  initialSource: string;
  eventSources: string[];
  state: ProductRuntimeState;
  retainedBytes: number;
}

// These values are private derivations of exact replay inputs, never a DB head.
// Limit both entry count and retained serialized UTF-16 input/state size.
const MAX_RUNTIME_REPLAY_PREFIX_BYTES_V1 = 12_000_000;
let verifiedRuntimeReplayPrefixesV1: VerifiedRuntimeReplayPrefixV1[] = [];

function runtimeReplaySnapshotSourceV1(value: unknown): string | null {
  try {
    let root = true;
    const source = JSON.stringify(value, function (key, entry: unknown) {
      const descriptor = root ? null : Object.getOwnPropertyDescriptor(this, key);
      const original = root ? value : descriptor?.value;
      root = false;
      if ((descriptor && !("value" in descriptor)) || !Object.is(original, entry)
        || Object.is(entry, -0)) throw new SfProjectCopyError("/source_af84c8f695106d82ded0de6f", "not a lossless JSON snapshot");
      const type = typeof entry;
      if (type === "undefined" || type === "function" || type === "symbol"
        || type === "bigint" || (type === "number" && !Number.isFinite(entry))) {
        throw new SfProjectCopyError("/source_e14eb9754cbbf7b171a0d6e5", "not a lossless JSON value");
      }
      if (entry !== null && type === "object") {
        const array = Array.isArray(entry);
        const prototype = Object.getPrototypeOf(entry);
        if ((!array && prototype !== Object.prototype && prototype !== null)
          || (array && prototype !== Array.prototype)
          || Object.getOwnPropertySymbols(entry).length > 0) throw new SfProjectCopyError("/source_22cd6bb4c2623cde0e50556e", "not plain JSON");
        for (const name of Object.getOwnPropertyNames(entry)) {
          if (array && name === "length") continue;
          if (array && (!/^(?:0|[1-9]\d*)$/.test(name)
            || Number(name) >= (entry as unknown[]).length)) throw new SfProjectCopyError("/source_5520b6a200036da39137e326", "not a JSON array index");
          const property = Object.getOwnPropertyDescriptor(entry, name)!;
          if (!("value" in property) || !property.enumerable) throw new SfProjectCopyError("/source_ecb7f3919827a48791935c36", "not a data snapshot");
        }
      }
      return entry;
    });
    return source.length <= 2_000_000 ? source : null;
  } catch { return null; }
}

export function replayProductRuntimeEvents(
  initialState: ProductRuntimeState,
  events: readonly ProductRuntimeEvent[],
  throughSequence = Number.MAX_SAFE_INTEGER,
): ProductRuntimeState {
  const parsedInitialState = parseProductRuntimeState(initialState);
  const ordered = [...events]
    .filter((event) => event.sequence <= throughSequence)
    .sort((a, b) => a.sequence - b.sequence);
  const initialSource = runtimeReplaySnapshotSourceV1(parsedInitialState);
  let reusable = initialSource !== null;
  const eventSources: string[] = [];
  let sourceBytes = 2 * (initialSource?.length ?? 0);
  for (const event of ordered) {
    if (!reusable) break;
    const source = runtimeReplaySnapshotSourceV1(event);
    if (source === null || sourceBytes + 2 * source.length > MAX_RUNTIME_REPLAY_PREFIX_BYTES_V1) {
      reusable = false;
      eventSources.length = 0;
      break;
    }
    sourceBytes += 2 * source.length;
    eventSources.push(source);
  }
  const prefix = reusable ? verifiedRuntimeReplayPrefixesV1
    .filter((entry) => entry.initialSource === initialSource
      && entry.eventSources.length <= eventSources.length
      && entry.eventSources.every((source, index) => source === eventSources[index]))
    .sort((a, b) => b.eventSources.length - a.eventSources.length)[0] : undefined;
  let state = cloneState(prefix?.state ?? parsedInitialState);
  // Replay the exact data snapshot that identifies the reusable prefix. Exotic
  // inputs retain the original full replay path and cannot seed this cache.
  for (let index = prefix?.eventSources.length ?? 0; index < ordered.length; index += 1) {
    const event = reusable ? JSON.parse(eventSources[index]) as ProductRuntimeEvent : ordered[index];
    state = reduceProductRuntimeEvent(state, event, true);
  }
  if (reusable && initialSource !== null) {
    const retainedBytes = 2 * (initialSource.length
      + eventSources.reduce((sum, source) => sum + source.length, 0)
      + JSON.stringify(state).length);
    if (retainedBytes <= MAX_RUNTIME_REPLAY_PREFIX_BYTES_V1) {
      const entry = { initialSource, eventSources, state: cloneState(state), retainedBytes };
      verifiedRuntimeReplayPrefixesV1 = [entry, ...verifiedRuntimeReplayPrefixesV1
        .filter((previous) => previous !== prefix
          || previous.eventSources.length !== eventSources.length)].slice(0, 3);
      while (verifiedRuntimeReplayPrefixesV1.reduce((sum, item) => sum + item.retainedBytes, 0)
        > MAX_RUNTIME_REPLAY_PREFIX_BYTES_V1) verifiedRuntimeReplayPrefixesV1.pop();
    }
  }
  return state;
}

/** Async callers can retain exact-input SHA-256 proofs instead of megabytes of
 * repeated event payloads. The shared cache keeps the same aggregate byte cap.
 * All mutable inputs are snapshotted before the first await; only those frozen
 * bytes are hashed and replayed. No persisted head is used as replay authority.
 */
export async function replayProductRuntimeEventsVerifiedAsyncV1(
  initialState: ProductRuntimeState,
  events: readonly ProductRuntimeEvent[],
  throughSequence = Number.MAX_SAFE_INTEGER,
): Promise<ProductRuntimeState> {
  const parsedInitialState = parseProductRuntimeState(initialState);
  const ordered = [...events].filter(event => event.sequence <= throughSequence)
    .sort((a, b) => a.sequence - b.sequence);
  const initialSnapshot = runtimeReplaySnapshotSourceV1(parsedInitialState);
  if (initialSnapshot === null) return replayProductRuntimeEvents(initialState, events, throughSequence);
  const snapshots: string[] = [];
  for (const event of ordered) {
    const source = runtimeReplaySnapshotSourceV1(event);
    if (source === null) return replayProductRuntimeEvents(initialState, events, throughSequence);
    snapshots.push(source);
  }
  const initialSource = `sha256:${await hashStateJson(initialSnapshot)}`;
  const eventSources: string[] = [];
  for (let offset = 0; offset < snapshots.length; offset += 8) {
    eventSources.push(...await Promise.all(snapshots.slice(offset, offset + 8)
      .map(source => hashStateJson(source))));
  }
  const prefix = verifiedRuntimeReplayPrefixesV1
    .filter(entry => entry.initialSource === initialSource
      && entry.eventSources.length <= eventSources.length
      && entry.eventSources.every((source, index) => source === eventSources[index]))
    .sort((a, b) => b.eventSources.length - a.eventSources.length)[0];
  let state = cloneState(prefix?.state ?? JSON.parse(initialSnapshot) as ProductRuntimeState);
  for (let index = prefix?.eventSources.length ?? 0; index < snapshots.length; index += 1) {
    state = reduceProductRuntimeEvent(state, JSON.parse(snapshots[index]) as ProductRuntimeEvent, true);
  }
  const retainedBytes = 2 * (initialSource.length
    + eventSources.reduce((sum, source) => sum + source.length, 0)
    + JSON.stringify(state).length);
  if (retainedBytes <= MAX_RUNTIME_REPLAY_PREFIX_BYTES_V1) {
    const entry = { initialSource, eventSources, state: cloneState(state), retainedBytes };
    verifiedRuntimeReplayPrefixesV1 = [entry, ...verifiedRuntimeReplayPrefixesV1
      .filter(previous => previous !== prefix
        || previous.eventSources.length !== eventSources.length)].slice(0, 3);
    while (verifiedRuntimeReplayPrefixesV1.reduce((sum, item) => sum + item.retainedBytes, 0)
      > MAX_RUNTIME_REPLAY_PREFIX_BYTES_V1) verifiedRuntimeReplayPrefixesV1.pop();
  }
  return state;
}

async function assertSessionWorkspace(input: {
  projectId: number;
}): Promise<void> {
  if (!(await db.projects.get(input.projectId)))
    throw new SfProjectCopyError("/source_c77eb4eebbb836ff0f0f2b69", "产品运行会话所属项目不存在。");
}

function defaultSeed(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

async function prepareProductRuntimeSessionRecord(
  input: CreateProductRuntimeSessionInput,
  binding: Pick<ProductRuntimeSession, "worldId" | "workId" | "runtimeSourceHash"> & (
    | { productReleaseId: number; productBuildId: null }
    | { productReleaseId: null; productBuildId: number }
  ),
  rulesetVersion: number,
): Promise<ProductRuntimeSession> {
  await assertSessionWorkspace(input);
  if (!PRODUCT_RUNTIME_KINDS.includes(input.kind))
    throw new SfProjectCopyError("/source_85114dc3a21bb55569c64294", "未知产品运行会话类型。");
  const title = input.title.trim();
  if (!title || title.length > 200) throw new SfProjectCopyError("/source_9d91d5ecc6e5ddc60d6dd885", "产品运行会话标题无效。");
  const initialState = parseProductRuntimeState(
    input.initialState ?? EMPTY_PRODUCT_RUNTIME_STATE,
  );
  if (initialState.lastSequence !== 0)
    throw new SfProjectCopyError("/source_317884a530cae81b9356f313", "ProductRuntime 初始状态 lastSequence 必须为 0。");
  const canonSnapshot = input.canonSnapshot ?? { version: 1, sources: [] };
  if (!isObject(canonSnapshot)) throw new SfProjectCopyError("/source_eef6b121f3984bbee4ad8b37", "Canon 冻结快照必须是对象。");
  const now = Date.now();
  const initialStateJson = JSON.stringify(initialState);
  const session: ProductRuntimeSession = {
    projectId: input.projectId,
    worldGroupId: input.worldGroupId ?? null,
    kind: input.kind,
    title,
    status: "active",
    rulesetVersion,
    seed: input.seed?.trim() || defaultSeed(),
    canonSnapshotJson: JSON.stringify(canonSnapshot),
    initialStateJson,
    runtimeHeadSequence: 0,
    runtimeHeadStateJson: initialStateJson,
    runtimeHeadStateHash: await hashStateJson(initialStateJson),
    parentSessionId: null,
    parentThroughSequence: null,
    createdAt: now,
    updatedAt: now,
    ...binding,
  };
  return session;
}

const preparedProductRuntimeSessionsV1 = new WeakMap<object, string>();
const preparedTextOpenWorldSourcesV1 = new WeakMap<object, VerifiedFormalRuntimeSourceV1['source']>();

/**
 * Prepares and cryptographically verifies a Release-owned session before its
 * caller opens the atomic session/event transaction. No WebCrypto work is left
 * for the commit phase.
 */
async function assertNewProductRuntimeBranchOrigin(
  input: CreateProductRuntimeSessionInput & { origin: 'release' | 'preview' | 'branch' }, runtimeSourceHash: string,
): Promise<void> {
  if (input.kind !== 'avg') return;
  const branchOrigin = await verifyProductOwnedBranchOriginV1({
    kind: input.kind, initialState: input.initialState,
    canonSnapshotJson: stableJson(input.canonSnapshot ?? { version: 1, sources: [] }), runtimeSourceHash,
  });
  const native = input.initialState?.avgRules != null || input.initialState?.avgReading != null;
  if (branchOrigin && (input.origin !== 'branch' || !native)) throw new SfProjectCopyError("/source_b64acda23bd74c1f3c3b132d", '[avg-branch-origin] 新游戏不能携带分支记录');
  if (native && input.origin === 'branch' && !branchOrigin) throw new SfProjectCopyError("/source_d033dac004c7395222ae42d8", '[avg-branch-origin] 新分支缺少来源记录');
}

export async function prepareReleasedProductRuntimeSessionRecordV1(
  input: CreateReleasedProductRuntimeSessionInput,
  branchLineage?: { parentSessionId: number; parentThroughSequence: number },
): Promise<ProductRuntimeSession> {
  if (input.kind === 'text-open-world') {
    input = structuredClone(input);
    branchLineage = branchLineage && { ...branchLineage };
  }
  const reader = productRuntimeContentReaderV1(input.kind);
  const productRelease = reader
    ? await assertProductReleaseUnchanged(input.productReleaseId, reader)
    : await assertProductReleaseUnchanged(input.productReleaseId);
  if (
    productRelease.projectId !== input.projectId ||
    productRelease.worldId !== input.worldId ||
    productRelease.workId !== input.workId
  ) {
    throw new SfProjectCopyError("/source_8c821119e2b7fd079811099e", "上层产品的 ProductRelease 绑定无效。");
  }
  const manifest = await verifyProductReleaseManifest(productRelease.manifestJson, reader);
  const runtimePackage = requirePlayableProductRuntimePackage(manifest.runtimePackage);
  assertProductOwnedRuntimeNewWorkV1(runtimePackage, '创建新游戏或运行分支');
  if (input.origin === 'branch') await consumeProductRuntimeBranchPreparationV1(input.kind, input.initialState, manifest.packageHash);
  const sourceManifest = await runtimeSourceManifestFromReleaseV1(manifest);
  assertFrozenRuntimePackageSessionV1({
    session: input,
    runtimePackage,
    runtimeSourceHash: manifest.packageHash,
    origin: input.origin,
  });
  await assertNewProductRuntimeBranchOrigin(input, manifest.packageHash);
  const session = await prepareProductRuntimeSessionRecord({ ...input,
    ...(sourceManifest && !(input.kind === 'avg' && input.origin === 'branch')
      ? { canonSnapshot: productRuntimeSourceSnapshotV2(sourceManifest) } : {}),
  }, {
    worldId: input.worldId,
    workId: input.workId,
    productReleaseId: input.productReleaseId,
    productBuildId: null,
    runtimeSourceHash: manifest.packageHash,
  }, runtimePackage.definition.rulesetVersion);
  await bindPreparedProductRuntimeBranchLineageV1(session, input.origin, branchLineage);
  await assertProductRuntimeSourceSnapshotV3({ session, manifest: sourceManifest });
  preparedProductRuntimeSessionsV1.set(session, stableJson(session));
  if (runtimePackage.productType === 'text-open-world') {
    preparedTextOpenWorldSourcesV1.set(session, {
      kind: 'release', release: productRelease as ProductRelease & { id: number },
    });
  }
  return session;
}

/** Prepare a governed Build-preview session before the atomic commit phase. */
export async function preparePreviewProductRuntimeSessionRecordV1(
  input: CreatePreviewProductRuntimeSessionInput,
  branchLineage?: { parentSessionId: number; parentThroughSequence: number },
): Promise<ProductRuntimeSession> {
  if (input.kind === 'text-open-world') {
    input = structuredClone(input);
    branchLineage = branchLineage && { ...branchLineage };
  }
  const source = input.kind === 'text-open-world'
    ? await captureFormalRuntimeSourceRecordsV1({ productReleaseId: null, productBuildId: input.productBuildId }) : null;
  const verified = await verifyProductRuntimeSource({
    scope: {
      projectId: input.projectId,
      worldId: input.worldId,
      workId: input.workId,
    },
    source: {
      kind: "build",
      productBuildId: input.productBuildId,
      expectedPreviewHash: input.expectedPreviewHash,
    },
    ...productRuntimeContentReaderV1(input.kind),
  });
  if (verified.runtimeSourceHash !== input.runtimeSourceHash) {
    throw new SfProjectCopyError("/source_0bd05b09a076ae4adc70fcdc", "上层产品的 Build Preview 冻结绑定无效。");
  }
  assertProductOwnedRuntimeNewWorkV1(verified.runtimePackage, '创建新试玩或运行分支');
  const sourceBuild = source?.kind === 'build' ? source.build : null;
  if (verified.runtimePackage.productType === 'text-open-world'
    && (!sourceBuild || sourceBuild.packageHash !== verified.runtimeSourceHash
      || sourceBuild.previewHash !== input.expectedPreviewHash)) {
    throw new SfProjectCopyError("/source_7a7f9204971cce9826158ff4", '[product-runtime] 文字开放世界试玩来源在准备期间发生变化。');
  }
  if (source) await assertFormalRuntimeSourceRecordsUnchangedV1(source);
  if (input.origin === 'branch') await consumeProductRuntimeBranchPreparationV1(input.kind, input.initialState, verified.runtimeSourceHash);
  assertFrozenRuntimePackageSessionV1({
    session: input,
    runtimePackage: verified.runtimePackage,
    runtimeSourceHash: verified.runtimeSourceHash,
    origin: input.origin,
  });
  await assertNewProductRuntimeBranchOrigin(input, verified.runtimeSourceHash);
  const session = await prepareProductRuntimeSessionRecord({ ...input,
    ...(verified.sourceManifest && !(input.kind === 'avg' && input.origin === 'branch')
      ? { canonSnapshot: productRuntimeSourceSnapshotV2(verified.sourceManifest) } : {}),
  }, {
    worldId: input.worldId,
    workId: input.workId,
    productReleaseId: null,
    productBuildId: input.productBuildId,
    runtimeSourceHash: verified.runtimeSourceHash,
  }, verified.runtimePackage.definition.rulesetVersion);
  await bindPreparedProductRuntimeBranchLineageV1(session, input.origin, branchLineage);
  await assertProductRuntimeSourceSnapshotV3({ session, manifest: verified.sourceManifest });
  preparedProductRuntimeSessionsV1.set(session, stableJson(session));
  if (source) preparedTextOpenWorldSourcesV1.set(session, source);
  return session;
}

const newBranchProjectionAuthorityV1 = createNewBranchProjectionAuthorityV1({
  parseState: parseProductRuntimeState, hashStateJson, readLatestSequence: readLatestSessionEventSequenceV1,
  update: (id, projection) => db.productRuntimeSessions.update(id, projection),
});
export const finalizeInsertedRuntimeBranchProjectionV1 = newBranchProjectionAuthorityV1.finalize;

/** Commit-only half of the formal session boundary. */
export async function insertPreparedProductRuntimeSessionV1(
  session: ProductRuntimeSession,
): Promise<ProductRuntimeSession> {
  if (session.id != null || preparedProductRuntimeSessionsV1.get(session) !== stableJson(session)) {
    throw new SfProjectCopyError("/source_c5318ff2fff7d5576f9f4d8b", "未经验证准备的正式产品会话不得写入。");
  }
  const source = preparedTextOpenWorldSourcesV1.get(session);
  if (session.kind === 'text-open-world') {
    if (!source) throw new SfProjectCopyError("/source_7570f9579d5347618cdf9216", '[product-runtime] 文字开放世界缺少已验证的新来源准入。');
    const committed = structuredClone(session);
    return db.transaction('rw', [db.productRuntimeSessions,
      ...(source.kind === 'release' ? [db.productReleases]
        : [db.productBuilds, db.productProductions, db.productProductionBriefs])], async () => {
      await assertFormalRuntimeSourceRecordsUnchangedV1(source);
      committed.id = (await db.productRuntimeSessions.add(committed)) as number;
      session.id = committed.id;
      preparedProductRuntimeSessionsV1.delete(session);
      preparedTextOpenWorldSourcesV1.delete(session);
      return committed;
    });
  }
  session.id = (await db.productRuntimeSessions.add(session)) as number;
  preparedProductRuntimeSessionsV1.delete(session);
  newBranchProjectionAuthorityV1.recordNewInsert(session);
  return session;
}

export function assertFrozenRuntimePackageSessionV1(input: {
  session: Pick<CreateProductRuntimeSessionInput, "kind" | "initialState">;
  runtimePackage: AnyProductRuntimePackage;
  runtimeSourceHash: string;
  origin: "release" | "preview" | "branch";
}): void {
  const { runtimePackage, runtimeSourceHash } = input;
  if (
    input.session.kind !== runtimePackage.productType
  ) {
    throw ((sfErrorP04) => new SfProjectCopyError("/source_83d7ea2ad0e463a7b3560076", `${sfErrorP04} 与会话类型不匹配。`, {p0: sfErrorP04}))(`${(runtimePackage.productType)}`);
  }
  const initial = parseProductRuntimeState(
    input.session.initialState ?? EMPTY_PRODUCT_RUNTIME_STATE,
  );
  const narrative = initial.narrative;
  const sourceMismatch =
    narrative?.version !== 2 ||
    narrative.contentHash !== runtimeSourceHash ||
    narrative.sourceHash !== runtimeSourceHash ||
    narrative.moduleKind !== runtimePackage.narrative.moduleKind ||
    narrative.moduleTitle !== runtimePackage.narrative.moduleTitle ||
    stableJson(narrative.nodes) !==
      stableJson(runtimePackage.narrative.nodes) ||
    stableJson(narrative.beats) !==
      stableJson(runtimePackage.narrative.beats) ||
    stableJson(narrative.choices) !==
      stableJson(runtimePackage.narrative.choices);
  const entryMismatch =
    input.origin !== "branch" &&
    narrative?.version === 2 &&
    (narrative.currentNodeKey !== runtimePackage.narrative.entryNodeKey ||
      narrative.choiceHistory?.length !== 0 ||
      narrative.visitedNodeKeys.length !== 1 ||
      narrative.visitedNodeKeys[0] !== runtimePackage.narrative.entryNodeKey);
  if (sourceMismatch || entryMismatch) {
    throw new SfProjectCopyError("/source_de1aabac648e6e27a82f2cf8", "上层产品初始叙事必须来自绑定 RuntimePackage 的冻结内容。");
  }
  assertFrozenProductRuntimeStateV1({
    initial,
    runtimePackage,
    runtimeSourceHash,
    origin: input.origin,
  });
}

/** Formal immutable ProductRelease lower insertion boundary. */
export async function createReleasedProductRuntimeSession(
  input: CreateReleasedProductRuntimeSessionInput,
): Promise<ProductRuntimeSession> {
  return insertPreparedProductRuntimeSessionV1(
    await prepareReleasedProductRuntimeSessionRecordV1(input),
  );
}

/** Build Preview lower insertion boundary; no unbound runtime source may bypass it. */
export async function createPreviewProductRuntimeSession(
  input: CreatePreviewProductRuntimeSessionInput,
): Promise<ProductRuntimeSession> {
  return insertPreparedProductRuntimeSessionV1(
    await preparePreviewProductRuntimeSessionRecordV1(input),
  );
}

export async function readSessionEvents(
  session: ProductRuntimeSession,
  throughSequence = Number.MAX_SAFE_INTEGER,
): Promise<ProductRuntimeEvent[]> {
  const events = await db.productRuntimeEvents
    .where("sessionId")
    .equals(session.id!)
    .toArray();
  for (const event of events) {
    if (
      event.projectId !== session.projectId ||
      (event.worldGroupId ?? null) !== (session.worldGroupId ?? null)
    ) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_98ab71ee726643ccd937bff2", `演化事件 ${sfErrorP03} 作用域与会话不一致。`, {p0: sfErrorP03}))(`${(event.id ?? "?")}`);
    }
  }
  return events.filter((event) => event.sequence <= throughSequence);
}

interface ProductRuntimeHeadV1 {
  state: ProductRuntimeState;
  stateJson: string;
  stateHash: string;
  sequence: number;
  fromCache: boolean;
}

export async function readLatestSessionEventSequenceV1(
  sessionId: number,
): Promise<number> {
  const latest = await db.productRuntimeEvents
    .where("[sessionId+sequence]")
    .between([sessionId, Dexie.minKey], [sessionId, Dexie.maxKey])
    .last();
  return latest?.sequence ?? 0;
}

/**
 * Authorized lower boundary for replacing the recoverable runtime-head cache.
 * Product adapters may compute a head, but they must not write the shared
 * ProductRuntimeSession record directly.
 */
export async function updateProductRuntimeSessionHeadV1(input: {
  sessionId: number;
  sequence: number;
  stateJson: string;
  stateHash: string;
  updatedAt: number;
}): Promise<void> {
  const updated = await db.productRuntimeSessions.update(input.sessionId, {
    runtimeHeadSequence: input.sequence,
    runtimeHeadStateJson: input.stateJson,
    runtimeHeadStateHash: input.stateHash,
    updatedAt: input.updatedAt,
  });
  if (!updated) throw new SfProjectCopyError("/source_716f5c0d03c38e429a82cb72", "运行会话不存在，无法更新运行态缓存。");
}

/**
 * Authorized lifecycle boundary for a product adapter that has already
 * verified its domain terminal state. The adapter supplies the exact
 * canonical head it inspected; a concurrent event or cache repair makes the
 * comparison fail instead of completing a different state prefix.
 */
export async function completeProductRuntimeSessionV1(input: {
  sessionId: number;
  expectedSequence: number;
  expectedStateJson: string;
  expectedStateHash: string;
}): Promise<boolean> {
  if (!Number.isSafeInteger(input.sessionId) || input.sessionId < 1) {
    throw new SfProjectCopyError("/source_7f3e902ed46599c80d14d2fa", "运行会话 id 无效。");
  }
  if (!Number.isSafeInteger(input.expectedSequence) || input.expectedSequence < 0) {
    throw new SfProjectCopyError("/source_9edd5a631dc0c2ef542eb750", "运行会话完成序号无效。");
  }
  if (typeof input.expectedStateJson !== "string" || !input.expectedStateJson) {
    throw new SfProjectCopyError("/source_e2bbdaa71103d7748b6f32db", "运行会话完成状态无效。");
  }
  if (!/^[a-f0-9]{64}$/.test(input.expectedStateHash)) {
    throw new SfProjectCopyError("/source_4bf6a2315b36dbeb3ad33ade", "运行会话完成状态 Hash 无效。");
  }
  const expectedState = parseProductRuntimeState(input.expectedStateJson);
  if (expectedState.lastSequence !== input.expectedSequence) {
    throw new SfProjectCopyError("/source_3031b6877a3fb59d3797233e", "运行会话完成状态与序号不一致。");
  }
  if (await hashStateJson(input.expectedStateJson) !== input.expectedStateHash) {
    throw new SfProjectCopyError("/source_d203b97ba7f2af040cdebff6", "运行会话完成状态 Hash 不匹配。");
  }
  return db.transaction(
    "rw",
    db.productRuntimeSessions,
    db.productRuntimeEvents,
    async () => {
      const session = await db.productRuntimeSessions.get(input.sessionId);
      if (!session) throw new SfProjectCopyError("/source_7208fd017e0c2ee04a16ef00", "产品运行会话不存在。");
      const latest = await db.productRuntimeEvents
        .where("[sessionId+sequence]")
        .between(
          [input.sessionId, Dexie.minKey],
          [input.sessionId, Dexie.maxKey],
        )
        .last();
      const latestSequence = latest?.sequence ?? 0;
      const headMatches = latestSequence === input.expectedSequence
        && session.runtimeHeadSequence === input.expectedSequence
        && session.runtimeHeadStateJson === input.expectedStateJson
        && session.runtimeHeadStateHash === input.expectedStateHash;
      if (!headMatches) return false;
      if (session.status === "completed") return true;
      if (session.status !== "active") return false;
      const updated = await db.productRuntimeSessions.update(input.sessionId, {
        status: "completed",
        updatedAt: Math.max(Date.now(), session.updatedAt + 1),
      });
      if (!updated) throw new SfProjectCopyError("/source_451f605465ae6c9cf0692eb4", "运行会话完成态写入失败。");
      return true;
    },
  );
}

async function verifyNativeAvgInitialSnapshot(session: ProductRuntimeSession): Promise<boolean> {
  if (session.kind !== 'avg') return false
  const initial = parseJsonObject(session.initialStateJson, 'initialStateJson')
  const canon = parseJsonObject(session.canonSnapshotJson, 'canonSnapshotJson')
  const nativeHint = Object.prototype.hasOwnProperty.call(initial, 'avgRules')
    || Object.prototype.hasOwnProperty.call(initial, 'avgReading') || canon.packageVersion === 2
  if (!nativeHint && session.productBuildId == null && session.productReleaseId == null) return false
  const source = await verifyProductRuntimeSessionSourceV1({ scope: { projectId: session.projectId, worldId: session.worldId, workId: session.workId }, session })
  // Initial data and the legacy hint are mutable storage, not authority to
  // skip the frozen native package guard and return a still-valid head cache.
  // Source verification has already rejected non-playable V2 carriers.
  if (!nativeHint && source.runtimePackage.version !== 2) return false
  if (session.runtimeSourceHash !== source.packageHash) throw new SfProjectCopyError("/source_aa751835ba7ac108c2e01de8", '[avg] 运行来源 hash 不一致')
  const branchOrigin = await verifyProductOwnedBranchOriginV1({ ...session, initialState: initial })
  assertFrozenRuntimePackageSessionV1({ session: { kind: session.kind, initialState: parseProductRuntimeState(session.initialStateJson) },
    runtimePackage: source.runtimePackage, runtimeSourceHash: source.packageHash,
    origin: session.parentSessionId != null || branchOrigin ? 'branch' : session.productBuildId != null ? 'preview' : 'release' })
  return true
}

const parseRuntimeHead = createProductRuntimeHeadParsingV1(
  parseProductRuntimeState,
  cloneState,
);

export async function readVerifiedProductRuntimeHeadV1(
  session: ProductRuntimeSession,
): Promise<ProductRuntimeHeadV1> {
  const latestSequence = await readLatestSessionEventSequenceV1(session.id!);
  const cachedJson = session.runtimeHeadStateJson;
  const cachedHash = session.runtimeHeadStateHash;
  const nativeAvg = await verifyNativeAvgInitialSnapshot(session)
  if (
    !nativeAvg &&
    session.runtimeHeadSequence === latestSequence &&
    typeof cachedJson === "string" &&
    typeof cachedHash === "string" &&
    /^[a-f0-9]{64}$/.test(cachedHash)
  ) {
    try {
      const state = parseRuntimeHead(cachedJson);
      if (
        state.lastSequence === latestSequence &&
        (await hashStateJson(cachedJson)) === cachedHash
      ) {
        return {
          state,
          stateJson: cachedJson,
          stateHash: cachedHash,
          sequence: latestSequence,
          fromCache: true,
        };
      }
    } catch {
      // The head is derived and recoverable. Fall through to canonical replay.
    }
  }
  const events = await readSessionEvents(session);
  const state = replayProductRuntimeEvents(
    parseProductRuntimeState(session.initialStateJson),
    events,
  );
  const stateJson = JSON.stringify(state);
  return {
    state,
    stateJson,
    stateHash: await hashStateJson(stateJson),
    sequence: state.lastSequence,
    fromCache: false,
  };
}

export async function readProductRuntimeState(
  sessionId: number,
  throughSequence = Number.MAX_SAFE_INTEGER,
): Promise<ProductRuntimeState> {
  const session = await db.productRuntimeSessions.get(sessionId);
  if (!session) throw new SfProjectCopyError("/source_7208fd017e0c2ee04a16ef00", "产品运行会话不存在。");
  if (throughSequence === Number.MAX_SAFE_INTEGER) {
    return (await readVerifiedProductRuntimeHeadV1(session)).state;
  }
  await verifyNativeAvgInitialSnapshot(session)
  const events = await readSessionEvents(session, throughSequence);
  const initial = parseProductRuntimeState(session.initialStateJson);
  const replay = () => replayProductRuntimeEventsVerifiedAsyncV1(initial, events, throughSequence);
  return Dexie.currentTransaction
    ? Dexie.waitFor(Dexie.ignoreTransaction(replay))
    : replay();
}

async function appendBuiltEvent(
  sessionId: number,
  build: (input: {
    session: ProductRuntimeSession;
    state: ProductRuntimeState;
    events: ProductRuntimeEvent[];
    sequence: number;
  }) => Omit<
    ProductRuntimeEvent,
    "id" | "projectId" | "worldGroupId" | "sessionId" | "sequence" | "createdAt"
  >,
): Promise<ProductRuntimeEvent> {
  const previewSession = await db.productRuntimeSessions.get(sessionId);
  const frozen = previewSession?.kind === 'text-open-world'
    ? await verifyFormalRuntimeSourceV1(previewSession, ['text-open-world']) : null;
  if (frozen) assertProductOwnedRuntimeNewWorkV1(frozen.runtimePackage, '新增运行事件');
  return db.transaction(
    "rw",
    [db.productRuntimeSessions, db.productRuntimeEvents,
      ...(frozen ? [db.productReleases, db.productBuilds, db.productProductions, db.productProductionBriefs] : [])],
    async () => {
      const session = await db.productRuntimeSessions.get(sessionId);
      if (!session) throw new SfProjectCopyError("/source_7208fd017e0c2ee04a16ef00", "产品运行会话不存在。");
      if (frozen && previewSession) await assertFormalRuntimeSourceUnchangedV1({ previewSession, session, frozen });
      if (session.status !== "active")
        throw new SfProjectCopyError("/source_1511224512b3e34cf143d029", "只有 active 会话可以追加事件。");
      const events = await readSessionEvents(session);
      const state = replayProductRuntimeEvents(
        parseProductRuntimeState(session.initialStateJson),
        events,
      );
      const sequence = state.lastSequence + 1;
      const built = build({ session, state, events, sequence });
      const event: ProductRuntimeEvent = {
        projectId: session.projectId,
        worldGroupId: session.worldGroupId ?? null,
        sessionId,
        sequence,
        ...built,
        createdAt: Date.now(),
      };
      applyProductRuntimeEvent(state, event);
      event.id = (await db.productRuntimeEvents.add(event)) as number;
      await db.productRuntimeSessions.update(sessionId, {
        updatedAt: event.createdAt,
      });
      return event;
    },
  );
}

const NEUTRAL_RUNTIME_EVENT_TYPES: ReadonlySet<ProductRuntimeEventType> = new Set([
  "time.advanced",
  "entity.upserted",
  "entity.patched",
  "entity.removed",
  "memory.recorded",
  "narrative.recorded",
]);

export async function appendProductRuntimeEvent(input: {
  sessionId: number;
  type: ProductRuntimeEventType;
  actorKey?: string | null;
  targetKey?: string | null;
  payload: unknown;
}): Promise<ProductRuntimeEvent> {
  const { sessionId, type, actorKey, targetKey } = input;
  if (!NEUTRAL_RUNTIME_EVENT_TYPES.has(type)) {
    // Keep established diagnostics for existing callers. Only the allowlist
    // above grants access, including when new event kinds are registered.
    if (type.startsWith("adventure.")) {
      throw new SfProjectCopyError("/source_2ac81af5df256cccec5a8789", "受治理的文字冒险事件只能通过 commitAdventureAction() 生成。");
    }
    if (type.startsWith("text-open-world.")) {
      throw new SfProjectCopyError("/source_ccfd811717cf01089f015f95", "受治理的文字开放世界vNext事件只能通过对应的专用命令API生成。");
    }
    throw ((sfErrorP02) => new SfProjectCopyError("/source_eb478165e35164def886b062", `受治理的运行事件 ${sfErrorP02} 只能通过对应的专用命令 API 生成。`, {p0: sfErrorP02}))(`${(type)}`);
  }
  const submittedJson = JSON.stringify(input.payload);
  return appendBuiltEvent(sessionId, ({ sequence }) => {
    let payloadJson = submittedJson;
    if (type === "memory.recorded" && submittedJson !== undefined) {
      const submitted: unknown = JSON.parse(submittedJson);
      if (isObject(submitted) && isObject(submitted.memory)) {
        submitted.memory.sourceEventSequence = sequence;
        payloadJson = JSON.stringify(submitted);
      }
    }
    return {
      type,
      actorKey: actorKey ?? null,
      targetKey: targetKey ?? null,
      payloadJson,
    };
  });
}

export const normalizeCommandId = normalizeProductRuntimeCommandIdV1;

export async function readProductRuntimeStateVersion(sessionId: number): Promise<{
  sequence: number;
  stateHash: string;
}> {
  const session = await db.productRuntimeSessions.get(sessionId);
  if (!session) throw new SfProjectCopyError("/source_7208fd017e0c2ee04a16ef00", "产品运行会话不存在。");
  const head = await readVerifiedProductRuntimeHeadV1(session);
  return {
    sequence: head.sequence,
    stateHash: head.stateHash,
  };
}

/** Hash an already verified in-memory projection without replaying its event log again. */
export async function hashProductRuntimeStateV1(
  state: ProductRuntimeState,
): Promise<string> {
  return hashStateJson(JSON.stringify(state));
}

export interface NarrativeChoiceCommitResultV1 {
  event: ProductRuntimeEvent;
  state: ProductRuntimeState;
  appendedEvents: ProductRuntimeEvent[];
}

async function commitNarrativeChoiceWithState(input: {
  sessionId: number;
  choiceKey: string;
  commandId: string;
  baseSequence: number;
  baseStateHash: string;
}): Promise<NarrativeChoiceCommitResultV1> {
  input = { ...input };
  const commandId = normalizeCommandId(input.commandId);
  const choiceKey = input.choiceKey.trim();
  const baseStateHash = input.baseStateHash.trim();
  if (!choiceKey || choiceKey.length > 200)
    throw new SfProjectCopyError("/source_f0826cec28a6ea9173b52da1", "请选择有效的 Choice。");
  if (!Number.isInteger(input.baseSequence) || input.baseSequence < 0)
    throw new SfProjectCopyError("/source_a87525758827f9338a8e337b", "选择 baseSequence 无效。");
  if (!/^[a-f0-9]{64}$/.test(baseStateHash))
    throw new SfProjectCopyError("/source_18852f94f5bcd5895485b34a", "选择 baseStateHash 无效。");
  // Hashing a long replayed state is external async work. Resolve it before
  // entering the write transaction; Dexie transaction zones must not span
  // browser crypto promises or they can become inactive/intermittently hang.
  const previewSession = await db.productRuntimeSessions.get(input.sessionId);
  if (!previewSession) throw new SfProjectCopyError("/source_7208fd017e0c2ee04a16ef00", "产品运行会话不存在。");
  const previewEvents = await readSessionEvents(previewSession);
  const previewState = replayProductRuntimeEvents(
    parseProductRuntimeState(previewSession.initialStateJson),
    previewEvents,
  );
  // A stored exact command is historical evidence, including when its source
  // object is no longer locally available. Resolve new-work authority only
  // after this strict read; never rebuild a missing Release/Build to replay it.
  if (previewSession.kind === 'text-open-world') {
    const prior = previewEvents.find(event => event.commandId === commandId);
    if (prior) {
      const payload = parseEventPayload(prior);
      if (prior.type !== 'narrative.choice.committed' || payload.choiceKey !== choiceKey
        || prior.baseSequence !== input.baseSequence || prior.baseStateHash !== baseStateHash) {
        throw new SfProjectCopyError("/source_954f8828c98073771237f092", '选择 commandId 已被不同命令使用。');
      }
      return { event: prior, state: previewState, appendedEvents: [] };
    }
  }
  const frozen = previewSession.kind === 'text-open-world'
    ? await verifyFormalRuntimeSourceV1(previewSession, ['text-open-world']) : null;
  const previewStateHash = await hashStateJson(JSON.stringify(previewState));
  return db.transaction(
    "rw",
    [db.productRuntimeSessions, db.productRuntimeEvents,
      ...(frozen ? [db.productReleases, db.productBuilds, db.productProductions, db.productProductionBriefs] : [])],
    async () => {
      const session = await db.productRuntimeSessions.get(input.sessionId);
      if (!session) throw new SfProjectCopyError("/source_7208fd017e0c2ee04a16ef00", "产品运行会话不存在。");
      const prior = await db.productRuntimeEvents
        .where("[sessionId+commandId]")
        .equals([input.sessionId, commandId])
        .first();
      if (prior) {
        const payload = parseEventPayload(prior);
        if (
          prior.type !== "narrative.choice.committed" ||
          payload.choiceKey !== choiceKey ||
          prior.baseSequence !== input.baseSequence ||
          prior.baseStateHash !== baseStateHash
        ) {
          throw new SfProjectCopyError("/source_954f8828c98073771237f092", "选择 commandId 已被不同命令使用。");
        }
        const previewContainsPrior = previewEvents.some(
          (event) => event.id === prior.id,
        );
        const currentState = previewContainsPrior
          ? previewState
          : replayProductRuntimeEvents(
              parseProductRuntimeState(session.initialStateJson),
              await readSessionEvents(session),
            );
        return { event: prior, state: currentState, appendedEvents: [] };
      }
      if (frozen) {
        assertProductOwnedRuntimeNewWorkV1(frozen.runtimePackage, '新增叙事选择事件');
        await assertFormalRuntimeSourceUnchangedV1({ previewSession, session, frozen });
      }
      if (session.status !== "active")
        throw new SfProjectCopyError("/source_0a1986e783162f538d243a2c", "只有 active 会话可以提交选择。");
      const latest = await db.productRuntimeEvents
        .where("[sessionId+sequence]")
        .between(
          [input.sessionId, Dexie.minKey],
          [input.sessionId, Dexie.maxKey],
        )
        .last();
      const latestSequence = latest?.sequence ?? 0;
      if (
        latestSequence !== input.baseSequence ||
        previewState.lastSequence !== input.baseSequence
      ) {
        throw new SfProjectCopyError("/source_22f58b864d36e8723ca2d145", "叙事分支已变化，请刷新后重试。");
      }
      if (
        previewSession.id !== session.id ||
        previewStateHash !== baseStateHash
      ) {
        throw new SfProjectCopyError("/source_a479af2059e912c62e80a4f0", "叙事状态已变化，请刷新后重试。");
      }
      const state = previewState;
      const narrative = state.narrative;
      if (
        !narrative ||
        narrative.version !== 2 ||
        narrative.completed ||
        !narrative.currentNodeKey
      ) {
        throw new SfProjectCopyError("/source_28d0a410e92278a992573c55", "当前会话没有可提交选择的 ProductRelease 叙事。");
      }
      if (!narrative.availableChoiceKeys?.includes(choiceKey))
        throw new SfProjectCopyError("/source_3fc0b41a3abb6947ddf6a560", "所选 Choice 当前不可用。");
      const choice = narrative.choices?.find(
        (item) => item.choiceKey === choiceKey,
      );
      if (!choice || choice.sourceNodeKey !== narrative.currentNodeKey)
        throw new SfProjectCopyError("/source_429bf1d95e6f411ce9bbfb6a", "所选 Choice 不属于当前节点。");
      assertProductNarrativeChoiceReadyV1({ session, state, choice });
      const event: ProductRuntimeEvent = {
        projectId: session.projectId,
        worldGroupId: session.worldGroupId ?? null,
        sessionId: input.sessionId,
        sequence: state.lastSequence + 1,
        type: "narrative.choice.committed",
        actorKey: null,
        targetKey: choice.targetNodeKey,
        commandId,
        baseSequence: input.baseSequence,
        baseStateHash,
        payloadJson: JSON.stringify({
          commandId,
          baseSequence: input.baseSequence,
          baseStateHash,
          fromNodeKey: narrative.currentNodeKey,
          choiceKey,
          toNodeKey: choice.targetNodeKey,
        }),
        createdAt: Date.now(),
      };
      let projected = applyProductRuntimeEvent(state, event);
      event.id = (await db.productRuntimeEvents.add(event)) as number;
      const enteredEvent: ProductRuntimeEvent = {
        projectId: session.projectId,
        worldGroupId: session.worldGroupId ?? null,
        sessionId: input.sessionId,
        sequence: event.sequence + 1,
        type: "narrative.node.entered",
        actorKey: null,
        targetKey: choice.targetNodeKey,
        payloadJson: JSON.stringify({
          nodeKey: choice.targetNodeKey,
          causeSequence: event.sequence,
        }),
        createdAt: event.createdAt,
      };
      projected = applyProductRuntimeEvent(projected, enteredEvent);
      enteredEvent.id = (await db.productRuntimeEvents.add(enteredEvent)) as number;
      let lastEvent = enteredEvent;
      const appendedEvents = [event, enteredEvent];
      if (projected.narrative?.completed) {
        const endingEvent: ProductRuntimeEvent = {
          projectId: session.projectId,
          worldGroupId: session.worldGroupId ?? null,
          sessionId: input.sessionId,
          sequence: enteredEvent.sequence + 1,
          type: "narrative.ending.reached",
          actorKey: null,
          targetKey: choice.targetNodeKey,
          payloadJson: JSON.stringify({
            endingKey: choice.targetNodeKey,
            enteredSequence: enteredEvent.sequence,
          }),
          createdAt: event.createdAt,
        };
        projected = applyProductRuntimeEvent(projected, endingEvent);
        endingEvent.id = (await db.productRuntimeEvents.add(endingEvent)) as number;
        lastEvent = endingEvent;
        appendedEvents.push(endingEvent);
      }
      await db.productRuntimeSessions.update(input.sessionId, {
        updatedAt: lastEvent.createdAt,
      });
      return { event, state: projected, appendedEvents };
    },
  );
}

export async function commitNarrativeChoiceWithStateV1(input: {
  sessionId: number;
  choiceKey: string;
  commandId: string;
  baseSequence: number;
  baseStateHash: string;
}): Promise<NarrativeChoiceCommitResultV1> {
  return commitNarrativeChoiceWithState(input);
}

export async function commitNarrativeChoice(input: {
  sessionId: number;
  choiceKey: string;
  commandId: string;
  baseSequence: number;
  baseStateHash: string;
}): Promise<ProductRuntimeEvent> {
  return (await commitNarrativeChoiceWithState(input)).event;
}

export async function hashStateJson(stateJson: string): Promise<string> {
  const data = new TextEncoder().encode(stateJson);
  const digestPromise = crypto.subtle.digest("SHA-256", data);
  const digest = Dexie.currentTransaction
    ? await Dexie.waitFor(digestPromise)
    : await digestPromise;
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export type NormalizedProductRuntimeCheckpointV1 = ProductRuntimeCheckpoint & {
  worldGroupId: number | null;
  purpose: ProductRuntimeCheckpointPurposeV1;
  subjectKey: string | null;
};

/** Strict persisted-row parser used by readers before trusting checkpoint data. */
export function parseProductRuntimeCheckpointV1(
  value: unknown,
): NormalizedProductRuntimeCheckpointV1 {
  if (!isObject(value)) throw new SfProjectCopyError("/source_3b39db8317abf53d1df769af", "检查点记录必须是对象。");
  const id = value.id === undefined
    ? undefined
    : assertFiniteInteger(value.id, new SfForwardedCopy("/source_1f8735a2c608434f626e4e66","检查点 id"), 1, Number.MAX_SAFE_INTEGER);
  const projectId = assertFiniteInteger(
    value.projectId,
    new SfForwardedCopy("/source_a75ab8efab0d42298d45032d","检查点 projectId"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const worldGroupId = value.worldGroupId == null
    ? null
    : assertFiniteInteger(
      value.worldGroupId,
      new SfForwardedCopy("/source_31fc730bf66ab6455ea490ee","检查点 worldGroupId"),
      1,
      Number.MAX_SAFE_INTEGER,
    );
  const sessionId = assertFiniteInteger(
    value.sessionId,
    new SfForwardedCopy("/source_17274008a731f157cc565c19","检查点 sessionId"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const throughSequence = assertFiniteInteger(
    value.throughSequence,
    new SfForwardedCopy("/source_c2b923be867b1b1527b984cb","检查点序号"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  if (typeof value.name !== "string" || !value.name.trim() || value.name !== value.name.trim()
    || value.name.length > 200) {
    throw new SfProjectCopyError("/source_11b8f08682df5f029ec267bd", "检查点名称无效。");
  }
  const normalizedPurpose = normalizeProductRuntimeCheckpointPurposeV1({
    purpose: value.purpose,
    subjectKey: value.subjectKey,
  });
  if (value.subjectKey != null && value.subjectKey !== normalizedPurpose.subjectKey) {
    throw new SfProjectCopyError("/source_1afe3f201ad862d711b0b830", "检查点对象不是规范字符串。");
  }
  if (typeof value.stateJson !== "string") throw new SfProjectCopyError("/source_8ce5a6de35a33bc74dc31d66", "检查点状态正文无效。");
  const state = parseProductRuntimeState(value.stateJson);
  if (state.lastSequence !== throughSequence) {
    throw new SfProjectCopyError("/source_0d7d76932499567d87ef37b7", "检查点状态序号与 throughSequence 不一致。");
  }
  if (typeof value.stateHash !== "string" || !/^[a-f0-9]{64}$/.test(value.stateHash)) {
    throw new SfProjectCopyError("/source_9a28ab7a3cf7c2ba64e10c6f", "检查点状态 Hash 无效。");
  }
  const createdAt = assertFiniteInteger(
    value.createdAt,
    new SfForwardedCopy("/source_e2197484d7d2cfa5471c8f6b","检查点创建时间"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  return {
    ...(id == null ? {} : { id }),
    projectId,
    worldGroupId,
    sessionId,
    throughSequence,
    name: value.name,
    ...normalizedPurpose,
    stateJson: value.stateJson,
    stateHash: value.stateHash,
    createdAt,
  };
}

export async function createProductRuntimeCheckpoint(input: {
  sessionId: number;
  name: string;
  throughSequence?: number;
  purpose?: ProductRuntimeCheckpoint["purpose"];
  subjectKey?: string | null;
  /** Canonical source time for recovered derived checkpoints; defaults to creation time. */
  createdAt?: number;
}): Promise<ProductRuntimeCheckpoint> {
  if (!Number.isInteger(input.sessionId) || input.sessionId < 1) {
    throw new SfProjectCopyError("/source_0beb08f556d0e462b2942931", "检查点 sessionId 无效。");
  }
  if (typeof input.name !== "string") throw new SfProjectCopyError("/source_11b8f08682df5f029ec267bd", "检查点名称无效。");
  const purpose = normalizeProductRuntimeCheckpointPurposeV1(input);
  return db.transaction(
    "rw",
    db.productRuntimeSessions,
    db.productRuntimeEvents,
    db.productRuntimeCheckpoints,
    async () => {
      const session = await db.productRuntimeSessions.get(input.sessionId);
      if (!session) throw new SfProjectCopyError("/source_7208fd017e0c2ee04a16ef00", "产品运行会话不存在。");
      const events = await readSessionEvents(session);
      const latest = events.reduce(
        (max, event) => Math.max(max, event.sequence),
        0,
      );
      const throughSequence = input.throughSequence ?? latest;
      if (
        !Number.isInteger(throughSequence) ||
        throughSequence < 0 ||
        throughSequence > latest
      ) {
        throw new SfProjectCopyError("/source_52e6cccb551305dd4edac7ae", "检查点序号不在会话事件范围内。");
      }
      const state = replayProductRuntimeEvents(
        parseProductRuntimeState(session.initialStateJson),
        events,
        throughSequence,
      );
      if (state.lastSequence !== throughSequence) {
        throw new SfProjectCopyError("/source_1e648096932b5e882ca6b6f8", "检查点序号不是可重放的会话事件边界。");
      }
      const stateJson = JSON.stringify(state);
      const name = input.name.trim() || `检查点 ${throughSequence}`;
      if (name.length > 200) throw new SfProjectCopyError("/source_82c8939719fe27c801fb8dcf", "检查点名称不能超过 200 个字符。");
      const createdAt = input.createdAt ?? Date.now();
      if (!Number.isSafeInteger(createdAt) || createdAt < 0) {
        throw new SfProjectCopyError("/source_b32734a907dc2072838a655d", "检查点创建时间无效。");
      }
      const checkpoint: ProductRuntimeCheckpoint = {
        projectId: session.projectId,
        worldGroupId: session.worldGroupId ?? null,
        sessionId: session.id!,
        throughSequence,
        name,
        ...purpose,
        stateJson,
        stateHash: await hashStateJson(stateJson),
        createdAt,
      };
      parseProductRuntimeCheckpointV1(checkpoint);
      checkpoint.id = (await db.productRuntimeCheckpoints.add(checkpoint)) as number;
      return checkpoint;
    },
  );
}

export async function verifyProductRuntimeCheckpoint(
  checkpointId: number,
): Promise<boolean> {
  try {
    const stored = await db.productRuntimeCheckpoints.get(checkpointId);
    if (!stored) return false;
    const checkpoint = parseProductRuntimeCheckpointV1(stored);
    const session = await db.productRuntimeSessions.get(checkpoint.sessionId);
    if (
      !session ||
      session.projectId !== checkpoint.projectId ||
      (session.worldGroupId ?? null) !== checkpoint.worldGroupId
    ) return false;
    const latestSequence = await readLatestSessionEventSequenceV1(checkpoint.sessionId);
    if (checkpoint.throughSequence > latestSequence) return false;
    if (await hashStateJson(checkpoint.stateJson) !== checkpoint.stateHash) return false;
    const replayed = await readProductRuntimeState(
      checkpoint.sessionId,
      checkpoint.throughSequence,
    );
    const stateJson = JSON.stringify(replayed);
    return (
      stateJson === checkpoint.stateJson &&
      (await hashStateJson(stateJson)) === checkpoint.stateHash
    );
  } catch {
    return false;
  }
}

export interface RecoveredProductRuntimeCheckpointV1 {
  checkpoint: ProductRuntimeCheckpoint;
  damagedCheckpointId: number;
  recoveryBaseCheckpointId: number | null;
}

export async function recoverProductRuntimeCheckpointFromEventsV1(
  checkpointId: number,
): Promise<RecoveredProductRuntimeCheckpointV1> {
  const damaged = await db.productRuntimeCheckpoints.get(checkpointId);
  if (!damaged) throw new SfProjectCopyError("/source_0c158079379c26846de9dbc1", "待恢复的产品运行检查点不存在。");
  if (await verifyProductRuntimeCheckpoint(checkpointId)) {
    throw new SfProjectCopyError("/source_6044e8f89772dab89584a6af", "产品运行检查点完整，无需恢复。");
  }
  const session = await db.productRuntimeSessions.get(damaged.sessionId);
  if (
    !session ||
    session.projectId !== damaged.projectId ||
    (session.worldGroupId ?? null) !== (damaged.worldGroupId ?? null)
  ) throw new SfProjectCopyError("/source_87c54d7326f99b7f048255f2", "损坏检查点与产品运行会话作用域不一致。");

  const events = await readSessionEvents(session);
  const latestSequence = events[events.length - 1]?.sequence ?? 0;
  if (!Number.isInteger(damaged.throughSequence) || damaged.throughSequence < 0 || damaged.throughSequence > latestSequence) {
    throw new SfProjectCopyError("/source_bacd062590febd7bf9cd8fb0", "损坏检查点序号超出可恢复事件范围。");
  }
  const recoveryName = `恢复 #${checkpointId} · ${damaged.name}`.slice(0, 200);
  const candidates = (await db.productRuntimeCheckpoints
    .where("sessionId").equals(session.id!).toArray())
    .filter(row => row.id !== checkpointId && row.throughSequence <= damaged.throughSequence)
    .sort((left, right) => right.throughSequence - left.throughSequence || right.createdAt - left.createdAt);
  const existing = candidates.find(row => row.throughSequence === damaged.throughSequence && row.name === recoveryName);
  if (existing?.id != null && await verifyProductRuntimeCheckpoint(existing.id)) {
    return { checkpoint: existing, damagedCheckpointId: checkpointId, recoveryBaseCheckpointId: null };
  }
  let recoveryBaseCheckpointId: number | null = null;
  for (const candidate of candidates) {
    if (candidate.throughSequence >= damaged.throughSequence || candidate.id == null) continue;
    if (await verifyProductRuntimeCheckpoint(candidate.id)) {
      recoveryBaseCheckpointId = candidate.id;
      break;
    }
  }
  const checkpoint = await createProductRuntimeCheckpoint({
    sessionId: session.id!, throughSequence: damaged.throughSequence, name: recoveryName,
  });
  if (!await verifyProductRuntimeCheckpoint(checkpoint.id!)) {
    throw new SfProjectCopyError("/source_7c2149900853bb37c0a47b00", "事件重放生成的恢复检查点未通过完整性复验。");
  }
  return { checkpoint, damagedCheckpointId: checkpointId, recoveryBaseCheckpointId };
}

export interface BranchProductRuntimeSessionInputV1 {
  parentSessionId: number;
  throughSequence: number;
  title: string;
  seed?: string;
  intent?: ProductRuntimeBranchIntentV1;
}

/** A later parent event/header update does not change an already selected cut. */
function runtimeBranchParentBindingV1(parent: ProductRuntimeSession): string {
  return stableJson({
    id: parent.id,
    projectId: parent.projectId,
    worldId: parent.worldId ?? null,
    workId: parent.workId ?? null,
    worldGroupId: parent.worldGroupId ?? null,
    kind: parent.kind,
    seed: parent.seed,
    rulesetVersion: parent.rulesetVersion,
    productReleaseId: parent.productReleaseId ?? null,
    productBuildId: parent.productBuildId ?? null,
    runtimeSourceHash: parent.runtimeSourceHash,
    canonSnapshotJson: parent.canonSnapshotJson,
    initialStateJson: parent.initialStateJson,
  });
}

async function branchProductRuntimeSessionInternal(
  input: BranchProductRuntimeSessionInputV1,
): Promise<ProductRuntimeSession> {
  input = structuredClone(input);
  const parent = await db.productRuntimeSessions.get(input.parentSessionId);
  if (!parent) throw new SfProjectCopyError("/source_fa3c92ac46ed136e19004f36", "父产品运行会话不存在。");
  const parentBinding = runtimeBranchParentBindingV1(parent);
  const source = await captureFormalRuntimeSourceRecordsV1(parent);
  await verifyProductRuntimeSessionSourceV1({ scope: {
    projectId: parent.projectId, worldId: parent.worldId, workId: parent.workId,
  }, session: parent, ...productRuntimeContentReaderV1(parent.kind) });
  await verifyNativeAvgInitialSnapshot(parent);
  const events = await readSessionEvents(parent);
  const latest = events.reduce(
    (max, event) => Math.max(max, event.sequence),
    0,
  );
  if (
    !Number.isInteger(input.throughSequence) ||
    input.throughSequence < 0 ||
    input.throughSequence > latest
  )
    throw new SfProjectCopyError("/source_9dff65eed3ada3b8ccd1efe7", "分支序号不在父会话事件范围内。");
  const cutEvents = stableJson(events.filter(event => event.sequence <= input.throughSequence)
    .sort((a, b) => a.sequence - b.sequence));
  const cutpoint = replayProductRuntimeEvents(
    parseProductRuntimeState(parent.initialStateJson),
    events,
    input.throughSequence,
  );
  if (input.intent) {
    const after = replayProductRuntimeEvents(parseProductRuntimeState(parent.initialStateJson), events, input.throughSequence + 1);
    await prepareProductRuntimeBranchIntentV1(parent, cutpoint, after, input.intent);
  }
  const state = await prepareProductRuntimeStateForBranchV1({ parent, state: cutpoint, events, throughSequence: input.throughSequence });
  state.lastSequence = 0;
  const childInput: CreateProductRuntimeSessionInput = {
    projectId: parent.projectId,
    worldGroupId: parent.worldGroupId ?? null,
    kind: parent.kind,
    title: input.title,
    seed: input.seed,
    canonSnapshot: await createProductOwnedBranchOriginV1({ parent, state, events, throughSequence: input.throughSequence }),
    initialState: state,
  };
  const ownedBranch = await createProductOwnedRuntimeBranchV1({ parent, state, childInput, events, throughSequence: input.throughSequence });
  if (ownedBranch) return ownedBranch;
  const lineage = { parentSessionId: parent.id!, parentThroughSequence: input.throughSequence };
  let prepared: ProductRuntimeSession;
  if (parent.productReleaseId != null) {
    prepared = await prepareReleasedProductRuntimeSessionRecordV1({
      ...childInput,
      worldId: parent.worldId,
      workId: parent.workId,
      productReleaseId: parent.productReleaseId,
      origin: "branch",
    }, lineage);
  } else {
    if (source.kind !== 'build') throw new SfProjectCopyError("/source_9df4de215d36286dc272c5a4", "运行分支绑定的 Build Preview 不存在。");
    prepared = await preparePreviewProductRuntimeSessionRecordV1({
      ...childInput,
      worldId: parent.worldId,
      workId: parent.workId,
      productBuildId: parent.productBuildId,
      expectedPreviewHash: source.build.previewHash,
      runtimeSourceHash: parent.runtimeSourceHash,
      origin: "branch",
    }, lineage);
  }
  const tables = [...new Set([
    ...runtimeInstanceTablesV1(),
    ...transactionTablesForReferenceCascade('productRuntimeSessions'),
    ...(parent.kind === 'ttrpg' ? transactionTablesForReferenceCascade('mediaBlobObjects') : []),
    ...(source.kind === 'release' ? [db.productReleases]
      : [db.productBuilds, db.productProductions, db.productProductionBriefs]),
  ])];
  // Source verification and hashing have finished. Commit the prepared lineage
  // and all registered instance extensions together, without native crypto here.
  return db.transaction('rw', scopeTransactionTables(...tables), async () => {
    const currentParent = await db.productRuntimeSessions.get(parent.id!);
    if (!currentParent || runtimeBranchParentBindingV1(currentParent) !== parentBinding) {
      throw new SfProjectCopyError("/source_d494302ef7c16e60cd67ed07", "分支创建期间父会话或冻结绑定发生变化。");
    }
    await resolveScope({ scope: { projectId: currentParent.projectId,
      worldId: currentParent.worldId!, workId: currentParent.workId! } });
    const currentEvents = (await readSessionEvents(currentParent, input.throughSequence))
      .sort((a, b) => a.sequence - b.sequence);
    if (stableJson(currentEvents) !== cutEvents) {
      throw new SfProjectCopyError("/source_9293e195c86f2c3501395fa2", "分支创建期间父会话切点事件发生变化。");
    }
    await assertFormalRuntimeSourceRecordsUnchangedV1(source);
    const child = await insertPreparedProductRuntimeSessionV1(prepared);
    try {
      await cloneProductRuntimeBranchExtensionsV1({
        parent: currentParent, child, throughSequence: input.throughSequence, state, events,
      });
    } catch (cause) {
      throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_20fb0066c7eb3489cd2282d5", `${sfErrorP0} 分支扩展复制失败:${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(parent.kind)}`, `${(cause instanceof Error ? cause.message : String(cause))}`);
    }
    return child;
  });
}

export async function branchProductRuntimeSession(
  input: BranchProductRuntimeSessionInputV1,
): Promise<ProductRuntimeSession> {
  return branchProductRuntimeSessionInternal(input);
}

export async function deleteProductRuntimeSession(
  sessionId: number,
): Promise<void> {
  await db.transaction(
    "rw",
    transactionTablesForReferenceCascade("productRuntimeSessions"),
    async () => {
      // Preserve child ids before the registered parentSessionId setNull runs;
      // parentThroughSequence is the companion provenance field and must be
      // cleared in the same lifecycle operation.
      const children = await db.productRuntimeSessions
        .where("parentSessionId")
        .equals(sessionId)
        .toArray();
      // A nullable parent locator cannot be the only branch admission evidence.
      // Materialize old native AVG branches from the real parent/event prefix
      // before the registry clears that locator. A mismatch aborts deletion.
      for (const child of children) {
        if (child.kind !== 'avg') continue;
        const initial = parseProductRuntimeState(child.initialStateJson);
        if (!initial.avgRules && !initial.avgReading) continue;
        if (await verifyProductOwnedBranchOriginV1({ ...child, initialState: initial })) continue;
        const parent = await db.productRuntimeSessions.get(sessionId);
        if (!parent || ['projectId', 'worldId', 'workId', 'worldGroupId', 'kind', 'runtimeSourceHash', 'productBuildId', 'productReleaseId']
          .some(key => (parent[key as keyof ProductRuntimeSession] ?? null) !== (child[key as keyof ProductRuntimeSession] ?? null)))
          throw new SfProjectCopyError("/source_8faa0b109fbbee7aecee187c", '[avg-branch-origin] 父会话来源或作用域不一致，保留存档');
        const events = await readSessionEvents(parent);
        const through = child.parentThroughSequence;
        const latest = events.reduce((max, event) => Math.max(max, event.sequence), 0);
        if (through == null || !Number.isSafeInteger(through) || through < 0 || through > latest)
          throw new SfProjectCopyError("/source_badeefc66db12697edffa8f8", '[avg-branch-origin] 分叉序号无效，保留存档');
        const expected = replayProductRuntimeEvents(parseProductRuntimeState(parent.initialStateJson), events, through);
        rebaseProductRuntimeStateForBranchV1(expected, through);
        expected.lastSequence = 0;
        if (stableJson(expected) !== stableJson(initial)) throw new SfProjectCopyError("/source_3726973ff5bc6c46bd56c249", '[avg-branch-origin] 父事件无法重建分支初态，保留存档');
        const canon = await createProductOwnedBranchOriginV1({ parent, state: initial, events, throughSequence: through });
        await db.productRuntimeSessions.update(child.id!, { canonSnapshotJson: stableJson(canon) });
      }
      // PROJECT_TABLES is authoritative for runtime-owned extensions such as the
      // unified Harness ledger. Cascading the registered references keeps this
      // lifecycle complete without a second hand-written run/event table list.
      await cascadeRegisteredReferences("productRuntimeSessions", sessionId);
      await db.productRuntimeEvents.where("sessionId").equals(sessionId).delete();
      await db.productRuntimeCheckpoints
        .where("sessionId")
        .equals(sessionId)
        .delete();
      for (const child of children) {
        if (child.id != null) {
          await db.productRuntimeSessions.update(child.id, {
            parentSessionId: null,
            parentThroughSequence: null,
          });
        }
      }
      await db.productRuntimeSessions.delete(sessionId);
    },
  );
}
