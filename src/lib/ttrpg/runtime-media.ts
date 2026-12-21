import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { projectCapabilityIssueCopyV1 } from '../../i18n/capability-readiness-copy'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from "dexie";
import { useAIConfigStore } from "../../stores/ai-config";
import { db } from "../db/schema";
import { importProductRuntimeMediaAssetV1 } from "../product/runtime-media-library";
import { readProductMediaBlobData } from "../product-production/media-blob-store";
import { hashProductProductionValueV2 } from "../product-production/hash";
import {
  detectProductImageDimensionsV1,
  resolveProductMediaProviderAdapterV1,
  type ProductMediaProviderAdapterV1,
  type ProductMediaRequestV1,
  type MediaProviderTransportV1,
} from "../product-production/media-adapters";
import { verifyProductRuntimeSource } from "../product-production/preview-source";
import {
  configuredAgnesImageEndpointHashV1,
  configuredMediaRelayUrlV1,
  inspectConfiguredAgnesImageCapabilityV1,
  resolveConfiguredAgnesImageCapabilityV1,
  resolveTrustedRelayMediaCapabilityV1,
  type ResolvedProductMediaCapabilityV1,
} from "../product-production/media-transport";
import type {
  ProductRuntimeEvent,
  ProductRuntimeSession,
  ProductRuntimeState,
  TtrpgMediaManifestV1,
  TtrpgRuntimeAssetRequestRecordV1,
  TtrpgSessionParticipantRecordV2,
  TtrpgVisualBibleV1,
  WorkspaceScope,
} from "../types";
import {
  assertRecordInScope,
  resolveScope,
  scopeTransactionTables,
} from "../workspace/scope";
import {
  applyProductRuntimeEvent,
  parseProductRuntimeState,
  replayProductRuntimeEvents,
} from "./runtime-api";
import { parseTtrpgCampaignContentV1 } from "./campaign";
import {
  avgMediaKindForTtrpgRuntimeV1,
  parseTtrpgMediaManifestV1,
  parseTtrpgVisualBibleV1,
} from "./media-contract";
import { parseRulePackV1 } from "./rule-pack";
import { createTtrpgViewerProjectionV1, type TtrpgViewerRuntimeMediaRefV1 } from "./viewer-projection";
import { readTtrpgSessionParticipantsV2 } from "./participants";
import {
  EMPTY_RUNTIME_MEDIA_ACCOUNTING, canRetryRuntimeMedia, committedRuntimeMediaCost,
  hasRuntimeMediaDispatchAuthority, hasUnresolvedRuntimeMediaAttempt, isRuntimeMediaCost, measuredRuntimeMediaCost,
  readRuntimeMediaAccounting,
} from "./runtime-media-attempt-accounting";

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
const REQUEST_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,149}$/;
const HASH = /^[a-f0-9]{64}$/;
const LEASE_MS = 5 * 60 * 1_000;

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_0d2af114a2a722fb2923300c", `[ttrpg-runtime-media] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message));
}
function key(value: string, label: string | SfProjectCopyFragment): string {
  const result = value.trim();
  if (!KEY.test(result)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP0} 无效`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  return result;
}
function requestKeyValue(value: string): string {
  const result = value.trim();
  if (!REQUEST_KEY.test(result)) fail(new SfProjectCopyText("/source_584cc7afc546ce2181382db4","requestKey 无效或超过 150 个字符"));
  return result;
}
function boundedText(
  value: string | undefined,
  label: string | SfProjectCopyFragment,
  maximum: number,
  allowEmpty = false,
): string {
  const result = (value ?? "").trim().normalize("NFC");
  if ((!allowEmpty && !result) || result.length > maximum)
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP02} 为空或过长`,{p0:sfDetailP02}))(sfCopyParameter(label)));
  return result;
}

interface RuntimeMediaContextV1 {
  session: ProductRuntimeSession;
  scope: WorkspaceScope;
  visualBible: TtrpgVisualBibleV1;
  manifest: TtrpgMediaManifestV1;
  runtimeSourceHash: string;
  campaign: ReturnType<typeof parseTtrpgCampaignContentV1>;
  rulePack: ReturnType<typeof parseRulePackV1>;
}

export interface TtrpgRuntimeMediaAuthorityV1 {
  assertCurrent(session: ProductRuntimeSession): Promise<void>;
  expectedSequence?: number;
  expectedRevision?: number;
  commandKey?: string;
  leaseId?: string;
}

async function assertMediaAuthority(input: {
  authority?: TtrpgRuntimeMediaAuthorityV1;
  session: ProductRuntimeSession;
  sequence?: number;
  revision?: number;
}) {
  if (!input.authority) return;
  if (input.sequence != null && input.authority.expectedSequence != null && input.authority.expectedSequence !== input.sequence)
    fail(new SfProjectCopyText('/source_ce64d03109be0e718bd49dc6', "已审批的媒资会话序号发生变化"));
  if (input.revision != null && input.authority.expectedRevision != null && input.authority.expectedRevision !== input.revision)
    fail(new SfProjectCopyText('/source_f0562453fa0c5e3a6df14e12', "已审批的媒资请求版本发生变化"));
  await Dexie.waitFor(input.authority.assertCurrent(input.session));
}

async function loadContext(sessionId: number, activeOnly = true): Promise<RuntimeMediaContextV1> {
  const session = await db.productRuntimeSessions.get(sessionId);
  if (
    !session ||
    session.kind !== "ttrpg" ||
    (activeOnly && session.status !== "active") ||
    session.id == null ||
    session.worldId == null ||
    session.workId == null ||
    !session.runtimeSourceHash
  )
    fail(new SfProjectCopyText("/source_0387c2eb802f59f505cc856c","active TTRPG Instance 不存在"));
  const scope = await resolveScope({
    scope: {
      projectId: session.projectId,
      worldId: session.worldId,
      workId: session.workId,
    },
  });
  let resolvedSource:
    | { kind: "release"; productReleaseId: number }
    | { kind: "build"; productBuildId: number; expectedPreviewHash: string }
    | null = null;
  if (session.productReleaseId != null) {
    resolvedSource = { kind: "release", productReleaseId: session.productReleaseId };
  } else if (session.productBuildId != null) {
    const build = await db.productBuilds.get(session.productBuildId);
    if (!build?.previewHash || build.id == null)
      fail(new SfProjectCopyText("/source_2c54717f2e607dba65aa0a74","TTRPG Build Preview 不存在"));
    resolvedSource = {
      kind: "build",
      productBuildId: build.id,
      expectedPreviewHash: build.previewHash,
    };
  }
  if (!resolvedSource) fail(new SfProjectCopyText("/source_44c658984dcf45a50ef53781","TTRPG Instance 没有冻结 Release/Build"));
  const verified = await verifyProductRuntimeSource({
    scope,
    source: resolvedSource,
  });
  if (
    verified.runtimeSourceHash !== session.runtimeSourceHash ||
    verified.runtimePackage.productType !== "ttrpg" ||
    !verified.runtimePackage.ttrpg
  )
    fail(new SfProjectCopyText("/source_8c4c2416fc59114f7fc209b0","Instance 与冻结 TTRPG RuntimePackage 不一致"));
  const rulePack = parseRulePackV1(
    verified.runtimePackage.ttrpg.rulePack.content,
  );
  const campaign = parseTtrpgCampaignContentV1(
    verified.runtimePackage.ttrpg.campaign,
    rulePack,
  );
  if (!campaign.visualBible || !campaign.mediaManifest)
    fail(new SfProjectCopyText("/source_a9d3cdfc271d73e3fd526451","旧 CampaignPack 没有运行时媒资合同"));
  return {
    session,
    scope,
    visualBible: parseTtrpgVisualBibleV1(campaign.visualBible),
    manifest: parseTtrpgMediaManifestV1(campaign.mediaManifest),
    runtimeSourceHash: verified.runtimeSourceHash,
    campaign,
    rulePack,
  };
}

function visibleSlotKeys(
  context: RuntimeMediaContextV1,
  participant: TtrpgSessionParticipantRecordV2,
  state: ProductRuntimeState,
): Set<string> {
  if (participant.assignmentState === "left" || participant.controller === "vacant") return new Set();
  const projection = createTtrpgViewerProjectionV1({
    state, campaign: context.campaign, rulePack: context.rulePack,
    role: participant.role, actorKey: participant.actorKey,
  });
  return new Set(projection.media?.slots.map(slot => slot.slotKey) ?? []);
}

function canSeeAudience(input: {
  participant: TtrpgSessionParticipantRecordV2;
  audience: TtrpgRuntimeAssetRequestRecordV1["audience"];
  targetRef: string;
}): boolean {
  if (input.participant.role === "gm") return true;
  if (input.audience === "gm-only") return false;
  if (input.participant.role === "spectator")
    return input.audience === "public";
  if (input.audience === "private")
    return input.participant.actorKey === input.targetRef;
  return true;
}

function assertRequester(input: {
  participant: TtrpgSessionParticipantRecordV2 | undefined;
  slot: TtrpgMediaManifestV1["slots"][number];
  participants: TtrpgSessionParticipantRecordV2[];
}): TtrpgSessionParticipantRecordV2 {
  const participant = input.participant;
  if (
    !participant ||
    participant.assignmentState === "left" ||
    participant.controller === "vacant" ||
    participant.role === "spectator" ||
    !canSeeAudience({
      participant,
      audience: input.slot.audience,
      targetRef: input.slot.targetRef,
    })
  ) {
    fail(new SfProjectCopyText("/source_1c69c67cd8023845699c3dc1","viewer 没有请求该媒资槽的权限"));
  }
  if (
    ["character-portrait", "character-expression", "token"].includes(
      input.slot.kind,
    )
  ) {
    const subject = input.participants.find(
      (row) => row.actorKey === input.slot.targetRef,
    );
    if (subject && !subject.consent.generatedPortraitAllowed)
      fail(new SfProjectCopyText("/source_2ba578cebdb758eb5b49c7b0","角色本人尚未同意生成肖像或 Token"));
  }
  return participant;
}

function visualAnchor(
  bible: TtrpgVisualBibleV1,
  slot: TtrpgMediaManifestV1["slots"][number],
): unknown {
  return (
    bible.characters.find(
      (character) => character.characterKey === slot.targetRef,
    ) ??
    bible.locations.find(
      (location) => location.locationKey === slot.targetRef,
    ) ??
    null
  );
}

function requestFromRow(input: {
  row: TtrpgRuntimeAssetRequestRecordV1;
  slot: TtrpgMediaManifestV1["slots"][number];
  qualityProfile: ProductMediaRequestV1["qualityProfile"];
  environment: ProductMediaRequestV1["environment"];
}): ProductMediaRequestV1 {
  return {
    schema: "storyforge.product-media-request",
    version: 1,
    requestId: input.row.requestKey,
    adapterId: input.row.adapterId,
    mediaClass: "image",
    mediaKind: avgMediaKindForTtrpgRuntimeV1(input.row.kind),
    requirementKey: "ttrpg.runtime.visual",
    artifactKey: input.row.requestKey,
    prompt: input.row.prompt,
    negativePrompt: input.row.negativePrompt,
    count: 1,
    width: input.slot.width,
    height: input.slot.height,
    durationMs: null,
    inputHash: input.row.inputHash,
    qualityProfile: input.qualityProfile,
    environment: input.environment,
    allowedDataClasses: [`ttrpg.runtime.${input.row.audience}`],
    rightsPolicyVersion: "storyforge-runtime-media-rights-v1",
  };
}

async function stateAndEvents(session: ProductRuntimeSession) {
  const events = await db.productRuntimeEvents
    .where("sessionId")
    .equals(session.id!)
    .sortBy("sequence");
  return {
    events,
    state: replayProductRuntimeEvents(
      parseProductRuntimeState(session.initialStateJson),
      events,
    ),
  };
}

function eventFor(input: {
  session: ProductRuntimeSession;
  sequence: number;
  type: ProductRuntimeEvent["type"];
  targetKey: string;
  commandId: string;
  payload: Record<string, unknown>;
}): ProductRuntimeEvent {
  return {
    projectId: input.session.projectId,
    worldGroupId: input.session.worldGroupId ?? null,
    sessionId: input.session.id!,
    sequence: input.sequence,
    type: input.type,
    actorKey: null,
    targetKey: input.targetKey,
    commandId: input.commandId,
    payloadJson: JSON.stringify(input.payload),
    createdAt: Date.now(),
  };
}

export async function enqueueTtrpgRuntimeAssetRequestV1(input: {
  sessionId: number;
  viewerKey: string;
  slotKey: string;
  requestKey: string;
  adapterId: string;
  promptAddition?: string;
  priority?: number;
  maximumRequestCostUsd?: number;
  qualityProfile?: ProductMediaRequestV1["qualityProfile"];
  environment?: ProductMediaRequestV1["environment"];
  adapter?: ProductMediaProviderAdapterV1;
  authority?: TtrpgRuntimeMediaAuthorityV1;
}): Promise<TtrpgRuntimeAssetRequestRecordV1> {
  const locale = getLang();
  const copy = getProjectCopy(locale);
  const context = await loadContext(input.sessionId);
  const viewerKey = key(input.viewerKey, "viewerKey");
  const requestKey = requestKeyValue(input.requestKey);
  const slotKey = key(input.slotKey, "slotKey");
  const adapterId = key(input.adapterId, "adapterId");
  const slot = context.manifest.slots.find((item) => item.slotKey === slotKey);
  if (!slot) fail(new SfProjectCopyText("/source_803628a1865b8ded209a32b3","媒资槽不属于冻结 CampaignPack"));
  if (
    !context.manifest.runtimePolicy.enabled ||
    context.manifest.runtimePolicy.networkPolicy === "disabled"
  ) {
    fail(new SfProjectCopyText("/source_4b2828ed375737f27ec23f6f","本战役已关闭运行时媒资生成"));
  }
  const participants = await db.ttrpgSessionParticipants
    .where("sessionId")
    .equals(input.sessionId)
    .toArray();
  const participant = assertRequester({
    participant: participants.find((row) => row.viewerKey === viewerKey),
    slot,
    participants,
  });
  if (!visibleSlotKeys(context, participant, (await stateAndEvents(context.session)).state).has(slotKey)) {
    fail(new SfProjectCopyText("/source_72bd052d64da6b0e6d341f6b","媒资槽当前对 viewer 不可见"));
  }
  const styleBibleHash = await hashProductProductionValueV2(context.visualBible);
  const promptAddition = boundedText(
    input.promptAddition,
    new SfProjectCopyText("/source_624e921ff4740c68570f5029","附加提示"),
    4_000,
    true,
  );
  const prompt = [
    context.visualBible.style.description,
    slot.promptTemplate,
    JSON.stringify(visualAnchor(context.visualBible, slot)),
    promptAddition,
    copy.text('/source_c5bc90b6ba5efc987540ca42'),
  ]
    .filter(Boolean)
    .join("\n");
  const negativePrompt = [
    ...context.visualBible.style.prohibitedElements,
    copy.text('/source_ddd76b7f1c10b500dd89b334'),
    copy.text('/source_779c0d1b067be44da0120cb4'),
    copy.text('/source_b23525172a4794856d910a6b'),
  ].join(locale === 'zh-CN' ? '；' : ', ');
  const inputHash = await hashProductProductionValueV2({
    runtimeSourceHash: context.runtimeSourceHash,
    slot,
    styleBibleHash,
    prompt,
    negativePrompt,
    adapterId,
  });
  const provisional = {
    requestKey,
    adapterId,
    kind: slot.kind,
    prompt,
    negativePrompt,
    inputHash,
  } as Pick<
    TtrpgRuntimeAssetRequestRecordV1,
    | "requestKey"
    | "adapterId"
    | "kind"
    | "prompt"
    | "negativePrompt"
    | "inputHash"
  >;
  const adapter = input.adapter ?? resolveProductMediaProviderAdapterV1(adapterId);
  if (
    adapter.capability.adapterId !== adapterId ||
    !adapter.capability.mediaClasses.includes("image")
  )
    fail(new SfProjectCopyText("/source_a91b2338f9e1c1bca4f54955","adapter 不支持图片生成"));
  const mediaRequest = requestFromRow({
    row: { ...provisional } as TtrpgRuntimeAssetRequestRecordV1,
    slot,
    qualityProfile: input.qualityProfile ?? "internal",
    environment: input.environment ?? "production",
  });
  const estimate = await adapter.estimate(mediaRequest);
  const ceiling =
    input.maximumRequestCostUsd ??
    Math.min(1, context.manifest.runtimePolicy.maximumSessionCostUsd);
  if (
    !Number.isFinite(ceiling) ||
    ceiling < 0 ||
    ceiling > context.manifest.runtimePolicy.maximumSessionCostUsd
  ) {
    fail(new SfProjectCopyText("/source_76fe8c8da99eb9a289411780","单次媒资成本上限无效"));
  }
  const reservation = estimate.estimatedCostUsd ?? ceiling;
  if (!Number.isFinite(reservation) || reservation < 0 || reservation > ceiling)
    fail(new SfProjectCopyText("/source_8e9dd9390ad099cd62828f4a","provider 估算超过单次成本上限"));
  const priority = input.priority ?? 50;
  if (!Number.isInteger(priority) || priority < 0 || priority > 100)
    fail(new SfProjectCopyText("/source_c5511c406cd5e3c82e28dacd","priority 必须是 0..100 整数"));
  return db.transaction(
    "rw",
    scopeTransactionTables(
      db.productRuntimeSessions,
      db.productRuntimeEvents,
      db.ttrpgSessionParticipants,
      db.ttrpgRuntimeAssetRequests,
    ),
    async () => {
      const session = await db.productRuntimeSessions.get(input.sessionId);
      if (
        !session ||
        session.status !== "active" ||
        session.runtimeSourceHash !== context.runtimeSourceHash
      )
        fail(new SfProjectCopyText("/source_4feb0ae21a4523e559bdb30b","Instance 在请求期间发生变化"));
      const currentParticipant = await db.ttrpgSessionParticipants.get(
        participant.id!,
      );
      if (
        !currentParticipant ||
        currentParticipant.revision !== participant.revision
      )
        fail(new SfProjectCopyText("/source_6661e5c1d088f8a30e430f02","viewer 权限在请求期间发生变化"));
      const { state } = await stateAndEvents(session);
      if (input.authority) await assertMediaAuthority({ authority: input.authority, session, sequence: state.lastSequence });
      const product = state.ttrpg?.product;
      if (
        !product?.sessionZero.completed ||
        product.safety.status !== "active" ||
        !product.media
      )
        fail(new SfProjectCopyText("/source_cea188b4487785ed5dec072b","运行时媒资需要已开团且安全状态正常"));
      if (!visibleSlotKeys(context, currentParticipant, state).has(slotKey)) {
        fail(new SfProjectCopyText("/source_72bd052d64da6b0e6d341f6b","媒资槽当前对 viewer 不可见"));
      }
      const existing = await db.ttrpgRuntimeAssetRequests
        .where("[sessionId+requestKey]")
        .equals([input.sessionId, requestKey])
        .first();
      if (existing) {
        if (
          existing.inputHash !== inputHash ||
          existing.slotKey !== slotKey ||
          existing.requesterViewerKey !== viewerKey
        ) {
          fail(new SfProjectCopyText("/source_06b350fe5041ea8b76084055","requestKey 已被不同媒资意图使用"));
        }
        return existing;
      }
      const jobs = await db.ttrpgRuntimeAssetRequests
        .where("sessionId")
        .equals(input.sessionId)
        .toArray();
      const committedCost = jobs.reduce((sum, row) => sum + committedRuntimeMediaCost(row), 0);
      if (
        committedCost + reservation >
        context.manifest.runtimePolicy.maximumSessionCostUsd
      )
        fail(new SfProjectCopyText("/source_22af776190e5acac71df0890","运行时媒资会话成本预算不足"));
      const activeOrAvailable = jobs.filter((row) =>
        ["queued", "generating", "available"].includes(row.status),
      ).length;
      if (
        activeOrAvailable >=
          context.manifest.runtimePolicy.maximumGeneratedAssets ||
        product.media.generatedCount >=
          context.manifest.runtimePolicy.maximumGeneratedAssets
      )
        fail(new SfProjectCopyText("/source_e8b1336f36b83b029efc0194","运行时媒资数量预算已满"));
      const event = eventFor({
        session,
        sequence: state.lastSequence + 1,
        type: "ttrpg.media.requested",
        targetKey: slot.slotKey,
        commandId: `media.request.${requestKey}`,
        payload: {
          requestKey,
          slotKey: slot.slotKey,
          kind: slot.kind,
          targetRef: slot.targetRef,
          audience: slot.audience,
          styleBibleHash,
        },
      });
      applyProductRuntimeEvent(state, event);
      event.id = (await db.productRuntimeEvents.add(event)) as number;
      const now = event.createdAt;
      const row: TtrpgRuntimeAssetRequestRecordV1 = {
        projectId: session.projectId,
        worldGroupId: session.worldGroupId ?? null,
        worldId: session.worldId!,
        workId: session.workId!,
        sessionId: session.id!,
        requestKey,
        slotKey: slot.slotKey,
        kind: slot.kind,
        targetRef: slot.targetRef,
        audience: slot.audience,
        requesterViewerKey: viewerKey,
        prompt,
        negativePrompt,
        fallbackText: slot.fallbackText,
        altText: slot.altText,
        styleBibleHash,
        inputHash,
        adapterId,
        status: "queued",
        priority,
        attemptCount: 0,
        maximumAttempts: context.manifest.runtimePolicy.maximumAttempts,
        maximumSessionCostUsd:
          context.manifest.runtimePolicy.maximumSessionCostUsd,
        estimatedCostUsd: estimate.estimatedCostUsd,
        costReservationUsd: reservation,
        actualCostUsd: null,
        attemptAccountingJson: EMPTY_RUNTIME_MEDIA_ACCOUNTING,
        estimatedStorageBytes: estimate.estimatedStorageBytes,
        mediaAssetId: null,
        mediaAssetVersion: null,
        mediaContentHash: null,
        processorLeaseId: null,
        processorLeaseExpiresAt: null,
        lastErrorCode: null,
        lastErrorDetail: null,
        requestedAtSequence: event.sequence,
        terminalEventSequence: null,
        revision: 1,
        createdAt: now,
        updatedAt: now,
      };
      row.id = (await db.ttrpgRuntimeAssetRequests.add(row)) as number;
      await db.productRuntimeSessions.update(session.id!, { updatedAt: now });
      return row;
    },
  );
}

async function configuredRuntimeImageCapability(input: {
  context: RuntimeMediaContextV1;
  maximumRequestCostUsd: number;
}): Promise<ResolvedProductMediaCapabilityV1 & { reviewBindingHash: string }> {
  const requirementBase = {
    requirementKey: "ttrpg.runtime.visual",
    mediaClass: "image" as const,
    operation: "generate",
    adapterFamily: "configured-media",
    minimumCapabilityVersion: "1",
    allowedDataClasses: [
      "ttrpg.runtime.public",
      "ttrpg.runtime.party",
      "ttrpg.runtime.private",
      "ttrpg.runtime.gm-only",
    ],
    maximumRequestCost: input.maximumRequestCostUsd,
    maximumTotalCost:
      input.context.manifest.runtimePolicy.maximumSessionCostUsd,
    rightsPolicyVersion:
      input.context.visualBible.provenancePolicy.rightsPolicyVersion,
    required: false,
  };
  const requirement = {
    ...requirementBase,
    capabilityHash: await hashProductProductionValueV2(requirementBase),
  };
  const projectId = input.context.scope.projectId;
  const config = useAIConfigStore.getState().config;
  const agnes = inspectConfiguredAgnesImageCapabilityV1({ projectId, config });
  if (agnes.ready) {
    const capability = await resolveConfiguredAgnesImageCapabilityV1({ projectId, config, requirement });
    const routeHash = await configuredAgnesImageEndpointHashV1({ projectId, config });
    const reviewBindingHash = await hashProductProductionValueV2({ binding: capability.binding.bindingHash, routeHash, credential: config.apiKey });
    return { ...capability, reviewBindingHash };
  }
  const relayUrl = configuredMediaRelayUrlV1();
  if (relayUrl) {
    const capability = await resolveTrustedRelayMediaCapabilityV1({ requirement, relayUrl });
    return { ...capability, reviewBindingHash: await hashProductProductionValueV2({ binding: capability.binding.bindingHash, relayUrl }) };
  }
  fail(agnes.issue ? projectCapabilityIssueCopyV1(agnes.issue) : new SfProjectCopyText('/source_5dac95503561aa9739c1aa40', "未配置可用的图片生成能力或可信媒资 Relay"));
}

export async function inspectConfiguredTtrpgRuntimeImageV1(input: { sessionId: number; maximumRequestCostUsd: number }) {
  const context = await loadContext(input.sessionId);
  const capability = await configuredRuntimeImageCapability({ context, maximumRequestCostUsd: input.maximumRequestCostUsd });
  return { adapterId: capability.binding.adapterId, bindingHash: capability.reviewBindingHash,
    maximumSessionCostUsd: context.manifest.runtimePolicy.maximumSessionCostUsd };
}

type ConfiguredMediaAuthority = {
  authority?: TtrpgRuntimeMediaAuthorityV1;
  expectedProviderBindingHash?: string;
  signal?: AbortSignal;
  waitForResult?: boolean;
};

/**
 * UI entry: persist the queue item first, then start provider work detached.
 * The returned promise never waits for image generation; refresh recovery uses
 * the same durable row and expired-lease recovery path.
 */
export async function requestConfiguredTtrpgRuntimeAssetV1(input: ConfiguredMediaAuthority & {
  sessionId: number;
  viewerKey: string;
  slotKey: string;
  requestKey: string;
  promptAddition?: string;
  priority?: number;
  maximumRequestCostUsd?: number;
  networkClass?: "wifi" | "metered" | "offline";
  onSettled?: () => void | Promise<void>;
}): Promise<TtrpgRuntimeAssetRequestRecordV1> {
  const context = await loadContext(input.sessionId);
  const maximumRequestCostUsd =
    input.maximumRequestCostUsd ??
    Math.min(1, context.manifest.runtimePolicy.maximumSessionCostUsd);
  const capability = await configuredRuntimeImageCapability({
    context,
    maximumRequestCostUsd,
  });
  if (input.expectedProviderBindingHash && capability.reviewBindingHash !== input.expectedProviderBindingHash)
    fail(new SfProjectCopyText('/source_a755dc19dd8a1ec18e670899', "已审批的媒资提供方发生变化"));
  const row = await enqueueTtrpgRuntimeAssetRequestV1({
    ...input,
    adapterId: capability.adapter.capability.adapterId,
    maximumRequestCostUsd,
    adapter: capability.adapter,
  });
  if (row.status === "queued") {
    const processing = processTtrpgRuntimeAssetRequestV1({
      requestId: row.id!,
      adapter: capability.adapter,
      transport: capability.transport,
      signal: input.signal,
      authority: input.authority && { ...input.authority, expectedSequence: row.requestedAtSequence, expectedRevision: row.revision },
      networkClass: input.networkClass,
    });
    if (input.waitForResult) return processing;
    void processing.catch(() => undefined).finally(() => void input.onSettled?.());
  }
  return row;
}

/** Retry entry for UI: authorization and retry transition remain durable before detached provider work. */
export async function retryConfiguredTtrpgRuntimeAssetRequestV1(input: ConfiguredMediaAuthority & {
  requestId: number;
  viewerKey: string;
  networkClass?: "wifi" | "metered" | "offline";
  onSettled?: () => void | Promise<void>;
}): Promise<TtrpgRuntimeAssetRequestRecordV1> {
  const original = await db.ttrpgRuntimeAssetRequests.get(input.requestId);
  if (!original) fail(new SfProjectCopyText("/source_fdc4a1b9ad2df0c5c5c81e92","媒资请求不存在"));
  if (input.authority?.expectedRevision != null && original.revision !== input.authority.expectedRevision)
    fail(new SfProjectCopyText('/source_f0562453fa0c5e3a6df14e12', "已审批的媒资请求版本发生变化"));
  const context = await loadContext(original.sessionId);
  const capability = await configuredRuntimeImageCapability({
    context,
    maximumRequestCostUsd: Math.min(
      Math.max(0, original.costReservationUsd),
      context.manifest.runtimePolicy.maximumSessionCostUsd,
    ),
  });
  if (input.expectedProviderBindingHash && capability.reviewBindingHash !== input.expectedProviderBindingHash)
    fail(new SfProjectCopyText('/source_a755dc19dd8a1ec18e670899', "已审批的媒资提供方发生变化"));
  if (capability.adapter.capability.adapterId !== original.adapterId) {
    fail(new SfProjectCopyText("/source_b5ffaa2fa4ece466b9e902e1","重试时 provider 已变化；请取消旧请求并创建新的受预算请求"));
  }
  let row = original;
  if (original.status === "queued") {
    const visible = await readVisibleTtrpgRuntimeMediaRequestsV1({ sessionId: original.sessionId, viewerKey: input.viewerKey });
    if (!visible.find(item => item.id === original.id)?.canResume) fail(new SfProjectCopyText("/source_33703d16bceb5e66f25e2c75","媒资请求不可继续发送"));
  } else {
    row = await retryTtrpgRuntimeAssetRequestV1(input);
  }
  const processing = processTtrpgRuntimeAssetRequestV1({
    requestId: row.id!,
    adapter: capability.adapter,
    transport: capability.transport,
    signal: input.signal,
    authority: input.authority && { ...input.authority, expectedRevision: row.revision,
      expectedSequence: original.status === 'queued' || input.authority.expectedSequence == null
        ? input.authority.expectedSequence : input.authority.expectedSequence + 1 },
    networkClass: input.networkClass,
  });
  if (input.waitForResult) return processing;
  void processing.catch(() => undefined).finally(() => void input.onSettled?.());
  return row;
}

function sameRuntimeMediaOwner(session: ProductRuntimeSession | undefined, context: RuntimeMediaContextV1) {
  return session?.id === context.session.id && session?.status === "active" &&
    session.runtimeSourceHash === context.runtimeSourceHash &&
    session.productBuildId === context.session.productBuildId &&
    session.productReleaseId === context.session.productReleaseId &&
    session.projectId === context.scope.projectId && session.worldId === context.scope.worldId &&
    session.workId === context.scope.workId;
}

function mediaRowBelongsToSession(row: TtrpgRuntimeAssetRequestRecordV1, session: ProductRuntimeSession) {
  return row.sessionId === session.id && row.projectId === session.projectId && row.worldGroupId === session.worldGroupId &&
    row.worldId === session.worldId && row.workId === session.workId;
}

function sameRuntimeMediaIntent(row: TtrpgRuntimeAssetRequestRecordV1 | undefined, original: TtrpgRuntimeAssetRequestRecordV1) {
  return row != null && row.id === original.id && row.sessionId === original.sessionId &&
    row.projectId === original.projectId && row.worldGroupId === original.worldGroupId &&
    row.worldId === original.worldId && row.workId === original.workId &&
    row.requestKey === original.requestKey && row.slotKey === original.slotKey &&
    row.inputHash === original.inputHash && row.requestedAtSequence === original.requestedAtSequence;
}

async function sessionMediaCommittedCost(sessionId: number) {
  const rows = await db.ttrpgRuntimeAssetRequests.where("sessionId").equals(sessionId).toArray();
  return rows.reduce((sum, row) => sum + committedRuntimeMediaCost(row), 0);
}

function markSettledMediaAttempt(row: TtrpgRuntimeAssetRequestRecordV1, sequence: number | null) {
  const accounting = readRuntimeMediaAccounting(row);
  const attempt = accounting?.attempts.find(item => item.ordinal === row.attemptCount &&
    item.dispatchKey === row.processorLeaseId);
  if (!attempt || attempt.costUsd === null || sequence === null) return row.attemptAccountingJson;
  attempt.settledSequence = sequence;
  return JSON.stringify(accounting);
}

async function terminalFailure(input: {
  context: RuntimeMediaContextV1;
  requestId: number;
  leaseId: string | null;
  errorCode: string;
  detail: string;
}): Promise<TtrpgRuntimeAssetRequestRecordV1> {
  const errorCode = key(
    input.errorCode.replace(/[^A-Za-z0-9._:-]/g, "-").slice(0, 200) ||
      "provider-failed",
    "errorCode",
  );
  const detail = boundedText(input.detail || getProjectCopy().text('/source_fccdff0cc38d978d771ce8df'), new SfProjectCopyText("/source_db5cb5a070e6c5cc677737ab","失败详情"), 2_000);
  return db.transaction(
    "rw",
    db.productRuntimeSessions,
    db.productRuntimeEvents,
    db.ttrpgRuntimeAssetRequests,
    async () => {
      const [session, row] = await Promise.all([
        db.productRuntimeSessions.get(input.context.session.id!),
        db.ttrpgRuntimeAssetRequests.get(input.requestId),
      ]);
      if (
        !session || !sameRuntimeMediaOwner(session, input.context) ||
        !row || !mediaRowBelongsToSession(row, session) ||
        row.status !== "generating" ||
        row.processorLeaseId !== input.leaseId
      )
        fail(new SfProjectCopyText("/source_199e6fe81407257c365b3feb","媒资处理租约已失效"));
      const { state } = await stateAndEvents(session);
      const slot = state.ttrpg?.product?.media.slots.find(item => item.slotKey === row.slotKey);
      let terminalEventSequence = row.terminalEventSequence;
      let updatedAt = Date.now();
      if (slot?.requestKey === row.requestKey && slot.status === "queued") {
        const event = eventFor({
          session, sequence: state.lastSequence + 1, type: "ttrpg.media.failed",
          targetKey: row.slotKey, commandId: `media.failed.${row.requestKey}.${row.attemptCount}`,
          payload: { requestKey: row.requestKey, slotKey: row.slotKey, errorCode },
        });
        applyProductRuntimeEvent(state, event);
        event.id = (await db.productRuntimeEvents.add(event)) as number;
        updatedAt = event.createdAt;
        terminalEventSequence = event.sequence;
        await db.productRuntimeSessions.update(session.id!, { updatedAt });
      }
      await db.ttrpgRuntimeAssetRequests.update(row.id!, {
        status: "failed",
        processorLeaseId: null,
        processorLeaseExpiresAt: null,
        lastErrorCode: errorCode,
        lastErrorDetail: detail,
        terminalEventSequence,
        attemptAccountingJson: markSettledMediaAttempt(row, terminalEventSequence),
        revision: row.revision + 1,
        updatedAt,
      });
      return (await db.ttrpgRuntimeAssetRequests.get(row.id!))!;
    },
  );
}

export async function processTtrpgRuntimeAssetRequestV1(input: {
  requestId: number;
  transport: MediaProviderTransportV1;
  adapter?: ProductMediaProviderAdapterV1;
  signal?: AbortSignal;
  authority?: TtrpgRuntimeMediaAuthorityV1;
  networkClass?: "wifi" | "metered" | "offline";
  qualityProfile?: ProductMediaRequestV1["qualityProfile"];
  environment?: ProductMediaRequestV1["environment"];
}): Promise<TtrpgRuntimeAssetRequestRecordV1> {
  input.signal?.throwIfAborted();
  const original = await db.ttrpgRuntimeAssetRequests.get(input.requestId);
  if (!original) fail(new SfProjectCopyText("/source_fdc4a1b9ad2df0c5c5c81e92","媒资请求不存在"));
  const context = await loadContext(original.sessionId);
  const slot = context.manifest.slots.find(
    (item) => item.slotKey === original.slotKey,
  );
  if (!slot) fail(new SfProjectCopyText("/source_0fb7e69aa2eac96917ac59fb","媒资请求槽位已漂移"));
  const leaseId = input.authority?.leaseId ?? crypto.randomUUID();
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(leaseId)) fail(new SfProjectCopyText('/source_ec588d00f702d39b00e7909b', "媒资发送租约必须使用 UUID"));
  const now = Date.now();
  const claimed = await db.transaction(
    "rw",
    input.authority ? scopeTransactionTables(db.productRuntimeSessions, db.productRuntimeEvents, db.ttrpgRuntimeAssetRequests) : [db.ttrpgRuntimeAssetRequests],
    async () => {
      const row = await db.ttrpgRuntimeAssetRequests.get(original.id!);
      if (
        !row ||
        !sameRuntimeMediaIntent(row, original) ||
        row.status !== "queued" ||
        !hasRuntimeMediaDispatchAuthority(row) ||
        row.attemptCount >= row.maximumAttempts
      )
        fail(new SfProjectCopyText("/source_a66915e18ab66510deeeb5c0","媒资请求当前不可处理或已耗尽重试"));
      if (input.authority) {
        const session = await db.productRuntimeSessions.get(row.sessionId);
        if (!session || !sameRuntimeMediaOwner(session, context)) fail(new SfProjectCopyText('/source_ca34c766111f6af6e5670bb8', "Instance 在领取任务前发生变化"));
        const { state } = await stateAndEvents(session);
        await assertMediaAuthority({ authority: input.authority, session, sequence: state.lastSequence, revision: row.revision });
      }
      const generating = await db.ttrpgRuntimeAssetRequests
        .where("[sessionId+status]")
        .equals([row.sessionId, "generating"])
        .count();
      if (
        generating >= context.manifest.runtimePolicy.maximumConcurrentRequests
      )
        fail(new SfProjectCopyText("/source_3a34cb0d89ce36e35eedd23d","运行时媒资并发已满"));
      await db.ttrpgRuntimeAssetRequests.update(row.id!, {
        status: "generating",
        attemptCount: row.attemptCount + 1,
        processorLeaseId: leaseId,
        processorLeaseExpiresAt: now + LEASE_MS,
        revision: row.revision + 1,
        updatedAt: now,
      });
      return (await db.ttrpgRuntimeAssetRequests.get(row.id!))!;
    },
  );
  const networkClass = input.networkClass ?? "wifi";
  if (
    networkClass === "offline" ||
    (context.manifest.runtimePolicy.networkPolicy === "wifi-only" &&
      networkClass !== "wifi")
  ) {
    return terminalFailure({
      context,
      requestId: claimed.id!,
      leaseId,
      errorCode: "network-policy-blocked",
      detail: getProjectCopy().text('/source_ca6214ccaceeb764dd933692'),
    });
  }
  const adapter =
    input.adapter ?? resolveProductMediaProviderAdapterV1(claimed.adapterId);
  const request = requestFromRow({
    row: claimed,
    slot,
    qualityProfile: input.qualityProfile ?? "internal",
    environment: input.environment ?? "production",
  });
  const signal = input.signal ?? new AbortController().signal;
  const maximumUsd = context.manifest.runtimePolicy.maximumSessionCostUsd;
  let dispatched = false;

  async function updateAttempt(update: (attempt: NonNullable<ReturnType<typeof readRuntimeMediaAccounting>>["attempts"][number]) => void) {
    return db.transaction("rw", db.productRuntimeSessions, db.ttrpgRuntimeAssetRequests, async () => {
      const [session, row] = await Promise.all([
        db.productRuntimeSessions.get(claimed.sessionId), db.ttrpgRuntimeAssetRequests.get(claimed.id!),
      ]);
      if (!session || session.runtimeSourceHash !== context.runtimeSourceHash ||
        session.projectId !== claimed.projectId || session.worldId !== claimed.worldId ||
        session.workId !== claimed.workId || !row || !sameRuntimeMediaIntent(row, claimed))
        fail(new SfProjectCopyText("/source_e29c07d9fb66912422c9d9a3","不能向已变更的媒资请求写入尝试证据"));
      const accounting = readRuntimeMediaAccounting(row);
      const attempt = accounting?.attempts.find(item => item.ordinal === claimed.attemptCount && item.dispatchKey === leaseId);
      if (!accounting || !attempt) fail(new SfProjectCopyText("/source_a98eb3ae33837d944e9fc4ca","媒资尝试没有已确认的发送记录"));
      update(attempt);
      await db.ttrpgRuntimeAssetRequests.update(row.id!, {
        attemptAccountingJson: JSON.stringify(accounting),
        actualCostUsd: measuredRuntimeMediaCost(accounting),
        revision: row.revision + 1,
        updatedAt: Date.now(),
      });
    });
  }

  const transport: MediaProviderTransportV1 = {
    executionLocation: input.transport.executionLocation,
    rawResponseEvidence: input.transport.rawResponseEvidence,
    async request(wire, requestSignal, onRawResponse) {
      requestSignal.throwIfAborted();
      if (dispatched || wire.adapterId !== claimed.adapterId || wire.requestId !== request.requestId)
        fail(new SfProjectCopyText("/source_1faf42d9feeb4810bc59ebb5","媒资尝试只允许发送一次与原请求一致的调用"));
      const dispatchTables = [db.productRuntimeSessions, db.productRuntimeEvents, db.ttrpgSessionParticipants, db.ttrpgRuntimeAssetRequests];
      await db.transaction("rw", input.authority ? scopeTransactionTables(...dispatchTables) : dispatchTables, async () => {
          const [session, row] = await Promise.all([
            db.productRuntimeSessions.get(claimed.sessionId), db.ttrpgRuntimeAssetRequests.get(claimed.id!),
          ]);
          if (!session || !sameRuntimeMediaOwner(session, context) || !row || !mediaRowBelongsToSession(row, session) || !sameRuntimeMediaIntent(row, claimed) ||
            row.status !== "generating" || row.processorLeaseId !== leaseId ||
            row.attemptCount !== claimed.attemptCount || (row.processorLeaseExpiresAt ?? 0) <= Date.now())
            fail(new SfProjectCopyText("/source_77f0fd1828ab4612fc32c471","媒资处理租约在发送前失效"));
          if (input.authority) await assertMediaAuthority({ authority: input.authority, session });
          const accounting = readRuntimeMediaAccounting(row);
          if (!accounting || !hasRuntimeMediaDispatchAuthority(row) ||
            accounting.attempts.some(item => item.ordinal === row.attemptCount))
            fail(new SfProjectCopyText("/source_60c0dadd993b520679ae31f6","媒资尝试存在未结算的发送记录"));
          const { state } = await stateAndEvents(session);
          const product = state.ttrpg?.product;
          const currentSlot = product?.media.slots.find(item => item.slotKey === row.slotKey);
          const participant = await db.ttrpgSessionParticipants.where("sessionId").equals(row.sessionId)
            .filter(item => item.viewerKey === row.requesterViewerKey).first();
          if (!participant || !product?.sessionZero.completed || product.safety.status !== "active" ||
            currentSlot?.requestKey !== row.requestKey || currentSlot.status !== "queued" ||
            !visibleSlotKeys(context, participant, state).has(row.slotKey)) fail(new SfProjectCopyText("/source_15b8582bc138cdfaae808990","媒资原槽位或授权在发送前失效"));
          // The generating row already holds this attempt's reservation. Do not count it twice.
          if (await sessionMediaCommittedCost(row.sessionId) > maximumUsd) fail(new SfProjectCopyText("/source_22af776190e5acac71df0890","运行时媒资会话成本预算不足"));
          requestSignal.throwIfAborted();
          accounting.attempts.push({ ordinal: row.attemptCount, afterSequence: state.lastSequence, settledSequence: null, dispatchKey: leaseId,
            reservationUsd: row.costReservationUsd, costUsd: null, receiptHash: null, candidate: null });
          await db.ttrpgRuntimeAssetRequests.update(row.id!, {
            attemptAccountingJson: JSON.stringify(accounting), revision: row.revision + 1, updatedAt: Date.now(),
          });
        });
      dispatched = true;
      const response = await input.transport.request(wire, requestSignal, onRawResponse);
      const costUsd = isRuntimeMediaCost(response.costUsd) ? response.costUsd : null;
      const receiptHash = await hashProductProductionValueV2({
        adapterId: wire.adapterId, requestId: wire.requestId, status: response.status,
        providerRequestId: response.providerRequestId, costUsd,
      });
      await updateAttempt(attempt => {
        if (attempt.receiptHash !== null) fail(new SfProjectCopyText("/source_c4365a967259ef4e0be38c7b","媒资尝试的已观察收据不能覆盖"));
        attempt.costUsd = costUsd;
        attempt.receiptHash = receiptHash;
      });
      if (response.costUsd !== null && !isRuntimeMediaCost(response.costUsd)) fail(new SfProjectCopyText("/source_fc49799a4a350394e1b53382","provider 成本收据无效"));
      return response;
    },
    ...(input.transport.fetchExternalAsset ? {
      fetchExternalAsset: (asset, fetchSignal) => {
        if (!dispatched) fail(new SfProjectCopyText("/source_be7cb4fd4d0c9775e206f878","原媒资尝试尚未发送"));
        return input.transport.fetchExternalAsset!(asset, fetchSignal);
      },
    } : {}),
  };

  try {
    if (adapter.capability.adapterId !== claimed.adapterId) fail(new SfProjectCopyText("/source_045a9a612d3a1fb28516cee3","媒资 adapter 与原请求不一致"));
    const candidates = await adapter.generate(request, transport, signal);
    if (!dispatched || candidates.length !== 1) fail(new SfProjectCopyText("/source_09543030572441e1e2d604f1","运行时媒资 adapter 必须返回一次发送的一个候选"));
    const candidate = await adapter.parseAndVerify(candidates[0]);
    signal.throwIfAborted();
    if (input.authority) await input.authority.assertCurrent(context.session);
    const dimensions = detectProductImageDimensionsV1(candidate.data);
    if (!dimensions) fail(new SfProjectCopyText("/source_ae6e5bc8c66dd235115953f7","provider 图片无法读取固有尺寸"));
    const assetKey =
      `ttrpg.runtime.${claimed.sessionId}.${claimed.requestKey}`.slice(0, 200);
    const asset = await importProductRuntimeMediaAssetV1({
      scope: context.scope,
      productRuntimeSessionId: context.session.id!,
      assetKey,
      kind: candidate.mediaKind,
      name: getProjectCopy().text('/source_de2f5790a8fe70ef26ac9d8a', { p0: claimed.slotKey }),
      blob: new Blob([candidate.data], { type: candidate.mimeType }),
      altText: claimed.altText,
      source: candidate.adapterId,
      license: `rights-policy:${candidate.rights.rightsPolicyVersion}`,
      width: dimensions.width,
      height: dimensions.height,
      durationMs: null,
      characterTag: [
        "character-portrait",
        "character-expression",
        "token",
      ].includes(claimed.kind)
        ? claimed.targetRef
        : "",
      sceneTag:
        claimed.kind === "scene" || claimed.kind === "map"
          ? claimed.targetRef
          : "",
    });
    if (asset.contentHash !== candidate.contentHash)
      fail(new SfProjectCopyText("/source_91c717fb53b445d2cba98539","统一媒资采用后 content hash 漂移"));
    if (asset.ownerKind !== "runtime" || asset.productType !== "ttrpg" ||
      asset.productRuntimeSessionId !== claimed.sessionId || asset.productReleaseId !== null ||
      asset.projectId !== claimed.projectId || asset.worldId !== claimed.worldId || asset.workId !== claimed.workId)
      fail(new SfProjectCopyText("/source_c81ea4432c14941b22b75517","媒资候选不属于原请求 Instance"));
    await updateAttempt(attempt => {
      if (attempt.receiptHash === null || attempt.candidate !== null) fail(new SfProjectCopyText("/source_3da994edde73e9b25b98fe56","不能覆盖或伪造媒资候选证据"));
      attempt.candidate = { assetKey: asset.assetKey, version: asset.version, contentHash: asset.contentHash };
    });
    const current = await db.ttrpgRuntimeAssetRequests.get(claimed.id!);
    if (current && (current.status !== "generating" || current.processorLeaseId !== leaseId)) return current;
    if (await sessionMediaCommittedCost(claimed.sessionId) > maximumUsd) {
      return terminalFailure({ context, requestId: claimed.id!, leaseId,
        errorCode: "session-cost-budget-exceeded", detail: getProjectCopy().text('/source_884f8b8ba287cf3c1c9e6c77') });
    }
    const settlementTables = [db.productRuntimeSessions, db.productRuntimeEvents, db.ttrpgRuntimeAssetRequests,
      db.productMediaAssets, db.ttrpgSessionParticipants];
    return await db.transaction(
      "rw",
      input.authority ? scopeTransactionTables(...settlementTables) : settlementTables,
      async () => {
        const [session, row, currentAsset] = await Promise.all([
          db.productRuntimeSessions.get(context.session.id!),
          db.ttrpgRuntimeAssetRequests.get(claimed.id!),
          db.productMediaAssets.get(asset.id!),
        ]);
        if (
          !session || !sameRuntimeMediaOwner(session, context) ||
          !row || !mediaRowBelongsToSession(row, session) || !sameRuntimeMediaIntent(row, claimed) ||
          row.status !== "generating" || row.processorLeaseId !== leaseId ||
          (row.processorLeaseExpiresAt ?? 0) <= Date.now() ||
          !currentAsset || currentAsset.contentHash !== candidate.contentHash ||
          currentAsset.productRuntimeSessionId !== row.sessionId
        ) fail(new SfProjectCopyText("/source_cb49e7ae23c2f7e123d93f64","媒资完成时租约或统一媒资绑定失效"));
        if (input.authority) await assertMediaAuthority({ authority: input.authority, session });
        if (await sessionMediaCommittedCost(row.sessionId) > maximumUsd)
          return terminalFailure({ context, requestId: row.id!, leaseId,
            errorCode: "session-cost-budget-exceeded", detail: getProjectCopy().text('/source_884f8b8ba287cf3c1c9e6c77') });
        const { state } = await stateAndEvents(session);
        const participant = await db.ttrpgSessionParticipants.where("sessionId").equals(row.sessionId)
          .filter(item => item.viewerKey === row.requesterViewerKey).first();
        if (!participant || state.ttrpg?.product?.safety.status !== "active" ||
          !visibleSlotKeys(context, participant, state).has(row.slotKey)) fail(new SfProjectCopyText("/source_34f1fa795d612822955466b4","媒资原授权在绑定前失效"));
        const event = eventFor({
          session,
          sequence: state.lastSequence + 1,
          type: "ttrpg.media.available",
          targetKey: row.slotKey,
          commandId: `media.available.${row.requestKey}.${row.attemptCount}`,
          payload: {
            requestKey: row.requestKey,
            slotKey: row.slotKey,
            assetKey: currentAsset.assetKey,
            mediaAssetId: currentAsset.id,
            mediaAssetVersion: currentAsset.version,
            mediaContentHash: currentAsset.contentHash,
          },
        });
        applyProductRuntimeEvent(state, event);
        event.id = (await db.productRuntimeEvents.add(event)) as number;
        const updatedAt = event.createdAt;
        await db.ttrpgRuntimeAssetRequests.update(row.id!, {
          status: "available",
          attemptAccountingJson: markSettledMediaAttempt(row, event.sequence),
          mediaAssetId: currentAsset.id!,
          mediaAssetVersion: currentAsset.version,
          mediaContentHash: currentAsset.contentHash,
          processorLeaseId: null,
          processorLeaseExpiresAt: null,
          lastErrorCode: null,
          lastErrorDetail: null,
          terminalEventSequence: event.sequence,
          revision: row.revision + 1,
          updatedAt,
        });
        await db.productRuntimeSessions.update(session.id!, { updatedAt });
        return (await db.ttrpgRuntimeAssetRequests.get(row.id!))!;
      },
    );
  } catch (cause) {
    const current = await db.ttrpgRuntimeAssetRequests.get(claimed.id!);
    if (
      current?.status !== "generating" ||
      current.processorLeaseId !== leaseId
    )
      throw cause;
    return terminalFailure({
      context,
      requestId: claimed.id!,
      leaseId,
      errorCode: dispatched && hasUnresolvedRuntimeMediaAttempt(current)
        ? "provider-outcome-unknown"
        : cause instanceof DOMException && cause.name === "AbortError"
          ? "provider-aborted"
          : "provider-generation-failed",
      detail: cause instanceof Error ? cause.message : String(cause),
    });
  }
}

export async function retryTtrpgRuntimeAssetRequestV1(input: {
  requestId: number;
  viewerKey: string;
  authority?: TtrpgRuntimeMediaAuthorityV1;
}): Promise<TtrpgRuntimeAssetRequestRecordV1> {
  const viewerKey = key(input.viewerKey, "viewerKey");
  const original = await db.ttrpgRuntimeAssetRequests.get(input.requestId);
  if (!original) fail(new SfProjectCopyText("/source_fdc4a1b9ad2df0c5c5c81e92","媒资请求不存在"));
  const context = await loadContext(original.sessionId);
  const participants = await db.ttrpgSessionParticipants
    .where("sessionId")
    .equals(original.sessionId)
    .toArray();
  const participant = participants.find((row) => row.viewerKey === viewerKey);
  if (
    !participant ||
    (participant.role !== "gm" && original.requesterViewerKey !== viewerKey)
  )
    fail(new SfProjectCopyText("/source_9ff39943cd62ffe126862798","viewer 不能重试该媒资请求"));
  return db.transaction(
    "rw",
    scopeTransactionTables(db.productRuntimeSessions, db.productRuntimeEvents, db.ttrpgRuntimeAssetRequests, db.ttrpgSessionParticipants),
    async () => {
      const [session, row] = await Promise.all([
        db.productRuntimeSessions.get(context.session.id!),
        db.ttrpgRuntimeAssetRequests.get(original.id!),
      ]);
      if (!session || !sameRuntimeMediaOwner(session, context) || !row || !mediaRowBelongsToSession(row, session) || !sameRuntimeMediaIntent(row, original) ||
        !canRetryRuntimeMedia(row, await sessionMediaCommittedCost(original.sessionId),
          context.manifest.runtimePolicy.maximumSessionCostUsd))
        fail(new SfProjectCopyText("/source_eaccfaa30c50d75c842d119b","媒资请求不可重试：尝试未结算、已耗尽或会话预算不足"));
      const { state } = await stateAndEvents(session);
      const currentParticipant = await db.ttrpgSessionParticipants.get(participant.id!);
      if (!currentParticipant || currentParticipant.revision !== participant.revision || !visibleSlotKeys(context, currentParticipant, state).has(row.slotKey))
        fail(new SfProjectCopyText('/source_db8412d8b7dcc1dd42c2670b', "viewer 不能重试当前不可见的媒资槽"));
      if (input.authority) await assertMediaAuthority({ authority: input.authority, session, sequence: state.lastSequence, revision: row.revision });
      const slot = state.ttrpg?.product?.media.slots.find(item => item.slotKey === row.slotKey);
      if (slot?.status !== "failed" || slot.requestKey !== row.requestKey)
        fail(new SfProjectCopyText("/source_599e2ccd57d90a0126dca7e0","媒资槽已更换，不能重试原请求"));
      const event = eventFor({
        session,
        sequence: state.lastSequence + 1,
        type: "ttrpg.media.requested",
        targetKey: row.slotKey,
        commandId: input.authority?.commandKey ?? `media.retry.${row.requestKey}.${row.attemptCount + 1}`,
        payload: {
          requestKey: row.requestKey,
          slotKey: row.slotKey,
          kind: row.kind,
          targetRef: row.targetRef,
          audience: row.audience,
          styleBibleHash: row.styleBibleHash,
        },
      });
      applyProductRuntimeEvent(state, event);
      event.id = (await db.productRuntimeEvents.add(event)) as number;
      const updatedAt = event.createdAt;
      await db.ttrpgRuntimeAssetRequests.update(row.id!, {
        status: "queued",
        processorLeaseId: null,
        processorLeaseExpiresAt: null,
        lastErrorCode: null,
        lastErrorDetail: null,
        terminalEventSequence: null,
        revision: row.revision + 1,
        updatedAt,
      });
      await db.productRuntimeSessions.update(session.id!, { updatedAt });
      return (await db.ttrpgRuntimeAssetRequests.get(row.id!))!;
    },
  );
}

export async function cancelTtrpgRuntimeAssetRequestV1(input: {
  requestId: number;
  viewerKey: string;
  authority?: TtrpgRuntimeMediaAuthorityV1;
}): Promise<TtrpgRuntimeAssetRequestRecordV1> {
  const viewerKey = key(input.viewerKey, "viewerKey");
  const original = await db.ttrpgRuntimeAssetRequests.get(input.requestId);
  if (!original) fail(new SfProjectCopyText("/source_fdc4a1b9ad2df0c5c5c81e92","媒资请求不存在"));
  const context = await loadContext(original.sessionId);
  const participants = await db.ttrpgSessionParticipants
    .where("sessionId")
    .equals(original.sessionId)
    .toArray();
  const participant = participants.find((row) => row.viewerKey === viewerKey);
  if (
    !participant ||
    (participant.role !== "gm" && original.requesterViewerKey !== viewerKey)
  )
    fail(new SfProjectCopyText("/source_11faa3e30dc0becae4f45f7e","viewer 不能取消该媒资请求"));
  return db.transaction(
    "rw",
    scopeTransactionTables(db.productRuntimeSessions, db.productRuntimeEvents, db.ttrpgRuntimeAssetRequests, db.ttrpgSessionParticipants),
    async () => {
      const [session, row] = await Promise.all([
        db.productRuntimeSessions.get(context.session.id!),
        db.ttrpgRuntimeAssetRequests.get(original.id!),
      ]);
      if (!session || !sameRuntimeMediaOwner(session, context) || !row || !mediaRowBelongsToSession(row, session) || !sameRuntimeMediaIntent(row, original)
        || !["queued", "failed"].includes(row.status))
        fail(new SfProjectCopyText("/source_1fc5a23452c2d2fa16409f38","媒资请求当前不可取消"));
      const { state } = await stateAndEvents(session);
      const currentParticipant = await db.ttrpgSessionParticipants.get(participant.id!);
      if (!currentParticipant || currentParticipant.revision !== participant.revision || !visibleSlotKeys(context, currentParticipant, state).has(row.slotKey))
        fail(new SfProjectCopyText('/source_b4b292a44465d0107106ca57', "viewer 不能取消当前不可见的媒资槽"));
      if (input.authority) await assertMediaAuthority({ authority: input.authority, session, sequence: state.lastSequence, revision: row.revision });
      const event = eventFor({
        session,
        sequence: state.lastSequence + 1,
        type: "ttrpg.media.cancelled",
        targetKey: row.slotKey,
        commandId: input.authority?.commandKey ?? `media.cancel.${row.requestKey}.${row.revision}`,
        payload: { requestKey: row.requestKey, slotKey: row.slotKey },
      });
      applyProductRuntimeEvent(state, event);
      event.id = (await db.productRuntimeEvents.add(event)) as number;
      const updatedAt = event.createdAt;
      await db.ttrpgRuntimeAssetRequests.update(row.id!, {
        status: "cancelled",
        processorLeaseId: null,
        processorLeaseExpiresAt: null,
        lastErrorCode: null,
        lastErrorDetail: null,
        terminalEventSequence: event.sequence,
        revision: row.revision + 1,
        updatedAt,
      });
      await db.productRuntimeSessions.update(session.id!, { updatedAt });
      return (await db.ttrpgRuntimeAssetRequests.get(row.id!))!;
    },
  );
}

/** Only an explicitly tracked claim with no dispatch can return to the queue. */
export async function recoverTtrpgRuntimeMediaQueueV1(input: {
  sessionId: number;
  now?: number;
}): Promise<number> {
  const context = await loadContext(input.sessionId);
  const now = input.now ?? Date.now();
  return db.transaction("rw", db.productRuntimeSessions, db.productRuntimeEvents, db.ttrpgRuntimeAssetRequests, async () => {
    const session = await db.productRuntimeSessions.get(input.sessionId);
    if (!sameRuntimeMediaOwner(session, context)) fail(new SfProjectCopyText("/source_8c44be995e0a70ba8845c79f","Instance 在媒资恢复期间发生变化"));
    const expired = await db.ttrpgRuntimeAssetRequests
      .where("[sessionId+status]")
      .equals([input.sessionId, "generating"])
      .filter((row) => (row.processorLeaseExpiresAt ?? 0) <= now)
      .toArray();
    for (const row of expired) {
      const accounting = readRuntimeMediaAccounting(row);
      const attempt = accounting?.attempts.find(item => item.ordinal === row.attemptCount);
      if (accounting && accounting.inherited === null && !attempt && row.attemptCount > 0) {
        await db.ttrpgRuntimeAssetRequests.update(row.id!, {
          status: "queued",
          attemptCount: row.attemptCount - 1,
          processorLeaseId: null,
          processorLeaseExpiresAt: null,
          lastErrorCode: "processor-lease-expired",
          lastErrorDetail: getProjectCopy().text('/source_c54ac3d7cfd8ba0a2bbb7cd0'),
          revision: row.revision + 1,
          updatedAt: now,
        });
      } else {
        const unknown = !attempt || attempt.costUsd === null;
        await terminalFailure({ context, requestId: row.id!, leaseId: row.processorLeaseId,
          errorCode: unknown ? "provider-outcome-unknown" : "processor-lease-expired",
          detail: unknown ? getProjectCopy().text('/source_ac146942b4f04be8c5e195b7') : getProjectCopy().text('/source_6d93f3195f7a666003d7919c') });
      }
    }
    return expired.length;
  });
}

export type VisibleTtrpgRuntimeMediaRequestV1 = Omit<TtrpgRuntimeAssetRequestRecordV1,
  "prompt" | "negativePrompt" | "processorLeaseId" | "processorLeaseExpiresAt" | "lastErrorDetail" | "attemptAccountingJson"
> & { canRetry: boolean; canResume: boolean; hasUnresolvedAttempt: boolean };

export async function readVisibleTtrpgRuntimeMediaRequestsV1(input: {
  sessionId: number;
  viewerKey: string;
}): Promise<VisibleTtrpgRuntimeMediaRequestV1[]> {
  const viewerKey = key(input.viewerKey, "viewerKey");
  const context = await loadContext(input.sessionId, false);
  return db.transaction("r", scopeTransactionTables(
    db.productRuntimeSessions, db.productRuntimeEvents,
    db.ttrpgSessionParticipants, db.ttrpgRuntimeAssetRequests,
  ), async () => {
    await resolveScope({ scope: context.scope });
    const session = await db.productRuntimeSessions.get(input.sessionId);
    if (!session || session.runtimeSourceHash !== context.runtimeSourceHash ||
      session.productBuildId !== context.session.productBuildId || session.productReleaseId !== context.session.productReleaseId ||
      session.projectId !== context.scope.projectId || session.worldId !== context.scope.worldId || session.workId !== context.scope.workId) fail(new SfProjectCopyText("/source_b6c508b1d87c79e356894567","Instance 在读取期间发生变化"));
    const participants = await readTtrpgSessionParticipantsV2(input.sessionId);
    const participant = participants.find(row => row.viewerKey === viewerKey);
    if (!participant) fail(new SfProjectCopyText("/source_889dee265387c6dd87e304dc","viewer 不属于该 TTRPG Instance"));
    const visible = visibleSlotKeys(context, participant, (await stateAndEvents(session)).state);
    const rows = await db.ttrpgRuntimeAssetRequests.where("sessionId").equals(input.sessionId).sortBy("createdAt");
    const committedUsd = rows.reduce((sum, row) => sum + committedRuntimeMediaCost(row), 0);
    return rows.filter(row => {
      const slot = context.manifest.slots.find(item => item.slotKey === row.slotKey);
      return slot && visible.has(slot.slotKey) && row.projectId === context.scope.projectId &&
        row.worldId === context.scope.worldId && row.workId === context.scope.workId &&
        row.kind === slot.kind && row.targetRef === slot.targetRef && row.audience === slot.audience &&
        row.fallbackText === slot.fallbackText && row.altText === slot.altText && canSeeAudience({
        participant,
        audience: row.audience,
        targetRef: row.targetRef,
      });
    })
    .map((row) => {
      const {
        prompt: _prompt,
        negativePrompt: _negativePrompt,
        processorLeaseId: _lease,
        processorLeaseExpiresAt: _expires,
        lastErrorDetail: _detail,
        attemptAccountingJson: _accounting,
        ...visible
      } = row;
      const canManage = participant.role === "gm" || row.requesterViewerKey === viewerKey;
      return { ...visible, canResume: canManage && row.status === "queued" &&
          row.attemptCount < row.maximumAttempts && hasRuntimeMediaDispatchAuthority(row) &&
          committedUsd <= context.manifest.runtimePolicy.maximumSessionCostUsd,
        canRetry: canManage && canRetryRuntimeMedia(row, committedUsd,
        context.manifest.runtimePolicy.maximumSessionCostUsd),
        hasUnresolvedAttempt: hasUnresolvedRuntimeMediaAttempt(row) };
    });
  });
}

export async function readTtrpgRuntimeMediaBlobV1(input: {
  scope: WorkspaceScope;
  sessionId: number;
  viewerKey: string;
} & (
  | { runtimeAsset: TtrpgViewerRuntimeMediaRefV1; mediaAssetId?: never }
  | { mediaAssetId: number; runtimeAsset?: never }
)): Promise<Blob> {
  const scope = await resolveScope({ scope: input.scope });
  // Backups remap the row FK; a replayed event can still carry the old local ID.
  // Resolve that locator through the exact replayed slot and the viewer's owned request.
  const session = await db.productRuntimeSessions.get(input.sessionId);
  if (!session || session.projectId !== scope.projectId || session.worldId !== scope.worldId ||
    session.workId !== scope.workId) fail(new SfProjectCopyText("/source_7c9d9e14a9fd05be54dff369","viewer 不能读取该运行时媒资"));
  const visible = await readVisibleTtrpgRuntimeMediaRequestsV1({
    sessionId: input.sessionId,
    viewerKey: input.viewerKey,
  });
  const slots = (await stateAndEvents(session)).state.ttrpg?.product?.media.slots ?? [];
  const stable = input.runtimeAsset;
  const slot = stable ? slots.find(item => item.status === "available" &&
    item.slotKey === stable.slotKey && item.requestKey === stable.requestKey && item.assetKey === stable.assetKey &&
    item.mediaAssetVersion === stable.version && item.mediaContentHash === stable.contentHash)
    : slots.find(item => item.status === "available" && item.mediaAssetId === input.mediaAssetId);
  if (stable && !slot) fail(new SfProjectCopyText("/source_7c9d9e14a9fd05be54dff369","viewer 不能读取该运行时媒资"));
  const candidates = visible.filter(row => row.status === "available" && (slot
    ? row.requestKey === slot.requestKey && row.slotKey === slot.slotKey &&
      row.mediaAssetVersion === slot.mediaAssetVersion && row.mediaContentHash === slot.mediaContentHash
    : row.mediaAssetId === input.mediaAssetId));
  // Stable reads fail closed if restored rows do not prove one exact binding.
  if (stable && candidates.length !== 1) fail(new SfProjectCopyText("/source_7c9d9e14a9fd05be54dff369","viewer 不能读取该运行时媒资"));
  const request = candidates[0];
  if (!request?.mediaAssetId || !request.mediaContentHash || request.mediaAssetVersion == null)
    fail(new SfProjectCopyText("/source_7c9d9e14a9fd05be54dff369","viewer 不能读取该运行时媒资"));
  const asset = await db.productMediaAssets.get(request.mediaAssetId);
  if (
    !asset ||
    asset.ownerKind !== "runtime" || asset.productType !== "ttrpg" ||
    asset.productRuntimeSessionId !== input.sessionId || asset.productReleaseId !== null ||
    !(await assertRecordInScope(scope, "productMediaAssets", asset, {
      owner: "work",
    })) ||
    (slot != null && asset.assetKey !== slot.assetKey) ||
    asset.contentHash !== request.mediaContentHash ||
    asset.version !== request.mediaAssetVersion
  )
    fail(new SfProjectCopyText("/source_0721a775c4d277d8df1d60ed","统一媒资绑定损坏或跨 Work"));
  const mediaBlob = await db.productMediaBlobs
    .where("mediaAssetId")
    .equals(asset.id!)
    .first();
  if (
    !mediaBlob ||
    !(await assertRecordInScope(scope, "productMediaBlobs", mediaBlob, {
      owner: "work",
    }))
  )
    fail(new SfProjectCopyText("/source_7e1ea240fc90235316ed8357","统一媒资字节链接缺失"));
  const data = await readProductMediaBlobData({
    scope,
    blob: mediaBlob,
    expected: {
      contentHash: asset.contentHash,
      byteSize: asset.byteSize,
      mimeType: asset.mimeType,
    },
  });
  return new Blob([data], { type: asset.mimeType });
}

/** Avoid leaking a pending crypto promise out of a Dexie transaction in callers. */
export async function hashTtrpgVisualBibleV1(
  value: TtrpgVisualBibleV1,
): Promise<string> {
  const digest = hashProductProductionValueV2(parseTtrpgVisualBibleV1(value));
  return Dexie.currentTransaction ? Dexie.waitFor(digest) : digest;
}

export function assertTtrpgRuntimeMediaHashV1(value: string): string {
  if (!HASH.test(value)) fail(new SfProjectCopyText("/source_b2b9f1174bec8c7595f5b61a","运行时媒资 hash 无效"));
  return value;
}
