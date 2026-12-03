/** Product-owned deterministic runtime commands: adventure. */
import type { Transaction } from "dexie";
import { adventureNarrativeActionContext, availableAdventureActions, applyAdventureEffects, adventureEffectiveAbilityValue, adventureNarrativeProjection, adventureProgressionLevel } from "./runtime";
import { db } from "../db/schema";
import { applyProductRuntimeEvent, assertFormalRuntimeSourceUnchangedV1, commitNarrativeChoice, commitNarrativeChoiceWithStateV1, hashStateJson, normalizeCommandId, parseEventPayload, parseProductRuntimeState, readProductRuntimeState, readSessionEvents, replayProductRuntimeEvents, verifyFormalRuntimeSourceV1 } from "../product/runtime-core";
import { buildProductRuntimeDiceResolutionV1, parseProductRuntimeDiceExpressionV1 } from "../product/runtime-dice";
import { adventureNarrativeActionCommandIdV1 } from "./command-identity";
import { assertTextOpenWorldRuntimeNewWorkV1 } from '../open-world/source-admission';
import type { ProductRuntimeEvent, ProductRuntimeSession, ProductRuntimeEventType, ProductRuntimeState } from "../types";
export function adventureNarrativeActionCommandId(
  sessionId: number,
  choiceKey: string,
): string {
  return adventureNarrativeActionCommandIdV1(sessionId, choiceKey);
}

export async function readAdventureCommandThroughSequenceV1(event: ProductRuntimeEvent): Promise<number> {
  if (event.type === 'adventure.action.committed') return event.sequence;
  const [next, final] = await db.productRuntimeEvents.where('[sessionId+sequence]')
    .between([event.sessionId, event.sequence + 1], [event.sessionId, event.sequence + 2], true, true).toArray();
  if (next?.sequence === event.sequence + 1) {
    if (event.type === 'adventure.skill-point.allocated' && next.type === 'adventure.narrative.synced') return next.sequence;
    if (event.type === 'narrative.choice.committed' && next.type === 'narrative.node.entered' && parseEventPayload(next).causeSequence === event.sequence) {
      return final?.type === 'narrative.ending.reached' && parseEventPayload(final).enteredSequence === next.sequence ? final.sequence : next.sequence;
    }
  }
  throw new Error('[adventure] 找不到原生行动的完整事件边界。');
}

function adventureNarrativeChoiceCommandId(
  sessionId: number,
  choiceKey: string,
): string {
  return normalizeCommandId(`choice-commit:${sessionId}:${choiceKey}`);
}

/**
 * Executes the deliberately small Narrative -> Adventure public-action bridge.
 * Both phases use stable command ids, so a crash between the action and the
 * choice is recoverable by calling this function again without duplicating an
 * item, quest effect, or ending transition.
 */
export async function commitAdventureNarrativeChoice(input: {
  sessionId: number;
  choiceKey: string;
  commandId?: string;
}, authority?: AdventureCommitAuthorityV1 & { baseSequence: number; baseStateHash: string }): Promise<ProductRuntimeEvent> {
  const choiceKey = input.choiceKey.trim();
  if (!choiceKey)
    throw new Error("[adventure] Narrative Choice key 不能为空。");
  const session = await db.productRuntimeSessions.get(input.sessionId);
  if (
    !session ||
    (session.kind !== "text-adventure" && session.kind !== "text-open-world") ||
    (session.productReleaseId == null && session.productBuildId == null)
  ) {
    throw new Error("[adventure] 正式文字冒险实例不存在。");
  }
  const frozen = await verifyFormalRuntimeSourceV1(session, [
    "text-adventure",
    "text-open-world",
  ]);
  if (!frozen.runtimePackage.adventure) {
    throw new Error("[adventure] 冻结 Product RuntimePackage 缺少冒险模块。");
  }
  const bridgeChoiceCommandId = adventureNarrativeChoiceCommandId(
    session.id!,
    choiceKey,
  );
  const existingEvents = await readSessionEvents(session);
  let state = replayProductRuntimeEvents(
    parseProductRuntimeState(session.initialStateJson),
    existingEvents,
  );
  const choice = state.narrative?.choices?.find(
    (item) => item.choiceKey === choiceKey,
  );
  if (!choice || choice.sourceNodeKey !== state.narrative?.currentNodeKey) {
    const prior = existingEvents.find((event) => {
      if (event.type !== "narrative.choice.committed") return false;
      const payload = parseEventPayload(event);
      return (
        payload.choiceKey === choiceKey &&
        (event.commandId === bridgeChoiceCommandId ||
          (input.commandId != null &&
            event.commandId === normalizeCommandId(input.commandId)))
      );
    });
    if (prior) return prior;
    throw new Error("[adventure] Narrative Choice 不属于当前节点。");
  }
  const actionTags = choice.tags.filter((tag) =>
    tag.startsWith("adventure-action:"),
  );
  if (actionTags.length > 1)
    throw new Error("[adventure] Narrative Choice 只能绑定一个公共行动。");
  const choiceCommandId =
    actionTags.length === 1 && !authority
      ? bridgeChoiceCommandId
      : normalizeCommandId(input.commandId ?? "");
  const priorChoice = existingEvents.find(
    (event) => event.commandId === choiceCommandId,
  );
  if (priorChoice) {
    const payload = parseEventPayload(priorChoice);
    if (
      priorChoice.type !== "narrative.choice.committed" ||
      payload.choiceKey !== choiceKey
    ) {
      throw new Error(
        "[adventure] Narrative Choice commandId 已被不同命令使用。",
      );
    }
    return priorChoice;
  }
  let recoveredAction: ProductRuntimeEvent | undefined;
  if (actionTags.length === 1) {
    const actionKey = actionTags[0].slice("adventure-action:".length);
    const action = frozen.runtimePackage.adventure.actions.find(
      (item) => item.key === actionKey,
    );
    if (!action || action.narrativeChoiceKey !== choiceKey) {
      throw new Error(
        "[adventure] Narrative Choice 没有有效的冻结公共行动绑定。",
      );
    }
    const actionCommandId = adventureNarrativeActionCommandId(
      session.id!,
      choiceKey,
    );
    if (authority) {
      const prior = existingEvents.find(event => event.commandId === actionCommandId);
      if (prior && prior.type === "adventure.action.committed" && parseEventPayload(prior).actionKey === actionKey &&
        prior.baseSequence === authority.baseSequence && prior.baseStateHash === authority.baseStateHash && prior.sequence === state.lastSequence) {
        recoveredAction = prior;
      }
    }
    if (
      !state.adventure?.actionHistory.some(
        (item) =>
          item.actionKey === actionKey && item.commandId === actionCommandId,
      )
    ) {
      const baseStateHash = await hashStateJson(JSON.stringify(state));
      if (authority && (state.lastSequence !== authority.baseSequence || baseStateHash !== authority.baseStateHash)) {
        throw Error("文字冒险选项的已确认状态已变化");
      }
      const applied = await commitAdventureAction({
        sessionId: session.id!,
        actionKey,
        commandId: actionCommandId,
        baseSequence: state.lastSequence,
        baseStateHash,
      }, authority);
      state = await readProductRuntimeState(session.id!);
      if (authority && (applied.sequence !== state.lastSequence || applied.baseSequence !== authority.baseSequence ||
        applied.baseStateHash !== authority.baseStateHash)) throw Error("文字冒险选项行动之后的状态已变化");
      if (authority) recoveredAction = applied;
    }
  }
  const baseStateHash = await hashStateJson(JSON.stringify(state));
  if (authority && !recoveredAction && (state.lastSequence !== authority.baseSequence || baseStateHash !== authority.baseStateHash)) {
    throw Error("文字冒险选项的已确认状态已变化");
  }
  const command = {
    sessionId: session.id!,
    choiceKey,
    commandId: choiceCommandId,
    baseSequence: state.lastSequence,
    baseStateHash,
  };
  if (!authority) return commitNarrativeChoice(command);
  return (await commitNarrativeChoiceWithStateV1(command, async transaction => {
    const current = await transaction.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name).get(input.sessionId);
    if (!current) throw Error("文字冒险存档已不存在");
    await authority.assertCurrent(current, transaction);
  })).event;
}

export interface AdventureCommandEnvelope {
  sessionId: number;
  commandId: string;
  baseSequence: number;
  baseStateHash: string;
  actionKey: string;
}

export interface AdventureSkillAllocationEnvelope {
  sessionId: number;
  commandId: string;
  baseSequence: number;
  baseStateHash: string;
  abilityKey: string;
}

export interface AdventureCommitAuthorityV1 {
  assertCurrent: (session: ProductRuntimeSession, transaction: Transaction) => Promise<void>;
}

function adventureEvent(
  session: ProductRuntimeSession,
  sequence: number,
  type: ProductRuntimeEventType,
  payload: Record<string, unknown>,
  envelope?: Pick<
    AdventureCommandEnvelope,
    "commandId" | "baseSequence" | "baseStateHash"
  >,
): ProductRuntimeEvent {
  return {
    projectId: session.projectId,
    worldGroupId: session.worldGroupId ?? null,
    sessionId: session.id!,
    sequence,
    type,
    actorKey: "player",
    targetKey: null,
    commandId: envelope?.commandId ?? null,
    baseSequence: envelope?.baseSequence ?? null,
    baseStateHash: envelope?.baseStateHash ?? null,
    payloadJson: JSON.stringify(payload),
    createdAt: Date.now(),
  };
}

function adventureEffectsForOutcome(
  action: import("../types").AdventureActionDefinition,
  outcome: import("../types").AdventureCheckOutcome,
) {
  return outcome === "success"
    ? action.successEffects
    : outcome === "costly-success"
      ? action.costlySuccessEffects
      : action.failureEffects;
}

function adventureTextForOutcome(
  action: import("../types").AdventureActionDefinition,
  outcome: import("../types").AdventureCheckOutcome,
): string {
  return outcome === "success"
    ? action.successText
    : outcome === "costly-success"
      ? action.costlySuccessText
      : action.failureText;
}

async function buildAdventureInteractionStateHashes(input: {
  state: ProductRuntimeState;
  session: ProductRuntimeSession;
  action: import("../types").AdventureActionDefinition;
  commandId: string;
}): Promise<string[]> {
  if (input.action.kind !== "talk") return [];
  const binding = input.action.interaction;
  const interaction = input.state.interaction;
  if (!binding || !interaction)
    throw new Error("[adventure] talk 行动缺少共享角色互动状态。");
  const scene = interaction.sceneTemplates.find(
    (item) => item.sceneKey === binding.sceneKey,
  );
  const rule = scene?.relationshipRules.find(
    (item) => item.ruleKey === binding.ruleKey,
  );
  if (!scene || !rule)
    throw new Error("[adventure] talk 行动的冻结互动绑定无效。");
  let projected = structuredClone(input.state);
  const sceneId = `scene:${binding.sceneKey}:${projected.lastSequence + 1}`;
  const descriptors: Array<{
    type: ProductRuntimeEventType;
    payload: Record<string, unknown>;
  }> = [
    {
      type: "interaction.scene.started",
      payload: { sceneId, sceneKey: binding.sceneKey },
    },
    {
      type: "interaction.player.message.committed",
      payload: {
        messageId: `message:${binding.ruleKey}:${projected.lastSequence + 2}`,
        text: rule.playerText,
        audienceKeys: null,
      },
    },
    {
      type: "interaction.relationship.changed",
      payload: {
        fromParticipantKey: rule.fromParticipantKey,
        toParticipantKey: rule.toParticipantKey,
        dimensionKey: rule.dimensionKey,
        delta: rule.delta,
        reason: rule.reason,
        ruleKey: rule.ruleKey,
        sourceEventSequence: projected.lastSequence + 2,
        significantEventKey: rule.significantEventKey,
      },
    },
    {
      type: "interaction.scene.ended",
      payload: { sceneId, reason: `adventure-action:${input.action.key}` },
    },
  ];
  const hashes: string[] = [];
  for (const descriptor of descriptors) {
    const baseStateHash = await hashStateJson(JSON.stringify(projected));
    hashes.push(baseStateHash);
    const sequence = projected.lastSequence + 1;
    const envelope = {
      commandId: `${input.commandId.slice(0, 150)}:interaction:${sequence}`,
      baseSequence: projected.lastSequence,
      baseStateHash,
    };
    projected = applyProductRuntimeEvent(
      projected,
      adventureEvent(
        input.session,
        sequence,
        descriptor.type,
        { ...descriptor.payload, ...envelope },
        envelope,
      ),
    );
  }
  return hashes;
}

export function adventureSkillAllocationValues(
  content: import('../types').AdventureContentV2,
  state: NonNullable<ProductRuntimeState['adventure']>,
  abilityKey: string,
) {
  const ability = content.abilities.find(item => item.key === abilityKey);
  if (!ability || ability.role !== 'skill') {
    throw new Error('[adventure] 只能把技能点分配给冻结的技能。');
  }
  const skillPointResourceKey = content.progression.skillPointResourceKey;
  const skillPointResource = content.resources.find(item => item.key === skillPointResourceKey);
  const skillPointsBefore = state.resources[skillPointResourceKey];
  const abilityBefore = state.abilities[abilityKey];
  if (!skillPointResource || skillPointsBefore == null || abilityBefore == null) {
    throw new Error('[adventure] 成长状态与冻结内容不一致。');
  }
  if (skillPointsBefore - 1 < skillPointResource.minimum) {
    throw new Error('[adventure] 没有可用技能点。');
  }
  if (abilityBefore >= ability.maximum) throw new Error(`[adventure] ${ability.title}已经达到上限。`);
  return {
    abilityKey,
    skillPointResourceKey,
    abilityBefore,
    abilityAfter: abilityBefore + 1,
    skillPointsBefore,
    skillPointsAfter: skillPointsBefore - 1,
  };
}

function priorAdventureSkillAllocation(
  events: ProductRuntimeEvent[],
  input: AdventureSkillAllocationEnvelope,
  commandId: string,
  abilityKey: string,
): ProductRuntimeEvent | null {
  const prior = events.find(event => event.commandId === commandId);
  if (!prior) return null;
  const body = parseEventPayload(prior);
  if (
    prior.type !== 'adventure.skill-point.allocated'
    || body.abilityKey !== abilityKey
    || prior.baseSequence !== input.baseSequence
    || prior.baseStateHash !== input.baseStateHash
  ) {
    throw new Error('[adventure] commandId 已被不同命令使用。');
  }
  return prior;
}

/**
 * Spends one frozen V2 skill point and raises one authored skill by one level.
 * The allocation and Narrative projection refresh share one transaction, so a
 * reload can never observe a spent point without the matching ability value.
 */
export async function allocateAdventureSkillPoint(
  input: AdventureSkillAllocationEnvelope,
  authority?: AdventureCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  const commandId = normalizeCommandId(input.commandId);
  const abilityKey = input.abilityKey.trim();
  if (!abilityKey || abilityKey.length > 160) throw new Error('[adventure] 技能 key 无效。');
  if (!Number.isInteger(input.baseSequence) || input.baseSequence < 0) {
    throw new Error('[adventure] baseSequence 无效。');
  }
  if (!/^[a-f0-9]{64}$/.test(input.baseStateHash)) {
    throw new Error('[adventure] baseStateHash 无效。');
  }
  const previewSession = await db.productRuntimeSessions.get(input.sessionId);
  if (!previewSession || previewSession.kind !== 'text-adventure'
    || (previewSession.productReleaseId == null && previewSession.productBuildId == null)) {
    throw new Error('[adventure] 正式文字冒险实例不存在。');
  }
  const [previewEvents, frozen] = await Promise.all([
    readSessionEvents(previewSession),
    verifyFormalRuntimeSourceV1(previewSession, ['text-adventure']),
  ]);
  const previewPrior = priorAdventureSkillAllocation(previewEvents, input, commandId, abilityKey);
  if (previewPrior) return previewPrior;
  const content = frozen.runtimePackage.adventure;
  if (!content || content.version !== 2) throw new Error('[adventure] 冻结内容不支持技能点成长。');
  const previewState = replayProductRuntimeEvents(
    parseProductRuntimeState(previewSession.initialStateJson),
    previewEvents,
  );
  const previewStateHash = await hashStateJson(JSON.stringify(previewState));
  if (!previewState.adventure || previewState.adventure.contentHash !== frozen.packageHash) {
    throw new Error('[adventure] 实例 Product Release/Build 绑定无效。');
  }
  if (previewState.lastSequence !== input.baseSequence || previewStateHash !== input.baseStateHash) {
    throw new Error('[adventure] 冒险状态已变化，请刷新后重试。');
  }
  adventureSkillAllocationValues(content, previewState.adventure, abilityKey);

  return db.transaction(
    'rw',
    [
      db.productRuntimeSessions,
      db.productRuntimeEvents,
      db.productReleases,
      db.productBuilds,
      db.productProductions,
      db.productProductionBriefs,
      ...(authority ? [db.projects] : []),
    ],
    async transaction => {
      const sessions = transaction.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name);
      const runtimeEvents = transaction.table<ProductRuntimeEvent, number>(db.productRuntimeEvents.name);
      const session = await sessions.get(input.sessionId);
      if (!session || session.kind !== 'text-adventure'
        || (session.productReleaseId == null && session.productBuildId == null)) {
        throw new Error('[adventure] 正式文字冒险实例不存在。');
      }
      await assertFormalRuntimeSourceUnchangedV1({ previewSession, session, frozen });
      const events = await readSessionEvents(session, undefined, transaction);
      const prior = priorAdventureSkillAllocation(events, input, commandId, abilityKey);
      if (prior) return prior;
      if (session.status !== 'active') throw new Error('[adventure] 只有 active 实例可以分配技能点。');
      let projected = replayProductRuntimeEvents(
        parseProductRuntimeState(session.initialStateJson),
        events,
      );
      const stateHash = await hashStateJson(JSON.stringify(projected));
      if (projected.lastSequence !== input.baseSequence || stateHash !== input.baseStateHash) {
        throw new Error('[adventure] 冒险状态已变化，请刷新后重试。');
      }
      if (!projected.adventure || projected.adventure.contentHash !== frozen.packageHash) {
        throw new Error('[adventure] 实例 Product Release/Build 绑定无效。');
      }
      const payload = adventureSkillAllocationValues(content, projected.adventure, abilityKey);
      const allocation = adventureEvent(
        session,
        projected.lastSequence + 1,
        'adventure.skill-point.allocated',
        payload,
        { commandId, baseSequence: input.baseSequence, baseStateHash: input.baseStateHash },
      );
      projected = applyProductRuntimeEvent(projected, allocation);
      allocation.id = await runtimeEvents.add(allocation);
      const sync = adventureEvent(
        session,
        projected.lastSequence + 1,
        'adventure.narrative.synced',
        { projection: adventureNarrativeProjection(projected.adventure!) },
      );
      projected = applyProductRuntimeEvent(projected, sync);
      sync.id = await runtimeEvents.add(sync);
      await sessions.update(session.id!, { updatedAt: Date.now() });
      if (authority) await authority.assertCurrent(session, transaction);
      return allocation;
    },
  );
}

/**
 * TEXTADV-1 authoritative write path. A command expands into small domain
 * events inside one Dexie transaction; no UI or Harness candidate may submit
 * those events directly.
 */
export async function commitAdventureAction(
  input: AdventureCommandEnvelope,
  authority?: AdventureCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  input = { ...input }
  const commandId = normalizeCommandId(input.commandId);
  const actionKey = input.actionKey.trim();
  if (!actionKey || actionKey.length > 160)
    throw new Error("[adventure] 行动 key 无效。");
  if (!Number.isInteger(input.baseSequence) || input.baseSequence < 0)
    throw new Error("[adventure] baseSequence 无效。");
  if (!/^[a-f0-9]{64}$/.test(input.baseStateHash))
    throw new Error("[adventure] baseStateHash 无效。");
  const previewSession = await db.productRuntimeSessions.get(input.sessionId);
  if (
    !previewSession ||
    (previewSession.kind !== "text-adventure" &&
      previewSession.kind !== "text-open-world") ||
    (previewSession.productReleaseId == null && previewSession.productBuildId == null)
  ) {
    throw new Error("[adventure] 正式文字冒险实例不存在。");
  }
  let retainedOpenWorldEvents: ProductRuntimeEvent[] | undefined;
  if (previewSession.kind === 'text-open-world') {
    retainedOpenWorldEvents = await readSessionEvents(previewSession);
    const prior = retainedOpenWorldEvents.find(event => event.commandId === commandId);
    if (prior) {
      const body = parseEventPayload(prior);
      if (prior.type !== 'adventure.action.committed' || body.actionKey !== actionKey
        || prior.baseSequence !== input.baseSequence || prior.baseStateHash !== input.baseStateHash) {
        throw new Error('[adventure] commandId 已被不同命令使用。');
      }
      return prior;
    }
  }
  const [previewEvents, frozen] = await Promise.all([
    retainedOpenWorldEvents ?? readSessionEvents(previewSession),
    verifyFormalRuntimeSourceV1(previewSession, [
      "text-adventure",
      "text-open-world",
    ]),
  ]);
  const adventureContent = frozen.runtimePackage.adventure;
  if (!adventureContent) {
    throw new Error("[adventure] 冻结 Product RuntimePackage 缺少冒险模块。");
  }
  const previewPrior = previewEvents.find(
    (event) => event.commandId === commandId,
  );
  if (previewPrior) {
    const body = parseEventPayload(previewPrior);
    if (
      previewPrior.type !== "adventure.action.committed" ||
      body.actionKey !== actionKey ||
      previewPrior.baseSequence !== input.baseSequence ||
      previewPrior.baseStateHash !== input.baseStateHash
    ) {
      throw new Error("[adventure] commandId 已被不同命令使用。");
    }
    return previewPrior;
  }
  if (previewSession.kind === 'text-open-world') {
    assertTextOpenWorldRuntimeNewWorkV1(frozen.runtimePackage, '新增冒险兼容行动');
  }
  const previewState = replayProductRuntimeEvents(
    parseProductRuntimeState(previewSession.initialStateJson),
    previewEvents,
  );
  const previewStateHash = await hashStateJson(JSON.stringify(previewState));
  if (
    !previewState.adventure ||
    previewState.adventure.contentHash !== frozen.packageHash
  ) {
    throw new Error("[adventure] 实例 Product Release/Build 绑定无效。");
  }
  const previewAvailable = availableAdventureActions(
    adventureContent,
    previewState.adventure,
    adventureNarrativeActionContext(previewState.narrative),
  ).find((item) => item.action.key === actionKey);
  if (!previewAvailable?.available) {
    throw new Error(
      previewAvailable?.reason ||
        "[adventure] 行动不在当前位置或前置条件未满足。",
    );
  }
  if (
    previewSession.kind === "text-open-world" &&
    previewAvailable.action.kind === "move"
  ) {
    throw new Error("[text-open-world] 区域移动只能通过开放世界交通命令提交。");
  }
  const interactionStateHashes = await buildAdventureInteractionStateHashes({
    state: previewState,
    session: previewSession,
    action: previewAvailable.action,
    commandId,
  });
  return db.transaction(
    "rw",
    [
      db.productRuntimeSessions,
      db.productRuntimeEvents,
      db.productReleases,
      db.productBuilds,
      db.productProductions,
      db.productProductionBriefs,
      ...(authority ? [db.projects] : []),
    ],
    async transaction => {
      const sessions = transaction.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name);
      const runtimeEvents = transaction.table<ProductRuntimeEvent, number>(db.productRuntimeEvents.name);
      const session = await sessions.get(input.sessionId);
      if (
        !session ||
        (session.kind !== "text-adventure" && session.kind !== "text-open-world") ||
        (session.productReleaseId == null && session.productBuildId == null)
      )
        throw new Error("[adventure] 正式文字冒险实例不存在。");
      await assertFormalRuntimeSourceUnchangedV1({
        previewSession,
        session,
        frozen,
      });
      const events = await readSessionEvents(session, undefined, transaction);
      const prior = events.find((event) => event.commandId === commandId);
      if (prior) {
        const body = parseEventPayload(prior);
        if (
          prior.type !== "adventure.action.committed" ||
          body.actionKey !== actionKey ||
          prior.baseSequence !== input.baseSequence ||
          prior.baseStateHash !== input.baseStateHash
        ) {
          throw new Error("[adventure] commandId 已被不同命令使用。");
        }
        return prior;
      }
      if (session.kind === 'text-open-world') {
        assertTextOpenWorldRuntimeNewWorkV1(frozen.runtimePackage, '新增冒险兼容行动');
      }
      if (session.status !== "active")
        throw new Error("[adventure] 只有 active 实例可以行动。");
      let projected = replayProductRuntimeEvents(
        parseProductRuntimeState(session.initialStateJson),
        events,
      );
      if (projected.lastSequence !== input.baseSequence)
        throw new Error("[adventure] 冒险状态已变化，请刷新后重试。");
      if (
        previewState.lastSequence !== projected.lastSequence ||
        previewStateHash !== input.baseStateHash
      )
        throw new Error("[adventure] 冒险状态哈希已变化。");
      if (
        !projected.adventure ||
        projected.adventure.contentHash !== frozen.packageHash
      ) {
        throw new Error("[adventure] 实例 Product Release/Build 绑定无效。");
      }
      const available = availableAdventureActions(
        adventureContent,
        projected.adventure,
        adventureNarrativeActionContext(projected.narrative),
      ).find((item) => item.action.key === actionKey);
      if (!available?.available)
        throw new Error(
          available?.reason || "[adventure] 行动不在当前位置或前置条件未满足。",
        );
      const action = available.action;
      if (session.kind === "text-open-world" && action.kind === "move") {
        throw new Error("[text-open-world] 区域移动只能通过开放世界交通命令提交。");
      }
      if (action.kind === "talk") {
        const binding = action.interaction;
        if (!binding || !projected.interaction)
          throw new Error("[adventure] talk 行动缺少共享角色互动状态。");
        const scene = projected.interaction.sceneTemplates.find(
          (item) => item.sceneKey === binding.sceneKey,
        );
        const rule = scene?.relationshipRules.find(
          (item) => item.ruleKey === binding.ruleKey,
        );
        if (
          !scene ||
          !scene.participantKeys.includes(binding.participantKey) ||
          !rule ||
          rule.fromParticipantKey !== binding.participantKey
        ) {
          throw new Error("[adventure] talk 行动的冻结互动绑定无效。");
        }
        if (projected.interaction.activeScene)
          throw new Error("[adventure] 请先结束当前角色互动场景。");
      }
      let outcome: import("../types").AdventureCheckOutcome = "success";
      let evidence: import("../types").AdventureCheckEvidence | null = null;
      const remainingInteractionStateHashes = [...interactionStateHashes];
      const nextSequence = () => projected.lastSequence + 1;
      const append = async (
        type: ProductRuntimeEventType,
        payload: Record<string, unknown>,
        envelope?: boolean,
      ) => {
        const interactionEnvelope = type.startsWith("interaction.")
          ? {
              commandId: `${commandId.slice(0, 150)}:interaction:${nextSequence()}`,
              baseSequence: projected.lastSequence,
              baseStateHash:
                remainingInteractionStateHashes.shift() ??
                (() => {
                  throw new Error("[adventure] 互动状态哈希预算不足。");
                })(),
            }
          : null;
        const selectedEnvelope =
          interactionEnvelope ??
          (envelope
            ? {
                commandId,
                baseSequence: input.baseSequence,
                baseStateHash: input.baseStateHash,
              }
            : undefined);
        const event = adventureEvent(
          session,
          nextSequence(),
          type,
          interactionEnvelope
            ? { ...payload, ...interactionEnvelope }
            : payload,
          selectedEnvelope,
        );
        projected = applyProductRuntimeEvent(projected, event);
        event.id = await runtimeEvents.add(event);
        return event;
      };
      const appendProgressionIfNeeded = async () => {
        const level = adventureProgressionLevel(
          adventureContent,
          projected.adventure!,
        );
        if (level == null || adventureContent.version !== 2) return;
        const abilityKey = adventureContent.progression.levelAbilityKey;
        const before = projected.adventure!.abilities[abilityKey];
        if (level === before) return;
        await append("adventure.ability.changed", {
          abilityKey,
          before,
          after: level,
          delta: level - before,
        });
      };
      if (action.kind === "talk") {
        const binding = action.interaction!;
        const scene = projected.interaction!.sceneTemplates.find(
          (item) => item.sceneKey === binding.sceneKey,
        )!;
        const rule = scene.relationshipRules.find(
          (item) => item.ruleKey === binding.ruleKey,
        )!;
        const sceneId = `scene:${binding.sceneKey}:${nextSequence()}`;
        await append("interaction.scene.started", {
          sceneId,
          sceneKey: binding.sceneKey,
        });
        const message = await append("interaction.player.message.committed", {
          messageId: `message:${binding.ruleKey}:${nextSequence()}`,
          text: rule.playerText,
          audienceKeys: null,
        });
        await append("interaction.relationship.changed", {
          fromParticipantKey: rule.fromParticipantKey,
          toParticipantKey: rule.toParticipantKey,
          dimensionKey: rule.dimensionKey,
          delta: rule.delta,
          reason: rule.reason,
          ruleKey: rule.ruleKey,
          sourceEventSequence: message.sequence,
          significantEventKey: rule.significantEventKey,
        });
        await append("interaction.scene.ended", {
          sceneId,
          reason: `adventure-action:${action.key}`,
        });
      }
      if (action.rule.kind === "threshold") {
        const total = adventureEffectiveAbilityValue(
          adventureContent,
          projected.adventure,
          action.rule.abilityKey,
        );
        outcome = total >= action.rule.difficulty ? "success" : "failure";
        evidence = {
          eventSequence: nextSequence(),
          actionKey,
          abilityKey: action.rule.abilityKey,
          mode: "threshold",
          expression: null,
          dice: [],
          modifier: total,
          total,
          difficulty: action.rule.difficulty,
          outcome,
        };
      } else if (action.rule.kind === "random") {
        const expression = parseProductRuntimeDiceExpressionV1(action.rule.expression);
        const ability = adventureEffectiveAbilityValue(
          adventureContent,
          projected.adventure,
          action.rule.abilityKey,
        );
        const dice = buildProductRuntimeDiceResolutionV1({
          seed: session.seed,
          sequence: nextSequence(),
          expression,
          nonce: `adventure:${commandId}:${actionKey}`,
        });
        const total = dice.total + ability;
        outcome =
          total >= action.rule.difficulty
            ? "success"
            : action.rule.costlySuccessFloor != null &&
                total >= action.rule.costlySuccessFloor
              ? "costly-success"
              : "failure";
        evidence = {
          eventSequence: nextSequence(),
          actionKey,
          abilityKey: action.rule.abilityKey,
          mode: "random",
          expression: dice.expression,
          dice: dice.dice,
          modifier: dice.modifier + ability,
          total,
          difficulty: action.rule.difficulty,
          outcome,
        };
      } else if (action.rule.kind === "resource-payment") {
        const total = projected.adventure.resources[action.rule.resourceKey];
        outcome = total >= action.rule.amount ? "success" : "not-attempted";
        evidence = {
          eventSequence: nextSequence(),
          actionKey,
          abilityKey: null,
          mode: "resource-payment",
          expression: null,
          dice: [],
          modifier: 0,
          total,
          difficulty: action.rule.amount,
          outcome,
        };
      }
      if (evidence) await append("adventure.check.resolved", { evidence });
      const effects =
        outcome === "not-attempted"
          ? []
          : [
              ...(action.rule.kind === "resource-payment"
                ? [
                    {
                      op: "change-resource" as const,
                      resourceKey: action.rule.resourceKey,
                      delta: -action.rule.amount,
                    },
                  ]
                : []),
              ...adventureEffectsForOutcome(action, outcome),
            ];
      // Preflight all effects against a pure clone before the first mutating event.
      applyAdventureEffects(
        adventureContent,
        projected.adventure,
        effects,
        nextSequence(),
      );
      for (const effect of effects) {
        if (effect.op === "enter-location") {
          await append("adventure.location.left", {
            locationKey: projected.adventure!.currentLocationKey,
          });
          await append("adventure.location.entered", {
            locationKey: effect.locationKey,
          });
        } else if (effect.op === "gain-item")
          await append("adventure.item.gained", effect);
        else if (effect.op === "remove-item")
          await append("adventure.item.used", effect);
        else if (effect.op === "transfer-item")
          await append("adventure.item.transferred", effect);
        else if (effect.op === "change-item-state")
          await append("adventure.item.state-changed", effect);
        else if (effect.op === "change-resource") {
          const definition = adventureContent.resources.find(
            (item) => item.key === effect.resourceKey,
          )!;
          const before = projected.adventure!.resources[effect.resourceKey];
          const after = Math.max(
            definition.minimum,
            Math.min(definition.maximum, before + effect.delta),
          );
          if (after !== before + effect.delta)
            throw new Error(`[adventure] 资源越界:${effect.resourceKey}`);
          await append("adventure.resource.changed", {
            resourceKey: effect.resourceKey,
            before,
            after,
            delta: effect.delta,
          });
          if (adventureContent.version === 2
            && effect.resourceKey === adventureContent.progression.experienceResourceKey) {
            await appendProgressionIfNeeded();
          }
        } else if (effect.op === "change-ability") {
          const definition = adventureContent.abilities.find(
            (item) => item.key === effect.abilityKey,
          )!;
          const before = projected.adventure!.abilities[effect.abilityKey];
          const after = before + effect.delta;
          if (after < definition.minimum || after > definition.maximum)
            throw new Error(`[adventure] 能力越界:${effect.abilityKey}`);
          await append("adventure.ability.changed", {
            abilityKey: effect.abilityKey,
            before,
            after,
            delta: effect.delta,
          });
        } else if (effect.op === "apply-condition")
          await append("adventure.condition.applied", effect);
        else if (effect.op === "remove-condition")
          await append("adventure.condition.removed", effect);
        else if (effect.op === "accept-quest")
          await append("adventure.quest.accepted", effect);
        else if (effect.op === "fail-quest")
          await append("adventure.quest.failed", effect);
        else {
          await append("adventure.quest.objective-updated", effect);
          const quest = projected.adventure!.quests.find(
            (item) => item.questKey === effect.questKey,
          )!;
          if (
            quest.status === "active" &&
            quest.objectives
              .filter((item) => !item.optional)
              .every((item) => item.completed)
          ) {
            await append("adventure.quest.completed", {
              questKey: effect.questKey,
            });
            const reward = adventureContent.quests.find(
              (item) => item.key === effect.questKey,
            )!.rewardEffects;
            for (const rewardEffect of reward) {
              if (
                rewardEffect.op !== "gain-item" &&
                rewardEffect.op !== "change-resource" &&
                rewardEffect.op !== "change-ability" &&
                rewardEffect.op !== "apply-condition"
              ) {
                throw new Error(
                  "[adventure] 首期任务奖励只支持物品、资源、能力或状态。",
                );
              }
              if (rewardEffect.op === "gain-item")
                await append("adventure.item.gained", rewardEffect);
              else if (rewardEffect.op === "apply-condition")
                await append("adventure.condition.applied", rewardEffect);
              else if (rewardEffect.op === "change-ability") {
                const definition = adventureContent.abilities.find(
                  (item) => item.key === rewardEffect.abilityKey,
                )!;
                const before =
                  projected.adventure!.abilities[rewardEffect.abilityKey];
                const after = before + rewardEffect.delta;
                if (after < definition.minimum || after > definition.maximum)
                  throw new Error(
                    `[adventure] 奖励能力越界:${rewardEffect.abilityKey}`,
                  );
                await append("adventure.ability.changed", {
                  abilityKey: rewardEffect.abilityKey,
                  before,
                  after,
                  delta: rewardEffect.delta,
                });
              } else {
                const definition = adventureContent.resources.find(
                  (item) => item.key === rewardEffect.resourceKey,
                )!;
                const before =
                  projected.adventure!.resources[rewardEffect.resourceKey];
                const after = before + rewardEffect.delta;
                if (after < definition.minimum || after > definition.maximum)
                  throw new Error(
                    `[adventure] 奖励资源越界:${rewardEffect.resourceKey}`,
                  );
                await append("adventure.resource.changed", {
                  resourceKey: rewardEffect.resourceKey,
                  before,
                  after,
                  delta: rewardEffect.delta,
                });
                if (adventureContent.version === 2
                  && rewardEffect.resourceKey === adventureContent.progression.experienceResourceKey) {
                  await appendProgressionIfNeeded();
                }
              }
            }
          }
        }
      }
      await append("adventure.narrative.synced", {
        projection: adventureNarrativeProjection(projected.adventure!),
      });
      const narrative =
        outcome === "not-attempted"
          ? action.unavailableText
          : adventureTextForOutcome(action, outcome);
      const committed = await append(
        "adventure.action.committed",
        {
          commandId,
          actionKey,
          kind: action.kind,
          outcome,
          narrative,
          repeatable: action.repeatable,
        },
        true,
      );
      await sessions.update(session.id!, {
        updatedAt: Date.now(),
      });
      if (authority) await authority.assertCurrent(session, transaction);
      return committed;
    },
  );
}
