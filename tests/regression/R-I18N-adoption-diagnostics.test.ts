import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { ProjectCopyFragment } from '../../src/i18n/project-copy-value'
import { adopt, adoptionSkipReason, fieldUpdateFailure } from '../../src/lib/registry/adopt'
import type { AdoptInput } from '../../src/lib/registry/types'

it('localizes a rejected registry target without changing the original skip reason, payload or authorization', async () => {
  const data = { note: 'Author-owned payload' }
  const target = 'test-unknown-field-target'
  const result = await adopt({ projectId: 7, target: target as AdoptInput['target'], data, mode: 'replace' })
  expect(result.written).toEqual([])
  expect(result.skipped).toHaveLength(1)
  const item = result.skipped[0]
  expect(item.data).toBe(data)
  expect(item.reason).toContain(target)
  expect(Object.keys(item)).toEqual(['reason', 'data'])
  const before = JSON.stringify(result)
  const reason = adoptionSkipReason(item)
  expect(reason).toBeInstanceOf(ProjectCopyFragment)
  if (!(reason instanceof ProjectCopyFragment)) throw Error('Missing projection')
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    const expected = projectCopyTranslator(locale).text('/source_afe45a4f309fe2110db9332c', { p0: target })
    expect(reason.formatNative(locale)).toBe(expected)
    expect(fieldUpdateFailure(item)?.formatNative(locale)).toBe(expected)
  }
  expect(JSON.stringify(result)).toBe(before)
  expect(adoptionSkipReason(structuredClone(item))).toBe(item.reason)
  item.reason = 'Author-authored replacement'
  expect(adoptionSkipReason(item)).toBe(item.reason)
  expect(fieldUpdateFailure(item)).toBeUndefined()
})
