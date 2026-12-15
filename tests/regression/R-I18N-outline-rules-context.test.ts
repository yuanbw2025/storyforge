import { afterEach, expect, it } from 'vitest'
import gold from '../fixtures/i18n/outline-rules-context-legacy-v1.json'
import runtime from '../fixtures/i18n/outline-rules-runtime-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareOutlineRulesGenerationLocale, outlineRulesGenerationTranslator, outlineRulesPovLabel } from '../../src/i18n/outline-rules-generation'
import { buildCharacterContext, buildTargetCharacterContext, buildCreativeRulesContext } from '../../src/lib/ai/context-builder'
import { formatSystemFictionElementsV1 } from '../../src/lib/prose/system-fiction-contract'
import { readActiveCharacterDrivenPlanContext } from '../../src/lib/registry/context-sources'
import { formatCharacterRevisionScope, buildCharacterRevisionSnapshot, type CharacterRevisionSnapshot, type CharacterRevisionScopeInput } from '../../src/lib/story-planning/character-revision'
import type { Character, CreativeRules } from '../../src/lib/types'
import { db } from '../../src/lib/db/schema'
const characters = gold.characters as Character[], rules = gold.rules as CreativeRules
const revision = gold.revision as { revision: CharacterRevisionSnapshot; request: CharacterRevisionScopeInput }
async function loadPlan() {
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(runtime.captures[0].tables)) await db.table(name).bulkAdd(structuredClone(rows))
  for (const [name, rows] of Object.entries(gold.planTables)) { await db.table(name).clear(); await db.table(name).bulkAdd(structuredClone(rows)) }
}
function leaves(value: unknown): string[] {
  return typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(leaves) : value && typeof value === 'object' ? Object.values(value).flatMap(leaves) : []
}
afterEach(() => db.close())
it('matches seven independently executed original context formatters including every character dimension, all roles and system-fiction fields', async () => {
  await loadPlan()
  // The reference originally kept only the first 80 characters of the relationship.
  const relationship = characters[1].relationships!
  expect(relationship).toHaveLength(90)
  expect(gold.formatted.characters).toContain(relationship.slice(0, 80))
  expect(buildCharacterContext(characters)).toBe(gold.formatted.characters.replace(relationship.slice(0, 80), () => relationship))
  expect(buildTargetCharacterContext(characters[0])).toBe(gold.formatted.target)
  expect(buildCreativeRulesContext(rules)).toBe(gold.formatted.rules)
  expect(formatSystemFictionElementsV1(rules.systemFictionElements)).toBe(gold.formatted.elements)
  expect(formatCharacterRevisionScope(revision.revision, revision.request)).toBe(gold.formatted.scope)
  const f = runtime.captures[0].fixture
  expect(await readActiveCharacterDrivenPlanContext(f.scope.projectId, f.scope)).toBe(gold.formatted.activePlan)
  expect(await readActiveCharacterDrivenPlanContext(f.scope.projectId, f.scope, f.planId)).toBe(gold.formatted.selectedPlan)
})
it.each(SUPPORTED_LOCALES)('%s translates system labels while retaining canonical projections, author values and explicit-plan exclusion of generated content', async locale => {
  await loadPlan(); await prepareOutlineRulesGenerationLocale(locale)
  const before = structuredClone({characters, rules, revision})
  const f = runtime.captures[0].fixture
  const selected = await readActiveCharacterDrivenPlanContext(f.scope.projectId, f.scope, f.planId, locale)
  const active = await readActiveCharacterDrivenPlanContext(f.scope.projectId, f.scope, undefined, locale)
  expect(active).toContain('Harbour return'); expect(selected).not.toContain('Harbour return')
  expect(selected).toContain('Renamed keeper'); expect(selected).toContain('Snapshot keeper'); expect(selected).toContain('Deleted keeper')
  const outputs = [buildCharacterContext(characters, locale), buildTargetCharacterContext(characters[0], locale),
    buildCreativeRulesContext(rules, locale), formatSystemFictionElementsV1(rules.systemFictionElements, locale),
    formatCharacterRevisionScope(revision.revision, revision.request, locale), active, selected]
  if (locale !== 'zh-CN') for (let text of outputs) {
    for (const value of [...new Set(leaves(before))].map(value => value.trim()).filter(Boolean).sort((a,b) => b.length-a.length)) text = text.split(value).join('')
    expect(text.split('\n').filter(line => /\p{Script=Han}/u.test(line))).toEqual([])
  }
  expect({characters,rules,revision}).toEqual(before)
  expect(formatSystemFictionElementsV1(undefined, locale)).toBe('')
  expect(buildCharacterContext([], locale)).toBe('')
  expect(buildTargetCharacterContext(null, locale)).toBe('')
  expect(outlineRulesPovLabel(locale, '__proto__')).toBe('__proto__')
  expect(outlineRulesPovLabel(locale, 'third_limited')).toBe('third_limited')
})
it.each(SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN'))('%s distinguishes the synthetic missing-volume label from an identical author title without altering the serialized snapshot', async locale => {
  await loadPlan(); await prepareOutlineRulesGenerationLocale(locale)
  const f = runtime.captures[0].fixture
  await db.outlineNodes.update(f.nodeIds[1], { parentId: null })
  await db.outlineNodes.update(f.volumeId, { title: '未分卷' })
  const snapshot = await buildCharacterRevisionSnapshot(f.scope), serialized = JSON.stringify(snapshot)
  const output = formatCharacterRevisionScope(snapshot, f.revisionRequest as CharacterRevisionScopeInput, locale)
  const orphan = snapshot.chapters.find(row => row.outlineNodeId === f.nodeIds[1])!
  expect(orphan.volumeTitle).toBe('未分卷')
  expect(output).toContain(outlineRulesGenerationTranslator(locale)('notInVolume'))
  expect(output).toContain('未分卷')
  expect(JSON.stringify(snapshot)).toBe(serialized)
  expect(Object.keys(orphan).sort()).toEqual(['outlineNodeId','chapterId','ordinal','title','summary','volumeTitle','worldGroupId','written','wordCount','outlineUpdatedAt'].sort())
})
