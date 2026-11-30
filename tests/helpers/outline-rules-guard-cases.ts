import { parseCharacterDrivenPlanArcs, parseCharacterDrivenPlotVolumes, type CharacterDrivenPlan, type WorkspaceScope } from '../../src/lib/types'
import { createSystemFictionElementsV1, parseSystemFictionElementsV1, SYSTEM_FICTION_ELEMENT_FIELDS } from '../../src/lib/prose/system-fiction-contract'
import { assertCharacterDrivenInputExpectedV1, assertCharacterDrivenInputSourceV1, assertCharacterDrivenInputWrittenV1 } from '../../src/lib/authoring/character-driven-input-save'
import { creativeRuleProofValueV1, creativeRuleSaveRequestV1, creativeRuleTextWitnessV1 } from '../../src/lib/authoring/creative-rules-local-save-evidence'
import type { LocalSaveIntentV1 } from '../../src/lib/authoring/local-save-evidence'

/** Invalid current data, not translated example output. The independently
 * captured source diagnostics witness the old parser and guard decisions. */
export function outlineRulesGuardCasesV1() {
  const cases: Array<{ id: string; run: () => unknown }> = []
  const add = (id: string, run: () => unknown) => cases.push({ id, run })
  const arc = { characterId: null, name: '作者原文 e\u0301', role: '', initialState: '', targetState: '' }
  const chapter = { title: '作者章节', summary: '  原文\r\n', keyCharacters: ['原角色'], arcProgress: '' }
  const volume = { volumeTitle: '作者卷名', volumeSummary: '', characterArcs: '', chapters: [chapter] }
  for (const [id, value] of [['type', null], ['json', '{'], ['jsonObject', '{}']] as const) {
    add(`arcs.${id}`, () => parseCharacterDrivenPlanArcs(value))
    add(`volumes.${id}`, () => parseCharacterDrivenPlotVolumes(value))
  }
  for (const [id, value] of [['object', null], ['missing', {}], ['unknown', { ...arc, rogue: '保留' }],
    ['characterId', { ...arc, characterId: 0 }], ['nameType', { ...arc, name: 1 }], ['nameEmpty', { ...arc, name: '  ' }],
    ['role', { ...arc, role: null }], ['initialState', { ...arc, initialState: [] }], ['targetState', { ...arc, targetState: false }]] as const) {
    add(`arcs.${id}`, () => parseCharacterDrivenPlanArcs([value]))
  }
  for (const [id, value] of [['object', null], ['missing', {}], ['unknown', { ...volume, rogue: true }],
    ['chapters', { ...volume, chapters: null }], ['titleType', { ...volume, volumeTitle: false }],
    ['titleEmpty', { ...volume, volumeTitle: '' }], ['summary', { ...volume, volumeSummary: null }],
    ['characterArcs', { ...volume, characterArcs: [] }]] as const) {
    add(`volumes.${id}`, () => parseCharacterDrivenPlotVolumes([value]))
  }
  for (const [id, value] of [['object', null], ['missing', {}], ['unknown', { ...chapter, rogue: 'x' }],
    ['keyCharacters', { ...chapter, keyCharacters: null }], ['keyCharacterType', { ...chapter, keyCharacters: [1] }],
    ['keyCharacterEmpty', { ...chapter, keyCharacters: [''] }], ['titleType', { ...chapter, title: [] }],
    ['titleEmpty', { ...chapter, title: '' }], ['summary', { ...chapter, summary: true }],
    ['arcProgress', { ...chapter, arcProgress: null }]] as const) {
    add(`chapters.${id}`, () => parseCharacterDrivenPlotVolumes([{ ...volume, chapters: [value] }]))
  }
  const elements = createSystemFictionElementsV1()
  for (const [id, value] of [['object', null], ['unknown', { ...elements, rogue: 'x' }],
    ['version', { ...elements, version: 2 }], ['enabled', { ...elements, enabled: 1 }],
    ['total', Object.fromEntries(Object.entries(elements).map(([key, value]) => [key, typeof value === 'string' ? 'x'.repeat(8_000) : value]))]] as const) {
    add(`system.${id}`, () => parseSystemFictionElementsV1(value))
  }
  for (const { key } of SYSTEM_FICTION_ELEMENT_FIELDS) {
    add(`system.${key}.type`, () => parseSystemFictionElementsV1({ ...elements, [key]: null }))
    add(`system.${key}.length`, () => parseSystemFictionElementsV1({ ...elements, [key]: 'x'.repeat(8_001) }))
  }
  const scope: WorkspaceScope = { projectId: 1, worldId: 1, workId: 1 }
  const plan: CharacterDrivenPlan = { id: 1, projectId: 1, name: '原方案', arcs: JSON.stringify([arc]), userHint: '', generatedVolumes: '[]',
    status: 'draft', version: 1, parentPlanId: null, createdAt: 1, updatedAt: 1 }
  add('plan.identity', () => assertCharacterDrivenInputSourceV1(undefined, scope))
  add('plan.changed', () => assertCharacterDrivenInputExpectedV1({ ...plan, userHint: '另一页面原文' }, plan))
  add('plan.readback', () => assertCharacterDrivenInputWrittenV1(plan, plan, [arc], '未保存的作者原文'))
  add('rules.proof', () => creativeRuleProofValueV1('writingStyle', {}))
  add('rules.request', () => creativeRuleSaveRequestV1({}, scope, null as unknown as LocalSaveIntentV1))
  add('rules.identity', () => creativeRuleTextWitnessV1({ id: 1, projectId: 1, workId: 1 } as Parameters<typeof creativeRuleTextWitnessV1>[0], scope, 'writingStyle', 'database-read'))
  return cases
}
