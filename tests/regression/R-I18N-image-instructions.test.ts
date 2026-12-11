import { expect, it } from 'vitest'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import {
  productMediaCharacterPresentationConstraintV1, productImageRequestNegativePromptV1,
  textAdventureVisualRepairCastConstraintV1, textAdventureGlyphSafeMapRepairPromptV1,
  positiveImageRepairDirectiveV1, glyphSafeTextAdventureProviderPromptV1,
  textAdventureVisualBlueprintsV1, textAdventureDuplicateBeatIssuesV1,
} from '../../src/lib/product-production/production-executor'

const author = 'Author 原文 {keep} 😀'
it('reads native image and repair instructions in six languages while retaining author identity, palettes and source objects', async () => {
  const anchor = '右手两根手指为铜制义指，其余为人类皮肤'
  const cast = { repairEvidence: '身份错误；去除额外肩甲；去除彩色边缘', mediaKind: 'character-pose' as const,
    anchorRefs: ['character.one'], characters: [{ key: 'character.one', name: author, role: 'player' as const, publicIdentity: 'Navigator', visualAnchor: anchor }] }
  const map = { originalPrompt: 'map with eastern, northwestern and central regions, a dotted route and arrow', palette: ['#112233', '#445566', '#778899'] as const }
  const negative = { productType: 'text-adventure' as const, repairRequiresGlyphSuppression: true, repairNegativePrompt: author }
  const source = JSON.stringify({ cast, map, negative }), texts = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const constraints = productMediaCharacterPresentationConstraintV1('character-pose', locale)
    const repaired = textAdventureVisualRepairCastConstraintV1(cast, locale)
    const diagram = textAdventureGlyphSafeMapRepairPromptV1(map, locale)
    expect(diagram).toContain(projectCopyTranslator(locale).text('/source_64ef7eb56e52022e1d563b5f'))
    const prohibited = productImageRequestNegativePromptV1(negative, locale)
    const directive = positiveImageRepairDirectiveV1('清除伪文字', 'text', locale)
    const prop = glyphSafeTextAdventureProviderPromptV1('写满人名的防水笔记', locale)
    expect(repaired.promptSuffix).toContain(author)
    if (locale !== 'zh-CN') expect(repaired.promptSuffix).toContain({ en: 'TWO', fr: 'DEUX', de: 'ZWEI', it: 'DUE', es: 'DOS' }[locale])
    expect(prohibited).toContain(author)
    for (const color of map.palette) expect(diagram).toContain(color)
    if (locale !== 'zh-CN') {
      const combined = [constraints, repaired.promptSuffix, repaired.promptOverride, repaired.negativePromptSuffix, diagram, prohibited, directive, prop].join('\n')
      expect(combined.split(author).join('').split(anchor).join('')).not.toMatch(/\p{Script=Han}/u)
    }
    texts.add(diagram)
  }
  expect(texts.size).toBe(6); expect(JSON.stringify({ cast, map, negative })).toBe(source)
})

it('keeps unknown author instructions verbatim without inferring their language', async () => {
  await prepareProjectCopyLocale('en')
  expect(glyphSafeTextAdventureProviderPromptV1(author, 'en')).toBe(author)
  expect(positiveImageRepairDirectiveV1(author, 'style', 'en')).toBe(author)
})

it('reads all built-in visual jobs in six languages while retaining stable slots and dimensions', async () => {
  const legacy = textAdventureVisualBlueprintsV1(30)
  const identity = (rows: typeof legacy) => rows.map(row => [row.mediaKind, row.sceneTag, row.beatKey, row.width, row.height, row.characterOrdinal])
  const values = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const rows = textAdventureVisualBlueprintsV1(30, locale)
    expect(identity(rows)).toEqual(identity(legacy))
    expect(rows).toHaveLength(30)
    if (locale === 'zh-CN') expect(rows).toEqual(legacy)
    else expect(rows.map(row => row.prompt + row.altText).join('\n')).not.toMatch(/\p{Script=Han}/u)
    values.add(rows[0].prompt)
  }
  expect(values.size).toBe(6)
})

it('formats duplicate-beat feedback in six languages without changing findings or authored text', async () => {
  const text = 'Author 原文 {keep} 😀 opens the weathered door and inspects the damaged mechanism carefully.'
  const input = { beats: [
    { nodeKey: 'scene.001', beatKey: 'beat.act-1.001', kind: 'dialogue', speakerKey: 'character.one', text },
    { nodeKey: 'scene.001', beatKey: 'beat.act-1.002', kind: 'dialogue', speakerKey: 'character.one', text },
    { nodeKey: 'scene.002', beatKey: 'beat.act-1.003', kind: 'dialogue', speakerKey: 'character.two', text: text.slice(0, 70) },
  ] }
  const original = JSON.stringify(input), legacy = textAdventureDuplicateBeatIssuesV1(input)
  expect(legacy.length).toBeGreaterThan(1)
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const issues = textAdventureDuplicateBeatIssuesV1(input, locale)
    expect(issues.map(issue => [issue.artifactKey, issue.severity, issue.detail.match(/\[owningKey=[^\]]+\]/)?.[0]]))
      .toEqual(legacy.map(issue => [issue.artifactKey, issue.severity, issue.detail.match(/\[owningKey=[^\]]+\]/)?.[0]]))
    if (locale === 'zh-CN') expect(issues).toEqual(legacy)
    else expect(JSON.stringify(issues)).not.toMatch(/\p{Script=Han}/u)
  }
  expect(JSON.stringify(input)).toBe(original)
})
