import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { createOnlineRoomFetchHandlerV1 } from '../../src/lib/online/fetch-service'
import { HttpOnlineRoomTransportV1, OnlineRoomTransportErrorV1 } from '../../src/lib/online/http-transport'

const request = {
  requestId: 'fixture-request', roomId: 'fixture-room', releaseHash: 'a'.repeat(64),
  selectedCharacterKeys: [], creatorAccessToken: 'private-sample', gmDisplayName: 'author'.repeat(200),
}
const baseUrl = 'https://room.example'
it.each(SUPPORTED_LOCALES)('keeps the original refusal, status and substitution in %s', async locale => {
  await prepareProjectCopyLocale(locale)
  const handler = createOnlineRoomFetchHandlerV1({
    gateway: async () => { throw new Error('unexpected dispatch') }, allowedOrigins: [], maximumBodyBytes: 1024,
  })
  const client = new HttpOnlineRoomTransportV1({
    baseUrl, fetch: (url, init) => handler(new Request(url, { method: init.method, headers: init.headers, body: init.body })),
  })
  const failure: unknown = await client.createRoom(request).catch((cause: unknown) => cause)
  expect(failure).toBeInstanceOf(OnlineRoomTransportErrorV1)
  if (!(failure instanceof OnlineRoomTransportErrorV1)) throw failure
  expect(failure).toMatchObject({ status: 413, code: 'payload_too_large', retryable: false })
  expect(failure.message).toBe('[online-room-transport:payload_too_large] 请求体超过 1024 bytes')
  expect(failure.formatNative(locale)).toBe('[online-room-transport:payload_too_large] ' +
    projectCopyTranslator(locale).text('/source_fcbd5afbf0ed65b57ce793d2', { p0: 1024 }))
})

it('retains an older or malformed service message verbatim', async () => {
  for (const messageCopy of [undefined, { version: 1, message: null }]) {
    const client = new HttpOnlineRoomTransportV1({
      baseUrl, fetch: async () => ({ ok: false, status: 400, json: async () => ({ code: 'old', message: 'legacy {p0}', messageCopy }) }),
    })
    await expect(client.createRoom(request)).rejects.toMatchObject({ message: '[online-room-transport:old] legacy {p0}', retryable: false })
  }
})
