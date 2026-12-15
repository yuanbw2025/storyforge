import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { ProjectCopyDiagnosticError } from '../../src/i18n/project-copy-value'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { createPortableResourceUidV1, ContextResourceIdentityError } from '../../src/lib/context-gateway/resource-uid'
import { parseCommercialPaymentEventV1, CommercialWebhookErrorV1 } from '../../src/lib/commercial/webhook'
import { CommercialHttpClientV1, CommercialHttpErrorV1 } from '../../src/lib/commercial/http-client'
import { parseWorldQueryV1, WorldQueryErrorV1 } from '../../src/lib/context-gateway/world-query-contract'
import { parseTextOpenWorldCreatorSourceLocatorV1, TextOpenWorldCreatorBriefContractErrorV1 } from '../../src/lib/open-world/creator-brief-persistence'
import { assertExactRunArtifactBodySafeV1, ExactRunArtifactPolicyError } from '../../src/lib/memory/evidence-policy'

const author = 'Author 原文 {keep} 😀', originalUrl = location.href
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1'); await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); setLang('zh-CN')
  history.replaceState(null, '', originalUrl)
})
function failure(run: () => unknown): ProjectCopyDiagnosticError {
  try { run() } catch (cause) {
    expect(cause).toBeInstanceOf(ProjectCopyDiagnosticError)
    return cause as ProjectCopyDiagnosticError
  }
  throw Error('EXPECTED_VALIDATION_FAILURE')
}

it('keeps author parameters and stable resource codes while an existing error switches its displayed language', async () => {
  const error = failure(() => createPortableResourceUidV1(author)), raw = error.message, json = JSON.stringify(error)
  expect(error).toBeInstanceOf(ContextResourceIdentityError)
  expect((error as ContextResourceIdentityError).code).toBe('kind')
  const display = renderProjectUiMessage(preserveProjectUiMessage(error, raw)), english = display()
  expect(english).toContain(author); expect(english.replace(author, '')).not.toMatch(/\p{Script=Han}/u)
  await changeLanguage('fr')
  expect(display()).toContain(author); expect(display()).not.toBe(english)
  expect(error.message).toBe(raw); expect(JSON.stringify(error)).toBe(json)
})

it('localizes nested webhook validation labels while protocol fields, event types and payment values remain unchanged', () => {
  const invalid = failure(() => parseCommercialPaymentEventV1({})), raw = invalid.message
  expect(invalid).toBeInstanceOf(CommercialWebhookErrorV1)
  expect((invalid as CommercialWebhookErrorV1).code).toBe('protocol')
  expect(invalid.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
  expect(invalid.message).toBe(raw)
  const value = { schema: 'storyforge.payment-event', version: 1, eventId: 'event-1', type: 'payment.succeeded',
    orderId: 'order-1', providerReference: 'provider-1', currency: 'EUR', amountMinor: 1250, occurredAt: 1 }
  expect(parseCommercialPaymentEventV1(value)).toEqual(value)
})

it('retains fail-closed query, source-locator and credential-storage checks with native project diagnostics', () => {
  const query = failure(() => parseWorldQueryV1({ text: 'x'.repeat(128 * 1024) }))
  expect(query).toBeInstanceOf(WorldQueryErrorV1)
  expect(query.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
  const locator = failure(() => parseTextOpenWorldCreatorSourceLocatorV1(null))
  expect(locator).toBeInstanceOf(TextOpenWorldCreatorBriefContractErrorV1)
  expect(locator.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
  const storage = failure(() => assertExactRunArtifactBodySafeV1({ artifactKind: 'source-snapshot', body: { apiKey: 'fixture-only' } }))
  expect(storage).toBeInstanceOf(ExactRunArtifactPolicyError)
  expect(storage.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
})

it('renders a missing marketplace error message in the chosen language and leaves server messages alone', async () => {
  const request = vi.fn(async () => ({ ok: false, status: 503, text: async () => JSON.stringify({ code: 'unavailable' }) }))
  const client = new CommercialHttpClientV1({ baseUrl: 'https://fixture.invalid', fetch: request })
  const failure = await client.myListings('fixture').catch((error: unknown) => error)
  expect(failure).toBeInstanceOf(CommercialHttpErrorV1)
  const display = renderProjectUiMessage(preserveProjectUiMessage(failure, ''))
  expect(display()).toContain('Marketplace request failed')
  await changeLanguage('fr')
  expect(display()).not.toMatch(/\p{Script=Han}|Marketplace request failed/u)
  request.mockResolvedValueOnce({ ok: false, status: 503, text: async () => JSON.stringify({ message: author }) })
  const supplied = await client.myListings('fixture').catch((error: unknown) => error)
  expect(renderProjectUiMessage(preserveProjectUiMessage(supplied, ''))()).toContain(author)
  expect(request).toHaveBeenCalledTimes(2)
})

it('preserves external messages, retry flags, status and serialized error fields without treating author text as a translation key', () => {
  const error = new CommercialHttpErrorV1('external-code', author, true, 429)
  expect(error.formatNative('en')).toBe('[commercial-http:external-code] ' + author)
  expect(error.retryable).toBe(true); expect(error.status).toBe(429); expect(error.code).toBe('external-code')
  expect(JSON.parse(JSON.stringify(error))).toEqual({ code: 'external-code', retryable: true, status: 429, name: 'CommercialHttpErrorV1' })
})
