import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { stableRuntimeJsonV1 } from "../product/runtime-stable-json";
import { db } from "../db/schema";
import type {
  ProductRuntimeSession,
  TtrpgCampaignContentV1,
  TtrpgSessionConsentPolicyV2,
  TtrpgSessionParticipantRecordV2,
} from "../types";
import type { TtrpgCampaignContentV2 } from "./open-contract";
import { TtrpgOpenReadConflictV1 } from "./open-read-conflict";

type ParticipantCampaign = TtrpgCampaignContentV1 | TtrpgCampaignContentV2;

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_1955c3a0e437043d8f0f1b2f", `[ttrpg-participants] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message));
}
function stableKey(value: string, label: string | SfProjectCopyFragment): string {
  const parsed = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(parsed)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP0}无效`,{p0:sfDetailP0}))(sfCopyParameter(label)));
  return parsed;
}
function defaultConsent(hasAi: boolean): TtrpgSessionConsentPolicyV2 {
  return {
    safetyBoundariesAccepted: false,
    aiIdentityDisclosed: !hasAi,
    aiAdviceAllowed: false,
    aiSubstitutionAllowed: false,
    pvpAllowed: false,
    characterDeathAllowed: false,
    sessionLoggingAllowed: true,
    generatedPortraitAllowed: false,
    publicSharingAllowed: false,
  };
}

function assertParticipant(
  row: TtrpgSessionParticipantRecordV2,
): TtrpgSessionParticipantRecordV2 {
  stableKey(row.seatKey, "seatKey");
  stableKey(row.viewerKey, "viewerKey");
  if (
    !Number.isInteger(row.projectId) ||
    row.projectId < 1 ||
    !Number.isInteger(row.worldId) ||
    row.worldId < 1 ||
    !Number.isInteger(row.workId) ||
    row.workId < 1 ||
    !Number.isInteger(row.sessionId) ||
    row.sessionId < 1 ||
    !["gm", "player", "spectator"].includes(row.role) ||
    !["human", "ai", "hybrid", "vacant"].includes(row.controller) ||
    !["assigned", "claimed", "vacant", "left"].includes(row.assignmentState) ||
    !["manual", "initiative", "natural", "pooled"].includes(row.activation) ||
    !["never", "with-owner-consent", "automatic-after-timeout"].includes(
      row.substitutionPolicy,
    ) ||
    !Number.isInteger(row.revision) ||
    row.revision < 1 ||
    !row.lastCommandId.trim() ||
    !row.lastCommandFingerprint
  ) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_0ba324b9b35b7eae2af50549",`席位记录无效:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(row.seatKey)));
  }
  if (
    (row.role === "player") !== (row.actorKey != null) ||
    (row.controller === "vacant") !== (row.assignmentState === "vacant") ||
    (row.controller === "ai" && row.humanAssignmentPolicy != null) ||
    (row.controller !== "ai" &&
      row.controller !== "vacant" &&
      row.humanAssignmentPolicy == null) ||
    (row.substitutionPolicy !== "never" &&
      !row.consent.aiSubstitutionAllowed) ||
    ((row.controller === "ai" || row.controller === "hybrid") && !row.aiProfile)
  ) {
    fail(((sfDetailP03)=>new SfProjectCopyText("/source_1445d4fa0e15b29315514947",`席位控制权或同意策略不一致:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(row.seatKey)));
  }
  if (row.actorKey) stableKey(row.actorKey, "actorKey");
  if (
    row.aiProfile &&
    (row.aiProfile.latencyBudgetMs < 250 ||
      row.aiProfile.latencyBudgetMs > 120_000 ||
      row.aiProfile.costBudgetPerSessionUsd < 0 ||
      row.aiProfile.costBudgetPerSessionUsd > 10_000)
  ) {
    fail(((sfDetailP04)=>new SfProjectCopyText("/source_4a6de128e001a0a2c8e122b6",`AI 席位预算无效:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(row.seatKey)));
  }
  return structuredClone(row);
}

export function buildInitialTtrpgParticipantsV2(input: {
  session: ProductRuntimeSession;
  campaign: ParticipantCampaign;
  now?: number;
}): TtrpgSessionParticipantRecordV2[] {
  if (
    input.session.kind !== "ttrpg" ||
    input.session.id == null ||
    input.session.worldId == null ||
    input.session.workId == null
  )
    fail(new SfProjectCopyText("/source_fb6f486871ae9f316b0612b6","只能为正式 TTRPG Instance 建立席位"));
  const now = input.now ?? Date.now();
  const playerTemplates = input.campaign.characterTemplates.filter(
    (character) => character.role === "player",
  );
  const gmMode = input.campaign.gmMode ?? "human";
  const hasAi =
    gmMode !== "human" ||
    playerTemplates.some(
      (character) => character.controller === "ai" || character.controller === "hybrid",
    );
  const common = {
    projectId: input.session.projectId,
    worldGroupId: input.session.worldGroupId ?? null,
    worldId: input.session.worldId,
    workId: input.session.workId,
    sessionId: input.session.id,
    sessionZeroAcceptedAtSequence: null,
    revision: 1,
    lastCommandId: "ttrpg-participants.initial-v2",
    lastCommandFingerprint: "initial-v2",
    createdAt: now,
    updatedAt: now,
  };
  const gm: TtrpgSessionParticipantRecordV2 = {
    ...common,
    seatKey: "gm",
    role: "gm",
    controller: gmMode,
    actorKey: null,
    viewerKey: "viewer.gm",
    assignmentState: "assigned",
    humanAssignmentPolicy: gmMode === "ai" ? null : "owner",
    activation: "manual",
    substitutionPolicy: "never",
    aiProfile:
      gmMode === "human"
        ? null
        : {
            agency: "balanced",
            riskTolerance: "balanced",
            latencyBudgetMs: 30_000,
            costBudgetPerSessionUsd: 5,
          },
    consent: defaultConsent(hasAi),
  };
  const players = playerTemplates.map(
    (template, index): TtrpgSessionParticipantRecordV2 => {
      const sourceController = template.controller ?? "human";
      if (sourceController === "gm")
        fail(((sfDetailP05)=>new SfProjectCopyText("/source_cfd88572b5a15a13e729d8d5",`玩家角色不能使用 gm controller:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(template.characterKey)));
      const controller =
        sourceController === "open" ? "vacant" : sourceController;
      const seatKey = template.seatKey ?? `player.${index + 1}`;
      return {
        ...common,
        seatKey,
        role: "player",
        controller,
        actorKey: template.characterKey,
        viewerKey: `viewer.${seatKey}`,
        assignmentState: controller === "vacant" ? "vacant" : "assigned",
        humanAssignmentPolicy:
          controller === "ai"
            ? null
            : controller === "vacant"
              ? null
              : "claim-at-session-zero",
        activation: controller === "ai" ? "initiative" : "manual",
        substitutionPolicy: "never",
        aiProfile:
          controller === "ai" || controller === "hybrid"
            ? {
                agency: "balanced",
                riskTolerance: "balanced",
                latencyBudgetMs: 20_000,
                costBudgetPerSessionUsd: 2,
              }
            : null,
        consent: defaultConsent(hasAi),
      };
    },
  );
  const records = [gm, ...players].map(assertParticipant);
  if (
    new Set(records.map((row) => row.seatKey)).size !== records.length ||
    new Set(records.map((row) => row.viewerKey)).size !== records.length ||
    new Set(players.map((row) => row.actorKey)).size !== players.length
  )
    fail(new SfProjectCopyText("/source_b793717728f44875a9574362","CampaignPack 席位、viewer 或 actor 重复"));
  return records;
}

export async function installInitialTtrpgParticipantsV2(input: {
  session: ProductRuntimeSession;
  campaign: ParticipantCampaign;
}): Promise<TtrpgSessionParticipantRecordV2[]> {
  const records = buildInitialTtrpgParticipantsV2(input);
  const existing = await db.ttrpgSessionParticipants
    .where("sessionId")
    .equals(input.session.id!)
    .toArray();
  if (existing.length) fail(new SfProjectCopyText("/source_1ec9a32ba13584a9b7fcf4a9","TTRPG Instance 已存在席位记录"));
  const ids = (await db.ttrpgSessionParticipants.bulkAdd(records, {
    allKeys: true,
  })) as number[];
  return records.map((row, index) => ({ ...row, id: ids[index] }));
}

export async function readTtrpgSessionParticipantsV2(
  sessionId: number,
): Promise<TtrpgSessionParticipantRecordV2[]> {
  if (!Number.isInteger(sessionId) || sessionId < 1) fail(new SfProjectCopyText("/source_0bdd49c038249476477cc1e1","sessionId 无效"));
  const session = await db.productRuntimeSessions.get(sessionId);
  if (!session || session.kind !== "ttrpg") fail(new SfProjectCopyText("/source_46eec49ba515fffa8d53a0e2","TTRPG Instance 不存在"));
  const rows = (
    await db.ttrpgSessionParticipants
      .where("sessionId")
      .equals(sessionId)
      .sortBy("seatKey")
  ).map(assertParticipant);
  if (!rows.length) fail(new SfProjectCopyText("/source_78461589153755fb4be4ebc8","TTRPG Instance 缺少正式席位记录"));
  if (
    rows.some(
      (row) =>
        row.projectId !== session.projectId ||
        row.worldId !== session.worldId ||
        row.workId !== session.workId,
    )
  ) {
    fail(new SfProjectCopyText("/source_777c7569eeb2a0c1aa5707f1","席位记录与 Instance scope 不一致"));
  }
  return rows;
}

export async function configureTtrpgSessionParticipantV2(input: {
  sessionId: number;
  seatKey: string;
  expectedRevision: number;
  commandId: string;
  requestedByViewerKey: string;
  controller?: "human" | "ai" | "hybrid" | "vacant";
  assignmentState?: "assigned" | "claimed" | "vacant" | "left";
  activation?: "manual" | "initiative" | "natural" | "pooled";
  substitutionPolicy?:
    "never" | "with-owner-consent" | "automatic-after-timeout";
  consent?: Partial<TtrpgSessionConsentPolicyV2>;
}, authority?: { expectedSequence: number; assertCurrent: (session: ProductRuntimeSession) => Promise<void> }): Promise<TtrpgSessionParticipantRecordV2> {
  const seatKey = stableKey(input.seatKey, "seatKey");
  const commandId = stableKey(input.commandId, "commandId");
  const requestedBy = stableKey(
    input.requestedByViewerKey,
    "requestedByViewerKey",
  );
  const commandFingerprint = stableRuntimeJsonV1({
    seatKey,
    requestedBy,
    controller: input.controller,
    assignmentState: input.assignmentState,
    activation: input.activation,
    substitutionPolicy: input.substitutionPolicy,
    consent: input.consent,
  });
  return db.transaction(
    "rw",
    [db.productRuntimeSessions, db.productRuntimeEvents, db.ttrpgSessionParticipants, ...(authority ? [db.projects] : [])],
    async () => {
      const session = await db.productRuntimeSessions.get(input.sessionId);
      if (!session || session.kind !== "ttrpg" || session.status !== "active")
        fail(new SfProjectCopyText("/source_3fd3aab1b33871c39b2bfcc8","TTRPG Instance 当前不可配置席位"));
      const events = await db.productRuntimeEvents
        .where("sessionId")
        .equals(input.sessionId)
        .toArray();
      if (authority) {
        if (events.reduce((sequence, event) => Math.max(sequence, event.sequence), 0) !== authority.expectedSequence)
          throw new TtrpgOpenReadConflictV1(new SfProjectCopyText('/source_626e3e057a064ba48a0d3b02', '席位确认期间开团进度已变化'));
        await authority.assertCurrent(session);
      }
      const rows = await db.ttrpgSessionParticipants
        .where("sessionId")
        .equals(input.sessionId)
        .toArray();
      const sessionZeroCompleted = events.some(
        (event) => event.type === "ttrpg.session-zero.completed",
      );
      if (sessionZeroCompleted)
        fail(new SfProjectCopyText("/source_8abbabcc234388b6105c5ad8","Session Zero 完成后不能改变席位控制权或同意策略"));
      const current =
        rows.find((row) => row.seatKey === seatKey) ?? fail(new SfProjectCopyText("/source_e80d8fc10634071d6ece62e5","席位不存在"));
      if (current.lastCommandId === commandId) {
        if (current.lastCommandFingerprint !== commandFingerprint)
          fail(new SfProjectCopyText("/source_d2f811caf497e47cf25185aa","commandId 已被不同席位配置使用"));
        return assertParticipant(current);
      }
      const gm = rows.find((row) => row.role === "gm") ?? fail(new SfProjectCopyText("/source_0d8eb9099037b648c96f616d","GM 席位缺失"));
      if (requestedBy !== current.viewerKey && requestedBy !== gm.viewerKey)
        fail(new SfProjectCopyText("/source_3ad6f538d7f5f2e0ee81c155","只有席位本人或 GM 可以配置该席位"));
      if (current.revision !== input.expectedRevision) {
        if (authority) throw new TtrpgOpenReadConflictV1(new SfProjectCopyText('/source_e27ea560f09d85e54041bb26', '席位已被其他配置更新，请刷新'));
        fail(new SfProjectCopyText("/source_e27ea560f09d85e54041bb26","席位已被其他配置更新，请刷新"));
      }
      const controller = input.controller ?? current.controller;
      if (current.role === "gm" && controller === "vacant")
        fail(new SfProjectCopyText("/source_6ceab3e57472c5c6eb1d0fbe","GM 席位不能空缺"));
      const consent = { ...current.consent, ...(input.consent ?? {}) };
      const substitutionPolicy =
        input.substitutionPolicy ?? current.substitutionPolicy;
      if (substitutionPolicy !== "never" && !consent.aiSubstitutionAllowed)
        fail(new SfProjectCopyText("/source_46863f293545c40587a2a53b","未记录本人同意时禁止 AI 代打"));
      const aiEnabled = controller === "ai" || controller === "hybrid";
      if (aiEnabled && !consent.aiIdentityDisclosed)
        fail(new SfProjectCopyText("/source_5ab015fec94a6b225ecfc402","启用 AI 前必须确认已披露 AI 身份"));
      const now = Date.now();
      const next = assertParticipant({
        ...current,
        controller,
        assignmentState:
          input.assignmentState ??
          (controller === "vacant"
            ? "vacant"
            : current.assignmentState === "vacant"
              ? "assigned"
              : current.assignmentState),
        humanAssignmentPolicy:
          controller === "ai" || controller === "vacant"
            ? null
            : (current.humanAssignmentPolicy ?? "claim-at-session-zero"),
        activation: input.activation ?? current.activation,
        substitutionPolicy,
        aiProfile: aiEnabled
          ? (current.aiProfile ?? {
              agency: "balanced",
              riskTolerance: "balanced",
              latencyBudgetMs: 20_000,
              costBudgetPerSessionUsd: 2,
            })
          : null,
        consent,
        revision: current.revision + 1,
        lastCommandId: commandId,
        lastCommandFingerprint: commandFingerprint,
        updatedAt: now,
      });
      await db.ttrpgSessionParticipants.put(next);
      return next;
    },
  );
}

export async function finalizeTtrpgSessionParticipantsV2(input: {
  sessionId: number;
  selectedCharacterKeys: string[];
  eventSequence: number;
  completedBy: string;
}): Promise<void> {
  const rows = await db.ttrpgSessionParticipants
    .where("sessionId")
    .equals(input.sessionId)
    .toArray();
  if (!rows.length) fail(new SfProjectCopyText("/source_978556e1cbf6a9a7cc397498","Session Zero 缺少显式席位记录"));
  const selected = new Set(input.selectedCharacterKeys);
  const activeRows = rows.filter(
    (row) =>
      row.role === "gm" || (row.actorKey != null && selected.has(row.actorKey)),
  );
  if (
    activeRows.some(
      (row) =>
        row.controller === "vacant" ||
        row.assignmentState === "vacant" ||
        row.assignmentState === "left",
    )
  ) {
    fail(new SfProjectCopyText("/source_049c2b99a739e3bbf7e09ba0","已选角色存在空缺或离席席位"));
  }
  const hasAi = activeRows.some(
    (row) => row.controller === "ai" || row.controller === "hybrid",
  );
  if (hasAi && activeRows.some((row) => !row.consent.aiIdentityDisclosed))
    fail(new SfProjectCopyText("/source_be89cd771f5a84985f707715","Session Zero 必须向所有活动席位披露 AI 身份"));
  const now = Date.now();
  for (const row of activeRows) {
    await db.ttrpgSessionParticipants.put(
      assertParticipant({
        ...row,
        assignmentState:
          row.assignmentState === "assigned" && row.controller !== "ai"
            ? "claimed"
            : row.assignmentState,
        consent: { ...row.consent, safetyBoundariesAccepted: true },
        sessionZeroAcceptedAtSequence: input.eventSequence,
        revision: row.revision + 1,
        lastCommandId: `session-zero.${input.eventSequence}.${input.completedBy}`,
        lastCommandFingerprint: stableRuntimeJsonV1({
          eventSequence: input.eventSequence,
          completedBy: input.completedBy,
        }),
        updatedAt: now,
      }),
    );
  }
}

/**
 * Called inside target Instance creation. Controller assignments and durable
 * user preferences may carry forward, but the new release never inherits a
 * completed Session Zero or safety-boundary acceptance.
 */
export async function carryTtrpgContinuationParticipantsV2(input: {
  parentSessionId: number;
  child: ProductRuntimeSession;
  transitionKey: string;
}): Promise<void> {
  if (
    input.child.id == null ||
    input.child.parentSessionId !== input.parentSessionId ||
    input.child.kind !== "ttrpg"
  )
    fail(new SfProjectCopyText("/source_36359d426fa342c87a4d085b","续团席位目标 Instance 无效"));
  const transitionKey = stableKey(input.transitionKey, "transitionKey");
  const [parentRows, childRows] = await Promise.all([
    db.ttrpgSessionParticipants
      .where("sessionId")
      .equals(input.parentSessionId)
      .toArray(),
    db.ttrpgSessionParticipants
      .where("sessionId")
      .equals(input.child.id)
      .toArray(),
  ]);
  if (!parentRows.length || !childRows.length) fail(new SfProjectCopyText("/source_4bf4d2f7667e5ccfe40a23f2","续团席位记录缺失"));
  const parentByIdentity = new Map(
    parentRows.map((row) => [
      row.role === "gm" ? "gm" : `actor:${row.actorKey}`,
      assertParticipant(row),
    ]),
  );
  const now = Date.now();
  const carried = childRows.map((row) => {
    const current = assertParticipant(row);
    const source = parentByIdentity.get(
      current.role === "gm" ? "gm" : `actor:${current.actorKey}`,
    );
    if (
      !source ||
      source.controller === "vacant" ||
      source.assignmentState === "left"
    )
      return current;
    return assertParticipant({
      ...current,
      controller: source.controller,
      assignmentState:
        source.assignmentState === "vacant"
          ? "assigned"
          : source.assignmentState,
      humanAssignmentPolicy:
        source.controller === "ai" ? null : source.humanAssignmentPolicy,
      activation: source.activation,
      substitutionPolicy: source.substitutionPolicy,
      aiProfile: structuredClone(source.aiProfile),
      consent: {
        ...structuredClone(source.consent),
        safetyBoundariesAccepted: false,
      },
      sessionZeroAcceptedAtSequence: null,
      revision: current.revision + 1,
      lastCommandId: `continuation.${transitionKey}`,
      lastCommandFingerprint: stableRuntimeJsonV1({
        parentSessionId: input.parentSessionId,
        childSessionId: input.child.id,
        transitionKey,
        seatKey: current.seatKey,
      }),
      updatedAt: now,
    });
  });
  await db.ttrpgSessionParticipants.bulkPut(carried);
}

export async function cloneTtrpgSessionParticipantsV2(input: {
  parentSessionId: number;
  child: ProductRuntimeSession;
  parentSessionKey?: string;
}): Promise<void> {
  const parentRows = await db.ttrpgSessionParticipants
    .where("sessionId")
    .equals(input.parentSessionId)
    .toArray();
  if (!parentRows.length) fail(new SfProjectCopyText("/source_84fe27def28a8c5f9695717c","正式 TTRPG 父实例缺少参与者席位权限，不能建立分支"));
  if (
    input.child.id == null ||
    input.child.worldId == null ||
    input.child.workId == null
  )
    fail(new SfProjectCopyText("/source_0c4ba11526a440e5765204c1","分支 Instance scope 无效"));
  const now = Date.now();
  const rows = parentRows.map((row) =>
    assertParticipant({
      ...row,
      id: undefined,
      projectId: input.child.projectId,
      worldGroupId: input.child.worldGroupId ?? null,
      worldId: input.child.worldId!,
      workId: input.child.workId!,
      sessionId: input.child.id!,
      revision: 1,
      lastCommandId: input.parentSessionKey ? 'branch-initialization' : `branch-from.${input.parentSessionId}`,
      lastCommandFingerprint: stableRuntimeJsonV1({
        ...(input.parentSessionKey ? { parentSessionKey: input.parentSessionKey } : { parentSessionId: input.parentSessionId }),
        seatKey: row.seatKey,
      }),
      createdAt: now,
      updatedAt: now,
    }),
  );
  await db.ttrpgSessionParticipants.bulkAdd(rows);
}
