import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { PROJECT_TABLES } from '../../src/lib/registry/project-tables'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import * as assembly from '../../src/lib/registry/assemble-context'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { seedConfirmedNarrativeDomainV1 } from '../helpers/narrative-domain-fixture'
import { makeRagEntryKey } from '../../src/lib/retrieval/rag-library'
import { generateNarrativeAnnotationCandidateV1, readNarrativeAnnotationRunV1, reviseNarrativeAnnotationCandidateV1,
  adoptNarrativeAnnotationCandidateV1 } from '../../src/lib/agent/run/narrative-annotation-durable'

const author = 'Author 原文 {keep} 😀', originalUrl = location.href
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1'); await db.delete(); await db.open(); await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close()
  vi.useRealTimers()
  setLang('zh-CN'); history.replaceState(null, '', originalUrl)
})

it('uses the captured language for five shared sources and nested author examples without modifying source records', async () => {
  const fixture = await seedConfirmedNarrativeDomainV1(), { scope } = fixture
  async function add(table: string, value: Record<string, unknown>, owner: 'world' | 'work' = 'work') {
    await PROJECT_TABLES.find(t => t.name === table)!.table.add(stampNewRecord(scope, table, {
      projectId: scope.projectId, createdAt: 1, updatedAt: 1, ...value,
    }, { owner }))
  }
  await add('geographies', { worldGroupId: null, overview: author, locations: JSON.stringify([{ name: author, type: 'city', description: '' }]) }, 'world')
  await add('userStyleProfiles', { profile: author, enabled: true, sourceChapterIds: '[]', sampleCount: 0, sampleWords: 0,
    revisionPairs: JSON.stringify([{ id: 'pair.1', chapterTitle: author, beforeText: 'Before 中文', afterText: 'Après français', authorNote: author, capturedAt: 1 }]),
    calibrationFeedback: JSON.stringify([{ id: 'feedback.1', verdict: 'closer', note: '', sourceExcerpt: '', resultExcerpt: '', createdAt: 1 }]),
  })
  await add('emotionBeatCards', { chapterId: fixture.ids.chapter, chapterTitle: author, overallArc: author,
    beats: JSON.stringify([{ label: author, sceneGoal: author, emotionTone: '', readerFeeling: '', characterGrowth: '' }]), source: 'manual' })
  await add('stateCards', { category: 'character', entityName: author, fields: JSON.stringify([{ key: '自由字段', value: author }]) })
  const tables = PROJECT_TABLES.filter(t => ['geographies', 'userStyleProfiles', 'emotionBeatCards', 'stateCards'].includes(t.name))
  const before = await Promise.all(tables.map(t => t.table.toArray()))
  const input = { projectId: scope.projectId, scope, chapterId: fixture.ids.chapter, worldGroupId: null, locale: 'en' as const,
    sourceKeys: ['geography', 'userStyleProfile', 'emotionBeats', 'stateCards', 'consistencyReport'] }
  const pending = assembly.assembleContext(input); await changeLanguage('fr'); const result = await pending
  expect(result.included).toEqual(input.sourceKeys)
  for (const text of ['【地理总述】', '【地理地点】', '【作者文风偏好】', '请在本次写作中贴合作者', '【改稿对照',
    '改前：', '改后：', '作者说明：', '接近作者风格', '作者未补充文字说明', '【本章情感节拍规划】', '整体弧线:', '【当前状态表】', '【一致性影响图】', '【影响图指纹】']) {
    expect(result.text).not.toContain(text)
  }
  for (const text of [author, 'Before 中文', 'Après français', '自由字段']) expect(result.text).toContain(text)
  expect(await Promise.all(tables.map(t => t.table.toArray()))).toEqual(before)
  const legacy = await CONTEXT_SOURCE_BY_KEY.get('userStyleProfile')!.read({ projectId: scope.projectId, scope })
  expect(legacy).toContain('【作者文风偏好】'); expect(legacy).toContain('改前：Before 中文')
  expect(await CONTEXT_SOURCE_BY_KEY.get('emotionBeats')!.read({ projectId: scope.projectId, scope, locale: 'en' })).toBe('')
})

it('keeps full English extraction and one repair in the saved language across refresh, revision and author adoption', async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  const fixture = await seedConfirmedNarrativeDomainV1(), { scope } = fixture
  const selection = { table: 'storyTimelineEvents', sourceUid: fixture.event.row.ragDocumentId as string, owner: fixture.input.owner,
    entryKeys: [makeRagEntryKey(fixture.event.row.ragDocumentId, 'description')] }
  const draft = JSON.stringify({ annotations: { narrativeModalityV1: 'intent',
    narrativeVisibilityV1: { class: 'author-only', audienceKeys: [], policyVersion: 'review-v1' } }, clearFields: [] })
  const original = await db.storyTimelineEvents.get(fixture.event.id), selectionBefore = structuredClone(selection)
  const invalidDraft = JSON.stringify({ annotations: { unregisteredField: 'author payload' }, clearFields: [] })
  const read = vi.spyOn(assembly, 'assembleContext')
  const runAI = vi.fn(async () => ({ output: draft, durationMs: 1 }))
    .mockImplementationOnce(async () => { await changeLanguage('fr'); return { output: invalidDraft, durationMs: 1 } })
  const generated = await generateNarrativeAnnotationCandidateV1({ scope, selection, instruction: author,
    modelIdentity: { provider: 'fixture', model: 'test-only' }, runAI })
  expect(runAI).toHaveBeenCalledTimes(2)
  const calls = runAI.mock.calls as unknown as [Array<{ role: string; content: string }>][]
  for (const [messages] of calls) {
    expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
    expect(messages[0].content).toContain('narrativeEvidenceV1')
    expect(messages[0].content).toContain('semanticSubKey')
    expect(messages[1].content).toContain(author)
  }
  const repairMessages = calls[1][0]
  expect(repairMessages[repairMessages.length - 1].content).not.toContain('只修复以下协议')
  expect(repairMessages[repairMessages.length - 1].content).not.toMatch(/\p{Script=Han}/u)
  expect(generated.snapshot.contract.executionBindings?.[0].instructionLocale).toBe('en')
  expect(read.mock.calls[0][0].locale).toBe('en'); expect(selection).toEqual(selectionBefore)
  expect(await db.storyTimelineEvents.get(fixture.event.id)).toEqual(original)
  expect(generated.candidate.artifact.originalText).toBe(invalidDraft)
  db.close(); await db.open()
  const restored = await readNarrativeAnnotationRunV1(scope, generated.snapshot.run.id)
  expect(restored.candidate).toEqual(generated.candidate)
  const revised = await reviseNarrativeAnnotationCandidateV1({ scope, runId: generated.snapshot.run.id,
    expectedCandidateHash: generated.candidate.candidateHash, draft })
  expect(read.mock.calls[read.mock.calls.length - 1][0].locale).toBe('en')
  const adopted = await adoptNarrativeAnnotationCandidateV1({ scope, runId: generated.snapshot.run.id, candidateHash: revised.candidate.candidateHash })
  expect(adopted.snapshot.projection.state).toBe('completed')
  expect(await db.storyTimelineEvents.get(fixture.event.id)).toMatchObject({ description: original!.description, narrativeModalityV1: 'intent' })
  expect(runAI).toHaveBeenCalledTimes(2)
})

it('keeps projection-gap details native in the one existing repair without changing the first response or source', async () => {
  const fixture = await seedConfirmedNarrativeDomainV1(), { scope } = fixture
  const selection = { table: 'storyTimelineEvents', sourceUid: fixture.event.row.ragDocumentId as string, owner: fixture.input.owner,
    entryKeys: [makeRagEntryKey(fixture.event.row.ragDocumentId, 'description')] }
  const invalid = JSON.stringify({ annotations: { narrativeEvidenceV1: [] }, clearFields: [] })
  const valid = JSON.stringify({ annotations: { narrativeModalityV1: 'intent',
    narrativeVisibilityV1: { class: 'author-only', audienceKeys: [], policyVersion: 'review-v1' } }, clearFields: [] })
  const before = await db.storyTimelineEvents.get(fixture.event.id), calls: Array<Array<{ role: string; content: string }>> = []
  const generated = await generateNarrativeAnnotationCandidateV1({ scope, selection, instruction: author,
    modelIdentity: { provider: 'fixture', model: 'test-only' }, runAI: async messages => {
      calls.push(messages); if (calls.length === 1) await changeLanguage('fr')
      return { output: calls.length === 1 ? invalid : valid, durationMs: 1 }
    } })
  expect(calls).toHaveLength(2)
  const repair = calls[1][calls[1].length - 1].content
  expect(repair).toContain('candidate-projection')
  expect(repair).not.toMatch(/只修复|候选不能|原文证据/)
  expect(generated.candidate.artifact.originalText).toBe(invalid)
  expect(await db.storyTimelineEvents.get(fixture.event.id)).toEqual(before)
})
