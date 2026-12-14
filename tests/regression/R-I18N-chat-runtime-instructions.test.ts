import * as reviewInstructions from '../../src/i18n/chat-review-instructions'
import * as chatHarness from '../../src/lib/character-interaction/harness'
import { advanceChatNarrativeTurnV1 } from '../../src/lib/character-interaction/narrative-turn'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import instructionManifest from '../../docs/roadmap/internationalization-chat-action-instructions.json'
import { changeLanguage, setLang } from '../../src/i18n'
import { CHAT_ACTION_INSTRUCTION_KEYS, CHAT_RUNTIME_OBJECTIVE_CONTEXT_FRAMES } from '../../src/i18n/chat-action-instructions.generated'
import { matchesChatRuntimeObjectiveContextV1 } from '../../src/i18n/chat-runtime-objective'
import { formatMessage } from '../../src/i18n/message-contract.mjs'
import { chatRuntimeActionInstructionTextV1 } from '../../src/i18n/chat-action-instructions'
import { chatRuntimeReviewInstructionTextV1 } from '../../src/i18n/chat-review-instructions'
import { chatRuntimeConsolidatedActionPromptV1 } from '../../src/lib/character-interaction/action-instructions'
import type { InteractionVisibilityView } from '../../src/lib/character-interaction/runtime'
import { adoptInteractionRuntimeCandidateV1, generateInteractionRuntimeCandidateV1, resumeChatMemoryReviewV1 } from '../../src/lib/character-interaction/harness'
import { readChatActionChoiceEvidenceV1 } from '../../src/lib/character-interaction/action-choice-evidence'
import { db } from '../../src/lib/db/schema'
import { readProductRuntimeState, readProductRuntimeStateVersion, requestChatNarrativeTrigger, commitInteractionPlayerMessage } from '../../src/lib/character-interaction/runtime-api'
import { chatActionReviewOutputFixture, seedChatNarrativeRuntimeFixture, withChatActionChoiceFixture } from '../helpers/chat-narrative-fixture'
import { isChatActionChoiceMessagesFixtureV1 } from '../helpers/chat-action-outcome'
import { CHAT_MEMORY_CHECKS } from '../../src/lib/character-interaction/memory-review-contract'
import type { ChatMessage } from '../../src/lib/types'
import { readChatContextInspectionV1 } from '../../src/lib/character-interaction/context-inspector'
import { CHAT_HISTORY_POLICY_V1 } from '../../src/lib/character-interaction/history-selection'
import { planChatCoordinatorDialogueV1 } from '../../src/lib/character-interaction/coordinator-dialogue'
import * as artifactReader from '../../src/lib/memory/artifact-store'

beforeEach(async () => {
  await changeLanguage('en')
  db.close(); await db.delete(); await db.open()
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals(); vi.restoreAllMocks(); db.close()
  setLang('zh-CN')
})

it('assembles the scene-start objective at the player entry and keeps selection, expression and review together across a switch', async () => {
  const f = await seedChatNarrativeRuntimeFixture(), version = await readProductRuntimeStateVersion(f.sessionId)
  const generate = chatHarness.generateInteractionRuntimeCandidateV1
  const review = vi.spyOn(reviewInstructions, 'chatRuntimeReviewInstructionTextV1')
  const sent: ChatMessage[][] = []
  vi.spyOn(chatHarness, 'generateInteractionRuntimeCandidateV1').mockImplementation(async input => {
    expect(input.objective).toMatch(/^Begin the current situation\./)
    await changeLanguage('fr')
    const respond = withChatActionChoiceFixture(async () => JSON.stringify({ outcome: 'action', action: {
      expressionMode: 'speech-awaiting-player', text: 'Réponse 原文 {p0}', goalKey: 'find-seal',
      evidenceFactKeys: ['lost'], audienceKeys: null, newFacts: [], disclosures: [], threadUpdates: [], goalStatus: null
    }, handoff: null }))
    return generate({...input,
      runAI: async (messages, signal) => {
        sent.push(structuredClone(messages))
        expect(messages[1].content).toContain(input.objective)
        return respond(messages, signal)
      },
      runReviewAI: async messages => {
        sent.push(structuredClone(messages))
        expect(messages[1].content).toContain('Réponse 原文 {p0}')
        return JSON.stringify(chatActionReviewOutputFixture())
      }})
  })
  await advanceChatNarrativeTurnV1({scope: f.scope, sessionId: f.sessionId, expectedSequence: version.sequence,
    participantKey: 'guard', kind: 'scene-start', actionLimit: 1, aiConfig: {} as never})
  expect(sent).toHaveLength(3)
  expect(review.mock.calls.map(([locale]) => locale)).toEqual(['en'])
  expect(sent[2][0].content).toBe(review.mock.results[0].value)
  for (const request of sent) expect(request[0].content).not.toMatch(/\p{Script=Han}/u)
  expect((await readProductRuntimeState(f.sessionId)).interaction?.messages.slice(-1)[0]?.text).toBe('Réponse 原文 {p0}')
})

it('loads every compiled English policy paragraph while preserving arbitrary author parameters', () => {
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

it('uses the setting for selector, expression and review, retains original requests across a switch and leaves author state unchanged', async () => {
  const f = await seedChatNarrativeRuntimeFixture(), version = await readProductRuntimeStateVersion(f.sessionId)
  await requestChatNarrativeTrigger({ sessionId: f.sessionId, commandId: crypto.randomUUID(), baseSequence: version.sequence,
    baseStateHash: version.stateHash, kind: 'scene-start', sourceEventSequence: f.sceneSequence })
  const before = await readProductRuntimeState(f.sessionId), objective = 'Demande auteur 原文 {p0} 😀'
  let expression: ChatMessage[] = [], selector: ChatMessage[] = [], expressions = 0, reviews = 0, selectors = 0
  const runAI = withChatActionChoiceFixture(async messages => {
    expressions++; expression = structuredClone(messages)
    expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
    expect(messages[1].content).toContain(objective)
    expect(messages[1].content.startsWith('【目标】')).toBe(false)
    const proposal = messages[2].content, boundary = proposal.lastIndexOf('\n')
    expect(proposal.slice(0, boundary)).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.parse(proposal.slice(boundary + 1)).decisionSummary).toContain('工程用例')
    return JSON.stringify({ outcome: 'action', action: { expressionMode: 'speech-awaiting-player', text: 'Author response 原文', goalKey: 'find-seal',
      evidenceFactKeys: ['lost'], audienceKeys: null, newFacts: [], disclosures: [], threadUpdates: [], goalStatus: null }, handoff: null })
  })
  const result = await generateInteractionRuntimeCandidateV1({ scope: f.scope, productRuntimeSessionId: f.sessionId,
    participantKey: 'guard', skillId: 'character.chat-narrative-action', objective,
    runAI: async (messages, signal) => {
      if (isChatActionChoiceMessagesFixtureV1(messages)) {
        selectors++; selector = structuredClone(messages)
        expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
        expect(messages[1].content).toContain(objective)
        for (const header of ['【角色互动视角】', '【说话约束】', '【该角色已知事实】', '【该角色持久记忆】', '【本轮历史选择及收束依据】']) {
          expect(messages[1].content).not.toContain(header)
        }
      }
      return runAI(messages, signal)
    }, runReviewAI: async messages => {
      reviews++
      expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
      expect(messages[1].content).toContain('Author response 原文')
      expect(messages[1].content).not.toContain('【角色聊天情境协调视角，仅供情境构建和审查】')
      expect(messages[1].content).not.toContain(CHAT_HISTORY_POLICY_V1)
      const originalDialogueNote = planChatCoordinatorDialogueV1(before.interaction!, { text: '', deliveredMessageIds: [] }).evidence.note
      expect(originalDialogueNote).toBeTypeOf('string')
      expect(messages[1].content).not.toContain(originalDialogueNote)
      return JSON.stringify(chatActionReviewOutputFixture())
    },
  })
  expect(selectors).toBe(1); expect(expressions).toBe(1); expect(reviews).toBe(1)
  expect(result.candidate.kind).toBe('chat-narrative-action-candidate')
  expect(result.snapshot.contract.executionBindings?.find(b => b.skillId === 'character.chat-narrative-action')?.promptVersion).toBe('chat-narrative-action-v72')
  expect((await db.agentRunArtifacts.toArray()).some(a => a.artifactKind === 'rendered-request' && a.content === JSON.stringify(expression))).toBe(true)
  const artifacts = await db.agentRunArtifacts.toArray()
  expect(artifacts.some(a => {
    if (a.artifactKind !== 'rendered-request' || typeof a.content !== 'string') return false
    const request = JSON.parse(a.content)
    return request.instructionLocale === 'en' && JSON.stringify(request.messages) === JSON.stringify(selector)
  })).toBe(true)
  await changeLanguage('fr')
  const proof = await readChatActionChoiceEvidenceV1({ scope: f.scope, snapshot: result.snapshot, participantKey: 'guard' })
  expect(proof.messages).toEqual(expression)
  expect(proof.instructionLocale).toBe('en')
  const inspection = await readChatContextInspectionV1(f.scope, f.sessionId, result.snapshot.run.id)
  expect(inspection.available).toBe(true)
  const readOriginal = artifactReader.readAgentRunArtifactExactV1
  const mismatch = vi.spyOn(artifactReader, 'readAgentRunArtifactExactV1').mockImplementation(async input => {
    const raw = await readOriginal(input)
    return input.artifactKind === 'context-packet' ? JSON.stringify({ ...JSON.parse(raw), instructionLocale: 'fr' }) : raw
  })
  try {
    await expect(readChatActionChoiceEvidenceV1({ scope: f.scope, snapshot: result.snapshot, participantKey: 'guard' }))
      .rejects.toThrow('原角色输入')
  } finally { mismatch.mockRestore() }
  expect(selectors).toBe(1); expect(expressions).toBe(1); expect(reviews).toBe(1)
  expect(await db.agentRunArtifacts.toArray()).toEqual(artifacts)
  expect(await readProductRuntimeState(f.sessionId)).toEqual(before)
  const owned = await Promise.all([db.works.toArray(), db.worlds.toArray()])
  await adoptInteractionRuntimeCandidateV1({ scope: f.scope, runId: result.snapshot.run.id })
  expect((await readProductRuntimeState(f.sessionId)).interaction?.messages.some(m => m.text === 'Author response 原文')).toBe(true)
  expect(await Promise.all([db.works.toArray(), db.worlds.toArray()])).toEqual(owned)
})



it('inserts exact fact-key checklists after native policy lookup without including author prose in the policy template', () => {
  const view = {participantKey: 'actor', relationships: [], chatNarrative: {goals: [], permissions: {}, pendingEdit: null,
    pendingSituation: null, trigger: null, threads: [], beliefs: [], possibilities: []}} as unknown as InteractionVisibilityView
  const action = {kind: 'speak', text: 'Auteur 原文 {p0}', goalKey: null, newFacts: [], threadUpdates: [],
    disclosures: [{factKey: 'fact-one', wording: 'equivalent'}, {factKey: 'unchanged-fact', wording: 'verbatim'}]}
  const candidate = {kind: 'chat-narrative-options-candidate', options: [action, {...action, disclosures: [{factKey: 'fact-two', wording: 'equivalent'}]}]}
  const before = structuredClone(candidate)
  const input = {candidate, promptVersion: 'chat-narrative-options-review-v30', roleContext: view} as unknown as Parameters<typeof chatRuntimeReviewInstructionTextV1>[1]
  const text = chatRuntimeReviewInstructionTextV1('en', input)
  expect(text).toContain(JSON.stringify([{optionKey: 'option-1', factKeys: ['fact-one']}, {optionKey: 'option-2', factKeys: ['fact-two']}]))
  expect(text).not.toContain(action.text)
  expect(text).not.toMatch(/\p{Script=Han}/u)
  expect(candidate).toEqual(before)
})

it('renders the registered current situation review without source-language policy or changed inquiry identities', () => {
  const input = {candidate: {kind: 'chat-situation-candidate', draft: {inquiryResult: {}}},
    promptVersion: instructionManifest.currentSkills.versions['character.chat-situation-review']} as unknown as Parameters<typeof chatRuntimeReviewInstructionTextV1>[1]
  const text = chatRuntimeReviewInstructionTextV1('en', input)
  expect(text).not.toMatch(/\p{Script=Han}/u)
  expect(text).toContain('inquiryEvidence.version=5')
  expect(text).toContain('respondentEvidenceFactKeys')
  expect(text).toContain('sourceEventSequence')
})

it('reads the remaining current runtime producers from the same table before inserting author parameters', async () => {
  const {runtimeInstructionTextV1} = await import('../../src/i18n/runtime-instructions')
  const {runtimeInstructionPartsV1} = await import('../../src/lib/character-interaction/runtime-instructions')
  const authorAudience = ['Actor 原文 {p0}'], wireExample = '{"author":"Auteur 原文 {keep}"}'
  const view = {participantKey: 'actor', relationships: [], chatNarrative: {goals: [], permissions: {
    allowActorThreadFollowups: true, allowActorSituationExpansion: true, allowPlayerFollowupSituations: true, maxDiscoveriesPerSituation: 1,
  }, pendingEdit: null, pendingSituation: null, trigger: {kind: 'continue', actionSequences: [], direction: null}, threads: [], beliefs: [], possibilities: []}} as unknown as InteractionVisibilityView
  for (const [skillId, versions] of Object.entries(instructionManifest.runtimeVersions)) {
    const producerVersion = versions[versions.length - 1]!, input = {skillId: skillId as import('../../src/lib/character-interaction/harness').InteractionRuntimeSkillIdV1,
      producerVersion, roleContext: view, audience: authorAudience, wireExample}
    const english = runtimeInstructionTextV1('en', input)
    expect(english).toContain(wireExample)
    expect(english.replace(wireExample, '').replace(JSON.stringify(authorAudience), '')).not.toMatch(/\p{Script=Han}/u)
    expect(runtimeInstructionTextV1('zh-CN', input)).toBe(runtimeInstructionPartsV1(input).join('\n'))
  }
})

it('sends English situation construction and review while retaining the original player request and draft', async () => {
  const f = await seedChatNarrativeRuntimeFixture({actorSituationExpansion: true}), v = await readProductRuntimeStateVersion(f.sessionId)
  const seed = 'Le commerçant 原文 {keep} is at the counter.'
  await requestChatNarrativeTrigger({sessionId: f.sessionId, commandId: 'i18n.situation.seed', baseSequence: v.sequence, baseStateHash: v.stateHash,
    kind: 'player-seed', sourceEventSequence: v.sequence, seed})
  const draft = {kind: 'chat-situation', title: '暴雨驿站', location: '驿站', timeLabel: '傍晚',
    newFacts: [{factKey: 'clerk-present', kind: 'observation', text: seed, audienceKeys: ['player', 'guard', 'artisan'], evidenceFactKeys: ['road'], seedExcerpt: seed}],
    newGoals: [], newThreads: [], possibilities: []}
  const before = await readProductRuntimeState(f.sessionId), reviewChecks = ['continuity', 'permissions', 'player-agency', 'visibility', 'meaningful-direction']
  let calls = 0
  const result = await generateInteractionRuntimeCandidateV1({scope: f.scope, productRuntimeSessionId: f.sessionId, participantKey: 'player',
    skillId: 'character.chat-situation-construction', objective: 'Auteur 原文 {p0}', runAI: async messages => {
      calls++; expect(messages[0].content).not.toMatch(/\p{Script=Han}/u); expect(messages[1].content).toContain(seed)
      return JSON.stringify(draft)
    }, runReviewAI: async messages => {
      calls++; expect(messages[0].content).not.toMatch(/\p{Script=Han}/u); expect(messages[1].content).toContain(seed)
      return JSON.stringify({checks: reviewChecks.map(check => ({check, passed: true, reason: 'Offline transport fixture'}))})
    }})
  expect(calls).toBe(2)
  expect(result.candidate.kind).toBe('chat-situation-candidate')
  if (result.candidate.kind === 'chat-situation-candidate') expect(result.candidate.draft).toMatchObject(draft)
  expect(await readProductRuntimeState(f.sessionId)).toEqual(before)
  expect((await db.agentRunArtifacts.toArray()).some(a => a.artifactKind === 'raw-response' && a.content === JSON.stringify(draft))).toBe(true)
})


it('uses English memory instructions and restores a saved review after a language switch without resending or changing author content', async () => {
  const f = await seedChatNarrativeRuntimeFixture(), version = await readProductRuntimeStateVersion(f.sessionId)
  const author = 'Auteur 原文 {p0} 😀', content = 'Résumé 原文 {keep}'
  const message = await commitInteractionPlayerMessage({sessionId: f.sessionId, commandId: crypto.randomUUID(),
    baseSequence: version.sequence, baseStateHash: version.stateHash, messageId: 'locale-memory', text: author})
  const owned = await Promise.all([db.works.toArray(), db.worlds.toArray()])
  let calls = 0, runId = 0
  await expect(generateInteractionRuntimeCandidateV1({scope: f.scope, productRuntimeSessionId: f.sessionId,
    participantKey: 'guard', skillId: 'character.interaction-memory-curator', objective: author,
    onRunCreated: id => {runId = id}, runAI: async messages => {
      calls++; expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
      expect(messages[1].content).toContain(author)
      expect(messages[1].content).not.toContain('【目标】')
      return JSON.stringify({kind: 'memory-curator', memoryKind: 'key-memory', content, importance: 60,
        sourceEventSequences: [message.sequence], evidenceExcerpt: author})
    }, runReviewAI: async messages => {
      calls++; expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
      expect(messages[1].content).toContain(author); expect(messages[1].content).toContain(content)
      return JSON.stringify({checks: CHAT_MEMORY_CHECKS.map(check => ({check, passed: true, reason: 'Source checked'}))})
    }, onMemoryReviewResponseSaved: () => {throw Error('saved-review-interruption')},
  })).rejects.toThrow('saved-review-interruption')
  const requests = (await db.agentRunArtifacts.toArray()).filter(a => a.artifactKind === 'rendered-request')
  await changeLanguage('fr'); db.close(); await db.open()
  const resumed = await resumeChatMemoryReviewV1({scope: f.scope, runId, runAI: async () => {throw Error('must not resend')}})
  expect(resumed.candidate.contentReview).toBeDefined(); expect(calls).toBe(2)
  expect((await db.agentRunArtifacts.toArray()).filter(a => a.artifactKind === 'rendered-request')).toEqual(requests)
  await adoptInteractionRuntimeCandidateV1({scope: f.scope, runId})
  const memory = (await readProductRuntimeState(f.sessionId)).interaction?.memories[0]
  expect(memory?.content).toBe(content); expect(memory?.status).toBe('proposed')
  expect(await Promise.all([db.works.toArray(), db.worlds.toArray()])).toEqual(owned)
})
