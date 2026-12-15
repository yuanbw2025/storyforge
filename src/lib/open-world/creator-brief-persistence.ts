import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { parseWorldSourcePurposeProofV1 } from '../world-engine/source-purpose-contract'
import { revalidateWorldSourcePurposeV1 } from '../world-engine/source-purpose-actions'
import { hashCanonicalValue } from '../agent/run/hash'
import type {
  AdaptationSourceSelectionV1,
  ProductProductionBriefRecordV1,
  ProductProductionRecordV1,
  TextOpenWorldCreatorBriefDraftV1,
  TextOpenWorldCreatorBriefV1,
  TextOpenWorldCreatorProductBoundaryV1,
  TextOpenWorldCreatorSourceBindingV1,
  TextOpenWorldCreatorSourceLocatorV1,
  TextOpenWorldCreatorSourceSelectionV1,
  TextOpenWorldCreatorSourceSummaryV1,
  WorkspaceScope,
} from '../types'
import Dexie from 'dexie'

const HASH = /^[a-f0-9]{64}$/
const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

export const TEXT_OPEN_WORLD_CREATOR_BRIEF_VERIFIER_V1 = 'text-open-world-creator-brief-terminal-v1'
export const TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1 = 'text-open-world:creator-brief-candidate'

export class TextOpenWorldCreatorBriefContractErrorV1 extends SfNativeDiagnosticError {
  constructor(readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[text-open-world-creator-brief-contract:${code}] `)
    this.name = 'TextOpenWorldCreatorBriefContractErrorV1'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new TextOpenWorldCreatorBriefContractErrorV1(code, message)
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('protocol', ((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail('protocol', ((sfDetailP02)=>new SfProjectCopyText("/source_af199aad8ee00832bda97497",`${sfDetailP02} 字段不精确`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 8_000, allowEmpty = false): string {
  if (typeof value !== 'string') fail('protocol', ((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if ((!allowEmpty && !normalized) || normalized.length > maximum) fail('protocol', ((sfDetailP04)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP04} 为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}

export function readTextOpenWorldCreatorProtagonistSourceKeyV1(
  row: Record<string, unknown>,
): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(row, 'protagonistSourceResourceKey')) return undefined
  const key = row.protagonistSourceResourceKey
  if (row.protagonistMode !== 'source-character' || typeof key !== 'string' || !STABLE_KEY.test(key)) {
    fail('protagonist', new SfProjectCopyText("/source_a2cd011da25b9de029cde9d4",'仅来源型主角可以携带准确的封存角色标识'))
  }
  return key
}

function hash(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !HASH.test(value)) fail('protocol', ((sfDetailP05)=>new SfProjectCopyText("/source_178b47f2205c5c0e38f0c51e",`${sfDetailP05} 必须是 SHA-256`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}

function positiveId(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value) || (value as number) < 1) fail('protocol', ((sfDetailP06)=>new SfProjectCopyText("/source_297411e126a7e0d1e12ac064",`${sfDetailP06} 必须是正整数`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as number
}

function nonNegativeInteger(value: unknown, label: string | SfProjectCopyFragment, maximum = 1_000_000): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > maximum) {
    fail('protocol', ((sfDetailP07)=>new SfProjectCopyText("/source_3620cd72122fb5b725184b49",`${sfDetailP07} 必须是有界非负整数`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  }
  return value as number
}

function boundedInteger(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  const parsed = nonNegativeInteger(value, label, maximum)
  if (parsed < minimum) fail('protocol', ((sfDetailP08,sfDetailP1,sfDetailP2)=>new SfProjectCopyText("/source_0485cd63977b137191e76100",`${sfDetailP08} 必须在 ${sfDetailP1} 到 ${sfDetailP2} 之间`,{p0:sfDetailP08,p1:sfDetailP1,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  return parsed
}

function textList(value: unknown, label: string | SfProjectCopyFragment, maximum = 100, allowEmpty = true): string[] {
  if (!Array.isArray(value) || value.length > maximum || (!allowEmpty && value.length === 0)) {
    fail('protocol', ((sfDetailP09)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP09} 必须是有界数组`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  }
  const result = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000))
  if (new Set(result).size !== result.length) fail('protocol', ((sfDetailP010)=>new SfProjectCopyText("/source_af2e07fcd1ac22b98f055c1c",`${sfDetailP010} 不得重复`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return result
}

function parseSelection(value: unknown): AdaptationSourceSelectionV1 {
  const row = record(value, 'sourceLocator.selection')
  if (row.mode === 'entire-work') {
    exact(row, ['mode'], 'sourceLocator.selection')
    return { mode: 'entire-work' }
  }
  if (row.mode === 'outline-subtree') {
    exact(row, ['mode', 'outlineNodeId'], 'sourceLocator.selection')
    return { mode: 'outline-subtree', outlineNodeId: positiveId(row.outlineNodeId, 'outlineNodeId') }
  }
  if (row.mode === 'chapter-range') {
    exact(row, ['mode', 'startChapterId', 'endChapterId'], 'sourceLocator.selection')
    return {
      mode: 'chapter-range',
      startChapterId: positiveId(row.startChapterId, 'startChapterId'),
      endChapterId: positiveId(row.endChapterId, 'endChapterId'),
    }
  }
  if (row.mode === 'chapters') {
    exact(row, ['mode', 'chapterIds'], 'sourceLocator.selection')
    if (!Array.isArray(row.chapterIds) || row.chapterIds.length < 1 || row.chapterIds.length > 500) {
      fail('protocol', new SfProjectCopyText("/source_01b58f65295ff6edfd5dad9c",'chapterIds 必须是 1 到 500 个章节 ID'))
    }
    const chapterIds = row.chapterIds.map((id, index) => positiveId(id, `chapterIds[${index}]`))
    if (new Set(chapterIds).size !== chapterIds.length) fail('protocol', new SfProjectCopyText("/source_3a9f988427d12462e5ca860a",'chapterIds 不得重复'))
    return { mode: 'chapters', chapterIds }
  }
  fail('protocol', new SfProjectCopyText("/source_a32d2c79494ed8655f4b7ea1",'sourceLocator.selection.mode 无效'))
}

export function parseTextOpenWorldCreatorSourceLocatorV1(
  value: unknown,
): TextOpenWorldCreatorSourceLocatorV1 {
  const row = record(value, 'sourceLocator')
  if (row.kind === 'world-release') {
    exact(row, ['kind', 'localReleaseRecordId', 'expectedReleaseHash', ...('sourcePurpose' in row ? ['sourcePurpose'] : [])], 'sourceLocator')
    return {
      kind: 'world-release',
      localReleaseRecordId: positiveId(row.localReleaseRecordId, 'localReleaseRecordId'),
      expectedReleaseHash: hash(row.expectedReleaseHash, 'expectedReleaseHash'),
      ...('sourcePurpose' in row ? { sourcePurpose: parseCreatorPurpose(row.sourcePurpose, row.expectedReleaseHash) } : {}),
    }
  }
  if (row.kind === 'novel') {
    exact(row, [
      'kind', 'sourceWorkId', 'selection', 'expectedSourceVersionHash', 'expectedSourceBoundaryHash',
    ], 'sourceLocator')
    return {
      kind: 'novel',
      sourceWorkId: positiveId(row.sourceWorkId, 'sourceWorkId'),
      selection: parseSelection(row.selection),
      expectedSourceVersionHash: hash(row.expectedSourceVersionHash, 'expectedSourceVersionHash'),
      expectedSourceBoundaryHash: hash(row.expectedSourceBoundaryHash, 'expectedSourceBoundaryHash'),
    }
  }
  fail('protocol', new SfProjectCopyText("/source_cb4db921c08822fc227244fa",'sourceLocator.kind 无效'))
}

export function createTextOpenWorldCreatorSourceLocatorV1(
  selection: TextOpenWorldCreatorSourceSelectionV1,
): TextOpenWorldCreatorSourceLocatorV1 {
  return selection.sourceKind === 'world-release'
    ? {
        kind: 'world-release',
        localReleaseRecordId: selection.localReleaseRecordId,
        expectedReleaseHash: selection.expectedReleaseHash,
        ...(selection.preview.sourcePurpose ? { sourcePurpose: selection.preview.sourcePurpose } : {}),
      }
    : {
        kind: 'novel',
        sourceWorkId: selection.sourceScope.workId,
        selection: structuredClone(selection.selection),
        expectedSourceVersionHash: selection.preview.sourceVersionHash,
        expectedSourceBoundaryHash: selection.preview.sourceBoundaryHash,
      }
}

export function textOpenWorldCreatorSourceBindingFromSelectionV1(
  selection: TextOpenWorldCreatorSourceSelectionV1,
): TextOpenWorldCreatorSourceBindingV1 {
  if (selection.sourceKind === 'world-release') {
    const reference = selection.preview.worldReference
    return {
      kind: 'world-release',
      worldCode: reference.worldCode,
      releaseUid: reference.releaseUid,
      releaseVersion: reference.releaseVersion,
      releaseHash: reference.releaseHash,
      referenceHash: reference.referenceHash,
      manifestSchemaHash: reference.manifestIdentity.schemaHash,
      capabilityCatalogHash: reference.capabilityIdentity.catalogHash,
      capabilityProfileHash: reference.capabilityIdentity.profileHash,
      ...(selection.preview.sourcePurpose ? { sourcePurpose: selection.preview.sourcePurpose } : {}),
    }
  }
  return {
    kind: 'novel',
    workCode: selection.preview.workCode,
    sourceVersionHash: selection.preview.sourceVersionHash,
    sourceBoundaryHash: selection.preview.sourceBoundaryHash,
    coverage: selection.preview.coverage,
    selectionMode: selection.selection.mode,
    selectedChapterCount: selection.preview.selection.selectedChapterCount,
    selectedOutlineCount: selection.preview.selection.selectedOutlineCount,
  }
}

export function textOpenWorldCreatorSourceSummaryFromSelectionV1(
  selection: TextOpenWorldCreatorSourceSelectionV1,
): TextOpenWorldCreatorSourceSummaryV1 {
  if (selection.sourceKind === 'world-release') return {
    label: selection.preview.label,
    sourceKind: 'world-release',
    coverage: 'world-release-catalog',
    resourceCount: selection.preview.resourceCounts.totalResources,
    rowOrWordCount: selection.preview.resourceCounts.totalRows,
    capabilityAreas: selection.preview.capabilities
      .filter(item => item.status !== 'missing')
      .map(item => item.area)
      .sort(),
    gaps: selection.preview.gaps.map(({ code, severity, title }) => ({ code, severity, title })),
  }
  return {
    label: `${selection.preview.workTitle} · ${selection.preview.selection.label}`,
    sourceKind: 'novel',
    coverage: selection.preview.coverage,
    resourceCount: selection.preview.sourceUnitCount,
    rowOrWordCount: selection.preview.totalWordCount,
    capabilityAreas: [
      ...(selection.preview.storyCoreCount ? ['story'] : []),
      ...(selection.preview.outlines.length ? ['outline'] : []),
      ...(selection.preview.writtenChapterCount ? ['manuscript'] : []),
    ],
    gaps: selection.preview.gaps.map(({ code, severity, title }) => ({ code, severity, title })),
  }
}

export async function inspectTextOpenWorldCreatorSourceLocatorV1(input: {
  scope: WorkspaceScope
  locator: TextOpenWorldCreatorSourceLocatorV1 | unknown
  requirePurpose?: boolean
}): Promise<{
  selection: TextOpenWorldCreatorSourceSelectionV1
  binding: TextOpenWorldCreatorSourceBindingV1
  bindingHash: string
  summary: TextOpenWorldCreatorSourceSummaryV1
}> {
  input = { ...input, scope: { ...input.scope } }
  const locator = parseTextOpenWorldCreatorSourceLocatorV1(input.locator)
  const loading = import('./creator-source')
  const { inspectTextOpenWorldCreatorNovelSourceV1, inspectTextOpenWorldCreatorWorldSourceV1 } =
    await (Dexie.currentTransaction ? Dexie.waitFor(loading) : loading)
  let selection: TextOpenWorldCreatorSourceSelectionV1
  if (locator.kind === 'world-release') {
    // Old native records may retain their historical hash. For new work,
    // verify actual ownership even when an old locator omitted the proof.
    if (input.requirePurpose && !locator.sourcePurpose) await revalidateWorldSourcePurposeV1({
      worldReleaseId: locator.localReleaseRecordId, expectedProjectId: input.scope.projectId,
      expectedWorldId: input.scope.worldId, purpose: 'text-open-world',
    })
    const preview = await inspectTextOpenWorldCreatorWorldSourceV1({
      scope: input.scope,
      localReleaseRecordId: locator.localReleaseRecordId,
      expectedReleaseHash: locator.expectedReleaseHash,
      sourcePurpose: locator.sourcePurpose,
      verifySourcePurpose: input.requirePurpose === true,
    })
    selection = {
      sourceKind: 'world-release', sourceScope: input.scope,
      localReleaseRecordId: locator.localReleaseRecordId,
      expectedReleaseHash: locator.expectedReleaseHash,
      preview,
    }
  } else {
    if (locator.sourceWorkId !== input.scope.workId) fail('source-owner', new SfProjectCopyText("/source_dc4e0a39a52a68bf72268db8",'小说 locator 与当前 Work 不一致'))
    const preview = await inspectTextOpenWorldCreatorNovelSourceV1({
      sourceScope: input.scope,
      selection: locator.selection,
    })
    if (preview.sourceVersionHash !== locator.expectedSourceVersionHash
      || preview.sourceBoundaryHash !== locator.expectedSourceBoundaryHash) {
      fail('source-stale', new SfProjectCopyText("/source_76b8cb286b02d9b349297668",'小说内容或选择边界已变化'))
    }
    selection = {
      sourceKind: 'novel', sourceScope: input.scope,
      selection: structuredClone(locator.selection), preview,
    }
  }
  if (selection.preview.readiness === 'blocked') fail('source-blocked', new SfProjectCopyText("/source_126c7e3f4fb8e7a6960da7c0",'当前来源仍有阻断缺口'))
  const binding = textOpenWorldCreatorSourceBindingFromSelectionV1(selection)
  return {
    selection,
    binding,
    bindingHash: await hashCanonicalValue(binding),
    summary: textOpenWorldCreatorSourceSummaryFromSelectionV1(selection),
  }
}

export const TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1: TextOpenWorldCreatorProductBoundaryV1 = Object.freeze({
  freedomModel: 'bounded-guided',
  mainlineStructure: 'strict-sequential-with-multiple-endings',
  mainlineWaitsForPlayer: true,
  significantStorylinesWaitAtSafePoints: true,
  ordinaryWorldContinues: true,
  criticalActorsProtected: true,
  criticalItemsProtected: true,
  freeTextPolicy: 'respond-then-redirect-or-reject',
  unsupportedSolutionPolicy: 'declared-actions-only',
  combatMode: 'turn-based-four-actions',
  difficulty: 'standard',
  locationOnlyCriticalTriggersForbidden: true,
})

function assertDraft(value: unknown): asserts value is TextOpenWorldCreatorBriefDraftV1 {
  const row = record(value, 'brief.draft')
  const protagonistSourceKey = readTextOpenWorldCreatorProtagonistSourceKeyV1(row)
  exact(row, [
    'schema', 'version', 'gameTitle', 'playerRole', 'playerFantasy', 'protagonistMode',
    ...(protagonistSourceKey === undefined ? [] : ['protagonistSourceResourceKey']),
    'protagonistDirective', 'coreGoal', 'primaryConflict', 'openingSituation',
    'experiencePillars', 'toneKeywords', 'mustKeep', 'allowedInferences', 'forbiddenChanges',
    'contentRating', 'contentBoundaries', 'authorNotes', 'unresolvedQuestions',
    'acceptedAssumptions', 'scale', 'media', 'completion',
  ], 'brief.draft')
  if (row.schema !== 'storyforge.text-open-world-creator-brief-draft' || row.version !== 1) {
    fail('protocol', new SfProjectCopyText("/source_902464949af9786e08d1d092",'brief.draft schema/version 无效'))
  }
  text(row.gameTitle, 'brief.draft.gameTitle', 200)
  for (const key of [
    'playerRole', 'playerFantasy', 'protagonistDirective', 'coreGoal',
    'primaryConflict', 'openingSituation',
  ]) text(row[key], `brief.draft.${key}`, 2_000)
  text(row.contentRating, 'brief.draft.contentRating', 100)
  text(row.authorNotes, 'brief.draft.authorNotes', 4_000, true)
  if (row.protagonistMode !== 'source-character' && row.protagonistMode !== 'author-defined') {
    fail('protocol', new SfProjectCopyText("/source_d0c0cf386156d7a36b47d3cf",'brief.draft.protagonistMode 无效'))
  }
  const listRules: Record<string, { minimum: number; maximum: number }> = {
    experiencePillars: { minimum: 2, maximum: 8 },
    toneKeywords: { minimum: 1, maximum: 12 },
    mustKeep: { minimum: 0, maximum: 24 },
    allowedInferences: { minimum: 0, maximum: 24 },
    forbiddenChanges: { minimum: 1, maximum: 24 },
    contentBoundaries: { minimum: 0, maximum: 24 },
    unresolvedQuestions: { minimum: 0, maximum: 24 },
    acceptedAssumptions: { minimum: 0, maximum: 24 },
  }
  for (const [key, rule] of Object.entries(listRules)) {
    const items = textList(row[key], `brief.draft.${key}`, rule.maximum, rule.minimum === 0)
    if (items.length < rule.minimum) fail('protocol', ((sfDetailP011)=>new SfProjectCopyText("/source_9a5c8e0108004148f8df2f80",`brief.draft.${sfDetailP011} 数量不足`,{p0:sfDetailP011}))(sfCopyParameter(key)))
    items.forEach((item, index) => text(item, `brief.draft.${key}[${index}]`, 1_000))
  }
  const scale = record(row.scale, 'brief.draft.scale')
  exact(scale, [
    'regions', 'namedLocations', 'mainlineStages', 'endings', 'significantStorylines',
    'ordinaryQuests', 'taskTemplates', 'randomEvents', 'requiredPlayMinutes',
    'optionalInventoryMinutes',
  ], 'brief.draft.scale')
  boundedInteger(scale.regions, 'scale.regions', 1, 12)
  boundedInteger(scale.endings, 'scale.endings', 1, 12)
  boundedInteger(scale.significantStorylines, 'scale.significantStorylines', 0, 30)
  const rangeRules: Record<string, { minimum: number; maximum: number }> = {
    namedLocations: { minimum: 2, maximum: 100 },
    mainlineStages: { minimum: 2, maximum: 60 },
    ordinaryQuests: { minimum: 0, maximum: 200 },
    taskTemplates: { minimum: 0, maximum: 100 },
    randomEvents: { minimum: 0, maximum: 500 },
    requiredPlayMinutes: { minimum: 10, maximum: 10_000 },
    optionalInventoryMinutes: { minimum: 0, maximum: 20_000 },
  }
  for (const [key, rule] of Object.entries(rangeRules)) {
    const range = record(scale[key], `scale.${key}`)
    exact(range, ['minimum', 'maximum'], `scale.${key}`)
    const minimum = boundedInteger(range.minimum, `scale.${key}.minimum`, rule.minimum, rule.maximum)
    const maximum = boundedInteger(range.maximum, `scale.${key}.maximum`, rule.minimum, rule.maximum)
    if (minimum > maximum) fail('protocol', ((sfDetailP012)=>new SfProjectCopyText("/source_798c3ed3acaffb8198c4b0c9",`scale.${sfDetailP012} 范围倒置`,{p0:sfDetailP012}))(sfCopyParameter(key)))
  }
  const media = record(row.media, 'brief.draft.media')
  exact(media, ['proceduralMap', 'characterPortraits', 'sceneBackgrounds', 'audio', 'artDirection'], 'brief.draft.media')
  if (media.proceduralMap !== 'required' || media.characterPortraits !== 'required'
    || media.sceneBackgrounds !== 'required' || !['none', 'optional'].includes(String(media.audio))) {
    fail('protocol', new SfProjectCopyText("/source_2858ac0ae2eb2a56023a6e54",'brief.draft.media 超出产品能力'))
  }
  text(media.artDirection, 'brief.draft.media.artDirection', 4_000, true)
  const completion = record(row.completion, 'brief.draft.completion')
  exact(completion, [
    'playablePreviewRequired', 'deterministicGatesRequired', 'semanticReviewRequired',
    'publishAfterGates', 'humanPlaytest', 'repairPolicy',
  ], 'brief.draft.completion')
  if (completion.playablePreviewRequired !== true || completion.deterministicGatesRequired !== true
    || completion.semanticReviewRequired !== true || completion.publishAfterGates !== true
    || completion.humanPlaytest !== 'post-release' || completion.repairPolicy !== 'new-release') {
    fail('protocol', new SfProjectCopyText("/source_50a93932aa65068637b1e3e5",'brief.draft.completion 无效'))
  }
}

function parseCreatorPurpose(value: unknown, releaseHash: unknown, releaseUid?: unknown) {
  const proof = parseWorldSourcePurposeProofV1(value)
  if (proof.purpose !== 'text-open-world' || proof.selectedRelease.releaseHash !== releaseHash
    || (releaseUid !== undefined && proof.selectedRelease.releaseUid !== releaseUid)) {
    fail('protocol', new SfProjectCopyText("/source_bdabd13cd6db49fd11a5faba",'用途证据不属于 Creator 的冻结来源'))
  }
  return proof
}

export function parseTextOpenWorldCreatorSourceBindingV1(
  value: unknown,
): TextOpenWorldCreatorSourceBindingV1 {
  const row = record(value, 'brief.sourceBinding')
  if (row.kind === 'world-release') {
    exact(row, [
      'kind', 'worldCode', 'releaseUid', 'releaseVersion', 'releaseHash', 'referenceHash',
      'manifestSchemaHash', 'capabilityCatalogHash', 'capabilityProfileHash',
      ...('sourcePurpose' in row ? ['sourcePurpose'] : []),
    ], 'brief.sourceBinding')
    if (!STABLE_KEY.test(text(row.worldCode, 'worldCode', 200))) fail('protocol', new SfProjectCopyText("/source_db5e48983f6eb1619d86335d",'worldCode 无效'))
    text(row.releaseUid, 'releaseUid', 300)
    positiveId(row.releaseVersion, 'releaseVersion')
    for (const key of ['releaseHash', 'referenceHash', 'manifestSchemaHash', 'capabilityCatalogHash', 'capabilityProfileHash']) {
      hash(row[key], `sourceBinding.${key}`)
    }
    if ('sourcePurpose' in row) parseCreatorPurpose(row.sourcePurpose, row.releaseHash, row.releaseUid)
    return structuredClone(row) as unknown as TextOpenWorldCreatorSourceBindingV1
  }
  exact(row, [
    'kind', 'workCode', 'sourceVersionHash', 'sourceBoundaryHash', 'coverage', 'selectionMode',
    'selectedChapterCount', 'selectedOutlineCount',
  ], 'brief.sourceBinding')
  if (row.kind !== 'novel' || !STABLE_KEY.test(text(row.workCode, 'workCode', 200))) fail('protocol', new SfProjectCopyText("/source_84e45c9696ee172739d0fdf9",'novel binding 无效'))
  hash(row.sourceVersionHash, 'sourceVersionHash')
  hash(row.sourceBoundaryHash, 'sourceBoundaryHash')
  if (!['full-text', 'outline-only'].includes(String(row.coverage))
    || !['entire-work', 'outline-subtree', 'chapter-range', 'chapters'].includes(String(row.selectionMode))) {
    fail('protocol', new SfProjectCopyText("/source_2de3173ed67104fd59cb67df",'novel binding coverage/selectionMode 无效'))
  }
  nonNegativeInteger(row.selectedChapterCount, 'selectedChapterCount', 100_000)
  nonNegativeInteger(row.selectedOutlineCount, 'selectedOutlineCount', 100_000)
  return structuredClone(row) as unknown as TextOpenWorldCreatorSourceBindingV1
}

function assertSummary(value: unknown): asserts value is TextOpenWorldCreatorSourceSummaryV1 {
  const row = record(value, 'brief.sourceSummary')
  exact(row, ['label', 'sourceKind', 'coverage', 'resourceCount', 'rowOrWordCount', 'capabilityAreas', 'gaps'], 'brief.sourceSummary')
  text(row.label, 'sourceSummary.label', 1_000)
  if (!['world-release', 'novel'].includes(String(row.sourceKind))
    || !['world-release-catalog', 'full-text', 'outline-only'].includes(String(row.coverage))) {
    fail('protocol', new SfProjectCopyText("/source_f9cd8f8bd5062217bc727765",'sourceSummary kind/coverage 无效'))
  }
  nonNegativeInteger(row.resourceCount, 'sourceSummary.resourceCount', 10_000_000)
  nonNegativeInteger(row.rowOrWordCount, 'sourceSummary.rowOrWordCount', 1_000_000_000)
  textList(row.capabilityAreas, 'sourceSummary.capabilityAreas', 100)
  if (!Array.isArray(row.gaps) || row.gaps.length > 100) fail('protocol', new SfProjectCopyText("/source_54802bbcac0abe1c3bb1f0cc",'sourceSummary.gaps 无效'))
  for (const [index, gapValue] of row.gaps.entries()) {
    const gap = record(gapValue, `sourceSummary.gaps[${index}]`)
    exact(gap, ['code', 'severity', 'title'], `sourceSummary.gaps[${index}]`)
    text(gap.code, `gaps[${index}].code`, 200)
    text(gap.title, `gaps[${index}].title`, 1_000)
    if (!['blocking', 'warning', 'recommendation'].includes(String(gap.severity))) fail('protocol', new SfProjectCopyText("/source_e1ac8560af58f1980f0cf307",'gap severity 无效'))
  }
}

export function parseTextOpenWorldCreatorBriefV1(value: unknown): TextOpenWorldCreatorBriefV1 {
  let candidate = value
  if (typeof candidate === 'string') {
    try { candidate = JSON.parse(candidate) as unknown }
    catch { fail('protocol', new SfProjectCopyText("/source_99026cea61f87833b882764e",'Brief 不是合法 JSON')) }
  }
  const row = record(candidate, 'brief')
  exact(row, [
    'schema', 'version', 'productInstanceKey', 'revision', 'sourceBinding', 'sourceBindingHash',
    'sourceSummary', 'draft', 'productBoundary', 'confirmation', 'candidateEvidence',
    'confirmedAt', 'briefHash',
  ], 'brief')
  if (row.schema !== 'storyforge.text-open-world-creator-brief' || row.version !== 1
    || !STABLE_KEY.test(text(row.productInstanceKey, 'productInstanceKey', 200))) {
    fail('protocol', new SfProjectCopyText("/source_f25f81132cdc110b6b93bb09",'Brief schema/version/productInstanceKey 无效'))
  }
  positiveId(row.revision, 'brief.revision')
  parseTextOpenWorldCreatorSourceBindingV1(row.sourceBinding)
  hash(row.sourceBindingHash, 'brief.sourceBindingHash')
  assertSummary(row.sourceSummary)
  assertDraft(row.draft)
  const boundary = record(row.productBoundary, 'brief.productBoundary')
  exact(boundary, Object.keys(TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1), 'brief.productBoundary')
  const confirmation = record(row.confirmation, 'brief.confirmation')
  exact(confirmation, [
    'sourceIdentityReviewed', 'productBoundaryReviewed', 'unresolvedItemsClosed',
    'directPublishWorkflowReviewed',
  ], 'brief.confirmation')
  if (Object.values(confirmation).some(value => value !== true)) fail('protocol', new SfProjectCopyText("/source_e3fe9545a9f4b4ddd62c7f3e",'Brief 确认项不完整'))
  const evidence = record(row.candidateEvidence, 'brief.candidateEvidence')
  exact(evidence, ['candidateHash', 'runBindingHash', 'origin', 'contextManifestHashes'], 'brief.candidateEvidence')
  hash(evidence.candidateHash, 'candidateEvidence.candidateHash')
  hash(evidence.runBindingHash, 'candidateEvidence.runBindingHash')
  if (evidence.origin !== 'ai' && evidence.origin !== 'author') fail('protocol', new SfProjectCopyText("/source_0c0d87668e96d1b6c9dabc82",'candidateEvidence.origin 无效'))
  const manifests = textList(evidence.contextManifestHashes, 'candidateEvidence.contextManifestHashes', 10, false)
  manifests.forEach((item, index) => hash(item, `contextManifestHashes[${index}]`))
  nonNegativeInteger(row.confirmedAt, 'brief.confirmedAt', Number.MAX_SAFE_INTEGER)
  hash(row.briefHash, 'brief.briefHash')
  return structuredClone(row) as unknown as TextOpenWorldCreatorBriefV1
}

export async function verifyTextOpenWorldCreatorBriefV1(
  value: unknown,
): Promise<TextOpenWorldCreatorBriefV1> {
  const brief = parseTextOpenWorldCreatorBriefV1(value)
  const { briefHash, ...body } = brief
  if (await hashCanonicalValue(body) !== briefHash) fail('brief-hash', new SfProjectCopyText("/source_30e0890aad4a22be01aae3e8",'Brief Hash 不匹配'))
  if (await hashCanonicalValue(brief.sourceBinding) !== brief.sourceBindingHash) {
    fail('source-binding-hash', new SfProjectCopyText("/source_f48d5e594f647e1771463e41",'来源绑定 Hash 不匹配'))
  }
  if (await hashCanonicalValue(brief.productBoundary)
    !== await hashCanonicalValue(TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1)) {
    fail('product-boundary', new SfProjectCopyText("/source_434961f0484529a53581e44c",'产品固定边界被修改'))
  }
  if (brief.sourceSummary.sourceKind !== brief.sourceBinding.kind) fail('source-kind', new SfProjectCopyText("/source_c03e7ac4268c7427cf01e576",'来源摘要与绑定种类不一致'))
  if ((brief.sourceBinding.kind === 'world-release' && brief.sourceSummary.coverage !== 'world-release-catalog')
    || (brief.sourceBinding.kind === 'novel' && brief.sourceSummary.coverage === 'world-release-catalog')) {
    fail('source-coverage', new SfProjectCopyText("/source_2b26c7068114aa136c3ab6b7",'来源摘要 coverage 与绑定种类不一致'))
  }
  if (brief.draft.unresolvedQuestions.length > 0) fail('unresolved', new SfProjectCopyText("/source_b4797a4143ed3af765cc3d39",'确认 Brief 仍有未决问题'))
  return brief
}

export function textOpenWorldCreatorLocatorColumnsV1(locator: TextOpenWorldCreatorSourceLocatorV1): Pick<
  ProductProductionBriefRecordV1,
  'sourceWorldReleaseId' | 'sourceWorkId' | 'sourceOutlineRootId' | 'sourceStartChapterId'
  | 'sourceEndChapterId' | 'sourceChapterIdsJson' | 'sourceSelectionMode'
> {
  if (locator.kind === 'world-release') return {
    sourceWorldReleaseId: locator.localReleaseRecordId,
    sourceWorkId: null,
    sourceOutlineRootId: null,
    sourceStartChapterId: null,
    sourceEndChapterId: null,
    sourceChapterIdsJson: '[]',
    sourceSelectionMode: null,
  }
  return {
    sourceWorldReleaseId: null,
    sourceWorkId: locator.sourceWorkId,
    sourceOutlineRootId: locator.selection.mode === 'outline-subtree' ? locator.selection.outlineNodeId : null,
    sourceStartChapterId: locator.selection.mode === 'chapter-range' ? locator.selection.startChapterId : null,
    sourceEndChapterId: locator.selection.mode === 'chapter-range' ? locator.selection.endChapterId : null,
    sourceChapterIdsJson: JSON.stringify(locator.selection.mode === 'chapters' ? locator.selection.chapterIds : []),
    sourceSelectionMode: locator.selection.mode,
  }
}

export function textOpenWorldCreatorProductionLocatorColumnsV1(
  locator: TextOpenWorldCreatorSourceLocatorV1,
  binding: TextOpenWorldCreatorSourceBindingV1,
  bindingHash: string,
): Pick<
  ProductProductionRecordV1,
  'creatorSourceKind' | 'creatorSourceWorldReleaseId' | 'creatorSourceWorkId'
  | 'creatorSourceSelectionMode' | 'creatorSourceOutlineRootId' | 'creatorSourceStartChapterId'
  | 'creatorSourceEndChapterId' | 'creatorSourceChapterIdsJson' | 'creatorSourceVersionHash'
  | 'creatorSourceBoundaryHash' | 'creatorSourceBindingJson' | 'creatorSourceBindingHash'
> {
  const sourceVersionHash = binding.kind === 'world-release' ? binding.releaseHash : binding.sourceVersionHash
  const sourceBoundaryHash = binding.kind === 'world-release' ? binding.referenceHash : binding.sourceBoundaryHash
  return locator.kind === 'world-release'
    ? {
        creatorSourceKind: 'world-release',
        creatorSourceWorldReleaseId: locator.localReleaseRecordId,
        creatorSourceWorkId: null,
        creatorSourceSelectionMode: null,
        creatorSourceOutlineRootId: null,
        creatorSourceStartChapterId: null,
        creatorSourceEndChapterId: null,
        creatorSourceChapterIdsJson: '[]',
        creatorSourceVersionHash: sourceVersionHash,
        creatorSourceBoundaryHash: sourceBoundaryHash,
        creatorSourceBindingJson: JSON.stringify(binding),
        creatorSourceBindingHash: bindingHash,
      }
    : {
        creatorSourceKind: 'novel',
        creatorSourceWorldReleaseId: null,
        creatorSourceWorkId: locator.sourceWorkId,
        creatorSourceSelectionMode: locator.selection.mode,
        creatorSourceOutlineRootId: locator.selection.mode === 'outline-subtree'
          ? locator.selection.outlineNodeId
          : null,
        creatorSourceStartChapterId: locator.selection.mode === 'chapter-range'
          ? locator.selection.startChapterId
          : null,
        creatorSourceEndChapterId: locator.selection.mode === 'chapter-range'
          ? locator.selection.endChapterId
          : null,
        creatorSourceChapterIdsJson: JSON.stringify(locator.selection.mode === 'chapters'
          ? locator.selection.chapterIds
          : []),
        creatorSourceVersionHash: sourceVersionHash,
        creatorSourceBoundaryHash: sourceBoundaryHash,
        creatorSourceBindingJson: JSON.stringify(binding),
        creatorSourceBindingHash: bindingHash,
      }
}

export function textOpenWorldCreatorLocatorFromProductionV1(
  row: ProductProductionRecordV1,
): TextOpenWorldCreatorSourceLocatorV1 {
  return textOpenWorldCreatorLocatorFromBriefRowV1({
    sourceKind: row.creatorSourceKind ?? undefined,
    sourceWorldReleaseId: row.creatorSourceWorldReleaseId ?? null,
    sourceWorldContentHash: row.creatorSourceKind === 'world-release'
      ? row.creatorSourceVersionHash ?? null
      : null,
    sourceWorkId: row.creatorSourceWorkId ?? null,
    sourceSelectionMode: row.creatorSourceSelectionMode ?? null,
    sourceOutlineRootId: row.creatorSourceOutlineRootId ?? null,
    sourceStartChapterId: row.creatorSourceStartChapterId ?? null,
    sourceEndChapterId: row.creatorSourceEndChapterId ?? null,
    sourceChapterIdsJson: row.creatorSourceChapterIdsJson ?? '[]',
    sourceVersionHash: row.creatorSourceVersionHash,
    sourceBoundaryHash: row.creatorSourceBoundaryHash,
  } as ProductProductionBriefRecordV1, row.creatorSourceBindingJson ? JSON.parse(row.creatorSourceBindingJson) : null)
}

export function textOpenWorldCreatorLocatorFromBriefRowV1(
  row: ProductProductionBriefRecordV1,
  savedBinding?: unknown,
): TextOpenWorldCreatorSourceLocatorV1 {
  if ((row.sourceKind ?? 'world-release') === 'world-release') {
    if (!row.sourceWorldReleaseId || !row.sourceVersionHash && !row.sourceWorldContentHash) {
      fail('locator-corrupt', new SfProjectCopyText("/source_71980e3543bb4168800036d3",'世界 Brief 缺少 Release 定位'))
    }
    const binding = savedBinding === undefined && row.briefJson
      ? (JSON.parse(row.briefJson) as { sourceBinding?: unknown }).sourceBinding
      : savedBinding
    const parsed = binding == null ? undefined : parseTextOpenWorldCreatorSourceBindingV1(binding)
    return parseTextOpenWorldCreatorSourceLocatorV1({
      kind: 'world-release',
      localReleaseRecordId: row.sourceWorldReleaseId,
      expectedReleaseHash: row.sourceVersionHash ?? row.sourceWorldContentHash!,
      ...(parsed?.kind === 'world-release' && parsed.sourcePurpose ? { sourcePurpose: parsed.sourcePurpose } : {}),
    })
  }
  if (!row.sourceWorkId || !row.sourceSelectionMode || !row.sourceVersionHash || !row.sourceBoundaryHash) {
    fail('locator-corrupt', new SfProjectCopyText("/source_2a8b57640ab41e0f37d2119b",'小说 Brief 缺少来源定位'))
  }
  let selection: AdaptationSourceSelectionV1
  if (row.sourceSelectionMode === 'entire-work') selection = { mode: 'entire-work' }
  else if (row.sourceSelectionMode === 'outline-subtree' && row.sourceOutlineRootId) {
    selection = { mode: 'outline-subtree', outlineNodeId: row.sourceOutlineRootId }
  } else if (row.sourceSelectionMode === 'chapter-range' && row.sourceStartChapterId && row.sourceEndChapterId) {
    selection = { mode: 'chapter-range', startChapterId: row.sourceStartChapterId, endChapterId: row.sourceEndChapterId }
  } else if (row.sourceSelectionMode === 'chapters') {
    let ids: unknown
    try { ids = JSON.parse(row.sourceChapterIdsJson ?? '[]') as unknown }
    catch { fail('locator-corrupt', new SfProjectCopyText("/source_6ade3cc0f2b3752c41ac83a5",'小说章节列表不是合法 JSON')) }
    selection = parseSelection({ mode: 'chapters', chapterIds: ids })
  } else fail('locator-corrupt', new SfProjectCopyText("/source_8564080b38e96b153aba4cc0",'小说 selection locator 不完整'))
  return {
    kind: 'novel',
    sourceWorkId: row.sourceWorkId,
    selection,
    expectedSourceVersionHash: row.sourceVersionHash,
    expectedSourceBoundaryHash: row.sourceBoundaryHash,
  }
}
