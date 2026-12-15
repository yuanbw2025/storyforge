import {expect, it} from 'vitest'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../src/i18n/project-copy'
import {agnesImage21FlashAdapterV1, productMediaProviderPromptV1, type ProductMediaRequestV1} from '../../src/lib/product-production/media-adapters'

it('uses the captured request language for the fixed provider wrapper while author content and old request bytes stay exact', async () => {
  const prompt = 'Scène 原文 {keep} 😀', negativePrompt = 'Sans texte 原文 {negative}'
  const source = Object.freeze({prompt, negativePrompt}), before = JSON.stringify(source)
  expect(productMediaProviderPromptV1(source)).toBe(`${prompt}\nAvoid: ${negativePrompt}`)
  for (const instructionLocale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(instructionLocale)
    const value = productMediaProviderPromptV1({...source, instructionLocale})
    expect(value).toBe(prompt + '\n' + projectCopyTranslator(instructionLocale).text('/source_ae35c3febbf3dc223095cb0e', {p0: negativePrompt}))
    expect(productMediaProviderPromptV1({...source, negativePrompt: '  ', instructionLocale})).toBe(prompt)
    expect(productMediaProviderPromptV1({...source, negativePrompt: '', instructionLocale})).toBe(prompt)
    if (instructionLocale !== 'zh-CN') expect(value.replace(prompt, '').replace(negativePrompt, '')).not.toMatch(/\p{Script=Han}/u)
  }
  expect(JSON.stringify(source)).toBe(before)
  expect(productMediaProviderPromptV1(JSON.parse(before))).toBe(`${prompt}\nAvoid: ${negativePrompt}`)
})

it('rejects unsupported captured languages before estimating or sending a provider request', async () => {
  const request: ProductMediaRequestV1 = {schema: 'storyforge.product-media-request', version: 1, requestId: 'request.1',
    adapterId: 'agnes.image-2.1-flash.v1', mediaClass: 'image', mediaKind: 'background', requirementKey: 'image.test', artifactKey: 'image.one',
    prompt: 'Author 原文', negativePrompt: '', count: 1, width: 1024, height: 1024, durationMs: null, inputHash: 'a'.repeat(64),
    qualityProfile: 'internal', environment: 'test', allowedDataClasses: ['product-public-presentation'], rightsPolicyVersion: 'image-test-v1',
    instructionLocale: 'ja' as ProductMediaRequestV1['instructionLocale']}
  await expect(agnesImage21FlashAdapterV1.estimate(request)).rejects.toThrow('媒体请求不符合 adapter capability')
})
