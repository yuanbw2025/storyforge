import legacy from '../fixtures/i18n/outline-rules-runtime-legacy-v1.json'
import { CharacterDrivenCopilotStaleError, parseCharacterDrivenCandidateDraftV1 } from '../../src/lib/agent/character-driven-copilot'
import { CreativeRulesCopilotStaleError, parseCreativeRulesCandidateDraftV1, resolveCreativeRulesFieldV1 } from '../../src/lib/agent/creative-rules-copilot'
import { CharacterRevisionCopilotStaleError, parseCharacterRevisionTaskInputV1, parseCharacterRevisionPlanDraftV1, parseCharacterRevisionCandidateDraftV1,
  decideCharacterRevisionCandidateV1, type CharacterRevisionCopilotSnapshotV1 } from '../../src/lib/agent/character-revision-copilot'

export function outlineRulesErrorFixtureV1() {
  const row = legacy.captures.find(row => row.kind === 'revision')!
  const base = JSON.parse(row.candidate.payload.baseSnapshot.serialized) as Omit<CharacterRevisionCopilotSnapshotV1, 'serialized' | 'planId'>
  const snapshot: CharacterRevisionCopilotSnapshotV1 = { ...base, serialized: row.candidate.payload.baseSnapshot.serialized, planId: row.candidate.payload.characterRevisionRequest!.planId }
  return { snapshot, output: structuredClone(row.output), draft: row.candidate.draft }
}
export function outlineRulesCopilotErrorCasesV1() {
  const cases: Array<{ id: string; run: () => unknown }> = [], add = (id: string, run: () => unknown) => cases.push({ id, run })
  for (const [id, Type] of [['driven.stale', CharacterDrivenCopilotStaleError], ['rules.stale', CreativeRulesCopilotStaleError], ['revision.stale', CharacterRevisionCopilotStaleError]] as const) add(id, () => { throw new Type() })
  const chapter = { title: 'Original chapter', summary: 'Original summary', keyCharacters: ['Keeper'], arcProgress: 'Original arc' }
  const volume = { volumeTitle: 'Original volume', volumeSummary: 'Original summary', characterArcs: 'Original arcs', chapters: [chapter] }
  const driven = (value: unknown) => parseCharacterDrivenCandidateDraftV1(JSON.stringify(value))
  for (const [id, value] of [['empty', []], ['max', Array.from({ length: 13 }, () => volume)], ['object', {}], ['volumeType', [null]],
    ['volumeMissing', [{}]], ['volumeUnknown', [{ ...volume, rogue: true }]], ['chaptersType', [{ ...volume, chapters: null }]],
    ['chaptersEmpty', [{ ...volume, chapters: [] }]], ['chaptersMax', [{ ...volume, chapters: Array.from({ length: 41 }, () => chapter) }]],
    ['volumeDuplicate', [volume, volume]]] as const) add('driven.' + id, () => driven(value))
  for (const [id, value] of [['chapterType', null], ['chapterMissing', {}], ['chapterUnknown', { ...chapter, rogue: 1 }],
    ['charactersType', { ...chapter, keyCharacters: null }], ['charactersEmpty', { ...chapter, keyCharacters: [] }],
    ['charactersMax', { ...chapter, keyCharacters: Array.from({ length: 13 }, () => 'Keeper') }],
    ['characterType', { ...chapter, keyCharacters: [0] }], ['characterLength', { ...chapter, keyCharacters: ['x'.repeat(161)] }],
    ['characterDuplicate', { ...chapter, keyCharacters: ['Keeper', 'keeper'] }], ['titleEmpty', { ...chapter, title: '' }],
    ['titleLength', { ...chapter, title: 'x'.repeat(161) }], ['summaryType', { ...chapter, summary: 1 }],
    ['summaryLength', { ...chapter, summary: 'x'.repeat(3_001) }], ['arcEmpty', { ...chapter, arcProgress: ' ' }],
    ['arcLength', { ...chapter, arcProgress: 'x'.repeat(1_501) }]] as const) add('driven.' + id, () => driven([{ ...volume, chapters: [value] }]))
  add('driven.chapterDuplicate', () => driven([{ ...volume, chapters: [chapter, chapter] }]))
  for (const [id, value] of [['volumeTitle', 0], ['volumeTitleLength', 'x'.repeat(161)], ['volumeSummary', null], ['volumeArcs', '']] as const) {
    const field = id.startsWith('volumeTitle') ? 'volumeTitle' : id === 'volumeSummary' ? 'volumeSummary' : 'characterArcs'
    add('driven.' + id, () => driven([{ ...volume, [field]: value }]))
  }
  for (const [kind, parse] of [['driven', parseCharacterDrivenCandidateDraftV1], ['rules', parseCreativeRulesCandidateDraftV1]] as const) {
    add(kind + '.emptyWire', () => parse(''))
    add(kind + '.invalidWire', () => parse('{'))
    add(kind + '.ambiguousWire', () => parse('result {} {}'))
  }
  for (const [id, value] of [['root', []], ['unknown', { field: 'writingStyle', value: 'Original', rogue: 1 }], ['missing', { field: 'writingStyle' }],
    ['field', { field: 'rogue', value: 'Original' }], ['valueType', { field: 'writingStyle', value: 1 }],
    ['valueLength', { field: 'atmosphere', value: 'x' }], ['systemType', { field: 'systemFictionElements', value: null }],
    ['systemVersion', { field: 'systemFictionElements', value: { version: 2, enabled: false } }]] as const) add('rules.' + id, () => parseCreativeRulesCandidateDraftV1(JSON.stringify(value)))
  add('rules.targetMissing', () => resolveCreativeRulesFieldV1('No explicit field'))
  const { snapshot, output, draft } = outlineRulesErrorFixtureV1(), task = snapshot.request
  for (const [id, value] of [['type', null], ['missing', {}], ['unknown', { ...task, rogue: 1 }], ['planId', { ...task, planId: -1 }],
    ['changeType', { ...task, changeType: 'rogue' }], ['characterId', { ...task, characterId: 0 }], ['characterName', { ...task, characterName: 0 }],
    ['descriptionEmpty', { ...task, changeDescription: '' }], ['descriptionMax', { ...task, changeDescription: 'x'.repeat(4_001) }],
    ['protection', { ...task, protectedThroughOrdinal: -1 }], ['transition', { ...task, transitionChapterCount: 51 }],
    ['strategy', { ...task, strategy: 'rogue' }], ['anchorsType', { ...task, anchorNodeIds: null }],
    ['anchorsLength', { ...task, anchorNodeIds: Array(101).fill(1) }], ['anchorId', { ...task, anchorNodeIds: [0] }],
    ['extra', { ...task, extraRequirements: false }]] as const) add('task.' + id, () => parseCharacterRevisionTaskInputV1(value))
  const plan = output as unknown as Record<string, unknown>, parsePlan = (value: unknown) => parseCharacterRevisionPlanDraftV1(JSON.stringify(value), snapshot.revision, task)
  for (const [id, value] of [['root', []], ['unknown', { ...plan, rogue: 1 }], ['missing', {}],
    ['emptySummary', { ...plan, changeSummary: '' }], ['typeSummary', { ...plan, scopeSummary: null }],
    ['largeSummary', { ...plan, scopeSummary: 'x'.repeat(8_001) }], ['warnings', { ...plan, warnings: null }],
    ['options', { ...plan, options: [] }], ['optionId', { ...plan, options: (plan.options as Array<Record<string, unknown>>).map(row => ({ ...row, id: 'same' })) }],
    ['optionIntensity', { ...plan, options: (plan.options as Array<Record<string, unknown>>).map(row => ({ ...row, intensity: 'light' })) }],
    ['optionEnum', { ...plan, options: (plan.options as Array<Record<string, unknown>>).map(row => ({ ...row, intensity: 'rogue' })) }],
    ['writtenType', { ...plan, affectedWrittenChapters: [null] }], ['facts', { ...plan, immutableFacts: [{ statement: '' }] }],
    ['conflicts', { ...plan, conflicts: [{ severity: 'rogue', source: '', title: '', reason: '', evidenceQuote: '' }] }],
    ['foreshadow', { ...plan, foreshadowSuggestions: [{ chapterOrdinal: 0, title: '', suggestion: '' }] }]] as const) add('revision.' + id, () => parsePlan(value))
  const persistent = JSON.parse(draft) as Record<string, unknown>
  for (const [id, value] of [['unknown', { ...persistent, rogue: 1 }], ['version', { ...persistent, version: 2 }],
    ['decisionType', { ...persistent, decision: [] }], ['decisionFields', { ...persistent, decision: {} }],
    ['decisionUnknown', { ...persistent, decision: { optionId: 'rogue', outlineNodeIds: [1] } }],
    ['decisionEmpty', { ...persistent, decision: { optionId: 'light', outlineNodeIds: [] } }],
    ['decisionForeign', { ...persistent, decision: { optionId: 'light', outlineNodeIds: [999999] } }]] as const) add('persistent.' + id, () => parseCharacterRevisionCandidateDraftV1(JSON.stringify(value), snapshot))
  add('decision.unknown', () => decideCharacterRevisionCandidateV1(parseCharacterRevisionCandidateDraftV1(draft, snapshot), 'rogue', [1]))
  add('decision.empty', () => decideCharacterRevisionCandidateV1(parseCharacterRevisionCandidateDraftV1(draft, snapshot), 'light', []))
  return cases
}
