import { ProjectCopyError as SfProjectCopyError, ProjectCopyDiagnosticError, ProjectCopyText, joinProjectCopyMessages } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { stateCardCategoryLabel } from '../../i18n/state-card'
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import type {
  Character,
  CodexCategory,
  CodexEntry,
  ImportantLocation,
  StateCategory,
  Chapter,
  OutlineNode,
  StateCard,
  ItemLedgerEntry,
  KnowledgeLedgerEntry,
  CultivationProgress,
  StoryCore,
  DetailedOutline,
} from '../types'
import type { TemporalFact } from '../types/temporal-fact'
import { adopt } from '../registry/adopt'
import { transactionTablesFor } from '../registry/lifecycle'
import type { WorkspaceScope } from '../types/world-ownership'
import { assertRecordInScope, getTableSpec, readOwnedRows, resolveScope, resolveScopeLike, type WorkspaceScopeLike } from '../workspace/scope'
import {
  buildChapterSearchTargets,
  findChapterMatches,
  replaceChapterContent,
  type ChapterMatchPreview,
} from './find-replace'

export type RenamableEntityKind = 'character' | 'location' | 'codexEntry'

export interface RenamableEntity {
  kind: RenamableEntityKind
  id: number
  name: string
  label: string
  detail: string
  detailMessage: ProjectCopyText
}

export interface EntityRenameTarget {
  kind: RenamableEntityKind
  id: number
}

export interface EntityRenameRecordChange {
  target:
    | 'characters'
    | 'importantLocations'
    | 'codexEntries'
    | 'chapters'
    | 'stateCards'
    | 'temporalFacts'
    | 'knowledgeLedger'
    | 'cultivationProgress'
    | 'itemLedger'
  id: number
  resourceUid: string
  before: Record<string, unknown>
  after: Record<string, unknown>
}

export interface EntityRenameManualReview {
  source: string
  label: string
  detail: string
}

interface ReviewMessage {
  source: ProjectCopyText
  label: string | ProjectCopyText
  detail: ProjectCopyText
  category?: StateCard['category']
}

interface RenameMessages {
  blockers: ProjectCopyText[]
  warnings: ProjectCopyText[]
  structuredCounts: Array<{ label: ProjectCopyText; count: number }>
  manualReview: ReviewMessage[]
}

/** A preview can stay open across language changes. Only software messages are rendered again. */
export function renderRenameMessages(messages: RenameMessages, locale?: LangCode) {
  const show = (value: string | ProjectCopyText) =>
    typeof value === 'string' ? value : locale ? value.formatNative(locale) : value.original
  return {
    blockers: messages.blockers.map(show),
    warnings: messages.warnings.map(show),
    structuredCounts: messages.structuredCounts.map(({ label, count }) => ({ label: show(label), count })),
    manualReview: messages.manualReview.map(({ source, label, detail, category }) => ({
      source: show(source), detail: show(detail),
      label: category ? `${show(label)} · ${locale ? stateCardCategoryLabel(locale, category) : category}` : show(label),
    })),
  }
}

export interface EntityRenamePreview {
  messages: RenameMessages
  scope: WorkspaceScope
  entity: RenamableEntity
  newName: string
  blockers: string[]
  warnings: string[]
  chapterMatches: ChapterMatchPreview[]
  chapterReplacementCount: number
  structuredCounts: Array<{ label: string; count: number }>
  manualReview: EntityRenameManualReview[]
  changes: EntityRenameRecordChange[]
  baseline: string
}

export interface EntityRenameUndoPatch {
  label: string
  snapshotId: number
  projectId: number
  scope: WorkspaceScope
  entity: EntityRenameTarget
  oldName: string
  newName: string
  changes: EntityRenameRecordChange[]
}

export interface ExecuteEntityRenameArgs {
  projectId: number
  scope?: WorkspaceScope
  entity: EntityRenameTarget
  newName: string
  expectedBaseline: string
  createSnapshot: (projectId: number, label: string, type: 'auto' | 'manual') => Promise<number>
  label: string
  boundary?: {
    assertCommitAuthority: (transaction: Transaction) => Promise<void>
    assertReviewedPreview: (preview: EntityRenamePreview) => void
    record: (result: ExecuteEntityRenameResult, transaction: Transaction) => Promise<void>
  }
}

export interface ExecuteEntityRenameResult {
  snapshotId: number
  changedRecords: number
  chapterReplacements: number
  undoPatch: EntityRenameUndoPatch
}

interface EntityRenameUndoBoundary {
  assertCommitAuthority: (transaction: Transaction) => Promise<void>
  assertReviewedPatch: (transaction: Transaction) => Promise<void>
  record: (transaction: Transaction) => Promise<void>
}

export class EntityRenameConflict extends ProjectCopyDiagnosticError {}
export class EntityRenameTargetUnavailable extends ProjectCopyDiagnosticError {}

const ENTITY_KIND_LABELS: Record<RenamableEntityKind, ProjectCopyText> = {
  character: new ProjectCopyText('/source_1be1b87e201a88ce09544aef', '角色'),
  location: new ProjectCopyText('/source_71546465045041b61ccc8cdc', '地点'),
  codexEntry: new ProjectCopyText('/source_5832642630028ee6a28debd9', '词条'),
}

function entityDetail(detailMessage: ProjectCopyText) {
  return { detail: detailMessage.original, detailMessage }
}

function characterDetail(groupId: number | null | undefined) {
  const group = groupId == null
    ? new ProjectCopyText('/source_ef2147677b82f051d3ba06af', '主世界/未分组')
    : new ProjectCopyText('/source_7c5ea1b0c43d4db28609287d', `世界组 #${groupId}`, { p0: groupId })
  return entityDetail(new ProjectCopyText('/source_088d25fe4c42adafbf5e3adf', `角色 · ${group}`, { p0: group }))
}

function entryDetail(id: number, name?: string) {
  const category = name ?? new ProjectCopyText('/source_25802910b75dc22c6e0b3ab3', `分类 #${id}`, { p0: id })
  return entityDetail(new ProjectCopyText('/source_9d1f5f1282df32fc685ea064', `词条 · ${category}`, { p0: category }))
}

const TARGET_TABLE: Record<RenamableEntityKind, EntityRenameRecordChange['target']> = {
  character: 'characters',
  location: 'importantLocations',
  codexEntry: 'codexEntries',
}

function normalizedName(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase()
}

function hasText(value: unknown, query: string): boolean {
  const normalizedQuery = normalizedName(query)
  if (!normalizedQuery) return false
  if (typeof value === 'string') return value.normalize('NFKC').toLocaleLowerCase().includes(normalizedQuery)
  if (Array.isArray(value)) return value.some(item => hasText(item, query))
  if (value && typeof value === 'object') return Object.values(value).some(item => hasText(item, query))
  return false
}

function sameValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function sortedChanges(changes: EntityRenameRecordChange[]): EntityRenameRecordChange[] {
  return [...changes].sort((left, right) =>
    left.target.localeCompare(right.target)
    || left.id - right.id
    || JSON.stringify(left.before).localeCompare(JSON.stringify(right.before)),
  )
}

function buildBaseline(input: {
  scope: WorkspaceScope
  entity: RenamableEntity
  newName: string
  blockers: string[]
  changes: EntityRenameRecordChange[]
}): string {
  return JSON.stringify({
    scope: [input.scope.projectId, input.scope.worldId, input.scope.workId],
    entity: { kind: input.entity.kind, id: input.entity.id, name: input.entity.name },
    newName: input.newName,
    blockers: [...input.blockers].sort(),
    changes: sortedChanges(input.changes),
  })
}

async function projectEntities(scope: WorkspaceScope): Promise<{
  entities: RenamableEntity[]
  characters: Character[]
  categories: CodexCategory[]
  codexEntries: CodexEntry[]
  locations: ImportantLocation[]
}> {
  const [characters, locations, categories, codexEntries] = await Promise.all([
    readOwnedRows<Character>(scope, 'characters', { owner: 'world' }),
    readOwnedRows<ImportantLocation>(scope, 'importantLocations', { owner: 'world' }),
    readOwnedRows<CodexCategory>(scope, 'codexCategories', { owner: 'world' }),
    readOwnedRows<CodexEntry>(scope, 'codexEntries', { owner: 'world' }),
  ])
  const categoryById = new Map(categories.map(category => [category.id, category]))
  const entities: RenamableEntity[] = [
    ...characters
      .filter(character => character.id != null)
      .map(character => ({
        kind: 'character' as const,
        id: character.id!,
        name: character.name,
        label: character.name,
        ...characterDetail(character.homeWorldGroupId),
      })),
    ...locations
      .filter(location => location.id != null)
      .map(location => ({
        kind: 'location' as const,
        id: location.id!,
        name: location.name,
        label: location.name,
        ...entityDetail(new ProjectCopyText('/source_7799aadd2bca482e8351a43f', '重要地点')),
      })),
    ...codexEntries
      .filter(entry => entry.id != null)
      .map(entry => ({
        kind: 'codexEntry' as const,
        id: entry.id!,
        name: entry.name,
        label: entry.name,
        ...entryDetail(entry.categoryId, categoryById.get(entry.categoryId)?.name),
      })),
  ]
  return { entities, characters, categories, codexEntries, locations }
}

export async function listRenamableEntities(scopeInput: WorkspaceScopeLike): Promise<RenamableEntity[]> {
  const { entities } = await projectEntities(await resolveScopeLike(scopeInput))
  return entities.sort((left, right) =>
    left.kind.localeCompare(right.kind) || left.name.localeCompare(right.name, 'zh-CN'),
  )
}

function targetEntity(
  entities: RenamableEntity[],
  target: EntityRenameTarget,
): RenamableEntity | undefined {
  return entities.find(entity => entity.kind === target.kind && entity.id === target.id)
}

function addChange(
  changes: EntityRenameRecordChange[],
  target: EntityRenameRecordChange['target'],
  record: { id?: number },
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): void {
  if (record.id == null || sameValue(before, after)) return
  const field = getTableSpec(target).resourceIdentity?.field
  const resourceUid = field && (record as Record<string, unknown>)[field]
  if (typeof resourceUid !== 'string' || !resourceUid) throw ((sfErrorP08, sfErrorP16) => new SfProjectCopyError("/source_dc1212acccc80804aef1da85", `记录缺少稳定身份：${sfErrorP08} #${sfErrorP16}`, {p0: sfErrorP08, p1: sfErrorP16}))(`${(target)}`, `${(record.id)}`)
  changes.push({ target, id: record.id, resourceUid, before, after })
}

function expectedStateCategory(
  entity: RenamableEntity,
  categories: CodexCategory[],
  codexEntries: CodexEntry[],
): StateCategory | null {
  if (entity.kind === 'character') return 'character'
  if (entity.kind === 'location') return 'location'
  const entry = codexEntries.find(item => item.id === entity.id)
  const category = categories.find(item => item.id === entry?.categoryId)
  return category?.builtInKey === 'faction' ? 'faction' : null
}

function structuredCounts(changes: EntityRenameRecordChange[]): RenameMessages['structuredCounts'] {
  const labels: Partial<Record<EntityRenameRecordChange['target'], ProjectCopyText>> = {
    characters: new ProjectCopyText('/source_e83892b191de8354afbc6a89', '角色主档'),
    importantLocations: new ProjectCopyText('/source_5f44ffd326235185d1e4b015', '地点主档'),
    codexEntries: new ProjectCopyText('/source_cfee50b598f6cf9be6194d6f', '词条主档'),
    stateCards: new ProjectCopyText('/source_3131c7d10fbb5ab552c055dd', '状态卡'),
    temporalFacts: new ProjectCopyText('/source_5a41f32cfd12355b5c4ff5a2', '时序事实显示名'),
    knowledgeLedger: new ProjectCopyText('/source_c1c5826213522fe02028a1a6', '角色认知账本'),
    cultivationProgress: new ProjectCopyText('/source_d59c695568758c369563a435', '修炼进度'),
    itemLedger: new ProjectCopyText('/source_0117f1afb8d1f857879817c3', '物品流水持有人'),
  }
  return Object.entries(labels)
    .map(([target, label]) => ({
      label: label!,
      count: changes.filter(change => change.target === target).length,
    }))
    .filter(item => item.count > 0)
}

function pushManualReview(
  output: ReviewMessage[],
  source: ProjectCopyText,
  label: string | ProjectCopyText,
  detail: ProjectCopyText,
  category?: StateCard['category'],
): void {
  if (output.some(item => item.source.original === source.original && String(item.label) === String(label)
    && item.detail.original === detail.original && item.category === category)) return
  output.push({ source, label, detail, category })
}

export async function buildEntityRenamePreview(
  scopeInput: WorkspaceScopeLike,
  target: EntityRenameTarget,
  requestedName: string,
): Promise<EntityRenamePreview> {
  const newName = requestedName.normalize('NFKC').trim()
  const scope = await resolveScopeLike(scopeInput)
  const { entities, characters, categories, codexEntries, locations } = await projectEntities(scope)
  const entity = targetEntity(entities, target)
  if (!entity) throw new EntityRenameTargetUnavailable(new ProjectCopyText("/source_a44653efef9454fd167d9cea", '目标实体不存在或不属于当前项目'))

  const blockers: ProjectCopyText[] = []
  const warnings: ProjectCopyText[] = []
  const changes: EntityRenameRecordChange[] = []
  const manualReview: ReviewMessage[] = []
  const oldKey = normalizedName(entity.name)
  const newKey = normalizedName(newName)

  if (!newName) blockers.push(new ProjectCopyText('/source_a207ee4aa4f3519bdec30428', '新名称不能为空'))
  if (newKey === oldKey) blockers.push(new ProjectCopyText('/source_20e36a92f881fcc903b3d5ea', '新名称与当前名称相同'))

  const itemRows = await readOwnedRows<ItemLedgerEntry>(scope, 'itemLedger', { owner: 'work' })
  const itemNames = Array.from(new Set(itemRows.map(row => row.itemName.trim()).filter(Boolean)))
  const oldEntityCollisions = entities.filter(item =>
    !(item.kind === entity.kind && item.id === entity.id)
    && normalizedName(item.name) === oldKey,
  )
  const newEntityCollisions = entities.filter(item =>
    !(item.kind === entity.kind && item.id === entity.id)
    && normalizedName(item.name) === newKey,
  )
  if (oldEntityCollisions.length || itemNames.some(name => normalizedName(name) === oldKey)) {
    blockers.push(new ProjectCopyText('/source_61fb80ac88e2ca260707932d', `旧名称「${entity.name}」同时属于其他实体或物品，正文命中无法可靠判定归属`, { p0: entity.name }))
  }
  if (newName && (newEntityCollisions.length || itemNames.some(name => normalizedName(name) === newKey))) {
    blockers.push(new ProjectCopyText('/source_661f00fad0ec387371d0f6a7', `新名称「${newName}」已被其他实体或物品使用`, { p0: newName }))
  }

  const entityRecord = (entity.kind === 'character' ? characters : entity.kind === 'location' ? locations : codexEntries)
    .find(row => row.id === entity.id)!
  addChange(changes, TARGET_TABLE[entity.kind], entityRecord, { name: entity.name }, { name: newName })

  const [
    chapters,
    outlineNodes,
    stateCards,
    temporalFacts,
    knowledgeRows,
    cultivationRows,
    storyCores,
    detailedOutlines,
  ] = await Promise.all([
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<StateCard>(scope, 'stateCards', { owner: 'work' }),
    readOwnedRows<TemporalFact>(scope, 'temporalFacts', { owner: 'work' }),
    readOwnedRows<KnowledgeLedgerEntry>(scope, 'knowledgeLedger', { owner: 'work' }),
    readOwnedRows<CultivationProgress>(scope, 'cultivationProgress', { owner: 'work' }),
    readOwnedRows<StoryCore>(scope, 'storyCores', { owner: 'work' }),
    readOwnedRows<DetailedOutline>(scope, 'detailedOutlines', { owner: 'work' }),
  ])

  const protectedTerms = Array.from(new Set([
    ...entities.map(item => item.name.trim()),
    ...itemNames,
  ].filter(Boolean)))
  const searchOptions = {
    query: entity.name,
    replacement: newName,
    wholeWord: true,
    protectedTerms,
  }
  const chapterTargets = buildChapterSearchTargets(chapters, outlineNodes)
  const chapterMatches = chapterTargets
    .map(chapter => findChapterMatches(chapter, searchOptions))
    .filter((match): match is ChapterMatchPreview => !!match)
  for (const chapterTarget of chapterTargets) {
    const replacement = replaceChapterContent(chapterTarget.content, searchOptions)
    if (!replacement.count) continue
    const chapter = chapters.find(item => item.id === chapterTarget.id)
    if (!chapter) continue
    addChange(
      changes,
      'chapters',
      chapter,
      { content: chapter.content || '', wordCount: chapter.wordCount || 0 },
      { content: replacement.html, wordCount: replacement.wordCount },
    )
  }

  const canonicalChapterIds = new Set(chapterTargets.map(chapter => chapter.id))
  for (const chapter of chapters) {
    if (chapter.id != null && !canonicalChapterIds.has(chapter.id) && hasText(chapter.content, entity.name)) {
      pushManualReview(manualReview, new ProjectCopyText('/source_9ee5668515486982f6711dc3', '章节正文'),
        chapter.title || new ProjectCopyText('/source_0f0dcd3d407c4148aaf323cc', `章节 #${String(chapter.id)}`, { p0: String(chapter.id) }),
        new ProjectCopyText('/source_a9e64cd790d1ba524e2a6b87', '非规范/重复章节未自动修改'))
    }
  }

  const stateCategory = expectedStateCategory(entity, categories, codexEntries)
  if (stateCategory) {
    if (stateCards.some(card =>
      card.category === stateCategory
      && normalizedName(card.entityName) === newKey
      && normalizedName(card.entityName) !== oldKey,
    )) {
      blockers.push(new ProjectCopyText('/source_de535fb921bd4eab36d9dcf9', `新名称「${newName}」已有同类型状态卡，无法证明两张卡应当合并`, { p0: newName }))
    }
    for (const card of stateCards.filter(card =>
      card.category === stateCategory && normalizedName(card.entityName) === oldKey,
    )) {
      addChange(changes, 'stateCards', card, { entityName: card.entityName }, { entityName: newName })
    }
  } else if (stateCards.some(card => normalizedName(card.entityName) === oldKey)) {
    warnings.push(new ProjectCopyText('/source_4c7113828f5362313bcad74d', '该词条没有可证明的状态卡类型映射，同名状态卡仅列入人工复核'))
  }

  if (entity.kind === 'character') {
    for (const fact of temporalFacts.filter(row => row.characterId === entity.id)) {
      addChange(changes, 'temporalFacts', fact, { subjectName: fact.subjectName }, { subjectName: newName })
    }
    for (const row of knowledgeRows.filter(item => item.characterId === entity.id)) {
      addChange(changes, 'knowledgeLedger', row, { characterName: row.characterName }, { characterName: newName })
    }
    for (const row of cultivationRows.filter(item => item.characterId === entity.id)) {
      addChange(changes, 'cultivationProgress', row, { characterName: row.characterName }, { characterName: newName })
    }
    for (const row of itemRows.filter(item => item.characterId === entity.id)) {
      addChange(changes, 'itemLedger', row, { heldByName: row.heldByName }, { heldByName: newName })
    }
  } else if (entity.kind === 'location') {
    for (const fact of temporalFacts.filter(row => row.locationId === entity.id)) {
      addChange(changes, 'temporalFacts', fact, { subjectName: fact.subjectName }, { subjectName: newName })
    }
  } else {
    for (const fact of temporalFacts.filter(row => row.codexEntryId === entity.id)) {
      addChange(changes, 'temporalFacts', fact, { subjectName: fact.subjectName }, { subjectName: newName })
    }
  }

  for (const node of outlineNodes) {
    if (hasText(node.title, entity.name) || hasText(node.summary, entity.name)) {
      pushManualReview(manualReview, new ProjectCopyText('/source_dbd2d7ec9164bc7885374631', '大纲'),
        node.title || new ProjectCopyText('/source_c80b2790b016f7bd740d7ef6', `大纲节点 #${String(node.id)}`, { p0: String(node.id) }),
        new ProjectCopyText('/source_1924e89767b8c4c00de2269d', '标题或摘要含旧名称'))
    }
  }
  for (const row of detailedOutlines) {
    if (hasText(row, entity.name)) {
      pushManualReview(manualReview, new ProjectCopyText('/source_246b4ba831c183da4669fc5a', '详细大纲'),
        new ProjectCopyText('/source_c80b2790b016f7bd740d7ef6', `大纲节点 #${String(row.outlineNodeId)}`, { p0: String(row.outlineNodeId) }),
        new ProjectCopyText('/source_d9bea8d4d54032b446855a37', '自由文本或场景内容含旧名称'))
    }
  }
  for (const row of storyCores) {
    if (hasText(row, entity.name)) {
      pushManualReview(manualReview, new ProjectCopyText('/source_d6a46897afa83acc4a2219e3', '故事核心'),
        new ProjectCopyText('/source_2509483ab017421557069604', `记录 #${String(row.id)}`, { p0: String(row.id) }),
        new ProjectCopyText('/source_256b85963b05f4d4bda190c8', '主线、概念或其他自由文本含旧名称'))
    }
  }
  for (const fact of temporalFacts) {
    if (hasText(fact.value, entity.name) || hasText(fact.sourceQuote, entity.name)) {
      pushManualReview(manualReview, new ProjectCopyText('/source_0be5e086ccee9c59d534756b', '事实账本'),
        new ProjectCopyText('/source_f8aedb42e3b7d9fb7da0130b', `事实 #${String(fact.id)}`, { p0: String(fact.id) }),
        new ProjectCopyText('/source_0677592eef16b4e3f2a6dc3d', '事实值或证据引文含旧名称'))
    }
  }
  for (const card of stateCards) {
    if (hasText(card.fields, entity.name)) {
      pushManualReview(manualReview, new ProjectCopyText('/source_82631fb9cf079ca8f960ddb7', '状态卡内容'), card.entityName,
        new ProjectCopyText('/source_42bfa2bde03e9558f97d3556', '状态字段值含旧名称'), card.category)
    }
  }
  const descriptiveEntities = [
    ...characters.map(row => ({ kind: 'character' as const, row })),
    ...locations.map(row => ({ kind: 'location' as const, row })),
    ...codexEntries.map(row => ({ kind: 'codexEntry' as const, row })),
  ]
  for (const item of descriptiveEntities) {
    if (item.kind === entity.kind && item.row.id === entity.id) continue
    if (hasText(item.row, entity.name)) {
      pushManualReview(
        manualReview,
        new ProjectCopyText('/source_f0f86957acaf73185ae62ea0', `${ENTITY_KIND_LABELS[item.kind]}档案`, { p0: ENTITY_KIND_LABELS[item.kind] }),
        item.row.name,
        new ProjectCopyText('/source_cef2d732cc5d13324995e30d', '描述性字段含旧名称'),
      )
    }
  }

  if (manualReview.length) {
    warnings.push(new ProjectCopyText('/source_8e07dd6f35b969ebf2247269', `另有 ${manualReview.length} 条自由文本或非规范记录需人工复核，未自动改写`, { p0: manualReview.length }))
  }
  warnings.push(new ProjectCopyText('/source_674f7e5fa715bb7f3fb396fd', '角色设计方案等历史快照继续保留当时名称，不随本次改名重写'))
  warnings.push(new ProjectCopyText('/source_e0813d878f351fd9786529b0', '世界共享主档会改名；仅同步当前作品的正文与私域引用，其他作品的内容保持原样'))

  const sorted = sortedChanges(changes)
  const unique = (items: ProjectCopyText[]) => [...new Map(items.map(item => [item.original, item])).values()]
  const messages = { blockers: unique(blockers), warnings: unique(warnings), manualReview, structuredCounts: structuredCounts(sorted) }
  const preview: EntityRenamePreview = {
    scope,
    entity,
    newName,
    messages,
    // The original strings remain part of the existing comparison contract.
    ...renderRenameMessages(messages),
    chapterMatches,
    chapterReplacementCount: chapterMatches.reduce((sum, match) => sum + match.count, 0),
    changes: sorted,
    baseline: '',
  }
  preview.baseline = buildBaseline(preview)
  return preview
}

async function assertCurrentScope(scope: WorkspaceScope): Promise<void> {
  // Read the actual pointer, rather than treating a disposable resolution cache
  // as authority after a dialog or snapshot has awaited another action.
  const project = await db.projects.get(scope.projectId)
  if (project?.activeWorldId !== scope.worldId || project.activeWorkId !== scope.workId) {
    throw new EntityRenameConflict(new ProjectCopyText('/source_5e666f6d9ae444576a41455a', '改名作用域已切换，请回到原作品并重新预览'))
  }
  await resolveScope({ scope })
}

async function getRecord(
  target: EntityRenameRecordChange['target'],
  id: number,
): Promise<Record<string, unknown> | undefined> {
  return await db[target].get(id) as Record<string, unknown> | undefined
}

async function assertRecordState(scope: WorkspaceScope, change: EntityRenameRecordChange, side: 'before' | 'after'): Promise<void> {
  const current = await getRecord(change.target, change.id)
  if (!current) throw new EntityRenameConflict(((sfErrorP07, sfErrorP15) => new ProjectCopyText("/source_ae57901f8a4dab06360cc8cb", `记录已不存在：${sfErrorP07} #${sfErrorP15}`, {p0: sfErrorP07, p1: sfErrorP15}))(`${(change.target)}`, `${(change.id)}`))
  if (!await assertRecordInScope(scope, change.target, current)) throw new EntityRenameConflict(((sfErrorP06, sfErrorP14) => new ProjectCopyText("/source_58049c60affd4d0f545b959b", `记录已离开本次改名作用域：${sfErrorP06} #${sfErrorP14}`, {p0: sfErrorP06, p1: sfErrorP14}))(`${(change.target)}`, `${(change.id)}`))
  const field = getTableSpec(change.target).resourceIdentity?.field
  if (!field || current[field] !== change.resourceUid) throw new EntityRenameConflict(((sfErrorP05, sfErrorP13) => new ProjectCopyText("/source_52c2dec38883c940c873295c", `记录身份已变化：${sfErrorP05} #${sfErrorP13}，请重新预览`, {p0: sfErrorP05, p1: sfErrorP13}))(`${(change.target)}`, `${(change.id)}`))
  const expected = change[side]
  for (const [field, value] of Object.entries(expected)) {
    if (!sameValue(current[field], value)) {
      throw new EntityRenameConflict(((sfErrorP04, sfErrorP12, sfErrorP2) => new ProjectCopyText("/source_afeb7179148c8786e06ed185", `记录已被修改：${sfErrorP04} #${sfErrorP12}.${sfErrorP2}，请重新预览`, {p0: sfErrorP04, p1: sfErrorP12, p2: sfErrorP2}))(`${(change.target)}`, `${(change.id)}`, `${(field)}`))
    }
  }
}

async function applyChange(
  projectId: number,
  scope: WorkspaceScope,
  change: EntityRenameRecordChange,
  side: 'before' | 'after',
): Promise<void> {
  const data = change[side]
  await assertRecordState(scope, change, side === 'after' ? 'before' : 'after')
  if (change.target === 'temporalFacts') {
    // Registered fact-ledger domain extension: only the redundant display name
    // may change, after the same owner, identity and field-CAS checks above.
    if (Object.keys(data).length !== 1 || typeof data.subjectName !== 'string') throw new SfProjectCopyError("/source_97d6a587a79f3a15b2d73bd1", '事实改名仅允许更新主体显示名')
    const updated = await db.temporalFacts.update(change.id, { subjectName: data.subjectName, updatedAt: Date.now() })
    if (updated !== 1) throw ((sfErrorP03) => new SfProjectCopyError("/source_d7c09334564ba1fcd1ca445b", `事实记录未保存：temporalFacts #${sfErrorP03}`, {p0: sfErrorP03}))(`${(change.id)}`)
    return
  }
  const result = await adopt({
    projectId,
    scope,
    target: change.target,
    recordId: change.id,
    mode: 'replace',
    data,
  })
  if (result.written.length !== 1 || result.skipped.length || result.typeErrors.length || result.fkErrors.length) {
    throw ((sfErrorP02, sfErrorP1) => new SfProjectCopyError("/source_3a52df323a4c8589ef95a946", `注册表拒绝更新 ${sfErrorP02} #${sfErrorP1}`, {p0: sfErrorP02, p1: sfErrorP1}))(`${(change.target)}`, `${(change.id)}`)
  }
}

export async function executeEntityRename(
  args: ExecuteEntityRenameArgs,
): Promise<ExecuteEntityRenameResult> {
  const workspaceScope = await resolveScope({ projectId: args.projectId, scope: args.scope })
  await assertCurrentScope(workspaceScope)
  const preview = await buildEntityRenamePreview(workspaceScope, args.entity, args.newName)
  if (preview.baseline !== args.expectedBaseline) throw new EntityRenameConflict(new ProjectCopyText("/source_7852ec0b0ad95dbe582ae8ba", '项目数据已变化，请重新预览后再执行'))
  if (preview.blockers.length) throw new EntityRenameConflict(joinProjectCopyMessages(
    preview.messages.blockers, new ProjectCopyText('/source_01d93ab8adeeb0d35f076697', '；'),
  ))
  args.boundary?.assertReviewedPreview(preview)

  const snapshotId = await args.createSnapshot(args.projectId, args.label, 'manual')
  return db.transaction('rw', transactionTablesFor('importProject'), async transaction => {
    if (args.boundary) await args.boundary.assertCommitAuthority(transaction)
    await assertCurrentScope(workspaceScope)
    const current = await buildEntityRenamePreview(workspaceScope, args.entity, args.newName)
    if (current.baseline !== args.expectedBaseline || current.blockers.length) {
      throw new EntityRenameConflict(new ProjectCopyText("/source_24e2a17417139c212dac5026", '创建快照后项目数据发生变化，已取消改名，请重新预览'))
    }
    args.boundary?.assertReviewedPreview(current)
    for (const change of current.changes) await applyChange(args.projectId, workspaceScope, change, 'after')
    const result: ExecuteEntityRenameResult = {
      snapshotId,
      changedRecords: current.changes.length,
      chapterReplacements: current.chapterReplacementCount,
      undoPatch: {
        label: `${args.label} · 快照 #${snapshotId}`,
        snapshotId,
        projectId: args.projectId,
        scope: workspaceScope,
        entity: args.entity,
        oldName: current.entity.name,
        newName: current.newName,
        changes: current.changes,
      },
    }
    if (args.boundary) {
      for (const change of current.changes) await assertRecordState(workspaceScope, change, 'after')
      await args.boundary.record(result, transaction)
      await args.boundary.assertCommitAuthority(transaction)
    }
    return result
  })
}

async function assertUndoShape(patch: EntityRenameUndoPatch, scope: WorkspaceScope) {
  const reversePreview = await buildEntityRenamePreview(scope, patch.entity, patch.oldName)
  if (reversePreview.blockers.length) {
    const reason = joinProjectCopyMessages(reversePreview.messages.blockers,
      new ProjectCopyText('/source_01d93ab8adeeb0d35f076697', '；'))
    throw new EntityRenameConflict(new ProjectCopyText('/source_f656116adc5d56e2b88037f3',
      `${reason}，请改用项目快照恢复`, { p0: reason }))
  }
  const changeShape = (change: EntityRenameRecordChange) => JSON.stringify({
    target: change.target,
    id: change.id,
    fields: Array.from(new Set([...Object.keys(change.before), ...Object.keys(change.after)])).sort(),
  })
  const expectedShapes = patch.changes.map(changeShape).sort()
  const currentShapes = reversePreview.changes.map(changeShape).sort()
  if (!sameValue(expectedShapes, currentShapes)) {
    throw new EntityRenameConflict(new ProjectCopyText("/source_47dd053a4c367eec04fb15f9", '改名后新增了相关正文或结构化记录，请改用项目快照恢复'))
  }
}

export async function reviewEntityRenameUndoV1(patch: EntityRenameUndoPatch): Promise<void> {
  const workspaceScope = await resolveScope({ projectId: patch.projectId, scope: patch.scope })
  await assertCurrentScope(workspaceScope)
  await assertUndoShape(patch, workspaceScope)
  for (const change of patch.changes) await assertRecordState(workspaceScope, change, 'after')
}

export async function undoEntityRename(patch: EntityRenameUndoPatch, boundary?: EntityRenameUndoBoundary): Promise<number> {
  if (!patch.scope) throw new EntityRenameConflict(new ProjectCopyText("/source_5b48fa388644aa1552baa070", '撤销记录缺少原作品作用域，请使用项目快照恢复'))
  const workspaceScope = await resolveScope({ projectId: patch.projectId, scope: patch.scope })
  await assertCurrentScope(workspaceScope)
  await db.transaction('rw', transactionTablesFor('importProject'), async transaction => {
    if (boundary) await boundary.assertCommitAuthority(transaction)
    await assertCurrentScope(workspaceScope)
    if (boundary) await boundary.assertReviewedPatch(transaction)
    await assertUndoShape(patch, workspaceScope)
    for (const change of [...patch.changes].reverse()) {
      await applyChange(patch.projectId, workspaceScope, change, 'before')
    }
    if (boundary) {
      for (const change of patch.changes) await assertRecordState(workspaceScope, change, 'before')
      await boundary.record(transaction)
      await boundary.assertCommitAuthority(transaction)
    }
  })
  return patch.changes.length
}
