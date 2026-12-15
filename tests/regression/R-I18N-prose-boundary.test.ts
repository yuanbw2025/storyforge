import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { PROSE_AUTHORING_MESSAGES, ProseBoundaryProtocolErrorV1 } from '../../src/i18n/prose-authoring-source'
import {
  buildChapterInformationBoundaryV1, buildInformationBoundaryInstructionV1,
  parseInformationBoundaryManifestV1, validateProseInformationBoundaryV1,
  verifyInformationBoundaryManifestV1, type InformationBoundaryManifestV1,
} from '../../src/lib/agent/information-boundary'
import { MULTILINGUAL_PROSE_BOUNDARY_V1 } from '../../src/lib/agent/information-boundary-language'
import gold from '../fixtures/i18n/prose-copilot-legacy-v1.json'

const originalUrl = location.href
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  await db.delete(); await db.open()
  for (const [table, rows] of Object.entries(gold.tables)) if (rows.length) await db.table(table).bulkPut(structuredClone(rows))
})
afterEach(() => { db.close(); setLang('zh-CN'); history.replaceState(null, '', originalUrl); vi.restoreAllMocks(); vi.unstubAllEnvs() })

const samples: Record<LangCode, { claim: string; known: string; denied: string; hypothetical: string; learned: string; pronoun: string; future: string }> = {
  'zh-CN': { claim: '银色钟芯始终藏在北边钟楼的密室里', known: 'Iris知道：', denied: 'Iris并未知道：', hypothetical: '如果', learned: 'Iris从守卫口中得知后知道：', pronoun: '她知道：', future: 'Iris最终成为北方钟楼的守卫' },
  en: { claim: 'The silver core rests inside the northern tower', known: 'Iris knows that ', denied: 'Iris does not know that ', hypothetical: 'Perhaps ', learned: 'Iris heard the guard and now knows that ', pronoun: 'She remembers that ', future: 'Iris will become the keeper of the northern tower' },
  fr: { claim: 'Le cœur argenté repose dans la tour du nord', known: 'Iris sait que ', denied: 'Iris ne sait pas que ', hypothetical: 'Peut-être ', learned: 'Iris a entendu le garde et sait que ', pronoun: 'Elle se souvient que ', future: 'Iris deviendra la gardienne de la tour du nord' },
  de: { claim: 'Der silberne Kern liegt im nördlichen Turm', known: 'Iris weiß, dass ', denied: 'Iris weiß nicht, dass ', hypothetical: 'Vielleicht ', learned: 'Iris hörte den Wächter und weiß, dass ', pronoun: 'Sie erinnert sich, dass ', future: 'Iris wird die Hüterin des nördlichen Turms' },
  it: { claim: 'Il nucleo argentato riposa nella torre settentrionale', known: 'Iris sa che ', denied: 'Iris non sa che ', hypothetical: 'Forse ', learned: 'Iris ha sentito la guardia e sa che ', pronoun: 'Lei si ricorda che ', future: 'Iris diventerà la custode della torre settentrionale' },
  es: { claim: 'El núcleo plateado reposa en la torre del norte', known: 'Iris sabe que ', denied: 'Iris no sabe que ', hypothetical: 'Quizás ', learned: 'Iris oyó al guardia y sabe que ', pronoun: 'Ella recuerda que ', future: 'Iris será la guardiana de la torre del norte' },
}
function manual(locale: LangCode, kind: 'future-outline' | 'private-knowledge' = 'private-knowledge'): InformationBoundaryManifestV1 {
  return { version: 1, analysisProtocol: MULTILINGUAL_PROSE_BOUNDARY_V1, projectId: 1, worldGroupId: null, chapterId: 1,
    outlineNodeId: 1, chapterOrdinal: 1, perspectiveCharacterId: 1, perspectiveCharacterName: 'Iris', allowedKnowledgeKeys: [],
    forbiddenClaims: [{ id: 'literal', kind, text: samples[locale].claim, sourceId: 'original:42', characterId: 2, characterName: 'Luz' }], manifestHash: '0'.repeat(64) }
}
const issues = (locale: LangCode, output: string, kind?: 'future-outline' | 'private-knowledge') => validateProseInformationBoundaryV1(output, manual(locale, kind), locale)

it.each(SUPPORTED_LOCALES)('%s checks literal private knowledge with native cognition, negation, speculation and acquisition', locale => {
  const row = samples[locale]
  expect(issues(locale, row.known + row.claim)).toHaveLength(1)
  expect(issues(locale, row.pronoun + row.claim)).toHaveLength(1)
  expect(issues(locale, row.denied + row.claim)).toEqual([])
  expect(issues(locale, row.hypothetical + row.known + row.claim)).toEqual([])
  expect(issues(locale, row.learned + row.claim)).toEqual([])
  expect(issues(locale, row.hypothetical + row.known + row.claim + '.\n' + row.known + row.claim)).toHaveLength(1)
  expect(issues(locale, row.known + row.claim)[0].code).toBe('prose-information-boundary:private-knowledge:original:42')
  if (locale !== 'zh-CN') expect(issues(locale, row.known + row.claim)[0].message).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s renders native boundary instructions while preserving raw author names and stable identity', locale => {
  const manifest = manual(locale), name = '作者 {literal} e\u0301 🌙'
  manifest.perspectiveCharacterName = name
  const before = structuredClone(manifest), text = buildInformationBoundaryInstructionV1(manifest, locale)
  expect(text).toContain(name); expect(text).toContain('characterId=1'); expect(text).toContain(PROSE_AUTHORING_MESSAGES[locale].boundaryHeader)
  expect(manifest).toEqual(before)
  manifest.perspectiveCharacterName = null
  expect(buildInformationBoundaryInstructionV1(manifest, locale)).toContain(PROSE_AUTHORING_MESSAGES[locale].boundaryUnknownPerspective)
})

it.each(SUPPORTED_LOCALES)('%s retains raw offsets across punctuation, combining accents and supplementary characters', locale => {
  const row = samples[locale], claim = row.claim + ' café 🌙'
  const manifest = manual(locale); manifest.forbiddenClaims[0].text = claim
  const output = '🌙 café.\n' + row.known + claim.normalize('NFD')
  expect(validateProseInformationBoundaryV1(output, manifest, locale)).toHaveLength(1)
  expect(output).toContain('🌙')
})

it('keeps native source claims and their hash independent of the current UI, without translating stored content', async () => {
  const original = Object.values(samples).map(row => row.future).join('. ')
  await db.characters.update(1, { arc: original, ending: 'Original ending {literal} e\u0301 🌙' })
  await db.outlineNodes.update(2, { summary: Object.values(samples).map(row => row.claim).join('. ') })
  const before = await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
  let first: InformationBoundaryManifestV1 | undefined
  for (const locale of SUPPORTED_LOCALES) {
    await changeLanguage(locale)
    const manifest = await buildChapterInformationBoundaryV1({ scope: gold.scope, chapterId: 1, outlineNodeId: 1, worldGroupId: null, analysisProtocol: MULTILINGUAL_PROSE_BOUNDARY_V1 })
    expect(await verifyInformationBoundaryManifestV1(manifest)).toBe(true)
    expect(parseInformationBoundaryManifestV1(manifest)).toEqual(manifest)
    for (const row of Object.values(samples)) expect(manifest.forbiddenClaims.some(claim => claim.text === row.future)).toBe(true)
    if (first) expect(manifest).toEqual(first)
    first = manifest
  }
  expect(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))).toEqual(before)
})

it.each(gold.captures)('retains the independently captured omitted-protocol boundary hash for $operation', async capture => {
  const frozen = capture.snapshot
  const manifest = await buildChapterInformationBoundaryV1({ scope: gold.scope, chapterId: frozen.chapterId, outlineNodeId: frozen.outlineNodeId, worldGroupId: null, perspectiveCharacterId: frozen.perspectiveCharacterId })
  expect(manifest).not.toHaveProperty('analysisProtocol')
  expect(manifest.manifestHash).toBe(frozen.informationBoundaryHash)
  expect(parseInformationBoundaryManifestV1(manifest)).toEqual(manifest)
  expect(capture.packets[0].some(packet => packet.content.includes(buildInformationBoundaryInstructionV1(manifest)))).toBe(true)
})

it('rejects malformed and future analysis protocols without dropping them into legacy behavior', async () => {
  const manifest = manual('en')
  for (const value of [null, false, 0, '', 'multilingual-prose-v2', {}]) {
    expect(() => parseInformationBoundaryManifestV1({ ...manifest, analysisProtocol: value })).toThrow(ProseBoundaryProtocolErrorV1)
    await expect(buildChapterInformationBoundaryV1({ scope: gold.scope, outlineNodeId: 1, worldGroupId: null, analysisProtocol: value as never })).rejects.toBeInstanceOf(ProseBoundaryProtocolErrorV1)
  }
  expect(() => parseInformationBoundaryManifestV1({ ...manifest, extra: true })).toThrow()
})
