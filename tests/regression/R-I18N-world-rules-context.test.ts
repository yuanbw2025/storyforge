import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import ts from 'typescript'
import { beforeAll, beforeEach, afterEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/world-rules-v1.json'
import { buildWorldRulesManifest, assertWorldRulesContextSources, WORLD_RULE_NODE_MESSAGE_KEYS, RULE_KEYWORD_CATEGORY_MESSAGE_KEYS, worldRuleNodeLabel } from '../../src/lib/ai/world-rules-context-text'
import { buildWorldRulesManifest as compatibleManifest, buildWorldRulesContext } from '../../src/lib/ai/world-rules-manifest'
import { formatWorldGroupDirectory } from '../../src/lib/ai/world-group-context-text'
import { readAgentWorldGroups } from '../../src/lib/agent/read-sources'
import { WORLD_RULE_TREE, CONFLICT_PRIORITY_LABELS, createEmptyProfile, type WorldRulesProfile } from '../../src/lib/types/world-rules'
import { KEYWORD_CATEGORY_LABELS, type HistoricalKeyword, type HistoricalTimelineEvent } from '../../src/lib/types/history'
import type { WorldGroup, WorldGroupLink } from '../../src/lib/types/world-group'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { setLang } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { CONTEXT_SOURCES } from '../../src/lib/registry/context-sources'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'

prepareLanguageSwitches()

beforeAll(async () => {
  await Promise.all(SUPPORTED_LOCALES.map(prepareRegisteredContextLocale))
  await Promise.all([import('../../src/lib/export/runtime-export-integrity'), import('../../src/lib/world-engine/source-receipt'), import('../../src/lib/work-cover/backup')])
})
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_RULES_CONTEXT') })); await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
const legacy = [...gold.manifestCases, ...gold.legacyScalarCases]
const profile = (value: unknown) => value as WorldRulesProfile | null
const options = (value: unknown) => value as { timelineEvents?: HistoricalTimelineEvent[]; keywords?: HistoricalKeyword[] }
const source = (key: 'worldRules' | 'worldGroups') => CONTEXT_SOURCES.find(item => item.key === key)!
const headings = (text: string) => text.split('\n').filter(line => line.startsWith('▸ '))
const full = gold.manifestCases.find(item => item.id === 'all-builtins-priorities-categories')!
async function exportHash(projectId: number) { const data = await exportProjectJSON(projectId); data.exportedAt = 0; return hashCanonicalValue(data) }

it.each(legacy)('$id retains the independently executed complete old Chinese manifest, hash and original values', item => {
  const before = JSON.stringify(item), p = profile(item.profile), o = options(item.options)
  for (const text of [buildWorldRulesManifest(p, o), compatibleManifest(p, o), buildWorldRulesManifest(p, { ...o, translator: registeredContextTranslator('zh-CN') })]) {
    expect(text).toBe(item.expected); expect(createHash('sha256').update(text).digest('hex')).toBe(item.sha256)
  }
  expect(JSON.stringify(item)).toBe(before)
})
it.each(gold.directoryCases.filter(item => item.id !== 'missing-scope'))('$id retains the old ordered/bounded directory, raw protocol IDs and original text', item => {
  const before = JSON.stringify(item), groups = structuredClone(item.groups).sort((left, right) => left.order - right.order) as WorldGroup[], links = item.links as WorldGroupLink[]
  const text = formatWorldGroupDirectory(groups, links)
  expect(text).toBe(item.expected); expect(createHash('sha256').update(text).digest('hex')).toBe(item.sha256)
  expect(JSON.stringify(item)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s presents all82built-in nodes,5keyword categories and3priorities natively without rewriting original material', locale => {
  const p = structuredClone(full.profile) as unknown as WorldRulesProfile, o = structuredClone(full.options) as unknown as { timelineEvents: HistoricalTimelineEvent[]; keywords: HistoricalKeyword[] }
  for (const [id, entry] of Object.entries(p.entries)) { entry.historicalAnchors = 'Original reference '+id+' {value} 😀'; entry.fictionalAdaptations = 'Original fiction '+id+' <tag> {{key}}' }
  p.globalNote = '  Original global note {value} 😀  '
  o.timelineEvents.forEach((event, index) => { event.date = 'Original date '+index; event.title = 'Original event '+index; event.description = 'Original description '+index })
  o.keywords.forEach(word => { word.keyword = 'Original keyword '+word.category; word.description = 'Original explanation '+word.category })
  const before = JSON.stringify({ p, o }), t = registeredContextTranslator(locale), text = buildWorldRulesManifest(p, { ...o, translator: t })
  expect(Object.keys(WORLD_RULE_NODE_MESSAGE_KEYS)).toHaveLength(82); expect(Object.keys(RULE_KEYWORD_CATEGORY_MESSAGE_KEYS)).toHaveLength(5)
  for (const node of gold.metadata.nodes) { expect(text).toContain(node.icon+' '+worldRuleNodeLabel(node.id, t)); expect(text).toContain(p.entries[node.id].historicalAnchors); expect(text).toContain(p.entries[node.id].fictionalAdaptations) }
  for (const [category] of gold.metadata.categories) expect(text).toContain(t(RULE_KEYWORD_CATEGORY_MESSAGE_KEYS[category]!))
  expect(text).toContain(t('rulePriority_historical')); expect(text).toContain(t('rulePriority_balanced')); expect(text).toContain(t('rulePriority_fictional'))
  expect(text.indexOf('Original date 1')).toBeLessThan(text.indexOf('Original date 0')); expect(text).toContain('Original global note {value} 😀')
  expect(text).toContain(t('worldRulesSourceBoundary')); expect(text.endsWith(t('worldRulesEnd'))).toBe(true)
  if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  expect(JSON.stringify({ p, o })).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s preserves every original custom label, date, keyword, note and uncut author entry', locale => {
  const t = registeredContextTranslator(locale)
  for (const item of gold.manifestCases.filter(item => ['custom-nested-and-unknown', 'long-author-material-not-cut', 'only-events-and-keywords'].includes(item.id))) {
    const p = profile(item.profile)!, o = options(item.options), before = JSON.stringify(item), text = buildWorldRulesManifest(p, { ...o, translator: t })
    for (const entry of Object.values(p.entries)) { if (entry.historicalAnchors.trim()) expect(text).toContain(entry.historicalAnchors.trim()); if (entry.fictionalAdaptations.trim()) expect(text).toContain(entry.fictionalAdaptations.trim()) }
    for (const event of o.timelineEvents ?? []) { expect(text).toContain(event.date); expect(text).toContain(event.title); if (event.description) expect(text).toContain(event.description) }
    for (const word of o.keywords ?? []) { expect(text).toContain(word.keyword); if (word.description) expect(text).toContain(word.description) }
    if (p.globalNote?.trim()) expect(text).toContain(p.globalNote.trim())
    if (item.id === 'custom-nested-and-unknown') { expect(text).toContain('作者自定义组 {root}'); expect(text).toContain('作者子节点 {child}'); expect(text).toContain('作者内置组子项'); expect(text).toContain('future.node'); expect(text).toContain('future-category') }
    expect(JSON.stringify(item)).toBe(before)
  }
})
it.each(SUPPORTED_LOCALES)('%s keeps originally distinct groups separate when native headings coincide, retaining their source IDs', locale => {
  const t = registeredContextTranslator(locale), original = gold.manifestCases.find(item => item.id === 'native-display-group-collision')!, p = structuredClone(original.profile) as unknown as WorldRulesProfile
  const root = p.customNodes.find(node => node.parentId === null)!, native = worldRuleNodeLabel('era', t)!
  root.label = native
  const before = JSON.stringify(p), text = buildWorldRulesManifest(p, { translator: t }), h = headings(text)
  expect(h).toHaveLength(locale === 'zh-CN' ? 1 : 2); expect(text).toContain(root.label)
  if (locale !== 'zh-CN') { expect(h.some(line => line.endsWith('era]'))).toBe(true); expect(h.some(line => line.includes('native-duplicate-root]'))).toBe(true) }
  expect(JSON.stringify(p)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s retains the original canonical merged group and its authored label without guessing label provenance', locale => {
  const item = gold.manifestCases.find(item => item.id === 'canonical-group-collision')!, p = profile(item.profile)!, t = registeredContextTranslator(locale), before = JSON.stringify(item)
  const text = buildWorldRulesManifest(p, { translator: t })
  expect(headings(text)).toHaveLength(1); expect(text).toContain(p.customNodes[0].label); expect(text).toContain(p.customNodes[1].label)
  if (locale !== 'zh-CN') expect(headings(text)[0]).toContain(worldRuleNodeLabel('era', t))
  expect(JSON.stringify(item)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s preserves directory protocols,180UTF16 descriptions,80link bound and fallback source IDs', locale => {
  const item = gold.directoryCases.find(item => item.id === 'ordered-bounded-originals')!, groups = structuredClone(item.groups).sort((left, right) => left.order - right.order) as WorldGroup[], links = item.links as WorldGroupLink[], t = registeredContextTranslator(locale), before = JSON.stringify(item)
  const text = formatWorldGroupDirectory(groups, links, t)
  expect(text).toContain(groups[0].name); expect(text.indexOf(groups[1].name)).toBeLessThan(text.indexOf(groups[2].name))
  expect(text).toContain('primary'); expect(text).toContain('traversal'); expect(text).toContain('parallel'); expect(text).toContain('#999')
  expect(text).toContain(groups[1].description.slice(0, 180)); expect(text).not.toContain(groups[1].description)
  expect(text).toContain('作者通道 79'); expect(text).not.toContain('作者通道 80'); expect(text.split('\n').filter(line => line.includes(' → '))).toHaveLength(80)
  expect(JSON.stringify(item)).toBe(before)
})
async function fixture() {
  const f = await seedCurrentWorkspace('Original Work'), other = await seedCurrentWorkspace('Other Work')
  const addGroup = async (scope: typeof f.scope, name: string, order: number, type: WorldGroup['type']) => db.worldGroups.add(stampNewRecord(scope, 'worldGroups', { projectId: scope.projectId, name, description: 'Original group description', type, order, createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as WorldGroup) as Promise<number>
  const groupId = await addGroup(f.scope, 'Selected primary', 0, 'primary'), secondGroupId = await addGroup(f.scope, 'Another group', 1, 'traversal'), foreignGroup = await addGroup(other.scope, 'FOREIGN_GROUP', 0, 'primary')
  await db.worldGroupLinks.add(stampNewRecord(f.scope, 'worldGroupLinks', { projectId: f.scope.projectId, fromGroupId: groupId, toGroupId: secondGroupId, linkType: 'portal', name: 'Original passage', description: '', bidirectional: false, createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as WorldGroupLink)
  const selected: WorldRulesProfile = { ...createEmptyProfile(f.scope.projectId), worldGroupId: groupId, entries: { 'era.period': { historicalAnchors: 'Original reference', fictionalAdaptations: 'Original fictional choice', priority: 'balanced' } }, globalNote: '作者全局备注 {note} 😀', createdAt: 1, updatedAt: 1 }
  const selectedId = await db.worldRulesProfiles.add(stampNewRecord(f.scope, 'worldRulesProfiles', selected, { owner: 'world' })) as number
  await db.worldRulesProfiles.add(stampNewRecord(f.scope, 'worldRulesProfiles', { ...selected, worldGroupId: secondGroupId, globalNote: 'UNSELECTED_PROFILE' }, { owner: 'world' }))
  await db.worldRulesProfiles.add(stampNewRecord(other.scope, 'worldRulesProfiles', { ...selected, projectId: other.scope.projectId, worldGroupId: foreignGroup, globalNote: 'FOREIGN_PROFILE' }, { owner: 'world' }))
  const event = { projectId: f.scope.projectId, era: 'custom', date: 'UNSELECTED_DATE', title: 'UNSELECTED_EVENT', year: 1, description: 'Private other group history', isHistorical: true, worldGroupId: secondGroupId, createdAt: 1, updatedAt: 1 } as HistoricalTimelineEvent
  await db.historicalTimelineEvents.add(stampNewRecord(f.scope, 'historicalTimelineEvents', event, { owner: 'world' }))
  const word = { projectId: f.scope.projectId, keyword: 'UNSELECTED_KEYWORD', category: 'culture', era: 'custom', description: 'Private other group word', worldGroupId: secondGroupId, createdAt: 1, updatedAt: 1 } as HistoricalKeyword
  await db.historicalKeywords.add(stampNewRecord(f.scope, 'historicalKeywords', word, { owner: 'world' }))
  return { f, other, groupId, secondGroupId, selected, selectedId }
}
it.each(SUPPORTED_LOCALES)('%s: actual registered readers/assembly fix their language before DB waits and preserve scope, budgets and export hash', async locale => {
  const { f, groupId, selected } = await fixture(), before = await exportHash(f.scope.projectId), t = registeredContextTranslator(locale), different = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  const hook = (row: WorldRulesProfile) => { setLang(different); return row }; db.worldRulesProfiles.hook('reading', hook)
  let assembled: Awaited<ReturnType<typeof assembleContext>>
  try { assembled = await assembleContext({ locale, projectId: f.scope.projectId, scope: f.scope, worldGroupId: groupId, sourceKeys: ['worldGroups', 'worldRules'], inputBudgetTokens: 100_000 }) }
  finally { db.worldRulesProfiles.hook('reading').unsubscribe(hook) }
  expect(assembled.trimmed).toEqual([]); expect(assembled.text).toContain(buildWorldRulesManifest(selected, { translator: t }))
  expect(assembled.text).toContain('Selected primary'); expect(assembled.text).toContain('Another group'); expect(assembled.text).toContain('Original passage')
  expect(assembled.segments.map(segment => segment.label).sort()).toEqual([t('labelWorldGroups'), t('labelWorldRules')].sort())
  for (const secret of ['FOREIGN_GROUP', 'FOREIGN_PROFILE', 'UNSELECTED_PROFILE', 'UNSELECTED_EVENT', 'UNSELECTED_KEYWORD']) expect(assembled.text).not.toContain(secret)
  if (locale !== 'zh-CN') expect(assembled.text.replaceAll(selected.globalNote!, '')).not.toMatch(/\p{Script=Han}/u)
  expect(assembled.sourceEvidence?.map(row => row.key)).toEqual(['worldGroups', 'worldRules']); expect(await exportHash(f.scope.projectId)).toBe(before)
  for (const key of ['worldGroups', 'worldRules'] as const) {
    const input = { locale, projectId: f.scope.projectId, scope: f.scope, worldGroupId: groupId }, pending = source(key).read(input)
    input.locale = different
    const actual = await pending
    if (key === 'worldRules') expect(actual).toBe(buildWorldRulesManifest(selected, { translator: t }))
    else expect(actual).toContain(t('worldGroupsHeading'))
  }
})
it.each(SUPPORTED_LOCALES)('%s: default-profile fallback and explicit-null filtering remain separate;missing profile or scope do not read children', async locale => {
  const { f, groupId, selectedId } = await fixture(), t = registeredContextTranslator(locale)
  expect(await buildWorldRulesContext(f.scope.projectId, undefined, f.scope, t)).toContain('作者全局备注 {note} 😀')
  expect(await buildWorldRulesContext(f.scope.projectId, undefined, f.scope, t)).not.toContain('UNSELECTED_EVENT')
  const nullProfile = { ...createEmptyProfile(f.scope.projectId), worldGroupId: null, globalNote: 'Original default note', createdAt: 1, updatedAt: 1 }
  await db.worldRulesProfiles.add(stampNewRecord(f.scope, 'worldRulesProfiles', nullProfile, { owner: 'world' }))
  expect(await buildWorldRulesContext(f.scope.projectId, undefined, f.scope, t)).toContain('UNSELECTED_EVENT')
  expect(await buildWorldRulesContext(f.scope.projectId, null, f.scope, t)).not.toContain('UNSELECTED_EVENT')
  await db.worldRulesProfiles.delete(selectedId)
  let reads = 0; const child = (row: unknown) => { reads++; return row }
  db.historicalTimelineEvents.hook('reading', child); db.historicalKeywords.hook('reading', child)
  try { expect(await buildWorldRulesContext(f.scope.projectId, groupId, f.scope, t)).toBe(''); expect(reads).toBe(0) }
  finally { db.historicalTimelineEvents.hook('reading').unsubscribe(child); db.historicalKeywords.hook('reading').unsubscribe(child) }
  expect(await readAgentWorldGroups({ projectId: f.scope.projectId, locale })).toBe('')
})
it('rejects changed/added built-in node/category/priority labels while leaving every custom author label alone', () => {
  assertWorldRulesContextSources()
  const node = WORLD_RULE_TREE[0], oldNode = node.label, oldCategory = KEYWORD_CATEGORY_LABELS.technology, oldPriority = CONFLICT_PRIORITY_LABELS.balanced
  try { node.label = 'Changed built-in label'; expect(assertWorldRulesContextSources).toThrow('I18N_WORLD_RULES_SOURCE_STALE') } finally { node.label = oldNode }
  try { KEYWORD_CATEGORY_LABELS.technology = 'Changed category'; expect(assertWorldRulesContextSources).toThrow('I18N_WORLD_RULES_SOURCE_STALE') } finally { KEYWORD_CATEGORY_LABELS.technology = oldCategory }
  try { CONFLICT_PRIORITY_LABELS.balanced = 'Changed priority'; expect(assertWorldRulesContextSources).toThrow('I18N_WORLD_RULES_SOURCE_STALE') } finally { CONFLICT_PRIORITY_LABELS.balanced = oldPriority }
  try { WORLD_RULE_TREE.push({ id: 'future-node', label: 'Future node', icon: '' }); expect(assertWorldRulesContextSources).toThrow('I18N_WORLD_RULES_SOURCE_STALE') } finally { WORLD_RULE_TREE.pop() }
  assertWorldRulesContextSources(); expect(worldRuleNodeLabel('toString')).toBeUndefined(); expect(worldRuleNodeLabel('future-node')).toBeUndefined()
})
it('keeps both text projections pure and blocks new owned Han in the migrated formatter/reader boundaries', () => {
  for (const file of ['src/lib/ai/world-rules-context-text.ts', 'src/lib/ai/world-group-context-text.ts']) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    const imports = ast.statements.filter(ts.isImportDeclaration).filter(node => !node.importClause?.isTypeOnly).map(node => (node.moduleSpecifier as ts.StringLiteral).text)
    expect(imports.every(path => path.startsWith('../types/') || path.startsWith('../../i18n/') || path === '../history/year-format')).toBe(true)
    const walk = (node: ts.Node) => {
      if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) expect(node.text).not.toMatch(/\p{Script=Han}/u)
      if (ts.isIdentifier(node)) expect(['getLang', 'getState', 'db', 'fetch'].includes(node.text)).toBe(false)
      ts.forEachChild(node, walk)
    }; walk(ast)
  }
  const file = 'src/lib/agent/read-sources.ts', ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const fn = ast.statements.filter(ts.isFunctionDeclaration).find(node => node.name?.text === 'readAgentWorldGroups')!
  expect(fn.getText(ast)).not.toMatch(/\p{Script=Han}/u)
})

it('verifies the admitted shared main date comparator module has no application state, IO or imports', () => {
 const file = 'src/lib/history/year-format.ts', ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
 expect(ast.statements.every(ts.isFunctionDeclaration)).toBe(true)
 const walk = (node: ts.Node) => { if (ts.isIdentifier(node)) expect(['getLang', 'getState', 'db', 'fetch', 'window', 'navigator', 'localStorage', 'Date'].includes(node.text)).toBe(false); ts.forEachChild(node, walk) }; walk(ast)
 for (const consumer of ['src/lib/ai/world-rules-context-text.ts', 'src/lib/ai/world-rules-manifest.ts']) {
   const source = readFileSync(consumer, 'utf8')
   expect(source).toContain("from '../history/year-format'"); expect(source).not.toContain("from '../history/year'")
 }
})
