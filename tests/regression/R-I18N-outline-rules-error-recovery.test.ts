import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { authorSaveFailureText } from '../../src/i18n/author-save'
import { OutlineRulesCopilotErrorV1, OutlineRulesCopilotGateErrorV1 } from '../../src/lib/agent/outline-rules-errors'
import { seedOutlineRulesLanguageFixture, outlineRulesSyntheticOutput } from '../fixtures/i18n/outline-rules-language-fixture'
import { prepareCharacterDrivenCopilotV1, CharacterDrivenCopilotStaleError } from '../../src/lib/agent/character-driven-copilot'
import { prepareCreativeRulesCopilotV1, formatCreativeRulesGenerationRequestV1, CreativeRulesCopilotStaleError } from '../../src/lib/agent/creative-rules-copilot'
import { prepareCharacterRevisionCopilotV1, decideCharacterRevisionCandidateV1, serializeCharacterRevisionCandidateV1, repairPartialCharacterRevisionAdoptionV1 } from '../../src/lib/agent/character-revision-copilot'
import * as adoption from '../../src/lib/registry/adopt'
import type { AdoptResult } from '../../src/lib/registry/types'

beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(1_920_000_000_000)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('ERROR_RECOVERY_FORBIDS_REAL_NETWORK') }))
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
async function failed(run: () => unknown): Promise<Error> {
  try { await run() } catch (error) { expect(error).toBeInstanceOf(Error); return error as Error }
  throw Error('Expected a recovery guard')
}
const empty: AdoptResult = { written: [], unknown: [], typeErrors: [], fkErrors: [], skipped: [] }
it.each(SUPPORTED_LOCALES)('%s exposes concrete preparation failures while preserving all stored author content', async locale => {
  const f = await seedOutlineRulesLanguageFixture(), base = { locale, projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, authorRequest: 'Preserve author context', configOverride: f.config }
  const driven = { ...base, planId: f.planId }, rules = { ...base, authorRequest: formatCreativeRulesGenerationRequestV1({ field: 'writingStyle' }, locale) }, revision = { ...base, request: f.revisionRequest }
  const checks: Array<[string, () => unknown]> = [
    ['drivenRequestMin', () => prepareCharacterDrivenCopilotV1({ ...driven, authorRequest: '' })],
    ['rulesRequestMin', () => prepareCreativeRulesCopilotV1({ ...rules, authorRequest: '' })],
    ['drivenSkill', () => prepareCharacterDrivenCopilotV1({ ...driven, skillId: 'outline.character-revision' })],
    ['rulesSkill', () => prepareCreativeRulesCopilotV1({ ...rules, skillId: 'world-origin.review' })],
    ['revisionSkill', () => prepareCharacterRevisionCopilotV1({ ...revision, skillId: 'outline.character-driven' })],
    ['projectMissing', () => prepareCharacterDrivenCopilotV1({ ...driven, projectId: 999999 })],
    ['projectMissing', () => prepareCreativeRulesCopilotV1({ ...rules, projectId: 999999 })],
    ['projectMissing', () => prepareCharacterRevisionCopilotV1({ ...revision, projectId: 999999 })],
    ['workMissing', () => prepareCharacterDrivenCopilotV1({ ...driven, scope: { ...f.scope, workId: 999999 } })],
    ['workMissing', () => prepareCreativeRulesCopilotV1({ ...rules, scope: { ...f.scope, workId: 999999 } })],
    ['drivenPlanMissing', () => prepareCharacterDrivenCopilotV1({ ...driven, planId: 999999 })],
    ['revisionPlanMissing', () => prepareCharacterRevisionCopilotV1({ ...revision, request: { ...f.revisionRequest, planId: 999999 } })],
    ['revisionCharacterMissing', () => prepareCharacterRevisionCopilotV1({ ...revision, request: { ...f.revisionRequest, characterId: 999999 } })],
    ['revisionAnchorScope', () => prepareCharacterRevisionCopilotV1({ ...revision, request: { ...f.revisionRequest, anchorNodeIds: [f.nodeIds[0]] } })],
  ]
  const before = await Promise.all([db.works.toArray(), db.characters.toArray(), db.characterDrivenPlans.toArray(), db.creativeRules.toArray(), db.outlineNodes.toArray(), db.chapters.toArray()])
  const longRequest = 'x'.repeat(2_001)
  const prepared = await prepareCharacterDrivenCopilotV1({ ...driven, authorRequest: longRequest })
  expect(prepared.input.authorRequest).toBe(longRequest)
  expect(prepared.prepared.messages.some(message => message.content.includes(longRequest))).toBe(true)
  for (const [key, run] of checks) {
    const error = await failed(run); expect(error, key).toBeInstanceOf(OutlineRulesCopilotErrorV1); expect((error as OutlineRulesCopilotErrorV1).key).toBe(key)
    if (locale !== 'zh-CN') expect(authorSaveFailureText(locale, error)).not.toMatch(/\p{Script=Han}/u)
  }
  expect(await Promise.all([db.works.toArray(), db.characters.toArray(), db.characterDrivenPlans.toArray(), db.creativeRules.toArray(), db.outlineNodes.toArray(), db.chapters.toArray()])).toEqual(before)
  await db.projects.update(f.scope.projectId, { enableMultiWorld: true })
  for (const [key, run] of [['drivenWorld', () => prepareCharacterDrivenCopilotV1(driven)], ['rulesWorld', () => prepareCreativeRulesCopilotV1(rules)], ['revisionWorld', () => prepareCharacterRevisionCopilotV1(revision)]] as const) {
    expect((await failed(run) as OutlineRulesCopilotErrorV1).key).toBe(key)
  }
  expect(await db.agentRuns.count()).toBe(0)
})
it.each(SUPPORTED_LOCALES)('%s preserves author edits, translates adoption guards and resumes the original partial revision without duplicate outline writes', async locale => {
  await changeLanguage(locale)
  const f = await seedOutlineRulesLanguageFixture(), base = { locale, projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, authorRequest: 'Preserve the original work', configOverride: f.config }
  const runDriven = vi.fn(async () => JSON.stringify(outlineRulesSyntheticOutput('driven')))
  const driven = await prepareCharacterDrivenCopilotV1({ ...base, planId: f.planId }, { runAI: runDriven })
  const valid = await driven.node.run(driven.prepared.messages), unknown = structuredClone(valid); unknown[0].chapters[0].keyCharacters = ['Unknown author character']
  const gate = await failed(() => driven.node.adopt!(unknown)); expect(gate).toBeInstanceOf(OutlineRulesCopilotGateErrorV1)
  expect(authorSaveFailureText(locale, gate)).toContain('unknown author character')
  await db.characterDrivenPlans.update(f.planId, { userHint: 'Author changed this independently' })
  const planBefore = await db.characterDrivenPlans.get(f.planId)
  const stale = await failed(() => driven.node.adopt!(valid)); expect(stale).toBeInstanceOf(CharacterDrivenCopilotStaleError)
  expect(await db.characterDrivenPlans.get(f.planId)).toEqual(planBefore)
  const rules = await prepareCreativeRulesCopilotV1({ ...base, authorRequest: formatCreativeRulesGenerationRequestV1({ field: 'writingStyle' }, locale) }, { runAI: async () => JSON.stringify(outlineRulesSyntheticOutput('rules')) })
  const ruleCandidate = await rules.node.run(rules.prepared.messages)
  const wrong = await failed(() => rules.node.adopt!({ field: 'atmosphere', value: 'Wrong target' })); expect(wrong).toBeInstanceOf(OutlineRulesCopilotGateErrorV1)
  await db.creativeRules.update(f.rulesId, { writingStyle: 'Author changed the style independently' })
  const ruleBefore = await db.creativeRules.get(f.rulesId), ruleStale = await failed(() => rules.node.adopt!(ruleCandidate))
  expect(ruleStale).toBeInstanceOf(CreativeRulesCopilotStaleError); expect(await db.creativeRules.get(f.rulesId)).toEqual(ruleBefore)
  const output = outlineRulesSyntheticOutput('revision', f.nodeIds) as { options: Array<{ patches: Array<{ outlineNodeId: number; proposedTitle: string; proposedSummary: string; reason: string }> }> }
  for (const option of output.options) option.patches.push({ outlineNodeId: f.nodeIds[2], proposedTitle: 'The arrival', proposedSummary: 'Preserve the anchor title while adding the confirmed lead.', reason: 'Keep the original anchor identity.' })
  const revision = await prepareCharacterRevisionCopilotV1({ ...base, request: f.revisionRequest }, { runAI: async () => JSON.stringify(output) })
  const candidate = decideCharacterRevisionCandidateV1(await revision.node.run(revision.prepared.messages), 'light', [f.nodeIds[1], f.nodeIds[2]])
  const draft = serializeCharacterRevisionCandidateV1(candidate), written = await db.chapters.get(f.chapterIds[0]), original = adoption.adopt
  const first = vi.spyOn(adoption, 'adopt').mockImplementationOnce(original).mockResolvedValueOnce(structuredClone(empty))
  const partial = await failed(() => revision.node.adopt!(candidate)); expect((partial as OutlineRulesCopilotErrorV1).key).toBe('revisionNodeWrite'); first.mockRestore()
  expect((await db.outlineNodes.get(f.nodeIds[1]))?.title).toBe('A witness at the gate')
  expect((await db.outlineNodes.get(f.nodeIds[2]))?.summary).toBe('Original summary 2')
  const second = vi.spyOn(adoption, 'adopt').mockImplementation(async input => input.target === 'chapters' ? structuredClone(empty) : original(input))
  const title = await failed(() => repairPartialCharacterRevisionAdoptionV1({ projectId: f.scope.projectId, scope: f.scope, snapshot: revision.snapshot, draft }))
  expect((title as OutlineRulesCopilotErrorV1).key).toBe('revisionChapterSync'); expect(second.mock.calls.filter(([input]) => input.target === 'outlineNodes')).toHaveLength(1); second.mockRestore()
  const third = vi.spyOn(adoption, 'adopt')
  const repaired = await repairPartialCharacterRevisionAdoptionV1({ projectId: f.scope.projectId, scope: f.scope, snapshot: revision.snapshot, draft })
  expect(repaired.alreadyAppliedOutlineNodeIds).toEqual([f.nodeIds[1], f.nodeIds[2]]); expect(repaired.appliedOutlineNodeIds).toEqual([])
  expect(third.mock.calls.filter(([input]) => input.target === 'outlineNodes')).toHaveLength(0)
  expect((await db.chapters.get(f.chapterIds[1]))?.title).toBe('A witness at the gate')
  expect(await db.chapters.get(f.chapterIds[0])).toEqual(written); expect(await db.characterDrivenPlans.get(f.planId)).toEqual(planBefore); expect(await db.creativeRules.get(f.rulesId)).toEqual(ruleBefore)
  for (const error of [gate, stale, wrong, ruleStale, partial, title]) if (locale !== 'zh-CN') expect(authorSaveFailureText(locale, error)).not.toMatch(/\p{Script=Han}/u)
  expect(runDriven).toHaveBeenCalledOnce(); expect(await db.agentRuns.count()).toBe(0)
})
