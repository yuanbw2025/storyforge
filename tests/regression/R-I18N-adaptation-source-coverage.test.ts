import { expect, it } from 'vitest'
import { COMIC_DIAGNOSTICS, comicDiagnosticLabelV1, comicDiagnosticTextV1, comicOwnedDiagnosticTextV1 } from '../../src/i18n/comic-diagnostics'
import { SCREENPLAY_DIAGNOSTICS, screenplayDiagnosticLabelV1, screenplayDiagnosticTextV1, screenplayOwnedDiagnosticTextV1 } from '../../src/i18n/screenplay-diagnostics'
import { comicUiTextV1 } from '../../src/i18n/comic-ui-text'

// These keys identify the retained source diagnostics, including the legacy
// labels passed to the field validators. An unknown message must not satisfy
// this check by displaying a generic error in the destination language.
const comicLabel = [
  'msg_cde4fc19a9', 'msg_0f35c5592c', 'msg_5896880fc8', 'msg_3300a0acf9', 'msg_793f62a3ce',
  'msg_238db4bfa9', 'msg_1762d8ab35', 'msg_2baba1ef91', 'msg_a17a490a70', 'msg_731ee92f5e',
  'msg_df288c4bbd', 'msg_f39a4df609', 'msg_119ff875f1', 'msg_f7af05c755',
] as const
const comicIssue = [
  'msg_82bb6b8000', 'msg_f93c21daab', 'msg_0c978854eb', 'msg_2f3faf4c97', 'msg_a7b51040a3',
  'msg_5caaade42e', 'msg_061e796065', 'msg_326103b493', 'msg_42ea5aa3db', 'msg_e8b9b00518',
  'msg_a3a188b7ee', 'msg_c2a4a6c270', 'msg_bd11210526', 'msg_7c67660f0e', 'msg_8dbdd3cd9c',
  'msg_2882b2f90d', 'msg_d96d1693e8', 'msg_6ca663985f', 'msg_babc84dd09', 'msg_962f95f0c4',
  'msg_22a3598378', 'msg_41300a6433', 'msg_7cda166984', 'msg_899e43e90f', 'msg_166246026d',
  'msg_cd04b8f302', 'msg_10b885e51a', 'msg_c86eb78772', 'msg_37b299479c', 'msg_eac1240f9c',
  'msg_a2289c8aea', 'msg_ff8be72b90', 'msg_94348b3c34', 'msg_fdfd51ec22', 'msg_93be123063',
  'msg_a0b3bbc93c', 'msg_59eaf8f7f5',
] as const
const screenplayIssue = [
  'msg_de7a7c70c2', 'msg_a2781d2759', 'msg_ef94a3abcf', 'msg_4c8e01506f', 'msg_e36c2fe24d',
  'msg_c21afe57e8', 'msg_bb2c33a4a5', 'msg_5c68d20033', 'msg_13cb37d8e7', 'msg_483f6e1727',
  'msg_15e56b905e', 'msg_282d8b37e2', 'msg_16f70f7bf6', 'msg_7d971f5b82', 'msg_8d889207af',
  'msg_e7c78db5e1', 'msg_c374db2a3b', 'msg_93a90fc6eb', 'msg_112cb8ab1c', 'msg_e0fad01b89',
  'msg_f5976c131e', 'msg_52afb3ac7a', 'msg_83818e0bb8', 'msg_81f41ad4b0', 'msg_34db0f3948',
  'msg_f1975d4a5a', 'msg_318f0bf9f3', 'msg_aff88fb117', 'msg_59da45022d', 'msg_47655363d9',
  'msg_4c4801697e', 'msg_cf94fface9', 'msg_e50ded9f59', 'msg_3b8541199a', 'msg_4483d1e98f',
  'msg_7b1d32e16e', 'msg_ced424e0d7', 'msg_2c28e37932', 'msg_0cb28fcf38', 'msg_d5c4ea0dd1',
  'msg_88184a5eca', 'msg_cf2ca736ab', 'msg_237ff1881a', 'msg_3b2009724e', 'msg_b2e91912a1',
  'msg_fa58add803', 'msg_269b6eb6a7', 'msg_cacce0ac8b', 'msg_45a8021ea9', 'msg_aaffffd326',
] as const
const screenplayLabel = [
  'msg_0a3b2f816a', 'msg_c0362bdb59', 'msg_a32fdc79ca', 'msg_12bb64579c',
] as const

function parameters(source: string) {
  return Object.fromEntries(Array.from(source.matchAll(/\{(p\d+)\}/g), ([, name]) => [name, 'ID_原文_' + name + '_$&']))
}

it.each(['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const)('%s resolves every retained adaptation diagnostic through its own catalog', locale => {
  for (const key of [...comicIssue, ...comicLabel]) {
    const params = parameters(COMIC_DIAGNOSTICS['zh-CN'][key])
    const original = comicDiagnosticTextV1('zh-CN', key, params)
    const result = new Set<string>(comicLabel).has(key)
      ? comicDiagnosticLabelV1(original)(locale) : comicOwnedDiagnosticTextV1(locale, original)
    expect(result, key).toEqual(comicDiagnosticTextV1(locale, key, params))
  }
  for (const key of [...screenplayIssue, ...screenplayLabel]) {
    const params = parameters(SCREENPLAY_DIAGNOSTICS['zh-CN'][key])
    const original = screenplayDiagnosticTextV1('zh-CN', key, params)
    const result = new Set<string>(screenplayLabel).has(key)
      ? screenplayDiagnosticLabelV1(original)(locale) : screenplayOwnedDiagnosticTextV1(locale, original)
    expect(result, key).toEqual(screenplayDiagnosticTextV1(locale, key, params))
  }
  for (const [field, key] of [
    ['costume', 'msg_be24524d45'], ['condition', 'msg_82b7cf40b5'], ['position', 'msg_1fb4d574da'],
  ] as const) {
    expect(comicDiagnosticLabelV1('subject ' + field)(locale)).toBe(comicUiTextV1(locale, key))
  }
})
