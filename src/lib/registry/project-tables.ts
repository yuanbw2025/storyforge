import { assertNodeFlowTextPortableRowV1 } from '../node-authoring/flow-text-contract'
import { parseInspirationPromptConfigV1 } from '../inspiration/prompt-config'
import { assertWorkCoverPortableRowV1 } from '../work-cover/contracts'
/**
 * PROJECT_TABLES 注册表·单一事实源
 *
 * 全部项目 Dexie 表的元信息登记在此。导出、导入、删除、作用域归属与
 * 引用重映射都从注册表派生（见 lifecycle.ts）。
 *
 * 加新表 = 在此登记 + schema.ts 声明 + types 定义，其它生命周期自动覆盖。
 *
 * 当前事实来源:本注册表 + schema.ts + ensure-schema.ts，三者由 CI 双向校验。
 * 禁止在该注册表之外手写第二份表清单。
 * 治理依据:docs/DATA-GOVERNANCE.md。
 */
import { db } from '../db/schema'
import { assertWorldRevisionOriginRowV1 } from '../world-engine/publication-origin-contract'
import { assertWorldSourceReceiptBindingV1, assertWorldSourceReceiptRowV1 } from '../world-engine/source-receipt-contract'
import { NARRATIVE_SOURCE_FKS_V1 } from '../types/narrative-domain'
import type { NarrativeDomainFieldsV1 } from '../types/narrative-domain'
import type { DomainOwnershipSpec, TableSpec, WorkspaceMemoryClassificationV1 } from './types'
import { parseSystemFictionElementsV1 } from '../prose/system-fiction-contract'
import { normalizeDetailedScenes } from '../types/detailed-outline'
import { readLocationTagsV1 } from '../types/location'
import { assertChapterContentV1 } from '../types/outline'
import { assertPortableRuntimeMediaAccounting } from '../ttrpg/runtime-media-attempt-accounting'

const WORKSPACE_DOMAIN_OWNER = {
  allowed: ['workspace'], defaultOwner: 'workspace', locator: { kind: 'workspace' },
} as const satisfies DomainOwnershipSpec

const WORLD_DOMAIN_OWNER = {
  allowed: ['world'], defaultOwner: 'world', locator: { kind: 'field', owner: 'world', field: 'worldId' },
} as const satisfies DomainOwnershipSpec

const WORK_DOMAIN_OWNER = {
  allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' },
} as const satisfies DomainOwnershipSpec

const WORLD_OR_WORK_DOMAIN_OWNER = {
  allowed: ['world', 'work'], defaultOwner: 'work', locator: {
    kind: 'exclusive-fields', worldField: 'worldId', workField: 'workId',
  },
} as const satisfies DomainOwnershipSpec

const RESOURCE_IDENTITY = (
  resourceKind: string,
  contextKind: NonNullable<TableSpec['resourceIdentity']>['contextKind'],
  label: string,
  descriptorMode: NonNullable<TableSpec['resourceIdentity']>['descriptorMode'] = 'semantic-fields',
) => ({
  version: 1 as const,
  field: 'ragDocumentId' as const,
  resourceKind,
  contextKind,
  label,
  descriptorMode,
})

const NARRATIVE_METADATA_FIELDS_V1 = [
  'narrativeTimeV1', 'narrativeEvidenceV1', 'narrativeVisibilityV1',
  'narrativeModalityV1', 'narrativeDependenciesV1', 'narrativeAuthorityV1',
] as const

function NARRATIVE_PROJECTOR_V1(
  kind: NonNullable<NonNullable<TableSpec['worldSemantic']>['projector']>['kind'],
  sourceFields: readonly string[],
  provenanceField: string,
  fields: readonly (keyof NarrativeDomainFieldsV1)[],
) {
  return { projector: { version: 1 as const, kind, sourceFields, provenanceField,
    annotationFields: [...NARRATIVE_METADATA_FIELDS_V1, ...fields] },
    publishPolicy: 'reviewed-narrative-v1' as const }
}

type ProjectTableRegistration = Omit<TableSpec, 'memoryClassification'> & {
  memoryClassification?: WorkspaceMemoryClassificationV1
}

const PROJECT_TABLE_REGISTRATIONS: ProjectTableRegistration[] = [
  { table: db.workCoverAssets, name: 'workCoverAssets',
    owner: 'project', domainOwner: WORK_DOMAIN_OWNER, exportable: true, exportIdField: true, introducedBackupVersion: 19,
    validateImportRow: row => assertWorkCoverPortableRowV1('asset', row),
    mediaRef: { blobTable: 'mediaBlobObjects', field: 'blobObjectId' },
    exactArtifactRoots: [{ field: 'exactArtifactRefsJson', path: [] }],
    sourceRunRetention: { field: 'sourceRunId', additionalFields: ['materializationRunId'] },
    refs: [
      { kind: 'simple', field: 'id', target: 'workCoverDrafts[selectedAssetId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'workCoverDrafts[adoptedAssetId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'workCoverAssets[parentAssetId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'workCoverAdoptions[originalAssetId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'workCoverAdoptions[finalAssetId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'workCoverResponseBuffers[assetId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'blobObjectId', remapVia: 'mediaBlobObjects', exportAs: '_blobObjectExportId', onUnmapped: 'require', sameWorkOnImport: true, requiredOnImport: true },
      { field: 'sourceRunId', remapVia: 'agentRuns', exportAs: '_sourceRunExportId', onUnmapped: 'require', sameWorkOnImport: true },
      { field: 'materializationRunId', remapVia: 'agentRuns', exportAs: '_materializationRunExportId', onUnmapped: 'require', sameWorkOnImport: true },
      { field: 'parentAssetId', remapVia: 'workCoverAssets', exportAs: '_parentAssetExportId', onUnmapped: 'require', sameWorkOnImport: true, deferImport: true },
    ], note: 'Work封面不可变原图/成品；仅引用共享Blob，不进入世界引擎' },
  { table: db.workCoverDrafts, name: 'workCoverDrafts',
    owner: 'project', domainOwner: WORK_DOMAIN_OWNER, exportable: true, exportIdField: true, introducedBackupVersion: 19,
    validateImportRow: row => assertWorkCoverPortableRowV1('draft', row),
    portableData: { kind: 'work-cover-draft' },
    exportRefRemap: [{ kind: 'json-id-paths', field: 'briefJson', remapVia: 'chapters', paths: ['selectedText.chapterId'], exportAs: '_selectedChapterRefs', onUnmapped: 'require-if-present' }],
    refs: [
      { kind: 'simple', field: 'id', target: 'workCoverAdoptions[draftId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'workCoverResponseBuffers[draftId]', onDelete: 'cascade' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'selectedAssetId', remapVia: 'workCoverAssets', exportAs: '_selectedAssetExportId', onUnmapped: 'require', sameWorkOnImport: true, deferImport: true },
      { field: 'adoptedAssetId', remapVia: 'workCoverAssets', exportAs: '_adoptedAssetExportId', onUnmapped: 'require', sameWorkOnImport: true, deferImport: true },
      { field: 'lastRunId', remapVia: 'agentRuns', exportAs: '_lastRunExportId', onUnmapped: 'require', sameWorkOnImport: true },
    ], note: '一个长篇Work一个封面草稿，revision/CAS；首期无文字层' },
  { table: db.workCoverAdoptions, name: 'workCoverAdoptions',
    owner: 'project', domainOwner: WORK_DOMAIN_OWNER, exportable: true, exportIdField: true, introducedBackupVersion: 19,
    validateImportRow: row => assertWorkCoverPortableRowV1('adoption', row),
    exactArtifactRoots: [{ field: 'exactArtifactRefsJson', path: [] }],
    sourceRunRetention: { field: 'sourceRunId', additionalFields: ['materializationRunId'] },
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'draftId', remapVia: 'workCoverDrafts', exportAs: '_draftExportId', onUnmapped: 'require', sameWorkOnImport: true, requiredOnImport: true },
      { field: 'originalAssetId', remapVia: 'workCoverAssets', exportAs: '_originalAssetExportId', onUnmapped: 'require', sameWorkOnImport: true, requiredOnImport: true },
      { field: 'finalAssetId', remapVia: 'workCoverAssets', exportAs: '_finalAssetExportId', onUnmapped: 'require', sameWorkOnImport: true, requiredOnImport: true },
      { field: 'sourceRunId', remapVia: 'agentRuns', exportAs: '_sourceRunExportId', onUnmapped: 'require', sameWorkOnImport: true },
      { field: 'materializationRunId', remapVia: 'agentRuns', exportAs: '_materializationRunExportId', onUnmapped: 'require', sameWorkOnImport: true },
    ], note: '明确采用的原子幂等回执；不自动清除旧封面证据' },
  { table: db.workCoverResponseBuffers, name: 'workCoverResponseBuffers',
    owner: 'project', domainOwner: WORK_DOMAIN_OWNER, exportable: false,
    note: '本机一次派发日志与有界响应缓冲；导入不携带发送授权' },

  { table: db.workspaceDeletionReceipts, name: 'workspaceDeletionReceipts', owner: 'global', exportable: false,
    note: '本机短期删除回执，与删项目或作品同事务提交，按作者和原操作读取，随后按时限清理，不进入备份' },

  { table: db.worldWorkSelectionReceipts, name: 'worldWorkSelectionReceipts', owner: 'global', exportable: false,
    note: '本机短期作品选择回执，覆盖世界内切换和作品库打开。选择与原生活动指针同事务提交，按原作者授权回读，不进入作品备份或世界分享包' },

  { table: db.extensionScopeActionReceipts, name: 'extensionScopeActionReceipts', owner: 'global', exportable: false,
    note: '本机工坊授权操作回执，与原生插件作用域事务一起提交；项目导出保留原生历史，MCP 操作标识仅留本机' },

  { table: db.codexRunOperationReceipts, name: 'codexRunOperationReceipts', owner: 'global', exportable: false,
    note: '本机作者的词条运行操作回执，与原生证据同事务提交；连接和操作标识不进入备份' },

  { table: db.usageClearReceipts, name: 'usageClearReceipts', owner: 'global', exportable: false,
    note: '本机作者的消耗统计清空回执，与删除同事务提交，按原操作和时限读取，不携带消耗明细或备份' },

  { table: db.workNoteOperationReceipts, name: 'workNoteOperationReceipts', owner: 'global', exportable: false,
    note: '本机作品编辑回执，沿用 v22 笔记回执表名；与原生编辑同事务提交，按原操作和时限读取，不进入备份' },

  { table: db.extensionPackages, name: 'extensionPackages', owner: 'global', exportable: false, note: '本机插件字节，不随作品备份执行或传递' },

  { table: db.extensionProfiles, name: 'extensionProfiles', owner: 'project', exportable: true, exportIdField: true, introducedBackupVersion: 15,
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    refs: [
      { kind: 'simple', field: 'id', target: 'extensionRecords[profileId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'extensionContracts[profileId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'extensionOperations[profileId]', onDelete: 'cascade' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require' },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require' },
    ], note: '插件作用域数据；缺少插件时保留，导入不执行插件' },

  { table: db.extensionRecords, name: 'extensionRecords', owner: 'project', exportable: true, exportIdField: true, introducedBackupVersion: 15,
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require' },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require' },
      { field: 'profileId', remapVia: 'extensionProfiles', exportAs: '_profileExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'chapterId', remapVia: 'chapters', exportAs: '_chapterExportId', onUnmapped: 'require' },
      { field: 'historyEventId', remapVia: 'historicalTimelineEvents', exportAs: '_historyEventExportId', onUnmapped: 'require' },
    ], note: '插件作用域数据；缺少插件时保留，导入不执行插件' },

  { table: db.extensionContracts, name: 'extensionContracts', owner: 'project', exportable: true, exportIdField: true, introducedBackupVersion: 15,
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require' },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require' },
      { field: 'profileId', remapVia: 'extensionProfiles', exportAs: '_profileExportId', onUnmapped: 'require', requiredOnImport: true },
    ], note: '插件作用域数据；缺少插件时保留，导入不执行插件' },

  { table: db.extensionOperations, name: 'extensionOperations', owner: 'project', exportable: true, exportIdField: true, introducedBackupVersion: 15,
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require' },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require' },
      { field: 'profileId', remapVia: 'extensionProfiles', exportAs: '_profileExportId', onUnmapped: 'require', requiredOnImport: true },
    ], note: '插件作用域数据；缺少插件时保留，导入不执行插件' },
  // ───────────────────────── 项目根表 ─────────────────────────
  { table: db.projects, name: 'projects', owner: 'project', exportable: true,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    workspaceProjection: {
      version: 1, classification: 'editable', documentKind: 'workspace', mapper: 'workspace-root-v1',
      codec: 'json', editPolicy: 'author-editable', scopeOwner: 'workspace',
      dependencyEmitter: 'workspace-root-impact-v1', schemaVersion: 1,
    },
    exportRemap: [
      { field: 'activeWorldId', remapVia: 'worlds', exportAs: '_activeWorldExportId', requiredOnImport: true },
      { field: 'activeWorkId', remapVia: 'works', exportAs: '_activeWorkExportId', requiredOnImport: true },
    ],
    note: 'LocalWorkspace 根；只承载工作区身份、产品目的与活动 World/Work 指针' },

  { table: db.worlds, name: 'worlds', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    workspaceProjection: {
      version: 1, classification: 'editable', documentKind: 'world', mapper: 'world-root-v1',
      codec: 'yaml', editPolicy: 'author-editable', scopeOwner: 'world',
      dependencyEmitter: 'world-root-impact-v1', schemaVersion: 1,
    },
    refs: [
      { kind: 'simple', field: 'id', target: 'extensionProfiles[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'extensionRecords[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'extensionContracts[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'extensionOperations[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'works[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'worldRevisions[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'worldReleases[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'worldSourceReceipts[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'worldDerivations[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'productReleases[worldId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'productRuntimeSessions[worldId]', onDelete: 'cascade' },
    ],
    note: 'WORLD-2C 显式世界根；公开身份和世界版本的未来权威' },

  { table: db.works, name: 'works', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['world'], defaultOwner: 'world', locator: { kind: 'field', owner: 'world', field: 'worldId' } },
    workspaceProjection: {
      version: 1, classification: 'editable', documentKind: 'work', mapper: 'work-root-v1',
      codec: 'yaml', editPolicy: 'author-editable', scopeOwner: 'work',
      dependencyEmitter: 'work-root-impact-v1', schemaVersion: 1,
    },
    refs: [
      { kind: 'simple', field: 'id', target: 'extensionProfiles[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'workCoverDrafts[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'workCoverAssets[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'workCoverAdoptions[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'workCoverResponseBuffers[workId]', onDelete: 'cascade' },

      { kind: 'simple', field: 'id', target: 'extensionRecords[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'extensionContracts[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'extensionOperations[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'workCharacterBindings[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'productReleases[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'productRuntimeSessions[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'agentRuns[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'adaptationProjects[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'adaptationProjects[sourceWorkId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'shortNovelProductions[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'creationReleases[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'avgDraftMedia[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'avgAuthoringDrafts[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'aiTownAuthoringDrafts[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'ttrpgAuthoringDrafts[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'chatAuthoringDrafts[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaProductions[workId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaPromptOverrides[workId]', onDelete: 'cascade' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'activeCharacterDrivenPlanId', remapVia: 'characterDrivenPlans',
        exportAs: '_activeCharacterDrivenPlanExportId' },
      { field: 'activeNarrativeModuleId', remapVia: 'narrativeModules',
        exportAs: '_activeNarrativeModuleExportId' },
    ],
    note: 'WORLD-2C 显式作品根；同一 World 可包含多部隔离作品' },

  { table: db.shortNovelProductions, name: 'shortNovelProductions', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'currentReleaseId', remapVia: 'creationReleases', exportAs: '_currentReleaseExportId', deferred: true },
    ],
    defaults: {
      phase: 'intent', revision: 1, brief: null, briefConfirmedAt: null, planConfirmedHash: null, expandedFromShort: null,
      storyDesign: null, designConfirmedAt: null, latestReview: null,
      reviewedManuscriptHash: null, currentReleaseId: null,
    },
    note: 'C-SHORT-01 短篇独立生产根；只归当前短篇 Work，保存阶段与已确认结构，不依赖世界引擎' },

  { table: db.creationReleases, name: 'creationReleases', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    tree: { parentField: 'parentReleaseId' },
    refs: [
      { kind: 'simple', field: 'id', target: 'shortNovelProductions[currentReleaseId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'creationReleaseAssets[releaseId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaProductions[currentReleaseId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'parentReleaseId', remapVia: 'creationReleases', exportAs: '_parentExportId', selfTree: true },
    ],
    defaults: { parentReleaseId: null },
    note: '独立创作不可变发布外壳；short-novel/screenplay/comic/motion-drama 各自使用闭集 manifest codec，导出不得回读实时草稿' },

  { table: db.creationReleaseAssets, name: 'creationReleaseAssets', owner: 'project', exportable: true, exportIdField: true,
    mediaRef: { blobTable: 'mediaBlobObjects', field: 'blobObjectId' },
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'releaseId', remapVia: 'creationReleases', exportAs: '_releaseExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'blobObjectId', remapVia: 'mediaBlobObjects', exportAs: '_blobObjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { pageKey: null, panelKey: null, referenceAssetKeys: [] },
    note: '漫画与漫剧 reference-ready Release 到内容寻址 Blob 的强引用；草稿候选清理和 GC 不得破坏既有发布' },

  { table: db.adaptationProjects, name: 'adaptationProjects', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    refs: [
      { kind: 'simple', field: 'id', target: 'adaptationSourceUnits[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'adaptationSourceFacts[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'adaptationCausalEdges[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'adaptationDecisions[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'screenplayBeats[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'screenplaySceneCards[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'screenplayReviewIssues[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'screenplayScenes[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'comicScriptBeats[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'comicPagePlans[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'comicReviewIssues[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'comicPages[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'comicVisualSubjects[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'comicMediaAssets[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaProductions[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaSeriesBibles[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaEpisodes[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaScriptScenes[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaAssetSubjects[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaAssetVersions[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaAssetBindings[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaShots[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaShotReferences[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaPromptPacks[adaptationProjectId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'motionDramaReviewIssues[adaptationProjectId]', onDelete: 'cascade' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'sourceWorkId', remapVia: 'works', exportAs: '_sourceWorkExportId' },
      { field: 'sourceOutlineRootId', remapVia: 'outlineNodes', exportAs: '_sourceOutlineRootExportId' },
      { field: 'sourceStartChapterId', remapVia: 'chapters', exportAs: '_sourceStartChapterExportId' },
      { field: 'sourceEndChapterId', remapVia: 'chapters', exportAs: '_sourceEndChapterExportId' },
    ],
    defaults: {
      lineageMode: 'linked', status: 'source-frozen', sourceCoverage: 'outline-only',
      brief: null, plan: null, activeSourceManifestVersion: 1,
      briefSourceManifestVersion: null, planSourceManifestVersion: null,
      visualBibleSourceManifestVersion: null, revision: 1,
    },
    note: 'ADAPT-CORE-1 改编公共根；唯一目标 Work 授权跨 Work 来源读取，Brief/Plan 为原生结构化对象' },

  { table: db.adaptationSourceUnits, name: 'adaptationSourceUnits', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'sourceOutlineNodeId', remapVia: 'outlineNodes', exportAs: '_sourceOutlineExportId' },
      { field: 'sourceChapterId', remapVia: 'chapters', exportAs: '_sourceChapterExportId' },
    ],
    defaults: { summary: '', wordCount: 0, sourceUpdatedAt: null },
    note: 'ADAPT-CORE-1 追加式不可变来源清单；不复制全文，稳定 key 和 hash 跨备份保留' },

  { table: db.adaptationSourceFacts, name: 'adaptationSourceFacts', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { subjectKeys: [], confidence: 1, authorStatus: 'confirmed' },
    note: 'ADAPT-FOUNDATION-1 目标 Work 拥有的来源事实；稳定 key 与 sourceUnitKeys 保持跨备份证据链' },

  { table: db.adaptationCausalEdges, name: 'adaptationCausalEdges', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { authorStatus: 'confirmed' },
    note: 'ADAPT-FOUNDATION-1 有证据的来源事实因果边；只引用同一 manifest 内稳定 key' },

  { table: db.adaptationDecisions, name: 'adaptationDecisions', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { sourceFactKeys: [], targetKeys: [], authorStatus: 'confirmed' },
    note: 'ADAPT-FOUNDATION-1 作者审定的删改外化决策；add 是唯一可无 sourceFactKeys 的动作' },

  { table: db.screenplayBeats, name: 'screenplayBeats', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { causalFactKeys: [], decisionKeys: [], sourceUnitKeys: [], authorStatus: 'confirmed', revision: 1 },
    note: 'SCREEN-PRO-1 作者确认的幕/序列/分集 Beat；引用当前 manifest 的事实、决定与来源稳定 key' },

  { table: db.screenplaySceneCards, name: 'screenplaySceneCards', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { sourceUnitKeys: [], authorStatus: 'confirmed', revision: 1 },
    note: 'SCREEN-PRO-1 场景写作前的因果和状态合同；不得用 Scene AST 或小说 Chapter 代替' },

  { table: db.screenplayReviewIssues, name: 'screenplayReviewIssues', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { blockId: null, sourceUnitKeys: [], status: 'open' },
    note: 'SCREEN-PRO-1 可定位到 scene/block/revision 的来源、连续性、戏剧性和格式审查问题' },

  { table: db.screenplayScenes, name: 'screenplayScenes', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    refs: [
      { kind: 'array', field: 'sourceUnitIds', itemTarget: 'adaptationSourceUnits', onDelete: 'removeItem' },
      { kind: 'json', field: 'blocks', jsonPath: '$[].characterId', target: 'characters[id]', onDelete: 'remap' },
    ],
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    exportRefRemap: [
      { field: 'sourceUnitIds', remapVia: 'adaptationSourceUnits', kind: 'id-array', exportAs: '_sourceUnitExportIds' },
      { field: 'blocks', remapVia: 'characters', kind: 'object-array-id', exportAs: '_blockCharacterExportIds', itemField: 'characterId' },
    ],
    defaults: { summary: '', sourceUnitIds: [], blocks: [], status: 'card', revision: 1 },
    note: 'SCREEN-1 结构化正规剧本场景；块级角色和不可变来源证据统一重映射' },

  { table: db.comicScriptBeats, name: 'comicScriptBeats', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { causalFactKeys: [], decisionKeys: [], sourceUnitKeys: [], authorStatus: 'confirmed', revision: 1 },
    note: 'C-COMIC-01 小说事件到漫画视觉节拍的作者确认层；不复用剧本 Beat 或 Scene' },

  { table: db.comicPagePlans, name: 'comicPagePlans', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { beatKeys: [], pageTurn: 'none', authorStatus: 'confirmed', revision: 1 },
    note: 'C-COMIC-01 漫画页目标、翻页策略、预计格数和文字预算；pagePlanKey 是同一改编根内的语义键，由漫画生产事务校验和清理，不伪装为数字主键引用' },

  { table: db.comicReviewIssues, name: 'comicReviewIssues', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { panelKey: null, subjectKey: null, assetKey: null, sourceUnitKeys: [], reviewedPanelRevision: null, status: 'open' },
    note: 'C-COMIC-01 可定位到页、格、subject 和 asset 的叙事/阅读/排字/连续性/权利审查问题' },

  { table: db.comicPages, name: 'comicPages', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    refs: [{ kind: 'simple', field: 'id', target: 'comicPanels[pageId]', onDelete: 'cascade' }],
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { pagePlanKey: null, allowPanelOverlap: false, summary: '', status: 'planned', revision: 1 },
    note: 'COMIC-1 页级节奏与布局根；页面尺寸只取 AdaptationProject targetSpec' },

  { table: db.comicPanels, name: 'comicPanels', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    refs: [
      { kind: 'array', field: 'sourceUnitIds', itemTarget: 'adaptationSourceUnits', onDelete: 'removeItem' },
      { kind: 'simple', field: 'id', target: 'comicMediaAssets[panelId]', onDelete: 'cascade' },
    ],
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'pageId', remapVia: 'comicPages', exportAs: '_pageExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    exportRefRemap: [{ field: 'sourceUnitIds', remapVia: 'adaptationSourceUnits', kind: 'id-array', exportAs: '_sourceUnitExportIds' }],
    defaults: { sourceUnitIds: [], nextPanelKey: null, narrativeFunction: '', moment: '', continuityRefs: [], subjectStates: [], protectedAreas: [], lettering: [], selectedMediaAssetKey: null, narrativeReviewRevision: null, visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null, status: 'draft', revision: 1 },
    note: 'COMIC-1 可编辑格、镜头、排字与来源证据；媒体选择使用稳定字符串 key' },

  { table: db.comicVisualSubjects, name: 'comicVisualSubjects', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    refs: [
      { kind: 'array', field: 'sourceUnitIds', itemTarget: 'adaptationSourceUnits', onDelete: 'removeItem' },
    ],
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'characterId', remapVia: 'characters', exportAs: '_characterExportId' },
    ],
    exportRefRemap: [{ field: 'sourceUnitIds', remapVia: 'adaptationSourceUnits', kind: 'id-array', exportAs: '_sourceUnitExportIds' }],
    defaults: { characterId: null, locationRefKey: null, sourceUnitIds: [], selectedMediaAssetKey: null, status: 'draft', revision: 1 },
    note: 'COMIC-1 角色/地点/道具/风格视觉条目唯一真相；外部实体删除后保留设计快照' },

  { table: db.comicMediaAssets, name: 'comicMediaAssets', owner: 'project', exportable: true, exportIdField: true,
    mediaRef: { blobTable: 'mediaBlobObjects', field: 'blobObjectId' },
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'panelId', remapVia: 'comicPanels', exportAs: '_panelExportId' },
      { field: 'blobObjectId', remapVia: 'mediaBlobObjects', exportAs: '_blobObjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { panelId: null, subjectKey: null, requestHash: null, promptHash: null, referenceAssetKeys: [], providerReceipt: null, disposition: 'available' },
    note: 'COMIC-2 媒体候选元数据、rights 与 provider receipt；选择状态只存在于 Panel/VisualSubject' },

  { table: db.avgDraftMedia, name: 'avgDraftMedia', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER, mediaRef: { blobTable: 'mediaBlobObjects', field: 'blobObjectId' },
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'blobObjectId', remapVia: 'mediaBlobObjects', exportAs: '_blobObjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ], note: 'AVG 作者导入的不可变素材；引用保护、完整备份与 GC 从注册表派生。',
  },
  { table: db.aiTownAuthoringDrafts, name: 'aiTownAuthoringDrafts', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'worldReleaseId', remapVia: 'worldReleases', exportAs: '_worldReleaseExportId' },
      { field: 'productionId', remapVia: 'productProductions', exportAs: '_productionExportId' },
    ],
    exportRefRemap: [{field:'conversationJson',remapVia:'agentRuns',kind:'object-array-id',exportAs:'_conversationRunExportIds',itemField:'runId',storage:'json-string'}],
    note: 'AI 小镇独立 S2 草稿及会谈；仅作者确认写入配置，正式生产复用 Production Brief。',
  },
  { table: db.ttrpgAuthoringDrafts, name: 'ttrpgAuthoringDrafts', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'worldReleaseId', remapVia: 'worldReleases', exportAs: '_worldReleaseExportId' },
      { field: 'productionId', remapVia: 'productProductions', exportAs: '_productionExportId' },
      { field: 'savedRulePackId', remapVia: 'ttrpgRulePacks', exportAs: '_rulePackExportId' },
    ],
    note: '跑团独立 S2 配置草稿；规则包引用单独重映射，方案候选与正式生产复用 Production Brief。',
  },
  { table: db.avgAuthoringDrafts, name: 'avgAuthoringDrafts', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'worldReleaseId', remapVia: 'worldReleases', exportAs: '_worldReleaseExportId' },
      { field: 'productionId', remapVia: 'productProductions', exportAs: '_productionExportId' },
    ],
    exportRefRemap: [{field:'conversationJson',remapVia:'agentRuns',kind:'object-array-id',exportAs:'_conversationRunExportIds',itemField:'runId',storage:'json-string'}],
    note: 'AVG S2 独立可恢复草稿；正式执行复用 Production/Build。',
  },
  { table: db.chatAuthoringDrafts, name: 'chatAuthoringDrafts', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'worldReleaseId', remapVia: 'worldReleases', exportAs: '_worldReleaseExportId' },
      { field: 'productionId', remapVia: 'productProductions', exportAs: '_productionExportId' },
    ],
    exportRefRemap: [{field:'conversationJson',remapVia:'agentRuns',kind:'object-array-id',exportAs:'_conversationRunExportIds',itemField:'runId',storage:'json-string'}],
    note: '角色聊天 S2 独立可恢复草稿；可选 roleProfilesJson/sourceUnitsJson 只含产品解读、逐项权限和便携来源/分类/独立复核证据，无本地 ID；完整随 Work 导入导出、删除。正式执行复用 Production/Build。',
  },

  { table: db.motionDramaProductions, name: 'motionDramaProductions', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'currentReleaseId', remapVia: 'creationReleases', exportAs: '_currentReleaseExportId', deferred: true },
    ],
    defaults: { phase: 'source', activeSeriesBibleVersion: null, currentEpisodeNumber: 1, currentReleaseId: null, revision: 1 },
    note: 'MOTION-DRAMA-1 漫剧前期生产根；阶段、当前集与不可变发布指针由领域服务维护' },

  { table: db.motionDramaSeriesBibles, name: 'motionDramaSeriesBibles', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    note: 'MOTION-DRAMA-1 追加式系列圣经版本；生产根只保存活动版本号，不镜像内容' },

  { table: db.motionDramaEpisodes, name: 'motionDramaEpisodes', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { beats: [], continuityIn: [], continuityOut: [], sourceUnitKeys: [], authorStatus: 'confirmed', revision: 1 },
    note: 'MOTION-DRAMA-1 逐集故事推进合同；一集一打磨并显式交接连续性状态' },

  { table: db.motionDramaScriptScenes, name: 'motionDramaScriptScenes', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { dialogue: [], soundCues: [], characterKeys: [], sourceUnitKeys: [], authorStatus: 'confirmed', revision: 1 },
    note: 'MOTION-DRAMA-1 可视动作、台词、旁白和声音 cue 分离的漫剧场景稿' },

  { table: db.motionDramaAssetSubjects, name: 'motionDramaAssetSubjects', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { palette: [], materials: [], continuityLocks: [], prohibitedChanges: [], sourceUnitKeys: [], selectedVersionKey: null, authorStatus: 'confirmed', revision: 1 },
    note: 'MOTION-DRAMA-1 角色、服装、场景、道具、风格和声音的稳定语义锚点' },

  { table: db.motionDramaAssetVersions, name: 'motionDramaAssetVersions', owner: 'project', exportable: true, exportIdField: true,
    mediaRef: { blobTable: 'mediaBlobObjects', field: 'blobObjectId' },
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'blobObjectId', remapVia: 'mediaBlobObjects', exportAs: '_blobObjectExportId' },
    ],
    defaults: { blobObjectId: null, origin: 'prompt-only', provider: null, model: null, rights: null },
    note: 'MOTION-DRAMA-1 物料候选版本；prompt-only 与真实上传/生成参考素材严格区分' },

  { table: db.motionDramaAssetBindings, name: 'motionDramaAssetBindings', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { shotKey: null, assetVersionKey: null },
    note: 'MOTION-DRAMA-1 物料稳定 key 到分集/镜头使用位置的语义绑定' },

  { table: db.motionDramaShots, name: 'motionDramaShots', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { soundPlan: [], subjectKeys: [], sourceUnitKeys: [], imagePrompt: '', negativeImagePrompt: '', firstFramePrompt: '', keyFramePrompt: '', lastFramePrompt: '', videoPrompt: '', negativeVideoPrompt: '', authorStatus: 'confirmed', revision: 1 },
    note: 'MOTION-DRAMA-1 镜头设计与 Image Prompt IR/Video Prompt IR；运动描述不混入静帧语义' },

  { table: db.motionDramaShotReferences, name: 'motionDramaShotReferences', owner: 'project', exportable: true, exportIdField: true,
    mediaRef: { blobTable: 'mediaBlobObjects', field: 'blobObjectId' },
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'assetVersionId', remapVia: 'motionDramaAssetVersions', exportAs: '_assetVersionExportId' },
      { field: 'blobObjectId', remapVia: 'mediaBlobObjects', exportAs: '_blobObjectExportId' },
    ],
    defaults: { subjectKey: null, assetVersionId: null, blobObjectId: null, timing: '', note: '', selected: true },
    note: 'MOTION-DRAMA-1 镜头实际选定参考；只在存在真实 Blob 时计入 reference-ready' },

  { table: db.motionDramaPromptOverrides, name: 'motionDramaPromptOverrides', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [{ field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true }],
    defaults: { scope: 'work', episodeNumber: null, revision: 1 },
    note: 'MOTION-DRAMA-1 用户可编辑语义提示词层；结构协议、权限和版本门禁不在此表' },

  { table: db.motionDramaPromptPacks, name: 'motionDramaPromptPacks', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    note: 'MOTION-DRAMA-1 从通用双 IR 确定性编译的 Seedance/Runway/LTX/通用工具包' },

  { table: db.motionDramaReviewIssues, name: 'motionDramaReviewIssues', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'adaptationProjects', field: 'adaptationProjectId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'adaptationProjectId', remapVia: 'adaptationProjects', exportAs: '_adaptationProjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { sceneKey: null, shotKey: null, subjectKey: null, status: 'open' },
    note: 'MOTION-DRAMA-1 可定位到集/场/镜头/物料的故事、连续性、动效、声音、权利与工具能力问题' },

  { table: db.mediaBlobObjects, name: 'mediaBlobObjects', owner: 'project', exportable: true, exportIdField: true,
    portableData: {
      kind: 'shared-media-object',
      dataField: 'data', hashField: 'contentHash', sizeField: 'byteSize', mimeField: 'mimeType',
      backendField: 'backend', stateField: 'storageState', pathField: 'opfsPath',
      leaseOwnerField: 'leaseOwner', leaseExpiresAtField: 'leaseExpiresAt', lastVerifiedAtField: 'lastVerifiedAt',
    },
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    refs: [
      { kind: 'simple', field: 'id', target: 'comicMediaAssets[blobObjectId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'workCoverAssets[blobObjectId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'creationReleaseAssets[blobObjectId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'productBuildArtifacts[blobObjectId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'productMediaBlobs[blobObjectId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'motionDramaAssetVersions[blobObjectId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'motionDramaShotReferences[blobObjectId]', onDelete: 'keep' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    memoryClassification: {
      version: 1, classification: 'derived-none', mirrorPolicy: 'rebuild-or-local-only',
      reason: '共享二进制随 recovery capsule 便携，但不镜像成可编辑工作区文档。',
    },
    defaults: {
      backend: 'indexeddb', storageState: 'pending-write', data: null, opfsPath: null,
      leaseOwner: null, leaseExpiresAt: null, lastVerifiedAt: null,
      disposition: 'available', deleteRequestedAt: null, deleteReceiptHash: null,
    },
    note: 'MEDIA-CORE/PRODUCTPROD 产品中立、Work-owned 内容寻址媒资；物理删除只允许引用感知 GC' },

  { table: db.workCharacterBindings, name: 'workCharacterBindings', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('work-character-binding', 'character', '作品角色身份与弧光'),
    worldSemantic: { version: 1, area: 'characters', resourceKind: 'work-character-binding', canonPolicy: 'authoritative-table' },
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    exportRemap: [
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'characterId', remapVia: 'characters', exportAs: '_characterExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    note: '角色身份保持世界级；本表只保存作品内角色作用投影' },

  { table: db.ownershipScopeChanges, name: 'ownershipScopeChanges', owner: 'transient', exportable: false,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    note: '作者显式改变 World/Work 作用域时追加的不可变审计事件，不保存内容载荷' },

  { table: db.workspaceDocuments, name: 'workspaceDocuments', owner: 'project', exportable: false,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    note: 'MEMORY-1 文件文档绑定与三方基线；恢复绑定可保存本机待核对身份和最终凭据，不复制领域正文' },

  { table: db.worldRevisions, name: 'worldRevisions', owner: 'project', exportable: true, exportIdField: true,
    portableData: { kind: 'world-revision-origin' },
    validateImportRow: assertWorldRevisionOriginRowV1,
    domainOwner: { allowed: ['world'], defaultOwner: 'world', locator: { kind: 'field', owner: 'world', field: 'worldId' } },
    tree: { parentField: 'parentRevisionId' },
    refs: [
      { kind: 'simple', field: 'id', target: 'worldReleases[revisionId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'worldDerivations[targetRevisionId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'parentRevisionId', remapVia: 'worldRevisions', selfTree: true, exportAs: '_parentExportId' },
    ],
    note: 'WORLD-2E 可比较的世界草稿修订；manifest 为冻结快照' },

  { table: db.worldReleases, name: 'worldReleases', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['world'], defaultOwner: 'world', locator: { kind: 'field', owner: 'world', field: 'worldId' } },
    refs: [
      { kind: 'simple', field: 'id', target: 'productReleases[worldReleaseId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'worldNarrativeIndexCaches[releaseId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'worldSourceReceipts[worldReleaseId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'worldDerivations[targetReleaseId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'revisionId', remapVia: 'worldRevisions', exportAs: '_revisionExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    note: 'WORLD-2E 不可变发布版本；运行实例只绑定该记录或显式草稿快照' },

  { table: db.worldSourceReceipts, name: 'worldSourceReceipts', owner: 'project', exportable: true,
    exportIdField: true, introducedBackupVersion: 18, domainOwner: WORLD_DOMAIN_OWNER,
    validateImportRow: row => assertWorldSourceReceiptRowV1(row),
    portableData: { kind: 'world-source-receipt' },
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require' },
      { field: 'worldReleaseId', remapVia: 'worldReleases', exportAs: '_worldReleaseExportId', onUnmapped: 'require' },
    ],
    note: 'SFQA021 原 wire 单一事实源；P/R/D 仅派生索引，World-owned，不是 AI 写目标/语义投影；缓存删除只清 locator，回执保留至 owner 删除，不单独 GC' },

  { table: db.worldNarrativeIndexCaches, name: 'worldNarrativeIndexCaches', owner: 'project', exportable: false,
    domainOwner: { allowed: ['world'], defaultOwner: 'world', locator: { kind: 'field', owner: 'world', field: 'worldId' } },
    note: 'NW-2A 可删除重建的冻结世界索引缓存；绑定 release FK，不导出、不成为世界语义或 AI 写目标；删除只清缓存' },

  { table: db.worldDerivations, name: 'worldDerivations', owner: 'project', exportable: true, exportIdField: true,
    portableData: { kind: 'world-source-receipt-binding', bindingField: 'sourceReceiptBinding' },
    validateImportRow: row => {
      if (row.sourceReceiptBinding !== undefined) assertWorldSourceReceiptBindingV1(row.sourceReceiptBinding)
    },
    domainOwner: { allowed: ['world'], defaultOwner: 'world', locator: { kind: 'field', owner: 'world', field: 'worldId' } },
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'targetRevisionId', remapVia: 'worldRevisions', exportAs: '_targetRevisionExportId' },
      { field: 'targetReleaseId', remapVia: 'worldReleases', exportAs: '_targetReleaseExportId' },
    ],
    defaults: { targetRevisionId: null, targetReleaseId: null },
    note: 'ARCH-01 长短篇派生及 NW-2A 世界包复制的不可变来源；可选 narrativeLineageJson 使用独立版本与 hash，绑定新 World namespace，不是 AI 写目标；源仅以便携身份引用，删除本地修订/发布清空 locator 并保留来源回执' },

  // ───────────────────── 世界观/设定(world-scoped 多)─────────────────────
  { table: db.worldviews, name: 'worldviews', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('worldview', 'worldview-field', '世界观', 'registered-fields'),
    worldSemantic: { version: 1, area: 'foundation', resourceKind: 'worldview', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true,
    exportRemap: [{ field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' }] },

  { table: db.storyCores, name: 'storyCores', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('story-core', 'story-core-field', '故事核心', 'registered-fields'),
    worldSemantic: { version: 1, area: 'story', resourceKind: 'story-core', canonPolicy: 'authoritative-table' },
    domainOwner: WORK_DOMAIN_OWNER,
    workspaceProjection: {
      version: 1, classification: 'editable', documentKind: 'story-core', mapper: 'work-semantic-v1',
      codec: 'yaml', editPolicy: 'author-editable', scopeOwner: 'work',
      dependencyEmitter: 'work-semantic-impact-v1', schemaVersion: 1,
    },
    refs: [
      { kind: 'simple', field: 'id', target: 'storyArcs[sourceStoryCoreId]', onDelete: 'setNull' },
    ],
    note: '每个 Work 一份故事核心，必须拥有明确 Work 身份' },

  { table: db.powerSystems, name: 'powerSystems', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('power-system', 'worldview-field', '力量体系'),
    worldSemantic: { version: 1, area: 'foundation', resourceKind: 'power-system', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true,
    refs: [{ kind: 'simple', field: 'id', target: 'characters[powerSystemId]', onDelete: 'setNull' }],
    exportRemap: [{ field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' }] },

  { table: db.cultivationSystems, name: 'cultivationSystems', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('cultivation-system', 'worldview-field', '修炼体系'),
    worldSemantic: { version: 1, area: 'foundation', resourceKind: 'cultivation-system', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true, exportIdField: true,
    refs: [
      { kind: 'simple', field: 'id', target: 'characters[cultivationSystemId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'codexEntries[cultivationSystemId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'temporalFacts[sourceCultivationSystemId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'cultivationProgress[cultivationSystemId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
    ],
    defaults: { description: '', stages: '[]' },
    note: 'Phase 37 修炼流派；stages 为已校验 DAG，区别于世界底层 powerSystems' },

  { table: db.cultivationProgress, name: 'cultivationProgress', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('cultivation-progress', 'fact', '修炼进度'),
    worldSemantic: { version: 1, area: 'story', resourceKind: 'cultivation-progress', canonPolicy: 'confirmed-rows-only', statusField: 'status', confirmedStatusValues: ['confirmed'] },
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: true,
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
      { field: 'characterId', remapVia: 'characters', exportAs: '_characterExportId' },
      { field: 'cultivationSystemId', remapVia: 'cultivationSystems', exportAs: '_cultivationSystemExportId' },
      { field: 'sourceChapterId', remapVia: 'chapters', exportAs: '_sourceChapterExportId' },
    ],
    defaults: { status: 'confirmed', sourceOffset: 0, trigger: '' },
    note: 'Phase 34 作者确认的正文修炼事件；当前境界与实际路径按规范章序实时投影，软引用缺失时保留冗余名称与证据' },

  { table: db.geographies, name: 'geographies', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('geography', 'worldview-field', '地理环境'),
    worldSemantic: { version: 1, area: 'foundation', resourceKind: 'geography', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true,
    exportRemap: [{ field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' }] },

  { table: db.histories, name: 'histories', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('history', 'worldview-field', '历史'),
    worldSemantic: { version: 1, area: 'foundation', resourceKind: 'history', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true,
    exportRemap: [{ field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' }] },

  { table: db.worldNodes, name: 'worldNodes', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('world-node', 'location', '世界节点'),
    worldSemantic: { version: 1, area: 'entities', resourceKind: 'world-node', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true, tree: { parentField: 'parentId' }, exportIdField: true,
    refs: [
      { kind: 'json', field: 'portalsJSON', jsonPath: '$[].targetWorldId', target: 'worldNodes[id]', onDelete: 'remap' },
    ],
    exportRemap: [
      { field: 'parentId', remapVia: 'worldNodes', selfTree: true, exportAs: '_parentExportId' },
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
    ],
    exportRefRemap: [{ field: 'portalsJSON', remapVia: 'worldNodes', kind: 'portals' }],
    note: 'portalsJSON 内含指向其它节点的引用' },

  { table: db.historicalTimelineEvents, name: 'historicalTimelineEvents', owner: 'project',
    refs: [{ kind: 'array', field: 'relatedChapterIds', itemTarget: 'chapters', onDelete: 'removeItem', scope: 'same-owner-or-parent-world' }, { kind: 'simple', field: 'id', target: 'extensionRecords[historyEventId]', onDelete: 'setNull' }],
    resourceIdentity: RESOURCE_IDENTITY('historical-event', 'fact', '历史事件'),
    worldSemantic: { version: 1, area: 'foundation', resourceKind: 'historical-event', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('event', ['title', 'description', 'date', 'year'], 'description', ['narrativeEventV1']) },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportRefRemap: [{ field: 'relatedChapterIds', remapVia: 'chapters', kind: 'id-array', exportAs: '_relatedChapterExportIds', storage: 'array', reviewLocal: 'chapter' }],
    worldScoped: true, exportable: true,
    exportRemap: [{ field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' }] },

  { table: db.historicalKeywords, name: 'historicalKeywords', owner: 'project',
    resourceIdentity: RESOURCE_IDENTITY('historical-keyword', 'fact', '历史关键词'),
    worldSemantic: { version: 1, area: 'foundation', resourceKind: 'historical-keyword', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    refs: [{ kind: 'array', field: 'relatedChapterIds', itemTarget: 'chapters', onDelete: 'removeItem', scope: 'same-owner-or-parent-world' }],
    exportRefRemap: [{ field: 'relatedChapterIds', remapVia: 'chapters', kind: 'id-array', exportAs: '_relatedChapterExportIds', storage: 'array', reviewLocal: 'chapter' }],
    worldScoped: true, exportable: true,
    exportRemap: [{ field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' }] },

  { table: db.importantLocations, name: 'importantLocations', owner: 'project',
    validateImportRow: row => { if (Object.prototype.hasOwnProperty.call(row, 'tags')) readLocationTagsV1(row.tags) },
    resourceIdentity: { ...RESOURCE_IDENTITY('location', 'location', '重要地点'), narrativeEntityType: 'location' },
    worldSemantic: { version: 1, area: 'entities', resourceKind: 'location', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('entity', ['name'], 'name', ['narrativeAliasesV1']) },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true, tree: { parentField: 'parentId' }, exportIdField: true,
    refs: [
      { kind: 'simple', field: 'id', target: 'codexEntries[importantLocationId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'characters[importantLocationId]', onDelete: 'setNull' },
    ],
    exportRemap: [{ field: 'parentId', remapVia: 'importantLocations', selfTree: true, exportAs: '_parentExportId' }],
    note: '⚠️ 无 worldGroupId,当前全局注入写作上下文；城池词条可通过 importantLocationId 建立软引用' },

  { table: db.worldRulesProfiles, name: 'worldRulesProfiles', owner: 'project',
    resourceIdentity: RESOURCE_IDENTITY('world-rules', 'worldview-field', '世界规则'),
    worldSemantic: { version: 1, area: 'foundation', resourceKind: 'world-rules', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    worldScoped: true, exportable: true,
    exportRemap: [{ field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' }],
    note: '真实与幻想规则每世界一套;null 为单世界/默认主世界' },

  // ───────────────────── 角色 ─────────────────────
  { table: db.characters, name: 'characters', owner: 'project', homeWorldScoped: true,
    resourceIdentity: { ...RESOURCE_IDENTITY('character', 'character', '角色', 'registered-fields'), narrativeEntityType: 'character' },
    worldSemantic: { version: 1, area: 'characters', resourceKind: 'character', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('entity', ['name'], 'name', ['narrativeAliasesV1']) },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true,
    defaults: { narrativeStatus: 'active' },
    refs: [
      { kind: 'scoped-scalar', field: 'firstAppearChapterId', sourceTable: 'chapters', onDelete: 'setNull', scope: 'same-owner-or-parent-world' },
      { kind: 'scoped-scalar', field: 'exitChapterId', sourceTable: 'chapters', onDelete: 'setNull', scope: 'same-owner-or-parent-world' },
      // 删角色 → 关系级联删 + 细纲数组引用清理
      { kind: 'simple', field: 'id', target: 'characterRelations[fromCharacterId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'characterRelations[toCharacterId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'chapters[perspectiveCharacterId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'narrativeBeats[speakerCharacterId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'comicVisualSubjects[characterId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'itemLedger[characterId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'firstAppearChapterId', remapVia: 'chapters', exportAs: '_firstAppearChapterExportId', reviewLocal: 'chapter', deferred: true },
      { field: 'exitChapterId', remapVia: 'chapters', exportAs: '_exitChapterExportId', reviewLocal: 'chapter', deferred: true },
      { field: 'homeWorldGroupId', remapVia: 'worldGroups', exportAs: '_homeWorldGroupExportId' },
      { field: 'raceEntryId', remapVia: 'codexEntries', exportAs: '_raceEntryExportId' },
      { field: 'cultivationSystemId', remapVia: 'cultivationSystems', exportAs: '_cultivationSystemExportId' },
      { field: 'powerSystemId', remapVia: 'powerSystems', exportAs: '_powerSystemExportId' },
      { field: 'importantLocationId', remapVia: 'importantLocations', exportAs: '_importantLocationExportId' },
      { field: 'statusEvidenceChapterId', remapVia: 'chapters', exportAs: '_statusEvidenceChapterExportId', deferred: true },
      { field: 'statusEvidenceStoryArcId', remapVia: 'storyArcs', exportAs: '_statusEvidenceStoryArcExportId', deferred: true },
    ] },

  { table: db.characterRelations, name: 'characterRelations', owner: 'project',
    resourceIdentity: RESOURCE_IDENTITY('character-relation', 'character-relation', '角色关系'),
    worldSemantic: { version: 1, area: 'relations', resourceKind: 'character-relation', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('relation', ['fromCharacterId', 'toCharacterId', 'relationType', 'label', 'description', 'isBidirectional'], 'description', ['narrativeRelationV1']) },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true,
    exportRemap: [
      { field: 'fromCharacterId', remapVia: 'characters', exportAs: '_fromCharacterIndex', onUnmapped: 'drop' },
      { field: 'toCharacterId', remapVia: 'characters', exportAs: '_toCharacterIndex', onUnmapped: 'drop' },
    ] },

  // (factions 表已于 DB v29 并入 codex.faction 词条并删除)

  // ───────────────────── 大纲 / 章节 / 细纲 ─────────────────────
  { table: db.outlineNodes, name: 'outlineNodes', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('outline-node', 'outline-node', '大纲节点'),
    worldSemantic: { version: 1, area: 'outline', resourceKind: 'outline-node', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    exportable: true, tree: { parentField: 'parentId' }, exportIdField: true,
    // summary 是非可选字段,但老数据/跨版本导入的 JSON 可能整体缺该键 → 导入兜成 ''，
    // 保证 OutlineNode.summary 不变量(恒为 string),读取处无需散补 `?.`。
    defaults: { summary: '' },
    refs: [
      { kind: 'simple', field: 'id', target: 'chapters[outlineNodeId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'detailedOutlines[outlineNodeId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'adaptationProjects[sourceOutlineRootId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'adaptationSourceUnits[sourceOutlineNodeId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'parentId', remapVia: 'outlineNodes', selfTree: true, exportAs: '_parentExportId' },
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
    ] },

  { table: db.chapters, name: 'chapters', owner: 'project', exportable: true,
    validateImportRow: row => { if (Object.prototype.hasOwnProperty.call(row, 'content')) assertChapterContentV1(row.content) },
    resourceIdentity: RESOURCE_IDENTITY('chapter', 'chapter', '章节'),
    worldSemantic: { version: 1, area: 'manuscript', resourceKind: 'chapter', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('disclosure', ['content', 'outlineNodeId'], 'content', ['narrativeDisclosuresV1']) },
    domainOwner: WORK_DOMAIN_OWNER,
    workspaceProjection: {
      version: 1, classification: 'editable', documentKind: 'chapter', mapper: 'chapter-markdown-v1',
      codec: 'markdown-frontmatter', editPolicy: 'author-editable', scopeOwner: 'work',
      dependencyEmitter: 'chapter-impact-v1', schemaVersion: 1,
    },
    selfIdPaths: ['continuityHandoff.chapterId', 'planReconciliation.chapterId'],
    refs: [
      { kind: 'simple', field: 'id', target: 'extensionRecords[chapterId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'emotionBeatCards[chapterId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'characters[statusEvidenceChapterId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'adaptationProjects[sourceStartChapterId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'adaptationProjects[sourceEndChapterId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'adaptationSourceUnits[sourceChapterId]', onDelete: 'setNull' },
      // 软引用:itemLedger/storyTimelineEvents 的 chapterId 保留(独立产物,见 chapter store 注释)
    ],
    exportRemap: [
      { field: 'outlineNodeId', remapVia: 'outlineNodes', exportAs: '_outlineExportId', onUnmapped: 'require', requiredOnImport: true, sameWorkOnImport: true },
      { field: 'perspectiveCharacterId', remapVia: 'characters', exportAs: '_perspectiveCharacterExportId' },
    ] },

  { table: db.detailedOutlines, name: 'detailedOutlines', owner: 'project', exportable: true,
    validateImportRow: row => { normalizeDetailedScenes(row.scenes) },
    resourceIdentity: RESOURCE_IDENTITY('detailed-outline', 'detailed-outline', '细纲'),
    worldSemantic: { version: 1, area: 'detailed-outline', resourceKind: 'detailed-outline', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    refs: [
      { kind: 'array', field: 'appearingCharacterIds', itemTarget: 'characters', onDelete: 'removeItem' },
      { kind: 'array', field: 'foreshadowIds', itemTarget: 'foreshadows', onDelete: 'removeItem' },
      { kind: 'json', field: 'scenes', jsonPath: '$[].characterIds[]', target: 'characters[id]', onDelete: 'remap' },
    ],
    exportRefRemap: [
      { field: 'appearingCharacterIds', remapVia: 'characters', kind: 'id-array', exportAs: '_appearingCharacterIndexes' },
      { field: 'foreshadowIds', remapVia: 'foreshadows', kind: 'id-array', exportAs: '_foreshadowIndexes' },
      { field: 'scenes', remapVia: 'characters', kind: 'scene-character-ids', exportAs: '_sceneCharacterIndexes' },
    ],
    exportRemap: [{ field: 'outlineNodeId', remapVia: 'outlineNodes', exportAs: '_outlineExportId', onUnmapped: 'require', requiredOnImport: true }] },

  { table: db.emotionBeatCards, name: 'emotionBeatCards', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('emotion-beat', 'fact', '情感节拍'),
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [{ field: 'chapterId', remapVia: 'chapters', exportAs: '_chapterExportId', onUnmapped: 'require', requiredOnImport: true }] },

  // ───────────────────── 下游产物 / 工具 ─────────────────────
  { table: db.foreshadows, name: 'foreshadows', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('foreshadow', 'foreshadow', '伏笔'),
    worldSemantic: { version: 1, area: 'story', resourceKind: 'foreshadow', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('development', ['name', 'description', 'status', 'plantChapterId', 'resolveChapterId'], 'description', ['narrativeDevelopmentsV1']) },
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    refs: [
      { kind: 'scoped-scalar', field: 'plantChapterId', sourceTable: 'chapters', onDelete: 'setNull', scope: 'same-owner-or-parent-world' },
      { kind: 'scoped-scalar', field: 'resolveChapterId', sourceTable: 'chapters', onDelete: 'setNull', scope: 'same-owner-or-parent-world' },
      { kind: 'scoped-scalar', field: 'expectedResolveChapterId', sourceTable: 'chapters', onDelete: 'setNull', scope: 'same-owner-or-parent-world' },
      { kind: 'array', field: 'echoChapterIds', itemTarget: 'chapters', onDelete: 'removeItem', scope: 'same-owner-or-parent-world' }
    ],
    exportRemap: [
      { field: 'plantChapterId', remapVia: 'chapters', exportAs: '_plantChapterExportId', reviewLocal: 'chapter' },
      { field: 'resolveChapterId', remapVia: 'chapters', exportAs: '_resolveChapterExportId', reviewLocal: 'chapter' },
      { field: 'expectedResolveChapterId', remapVia: 'chapters', exportAs: '_expectedResolveChapterExportId', reviewLocal: 'chapter' }
    ],
    exportRefRemap: [{ field: 'echoChapterIds', remapVia: 'chapters', kind: 'id-array', exportAs: '_echoChapterExportIds', storage: 'json-string', reviewLocal: 'chapter' }],
    note: '可跨世界;plant/resolveChapterId 为软引用(删章不强删)' },

  { table: db.storyArcs, name: 'storyArcs', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('story-arc', 'story-arc', '故事线'),
    worldSemantic: { version: 1, area: 'storylines', resourceKind: 'story-arc', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('development', ['name', 'description', 'stages', 'status'], 'description', ['narrativeDevelopmentsV1']) },
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    exportIdField: true,
    refs: [
      { kind: 'scoped-scalar', field: 'worldGroupId', sourceTable: 'worldGroups', onDelete: 'setNull', scope: 'same-owner-or-parent-world' },
      { kind: 'simple', field: 'id', target: 'storylineProgress[arcId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'storylineCrossings[arcIdA]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'storylineCrossings[arcIdB]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'characters[statusEvidenceStoryArcId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId', reviewLocal: 'world-group' },
      { field: 'sourceStoryCoreId', remapVia: 'storyCores', exportAs: '_sourceStoryCoreExportId' },
      { field: 'producerRunId', remapVia: 'agentRuns', exportAs: '_producerRunExportId' },
    ],
    defaults: { origin: 'manual', status: 'active' } },

  { table: db.narrativeModules, name: 'narrativeModules', owner: 'project', exportable: true, exportIdField: true,
    resourceIdentity: RESOURCE_IDENTITY('narrative-module', 'narrative-blueprint', '叙事蓝图'),
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    refs: [
      { kind: 'scoped-scalar', field: 'sourceRefId', sourceTable: 'storyArcs', onDelete: 'setNull', when: { field: 'sourceProjection', equals: 'story-arc' } },
      { kind: 'simple', field: 'id', target: 'narrativeNodes[moduleId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'narrativeBeats[moduleId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'narrativeChoices[moduleId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'works[activeNarrativeModuleId]', onDelete: 'setNull' },
    ],
    exportRemap: [{ field: 'sourceRefId', remapVia: 'storyArcs', exportAs: '_sourceStoryArcExportId', reviewLocal: 'same-owner', when: { field: 'sourceProjection', equals: 'story-arc' } }],
    defaults: { description: '', status: 'draft', sourceProjection: 'custom', entryNodeKey: null },
    note: 'WORLD-2D 主线/支线/任务/开局的单一可执行叙事来源' },

  { table: db.narrativeNodes, name: 'narrativeNodes', owner: 'project', exportable: true, exportIdField: true,
    resourceIdentity: RESOURCE_IDENTITY('narrative-node', 'narrative-blueprint', '叙事节点'),
    domainOwner: { allowed: ['world', 'work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'narrativeModules', field: 'moduleId' } },
    exportRemap: [
      { field: 'moduleId', remapVia: 'narrativeModules', exportAs: '_moduleExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'sourceOutlineNodeId', remapVia: 'outlineNodes', exportAs: '_sourceOutlineExportId' },
    ],
    defaults: { summary: '', conditionJson: '{}', effectsJson: '[]', successorKeysJson: '[]', order: 0 },
    note: 'WORLD-2D 条件、选择、效果、后继和结局节点' },

  { table: db.narrativeBeats, name: 'narrativeBeats', owner: 'project', exportable: true, exportIdField: true,
    resourceIdentity: RESOURCE_IDENTITY('narrative-beat', 'narrative-blueprint', '叙事节拍'),
    domainOwner: { allowed: ['world', 'work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'narrativeModules', field: 'moduleId' } },
    exportRemap: [
      { field: 'moduleId', remapVia: 'narrativeModules', exportAs: '_moduleExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'speakerCharacterId', remapVia: 'characters', exportAs: '_speakerCharacterExportId' },
    ],
    defaults: { speakerCharacterId: null, order: 0 },
    note: '长篇与世界设计蓝图节点内的有序旁白、对话、动作和系统提示；不属于上层产品发布或玩家进度' },

  { table: db.narrativeChoices, name: 'narrativeChoices', owner: 'project', exportable: true, exportIdField: true,
    resourceIdentity: RESOURCE_IDENTITY('narrative-choice', 'narrative-blueprint', '叙事选择'),
    domainOwner: { allowed: ['world', 'work'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'work', table: 'narrativeModules', field: 'moduleId' } },
    exportRemap: [
      { field: 'moduleId', remapVia: 'narrativeModules', exportAs: '_moduleExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: {
      description: '', unavailableReason: '', displayConditionJson: '{}',
      availableConditionJson: '{}', effectsJson: '[]', tagsJson: '[]', order: 0,
    },
    note: '上层产品正式内容选择；目标使用节点稳定 key，运行选择由 ProductRuntime 事件记录' },

  { table: db.productMediaAssets, name: 'productMediaAssets', owner: 'project',
    exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    exactArtifactRoots: [{ field: 'exactArtifactRefsJson', path: [] }],
    refs: [
      { kind: 'simple', field: 'id', target: 'productMediaBlobs[mediaAssetId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'ttrpgRuntimeAssetRequests[mediaAssetId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'productReleaseId', remapVia: 'productReleases', exportAs: '_productReleaseExportId' },
      { field: 'productRuntimeSessionId', remapVia: 'productRuntimeSessions', exportAs: '_productRuntimeSessionExportId' },
    ],
    defaults: {
      productReleaseId: null, productRuntimeSessionId: null,
      width: null, height: null, durationMs: null, source: '', license: '', altText: '',
      characterTag: '', sceneTag: '',
    },
    note: '上层产品媒资元数据；必须且只能归属一个 ProductRelease 或 ProductRuntimeSession，从不进入 WorldRelease' },

  { table: db.productMediaBlobs, name: 'productMediaBlobs', owner: 'project',
    exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'mediaAssetId', remapVia: 'productMediaAssets', exportAs: '_mediaAssetExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'blobObjectId', remapVia: 'mediaBlobObjects', exportAs: '_blobObjectExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { data: null },
    note: '产品媒资到共享内容寻址对象的强绑定；物理字节只存在 mediaBlobObjects' },

  { table: db.productReleases, name: 'productReleases', owner: 'project', exportable: true, exportIdField: true,
    domainOwner: { allowed: ['work'], defaultOwner: 'work', locator: { kind: 'field', owner: 'work', field: 'workId' } },
    refs: [
      { kind: 'simple', field: 'id', target: 'productRuntimeSessions[productReleaseId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'productMediaAssets[productReleaseId]', onDelete: 'cascade' },
    ],
    exportRemap: [
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'worldReleaseId', remapVia: 'worldReleases', exportAs: '_worldReleaseExportId' },
    ],
    note: '上层产品族统一不可变、自包含发布；WorldRelease 只保留可选本地来源定位，不参与运行' },

  { table: db.characterDrivenPlans, name: 'characterDrivenPlans', owner: 'project',
    resourceIdentity: RESOURCE_IDENTITY('character-driven-plan', 'narrative-blueprint', '角色驱动方案'),
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: true, exportIdField: true, tree: { parentField: 'parentPlanId' },
    refs: [
      { kind: 'json', field: 'arcs', jsonPath: '$[].characterId', target: 'characters[id]', onDelete: 'remap' },
      { kind: 'simple', field: 'id', target: 'works[activeCharacterDrivenPlanId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'characterDrivenPlans[parentPlanId]', onDelete: 'setNull' },
    ],
    exportRemap: [{
      field: 'parentPlanId',
      remapVia: 'characterDrivenPlans',
      selfTree: true,
      exportAs: '_parentExportId',
    }],
    exportRefRemap: [{
      field: 'arcs',
      remapVia: 'characters',
      kind: 'object-array-id',
      exportAs: '_arcCharacterIndexes',
      itemField: 'characterId',
      storage: 'json-string',
    }],
    defaults: {
      arcs: '[]',
      userHint: '',
      generatedVolumes: '[]',
      status: 'draft',
      version: 1,
      parentPlanId: null,
    },
    note: 'CF-9C 项目级角色驱动设计方案；角色为软引用，删除后保留姓名/身份快照' },

  { table: db.storylineProgress, name: 'storylineProgress', owner: 'project',
    resourceIdentity: RESOURCE_IDENTITY('storyline-progress', 'storyline-progress', '故事线进度'),
    worldSemantic: { version: 1, area: 'storylines', resourceKind: 'storyline-progress', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('development', ['arcId', 'currentStageId', 'progressNote', 'status', 'lastActiveChapterId', 'evidenceQuote'], 'progressNote', ['narrativeDevelopmentsV1']) },
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: true,
    defaults: { status: 'dormant', involvedEntities: '[]' },
    exportRemap: [
      { field: 'arcId', remapVia: 'storyArcs', exportAs: '_arcExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'lastActiveChapterId', remapVia: 'chapters', exportAs: '_lastChapterExportId' },
    ],
    note: 'Phase 39 已确认的故事线动态投影；每条 StoryArc 至多一行，删章保留标题并 NULL 化引用' },

  { table: db.storylineCrossings, name: 'storylineCrossings', owner: 'project',
    resourceIdentity: RESOURCE_IDENTITY('storyline-crossing', 'storyline-progress', '故事线交汇'),
    worldSemantic: { version: 1, area: 'storylines', resourceKind: 'storyline-crossing', canonPolicy: 'authoritative-table' },
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: true,
    exportRemap: [
      { field: 'arcIdA', remapVia: 'storyArcs', exportAs: '_arcAExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'arcIdB', remapVia: 'storyArcs', exportAs: '_arcBExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'chapterId', remapVia: 'chapters', exportAs: '_chapterExportId' },
    ],
    note: 'Phase 39 已确认的两条登记故事线交汇；删章保留证据与章节标题并 NULL 化引用' },

  { table: db.stateCards, name: 'stateCards', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('state-card', 'fact', '状态卡'),
    worldSemantic: { version: 1, area: 'entities', resourceKind: 'state-card', canonPolicy: 'authoritative-table' },
    domainOwner: WORK_DOMAIN_OWNER,
    refs: [{ kind: 'scoped-scalar', field: 'lastChapterId', sourceTable: 'chapters', onDelete: 'setNull' }],
    exportRemap: [{ field: 'lastChapterId', remapVia: 'chapters', exportAs: '_lastChapterExportId', reviewLocal: 'chapter' }] },

  { table: db.itemLedger, name: 'itemLedger', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('item-ledger', 'fact', '物品流水'),
    worldSemantic: { version: 1, area: 'entities', resourceKind: 'item-event', canonPolicy: 'authoritative-table' },
    domainOwner: WORK_DOMAIN_OWNER,
    defaults: { heldByName: '' },
    exportRemap: [
      { field: 'chapterId', remapVia: 'chapters', exportAs: '_chapterExportId' },
      { field: 'characterId', remapVia: 'characters', exportAs: '_characterExportId' },
    ],
    note: 'chapterId 与 characterId 均为软引用；角色删除时 NULL 化 characterId、保留 heldByName' },

  { table: db.storyTimelineEvents, name: 'storyTimelineEvents', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('story-timeline-event', 'fact', '故事年表'),
    worldSemantic: { version: 1, area: 'story', resourceKind: 'story-timeline-event', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('event', ['title', 'description', 'storyTime', 'chapterId'], 'description', ['narrativeEventV1']) },
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [{ field: 'chapterId', remapVia: 'chapters', exportAs: '_chapterExportId' }] },

  { table: db.notes, name: 'notes', owner: 'project', exportable: true,
    domainOwner: WORK_DOMAIN_OWNER,
    refs: [{ kind: 'scoped-scalar', field: 'chapterId', sourceTable: 'chapters', onDelete: 'setNull' }],
    exportRemap: [{ field: 'chapterId', remapVia: 'chapters', exportAs: '_chapterExportId', reviewLocal: 'chapter' }] },

  { table: db.creativeRules, name: 'creativeRules', owner: 'project', exportable: true,
    validateImportRow: row => {
      if (row.systemFictionElements !== undefined) parseSystemFictionElementsV1(row.systemFictionElements)
    },
    resourceIdentity: RESOURCE_IDENTITY('creative-rules', 'reference', '创作规则'),
    domainOwner: WORK_DOMAIN_OWNER,
    workspaceProjection: {
      version: 1, classification: 'editable', documentKind: 'creative-rules', mapper: 'work-semantic-v1',
      codec: 'yaml', editPolicy: 'author-editable', scopeOwner: 'work',
      dependencyEmitter: 'work-semantic-impact-v1', schemaVersion: 1,
    },
    refs: [
      { kind: 'array', field: 'citedReferenceIds', itemTarget: 'references', onDelete: 'removeItem' },
    ],
    exportRefRemap: [
      { field: 'citedReferenceIds', remapVia: 'references', kind: 'id-array', exportAs: '_citedReferenceIndexes', storage: 'json-string' },
    ] },

  // (itemSystems 表已于 DB v29 并入 codex.artifact 词条并删除)

  // ───────────────────── 词条系统 ─────────────────────
  { table: db.codexCategories, name: 'codexCategories', owner: 'project',
    resourceIdentity: RESOURCE_IDENTITY('codex-category', 'codex-entry', '词条分类'),
    worldSemantic: { version: 1, area: 'entities', resourceKind: 'codex-category', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true, tree: { parentField: 'parentId' }, exportIdField: true,
    refs: [{ kind: 'simple', field: 'id', target: 'codexEntries[categoryId]', onDelete: 'cascade' }],
    exportRemap: [
      { field: 'parentId', remapVia: 'codexCategories', selfTree: true, exportAs: '_parentExportId' },
    ],
    note: '分类 schema 属于当前 World 根，具体词条再按 worldGroupId 隔离' },

  { table: db.codexEntries, name: 'codexEntries', owner: 'project', worldScoped: true,
    resourceIdentity: { ...RESOURCE_IDENTITY('codex-entry', 'codex-entry', '设定词条'), narrativeEntityType: 'codex-entry' },
    worldSemantic: { version: 1, area: 'entities', resourceKind: 'codex-entry', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('entity', ['name'], 'name', ['narrativeAliasesV1']) },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportable: true,
    refs: [
      { kind: 'json', field: 'refs', jsonPath: '$.*', target: 'codexEntries[id]', onDelete: 'remap' },
      { kind: 'simple', field: 'id', target: 'characters[raceEntryId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'categoryId', remapVia: 'codexCategories', exportAs: '_categoryExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
      { field: 'cultivationSystemId', remapVia: 'cultivationSystems', exportAs: '_cultivationSystemExportId' },
      { field: 'importantLocationId', remapVia: 'importantLocations', exportAs: '_importantLocationExportId' },
      { field: 'producerRunId', remapVia: 'agentRuns', exportAs: '_producerRunExportId', deferred: true },
    ],
    defaults: {
      origin: 'manual', sourceEvidenceQuotes: '[]', sourceContentHash: '',
      producerRunId: null, producerCandidateHash: null,
    } },

  // ───────────────────── 文风学习（FB-5） ─────────────────────
  { table: db.userStyleProfiles, name: 'userStyleProfiles', owner: 'project', exportable: true,
    resourceIdentity: { ...RESOURCE_IDENTITY('user-style', 'reference', '作者文风'), enabledField: 'enabled' },
    domainOwner: WORK_DOMAIN_OWNER,
    refs: [{ kind: 'array', field: 'sourceChapterIds', itemTarget: 'chapters', onDelete: 'removeItem' }, { kind: 'array', field: 'revisionPairs', itemTarget: 'chapters', itemField: 'sourceChapterId', onDelete: 'setNullItem' }],
    exportRefRemap: [{ field: 'sourceChapterIds', remapVia: 'chapters', kind: 'id-array', exportAs: '_sourceChapterExportIds', storage: 'json-string', reviewLocal: 'chapter' }, { field: 'revisionPairs', remapVia: 'chapters', kind: 'object-array-id', exportAs: '_revisionPairSourceChapterExportIds', itemField: 'sourceChapterId', storage: 'json-string', reviewLocal: 'chapter' }],
    note: '每个 Work 一份作者文风画像；由 projectId/worldId/workId 共同证明当前作用域' },

  // ───────────────────── 增量灵感工作区（CM-1） ─────────────────────
  { table: db.inspirationWorkspaces, name: 'inspirationWorkspaces', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('inspiration-workspace', 'reference', '灵感工作区'),
    domainOwner: WORK_DOMAIN_OWNER,
    defaults: { fragments: '[]', versions: '[]' },
    validateImportRow: row => { parseInspirationPromptConfigV1(row.promptConfig) },
    note: '每 Work 一份有界灵感碎片与确认版本；可选作者模板配置独立 revision，未确认 AI 预览不落库' },

  // ───────────────────── PLATFORM-2 创作过程层 ─────────────────────
  { table: db.agentConversations, name: 'agentConversations', owner: 'project',
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    worldScoped: true, exportable: true, exportIdField: true,
    refs: [
      { kind: 'simple', field: 'id', target: 'agentEvents[conversationId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'agentRuns[conversationId]', onDelete: 'setNull' },
    ],
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
    ],
    defaults: { status: 'active' },
    note: 'AGENT-1 单一总对话；领域 Agent 只作为幕后事件，不形成前台标签' },

  { table: db.agentEvents, name: 'agentEvents', owner: 'project', exportable: true,
    domainOwner: WORLD_OR_WORK_DOMAIN_OWNER,
    exportRemap: [
      { field: 'conversationId', remapVia: 'agentConversations', exportAs: '_conversationExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'durableRunId', remapVia: 'agentRuns', exportAs: '_agentRunExportId' },
    ],
    defaults: { payload: '{}', durableRunId: null },
    note: 'Agent 追加事件流：消息/计划/任务/候选/确认/错误；durableRunId 由 PROJECT_TABLES 统一重映射，未确认候选不属于 Canon' },

  { table: db.agentRuns, name: 'agentRuns', owner: 'project',
    // portableWorldContextBindingsJson is opaque hash/UID evidence: row lifecycle
    // carries it unchanged; it contains no local ID requiring reference remapping.
    // portableRuntimeOriginJson likewise preserves historical bytes. Its original
    // numeric identities are evidence only and MUST NOT be remapped or used as locators.
    // portablePublishedRootOriginJson carries the exact historical published RootV2
    // preimage unchanged; strict backup hooks validate it, not reference remapping.
    domainOwner: {
      allowed: ['world', 'work', 'instance'], defaultOwner: 'work',
      locator: { kind: 'exclusive-work-instance', worldField: 'worldId', workField: 'workId', instanceField: 'productRuntimeSessionId' },
    },
    worldScoped: true, exportable: true, exportIdField: true,
    tree: { parentField: 'parentRunId' },
    refs: [
      { kind: 'simple', field: 'id', target: 'agentRuns[parentRunId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'agentRunEvents[runId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'agentRunCheckpoints[runId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'agentEvents[durableRunId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'storyArcs[producerRunId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'codexEntries[producerRunId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'workspaceDocuments[lastSyncRunId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'workCoverDrafts[lastRunId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'workCoverAssets[sourceRunId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'workCoverAdoptions[sourceRunId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'workCoverAssets[materializationRunId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'workCoverAdoptions[materializationRunId]', onDelete: 'keep' },
      { kind: 'simple', field: 'id', target: 'workCoverResponseBuffers[runId]', onDelete: 'cascade' },

    ],
    exportRemap: [
      { field: 'parentRunId', remapVia: 'agentRuns', selfTree: true, exportAs: '_parentExportId' },
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
      { field: 'conversationId', remapVia: 'agentConversations', exportAs: '_conversationExportId' },
      { field: 'nodeRunId', remapVia: 'nodeRuns', exportAs: '_nodeRunExportId', onUnmapped: 'require' },
      { field: 'productRuntimeSessionId', remapVia: 'productRuntimeSessions',
        exportAs: '_productRuntimeSessionExportId' },
      { field: 'productBuildId', remapVia: 'productBuilds', exportAs: '_productBuildExportId' },
    ],
    portableData: {
      kind: 'agent-run-root',
      contractField: 'contractJson',
      contractHashField: 'contractHash',
      dependencies: ['worlds', 'worldGroups', 'chapters', 'outlineNodes', 'productRuntimeSessions', 'productBuilds'],
      retainedScopeTargets: [
        { table: 'chapters', scopeField: 'chapterIds' },
        { table: 'outlineNodes', scopeField: 'outlineNodeIds' },
      ],
    },
    defaults: {
      status: 'planned',
      contractVersion: 1,
      generation: 1,
      lastSequence: 0,
      projectionJson: '{}',
      terminalReceiptHash: null,
      parentRunId: null,
      parentRelation: null,
      parentReceiptHash: null,
      parentArtifactHash: null,
      productRuntimeSessionId: null,
      productBuildId: null,
    },
    note: 'durable run 根；World/Work/Instance owner 恰好一个，World admission限历史作者合同；复用原事件投影与恢复，不保存隐藏推理' },

  { table: db.agentRunEvents, name: 'agentRunEvents', owner: 'project',
    domainOwner: { allowed: ['world', 'work', 'instance'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'inherit', table: 'agentRuns', field: 'runId' } },
    worldScoped: true, exportable: true,
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
      { field: 'runId', remapVia: 'agentRuns', exportAs: '_agentRunExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    portableData: { kind: 'agent-run-child', parentField: 'runId', contractHashField: 'contractHash' },
    defaults: { generation: 1, payloadJson: '{}' },
    note: 'HARNESS-1 严格追加事件；(runId,sequence) 唯一，非法版本/断序/scope 污染 fail-closed' },

  { table: db.agentRunCheckpoints, name: 'agentRunCheckpoints', owner: 'project',
    domainOwner: { allowed: ['world', 'work', 'instance'], defaultOwner: 'work', locator: { kind: 'parent', owner: 'inherit', table: 'agentRuns', field: 'runId' } },
    worldScoped: true, exportable: true,
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
      { field: 'runId', remapVia: 'agentRuns', exportAs: '_agentRunExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    portableData: { kind: 'agent-run-child', parentField: 'runId', contractHashField: 'contractHash' },
    defaults: {
      generation: 1,
      checkpointHash: '0'.repeat(64),
      resumePayloadJson: null,
      resumePayloadHash: null,
    },
    note: 'HARNESS-1 最小恢复检查点；保存投影与可选 provider opaque 状态哈希，不复制手稿全文' },

  { table: db.agentRunArtifacts, name: 'agentRunArtifacts', owner: 'project', exportable: true,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    portableData: { kind: 'exact-run-artifact' },
    defaults: {
      encoding: 'utf-8',
      retentionState: 'available',
      pruneReceiptJson: null,
      pruneReceiptHash: null,
    },
    note: 'CTXG-2 内容寻址 exact Run evidence；Run 引用只存在追加事件中，正文按 project/kind/hash 去重并可留下 prune tombstone' },

  { table: db.nodeFlows, name: 'nodeFlows', owner: 'project',
    domainOwner: WORK_DOMAIN_OWNER,
    worldScoped: true, exportable: true, exportIdField: true,
    refs: [
      { kind: 'simple', field: 'id', target: 'nodeRuns[flowId]', onDelete: 'cascade' },
    ],
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
    ],
    defaults: { graphJson: '{"version":1,"nodes":[],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}' },
    validateImportRow: assertNodeFlowTextPortableRowV1,
    note: '领域节点模式的项目级可视编排文档；与分步骤长篇共享正式读写契约' },

  { table: db.nodeRuns, name: 'nodeRuns', owner: 'project', exportable: true,
    domainOwner: WORK_DOMAIN_OWNER,
    refs: [{ kind: 'simple', field: 'id', target: 'agentRuns[nodeRunId]', onDelete: 'setNull' }],
    exportRemap: [
      { field: 'flowId', remapVia: 'nodeFlows', exportAs: '_flowExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: {
      inputSnapshotsJson: '{}',
      nodeResultsJson: '{}',
      executionPlanJson: '{}',
      graphSnapshotJson: '',
    },
    note: '领域节点模式逐节点输入、输出、执行计划与断点记录，保证刷新后仍可见可恢复' },

  // ───────────────────── PRODUCT-RUNTIME-1 上层产品运行时 ─────────────────────
  { table: db.productRuntimeSessions, name: 'productRuntimeSessions', owner: 'project',
    domainOwner: { allowed: ['instance'], defaultOwner: 'instance', locator: { kind: 'field', owner: 'instance', field: 'id' } },
    worldScoped: true, exportable: true, exportIdField: true,
    exactArtifactRoots: [
      { field: 'initialStateJson', path: ['ttrpg', 'openRun', 'situationReceipts', '*', 'artifactRefs'], when: { field: 'kind', equals: 'ttrpg' } },
      { field: 'runtimeHeadStateJson', path: ['ttrpg', 'openRun', 'situationReceipts', '*', 'artifactRefs'], when: { field: 'kind', equals: 'ttrpg' } },
      // Voice intents survive source Run/session deletion at branch cutpoints.
      ...['initialStateJson', 'runtimeHeadStateJson'].flatMap(field => [
        { field, path: ['ttrpg', 'openRun', 'voiceRequests', '*', 'artifactRefs'], when: { field: 'kind', equals: 'ttrpg' } },
        { field, path: ['ttrpg', 'branchLineage', 'ancestors', '*', 'snapshot', 'openRun', 'voiceRequests', '*', 'artifactRefs'], when: { field: 'kind', equals: 'ttrpg' } },
      ]),
      // Accepted generated audio is an independent evidence owner, including cutpoint snapshots.
      ...['initialStateJson', 'runtimeHeadStateJson'].flatMap(field => [
        { field, path: ['ttrpg', 'openRun', 'audioReceipts', '*', 'generated', 'artifactRefs'], when: { field: 'kind', equals: 'ttrpg' } },
        { field, path: ['ttrpg', 'branchLineage', 'ancestors', '*', 'snapshot', 'openRun', 'audioReceipts', '*', 'generated', 'artifactRefs'], when: { field: 'kind', equals: 'ttrpg' } },
      ]),
      // Versioned model-origin entity plans retain exact evidence independently of the source Run.
      ...['initialStateJson', 'runtimeHeadStateJson'].flatMap(field => [
        { field, path: ['ttrpg', 'openRun', 'entityOperations', '*', 'plan', 'modelOrigin', 'artifactRefs'], when: { field: 'kind', equals: 'ttrpg' } },
        { field, path: ['ttrpg', 'branchLineage', 'ancestors', '*', 'snapshot', 'openRun', 'entityOperations', '*', 'plan', 'modelOrigin', 'artifactRefs'], when: { field: 'kind', equals: 'ttrpg' } },
      ]),
    ],
    tree: { parentField: 'parentSessionId' },
    refs: [
      { kind: 'simple', field: 'id', target: 'productRuntimeSessions[parentSessionId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'productRuntimeEvents[sessionId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'productRuntimeCheckpoints[sessionId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'ttrpgSessionParticipants[sessionId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'ttrpgNarrativeMemories[sessionId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'ttrpgNarrativeMemories[sourceSessionId]', onDelete: 'setNull' },
      { kind: 'simple', field: 'id', target: 'ttrpgRuntimeAssetRequests[sessionId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'productMediaAssets[productRuntimeSessionId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'agentRuns[productRuntimeSessionId]', onDelete: 'cascade' },
    ],
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
      { field: 'parentSessionId', remapVia: 'productRuntimeSessions', selfTree: true,
        exportAs: '_parentSessionExportId' },
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', requiredOnImport: true },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', requiredOnImport: true },
      { field: 'productReleaseId', remapVia: 'productReleases', exportAs: '_productReleaseExportId' },
      { field: 'productBuildId', remapVia: 'productBuilds', exportAs: '_productBuildExportId' },
    ],
    defaults: {
      status: 'active',
      rulesetVersion: 1,
      canonSnapshotJson: '{"version":1,"sources":[]}',
      initialStateJson: '{"version":1,"clock":0,"entities":{},"memories":[],"narratives":[],"ttrpg":null,"lastSequence":0}',
    },
    note: 'PRODUCT-RUNTIME-1 产品实例；必须绑定恰好一个已验证 ProductRelease 或 ProductBuild，冻结来源且不反写世界引擎；聊天未发送草稿随实例备份与删除，不进入事件事实或模型读取，新分支不复制' },

  { table: db.productRuntimeEvents, name: 'productRuntimeEvents', owner: 'project',
    domainOwner: { allowed: ['instance'], defaultOwner: 'instance', locator: { kind: 'parent', owner: 'instance', table: 'productRuntimeSessions', field: 'sessionId' } },
    worldScoped: true, exportable: true, exportIdField: true,
    exactArtifactRoots: [
      { field: 'payloadJson', path: ['request', 'artifactRefs'], when: { field: 'type', equals: 'ttrpg.audio.voice.reserved' } },
      { field: 'payloadJson', path: ['receipt', 'generated', 'artifactRefs'], when: { field: 'type', equals: 'ttrpg.audio.cue.applied' } },
      { field: 'payloadJson', path: ['receipt', 'artifactRefs'], when: { field: 'type', equals: 'ttrpg.open.situation.accepted' } },
      { field: 'payloadJson', path: ['plan', 'modelOrigin', 'artifactRefs'], when: { field: 'type', equals: 'ttrpg.open.entity.model-proposed' } },
    ],
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
      { field: 'sessionId', remapVia: 'productRuntimeSessions',
        exportAs: '_productRuntimeSessionExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    exportRefRemap: [{
      field: 'payloadJson', remapVia: 'productRuntimeSessions', kind: 'json-id-paths',
      paths: ['envelope.sessionId'], exportAs: '_portablePayloadJson',
    }],
    defaults: {
      actorKey: null, targetKey: null, commandId: null,
      baseSequence: null, baseStateHash: null, payloadJson: '{}',
    },
    note: 'PRODUCT-RUNTIME-1 严格追加事件；(sessionId,sequence) 唯一，产品状态从事件回放' },

  { table: db.productRuntimeCheckpoints, name: 'productRuntimeCheckpoints', owner: 'project',
    domainOwner: { allowed: ['instance'], defaultOwner: 'instance', locator: { kind: 'parent', owner: 'instance', table: 'productRuntimeSessions', field: 'sessionId' } },
    worldScoped: true, exportable: true, exportIdField: true,
    exactArtifactRoots: [
      { field: 'stateJson', path: ['ttrpg', 'openRun', 'audioReceipts', '*', 'generated', 'artifactRefs'] },
      { field: 'stateJson', path: ['ttrpg', 'branchLineage', 'ancestors', '*', 'snapshot', 'openRun', 'audioReceipts', '*', 'generated', 'artifactRefs'] },
    ],
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
      { field: 'sessionId', remapVia: 'productRuntimeSessions',
        exportAs: '_productRuntimeSessionExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: {
      throughSequence: 0,
      name: '检查点',
      purpose: 'manual',
      subjectKey: null,
    },
    note: 'PRODUCT-RUNTIME-1 可重建状态检查点；purpose 使用 v1 闭集，旧缺失值按 manual 读取，hash/序号/会话 lineage 异常时失败关闭' },

  // ───────────────────── NS-4 时序事实账本 ─────────────────────
  // 导出/导入：全部分类型 FK + 三个章节引用 + 自引用 supersedesFactId 都做 exportRemap，
  //   未映射（引用的实体/章已不在导出内）默认置 null，事实不丢、引用不悬空。
  // 项目级删除：owner:'project' 自动覆盖。
  // 单独删除/合并：角色删除/合并由 character-references.ts 统一重映射；章节删除由 chapter store
  //   调 fact-ledger/lifecycle.ts 清 source/valid chapter FK 并降级待复核。绝不自动改写相邻时序。
  { table: db.temporalFacts, name: 'temporalFacts', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('temporal-fact', 'fact', '时序事实'),
    worldSemantic: { version: 1, area: 'story', resourceKind: 'temporal-fact', canonPolicy: 'confirmed-rows-only', statusField: 'status', confirmedStatusValues: ['confirmed'], ...NARRATIVE_PROJECTOR_V1('assertion', ['characterId', 'locationId', 'storyArcId', 'subjectWorldGroupId', 'codexEntryId', 'objectCharacterId', 'objectLocationId', 'objectCodexEntryId', 'predicate', 'factKind', 'value', 'sourceType', 'sourceChapterId', 'sourceWorldviewId', 'sourcePowerSystemId', 'sourceCultivationSystemId', 'sourceStoryCoreId', 'sourceCharacterId', 'sourceField', 'sourceFingerprint', 'sourceQuote', 'validFromChapterId', 'validToChapterId', 'status', 'locked', 'supersedesFactId'], 'value', ['narrativeAssertionV1', 'narrativeRuleV1']) },
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: true, exportIdField: true,
    defaults: { status: 'candidate', locked: false },
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_wgExportId' },
      { field: 'characterId', remapVia: 'characters', exportAs: '_charExportId' },
      { field: 'locationId', remapVia: 'importantLocations', exportAs: '_locExportId' },
      { field: 'storyArcId', remapVia: 'storyArcs', exportAs: '_arcExportId' },
      { field: 'subjectWorldGroupId', remapVia: 'worldGroups', exportAs: '_subjWgExportId' },
      { field: 'codexEntryId', remapVia: 'codexEntries', exportAs: '_codexExportId' },
      { field: 'objectCharacterId', remapVia: 'characters', exportAs: '_objCharExportId' },
      { field: 'objectLocationId', remapVia: 'importantLocations', exportAs: '_objLocExportId' },
      { field: 'objectCodexEntryId', remapVia: 'codexEntries', exportAs: '_objCodexExportId' },
      { field: 'sourceChapterId', remapVia: 'chapters', exportAs: '_srcChapExportId' },
      { field: 'sourceWorldviewId', remapVia: 'worldviews', exportAs: '_srcWorldviewExportId' },
      { field: 'sourcePowerSystemId', remapVia: 'powerSystems', exportAs: '_srcPowerSystemExportId' },
      { field: 'sourceCultivationSystemId', remapVia: 'cultivationSystems', exportAs: '_srcCultivationSystemExportId' },
      { field: 'sourceStoryCoreId', remapVia: 'storyCores', exportAs: '_srcStoryCoreExportId' },
      { field: 'sourceCharacterId', remapVia: 'characters', exportAs: '_srcCharacterExportId' },
      { field: 'validFromChapterId', remapVia: 'chapters', exportAs: '_vFromChapExportId' },
      { field: 'validToChapterId', remapVia: 'chapters', exportAs: '_vToChapExportId' },
      { field: 'supersedesFactId', remapVia: 'temporalFacts', selfTree: true, exportAs: '_supersedesExportId' },
    ],
    note: 'NS-4 时序事实；candidate=observation/confirmed=canon；stale/source-missing/invalid-range 进入异常审核；时序只存 chapterId 不缓存 order' },

  // ───────────────────── CONSISTENCY-2 角色认知事件账本 ─────────────────────
  // 角色认知与世界真相分表；事件只追加，章节时点投影实时计算。
  // 角色/章节删除由 knowledge-ledger/lifecycle.ts 保留记录并降级复核；
  // 项目/世界生命周期与导出导入由本注册表派生。
  { table: db.knowledgeLedger, name: 'knowledgeLedger', owner: 'project', worldScoped: true,
    resourceIdentity: RESOURCE_IDENTITY('knowledge-event', 'fact', '角色认知'),
    worldSemantic: { version: 1, area: 'relations', resourceKind: 'knowledge-event', canonPolicy: 'confirmed-rows-only', statusField: 'status', confirmedStatusValues: ['confirmed'], ...NARRATIVE_PROJECTOR_V1('epistemic-event', ['characterId', 'knowledgeKey', 'statement', 'factId', 'action', 'belief', 'sourceType', 'sourceChapterId', 'sourceQuote', 'status'], 'statement', ['narrativeEpistemicV1']) },
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: true,
    defaults: { status: 'candidate' },
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_wgExportId' },
      { field: 'characterId', remapVia: 'characters', exportAs: '_characterExportId' },
      { field: 'factId', remapVia: 'temporalFacts', exportAs: '_factExportId' },
      { field: 'sourceChapterId', remapVia: 'chapters', exportAs: '_sourceChapterExportId' },
    ],
    note: 'CONSISTENCY-2 认知事件；角色知道/误认/遗忘/纠正与世界 Canon 分离，时点按规范章序实时投影' },

  // ───────────────────── NS-5 检索块（可重建派生缓存） ─────────────────────
  // exportable:false —— 从章节正文切块而来、含大体积向量，是可重建缓存，不进 JSON 备份；
  // 导入后由 chapter 正文重建。项目级删除由 owner 覆盖；删章/改章触发该章块重建（在 chunk 写入层处理）。
  { table: db.retrievalChunks, name: 'retrievalChunks', owner: 'project', worldScoped: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: false,
    note: 'NS-5 检索块·可重建派生缓存(关键词+可选 embedding)，不导出，导入后从正文重建' },

  // ───────────────────── NS-5 层级叙事摘要树（可重建派生缓存） ─────────────────────
  // exportable:false —— 从章节正文/已验证章节记忆/大纲 roll-up 得出，可按需重建；
  // 用于章→卷→全书的远距离叙事骨架，不替代事实账本，也不作为 Canon。
  { table: db.narrativeSummaryNodes, name: 'narrativeSummaryNodes', owner: 'project', worldScoped: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: false,
    note: 'NS-5 章→卷→全书层级摘要树·可重建派生缓存；四态 pending/rebuilding/verified/stale' },

  // ───────────────────── 多世界 ─────────────────────
  { table: db.worldGroups, name: 'worldGroups', owner: 'project', exportable: true,
    resourceIdentity: { ...RESOURCE_IDENTITY('world-group', 'world', '世界'), narrativeEntityType: 'world-group' },
    worldSemantic: { version: 1, area: 'multi-world', resourceKind: 'world-group', canonPolicy: 'authoritative-table', ...NARRATIVE_PROJECTOR_V1('entity', ['name', 'description'], 'name', ['narrativeAliasesV1', 'narrativeChronologyV1']) },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportIdField: true, exportOrderBy: 'order',
    note: '导出用 _exportId(导出序)重映射;按 order 排序保证序稳定' },

  { table: db.worldGroupLinks, name: 'worldGroupLinks', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('world-group-link', 'world-link', '世界通道'),
    worldSemantic: { version: 1, area: 'multi-world', resourceKind: 'world-link', canonPolicy: 'authoritative-table' },
    domainOwner: WORLD_DOMAIN_OWNER,
    exportRemap: [
      { field: 'fromGroupId', remapVia: 'worldGroups', exportAs: '_fromGroupExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'toGroupId', remapVia: 'worldGroups', exportAs: '_toGroupExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: { bidirectional: false },
    note: '方向/双向性由 from/to + bidirectional 表达；进入/离开/力量/带出规则来自两端世界并由 Gateway 聚合。' },

  // ───────────────────── 参考书 / 作品分析 ─────────────────────
  { table: db.references, name: 'references', owner: 'project', exportable: true,
    resourceIdentity: RESOURCE_IDENTITY('reference', 'reference', '项目参考'),
    domainOwner: WORK_DOMAIN_OWNER,
    exportIdField: true,
    refs: [
      { kind: 'simple', field: 'id', target: 'referenceAnalysisRuns[referenceId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'referenceChunkAnalysis[referenceId]', onDelete: 'cascade' },
    ] },

  { table: db.referenceAnalysisRuns, name: 'referenceAnalysisRuns', owner: 'project',
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: true, exportIdField: true,
    refs: [
      { kind: 'simple', field: 'id', target: 'referenceChunkAnalysis[analysisRunId]', onDelete: 'cascade' },
      { kind: 'simple', field: 'id', target: 'referenceAnalysisSources[analysisRunId]', onDelete: 'cascade' },
    ],
    exportRemap: [
      { field: 'referenceId', remapVia: 'references', exportAs: '_referenceExportId', onUnmapped: 'require', requiredOnImport: true },
    ],
    defaults: {
      sourceKind: 'unknown',
      usageScope: 'analysis-only',
      rightsNote: '',
      rightsConfirmed: false,
      expectedChunks: 0,
      completedChunks: 0,
      progress: 0,
    },
    note: 'IDEA-1 版本化分析；仅 active run 可进入 AI 上下文，来源声明绑定文件哈希' },

  { table: db.referenceChunkAnalysis, name: 'referenceChunkAnalysis', owner: 'direct-child',
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: true,
    projectResolver: async (projectId) =>
      (await db.references.where('projectId').equals(projectId).primaryKeys()) as number[],
    refs: [{ kind: 'indirect', via: { table: 'references', field: 'referenceId', resolveProject: 'projectId' }, onDelete: 'cascade' }],
    exportRemap: [
      { field: 'referenceId', remapVia: 'references', exportAs: '_referenceExportId', onUnmapped: 'require', requiredOnImport: true },
      { field: 'analysisRunId', remapVia: 'referenceAnalysisRuns', exportAs: '_analysisRunExportId', requiredOnImport: true },
    ] },

  { table: db.referenceAnalysisSources, name: 'referenceAnalysisSources', owner: 'indirect',
    domainOwner: WORK_DOMAIN_OWNER,
    exportable: false,
    projectResolver: async (projectId) =>
      (await db.referenceAnalysisRuns.where('projectId').equals(projectId).primaryKeys()) as number[],
    refs: [{
      kind: 'indirect',
      via: { table: 'referenceAnalysisRuns', field: 'analysisRunId', resolveProject: 'projectId' },
      onDelete: 'cascade',
    }],
    note: 'IDEA-1 本地断点续跑原文；旧字符串、utf16le-blob-chunks 或 json-utf8-blob-chunks 私有逐块来源共用原 run 主键及级联生命周期，不迁移旧来源；不进 JSON 备份，报告与来源哈希仍可便携往返' },

  // ───────────────────── 临时态 / blob ─────────────────────
  { table: db.importSessions, name: 'importSessions', owner: 'transient', exportable: false,
    domainOwner: WORKSPACE_DOMAIN_OWNER, note: '本机分块、候选链接和无文字层的原件存档不随项目备份迁移' },

  { table: db.importJobs, name: 'importJobs', owner: 'transient', exportable: false,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    note: '直接 projectId' },

  { table: db.importLogs, name: 'importLogs', owner: 'indirect', exportable: false,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    projectResolver: async (projectId) =>
      (await db.importSessions.where('projectId').equals(projectId).primaryKeys()) as number[],
    refs: [{ kind: 'indirect', via: { table: 'importSessions', field: 'sessionId', resolveProject: 'projectId' }, onDelete: 'cascade' }] },

  { table: db.importFiles, name: 'importFiles', owner: 'blob', exportable: false,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    note: '主键=sessionId;导入原文 blob 复用 importSessions.id' },

  // ───────────────────── 全局 / 本地态 ─────────────────────
  { table: db.snapshots, name: 'snapshots', owner: 'project', exportable: false,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    note: '本地版本历史和已保存编辑的本机凭据；不导出，避免循环嵌套' },

  { table: db.promptTemplates, name: 'promptTemplates', owner: 'global', exportable: false,
    note: '全局 scope=system|user' },

  { table: db.promptWorkflows, name: 'promptWorkflows', owner: 'global', exportable: false },

  { table: db.aiUsageLog, name: 'aiUsageLog', owner: 'project', exportable: false,
    domainOwner: WORKSPACE_DOMAIN_OWNER,
    note: '消耗统计;projectId 可空;体积大不导出' },

  {
    table: db.productProductions,
    name: "productProductions",
    owner: "project",
    exportable: true,
    exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    refs: [
      {
        kind: "simple",
        field: "id",
        target: "productProductionBriefs[productionId]",
        onDelete: "cascade",
      },
      {
        kind: "simple",
        field: "id",
        target: "productProductionCommands[productionId]",
        onDelete: "cascade",
      },
      {
        kind: "simple",
        field: "id",
        target: "productBuilds[productionId]",
        onDelete: "cascade",
      },
    ],
    exportRemap: [
      {
        field: "worldId",
        remapVia: "worlds",
        exportAs: "_worldExportId",
        onUnmapped: "require",
      },
      {
        field: "workId",
        remapVia: "works",
        exportAs: "_workExportId",
        onUnmapped: "require",
      },
      {
        field: "currentProductReleaseId",
        remapVia: "productReleases",
        exportAs: "_currentProductReleaseExportId",
      },
      {
        field: "creatorSourceWorldReleaseId",
        remapVia: "worldReleases",
        exportAs: "_creatorSourceWorldReleaseExportId",
        onUnmapped: "require",
      },
      {
        field: "creatorSourceWorkId",
        remapVia: "works",
        exportAs: "_creatorSourceWorkExportId",
        onUnmapped: "require",
      },
      {
        field: "creatorSourceOutlineRootId",
        remapVia: "outlineNodes",
        exportAs: "_creatorSourceOutlineRootExportId",
        onUnmapped: "require",
      },
      {
        field: "creatorSourceStartChapterId",
        remapVia: "chapters",
        exportAs: "_creatorSourceStartChapterExportId",
        onUnmapped: "require",
      },
      {
        field: "creatorSourceEndChapterId",
        remapVia: "chapters",
        exportAs: "_creatorSourceEndChapterExportId",
        onUnmapped: "require",
      },
    ],
    exportRefRemap: [{
      field: "creatorSourceChapterIdsJson",
      remapVia: "chapters",
      kind: "id-array",
      exportAs: "_creatorSourceChapterExportIds",
      storage: "json-string",
      onUnmapped: "require",
    }],
    memoryClassification: {
      version: 1,
      classification: "editable",
      mirrorPolicy: "editable-document",
      reason: "用户拥有并控制的生产目标与当前指针；只通过命令 CAS 修改。",
    },
    defaults: {
      status: "consulting",
      stateRevision: 0,
      controlEpoch: 0,
      currentBriefRevision: null,
      currentBuildNumber: null,
      currentProductReleaseId: null,
      creatorSourceKind: null,
      creatorSourceWorldReleaseId: null,
      creatorSourceWorkId: null,
      creatorSourceSelectionMode: null,
      creatorSourceOutlineRootId: null,
      creatorSourceStartChapterId: null,
      creatorSourceEndChapterId: null,
      creatorSourceChapterIdsJson: "[]",
      creatorSourceVersionHash: "",
      creatorSourceBoundaryHash: "",
      creatorSourceBindingJson: "{}",
      creatorSourceBindingHash: "",
      lastErrorJson: "{}",
    },
    note: "PRODUCTPROD-1 多轮演化生产根；用户命令是唯一状态转换入口",
  },

  {
    table: db.productProductionBriefs,
    name: "productProductionBriefs",
    owner: "project",
    exportable: true,
    exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      {
        field: "worldId",
        remapVia: "worlds",
        exportAs: "_worldExportId",
        onUnmapped: "require",
      },
      {
        field: "workId",
        remapVia: "works",
        exportAs: "_workExportId",
        onUnmapped: "require",
      },
      {
        field: "productionId",
        remapVia: "productProductions",
        exportAs: "_productionExportId",
        onUnmapped: "require",
      },
      {
        field: "sourceWorldReleaseId",
        remapVia: "worldReleases",
        exportAs: "_sourceWorldReleaseExportId",
        onUnmapped: "require",
      },
      {
        field: "sourceWorkId",
        remapVia: "works",
        exportAs: "_sourceWorkExportId",
        onUnmapped: "require",
      },
      {
        field: "sourceOutlineRootId",
        remapVia: "outlineNodes",
        exportAs: "_sourceOutlineRootExportId",
        onUnmapped: "require",
      },
      {
        field: "sourceStartChapterId",
        remapVia: "chapters",
        exportAs: "_sourceStartChapterExportId",
        onUnmapped: "require",
      },
      {
        field: "sourceEndChapterId",
        remapVia: "chapters",
        exportAs: "_sourceEndChapterExportId",
        onUnmapped: "require",
      },
      {
        field: "candidateRunId",
        remapVia: "agentRuns",
        exportAs: "_candidateRunExportId",
        onUnmapped: "require",
      },
    ],
    exportRefRemap: [
      {
        field: "sourceChapterIdsJson",
        remapVia: "chapters",
        kind: "id-array",
        exportAs: "_sourceChapterExportIds",
        storage: "json-string",
        onUnmapped: "require",
      },
      {
        // The generic ProductSourcePlan keeps its remappable host locator in
        // this nested path while excluding it from planHash. Creator source
        // plans use a different portable schema with no WorldReference, so the
        // path is optional but must map exactly whenever present.
        field: "sourcePlanJson",
        remapVia: "worldReleases",
        kind: "json-id-paths",
        paths: ["worldReference.localReleaseRecordId"],
        exportAs: "_sourcePlanPortableJson",
        onUnmapped: "require-if-present",
      },
    ],
    memoryClassification: {
      version: 1,
      classification: "editable",
      mirrorPolicy: "editable-document",
      reason:
        "用户会谈形成的不可变 Brief revision；授权是显式且可审计的用户动作。",
    },
    defaults: {
      parentRevision: null,
      status: "draft",
      briefKind: "product-production-v3",
      sourceKind: "world-release",
      sourceWorkId: null,
      sourceOutlineRootId: null,
      sourceStartChapterId: null,
      sourceEndChapterId: null,
      sourceChapterIdsJson: "[]",
      sourceSelectionMode: null,
      sourceVersionHash: "",
      sourceBoundaryHash: "",
      sourceBindingJson: "{}",
      sourceBindingHash: "",
      candidateRunId: null,
      unresolvedJson: "[]",
      estimateJson: "{}",
      authorizedAt: null,
    },
    note: "PRODUCTPROD-1 不可变 Brief 修订与一次性授权边界",
  },

  {
    table: db.productProductionCommands,
    name: "productProductionCommands",
    owner: "project",
    exportable: true,
    exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      {
        field: "worldId",
        remapVia: "worlds",
        exportAs: "_worldExportId",
        onUnmapped: "require",
      },
      {
        field: "workId",
        remapVia: "works",
        exportAs: "_workExportId",
        onUnmapped: "require",
      },
      {
        field: "productionId",
        remapVia: "productProductions",
        exportAs: "_productionExportId",
        onUnmapped: "require",
      },
    ],
    exportRefRemap: [
      {
        // Successful authorization/evolution command receipts identify the
        // Build they created. The Build is inserted later, so import restores
        // this polymorphic locator in the deferred JSON pass.
        field: "resultJson",
        remapVia: "productBuilds",
        kind: "json-id-paths",
        paths: ["buildId"],
        exportAs: "_resultPortableJson",
        onUnmapped: "require-if-present",
      },
    ],
    defaults: {
      expectedStateRevision: null,
      status: "claimed",
      resultJson: "{}",
      errorCode: null,
      completedAt: null,
    },
    note: "PRODUCTPROD-1 幂等命令 claim/CAS receipt；不保存密钥或外部原始响应",
  },

  {
    table: db.productBuilds,
    name: "productBuilds",
    portableData: { kind: "product-build-root-budget", evidenceField: "rootBudgetEvidenceJson" },
    owner: "project",
    exportable: true,
    exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    refs: [
      {
        kind: "simple",
        field: "id",
        target: "productBuildArtifacts[buildId]",
        onDelete: "cascade",
      },
      {
        kind: "simple",
        field: "id",
        target: "productQualityGateReceipts[buildId]",
        onDelete: "cascade",
      },
      {
        kind: "simple",
        field: "id",
        target: "agentRuns[productBuildId]",
        onDelete: "cascade",
      },
      {
        kind: "simple",
        field: "id",
        target: "productRuntimeSessions[productBuildId]",
        onDelete: "cascade",
      },
    ],
    exportRemap: [
      {
        field: "worldId",
        remapVia: "worlds",
        exportAs: "_worldExportId",
        onUnmapped: "require",
      },
      {
        field: "workId",
        remapVia: "works",
        exportAs: "_workExportId",
        onUnmapped: "require",
      },
      {
        field: "productionId",
        remapVia: "productProductions",
        exportAs: "_productionExportId",
        onUnmapped: "require",
      },
      {
        field: "sourceProductReleaseId",
        remapVia: "productReleases",
        exportAs: "_sourceProductReleaseExportId",
      },
      {
        field: "releasedProductReleaseId",
        remapVia: "productReleases",
        exportAs: "_releasedProductReleaseExportId",
      },
    ],
    exportRefRemap: [
      {
        // The scheduler ledger is a durable proof graph, not opaque JSON: all
        // root/task/attempt Run IDs must follow the AgentRun table across a
        // project round-trip. `*` traverses keyed task maps and the append-only
        // v2 attempt array; import resolves this forward reference after
        // AgentRuns have been inserted. Legacy charge/reservation paths remain
        // for older exported projects.
        field: "budgetLedgerJson",
        remapVia: "agentRuns",
        kind: "json-id-paths",
        paths: [
          "rootRunId",
          "tasks.*.runId",
          "attempts.*.runId",
          "charges.*.runId",
          "reservations.*.runId",
        ],
        keyedMaps: [
          { path: "charges", keyFields: ["runId", "attempt"], separator: ":" },
          { path: "reservations", keyFields: ["runId", "attempt"], separator: ":" },
        ],
        exportAs: "_budgetLedgerPortableJson",
        onUnmapped: "require-if-present",
      },
      {
        // Failure recovery and paused request accounting point to the same
        // durable Runs as the budget ledger. Keep their IDs portable too.
        field: "failureJson",
        remapVia: "agentRuns",
        kind: "json-id-paths",
        paths: [
          ...["", "previousFailure.", "repairCause.", "previousFailure.repairCause.",
            "taskFailures.*.", "previousFailure.taskFailures.*."].flatMap(prefix => [
            `${prefix}failureProvenance.runId`, `${prefix}failureProvenance.rootRunId`,
          ]),
          "pausedProviderReservations.*.runId",
          "automaticallySettledReservations.*.runId",
          "unknownResultAccounting.runId",
          "resolution.unknownResultAccounting.runId",
          "resolution.unknownResultReservation.runId",
        ],
        exportAs: "_failurePortableJson",
        onUnmapped: "require-if-present",
      },
    ],
    defaults: {
      parentBuildNumber: null,
      sourceProductReleaseId: null,
      status: "draft",
      resumeState: null,
      stateRevision: 0,
      controlEpoch: 0,
      planRevision: 0,
      planJson: "{}",
      planHash: "",
      budgetLedgerJson: "{}",
      manifestJson: "{}",
      manifestHash: "",
      packageHash: "",
      previewManifestJson: "{}",
      previewHash: "",
      qualityReportJson: "{}",
      qualityReportHash: "",
      compatibilityJson: "{}",
      rootTerminalReceiptHash: null,
      adoptionIntentHash: null,
      releasedProductReleaseId: null,
      failureJson: "{}",
      startedAt: null,
      completedAt: null,
    },
    note: "PRODUCTPROD-1 单轮可恢复 Build、计划、预算、集成、QA 与发布证据",
  },

  {
    table: db.productQualityGateReceipts,
    name: "productQualityGateReceipts",
    owner: "project",
    exportable: true,
    exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      {
        field: "worldId",
        remapVia: "worlds",
        exportAs: "_worldExportId",
        onUnmapped: "require",
      },
      {
        field: "workId",
        remapVia: "works",
        exportAs: "_workExportId",
        onUnmapped: "require",
      },
      {
        field: "buildId",
        remapVia: "productBuilds",
        exportAs: "_buildExportId",
        onUnmapped: "require",
      },
    ],
    memoryClassification: {
      version: 1,
      classification: "evidence",
      mirrorPolicy: "recovery-evidence",
      reason:
        "Build 质量门的测量环境、阈值、输入 hash 与结果回执；阈值升级追加新证据，不改写旧 Build。",
    },
    note: "PRODUCTPROD-1I 浏览器性能及后续 verifier 的不可变 Build 质量回执",
  },

  {
    table: db.productBuildArtifacts,
    name: "productBuildArtifacts",
    owner: "project",
    exportable: true,
    exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      {
        field: "worldId",
        remapVia: "worlds",
        exportAs: "_worldExportId",
        onUnmapped: "require",
      },
      {
        field: "workId",
        remapVia: "works",
        exportAs: "_workExportId",
        onUnmapped: "require",
      },
      {
        field: "buildId",
        remapVia: "productBuilds",
        exportAs: "_buildExportId",
        onUnmapped: "require",
      },
      {
        field: "producerRunId",
        remapVia: "agentRuns",
        exportAs: "_producerRunExportId",
      },
      {
        field: "blobObjectId",
        remapVia: "mediaBlobObjects",
        exportAs: "_blobObjectExportId",
      },
    ],
    defaults: {
      requirementKey: null,
      status: "pending",
      producerRunId: null,
      producerReceiptHash: null,
      payloadJson: "{}",
      metadataJson: "{}",
      qualityJson: "{}",
      rightsJson: "{}",
      blobObjectId: null,
      mimeType: null,
      byteSize: 0,
      parentArtifactHash: null,
      carriedFrom: null,
    },
    note: "PRODUCTPROD-1 结构化与二进制候选、验收、继承和来源证据",
  },
  {
    table: db.ttrpgRulePacks,
    name: "ttrpgRulePacks",
    owner: "project",
    exportable: true,
    exportIdField: true,
    domainOwner: WORK_DOMAIN_OWNER,
    exportRemap: [
      {
        field: "worldId",
        remapVia: "worlds",
        exportAs: "_worldExportId",
        onUnmapped: "require",
      },
      {
        field: "workId",
        remapVia: "works",
        exportAs: "_workExportId",
        onUnmapped: "require",
      },
    ],
    memoryClassification: {
      version: 1,
      classification: "editable",
      mirrorPolicy: "recovery-evidence",
      reason:
        "作者可编辑的无脚本 RulePack DSL；完整正文由项目备份恢复，正式 Release 冻结不可变快照。",
    },
    defaults: { status: "draft", rulePackJson: "{}", contentHash: "" },
    note: "TTRPG-2A Work-owned 声明式规则包、许可、版本、夹具和验证 hash；禁止任意脚本",
  },

  {
    table: db.ttrpgNarrativeMemories,
    name: 'ttrpgNarrativeMemories',
    owner: 'project',
    domainOwner: { allowed: ['instance'], defaultOwner: 'instance',
      locator: { kind: 'parent', owner: 'instance', table: 'productRuntimeSessions', field: 'sessionId' } },
    worldScoped: true,
    exportable: true,
    exportIdField: true,
    introducedBackupVersion: 16,
    optionalInBackupVersions: [16],
    exportRemap: [
      { field: 'worldGroupId', remapVia: 'worldGroups', exportAs: '_worldGroupExportId' },
      { field: 'worldId', remapVia: 'worlds', exportAs: '_worldExportId', onUnmapped: 'require' },
      { field: 'workId', remapVia: 'works', exportAs: '_workExportId', onUnmapped: 'require' },
      { field: 'sessionId', remapVia: 'productRuntimeSessions', exportAs: '_productRuntimeSessionExportId', onUnmapped: 'require' },
      { field: 'sourceSessionId', remapVia: 'productRuntimeSessions', exportAs: '_sourceSessionExportId', onUnmapped: 'require' },
    ],
    defaults: { sourceSessionId: null, stale: false },
    note: 'TTRPG P8 唯一实例叙事记忆表；原事件区间与来源 hash 不改写。当前仅治理基础，尚无正式记忆读写入口；后续须先验证真实事件与候选采纳，不能把导入结构通过视为规则事实。',
  },

  {
    table: db.ttrpgSessionParticipants,
    name: "ttrpgSessionParticipants",
    owner: "project",
    domainOwner: {
      allowed: ["instance"],
      defaultOwner: "instance",
      locator: {
        kind: "parent",
        owner: "instance",
        table: "productRuntimeSessions",
        field: "sessionId",
      },
    },
    worldScoped: true,
    exportable: true,
    exportRemap: [
      {
        field: "worldGroupId",
        remapVia: "worldGroups",
        exportAs: "_worldGroupExportId",
      },
      {
        field: "worldId",
        remapVia: "worlds",
        exportAs: "_worldExportId",
        onUnmapped: "require",
      },
      {
        field: "workId",
        remapVia: "works",
        exportAs: "_workExportId",
        onUnmapped: "require",
      },
      {
        field: "sessionId",
        remapVia: "productRuntimeSessions",
        exportAs: "_productRuntimeSessionExportId",
        onUnmapped: "require",
      },
    ],
    defaults: {
      assignmentState: "vacant",
      humanAssignmentPolicy: null,
      activation: "manual",
      substitutionPolicy: "never",
      aiProfile: null,
      sessionZeroAcceptedAtSequence: null,
      revision: 1,
      lastCommandId: "imported-v2",
      lastCommandFingerprint: "imported-v2",
    },
    note: "TTRPG-3A 会话席位、controller、viewer、actor 与最小同意策略；不保存账号凭据或联系人 PII",
  },

  {
    table: db.ttrpgRuntimeAssetRequests,
    name: "ttrpgRuntimeAssetRequests",
    owner: "project",
    domainOwner: {
      allowed: ["instance"],
      defaultOwner: "instance",
      locator: {
        kind: "parent",
        owner: "instance",
        table: "productRuntimeSessions",
        field: "sessionId",
      },
    },
    worldScoped: true,
    exportable: true,
    validateImportRow: assertPortableRuntimeMediaAccounting,
    exportRemap: [
      {
        field: "worldGroupId",
        remapVia: "worldGroups",
        exportAs: "_worldGroupExportId",
      },
      {
        field: "worldId",
        remapVia: "worlds",
        exportAs: "_worldExportId",
        onUnmapped: "require",
      },
      {
        field: "workId",
        remapVia: "works",
        exportAs: "_workExportId",
        onUnmapped: "require",
      },
      {
        field: "sessionId",
        remapVia: "productRuntimeSessions",
        exportAs: "_productRuntimeSessionExportId",
        onUnmapped: "require",
      },
      {
        field: "mediaAssetId",
        remapVia: "productMediaAssets",
        exportAs: "_mediaAssetExportId",
      },
    ],
    defaults: {
      status: "cancelled",
      attemptCount: 0,
      maximumAttempts: 1,
      maximumSessionCostUsd: 0,
      estimatedCostUsd: null,
      costReservationUsd: 0,
      actualCostUsd: null,
      attemptAccountingJson: null,
      estimatedStorageBytes: null,
      mediaAssetId: null,
      mediaAssetVersion: null,
      mediaContentHash: null,
      processorLeaseId: null,
      processorLeaseExpiresAt: null,
      lastErrorCode: "imported-without-active-provider",
      lastErrorDetail: null,
      terminalEventSequence: null,
      revision: 1,
    },
    note: "TTRPG-3B 可恢复媒资队列与预算/事件证据；不保存 provider 凭据或二进制，实际字节复用统一媒资表",
  },
]

function classifyWorkspaceMemory(spec: ProjectTableRegistration): WorkspaceMemoryClassificationV1 {
  if (spec.memoryClassification) return spec.memoryClassification
  if (spec.workspaceProjection) {
    return {
      version: 1,
      classification: 'editable',
      mirrorPolicy: 'editable-document',
      reason: '已登记严格 codec、稳定 identity、CAS 采纳与依赖影响发射器。',
    }
  }
  if (spec.owner === 'global') {
    return {
      version: 1,
      classification: 'not-applicable',
      mirrorPolicy: 'excluded-global',
      reason: '全局本地配置不属于任何项目工作区。',
    }
  }
  if (spec.exportable) {
    return {
      version: 1,
      classification: 'evidence',
      mirrorPolicy: 'recovery-evidence',
      reason: '确定内容进入注册表派生 recovery capsule；磁盘副本只读并可完整恢复。',
    }
  }
  return {
    version: 1,
    classification: 'derived-none',
    mirrorPolicy: 'rebuild-or-local-only',
    reason: '缓存、统计、临时事务或本地句柄不构成可移植项目记忆；由正式来源重建或留在本机。',
  }
}

/**
 * MEMORY-10 keeps classification in PROJECT_TABLES without a parallel table
 * name list. New registrations cannot reach consumers without receiving one
 * of the four explicit policies here.
 */
export const PROJECT_TABLES: TableSpec[] = PROJECT_TABLE_REGISTRATIONS.map(spec => ({
  ...spec,
  memoryClassification: classifyWorkspaceMemory(spec),
  // Annotation fields are declared once above. Every field receives the same
  // typed portable/deletion policy; no consumer keeps a second table list.
  ...(spec.worldSemantic?.projector ? {
    refs: [...(spec.refs ?? []), ...spec.worldSemantic.projector.annotationFields.map(field => ({
      kind: 'narrative-source-refs-v1' as const, field,
      targetTables: Object.values(NARRATIVE_SOURCE_FKS_V1).map(target => target.table),
      onDelete: 'tombstone' as const,
    }))],
    exportRefRemap: [...(spec.exportRefRemap ?? []), ...spec.worldSemantic.projector.annotationFields.map(field => ({
      kind: 'narrative-source-refs-v1' as const, field, exportAs: `_${field}Portable`,
    }))],
  } : {}),
}))

/** 按表名快速查找 */
export const REGISTRY_BY_NAME: ReadonlyMap<string, TableSpec> = new Map(
  PROJECT_TABLES.map(s => [s.name, s] as const),
)
