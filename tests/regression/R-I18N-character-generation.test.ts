import currentChinese from '../../src/i18n/domains/character-authoring/zh-CN.json'
import { useCapturedLongformInstructions } from '../helpers/longform-legacy-library'
import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import ts from 'typescript'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import gold from '../fixtures/i18n/character-request-legacy-v1.json'
import { mainCharacterEvidence, mainMessages } from '../fixtures/i18n/main-context'
import { seedCharacterLanguageFixture, restoreCharacterTestDatabase } from '../fixtures/i18n/character-language-fixture'
import { prepareCharacterSupplementCopilotV1, parseCharacterSupplementTaskInputV1, CharacterSupplementCopilotStaleError } from '../../src/lib/agent/character-supplement-copilot'
import { prepareCharacterLifecycleCopilotV1, parseCharacterLifecycleTaskInputV1, CharacterLifecycleStaleError } from '../../src/lib/agent/character-lifecycle-copilot'
import { CHARACTER_DIMENSIONS, dimensionsByGroup } from '../../src/lib/character/character-dimensions'
import { captureCharacterInstructionLanguageV1, characterAuthoringTranslator, characterDimensionsPresentation, characterDimensionGroupsPresentation, CHARACTER_AUTHORING_CATALOGS } from '../../src/i18n/character-authoring'
import { parseCharacterInstructionLanguageV1 } from '../../src/lib/character/instruction-language'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang, getLang } from '../../src/i18n'
import { runGenerationNode } from '../../src/lib/generation/generation-node'
import { createMasterAgentPlan, type PinnedMasterAgentTaskV1 } from '../../src/lib/agent/orchestrator'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1 } from '../../src/lib/agent/run/master-durable'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { verifyMasterAgentRunV1 } from '../../src/lib/agent/run/master-verification'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { masterCandidateLabelV1 } from '../../src/i18n/master-candidate-label'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'

prepareLanguageSwitches()

let allowedPosts = 0
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1920000000000)
  setLang('zh-CN'); await db.delete(); await db.open(); allowedPosts = 0
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('UNEXPECTED_CHARACTER_NETWORK') }))
})
afterEach(async () => {
  expect(fetch).toHaveBeenCalledTimes(allowedPosts); await db.delete(); setLang('zh-CN')
  vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); window.history.replaceState(null, '', '/')
})
it('binds both registered Skill policies in all three input states to their exact translated source witnesses', () => {
  for (const skillId of ['character.supplement', 'character.lifecycle'] as const) {
    const skill = getAgentSkillV1(skillId)
    expect(skill).toBeTruthy()
    if (!skill) throw Error('EXPECTED_REGISTERED_CHARACTER_SKILL')
    for (const [state, key] of [['empty', 'generation_policyEmpty'], ['partial', 'generation_policyPartial'], ['complete', 'generation_policyComplete']] as const) {
      expect(skill.inputPolicy.states[state].instruction).toBe(CHARACTER_AUTHORING_CATALOGS['zh-CN'][key])
    }
  }
})
it('preserves the exact independently captured dimension metadata/default selections and original source file', () => {
  const path = 'src/lib/character/character-dimensions.ts'
  expect(createHash('sha256').update(readFileSync(path)).digest('hex')).toBe(gold.sourceHashes[path])
  expect(CHARACTER_DIMENSIONS).toEqual(gold.dimensions)
  expect(dimensionsByGroup().map(group => ({ group: group.group, keys: group.dims.map(row => row.key) }))).toEqual(gold.groups)
})
it('keeps all fixed UI text in the three migrated character components out of code literals', () => {
  for (const file of ['src/components/character/CharacterSupplementAction.tsx', 'src/components/character/CharacterLifecycleAction.tsx', 'src/components/character/CharacterDimensionPicker.tsx']) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visit = (node: ts.Node) => {
      if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) expect(node.text, file).not.toMatch(/\p{Script=Han}/u)
      ts.forEachChild(node, visit)
    }
    visit(ast)
  }
})
it.each(SUPPORTED_LOCALES)('%s presents damaged or partial candidates with known Skill identities without guessing any author label or requiring absent target parameters', locale => {
  for (const skillId of ['character.supplement', 'character.lifecycle'] as const) {
    const original = { skillId, label: '原始系统标签' }, label = masterCandidateLabelV1(locale, original)
    expect(label).toBe(characterAuthoringTranslator(locale)(skillId === 'character.supplement' ? 'supplementCandidate' : 'lifecycleCandidate'))
    expect(original.label).toBe('原始系统标签')
  }
})
it.each(SUPPORTED_LOCALES)('%s projects every dimension/group and stale failure without modifying stored identifiers or original definitions', locale => {
  const old = structuredClone(CHARACTER_DIMENSIONS), view = characterDimensionsPresentation(locale), groups = characterDimensionGroupsPresentation(locale)
  expect(view).toHaveLength(23); expect(groups).toHaveLength(8)
  expect(view.map(row => [row.key, row.rows, row.defaultFor])).toEqual(old.map(row => [row.key, row.rows, row.defaultFor]))
  expect(groups.map(group => group.dims.map(row => row.key))).toEqual(gold.groups.map(group => group.keys))
  expect(CHARACTER_DIMENSIONS).toEqual(old)
  expect(new CharacterSupplementCopilotStaleError().message).toBe(CHARACTER_AUTHORING_CATALOGS['zh-CN'].errorStaleSupplement)
  expect(new CharacterLifecycleStaleError().message).toBe(CHARACTER_AUTHORING_CATALOGS['zh-CN'].errorStaleLifecycle)
  expect(groups.map(group => group.key)).toEqual(gold.groups.map(group => group.group))
  if (locale !== 'zh-CN') expect(JSON.stringify(view) + JSON.stringify(groups.map(({ group, dims }) => ({ group, dims }))) + new CharacterLifecycleStaleError().formatNative(locale)).not.toMatch(/\p{Script=Han}/u)
})
it.each(['label', 'group', 'added'] as const)('rejects a changed compiled dimension %s until its native resources are synchronized', change => {
  const old = structuredClone(CHARACTER_DIMENSIONS)
  try {
    if (change === 'label') CHARACTER_DIMENSIONS[0].label = 'Changed source'
    if (change === 'group') CHARACTER_DIMENSIONS[0].group = 'Changed group'
    if (change === 'added') CHARACTER_DIMENSIONS.push({ ...CHARACTER_DIMENSIONS[0] })
    expect(() => characterDimensionsPresentation('en')).toThrow(/I18N_CHARACTER_(?:DIMENSION|GROUP)_SOURCE_CHANGED/)
  } finally { CHARACTER_DIMENSIONS.splice(0, CHARACTER_DIMENSIONS.length, ...old) }
})
const invalid = [null, undefined, [], '', 1, {}, { version: 2, locale: 'en', resourceVersion: 'a'.repeat(64) },
  { version: 1, locale: 'EN', resourceVersion: 'a'.repeat(64) }, { version: 1, locale: 'pt', resourceVersion: 'a'.repeat(64) },
  { version: 1, locale: 'en', resourceVersion: 'a'.repeat(63) }, { version: 1, locale: 'en', resourceVersion: 'A'.repeat(64) },
  { version: 1, locale: 'en', resourceVersion: 'a'.repeat(64), extra: true }]
it.each(invalid.map((value, index) => ({ value, index })))('rejects invalid optional language witness $index in both original request parsers', ({ value }) => {
  for (const item of gold.cases) {
    const parse = item.kind === 'supplement' ? parseCharacterSupplementTaskInputV1 : parseCharacterLifecycleTaskInputV1
    expect(() => parse({ ...item.request, instructionLanguage: value })).toThrow('CHARACTER_INSTRUCTION_LANGUAGE_INVALID')
    expect(Object.prototype.hasOwnProperty.call(parse(item.request), 'instructionLanguage')).toBe(false)
  }
})
it('copies valid language fields and rejects hidden unknown fields, accessors, symbols and non-record prototypes', () => {
  const value = { version: 1 as const, locale: 'en' as const, resourceVersion: 'a'.repeat(64) }
  const copy = parseCharacterInstructionLanguageV1(value); value.resourceVersion = 'b'.repeat(64)
  expect(copy.resourceVersion).toBe('a'.repeat(64))
  for (const changed of [
    Object.defineProperty({ ...value }, 'hidden', { value: true }),
    Object.defineProperty({ ...value }, 'locale', { get: () => 'en' }),
    { ...value, [Symbol('extra')]: true }, Object.assign(Object.create({}), value),
  ]) expect(() => parseCharacterInstructionLanguageV1(changed)).toThrow('CHARACTER_INSTRUCTION_LANGUAGE_INVALID')
})
it.each(gold.cases)('$kind keeps the complete original Chinese requests, labels and snapshots byte-compatible without backfilling a witness', async item => {
  useCapturedLongformInstructions('character-authoring', currentChinese)
  await restoreCharacterTestDatabase(item.inputRows)
  const f = item.fixture
  const common = { projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, authorRequest: item.authorRequest }
  const prepared = item.kind === 'supplement'
    ? await prepareCharacterSupplementCopilotV1({ ...common, request: parseCharacterSupplementTaskInputV1(item.request) })
    : await prepareCharacterLifecycleCopilotV1({ ...common, request: parseCharacterLifecycleTaskInputV1(item.request) })
  expect(prepared.prepared.messages).toEqual(mainMessages('character.' + item.kind, item.messages))
  expect(prepared.snapshot).toEqual(item.snapshot); expect(prepared.label).toBe(item.label)
  expect(Object.prototype.hasOwnProperty.call(prepared.snapshot.request, 'instructionLanguage')).toBe(false)
  if (item.kind === 'supplement') {
    const withEvidence = await prepareCharacterSupplementCopilotV1({ ...common, request: { characterId: f.characterId, dimensions: CHARACTER_DIMENSIONS.map(row => row.key), useEvidence: true } })
    expect(withEvidence.prepared.messages).toEqual(mainMessages('character.supplement.evidence', item.evidenceMessages!))
    expect(withEvidence.snapshot).toEqual(mainCharacterEvidence(item.evidenceSnapshot!))
  }
})
const preparations = SUPPORTED_LOCALES.flatMap(locale => ['supplement', 'supplement-evidence', 'lifecycle'].map(kind => ({ locale, kind })))
it.each(preparations)('$locale $kind captures full native instructions and exact author text before async waits, keeps canonical source hashes, and does not write before confirmation', async ({ locale, kind }) => {
  const f = await seedCharacterLanguageFixture(), instructionLanguage = await captureCharacterInstructionLanguageV1(locale), authorRequest = 'Keep my original author request e\u0301'
  const before = await db.characters.toArray(), runAI = vi.fn(async () => JSON.stringify(kind === 'lifecycle'
    ? { version: 1, characterId: f.characterId, fromStatus: 'active', targetStatus: 'inactive', reason: 'Keeper is unconscious', ending: '', activeChapterRange: '' }
    : { version: 1, patch: Object.fromEntries(CHARACTER_DIMENSIONS.map(row => [row.key, 'Original candidate ' + row.key])) }))
  const common = { projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, authorRequest }
  const pending = kind === 'lifecycle'
    ? prepareCharacterLifecycleCopilotV1({ ...common, request: { characterId: f.characterId, targetStatus: 'inactive', evidenceChapterId: f.chapterId, evidenceStoryArcId: f.storyArcId, instructionLanguage } }, { runAI })
    : prepareCharacterSupplementCopilotV1({ ...common, request: { characterId: f.characterId, dimensions: CHARACTER_DIMENSIONS.map(row => row.key), useEvidence: kind === 'supplement-evidence', instructionLanguage } }, { runAI })
  setLang(locale === 'fr' ? 'de' : 'fr'); Reflect.set(instructionLanguage, 'locale', 'es')
  const prepared = await pending, text = prepared.prepared.messages.map(message => message.content).join('\n')
  expect(text).toContain(authorRequest); expect(text).toContain(characterAuthoringTranslator(locale)(kind === 'lifecycle' ? 'generation_lifecycleIntro' : 'generation_supplementIntro'))
  expect(prepared.snapshot.request.instructionLanguage!.locale).toBe(locale)
  if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  expect(await db.characters.toArray()).toEqual(before)
  if (kind !== 'lifecycle') {
    const kinds = prepared.contextGatewayExecution!.session.policy.allowedResourceKinds
    expect(kinds.includes('chapter')).toBe(kind === 'supplement-evidence')
    expect(kinds.includes('fact')).toBe(kind === 'supplement-evidence')
  }
  await runGenerationNode(prepared.node as never, prepared.prepared); expect(runAI).toHaveBeenCalledOnce()
  expect(await db.characters.toArray()).toEqual(before)
  expect(prepared.contextEvidence.sourceEvidence?.every(source => source.sourceHash)).toBe(true)
})
const languagesAndKinds = SUPPORTED_LOCALES.flatMap(locale => gold.cases.map(item => ({ locale, item })))
it.each(languagesAndKinds)('$locale restores and author-confirms an actual original $item.kind producer without language backfill, model resend or unrelated writes', async ({ locale, item }) => {
  setLang(locale); await restoreCharacterTestDatabase(item.durable.rows)
  const scope = item.fixture.scope, before = (await db.characters.get(item.fixture.characterId))!
  const result = await restoreMasterAgentCandidatesV1({ scope, runId: item.durable.runId })
  expect(result.candidates).toHaveLength(1)
  const candidate = result.candidates[0], request = item.kind === 'supplement' ? candidate.payload.characterSupplementRequest : candidate.payload.characterLifecycleRequest
  expect(request).toEqual(item.request); expect(Object.prototype.hasOwnProperty.call(request!, 'instructionLanguage')).toBe(false)
  const label = masterCandidateLabelV1(locale, candidate.payload)
  if (locale !== 'zh-CN') expect(label).not.toMatch(/\p{Script=Han}/u)
  await commitMasterAgentCandidateAdoptionV1({ scope, runId: item.durable.runId, candidateEventId: candidate.event.id!, worldGroupId: null })
  const actual = (await db.characters.get(item.fixture.characterId))!
  expect(actual.background).toBe(before.background); expect(actual.name).toBe(before.name); expect(actual.ragDocumentId).toBe(before.ragDocumentId)
  if (item.kind === 'supplement') expect(actual.personality).toBe(item.content.patch!.personality)
  else expect(actual.narrativeStatus).toBe('inactive')
  expect((await verifyMasterAgentRunV1({ scope, runId: item.durable.runId })).accepted).toBe(true)
})
it.each(SUPPORTED_LOCALES.flatMap(locale => ['supplement', 'lifecycle'].map(kind => ({ locale, kind }))))('$locale $kind freezes the real durable POST language, restores without resend and adopts through the existing author confirmation', async ({ locale, kind }) => {
  setLang(locale); const f = await seedCharacterLanguageFixture(), characterId = f.characterId
  const request = kind === 'supplement' ? { characterId, dimensions: ['personality', 'goals'], useEvidence: false }
    : { characterId, targetStatus: 'inactive', evidenceChapterId: f.chapterId, evidenceStoryArcId: f.storyArcId }
  const pinnedTask = { id: 'character-language-' + kind, agentId: 'character', skillId: 'character.' + kind, instruction: 'Exact author instruction',
    [kind === 'supplement' ? 'characterSupplementRequest' : 'characterLifecycleRequest']: request } as PinnedMasterAgentTaskV1
  const plan = await createMasterAgentPlan({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, request: 'Original author request', pinnedTask })
  const frozen = kind === 'supplement' ? plan.tasks[0].characterSupplementRequest! : plan.tasks[0].characterLifecycleRequest!
  expect(frozen).toEqual({ ...request, instructionLanguage: await captureCharacterInstructionLanguageV1(locale) })
  const content = kind === 'supplement' ? { version: 1, patch: { personality: 'Careful and loyal', goals: 'Protect the harbour' } }
    : { version: 1, characterId, fromStatus: 'active', targetStatus: 'inactive', reason: 'Keeper is unconscious', ending: '', activeChapterRange: '' }
  vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init?: RequestInit) => {
    expect(init?.method).toBe('POST'); const body = JSON.parse(String(init?.body))
    const messages = body.messages.map((message: { content: string }) => message.content).join('\n')
    expect(messages).toContain(characterAuthoringTranslator(locale)(kind === 'supplement' ? 'generation_supplementIntro' : 'generation_lifecycleIntro'))
    if (locale !== 'zh-CN') expect(messages).not.toMatch(/\p{Script=Han}/u)
    setLang(locale === 'fr' ? 'de' : 'fr')
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) }, finish_reason: 'stop' }], usage: { prompt_tokens: 200, completion_tokens: 80, total_tokens: 280 } }), { headers: { 'Content-Type': 'application/json' } })
  })); allowedPosts = 1
  const conversation = await getOrCreateAgentConversation({ scope: f.scope, projectId: f.scope.projectId, worldGroupId: null, purpose: 'character-language-test' })
  const generated = await runDurableMasterAgentPlanV1({ scope: f.scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })
  expect(generated.candidates).toHaveLength(1)
  expect((await db.characters.get(characterId))!.personality).toBe('')
  const restored = await restoreMasterAgentCandidatesV1({ scope: f.scope, runId: generated.runId }); expect(restored.candidates).toHaveLength(1)
  const candidate = restored.candidates[0]
  const binding = (await readAgentRunV1(f.scope, generated.runId)).contract.executionBindings![0]
  expect(binding.version).toBe(1); if (binding.version !== 1) throw Error('EXPECTED_ORIGINAL_V1_BINDING')
  expect(binding.instructionLocale).toBe(locale); expect(fetch).toHaveBeenCalledOnce()
  await commitMasterAgentCandidateAdoptionV1({ scope: f.scope, runId: generated.runId, candidateEventId: candidate.event.id!, worldGroupId: null })
  const actual = (await db.characters.get(characterId))!; expect(actual.background).toBe('Survived the old flood')
  if (kind === 'supplement') expect(actual.personality).toBe('Careful and loyal')
  else expect(actual.narrativeStatus).toBe('inactive')
  expect(getLang()).toBe(locale === 'fr' ? 'de' : 'fr'); expect(fetch).toHaveBeenCalledOnce()
  expect((await verifyMasterAgentRunV1({ scope: f.scope, runId: generated.runId })).accepted).toBe(true)
})
it.each(SUPPORTED_LOCALES.flatMap(locale => ['supplement', 'lifecycle'].map(kind => ({ locale, kind }))))('$locale $kind rejects actual instruction-resource changes before any model callback', async ({ locale, kind }) => {
  const f = await seedCharacterLanguageFixture(), instructionLanguage = await captureCharacterInstructionLanguageV1(locale), runAI = vi.fn(async () => '{}')
  const common = { projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, authorRequest: 'Original request' }
  const prepared = kind === 'supplement'
    ? await prepareCharacterSupplementCopilotV1({ ...common, request: { characterId: f.characterId, dimensions: ['personality'], useEvidence: false, instructionLanguage } }, { runAI })
    : await prepareCharacterLifecycleCopilotV1({ ...common, request: { characterId: f.characterId, targetStatus: 'inactive', evidenceChapterId: f.chapterId, evidenceStoryArcId: null, instructionLanguage } }, { runAI })
  const resource = CHARACTER_AUTHORING_CATALOGS[locale], key = kind === 'supplement' ? 'generation_supplementIntro' : 'generation_lifecycleIntro', before = resource[key]
  try {
    resource[key] = before + ' Changed real instruction'
    await expect(prepared.node.run(prepared.prepared.messages)).rejects.toThrow(CHARACTER_AUTHORING_CATALOGS['zh-CN'].errorInstructionChanged)
    expect(runAI).not.toHaveBeenCalled()
  } finally { resource[key] = before }
})
