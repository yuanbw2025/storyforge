import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { revalidateWorldSourcePurposeV1 } from '../world-engine/source-purpose-actions'
import { type WorldSourcePurposeProofV1 } from '../world-engine/source-purpose-contract'
import { db } from '../db/schema'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import { byOutlineOrderThenId } from '../outline/canonical-outline-walk'
import {
  acceptTextOpenWorldSourcePinBundleArtifactsV1,
  readAcceptedBuildArtifacts,
} from '../product-production/artifact-store'
import {
  canonicalProductProductionJsonV2,
  hashProductProductionValueV2,
  isSha256Hash,
} from '../product-production/hash'
import { openWorldSemanticResourceCatalogV1 } from '../context-gateway/world-release-client'
import {
  listWorldReferenceCatalogV1,
  portableWorldReferenceV1,
  validatePortableWorldReferenceV1,
} from '../world-engine/world-reference'
import { countWords, htmlToPlainText } from '../utils/html'
import { effectiveWorkKind } from '../workspace/work-kind'
import { WORLD_CAPABILITY_AREAS } from '../registry/types'
import {
  assertRecordInScope,
  getTableSpec,
  readOwnedRows,
  resolveScope,
} from '../workspace/scope'
import type {
  AdaptationSourceSelectionV1,
  Chapter,
  OutlineNode,
  ProductBuildArtifactRecordV1,
  StoryCore,
  TextOpenWorldSourceAuthorizationV1,
  TextOpenWorldSourceKindV1,
  TextOpenWorldSourcePermissionV1,
  TextOpenWorldSourcePinBundleV1,
  TextOpenWorldSourcePinSourceV1,
  TextOpenWorldSourcePinUnitKindV1,
  TextOpenWorldSourcePinUnitRefV1,
  TextOpenWorldSourcePinUnitV1,
  TextOpenWorldSourcePinV1,
  TextOpenWorldSourceRightsBasisV1,
  TextOpenWorldNovelSourceSnapshotPreviewV1,
  WorkspaceScope,
  WorldReferenceV1,
} from '../types'

const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const MAX_SOURCE_UNIT_CHARS = 200_000
const WORLD_PERMISSIONS: TextOpenWorldSourcePermissionV1[] = [
  'derive-text-open-world',
  'read-world-release-catalog',
  'read-world-release-original',
]
const NOVEL_PERMISSIONS: TextOpenWorldSourcePermissionV1[] = [
  'derive-text-open-world',
  'freeze-product-private-novel',
  'read-frozen-novel',
]

export interface TextOpenWorldSourceAuthorizationInputV1 {
  productInstanceKey: string
  briefRevision: number
  briefHash: string
  authorStartRevision: number
  authorizationNonce: string
  rightsBasis: TextOpenWorldSourceRightsBasisV1
  rightsNote?: string
  authorizedAt: number
}

export type TextOpenWorldWorldSourceSelectionV1 =
  | { mode: 'entire-release' }
  | { mode: 'selected-resources'; resourceKeys: string[] }

interface NovelSourceTextUnitV1 {
  kind: Exclude<TextOpenWorldSourcePinUnitKindV1, 'world-resource'>
  label: string
  text: string
}

type SourceUnitIdentityInputV1 = Pick<
  TextOpenWorldSourcePinUnitRefV1,
  | 'unitKey'
  | 'kind'
  | 'order'
  | 'partIndex'
  | 'partCount'
  | 'readDepth'
  | 'sourceResourceKey'
  | 'sourceArea'
  | 'sourceResourceKind'
  | 'label'
  | 'sourceContentHash'
  | 'charCount'
  | 'wordCount'
>

interface PreparedNovelSourceChunkV1 extends SourceUnitIdentityInputV1 {
  label: string
  contentText: string
  charCount: number
  wordCount: number
}

interface PreparedNovelSourceSnapshotInternalV1 {
  scope: WorkspaceScope
  source: Extract<TextOpenWorldSourcePinSourceV1, { kind: 'novel' }>
  sourceVersionHash: string
  sourceBoundaryHash: string
  chunks: PreparedNovelSourceChunkV1[]
  preview: TextOpenWorldNovelSourceSnapshotPreviewV1
}

export interface TextOpenWorldNovelSourceCasWitnessV1 {
  schema: 'storyforge.text-open-world-novel-source-cas-witness'
  version: 1
  projectId: number
  worldId: number
  workId: number
  selectionJson: string
  sourceVersionHash: string
  sourceBoundaryHash: string
  /** Ephemeral, process-local proof. It is never persisted or exposed to UI. */
  rawReadSetJson: string
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_2c702b6d0ea610ea0fb08822", `[text-open-world-source-pin] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_af199aad8ee00832bda97497",`${sfDetailP02} 字段不精确`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

function stableKey(value: string, label: string | SfProjectCopyFragment): string {
  const normalized = value.trim()
  if (!STABLE_KEY.test(normalized)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP03} 不是稳定 key`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return normalized
}

function nonEmptyText(value: string, label: string | SfProjectCopyFragment, maximum = 10_000): string {
  const normalized = value.trim().normalize('NFC')
  if (!normalized || normalized.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP04} 为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}

function timestamp(value: number, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value) || value < 0) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0d978b750adbb27c6b725286",`${sfDetailP05} 不是合法时间`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}

function positiveInteger(value: number, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value) || value < 1) fail(((sfDetailP06)=>new SfProjectCopyText("/source_297411e126a7e0d1e12ac064",`${sfDetailP06} 必须是正整数`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value
}

function uniqueSorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort()
}

function expectedPermissions(kind: TextOpenWorldSourceKindV1): TextOpenWorldSourcePermissionV1[] {
  return kind === 'world-release' ? [...WORLD_PERMISSIONS] : [...NOVEL_PERMISSIONS]
}

function splitSourceText(value: string): string[] {
  const text = value.trim().normalize('NFC')
  if (!text) return []
  const parts: string[] = []
  for (let offset = 0; offset < text.length;) {
    let end = Math.min(text.length, offset + MAX_SOURCE_UNIT_CHARS)
    const code = text.charCodeAt(end - 1)
    if (end < text.length && code >= 0xD800 && code <= 0xDBFF) end -= 1
    parts.push(text.slice(offset, end))
    offset = end
  }
  return parts
}

function sourceUnitArtifactKey(order: number): string {
  return order === 0
    ? 'text-open-world.source-pin-unit'
    : `text-open-world.source-pin-unit.${String(order + 1).padStart(5, '0')}`
}

function unitRef(
  payload: TextOpenWorldSourcePinUnitV1,
  artifactContentHash: string,
): TextOpenWorldSourcePinUnitRefV1 {
  return {
    unitKey: payload.unitKey,
    artifactKey: payload.artifactKey,
    artifactContentHash,
    kind: payload.kind,
    label: payload.label,
    order: payload.order,
    partIndex: payload.partIndex,
    partCount: payload.partCount,
    readDepth: payload.readDepth,
    sourceResourceKey: payload.sourceResourceKey,
    sourceArea: payload.sourceArea,
    sourceResourceKind: payload.sourceResourceKind,
    sourceContentHash: payload.sourceContentHash,
    charCount: payload.charCount,
    wordCount: payload.wordCount,
  }
}

function sourceUnitIdentity(ref: SourceUnitIdentityInputV1): unknown {
  return {
    unitKey: ref.unitKey,
    kind: ref.kind,
    order: ref.order,
    partIndex: ref.partIndex,
    partCount: ref.partCount,
    readDepth: ref.readDepth,
    sourceResourceKey: ref.sourceResourceKey,
    sourceArea: ref.sourceArea,
    sourceResourceKind: ref.sourceResourceKind,
    label: ref.label,
    sourceContentHash: ref.sourceContentHash,
    charCount: ref.charCount,
    wordCount: ref.wordCount,
  }
}

async function sourceBoundaryHash(input: {
  sourceVersionHash: string
  source: TextOpenWorldSourcePinSourceV1
  units: readonly SourceUnitIdentityInputV1[]
}): Promise<string> {
  return hashProductProductionValueV2({
    sourceVersionHash: input.sourceVersionHash,
    source: input.source,
    units: input.units.map(sourceUnitIdentity),
  })
}

async function readEvidenceHash(input: TextOpenWorldSourcePinV1['readEvidence'], units: TextOpenWorldSourcePinUnitRefV1[]): Promise<string> {
  return hashProductProductionValueV2({
    method: input.method,
    readDepth: input.readDepth,
    unitCount: input.unitCount,
    totalChars: input.totalChars,
    totalWords: input.totalWords,
    capturedAt: input.capturedAt,
    units: units.map(sourceUnitIdentity),
  })
}

async function createAuthorization(input: {
  sourceKind: TextOpenWorldSourceKindV1
  sourceVersionHash: string
  sourceBoundaryHash: string
  authorization: TextOpenWorldSourceAuthorizationInputV1
}): Promise<TextOpenWorldSourceAuthorizationV1> {
  const productInstanceKey = stableKey(input.authorization.productInstanceKey, 'productInstanceKey')
  positiveInteger(input.authorization.briefRevision, 'briefRevision')
  positiveInteger(input.authorization.authorStartRevision, 'authorStartRevision')
  if (!isSha256Hash(input.authorization.briefHash)) fail(new SfProjectCopyText("/source_ad5494c8f9d6c5880755e64e",'briefHash 必须是 SHA-256'))
  const nonce = nonEmptyText(input.authorization.authorizationNonce, 'authorizationNonce', 500)
  if (!['author-owned', 'licensed', 'public-domain'].includes(input.authorization.rightsBasis)) {
    fail(new SfProjectCopyText("/source_e5636ca1b42905650c77ef70",'rightsBasis 未被允许'))
  }
  const rightsNote = (input.authorization.rightsNote ?? '').trim().normalize('NFC')
  if (rightsNote.length > 2_000) fail(new SfProjectCopyText("/source_1f0da10324cffd7b81a4e7bc",'rightsNote 过长'))
  const authorizedAt = timestamp(input.authorization.authorizedAt, 'authorizedAt')
  const authorizationNonceHash = await hashProductProductionValueV2({
    nonce,
    productInstanceKey,
    sourceKind: input.sourceKind,
    sourceVersionHash: input.sourceVersionHash,
    sourceBoundaryHash: input.sourceBoundaryHash,
    briefRevision: input.authorization.briefRevision,
    authorStartRevision: input.authorization.authorStartRevision,
  })
  const body: Omit<TextOpenWorldSourceAuthorizationV1, 'authorizationHash'> = {
    schema: 'storyforge.text-open-world-source-authorization',
    version: 1,
    productInstanceKey,
    sourceKind: input.sourceKind,
    sourceVersionHash: input.sourceVersionHash,
    sourceBoundaryHash: input.sourceBoundaryHash,
    briefRevision: input.authorization.briefRevision,
    briefHash: input.authorization.briefHash,
    authorStartRevision: input.authorization.authorStartRevision,
    authorizationNonceHash,
    rightsBasis: input.authorization.rightsBasis,
    rightsNote,
    permissions: expectedPermissions(input.sourceKind),
    authorizedAt,
  }
  return { ...body, authorizationHash: await hashProductProductionValueV2(body) }
}

async function createPin(input: {
  productInstanceKey: string
  sourceVersionHash: string
  sourceBoundaryHash: string
  source: TextOpenWorldSourcePinSourceV1
  units: TextOpenWorldSourcePinBundleV1['units']
  authorization: TextOpenWorldSourceAuthorizationV1
  method: TextOpenWorldSourcePinV1['readEvidence']['method']
  readDepth: TextOpenWorldSourcePinV1['readEvidence']['readDepth']
  createdAt: number
}): Promise<TextOpenWorldSourcePinV1> {
  const refs = input.units.map(item => unitRef(item.payload, item.artifactContentHash))
  const totals = refs.reduce((result, item) => ({
    chars: result.chars + item.charCount,
    words: result.words + item.wordCount,
  }), { chars: 0, words: 0 })
  const evidenceBase: Omit<TextOpenWorldSourcePinV1['readEvidence'], 'evidenceHash'> = {
    method: input.method,
    readDepth: input.readDepth,
    unitCount: refs.length,
    totalChars: totals.chars,
    totalWords: totals.words,
    capturedAt: input.createdAt,
  }
  const readEvidence = {
    ...evidenceBase,
    evidenceHash: await readEvidenceHash({ ...evidenceBase, evidenceHash: '' }, refs),
  }
  const body: Omit<TextOpenWorldSourcePinV1, 'pinHash'> = {
    schema: 'storyforge.text-open-world-source-pin',
    version: 1,
    canonicalJsonVersion: 2,
    productType: 'text-open-world',
    productInstanceKey: input.productInstanceKey,
    sourceKind: input.source.kind,
    sourceVersionHash: input.sourceVersionHash,
    sourceBoundaryHash: input.sourceBoundaryHash,
    source: input.source,
    authorization: input.authorization,
    units: refs,
    readEvidence,
    createdAt: input.createdAt,
  }
  return { ...body, pinHash: await hashProductProductionValueV2(body) }
}

function orderedOutlineNodes(nodes: OutlineNode[]): OutlineNode[] {
  const byId = new Map(nodes.flatMap(node => node.id == null ? [] : [[node.id, node]]))
  const children = new Map<number | null, OutlineNode[]>()
  for (const node of nodes) {
    if (node.id == null) fail(new SfProjectCopyText("/source_8c72c40e7ee36105afbf353f",'小说大纲存在无 ID 节点'))
    const parent = node.parentId != null && byId.has(node.parentId) ? node.parentId : null
    const list = children.get(parent) ?? []
    list.push(node)
    children.set(parent, list)
  }
  for (const rows of children.values()) rows.sort(byOutlineOrderThenId)
  const ordered: OutlineNode[] = []
  const visiting = new Set<number>()
  const visited = new Set<number>()
  const walk = (node: OutlineNode) => {
    if (node.id == null) return
    if (visiting.has(node.id)) fail(new SfProjectCopyText("/source_0f79febe4fb2759f419d0c13",'小说大纲存在循环'))
    if (visited.has(node.id)) return
    visiting.add(node.id)
    ordered.push(node)
    for (const child of children.get(node.id) ?? []) walk(child)
    visiting.delete(node.id)
    visited.add(node.id)
  }
  for (const root of children.get(null) ?? []) walk(root)
  for (const node of [...nodes].sort(byOutlineOrderThenId)) if (node.id != null && !visited.has(node.id)) walk(node)
  return ordered
}

function descendants(rootId: number, nodes: OutlineNode[]): Set<number> {
  const byId = new Map(nodes.flatMap(node => node.id == null ? [] : [[node.id, node]]))
  if (!byId.has(rootId)) fail(new SfProjectCopyText("/source_0793f5e16ac233a7369bbbd2",'小说来源大纲子树根不存在'))
  const children = new Map<number, number[]>()
  for (const node of nodes) {
    if (node.id == null || node.parentId == null) continue
    const list = children.get(node.parentId) ?? []
    list.push(node.id)
    children.set(node.parentId, list)
  }
  const output = new Set<number>()
  const visiting = new Set<number>()
  const walk = (id: number) => {
    if (visiting.has(id)) fail(new SfProjectCopyText("/source_0f79febe4fb2759f419d0c13",'小说大纲存在循环'))
    if (output.has(id)) return
    visiting.add(id)
    output.add(id)
    for (const child of children.get(id) ?? []) walk(child)
    visiting.delete(id)
  }
  walk(rootId)
  return output
}

function selectedNovelRows(input: {
  selection: AdaptationSourceSelectionV1
  outlines: OutlineNode[]
  chapters: Chapter[]
}): { outlines: OutlineNode[]; chapters: Chapter[]; label: string } {
  const canonical = resolveCanonicalChapterSequence(input.outlines, input.chapters)
  if (canonical.anomalies.some(item => item.kind === 'outline-cycle')) fail(new SfProjectCopyText("/source_0f79febe4fb2759f419d0c13",'小说大纲存在循环'))
  if (canonical.anomalies.some(item => item.kind === 'duplicate-chapter-mapping')) {
    fail(new SfProjectCopyText("/source_7a5e1d68d4cee169fa1a313e",'同一大纲节点绑定多个章节，必须先整理小说章序'))
  }
  const ordered = orderedOutlineNodes(input.outlines)
  const chapterIds = canonical.sequence.flatMap(item => item.chapter.id == null ? [] : [item.chapter.id])
  let selectedChapterIds: number[]
  let selectedOutlineIds: Set<number>
  let label: string
  if (input.selection.mode === 'entire-work') {
    selectedChapterIds = chapterIds
    selectedOutlineIds = new Set(ordered.map(item => item.id!))
    label = '整部小说'
  } else if (input.selection.mode === 'outline-subtree') {
    const rootId = input.selection.outlineNodeId
    selectedOutlineIds = descendants(rootId, input.outlines)
    selectedChapterIds = canonical.sequence
      .filter(item => item.outlineNode?.id != null && selectedOutlineIds.has(item.outlineNode.id))
      .map(item => item.chapter.id!)
    label = `大纲子树：${input.outlines.find(item => item.id === rootId)!.title}`
  } else if (input.selection.mode === 'chapter-range') {
    const start = chapterIds.indexOf(input.selection.startChapterId)
    const end = chapterIds.indexOf(input.selection.endChapterId)
    if (start < 0 || end < 0 || start > end) fail(new SfProjectCopyText("/source_118906b8e017f0a4cfa588e5",'小说章节范围不存在或顺序非法'))
    selectedChapterIds = chapterIds.slice(start, end + 1)
    selectedOutlineIds = new Set()
    label = `章节范围：${start + 1}-${end + 1}`
  } else {
    if (!input.selection.chapterIds.length
      || new Set(input.selection.chapterIds).size !== input.selection.chapterIds.length) {
      fail(new SfProjectCopyText("/source_1c19966055b388a298b624b0",'小说章节选择为空或重复'))
    }
    const requested = new Set(input.selection.chapterIds)
    selectedChapterIds = chapterIds.filter(id => requested.has(id))
    if (selectedChapterIds.length !== requested.size) fail(new SfProjectCopyText("/source_a34017972654e710c73bcd71",'小说章节选择包含越界 ID'))
    selectedOutlineIds = new Set()
    label = `指定章节：${selectedChapterIds.length}章`
  }
  const chapterSet = new Set(selectedChapterIds)
  const outlineById = new Map(input.outlines.flatMap(item => item.id == null ? [] : [[item.id, item]]))
  for (const entry of canonical.sequence) {
    if (entry.chapter.id == null || !chapterSet.has(entry.chapter.id)) continue
    let outlineId: number | null = entry.outlineNode?.id ?? null
    const visited = new Set<number>()
    while (outlineId != null && !visited.has(outlineId)) {
      visited.add(outlineId)
      selectedOutlineIds.add(outlineId)
      outlineId = outlineById.get(outlineId)?.parentId ?? null
    }
  }
  return {
    outlines: ordered.filter(item => selectedOutlineIds.has(item.id!)),
    chapters: canonical.sequence
      .filter(item => item.chapter.id != null && chapterSet.has(item.chapter.id))
      .map(item => item.chapter),
    label,
  }
}

function novelTextUnits(input: {
  title: string
  description: string
  genres: string[]
  storyCores: StoryCore[]
  outlines: OutlineNode[]
  chapters: Chapter[]
}): NovelSourceTextUnitV1[] {
  const units: NovelSourceTextUnitV1[] = [{
    kind: 'work-metadata',
    label: input.title,
    text: [
      '# 作品',
      `标题：${input.title}`,
      input.description ? `简介：${input.description}` : '',
      input.genres.length ? `题材：${input.genres.join('、')}` : '',
    ].filter(Boolean).join('\n'),
  }]
  for (const [index, core] of [...input.storyCores]
    .sort((left, right) => (left.id ?? 0) - (right.id ?? 0)).entries()) {
    units.push({
      kind: 'story-core',
      label: core.logline?.trim() || `故事核心${index + 1}`,
      text: [
        '# 故事核心',
        core.logline ? `一句话故事：${core.logline}` : '',
        `主题：${core.theme}`,
        `核心冲突：${core.centralConflict}`,
        `情节模式：${core.plotPattern}`,
        core.concept ? `概念：${core.concept}` : '',
        core.mainPlot ? `主线：${core.mainPlot}` : '',
        core.subPlots ? `支线：${core.subPlots}` : '',
      ].filter(Boolean).join('\n'),
    })
  }
  for (const outline of input.outlines) {
    units.push({
      kind: 'outline-node',
      label: outline.title,
      text: ['# 大纲节点', `类型：${outline.type}`, `标题：${outline.title}`, outline.summary]
        .filter(Boolean).join('\n'),
    })
  }
  for (const chapter of input.chapters) {
    const body = htmlToPlainText(chapter.content || '').trim()
    units.push({
      kind: 'chapter',
      label: chapter.title,
      text: [
        '# 章节',
        `标题：${chapter.title}`,
        chapter.summary ? `摘要：${chapter.summary}` : '',
        '正文：',
        body,
      ].filter(Boolean).join('\n'),
    })
  }
  return units.filter(item => item.text.trim())
}

async function prepareNovelSourceChunksV1(
  units: NovelSourceTextUnitV1[],
): Promise<PreparedNovelSourceChunkV1[]> {
  const expanded = units.flatMap(unit => {
    const parts = splitSourceText(unit.text)
    return parts.map((contentText, index) => ({
      unit,
      contentText,
      partIndex: index + 1,
      partCount: parts.length,
    }))
  })
  if (!expanded.length) {
    fail(new SfProjectCopyText("/source_b58e647b3159383841552725",'小说冻结单元不能为空'))
  }
  const chunks: PreparedNovelSourceChunkV1[] = []
  for (const [order, item] of expanded.entries()) chunks.push({
      unitKey: `source.novel.${String(order + 1).padStart(5, '0')}`,
      kind: item.unit.kind,
      label: item.partCount === 1 ? item.unit.label : `${item.unit.label}（${item.partIndex}/${item.partCount}）`,
      order,
      partIndex: item.partIndex,
      partCount: item.partCount,
      readDepth: 'full',
      sourceResourceKey: null,
      sourceArea: null,
      sourceResourceKind: null,
      sourceContentHash: await hashProductProductionValueV2(item.contentText),
      contentText: item.contentText,
      charCount: item.contentText.length,
      wordCount: countWords(item.contentText),
    })
  return chunks
}

async function buildNovelUnitArtifacts(input: {
  productInstanceKey: string
  chunks: PreparedNovelSourceChunkV1[]
  capturedAt: number
}): Promise<TextOpenWorldSourcePinBundleV1['units']> {
  const units: TextOpenWorldSourcePinBundleV1['units'] = []
  for (const item of input.chunks) {
    const artifactKey = sourceUnitArtifactKey(item.order)
    const payload: TextOpenWorldSourcePinUnitV1 = {
      schema: 'storyforge.text-open-world-source-pin-unit',
      version: 1,
      productInstanceKey: input.productInstanceKey,
      sourceKind: 'novel',
      unitKey: item.unitKey,
      artifactKey,
      kind: item.kind,
      label: item.label,
      order: item.order,
      partIndex: item.partIndex,
      partCount: item.partCount,
      readDepth: 'full',
      sourceResourceKey: null,
      sourceArea: null,
      sourceResourceKind: null,
      sourceContentHash: item.sourceContentHash,
      contentText: item.contentText,
      charCount: item.charCount,
      wordCount: item.wordCount,
      capturedAt: input.capturedAt,
    }
    units.push({ payload, artifactContentHash: await hashProductProductionValueV2(payload) })
  }
  return units
}

async function prepareNovelSourceSnapshotInternalV1(input: {
  sourceScope: WorkspaceScope
  selection: AdaptationSourceSelectionV1
}): Promise<PreparedNovelSourceSnapshotInternalV1> {
  const scope = await resolveScope({ scope: input.sourceScope })
  const sourceWork = await db.works.get(scope.workId)
  if (!sourceWork || sourceWork.projectId !== scope.projectId
    || sourceWork.worldId !== scope.worldId || effectiveWorkKind(sourceWork) !== 'novel') {
    fail(new SfProjectCopyText("/source_2b88a2124ba0a5f92adf2d8c",'来源 scope 不是有效小说 Work'))
  }
  const [outlines, chapters, storyCores] = await Promise.all([
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<StoryCore>(scope, 'storyCores', { owner: 'work' }),
  ])
  const selected = selectedNovelRows({ selection: input.selection, outlines, chapters })
  const textUnits = novelTextUnits({
    title: sourceWork.title,
    description: sourceWork.description,
    genres: sourceWork.genres,
    storyCores,
    outlines: selected.outlines,
    chapters: selected.chapters,
  })
  const chapterPreviews = selected.chapters.map((chapter, order) => {
    if (chapter.id == null) fail(new SfProjectCopyText("/source_1f04195fa7312740a7815b3a",'小说选择存在无 ID 章节'))
    const plain = htmlToPlainText(chapter.content || '').trim()
    return {
      id: chapter.id,
      outlineNodeId: chapter.outlineNodeId,
      title: chapter.title,
      order,
      wordCount: countWords(plain),
      hasContent: Boolean(plain),
    }
  })
  const outlinePreviews = selected.outlines.map(outline => {
    if (outline.id == null) fail(new SfProjectCopyText("/source_acee9f87324ea9cd310156dc",'小说选择存在无 ID 大纲'))
    return {
      id: outline.id,
      parentId: outline.parentId,
      type: outline.type,
      title: outline.title,
      order: outline.order,
    }
  })
  const hasFullText = chapterPreviews.some(chapter => chapter.hasContent)
  const hasOutline = selected.outlines.some(outline => outline.summary.trim())
    || storyCores.some(core => core.centralConflict.trim() || core.theme.trim())
  if (!hasFullText && !hasOutline) fail(new SfProjectCopyText("/source_251a280b1b12b90527fc3bed",'小说选择没有正文或有效故事/大纲内容'))
  const chunks = await prepareNovelSourceChunksV1(textUnits)
  const sourceUpdatedAt = Math.max(
    sourceWork.updatedAt,
    ...selected.outlines.map(item => item.updatedAt),
    ...selected.chapters.map(item => item.updatedAt),
    ...storyCores.map(item => item.updatedAt),
  )
  const sourceVersionHash = await hashProductProductionValueV2({
    workCode: sourceWork.code,
    selectionMode: input.selection.mode,
    units: chunks.map(sourceUnitIdentity),
  })
  const source: Extract<TextOpenWorldSourcePinSourceV1, { kind: 'novel' }> = {
    kind: 'novel',
    workCode: stableKey(sourceWork.code, 'workCode'),
    workTitle: nonEmptyText(sourceWork.title, 'workTitle', 500),
    snapshotVersion: 1,
    sourceUpdatedAt,
    sourceContentHash: sourceVersionHash,
    coverage: hasFullText ? 'full-text' : 'outline-only',
    selection: {
      mode: input.selection.mode,
      label: selected.label,
      selectedChapterCount: selected.chapters.length,
      selectedOutlineCount: selected.outlines.length,
    },
  }
  const sourceBoundaryHashValue = await sourceBoundaryHash({
    sourceVersionHash,
    source,
    units: chunks,
  })
  return {
    scope,
    source,
    sourceVersionHash,
    sourceBoundaryHash: sourceBoundaryHashValue,
    chunks,
    preview: {
      schema: 'storyforge.text-open-world-novel-source-snapshot-preview',
      version: 1,
      sourceKind: 'novel',
      workCode: source.workCode,
      workTitle: source.workTitle,
      sourceUpdatedAt,
      sourceVersionHash,
      sourceBoundaryHash: sourceBoundaryHashValue,
      coverage: source.coverage,
      selection: structuredClone(source.selection),
      outlines: outlinePreviews,
      chapters: chapterPreviews,
      storyCoreCount: storyCores.length,
      writtenChapterCount: chapterPreviews.filter(chapter => chapter.hasContent).length,
      totalWordCount: chapterPreviews.reduce((total, chapter) => total + chapter.wordCount, 0),
      sourceUnitCount: chunks.length,
    },
  }
}

async function novelSourceRawReadSetJsonV1(scope: WorkspaceScope): Promise<string> {
  const sourceWork = await db.works.get(scope.workId)
  if (!sourceWork || sourceWork.projectId !== scope.projectId
    || sourceWork.worldId !== scope.worldId || effectiveWorkKind(sourceWork) !== 'novel') {
    fail(new SfProjectCopyText("/source_2b88a2124ba0a5f92adf2d8c",'来源 scope 不是有效小说 Work'))
  }
  const [outlines, chapters, storyCores] = await Promise.all([
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<StoryCore>(scope, 'storyCores', { owner: 'work' }),
  ])
  const byId = <T extends { id?: number }>(rows: T[]) => [...rows]
    .sort((left, right) => (left.id ?? -1) - (right.id ?? -1))
    .map(row => ({ ...row, id: row.id ?? null }))
  const stripUndefined = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(stripUndefined)
    if (value != null && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value as Record<string, unknown>)
        .filter(([, child]) => child !== undefined)
        .map(([key, child]) => [key, stripUndefined(child)]))
    }
    return value
  }
  return canonicalProductProductionJsonV2(stripUndefined({
    work: { ...sourceWork, id: sourceWork.id ?? null },
    outlines: byId(outlines),
    chapters: byId(chapters),
    storyCores: byId(storyCores),
  }))
}

/**
 * Builds an ephemeral exact-row witness outside the command transaction. The
 * final authorization transaction only re-reads and byte-compares these rows;
 * it never repeats hundreds of WebCrypto hashes while holding IndexedDB locks.
 */
export async function createTextOpenWorldNovelSourceCasWitnessV1(input: {
  sourceScope: WorkspaceScope
  selection: AdaptationSourceSelectionV1
  expectedSourceVersionHash: string
  expectedSourceBoundaryHash: string
}): Promise<TextOpenWorldNovelSourceCasWitnessV1> {
  const scope = await resolveScope({ scope: input.sourceScope })
  const before = await novelSourceRawReadSetJsonV1(scope)
  const snapshot = await prepareNovelSourceSnapshotInternalV1({
    sourceScope: scope,
    selection: input.selection,
  })
  const after = await novelSourceRawReadSetJsonV1(scope)
  if (before !== after
    || snapshot.sourceVersionHash !== input.expectedSourceVersionHash
    || snapshot.sourceBoundaryHash !== input.expectedSourceBoundaryHash) {
    fail(new SfProjectCopyText("/source_bc14fd2c444162d6efca7a21",'小说来源在授权见证生成期间变化'))
  }
  return {
    schema: 'storyforge.text-open-world-novel-source-cas-witness',
    version: 1,
    projectId: scope.projectId,
    worldId: scope.worldId,
    workId: scope.workId,
    selectionJson: canonicalProductProductionJsonV2(input.selection),
    sourceVersionHash: snapshot.sourceVersionHash,
    sourceBoundaryHash: snapshot.sourceBoundaryHash,
    rawReadSetJson: after,
  }
}

export async function assertTextOpenWorldNovelSourceCasWitnessCurrentV1(input: {
  scope: WorkspaceScope
  selection: AdaptationSourceSelectionV1
  witness: TextOpenWorldNovelSourceCasWitnessV1
}): Promise<void> {
  const { scope, witness } = input
  if (witness.schema !== 'storyforge.text-open-world-novel-source-cas-witness'
    || witness.version !== 1 || witness.projectId !== scope.projectId
    || witness.worldId !== scope.worldId || witness.workId !== scope.workId
    || witness.selectionJson !== canonicalProductProductionJsonV2(input.selection)
    || !isSha256Hash(witness.sourceVersionHash)
    || !isSha256Hash(witness.sourceBoundaryHash)
    || await novelSourceRawReadSetJsonV1(scope) !== witness.rawReadSetJson) {
    fail(new SfProjectCopyText("/source_65d7dd29186ae6a29b427e16",'小说来源在原子授权边界已经变化'))
  }
}

/** Prepare the exact immutable identity later used by formal freeze without
 * persisting anything or returning the internally read novel text. */
export async function prepareTextOpenWorldNovelSourceSnapshotV1(input: {
  sourceScope: WorkspaceScope
  selection: AdaptationSourceSelectionV1
}): Promise<TextOpenWorldNovelSourceSnapshotPreviewV1> {
  const prepared = await prepareNovelSourceSnapshotInternalV1(input)
  return structuredClone(prepared.preview)
}

/** Opaque transaction capability for the product-private novel source CAS. */
export function textOpenWorldNovelSourceTransactionTablesV1() {
  return ['works', 'outlineNodes', 'chapters', 'storyCores'].map(name => getTableSpec(name).table)
}

async function resolveExpectedWorldReleaseHashV1(input: {
  scope: WorkspaceScope
  localReleaseRecordId: number
  authorization: TextOpenWorldSourceAuthorizationInputV1
  expectedReleaseHash?: string
}): Promise<string> {
  if (input.expectedReleaseHash != null) {
    if (!isSha256Hash(input.expectedReleaseHash)) fail(new SfProjectCopyText("/source_6301cc778c43a58257c8913a",'expectedReleaseHash 非法'))
    return input.expectedReleaseHash
  }

  // The production executor predates the creator-source handoff contract. Its
  // authorized Brief is nevertheless an immutable compare-and-swap witness,
  // so derive the expected release identity from that row instead of silently
  // trusting whatever currently occupies the local release id.
  const productInstanceKey = stableKey(
    input.authorization.productInstanceKey,
    'productInstanceKey',
  )
  const production = await db.productProductions
    .where('[workId+productionKey]')
    .equals([input.scope.workId, productInstanceKey])
    .first()
  if (!production?.id
    || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })) {
    fail(new SfProjectCopyText("/source_711b1676a6cb7b20cfc864db",'正式冻结必须提供 expectedReleaseHash 或匹配的授权 Production'))
  }
  const brief = await db.productProductionBriefs
    .where('[productionId+revision]')
    .equals([production.id, input.authorization.briefRevision])
    .first()
  if (!brief
    || !await assertRecordInScope(input.scope, 'productProductionBriefs', brief, { owner: 'work' })
    || brief.status !== 'authorized'
    || brief.briefHash !== input.authorization.briefHash
    || brief.sourceWorldReleaseId !== input.localReleaseRecordId
    || !isSha256Hash(brief.sourceWorldContentHash)) {
    fail(new SfProjectCopyText("/source_f17822b4c30490ed8bb3ff83",'授权 Brief 不能证明待冻结 WorldRelease 的精确版本'))
  }
  return brief.sourceWorldContentHash
}

/** Derive the exact catalog descriptor boundary used by Creator SourcePlan. */
async function authorizeWorldPinPurpose(
  scope: WorkspaceScope, worldReleaseId: number,
  purposeAuthorization?: { proof?: WorldSourcePurposeProofV1 },
) {
  if (purposeAuthorization) await revalidateWorldSourcePurposeV1({
    worldReleaseId, expectedProjectId: scope.projectId, expectedWorldId: scope.worldId,
    purpose: 'text-open-world', proof: purposeAuthorization.proof,
  })
}

export async function prepareTextOpenWorldWorldSourceBoundaryV1(input: {
  scope: WorkspaceScope
  localReleaseRecordId: number
  expectedReleaseHash: string
  purposeAuthorization?: { proof?: WorldSourcePurposeProofV1 }
  selection: TextOpenWorldWorldSourceSelectionV1
}): Promise<{
  sourceVersionHash: string
  sourceBoundaryHash: string
  selectedResourceKeys: string[]
}> {
  const scope = await resolveScope({ scope: input.scope })
  if (!isSha256Hash(input.expectedReleaseHash)) fail(new SfProjectCopyText("/source_6301cc778c43a58257c8913a",'expectedReleaseHash 非法'))
  await authorizeWorldPinPurpose(scope, input.localReleaseRecordId, input.purposeAuthorization)
  const catalog = await openWorldSemanticResourceCatalogV1({
    localReleaseRecordId: input.localReleaseRecordId,
    expectedProjectId: scope.projectId,
    expectedWorldId: scope.worldId,
  })
  if (catalog.description.identity.releaseHash !== input.expectedReleaseHash) {
    fail(new SfProjectCopyText("/source_7ca99f94a36be044d04869ef",'WorldRelease 已在边界推导前变化'))
  }
  const descriptorByKey = new Map(catalog.resources.map(item => [item.resourceKey, item]))
  const selectedResourceKeys = input.selection.mode === 'entire-release'
    ? [...descriptorByKey.keys()].sort()
    : uniqueSorted(input.selection.resourceKeys.map(key => stableKey(key, 'resourceKey')))
  if (!selectedResourceKeys.length
    || (input.selection.mode === 'selected-resources'
      && selectedResourceKeys.length !== input.selection.resourceKeys.length)) {
    fail(new SfProjectCopyText("/source_12d8f8aa7fc9d5b1e0371bae",'WorldRelease 选择为空、重复或超过资源上限'))
  }
  const descriptors = selectedResourceKeys.map(key => {
    const descriptor = descriptorByKey.get(key)
    if (!descriptor?.worldSemantic) fail(((sfDetailP07)=>new SfProjectCopyText("/source_67df8a59273d16409e914ff4",`资源不属于冻结 WorldRelease:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(key)))
    return descriptor as typeof descriptor & { worldSemantic: NonNullable<typeof descriptor.worldSemantic> }
  })
  const portableReference = await portableWorldReferenceV1(catalog.description.worldReference)
  const source: Extract<TextOpenWorldSourcePinSourceV1, { kind: 'world-release' }> = {
    kind: 'world-release',
    worldReference: portableReference,
    releaseUid: portableReference.releaseUid,
    releaseVersion: portableReference.releaseVersion,
    releaseHash: portableReference.releaseHash,
    sourceManifestHash: catalog.description.sourceManifestHash,
    catalogHash: portableReference.capabilityIdentity.catalogHash,
    selection: { mode: input.selection.mode, selectedResourceKeys },
  }
  const units: SourceUnitIdentityInputV1[] = descriptors.map((descriptor, order) => ({
    unitKey: `source.world.${String(order + 1).padStart(5, '0')}`,
    kind: 'world-resource',
    label: descriptor.title.trim() || descriptor.resourceKey,
    order,
    partIndex: 1,
    partCount: 1,
    readDepth: 'index',
    sourceResourceKey: descriptor.resourceKey,
    sourceArea: descriptor.worldSemantic.area,
    sourceResourceKind: descriptor.worldSemantic.resourceKind,
    sourceContentHash: descriptor.contentHash,
    charCount: 0,
    wordCount: 0,
  }))
  return {
    sourceVersionHash: source.releaseHash,
    sourceBoundaryHash: await sourceBoundaryHash({
      sourceVersionHash: source.releaseHash,
      source,
      units,
    }),
    selectedResourceKeys,
  }
}

/** Freeze only neutral WorldRelease catalog coordinates. P1 is responsible for
 * full/original reads and their Context Manifest evidence. */
export async function freezeTextOpenWorldWorldReleaseSourceV1(input: {
  scope: WorkspaceScope
  localReleaseRecordId: number
  /** Exact creator-preview identity. Legacy production calls derive the same
   * witness from their already-authorized Brief. */
  expectedReleaseHash?: string
  purposeAuthorization?: { proof?: WorldSourcePurposeProofV1 }
  selection: TextOpenWorldWorldSourceSelectionV1
  authorization: TextOpenWorldSourceAuthorizationInputV1
  createdAt?: number
}): Promise<TextOpenWorldSourcePinBundleV1> {
  const scope = await resolveScope({ scope: input.scope })
  const createdAt = timestamp(input.createdAt ?? Date.now(), 'createdAt')
  const productInstanceKey = stableKey(input.authorization.productInstanceKey, 'productInstanceKey')
  await authorizeWorldPinPurpose(scope, input.localReleaseRecordId, input.purposeAuthorization)
  const expectedReleaseHash = await resolveExpectedWorldReleaseHashV1({
    scope,
    localReleaseRecordId: input.localReleaseRecordId,
    authorization: input.authorization,
    expectedReleaseHash: input.expectedReleaseHash,
  })
  const catalog = await openWorldSemanticResourceCatalogV1({
    localReleaseRecordId: input.localReleaseRecordId,
    expectedProjectId: scope.projectId,
    expectedWorldId: scope.worldId,
  })
  if (catalog.description.identity.releaseHash !== expectedReleaseHash) {
    fail(new SfProjectCopyText("/source_be4a04dfdd0f73772c70a632",'WorldRelease 已在预览后变化；请重新确认来源'))
  }
  const descriptorByKey = new Map(catalog.resources.map(item => [item.resourceKey, item]))
  const selectedResourceKeys = input.selection.mode === 'entire-release'
    ? [...descriptorByKey.keys()].sort()
    : uniqueSorted(input.selection.resourceKeys.map(key => stableKey(key, 'resourceKey')))
  if (!selectedResourceKeys.length) {
    fail(new SfProjectCopyText("/source_6c3328822606d85298a7cc4e",'WorldRelease 选择为空或超过资源上限'))
  }
  if (input.selection.mode === 'selected-resources'
    && selectedResourceKeys.length !== input.selection.resourceKeys.length) fail(new SfProjectCopyText("/source_bf6112553c96fd6fb4945c51",'WorldRelease 选择包含重复资源'))
  const descriptors = selectedResourceKeys.map(key => {
    const descriptor = descriptorByKey.get(key)
    if (!descriptor?.worldSemantic) fail(((sfDetailP08)=>new SfProjectCopyText("/source_67df8a59273d16409e914ff4",`资源不属于冻结 WorldRelease:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(key)))
    return descriptor as typeof descriptor & {
      worldSemantic: NonNullable<typeof descriptor.worldSemantic>
    }
  })
  const units: TextOpenWorldSourcePinBundleV1['units'] = []
  for (const [order, descriptor] of descriptors.entries()) {
    const artifactKey = sourceUnitArtifactKey(order)
    const payload: TextOpenWorldSourcePinUnitV1 = {
      schema: 'storyforge.text-open-world-source-pin-unit',
      version: 1,
      productInstanceKey,
      sourceKind: 'world-release',
      unitKey: `source.world.${String(order + 1).padStart(5, '0')}`,
      artifactKey,
      kind: 'world-resource',
      label: descriptor.title.trim() || descriptor.resourceKey,
      order,
      partIndex: 1,
      partCount: 1,
      readDepth: 'index',
      sourceResourceKey: descriptor.resourceKey,
      sourceArea: descriptor.worldSemantic.area,
      sourceResourceKind: descriptor.worldSemantic.resourceKind,
      sourceContentHash: descriptor.contentHash,
      contentText: null,
      charCount: 0,
      wordCount: 0,
      capturedAt: createdAt,
    }
    units.push({ payload, artifactContentHash: await hashProductProductionValueV2(payload) })
  }
  const portableReference = await portableWorldReferenceV1(catalog.description.worldReference)
  const source: TextOpenWorldSourcePinSourceV1 = {
    kind: 'world-release',
    worldReference: portableReference,
    releaseUid: portableReference.releaseUid,
    releaseVersion: portableReference.releaseVersion,
    releaseHash: portableReference.releaseHash,
    sourceManifestHash: catalog.description.sourceManifestHash,
    catalogHash: portableReference.capabilityIdentity.catalogHash,
    selection: { mode: input.selection.mode, selectedResourceKeys },
  }
  const refs = units.map(item => unitRef(item.payload, item.artifactContentHash))
  const boundaryHash = await sourceBoundaryHash({
    sourceVersionHash: source.releaseHash,
    source,
    units: refs,
  })
  const authorization = await createAuthorization({
    sourceKind: 'world-release',
    sourceVersionHash: source.releaseHash,
    sourceBoundaryHash: boundaryHash,
    authorization: input.authorization,
  })
  if (authorization.authorizedAt > createdAt) fail(new SfProjectCopyText("/source_0a813bf4267a69236a4bd9a4",'createdAt 不能早于作者授权'))
  const pin = await createPin({
    productInstanceKey,
    sourceVersionHash: source.releaseHash,
    sourceBoundaryHash: boundaryHash,
    source,
    units,
    authorization,
    method: 'world-release-index',
    readDepth: 'index',
    createdAt,
  })
  return validateTextOpenWorldSourcePinBundleV1({ pin, units })
}

/** Legacy V1 snapshot encoder retained for strict format/evidence compatibility.
 * These bytes do not authorize new production, publication or runtime writes;
 * formal P0 execution admits only a verified WorldRelease source. Mutable
 * source rows are deliberately absent from the resulting pin. */
export async function freezeTextOpenWorldNovelSourceV1(input: {
  targetScope: WorkspaceScope
  sourceScope: WorkspaceScope
  selection: AdaptationSourceSelectionV1
  expectedSourceVersionHash: string
  expectedSourceBoundaryHash: string
  authorization: TextOpenWorldSourceAuthorizationInputV1
  createdAt?: number
}): Promise<TextOpenWorldSourcePinBundleV1> {
  if (!isSha256Hash(input.expectedSourceVersionHash)
    || !isSha256Hash(input.expectedSourceBoundaryHash)) {
    fail(new SfProjectCopyText("/source_1c3231a02bbecf22a5ad9153",'小说来源预览 Hash 非法'))
  }
  const [targetScope, prepared] = await Promise.all([
    resolveScope({ scope: input.targetScope }),
    prepareNovelSourceSnapshotInternalV1({
      sourceScope: input.sourceScope,
      selection: input.selection,
    }),
  ])
  if (targetScope.projectId !== prepared.scope.projectId) fail(new SfProjectCopyText("/source_fa6c607979e37a510725eb67",'小说来源必须与产品位于同一项目'))
  if (prepared.sourceVersionHash !== input.expectedSourceVersionHash
    || prepared.sourceBoundaryHash !== input.expectedSourceBoundaryHash) {
    fail(new SfProjectCopyText("/source_38626a52e2e71707b0ac5a7e",'小说来源已在预览后变化；请重新确认来源'))
  }
  const createdAt = timestamp(input.createdAt ?? Date.now(), 'createdAt')
  const productInstanceKey = stableKey(input.authorization.productInstanceKey, 'productInstanceKey')
  const units = await buildNovelUnitArtifacts({
    productInstanceKey,
    chunks: prepared.chunks,
    capturedAt: createdAt,
  })
  const authorization = await createAuthorization({
    sourceKind: 'novel',
    sourceVersionHash: prepared.sourceVersionHash,
    sourceBoundaryHash: prepared.sourceBoundaryHash,
    authorization: input.authorization,
  })
  if (authorization.authorizedAt > createdAt) fail(new SfProjectCopyText("/source_0a813bf4267a69236a4bd9a4",'createdAt 不能早于作者授权'))
  const pin = await createPin({
    productInstanceKey,
    sourceVersionHash: prepared.sourceVersionHash,
    sourceBoundaryHash: prepared.sourceBoundaryHash,
    source: prepared.source,
    units,
    authorization,
    method: 'novel-private-full-copy',
    readDepth: 'full',
    createdAt,
  })
  return validateTextOpenWorldSourcePinBundleV1({ pin, units })
}

async function validateAuthorization(input: TextOpenWorldSourceAuthorizationV1): Promise<void> {
  exactKeys(record(input, new SfProjectCopyText("/source_7c15110e066ece8f7140bce9",'SourcePin authorization')), [
    'schema', 'version', 'productInstanceKey', 'sourceKind', 'sourceVersionHash',
    'sourceBoundaryHash', 'briefRevision', 'briefHash', 'authorStartRevision',
    'authorizationNonceHash', 'rightsBasis', 'rightsNote', 'permissions',
    'authorizedAt', 'authorizationHash',
  ], new SfProjectCopyText("/source_7c15110e066ece8f7140bce9",'SourcePin authorization'))
  if (input.schema !== 'storyforge.text-open-world-source-authorization' || input.version !== 1) {
    fail(new SfProjectCopyText("/source_0cacfd49fcc14ecbb2e544be",'授权合同身份无效'))
  }
  stableKey(input.productInstanceKey, 'authorization.productInstanceKey')
  positiveInteger(input.briefRevision, 'authorization.briefRevision')
  positiveInteger(input.authorStartRevision, 'authorization.authorStartRevision')
  for (const hash of [
    input.sourceVersionHash, input.sourceBoundaryHash, input.briefHash,
    input.authorizationNonceHash, input.authorizationHash,
  ]) if (!isSha256Hash(hash)) fail(new SfProjectCopyText("/source_d940ed63e02a6693404cd5c1",'授权 Hash 非法'))
  if (!['author-owned', 'licensed', 'public-domain'].includes(input.rightsBasis)) fail(new SfProjectCopyText("/source_d6f81e25ef7507aa5cf4c863",'授权 rightsBasis 非法'))
  if (typeof input.rightsNote !== 'string' || input.rightsNote.length > 2_000) fail(new SfProjectCopyText("/source_dbc07a1787922819229df83d",'授权 rightsNote 非法'))
  const permissions = expectedPermissions(input.sourceKind)
  if (JSON.stringify(input.permissions) !== JSON.stringify(permissions)) fail(new SfProjectCopyText("/source_8ac4a898b1b749e1a86a1906",'授权 permission 不是系统派生值'))
  timestamp(input.authorizedAt, 'authorization.authorizedAt')
  const { authorizationHash, ...body } = input
  if (await hashProductProductionValueV2(body) !== authorizationHash) fail(new SfProjectCopyText("/source_de9cc6ae3eef55937d05ee96",'授权 Hash 不匹配'))
}

export async function validateTextOpenWorldSourcePinUnitV1(
  value: unknown,
): Promise<TextOpenWorldSourcePinUnitV1> {
  const row = record(value, 'SourcePinUnit') as unknown as TextOpenWorldSourcePinUnitV1
  exactKeys(row as unknown as Record<string, unknown>, [
    'schema', 'version', 'productInstanceKey', 'sourceKind', 'unitKey', 'artifactKey',
    'kind', 'label', 'order', 'partIndex', 'partCount', 'readDepth', 'sourceResourceKey',
    'sourceArea', 'sourceResourceKind', 'sourceContentHash', 'contentText', 'charCount',
    'wordCount', 'capturedAt',
  ], 'SourcePinUnit')
  if (row.schema !== 'storyforge.text-open-world-source-pin-unit' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_d2b922d1b55a729f34fd1272",'SourcePinUnit 合同身份无效'))
  }
  stableKey(row.productInstanceKey, 'unit.productInstanceKey')
  stableKey(row.unitKey, 'unit.unitKey')
  stableKey(row.artifactKey, 'unit.artifactKey')
  if (!/^text-open-world\.source-pin-unit(?:\.\d{5})?$/.test(row.artifactKey)) fail(new SfProjectCopyText("/source_9f8489814c0e380f140c6211",'unit.artifactKey 不属于 P0'))
  if (!['world-release', 'novel'].includes(row.sourceKind)) fail(new SfProjectCopyText("/source_19de5330a251580792b1fc8b",'unit.sourceKind 非法'))
  if (!['world-resource', 'work-metadata', 'story-core', 'outline-node', 'chapter'].includes(row.kind)) {
    fail(new SfProjectCopyText("/source_47e1e063af41c01b1bbd292c",'unit.kind 非法'))
  }
  nonEmptyText(row.label, 'unit.label', 1_000)
  if (!Number.isSafeInteger(row.order) || row.order < 0
    || !Number.isSafeInteger(row.partIndex) || row.partIndex < 1
    || !Number.isSafeInteger(row.partCount) || row.partCount < row.partIndex) fail(new SfProjectCopyText("/source_29bb69e03d637b73d840ef93",'unit 顺序或分片非法'))
  if (!isSha256Hash(row.sourceContentHash)) fail(new SfProjectCopyText("/source_8058c2641da664bb3cf2d5b0",'unit.sourceContentHash 非法'))
  timestamp(row.capturedAt, 'unit.capturedAt')
  if (row.sourceKind === 'world-release') {
    if (row.kind !== 'world-resource' || row.readDepth !== 'index' || row.contentText !== null
      || !row.sourceResourceKey || !WORLD_CAPABILITY_AREAS.includes(row.sourceArea as never)
      || typeof row.sourceResourceKind !== 'string'
      || nonEmptyText(row.sourceResourceKind, 'unit.sourceResourceKind', 200) !== row.sourceResourceKind
      || row.charCount !== 0 || row.wordCount !== 0 || row.partIndex !== 1 || row.partCount !== 1) {
      fail(new SfProjectCopyText("/source_06d52ac1f1db454bb5c32d09",'WorldRelease unit 必须是无正文的 index 证据'))
    }
  } else {
    if (row.kind === 'world-resource' || row.readDepth !== 'full' || typeof row.contentText !== 'string'
      || row.sourceResourceKey !== null || row.sourceArea !== null || row.sourceResourceKind !== null) {
      fail(new SfProjectCopyText("/source_ff23ef409b139c3350a9e961",'小说 unit 必须是产品私有 full copy'))
    }
    if (!row.contentText || row.contentText.length > MAX_SOURCE_UNIT_CHARS
      || row.charCount !== row.contentText.length || row.wordCount !== countWords(row.contentText)
      || await hashProductProductionValueV2(row.contentText) !== row.sourceContentHash) {
      fail(new SfProjectCopyText("/source_3833e48ce6aaea17dc43fa79",'小说 unit 正文、计数或 Hash 不匹配'))
    }
  }
  return structuredClone(row)
}

export async function validateTextOpenWorldSourcePinV1(value: unknown): Promise<TextOpenWorldSourcePinV1> {
  const pin = record(value, 'SourcePin') as unknown as TextOpenWorldSourcePinV1
  exactKeys(pin as unknown as Record<string, unknown>, [
    'schema', 'version', 'canonicalJsonVersion', 'productType', 'productInstanceKey',
    'sourceKind', 'sourceVersionHash', 'sourceBoundaryHash', 'source', 'authorization',
    'units', 'readEvidence', 'createdAt', 'pinHash',
  ], 'SourcePin')
  if (pin.schema !== 'storyforge.text-open-world-source-pin' || pin.version !== 1
    || pin.canonicalJsonVersion !== 2 || pin.productType !== 'text-open-world') fail(new SfProjectCopyText("/source_045a764b45c097a542183624",'SourcePin 合同身份无效'))
  stableKey(pin.productInstanceKey, 'pin.productInstanceKey')
  const pinSource = record(pin.source, new SfProjectCopyText("/source_5782a1e7719bfa0ff3322403",'SourcePin source'))
  const pinAuthorization = record(pin.authorization, new SfProjectCopyText("/source_7c15110e066ece8f7140bce9",'SourcePin authorization'))
  const pinReadEvidence = record(pin.readEvidence, new SfProjectCopyText("/source_8f52482807653457cdb9b8fb",'SourcePin readEvidence'))
  if (!['world-release', 'novel'].includes(pin.sourceKind) || pinSource.kind !== pin.sourceKind) fail(new SfProjectCopyText("/source_6b34e6f77f2ccba8121a0e2b",'SourcePin 来源类型冲突'))
  for (const hash of [pin.sourceVersionHash, pin.sourceBoundaryHash, pin.pinHash]) {
    if (!isSha256Hash(hash)) fail(new SfProjectCopyText("/source_688aa31e0e910e3adb276781",'SourcePin Hash 非法'))
  }
  if (!Array.isArray(pin.units) || !pin.units.length) {
    fail(new SfProjectCopyText("/source_4999633e1e4da398de0508a9",'SourcePin unit refs 为空或超过上限'))
  }
  const keys = new Set<string>()
  const artifacts = new Set<string>()
  for (const [index, unit] of pin.units.entries()) {
    exactKeys(unit as unknown as Record<string, unknown>, [
      'unitKey', 'artifactKey', 'artifactContentHash', 'kind', 'label', 'order',
      'partIndex', 'partCount', 'readDepth', 'sourceResourceKey', 'sourceArea',
      'sourceResourceKind', 'sourceContentHash', 'charCount', 'wordCount',
    ], new SfProjectCopyText("/source_5f9be4389fd972719ab37301",'Pin unit ref'))
    stableKey(unit.unitKey, 'pin.unitKey')
    stableKey(unit.artifactKey, 'pin.artifactKey')
    if (!/^text-open-world\.source-pin-unit(?:\.\d{5})?$/.test(unit.artifactKey)
      || !isSha256Hash(unit.artifactContentHash) || !isSha256Hash(unit.sourceContentHash)
      || !['world-resource', 'work-metadata', 'story-core', 'outline-node', 'chapter'].includes(unit.kind)
      || !['index', 'full'].includes(unit.readDepth)
      || typeof unit.label !== 'string' || nonEmptyText(unit.label, 'pin.unit.label', 1_000) !== unit.label
      || !Number.isSafeInteger(unit.order) || unit.order !== index
      || !Number.isSafeInteger(unit.partIndex) || unit.partIndex < 1
      || !Number.isSafeInteger(unit.partCount) || unit.partCount < unit.partIndex
      || !Number.isSafeInteger(unit.charCount) || unit.charCount < 0
      || !Number.isSafeInteger(unit.wordCount) || unit.wordCount < 0
      || (unit.sourceResourceKey !== null
        && (typeof unit.sourceResourceKey !== 'string' || !STABLE_KEY.test(unit.sourceResourceKey)))
      || (unit.sourceArea !== null && !WORLD_CAPABILITY_AREAS.includes(unit.sourceArea as never))
      || (unit.sourceResourceKind !== null
        && (typeof unit.sourceResourceKind !== 'string'
          || nonEmptyText(unit.sourceResourceKind, 'pin.unit.sourceResourceKind', 200)
            !== unit.sourceResourceKind))) {
      fail(new SfProjectCopyText("/source_f9acc4e6b1870c8f12b77bb9",'Pin unit 引用字段非法'))
    }
    if (keys.has(unit.unitKey) || artifacts.has(unit.artifactKey)) fail(new SfProjectCopyText("/source_3b036a2718e1cedb52af233f",'Pin unit key/order 不唯一'))
    keys.add(unit.unitKey)
    artifacts.add(unit.artifactKey)
  }
  if (pin.sourceKind === 'world-release') {
    const source = pin.source as Extract<TextOpenWorldSourcePinSourceV1, { kind: 'world-release' }>
    exactKeys(record(source, new SfProjectCopyText("/source_8edbf29720c841245cc58baa",'WorldRelease SourcePin source')), [
      'kind', 'worldReference', 'releaseUid', 'releaseVersion', 'releaseHash',
      'sourceManifestHash', 'catalogHash', 'selection',
    ], new SfProjectCopyText("/source_8edbf29720c841245cc58baa",'WorldRelease SourcePin source'))
    exactKeys(record(source.selection, new SfProjectCopyText("/source_171fb5d57d7ddba2a5ba9527",'WorldRelease SourcePin selection')), [
      'mode', 'selectedResourceKeys',
    ], new SfProjectCopyText("/source_171fb5d57d7ddba2a5ba9527",'WorldRelease SourcePin selection'))
    await validatePortableWorldReferenceV1(source.worldReference)
    if (source.worldReference.localReleaseRecordId !== 0
      || source.releaseUid !== source.worldReference.releaseUid
      || source.releaseVersion !== source.worldReference.releaseVersion
      || source.releaseHash !== source.worldReference.releaseHash
      || source.catalogHash !== source.worldReference.capabilityIdentity.catalogHash
      || source.releaseHash !== pin.sourceVersionHash
      || !isSha256Hash(source.sourceManifestHash)
      || source.selection.selectedResourceKeys.length !== pin.units.length
      || new Set(source.selection.selectedResourceKeys).size !== source.selection.selectedResourceKeys.length
      || JSON.stringify(source.selection.selectedResourceKeys) !== JSON.stringify([...source.selection.selectedResourceKeys].sort())
      || JSON.stringify(pin.units.map(unit => unit.sourceResourceKey)) !== JSON.stringify(source.selection.selectedResourceKeys)
      || pin.units.some(unit => unit.kind !== 'world-resource' || unit.readDepth !== 'index'
        || !unit.sourceResourceKey || unit.sourceArea == null || unit.sourceResourceKind == null
        || !source.selection.selectedResourceKeys.includes(unit.sourceResourceKey))) {
      fail(new SfProjectCopyText("/source_860aaf972d50f976d50c5634",'WorldRelease SourcePin 身份、选择或 unit 闭包不一致'))
    }
  } else {
    const source = pin.source as Extract<TextOpenWorldSourcePinSourceV1, { kind: 'novel' }>
    exactKeys(record(source, new SfProjectCopyText("/source_4e85a54cdae99f3c41c8fabc",'Novel SourcePin source')), [
      'kind', 'workCode', 'workTitle', 'snapshotVersion', 'sourceUpdatedAt',
      'sourceContentHash', 'coverage', 'selection',
    ], new SfProjectCopyText("/source_4e85a54cdae99f3c41c8fabc",'Novel SourcePin source'))
    exactKeys(record(source.selection, new SfProjectCopyText("/source_0ffd20812cc89638eb80ec8c",'Novel SourcePin selection')), [
      'mode', 'label', 'selectedChapterCount', 'selectedOutlineCount',
    ], new SfProjectCopyText("/source_0ffd20812cc89638eb80ec8c",'Novel SourcePin selection'))
    stableKey(source.workCode, 'source.workCode')
    nonEmptyText(source.workTitle, 'source.workTitle', 500)
    if (source.snapshotVersion !== 1 || source.sourceContentHash !== pin.sourceVersionHash
      || !['full-text', 'outline-only'].includes(source.coverage)
      || !['entire-work', 'outline-subtree', 'chapter-range', 'chapters'].includes(source.selection.mode)
      || !Number.isSafeInteger(source.selection.selectedChapterCount) || source.selection.selectedChapterCount < 0
      || !Number.isSafeInteger(source.selection.selectedOutlineCount) || source.selection.selectedOutlineCount < 0
      || pin.units.some(unit => unit.kind === 'world-resource' || unit.readDepth !== 'full'
        || unit.sourceResourceKey !== null || unit.sourceArea !== null
        || unit.sourceResourceKind !== null)) fail(new SfProjectCopyText("/source_9cabb8c59b77662aa5fe359c",'小说 SourcePin 身份、选择或 unit 闭包不一致'))
    timestamp(source.sourceUpdatedAt, 'source.sourceUpdatedAt')
    const expectedSourceContentHash = await hashProductProductionValueV2({
      workCode: source.workCode,
      selectionMode: source.selection.mode,
      units: pin.units.map(sourceUnitIdentity),
    })
    if (expectedSourceContentHash !== source.sourceContentHash) fail(new SfProjectCopyText("/source_085f4698c3d7c1257230e473",'小说 SourcePin sourceContentHash 不匹配'))
  }
  if (pinAuthorization.productInstanceKey !== pin.productInstanceKey
    || pin.authorization.sourceKind !== pin.sourceKind
    || pin.authorization.sourceVersionHash !== pin.sourceVersionHash
    || pin.authorization.sourceBoundaryHash !== pin.sourceBoundaryHash) fail(new SfProjectCopyText("/source_e6b45d7f74763dc43036e4b2",'SourcePin 授权绑定不一致'))
  await validateAuthorization(pin.authorization)
  exactKeys(pinReadEvidence, [
    'method', 'readDepth', 'unitCount', 'totalChars', 'totalWords', 'evidenceHash',
    'capturedAt',
  ], new SfProjectCopyText("/source_8f52482807653457cdb9b8fb",'SourcePin readEvidence'))
  const expectedBoundary = await sourceBoundaryHash({
    sourceVersionHash: pin.sourceVersionHash,
    source: pin.source,
    units: pin.units,
  })
  if (expectedBoundary !== pin.sourceBoundaryHash) fail(new SfProjectCopyText("/source_6f523fda39adabd98906805f",'SourcePin sourceBoundaryHash 不匹配'))
  const totals = pin.units.reduce((result, item) => ({
    chars: result.chars + item.charCount,
    words: result.words + item.wordCount,
  }), { chars: 0, words: 0 })
  if (pin.readEvidence.unitCount !== pin.units.length
    || pin.readEvidence.totalChars !== totals.chars
    || pin.readEvidence.totalWords !== totals.words
    || pin.readEvidence.capturedAt !== pin.createdAt
    || pin.readEvidence.method !== (pin.sourceKind === 'world-release' ? 'world-release-index' : 'novel-private-full-copy')
    || pin.readEvidence.readDepth !== (pin.sourceKind === 'world-release' ? 'index' : 'full')
    || !isSha256Hash(pin.readEvidence.evidenceHash)
    || await readEvidenceHash(pin.readEvidence, pin.units) !== pin.readEvidence.evidenceHash) {
    fail(new SfProjectCopyText("/source_912aaefffb4fa0d3065eef95",'SourcePin 实际读取证据不一致'))
  }
  if (pin.authorization.authorizedAt > pin.createdAt) fail(new SfProjectCopyText("/source_4465af7cebd853d077d7945b",'SourcePin 早于作者授权'))
  const { pinHash, ...body } = pin
  if (await hashProductProductionValueV2(body) !== pinHash) fail(new SfProjectCopyText("/source_4657283b2527bfde93e0b6ce",'SourcePin pinHash 不匹配'))
  return structuredClone(pin)
}

export async function validateTextOpenWorldSourcePinBundleV1(
  value: TextOpenWorldSourcePinBundleV1,
): Promise<TextOpenWorldSourcePinBundleV1> {
  const pin = await validateTextOpenWorldSourcePinV1(value.pin)
  if (!Array.isArray(value.units) || value.units.length !== pin.units.length) fail(new SfProjectCopyText("/source_0dd3a27fbe1d7f9ad01ba96a",'SourcePin unit Artifact 数量不一致'))
  const payloadByArtifact = new Map<string, TextOpenWorldSourcePinBundleV1['units'][number]>()
  for (const item of value.units) {
    const payload = await validateTextOpenWorldSourcePinUnitV1(item.payload)
    if (!isSha256Hash(item.artifactContentHash)
      || await hashProductProductionValueV2(payload) !== item.artifactContentHash
      || payload.capturedAt !== pin.createdAt
      || payloadByArtifact.has(payload.artifactKey)) fail(new SfProjectCopyText("/source_298f47ec022679b8059cf2c0",'SourcePin unit Artifact Hash 或 key 不一致'))
    payloadByArtifact.set(payload.artifactKey, { payload, artifactContentHash: item.artifactContentHash })
  }
  for (const ref of pin.units) {
    const item = payloadByArtifact.get(ref.artifactKey)
    if (!item || item.payload.productInstanceKey !== pin.productInstanceKey
      || item.payload.sourceKind !== pin.sourceKind
      || canonicalProductProductionJsonV2(unitRef(item.payload, item.artifactContentHash))
        !== canonicalProductProductionJsonV2(ref)) {
      fail(((sfDetailP09)=>new SfProjectCopyText("/source_3d4130d0690291b34e53ffb1",`SourcePin unit Artifact 未闭合:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(ref.artifactKey)))
    }
  }
  return { pin, units: pin.units.map(ref => payloadByArtifact.get(ref.artifactKey)!) }
}

/**
 * Single product-owned P0 candidate envelope. The executor, atomic persistence
 * boundary, and producer-proof verifier must all use these exact fields.
 */
export function createTextOpenWorldSourcePinCandidateArtifactsV1(
  bundle: TextOpenWorldSourcePinBundleV1,
) {
  return [...bundle.units.map(unit => ({
    artifactKey: unit.payload.artifactKey,
    requirementKey: 'text-open-world.source-pin',
    kind: 'text-open-world.source-pin-unit' as const,
    payload: unit.payload,
    contentHash: unit.artifactContentHash,
    metadata: {
      sourceKind: bundle.pin.sourceKind,
      sourceUnitKey: unit.payload.unitKey,
      readDepth: unit.payload.readDepth,
    },
    quality: { gates: ['tow.source-pin.schema', 'tow.source-pin.hash'] },
    rights: {
      authorizationHash: bundle.pin.authorization.authorizationHash,
      rightsBasis: bundle.pin.authorization.rightsBasis,
      rightsNote: bundle.pin.authorization.rightsNote,
    },
  })), {
    artifactKey: 'text-open-world.source-pin',
    requirementKey: 'text-open-world.source-pin',
    kind: 'text-open-world.source-pin' as const,
    payload: bundle.pin,
    contentHash: bundle.pin.pinHash,
    metadata: {
      sourceKind: bundle.pin.sourceKind,
      sourceVersionHash: bundle.pin.sourceVersionHash,
      sourceBoundaryHash: bundle.pin.sourceBoundaryHash,
      readEvidenceHash: bundle.pin.readEvidence.evidenceHash,
      unitArtifactHashes: bundle.pin.units.map(item => item.artifactContentHash),
    },
    quality: { gates: ['tow.source-pin.schema', 'tow.source-pin.hash', 'tow.source-pin.authorization'] },
    rights: {
      authorizationHash: bundle.pin.authorization.authorizationHash,
      rightsBasis: bundle.pin.authorization.rightsBasis,
      rightsNote: bundle.pin.authorization.rightsNote,
    },
  }]
}

async function requireTextOpenWorldBuild(input: {
  scope: WorkspaceScope
  buildId: number
  controlEpoch?: number
  productInstanceKey?: string
}): Promise<{ scope: WorkspaceScope; build: NonNullable<Awaited<ReturnType<typeof db.productBuilds.get>>> }> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.buildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_c2bcd22febfe76cb0b4104fc",'Build 不存在或跨 Work'))
  const production = await db.productProductions.get(build.productionId)
  if (!production || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })
    || production.productType !== 'text-open-world') fail(new SfProjectCopyText("/source_9bc90755d4b8f04f8699e36d",'Build 不属于文字开放世界产品'))
  if (input.controlEpoch != null && build.controlEpoch !== input.controlEpoch) fail(new SfProjectCopyText("/source_5dcc0854fa441bbaba6bad74",'Build controlEpoch 已过期'))
  if (input.productInstanceKey != null && production.productionKey !== input.productInstanceKey) {
    fail(new SfProjectCopyText("/source_c41df0f7834e4ba35cdf0de1",'SourcePin productInstanceKey 与生产根不一致'))
  }
  return { scope, build }
}

/** Persist the complete frozen source and closure marker atomically. */
export async function acceptTextOpenWorldSourcePinBundleV1(input: {
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
  bundle: TextOpenWorldSourcePinBundleV1
}): Promise<{ pinArtifact: ProductBuildArtifactRecordV1; unitArtifacts: ProductBuildArtifactRecordV1[] }> {
  const bundle = await validateTextOpenWorldSourcePinBundleV1(input.bundle)
  const { scope } = await requireTextOpenWorldBuild({
    scope: input.scope,
    buildId: input.buildId,
    controlEpoch: input.controlEpoch,
    productInstanceKey: bundle.pin.productInstanceKey,
  })
  return acceptTextOpenWorldSourcePinBundleArtifactsV1({
    scope, buildId: input.buildId, controlEpoch: input.controlEpoch, bundle,
  })
}

export async function readAcceptedTextOpenWorldSourcePinBundleV1(input: {
  scope: WorkspaceScope
  buildId: number
}): Promise<{ pinArtifact: ProductBuildArtifactRecordV1; unitArtifacts: ProductBuildArtifactRecordV1[] }> {
  const { scope } = await requireTextOpenWorldBuild({ scope: input.scope, buildId: input.buildId })
  const artifacts = await readAcceptedBuildArtifacts({ scope, buildId: input.buildId })
  const pinArtifact = artifacts.find(item => item.artifactKey === 'text-open-world.source-pin'
    && item.kind === 'text-open-world.source-pin')
  if (!pinArtifact) fail(new SfProjectCopyText("/source_ebd59e2173d896410ee89347",'Build 尚未形成已验收 SourcePin'))
  let pinValue: unknown
  try { pinValue = JSON.parse(pinArtifact.payloadJson) }
  catch { fail(new SfProjectCopyText("/source_e2498f9378616156b3681828",'SourcePin Artifact JSON 损坏')) }
  const pin = await validateTextOpenWorldSourcePinV1(pinValue)
  if (pinArtifact.contentHash !== pin.pinHash) fail(new SfProjectCopyText("/source_2a539cee11b652b2f60fe0ac",'SourcePin Artifact 行 Hash 不匹配'))
  const byKey = new Map(artifacts.map(item => [item.artifactKey, item]))
  const unitArtifacts = pin.units.map(ref => {
    const row = byKey.get(ref.artifactKey)
    if (!row || row.kind !== 'text-open-world.source-pin-unit' || row.contentHash !== ref.artifactContentHash) {
      fail(((sfDetailP010)=>new SfProjectCopyText("/source_06fb66d0ed5fd3b4aa323eed",`SourcePin unit Artifact 缺失或 Hash 不匹配:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(ref.artifactKey)))
    }
    return row
  })
  const bundle = await validateTextOpenWorldSourcePinBundleV1({
    pin,
    units: unitArtifacts.map(row => ({
      payload: JSON.parse(row.payloadJson) as TextOpenWorldSourcePinUnitV1,
      artifactContentHash: row.contentHash,
    })),
  })
  if (bundle.pin.productInstanceKey !== (await db.productProductions.get((await db.productBuilds.get(input.buildId))!.productionId))!.productionKey) {
    fail(new SfProjectCopyText("/source_3f9cce593b12f8b3b6ea84b4",'SourcePin Artifact 与生产根身份不一致'))
  }
  return { pinArtifact, unitArtifacts }
}

/** Rebind a portable WorldReference by identity and re-check every selected
 * descriptor. Novel pins are already self-contained and need no source row. */
export async function verifyTextOpenWorldSourcePinAvailabilityV1(input: {
  scope: WorkspaceScope
  pin: TextOpenWorldSourcePinV1
}): Promise<{ kind: 'novel'; selfContained: true } | { kind: 'world-release'; worldReference: WorldReferenceV1 }> {
  const pin = await validateTextOpenWorldSourcePinV1(input.pin)
  if (pin.sourceKind === 'novel') return { kind: 'novel', selfContained: true }
  const source = pin.source as Extract<TextOpenWorldSourcePinSourceV1, { kind: 'world-release' }>
  const scope = await resolveScope({ scope: input.scope })
  const candidates = await listWorldReferenceCatalogV1(scope)
  const matched = candidates.find(item => item.reference.referenceHash === source.worldReference.referenceHash
    && item.reference.releaseUid === source.releaseUid && item.reference.releaseHash === source.releaseHash)
  if (!matched) fail(new SfProjectCopyText("/source_d9508d07ad59cc7b38615c2b",'本地没有与 SourcePin 匹配的冻结 WorldRelease'))
  const catalog = await openWorldSemanticResourceCatalogV1({
    localReleaseRecordId: matched.reference.localReleaseRecordId,
    expectedProjectId: scope.projectId,
    expectedWorldId: scope.worldId,
  })
  if (catalog.description.sourceManifestHash !== source.sourceManifestHash
    || matched.reference.capabilityIdentity.catalogHash !== source.catalogHash) fail(new SfProjectCopyText("/source_5192f8eeacd7bc7579a0ef63",'WorldRelease 目录或来源 manifest 与 SourcePin 不一致'))
  const descriptors = new Map(catalog.resources.map(item => [item.resourceKey, item]))
  for (const ref of pin.units) {
    const descriptor = ref.sourceResourceKey ? descriptors.get(ref.sourceResourceKey) : null
    if (!descriptor || !descriptor.worldSemantic
      || descriptor.contentHash !== ref.sourceContentHash
      || (descriptor.title.trim() || descriptor.resourceKey) !== ref.label
      || descriptor.worldSemantic.area !== ref.sourceArea
      || descriptor.worldSemantic.resourceKind !== ref.sourceResourceKind) {
      fail(((sfDetailP011)=>new SfProjectCopyText("/source_465fa8717d2daac9f1780966",`WorldRelease 资源与 SourcePin 不一致:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(ref.sourceResourceKey ?? ref.unitKey)))
    }
  }
  return { kind: 'world-release', worldReference: matched.reference }
}
