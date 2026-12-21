import { expect, it } from 'vitest'
import { getLang } from '../../src/i18n'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { NOTE_COLOR_COPY, NOTE_COLORS, type NoteColor } from '../../src/lib/types/note'
import { readMcpProductPermissions, reviewMcpProductPermission } from '../../src/lib/storyforge-mcp/product-permissions'

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const
const original = '蓝色 {p0} $& 山海 / Enable'

it('keeps the workspace ID and permission revision unchanged while reviewing each opt-in', async () => {
  const owner = {
    project: { workspaceUid: original, activeWorldId: 1, activeWorkId: 2, productPlatformOptIns: { ttrpgAiGmExperimental: true } },
    work: { kind: 'ttrpg' },
  } as Parameters<typeof readMcpProductPermissions>[0]
  const before = readMcpProductPermissions(owner)
  const request = { requestKey: 'settings-review', expectedRevision: before.expectedRevision }
  await prepareProjectCopyLocale(getLang())
  const production = reviewMcpProductPermission(owner, { ...request, change: { setting: 'production', enabled: true } })
  const experimental = reviewMcpProductPermission(owner, { ...request, change: { setting: 'experimental-gm', enabled: false } })
  const values = new Set<string>()
  for (const locale of locales) {
    await prepareProjectCopyLocale(locale)
    const copy = getProjectCopy(locale)
    const message = production.value.formatNative(locale)
    expect(message).toContain(copy.text('/source_f4f0ead1116b5b6262acd344') + ' · ' + original + '\n')
    expect(experimental.value.formatNative(locale)).toContain(copy.text('/source_4e6fd0e28c55860b8905d8ed') + ' · ' + original + '\n')
    expect(production.label.formatNative(locale)).not.toBe(experimental.label.formatNative(locale))
    if (locale === 'en') expect(message).toContain('requires separate approval')
    if (locale === 'zh-CN') expect(message).toContain('需要另行批准')
    values.add(message)
    expect(readMcpProductPermissions(owner)).toEqual(before)
  }
  expect(values.size).toBe(6)
  expect(() => reviewMcpProductPermission(owner, { ...request, expectedRevision: 'stale',
    change: { setting: 'production', enabled: true } })).toThrow()
  expect(() => reviewMcpProductPermission(owner, { ...request, change: { setting: 'experimental-gm', enabled: true } })).toThrow()
})

it('keeps note color IDs, titles and existing snapshot labels intact across locale changes', async () => {
  const snapshots: string[] = []
  const colors = Object.keys(NOTE_COLORS) as NoteColor[]
  expect(colors).toEqual(['yellow', 'blue', 'green', 'pink', 'purple', 'orange'])
  for (const locale of locales) {
    await prepareProjectCopyLocale(locale)
    const copy = getProjectCopy(locale)
    const labels = colors.map(color => NOTE_COLOR_COPY[color].formatNative(locale))
    expect(new Set(labels).size).toBe(6)
    if (locale === 'zh-CN') expect(labels).toEqual(colors.map(color => NOTE_COLORS[color].label))
    if (locale === 'en') expect(labels.map(label => label.toLowerCase())).toEqual(colors)
    const params = { p0: original }
    snapshots.push(copy.text('/source_68ca4a650ff9125d09a69cca', params))
    const workspace = copy.text('/source_442a9453d7cf11883672b4eb', params)
    const work = copy.text('/source_0c7e98be6ca7643eb10b7abf', params)
    expect(workspace).toContain(original)
    expect(work).toContain(original)
    expect(workspace).not.toBe(work)
    if (locale === 'en') {
      expect(workspace).toContain('Export base map packages separately')
      expect(work).toContain('workspace and world will remain')
    }
  }
  expect(new Set(snapshots).size).toBe(6)
  expect(snapshots[0]).toBe(`「${original}」正文替换前`)
  for (const snapshot of snapshots) expect(snapshot).toContain(original)
})
