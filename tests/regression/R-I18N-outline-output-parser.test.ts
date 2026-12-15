import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {changeLanguage, setLang} from '../../src/i18n'
import {SUPPORTED_LOCALES} from '../../src/i18n/catalog'
import {outlineOutputLexiconV1} from '../../src/i18n/outline-output-parser'
import {parseChapterOutlineOutput, parseVolumeOutlineOutput} from '../../src/lib/ai/parse-outline-output'
import {runBatchOutlineGeneration} from '../../src/lib/ai/batch-outline-runner'
import {restoreLatestOutlineGenerationBatchV1, rejectOutlineGenerationCandidateV1, adoptOutlineGenerationCandidateV1} from '../../src/lib/outline/harness'
import {prepareOutlineGatewayAssemblyV1} from '../../src/lib/outline/gateway-context'
import {db} from '../../src/lib/db/schema'
import {stampNewRecord} from '../../src/lib/workspace/scope'
import {seedCurrentWorkspace} from '../helpers/current-workspace'
import {finiteServiceConfigFixtureV1} from '../helpers/model-capacity-fixture'
import {useAIConfigStore} from '../../src/stores/ai-config'
import {usePromptStore} from '../../src/stores/prompt'
import type {OutlineNode, Work} from '../../src/lib/types'

beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1')
  await changeLanguage('en')
  usePromptStore.setState(usePromptStore.getInitialState())
  db.close(); await db.delete(); await db.open()
  vi.stubGlobal('fetch', vi.fn(() => {throw Error('NO_NETWORK')}))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals(); vi.restoreAllMocks(); db.close()
  useAIConfigStore.setState(useAIConfigStore.getInitialState()); usePromptStore.setState(usePromptStore.getInitialState())
  setLang('zh-CN'); history.replaceState(null, '', '/')
})

it('parses English structural headings and labels while preserving author words and strict JSON rejection', () => {
  const body = 'Auteur 原文 {p0} remains.\nSecond line continues.'
  expect(parseChapterOutlineOutput('## Chapter IV: Titre 原文\nSummary: '+body, 'en')).toEqual([
    {title: 'Chapter IV: Titre 原文', summary: 'Auteur 原文 {p0} remains. Second line continues.'},
  ])
  expect(parseVolumeOutlineOutput('Novel title: Author title\n## Volume 1: Original volume\nPlot summary: Original summary\nChapter 1: Child chapter\nChild summary', 'en')).toEqual([
    {title: 'Volume 1: Original volume', summary: 'Original summary'},
  ])
  expect(parseChapterOutlineOutput('1. Author 原文\nSummary: Original body\nMain characters: Author names\nI hope this helps.', 'en')).toEqual([
    {title: 'Chapter 1: Author 原文', summary: 'Original body'},
  ])
  expect(parseChapterOutlineOutput('[{"title":"Author","summary":"bad"quote"}]', 'en')).toEqual([])
  const original = [{title: 'Titre 原文 {p0}', summary: body}]
  expect(parseChapterOutlineOutput(JSON.stringify(original), 'en')).toEqual(original)
  // No locale retains the historical interpretation used by old saved runs.
  expect(parseChapterOutlineOutput('1. Author\nBody')).toEqual([{title: '第1章：Author', summary: 'Body'}])
})

it('checks the other language columns and marker grammars without replaying production', async () => {
  for (const locale of SUPPORTED_LOCALES) {
    if (locale === 'zh-CN') continue
    await changeLanguage(locale)
    const lexicon = outlineOutputLexiconV1(locale), title = lexicon.chapterTitle('2', 'Auteur 原文 {p0}')
    expect(parseChapterOutlineOutput(title+'\n'+lexicon.summary[0]+': Original words', locale)).toEqual([
      {title, summary: 'Original words'},
    ])
    const volume = lexicon.volumeTitle('3', 'Author volume')
    expect(parseVolumeOutlineOutput(volume+'\nOriginal words', locale)).toEqual([{title: volume, summary: 'Original words'}])
    for (const key of ['volume','chapter','summary','preamble','closing','metadata','characters'] as const) {
      expect(lexicon[key].length).toBeGreaterThan(0)
      expect(lexicon[key].join('\n')).not.toMatch(/\p{Script=Han}/u)
    }
  }
})

it('captures English once for the real batch gate, then restores and adopts its exact original interpretation after switching', async () => {
  const fixture = await seedCurrentWorkspace('Original harbour work', {enableMultiWorld: true}), now = Date.now()
  const groupId = await db.worldGroups.add(stampNewRecord(fixture.scope, 'worldGroups', {projectId: fixture.scope.projectId, name: 'Original world', description: 'Original description', type: 'primary', order: 0, createdAt: now, updatedAt: now}, {owner: 'world'})) as number
  const volumeId = await db.outlineNodes.add(stampNewRecord(fixture.scope, 'outlineNodes', {projectId: fixture.scope.projectId, worldGroupId: groupId, parentId: null, type: 'volume', title: 'Original volume', summary: 'Original main plot', order: 0, createdAt: now, updatedAt: now}, {owner: 'work'})) as number
  const volume = (await db.outlineNodes.get(volumeId))!, work = (await db.works.get(fixture.scope.workId)) as Work
  const worldBefore = await db.worlds.toArray(), workTitle = work.title, config = await finiteServiceConfigFixtureV1(128000)
  useAIConfigStore.setState({config, presets: [], taskRoutes: {}})
  const raw = '1. Auteur 原文 {keep}\nSummary: Original outcome.'
  let calls = 0
  const result = await runBatchOutlineGeneration({project: fixture.project, work, nodes: [volume], volumes: [volume], instructionLocale: 'en',
    batchGroupId: 'i18n-outline-english-parser',
    assembleContext: async ({volume: target, instructionLocale, priorOutlineCandidateText}) => {
      expect(instructionLocale).toBe('en')
      return prepareOutlineGatewayAssemblyV1({locale: instructionLocale, projectId: fixture.scope.projectId, scope: fixture.scope, worldGroupId: groupId,
        request: {kind: 'chapters', volumeId: target.id!}, authorRequest: 'Original author request', config, priorOutlineCandidateText})
    }, runModel: async messages => {calls++; expect(messages[0].content).not.toMatch(/\p{Script=Han}/u); return raw},
  })
  expect(calls).toBe(1); expect(result.failures).toEqual([])
  const candidate = result.candidatesByVolume.get(volumeId)!
  expect(candidate).toMatchObject({parserLocale: 'en', output: raw})
  expect(result.chaptersByVolume.get(volumeId)).toEqual([{title: 'Chapter 1: Auteur 原文 {keep}', summary: 'Original outcome.'}])
  expect((await db.outlineNodes.toArray()).filter(n => n.type === 'chapter')).toEqual([])
  await changeLanguage('fr'); db.close(); await db.open()
  const restored = await restoreLatestOutlineGenerationBatchV1(fixture.scope.projectId)
  expect(restored?.candidates).toEqual([candidate])
  const saved = restored!.candidates[0], items = parseChapterOutlineOutput(saved.output, saved.parserLocale)
  expect(items).toEqual(result.chaptersByVolume.get(volumeId))
  await expect(rejectOutlineGenerationCandidateV1({...saved, parserLocale: 'fr'}, 'Explicit rejection fixture')).rejects.toThrow()
  await adoptOutlineGenerationCandidateV1({candidate: saved, intent: {version: 1, kind: 'chapters', destinationVolumeId: volumeId, items, startingOrder: 0, baseExistingTitles: []}})
  const chapters = (await db.outlineNodes.toArray()).filter(n => n.type === 'chapter') as OutlineNode[]
  expect(chapters).toEqual([expect.objectContaining({...items[0], parentId: volumeId, workId: fixture.scope.workId})])
  expect((await db.works.get(fixture.scope.workId))!.title).toBe(workTitle)
  expect(await db.worlds.toArray()).toEqual(worldBefore)
})
