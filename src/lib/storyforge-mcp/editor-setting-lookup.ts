import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { readEditorSettingLookup, searchEditorSettingLookup, type EditorSettingMatch } from '../editor/setting-lookup'
import { editorChapterWorldGroup } from '../outline/chapter-display'
import type { OutlineNode } from '../types'
import { parseEntryFields, parseFieldSchema, type CodexCategory } from '../types/codex'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { mcpUnavailable } from './authorization'
import { assertMcpNarrativeWorkbenchOwner, readMcpChapter } from './chapters'

type Search = McpToolArguments['storyforge_work_editor_settings_search']

function describeMatch(match: EditorSettingMatch, categories: CodexCategory[]) {
  const { id, type, name, summary, category, score } = match
  const identity = { id, type, name, summary, category, score }
  if (match.type === 'codex') {
    const definition = categories.find(row => row.id === match.data.categoryId)
    const values = parseEntryFields(match.data.fields)
    const fields = parseFieldSchema(definition?.fieldSchema || '').flatMap(field =>
      values[field.key] ? [{ key: field.key, label: field.label, value: values[field.key] }] : [])
    return { ...identity, description: match.data.description, fields }
  }
  if (match.type === 'character') {
    const { identity: role, personality, background, abilities } = match.data
    return { ...identity, role, personality, background, abilities }
  }
  return { ...identity, hints: match.data.node.hints, entry: match.data.entry }
}

export function prepareMcpEditorSettingLookup(owner: WorkspaceOwnershipResolution, args: Search) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return db.transaction('r', scopeTransactionTables(
    db.chapters, db.outlineNodes, db.worldGroups, db.codexEntries, db.codexCategories, db.characters, db.worldRulesProfiles,
  ), async () => {
    const { chapter, detail } = await readMcpChapter(owner, args)
    const project = await db.projects.get(owner.scope.projectId)
    if (!project || project.workspaceUid !== owner.project.workspaceUid) throw mcpUnavailable()
    const nodes = await readOwnedRows<OutlineNode>(owner.scope, 'outlineNodes', { owner: 'work' })
    const outline = nodes.find(row => row.id === chapter.outlineNodeId && row.type === 'chapter')
    if (!outline) throw mcpUnavailable()
    const worldGroupId = editorChapterWorldGroup(project.enableMultiWorld, outline, nodes)
    const worldGroup = worldGroupId === null ? undefined : await db.worldGroups.get(worldGroupId)
    if (worldGroupId !== null && (!worldGroup || !await assertRecordInScope(owner.scope, 'worldGroups', worldGroup, { owner: 'world' }))) {
      throw mcpUnavailable()
    }
    const lookup = await readEditorSettingLookup(owner.scope, worldGroupId)
    const tab = args.tab ?? 'all'
    const results = searchEditorSettingLookup(lookup, args.query, tab).map(result => describeMatch(result, lookup.codexCategories))
    const chapterTitle = outline.title || detail.title
    const content = { chapterId: args.chapterId, chapterTitle, worldGroupId, worldGroupName: worldGroup?.name,
      query: args.query, tab, results }
    return { content, hash: hashCanonicalValueInTransactionV1(content) }
  })
}
