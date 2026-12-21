import { ProjectCopyText } from '../../i18n/project-copy-value'
import { hashNarrativeBlobV1 } from '../narrative-domain/sha256'
import { McpActionError, mcpUnavailable } from './authorization'

interface AttachmentInfo {
  id: string
  filename: string
  mimeType: string
  size: number
  sha256: string
  expiresAt: number
}

const mediaExtensions: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg',
  'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'video/mp4': 'mp4' }

export function productMediaFilename(assetKey: string, mimeType: string) {
  return `${assetKey.replace(/[^a-zA-Z0-9._-]/g, '_')}.${mediaExtensions[mimeType] ?? 'bin'}`
}

export async function hashMcpFile(blob: Blob, signal: AbortSignal) {
  try {
    return await hashNarrativeBlobV1(blob, signal)
  } catch (error) {
    if (signal.aborted) throw mcpUnavailable()
    throw error
  }
}

export class McpAttachments {
  private readonly files = new Map<string, { blob: Blob; info: AttachmentInfo }>()
  private readonly preparing = new Set<symbol>()

  async add(source: Blob | (() => Promise<Blob>), filename: string, signal: AbortSignal, expectedSha256?: string, assertCurrent?: () => Promise<void>) {
    if (signal.aborted) throw mcpUnavailable()
    for (const [id, entry] of this.files) {
      if (entry.info.expiresAt <= Date.now()) this.files.delete(id)
    }
    if (this.files.size + this.preparing.size >= 8) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_6dd1e725a36c040741f46e15', 'Eight attachment slots are in use. Wait for pending attachments or release an open attachment before trying again.'))
    }
    const reservation = Symbol()
    this.preparing.add(reservation)
    try {
      // Reserve a slot before a native provider call that cannot safely be replayed.
      const blob = typeof source === 'function' ? await source() : source
      const sha256 = await hashMcpFile(blob, signal)
      if (expectedSha256 !== undefined && sha256 !== expectedSha256) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_640b344ebe8d1c6029c2a50c', 'The original file changed. Request a new author confirmation.'))
      }
      if (assertCurrent) await assertCurrent()
      if (signal.aborted || !this.preparing.has(reservation)) throw mcpUnavailable()
      const info: AttachmentInfo = {
        id: 'file_' + crypto.randomUUID(), filename, mimeType: blob.type,
        size: blob.size, sha256, expiresAt: Date.now() + 10 * 60 * 1000,
      }
      this.files.set(info.id, { info, blob })
      return info
    } finally {
      this.preparing.delete(reservation)
    }
  }

  clear() {
    this.files.clear()
    this.preparing.clear()
  }

  has(id: string) {
    const entry = this.files.get(id)
    return Boolean(entry && entry.info.expiresAt > Date.now())
  }

  /** Only a still-live file in this exact connection can identify a follow-up operation. */
  source(id: string) {
    if (!this.has(id)) throw mcpUnavailable()
    return this.files.get(id)!.blob
  }

  release(id: string) {
    if (!this.has(id)) throw mcpUnavailable()
    this.files.delete(id)
    return { attachmentId: id, released: true }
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
