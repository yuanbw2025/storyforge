import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText, readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { type WorldSourcePurposeProofV1 } from '../world-engine/source-purpose-contract'
import { freezeWorldSourcePurposeV1, revalidateWorldSourcePurposeV1 } from '../world-engine/source-purpose-actions'
import { listLocalWorldReferenceChoicesV1 } from '../world-engine/reference-cache'
import {
  listAdaptationSourceOptions,
  previewAdaptationSourceSelection,
} from '../adaptation/source-manifest'
import { openWorldSemanticResourceCatalogV1 } from '../context-gateway/world-release-client'
import {
  previewWorldRequirementsV1,
} from '../product/source-contracts'
import {
  TEXT_OPEN_WORLD_REQUIREMENT_ADAPTER_V1,
  type UpperProductWorldRequirementGoalV1,
} from '../product/world-requirement-adapters'
import type {
  AdaptationSourceSelectionV1,
  TextOpenWorldCreatorNovelSourceCatalogV1,
  TextOpenWorldCreatorNovelSourcePreviewV1,
  TextOpenWorldCreatorSourceGapV1,
  TextOpenWorldCreatorSourcePreviewV1,
  TextOpenWorldCreatorSourceReadinessV1,
  TextOpenWorldCreatorSourceSelectionV1,
  TextOpenWorldCreatorWorldResourceCountsV1,
  TextOpenWorldCreatorWorldSourceCandidateV1,
  TextOpenWorldNovelSourceSnapshotPreviewV1,
  WorkspaceScope,
  WorldReferenceCatalogEntryV1,
  WorldRequirementResolutionV1,
} from '../types'
import {
  listWorldReferenceCatalogV1,
} from '../world-engine/world-reference'
import { prepareTextOpenWorldNovelSourceSnapshotV1 } from './source-pin'

const HASH = /^[a-f0-9]{64}$/

export class TextOpenWorldCreatorSourceErrorV1 extends SfNativeDiagnosticError {
  constructor(readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[text-open-world-creator-source:${code}] `)
    this.name = 'TextOpenWorldCreatorSourceErrorV1'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new TextOpenWorldCreatorSourceErrorV1(code, message)
}

function readinessFromGaps(
  gaps: readonly TextOpenWorldCreatorSourceGapV1[],
): TextOpenWorldCreatorSourceReadinessV1 {
  if (gaps.some(gap => gap.severity === 'blocking')) return 'blocked'
  return gaps.length ? 'ready-with-gaps' : 'ready'
}

function requirementGap(
  requirement: WorldRequirementResolutionV1,
  locale?: LangCode,
): TextOpenWorldCreatorSourceGapV1 | null {
  const label = worldRequirementLabel(requirement, locale)
  if (!['missing', 'insufficient', 'conflict'].includes(requirement.status)) return null
  const blocking = requirement.level === 'stable-required'
  return {
    code: `world-requirement-${requirement.status}`,
    severity: blocking ? 'blocking' : requirement.level === 'conditional' ? 'warning' : 'recommendation',
    title: blocking ? formatProjectCopyText(locale, "/source_add72ec7540852f4c343ef20", `缺少必需来源：${requirement.label}`, {p0: label}) : formatProjectCopyText(locale, "/source_fe32545cbbbdb967697665cd", `建议补充：${requirement.label}`, {p0: label}),
    detail: requirement.status === 'insufficient'
      ? formatProjectCopyText(locale, "/source_3d1b9fca5baff34a73badf97", `当前匹配 ${requirement.availableResourceCount} 项，至少需要 ${requirement.minimumResources} 项。`, {p0: requirement.availableResourceCount, p1: requirement.minimumResources})
      : requirement.status === 'conflict'
        ? formatProjectCopyText(locale, "/source_0350d5154f9bcdad642cc22f", '候选世界中的相关来源存在未解决冲突。')
        : formatProjectCopyText(locale, "/source_a45b1fd7c4f26538cda16953", '候选世界中没有匹配的语义资源。'),
    requirementKey: requirement.key,
  }
}

function worldRequirementGoal(
  resources: Awaited<ReturnType<typeof openWorldSemanticResourceCatalogV1>>['resources'],
): UpperProductWorldRequirementGoalV1 {
  const areas = [...new Set(resources.flatMap(resource => resource.worldSemantic?.area ?? []))].sort()
  const resourceKinds = [...new Set(resources.flatMap(resource => resource.worldSemantic?.resourceKind ?? []))].sort()
  const contextKinds = [...new Set(resources.map(resource => resource.kind))].sort()
  const participantCount = resources.filter(resource => resource.worldSemantic?.area === 'characters').length
  return {
    selectedAreas: areas,
    selectedResourceKinds: resourceKinds,
    selectedContextKinds: contextKinds,
    selectedResourceCount: resources.length,
    participantCount,
    includeSelectedRelations: participantCount > 1,
    inheritStoryContinuity: true,
    allowCrossWorld: false,
  }
}

function worldResourceCounts(
  resources: Awaited<ReturnType<typeof openWorldSemanticResourceCatalogV1>>['description']['resources'],
): TextOpenWorldCreatorWorldResourceCountsV1 {
  const areas = new Map<string, { resourceCount: number; rowCount: number }>()
  const kinds = new Map<string, { resourceCount: number; rowCount: number }>()
  for (const resource of resources) {
    const area = areas.get(resource.area) ?? { resourceCount: 0, rowCount: 0 }
    area.resourceCount += 1
    area.rowCount += resource.rowCount
    areas.set(resource.area, area)
    const kind = kinds.get(resource.resourceKind) ?? { resourceCount: 0, rowCount: 0 }
    kind.resourceCount += 1
    kind.rowCount += resource.rowCount
    kinds.set(resource.resourceKind, kind)
  }
  return {
    totalResources: resources.length,
    totalRows: resources.reduce((total, resource) => total + resource.rowCount, 0),
    byArea: [...areas.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([area, value]) => ({ area: area as TextOpenWorldCreatorWorldResourceCountsV1['byArea'][number]['area'], ...value })),
    byKind: [...kinds.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([resourceKind, value]) => ({ resourceKind, ...value })),
  }
}

function capabilityGaps(
  capabilities: TextOpenWorldCreatorWorldSourceCandidateV1['capabilities'],
  locale?: LangCode,
): TextOpenWorldCreatorSourceGapV1[] {
  return capabilities.flatMap(capability => {
    if (capability.status === 'available') return []
    return [{
      code: `world-capability-${capability.status}`,
      severity: capability.status === 'missing' ? 'recommendation' as const : 'warning' as const,
      title: capability.status === 'missing'
        ? formatProjectCopyText(locale, "/source_00b7f968bb6ebf900c9f75fa", `世界能力缺失：${capability.area}`, {p0: capability.area})
        : formatProjectCopyText(locale, "/source_898048f2561e41e2ce1b2914", `世界能力不完整：${capability.area}`, {p0: capability.area}),
      detail: capability.status === 'missing'
        ? formatProjectCopyText(locale, "/source_b594e51502473e0c856ce123", '该能力区没有可供文字开放世界生产读取的确认资源。')
        : formatProjectCopyText(locale, "/source_5fd5a6c8d606944c794da1a4", `该能力区仍有候选、冲突或省略内容；当前仅有 ${capability.confirmedRowCount} 条确认记录。`, {p0: capability.confirmedRowCount}),
      requirementKey: null,
    }]
  })
}

function sameWorldReference(
  left: WorldReferenceCatalogEntryV1['reference'],
  right: WorldReferenceCatalogEntryV1['reference'],
): boolean {
  return left.localReleaseRecordId === right.localReleaseRecordId
    && left.worldCode === right.worldCode
    && left.releaseUid === right.releaseUid
    && left.releaseVersion === right.releaseVersion
    && left.releaseHash === right.releaseHash
    && left.referenceHash === right.referenceHash
    && left.manifestIdentity.schemaHash === right.manifestIdentity.schemaHash
    && left.capabilityIdentity.catalogHash === right.capabilityIdentity.catalogHash
    && left.capabilityIdentity.profileHash === right.capabilityIdentity.profileHash
}

async function inspectWorldCatalogEntryV1(input: {
  scope: WorkspaceScope
  entry: WorldReferenceCatalogEntryV1
}): Promise<TextOpenWorldCreatorWorldSourceCandidateV1> {
  const catalog = await openWorldSemanticResourceCatalogV1({
    localReleaseRecordId: input.entry.reference.localReleaseRecordId,
    expectedProjectId: input.scope.projectId,
    expectedWorldId: input.scope.worldId,
  })
  const openedReference = catalog.description.worldReference
  if (!sameWorldReference(input.entry.reference, openedReference)
    || catalog.description.identity.releaseHash !== input.entry.reference.releaseHash
    || catalog.description.identity.releaseVersion !== input.entry.reference.releaseVersion) {
    fail('world-release-drift', new SfProjectCopyText("/source_fb07a18944f26f690014657b",'WorldRelease 目录与打开结果的 ID、Hash 或版本不一致'))
  }
  const requirementPreview = await previewWorldRequirementsV1({
    adapter: TEXT_OPEN_WORLD_REQUIREMENT_ADAPTER_V1,
    goal: worldRequirementGoal(catalog.resources),
    descriptors: catalog.resources,
  })
  const gaps = [
    ...requirementPreview.requirements.flatMap(requirement => {
      const gap = requirementGap(requirement)
      return gap ? [gap] : []
    }),
    ...capabilityGaps(catalog.description.capabilities),
  ]
  return {
    schema: 'storyforge.text-open-world-creator-world-source-candidate',
    version: 1,
    sourceKind: 'world-release',
    worldReference: structuredClone(input.entry.reference),
    label: input.entry.label,
    worldName: catalog.description.identity.worldName,
    workTitle: catalog.description.identity.workTitle,
    releasedAt: catalog.description.identity.releasedAt,
    capabilities: structuredClone(catalog.description.capabilities),
    resourceCounts: worldResourceCounts(catalog.description.resources),
    requirements: structuredClone(requirementPreview.requirements),
    readiness: readinessFromGaps(gaps),
    gaps,
  }
}

/** List verified world candidates without exposing WorldRelease rows or their
 * physical manifests. Every returned entry has also passed the neutral open
 * boundary so its owner, local id, portable hash, and capabilities agree. */
export async function listTextOpenWorldCreatorWorldSourcesV1(
  scope: WorkspaceScope,
): Promise<TextOpenWorldCreatorWorldSourceCandidateV1[]> {
  const entries = await listWorldReferenceCatalogV1(scope)
  const choices = await listLocalWorldReferenceChoicesV1({ purpose: 'text-open-world', scope })
  const byId = new Map(entries.map(entry => [entry.reference.localReleaseRecordId, entry]))
  return Promise.all(choices.flatMap(choice => {
    const entry = byId.get(choice.id)
    if (!entry) return []
    return [(async () => {
      const candidate = await inspectWorldCatalogEntryV1({ scope, entry })
      const sourcePurpose = choice.purposeAllowed
        ? await freezeWorldSourcePurposeV1({
            worldReleaseId: choice.id, expectedProjectId: scope.projectId, expectedWorldId: scope.worldId,
            purpose: 'text-open-world', sourceDeclarationHash: choice.sourceDeclarationHash,
          }).catch(() => undefined)
        : undefined
      return { ...candidate, sourceChoiceKey: choice.choiceKey, sourcePurpose, purposeAllowed: !!sourcePurpose,
        sourceAttribution: choice.attribution, sourceAuthorName: choice.authorName,
        sourceLicense: choice.license, sourceWarnings: choice.contentWarnings }
    })()]
  }))
}

export async function inspectTextOpenWorldCreatorWorldSourceV1(input: {
  scope: WorkspaceScope
  localReleaseRecordId: number
  expectedReleaseHash: string
  sourcePurpose?: WorldSourcePurposeProofV1
  verifySourcePurpose?: boolean
}): Promise<TextOpenWorldCreatorWorldSourceCandidateV1> {
  if (!Number.isSafeInteger(input.localReleaseRecordId) || input.localReleaseRecordId < 1) {
    fail('world-release-id', new SfProjectCopyText("/source_8c0789b982d1f9ab11a9dbfc",'localReleaseRecordId 必须是正整数'))
  }
  if (!HASH.test(input.expectedReleaseHash)) fail('world-release-hash', new SfProjectCopyText("/source_1cc8e16ba143c1a6573896c7",'expectedReleaseHash 必须是完整 SHA-256'))
  const entries = await listWorldReferenceCatalogV1(input.scope)
  const entry = entries.find(candidate => candidate.reference.localReleaseRecordId === input.localReleaseRecordId)
  if (!entry) fail('world-release-owner', new SfProjectCopyText("/source_8728b38cc9ea7d3ce4987f12",'WorldRelease 不属于给定 worldScope'))
  if (entry.reference.releaseHash !== input.expectedReleaseHash) {
    fail('world-release-stale', new SfProjectCopyText("/source_b732882ff43f65e1ece0c6c5",'WorldRelease Hash 已变化或候选身份不匹配'))
  }
  const candidate = await inspectWorldCatalogEntryV1({ scope: input.scope, entry })
  if (!input.sourcePurpose) return candidate
  if (input.verifySourcePurpose === false) return { ...candidate, sourcePurpose: input.sourcePurpose }
  const sourcePurpose = await revalidateWorldSourcePurposeV1({
    worldReleaseId: input.localReleaseRecordId, expectedProjectId: input.scope.projectId,
    expectedWorldId: input.scope.worldId, purpose: 'text-open-world', proof: input.sourcePurpose,
  })
  return { ...candidate, sourcePurpose }

}

/** List only confirmed character descriptors from this exact frozen source. */
export async function listTextOpenWorldCreatorProtagonistChoicesV1(
  selection: TextOpenWorldCreatorSourceSelectionV1,
): Promise<Array<{ resourceKey: string; label: string }>> {
  if (selection.sourceKind !== 'world-release') return []
  const catalog = await openWorldSemanticResourceCatalogV1({
    localReleaseRecordId: selection.localReleaseRecordId,
    expectedProjectId: selection.sourceScope.projectId,
    expectedWorldId: selection.sourceScope.worldId,
  })
  if (catalog.description.identity.releaseHash !== selection.expectedReleaseHash ||
    !sameWorldReference(catalog.description.worldReference, selection.preview.worldReference)) {
    fail('world-release-drift', new SfProjectCopyText("/source_3c9fcab974ec29f5dd4685df",'角色目录与已选封存来源不一致'))
  }
  return catalog.resources
    .filter(item => item.worldSemantic?.area === 'characters' && item.worldSemantic.resourceKind === 'character')
    .map(item => ({ resourceKey: item.resourceKey, label: item.title.trim() || item.resourceKey }))
    .sort((left, right) => left.label.localeCompare(right.label) || left.resourceKey.localeCompare(right.resourceKey))
}

export async function assertTextOpenWorldCreatorProtagonistSelectionV1(input: {
  selection: TextOpenWorldCreatorSourceSelectionV1
  mode: 'source-character' | 'author-defined'
  resourceKey?: string
}): Promise<void> {
  if (input.mode === 'author-defined') {
    if (input.resourceKey !== undefined) fail('protagonist', new SfProjectCopyText("/source_d20342a8ec034d4e6f1f8b1e",'原创主角不能携带来源角色'))
    return
  }
  if (!input.resourceKey || input.selection.sourceKind !== 'world-release')
    fail('protagonist', new SfProjectCopyText("/source_f51492c45bf402a4bd8e9316",'请明确选择当前封存世界中的主角'))
  if (!(await listTextOpenWorldCreatorProtagonistChoicesV1(input.selection)).some(item => item.resourceKey === input.resourceKey))
    fail('protagonist', new SfProjectCopyText("/source_611d8cb7845f6d694b2ee428",'主角不属于当前封存来源的已确认角色'))
}

function novelGaps(
  snapshot: TextOpenWorldNovelSourceSnapshotPreviewV1,
  outlineOnlyUnitCount = 0,
  locale?: LangCode,
): TextOpenWorldCreatorSourceGapV1[] {
  const gaps: TextOpenWorldCreatorSourceGapV1[] = []
  if (snapshot.storyCoreCount === 0) gaps.push({
    code: 'novel-story-core-missing',
    severity: 'recommendation',
    title: formatProjectCopyText(locale, '/source_ce2d776280451360e2bb2c7a', '建议补充故事核心'),
    detail: formatProjectCopyText(locale, '/source_6e9124078e7710d8a373f9ee', '来源仍可使用，但缺少主题、核心冲突和主支线等稳定叙事锚点。'),
    requirementKey: null,
  })
  if (snapshot.outlines.length === 0) gaps.push({
    code: 'novel-outline-missing',
    severity: 'warning',
    title: formatProjectCopyText(locale, '/source_7cfb3d8d51738f07413c5dc3', '来源没有选中章纲'),
    detail: formatProjectCopyText(locale, '/source_5e1ea79fd7878f4426507d4e', '模型只能从正文推断结构，后续主支线拆解的稳定性会降低。'),
    requirementKey: null,
  })
  if (snapshot.writtenChapterCount === 0) gaps.push({
    code: 'novel-full-text-missing',
    severity: 'warning',
    title: formatProjectCopyText(locale, '/source_298340e7f196eb6716d4cf67', '当前范围只有大纲'),
    detail: formatProjectCopyText(locale, '/source_17b11072d3f9b463a93cc00a', '可以继续规划，但人物语气、场景细节和任务素材需要后续补充。'),
    requirementKey: null,
  })
  if (outlineOnlyUnitCount > 0 && snapshot.writtenChapterCount > 0) gaps.push({
    code: 'novel-range-partial-text',
    severity: 'recommendation',
    title: formatProjectCopyText(locale, '/source_6fd8e7183c6c905a916d0aff', '部分章纲没有正文'),
    detail: ((p0) => formatProjectCopyText(locale, '/source_2bac99267fc2f55d056d1d8f', `当前范围有 ${p0} 个章纲单元尚无对应正文。`, { p0 }))(`${(outlineOnlyUnitCount)}`),
    requirementKey: null,
  })
  return gaps
}

function assertCatalogMatchesSnapshot(input: {
  workTitle: string
  outlineIds: number[]
  chapterWords: Array<{ id: number; wordCount: number }>
  snapshot: TextOpenWorldNovelSourceSnapshotPreviewV1
}): void {
  if (input.workTitle !== input.snapshot.workTitle
    || input.outlineIds.join(',') !== input.snapshot.outlines.map(outline => outline.id).join(',')
    || input.chapterWords.map(chapter => `${chapter.id}:${chapter.wordCount}`).join(',')
      !== input.snapshot.chapters.map(chapter => `${chapter.id}:${chapter.wordCount}`).join(',')) {
    fail('novel-source-drift', new SfProjectCopyText("/source_cddafd8f62ffc03cb241ee34",'小说目录与快照准备期间发生变化，请重新预检'))
  }
}

export async function listTextOpenWorldCreatorNovelSourceCatalogV1(
  sourceScope: WorkspaceScope,
  locale?: LangCode,
): Promise<TextOpenWorldCreatorNovelSourceCatalogV1> {
  const [catalog, snapshot] = await Promise.all([
    listAdaptationSourceOptions(sourceScope),
    prepareTextOpenWorldNovelSourceSnapshotV1({ sourceScope, selection: { mode: 'entire-work' } }),
  ])
  assertCatalogMatchesSnapshot({
    workTitle: catalog.workTitle,
    outlineIds: catalog.outlines.map(outline => outline.id),
    chapterWords: catalog.chapters.map(chapter => ({ id: chapter.id, wordCount: chapter.wordCount })),
    snapshot,
  })
  const gaps = novelGaps(snapshot, 0, locale)
  return {
    schema: 'storyforge.text-open-world-creator-novel-source-catalog',
    version: 1,
    sourceKind: 'novel',
    workCode: snapshot.workCode,
    workTitle: snapshot.workTitle,
    sourceUpdatedAt: snapshot.sourceUpdatedAt,
    coverage: snapshot.coverage,
    outlines: structuredClone(snapshot.outlines),
    chapters: structuredClone(snapshot.chapters),
    range: {
      firstChapterId: snapshot.chapters[0]?.id ?? null,
      lastChapterId: snapshot.chapters[snapshot.chapters.length - 1]?.id ?? null,
      outlineCount: snapshot.outlines.length,
      chapterCount: snapshot.chapters.length,
    },
    totalWordCount: snapshot.totalWordCount,
    readiness: readinessFromGaps(gaps),
    gaps,
  }
}

export async function inspectTextOpenWorldCreatorNovelSourceV1(input: {
  locale?: LangCode
  sourceScope: WorkspaceScope
  selection: AdaptationSourceSelectionV1
}): Promise<TextOpenWorldCreatorNovelSourcePreviewV1> {
  const [catalog, adaptationPreview, snapshot] = await Promise.all([
    listAdaptationSourceOptions(input.sourceScope),
    previewAdaptationSourceSelection(input),
    prepareTextOpenWorldNovelSourceSnapshotV1(input),
  ])
  if (catalog.workTitle !== snapshot.workTitle
    || adaptationPreview.coverage !== snapshot.coverage
    || adaptationPreview.writtenChapterCount !== snapshot.writtenChapterCount
    || adaptationPreview.totalWordCount !== snapshot.totalWordCount) {
    fail('novel-source-drift', new SfProjectCopyText("/source_13ef693a33a6301f20bb5b23",'小说选择目录与快照准备结果不一致，请重新预检'))
  }
  const gaps = novelGaps(snapshot, adaptationPreview.outlineOnlyUnitCount, input.locale)
  return {
    ...snapshot,
    readiness: readinessFromGaps(gaps),
    gaps,
  }
}

export async function inspectTextOpenWorldCreatorSourceV1(input:
  | {
      sourceKind: 'world-release'
      scope: WorkspaceScope
      localReleaseRecordId: number
      expectedReleaseHash: string
    }
  | {
      sourceKind: 'novel'
      locale?: LangCode
      sourceScope: WorkspaceScope
      selection: AdaptationSourceSelectionV1
    }
): Promise<TextOpenWorldCreatorSourcePreviewV1> {
  return input.sourceKind === 'world-release'
    ? inspectTextOpenWorldCreatorWorldSourceV1(input)
    : inspectTextOpenWorldCreatorNovelSourceV1(input)
}

/** Fixed display copy only; source facts, requirement identities and frozen hashes stay canonical. */
function worldRequirementLabel(requirement: WorldRequirementResolutionV1, locale?: LangCode): string {
  if (locale === undefined) return requirement.label
  const copy = readPreparedProjectCopy(locale)
  switch (requirement.key) {
    case "author-selected-world-sources": return copy.text("/source_934488bffe69301add9fe7f2")
    case "world-grounding": return copy.text("/source_762d105c2fdd5ea5f28d4ae8")
    case "product-cast": return copy.text("/source_fce413bacec5692569c8775f")
    case "participant-relations": return copy.text("/source_79ec102035d6f37bbac8f912")
    case "story-continuity": return copy.text("/source_7856b45b877247d8e7983531")
    case "cross-world-links": return copy.text("/source_0d9f32da3b2558d21683d9a3")
    case "declared-neutral-dependencies": return copy.text("/source_007eebfb59197609b0649486")
    case "no-author-manuscript": return copy.text("/source_63d6b2bbf7dc89e1e07ba0bd")
    case "no-cross-world-runtime": return copy.text("/source_d6981c3c247bdd5933b2b595")
    default: return requirement.label
  }
}

export function presentTextOpenWorldCreatorWorldSourceV1(source: TextOpenWorldCreatorWorldSourceCandidateV1, locale: LangCode): Pick<TextOpenWorldCreatorWorldSourceCandidateV1, 'requirements' | 'gaps'> {
  const gaps = (language?: LangCode) => [
    ...source.requirements.flatMap(requirement => { const gap = requirementGap(requirement, language); return gap ? [gap] : [] }),
    ...capabilityGaps(source.capabilities, language),
  ]
  const original = gaps(), native = gaps(locale)
  return {
    requirements: source.requirements.map(requirement => ({...requirement, label: worldRequirementLabel(requirement, locale)})),
    gaps: source.gaps.map(gap => {
      const index = original.findIndex(known => known.code === gap.code && known.severity === gap.severity
        && known.requirementKey === gap.requirementKey && known.title === gap.title && known.detail === gap.detail)
      return index < 0 ? gap : {...gap, title: native[index]!.title, detail: native[index]!.detail}
    }),
  }
}
