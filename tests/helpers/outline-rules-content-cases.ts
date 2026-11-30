import { outlineRulesErrorFixtureV1 } from './outline-rules-copilot-error-cases'
import { parseCharacterRevisionOutput } from '../../src/lib/story-planning/character-revision'

export function outlineRulesContentCasesV1() {
  const { snapshot } = outlineRulesErrorFixtureV1(), future = snapshot.revision.chapters[1], anchor = snapshot.revision.chapters[2], written = snapshot.revision.chapters[0]
  const valid = { outlineNodeId: future.outlineNodeId, proposedTitle: 'Future evidence', proposedSummary: 'Original future summary', reason: 'Original author reason' }
  const raw = { changeSummary: 'Original change', scopeSummary: 'Original scope',
    affectedWrittenChapters: [{ ordinal: 1001, title: '', severity: 'high', reason: 'Original reason', evidenceQuotes: [], recommendation: 'manual-review' }],
    immutableFacts: [], conflicts: [{ severity: 'high', source: '', title: '', reason: 'Original conflict', evidenceQuote: '' }],
    foreshadowSuggestions: [{ chapterOrdinal: 1001, title: '', suggestion: 'Original suggestion' }], mainPlotSuggestion: '', warnings: ['AUTHOR 原文 {key} $& e\u0301'],
    options: ['light', 'balanced', 'deep'].map(intensity => ({ id: intensity, intensity, label: '', summary: 'Original summary', risks: [], patches: [
      null, { ...valid, outlineNodeId: 999999 }, valid, valid,
      { ...valid, outlineNodeId: written.outlineNodeId },
      { ...valid, outlineNodeId: anchor.outlineNodeId, proposedTitle: 'Changed anchor' },
    ] })),
  }
  const authored = structuredClone(raw)
  authored.affectedWrittenChapters[0].title = '第1001章'; authored.conflicts[0].source = '未标注来源'; authored.conflicts[0].title = '未命名冲突'
  authored.foreshadowSuggestions[0].title = '第1001章'; authored.options[0].label = '轻量融入'
  return { snapshot, cases: [{ id: 'defaults-and-rejections', raw }, { id: 'missing-options', raw: { ...raw, options: raw.options.slice(0, 1) } }, { id: 'authored-lookalikes', raw: authored }],
    legacy: () => parseCharacterRevisionOutput(JSON.stringify(raw), snapshot.revision, snapshot.request) }
}
