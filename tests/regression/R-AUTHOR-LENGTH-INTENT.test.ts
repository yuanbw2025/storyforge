import { describe, expect, it } from 'vitest'
import { authorLengthFromInstructionV1, authorLengthInstructionNoticeKeyV1, createAuthorLengthIntentV1, parseAuthorLengthIntentV1,
  describeTaskLengthPlanV1, parseTaskLengthPlanV1, resolveTaskLengthPlanV1 } from '../../src/lib/ai/author-length-intent'

describe('author length intent and automatic task arrangement', () => {
  it('calculates exact 20 percent bounds within safe integers and rejects an unsafe derived ceiling', () => {
    const create = (targetWords: number) => createAuthorLengthIntentV1({ quantifier: 'approximate', targetWords,
      basis: 'final-text', source: 'control' })
    expect(create(7_505_999_378_950_824).acceptance).toEqual({ minWords: 6_004_799_503_160_659, maxWords: 9_007_199_254_740_989 })
    expect(create(100).acceptance).toEqual({ minWords: 80, maxWords: 120 })
    expect(create(200_000).acceptance).toEqual({ minWords: 160_000, maxWords: 240_000 })
    expect(() => create(Number.MAX_SAFE_INTEGER)).toThrow('安全整数')
  })

  it('describes independently arranged components without turning references into required bounds', () => {
    const plan = resolveTaskLengthPlanV1({ taskKind: 'setting-set', operation: 'create', referenceWords: null,
      components: [{ componentKey: '主要分项', taskKind: 'setting-field', referenceWords: 4000 },
        { componentKey: '短分项', taskKind: 'short-field', referenceWords: null }] })
    expect(describeTaskLengthPlanV1(plan)).toContain('主要分项：约4000字作为参考')
    expect(describeTaskLengthPlanV1(plan)).toContain('短分项：按该分项的实际内容安排')
    expect(plan).not.toHaveProperty('intent')
    expect(parseTaskLengthPlanV1(plan)).toEqual(plan)
  })

  it('keeps a 4000 reference automatic with no hidden acceptance range', () => {
    const plan = resolveTaskLengthPlanV1({ taskKind: 'setting-field', operation: 'create' })
    expect(plan).toMatchObject({ mode: 'automatic', referenceWords: 4000, basis: 'final-text' })
    expect(plan).not.toHaveProperty('intent')
    expect(parseTaskLengthPlanV1(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
  })
  it('gives explicit controls precedence, then latest declared instruction, then explicit parameter', () => {
    const plan = resolveTaskLengthPlanV1({ taskKind: 'chapter', operation: 'create', instruction: '只写600字。改为900～1100字。', explicitParameter: 2000 })
    expect(plan).toMatchObject({ mode: 'explicit', intent: { source: 'instruction', acceptance: { minWords: 900, maxWords: 1100 } } })
    const controlled = resolveTaskLengthPlanV1({ taskKind: 'chapter', operation: 'create', instruction: '只写600字',
      control: { mode: 'exact', targetWords: 1000, minWords: null, maxWords: null } })
    expect(controlled).toMatchObject({ intent: { source: 'control', acceptance: { minWords: 1000, maxWords: 1000 } } })
  })
  it('does not turn quoted, historical or narrative numbers into active requirements', () => {
    for (const instruction of ['他说：“至少3000字”。', '上章写了600字，本章顺其自然', '主角写600字的信，放在门口', '> 最多600字\n按场景收尾', '```\n至少5000字\n```']) {
      expect(authorLengthFromInstructionV1(instruction, 'final-text')).toBeNull()
    }
  })
  it.each([
    ['Please write exactly 1,250 characters.', 'exact', 1250, 1250, 'final-text'],
    ['Veuillez écrire environ 1\u202f200 caractères.', 'approximate', 960, 1440, 'final-text'],
    ['Ergänze mindestens 1.400 Zeichen.', 'at-least', 1400, null, 'additional-text'],
    ['Scrivi da rivedere. In totale al massimo 1.150 caratteri.', 'at-most', null, 1150, 'final-text'],
    ['Por favor escribe 1.200 a 1.400 caracteres.', 'range', 1200, 1400, 'final-text'],
    ['只写600字。Write exactly 900 characters.', 'exact', 900, 900, 'final-text'],
    ['Write exactly 900 characters. 改为1100～1300字。', 'range', 1100, 1300, 'final-text'],
  ] as const)('recognizes the explicit character-count instruction %s', (instruction, quantifier, minWords, maxWords, basis) => {
    expect(authorLengthFromInstructionV1(instruction, 'final-text')).toMatchObject({
      quantifier, basis, source: 'instruction', acceptance: { minWords, maxWords },
    })
  })

  it('preserves uncountable requirements and ignores counts inside localized quotations', () => {
    for (const text of ['Write 1,250 words', 'Écris 600 mots', 'Schreibe 600 Wörter', 'Scrivi 600 parole', 'Escribe 600 palabras',
      'Write exactly 12,50 characters', 'Escribe exactamente 1,5 caracteres']) {
      expect(authorLengthFromInstructionV1(text, 'final-text')).toBeNull()
      expect(authorLengthInstructionNoticeKeyV1(text, 'final-text')).toBe('instructionNotice')
    }
    for (const text of ['Il dit : « Écris exactement 500 caractères. »', '„Schreibe 500 Zeichen.“', 'He read a letter of 300 characters.',
      'Write a letter with exactly 300 characters.', '> Écris 500 caractères\nPoursuis la scène']) {
      expect(authorLengthFromInstructionV1(text, 'final-text')).toBeNull()
    }
    expect(authorLengthInstructionNoticeKeyV1('Write 400 to 300 characters.', 'final-text')).toBe('errorBounds')
  })
  it('accepts large author limits without the old 200000 gate, and rejects inconsistent frozen bounds', () => {
    const intent = createAuthorLengthIntentV1({ quantifier: 'at-least', minWords: 500000, basis: 'final-text', source: 'control' })
    expect(parseAuthorLengthIntentV1(intent)).toEqual(intent)
    expect(() => parseAuthorLengthIntentV1({ ...intent, acceptance: { minWords: 1, maxWords: null } })).toThrow('界限')
    const auto = resolveTaskLengthPlanV1({ taskKind: 'chapter', operation: 'create' })
    expect(() => parseTaskLengthPlanV1({ ...auto, maxWords: 4000 })).toThrow('字段')
  })
  it('keeps operations and preserves polish, expand and whole-work arrangements', () => {
    expect(resolveTaskLengthPlanV1({ taskKind: 'setting-field', operation: 'polish', originalWords: 5000 })).toMatchObject({ referenceWords: 5000 })
    expect(resolveTaskLengthPlanV1({ taskKind: 'setting-field', operation: 'expand' })).toMatchObject({ basis: 'additional-text', referenceWords: 4000 })
    expect(resolveTaskLengthPlanV1({ taskKind: 'work', operation: 'create' })).toMatchObject({ referenceWords: null })
    expect(resolveTaskLengthPlanV1({ taskKind: 'setting-field', operation: 'expand', instruction: '全文目标恰好8000字' })).toMatchObject({ operation: 'expand', basis: 'final-text' })
  })
})
