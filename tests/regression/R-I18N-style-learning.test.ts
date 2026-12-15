import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { PROJECT_TABLES } from '../../src/lib/registry/project-tables'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampCurrentFixtureResourceUidsV1 } from '../helpers/current-resource-identity'
import { useUserStyleStore } from '../../src/stores/user-style'
import * as assembly from '../../src/lib/registry/assemble-context'
import * as events from '../../src/lib/agent/run/event-store'
import * as protocol from '../../src/i18n/style-learning-protocol'
import { assertStyleLearningProtocolAgreement } from '../../src/i18n/style-learning-protocol-contract.mjs'
import { parseStyleLearningResultStrictV1, prepareStyleLearningLocaleV1, readStyleLearningPromptTemplateV1,
  styleLearningRequiredHeadingsV1 } from '../../src/lib/style/learning-agent'
import { generateStyleLearningCandidateV1, readPendingStyleLearningCandidateV1, readRecoverableStyleLearningRunV1,
  adoptStyleLearningCandidateV1, rejectStyleLearningCandidateV1 } from '../../src/lib/agent/run/style-learning-durable'
import type { AgentRunContractV1 } from '../../src/lib/types/agent-run'
import type { ChatMessage } from '../../src/lib/types'

const author = 'Author 原文 {keep} 😀', originalUrl = location.href
function output(headings: readonly string[]) {
  return headings.map(heading => `## ${heading}\n- ${author}. Prefer concrete nouns and measured sentences; leave motives in the visible actions.`).join('\n\n')
}
async function seed() {
  const { scope } = await seedCurrentWorkspace(author), now = Date.now()
  const chapterId = await PROJECT_TABLES.find(t => t.name === 'chapters')!.table.add(stampNewRecord(scope, 'chapters', {
    projectId: scope.projectId, outlineNodeId: null, title: author, order: 1, status: 'polished',
    content: `<p>The rain stops. ${author}. A lamp remains at the door.</p>`, summary: '', wordCount: 20, createdAt: now, updatedAt: now,
  }, { owner: 'work' })) as number
  const profileId = await db.userStyleProfiles.add({ ...scope, profile: 'Existing 作者画像', enabled: false,
    sourceChapterIds: '[]', sampleCount: 0, sampleWords: 0,
    revisionPairs: JSON.stringify([{ id: 'authored-pair', chapterTitle: author, beforeText: 'Before 中文', afterText: 'Après français', authorNote: author, capturedAt: now }]),
    calibrationFeedback: JSON.stringify([{ id: 'feedback', verdict: 'closer', note: author, sourceExcerpt: '', resultExcerpt: '', createdAt: now }]),
    createdAt: now, updatedAt: now,
  }) as number
  await stampCurrentFixtureResourceUidsV1(scope.projectId)
  return { scope, chapterId, profileId }
}

beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1'); await db.delete(); await db.open(); await changeLanguage('en')
  useUserStyleStore.setState({ profile: null })
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close(); useUserStyleStore.setState({ profile: null })
  setLang('zh-CN'); history.replaceState(null, '', originalUrl)
})

it('uses one six-language heading contract for prompts and parsing while leaving content in any language untouched', async () => {
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareStyleLearningLocaleV1(locale)
    const headings = styleLearningRequiredHeadingsV1(locale), text = output(headings)
    expect(headings).toHaveLength(6)
    assertStyleLearningProtocolAgreement(protocol.styleLearningProtocolText(locale), readStyleLearningPromptTemplateV1(locale).systemPrompt)
    expect(parseStyleLearningResultStrictV1(text, locale)).toBe(text)
    expect(() => parseStyleLearningResultStrictV1(text.replace(`## ${headings[5]}`, `## ${headings[0]}`), locale)).toThrow()
  }
  const saved = styleLearningRequiredHeadingsV1('en'), text = output(saved)
  expect(parseStyleLearningResultStrictV1(text, 'fr', saved)).toBe(text)
  expect(() => parseStyleLearningResultStrictV1(text, 'fr')).toThrow()
  expect(() => parseStyleLearningResultStrictV1(text, 'en', [])).toThrow()
})

it('keeps English learning, saved titles and author data across UI switches and refresh, then revokes changed protocol evidence without resending', async () => {
  const fixture = await seed(), { scope, chapterId, profileId } = fixture
  const captured = await useUserStyleStore.getState().captureRevisionPair(scope.projectId, {
    chapterTitle: '', beforeText: 'Before sample 原文', afterText: 'After sample 原文', authorNote: author,
  })
  expect(captured?.chapterTitle).toBe('Unnamed sample')
  const before = await db.userStyleProfiles.get(profileId), chapter = await db.chapters.get(chapterId), work = await db.works.get(scope.workId)
  const headings = styleLearningRequiredHeadingsV1('en'), text = output(headings), read = vi.spyOn(assembly, 'assembleContext')
  let delivered: ChatMessage[] = []
  const runAI = vi.fn(async (messages: ChatMessage[]) => { delivered = structuredClone(messages); await changeLanguage('fr'); return text })
  const generated = await generateStyleLearningCandidateV1({ scope, chapterIds: [chapterId], runAI })
  expect(delivered[0].content).not.toMatch(/\p{Script=Han}/u)
  const input = delivered.map(m => m.content).join('\n')
  for (const value of [author, 'Before 中文', 'Après français', 'Before sample 原文']) expect(input).toContain(value)
  for (const value of ['【文风学习正式输入基线】', '【改稿对照', '改前：', '改后：', '作者说明：']) expect(input).not.toContain(value)
  expect(generated.candidate).not.toHaveProperty('locale')
  const binding = generated.snapshot.contract.executionBindings?.[0]
  expect(binding?.instructionLocale).toBe('en')
  expect(binding?.version === 1 && binding.styleLearningHeadings).toEqual(headings)
  expect(await db.userStyleProfiles.get(profileId)).toEqual(before)
  db.close(); await db.open()
  const restored = await readPendingStyleLearningCandidateV1({ scope })
  expect(restored?.candidate).toEqual(generated.candidate)
  expect((await readRecoverableStyleLearningRunV1({ scope }))?.safeToResume).toBe(true)
  const first = await adoptStyleLearningCandidateV1({ scope, runId: generated.snapshot.run.id })
  const adopted = await db.userStyleProfiles.get(profileId)
  expect(adopted).toMatchObject({ profile: text, enabled: false, revisionPairs: before!.revisionPairs, calibrationFeedback: before!.calibrationFeedback })
  await changeLanguage('de')
  expect((await adoptStyleLearningCandidateV1({ scope, runId: generated.snapshot.run.id })).receiptHash).toBe(first.receiptHash)
  expect(read.mock.calls.every(([value]) => value.locale === 'en')).toBe(true)
  expect(await db.chapters.get(chapterId)).toEqual(chapter); expect(await db.works.get(scope.workId)).toEqual(work)
  const originalProtocol = protocol.styleLearningProtocolText
  vi.spyOn(protocol, 'styleLearningProtocolText').mockImplementation(locale => originalProtocol(locale).replace('Word Choice Habits', 'Updated Word Choice Habits'))
  await expect(adoptStyleLearningCandidateV1({ scope, runId: generated.snapshot.run.id })).rejects.toThrow('回执已过期')
  expect(await db.userStyleProfiles.get(profileId)).toEqual(adopted)
  expect(runAI).toHaveBeenCalledTimes(1)
})

it('restores a historical Chinese binding without language or title metadata after the UI becomes French', async () => {
  await changeLanguage('zh-CN')
  const fixture = await seed(), create = events.createAgentRunV1
  const factory = vi.spyOn(events, 'createAgentRunV1').mockImplementation(async input => {
    const contract = structuredClone(input.contract) as AgentRunContractV1
    for (const binding of contract.executionBindings ?? []) { delete binding.instructionLocale; delete binding.styleLearningHeadings }
    return create({ ...input, contract })
  })
  const runAI = vi.fn(async () => output(styleLearningRequiredHeadingsV1()))
  const generated = await generateStyleLearningCandidateV1({ scope: fixture.scope, chapterIds: [fixture.chapterId], runAI })
  factory.mockRestore()
  expect(generated.snapshot.contract.executionBindings?.[0]).not.toHaveProperty('instructionLocale')
  expect(generated.snapshot.contract.executionBindings?.[0]).not.toHaveProperty('styleLearningHeadings')
  await changeLanguage('fr'); db.close(); await db.open()
  expect((await readPendingStyleLearningCandidateV1({ scope: fixture.scope }))?.candidate).toEqual(generated.candidate)
  const rejected = await rejectStyleLearningCandidateV1({ scope: fixture.scope, runId: generated.snapshot.run.id })
  expect(rejected.projection.state).toBe('cancelled')
  expect((await db.userStyleProfiles.get(fixture.profileId))!.profile).toBe('Existing 作者画像')
  expect(runAI).toHaveBeenCalledTimes(1)
})
