import type {Page} from '@playwright/test'

export interface VoiceFixture {
  mode: 'allow' | 'deny' | 'network'
  starts: number; spoken: Array<{text: string; voice: string; volume: number}>; pauses: number; resumes: number; cancels: number
  result(text: string): void; endPlayback(): void; failPlayback(): void
}
export type VoiceWindow = Window & {chatVoiceFixture: VoiceFixture}

/** Browser speech adapter fixture; it does not certify microphone or listening quality. */
export async function installChatVoiceFixture(page: Page) {
  await page.addInitScript(() => {
    let recognition: () => Recognition, utterance: Utterance
    const state: VoiceFixture = {mode: 'allow', starts: 0, spoken: [], pauses: 0, resumes: 0, cancels: 0,
      result: text => recognition().onresult?.({results: [{isFinal: true, 0: {transcript: text}}]}),
      endPlayback: () => utterance.onend?.(), failPlayback: () => utterance.onerror?.()}
    class Recognition {
      onstart?: () => void; onend?: () => void; onerror?: (event: {error: string}) => void
      onresult?: (event: {results: Array<{isFinal: boolean; 0: {transcript: string}}>}) => void
      start() {recognition = () => this; state.starts++; if (state.mode === 'allow') this.onstart?.(); else this.onerror?.({error: state.mode === 'deny' ? 'not-allowed' : 'network'})}
      stop() {this.onend?.()} abort() {}
    }
    class Utterance {
      onstart?: () => void; onend?: () => void; onerror?: () => void; volume = 1; voice?: SpeechSynthesisVoice
      constructor(public text: string) {}
    }
    const events = new EventTarget(), voices = [{voiceURI: 'isolated.zh', name: '工程测试音色', lang: 'zh-CN', localService: true, default: true}]
    Object.defineProperty(window, 'SpeechRecognition', {configurable: true, value: Recognition})
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {configurable: true, value: Utterance})
    Object.defineProperty(window, 'speechSynthesis', {configurable: true, value: {
      getVoices: () => voices, addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events),
      speak: (item: Utterance) => {utterance = item; state.spoken.push({text: item.text, voice: item.voice?.voiceURI ?? '', volume: item.volume}); item.onstart?.()},
      cancel: () => {state.cancels++}, pause: () => {state.pauses++}, resume: () => {state.resumes++},
    }})
    ;(window as unknown as VoiceWindow).chatVoiceFixture = state
  })
}

export async function seedChatVoiceRuntime(page: Page) {
  return page.evaluate(async () => {
    const load = new Function('p', 'return import(p)')
    const helpers = await load('/storyforge/tests/helpers/chat-narrative-fixture.ts') as typeof import('../../helpers/chat-narrative-fixture')
    const api = await load('/storyforge/src/lib/character-interaction/runtime-api.ts') as typeof import('../../../src/lib/character-interaction/runtime-api')
    const harness = await load('/storyforge/src/lib/character-interaction/harness.ts') as typeof import('../../../src/lib/character-interaction/harness')
    const fixture = await helpers.seedChatNarrativeRuntimeFixture()
    const head = await api.readProductRuntimeStateVersion(fixture.sessionId)
    await api.requestChatNarrativeTrigger({ sessionId: fixture.sessionId, commandId: 'voice.opening',
      baseSequence: head.sequence, baseStateHash: head.stateHash, kind: 'scene-start', sourceEventSequence: fixture.sceneSequence,
      direction: { actorKey: 'guard', actionLimit: 1 } })
    let expressionAndReviewCalls = 0
    const line = '雨还没停，我先看看门边的告示。'
    const candidate = await harness.generateInteractionRuntimeCandidateV1({ scope: fixture.scope,
      productRuntimeSessionId: fixture.sessionId, participantKey: 'guard', skillId: 'character.chat-narrative-action',
      objective: 'Voice UI engineering fixture',
      runAI: helpers.withChatActionChoiceFixture(async () => {
        expressionAndReviewCalls++
        return JSON.stringify({ kind: 'speak', text: line, goalKey: 'find-seal', evidenceFactKeys: ['lost'],
          audienceKeys: ['guard', 'player'], waitingForPlayer: false, newFacts: [], disclosures: [], threadUpdates: [], goalStatus: null })
      }),
      runReviewAI: async () => { expressionAndReviewCalls++; return JSON.stringify(helpers.chatActionReviewOutputFixture()) } })
    await harness.adoptInteractionRuntimeCandidateV1({ scope: fixture.scope, runId: candidate.snapshot.run.id })
    const { db } = await load('/storyforge/src/lib/db/schema.ts') as typeof import('../../../src/lib/db/schema')
    const { projectChatPlayerMessages } = await load('/storyforge/src/lib/character-interaction/player-messages.ts') as typeof import('../../../src/lib/character-interaction/player-messages')
    const state = await api.readProductRuntimeState(fixture.sessionId)
    const messageId = projectChatPlayerMessages(state.interaction!).find(message => message.text === line)!.messageId
    return { ...fixture, line, messageId, expressionAndReviewCalls, state: JSON.stringify(state), worlds: JSON.stringify(await db.worldReleases.toArray()) }
  })
}
