import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setLang, changeLanguage } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareScreenplayGenerationLocaleV1 } from '../../src/i18n/screenplay-generation'
import { buildScreenplayProfessionalMessagesV1, generateScreenplayProfessionalCandidateV1, adoptScreenplayProfessionalCandidateV1, readPendingScreenplayProfessionalCandidateV1, type ScreenplayProfessionalStageV1 } from '../../src/lib/screenplay/durable-production'
import { defaultScreenplayTargetSpec } from '../../src/pages/ScreenplayPage'
import ScreenplayFields from '../../src/components/screenplay/ScreenplayFields'
import { assertScreenplayTargetSpecV1 } from '../../src/lib/adaptation/contracts'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { createAdaptation, listActiveSourceUnits } from '../../src/lib/adaptation/source-manifest'
import { db } from '../../src/lib/db/schema'
import { splitDocumentChapters } from '../../src/lib/import/chunker'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { startScreenplayProductionV1, inspectScreenplayCompletionV1 } from '../../src/lib/screenplay/production'
import { updateScreenplayScene } from '../../src/lib/screenplay/service'
import { publishScreenplayReleaseV1, readScreenplayReleaseManifestV1 } from '../../src/lib/screenplay/release'
import { renderScreenplayFountainV1, renderScreenplayFdxV1, renderScreenplayPrintHtmlV1, screenplayRenderDocumentFromReleaseV1 } from '../../src/lib/screenplay/renderers'
import { SCREENPLAY_UI_MESSAGES } from '../../src/i18n/screenplay-ui'
import { validateMessageCatalogs } from '../../src/i18n/core'
import legacy from '../fixtures/i18n/screenplay-legacy-prompts-v1.json'
import type { LangCode } from '../../src/i18n/catalog'

let host: HTMLDivElement, root: Root
const oldUrl = location.href
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  await db.delete(); await db.open(); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('UNEXPECTED_SCREENPLAY_NETWORK') }))
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); db.close(); expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); history.replaceState(null, '', oldUrl); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('the ten complete independently captured legacy requests retain every original byte', () => {
  for (const row of legacy.cases) expect(buildScreenplayProfessionalMessagesV1(row.stage as ScreenplayProfessionalStageV1, row.input.context, row.input.targetKeys, row.input.authorInstruction, row.input.targetSpec, row.input.referenceKeys)).toEqual(row.messages)
})
it('all UI translations keep the same closed keys and placeholder contracts', () => { expect(validateMessageCatalogs(SCREENPLAY_UI_MESSAGES, SUPPORTED_LOCALES)).toEqual([]) })
for (const locale of SUPPORTED_LOCALES) {
  const native = (text: string) => { if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u) }
  it(`${locale}: all ten new requests are native, preserve originals and do not impose the historical target language`, async () => {
    await prepareScreenplayGenerationLocaleV1(locale)
    for (const row of legacy.cases) {
      const source = structuredClone(row.input), before = JSON.stringify(source)
      const messages = buildScreenplayProfessionalMessagesV1(row.stage as ScreenplayProfessionalStageV1, source.context, source.targetKeys, source.authorInstruction, source.targetSpec, source.referenceKeys, locale)
      const text = messages.map(m => m.content).join('\n')
      expect(text).toContain(source.context); expect(text).toContain(source.authorInstruction)
      expect(text).not.toContain('"language":"zh-CN"')
      native(text.split(source.context).join('').split(source.authorInstruction).join(''))
      expect(JSON.stringify(source)).toBe(before)
    }
  })
  it(`${locale}: fields and block types switch without changing authored data or machine values`, async () => {
    const value = { format: 'film', language: 'zh-CN', blocks: [{ type: 'action', text: '作者原文 {name}' }], audience: 'Author audience' }, changed = vi.fn()
    await act(async () => { await changeLanguage(locale); root.render(<ScreenplayFields value={value} onChange={changed} />) })
    expect(host.querySelectorAll('textarea')).toHaveLength(2); expect(host.querySelectorAll('select')).toHaveLength(2)
    const text = host.textContent!.split(value.blocks[0].text).join('')
    native(text)
    expect(changed).not.toHaveBeenCalled()
    expect([...host.querySelectorAll('option')].some(option => option.value === 'action')).toBe(true)
    expect(value.language).toBe('zh-CN')
    const spec = defaultScreenplayTargetSpec(locale)
    expect(() => assertScreenplayTargetSpecV1(spec)).not.toThrow(); expect(spec.language).toBe(locale)
    native(spec.titlePage.creditLine + spec.titlePage.authorDisplayName + spec.titlePage.draftLabel)
  })
}

const copy: Record<LangCode, { title: string; story: string; wait: string; close: string; location: string; time: string }> = {
  'zh-CN': { title: '最后的门', story: '林岚在车站等待。末班车的门关上，她选择留下。', wait: '林岚在车站等待', close: '门关上，她选择留下', location: '车站', time: '夜' },
  en: { title: 'The Last Door', story: 'Lin Lan waits at the station. The last train doors close, and she chooses to stay.', wait: 'Lin Lan waits at the station', close: 'The doors close and she chooses to stay', location: 'STATION', time: 'NIGHT' },
  fr: { title: 'La dernière porte', story: 'Lin Lan attend à la gare. Les portes du dernier train se ferment et elle choisit de rester.', wait: 'Lin Lan attend à la gare', close: 'Les portes se ferment et elle choisit de rester', location: 'GARE', time: 'NUIT' },
  de: { title: 'Die letzte Tür', story: 'Lin Lan wartet am Bahnhof. Die Türen des letzten Zuges schließen sich, und sie entscheidet sich zu bleiben.', wait: 'Lin Lan wartet am Bahnhof', close: 'Die Türen schließen sich und sie bleibt', location: 'BAHNHOF', time: 'NACHT' },
  it: { title: 'L’ultima porta', story: 'Lin Lan aspetta in stazione. Le porte dell’ultimo treno si chiudono e lei sceglie di restare.', wait: 'Lin Lan aspetta in stazione', close: 'Le porte si chiudono e lei sceglie di restare', location: 'STAZIONE', time: 'NOTTE' },
  es: { title: 'La última puerta', story: 'Lin Lan espera en la estación. Las puertas del último tren se cierran y ella decide quedarse.', wait: 'Lin Lan espera en la estación', close: 'Las puertas se cierran y ella decide quedarse', location: 'ESTACIÓN', time: 'NOCHE' },
}
it.each(SUPPORTED_LOCALES)('%s executes the actual registered production flow, cold adoption and frozen exports with fixed model returns', async locale => {
  const c = copy[locale], source = await createWorkspace({ name: c.title, description: c.story, genres: [], targetWordCount: 5000, status: 'drafting' }, { kind: 'novel', novelProfile: 'short', locale })
  const chapter = (await db.chapters.where('projectId').equals(source.scope.projectId).sortBy('order'))[0]
  await db.chapters.update(chapter.id!, { content: '<p>' + c.story + '</p>', wordCount: c.story.length })
  const target = await createAdaptation({ sourceScope: source.scope, sourceWorkId: source.scope.workId, title: c.title, sourceSelection: { mode: 'entire-work' }, medium: 'screenplay', targetSpec: { ...defaultScreenplayTargetSpec(locale), targetMinutesPerEpisode: 2 } })
  const scope = target.scope, rootId = target.adaptation.id!, units = await listActiveSourceUnits(rootId), unit = units.find(u => u.sourceKind === 'chapter')!
  const sources = [unit.sourceUnitKey], requests: string[] = []
  const run = async (stage: ScreenplayProfessionalStageV1, payload: unknown, keys: { targetSceneKeys?: string[]; targetIssueKeys?: string[] } = {}) => {
    let attempts=0
    const generated = await generateScreenplayProfessionalCandidateV1({ scope, adaptationProjectId: rootId, locale, stage, sourceUnitKeys: stage === 'source-analysis' ? sources : undefined, ...keys, runAI: async messages => {
      const text = messages.map(m => m.content).join('\n'); if (locale !== 'zh-CN') expect(text, text.match(/.{0,45}\p{Script=Han}.{0,45}/gu)?.join('\n')).not.toMatch(/\p{Script=Han}/u); requests.push(text); attempts++; return stage==='source-analysis'&&attempts===1?'not JSON':JSON.stringify(payload)
    } })
    expect(attempts).toBe(stage==='source-analysis'?2:1)
    const frozen = JSON.stringify(generated.candidate)
    await changeLanguage(locale === 'fr' ? 'de' : 'fr'); db.close(); await db.open()
    expect((await readPendingScreenplayProfessionalCandidateV1(scope))?.candidate).toEqual(JSON.parse(frozen))
    await adoptScreenplayProfessionalCandidateV1({ scope, runId: generated.snapshot.run.id })
  }
  await run('source-analysis', [
    { stableKey: 'fact.wait', kind: 'event', statement: c.wait, subjectKeys: [], sourceUnitKeys: sources, confidence: 1 },
    { stableKey: 'fact.close', kind: 'event', statement: c.close, subjectKeys: [], sourceUnitKeys: sources, confidence: 1 },
  ])
  await run('causal-graph', [{ stableKey: 'edge.wait-close', fromFactKey: 'fact.wait', toFactKey: 'fact.close', relation: 'cause', rationale: c.story, sourceUnitKeys: sources }])
  await run('adaptation-brief', { version: 1, coreTheme: c.story, dominantEmotion: c.wait, mustKeep: [c.close], mayCut: [], mayMerge: [], mayReorder: [], allowedAdditions: [], audience: c.title, rating: 'PG-13', targetScale: c.title, narrativePerspective: c.title, timeBudget: '120s', costLimit: c.location, deviationNotes: c.story, unresolvedQuestions: [], assumptions: [] })
  await run('decision-pass', [{ stableKey: 'decision.keep', action: 'keep', sourceFactKeys: ['fact.wait', 'fact.close'], targetKeys: [], rationale: c.story }])
  await run('beat-sheet', [{ stableKey: 'beat.one', sectionKey: 'act-1', sectionTitle: c.title, scope: 'act', episodeNumber: 1, order: 0, objective: c.wait, conflict: c.close, turn: c.close, outcome: c.close, causalFactKeys: ['fact.wait', 'fact.close'], decisionKeys: ['decision.keep'], sourceUnitKeys: sources, estimatedSeconds: 120 }])
  await run('scene-card', [{ stableKey: 'scene.one', beatKey: 'beat.one', episodeNumber: 1, sceneNumber: 1, order: 0, purpose: c.story, conflict: c.close, entryState: c.wait, exitState: c.close, visibleAction: c.story, informationReveal: c.close, sourceUnitKeys: sources, estimatedSeconds: 120 }])
  const adaptation = (await db.adaptationProjects.get(rootId))!
  await startScreenplayProductionV1({ scope, expectedAdaptationRevision: adaptation.revision })
  await run('scene-draft', { stableKey: 'scene.one', planSectionKey: 'act-1', episodeNumber: 1, sceneNumber: 1, intExt: 'INT', location: c.location, timeOfDay: c.time, summary: c.story, estimatedSeconds: 120, sourceUnitKeys: sources, blocks: [{ id: 'action.one', type: 'action', text: c.story }] }, { targetSceneKeys: ['scene.one'] })
  await run('grounding-review', [{ stableKey: 'issue.choice', category: 'grounding', severity: 'major', sceneKey: 'scene.one', blockId: 'action.one', evidence: c.story, problem: c.close, suggestion: c.wait, sourceUnitKeys: sources }], { targetSceneKeys: ['scene.one'] })
  await run('targeted-rewrite', { sceneKey: 'scene.one', expectedSceneRevision: 1, issueKeys: ['issue.choice'], summary: c.story, blocks: [{ id: 'action.one', type: 'action', text: c.story }] }, { targetSceneKeys: ['scene.one'], targetIssueKeys: ['issue.choice'] })
  await run('grounding-review', [], { targetSceneKeys: ['scene.one'] })
  await run('dramaturgy-review', [], { targetSceneKeys: ['scene.one'] })
  const scene = (await db.screenplayScenes.where('workId').equals(scope.workId).toArray())[0]
  await updateScreenplayScene({ scope, sceneId: scene.id!, expectedRevision: scene.revision, patch: { status: 'reviewed' } })
  const report = await inspectScreenplayCompletionV1(scope)
  expect(report.ready, JSON.stringify(report)).toBe(true)
  const current = (await db.adaptationProjects.get(rootId))!, release = await publishScreenplayReleaseV1({ scope, expectedAdaptationRevision: current.revision })
  const manifest = await readScreenplayReleaseManifestV1(scope, release.id!), frozen = JSON.stringify(manifest), document = screenplayRenderDocumentFromReleaseV1(manifest)
  expect(renderScreenplayPrintHtmlV1(document)).toContain('lang="' + locale + '"')
  expect(renderScreenplayFountainV1(document)).toContain(c.story); expect(renderScreenplayFdxV1(document)).toContain(c.story)
  expect(JSON.stringify(await readScreenplayReleaseManifestV1(scope, release.id!))).toBe(frozen)
  expect((await db.chapters.get(chapter.id!))?.content).toBe('<p>' + c.story + '</p>')
  const importedProjectId=await importProjectJSON(structuredClone(await exportProjectJSON(scope.projectId)))
  const restored=(await db.adaptationProjects.where('projectId').equals(importedProjectId).first())!
  const restoredRelease=(await db.creationReleases.where('projectId').equals(importedProjectId).first())!
  const restoredManifest=await readScreenplayReleaseManifestV1({projectId:importedProjectId,worldId:restored.worldId,workId:restored.workId},restoredRelease.id!)
  const restoredDocument=screenplayRenderDocumentFromReleaseV1(restoredManifest)
  expect(restoredDocument.targetSpec.language).toBe(locale)
  expect(renderScreenplayFountainV1(restoredDocument)).toBe(renderScreenplayFountainV1(document))
  expect(JSON.stringify(await readScreenplayReleaseManifestV1(scope,release.id!))).toBe(frozen)
  expect(requests).toHaveLength(12)
}, 30000)

it.each(SUPPORTED_LOCALES)('%s: imports source characters losslessly with native default labels',async locale=>{
  const c=copy[locale],text=c.story+'\n\n'+c.story
  const source=await createWorkspace({name:c.title,description:'',genres:[],targetWordCount:5000,status:'drafting'},{kind:'novel',novelProfile:'long',importedNovelText:text,importedNovelFilename:'original.txt',locale})
  const rows=await db.chapters.where('projectId').equals(source.scope.projectId).sortBy('order')
  expect(rows).toHaveLength(1)
  if(locale!=='zh-CN')expect(rows[0].title+rows[0].notes).not.toMatch(/\p{Script=Han}/u)
  const plain=rows[0].content.replace(/<[^>]*>/g,'').replace(/\s/g,'')
  expect(plain).toBe(text.replace(/\s/g,''))
  expect(rows[0].notes).toContain('original.txt');expect(rows[0].notes).toContain('[0, '+text.length+')')
})

it('recognizes native chapter titles while retaining every source character and legacy parsing',()=>{
  for(const headings of [['第一章 起','第二章 终'],['Chapter 1 Opening','Chapter II End'],['Chapitre 1 : Début','Chapitre II : Fin'],['Kapitel 1 Anfang','Kapitel II Ende'],['Capitolo 1 Inizio','Capitolo II Fine'],['Capítulo 1 Inicio','Capítulo II Final']]){
    const text='Prelude 😀\r\n'+headings[0]+'\r\nA & <B>\r\n'+headings[1]+'\r\nC'
    const chunks=splitDocumentChapters(text,{recognizeLatinHeadings:true,fullTextLabel:'Full manuscript',prefaceLabel:'Preface'})
    expect(chunks.map(c=>c.label)).toEqual(['Preface',...headings])
    expect(chunks.map(c=>c.text).join('')).toBe(text)
    if(headings[0].startsWith('Chapter'))expect(splitDocumentChapters(text)).toHaveLength(1)
  }
})
