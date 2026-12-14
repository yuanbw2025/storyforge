import { expect, it } from 'vitest'
import { changeLanguage, getLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { editorFailureTextV1 } from '../../src/i18n/editor-ui'
import { shortNovelFailureTextV1 } from '../../src/i18n/short-novel'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { ProjectCopyError } from '../../src/i18n/project-copy-value'
import { assertWorldMapContextCompleteV1 } from '../../src/lib/agent/run/world-map-config-durable'
import { parseShortNovelModelJsonV1 } from '../../src/lib/agent/run/short-novel-durable'
import { parseScreenplayModelJsonV1 } from '../../src/lib/screenplay/model-json'
import { assertPortableDocumentImportOriginV1 } from '../../src/lib/import/document-parse-backup-privacy'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { ProseCopilotStaleError } from '../../src/lib/agent/prose-copilot'
import { InspirationCopilotStaleError } from '../../src/lib/agent/inspiration-copilot'
import { OutlineCopilotStaleError } from '../../src/lib/agent/outline-copilot'
import { StoryArcCopilotStaleError } from '../../src/lib/agent/story-arc-copilot'
import { StoryCoreCopilotStaleError } from '../../src/lib/agent/story-core-copilot'
import { WorldviewFieldCopilotStaleError } from '../../src/lib/agent/worldview-field-copilot'
import { NodeFieldProducerWitnessConflictErrorV1 } from '../../src/lib/node-authoring/field-producer'
import { ReferenceServiceWindowError } from '../../src/lib/reference-analysis/request-capacity'
import { TtrpgOpenBriefMemoryReceiptPendingError } from '../../src/lib/ttrpg/open-brief-adoption'
import { TtrpgOpenEntityReceiptPendingError } from '../../src/lib/ttrpg/open-entity-adoption'
import { TtrpgOpenHumanNarrationReceiptPendingError } from '../../src/lib/ttrpg/open-human-narration-recovery'
import { TtrpgOpenIntentReceiptPendingError } from '../../src/lib/ttrpg/open-intent-adoption'
import { TtrpgOpenSituationRequestError } from '../../src/lib/ttrpg/open-intent-harness'
import { TtrpgOpenKpReceiptPendingError } from '../../src/lib/ttrpg/open-kp-adoption'
import { TtrpgOpenOracleReceiptPendingError } from '../../src/lib/ttrpg/open-oracle-adoption'
import { TtrpgOpenPressurePaymentErrorV1 } from '../../src/lib/ttrpg/open-pressure-effect'
import { TtrpgOpenInputBudgetErrorV1 } from '../../src/lib/ttrpg/open-runtime-wire-budget'
import { TtrpgOpenSituationReceiptPendingError } from '../../src/lib/ttrpg/open-session-situation-adoption'
import { TtrpgOpenVoiceResultErrorV1 } from '../../src/lib/ttrpg/open-voice-result'

function caught(fn: () => unknown): Error {
  try { fn() } catch (error) {
    if (error instanceof Error) return error
    throw error
  }
  throw new Error('Expected this operation to fail')
}

it('changes held warnings and nested reasons without replaying operations or changing recorded messages', async () => {
  const original = getLang()
  const cause = new NodeFieldProducerWitnessConflictErrorV1()
  const tracker = new AgentTeamBudgetTracker('balanced')
  tracker.claimCanonRetry([{ message: 'initial' }])
  const exhausted = caught(() => tracker.claimCanonRetry([
    {code: 'structured-output-missing-field', path: '$.title', message: '标题缺失'},
    {code: 'structured-output-root-mismatch', message: '需要数组'},
  ], 'array'))
  const incomplete = caught(() => assertWorldMapContextCompleteV1({ included: ['geography','locations','codex'], trimmed: [] }))
  const empty = caught(() => parseShortNovelModelJsonV1(' '))
  const malformed = caught(() => parseShortNovelModelJsonV1('{} {}'))
  const script = caught(() => parseScreenplayModelJsonV1('{} {}'))
  const invalid = await assertPortableDocumentImportOriginV1(
    { id: 1245, portableDocumentImportOriginJson: '{' },
    { executionBindings: [{ formalEntry: {entryId: 'import.document-chunk.parse'} }] },
  ).catch(error => error)
  expect(invalid).toBeInstanceOf(ProjectCopyError)
  const prose = new ProseCopilotStaleError()
  const failures = [
    incomplete, prose, empty, malformed, script, exhausted, invalid,
    new InspirationCopilotStaleError(),
    new OutlineCopilotStaleError(),
    new StoryArcCopilotStaleError(),
    new StoryCoreCopilotStaleError(),
    new WorldviewFieldCopilotStaleError(),
    new NodeFieldProducerWitnessConflictErrorV1(),
    new ReferenceServiceWindowError(8000),
    new TtrpgOpenBriefMemoryReceiptPendingError(1, 2, 3, cause),
    new TtrpgOpenEntityReceiptPendingError(1, 2, 3),
    new TtrpgOpenHumanNarrationReceiptPendingError(1, 2, cause),
    new TtrpgOpenIntentReceiptPendingError(1, 2, 3, cause),
    new TtrpgOpenSituationRequestError(),
    new TtrpgOpenKpReceiptPendingError(1, 2, 3, cause),
    new TtrpgOpenOracleReceiptPendingError(1, 2, 3, cause),
    new TtrpgOpenPressurePaymentErrorV1(),
    new TtrpgOpenInputBudgetErrorV1(1234, 567, 200),
    new TtrpgOpenSituationReceiptPendingError(1, 2, 3),
    new TtrpgOpenVoiceResultErrorV1(),
  ]
  const held = failures.map(error => renderProjectUiMessage(preserveProjectUiMessage(error, error.message)))
  const evidence = failures.map(error => [error.message, JSON.stringify(error)])
  const displays = new Set<string>()
  try {
    for (const locale of SUPPORTED_LOCALES) {
      await changeLanguage(locale)
      const messages = held.map(render => render())
      expect(messages.every(text => text.trim() && !/\/source_|\{p\d+\}/.test(text))).toBe(true)
      if (locale === 'zh-CN') expect(messages).toEqual(evidence.map(([message]) => message))
      else expect(messages.join('\n')).not.toMatch(/\p{Script=Han}/u)
      expect(messages[0]).toContain('worldview')
      expect(messages[1]).toBe(editorFailureTextV1(locale, prose))
      expect(messages[2]).toBe(shortNovelFailureTextV1(locale, empty))
      expect(messages[2]).not.toBe(messages[3])
      expect(messages[6]).toContain('1245')
      if (locale === 'en') {
        expect(messages[0]).toContain('context budget')
        expect(messages[1]).toContain('chapter')
        expect(messages[5]).toContain('$.title')
        expect(messages[5]).toContain('array')
        expect(messages[6]).toContain('not valid JSON')
      }
      displays.add(messages.join('\n'))
    }
    expect(displays.size).toBe(6)
    expect(failures.map(error => [error.message, JSON.stringify(error)])).toEqual(evidence)
    expect(tracker.snapshot().canonRetries).toBe(1)
  } finally { await changeLanguage(original) }
}, 20_000)
