import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import type { ProjectCopyKey } from '../../src/i18n/project-copy-core.mjs'
import {
  assertTextOpenWorldNewSourceV1, TEXT_OPEN_WORLD_WORLD_SOURCE_REQUIRED_V1, TextOpenWorldSourceAdmissionErrorV1,
} from '../../src/lib/open-world/source-admission'

it('renders each registered operation in all languages without changing the legacy exception or admission', async () => {
  const proof = JSON.parse(readFileSync('scripts/i18n/project-reader-origins.json', 'utf8')) as {
    origins: { reader: string; key: ProjectCopyKey }[]
  }
  const keys = new Set(proof.origins.filter(row => row.reader === 'src/i18n/open-world-source-admission.ts').map(row => row.key))
  expect(keys.size).toBe(50)
  await prepareProjectCopyLocale('zh-CN')
  const prefix = '[text-open-world-source-admission] '
  const original = projectCopyTranslator('zh-CN')
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    const explanation = copy.text('/source_a39770e420a478f376c76c3d')
    for (const key of keys) {
      const operation = original.text(key)
      const error = new TextOpenWorldSourceAdmissionErrorV1(operation)
      expect(error.message).toBe(prefix + TEXT_OPEN_WORLD_WORLD_SOURCE_REQUIRED_V1 + '（' + operation + '）')
      expect(error.operation).toBe(operation)
      expect(error.formatNative(locale)).toBe(prefix + explanation + '（' + copy.text(key) + '）')
    }
    const custom = '自定义工作名 / {p0}'
    expect(new TextOpenWorldSourceAdmissionErrorV1(custom).formatNative(locale)).toBe(prefix + explanation + '（' + custom + '）')
  }
  expect(() => assertTextOpenWorldNewSourceV1('novel', 'readonly')).toThrow(TextOpenWorldSourceAdmissionErrorV1)
  expect(() => assertTextOpenWorldNewSourceV1('world-release', 'authorized')).not.toThrow()
})
