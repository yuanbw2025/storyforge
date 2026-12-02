import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import original from '../fixtures/i18n/chat-production-prompts-20261202.json'
import { productProductionText, type ProductProductionKey } from '../../src/i18n/product-production'
import type { LangCode } from '../../src/i18n/catalog'
import { chatSituationProductionPromptV1 } from '../../src/lib/character-interaction/narrative-production'
import { chatOpeningReviewPromptV1 } from '../../src/lib/character-interaction/situation-production-review'
import { CHAT_OPENING_AGENCY_CREATION_RULE_V2, CHAT_OPENING_AGENCY_REVIEW_RULE_V2,
  chatOpeningAgencyCreationRuleV2, chatOpeningAgencyReviewRuleV2 } from '../../src/lib/character-interaction/opening-agency'
import { CHAT_OPENING_DEVELOPMENT_REVIEW_RULE_V3, chatOpeningDevelopmentReviewRuleV3 } from '../../src/lib/character-interaction/opening-development'
import { CHAT_OPENING_REPAIR_PROMPT_V1, chatOpeningRepairPromptV1 } from '../../src/lib/character-interaction/opening-repair'
import { CHAT_OPENING_REPAIR_PROMPT_V2, chatOpeningRepairPromptV2 } from '../../src/lib/character-interaction/opening-repair-patch'
import { CHAT_VISUAL_DESIGN_PROMPT_V1, chatVisualDesignPromptV1 } from '../../src/lib/character-interaction/visual-design'
import * as continuation from '../../src/lib/character-interaction/opening-continuation'

const digest = (text: string) => createHash('sha256').update(text).digest('hex')
const formats: Record<string, (locale?: LangCode) => string> = {
  agencyCreation: chatOpeningAgencyCreationRuleV2, agencyReview: chatOpeningAgencyReviewRuleV2,
  developmentReview: chatOpeningDevelopmentReviewRuleV3,
  repairV1: chatOpeningRepairPromptV1, repairV2: chatOpeningRepairPromptV2,
  visual: chatVisualDesignPromptV1,
  reviewV1: locale => chatOpeningReviewPromptV1(1, locale),
  reviewV2: locale => chatOpeningReviewPromptV1(2, locale),
}
for (const atomic of [false, true]) for (const grounded of [false, true]) {
  formats[`production:${atomic}:${grounded}`] = locale => chatSituationProductionPromptV1(atomic, grounded, locale)
}

/** Read complete JSON examples, without treating prose braces as schema. */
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
        try { result.push(JSON.parse(text.slice(start, end + 1))); start = end } catch { /* A prose brace group. */ }
        break
      }
    }
  }
  return result
}

function sameProtocol(base: unknown, native: unknown): void {
  if (typeof base === 'string' && /\p{Script=Han}/u.test(base)) {
    expect(typeof native).toBe('string')
    expect(String(native).trim()).not.toBe('')
  } else if (Array.isArray(base)) {
    expect(Array.isArray(native)).toBe(true)
    expect((native as unknown[]).length).toBe(base.length)
    base.forEach((value, i) => sameProtocol(value, (native as unknown[])[i]))
  } else if (base && typeof base === 'object') {
    expect(native && typeof native === 'object').toBe(true)
    expect(Object.keys(native as object)).toEqual(Object.keys(base))
    for (const [key, value] of Object.entries(base)) sameProtocol(value, (native as Record<string, unknown>)[key])
  } else expect(native).toEqual(base)
}

it('preserves complete legacy instructions and protocol examples while rendering the five native columns', () => {
  for (const [key, format] of Object.entries(formats)) {
    const zh = format()
    expect(digest(zh), key).toBe(original.hashes[key as keyof typeof original.hashes])
    const schema = examples(zh)
    // These are resource checks, not repeated product or model executions.
    for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
      const native = format(locale)
      expect(native, key + ':' + locale).not.toMatch(/\p{Script=Han}/u)
      const translated = examples(native)
      expect(translated.length, key + ':' + locale).toBe(schema.length)
      schema.forEach((value, i) => sameProtocol(value, translated[i]))
    }
  }
  const constants = { agencyCreation: CHAT_OPENING_AGENCY_CREATION_RULE_V2, agencyReview: CHAT_OPENING_AGENCY_REVIEW_RULE_V2,
    developmentReview: CHAT_OPENING_DEVELOPMENT_REVIEW_RULE_V3, repairV1: CHAT_OPENING_REPAIR_PROMPT_V1,
    repairV2: CHAT_OPENING_REPAIR_PROMPT_V2, visual: CHAT_VISUAL_DESIGN_PROMPT_V1 }
  for (const [key, value] of Object.entries(constants)) expect(value).toBe(formats[key]())
  for (const [name, build] of Object.entries(continuation)) {
    if (name.includes('Prompt') && typeof build === 'function') expect(digest(build()), name).toBe(original.hashes[name as keyof typeof original.hashes])
  }
  for (const [key, hash] of Object.entries(original.messages)) {
    expect(digest(productProductionText('zh-CN', key as ProductProductionKey)), key).toBe(hash)
  }
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    const v1 = examples(chatOpeningReviewPromptV1(1, locale)).pop() as { options: Record<string, unknown>[] }
    const v2 = examples(chatOpeningReviewPromptV1(2, locale)).pop() as { options: Record<string, unknown>[] }
    expect(Object.keys(v1.options[0])).toEqual(['optionKey', 'checks'])
    expect(Object.keys(v2.options[0])).toEqual(['optionKey', 'agency', 'checks'])
    expect(chatSituationProductionPromptV1(true, false, locale)).toContain('\n')
    expect(chatOpeningRepairPromptV1(locale).startsWith('\n')).toBe(true)
    expect(chatOpeningRepairPromptV2(locale).startsWith('\n')).toBe(true)
  }
})
