import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { CHAT_ACTION_INSTRUCTION_KEYS, CHAT_RUNTIME_OBJECTIVE_CONTEXT_FRAMES } from '../../src/i18n/chat-action-instructions.generated'
import { matchesChatRuntimeObjectiveContextV1 } from '../../src/i18n/chat-runtime-objective'
import { formatMessage } from '../../src/i18n/message-contract.mjs'
import { chatRuntimeActionInstructionTextV1 } from '../../src/i18n/chat-action-instructions'
import { chatRuntimeConsolidatedActionPromptV1 } from '../../src/lib/character-interaction/action-instructions'
import type { InteractionVisibilityView } from '../../src/lib/character-interaction/runtime'
import { adoptInteractionRuntimeCandidateV1, generateInteractionRuntimeCandidateV1 } from '../../src/lib/character-interaction/harness'
import { readChatActionChoiceEvidenceV1 } from '../../src/lib/character-interaction/action-choice-evidence'
import { db } from '../../src/lib/db/schema'
import { readProductRuntimeState, readProductRuntimeStateVersion, requestChatNarrativeTrigger } from '../../src/lib/character-interaction/runtime-api'
import { chatActionReviewOutputFixture, seedChatNarrativeRuntimeFixture, withChatActionChoiceFixture } from '../helpers/chat-narrative-fixture'
import type { ChatMessage } from '../../src/lib/types'

const originalUrl = location.href
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1')
  await changeLanguage('en')
  db.close(); await db.delete(); await db.open()
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals(); vi.restoreAllMocks(); db.close()
  setLang('zh-CN'); history.replaceState(null, '', originalUrl)
})

it('loads every compiled English policy paragraph while preserving arbitrary author parameters', () => {
  expect(CHAT_ACTION_INSTRUCTION_KEYS.size).toBe(64)
  const author = 'Auteur 原文 {p0} 😀 __SF_I18N_WIRE_29748__'
  for (const entry of CHAT_ACTION_INSTRUCTION_KEYS.values()) {
    const text = entry.read('en', author)
    expect(text.trim()).not.toBe('')
    if (entry.parameter) expect(text).toContain(author)
    expect(text.replace(author, '')).not.toMatch(/\p{Script=Han}/u)
  }
})

it('keeps the canonical Chinese assembly exact and translates the existing-thread branch before inserting author data', () => {
  const view = { participantKey: 'actor', relationships: [], chatNarrative: {
    goals: [], permissions: { allowActorThreadFollowups: true, allowActorSituationExpansion: true, allowPlayerFollowupSituations: true, maxDiscoveriesPerSituation: 1 },
    pendingEdit: null, pendingSituation: null, trigger: { kind: 'continue', actionSequences: [], direction: null },
    threads: [{ status: 'open', participantKeys: ['actor'] }], beliefs: [{}], possibilities: [],
  } } as unknown as InteractionVisibilityView
  const audience = ['actor 原文 {keep}'], wire = '{"author":"schéma 原文 {p0}"}'
  for (const version of ['68', '69', '70', '71', '72'].map(v => 'chat-narrative-action-v' + v)) {
    expect(chatRuntimeActionInstructionTextV1('zh-CN', view, audience, wire, version))
      .toBe(chatRuntimeConsolidatedActionPromptV1(view, audience, wire, version))
    const english = chatRuntimeActionInstructionTextV1('en', view, audience, wire, version)
    expect(english).toContain(JSON.stringify(audience))
    expect(english).toContain(wire)
    expect(english.replace(JSON.stringify(audience), '').replace(wire, '')).not.toMatch(/\p{Script=Han}/u)
    expect(english).toContain('threadFollowupGoal')
  }
})

it('accepts only exact project frames around the unchanged objective and Gateway content', () => {
  const objective = 'Auteur 原文 {p0}', context = 'Context 原文\n{p1} 😀'
  for (const [locale, frame] of Object.entries(CHAT_RUNTIME_OBJECTIVE_CONTEXT_FRAMES)) {
    const text = formatMessage(locale, '/source_d536125c21b5c827c0473e16', frame, { p0: objective, p1: context })
    expect(matchesChatRuntimeObjectiveContextV1(text, objective, context)).toBe(true)
    expect(matchesChatRuntimeObjectiveContextV1(text, objective + 'altered', context)).toBe(false)
    expect(matchesChatRuntimeObjectiveContextV1(text, objective, context + 'altered')).toBe(false)
    expect(matchesChatRuntimeObjectiveContextV1('UNKNOWN' + text, objective, context)).toBe(false)
  }
})

it('uses the setting at the real runtime entry, retains the exact English expression request and leaves author state unchanged', async () => {
  const f = await seedChatNarrativeRuntimeFixture(), version = await readProductRuntimeStateVersion(f.sessionId)
  await requestChatNarrativeTrigger({ sessionId: f.sessionId, commandId: crypto.randomUUID(), baseSequence: version.sequence,
    baseStateHash: version.stateHash, kind: 'scene-start', sourceEventSequence: f.sceneSequence })
  const before = await readProductRuntimeState(f.sessionId), objective = 'Demande auteur 原文 {p0} 😀'
  let expression: ChatMessage[] = [], expressions = 0, reviews = 0
  const result = await generateInteractionRuntimeCandidateV1({ scope: f.scope, productRuntimeSessionId: f.sessionId,
    participantKey: 'guard', skillId: 'character.chat-narrative-action', objective,
    runAI: withChatActionChoiceFixture(async messages => {
      expressions++; expression = structuredClone(messages)
      expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
      expect(messages[1].content).toContain(objective)
      expect(messages[1].content.startsWith('【目标】')).toBe(false)
      return JSON.stringify({ outcome: 'action', action: { expressionMode: 'speech-awaiting-player', text: 'Author response 原文', goalKey: 'find-seal',
        evidenceFactKeys: ['lost'], audienceKeys: null, newFacts: [], disclosures: [], threadUpdates: [], goalStatus: null }, handoff: null })
    }), runReviewAI: async () => { reviews++; return JSON.stringify(chatActionReviewOutputFixture()) },
  })
  expect(expressions).toBe(1); expect(reviews).toBe(1)
  expect(result.candidate.kind).toBe('chat-narrative-action-candidate')
  expect(result.snapshot.contract.executionBindings?.find(b => b.skillId === 'character.chat-narrative-action')?.promptVersion).toBe('chat-narrative-action-v72')
  expect((await db.agentRunArtifacts.toArray()).some(a => a.artifactKind === 'rendered-request' && a.content === JSON.stringify(expression))).toBe(true)
  const artifacts = await db.agentRunArtifacts.toArray()
  await changeLanguage('fr')
  const proof = await readChatActionChoiceEvidenceV1({ scope: f.scope, snapshot: result.snapshot, participantKey: 'guard' })
  expect(proof.messages).toEqual(expression)
  expect(await db.agentRunArtifacts.toArray()).toEqual(artifacts)
  expect(await readProductRuntimeState(f.sessionId)).toEqual(before)
  const owned = await Promise.all([db.works.toArray(), db.worlds.toArray()])
  await adoptInteractionRuntimeCandidateV1({ scope: f.scope, runId: result.snapshot.run.id })
  expect((await readProductRuntimeState(f.sessionId)).interaction?.messages.some(m => m.text === 'Author response 原文')).toBe(true)
  expect(await Promise.all([db.works.toArray(), db.worlds.toArray()])).toEqual(owned)
})
