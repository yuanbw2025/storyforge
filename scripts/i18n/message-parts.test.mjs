import assert from 'node:assert/strict'
import test from 'node:test'
import { formatMessage, formatMessageParts } from '../../src/i18n/message-contract.mjs'

for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es']) {
  test(`${locale}: parts retain exact original boundaries, repeated values and literal braces`, () => {
    const value = '{{literal}}: {name} / {name} / {count}', params = { name: '原文 <script> {count} }}', count: 1234.5 }
    const parts = formatMessageParts(locale, 'test', value, params)
    assert.equal(parts.map(part => part.text).join(''), formatMessage(locale, 'test', value, params))
    assert.equal(parts.filter(part => part.kind === 'parameter' && part.name === 'name').length, 2)
    assert.deepEqual(parts.filter(part => part.kind === 'parameter').map(part => part.text), [params.name, params.name, new Intl.NumberFormat(locale).format(params.count)])
    assert.equal(parts[0].text, '{literal}: ')
  })
  test(`${locale}: parts share plural selection, zero handling and the original failure contract`, () => {
    const value = { $plural: { one: '{count} item for {name}', other: '{count} items for {name}' } }
    for (const count of [0, 1, 2, 1000]) {
      const params = { name: 'Exact {count}', count }
      assert.equal(formatMessageParts(locale, 'plural', value, params).map(part => part.text).join(''), formatMessage(locale, 'plural', value, params))
    }
    const invalid = [['{missing}', {}], ['{name}', { name: 'X', extra: 'Y' }], ['{bad-key}', {}], ['broken}', {}],
      [value, { count: NaN, name: 'X' }], [value, { count: 1 }], ['{name}', { name: {} }]]
    for (const [message, params] of invalid) {
      let expected
      try { Reflect.apply(formatMessage, undefined, [locale, 'invalid', message, params]) } catch (error) { expected = error }
      assert.ok(expected instanceof Error)
      assert.throws(() => Reflect.apply(formatMessageParts, undefined, [locale, 'invalid', message, params]),
        { name: expected.name, message: expected.message })
    }
  })
}
