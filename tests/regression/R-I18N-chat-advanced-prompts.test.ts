import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import original from '../fixtures/i18n/chat-advanced-prompts-20261202.json'
import { productProductionText, type ProductProductionKey } from '../../src/i18n/product-production'
import type { LangCode } from '../../src/i18n/catalog'
import { chatOpeningReferencePromptV1 } from '../../src/lib/character-interaction/opening-reference-prompt'
import { chatOpeningReferencePromptV2, chatOpeningReferencePromptV3 } from '../../src/lib/character-interaction/opening-option-repair'
import * as continuation from '../../src/lib/character-interaction/opening-continuation'
import { chatOpeningPerspectiveProductionPromptV1, chatOpeningPerspectiveReviewPromptV1 } from '../../src/lib/character-interaction/opening-perspectives'
import { chatOpeningRelationalReviewPromptV1 } from '../../src/lib/character-interaction/opening-review-relations'
import { chatOpeningProofReviewPromptV1 } from '../../src/lib/character-interaction/opening-review-proof-citations'
import { chatOpeningKeyedReviewPromptV1 } from '../../src/lib/character-interaction/opening-review-keyed'
import { chatOpeningReviewReferencePromptV1 } from '../../src/lib/character-interaction/opening-review-references'

const formats: Record<string, (locale?: LangCode) => string> = { chatOpeningReferencePromptV1, chatOpeningReferencePromptV2,
  chatOpeningReferencePromptV3, ...continuation, chatOpeningPerspectiveProductionPromptV1, chatOpeningPerspectiveReviewPromptV1,
  chatOpeningRelationalReviewPromptV1, chatOpeningProofReviewPromptV1, chatOpeningKeyedReviewPromptV1, chatOpeningReviewReferencePromptV1 }
const digest = (text: string) => createHash('sha256').update(text).digest('hex')
function examples(text: string): unknown[] {
  const result: unknown[] = []
  for (let start = 0; start < text.length; start++) {
    if (text[start] !== '{') continue
    let depth = 0, quoted = false, escaped = false
    for (let end = start; end < text.length; end++) {
      const c = text[end]
      if (quoted) {
        if (escaped) escaped = false
        else if (c === '\\') escaped = true
        else if (c === '"') quoted = false
      } else if (c === '"') quoted = true
      else if (c === '{') depth++
      else if (c === '}' && --depth === 0) {
        try { result.push(JSON.parse(text.slice(start, end + 1))); start = end } catch { /* Prose syntax, not JSON. */ }
        break
      }
    }
  }
  return result
}
function protocol(base: unknown, native: unknown): void {
  if (typeof base === 'string' && /\p{Script=Han}/u.test(base)) {
    expect(typeof native).toBe('string'); expect(String(native).trim()).not.toBe('')
  } else if (Array.isArray(base)) {
    expect(Array.isArray(native)).toBe(true); expect((native as unknown[]).length).toBe(base.length)
    base.forEach((value, i) => protocol(value, (native as unknown[])[i]))
  } else if (base && typeof base === 'object') {
    expect(native && typeof native === 'object').toBe(true)
    expect(Object.keys(native as object)).toEqual(Object.keys(base))
    for (const [key, value] of Object.entries(base)) protocol(value, (native as Record<string, unknown>)[key])
  } else expect(native).toEqual(base)
}

it('keeps eighteen frozen complete policies and native protocol trees, including every historical format replacement', () => {
  expect(Object.keys(formats).sort()).toEqual(Object.keys(original.hashes).sort())
  for (const [name, format] of Object.entries(formats)) {
    const zh = format()
    expect(digest(zh), name).toBe(original.hashes[name as keyof typeof original.hashes])
    const oldExamples = examples(zh)
    // Resource composition only: no product runs or model calls per column.
    for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
      const native = format(locale)
      expect(native, name + ':' + locale).not.toMatch(/\p{Script=Han}/u)
      expect(native).not.toContain('{p0}')
      const current = examples(native)
      expect(current.length, name + ':' + locale).toBe(oldExamples.length)
      oldExamples.forEach((value, i) => protocol(value, current[i]))
    }
  }
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    const text = (id: number) => productProductionText(locale, `chatAdvancedInstruction${id}` as ProductProductionKey)
    const reference = chatOpeningReferencePromptV3(locale)
    expect(reference).not.toContain(text(2)); expect(reference).toContain(text(3))
    expect(reference).not.toContain(text(4)); expect(reference).toContain(text(5))
    const development = continuation.chatOpeningBackgroundReviewPromptV2(locale)
    expect(development).not.toContain(text(14)); expect(development).toContain(text(15))
    expect(development).not.toContain(text(16)); expect(development).toContain(text(17))
    expect(development).not.toContain(text(18)); expect(development).toContain(text(19))
    const keyed = chatOpeningKeyedReviewPromptV1(locale)
    expect(keyed).not.toContain(text(29)); expect(keyed).toContain(text(30))
    expect(keyed).not.toContain(text(31)); expect(keyed).toContain(text(32))
    const relational = chatOpeningRelationalReviewPromptV1(locale)
    expect(relational).not.toContain(text(24)); expect(relational).toContain(text(25))
    expect(relational.endsWith(text(26))).toBe(true)
    expect(chatOpeningProofReviewPromptV1(locale).endsWith(text(28))).toBe(true)
    expect(chatOpeningReviewReferencePromptV1(locale).endsWith(text(36))).toBe(true)
    expect(chatOpeningReferencePromptV2(locale)).toContain(productProductionText(locale, 'chatAdvancedInstruction1', { p0: '' }))
  }
})
