import { assertCurrentProductEntryV1 } from '../product/product-catalog'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from "../db/schema";
import {
  createWorkspace,
  workspaceCreationTransactionTablesV1,
} from "../workspace/create-workspace";
import {
  resolveScope,
  assertRecordInScope,
  scopeTransactionTables,
  stampNewRecord,
} from "../workspace/scope";
import { updateWorkTitle } from "../workspace/works";
import { selectWorldReferenceForProductPurposeV1 } from "../world-engine/reference-cache";
import type { WorldSourcePurposeProofV1 } from "../world-engine/source-purpose-contract";
import type { ProductBriefCommitV1 } from "../product-production/commands";
import type { ProductProductionBriefV3 } from "../types/product-production";
import type { Work, WorkspaceScope } from "../types";
import {
  defaultAiTownSettings,
  serializeAiTownSettings,
  settingsFromAiTownDraft,
  parseAiTownSettings,
  type AiTownAuthoringSettingsV1,
  type AiTownAuthoringDraftV1,
} from "./authoring-contract";
export async function createAiTownDraft(
  title: string,
  settings = defaultAiTownSettings(),
  authority?: { workspaceUid: string; assertCurrent: () => void },
) {
  if (!title.trim() || title.length > 200)
    throw new Error("请填写 1～200 字的小镇名称");
  const serialized = serializeAiTownSettings(settings);
  return db.transaction(
    "rw",
    [...workspaceCreationTransactionTablesV1(), db.aiTownAuthoringDrafts],
    async () => {
      const created = await createWorkspace(
        {
          workspaceUid: authority?.workspaceUid,
          name: title.trim(),
          description: "",
          genres: [],
          status: "drafting",
          targetWordCount: 10000,
        },
        { kind: "ai-town" },
        authority?.assertCurrent,
      );
      const now = Date.now();
      await db.aiTownAuthoringDrafts.add(
        stampNewRecord(
          created.scope,
          "aiTownAuthoringDrafts",
          {
            ...created.scope,
            ...serialized,
            conversationJson: "[]",
            revision: 0,
            worldReleaseId: null,
            productionId: null,
            selectionJson: null,
            suggestionKey: null,
            preparedRevision: null,
            createdAt: now,
            updatedAt: now,
          },
          { owner: "work" },
        ),
      );
      authority?.assertCurrent();
      return created;
    },
  );
}
export async function readAiTownDraft(input: WorkspaceScope, transaction?: Transaction) {
  const scope = await resolveScope({ scope: input }, transaction);
  const drafts = transaction ? transaction.table<AiTownAuthoringDraftV1, number>(db.aiTownAuthoringDrafts.name) : db.aiTownAuthoringDrafts;
  const row = await drafts
    .where("workId")
    .equals(scope.workId)
    .first();
  if (
    !row ||
    !(await assertRecordInScope(scope, "aiTownAuthoringDrafts", row, {
      owner: "work",
    }))
  )
    throw new Error("小镇方案不存在或不属于当前作品");
  settingsFromAiTownDraft(row);
  return row;
}

export interface AiTownDraftCommitAuthorityV1 {
  tables: readonly Table[];
  assertCurrent: (transaction: Transaction) => Promise<void>;
  record: (draft: AiTownAuthoringDraftV1, title: string, transaction: Transaction) => Promise<void>;
}

export async function saveAiTownDraft(
  scope: WorkspaceScope,
  revision: number,
  settings: AiTownAuthoringSettingsV1,
  title: string,
  options?: { expectedWorkTitle: string; authority?: AiTownDraftCommitAuthorityV1 },
) {
  assertCurrentProductEntryV1('upper.ai-town')
  const capturedScope = { ...scope };
  const expectedWorkTitle = options?.expectedWorkTitle;
  if (options && typeof expectedWorkTitle !== "string")
    throw new Error("缺少本次编辑时载入的作品名称");
  if (!title.trim() || title.length > 200)
    throw new Error("请填写 1～200 字的小镇名称");
  const data = serializeAiTownSettings(settings);
  const authority = options?.authority;
  return db.transaction(
    "rw",
    scopeTransactionTables(db.aiTownAuthoringDrafts, ...(authority?.tables ?? [])),
    transaction => {
      const save = async () => {
        const row = await readAiTownDraft(capturedScope, transaction);
        if (row.revision !== revision)
          throw new Error("方案已在其他页面修改，请刷新后再保存");
        if (expectedWorkTitle !== undefined) {
          const work = await transaction.table<Work, number>(db.works.name).get(capturedScope.workId);
          if (!work || work.title !== expectedWorkTitle)
            throw new Error("作品名称已在其他页面修改，请先比较并确认本地输入后再保存");
        }
        const next = {
          ...row,
          ...data,
          revision: revision + 1,
          preparedRevision: null,
          updatedAt: Date.now(),
        };
        assertCurrentProductEntryV1('upper.ai-town')
        if (authority) await authority.assertCurrent(transaction);
        await transaction.table<AiTownAuthoringDraftV1, number>(db.aiTownAuthoringDrafts.name).put(next);
        await updateWorkTitle(capturedScope, title, transaction);
        if (authority) await authority.record(next, title.trim(), transaction);
        return next;
      };
      return authority ? Dexie.waitFor(save()) : save();
    },
  );
}
export async function selectAiTownWorld(
  scope: WorkspaceScope,
  revision: number,
  releaseId: number,
  sourceDeclarationHash?: string,
  authority?: { assertSource: (proof: WorldSourcePurposeProofV1) => void; draft: AiTownDraftCommitAuthorityV1 },
) {
  assertCurrentProductEntryV1('upper.ai-town')
  const row = await readAiTownDraft(scope);
  if (row.revision !== revision) throw new Error("方案已变化，请重新选择");
  let savedDraft: AiTownAuthoringDraftV1 | undefined;
  await selectWorldReferenceForProductPurposeV1(scope, releaseId, 'ai-town', { sourceDeclarationHash }, {
    tables: [db.aiTownAuthoringDrafts, ...(authority?.draft.tables ?? [])],
    assertSource: proof => { authority?.assertSource(proof) },
    finalize: async (localId, sourcePurpose, transaction) => {
      const latest = await readAiTownDraft(scope, transaction);
      if (latest.revision !== revision)
        throw new Error("方案已变化，请重新选择");
      const next = {
        ...latest,
        worldReleaseId: localId,
        sourcePurpose,
        selectionJson: null,
        suggestionKey: null,
        preparedRevision: null,
        revision: revision + 1,
        updatedAt: Date.now(),
      };
      await commitAiTownDraftRevisionV1(scope, next, transaction, authority?.draft);
      savedDraft = next;
    },
  });
  if (!savedDraft) throw Error('原生小镇世界选择未保存');
  return savedDraft;
}

export async function checkAiTownSourceSelectionV1(
  scope: WorkspaceScope,
  worldReleaseId: number,
  suggestionKey: string,
  selection: import("../types").ProductProductionSourceSelectionV1,
) {
  const { consultProductProductionStartV1 } = await import(
    "../product-production/service"
  );
  const catalog = await consultProductProductionStartV1({
    scope,
    worldReleaseId,
  });
  const suggestion = catalog.suggestions.find(item => item.suggestionKey === suggestionKey);
  if (!suggestion)
    throw new Error("起点不属于此世界");
  const pairs = [
    ["storyResourceKeys", "storySources"],
    ["characterResourceKeys", "characters"],
    ["importantLocationResourceKeys", "importantLocations"],
    ["artifactResourceKeys", "artifacts"],
    ["codexEntryResourceKeys", "codexEntries"],
    ["storyArcResourceKeys", "storyArcs"],
  ] as const;
  const selectedLabels: string[] = [];
  for (const [key, field] of pairs) {
    if (
      !Array.isArray(selection[key]) ||
      selection[key].some(
        (v) => !catalog.sourceOptions[field].some((o) => o.resourceKey === v),
      )
    )
      throw new Error("选择了世界出口之外的资源");
    for (const item of catalog.sourceOptions[field]) {
      if (selection[key].includes(item.resourceKey)) selectedLabels.push(item.label);
    }
  }
  return { suggestion, selectedLabels };
}

async function commitAiTownDraftRevisionV1(scope: WorkspaceScope, next: AiTownAuthoringDraftV1, transaction: Transaction,
  authority?: AiTownDraftCommitAuthorityV1) {
  assertCurrentProductEntryV1('upper.ai-town')
  if (authority) await authority.assertCurrent(transaction);
  await transaction.table<AiTownAuthoringDraftV1, number>(db.aiTownAuthoringDrafts.name).put(next);
  if (authority) {
    const work = await transaction.table<Work, number>(db.works.name).get(scope.workId);
    if (!work) throw Error('方案所属作品不存在');
    await authority.record(next, work.title, transaction);
  }
}

export async function saveAiTownSourceSelection(
  scope: WorkspaceScope,
  revision: number,
  suggestionKey: string,
  selection: import("../types").ProductProductionSourceSelectionV1,
  authority?: AiTownDraftCommitAuthorityV1,
) {
  assertCurrentProductEntryV1('upper.ai-town')
  const row = await readAiTownDraft(scope);
  if (!row.worldReleaseId) throw new Error("请选择世界版本");
  await checkAiTownSourceSelectionV1(scope, row.worldReleaseId, suggestionKey, selection);
  return db.transaction(
    "rw",
    scopeTransactionTables(db.aiTownAuthoringDrafts, ...(authority?.tables ?? [])),
    transaction => Dexie.waitFor((async () => {
      const current = await readAiTownDraft(scope, transaction);
      if (current.revision !== revision)
        throw new Error("方案已变化，请重新选择");
      const next = {
        ...current,
        suggestionKey,
        selectionJson: JSON.stringify(selection),
        preparedRevision: null,
        revision: revision + 1,
        updatedAt: Date.now(),
      };
      await commitAiTownDraftRevisionV1(scope, next, transaction, authority);
      return next;
    })()),
  );
}

export async function previewAiTownBriefV1(scope: WorkspaceScope, revision: number) {
  assertCurrentProductEntryV1('upper.ai-town')
  const {
    consultProductProductionStartV1,
    compileProductProductionBriefV3,
  } = await import("../product-production/service");
  const row = await readAiTownDraft(scope);
  if (row.revision !== revision) throw new Error("方案已变化，请刷新");
  if (!row.worldReleaseId) throw new Error("开始制作，需要一个世界引擎");
  const settings = settingsFromAiTownDraft(row);
  const sources = await consultProductProductionStartV1({
    scope,
    worldReleaseId: row.worldReleaseId,
  });
  const suggestion =
    sources.suggestions.find((s) => s.suggestionKey === row.suggestionKey) ??
    sources.suggestions.find((s) =>
      s.recommendedProductTypes.includes("ai-town"),
    ) ??
    sources.suggestions[0];
  if (!suggestion) throw new Error("世界没有可用起点");
  const selection = row.selectionJson
    ? JSON.parse(row.selectionJson)
    : sources.selectionDefaults[suggestion.suggestionKey];
  const work = await db.works.get(scope.workId);
  if (!work) throw new Error("作品不存在");
  const compiled = await compileProductProductionBriefV3({
    scope,
    worldReleaseId: row.worldReleaseId,
    suggestionKey: suggestion.suggestionKey,
    productType: "ai-town",
    qualityProfile: settings.qualityProfile,
    scale: "short-arc",
    visualLevel: settings.town.portraits || settings.town.locationCards ? "key-scenes" : "none",
    audioLevel: settings.town.ambientAudio ? "music-sfx" : "none",
    playerRole: settings.town.playerName || "新居民",
    openingSituation: settings.openingSituation || suggestion.openingConflict,
    aiTown: {...settings.town, townTitle:work.title},
    sourceSelection: selection,
  });
  const brief = row.sourcePurpose ? { ...compiled, source: { ...compiled.source, sourcePurpose: row.sourcePurpose } } : compiled
  if ((await readAiTownDraft(scope)).revision !== revision || (await db.works.get(scope.workId))?.title !== work.title)
    throw new Error("编译期间方案已变化，请重新生成");
  return { row, title: work.title, brief, worldReleaseId: row.worldReleaseId };
}

interface AiTownBriefCommitAuthorityV1 {
  draft: AiTownDraftCommitAuthorityV1;
  commandId: string;
  assertMayPrepare: () => Promise<void>;
  assertBrief: (brief: ProductProductionBriefV3) => Promise<void>;
}

export function prepareAiTownBrief(scope: WorkspaceScope, revision: number): Promise<number>;
export function prepareAiTownBrief(
  scope: WorkspaceScope,
  revision: number,
  options: { includeSavedDraft: true; authority?: AiTownBriefCommitAuthorityV1 },
): Promise<{ productionId: number; draft: AiTownAuthoringDraftV1 }>;
export async function prepareAiTownBrief(
  scope: WorkspaceScope,
  revision: number,
  options?: { includeSavedDraft: true; authority?: AiTownBriefCommitAuthorityV1 },
) {
  const includeSavedDraft = options?.includeSavedDraft === true;
  const authority = options?.authority;
  const { row, title, brief, worldReleaseId } = await previewAiTownBriefV1(scope, revision);
  if (authority) await authority.assertBrief(brief);
  const { createProductProductionWithBriefV1, readProductProductionDetailsV1 } = await import("../product-production/service");
  const { executeProductProductionCommand } = await import("../product-production/commands");
  let savedDraft: AiTownAuthoringDraftV1 | undefined;
  const attach = async (productionId: number, transaction: Transaction, draftAuthority?: AiTownDraftCommitAuthorityV1) => {
    const latest = await readAiTownDraft(scope, transaction);
    if (latest.revision !== revision)
      throw new Error("方案已变化，已编译版本保留在制作记录中，请重新核对");
    const next: AiTownAuthoringDraftV1 = {
      ...latest,
      productionId,
      preparedRevision: revision + 1,
      revision: revision + 1,
      updatedAt: Date.now(),
    };
    await commitAiTownDraftRevisionV1(scope, next, transaction, draftAuthority);
    savedDraft = next;
  };
  const briefCommit: ProductBriefCommitV1 | undefined = authority && {
    tables: [db.aiTownAuthoringDrafts, ...authority.draft.tables],
    finalize: (productionId, transaction) => attach(productionId, transaction, authority.draft),
  };
  let id = row.productionId;
  const prior = id
    ? await readProductProductionDetailsV1(scope, id, ["ai-town"])
    : null;
  if (
    prior &&
    !prior.build &&
    prior.brief?.sourceWorldReleaseId === worldReleaseId
  ) {
    const receipt = await executeProductProductionCommand({
      scope,
      productionId: id!,
      assertCommitAuthority: authority?.assertMayPrepare,
      briefCommit,
      command: {
        type: "save-brief-revision",
        commandId: authority?.commandId ?? crypto.randomUUID(),
        expectedStateRevision: prior.production.stateRevision,
        parentRevision: prior.production.currentBriefRevision,
        brief,
      },
    });
    if (!receipt.ok)
      throw new Error(String(receipt.result.message ?? "方案保存失败"));
  } else {
    id = await createProductProductionWithBriefV1({
      scope,
      worldReleaseId,
      title,
      brief,
      authoringCommit: authority && briefCommit ? {
        productionKey: `productprod.town.draft.${row.id}.${revision}`,
        commandId: authority.commandId,
        assertCommitAuthority: authority.assertMayPrepare,
        briefCommit,
      } : undefined,
    });
  }
  if (!authority) await db.transaction("rw", scopeTransactionTables(db.aiTownAuthoringDrafts), transaction => attach(id!, transaction));
  if (!savedDraft) throw Error("小镇 Brief 未关联到当前方案");
  return includeSavedDraft ? { productionId: id!, draft: savedDraft } : id!;
}

export interface AiTownConversationTurnV1 {
  archived?:boolean
  id: string;
  question: string;
  answer: string;
  settings: AiTownAuthoringSettingsV1 | null;
  runId: number | null;
  error: string;
  createdAt: number;
}
export async function saveAiTownConversationV1(
  scope: WorkspaceScope,
  revision: number,
  turn: AiTownConversationTurnV1,
  assertCommit?: (transaction: Transaction) => Promise<void>,
) {
  if (typeof turn.question !== 'string')
    throw new Error("AI 小镇 会谈内容过长");
  if (turn.settings) parseAiTownSettings(turn.settings);
  return db.transaction(
    "rw",
    scopeTransactionTables(db.aiTownAuthoringDrafts),
    async transaction => {
      const row = await readAiTownDraft(scope, transaction);
      if (row.revision !== revision)
        throw new Error("方案已变化，候选保留在任务记录中，请重新对照当前方案");
      const history = JSON.parse(
        row.conversationJson,
      ) as AiTownConversationTurnV1[];
      const next = {
        ...row,
        conversationJson: JSON.stringify([
          ...history.filter((t) => t.id !== turn.id),
          turn,
        ]),
        revision: revision + 1,
        updatedAt: Date.now(),
      };
      if (assertCommit) await assertCommit(transaction);
      await transaction.table<AiTownAuthoringDraftV1, number>(db.aiTownAuthoringDrafts.name).put(next);
      if (assertCommit) await assertCommit(transaction);
      return next;
    },
  );
}

export async function archiveAiTownConversationV1(scope: WorkspaceScope, revision: number, authority?: AiTownDraftCommitAuthorityV1) {
  await db.transaction('rw', scopeTransactionTables(db.aiTownAuthoringDrafts, ...(authority?.tables ?? [])),
    transaction => Dexie.waitFor((async () => {
      const row = await readAiTownDraft(scope, transaction)
      if (row.revision !== revision) throw new Error('会谈已变化，请刷新后重试')
      const turns = JSON.parse(row.conversationJson) as AiTownConversationTurnV1[]
      const next = { ...row, conversationJson: JSON.stringify(turns.map(turn => ({ ...turn, archived: true }))),
        revision: revision + 1, updatedAt: Date.now() }
      await commitAiTownDraftRevisionV1(scope, next, transaction, authority)
    })()))
}
