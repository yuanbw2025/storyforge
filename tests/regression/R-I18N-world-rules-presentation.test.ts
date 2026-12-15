import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import ts from 'typescript'
import { afterEach, expect, it } from 'vitest'
import gold from '../fixtures/i18n/world-rules-ui-source-v1.json'
import { WORLD_RULE_TREE, CONFLICT_PRIORITY_LABELS, createEmptyEntry, type WorldRuleNodeDef } from '../../src/lib/types/world-rules'
import { WORLD_RULE_UI_CATALOGS, WorldRulesGuardErrorV1, worldRulesFailureText, worldRuleTreePresentation, worldRulePrioritiesPresentation, worldRulesDisplayContextTranslator } from '../../src/i18n/world-rules-ui'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { worldRuleNodeLabel } from '../../src/lib/ai/world-rules-context-text'
import { setLang } from '../../src/i18n'

afterEach(() => setLang('zh-CN'))
const flatten = (nodes: WorldRuleNodeDef[]): WorldRuleNodeDef[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])])
it('binds all source metadata to an independently captured pre-edit tree; stable IDs, defaults and original type source remain unchanged', () => {
  expect(createHash('sha256').update(readFileSync('src/lib/types/world-rules.ts')).digest('hex')).toBe(gold.sourceHash)
  expect(WORLD_RULE_TREE).toEqual(gold.tree); expect(CONFLICT_PRIORITY_LABELS).toEqual(gold.priorities)
  expect(createEmptyEntry()).toEqual(gold.emptyEntry)
  expect(flatten(WORLD_RULE_TREE)).toHaveLength(82)
  expect(flatten(WORLD_RULE_TREE).flatMap(node => node.hints ?? [])).toHaveLength(259)
})
it.each(SUPPORTED_LOCALES)('%s presents the complete compiled taxonomy/hints and stored priority values without mutating canonical definitions', locale => {
  const old = structuredClone(WORLD_RULE_TREE), view = worldRuleTreePresentation(locale), nodes = flatten(view), source = flatten(WORLD_RULE_TREE)
  const t = worldRulesDisplayContextTranslator(locale)
  expect(nodes).toHaveLength(82)
  expect(nodes.map(node => [node.id, node.icon, node.children?.map(child => child.id)])).toEqual(source.map(node => [node.id, node.icon, node.children?.map(child => child.id)]))
  for (const node of nodes) expect(node.label).toBe(worldRuleNodeLabel(node.id, t))
  const hints = nodes.flatMap(node => node.hints ?? [])
  expect(hints).toHaveLength(259)
  expect(Object.keys(WORLD_RULE_UI_CATALOGS[locale])).toHaveLength(326)
  expect(worldRulePrioritiesPresentation(locale).map(row => row.value)).toEqual(Object.keys(CONFLICT_PRIORITY_LABELS))
  if (locale === 'zh-CN') expect(view).toEqual(gold.tree)
  else expect(JSON.stringify({ nodes, priorities: worldRulePrioritiesPresentation(locale) })).not.toMatch(/\p{Script=Han}/u)
  expect(WORLD_RULE_TREE).toEqual(old)
  view[0].label = 'Presentation only'; view[0].children![0].hints![0] = 'Presentation only'
  expect(WORLD_RULE_TREE).toEqual(old)
})
it.each(['edit', 'add', 'remove'] as const)('rejects a source hint %s until all language resources are synchronized', change => {
  const hints = WORLD_RULE_TREE[0].children![0].hints!, before = [...hints]
  try {
    if (change === 'edit') hints[0] = 'Changed source hint'
    if (change === 'add') hints.push('New source hint')
    if (change === 'remove') hints.pop()
    expect(() => worldRuleTreePresentation('en')).toThrow('I18N_WORLD_RULE_HINT_SOURCE_CHANGED')
  } finally { hints.splice(0, hints.length, ...before) }
})
it.each(SUPPORTED_LOCALES)('%s formats typed guards natively while preserving exact legacy messages and refusing to guess arbitrary diagnostic text', locale => {
  const error = new WorldRulesGuardErrorV1('errorConcurrentEdit')
  expect(error.message).toBe(WORLD_RULE_UI_CATALOGS['zh-CN'].errorConcurrentEdit)
  expect(worldRulesFailureText(locale, error)).toBe(WORLD_RULE_UI_CATALOGS[locale].errorConcurrentEdit)
  expect(worldRulesFailureText(locale, Error(error.message))).toBe(WORLD_RULE_UI_CATALOGS[locale].errorAction)
  if (locale !== 'zh-CN') expect(worldRulesFailureText(locale, error)).not.toMatch(/\p{Script=Han}/u)
})
it('contains no remaining fixed Chinese UI string literals or JSX text in the three edited components/store; comments are not product text', () => {
  for (const file of ['src/components/worldview/WorldRulesPanel.tsx', 'src/components/worldview/WorldRulesNavigation.tsx', 'src/components/worldview/WorldRuleEntryEditor.tsx', 'src/stores/world-rules.ts']) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visit = (node: ts.Node) => {
      if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) expect(node.text, file).not.toMatch(/\p{Script=Han}/u)
      ts.forEachChild(node, visit)
    }
    visit(ast)
  }
})
