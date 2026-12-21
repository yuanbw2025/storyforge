import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertCurrentProductEntryV1 } from '../product/product-catalog'
import Dexie, { type Table, type Transaction } from 'dexie';
import {updateWorkTitle} from "../workspace/works";
import { db } from "../db/schema";
import type { ProductProductionRecordV1, Work, WorkspaceScope } from "../types";
import {
  createWorkspace,
  workspaceCreationTransactionTablesV1,
} from "../workspace/create-workspace";
import {
  assertRecordInScope,
  resolveScope,
  scopeTransactionTables,
  stampNewRecord,
} from "../workspace/scope";
import { selectWorldReferenceForProductPurposeV1 } from "../world-engine/reference-cache";
import type { WorldSourcePurposeProofV1 } from '../world-engine/source-purpose-contract';
import {
  DEFAULT_AVG_SETTINGS,
  parseAvgAuthoringSettingsV1,
  type AvgAuthoringDraftV1,
  type AvgAuthoringSettingsV1,
} from "./authoring-contract";

export async function createAvgDraftV1(
  title: string,
  settings: AvgAuthoringSettingsV1 = DEFAULT_AVG_SETTINGS,
  authority?: { workspaceUid: string; assertCurrent: () => void },
) {
  if (!title.trim() || title.length > 200)
    throw new SfProjectCopyError("/source_17a1ac955a5167d662728fcb", "请填写 1～200 字的 AVG 名称");
  const parsed = parseAvgAuthoringSettingsV1(settings);
  return db.transaction(
    "rw",
    [...workspaceCreationTransactionTablesV1(), db.avgAuthoringDrafts],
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
        { kind: "avg" },
        authority?.assertCurrent,
      );
      const now = Date.now();
      await db.avgAuthoringDrafts.add(
        stampNewRecord(
          created.scope,
          "avgAuthoringDrafts",
          {
            ...created.scope,
            revision: 0,
            settingsJson: JSON.stringify(parsed),
            conversationJson: "[]",
            worldReleaseId: null,
            productionId: null,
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
export async function readAvgDraftV1(
  scopeInput: WorkspaceScope,
  transaction?: Transaction,
): Promise<AvgAuthoringDraftV1> {
  const scope = await resolveScope({ scope: scopeInput }, transaction);
  const drafts = transaction ? transaction.table<AvgAuthoringDraftV1, number>(db.avgAuthoringDrafts.name) : db.avgAuthoringDrafts;
  const row = await drafts
    .where("workId")
    .equals(scope.workId)
    .first();
  if (
    !row ||
    !(await assertRecordInScope(scope, "avgAuthoringDrafts", row, {
      owner: "work",
    }))
  )
    throw new SfProjectCopyError("/source_c65cf7eff8afd5d8e1c193ff", "AVG 方案不存在或不属于当前作品");
  parseAvgAuthoringSettingsV1(JSON.parse(row.settingsJson));
  return row;
}

export interface AvgDraftCommitAuthorityV1 {
  tables: readonly Table[];
  verify: (transaction: Transaction) => Promise<void>;
  record: (draft: AvgAuthoringDraftV1, title: string, transaction: Transaction) => Promise<void>;
}

export async function saveAvgDraftV1(
  scope: WorkspaceScope,
  revision: number,
  settings: AvgAuthoringSettingsV1,
  title?: string,
  authority?: AvgDraftCommitAuthorityV1,
) {
  assertCurrentProductEntryV1('upper.avg')
  const parsed = parseAvgAuthoringSettingsV1(settings);
  if (title !== undefined && (!title.trim() || title.length > 200))
    throw new SfProjectCopyError("/source_c34749f269b97b293e0e7ed3", "请填写 1～200 字的作品名称");
  return db.transaction(
    "rw",
    scopeTransactionTables(db.avgAuthoringDrafts, ...(authority?.tables ?? [])),
    async transaction => {
      const row = await readAvgDraftV1(scope, transaction);
      if (row.revision !== revision)
        throw new SfProjectCopyError("/source_747446e2c71a5fc436028304", "AVG 方案已在其他页面修改，请刷新后再保存");
      const next = {
        ...row,
        settingsJson: JSON.stringify(parsed),
        revision: revision + 1,
        updatedAt: Date.now(),
      };
      assertCurrentProductEntryV1('upper.avg')
      if (authority) await Dexie.waitFor(authority.verify(transaction));
      await transaction.table<AvgAuthoringDraftV1, number>(db.avgAuthoringDrafts.name).put(next);
      if (title !== undefined) await updateWorkTitle(scope, title, transaction);
      if (authority) {
        const work = await transaction.table<Work, number>(db.works.name).get(scope.workId);
        if (!work) throw new SfProjectCopyError('/source_f81109b3482e3b76d7a43798', 'AVG 方案所属作品不存在');
        await Dexie.waitFor(authority.record(next, work.title, transaction));
      }
      return next;
    },
  );
}
export async function selectAvgWorldV1(
  scope: WorkspaceScope,
  revision: number,
  releaseId: number,
  sourceDeclarationHash?: string,
  authority?: { assertSource: (proof: WorldSourcePurposeProofV1) => void; draft: AvgDraftCommitAuthorityV1 },
) {
  assertCurrentProductEntryV1('upper.avg')
  const current = await readAvgDraftV1(scope);
  if (current.revision !== revision)
    throw new SfProjectCopyError("/source_196523c6e61642c8fab270d7", "AVG 方案已变化，请刷新后重新选择世界");
  let saved: AvgAuthoringDraftV1 | undefined;
  await selectWorldReferenceForProductPurposeV1(scope, releaseId, 'avg', { narrativeProductType: 'avg', sourceDeclarationHash }, {
    tables: [db.avgAuthoringDrafts, ...(authority?.draft.tables ?? [])],
    assertSource: proof => authority?.assertSource(proof),
    finalize: async (localId, sourcePurpose, transaction) => {
      const row = await readAvgDraftV1(scope, transaction);
      if (row.revision !== revision)
        throw new SfProjectCopyError("/source_196523c6e61642c8fab270d7", "AVG 方案已变化，请刷新后重新选择世界");
      const next = {
        ...row,
        worldReleaseId: localId,
        sourcePurpose,
        revision: revision + 1,
        updatedAt: Date.now(),
      };
      assertCurrentProductEntryV1('upper.avg')
      if (authority) await authority.draft.verify(transaction);
      await transaction.table<AvgAuthoringDraftV1, number>(db.avgAuthoringDrafts.name).put(next);
      if (authority) {
        const work = await transaction.table<Work, number>(db.works.name).get(scope.workId);
        if (!work) throw new SfProjectCopyError('/source_f81109b3482e3b76d7a43798', 'AVG 方案所属作品不存在');
        await authority.draft.record(next, work.title, transaction);
      }
      saved = next;
    },
  });
  if (!saved) throw new SfProjectCopyError('/source_656a9a7a74d4ae4d15dc31ba', '未保存原生 AVG 世界选择');
  return saved;
}

export interface AvgConversationTurnV1 {
  archived?:boolean
  id: string;
  question: string;
  answer: string;
  settings: AvgAuthoringSettingsV1 | null;
  runId: number | null;
  error: string;
  createdAt: number;
}
export async function saveAvgConversationV1(
  scope: WorkspaceScope,
  revision: number,
  turn: AvgConversationTurnV1,
  assertCommit?: (transaction: Transaction) => Promise<void>,
) {

  if (turn.settings) parseAvgAuthoringSettingsV1(turn.settings);
  return db.transaction(
    "rw",
    scopeTransactionTables(db.avgAuthoringDrafts),
    async transaction => {
      const row = await readAvgDraftV1(scope, transaction);
      if (row.revision !== revision)
        throw new SfProjectCopyError("/source_facbf0d7afdb68b9ccb6eec6", "方案已变化，候选保留在任务记录中，请重新对照当前方案");
      const history = JSON.parse(
        row.conversationJson,
      ) as AvgConversationTurnV1[];
      const next = {
        ...row,
        conversationJson: JSON.stringify([
          ...history.filter((t) => t.id !== turn.id),
          turn,
        ]),
        revision: revision + 1,
        updatedAt: Date.now(),
      };
      if (assertCommit) await Dexie.waitFor(assertCommit(transaction));
      await db.avgAuthoringDrafts.put(next);
      return next;
    },
  );
}

/** Read the source before entering the transaction. Only the returned function can create a draft. */
export async function prepareAvgProductionDraftV1(scope: WorkspaceScope, productionId: number) {
 const {readProductProductionDetailsV1}=await import('../product-production/service')
 const {parseProductProductionBriefV3}=await import('../product-production/contracts')
 const details=await readProductProductionDetailsV1(scope,productionId,['avg'])
 const brief=details.brief?parseProductProductionBriefV3(details.brief.briefJson):null
 return async (transaction: Transaction) => {
  const drafts = transaction.table<AvgAuthoringDraftV1, number>(db.avgAuthoringDrafts.name)
  const existing = await drafts.where('workId').equals(scope.workId).first()
  if (existing) return readAvgDraftV1(scope, transaction)
  const now=Date.now();const settings=brief?.avg??{...DEFAULT_AVG_SETTINGS,playerRole:brief?.intent.playerRole??'',openingSituation:brief?.intent.openingSituation??'',experience:brief?.intent.coreExperience.join('\n')??'',qualityProfile:brief?.qualityProfile??'prototype',targetPlayMinutes:Math.min(900,brief?.scale.targetPlayMinutes??30),targetEndingCount:Math.min(8,brief?.scale.targetEndingCount??2)}
  const row=stampNewRecord(scope,'avgAuthoringDrafts',{...scope,revision:0,settingsJson:JSON.stringify(parseAvgAuthoringSettingsV1(settings)),worldReleaseId:brief?.source.worldReleaseId??null,productionId,conversationJson:'[]',createdAt:now,updatedAt:now},{owner:'work'})
  assertCurrentProductEntryV1('upper.avg')
  await drafts.add(row)
  return readAvgDraftV1(scope, transaction)
 }
}

/** Add an AVG authoring draft to a pre-existing AVG production without moving its Work. */
export async function ensureAvgProductionDraftV1(scope: WorkspaceScope, productionId: number) {
  const ensure = await prepareAvgProductionDraftV1(scope, productionId)
  return db.transaction('rw', scopeTransactionTables(db.avgAuthoringDrafts), ensure)
}

export async function archiveAvgConversationV1(scope: WorkspaceScope, revision: number, authority?: AvgDraftCommitAuthorityV1) {
  return db.transaction('rw', scopeTransactionTables(db.avgAuthoringDrafts, ...(authority?.tables ?? [])), async transaction => {
    const row = await readAvgDraftV1(scope, transaction)
    if (row.revision !== revision) throw new SfProjectCopyError("/source_496242cebecff52c6cb80ba0", '会谈已变化，请刷新后重试')
    const turns = JSON.parse(row.conversationJson) as AvgConversationTurnV1[]
    const next = { ...row, conversationJson: JSON.stringify(turns.map(t => ({ ...t, archived: true }))),
      revision: revision + 1, updatedAt: Date.now() }
    if (authority) await Dexie.waitFor(authority.verify(transaction))
    await db.avgAuthoringDrafts.put(next)
    if (authority) {
      const work = await db.works.get(scope.workId)
      if (!work) throw new SfProjectCopyError('/source_71d82874e091cd1fb6b28009', 'AVG 会谈所属作品不存在')
      await Dexie.waitFor(authority.record(await readAvgDraftV1(scope, transaction), work.title, transaction))
    }
  })
}

/** A Work-owned pointer only; production records stay in their registered command lifecycle. */
export async function bindAvgDraftProductionV1(scope: WorkspaceScope, revision: number, productionId: number, transaction?: Transaction) {
  const readProduction = transaction ? transaction.table<ProductProductionRecordV1, number>(db.productProductions.name) : db.productProductions
  const production = await readProduction.get(productionId)
  if (!production || production.productType !== 'avg' || !await assertRecordInScope(scope,'productProductions',production,{owner:'work'})) throw new SfProjectCopyError("/source_5661b2cd4722e3bc2bb387da", 'AVG 制作记录不属于当前作品')
  const bind = async (tx: Transaction) => {
    const row = await readAvgDraftV1(scope, tx)
    if (row.revision !== revision) throw new SfProjectCopyError("/source_4b3459ccc92272cbada59094", '作者草稿已变化，请刷新后再连接制作记录')
    if (row.productionId === productionId) return row
    if (row.productionId != null) throw new SfProjectCopyError("/source_6d48124e76cca8d7143a921a", '作者草稿已有制作记录，不能静默替换')
    const next = { ...row,productionId,revision:revision+1,updatedAt:Date.now() }
    assertCurrentProductEntryV1('upper.avg')
    await tx.table<AvgAuthoringDraftV1, number>(db.avgAuthoringDrafts.name).put(next)
    return next
  }
  return transaction ? bind(transaction) : db.transaction('rw',scopeTransactionTables(db.avgAuthoringDrafts),bind)
}
