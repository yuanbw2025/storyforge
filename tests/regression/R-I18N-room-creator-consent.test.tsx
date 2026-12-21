import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { changeLanguage, prepareLocale } from '../../src/i18n'
import { ProjectCopyText } from '../../src/i18n/project-copy-value'
import { HttpOnlineRoomTransportV1, OnlineRoomTransportErrorV1 } from '../../src/lib/online/http-transport'
import { ProductionSection } from '../../src/components/settings/mcp-approval/ProductionSection'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const
async function receiptError(ok: boolean, payload: unknown) {
  const transport = new HttpOnlineRoomTransportV1({
    baseUrl: 'https://room.invalid',
    fetch: async () => ({ ok, status: ok ? 200 : 503, json: async () => payload }),
  })
  try {
    await transport.readReviewedInvite({ requestId: 'request', memberId: 'member', authToken: 'test', roomId: 'room' })
  } catch (error) {
    if (error instanceof OnlineRoomTransportErrorV1) return error
    throw error
  }
  throw Error('Expected receipt rejection')
}

it('preserves protocol paths, retry policy and server messages while formatting the same rejected receipt', async () => {
  const invalid = await receiptError(true, { receipt: {
    inviteId: null, role: 'player', actorKey: null, expiresAt: 1, inviteStatus: 'active', inviteToken: null,
  } })
  const fallback = await receiptError(false, {})
  const raw = await receiptError(false, { message: '在线房间请求失败' })
  expect(invalid).toMatchObject({ code: 'protocol', retryable: false, status: null })
  expect(raw).toMatchObject({ code: 'http_503', retryable: true, status: 503 })
  expect(raw.message).toBe(fallback.message)
  const original = invalid.message
  expect(original).toContain('reviewed invitation.inviteId')
  const labels = new Set<string>()
  for (const locale of locales) {
    await prepareLocale(locale)
    const text = invalid.formatNative(locale)
    expect(text).toContain('.inviteId')
    expect(text).not.toContain('/source_')
    expect(invalid.message).toBe(original)
    expect(raw.formatNative(locale)).toBe(raw.message)
    if (locale === 'en') expect(fallback.formatNative(locale)).toContain('Online room request failed')
    labels.add(text)
  }
  expect(labels.size).toBe(6)
})

it('updates native Creator labels while retaining the original title and evidence hash', async () => {
  const label = new ProjectCopyText('/source_d8e8f7e8df986f51cf9651f3', 'Creator calibration')
  const kind = new ProjectCopyText('/source_b0c3e24ccf88d30649aa821d', 'Calibration failure response')
  const hash = '6e'.repeat(32)
  const review = { label, worldName: label.original, evidence: { kind, hash } }
  const props: Parameters<typeof ProductionSection>[0] = {
    approval: { name: 'storyforge_open_world_creator_calibration_failure_read', operationId: 'op', title: 'review', openWorldCreator: review },
    zh: false, creatorResume: undefined, productionReview: undefined,
    creatorAcknowledgements: {
      sourceIdentityReviewed: false, productBoundaryReviewed: false, unresolvedItemsClosed: false, directPublishWorkflowReviewed: false,
    },
    setCreatorAcknowledgements() { throw Error('Rendering must not change acknowledgements') },
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  const labels = new Set<string>()
  try {
    for (const locale of locales) {
      await prepareLocale(locale)
      await act(async () => { await changeLanguage(locale); root.render(<ProductionSection {...props} />) })
      expect(host.textContent).toContain(label.formatNative(locale) + ' · ' + label.original)
      expect(host.textContent).toContain(kind.formatNative(locale) + ' · ' + hash)
      expect(review.label).toBe(label)
      labels.add(label.formatNative(locale))
    }
    expect(labels.size).toBe(6)
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
  }
})
