import { describe, expect, it } from 'vitest'
import { createAcquisitionTextScanner, ACQUISITION_TEXT_LANGUAGES } from '../../src/lib/consistency/acquisition-text'
import { checkHeldItemAcquisition, type HeldItemProjection } from '../../src/lib/consistency/held-items'
import { inspectConsistencyFindingMessagesV1 } from '../../src/lib/consistency/finding-messages'
import { consistencyFindingMessageParts } from '../../src/i18n/consistency-findings'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { acquisitionCases } from '../fixtures/i18n/acquisition-text-cases'
import { evaluateCompareDraftConsistency } from '../../src/lib/editor/compare-polish-operation'

const held = (itemName: string, heldByName = 'Alice', sourceId = 7): HeldItemProjection => ({ itemName, heldByName, quantity: 1, characterId: sourceId, evidence: [{ id: sourceId } as HeldItemProjection['evidence'][number]] })
const examples = Object.entries(acquisitionCases).flatMap(([language, row]) => row.positive.map(text => ({ language: language as keyof typeof acquisitionCases, item: row.item, text })))
const negatives = Object.entries(acquisitionCases).flatMap(([language, row]) => row.negative.map(text => ({ language, item: row.item, text })))

describe('I18N · bounded acquisition hints in original text', () => {
  it('covers every supported Latin-language catalog without introducing another language preference', () => {
    expect([...ACQUISITION_TEXT_LANGUAGES].sort()).toEqual(SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN').sort())
  })
  it.each(examples)('$language preserves exact quotation and owner/evidence for: $text', ({ language, item, text }) => {
    const value = held(item), before = structuredClone(value)
    const findings = checkHeldItemAcquisition(text, [value], [], ['Alice', 'Bob'])
    expect(findings).toHaveLength(1)
    expect(findings[0]).toMatchObject({ severity: 'risk', quote: text, evidence: [{ sourceType: 'canon', sourceId: 7 }] })
    expect(value).toEqual(before)
    const identity = inspectConsistencyFindingMessagesV1(findings[0])
    expect(identity.state).toBe('system')
    if (identity.state !== 'system') throw new Error('Missing display identity')
    const parts = consistencyFindingMessageParts(language, identity.messages.reason)
    expect(parts.map(part => part.text).join('')).toContain(item)
    expect(parts.filter(part => !part.original).map(part => part.text).join('')).not.toMatch(/\p{Script=Han}/u)
  })
  it.each(negatives)('$language does not turn negation, plans, questions or another sentence into acquisition: $text', ({ item, text }) => {
    expect(checkHeldItemAcquisition(text, [held(item)], [], ['Alice', 'Bob'])).toEqual([])
  })
  it.each(examples)('$language punctuation fallback still resolves the actual original span: $text', ({ item, text }) => {
    const found = createAcquisitionTextScanner(text, ['Alice', 'Bob'], { useSegmenter: false }).mentions(item)
    expect(found.some(mention => mention.quote === text && mention.subject === 'Alice')).toBe(true)
  })
  it.each(Object.entries(acquisitionCases))('%s keeps per-character isolation and compare-polish delegation', (_language, row) => {
    const text = row.positive[0]
    expect(checkHeldItemAcquisition(text.replace('Alice', 'Bob'), [held(row.item)], [], ['Alice', 'Bob'])).toEqual([])
    expect(checkHeldItemAcquisition(text, [held(row.item, 'Bob', 8), held(row.item)], [], ['Alice', 'Bob'])).toMatchObject([{ evidence: [{ sourceId: 7 }] }])
    expect(checkHeldItemAcquisition(text, [], [row.item], ['Alice'])).toEqual([])
    expect(evaluateCompareDraftConsistency(`<p>${text}</p>`, [held(row.item)])).toMatchObject([{ quote: text }])
  })
  it.each([
    ['Alice found the KEY. Next, Bob waited.', 'Key', 'Alice found the KEY.'],
    ['Alice received the Cle\u0301. Bob waited.', 'Clé', 'Alice received the Cle\u0301.'],
    ['Alice received the Bronze  Key. Bob waited.', 'Bronze Key', 'Alice received the Bronze  Key.'],
    ['Dr. Alice received the Key. Bob waited.', 'Key', 'Alice received the Key.'],
    ['😀 Alice received the Key costing 2.50. Bob waited.', 'Key', '😀 Alice received the Key costing 2.50.'],
    ['Alice received the Key.No.4. Bob waited.', 'Key.No.4', 'Alice received the Key.No.4.'],
    ['Alice received [Key]+. Bob waited.', '[Key]+', 'Alice received [Key]+.'],
    ['Alice received Q. Bob waited.', 'Q', 'Alice received Q.'],
  ])('keeps Unicode, literal names and exact original offsets in %s', (text, item, expected) => {
    const findings = checkHeldItemAcquisition(text, [held(item)], [], ['Alice', 'Bob'])
    expect(findings).toHaveLength(1)
    expect(findings[0].quote).toBe(expected)
    expect(text).toContain(findings[0].quote)
  })
  it.each([
    ['Alice received a Keyboard.', 'Key'], ['Alice found a Spring.', 'Ring'],
    ['Alice examined the Found Key.', 'Found Key'], ['Found examined the Key.', 'Key'],
    ['Bob told Alice he found the Key.', 'Key'], ['Alice waited. Bob found the Key.', 'Key'],
    ['Alice picked up the parcel.', 'Up'], ['Alice received the Letter but could obtain the Key.', 'Key'],
    ['Alice received the Letter and did not get the Key.', 'Key'],
  ])('does not confuse word fragments, canonical names or ambiguous actors: %s', (text, item) => {
    expect(checkHeldItemAcquisition(text, [held(item)], [], ['Alice', 'Bob', 'Found'])).toEqual([])
  })
  it.each([
    ['Alice not only received the Key.', 'Key'], ['Alice n’a reçu que la Clé.', 'Clé'],
    ['Alice erhielt nicht nur den Schlüssel.', 'Schlüssel'], ['Alice non solo ricevette la Chiave.', 'Chiave'],
    ['Alice no solo recibió la Llave.', 'Llave'],
  ])('restrictive or not-only wording still expresses acquisition: %s', (text, item) => {
    expect(checkHeldItemAcquisition(text, [held(item)], [], ['Alice', 'Bob'])).toHaveLength(1)
  })
  it('canonical actor names cannot hide a future or negated claim', () => {
    expect(checkHeldItemAcquisition('Alice will get the Key.', [held('Key', 'will')], [], ['Alice', 'will'])).toEqual([])
    expect(checkHeldItemAcquisition('Alice non ricevette la Chiave.', [held('Chiave', 'non')], [], ['Alice', 'non'])).toEqual([])
  })
})
