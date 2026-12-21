import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
import { db } from "../db/schema";
import { canonicalStringify } from "../agent/run/hash";
import type { ProductRuntimeCheckpoint, ProductRuntimeCheckpointPurposeV1, ProductRuntimeSession } from "../types";
import { normalizeProductRuntimeCheckpointPurposeV1 } from "./runtime-checkpoint-purpose";
import {
  hashStateJson, normalizeCommandId, parseProductRuntimeState, readLatestSessionEventSequenceV1,
  readProductRuntimeState, readSessionEvents, replayProductRuntimeEvents,
} from "./runtime-core";
import { assertProductRuntimeIntegerV1 as assertFiniteInteger, isProductRuntimeJsonObjectV1 as isObject } from "./runtime-values";

export type NormalizedProductRuntimeCheckpointV1 = ProductRuntimeCheckpoint & {
  worldGroupId: number | null;
  purpose: ProductRuntimeCheckpointPurposeV1;
  subjectKey: string | null;
};

/** Strict persisted-row parser used by readers before trusting checkpoint data. */
export function parseProductRuntimeCheckpointV1(
  value: unknown,
): NormalizedProductRuntimeCheckpointV1 {
  if (!isObject(value)) throw new SfProjectCopyError('/source_3b39db8317abf53d1df769af', "检查点记录必须是对象。");
  const id = value.id === undefined
    ? undefined
    : assertFiniteInteger(value.id, new SfProjectCopyText('/source_1f8735a2c608434f626e4e66', "检查点 id"), 1, Number.MAX_SAFE_INTEGER);
  const projectId = assertFiniteInteger(
    value.projectId,
    new SfProjectCopyText('/source_a75ab8efab0d42298d45032d', "检查点 projectId"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const worldGroupId = value.worldGroupId == null
    ? null
    : assertFiniteInteger(
      value.worldGroupId,
      new SfProjectCopyText('/source_31fc730bf66ab6455ea490ee', "检查点 worldGroupId"),
      1,
      Number.MAX_SAFE_INTEGER,
    );
  const sessionId = assertFiniteInteger(
    value.sessionId,
    new SfProjectCopyText('/source_17274008a731f157cc565c19', "检查点 sessionId"),
    1,
    Number.MAX_SAFE_INTEGER,
  );
  const throughSequence = assertFiniteInteger(
    value.throughSequence,
    new SfProjectCopyText('/source_c2b923be867b1b1527b984cb', "检查点序号"),
    0,
    Number.MAX_SAFE_INTEGER,
  );
  if (typeof value.name !== "string" || !value.name.trim() || value.name !== value.name.trim()
    || value.name.length > 200) {
    throw new SfProjectCopyError('/source_11b8f08682df5f029ec267bd', "检查点名称无效。");
  }
  const normalizedPurpose = normalizeProductRuntimeCheckpointPurposeV1({
    purpose: value.purpose,
    subjectKey: value.subjectKey,
  });
  if (value.subjectKey != null && value.subjectKey !== normalizedPurpose.subjectKey) {
    throw new SfProjectCopyError('/source_1afe3f201ad862d711b0b830', "检查点对象不是规范字符串。");
  }
  let originCommandId: string | undefined;
  if (value.originCommandId !== undefined) {
    if (typeof value.originCommandId !== 'string' || normalizeCommandId(value.originCommandId) !== value.originCommandId)
      throw new SfProjectCopyError('/source_d55e24f94a596682d6b91c97', '检查点命令身份无效。');
    originCommandId = value.originCommandId;
  }
  if (typeof value.stateJson !== "string") throw new SfProjectCopyError('/source_8ce5a6de35a33bc74dc31d66', "检查点状态正文无效。");
  const state = parseProductRuntimeState(value.stateJson);
  if (state.lastSequence !== throughSequence) {
    throw new SfProjectCopyError('/source_0d7d76932499567d87ef37b7', "检查点状态序号与 throughSequence 不一致。");
  }
  if (typeof value.stateHash !== "string" || !/^[a-f0-9]{64}$/.test(value.stateHash)) {
    throw new SfProjectCopyError('/source_9a28ab7a3cf7c2ba64e10c6f', "检查点状态 Hash 无效。");
  }
  const createdAt = assertFiniteInteger(
    value.createdAt,
    new SfProjectCopyText('/source_e2197484d7d2cfa5471c8f6b', "检查点创建时间"),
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
    ...(originCommandId === undefined ? {} : { originCommandId }),
    ...normalizedPurpose,
    stateJson: value.stateJson,
    stateHash: value.stateHash,
    createdAt,
  };
}

interface ProductRuntimeCheckpointAuthorityV1 {
  commandId: string;
  expectedStateHash: string;
  assertCurrent: (session: ProductRuntimeSession) => Promise<void>;
  damagedSource?: ProductRuntimeCheckpoint;
}

export async function createProductRuntimeCheckpoint(input: {
  sessionId: number;
  name: string;
  throughSequence?: number;
  purpose?: ProductRuntimeCheckpoint["purpose"];
  subjectKey?: string | null;
  /** Canonical source time for recovered derived checkpoints; defaults to creation time. */
  createdAt?: number;
}, authorization?: ProductRuntimeCheckpointAuthorityV1): Promise<ProductRuntimeCheckpoint> {
  if (!Number.isInteger(input.sessionId) || input.sessionId < 1) {
    throw new SfProjectCopyError('/source_0beb08f556d0e462b2942931', "检查点 sessionId 无效。");
  }
  if (typeof input.name !== "string") throw new SfProjectCopyError('/source_11b8f08682df5f029ec267bd', "检查点名称无效。");
  const purpose = normalizeProductRuntimeCheckpointPurposeV1(input);
  return db.transaction(
    "rw",
    [db.productRuntimeSessions, db.productRuntimeEvents, db.productRuntimeCheckpoints, ...(authorization ? [db.projects] : [])],
    async () => {
      const session = await db.productRuntimeSessions.get(input.sessionId);
      if (!session) throw new SfProjectCopyError2("/source_7208fd017e0c2ee04a16ef00", "产品运行会话不存在。");
      if (authorization) await authorization.assertCurrent(session);
      const events = await readSessionEvents(session);
      const latest = events.reduce(
        (max, event) => Math.max(max, event.sequence),
        0,
      );
      const throughSequence = input.throughSequence ?? latest;
      if (authorization?.damagedSource) {
        const damaged = await db.productRuntimeCheckpoints.get(authorization.damagedSource.id!);
        if (!damaged || damaged.sessionId !== session.id || damaged.throughSequence !== throughSequence ||
          canonicalStringify(damaged) !== canonicalStringify(authorization.damagedSource)) {
          throw new SfProjectCopyError('/source_990772eccc2aab117f148a08', '原损坏检查点已变化，请重新确认恢复。');
        }
      } else if (authorization && throughSequence !== latest) throw new SfProjectCopyError('/source_020f4edfc36c67f2954f91d7', '保存检查点前会话已继续，请重新确认。');
      if (
        !Number.isInteger(throughSequence) ||
        throughSequence < 0 ||
        throughSequence > latest
      ) {
        throw new SfProjectCopyError('/source_52e6cccb551305dd4edac7ae', "检查点序号不在会话事件范围内。");
      }
      const state = replayProductRuntimeEvents(
        parseProductRuntimeState(session.initialStateJson),
        events,
        throughSequence,
      );
      if (state.lastSequence !== throughSequence) {
        throw new SfProjectCopyError('/source_1e648096932b5e882ca6b6f8', "检查点序号不是可重放的会话事件边界。");
      }
      const stateJson = JSON.stringify(state);
      const name = input.name.trim() || getProjectCopy().text('/source_9cc534c84621e7a7ed2a49da', { p0: `${(throughSequence)}` });
      if (name.length > 200) throw new SfProjectCopyError('/source_82c8939719fe27c801fb8dcf', "检查点名称不能超过 200 个字符。");
      const createdAt = input.createdAt ?? Date.now();
      if (!Number.isSafeInteger(createdAt) || createdAt < 0) {
        throw new SfProjectCopyError('/source_b32734a907dc2072838a655d', "检查点创建时间无效。");
      }
      const stateHash = await hashStateJson(stateJson);
      const originCommandId = authorization ? normalizeCommandId(authorization.commandId) : undefined;
      if (authorization) {
        if (stateHash !== authorization.expectedStateHash) throw new SfProjectCopyError('/source_a7e21c7308e14987d4183397', '原生检查点状态在确认期间发生变化。');
        const prior = await db.productRuntimeCheckpoints.where('sessionId').equals(input.sessionId)
          .filter(row => row.originCommandId === originCommandId).toArray();
        if (prior.length) {
          const [row] = prior;
          if (prior.length !== 1 || row.stateHash !== stateHash || row.stateJson !== stateJson ||
            row.throughSequence !== throughSequence || row.name !== name || row.purpose !== purpose.purpose ||
            row.subjectKey !== purpose.subjectKey) throw new SfProjectCopyError('/source_18d174f8e720c4a06e5bf47c', '检查点命令已被不同操作使用。');
          return row;
        }
      }
      const checkpoint: ProductRuntimeCheckpoint = {
        projectId: session.projectId,
        worldGroupId: session.worldGroupId ?? null,
        sessionId: session.id!,
        throughSequence,
        name,
        ...(originCommandId === undefined ? {} : { originCommandId }),
        ...purpose,
        stateJson,
        stateHash,
        createdAt,
      };
      parseProductRuntimeCheckpointV1(checkpoint);
      checkpoint.id = (await db.productRuntimeCheckpoints.add(checkpoint)) as number;
      if (authorization) await authorization.assertCurrent(session);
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
  authorization?: Pick<ProductRuntimeCheckpointAuthorityV1, "commandId" | "assertCurrent"> & { damagedSource: ProductRuntimeCheckpoint },
): Promise<RecoveredProductRuntimeCheckpointV1> {
  const damaged = await db.productRuntimeCheckpoints.get(checkpointId);
  if (!damaged) throw new SfProjectCopyError('/source_0c158079379c26846de9dbc1', "待恢复的产品运行检查点不存在。");
  if (authorization && canonicalStringify(damaged) !== canonicalStringify(authorization.damagedSource)) {
    throw new SfProjectCopyError('/source_990772eccc2aab117f148a08', "原损坏检查点已变化，请重新确认恢复。");
  }
  if (await verifyProductRuntimeCheckpoint(checkpointId)) {
    throw new SfProjectCopyError('/source_6044e8f89772dab89584a6af', "产品运行检查点完整，无需恢复。");
  }
  const session = await db.productRuntimeSessions.get(damaged.sessionId);
  if (
    !session ||
    session.projectId !== damaged.projectId ||
    (session.worldGroupId ?? null) !== (damaged.worldGroupId ?? null)
  ) throw new SfProjectCopyError('/source_87c54d7326f99b7f048255f2', "损坏检查点与产品运行会话作用域不一致。");

  const events = await readSessionEvents(session);
  const latestSequence = events[events.length - 1]?.sequence ?? 0;
  if (!Number.isInteger(damaged.throughSequence) || damaged.throughSequence < 0 || damaged.throughSequence > latestSequence) {
    throw new SfProjectCopyError('/source_bacd062590febd7bf9cd8fb0', "损坏检查点序号超出可恢复事件范围。");
  }
  const recoveryName = getProjectCopy().text('/source_704c5dfdb51961c3fe91eedc', { p0: `${(checkpointId)}`, p1: `${(damaged.name)}` }).slice(0, 200);
  const candidates = (await db.productRuntimeCheckpoints
    .where("sessionId").equals(session.id!).toArray())
    .filter(row => row.id !== checkpointId && row.throughSequence <= damaged.throughSequence)
    .sort((left, right) => right.throughSequence - left.throughSequence || right.createdAt - left.createdAt);
  const existing = candidates.find(row => row.throughSequence === damaged.throughSequence && row.name === recoveryName);
  if (!authorization && existing?.id != null && await verifyProductRuntimeCheckpoint(existing.id)) {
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
  const checked = authorization && { ...authorization,
    expectedStateHash: await hashStateJson(JSON.stringify(await readProductRuntimeState(session.id!, damaged.throughSequence))) };
  const checkpoint = await createProductRuntimeCheckpoint({
    sessionId: session.id!, throughSequence: damaged.throughSequence, name: recoveryName,
  }, checked);
  if (!await verifyProductRuntimeCheckpoint(checkpoint.id!)) {
    throw new SfProjectCopyError('/source_7c2149900853bb37c0a47b00', "事件重放生成的恢复检查点未通过完整性复验。");
  }
  return { checkpoint, damagedCheckpointId: checkpointId, recoveryBaseCheckpointId };
}
