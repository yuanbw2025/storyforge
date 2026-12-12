import { expect, it, vi } from 'vitest'
import { McpAttachments } from '../../src/lib/storyforge-mcp/attachments'
import { mcpUnavailable } from '../../src/lib/storyforge-mcp/authorization'

function waitForAttachmentReview() {
  let release!: () => void
  const waiting = new Promise<void>(resolve => { release = resolve })
  return { waiting, release }
}

it('keeps preparation and available project attachments within the same limit', async () => {
  const attachments = new McpAttachments()
  const signal = new AbortController().signal
  const file = new Blob(['original manuscript'], { type: 'text/plain' })
  const review = waitForAttachmentReview()
  const preparing = Array.from({ length: 7 }, (_, index) =>
    attachments.add(file, `manuscript-${index}.txt`, signal, undefined, () => review.waiting))
  const rejected = attachments.add(file, 'old-scope.txt', signal, undefined, async () => {
    await review.waiting
    throw mcpUnavailable()
  })
  const completed = Promise.allSettled([...preparing, rejected])
  try {
    const overflowFile = new Blob(['another manuscript'])
    const stream = vi.spyOn(overflowFile, 'stream')
    await expect(attachments.add(overflowFile, 'over-limit.txt', signal)).rejects.toMatchObject({ state: 'conflict' })
    expect(stream).not.toHaveBeenCalled()
  } finally {
    review.release()
    await completed
  }

  const ready = await Promise.all(preparing)
  await expect(rejected).rejects.toMatchObject({ state: 'not_available' })
  const replacement = await attachments.add(file, 'replacement.txt', signal)
  await expect(attachments.add(file, 'over-limit.txt', signal)).rejects.toMatchObject({ state: 'conflict' })
  expect((await attachments.read({ attachmentId: replacement.id, offset: 0, length: replacement.size })).data)
    .toBe(btoa('original manuscript'))
  expect(attachments.release(ready[0].id)).toEqual({ attachmentId: ready[0].id, released: true })
  await expect(attachments.add(file, 'after-release.txt', signal)).resolves.toMatchObject({ filename: 'after-release.txt' })
})

it('drops prepared bytes when the connection closes before the attachment becomes available', async () => {
  const attachments = new McpAttachments()
  const signal = new AbortController().signal
  const file = new Blob(['private manuscript'])
  const ready = await attachments.add(file, 'ready.txt', signal)
  const review = waitForAttachmentReview()
  const pending = attachments.add(file, 'late.txt', signal, undefined, () => review.waiting)
  attachments.clear()
  review.release()

  await expect(pending).rejects.toMatchObject({ state: 'not_available' })
  await expect(attachments.read({ attachmentId: ready.id, offset: 0, length: ready.size }))
    .rejects.toMatchObject({ state: 'not_available' })
  expect(attachments.has(ready.id)).toBe(false)
})
