import { expect, it } from 'vitest'
import { prepareLocale } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'

it('names a new MCP snapshot in the chosen language without interpreting its field label or rewriting earlier names', async () => {
  const label = '山海 {p0} $& <chapter>'
  const names: string[] = []
  const backups = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareLocale(locale)
    const copy = getProjectCopy(locale)
    names.push(copy.text('/source_5b5820414a4caf82b4ae1ca5', { p0: label }))
    backups.add(copy.text('/source_d5352fe87414a593a6d90ffa'))
  }
  expect(names).toEqual([
    `修改「${label}」前`, `Before editing “${label}”`, `Avant de modifier « ${label} »`,
    `Vor der Bearbeitung von „${label}“`, `Prima di modificare «${label}»`, `Antes de editar «${label}»`,
  ])
  expect(backups.size).toBe(6)
  expect(backups.has('改编作者审查确认前')).toBe(true)
})
