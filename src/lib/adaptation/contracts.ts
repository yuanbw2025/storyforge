import { isLangCode } from '../../i18n/catalog'
import { ScreenplayMessageErrorV1, screenplayDiagnosticLabelV1 } from '../../i18n/screenplay-diagnostics'
import type {
  AdaptationBriefV1,
  AdaptationCausalEdgeV1,
  AdaptationDecisionV1,
  AdaptationPlanV1,
  AdaptationProject,
  AdaptationSourceFactV1,
  ComicTargetSpecV1,
  ComicGlobalVisualBibleV1,
  MotionDramaTargetSpecV1,
  ScreenplayTargetSpecV1,
  Work,
} from '../types'
import { effectiveWorkKind } from '../workspace/work-kind'

const MAX_BRIEF_BYTES = 64_000
const MAX_PLAN_BYTES = 128_000
const STABLE_KEY = /^[a-z0-9][a-z0-9._-]{0,95}$/i

function assertText(value: unknown, label: string, max = 4_000): asserts value is string {
  if (typeof value !== 'string' || value.length > max) throw new ScreenplayMessageErrorV1('msg_43b55f76d6', { p0: screenplayDiagnosticLabelV1(label), p1: String(max) })
}

function assertTextArray(value: unknown, label: string, maxItems = 200): asserts value is string[] {
  if (!Array.isArray(value) || value.length > maxItems) throw new ScreenplayMessageErrorV1('msg_6acd02e105', { p0: screenplayDiagnosticLabelV1(label), p1: String(maxItems) })
  value.forEach((item, index) => assertText(item, `${label}[${index}]`, 2_000))
}

function assertExactKeys(value: unknown, label: string, allowed: readonly string[]): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ScreenplayMessageErrorV1('msg_343360ebf9', { p0: screenplayDiagnosticLabelV1(label) })
  const keys = Object.keys(value)
  const unknown = keys.filter(key => !allowed.includes(key))
  const missing = allowed.filter(key => key !== 'id' && !keys.includes(key))
  if (unknown.length) throw new ScreenplayMessageErrorV1('msg_52d2bded3c', { p0: screenplayDiagnosticLabelV1(label), p1: String(unknown.join('、')) })
  if (missing.length) throw new ScreenplayMessageErrorV1('msg_428ab1002a', { p0: screenplayDiagnosticLabelV1(label), p1: String(missing.join('、')) })
}

function assertStableKey(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || !STABLE_KEY.test(value)) throw new ScreenplayMessageErrorV1('msg_2e33836844', { p0: screenplayDiagnosticLabelV1(label) })
}

function assertUniquePortableKeys(value: unknown, label: string, allowEmpty = true): asserts value is string[] {
  assertTextArray(value, label, 500)
  if (!allowEmpty && value.length === 0) throw new ScreenplayMessageErrorV1('msg_887b2f392c', { p0: screenplayDiagnosticLabelV1(label) })
  if (value.some(item => !STABLE_KEY.test(item))) throw new ScreenplayMessageErrorV1('msg_5483797c11', { p0: screenplayDiagnosticLabelV1(label) })
  if (new Set(value).size !== value.length) throw new ScreenplayMessageErrorV1('msg_d97072e821', { p0: screenplayDiagnosticLabelV1(label) })
}

const SHARED_ANALYSIS_KEYS = [
  'id', 'projectId', 'workId', 'adaptationProjectId', 'manifestVersion',
  'stableKey', 'authorStatus', 'createdAt', 'updatedAt',
] as const

function assertSharedAnalysisEnvelope(
  value: Record<string, unknown>,
  label: string,
): void {
  for (const key of ['projectId', 'workId', 'adaptationProjectId', 'manifestVersion', 'createdAt', 'updatedAt'] as const) {
    if (!Number.isInteger(value[key]) || Number(value[key]) <= 0) throw new ScreenplayMessageErrorV1('msg_b5f7173d78', { p0: screenplayDiagnosticLabelV1(label), p1: String(key) })
  }
  if (value.id != null && (!Number.isInteger(value.id) || Number(value.id) <= 0)) throw new ScreenplayMessageErrorV1('msg_00f765fc61', { p0: screenplayDiagnosticLabelV1(label) })
  assertStableKey(value.stableKey, `${label}.stableKey`)
  if (value.authorStatus !== 'confirmed' && value.authorStatus !== 'rejected') throw new ScreenplayMessageErrorV1('msg_3d15a8df0b', { p0: screenplayDiagnosticLabelV1(label) })
}

export function assertAdaptationSourceFactV1(value: unknown): asserts value is AdaptationSourceFactV1 {
  assertExactKeys(value, 'SourceFact', [...SHARED_ANALYSIS_KEYS, 'kind', 'statement', 'subjectKeys', 'sourceUnitKeys', 'confidence'])
  assertSharedAnalysisEnvelope(value, 'SourceFact')
  if (!['event', 'character-state', 'relationship', 'location', 'object', 'motif'].includes(String(value.kind))) {
    throw new ScreenplayMessageErrorV1('msg_b4b20d3457')
  }
  assertText(value.statement, 'SourceFact.statement', 8_000)
  if (!value.statement.trim()) throw new ScreenplayMessageErrorV1('msg_a71afc60f0')
  assertUniquePortableKeys(value.subjectKeys, 'SourceFact.subjectKeys')
  assertUniquePortableKeys(value.sourceUnitKeys, 'SourceFact.sourceUnitKeys', false)
  if (typeof value.confidence !== 'number' || !Number.isFinite(value.confidence) || value.confidence < 0 || value.confidence > 1) {
    throw new ScreenplayMessageErrorV1('msg_3eb4988a81')
  }
}

export function assertAdaptationCausalEdgeV1(value: unknown): asserts value is AdaptationCausalEdgeV1 {
  assertExactKeys(value, 'CausalEdge', [...SHARED_ANALYSIS_KEYS, 'fromFactKey', 'toFactKey', 'relation', 'rationale', 'sourceUnitKeys'])
  assertSharedAnalysisEnvelope(value, 'CausalEdge')
  assertStableKey(value.fromFactKey, 'CausalEdge.fromFactKey')
  assertStableKey(value.toFactKey, 'CausalEdge.toFactKey')
  if (value.fromFactKey === value.toFactKey) throw new ScreenplayMessageErrorV1('msg_24a68c2f0e')
  if (!['cause', 'enables', 'motivates', 'reveals', 'prevents'].includes(String(value.relation))) throw new ScreenplayMessageErrorV1('msg_4f5daf290f')
  assertText(value.rationale, 'CausalEdge.rationale', 8_000)
  if (!value.rationale.trim()) throw new ScreenplayMessageErrorV1('msg_c3da65c37c')
  assertUniquePortableKeys(value.sourceUnitKeys, 'CausalEdge.sourceUnitKeys', false)
}

export function assertAdaptationDecisionV1(value: unknown): asserts value is AdaptationDecisionV1 {
  assertExactKeys(value, 'Decision', [...SHARED_ANALYSIS_KEYS, 'action', 'sourceFactKeys', 'targetKeys', 'rationale'])
  assertSharedAnalysisEnvelope(value, 'Decision')
  if (!['keep', 'cut', 'merge', 'reorder', 'externalize', 'add'].includes(String(value.action))) throw new ScreenplayMessageErrorV1('msg_fc82dd2ff8')
  assertUniquePortableKeys(value.sourceFactKeys, 'Decision.sourceFactKeys', value.action === 'add')
  assertUniquePortableKeys(value.targetKeys, 'Decision.targetKeys')
  assertText(value.rationale, 'Decision.rationale', 8_000)
  if (!value.rationale.trim()) throw new ScreenplayMessageErrorV1('msg_949ca498de')
}

function assertPortableStructuredContent(value: unknown, label: string): void {
  const visit = (item: unknown, path: string) => {
    if (Array.isArray(item)) return item.forEach((entry, index) => visit(entry, `${path}[${index}]`))
    if (!item || typeof item !== 'object') return
    for (const [key, entry] of Object.entries(item as Record<string, unknown>)) {
      if (/^(id|projectId|worldId|workId|chapterId|outlineNodeId|characterId)$/i.test(key)) {
        throw new ScreenplayMessageErrorV1('msg_d92f164c06', { p0: screenplayDiagnosticLabelV1(label), p1: String(path), p2: String(key) })
      }
      visit(entry, `${path}.${key}`)
    }
  }
  visit(value, label)
}

export function assertAdaptationBriefV1(value: AdaptationBriefV1): void {
  if (!value || value.version !== 1) throw new ScreenplayMessageErrorV1('msg_fd65fc396b')
  for (const [key, field] of Object.entries(value)) {
    if (key === 'version') continue
    if (Array.isArray(field)) assertTextArray(field, `Brief.${key}`)
    else assertText(field, `Brief.${key}`)
  }
  assertPortableStructuredContent(value, 'Brief')
  if (JSON.stringify(value).length > MAX_BRIEF_BYTES) throw new ScreenplayMessageErrorV1('msg_04c358839e')
}

export function assertAdaptationPlanV1(value: AdaptationPlanV1): void {
  if (!value || value.version !== 1) throw new ScreenplayMessageErrorV1('msg_b21415a6e9')
  assertText(value.premise, 'Plan.premise', 8_000)
  assertTextArray(value.globalAssumptions, 'Plan.globalAssumptions')
  if (!Array.isArray(value.sections) || value.sections.length === 0 || value.sections.length > 500) {
    throw new ScreenplayMessageErrorV1('msg_b2281218d7')
  }
  const keys = new Set<string>()
  value.sections.forEach((section, index) => {
    if (!section || !/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(section.stableKey)) throw new ScreenplayMessageErrorV1('msg_4bf4f2d614', { p0: String(index) })
    if (keys.has(section.stableKey)) throw new ScreenplayMessageErrorV1('msg_9e3670a323', { p0: String(section.stableKey) })
    keys.add(section.stableKey)
    assertText(section.title, `Plan.sections[${index}].title`, 500)
    assertText(section.summary, `Plan.sections[${index}].summary`, 8_000)
    if (!Number.isInteger(section.order) || section.order < 0) throw new ScreenplayMessageErrorV1('msg_583966dcb3')
    if (section.episodeNumber != null && (!Number.isInteger(section.episodeNumber) || section.episodeNumber <= 0)) throw new ScreenplayMessageErrorV1('msg_b65f30ed71')
    assertTextArray(section.sourceUnitKeys, `Plan.sections[${index}].sourceUnitKeys`, 500)
  })
  assertPortableStructuredContent(value, 'Plan')
  if (JSON.stringify(value).length > MAX_PLAN_BYTES) throw new ScreenplayMessageErrorV1('msg_62c8820b51')
}

export function assertScreenplayTargetSpecV1(spec: ScreenplayTargetSpecV1): void {
  if (!['film', 'series', 'short-drama'].includes(spec.format)) throw new ScreenplayMessageErrorV1('msg_83c4fc68d5')
  if (!isLangCode(spec.language)) throw new ScreenplayMessageErrorV1('unsupportedLanguage')
  if (spec.format === 'film' ? spec.episodeCount !== null : !Number.isInteger(spec.episodeCount) || (spec.episodeCount ?? 0) <= 0) {
    throw new ScreenplayMessageErrorV1('msg_53a1c60498')
  }
  if (!Number.isFinite(spec.targetMinutesPerEpisode) || spec.targetMinutesPerEpisode <= 0 || spec.targetMinutesPerEpisode > 300) {
    throw new ScreenplayMessageErrorV1('msg_abba29ace3')
  }
  if (!['low', 'balanced', 'high'].includes(spec.dialogueDensity)) throw new ScreenplayMessageErrorV1('msg_789617481c')
  if (!['contained', 'standard', 'large'].includes(spec.productionScale)) throw new ScreenplayMessageErrorV1('msg_a60a54fd48')
  const formats = new Set(spec.exportDefaults)
  if (formats.size !== spec.exportDefaults.length || [...formats].some(value => !['fountain', 'fdx', 'pdf'].includes(value))) {
    throw new ScreenplayMessageErrorV1('msg_4f3d19da36')
  }
  Object.entries(spec.titlePage).forEach(([key, value]) => assertText(value, `titlePage.${key}`, 1_000))
}

export function assertComicTargetSpecV1(spec: ComicTargetSpecV1): void {
  if (spec.format !== 'page-comic') throw new ScreenplayMessageErrorV1('msg_ccbb6548e9')
  if (!['ltr', 'rtl'].includes(spec.readingDirection)) throw new ScreenplayMessageErrorV1('msg_7df5925bbe')
  if (!Number.isInteger(spec.chapterCount) || spec.chapterCount <= 0 || spec.chapterCount > 500) throw new ScreenplayMessageErrorV1('msg_a9e021393e')
  if (!Number.isInteger(spec.targetPagesPerChapter) || spec.targetPagesPerChapter <= 0 || spec.targetPagesPerChapter > 500) throw new ScreenplayMessageErrorV1('msg_a58de09e88')
  if (!Number.isFinite(spec.pageSize.width) || !Number.isFinite(spec.pageSize.height) || spec.pageSize.width <= 0 || spec.pageSize.height <= 0) throw new ScreenplayMessageErrorV1('msg_2bdad1b74f')
  if (!['px', 'mm'].includes(spec.pageSize.unit) || spec.pageSize.bleed < 0) throw new ScreenplayMessageErrorV1('msg_2edb910d1b')
  if (![2, 3, 4].includes(spec.renderCandidatesPerPanel)) throw new ScreenplayMessageErrorV1('msg_7d1bb28fc7')
  if (!['color', 'grayscale', 'monochrome'].includes(spec.colorMode)) throw new ScreenplayMessageErrorV1('msg_fc317c67cb')
  assertText(spec.audience, 'comic.audience', 1_000)
  assertText(spec.artStyleBrief, 'comic.artStyleBrief', 8_000)
}

export function assertMotionDramaTargetSpecV1(spec: MotionDramaTargetSpecV1): void {
  if (spec.format !== 'motion-drama' || !isLangCode(spec.language)) throw new ScreenplayMessageErrorV1('msg_59307310de')
  if (!Number.isInteger(spec.episodeCount) || spec.episodeCount < 1 || spec.episodeCount > 200) throw new ScreenplayMessageErrorV1('msg_4299384d3e')
  if (!Number.isInteger(spec.targetSecondsPerEpisode) || spec.targetSecondsPerEpisode < 15 || spec.targetSecondsPerEpisode > 600) throw new ScreenplayMessageErrorV1('msg_c2d1509d4b')
  if (!['9:16', '16:9', '1:1'].includes(spec.aspectRatio)) throw new ScreenplayMessageErrorV1('msg_ef0adad4e2')
  if (!['animated-comic', 'illustrated-motion', 'hybrid'].includes(spec.narrativeMode)) throw new ScreenplayMessageErrorV1('msg_05c27ed729')
  if (!['low', 'balanced', 'high'].includes(spec.dialogueDensity)) throw new ScreenplayMessageErrorV1('msg_0aa7ced80a')
  if (!Array.isArray(spec.providerTargets) || !spec.providerTargets.length || new Set(spec.providerTargets).size !== spec.providerTargets.length || spec.providerTargets.some(value => !['seedance', 'runway', 'ltx', 'generic'].includes(value))) throw new ScreenplayMessageErrorV1('msg_fded16dbcd')
  assertText(spec.audience, 'motionDrama.audience', 1_000)
  assertText(spec.rating, 'motionDrama.rating', 200)
  assertText(spec.artDirection, 'motionDrama.artDirection', 8_000)
}

export function assertComicGlobalVisualBibleV1(value: ComicGlobalVisualBibleV1): void {
  if (!value || value.version !== 1) throw new ScreenplayMessageErrorV1('msg_f6fa603f8b')
  assertText(value.artDirection, 'visualBible.artDirection', 8_000)
  assertText(value.linework, 'visualBible.linework', 4_000)
  assertText(value.lighting, 'visualBible.lighting', 4_000)
  assertText(value.periodAndMaterials, 'visualBible.periodAndMaterials', 4_000)
  for (const [label, values] of [['palette', value.palette], ['cameraLanguage', value.cameraLanguage], ['prohibitedDepictions', value.prohibitedDepictions]] as const) {
    if (!Array.isArray(values) || values.length > 100 || values.some(item => typeof item !== 'string' || !item.trim() || item.length > 1_000)) throw new ScreenplayMessageErrorV1('msg_a05ba4cf41', { p0: screenplayDiagnosticLabelV1(label) })
  }
}

export function assertAdaptationProjectInvariant(root: AdaptationProject, targetWork?: Work, sourceWork?: Work | null): void {
  if (root.medium === 'screenplay') assertScreenplayTargetSpecV1(root.targetSpec)
  else if (root.medium === 'comic') assertComicTargetSpecV1(root.targetSpec)
  else assertMotionDramaTargetSpecV1(root.targetSpec)
  if (!Number.isInteger(root.activeSourceManifestVersion) || root.activeSourceManifestVersion <= 0) throw new ScreenplayMessageErrorV1('msg_0756b0549c')
  if (!/^[a-f0-9]{64}$/i.test(root.activeSourceManifestHash)) throw new ScreenplayMessageErrorV1('msg_52fa1f2959')
  if (!Number.isInteger(root.revision) || root.revision <= 0) throw new ScreenplayMessageErrorV1('msg_5f23acfb20')
  if (root.lineageMode === 'linked' && root.sourceWorkId == null && sourceWork !== null) throw new ScreenplayMessageErrorV1('msg_8274ef011e')
  if (root.lineageMode === 'detached' && (root.sourceWorkId != null || root.sourceOutlineRootId != null || root.sourceStartChapterId != null || root.sourceEndChapterId != null)) {
    throw new ScreenplayMessageErrorV1('msg_374772510b')
  }
  if (root.sourceSelectionMode === 'entire-work' || root.sourceSelectionMode === 'chapters') {
    if (root.sourceOutlineRootId != null || root.sourceStartChapterId != null || root.sourceEndChapterId != null) throw new ScreenplayMessageErrorV1('msg_7746a6e25f')
  } else if (root.sourceSelectionMode === 'outline-subtree') {
    if (root.lineageMode === 'linked' && root.sourceWorkId != null && root.sourceOutlineRootId == null) throw new ScreenplayMessageErrorV1('msg_d9b507f754')
    if (root.sourceStartChapterId != null || root.sourceEndChapterId != null) throw new ScreenplayMessageErrorV1('msg_f5366e231d')
  } else if (root.sourceSelectionMode === 'chapter-range') {
    const missingEndpoint = root.sourceStartChapterId == null || root.sourceEndChapterId == null
    if (root.lineageMode === 'linked' && root.sourceWorkId != null && missingEndpoint) throw new ScreenplayMessageErrorV1('msg_0671c5fdc7')
    if (root.sourceOutlineRootId != null) throw new ScreenplayMessageErrorV1('msg_bb664995ad')
  } else {
    throw new ScreenplayMessageErrorV1('msg_646bf429f4')
  }
  if (root.brief) assertAdaptationBriefV1(root.brief)
  if (root.plan) assertAdaptationPlanV1(root.plan)
  if (targetWork && (targetWork.id !== root.workId || effectiveWorkKind(targetWork) !== root.medium)) throw new ScreenplayMessageErrorV1('msg_8fc3d5d0bb')
  if (sourceWork && (sourceWork.id !== root.sourceWorkId || effectiveWorkKind(sourceWork) !== 'novel')) throw new ScreenplayMessageErrorV1('msg_c075c2ab6d')
}
