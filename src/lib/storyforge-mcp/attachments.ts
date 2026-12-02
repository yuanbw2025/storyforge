import { createNarrativeSha256V1 } from '../narrative-domain/sha256'
import { mcpUnavailable } from './authorization'

interface AttachmentInfo {
  id: string
  filename: string
  mimeType: string
  size: number
  sha256: string
  expiresAt: number
}

export class McpAttachments {
  private readonly files = new Map<string, { blob: Blob; info: AttachmentInfo }>()

  async add(blob: Blob, filename: string, signal: AbortSignal) {
    if (signal.aborted) throw mcpUnavailable()
    for (const [id, entry] of this.files) {
      if (entry.info.expiresAt <= Date.now()) this.files.delete(id)
    }
    if (this.files.size >= 8) throw Error('已有 8 个可读取的附件，请等待附件过期。')
    const hash = createNarrativeSha256V1()
    let sha256: string
    try {
      const reader = blob.stream().getReader()
      try {
        for (;;) {
          if (signal.aborted) {
            await reader.cancel()
            throw mcpUnavailable()
          }
          const chunk = await reader.read()
          if (chunk.done) break
          hash.update(chunk.value)
        }
      } finally {
        reader.releaseLock()
      }
      sha256 = hash.digestHex()
    } finally {
      hash.destroy()
    }
    const info: AttachmentInfo = {
      id: 'file_' + crypto.randomUUID(), filename, mimeType: blob.type,
      size: blob.size, sha256, expiresAt: Date.now() + 10 * 60 * 1000,
    }
    if (signal.aborted) throw mcpUnavailable()
    this.files.set(info.id, { info, blob })
    return info
  }

  clear() { this.files.clear() }

  has(id: string) {
    const entry = this.files.get(id)
    return Boolean(entry && entry.info.expiresAt > Date.now())
  }

  async read(input: { attachmentId: string; offset: number; length: number }) {
    const entry = this.files.get(input.attachmentId)
    if (!entry || !this.has(input.attachmentId) || input.offset > entry.info.size) throw mcpUnavailable()
    const chunk = new Uint8Array(await entry.blob.slice(input.offset, input.offset + input.length).arrayBuffer())
    if (!this.has(input.attachmentId)) throw mcpUnavailable()
    let raw = ''
    for (const byte of chunk) raw += String.fromCharCode(byte)
    const end = input.offset + chunk.length
    return { ...entry.info, offset: input.offset, nextOffset: end < entry.info.size ? end : null, data: btoa(raw) }
  }
}
