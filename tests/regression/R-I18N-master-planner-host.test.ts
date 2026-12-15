import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { createMasterAgentPlan } from '../../src/lib/agent/orchestrator'
import { appendAgentEvent, getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { masterGenerationTranslator } from '../../src/i18n/master-generation'
import { usePromptStore } from '../../src/stores/prompt'
import type { ChatMessage } from '../../src/lib/types'

prepareLanguageSwitches(['de', 'fr'])

beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('PLANNER_HOST_NETWORK_FORBIDDEN') }))
  await db.delete(); await db.open(); usePromptStore.setState({ templates: [], loaded: false })
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  usePromptStore.setState({ templates: [], loaded: false }); db.close(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks()
})

it.each(SUPPORTED_LOCALES)('%s captures one language for actual planning, unresolved-candidate discussion and free writing without formal writes or hidden resends', async locale => {
  const { scope } = await seedCurrentWorkspace('Author work title')
  const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, purpose: 'master-authoring' })
  const authorText = 'Earlier author 原文 {history} 😀', candidateText = 'Pending candidate 原文 {draft} $&'
  await appendAgentEvent({ projectId: scope.projectId, scope, conversationId: conversation.id!, kind: 'message', role: 'user', content: authorText })
  await appendAgentEvent({ projectId: scope.projectId, scope, conversationId: conversation.id!, kind: 'candidate', role: 'assistant', content: candidateText })
  const names = ['projects', 'works', 'worlds', 'agentEvents', 'chapters', 'outlineNodes', 'promptTemplates']
  const snapshot = () => Promise.all(names.map(async name => [name, await db.table(name).toArray()]))
  const before = await snapshot()
  const request = {
    'zh-CN': '先讨论一个开场，不要生成角色。',
    en: 'Discuss an opening scene. Do not generate characters.',
    fr: 'Discutons d’une scène d’ouverture. Ne générez pas de personnages.',
    de: 'Lass uns eine Eröffnungsszene besprechen. Erstelle keine Figuren.',
    it: 'Parliamo di una scena iniziale. Non generare personaggi.',
    es: 'Hablemos de una escena inicial. No generes personajes.',
  }[locale]
  for (const kind of ['planning', 'unresolved', 'free'] as const) {
    const free = kind === 'free', readOnly = kind === 'unresolved', messages: ChatMessage[][] = []
    const complete = vi.fn(async (value: ChatMessage[]) => {
      messages.push(structuredClone(value))
      setLang(locale === 'fr' ? 'de' : 'fr')
      return free ? 'MODEL_DRAFT 原文 {result}' : '{"summary":"","tasks":[{"id":"forbidden","agentId":"character","instruction":"do not execute"}]}'
    })
    const pending = createMasterAgentPlan({ projectId: scope.projectId, scope, worldGroupId: null, instructionLocale: locale,
      conversationId: conversation.id!, request, planningOnly: true, freeDiscussion: free,
      readOnlyDiscussion: readOnly, discussionSource: 'none' }, { complete })
    // A global change during asynchronous resource/context reads cannot change
    // the captured request, nor authorize a second request or any writes.
    setLang(locale === 'fr' ? 'de' : 'fr')
    const plan = await pending, t = masterGenerationTranslator(locale)
    expect(complete).toHaveBeenCalledOnce(); expect(messages).toHaveLength(1)
    expect(plan.tasks).toEqual([])
    const text = messages[0].map(row => row.content).join('\n')
    expect(text).toContain(request)
    expect(text).toContain(authorText)
    if (free || readOnly) expect(text).toContain(candidateText)
    else expect(text).not.toContain(candidateText)
    if (free) {
      expect(messages[0][0].content).toBe(t('freeSystem'))
      expect(plan.summary).toBe('MODEL_DRAFT 原文 {result}')
    } else {
      expect(messages[0][0].content).toContain(t('planningIntro'))
      if (readOnly) expect(messages[0][0].content).toContain(t('readOnlyIntro'))
      expect(plan.summary).toBe(t(readOnly ? 'readOnlySummary' : 'fallbackClarify'))
    }
    if (locale !== 'zh-CN') {
      let own = text
      for (const raw of [authorText, candidateText]) own = own.split(raw).join('')
      expect(own).not.toMatch(/\p{Script=Han}/u)
    }
    expect(await snapshot()).toEqual(before)
    expect(await db.agentRuns.count()).toBe(0)
  }
})
