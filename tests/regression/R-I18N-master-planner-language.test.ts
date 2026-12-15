import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/master-planner-legacy-v1.json'
import dialogueGold from '../fixtures/i18n/master-planning-dialogue-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareMasterGenerationLocale, masterGenerationTranslator } from '../../src/i18n/master-generation'
import { buildMasterPlannerMessagesV1 } from '../../src/i18n/master-planner-messages'
import { ownedMasterMessageV1 } from '../../src/i18n/master-message-presentation'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { buildLongformPlanningDialogueV1, buildPendingCandidateDiscussionV1 } from '../../src/lib/agent/conversations'
import type { AgentEvent } from '../../src/lib/types/agent-session'

beforeEach(() => { vi.stubGlobal('fetch', vi.fn(() => { throw Error('PLANNER_FORMAT_NETWORK_FORBIDDEN') })) })
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals() })

it.each(SUPPORTED_LOCALES)('%s assembles all six complete planner/discussion scenarios and retains the six old Chinese byte sequences', async locale => {
  await prepareMasterGenerationLocale(locale)
  for (const row of gold.cases) {
    const f = row.input, input = {
      ...f.input, planningOnly: f.planningOnly, request: f.request,
      conversationText: f.conversationText, pendingCandidateText: f.pending,
      status: f.status, referenceContent: f.reference?.content,
    }, before = JSON.stringify(input)
    const messages = buildMasterPlannerMessagesV1(locale, input)
    expect(messages.map(message => message.role)).toEqual(['system', 'user'])
    if (locale === 'zh-CN') expect(messages).toEqual(row.messages)
    else {
      let text = messages.map(message => message.content).join('\n')
      for (const value of [f.request, f.conversationText, f.pending, f.status.content, f.reference?.content].filter((value): value is string => Boolean(value))) text = text.split(value).join('')
      expect(text).not.toMatch(/\p{Script=Han}/u)
    }
    expect(messages[1].content).toContain(f.request)
    expect(messages[1].content).toContain(f.conversationText)
    expect(messages[1].content).toContain(f.status.ok ? f.status.content : masterGenerationTranslator(locale)('statusUnavailable'))
    if (f.input.freeDiscussion && f.reference) expect(messages[1].content).toContain(f.reference.content)
    expect(JSON.stringify(input)).toBe(before)
  }
})

it('preserves omitted-locale history, summary cutoff, resolved candidates and complete pending candidates including text past the former budget', () => {
  for (const row of dialogueGold.cases) {
    const events = row.events as AgentEvent[], before = JSON.stringify(events)
    expect(buildLongformPlanningDialogueV1(events)).toBe(row.dialogue)
    const pending = row.name === 'pending-budget'
      ? events.map(event => `【未采纳候选 #${event.id}，仅供讨论，不能视为正式设定】\n${event.content}`).join('\n')
      : row.pending
    expect(buildPendingCandidateDiscussionV1(events)).toBe(pending)
    expect(JSON.stringify(events)).toBe(before)
  }
})

it.each(SUPPORTED_LOCALES)('%s translates only owned history wrappers and excludes folded raw diagnostics from new planner messages', async locale => {
  await prepareMasterGenerationLocale(locale)
  const base = { projectId: 1, conversationId: 1, durableRunId: null, createdAt: 1 }
  const own = ownedMasterMessageV1('zh-CN', [{ key: 'systemWelcome', params: {} }])
  const error = ownedMasterMessageV1('zh-CN', [{ key: 'systemRunIncomplete', params: { diagnostic: 'RAW_PROVIDER_中文原始诊断 {d}' } }])
  const events: AgentEvent[] = [
    { ...base, id: 1, sequence: 1, kind: 'message', role: 'user', content: 'OLD_HISTORY', payload: '{}' },
    { ...base, id: 2, sequence: 2, kind: 'message', role: 'user', content: 'Author confirmed 原文 {s}', payload: JSON.stringify({ type: 'longform-planning-summary-v1', authorConfirmed: true }) },
    { ...base, id: 3, sequence: 3, kind: 'message', role: 'assistant', content: own.content, payload: JSON.stringify(own.payload) },
    { ...base, id: 4, sequence: 4, kind: 'message', role: 'assistant', content: 'Unclassified model 原文 {u}', payload: '{}' },
    { ...base, id: 5, sequence: 5, kind: 'message', role: 'user', content: own.content, payload: JSON.stringify(own.payload) },
    { ...base, id: 6, sequence: 6, kind: 'message', role: 'system', content: error.content, payload: JSON.stringify(error.payload) },
    { ...base, id: 7, sequence: 7, kind: 'candidate', content: 'Candidate 原文 {c}', payload: '{}' },
  ]
  const before = JSON.stringify(events), t = masterGenerationTranslator(locale)
  const dialogue = buildLongformPlanningDialogueV1(events, locale), pending = buildPendingCandidateDiscussionV1(events, locale)
  expect(dialogue).not.toContain('OLD_HISTORY')
  expect(dialogue).toContain(t('confirmedHistorySummary') + ': ' + events[1].content)
  expect(dialogue).toContain('assistant: ' + displayMasterUI(locale, 'systemWelcome'))
  expect(dialogue).toContain('assistant: ' + events[3].content)
  expect(dialogue).toContain('user: ' + own.content)
  expect(dialogue).not.toContain('RAW_PROVIDER_')
  expect(pending).toBe(t('pendingCandidateHeader', { id: '7' }) + events[6].content)
  expect(JSON.stringify(events)).toBe(before)
})
