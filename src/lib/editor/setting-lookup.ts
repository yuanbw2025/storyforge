import type { Character, WorkspaceScope, WorldRulesProfile } from '../types'
import type { CodexEntry, CodexCategory } from '../types/codex'
import { parseEntryFields } from '../types/codex'
import type { WorldRuleNodeDef } from '../types/world-rules'
import type { LangCode } from '../../i18n/catalog'
import { characterAxesSummary } from '../../i18n/character-ui'
import { codexCategoryDisplayName } from '../../i18n/codex-ui'
import { worldRuleTreePresentation } from '../../i18n/world-rules-ui'
import { editorUiTextV1 } from '../../i18n/editor-ui'
import { scoreCodexEntry } from '../codex/search'
import { readOwnedRows } from '../workspace/scope'

export type EditorSettingMatch = { name: string; summary: string; category?: string; icon?: string; score: number } & (
  { type: 'codex'; id: number; data: CodexEntry }
  | { type: 'character'; id: number; data: Character }
  | { type: 'worldRule'; id: string; data: { node: WorldRuleNodeDef;
    entry?: { historicalAnchors: string; fictionalAdaptations: string; priority: string } } }
)

export type EditorSettingLookupTab = 'all' | 'codex' | 'character' | 'worldRule'

export async function readEditorSettingLookup(scope: WorkspaceScope, worldGroupId: number | null) {
  const [entries, codexCategories, chars, rules] = await Promise.all([
    readOwnedRows<CodexEntry>(scope, 'codexEntries'), readOwnedRows<CodexCategory>(scope, 'codexCategories'),
    readOwnedRows<Character>(scope, 'characters'), readOwnedRows<WorldRulesProfile>(scope, 'worldRulesProfiles'),
  ])
  return {
    codexEntries: entries.filter(entry => (entry.worldGroupId ?? null) === worldGroupId),
    codexCategories,
    characters: chars.filter(char => worldGroupId == null || char.homeWorldGroupId == null || char.homeWorldGroupId === worldGroupId),
    worldRulesProfile: rules.find(rule => (rule.worldGroupId ?? null) === worldGroupId) ?? null,
  }
}

export function searchEditorSettingLookup(
  source: Awaited<ReturnType<typeof readEditorSettingLookup>>, query: string, activeTab: EditorSettingLookupTab,
  locale: LangCode = 'zh-CN',
): EditorSettingMatch[] {
  const { codexEntries, codexCategories, characters, worldRulesProfile } = source
  if (!query.trim()) return []

  const q = query.trim()
  const allResults: EditorSettingMatch[] = []

  if (activeTab === 'all' || activeTab === 'codex') {
    for (const entry of codexEntries) {
      const category = codexCategories.find(c => c.id === entry.categoryId)
      const fields = parseEntryFields(entry.fields)
      const fieldsText = Object.values(fields).join(' ')
      const score = scoreCodexEntry(entry.name, entry.summary, fieldsText, q)
      if (score > 0) {
        allResults.push({
          type: 'codex',
          id: entry.id!,
          name: entry.name,
          summary: entry.summary,
          category: category && codexCategoryDisplayName(locale, category),
          icon: category?.icon,
          score,
          data: entry,
        })
      }
    }
  }

  if (activeTab === 'all' || activeTab === 'character') {
    for (const char of characters) {
      const score = scoreCodexEntry(
        char.name,
        char.shortDescription || '',
        `${characterAxesSummary(locale, char)} ${char.personality || ''} ${char.background || ''}`,
        q,
      )
      if (score > 0) {
        allResults.push({
          type: 'character',
          id: char.id!,
          name: char.name,
          summary: char.shortDescription || editorUiTextV1(locale, 'SettingLookupPanel_5ad78db2'),
          category: characterAxesSummary(locale, char),
          icon: '👤',
          score,
          data: char,
        })
      }
    }
  }

  if (activeTab === 'all' || activeTab === 'worldRule') {
    const traverseTree = (nodes: WorldRuleNodeDef[], parentLabel?: string) => {
      for (const node of nodes) {
        const entry = worldRulesProfile?.entries[node.id]
        const content = entry
          ? `${entry.historicalAnchors} ${entry.fictionalAdaptations}`
          : node.label + (node.hints?.join(' ') || '')
        const score = scoreCodexEntry(node.label, content, '', q)
        if (score > 0) {
          allResults.push({
            type: 'worldRule',
            id: node.id,
            name: node.label,
            summary: entry
              ? (entry.historicalAnchors || entry.fictionalAdaptations).slice(0, 100) +
                ((entry.historicalAnchors || entry.fictionalAdaptations).length > 100 ? '...' : '')
              : editorUiTextV1(locale, 'SettingLookupPanel_5b44f69c'),
            category: parentLabel || editorUiTextV1(locale, 'SettingLookupPanel_649f4ef4'),
            icon: node.icon || '📜',
            score,
            data: {
              node,
              entry: entry
                ? {
                    historicalAnchors: entry.historicalAnchors,
                    fictionalAdaptations: entry.fictionalAdaptations,
                    priority: entry.priority,
                  }
                : undefined,
            },
          })
        }
        if (node.children) {
          traverseTree(node.children, node.label)
        }
      }
    }
    traverseTree(worldRuleTreePresentation(locale))
  }

  return allResults.sort((a, b) => b.score - a.score).slice(0, 20)
}
