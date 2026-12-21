import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertCurrentProductEntryV1 } from '../product/product-catalog'
import Dexie, { type Table, type Transaction } from 'dexie';
import { db } from "../db/schema";
import {
  assertRecordInScope,
  resolveScope,
  scopeTransactionTables,
  stampNewRecord,
} from "../workspace/scope";
import type {
  WorkspaceScope,
  ProductRuntimePackageV1,
  FrozenRuntimeMediaAssetV2,
  ProductMediaKind,
  Work,
} from "../types";
import { parseProductRuntimePackageV1 } from "../product-production/runtime-package";
import { putMediaBlobObject, sha256MediaData, readVerifiedMediaBlobObjectData } from "../product-production/media-blob-store";
import { PRODUCT_MEDIA_KINDS } from '../types';
import { assertAvgMediaBytesV1 } from './media-import-contract';
import { prepareAvgProductionDraftV1, readAvgDraftV1, type AvgDraftCommitAuthorityV1 } from "./draft-service";
import type { AvgAuthoringDraftV1, AvgDraftMediaV1 } from './authoring-contract';
import { parseAvgAuthorWorkspaceV1 } from './author-workspace-contract';
import { canonicalProductProductionJsonV2 } from '../product-production/hash';
import { parseAvgExecutableStageV1 } from './stage-contract';
import { createAvgReferenceImageAdapterV1, createAvgReferenceImageAdapterV2 } from './media-reference-adapter';
import { verifyAvgReferenceBytesV1, type AvgImageRequestV1, type AvgMediaReferenceV1 } from './media-reference-contract';
import { assertAvgImageRequestV2, avgReferenceMetadataV2, parseAvgMediaReferencesV2, type AvgImageRequestV2, type AvgMediaReferenceV2 } from './media-reference-contract-v2';
import { readAvgGeneratedReferenceImageV1, readAvgGeneratedReferenceForPurposeV2 } from './media-generated-reference';
import type { AvgVisualProductionRequirementV1 } from './media-production-contract';

/** Authors may retain unfinished graph edits; full package validation gates production. */
export async function saveAvgEditorV1(
  scope: WorkspaceScope,
  revision: number,
  previewHash: string,
  pkg: ProductRuntimePackageV1,
  authority?: AvgDraftCommitAuthorityV1 & { productionId: number },
) {
  scope = structuredClone(scope);
  if (pkg.productType !== "avg" || !/^[a-f0-9]{64}$/.test(previewHash))
    throw new SfProjectCopyError("/source_868c6ca057ff86ce28669c03", "AVG 编辑来源无效");
  const editorJson = JSON.stringify(pkg);
  if (editorJson.length > 2_000_000)
    throw new SfProjectCopyError("/source_702d6d95cdc04c271c8462f6", "编辑草稿过大，请拆分制作规模");
  const ensure = authority && await prepareAvgProductionDraftV1(scope, authority.productionId);
  return db.transaction(
    "rw",
    scopeTransactionTables(db.avgAuthoringDrafts, ...(authority?.tables ?? [])),
    async transaction => {
      if (authority) await Dexie.waitFor(authority.verify(transaction));
      const row = ensure ? await ensure(transaction) : await readAvgDraftV1(scope, transaction);
      if (authority && row.productionId !== authority.productionId) throw new SfProjectCopyError('/source_7901977e2137bae6614feac3', '编辑草稿所属制作已变化');
      if (row.editorJson && JSON.parse(row.editorJson).schema === 'storyforge.avg.author-workspace')
        throw new SfProjectCopyError("/source_c5885460da56395235a5722b", '请使用原生系统与效果工作区编辑，避免覆盖作者草稿');
      if (row.revision !== revision)
        throw new SfProjectCopyError("/source_58d49faceb4cde42efb7b055", "编辑草稿已在其他页面修改，请刷新后继续");
      const next = {
        ...row,
        editorJson,
        editorPreviewHash: previewHash,
        revision: revision + 1,
        updatedAt: Date.now(),
      };
      assertCurrentProductEntryV1('upper.avg');
      await transaction.table<AvgAuthoringDraftV1, number>(db.avgAuthoringDrafts.name).put(next);
      if (authority) {
        const work = await transaction.table<Work, number>(db.works.name).get(scope.workId);
        if (!work) throw new SfProjectCopyError('/source_23978fd1528c8d032d282870', 'AVG 编辑草稿所属作品不存在');
        await Dexie.waitFor(authority.record(await readAvgDraftV1(scope, transaction), work.title, transaction));
      }
      return next;
    },
  );
}

/** Uses the existing draft/CAS/lifecycle; no canonical rules or Build is changed. */
export async function saveAvgAuthorWorkspaceV1(scope: WorkspaceScope, revision: number, value: unknown, authority?: AvgDraftCommitAuthorityV1) {
  scope = structuredClone(scope);
  const draft = parseAvgAuthorWorkspaceV1(value);
  const editorJson = canonicalProductProductionJsonV2(draft);
  return db.transaction('rw', scopeTransactionTables(db.avgAuthoringDrafts, ...(authority?.tables ?? [])), async transaction => {
    const row = await readAvgDraftV1(scope, transaction);
    if (row.revision !== revision) throw new SfProjectCopyError("/source_58d49faceb4cde42efb7b055", '编辑草稿已在其他页面修改，请刷新后继续');
    if (row.editorJson && JSON.parse(row.editorJson).schema !== 'storyforge.avg.author-workspace') throw new SfProjectCopyError("/source_772aa94b3de2490099fc6890", '已有旧版编辑草稿，请先导出保留后再显式转换');
    const next = { ...row, editorJson, editorPreviewHash: draft.basePreviewHash ?? '', revision: revision + 1, updatedAt: Date.now() };
    assertCurrentProductEntryV1('upper.avg');
    if (authority) await Dexie.waitFor(authority.verify(transaction));
    await transaction.table<AvgAuthoringDraftV1, number>(db.avgAuthoringDrafts.name).put(next);
    if (authority) {
      const work = await transaction.table<Work, number>(db.works.name).get(scope.workId);
      if (!work) throw new SfProjectCopyError('/source_23978fd1528c8d032d282870', 'AVG 编辑草稿所属作品不存在');
      await Dexie.waitFor(authority.record(next, work.title, transaction));
    }
    return next;
  });
}
type AvgMediaImportInputV1 = {
  scope: WorkspaceScope;
  data: ArrayBuffer;
  mimeType: string;
  name: string;
  kind: ProductMediaKind;
  license: string;
  altText: string;
  characterTag: string;
};
interface AvgMediaImportAuthorityV1 {
  assetKey: string;
  expectedContentHash: string;
  tables: readonly Table[];
  assertMayCommit: () => Promise<void>;
}
export function importAvgMediaV1(input: AvgMediaImportInputV1) { return importAvgMedia(input, false); }
export function importAvgMediaForAssemblyV1(input: AvgMediaImportInputV1, authority?: AvgMediaImportAuthorityV1) { return importAvgMedia(input, true, authority); }
async function importAvgMedia(input: AvgMediaImportInputV1, decode: boolean, authority?: AvgMediaImportAuthorityV1) {
  if (!input.data.byteLength || input.data.byteLength > 32*1024*1024) throw new SfProjectCopyError("/source_33f06721ccf20ef81f228511", "单个素材需为 1 字节～32 MB");
  input = { ...input, scope: { ...input.scope }, data: input.data.slice(0) };
  const scope = await resolveScope({ scope: input.scope });
  const work = await db.works.get(scope.workId);
  if (
    !work ||
    !(await assertRecordInScope(scope, "works", work, { owner: "work" }))
  )
    throw new SfProjectCopyError("/source_f33e8626ec87f694779b0ac9", "作品不存在");
  if (!input.license.trim() || !input.name.trim())
    throw new SfProjectCopyError("/source_e412597b1e94bb8494b91f2b", "请填写素材名称与授权说明");
  if (
    ![
      "image/png",
      "image/jpeg",
      "image/webp",
      "audio/mpeg",
      "audio/wav",
      "audio/ogg",
      "audio/mp4",
    ].includes(input.mimeType)
  )
    throw new SfProjectCopyError("/source_9c1ac6a22e64fa5ed546a39c", "请上传 PNG/JPEG/WebP 或 MP3/WAV/OGG/M4A");
  if (!input.data.byteLength || input.data.byteLength > 32 * 1024 * 1024)
    throw new SfProjectCopyError("/source_33f06721ccf20ef81f228511", "单个素材需为 1 字节～32 MB");
  if (!PRODUCT_MEDIA_KINDS.includes(input.kind)) throw new SfProjectCopyError("/source_870861c233c52cd3c096213e", '素材类型无效');
  if (decode) assertAvgMediaBytesV1(input.data, input.mimeType);
  const isAudio = ["bgm", "ambience", "sfx", "voice"].includes(input.kind);
  if (isAudio !== input.mimeType.startsWith("audio/"))
    throw new SfProjectCopyError("/source_58e9f780f2c79d6f2fb9c7dc", "素材类型与文件不符");
  if (input.kind.startsWith("character-") && !input.characterTag.trim())
    throw new SfProjectCopyError("/source_f9099b763ab82c738632904a", "角色素材必须绑定角色标识");
  const contentHash = await sha256MediaData(input.data);
  if (authority && authority.expectedContentHash !== contentHash) throw new SfProjectCopyError('/source_4a71008a6f1997b8c596ea8c', '所选 AVG 作者文件的原始字节已变化');
  const asset: FrozenRuntimeMediaAssetV2 = {
    assetKey: authority?.assetKey ?? `avg.asset.${crypto.randomUUID()}`,
    version: 1,
    kind: input.kind,
    name: input.name.trim(),
    mimeType: input.mimeType,
    byteSize: input.data.byteLength,
    width: null,
    height: null,
    durationMs: null,
    contentHash,
    blobContentHash: contentHash,
    source: "author-upload",
    license: input.license.trim(),
    altText: input.altText.trim() || input.name.trim(),
    characterTag: input.characterTag.trim(),
    sceneTag: "",
  };
  if (decode) {
    const { verifyProductMediaRuntimeUrlsV1 } = await import('../product-production/media-runtime-verifier');
    const url = URL.createObjectURL(new Blob([input.data], { type: input.mimeType }));
    try {
      const result = await verifyProductMediaRuntimeUrlsV1({ assets: [asset], urls: { [asset.assetKey]: url }, timeoutMs: 15_000,
        environment: { browserName: 'browser', browserVersion: navigator.userAgent, platform: navigator.platform,
          viewport: { width: window.innerWidth, height: window.innerHeight } } });
      const probe = result.assets[0];
      if (!probe || probe.status !== 'decoded') {
        const failure = probe?.failureCode ?? 'unknown';
        throw new SfProjectCopyError('/source_57788c2422792e517cc8cb34', `素材实际解码失败：${failure}`, {p0: failure});
      }
      asset.width = probe.decodedWidth; asset.height = probe.decodedHeight; asset.durationMs = probe.decodedDurationMs;
      if (isAudio && (!Number.isFinite(asset.durationMs) || asset.durationMs! <= 0 || asset.durationMs! > 600_000)) throw new SfProjectCopyError("/source_55748b7231120988242ee597", '音频时长需为 0～600 秒');
      if (!isAudio && (!Number.isSafeInteger(asset.width) || !Number.isSafeInteger(asset.height) || asset.width! < 1 || asset.height! < 1)) throw new SfProjectCopyError("/source_7f8b3dc1ae441fe82ba2d411", '图片实际尺寸无效');
    } finally { URL.revokeObjectURL(url); }
  }
  // Decode before storage; an invalid file never creates an unreferenced blob.
  assertCurrentProductEntryV1('upper.avg');
  await authority?.assertMayCommit();
  const blob = await putMediaBlobObject({scope,data:input.data,mimeType:input.mimeType,expectedContentHash:contentHash,
    commitGuard: authority && { transactionTables: authority.tables, assertCurrentInTransaction: authority.assertMayCommit }});
  await db.transaction('rw',scopeTransactionTables(db.mediaBlobObjects,db.avgDraftMedia,...(authority?.tables??[])),async transaction=>{
    await resolveScope({scope},transaction);
    const current = await db.mediaBlobObjects.get(blob.id!);
    if(!current || current.storageState!=='ready' || !await assertRecordInScope(scope,'mediaBlobObjects',current,{owner:'work'})
      ||current.contentHash!==contentHash||current.byteSize!==asset.byteSize||current.mimeType!==asset.mimeType) throw new SfProjectCopyError("/source_3d5c608ae1d432aa0d5755d1", '素材存储在导入期间已变化，请重新导入');
    assertCurrentProductEntryV1('upper.avg');
    const imports = transaction.table<AvgDraftMediaV1, number>(db.avgDraftMedia.name);
    if (authority) {
      await authority.assertMayCommit();
      const prior = await imports.where('workId').equals(scope.workId).filter(row => JSON.parse(row.assetJson).assetKey === asset.assetKey).toArray();
      if (prior.length) {
        const [row] = prior;
        if (prior.length !== 1 || !await assertRecordInScope(scope, 'avgDraftMedia', row, { owner: 'work' }) ||
          row.blobObjectId !== blob.id || row.assetJson !== JSON.stringify(asset)) throw new SfProjectCopyError('/source_3889faea853ef2eb0b5a3a71', 'AVG 素材操作与既有导入不一致');
        return;
      }
    }
    await imports.add(stampNewRecord(scope,'avgDraftMedia',{...scope,blobObjectId:blob.id!,assetJson:JSON.stringify(asset),createdAt:Date.now()},{owner:'work'}));
    await authority?.assertMayCommit();
  });
  return asset;
}
export function validateAvgEditorV1(pkg: ProductRuntimePackageV1) {
  return parseProductRuntimePackageV1(pkg);
}

export async function readAvgDraftMediaAssetByKeyV1(scopeInput: WorkspaceScope, assetKey: string, transaction?: Transaction) {
  const scope = await resolveScope({ scope: scopeInput }, transaction);
  const media = transaction ? transaction.table<AvgDraftMediaV1, number>(db.avgDraftMedia.name) : db.avgDraftMedia;
  const rows = await media.where('workId').equals(scope.workId)
    .filter(row => JSON.parse(row.assetJson).assetKey === assetKey).limit(2).toArray();
  const [row] = rows;
  if (rows.length !== 1 || !await assertRecordInScope(scope, 'avgDraftMedia', row, { owner: 'work' })) throw new SfProjectCopyError2("/source_f42e6da073de5843d9b6a0ff", '素材引用不属于当前 AVG');
  return parseAvgExecutableStageV1({ version: 1, cues: [], assets: [JSON.parse(row.assetJson)] }).assets[0];
}

/** Only an AVG-owned upload reference can authorize previewing a draft-only blob. */
export async function readAvgDraftMediaV1(scope:WorkspaceScope,asset:FrozenRuntimeMediaAssetV2){
 const rows=await db.avgDraftMedia.where('workId').equals(scope.workId).toArray()
 const row=rows.find(row=>{const saved=JSON.parse(row.assetJson) as FrozenRuntimeMediaAssetV2;return saved.assetKey===asset.assetKey&&saved.blobContentHash===asset.blobContentHash})
 if(!row||!await assertRecordInScope(scope,'avgDraftMedia',row,{owner:'work'}))throw new SfProjectCopyError("/source_f42e6da073de5843d9b6a0ff", '素材引用不属于当前 AVG')
 const {readMediaBlobObjectData}=await import('../product-production/media-blob-store')
 return readMediaBlobObjectData({scope,blobObjectId:row.blobObjectId,expected:{contentHash:asset.blobContentHash,byteSize:asset.byteSize,mimeType:asset.mimeType}})
}

/** Headless input boundary for the media production executor. No dispatch occurs
 * here: the registered durable production task owns start, budget and receipt. */
export async function readAvgDraftReferenceImageV1(scopeInput:WorkspaceScope,reference:AvgMediaReferenceV1){
  const scope=await resolveScope({scope:scopeInput})
  if(reference.generatedSource){
    const image=await readAvgGeneratedReferenceImageV1({scope,source:reference.generatedSource}),asset=image.asset
    if(asset.assetKey!==reference.assetKey||asset.version!==reference.assetVersion||asset.contentHash!==reference.contentHash
      ||asset.mimeType!==reference.mimeType||asset.byteSize!==reference.byteSize||asset.license!==reference.license)throw new SfProjectCopyError("/source_2061a6e91001c8ec0eaea7ba", '[avg-media] 生成参考的字节、版本或授权元数据不一致')
    return {asset,data:image.data}
  }
  const rows=await db.avgDraftMedia.where('workId').equals(scope.workId).toArray()
  const matches=rows.filter(row=>{const asset=JSON.parse(row.assetJson) as FrozenRuntimeMediaAssetV2
    return asset.assetKey===reference.assetKey&&asset.version===reference.assetVersion&&asset.contentHash===reference.contentHash})
  if(matches.length!==1||!await assertRecordInScope(scope,'avgDraftMedia',matches[0]!,{owner:'work'}))throw new SfProjectCopyError("/source_d57a68d730d63fcc90cd9331", '[avg-media] 参考不存在、重复或跨作品')
  const asset=parseAvgExecutableStageV1({version:1,cues:[],assets:[JSON.parse(matches[0]!.assetJson)]}).assets[0]!
  if(asset.mimeType!==reference.mimeType||asset.byteSize!==reference.byteSize||asset.license!==reference.license)throw new SfProjectCopyError("/source_1124cfbe2b99ecf0be7bc838", '[avg-media] 参考元数据或授权已 stale')
  const blob=await db.mediaBlobObjects.get(matches[0]!.blobObjectId)
  if(!blob||!await assertRecordInScope(scope,'mediaBlobObjects',blob,{owner:'work'})||blob.contentHash!==asset.contentHash||blob.byteSize!==asset.byteSize||blob.mimeType!==asset.mimeType)throw new SfProjectCopyError("/source_4bf595e6cdfef8a13c247d2f", '[avg-media] 参考缺少同作品准确字节')
  const read=()=>readVerifiedMediaBlobObjectData(blob)
  const data=Dexie.currentTransaction?await Dexie.waitFor(Dexie.ignoreTransaction(read),20_000):await read()
  return {asset,data}
}
export async function readAvgDraftReferenceBytesV1(scope:WorkspaceScope,reference:AvgMediaReferenceV1){return (await readAvgDraftReferenceImageV1(scope,reference)).data}

export async function createAvgDraftReferenceAdapterV1(input: { scope: WorkspaceScope; frozen: AvgImageRequestV1;
  inspectReference?: (reference: AvgMediaReferenceV1, bytes: ArrayBuffer) => Promise<void> }) {
  const scope = await resolveScope({ scope: input.scope });
  const work = await db.works.get(scope.workId);
  if (!work || work.kind !== 'avg' || !await assertRecordInScope(scope, 'works', work, { owner: 'work' })) throw new SfProjectCopyError("/source_7be49566da173c18f3ba3099", '[avg-media] 参考必须属于当前 AVG 作品');
  return createAvgReferenceImageAdapterV1({ frozen: input.frozen, readReference: async (reference: AvgMediaReferenceV1) => {
    await resolveScope({ scope });
    const bytes = await readAvgDraftReferenceBytesV1(scope,reference);
    await input.inspectReference?.(reference, bytes);
    return bytes;
  } });
}

/** Actual V2 reference display/bytes, with the same strict policy, original
 * selected source and target-family checks as provider delivery. */
export async function readAvgDraftReferenceImageV2(scope:WorkspaceScope,reference:AvgMediaReferenceV2,targetFamily?:AvgVisualProductionRequirementV1['family']){
  const ref=parseAvgMediaReferencesV2([reference])[0]!
  const image=ref.generatedSource?await readAvgGeneratedReferenceForPurposeV2(scope,ref,targetFamily)
    :await readAvgDraftReferenceImageV1(scope,avgReferenceMetadataV2(ref))
  return {asset:image.asset,data:await verifyAvgReferenceBytesV1(ref,image.data)}
}
export async function readAvgDraftReferenceBytesV2(scope:WorkspaceScope,reference:AvgMediaReferenceV2,targetFamily?:AvgVisualProductionRequirementV1['family']){
  return (await readAvgDraftReferenceImageV2(scope,reference,targetFamily)).data
}

export async function createAvgDraftReferenceAdapterV2(input:{scope:WorkspaceScope;frozen:AvgImageRequestV2;
  inspectReference?:(reference:AvgMediaReferenceV2,bytes:ArrayBuffer)=>Promise<void>}){
  const scope=await resolveScope({scope:input.scope}),work=await db.works.get(scope.workId)
  if(!work||work.kind!=='avg'||!await assertRecordInScope(scope,'works',work,{owner:'work'}))throw new SfProjectCopyError("/source_eead89108d30d26ca4a1c514", '[avg-reference] 参考必须属于当前AVG作品')
  const frozen=await assertAvgImageRequestV2(input.frozen)
  return createAvgReferenceImageAdapterV2({frozen,readReference:async reference=>{
    await resolveScope({scope})
    const bytes=await readAvgDraftReferenceBytesV2(scope,reference,frozen.targetFamily)
    await input.inspectReference?.(reference,bytes)
    return bytes
  }})
}

/** Bounded, Work-owned import history; lets refresh recover unassembled uploads. */
export async function listAvgDraftMediaV1(scopeInput: WorkspaceScope, beforeId?: number) {
  const scope = await resolveScope({scope:scopeInput});
  if (beforeId !== undefined && (!Number.isSafeInteger(beforeId) || beforeId < 1)) throw new SfProjectCopyError("/source_735c120e94ba17b6c2fc0d9f", '素材分页位置无效');
  const rows = await db.avgDraftMedia.where('workId').equals(scope.workId).reverse()
    .filter(row => beforeId === undefined || row.id! < beforeId).limit(33).toArray();
  const page = rows.slice(0,32);
  for (const row of page) if (!await assertRecordInScope(scope,'avgDraftMedia',row,{owner:'work'})) throw new SfProjectCopyError("/source_828db6e5c4c6fedafa6bf6ca", '素材历史跨作品');
  return { items:page.map(row=>({asset:parseAvgExecutableStageV1({version:1,cues:[],assets:[JSON.parse(row.assetJson)]}).assets[0]!,createdAt:row.createdAt})),
    nextCursor:rows.length > 32 ? page[page.length-1]!.id! : null };
}
