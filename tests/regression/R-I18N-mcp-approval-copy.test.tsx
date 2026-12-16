import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { DeviceSection } from '../../src/components/settings/mcp-approval/DeviceSection'
import { ExtensionToolApproval } from '../../src/components/settings/mcp-approval/Extensions'
import { NarrativeReviewDetails } from '../../src/components/settings/mcp-approval/Narrative'
import { AtlasConsent } from '../../src/components/settings/mcp-approval/World'
import { approvalTitle } from '../../src/components/settings/mcp-approval/titles'
import { changeLanguage, prepareLocale, useTranslation } from '../../src/i18n'
import { atlasDisplayModeLabels } from '../../src/i18n/atlas-copy'
import type { McpApproval } from '../../src/lib/storyforge-mcp/application'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

it('localizes the native atlas approval while preserving the exact artwork and layer settings', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const atlas = {
    style: 'sketch', symbols: 'watercolor', geometry: 'saved-reference',
    layers: { rivers: true, roads: false }, textScale: 1.2, artworkState: 'stale', artHash: 'a'.repeat(64),
  } satisfies NonNullable<McpApproval['atlas']>
  const identity = JSON.stringify(atlas)
  const originalUrl = location.href
  history.replaceState(null, '', '/')
  try {
    await act(async () => { await changeLanguage('zh-CN'); root.render(<AtlasConsent atlas={atlas} />) })
    const hashCell = host.querySelector('code')
    for (const [locale, symbols, size, mode] of [
      ['zh-CN', '水彩图标', '地图文字大小', '程序绘制'],
      ['en', 'Watercolor symbols', 'Label size', 'Procedural rendering'],
      ['fr', 'Symboles à l’aquarelle', 'Taille des libellés', 'Rendu procédural'],
      ['de', 'Aquarellsymbole', 'Beschriftungsgröße', 'Prozedurales Rendering'],
      ['it', 'Simboli ad acquerello', 'Dimensione delle etichette', 'Resa procedurale'],
      ['es', 'Símbolos de acuarela', 'Tamaño de las etiquetas', 'Renderizado procedimental'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.textContent).toContain(symbols)
      expect(host.textContent).toContain(size + ' · 120%')
      expect(host.querySelectorAll('li')).toHaveLength(2)
      expect(host.querySelector('code')).toBe(hashCell)
      expect(hashCell?.textContent).toBe(atlas.artHash)
      expect(atlasDisplayModeLabels(locale).procedural).toBe(mode)
      if (locale !== 'zh-CN') expect(host.textContent).not.toMatch(/\p{Script=Han}|\/source_/u)
    }
    expect(JSON.stringify(atlas)).toBe(identity)
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    host.remove()
    history.replaceState(null, '', originalUrl)
  }
}, 20_000)

it('localizes map approval titles while retaining the active English operation and existing fallbacks', async () => {
  const generation = { name: 'storyforge_world_map_generate', title: 'Generate the map for the selected world' } as const
  const removal = { name: 'storyforge_world_map_paint_remove', title: 'Remove artwork from the active atlas' } as const
  const unrelated = { name: 'storyforge_workspace_open', title: 'Open the chosen workspace' } as const
  for (const [locale, generate, remove] of [
    ['zh-CN', '生成世界地图候选', '移除已保存的本机地图底图'],
    ['en', generation.title, removal.title],
    ['fr', 'Générer une proposition de carte du monde', 'Supprimer le fond de carte enregistré localement'],
    ['de', 'Einen Entwurf für die Weltkarte erzeugen', 'Die lokal gespeicherte Basiskarte entfernen'],
    ['it', 'Genera una proposta di mappa del mondo', 'Rimuovi la mappa di base salvata in locale'],
    ['es', 'Generar una propuesta de mapa del mundo', 'Eliminar el mapa base guardado localmente'],
  ] as const) {
    await prepareLocale(locale)
    expect(approvalTitle(generation, locale)).toBe(generate)
    expect(approvalTitle(removal, locale)).toBe(remove)
    expect(approvalTitle(unrelated, locale)).toBe(locale === 'zh-CN' ? '打开工作区页面' : unrelated.title)
  }
})

it('localizes a pending foreshadowing decision and keeps its original evidence', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const originalUrl = location.href
  const approval: McpApproval = {
    name: 'storyforge_work_foreshadow_candidate_decide',
    operationId: 'localized-foreshadow-decision',
    title: 'Review foreshadowing suggestions',
    foreshadowSuggestion: {
      title: '作者原始标题',
      sources: ['confirmed:chapter-2'],
      decision: 'reject',
      rows: [{ sourceId: 13, authorText: '待核伏笔' }],
    },
  }
  const original = structuredClone(approval)
  function View() {
    const { lang } = useTranslation()
    return <NarrativeReviewDetails approval={approval} zh={lang === 'zh-CN'} />
  }

  history.replaceState(null, '', '/')
  try {
    await act(async () => { await changeLanguage('zh-CN'); root.render(<View />) })
    const evidence = host.querySelector('pre')
    for (const [locale, source, decision] of [
      ['zh-CN', '本次读取的登记来源', '拒绝本批伏笔建议。'],
      ['en', 'Registered sources for this request', 'Reject this batch of suggestions.'],
      ['fr', 'Sources enregistrées lues pour cette demande', 'Rejeter ce lot de suggestions de préparation narrative.'],
      ['de', 'Für diese Anfrage gelesene registrierte Quellen', 'Diese Gruppe von Vorschlägen zur Vorausdeutung ablehnen.'],
      ['it', 'Fonti registrate lette per questa richiesta', 'Rifiuta questo gruppo di suggerimenti di anticipazione narrativa.'],
      ['es', 'Fuentes registradas consultadas para esta solicitud', 'Rechazar este lote de sugerencias de anticipación narrativa.'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.textContent).toContain(source + ' · confirmed:chapter-2')
      expect(host.textContent).toContain(decision)
      expect(host.textContent).toContain('作者原始标题')
      expect(host.querySelector('pre')).toBe(evidence)
      expect(evidence?.textContent).toBe(JSON.stringify(approval.foreshadowSuggestion?.rows, null, 2))
    }
    expect(approval).toEqual(original)
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    host.remove()
    history.replaceState(null, '', originalUrl)
  }
}, 20_000)

it('uses the selected language for the approved run label and keeps the candidate identity intact', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const originalUrl = location.href
  const operationHash = 'a'.repeat(64)
  const authorProfile = '作者原文 / style profile {literal}'
  const styleDigest = 'b'.repeat(64)
  const approval: McpApproval = {
    name: 'storyforge_worldview_candidate_adopt',
    operationId: 'localized-approval-fixture',
    title: 'Candidate',
    candidate: { runId: 42, hash: operationHash },
    styleLearning: { action: 'adopt', digest: styleDigest, profile: authorProfile },
  }
  const setExperimentEnabled = vi.fn()
  const setReferenceRightsConfirmed = vi.fn()
  const attachmentHash = 'c'.repeat(64)
  const extensionReview: Extract<NonNullable<McpApproval['extensionTool']>, {kind: 'read'}> = {
    kind: 'read', owner: 'work', runId: 73, createdAt: Date.parse('2026-12-16T00:00:00Z'),
    pluginId: 'fixture-plugin', packageDigest: 'a'.repeat(64), connectorId: 'fixture-connector',
    connectorTitle: 'Fixture connector', tool: 'read', status: 'completed', sequence: 3,
    callHash: 'b'.repeat(64), receiptHash: null, hasResult: true, historicalOnly: false,
    pendingRemoteTask: false, remoteStatus: null, size: 8, sha256: attachmentHash,
    preview: '{"x":42}', previewTruncated: false,
  }

  function View() {
    const { lang } = useTranslation()
    return <><section aria-label="Device"><DeviceSection approval={approval} zh={lang === 'zh-CN'} experimentEnabled={false}
      setExperimentEnabled={setExperimentEnabled} referenceRightsConfirmed={false}
      setReferenceRightsConfirmed={setReferenceRightsConfirmed} /></section>
    <section aria-label="Extension"><ExtensionToolApproval review={extensionReview} zh={lang === 'zh-CN'} /></section></>
  }

  history.replaceState(null, '', '/')
  try {
    await act(async () => { await changeLanguage('zh-CN'); root.render(<View />) })
    const device = host.querySelector('[aria-label="Device"]')
    const extension = host.querySelector('[aria-label="Extension"]')
    const hashCell = device?.querySelector('code')
    expect(hashCell?.textContent).toBe(operationHash)
    for (const [locale, label, size, styleAction] of [
      ['zh-CN', '运行 #42', '8 字节', '将此候选采纳为当前作品的文风画像'],
      ['en', 'Run #42', '8 bytes', 'Adopt this style profile for the active work'],
      ['fr', 'Exécution nº 42', '8 octets', 'Adopter ce profil stylistique pour l’œuvre active'],
      ['de', 'Ausführung Nr. 42', '8 Byte', 'Dieses Stilprofil für das aktive Werk übernehmen'],
      ['it', 'Esecuzione n. 42', '8 byte', 'Adotta questo profilo stilistico per l’opera attiva'],
      ['es', 'Ejecución n.º 42', '8 bytes', 'Adoptar este perfil de estilo para la obra activa'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(device?.textContent).toContain(styleAction)
      expect(device?.querySelector('pre')?.textContent).toBe(authorProfile)
      expect(Array.from(device?.querySelectorAll('code') ?? []).some(node => node.textContent === styleDigest)).toBe(true)
      expect(hashCell?.parentElement?.textContent).toBe(label + ' · ' + operationHash)
      expect(device?.querySelector('code')).toBe(hashCell)
      expect(extension?.textContent).toContain('73 · ' + size + ' · SHA-256 ' + attachmentHash)
      expect(extension?.querySelector('pre')?.textContent).toBe(extensionReview.preview)
    }
    expect(approval.candidate).toEqual({ runId: 42, hash: operationHash })
    expect(setExperimentEnabled).not.toHaveBeenCalled()
    expect(setReferenceRightsConfirmed).not.toHaveBeenCalled()
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    host.remove()
    history.replaceState(null, '', originalUrl)
  }
})
