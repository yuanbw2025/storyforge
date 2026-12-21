import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { NarrativeReviewDetails } from '../../src/components/settings/mcp-approval/Narrative'
import { changeLanguage, useTranslation } from '../../src/i18n'
import type { McpApproval } from '../../src/lib/storyforge-mcp/application'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

it('switches world-rule, cultivation, and history draft consent copy across all six languages', async () => {
  const approval: McpApproval = {
    operationId: 'narrative-approval',
    title: 'Review native records',
    name: 'storyforge_world_rules_remove',
    worldRules: {
      action: 'remove-node', title: '作者维度 e\u0301', recordId: 17,
      affected: [{ id: 'dimension.17.child', label: '作者子维度' }],
      before: '作者规则原文',
    },
    powerManual: {
      action: 'remove-stage', title: '作者境界', recordId: 28, stageId: 'stage.fixture',
      affected: [{ table: 'characters', id: 99, title: '作者角色', fields: ['cultivationStage'] }],
    },
    historyDraft: {
      action: 'create-keywords', worldGroupId: null,
      rows: [{ keyword: '作者的关键词' }], allowSameNames: true, existingNames: ['现有作者关键词'],
    },
  }
  const original = structuredClone(approval)
  function View() {
    const { lang } = useTranslation()
    return <NarrativeReviewDetails approval={approval} zh={lang === 'zh-CN'} />
  }
  const host = document.createElement('div')
  const root = createRoot(host)
  document.body.append(host)
  const originalUrl = location.href
  history.replaceState(null, '', '/')
  try {
    await act(async () => { await changeLanguage('zh-CN'); root.render(<View />) })
    for (const [locale, removeDimension, removeStage, createKeywords] of [
      ['zh-CN', '删除自定义维度及子维度', '删除境界', '从所选草稿新建正式关键词'],
      ['en', 'Remove the custom dimension and its children', 'Remove the stage', 'Create formal keywords from selected drafts'],
      ['fr', 'Supprimer la dimension personnalisée et ses sous-dimensions', 'Supprimer le palier', 'Créer des mots-clés définitifs à partir des brouillons sélectionnés'],
      ['de', 'Den benutzerdefinierten Regelbereich und seine Unterbereiche löschen', 'Die Kultivierungsstufe löschen', 'Verbindliche Stichwörter aus den ausgewählten Entwürfen erstellen'],
      ['it', 'Elimina la dimensione personalizzata e le sue sottodimensioni', 'Elimina lo stadio', 'Crea parole chiave definitive dalle bozze selezionate'],
      ['es', 'Eliminar la dimensión personalizada y sus subdimensiones', 'Eliminar la etapa de cultivo', 'Crear palabras clave definitivas a partir de los borradores seleccionados'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      for (const text of [removeDimension, removeStage, createKeywords, '作者维度 e\u0301',
        '作者规则原文', '作者子维度', 'stage.fixture', '作者角色', '作者的关键词', '#17', '#28', '#99']) {
        expect(host.textContent, locale).toContain(text)
      }
    }
    expect(approval).toEqual(original)
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    host.remove()
    history.replaceState(null, '', originalUrl)
  }
}, 20_000)
