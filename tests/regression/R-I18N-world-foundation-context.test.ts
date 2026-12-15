import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { beforeAll, beforeEach, afterEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/world-foundation-v1.json'
import { formatWorldviewBlock, formatStoryCoreBlock } from '../../src/lib/ai/world-foundation-context-text'
import { formatWorldviewBlock as compatibleWorldview, formatStoryCoreBlock as compatibleStoryCore } from '../../src/lib/ai/context-builder'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { setLang } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { CONTEXT_SOURCES } from '../../src/lib/registry/context-sources'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import type { Worldview, StoryCore, WorldGroup } from '../../src/lib/types'

prepareLanguageSwitches()

beforeAll(async () => {
  await Promise.all(SUPPORTED_LOCALES.map(prepareRegisteredContextLocale))
  await Promise.all([import('../../src/lib/export/runtime-export-integrity'), import('../../src/lib/world-engine/source-receipt'), import('../../src/lib/work-cover/backup')])
})
beforeEach(async () => { vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_FOUNDATION_CONTEXT') })); await db.delete(); await db.open() })
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
const full = gold.cases.find(item => item.id === 'complete')!
const worldview = full.worldview as unknown as Worldview, storyCore = full.storyCore as unknown as StoryCore
const source = (key: 'worldview' | 'storyCore') => CONTEXT_SOURCES.find(item => item.key === key)!
async function exportHash(projectId: number) { const data = await exportProjectJSON(projectId); data.exportedAt = 0; return hashCanonicalValue(data) }

it.each(gold.cases)('$id: original API preserves captured framing and delivers all resource fields in full', item => {
  const before = JSON.stringify(item), w = item.worldview as unknown as Worldview | null, s = item.storyCore as unknown as StoryCore | null
  let expected = item.expected.worldview
  // The historical fixture stays immutable; main now delivers these fields in full.
  for (const [key, label, limit] of [['rareCreatures', '珍禽异兽：', 80], ['herbs', '灵药草药：', 80], ['minerals', '矿石矿料：', 80], ['others', '其他物产：', 60]] as const) {
    const value = w?.naturalResources?.[key]
    if (value) expected = expected.replace(label + value.slice(0, limit), label + value)
  }
  expect(formatWorldviewBlock(w)).toBe(expected); expect(formatStoryCoreBlock(s)).toBe(item.expected.storyCore)
  expect(compatibleWorldview(w)).toBe(expected); expect(compatibleStoryCore(s)).toBe(item.expected.storyCore)
  const t = registeredContextTranslator('zh-CN')
  expect(formatWorldviewBlock(w, t)).toBe(expected); expect(formatStoryCoreBlock(s, t)).toBe(item.expected.storyCore)
  expect(JSON.stringify(item)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s: every populated owned field and heading is native while original markup, braces and excerpt boundaries remain exact', locale => {
  const before = JSON.stringify(full), t = registeredContextTranslator(locale), w = formatWorldviewBlock(worldview, t), s = formatStoryCoreBlock(storyCore, t)
  for (const key of ['worldOrigin', 'powerHierarchy', 'worldStructure', 'worldDimensions', 'continentLayout', 'regionDimensions', 'mountainsRivers', 'climateByRegion', 'naturalResourceOverview', 'races', 'factionLayout', 'politicsOverview', 'economyOverview', 'cultureOverview', 'internalConflicts', 'itemDesign'] as const) expect(w).toContain(worldview[key])
  for (const value of [worldview.divineDesign!.divineRank, worldview.divineDesign!.divineNames, worldview.divineDesign!.divineRules]) expect(w).toContain(value)
  for (const key of ['rareCreatures', 'herbs', 'minerals', 'others'] as const) expect(w).toContain(worldview.naturalResources![key])
  for (const key of ['logline', 'concept', 'theme', 'centralConflict', 'plotPattern', 'mainPlot', 'subPlots'] as const) expect(s).toContain(storyCore[key])
  expect(w.startsWith(t('worldviewHeading') + '\n')).toBe(true); expect(s.startsWith(t('storyCoreHeading') + '\n')).toBe(true)
  expect(w + s).not.toContain('DO_NOT_OUTPUT_UNKNOWN_FIELD'); expect(JSON.stringify(full)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s: controlled Latin author material leaves no system Han, including divinity and all four resource categories', locale => {
  const w = JSON.parse(JSON.stringify(worldview).replaceAll('作者原文', 'Author original')) as Worldview
  const s = JSON.parse(JSON.stringify(storyCore).replaceAll('作者原文', 'Author original')) as StoryCore
  const t = registeredContextTranslator(locale), text = formatWorldviewBlock(w, t) + '\n' + formatStoryCoreBlock(s, t)
  if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  expect(text).toContain('{value}'); expect(text).toContain('*Original markdown*')
  const edge = gold.cases.find(item => item.id === 'resource-boundaries')!.worldview as unknown as Worldview
  const complete = formatWorldviewBlock(edge, t)
  expect(complete).toContain('a'.repeat(79) + '😀Z')
  expect(complete).toContain('b'.repeat(80) + 'Z')
  expect(complete).toContain('c'.repeat(81))
  expect(complete).toContain('d'.repeat(59) + '😀Z')
})
async function fixture() {
  const f = await seedCurrentWorkspace('Author Work')
  const other = await seedCurrentWorkspace('Other Work')
  const groupId = await db.worldGroups.add(stampNewRecord(f.scope, 'worldGroups', { name: 'Selected group', description: '', type: 'traversal', order: 1, createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as WorldGroup) as number
  const selected = { ...structuredClone(worldview), projectId: f.scope.projectId, worldGroupId: groupId, createdAt: 1, updatedAt: 1 }
  const currentStory = { ...structuredClone(storyCore), projectId: f.scope.projectId, createdAt: 1, updatedAt: 1 }
  Reflect.deleteProperty(selected, 'privateUnknown'); Reflect.deleteProperty(currentStory, 'privateUnknown')
  await db.worldviews.add(stampNewRecord(f.scope, 'worldviews', selected, { owner: 'world' }))
  await db.worldviews.add(stampNewRecord(f.scope, 'worldviews', { projectId: f.scope.projectId, worldGroupId: null, worldOrigin: 'Unselected default origin', createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as Worldview)
  await db.storyCores.add(stampNewRecord(f.scope, 'storyCores', currentStory, { owner: 'work' }))
  await db.worldviews.add(stampNewRecord(other.scope, 'worldviews', { projectId: other.scope.projectId, worldGroupId: groupId, worldOrigin: 'FOREIGN_WORLD_ORIGIN', createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as Worldview)
  await db.storyCores.add(stampNewRecord(other.scope, 'storyCores', { projectId: other.scope.projectId, logline: 'FOREIGN_WORK_STORY', createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as StoryCore)
  return { f, groupId, selected, currentStory }
}
it.each(SUPPORTED_LOCALES)('%s: actual registered assembly renders both full selected sources with the captured language and preserves DB/export/owner boundaries', async locale => {
  const { f, groupId, selected, currentStory } = await fixture(), before = await exportHash(f.scope.projectId)
  const t = registeredContextTranslator(locale), different = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  const reading = (value: Worldview) => { setLang(different); return value }; db.worldviews.hook('reading', reading)
  let assembled: Awaited<ReturnType<typeof assembleContext>>
  try { assembled = await assembleContext({ locale, projectId: f.scope.projectId, scope: f.scope, worldGroupId: groupId, sourceKeys: ['worldview', 'storyCore'], inputBudgetTokens: 100_000 }) }
  finally { db.worldviews.hook('reading').unsubscribe(reading) }
  expect(assembled.text).toContain(formatWorldviewBlock(selected, t)); expect(assembled.text).toContain(formatStoryCoreBlock(currentStory, t))
  expect(assembled.trimmed).toEqual([]); expect(assembled.sourceEvidence?.map(item => item.key)).toEqual(['worldview', 'storyCore'])
  expect(assembled.text).not.toContain('Unselected default origin'); expect(assembled.text).not.toContain('FOREIGN_WORLD_ORIGIN'); expect(assembled.text).not.toContain('FOREIGN_WORK_STORY')
  expect(assembled.segments.map(segment => segment.label).sort()).toEqual([t('labelWorldview'), t('labelStoryCore')].sort()); expect(await exportHash(f.scope.projectId)).toBe(before)
  const defaultRead = await source('worldview').read({ locale, projectId: f.scope.projectId, scope: f.scope, worldGroupId: null })
  expect(defaultRead).toBe(formatWorldviewBlock({ worldOrigin: 'Unselected default origin' } as Worldview, t))
  expect(await source('worldview').read({ locale, projectId: f.scope.projectId, scope: f.scope })).toBe('')
})
it.each(SUPPORTED_LOCALES)('%s: both direct registered readers fix their translator before asynchronous DB work even if caller input is changed', async locale => {
  const { f, groupId, selected, currentStory } = await fixture(), t = registeredContextTranslator(locale)
  const different = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  for (const key of ['worldview', 'storyCore'] as const) {
    const input = { locale: locale as LangCode, projectId: f.scope.projectId, scope: f.scope, worldGroupId: groupId }
    const pending = source(key).read(input); input.locale = different; setLang(different)
    expect(await pending).toBe(key === 'worldview' ? formatWorldviewBlock(selected, t) : formatStoryCoreBlock(currentStory, t))
  }
})
it('keeps projections pure, covers their declared author fields and rejects new hardcoded owned Chinese', () => {
  const file = 'src/lib/ai/world-foundation-context-text.ts', ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const imports = ast.statements.filter(ts.isImportDeclaration).filter(node => !node.importClause?.isTypeOnly).map(node => (node.moduleSpecifier as ts.StringLiteral).text)
  expect(imports).toEqual(['../../i18n/registered-context-source'])
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) expect(node.text).not.toMatch(/\p{Script=Han}/u)
    if (ts.isIdentifier(node)) expect(['getLang', 'getState', 'db', 'fetch'].includes(node.text)).toBe(false)
    ts.forEachChild(node, visit)
  }; visit(ast)
  const typesFile = 'src/lib/types/worldview.ts'
  const definitions = ts.createSourceFile(typesFile, readFileSync(typesFile, 'utf8'), ts.ScriptTarget.Latest, true)
  const metadata = new Set(['id', 'projectId', 'worldGroupId', 'createdAt', 'updatedAt'])
  for (const [name, receiver] of [['Worldview', 'wv'], ['StoryCore', 'sc'], ['NaturalResources', 'nr'], ['DivineDesign', 'd']] as const) {
    const declaration = definitions.statements.filter(ts.isInterfaceDeclaration).find(node => node.name.text === name)
    if (!declaration) throw Error('Missing author-record declaration: ' + name)
    const expected = declaration.members.filter(ts.isPropertySignature).map(node => node.name.getText(definitions)).filter(key => !metadata.has(key)).sort()
    const reads = new Set<string>()
    const properties = (node: ts.Node) => {
      if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === receiver) reads.add(node.name.text)
      ts.forEachChild(node, properties)
    }; properties(ast)
    expect([...reads].sort(), name + ' author fields require a presentation disposition').toEqual(expected)
  }
})
