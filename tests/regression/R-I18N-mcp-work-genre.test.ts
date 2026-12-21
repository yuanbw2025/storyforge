import { expect, it } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { ProjectCopyFragment } from '../../src/i18n/project-copy-value'
import { getWorkGenreOptions } from '../../src/i18n/work-info'
import { getMcpWorkInfo, prepareMcpWorkInfoUpdate } from '../../src/lib/storyforge-mcp/work-info'

it('localizes only registered genre IDs and keeps MCP option values and the Work revision stable', async () => {
  const custom = '我的悬疑 / Mystery {p0}'
  const owner = {
    scope: { projectId: 1, worldId: 1 },
    work: { id: 1, code: 'w', title: 'A', genres: [custom], updatedAt: 12, kind: 'novel', novelProfile: 'long' },
  } as Parameters<typeof getMcpWorkInfo>[0]
  const baseline = JSON.stringify(getMcpWorkInfo(owner))
  const first = getMcpWorkInfo(owner).genreOptions[0]
  const input = { requestKey: 'genre-review', expectedUpdatedAt: 12, patch: { genres: [custom, first.value] } }
  const [{ label, proposed }] = prepareMcpWorkInfoUpdate(owner, input)
  if (!(proposed instanceof ProjectCopyFragment)) throw Error('Missing genre review text')
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    expect(proposed.formatNative(locale)).toBe(custom + ' · ' + getWorkGenreOptions(locale)[0].label)
    expect(String(proposed)).toBe(custom + ' · ' + first.label)
    expect(label.formatNative(locale)).not.toContain('/source_')
    expect(JSON.stringify(getMcpWorkInfo(owner))).toBe(baseline)
  }
  expect(() => prepareMcpWorkInfoUpdate(owner, { ...input, patch: { genres: ['other-custom'] } })).toThrow()
  expect(() => prepareMcpWorkInfoUpdate(owner, { ...input, expectedUpdatedAt: 13 })).toThrow()
})
