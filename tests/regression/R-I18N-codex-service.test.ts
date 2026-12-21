import { afterEach, expect, it, vi } from 'vitest'
import * as language from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { codexDiagnostic, codexNoticeText } from '../../src/i18n/codex-diagnostic'
import { ProjectCopyText } from '../../src/i18n/project-copy-value'
import {
  codexRequest, freezeNativeCodexAssessmentV2, serializeNativeCodexAssessmentV2,
} from '../../src/lib/ai/codex-transport'
import fixture from '../fixtures/i18n/codex-service-20261221.json'

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

it('reads only the reviewed local service slots and retains the original diagnostics and model text', async () => {
  const raw = 'Codex 请求已变化，请重新检查要断开的连接。'
  const external = raw + ' / {p0} private'
  vi.stubGlobal('location', { hostname: 'localhost' })
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: raw, text: raw, other: external })))
  expect(await codexRequest('/request')).toEqual({ error: raw, text: raw, other: external })
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    for (const entry of fixture.messages) {
      const diagnostic = codexDiagnostic(entry.source)
      expect(diagnostic).toBeInstanceOf(ProjectCopyText)
      expect(String(diagnostic)).toBe(entry.source)
      const rendered = getProjectCopy(locale).text(entry.key as `/source_${string}`)
      expect(codexNoticeText(entry.source, locale)).toBe(rendered)
      expect(codexNoticeText(entry.source + '!', locale)).toBe(entry.source + '!')
    }
    expect(codexNoticeText(external, locale)).toBe(external)
  }
})

it('accepts exact public terminal variants only and keeps HTTP status with the variant', async () => {
  const { CodexTurnError } = await vi.importActual<{
    CodexTurnError: new (turn: { status: 'failed' }, info: { codexErrorInfo: unknown; message: string }, prior?: undefined) => Error
  }>('../../scripts/local-codex/runtime.mjs')
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    for (const { code, key, http } of fixture.turns) {
      const codexErrorInfo = http ? { [code]: { httpStatusCode: 429 } } : code
      const error = new CodexTurnError({ status: 'failed' }, { codexErrorInfo, message: 'private payload' }, undefined)
      const rendered = codexNoticeText(error.message, locale)
      expect(rendered).toContain(getProjectCopy(locale).text(key as `/source_${string}`))
      expect(rendered).toContain(code)
      expect(rendered).not.toContain('private payload')
      expect(rendered.includes('HTTP 429')).toBe(http)
      expect(codexDiagnostic(error.message + ' ')).toBe(error.message + ' ')
      const forged = error.message.replace(code, 'untrustedCode')
      expect(codexDiagnostic(forged)).toBe(forged)
      if (http) expect(codexDiagnostic(error.message.replace('429', '200'))).toBe(error.message.replace('429', '200'))
    }
  }
})

it('keeps the requested language inside the same frozen bytes after a settings change', async () => {
  const current = vi.spyOn(language, 'getLang').mockReturnValue('it')
  vi.stubGlobal('location', { hostname: 'localhost' })
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ state: 'ready' })))
  const context = await freezeNativeCodexAssessmentV2('test')
  const messages = [{ role: 'user' as const, content: '私人文字 {p0}' }]
  const bytes = serializeNativeCodexAssessmentV2(context, messages)
  current.mockReturnValue('de')
  expect(serializeNativeCodexAssessmentV2(context, messages)).toBe(bytes)
  expect(JSON.parse(bytes)).toMatchObject({ messages, instructionLocale: 'it' })
})
