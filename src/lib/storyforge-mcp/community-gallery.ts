import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import { z } from 'zod'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { communityClientConfig } from '../community-works/config'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import type { McpResult } from './receipts'

type GalleryKind = 'novel' | 'book-analysis'
export type CommunityGalleryRequest =
  | { operation: 'list'; kind?: GalleryKind; q?: string; offset: number }
  | { operation: 'detail'; slug: string }
  | { operation: 'toc'; slug: string; section: number; offset: number; limit: number }
  | { operation: 'part'; slug: string; section: number; entry: number; part: number }
export type CommunityGalleryReader = (input: CommunityGalleryRequest, signal: AbortSignal) => Promise<unknown>

type GalleryTool = 'storyforge_community_publications_list' | 'storyforge_community_publication_get'
  | 'storyforge_community_publication_contents' | 'storyforge_community_publication_read'
type GalleryCommand = { [Name in GalleryTool]: { name: Name; args: McpToolArguments[Name] } }[GalleryTool]
type ReadValue = (input: CommunityGalleryRequest) => Promise<unknown>

const card = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,100}$/), kind: z.enum(['novel', 'book-analysis']),
  title: z.string().max(300), description: z.string().max(4000), authorName: z.string().max(120),
  updatedAt: z.string().max(50), language: z.string().max(30) })
const index = z.number().int().min(0).max(10_000_000)
const chapter = z.object({ index, title: z.string().max(300) })
const entry = z.object({ index, label: z.string().max(300) })
const dimension = entry.extend({ key: z.string().max(100), selected: z.boolean(), entryCount: index })
const detailToc = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('novel'), total: index.min(1), items: z.array(chapter).max(100) }),
  z.object({ kind: z.literal('book-analysis'), total: z.literal(13), items: z.array(dimension).length(13), hasAuthorCommentary: z.boolean() }),
])
const publication = card.extend({ toc: detailToc })
const listPage = z.object({ items: z.array(card).max(50), nextOffset: index.nullable() })
const contentsPage = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('novel'), total: index, items: z.array(chapter).max(100) }),
  z.object({ kind: z.literal('book-analysis'), total: index, items: z.array(entry).max(100) }),
])
const textPart = z.object({ text: z.string().max(1_000_000), hasMore: z.boolean(),
  revisionId: z.string().regex(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/), revisionHash: z.string().regex(/^[a-f0-9]{64}$/) })
const readResponse = z.discriminatedUnion('state', [z.object({ state: z.literal('available'), body: z.unknown() }),
  z.object({ state: z.enum(['not_available', 'application_unavailable']), message: z.string().max(200) })])
const READ_SEGMENT_SIZE = 12_000
const CATALOG_PAGE_BYTES = 180 * 1024

class PublicCommunityError extends Error {
  constructor(readonly state: 'not_available' | 'application_unavailable', message: string) { super(message) }
}

const invalidResponse = () => new PublicCommunityError('application_unavailable', getProjectCopy().text('/source_367e0a76684551db050cfd76'))

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) throw invalidResponse()
  return result.data
}

function readerUrl(origin: string, slug: string) { return new URL('/community-works/work/' + slug, origin) }

function sectionUrl(origin: string, slug: string, kind: GalleryKind, section: number, entryIndex = 0) {
  const url = readerUrl(origin, slug)
  if (kind === 'novel') url.hash = 'chapter-' + (section + 1)
  else if (section === 13) url.hash = 'dimension-author-commentary'
  else {
    url.searchParams.set('section', String(section))
    url.searchParams.set('entry', String(entryIndex))
  }
  return url.href
}

async function readDetail(read: ReadValue, slug: string) {
  const detail = parse(publication, await read({ operation: 'detail', slug }))
  const { toc } = detail
  if (detail.slug !== slug || toc.kind !== detail.kind || toc.items.length !== Math.min(toc.total, 100) ||
    toc.items.some((item, position) => item.index !== position) ||
    (toc.kind === 'book-analysis' && toc.items.some(item => !item.selected && item.entryCount !== 0))) throw invalidResponse()
  return detail
}

async function readContents(read: ReadValue, origin: string, args: McpToolArguments['storyforge_community_publication_contents']) {
  const { slug, offset = 0, limit = 100, selection } = args
  const expected = selection.kind === 'chapters' ? 'novel' : 'book-analysis'
  const section = selection.kind === 'chapters' ? -1 : selection.dimension
  const page = parse(contentsPage, await read({ operation: 'toc', slug, section, offset, limit }))
  if (page.kind !== expected) throw mcpUnavailable()
  if (page.items.length !== Math.min(Math.max(page.total - offset, 0), limit) ||
    page.items.some((item, position) => item.index !== position + offset)) throw invalidResponse()
  const items = page.items.map(item => ({ ...item,
    readerUrl: sectionUrl(origin, slug, page.kind, section < 0 ? item.index : section, section < 0 ? 0 : item.index) }))
  return { slug, kind: page.kind, total: page.total, items, nextOffset: offset + items.length < page.total ? offset + items.length : null }
}

async function readPublicationText(read: ReadValue, origin: string, args: McpToolArguments['storyforge_community_publication_read']) {
  const { slug, selection, continuation } = args
  const detail = await readDetail(read, slug)
  const toc = detail.toc
  let section: number
  let entryIndex = 0
  if (selection.kind === 'chapter') {
    if (toc.kind !== 'novel' || selection.index >= toc.total) throw mcpUnavailable()
    section = selection.index
  } else {
    if (toc.kind !== 'book-analysis') throw mcpUnavailable()
    if (selection.kind === 'commentary') {
      if (!toc.hasAuthorCommentary) throw mcpUnavailable()
      section = 13
    } else {
      const selected = toc.items[selection.dimension]
      if (!selected?.selected || selection.index >= selected.entryCount) throw mcpUnavailable()
      section = selection.dimension
      entryIndex = selection.index
    }
  }
  const { part = 0, offset = 0 } = continuation ?? {}
  if (continuation && (continuation.source.slug !== slug || continuation.source.section !== section || continuation.source.entry !== entryIndex)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_e50a18c53f2b89c4f4ef7cf8', 'The continuation belongs to a different published section.'))
  }
  const source = { slug, section, entry: entryIndex }
  const value = parse(textPart, await read({ operation: 'part', ...source, part }))
  const revision = { id: value.revisionId, sha256: value.revisionHash }
  if (continuation && (continuation.revision.id !== revision.id || continuation.revision.sha256 !== revision.sha256)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_147e96d3a9b15278c5eccf58', 'The published revision changed. Start reading this section again.'))
  }
  const characters = Array.from(value.text)
  if (characters.length > 250_000 || (value.hasMore && (!characters.length || part === 1000))) throw invalidResponse()
  if (offset > characters.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_09891a06448b7c921d8109b5', 'The continuation is outside this native text part.'))
  const end = Math.min(offset + READ_SEGMENT_SIZE, characters.length)
  const cursor = { revision, source }
  const next = end < characters.length ? { ...cursor, part, offset: end } : value.hasMore ? { ...cursor, part: part + 1, offset: 0 } : null
  return { slug, selection, authorName: detail.authorName, revision, part, offset,
    text: characters.slice(offset, end).join(''), next, readerUrl: sectionUrl(origin, slug, detail.kind, section, entryIndex) }
}

export async function readMcpCommunityGallery(auth: McpAuthorization, transport: CommunityGalleryReader | undefined, command: GalleryCommand): Promise<McpResult> {
  assertMcpAuthorization(auth)
  const config = communityClientConfig()
  if (!transport || !config || auth.capability !== 'community-works-discovery') throw mcpUnavailable()
  const origin = config.apiOrigin
  const read: ReadValue = async input => {
    assertMcpAuthorization(auth)
    let response: unknown
    try { response = await transport(input, auth.signal) }
    catch { throw new PublicCommunityError('application_unavailable', getProjectCopy().text('/source_386b5b6105c28334db4ab82d')) }
    assertMcpAuthorization(auth)
    const result = parse(readResponse, response)
    if (result.state !== 'available') throw new PublicCommunityError(result.state, result.message)
    return result.body
  }
  try {
    if (command.name === 'storyforge_community_publications_list') {
      const { kind, q, offset = 0 } = command.args
      const list = parse(listPage, await read({ operation: 'list', kind, q: q || undefined, offset }))
      if ((list.nextOffset !== null && (list.items.length !== 50 || list.nextOffset !== offset + 50)) ||
        new Set(list.items.map(item => item.slug)).size !== list.items.length || (kind && list.items.some(item => item.kind !== kind))) throw invalidResponse()
      const encoder = new TextEncoder()
      const items = []
      let bytes = 0
      for (const card of list.items) {
        const item = { ...card, readerUrl: readerUrl(origin, card.slug).href }
        bytes += encoder.encode(JSON.stringify(item)).byteLength + 1
        if (bytes > CATALOG_PAGE_BYTES) break
        items.push(item)
      }
      if (!items.length && list.items.length) throw invalidResponse()
      const nextOffset = items.length < list.items.length ? offset + items.length : list.nextOffset
      return { state: 'available', result: { items, nextOffset, catalogUrl: new URL('/community-works/', origin).href } }
    }
    if (command.name === 'storyforge_community_publication_get') {
      const detail = await readDetail(read, command.args.slug)
      return { state: 'available', result: { ...detail, readerUrl: readerUrl(origin, detail.slug).href } }
    }
    if (command.name === 'storyforge_community_publication_contents') {
      return { state: 'available', result: await readContents(read, origin, command.args) }
    }
    return { state: 'available', result: await readPublicationText(read, origin, command.args) }
  } catch (error) {
    if (!(error instanceof PublicCommunityError)) throw error
    assertMcpAuthorization(auth)
    return { state: error.state, message: error.message }
  }
}
