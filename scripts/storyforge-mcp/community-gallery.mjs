import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { McpHostError } from './broker.mjs'

export const GALLERY_CONFIG_NAME = 'storyforge-community-gallery.json'
const MAX_PUBLIC_RESPONSE = 2 * 1024 * 1024
const slug = z.string().regex(/^[a-z0-9-]{1,100}$/)
const index = z.number().int().min(0).max(10_000_000)
const readRequest = z.discriminatedUnion('operation', [
  z.strictObject({ operation: z.literal('list'), kind: z.enum(['novel', 'book-analysis']).optional(), q: z.string().max(100).optional(), offset: index }),
  z.strictObject({ operation: z.literal('detail'), slug }),
  z.strictObject({ operation: z.literal('toc'), slug, section: z.number().int().min(-1).max(12), offset: index, limit: z.number().int().min(1).max(100) }),
  z.strictObject({ operation: z.literal('part'), slug, section: index, entry: index, part: z.number().int().min(0).max(1000) }),
])

/** @param {unknown} value */
function publicOrigin(value) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && value === url.origin ? value : null
  } catch { return null }
}

/** @param {string} assetRoot */
export async function readStoryForgeGalleryOrigin(assetRoot) {
  try { return publicOrigin(JSON.parse(await readFile(join(assetRoot, GALLERY_CONFIG_NAME), 'utf8'))) }
  catch { return null }
}

/** @param {Response} response */
async function readPublicJson(response) {
  if (!response.body || !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '') ||
    Number(response.headers.get('content-length')) > MAX_PUBLIC_RESPONSE) throw Error('Invalid public response')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let json = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_PUBLIC_RESPONSE) throw Error('Invalid public response')
      json += decoder.decode(value, { stream: true })
    }
    return JSON.parse(json + decoder.decode())
  } finally { await reader.cancel().catch(() => {}) }
}

/** @param {string | null | undefined} origin @param {unknown} input @param {AbortSignal | undefined} signal @param {typeof fetch} [fetcher] */
export async function readCommunityGallery(origin, input, signal, fetcher = fetch) {
  const configured = publicOrigin(origin)
  if (!configured) throw new McpHostError(503, 'The community works collection is disabled in StoryForge.')
  const request = readRequest.safeParse(input)
  if (!request.success) throw new McpHostError(400, 'Invalid public community reading request.')
  const { operation, ...fields } = request.data
  const url = new URL('/api/community/v1/publications' + ('slug' in fields ? '/' + fields.slug : ''), configured)
  if (operation === 'toc' || operation === 'part') url.pathname += '/' + operation
  for (const [name, value] of Object.entries(fields)) {
    if (name !== 'slug' && value !== undefined) url.searchParams.set(name, String(value))
  }
  const timeout = AbortSignal.timeout(35_000)
  try {
    const response = await fetcher(url, { method: 'GET', headers: { Accept: 'application/json' },
      credentials: 'omit', cache: 'no-store', redirect: 'error', signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
    if (!response.ok) {
      await response.body?.cancel().catch(() => {})
      if (response.status === 404) return { state: 'not_available', message: 'The requested material is not publicly available.' }
      if (response.status === 401 || response.status === 403) return { state: 'not_available', message: 'The community service denied anonymous reading.' }
      return { state: 'application_unavailable', message: 'The community works service could not complete the request.' }
    }
    return { state: 'available', body: await readPublicJson(response) }
  } catch { return { state: 'application_unavailable', message: 'The community works service could not complete the request.' } }
}
