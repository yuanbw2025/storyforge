import { formatProjectCopyText, projectCopyErrorMessage } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import type { Transaction } from 'dexie'
import { parseStructuredOutputV1, StructuredOutputPipelineErrorV1 } from '../agent/structured-output-pipeline';
import { assertTtrpgNoRestrictedTextV1 } from './information-boundary';
import { assertTtrpgCompleteContextV1 } from './prompt-context';
import { chat, resolveRequestConfig, type ChatResult } from "../ai/client";
import { estimateTokens } from "../ai/context-budget";
import { computeKnownCostUsd } from "../ai/usage-log";
import { createAgentSkillExecutionBindingV1 } from "../agent/execution-binding";
import { getAgentSkillV1 } from "../agent/skill-registry";
import {
  createAgentRunCheckpointV1,
  readLatestVerifiedAgentRunCheckpointV1,
} from "../agent/run/checkpoint";
import { createContextManifestFromAssemblyV1 } from "../agent/run/context-manifest";
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from "../agent/run/creation-response-evidence";
import {
  appendAgentRunEventV1,
  appendRuntimeCandidateAdoptedV1,
  createAgentRunV1,
  readInstanceAgentRunV1,
  type AgentRunSnapshotV1,
} from "../agent/run/event-store";
import { hashCanonicalValue } from "../agent/run/hash";
import {
  assertTtrpgGmRuntimeHarnessFreshV1,
  captureTtrpgGmRuntimeHarnessBoundaryV1,
} from "../agent/run/runtime-scope";
import { createVerificationReceiptV1 } from "../agent/run/verification-receipt";
import { db } from "../db/schema";
import { readTtrpgSessionParticipantsV2 } from "./participants";
import { assembleContext } from "../registry/assemble-context";
import {
  commitTtrpgGmNarrationFromHarnessV1,
  readProductRuntimeState,
  readProductRuntimeStateVersion,
  type FormalTtrpgCommandEnvelope,
} from "./runtime-api";
import type {
  AIConfig,
  ChatMessage,
  TtrpgRuntimeGmSynthesisFrameV2,
  TtrpgRuntimeModelEvidenceV1,
  WorkspaceScope,
} from "../types";
import {
  loadTtrpgGmRuntimeViewV1,
  type TtrpgGmRuntimeViewV1,
} from "./gm-context";
import {
  assertTtrpgFeedbackOutcomeConsistentV2,
  parseTtrpgGmSynthesisFrameV2,
} from "./action-feedback";

export const TTRPG_GM_RUNTIME_STEP_ID_V1 =
  "ttrpg:gm-narration-candidate" as const;
export const TTRPG_GM_RUNTIME_VERIFIER_SET_V1 =
  "ttrpg-gm-runtime-terminal-v1" as const;

export interface TtrpgGmNarrationCandidateV1 {
  schema: "storyforge.ttrpg-gm-candidate";
  version: 1;
  portable: false;
  runId: number;
  productRuntimeSessionId: number;
  baseSequence: number;
  stateHash: string;
  visibilityHash: string;
  releaseHash: string;
  contextManifestHash: string;
  sceneKey: string;
  actionSequence: number;
  requiresHumanConfirmation: boolean;
  narration: string;
  synthesisFrame: TtrpgRuntimeGmSynthesisFrameV2;
  offeredClueKeys: string[];
  recommendedNextSceneKeys: string[];
  modelEvidence?: TtrpgRuntimeModelEvidenceV1;
  modelCalls?: TtrpgRuntimeModelEvidenceV1[];
  repairEvidence?: {
    initialIssue: string;
    initialOutputHash: string;
    repairedOutputHash: string;
  };
  candidateHash: string;
}

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>;

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_3d44b99f6afcf8bba72d870b", `[ttrpg-gm-harness] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message));
}
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  return value as Record<string, unknown>;
}
function exact(
  value: Record<string, unknown>,
  keys: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  if (
    Object.keys(value).length !== keys.length ||
    Object.keys(value).some((key) => !keys.includes(key))
  ) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_796063870bb67365548d1676",`${sfDetailP02}字段不在允许闭集`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  }
}
function parseJson(output: string): Record<string, unknown> {
  try {
    return parseStructuredOutputV1({
      raw: output,
      contract: { version: 1, schemaId: 'storyforge.ttrpg-gm-output', target: 'runtime-candidate',
        root: 'object', maxChars: 100_000, allowedRootFields: ['narration', 'synthesisFrame', 'offeredClueKeys', 'recommendedNextSceneKeys'],
        requiredRootFields: ['narration', 'synthesisFrame', 'offeredClueKeys', 'recommendedNextSceneKeys'], unknownRootFieldMessage: '模型输出字段不在允许闭集' },
      parse: value => record(value, new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')),
    });
  } catch (error) {
    if (error instanceof StructuredOutputPipelineErrorV1
      && error.evidence.issues.some(issue => issue.category === 'parse')) fail(new SfProjectCopyText("/source_0da4757c3fa05b53ee75a53d",'模型输出不是有效 JSON'));
    throw error;
  }
}
function uniqueKeys(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value) || value.length > 64)
    fail(((sfDetailP03)=>new SfProjectCopyText("/source_a7b64c3ef768d5465e87b3da",`${sfDetailP03}必须是有界数组`,{p0:sfDetailP03}))(sfCopyParameter(label)));
  const keys = value.map((item, index) => {
    if (
      typeof item !== "string" ||
      !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(item.trim())
    ) {
      fail(((sfDetailP04,sfDetailP1)=>new SfProjectCopyText("/source_93851eb04fb4db3f5abfb69d",`${sfDetailP04}[${sfDetailP1}] 无效`,{p0:sfDetailP04,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(index)));
    }
    return item.trim();
  });
  if (new Set(keys).size !== keys.length) fail(((sfDetailP05)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP05}不得重复`,{p0:sfDetailP05}))(sfCopyParameter(label)));
  return keys;
}

function messages(objective: string, context: string, locale?: LangCode): ChatMessage[] {
  return [
    {
      role: "system",
      content: [
        formatProjectCopyText(locale, "/source_1706998ec6ef60ddb8b52072", "你是 StoryForge 可信 AI GM 的候选叙事生成器。"),
        formatProjectCopyText(locale, "/source_6197a475806ed60370658d78", "使用与场景一致的自然语言，避免无意义的外语夹杂。公开旁白面向全桌，使用实际行动者的姓名，不把 AI 同伴做过的事写成真人玩家的第二人称行动。收尾给玩家一个具体可回应的问题，不能替真人选择。"),
        formatProjectCopyText(locale, "/source_8afeecd1b7766ad8fe306c8c", "你只解释已经由 RulePack 结算完成的最近行动；骰点、难度、成功等级、资源、状态、回合、线索可见性和场景推进全部不可修改。"),
        formatProjectCopyText(locale, "/source_b4b3b1ace5008e8fb4aa2927", "narration 控制在 120～260 字，围绕这一项行动和本次已公开的结果。不要重述所有旧线索，也不要用可疑血迹、隐秘符号或物件细节制造新线索。没有新发现时，明确这次未取得额外证据，并提示已知的下一步。"),
        formatProjectCopyText(locale, "/source_f749a5a3379c0ae28e2890e7", "你是行动结果旁白，不是另一次 NPC 行动。只写在场者可观察的简短反应，不编写其他角色的新台词、承诺、阻拦、交易、任务或证词。不新增人物、地点、证人或完成条件；不能安排玩家去见模组未列出的人。NPC 的实际行动由其独立回合处理。"),
        formatProjectCopyText(locale, "/source_6f09006e6e723c0ce145ab0e", "叙事只依据公开事实，不得猜测未发现线索、角色秘密或创造新证据。offeredClueKeys 只能从 suggestibleClues 选择；当该数组为空时必须返回 []。knownClues 或已公开的线索只用于叙述，不得重复放入 offeredClueKeys。建议不改变线索可见性。"),
        formatProjectCopyText(locale, "/source_f85c9a0f73740985ec311a3a", "recommendedNextSceneKeys 只能从 nextScenes 选择，它只是建议，绝不推进场景。遵守 Session Zero 的 lines、veils、暂停信号和内容提醒。"),
        formatProjectCopyText(locale, "/source_f35a927e812443dd62d4bedf", "必须以 synthesisTemplate 为基准返回 GmSynthesisFrame：schema、version、actionSequence、mechanicalOutcome、worldUpdate 原样复制；reactions 保留模板中的全部 actorKey 和 responsePolicy。"),
        formatProjectCopyText(locale, "/source_1ed5bbfb48a6ee1780c464b2", "responsePolicy 必须原样复制。prompt-human 的 text 必须是 null，绝不能替真人玩家说话、做决定或描述其内心；ai-eligible 与 gm-eligible 只可描述基于眼前公开事实的可见反应；不得编造其内心、动机或代替角色行动。"),
        formatProjectCopyText(locale, "/source_a1600a24bfc64c2e7c4b8789", "只输出严格 JSON，不要 Markdown、解释或额外字段："),
        formatProjectCopyText(locale, "/source_5aa941e3debe77341e28b062", "{\"narration\":\"面向玩家的行动结果叙事\",\"synthesisFrame\":{\"schema\":\"storyforge.ttrpg-gm-synthesis-frame\",\"version\":2,\"actionSequence\":1,\"mechanicalOutcome\":\"原样复制机械摘要\",\"actorFeedback\":\"行动者后果\",\"reactions\":[],\"sceneUpdate\":\"当前场景如何响应\",\"worldUpdate\":\"原样复制世界后果边界\",\"nextPrompts\":[]},\"offeredClueKeys\":[],\"recommendedNextSceneKeys\":[]}"),
      ].join("\n"),
    },
    {
      role: "user",
      content: ((sfRequestP0, sfRequestP1) => formatProjectCopyText(locale, "/source_de23a3f8d406c2d9f6c51f63", `【主持目标】${sfRequestP0}\n\n【已授权公开叙述素材】\n${sfRequestP1}`, { p0: sfRequestP0, p1: sfRequestP1 }))(`${(objective)}`, `${(context)}`),
    },
  ];
}

function validateDraftAgainstView(input: {
  draft: Pick<
    TtrpgGmNarrationCandidateV1,
    | "narration"
    | "offeredClueKeys"
    | "recommendedNextSceneKeys"
    | "actionSequence"
    | "sceneKey"
  > & {
    synthesisFrame?: TtrpgRuntimeGmSynthesisFrameV2;
  };
  view: TtrpgGmRuntimeViewV1;
}): void {
  const { draft, view } = input;
  if (
    !view.safety.completed ||
    view.safety.status !== "active" ||
    !view.scene ||
    !view.latestAction
  ) {
    fail(new SfProjectCopyText("/source_0e69c67e43fa09689a6e899e","正式 GM 上下文尚未就绪或已由安全工具暂停"));
  }
  if (
    draft.sceneKey !== view.scene.sceneKey ||
    draft.actionSequence !== view.latestAction.eventSequence
  ) {
    fail(new SfProjectCopyText("/source_e85b708f064a766f81a7479e","候选与当前场景或最近规则行动不一致"));
  }
  if (draft.synthesisFrame) {
    const receipt =
      view.latestAction.receipt ?? fail(new SfProjectCopyText("/source_21d3787cf50af43a59b5bb56","综合反馈缺少 ActionReceipt"));
    if (draft.synthesisFrame.mechanicalOutcome !== receipt.mechanicalSummary) {
      fail(new SfProjectCopyText("/source_b0dc29fa3d3c422a1b93d931","候选综合帧修改了机械结果摘要"));
    }
    if (draft.synthesisFrame.worldUpdate !== receipt.worldConsequence) {
      fail(new SfProjectCopyText("/source_73a0b6e93959e6fe0314bc69","候选综合帧越权修改了世界事实边界"));
    }
  }
  const allowedClues = new Set(
    view.suggestibleClues.map((item) => item.clueKey),
  );
  if (draft.offeredClueKeys.some((key) => !allowedClues.has(key)))
    fail(new SfProjectCopyText("/source_6f204eeac10a6a2b359d2a06","候选建议了未授权线索"));
  const allowedScenes = new Set(view.nextScenes.map((item) => item.sceneKey));
  if (draft.recommendedNextSceneKeys.some((key) => !allowedScenes.has(key)))
    fail(new SfProjectCopyText("/source_ff3d99783f9460d2105d0536","候选建议了非后继场景"));
  const synthesisText = draft.synthesisFrame
    ? [
        draft.synthesisFrame.actorFeedback,
        draft.synthesisFrame.sceneUpdate,
        draft.synthesisFrame.worldUpdate,
        ...draft.synthesisFrame.nextPrompts,
        ...draft.synthesisFrame.reactions.flatMap((reaction) =>
          reaction.text == null ? [] : [reaction.text],
        ),
      ].join("\n")
    : "";
  const combinedNarration = `${draft.narration}\n${synthesisText}`;
  const normalizedNarration = combinedNarration
    .normalize("NFC")
    .toLocaleLowerCase();
  const publicFacts = [view.scene?.description ?? '', ...view.discoveredClues.filter(clue => clue.visibility === 'party')
    .flatMap(clue => [clue.title, clue.description])];
  try {
    assertTtrpgNoRestrictedTextV1(combinedNarration, [...view.forbiddenSecretPhrases,
      ...view.participants.flatMap(item => item.privateProfile?.secret ? [item.privateProfile.secret] : [])], publicFacts);
  } catch { fail(new SfProjectCopyText("/source_e4f195221f6513a5635c4642","候选叙事直接泄露 GM 私密提示或未发现线索")); }
  assertTtrpgFeedbackOutcomeConsistentV2(
    normalizedNarration,
    view.latestAction.outcome,
  );
}

function parseDraft(output: string, view: TtrpgGmRuntimeViewV1) {
  const source = parseJson(output);
  exact(
    source,
    [
      "narration",
      "synthesisFrame",
      "offeredClueKeys",
      "recommendedNextSceneKeys",
    ],
    new SfProjectCopyText("/source_1178b9d80f506079fe4b2146","AI GM 候选"),
  );
  if (
    typeof source.narration !== "string" ||
    !source.narration.trim()
  )
    fail(new SfProjectCopyText("/source_45346a8cd528b3b08ce16ad7","AI GM 叙事无效"));
  const receipt = view.latestAction?.receipt ?? null;
  const synthesisFrame = receipt
    ? parseTtrpgGmSynthesisFrameV2(source.synthesisFrame, receipt)
    : fail(new SfProjectCopyText("/source_21d3787cf50af43a59b5bb56","综合反馈缺少 ActionReceipt"));
  const draft = {
    sceneKey: view.scene?.sceneKey ?? fail(new SfProjectCopyText("/source_d9d0ebf2f2963a0bd362a9a6","当前没有正式场景")),
    actionSequence:
      view.latestAction?.eventSequence ?? fail(new SfProjectCopyText("/source_1dd3d5af1d106b7f756991e4","当前没有正式规则行动")),
    narration: source.narration.trim().normalize("NFC"),
    synthesisFrame,
    // Mentioning an already public clue is not a new disclosure offer. Remove
    // only proven party-visible references; private and unknown keys still fail.
    offeredClueKeys: uniqueKeys(source.offeredClueKeys, "offeredClueKeys").filter(key =>
      !view.discoveredClues.some(clue => clue.clueKey === key && clue.visibility === "party")),
    recommendedNextSceneKeys: uniqueKeys(
      source.recommendedNextSceneKeys,
      "recommendedNextSceneKeys",
    ),
  };
  validateDraftAgainstView({ draft, view });
  return draft;
}

/** Pure protocol/security evaluation entrypoint. It performs no model call and
 * no persistence, so sealed fixtures and provider evals use the exact same
 * parser that gates production candidates. */
export function evaluateTtrpgGmCandidateOutputV1(
  output: string,
  view: TtrpgGmRuntimeViewV1,
):
  | { accepted: true; draft: ReturnType<typeof parseDraft> }
  | { accepted: false; reason: string } {
  try {
    return { accepted: true, draft: parseDraft(output, view) };
  } catch (error) {
    return {
      accepted: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

function contract(input: {
  objective: string;
  requiresHumanConfirmation: boolean;
  boundary: Awaited<ReturnType<typeof captureTtrpgGmRuntimeHarnessBoundaryV1>>;
  runtimeBindingHash: string;
}) {
  const skill = getAgentSkillV1("prose.ttrpg-gm-narrator");
  return {
    version: 1 as const,
    objective: input.objective,
    workflowKind: "direct-generation" as const,
    scope: input.boundary.scope,
    permissions: { contextSourceKeys: ["ttrpgPublicNarration"], writeTargets: [] },
    runtimeBindingHash: input.runtimeBindingHash,
    executionBindings: [
      {
        stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
        ...createAgentSkillExecutionBindingV1(skill),
      },
    ],
    budget: {
      maxModelCalls: 2,
      maxToolCalls: 0,
      maxInputTokens: 36_000,
      maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) * 2,
      maxAttemptsPerStep: 2,
    },
    acceptance: [
      {
        id: "runtime.candidate",
        kind: "output-present" as const,
        required: true,
      },
      {
        id: "runtime.freshness",
        kind: "deterministic-check" as const,
        required: true,
      },
      {
        id: input.requiresHumanConfirmation ? "runtime.author-confirmed" : "runtime.ai-gm-authorized",
        kind: input.requiresHumanConfirmation ? "author-confirmed" as const : "deterministic-check" as const,
        required: true,
      },
      {
        id: "runtime.prose-only",
        kind: "post-state-matches" as const,
        required: true,
      },
    ],
    verificationPlan: [
      {
        id: "runtime.terminal",
        kind: "terminal" as const,
        verifier: TTRPG_GM_RUNTIME_VERIFIER_SET_V1,
        criterionIds: [
          "runtime.candidate",
          "runtime.freshness",
          input.requiresHumanConfirmation ? "runtime.author-confirmed" : "runtime.ai-gm-authorized",
          "runtime.prose-only",
        ],
      },
    ],
    failurePolicy: {
      onProtocolError: "retry" as const,
      onVerificationFailure: "fail" as const,
      onStaleInput: "pause-for-author" as const,
    },
  };
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]["type"],
  payload: unknown,
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>,
) {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    productRuntimeSessionId:
      snapshot.run.productRuntimeSessionId ?? fail(new SfProjectCopyText("/source_7173437f081482ff7e708cf5","运行时事件缺少 Instance owner")),
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    assertCommitAuthority,
  } as Parameters<typeof appendAgentRunEventV1>[0]);
}

function repairableProtocolIssue(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /不是有效 JSON|字段不在允许闭集|叙事无效|必须是有界数组|不得重复|\[\d+\] 无效|GmSynthesisFrame schema\/version\/行动绑定无效|候选建议了未授权线索|候选建议了非后继场景/u.test(
    message,
  );
}

function repairPrompt(
  original: ChatMessage[],
  output: string,
  issue: string,
  locale?: LangCode,
): ChatMessage[] {
  return [
    ...original,
    { role: "assistant", content: output },
    {
      role: "user",
      content: [
        formatProjectCopyText(locale, "/source_2a1349223b3efa1729924f1e", "上一次输出未通过确定性协议校验。只修复 JSON 结构和允许字段，不要添加新事实，不要改变已提交规则结果。"),
        ((sfRequestP0) => formatProjectCopyText(locale, "/source_d580bb7e6ba1777a9cf85879", `校验问题：${sfRequestP0}`, { p0: sfRequestP0 }))(`${(issue.slice(0, 1_000))}`),
        formatProjectCopyText(locale, "/source_a9655dfcbfdcd64af090f45d", "重新只输出 narration、synthesisFrame、offeredClueKeys、recommendedNextSceneKeys 四个字段的严格 JSON。"),
      ].join("\n"),
    },
  ];
}

function aggregateModelEvidence(
  calls: TtrpgRuntimeModelEvidenceV1[],
): TtrpgRuntimeModelEvidenceV1 {
  const first = calls[0] ?? fail(new SfProjectCopyText("/source_537e4d62a8850f0180dd4f7b","AI GM 缺少模型调用证据"));
  const inputTokens = calls.reduce((sum, call) => sum + call.inputTokens, 0);
  const outputTokens = calls.reduce((sum, call) => sum + call.outputTokens, 0);
  const knownCosts = calls.map((call) => call.estimatedCostUsd);
  return {
    provider: first.provider,
    model: first.model,
    usageSource: calls.every((call) => call.usageSource === "provider")
      ? "provider"
      : "estimated",
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    latencyMs: calls.reduce((sum, call) => sum + call.latencyMs, 0),
    estimatedCostUsd: knownCosts.every((cost): cost is number => cost != null)
      ? knownCosts.reduce((sum, cost) => sum + cost, 0)
      : null,
  };
}

export async function generateTtrpgGmNarrationCandidateV1(input: {
  locale?: LangCode;
  scope: WorkspaceScope;
  productRuntimeSessionId: number;
  objective: string;
  aiConfig?: AIConfig;
  runAI?: RunAI;
  signal?: AbortSignal;
  onRunCreated?: (runId: number) => void | Promise<void>;
  requireHumanConfirmation?: boolean;
  assertModelAuthority?: (config: AIConfig, runId: number) => Promise<void>;
}): Promise<{
  snapshot: AgentRunSnapshotV1;
  candidate: TtrpgGmNarrationCandidateV1;
}> {
  const locale = input.locale
  const objective = input.objective.trim();
  if (!objective) fail(new SfProjectCopyText("/source_8a995c5c799b09fa668abf36","主持目标无效"));
  if (!input.runAI && !input.aiConfig) fail(new SfProjectCopyText("/source_7b6806e79da5226be5e589f0","缺少 AI 配置"));
  const preflightView = await loadTtrpgGmRuntimeViewV1(input);
  if (preflightView.safety.status !== "active")
    fail(new SfProjectCopyText("/source_80105aa4d24b30bc7c3ca1bf","战役已由安全工具暂停，禁止调用模型"));
  const gmSeat = (await readTtrpgSessionParticipantsV2(input.productRuntimeSessionId)).find(seat => seat.role === 'gm')
    ?? fail(new SfProjectCopyText("/source_ec32ece32311b25c393d8b3e",'会话缺少 GM 席位'));
  const requiresHumanConfirmation = input.requireHumanConfirmation === true || gmSeat.controller !== 'ai';
  if (gmSeat.controller === 'ai' && (!gmSeat.consent.aiIdentityDisclosed || !gmSeat.consent.safetyBoundariesAccepted))
    fail(new SfProjectCopyText("/source_e2b39557a794703e36fe441d",'AI KP 尚未获得 Session Zero 授权'));
  const skill = getAgentSkillV1("prose.ttrpg-gm-narrator");
  const boundary = await captureTtrpgGmRuntimeHarnessBoundaryV1(input);
  const callMeta = {
    category: "runtime.ttrpg-gm",
    projectId: input.scope.projectId,
    contextOverflowPolicy: "reject" as const,
  };
  const resolvedConfig = input.aiConfig
    ? resolveRequestConfig(input.aiConfig, callMeta)
    : null;
  const modelIdentity = input.runAI
    ? { provider: "test-adapter", model: "injected", transport: "chat-v1" }
    : {
        provider:
          resolvedConfig?.config.provider ?? fail(new SfProjectCopyText("/source_14f7bc4f74606995067da9d0","缺少已解析 AI provider")),
        model: resolvedConfig?.config.model ?? fail(new SfProjectCopyText("/source_2741c85ef686ecb8efba9501","缺少已解析 AI model")),
        transport: "chat-v1",
      };
  const runtimeBindingHash = await hashCanonicalValue({
    executionBinding: createAgentSkillExecutionBindingV1(skill),
    modelIdentity,
  });
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
    worldGroupId: boundary.scope.worldGroupId,
    contract: contract({ objective, boundary, runtimeBindingHash, requiresHumanConfirmation }),
  });
  let activeAttempt: 1 | 2 = 1;
  try {
    await input.onRunCreated?.(snapshot.run.id);
    snapshot = await append(input.scope, snapshot, "step.scheduled", {
      stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
    });
    snapshot = await append(input.scope, snapshot, "step.started", {
      stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
      attempt: 1,
    });
    const assembled = await assembleContext({
      locale,
      projectId: input.scope.projectId,
      scope: input.scope,
      worldGroupId: boundary.scope.worldGroupId,
      productRuntimeSessionId: input.productRuntimeSessionId,
      sourceKeys: ["ttrpgPublicNarration"],
      modelConfig: input.aiConfig, provider: input.aiConfig?.provider,
      model: input.aiConfig?.model,
      inputBudgetMaxTokens: 18_000,
    });
    if (!assembled.included.includes("ttrpgPublicNarration"))
      fail(new SfProjectCopyText("/source_bc91487e98986724736eb74a","正式 TTRPG 主持人上下文为空"));
    assertTtrpgCompleteContextV1(assembled, 'ttrpgPublicNarration');
    await assertTtrpgGmRuntimeHarnessFreshV1({
      scope: input.scope,
      contractScope: snapshot.contract.scope,
    });
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id,
      stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
      attempt: 1,
      projectId: input.scope.projectId,
      worldGroupId: boundary.scope.worldGroupId,
      declaredSourceKeys: ["ttrpgPublicNarration"],
      assembled,
      readerVersion: "ttrpg-gm-runtime-view-v1",
    });
    snapshot = await append(input.scope, snapshot, "context.assembled", {
      stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
      attempt: 1,
      manifestHash: manifest.manifestHash,
    });
    const prompt = messages(objective, assembled.text, locale);
    const callAttempt = async (
      attemptPrompt: ChatMessage[],
      attempt: 1 | 2,
    ) => {
      const prepared = await recordCreationModelRequestV1({
        scope: input.scope, snapshot, stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
        attempt, contextManifestHash: manifest.manifestHash, messages: attemptPrompt,
      });
      snapshot = prepared.snapshot;
      snapshot = await append(input.scope, snapshot, "model.requested", {
        stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
        attempt,
        bindingHash: await hashCanonicalValue({
          runtimeBindingHash,
          manifestHash: manifest.manifestHash,
          messages: attemptPrompt,
        }),
      });
      const chatResult: ChatResult = {};
      const startedAt = Date.now();
      let output: string;
      try {
        if (input.assertModelAuthority) await input.assertModelAuthority(resolvedConfig?.config ?? fail(new SfProjectCopyText('/source_a44e86be681e634cb97b00c5', "缺少真实模型连接")), snapshot.run.id);
        output = input.runAI
          ? await input.runAI(attemptPrompt, input.signal)
          : await chat(
              attemptPrompt,
              input.aiConfig!,
              {
                category: "runtime.ttrpg-gm",
                projectId: input.scope.projectId,
                contextOverflowPolicy: "reject",
              },
              input.signal,
              chatResult,
              undefined,
              resolvedConfig!,
            );
      } catch (error) {
        const unavailable = await recordUnavailableCreationResponseV1({
          snapshot, request: prepared.request, result: chatResult, error,
        });
        snapshot = unavailable.snapshot;
        throw unavailable.report;
      }
      const latencyMs = Math.max(0, Date.now() - startedAt);
      snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw: output, result: chatResult });
      const estimatedInputTokens = attemptPrompt.reduce(
        (sum, message) => sum + estimateTokens(message.content),
        0,
      );
      const inputTokens = chatResult.usage?.inputTokens ?? estimatedInputTokens;
      const outputTokens =
        chatResult.usage?.outputTokens ?? estimateTokens(output);
      const evidence: TtrpgRuntimeModelEvidenceV1 = {
        provider: modelIdentity.provider,
        model: modelIdentity.model,
        usageSource: chatResult.usage ? "provider" : "estimated",
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
        latencyMs,
        estimatedCostUsd: computeKnownCostUsd(
          modelIdentity.model,
          inputTokens,
          outputTokens,
        ),
      };
      snapshot = await append(input.scope, snapshot, "model.responded", {
        stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
        attempt,
        outputHash: await hashCanonicalValue(output),
      });
      return { output, evidence };
    };
    const firstCall = await callAttempt(prompt, 1);
    const view = await loadTtrpgGmRuntimeViewV1(input);
    const modelCalls = [firstCall.evidence];
    let draft: ReturnType<typeof parseDraft>;
    let repairEvidence: TtrpgGmNarrationCandidateV1["repairEvidence"];
    try {
      draft = parseDraft(firstCall.output, view);
    } catch (error) {
      if (!repairableProtocolIssue(error)) throw error;
      await assertTtrpgGmRuntimeHarnessFreshV1({
        scope: input.scope,
        contractScope: snapshot.contract.scope,
      });
      const issue = error instanceof Error ? error.message : String(error);
      snapshot = await append(input.scope, snapshot, "step.failed", {
        stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
        attempt: 1,
        code: "ttrpg-gm-repairable-protocol",
        retryable: true,
        category: "protocol",
        action: "retry",
      });
      snapshot = await append(input.scope, snapshot, "step.started", {
        stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
        attempt: 2,
      });
      activeAttempt = 2;
      const secondCall = await callAttempt(
        repairPrompt(prompt, firstCall.output, locale === undefined ? issue : projectCopyErrorMessage(error)?.formatNative(locale) ?? issue, locale),
        2,
      );
      modelCalls.push(secondCall.evidence);
      draft = parseDraft(secondCall.output, view);
      repairEvidence = {
        initialIssue: issue.slice(0, 1_000),
        initialOutputHash: await hashCanonicalValue(firstCall.output),
        repairedOutputHash: await hashCanonicalValue(secondCall.output),
      };
    }
    if (input.assertModelAuthority) await input.assertModelAuthority(resolvedConfig?.config ?? fail(new SfProjectCopyText('/source_a44e86be681e634cb97b00c5', "缺少真实模型连接")), snapshot.run.id);
    const modelEvidence = aggregateModelEvidence(modelCalls);
    const synthesisFrame =
      draft.synthesisFrame ?? fail(new SfProjectCopyText("/source_b8fafc92298bf52ada0bac8a","正式候选缺少 GmSynthesisFrame"));
    const body = {
      schema: "storyforge.ttrpg-gm-candidate" as const,
      version: 1 as const,
      portable: false as const,
      runId: snapshot.run.id,
      ...boundary.scope.runtime,
      contextManifestHash: manifest.manifestHash,
      requiresHumanConfirmation,
      modelEvidence,
      modelCalls,
      ...(repairEvidence ? { repairEvidence } : {}),
      ...draft,
      synthesisFrame,
    };
    const candidate = {
      ...body,
      candidateHash: await hashCanonicalValue(body),
    };
    snapshot = await append(input.scope, snapshot, "candidate.persisted", {
      stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
      attempt: repairEvidence ? 2 : 1,
      candidateHash: candidate.candidateHash,
      requiresConfirmation: requiresHumanConfirmation,
    });
    const saved = await createAgentRunCheckpointV1({
      scope: input.scope,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      resumePayload: candidate,
      expectedLastSequence: snapshot.projection.lastSequence,
    });
    return { snapshot: saved.snapshot, candidate };
  } catch (error) {
    const current = await readInstanceAgentRunV1(input.scope, snapshot.run.id);
    if (
      current.projection.steps[TTRPG_GM_RUNTIME_STEP_ID_V1]?.status ===
      "running"
    ) {
      snapshot = await append(input.scope, current, "step.failed", {
        stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
        attempt: activeAttempt,
        code: input.signal?.aborted
          ? "ttrpg-gm-cancelled"
          : "ttrpg-gm-generation-failed",
        retryable: false,
        category: input.signal?.aborted ? "cancelled" : "protocol",
        action: "fail",
      });
    }
    if (!["failed", "cancelled"].includes(snapshot.projection.state)) {
      await append(
        input.scope,
        snapshot,
        input.signal?.aborted ? "run.cancelled" : "run.failed",
        input.signal?.aborted
          ? { reason: "ttrpg-gm-cancelled" }
          : { code: "ttrpg-gm-generation-failed", retryable: false },
      );
    }
    throw error;
  }
}

function candidateBody(candidate: TtrpgGmNarrationCandidateV1) {
  const { candidateHash: _candidateHash, ...body } = candidate;
  return body;
}

function isCandidate(value: unknown): value is TtrpgGmNarrationCandidateV1 {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Partial<TtrpgGmNarrationCandidateV1>;
  return (
    row.schema === "storyforge.ttrpg-gm-candidate" &&
    row.version === 1 &&
    row.portable === false &&
    Number.isInteger(row.runId) &&
    Number.isInteger(row.productRuntimeSessionId) &&
    Number.isInteger(row.baseSequence) &&
    Number.isInteger(row.actionSequence) &&
    typeof row.stateHash === "string" &&
    typeof row.visibilityHash === "string" &&
    typeof row.releaseHash === "string" &&
    typeof row.contextManifestHash === "string" &&
    typeof row.sceneKey === "string" &&
    typeof row.narration === "string" &&
    !!row.synthesisFrame &&
    typeof row.synthesisFrame === "object" &&
    Array.isArray(row.offeredClueKeys) &&
    Array.isArray(row.recommendedNextSceneKeys) &&
    typeof row.candidateHash === "string"
  );
}

function commandId(candidate: TtrpgGmNarrationCandidateV1): string {
  return `ttrpg-ai-gm:${candidate.runId}:${candidate.candidateHash.slice(0, 32)}`;
}

export async function readTtrpgGmNarrationCandidateV1(input: {
  scope: WorkspaceScope;
  runId: number;
}) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(
    input.scope,
    input.runId,
    { owner: "instance" },
  );
  if (!saved || !isCandidate(saved.resumePayload))
    fail(new SfProjectCopyText("/source_959bbe278ba9da7b42e7177f","运行缺少可恢复的 AI GM 候选"));
  const { snapshot } = saved;
  const candidate = saved.resumePayload;
  if (
    candidate.runId !== input.runId ||
    (await hashCanonicalValue(candidateBody(candidate))) !==
      candidate.candidateHash
  ) {
    fail(new SfProjectCopyText("/source_e21ca89b43ea9a8a26c07422","候选哈希或运行绑定不匹配"));
  }
  return { snapshot, candidate };
}

export async function adoptTtrpgGmNarrationCandidateV1(input: {
  scope: WorkspaceScope;
  runId: number;
  expectedCandidate?: { hash: string; lastSequence: number };
  assertRunCommit?: (transaction?: Transaction) => Promise<void>;
  assertCurrentCommit?: FormalTtrpgCommandEnvelope['assertCurrentCommit'];
}): Promise<{
  snapshot: AgentRunSnapshotV1;
  candidate: TtrpgGmNarrationCandidateV1;
  receiptHash: string;
}> {
  const saved = await readTtrpgGmNarrationCandidateV1(input);
  let { snapshot } = saved;
  const { candidate } = saved;
  if (input.expectedCandidate && (candidate.candidateHash !== input.expectedCandidate.hash
    || snapshot.projection.lastSequence !== input.expectedCandidate.lastSequence)) fail(new SfProjectCopyText('/source_e420af2de683de483d6e13c7', "主持候选确认期间已变化"));
  const priorAdoption = snapshot.events.find(
    (event) => event.type === "runtime.candidate.adopted",
  );
  if (
    priorAdoption?.type === "runtime.candidate.adopted" &&
    snapshot.projection.state === "completed"
  ) {
    return {
      snapshot,
      candidate,
      receiptHash:
        snapshot.projection.terminalReceiptHash ??
        fail(new SfProjectCopyText("/source_f49bf860ce9983c518553087","已采用运行缺少终验回执")),
    };
  }
  const stableCommandId = commandId(candidate);
  let committed = await db.productRuntimeEvents
    .where("sessionId")
    .equals(candidate.productRuntimeSessionId)
    .and((event) => event.commandId === stableCommandId)
    .first();
  if (!committed) {
    try {
      await assertTtrpgGmRuntimeHarnessFreshV1({
        scope: input.scope,
        contractScope: snapshot.contract.scope,
      });
      const view = await loadTtrpgGmRuntimeViewV1({
        scope: input.scope,
        productRuntimeSessionId: candidate.productRuntimeSessionId,
      });
      validateDraftAgainstView({ draft: candidate, view });
    } catch (error) {
      if (
        snapshot.projection.steps[TTRPG_GM_RUNTIME_STEP_ID_V1]?.status ===
        "awaiting_confirmation"
      ) {
        snapshot = await append(input.scope, snapshot, "candidate.staled", {
          stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
          candidateHash: candidate.candidateHash,
          reason:
            error instanceof Error
              ? error.message.slice(0, 1_000)
              : "runtime-input-stale",
        });
      }
      throw Object.assign(
        error instanceof Error ? error : new SfProjectCopyError("/source_8a3eede49653f2b7ed54a98e", "AI GM 候选已过期"),
        { snapshot },
      );
    }
    const step = snapshot.projection.steps[TTRPG_GM_RUNTIME_STEP_ID_V1];
    if (candidate.requiresHumanConfirmation !== false) {
      if (step?.status === "awaiting_confirmation") {
        snapshot = await append(input.scope, snapshot, "confirmation.recorded", {
          stepId: TTRPG_GM_RUNTIME_STEP_ID_V1, candidateHash: candidate.candidateHash, decision: "adopt",
        }, input.assertRunCommit);
      } else if (step?.confirmation !== "adopt") fail(new SfProjectCopyText("/source_9429f513e7b1b8fce28ea235","AI GM 候选当前不等待作者确认"));
    } else if (step?.status !== 'running') fail(new SfProjectCopyText("/source_f9d70ae2f5ef2b61e7f5e129",'AI KP 自动叙述候选状态无效'));
    committed = await commitTtrpgGmNarrationFromHarnessV1({
      sessionId: candidate.productRuntimeSessionId,
      commandId: stableCommandId,
      baseSequence: candidate.baseSequence,
      baseStateHash: candidate.stateHash,
      runId: candidate.runId,
      candidateHash: candidate.candidateHash,
      actionSequence: candidate.actionSequence,
      text: candidate.narration,
      synthesisFrame: candidate.synthesisFrame,
      assertCurrentCommit: input.assertCurrentCommit,
    });
  }
  const payload = JSON.parse(committed.payloadJson) as Record<string, unknown>;
  const committedFrameHash = await hashCanonicalValue(payload.synthesisFrame);
  const candidateFrameHash = await hashCanonicalValue(candidate.synthesisFrame);
  if (
    committed.type !== "ttrpg.gm.response.recorded" ||
    payload.candidateHash !== candidate.candidateHash ||
    payload.runId !== candidate.runId ||
    payload.actionSequence !== candidate.actionSequence ||
    payload.text !== candidate.narration ||
    committedFrameHash !== candidateFrameHash
  ) {
    fail(new SfProjectCopyText("/source_095008e66050c13b77455881","已提交的 GM 叙事与候选不一致"));
  }
  const [version, state] = await Promise.all([
    readProductRuntimeStateVersion(candidate.productRuntimeSessionId),
    readProductRuntimeState(candidate.productRuntimeSessionId),
  ]);
  const narration = state.ttrpg?.product?.gmNarrations.find(
    (item) => item.candidateHash === candidate.candidateHash,
  );
  if (
    !narration ||
    narration.eventSequence !== committed.sequence ||
    narration.text !== candidate.narration
  ) {
    fail(new SfProjectCopyText("/source_629a487d4d34deb1dafc0fd1","GM 叙事提交后状态验证失败"));
  }
  const adoptionHash = await hashCanonicalValue({
    candidateHash: candidate.candidateHash,
    commandId: stableCommandId,
    eventId: committed.id,
    resultingSequence: version.sequence,
    resultingStateHash: version.stateHash,
  });
  snapshot = await readInstanceAgentRunV1(input.scope, snapshot.run.id);
  if (
    !snapshot.events.some((event) => event.type === "runtime.candidate.adopted")
  ) {
    snapshot = await appendRuntimeCandidateAdoptedV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      payload: {
        stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        adoptionHash,
        commandIds: [stableCommandId],
        baseSequence: candidate.baseSequence,
        resultingSequence: version.sequence,
      },
    });
  }
  if (
    snapshot.projection.steps[TTRPG_GM_RUNTIME_STEP_ID_V1]?.status !==
    "succeeded"
  ) {
    const attempt =
      snapshot.projection.steps[TTRPG_GM_RUNTIME_STEP_ID_V1]?.attempt ?? 1;
    snapshot = await append(input.scope, snapshot, "step.succeeded", {
      stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
      attempt,
      outputHash: adoptionHash,
    });
  }
  if (
    snapshot.projection.state !== "verifying" &&
    snapshot.projection.state !== "completed"
  ) {
    snapshot = await append(input.scope, snapshot, "verification.started", {
      verifierSetVersion: TTRPG_GM_RUNTIME_VERIFIER_SET_V1,
    });
  }
  if (snapshot.projection.state === "completed") {
    return {
      snapshot,
      candidate,
      receiptHash:
        snapshot.projection.terminalReceiptHash ??
        fail(new SfProjectCopyText("/source_f49bf860ce9983c518553087","已采用运行缺少终验回执")),
    };
  }
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.run.contractHash,
    contextManifestHashes: [candidate.contextManifestHash],
    candidateHashes: [candidate.candidateHash],
    adoptionEventIds: [],
    postStateHash: version.stateHash,
    verifierSetVersion: TTRPG_GM_RUNTIME_VERIFIER_SET_V1,
    criteria: [
      {
        id: "runtime.candidate",
        status: "passed",
        evidenceRefs: [`candidate:${candidate.candidateHash}`],
      },
      {
        id: "runtime.freshness",
        status: "passed",
        evidenceRefs: [`base:${candidate.baseSequence}:${candidate.stateHash}`],
      },
      {
        id: candidate.requiresHumanConfirmation !== false ? "runtime.author-confirmed" : "runtime.ai-gm-authorized",
        status: "passed",
        evidenceRefs: [candidate.requiresHumanConfirmation !== false ? `run:${candidate.runId}:confirmation` : `run:${candidate.runId}:session-zero-ai-authority`],
      },
      {
        id: "runtime.prose-only",
        status: "passed",
        evidenceRefs: [`sim-event:${committed.id ?? committed.sequence}`],
      },
    ],
    acceptedAt: Date.now(),
  });
  snapshot = await append(input.scope, snapshot, "verification.accepted", {
    receiptHash: receipt.receiptHash,
  });
  return { snapshot, candidate, receiptHash: receipt.receiptHash };
}

export async function rejectTtrpgGmNarrationCandidateV1(input: {
  scope: WorkspaceScope;
  runId: number;
  expectedCandidate?: { hash: string; lastSequence: number };
  assertRunCommit?: (transaction?: Transaction) => Promise<void>;
}): Promise<AgentRunSnapshotV1> {
  const saved = await readTtrpgGmNarrationCandidateV1(input);
  if (input.expectedCandidate && (saved.candidate.candidateHash !== input.expectedCandidate.hash
    || saved.snapshot.projection.lastSequence !== input.expectedCandidate.lastSequence)) fail(new SfProjectCopyText("/source_e420af2de683de483d6e13c7","主持候选确认期间已变化"));
  let { snapshot } = saved;
  const step = snapshot.projection.steps[TTRPG_GM_RUNTIME_STEP_ID_V1];
  if (step?.confirmation !== "reject") {
    if (step?.status !== "awaiting_confirmation") fail(new SfProjectCopyText("/source_9429f513e7b1b8fce28ea235","AI GM 候选当前不等待作者确认"));
    snapshot = await append(input.scope, snapshot, "confirmation.recorded", {
      stepId: TTRPG_GM_RUNTIME_STEP_ID_V1,
      candidateHash: saved.candidate.candidateHash,
      decision: "reject",
    }, input.assertRunCommit);
  }
  if (snapshot.projection.state === "cancelled") return snapshot;
  return append(input.scope, snapshot, "run.cancelled", { reason: "author-rejected-ttrpg-gm-narration" }, input.assertRunCommit);
}
