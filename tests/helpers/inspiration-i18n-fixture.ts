import core from '../fixtures/i18n/core-runtime-legacy-v1.json'
import preparation from '../fixtures/i18n/inspiration-preparation-runtime-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import type { AIConfig, PromptTemplate } from '../../src/lib/types'
import type { InspirationResultMode, InspirationVersion } from '../../src/lib/types/inspiration-workspace'
import { isInspirationPreparationMode } from '../../src/lib/inspiration/preparation'

export const INSPIRATION_I18N_CLOCK = core.clock
export const INSPIRATION_I18N_MODES = ['single', 'multiworld', 'organize', 'compare', 'deepen', 'position-open', 'position-defined'] as const
export const INSPIRATION_I18N_TEMPLATES = [
  ...core.templates.filter(row => row.moduleKey.startsWith('inspiration.')),
  ...preparation.templates.map((row, index) => ({ ...row, id: 500 + index })),
] as PromptTemplate[]

export function inspirationFixtureResultV1(mode: InspirationResultMode, stem = 'A courier follows a letter addressed to a future city.') {
  if (isInspirationPreparationMode(mode)) return {
    summary: stem, authorMaterial: `${stem} Material`,
    proposals: Array.from({ length: mode === 'compare' || mode === 'position-open' ? 2 : 1 }, (_, index) => ({ title: `${stem} Title ${index + 1}`, content: `${stem} Content ${index + 1}` })),
    openQuestions: [],
  }
  const storyCore = { logline: stem, theme: '', centralConflict: '', plotPattern: '', mainPlot: '' }
  return mode === 'multiworld' ? { storyCore, worlds: [{ name: 'Harbor', type: 'primary', worldOrigin: stem }], characters: [] }
    : { worldview: { worldOrigin: stem }, history: { overview: '' }, storyCore, characters: [] }
}

function stringLeaves(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(stringLeaves)
  return value && typeof value === 'object' ? Object.values(value).flatMap(stringLeaves) : []
}

export async function restoreInspirationI18NFixtureV1(mode: InspirationResultMode, history = false) {
  const row = core.cases.find(row => row.kind === (mode === 'multiworld' ? 'inspiration-multi' : 'inspiration-single'))!
  await db.delete(); await db.open()
  for (const [name, records] of Object.entries(row.tables)) if (records) await db.table(name).bulkAdd(structuredClone(records))
  usePromptStore.setState({ templates: structuredClone(INSPIRATION_I18N_TEMPLATES), loaded: true })
  useAIConfigStore.setState({ config: structuredClone(core.config) as AIConfig, presets: [], taskRoutes: {} })
  const versions: InspirationVersion[] = []
  const historicalLeaves: string[] = []
  if (history) {
    const result = inspirationFixtureResultV1(mode, 'Historical model 原文 {history}')
    historicalLeaves.push(...stringLeaves(result))
    versions.push({ id: 'parent', parentVersionId: null, mode, fragmentIds: ['selected'], resultJson: JSON.stringify(result), createdAt: 1 })
    if (mode === 'deepen' || mode === 'position-defined') {
      const result = { summary: 'Historical comparison 原文', authorMaterial: 'Historical author 原文',
        proposals: [{ title: 'Direction A', content: 'MUST_NOT_MERGE_DIRECTION_A' }, { title: 'Selected direction 原文', content: 'Selected content 原文' }], openQuestions: [] }
      historicalLeaves.push(...stringLeaves(result))
      versions.push({ id: 'comparison', parentVersionId: null, mode: mode === 'deepen' ? 'compare' : 'position-open', fragmentIds: ['selected'], resultJson: JSON.stringify(result), createdAt: 2 })
    }
    const workspace = (await db.inspirationWorkspaces.toArray())[0]!
    await db.inspirationWorkspaces.update(workspace.id!, { versions: JSON.stringify(versions) })
  }
  return { row, historicalLeaves, versions, rawAuthorLeaves: [
    'Author request 原文 {request} 😀', 'Author work 原文 {work}', 'Original inspiration 原文 {fragment}', 'Author label 原文',
  ] }
}

export const inspirationTablesSnapshotV1 = () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
