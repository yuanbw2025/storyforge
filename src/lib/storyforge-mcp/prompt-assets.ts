import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { usePromptStore, type PromptTemplateWriteAuthority } from '../../stores/prompt'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { encodePromptTemplateExchange, readPromptTemplateContent, type PromptTemplateContent } from '../ai/prompt-template-exchange'
import { db } from '../db/schema'
import { isRetiredPromptModuleKey, type PromptTemplate } from '../types/prompt'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type List = McpToolArguments['storyforge_device_prompt_asset_list']
type Read = McpToolArguments['storyforge_device_prompt_asset_read']
type Change = McpToolArguments['storyforge_device_prompt_asset_change']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_cb36b9c12ad7ff6d017e06a1', 'The native prompt template or its module changed. Inspect the module again.'))

export function assertPromptAuthority(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  if (auth.capability !== 'device-prompt-assets') throw mcpUnavailable()
}

const moduleRows = (rows: PromptTemplate[]) => rows.slice().sort((left, right) => left.id! - right.id!)
const moduleBytes = (rows: PromptTemplate[]) => JSON.stringify(moduleRows(rows))

function summary(row: PromptTemplate) {
  return { templateId: row.id!, moduleKey: row.moduleKey, scope: row.scope, name: row.name, active: row.isActive,
    default: row.isDefault === true, parentTemplateId: row.parentId ?? null, assetId: row.assetId, updatedAt: row.updatedAt }
}

export async function listMcpPromptAssets(auth: McpAuthorization, input: List) {
  assertPromptAuthority(auth)
  const rows = await db.promptTemplates.toArray()
  const groups = new Map<PromptTemplate['moduleKey'], PromptTemplate[]>()
  for (const row of rows) {
    const group = groups.get(row.moduleKey)
    if (group) group.push(row)
    else groups.set(row.moduleKey, [row])
  }
  const eligible = moduleRows(rows.filter(row => !isRetiredPromptModuleKey(row.moduleKey) &&
    (input.moduleKey === undefined || row.moduleKey === input.moduleKey) && (input.scope === undefined || row.scope === input.scope)))
  const offset = input.offset ?? 0
  const page = eligible.slice(offset, offset + 100)
  const byModule = new Map(await Promise.all([...new Set(page.map(row => row.moduleKey))]
    .map(async key => [key, await sha256Text(moduleBytes(groups.get(key) ?? []))] as const)))
  assertPromptAuthority(auth)
  return { templates: page.map(row => ({ ...summary(row), expectedRevision: byModule.get(row.moduleKey)! })),
    nextOffset: offset + 100 < eligible.length ? offset + 100 : null }
}

async function inspectPrompt(auth: McpAuthorization, input: Pick<Read, 'templateId' | 'expectedRevision'>) {
  assertPromptAuthority(auth)
  const { row, rows } = await db.transaction('r', db.promptTemplates, async () => {
    const row = await db.promptTemplates.get(input.templateId)
    if (!row || isRetiredPromptModuleKey(row.moduleKey)) throw mcpUnavailable()
    return { row, rows: await db.promptTemplates.where('moduleKey').equals(row.moduleKey).toArray() }
  })
  const bytes = moduleBytes(rows)
  if (await sha256Text(bytes) !== input.expectedRevision) throw changed()
  assertPromptAuthority(auth)
  return { row, bytes, active: rows.find(entry => entry.isActive) }
}

export async function previewMcpPromptAssetRead(auth: McpAuthorization, input: Read) {
  const { row } = await inspectPrompt(auth, input)
  return { kind: 'read' as const, target: row.name, moduleKey: row.moduleKey, active: row.isActive }
}

export async function readMcpPromptAsset(auth: McpAuthorization, input: Read) {
  const { row } = await inspectPrompt(auth, input)
  return { template: summary(row), content: encodePromptTemplateExchange([row]), filename: 'storyforge-prompt-' + row.id + '.json' }
}

function checkedContent(value: unknown): PromptTemplateContent {
  let content: PromptTemplateContent
  try { content = readPromptTemplateContent(value, getProjectCopy().text('/source_f69c1851d6698f398168a217'), false) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_5cf14d21cc252111c58944f9', 'Provide a template that matches the native StoryForge prompt exchange format.')) }
  if (isRetiredPromptModuleKey(content.moduleKey)) throw mcpUnavailable()
  return content
}

async function planPromptChange(auth: McpAuthorization, input: Change) {
  assertPromptAuthority(auth)
  const { change } = input
  const content = 'content' in change ? checkedContent(change.content) : undefined
  const target = 'templateId' in change ? await inspectPrompt(auth, change) : undefined
  const row = target?.row
  if (change.kind === 'delete' && row?.scope !== 'user') throw mcpUnavailable()
  if (change.kind === 'restore-default' && !(row?.scope === 'system' &&
    (row.isDefault === true || !row.genres?.length || row.genres.includes('general')))) throw mcpUnavailable()
  return { target, content, review: { kind: change.kind, target: row?.name ?? content!.name,
    moduleKey: row?.moduleKey ?? content!.moduleKey, active: row?.isActive ?? false,
    replacedActive: target?.active?.id !== row?.id ? target?.active?.name : undefined,
    ...(change.kind === 'clone' && { nextName: change.name }), content } }
}

export async function previewMcpPromptAssetChange(auth: McpAuthorization, input: Change) {
  return (await planPromptChange(auth, input)).review
}

export async function recoverMcpPromptAssetChange(auth: McpAuthorization, operationId: string) {
  assertPromptAuthority(auth)
  const row = await db.promptTemplates.filter(entry => entry.lastAuthorOperationId === operationId).first()
  assertPromptAuthority(auth)
  if (row) return { template: summary(row), operationId }
}

export async function changeMcpPromptAsset(auth: McpAuthorization, input: Change, operationId: string) {
  const { target, content } = await planPromptChange(auth, input)
  const authority: PromptTemplateWriteAuthority = {
    operationId, signal: auth.signal, assertAuthorized: () => assertPromptAuthority(auth),
    assertCurrent: (current, siblings) => {
      if (JSON.stringify(current) !== JSON.stringify(target?.row) || (siblings && moduleBytes(siblings) !== target?.bytes)) throw changed()
    },
  }
  const { change } = input
  const store = usePromptStore.getState()
  try {
    switch (change.kind) {
      case 'create':
        await store.saveTemplate({ ...content!, scope: 'user', isActive: false, createdAt: Date.now(), updatedAt: Date.now() }, { authority })
        break
      case 'replace':
        await store.saveTemplate({ ...target!.row, ...content! }, { expectedModuleKey: target!.row.moduleKey, authority })
        break
      case 'clone':
        await store.cloneTemplate(change.templateId, change.name, authority)
        break
      case 'activate':
      case 'restore-default':
        await store.setActive(change.templateId, { expectedModuleKey: target!.row.moduleKey, authority })
        break
      case 'delete':
        await store.deleteTemplate(change.templateId, authority)
        assertPromptAuthority(auth)
        if (await db.promptTemplates.get(change.templateId)) throw changed()
        return { deletedTemplateId: change.templateId, moduleKey: target!.row.moduleKey }
    }
  } catch (error) {
    if (auth.signal.aborted) throw mcpUnavailable()
    throw error
  }
  const actual = await recoverMcpPromptAssetChange(auth, operationId)
  if (!actual) throw new ProjectCopyError('/source_43f9d423597f3d5ca93a0878', 'The exact native prompt template acknowledgement could not be verified.')
  return actual
}

export type McpPromptAssetReview = Awaited<ReturnType<typeof previewMcpPromptAssetRead> | ReturnType<typeof previewMcpPromptAssetChange>>
