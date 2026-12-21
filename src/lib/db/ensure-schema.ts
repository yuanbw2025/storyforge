import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {
  db,
  STORYFORGE_SCHEMA_VERSION,
  STORYFORGE_NATIVE_VERSION,
  UnsupportedNativeVersionError,
  STORYFORGE_STORES,
} from './schema'

export const REQUIRED_TABLES = [
  'workNoteOperationReceipts',
  'usageClearReceipts',
  'codexRunOperationReceipts',
  'extensionScopeActionReceipts',
  'worldWorkSelectionReceipts',
  'workspaceDeletionReceipts',
  'workCoverDrafts',
  'workCoverAssets',
  'workCoverAdoptions',
  'workCoverResponseBuffers',
  'ttrpgNarrativeMemories',
  'worldNarrativeIndexCaches',
  'extensionPackages',
  'extensionProfiles',
  'extensionRecords',
  'extensionContracts',
  'extensionOperations',
  'adaptationCausalEdges',
  'adaptationDecisions',
  'adaptationProjects',
  'adaptationSourceFacts',
  'adaptationSourceUnits',
  'agentConversations',
  'agentEvents',
  'agentRunArtifacts',
  'agentRunCheckpoints',
  'agentRunEvents',
  'agentRuns',
  'aiUsageLog',
  'chapters',
  'characterDrivenPlans',
  'characterRelations',
  'characters',
  'codexCategories',
  'codexEntries',
  'comicMediaAssets',
  'comicPagePlans',
  'comicPages',
  'comicPanels',
  'comicReviewIssues',
  'comicScriptBeats',
  'comicVisualSubjects',
  'creativeRules',
  'creationReleaseAssets',
  'cultivationProgress',
  'cultivationSystems',
  'detailedOutlines',
  'emotionBeatCards',
  'foreshadows',
  'geographies',
  'historicalKeywords',
  'historicalTimelineEvents',
  'histories',
  'importFiles',
  'importJobs',
  'importLogs',
  'importSessions',
  'inspirationWorkspaces',
  'importantLocations',
  'itemLedger',
  'knowledgeLedger',
  'mediaBlobObjects',
  'motionDramaAssetBindings',
  'motionDramaAssetSubjects',
  'motionDramaAssetVersions',
  'motionDramaEpisodes',
  'chatAuthoringDrafts',
  'avgAuthoringDrafts',
  'ttrpgAuthoringDrafts',
  'aiTownAuthoringDrafts',
  'avgDraftMedia',
  'motionDramaProductions',
  'motionDramaPromptOverrides',
  'motionDramaPromptPacks',
  'motionDramaReviewIssues',
  'motionDramaScriptScenes',
  'motionDramaSeriesBibles',
  'motionDramaShotReferences',
  'motionDramaShots',
  'narrativeBeats',
  'narrativeChoices',
  'narrativeModules',
  'narrativeNodes',
  'narrativeSummaryNodes',
  'nodeFlows',
  'nodeRuns',
  'notes',
  'outlineNodes',
  'ownershipScopeChanges',
  'powerSystems',
  'productBuildArtifacts',
  'productBuilds',
  'productMediaAssets',
  'productMediaBlobs',
  'productProductionBriefs',
  'productProductionCommands',
  'productProductions',
  'productQualityGateReceipts',
  'productReleases',
  'productRuntimeCheckpoints',
  'productRuntimeEvents',
  'productRuntimeSessions',
  'projects',
  'promptTemplates',
  'promptWorkflows',
  'referenceAnalysisRuns',
  'referenceAnalysisSources',
  'referenceChunkAnalysis',
  'references',
  'retrievalChunks',
  'screenplayScenes',
  'screenplayBeats',
  'screenplayReviewIssues',
  'screenplaySceneCards',
  'shortNovelProductions',
  'snapshots',
  'stateCards',
  'storyArcs',
  'storyCores',
  'storylineCrossings',
  'storylineProgress',
  'storyTimelineEvents',
  'temporalFacts',
  'ttrpgRulePacks',
  'ttrpgRuntimeAssetRequests',
  'ttrpgSessionParticipants',
  'userStyleProfiles',
  'workCharacterBindings',
  'works',
  'workspaceDocuments',
  'worldDerivations',
  'worldGroupLinks',
  'worldGroups',
  'worldNodes',
  'worldReleases',
  'worldRevisions',
  'worldSourceReceipts',
  'worldRulesProfiles',
  'worlds',
  'worldviews',
  'creationReleases',
] as const

export interface CurrentSchemaState {
  version: number
  tables: string[]
}

export function assertCurrentSchemaDefinition(): void {
  const declared = Object.keys(STORYFORGE_STORES).sort()
  const required = [...REQUIRED_TABLES].sort()
  if (declared.length !== required.length
    || declared.some((name, index) => name !== required[index])) {
    throw new SfProjectCopyError("/source_717970412e0071dc382a3487", '[schema] REQUIRED_TABLES 与唯一当前 schema 不一致')
  }
}

export class SchemaVersionMismatchError extends SfProjectCopyError {}

function schemaVersionMismatch() {
  return new SchemaVersionMismatchError('/source_7fdd7d9333c7be805de5b6ab', `[schema] 只支持当前 schema v${STORYFORGE_SCHEMA_VERSION}`, {p0: STORYFORGE_SCHEMA_VERSION})
}

/** Opens the current schema. Dexie preserves v1-v5 release steps, then adds
 * the v6 motion-drama preproduction stores. */
export async function openCurrentSchema(): Promise<CurrentSchemaState> {
  assertCurrentSchemaDefinition()
  try {
    await db.open()
  } catch (error) {
    if (!(error instanceof UnsupportedNativeVersionError)) throw error
    db.close()
    throw schemaVersionMismatch()
  }
  // The declared Dexie verno alone can hide a newer native database version.
  if (db.verno !== STORYFORGE_SCHEMA_VERSION
    || db.backendDB().version !== STORYFORGE_NATIVE_VERSION) {
    db.close()
    throw schemaVersionMismatch()
  }
  const tables = db.tables.map(table => table.name).sort()
  const expected = [...REQUIRED_TABLES].sort()
  if (tables.length !== expected.length
    || tables.some((name, index) => name !== expected[index])) {
    db.close()
    throw new SfProjectCopyError("/source_c048bdcc0c21ecd80b8254b1", '[schema] 当前数据库表集合与代码定义不一致')
  }
  return { version: db.verno, tables }
}

assertCurrentSchemaDefinition()
