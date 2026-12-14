import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { db } from '../../src/lib/db/schema'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { generateChatConsultationV2 } from '../../src/lib/character-interaction/consultation-harness'
import { generateChatRoleProfileCandidateV1 } from '../../src/lib/character-interaction/role-profile-harness'
import { generateChatSourceReviewSuggestionsV1 } from '../../src/lib/character-interaction/source-review-harness'
import { generateChatSourceUnitsV1, reviewChatSourceUnitsV1 } from '../../src/lib/character-interaction/source-units-harness'
import { reviewChatSourceUnitConfirmationV1, recoverChatSourceUnitConfirmationV1 } from '../../src/lib/character-interaction/source-unit-confirmation-harness'
import { chatSourceUnitConfirmationPromptV1 } from '../../src/lib/character-interaction/source-unit-discovery-policy'
import { chatSourceUnitsPromptV1 } from '../../src/lib/character-interaction/source-observation-units'
import type { ChatMessage } from '../../src/lib/types'
import { seedChatConsultationFixtureV2 } from '../helpers/chat-consultation'
import { seedChatRoleProfileFixture } from '../helpers/chat-role-profile'
import { SOURCE_UNITS_FIXTURE_TEXT, seedChatSourceUnitsFixture, sourceUnitsReviewFixture } from '../helpers/chat-source-units'
import { seedChatSourceUnitConfirmationFixture, sourceUnitAuthorizationReportFixture } from '../helpers/chat-source-unit-confirmation'

beforeEach(async () => {
  db.close(); await db.delete(); await db.open()
  await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK') }))
})
afterEach(() => {
  db.close(); setLang('zh-CN')
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
})

function inspect(messages: ChatMessage[], field: string, original: string) {
  expect(messages.map(row => row.role)).toEqual(['system', 'user'])
  expect(messages[0].content).toContain('"' + field + '"')
  expect(messages[0].content).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}|\{\{"/u)
  expect(messages[1].content).toContain(original)
  expect(messages[1].content.split('{')[0]).not.toMatch(/\p{Script=Han}|\/source_/u)
}

it('sends the registered source, extraction and independent review instructions, retaining the author text in all three', async () => {
  const f = await seedChatSourceUnitsFixture()
  const before = await db.chatAuthoringDrafts.toArray()
  const input = { scope: f.scope, request: f.request }
  const suggestions = await generateChatSourceReviewSuggestionsV1({...input, runAI: async messages => {
    inspect(messages, 'suggestions', SOURCE_UNITS_FIXTURE_TEXT)
    return JSON.stringify({ suggestions: [{ fragmentKey: f.fragment.fragmentKey, purpose: 'knowledge',
      interpretation: 'Verify the location separately.', caution: 'uncertain', evidenceQuotes: ['放在柜台下的木箱里'] }] })
  }})
  const generated = await generateChatSourceUnitsV1({...input, runAI: async messages => {
    inspect(messages, 'facts', SOURCE_UNITS_FIXTURE_TEXT)
    expect(messages[0].content).toContain('initial-knowledge')
    return JSON.stringify(f.candidate)
  }})
  const reviewed = await reviewChatSourceUnitsV1({scope: f.scope, request: {source: f.request, candidate: f.candidate}, runAI: async messages => {
    inspect(messages, 'standalone', SOURCE_UNITS_FIXTURE_TEXT)
    return JSON.stringify(sourceUnitsReviewFixture(f.candidate))
  }})
  for (const view of [suggestions, generated, reviewed]) {
    expect(view.status).toBe('ready')
    expect((await readAgentRunV1(f.scope, view.runId)).contract.objective).not.toMatch(/\p{Script=Han}/u)
  }
  expect(generated.result?.candidate).toEqual(f.candidate)
  expect(reviewed.result?.passed).toBe(true)
  expect(await db.chatAuthoringDrafts.toArray()).toEqual(before)
})

it('keeps the original confirmation messages and permissions across a switch and recovery without a second call', async () => {
  const f = await seedChatSourceUnitConfirmationFixture()
  const report = sourceUnitAuthorizationReportFixture(f.candidate, f.permissions)
  const runAI = vi.fn(async (messages: ChatMessage[]) => {
    inspect(messages, 'discoverySupported', SOURCE_UNITS_FIXTURE_TEXT)
    expect(messages[0].content).toContain('initialKnowledgeFaithful')
    return JSON.stringify(report)
  })
  let id = 0
  await expect(reviewChatSourceUnitConfirmationV1({scope: f.scope, request: f.request, runAI,
    onBoundary: async (phase, runId) => {
      if (phase === 'prepared') await changeLanguage('fr')
      if (phase === 'response.saved') { id = runId; throw Error('interrupt after receipt') }
    }})).rejects.toThrow('interrupt after receipt')
  expect((await recoverChatSourceUnitConfirmationV1(f.scope, id)).result?.report).toEqual(report)
  expect(runAI).toHaveBeenCalledOnce()
})

it('uses the English profile request with the exact selected quotations', async () => {
  const f = await seedChatRoleProfileFixture()
  const result = await generateChatRoleProfileCandidateV1({scope: f.scope, request: f.request, runAI: async messages => {
    inspect(messages, 'traits', f.candidate.traits[0].evidence[0].quote)
    return JSON.stringify(f.candidate)
  }})
  expect(result.status).toBe('ready')
})

it('preserves the author question in an English consultation', async () => {
  const f = await seedChatConsultationFixtureV2()
  const result = await generateChatConsultationV2({scope: f.scope, request: f.request, runAI: async messages => {
    inspect(messages, 'changes', f.request.question)
    return JSON.stringify(f.candidate)
  }})
  expect(result.status).toBe('ready')
})

it('loads both policy versions in each additional locale with their JSON keys and nested instruction intact', async () => {
  for (const lang of ['fr', 'de', 'it', 'es'] as const) {
    await changeLanguage(lang)
    const copy = projectCopyTranslator(lang)
    const extraction = chatSourceUnitsPromptV1('chat-source-units-v1', lang)
    const confirmation = chatSourceUnitConfirmationPromptV1('chat-source-unit-confirmation-v1', lang)
    expect(chatSourceUnitsPromptV1('chat-source-units-v2', lang)).toContain(extraction)
    expect(chatSourceUnitConfirmationPromptV1('chat-source-unit-confirmation-v2', lang)).toContain(confirmation)
    expect(confirmation).toContain(copy.text('/source_e698f59b41e9df891e5440ee'))
    expect(extraction).toContain('"facts"')
    expect(confirmation).toContain('"initialKnowledgeFaithful"')
    expect(confirmation).toContain('"discoverySupported"')
    expect(extraction + confirmation).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
  }
})
