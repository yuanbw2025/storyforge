import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { genreActivationTargets, selectedPromptGenre, usePromptStore } from '../../stores/prompt'
import { useWorkflowStore } from '../../stores/workflow'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { GENRE_PACKS } from '../ai/prompt-seeds-genre-packs'
import { decodePromptTemplateExchange } from '../ai/prompt-template-exchange'
import { db } from '../db/schema'
import type { PromptTemplate } from '../types/prompt'
import { parseImportedWorkflows } from '../workflow/import-export'
import type { McpAttachments } from './attachments'
import { McpActionError, type McpAuthorization } from './authorization'
import { assertPromptAuthority } from './prompt-assets'

type Input = McpToolArguments['storyforge_device_prompt_library_change']
const stale = () => new McpActionError('conflict', 'Inspect the current prompt library and active genre again.')
const invalid = () => new McpActionError('invalid_input', 'Choose a listed genre or provide a valid native prompt library JSON file.')
const snapshot = (rows: PromptTemplate[]) => JSON.stringify([selectedPromptGenre(), rows])

export async function inspectMcpPromptGenres(auth: McpAuthorization) {
  assertPromptAuthority(auth)
  const rows = await db.promptTemplates.toArray()
  const current = selectedPromptGenre()
  const expectedRevision = await sha256Text(snapshot(rows))
  assertPromptAuthority(auth)
  return { current, expectedRevision, genres: GENRE_PACKS.map(({ id, label, description }) => ({ id, label, description })) }
}

export async function prepareMcpPromptLibraryChange(auth: McpAuthorization, { change }: Input, files: McpAttachments) {
  assertPromptAuthority(auth)
  if (change.kind === 'genre') {
    const pack = GENRE_PACKS.find(item => item.id === change.genreId)
    if (!pack) throw invalid()
    const rows = await db.promptTemplates.toArray()
    const bytes = snapshot(rows)
    if (await sha256Text(bytes) !== change.expectedRevision) throw stale()
    const targets = genreActivationTargets(rows, pack.id).map(({ name, moduleKey, id }) => ({ name, moduleKey, templateId: id! }))
    assertPromptAuthority(auth)
    return { bytes, review: { kind: change.kind, current: selectedPromptGenre(), genre: pack.label, targets } }
  }
  const { source } = change
  const json = 'attachmentId' in source ? await files.source(source.attachmentId).text() : source.json
  try {
    const data: unknown = change.kind === 'workflows' ? JSON.parse(json) : undefined
    const items = change.kind === 'templates' ? decodePromptTemplateExchange(json) : parseImportedWorkflows(data)
    const count = items.length
    if (!count || (Array.isArray(data) && data.length !== count)) throw invalid()
    return { json, review: { kind: change.kind, count, items, revision: await sha256Text(json) } }
  } catch { throw invalid() } finally { assertPromptAuthority(auth) }
}

export type LibraryChangeReview = Awaited<ReturnType<typeof prepareMcpPromptLibraryChange>>['review']
export type ImportReceipt = { library: 'templates' | 'workflows'; count: number }

export async function readMcpLibraryImport(auth: McpAuthorization, id: string, { library, count }: ImportReceipt) {
  assertPromptAuthority(auth)
  const ids = library === 'templates'
    ? await db.promptTemplates.filter(row => row.scope === 'user' && !row.isActive && row.lastAuthorOperationId === id).primaryKeys()
    : await db.promptWorkflows.filter(row => row.scope === 'user' && row.lastAuthorOperationId === id).primaryKeys()
  assertPromptAuthority(auth)
  if (!count || ids.length !== count) return undefined
  return { library, count, ids: ids.slice(0, 100), more: ids.length > 100 }
}

export async function changeMcpPromptLibrary(auth: McpAuthorization, input: Input, files: McpAttachments,
  operationId: string, review: LibraryChangeReview) {
  const plan = await prepareMcpPromptLibraryChange(auth, input, files)
  const authority = { operationId, signal: auth.signal, assertAuthorized: () => assertPromptAuthority(auth) }
  if (input.change.kind === 'genre') {
    if (review.kind !== 'genre' || !plan.bytes) throw stale()
    await usePromptStore.getState().activateGenre(input.change.genreId, {
      ...authority, assertCurrent: (_, rows) => { if (!rows || snapshot(rows) !== plan.bytes) throw stale() },
    })
    const active = await inspectMcpPromptGenres(auth)
    const latest = new Map(review.targets.map(row => [row.moduleKey, row.templateId]))
    const ids = await db.promptTemplates.filter(row => row.lastAuthorOperationId === operationId && row.isActive).primaryKeys()
    assertPromptAuthority(auth)
    if (active.current !== input.change.genreId || ids.length !== latest.size || ![...latest.values()].every(id => ids.includes(id))) {
      throw new Error('题材包切换后有模板状态变化，请核对当前激活项。')
    }
    return { genreId: active.current, expectedRevision: active.expectedRevision, activatedTemplateIds: ids }
  }
  if (!plan.json || review.kind === 'genre' || review.kind !== plan.review.kind || review.revision !== plan.review.revision) throw stale()
  const writer = { ...authority, assertCurrent: () => {} } // Native imports only add new inactive copies.
  const count = input.change.kind === 'templates'
    ? await usePromptStore.getState().importTemplates(plan.json, writer)
    : await useWorkflowStore.getState().importWorkflows(plan.json, writer)
  const readback = await readMcpLibraryImport(auth, operationId, { library: input.change.kind, count })
  if (count !== review.count || !readback) throw new Error('导入后的条目已变化，请核对个人提示词库。')
  return readback
}
