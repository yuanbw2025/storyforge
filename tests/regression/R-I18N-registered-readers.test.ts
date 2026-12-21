import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { readAgentToolDescriptionV1 } from '../../src/i18n/agent-tool-descriptions.generated'
import { creativeIssueText } from '../../src/i18n/creative-issues'
import { chatOpeningCheckLabels, chatRoleTraitLabels, chatUpgradeBlockerLabels } from '../../src/i18n/chat-creation-labels'
import { chatConsultationLabels } from '../../src/i18n/chat-consultation'
import { referenceDimensionLabel } from '../../src/i18n/reference-dimensions'
import { atlasStyleLabels } from '../../src/i18n/atlas-copy'
import { projectCapabilityIssueTextV1 } from '../../src/i18n/capability-readiness-copy'
import { ttrpgFactPredicateCopy, ttrpgFactKindCopy, ttrpgFactAudienceCopy, ttrpgFactScalarCopy } from '../../src/i18n/ttrpg-fact-copy'
import fixture from '../fixtures/i18n/registered-readers-20261221.json'

it('resolves every registered diagnostic, tool property and label through the live reader without rewording unknown text', async () => {
  const failures: string[] = []
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    const labels: Record<string, Record<string, string>> = {
      upgrade: chatUpgradeBlockerLabels(locale), trait: chatRoleTraitLabels(locale),
      opening: chatOpeningCheckLabels(locale), consultation: chatConsultationLabels(locale).fields,
      atlas: atlasStyleLabels(locale),
    }
    for (const { key, source, file, line, field, role } of fixture) {
      const expected = copy.text(key as `/source_${string}`)
      if (locale === 'zh-CN') expect(source).toBe(expected)
      let actual: string | undefined
      switch (role) {
        case 'tool':
          actual = readAgentToolDescriptionV1(locale, source)
          expect(() => readAgentToolDescriptionV1(locale, '?' + source)).toThrow()
          break
        case 'issue':
          actual = creativeIssueText(locale, { code: field, message: source })
          expect(creativeIssueText(locale, { code: 'unknown', message: source })).toBe(source)
          expect(creativeIssueText(locale, { code: field, message: '?' + source })).toBe('?' + source)
          break
        case 'reference': actual = referenceDimensionLabel(locale, field as Parameters<typeof referenceDimensionLabel>[1]); break
        case 'readiness':
          actual = projectCapabilityIssueTextV1(locale, source)
          expect(projectCapabilityIssueTextV1(locale, '?' + source)).toBe('?' + source)
          break
        case 'predicate': actual = ttrpgFactPredicateCopy(field as Parameters<typeof ttrpgFactPredicateCopy>[0]).formatNative(locale); break
        case 'kind': actual = ttrpgFactKindCopy(field as Parameters<typeof ttrpgFactKindCopy>[0]).formatNative(locale); break
        case 'audience': actual = ttrpgFactAudienceCopy(field as Parameters<typeof ttrpgFactAudienceCopy>[0]).formatNative(locale); break
        case 'scalar': {
          const value = ttrpgFactScalarCopy(source === '成立')
          actual = typeof value === 'string' ? value : value.formatNative(locale)
          break
        }
        default: actual = labels[role]?.[field]
      }
      if (actual !== expected) failures.push([locale, file, line, field].join('/'))
    }
  }
  expect(failures).toEqual([])
})
