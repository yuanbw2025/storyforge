import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { constitutionSourceLabels } from '../../src/i18n/constitution-source-labels'
import { CANON_ASSERTION_SOURCE_REGISTRY } from '../../src/lib/registry/canon-assertion-source-registry'
import { db } from '../../src/lib/db/schema'
import { PROJECT_TABLES } from '../../src/lib/registry/project-tables'
import { readOwnedRows, stampNewRecord } from '../../src/lib/workspace/scope'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampCurrentFixtureResourceUidsV1 } from '../helpers/current-resource-identity'
import * as assembly from '../../src/lib/registry/assemble-context'
import { listSettingAssertionSources, listSettingAssertionSubjects,
  readSettingAssertionExtractPromptTemplateSnapshotV1 } from '../../src/lib/fact-ledger/setting-assertions'
import { generateConstitutionExtractionCandidateV1, readPendingConstitutionExtractionCandidateV1,
  adoptConstitutionExtractionCandidateV1 } from '../../src/lib/agent/run/constitution-extraction-durable'
import type { ChatMessage, TemporalFact } from '../../src/lib/types'

const originalUrl = location.href, author = 'Author 原文 {keep} 😀'
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1'); await db.delete(); await db.open(); await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close()
  setLang('zh-CN'); history.replaceState(null, '', originalUrl)
})

it('covers every registered source label and full instruction in all six resources without changing registry controls', async () => {
  const original = JSON.stringify(CANON_ASSERTION_SOURCE_REGISTRY)
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const labels = constitutionSourceLabels(locale)
    expect(Object.keys(labels)).toEqual(CANON_ASSERTION_SOURCE_REGISTRY.map(table => table.table))
    for (const spec of CANON_ASSERTION_SOURCE_REGISTRY) {
      expect(Object.keys(labels[spec.table].fields)).toEqual(spec.fields.map(field => field.field))
      if (locale === 'zh-CN') {
        expect(labels[spec.table].label).toBe(spec.label)
        for (const field of spec.fields) expect(labels[spec.table].fields[field.field]).toBe(field.label)
      } else {
        for (const text of [labels[spec.table].label, ...Object.values(labels[spec.table].fields)]) {
          expect(text.trim()).not.toBe(''); expect(text).not.toMatch(/\p{Script=Han}/u)
        }
      }
    }
    const messages = readSettingAssertionExtractPromptTemplateSnapshotV1(locale)
    expect(messages[1].content).toContain('{{REGISTERED_CONTEXT}}')
    for (const field of ['assertions', 'subjectType', 'subjectId', 'predicate', 'value', 'sourceKey', 'quote']) {
      expect(messages.map(m => m.content).join('\n')).toContain(field)
    }
    if (locale !== 'zh-CN') expect(messages.map(m => m.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  }
  expect(constitutionSourceLabels('en').cultivationSystems.fields.description).toBe('School description')
  expect(JSON.stringify(CANON_ASSERTION_SOURCE_REGISTRY)).toBe(original)
})

it('captures English sources and instructions, restores and adopts after UI switches, and still rejects changed original evidence', async () => {
  const { scope } = await seedCurrentWorkspace(author)
  const raw = `Magic comes from magie 原文 {keep} 😀. ${author}`
  const sourceId = await PROJECT_TABLES.find(t => t.name === 'worldviews')!.table.add(stampNewRecord(scope, 'worldviews', {
    projectId: scope.projectId, worldGroupId: null, worldOrigin: raw, summary: '', createdAt: Date.now(), updatedAt: Date.now(),
  }, { owner: 'world' })) as number
  await stampCurrentFixtureResourceUidsV1(scope.projectId)
  expect((await listSettingAssertionSubjects(scope)).worldGroups).toEqual([{ id: null, name: '默认世界' }])
  const source = (await listSettingAssertionSources(scope.projectId, undefined, scope)).find(s => s.recordId === sourceId && s.field === 'worldOrigin')!
  const work = await db.works.get(scope.workId), world = await db.worlds.get(scope.worldId), read = vi.spyOn(assembly, 'assembleContext')
  let delivered: ChatMessage[] = []
  const runAI = vi.fn(async (messages: ChatMessage[]) => {
    delivered = structuredClone(messages); await changeLanguage('fr')
    return JSON.stringify({ assertions: [{ subjectType: 'worldGroup', subjectId: null, predicate: 'magicSource',
      value: author, sourceKey: source.sourceKey, quote: 'magie 原文 {keep} 😀' }] })
  })
  const generated = await generateConstitutionExtractionCandidateV1({ scope, runAI })
  expect(delivered[0].content).not.toMatch(/\p{Script=Han}/u)
  expect(delivered[1].content).toContain(raw)
  for (const text of ['【世界宪法扫描登记边界】', '主题闭集：', '世界主体：', '角色主体：', '来源闭集：', '默认世界', '世界观 · 世界来源']) {
    expect(delivered[1].content).not.toContain(text)
  }
  expect(generated.snapshot.contract.executionBindings?.[0].instructionLocale).toBe('en')
  expect(generated.candidate).not.toHaveProperty('locale')
  expect(generated.candidate.subjects.worldGroups).toEqual([{ id: null, name: 'Default world' }])
  expect(generated.candidate.sources.find(s => s.sourceKey === source.sourceKey)?.text).toBe(source.text)
  expect(await readOwnedRows<TemporalFact>(scope, 'temporalFacts', { owner: 'work' })).toHaveLength(0)
  db.close(); await db.open()
  const pending = await readPendingConstitutionExtractionCandidateV1({ scope })
  expect(pending?.candidate).toEqual(generated.candidate)
  const first = await adoptConstitutionExtractionCandidateV1({ scope, runId: generated.snapshot.run.id })
  expect(first.snapshot.projection.state).toBe('completed')
  const facts = await readOwnedRows<TemporalFact>(scope, 'temporalFacts', { owner: 'work' })
  expect(facts).toEqual([expect.objectContaining({ subjectName: 'Default world', status: 'candidate', locked: false,
    value: author, sourceQuote: 'magie 原文 {keep} 😀' })])
  await changeLanguage('de')
  const again = await adoptConstitutionExtractionCandidateV1({ scope, runId: generated.snapshot.run.id })
  expect(again.receiptHash).toBe(first.receiptHash)
  expect(read.mock.calls.every(([input]) => input.locale === 'en')).toBe(true)
  expect(await db.works.get(scope.workId)).toEqual(work); expect(await db.worlds.get(scope.worldId)).toEqual(world)
  await db.worldviews.update(sourceId, { worldOrigin: 'Changed 作者原文' })
  await expect(adoptConstitutionExtractionCandidateV1({ scope, runId: generated.snapshot.run.id })).rejects.toThrow('已过期')
  expect(await readOwnedRows<TemporalFact>(scope, 'temporalFacts', { owner: 'work' })).toEqual(facts)
  expect(runAI).toHaveBeenCalledTimes(1)
})
