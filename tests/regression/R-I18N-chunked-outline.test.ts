import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {changeLanguage, setLang} from '../../src/i18n'
import {prepareOutlineRequestLocaleV1} from '../../src/i18n/outline-request'
import {renderProjectUiMessage} from '../../src/i18n/project-message-state'
import {readPreparedProjectCopy} from '../../src/i18n/project-copy-value'
import {DIRECTION_TEMPLATE_PROMPT, parseDirectionTemplate} from '../../src/lib/outline/direction-template'
import {getBlockLabels, DEFAULT_CHUNKED_CONFIG} from '../../src/lib/outline/generation-modes'
import {NarrativeEngine} from '../../src/lib/outline/narrative-engine'
import {runChunkedOutlineGeneration} from '../../src/lib/outline/chunked-generator'
import {createChunkedOutlineSession, saveChunkedOutlineSession, restoreChunkedOutlineSession, runChunkedChapterModel} from '../../src/lib/outline/chunked-session'
import {db} from '../../src/lib/db/schema'
import {seedCurrentWorkspace} from '../helpers/current-workspace'
import {stampNewRecord} from '../../src/lib/workspace/scope'
import type {OutlineNode} from '../../src/lib/types'
import * as entries from '../../src/lib/agent/formal-ai-entry'

const originalUrl = location.href
beforeEach(async () => {history.replaceState(null, '', '/?i18nPreview=1'); await changeLanguage('en'); await db.delete(); await db.open()})
afterEach(() => {vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close(); setLang('zh-CN'); history.replaceState(null, '', originalUrl)})

it('uses the same six resource columns for full direction policies, engine hints, block labels and response headings', async () => {
  const author = 'Auteur 原文 {p0} 😀'
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareOutlineRequestLocaleV1(locale)
    const copy = readPreparedProjectCopy(locale), prompt = DIRECTION_TEMPLATE_PROMPT(0, author, [0, 0], 1, author, locale)
    expect(prompt.split(author).join('')).not.toMatch(/\p{Script=Han}/u)
    for (const field of ['title', 'coreConflict', 'characterChange', 'keyEvents', 'mainNarrativeTrack', 'tension']) expect(prompt).toContain('"' + field + '"')
    expect(new NarrativeEngine(locale).calculateChapterFocus(0, 6).promptHint).not.toMatch(/\p{Script=Han}/u)
    expect(getBlockLabels(3, locale).join('')).not.toMatch(/\p{Script=Han}/u)
    const plain = [author, copy.text('/source_8c0f2b77fadd55015cb6115d', {p0: author}),
      copy.text('/source_5a6254fe2060ef0c232633c7', {p0: '1. ' + author}),
      copy.text('/source_41c00541e5079b1536c41e41', {p0: '7'})].join('\n')
    const parsed = parseDirectionTemplate(plain, locale)
    expect(parsed.coreConflict).toBe(author); expect(parsed.keyEvents).toEqual([author]); expect(parsed.tension).toBe(7)
    expect(parseDirectionTemplate(JSON.stringify({title: author, coreConflict: author, keyEvents: [author], tension: 7}), locale).title).toBe(author)
  }
})

it('captures one English request, switches live status to French and restores the saved response offline with its original parser', async () => {
  const author = 'Auteur 原文 {p0} 😀', fixture = await seedCurrentWorkspace(author)
  const volumeId = await db.outlineNodes.add(stampNewRecord(fixture.scope, 'outlineNodes', {parentId: null, type: 'volume', title: author,
    summary: author, order: 0, createdAt: 1, updatedAt: 1}, {owner: 'work'}) as OutlineNode)
  const config = {...DEFAULT_CHUNKED_CONFIG, blockCount: 3, enableNarrativeEngine: true}, session = await createChunkedOutlineSession({projectId: fixture.project.id!, volumeId, config, totalChapters: 6, authorHint: author})
  const owned = await Promise.all([db.works.toArray(), db.worlds.toArray()])
  let phaseText = '', requests = 0
  const model = vi.spyOn(entries, 'executeRegisteredAIEntryV1').mockImplementation(async (id, messages) => {
    requests++
    if (id === 'outline.chunked.generate') {
      expect(messages.map(m => m.content).join('\n').split(author).join('')).not.toMatch(/\p{Script=Han}/u)
      await changeLanguage('fr')
      expect(phaseText).not.toBe(''); return JSON.stringify({title: author, coreConflict: author, characterChange: author,
        keyEvents: [author], mainNarrativeTrack: author, tension: 7})
    }
    expect(messages[0].content.startsWith('使用以下注册上下文')).toBe(false)
    return '# Chapter 1: ' + author + '\nSummary: ' + author
  })
  vi.stubGlobal('fetch', vi.fn(() => {throw Error('NO_NETWORK')}))
  await expect(runChunkedOutlineGeneration({instructionLocale: 'en', projectId: fixture.project.id!, volumeId, volumeTitle: author,
    volumeSummary: author, worldContext: author, characterContext: author, worldRulesContext: author, storyArcContext: author,
    storyArcStage: author, previousVolumeSummary: author, userHint: author, config, totalChapters: 6,
    onProgress: progress => {
      const rendered = renderProjectUiMessage(progress.stage)()
      if (!phaseText) phaseText = rendered
      if (progress.waitingForChoice) expect(rendered).toContain(getBlockLabels(3)[0])
    }, onChoiceNeeded: async choice => ({action: 'accept', choiceId: choice!.id}),
    onCheckpoint: async checkpoint => {Object.assign(session, checkpoint); await saveChunkedOutlineSession(session)},
    runChapterModel: async (messages, blockIndex) => {
      expect(messages.map(m => m.content).join('\n').split(author).join('')).not.toMatch(/\p{Script=Han}/u)
      await runChunkedChapterModel(session, messages, blockIndex, undefined, undefined, 'en')
      throw Error('host lost after saved response')
    },
  })).rejects.toThrow('host lost after saved response')
  expect(requests).toBe(2); expect(model).toHaveBeenCalledTimes(2)
  const retained = await db.agentRunArtifacts.toArray()
  db.close(); await db.open()
  const restored = await restoreChunkedOutlineSession(fixture.project.id!)
  expect(restored?.blocks).toHaveLength(1)
  expect(restored?.blocks[0].blockLabel).toBe(getBlockLabels(3, 'en')[0])
  expect(restored?.blocks[0].chapters[0].title).toContain(author)
  expect(restored?.blocks[0].chapters[0].summary).toBe(author)
  expect(await db.agentRunArtifacts.toArray()).toEqual(retained)
  expect(await db.outlineNodes.where('parentId').equals(volumeId).count()).toBe(0)
  expect(await Promise.all([db.works.toArray(), db.worlds.toArray()])).toEqual(owned)
  expect(requests).toBe(2); expect(fetch).not.toHaveBeenCalled()
})
