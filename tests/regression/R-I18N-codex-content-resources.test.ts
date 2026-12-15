import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { CODEX_CONTENT_METHODS, codexContentTemplateVariablesV1 } from '../../src/lib/creation/world-entry-content-skill'
import type { PromptTemplate } from '../../src/lib/types'
import gold from '../fixtures/i18n/codex-content-resources-v1.json'
import catalog from '../../src/i18n/prompts/catalog.json'

it('binds both full extraction/enrichment resources to their independently captured compiled sources and all category methods', async () => {
  expect(gold.templates).toHaveLength(2)
  expect(CODEX_CONTENT_METHODS).toEqual(gold.methods)
  for (const captured of gold.templates) {
    const seed = SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === captured.seed.assetId)!
    expect(seed).toEqual(captured.seed)
    expect(await builtinPromptContentHash(seed)).toBe(captured.sourceHash)
    expect(catalog.entries[seed.assetId as keyof typeof catalog.entries].sourceHash).toBe(captured.sourceHash)
  }
})
it.each(SUPPORTED_LOCALES)('%s prepares the whole resources cold and renders every category branch with author material intact', async locale => {
  await prepareBuiltinPromptLocale(locale)
  const originals = ['原作者资料 {{keep_literal}} $&\r\nSOURCE', '原作者要求 {{do_not_expand}}', '原作者世界']
  for (const captured of gold.templates) {
    const seed = SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === captured.seed.assetId)!
    const source: PromptTemplate = { ...structuredClone(seed), createdAt: 1, updatedAt: 1 }
    const before = JSON.stringify(source), native = resolveBuiltinPrompt(source, locale)
    if (locale !== 'zh-CN') expect(JSON.stringify(native)).not.toMatch(/\p{Script=Han}/u)
    for (const key of [...Object.keys(CODEX_CONTENT_METHODS), 'custom']) {
      const rendered = renderPrompt(native, {
        ...codexContentTemplateVariablesV1(key), categoryName: 'CATEGORY', fieldSchema: 'SCHEMA', existingEntries: 'EXISTING',
        baselineContext: originals[0], worldContext: originals[2], authorRequest: originals[1], supplementTags: 'FLAG', sourceText: originals[0],
      }).messages
      expect(rendered.map(message => message.content).join('\n')).not.toContain('{{#if')
      const system = rendered.filter(message => message.role === 'system').map(message => message.content).join('\n')
      const body = rendered.filter(message => message.role === 'user').map(message => message.content).join('\n')
      if (locale !== 'zh-CN') {
        expect(system).not.toMatch(/\p{Script=Han}/u)
        let remaining = body
        for (const original of originals) remaining = remaining.split(original).join('')
        expect(remaining).not.toMatch(/\p{Script=Han}/u)
      }
      expect(body).toContain(originals[0])
      expect(rendered.map(message => message.content).join('\n')).toContain(seed.moduleKey === 'codex.extract' ? 'verbatim-extraction' : 'ai-created-suggestion')
    }
    const edited = { ...source, systemPrompt: source.systemPrompt + '\n作者原始指令', scope: 'user' as const }
    expect(resolveBuiltinPrompt(edited, locale)).toBe(edited)
    expect(JSON.stringify(source)).toBe(before)
  }
})
