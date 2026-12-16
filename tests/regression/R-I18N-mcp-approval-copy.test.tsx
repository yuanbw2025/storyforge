import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { DeviceSection } from '../../src/components/settings/mcp-approval/DeviceSection'
import { ExtensionToolApproval } from '../../src/components/settings/mcp-approval/Extensions'
import { AtlasConsent, GeographyReview, LocationChangeReview, WorldPackageConsent } from '../../src/components/settings/mcp-approval/World'
import { approvalTitle } from '../../src/components/settings/mcp-approval/titles'
import { changeLanguage, prepareLocale, useTranslation } from '../../src/i18n'
import { atlasDisplayModeLabels } from '../../src/i18n/atlas-copy'
import type { McpApproval } from '../../src/lib/storyforge-mcp/application'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

it('keeps disclosure, retention and permanent deletion distinct in document and backup approvals', async () => {
  const candidate = { name: 'storyforge_document_import_candidate_read', title: 'Read a specific document import candidate' } as const
  const cancel = { name: 'storyforge_document_import_cancel', title: 'Cancel a document import and retain its evidence' } as const
  const remove = { name: 'storyforge_project_snapshot_delete', title: 'Delete the specifically approved backup snapshot' } as const
  for (const [locale, shared, retained, deleted] of [
    ['zh-CN', '向连接的客户端披露文档候选', '取消所选文档导入并保留原件', '永久删除指定备份快照'],
    ['en', candidate.title, cancel.title, remove.title],
    ['fr', 'Communiquer la proposition issue du document au client connecté', 'Annuler l’importation du document sélectionné et conserver le fichier original', 'Supprimer définitivement l’instantané de sauvegarde indiqué'],
    ['de', 'Den Dokumententwurf dem verbundenen Client offenlegen', 'Den ausgewählten Dokumentimport abbrechen und die Originaldatei behalten', 'Den angegebenen Sicherungsschnappschuss endgültig löschen'],
    ['it', 'Condividi la proposta tratta dal documento con il client connesso', 'Annulla l’importazione selezionata e conserva il file originale', 'Elimina definitivamente l’istantanea di backup indicata'],
    ['es', 'Compartir la propuesta extraída del documento con el cliente conectado', 'Cancelar la importación seleccionada y conservar el archivo original', 'Eliminar definitivamente la instantánea de copia de seguridad indicada'],
  ] as const) {
    await prepareLocale(locale)
    expect(approvalTitle(candidate, locale)).toBe(shared)
    expect(approvalTitle(cancel, locale)).toBe(retained)
    expect(approvalTitle(remove, locale)).toBe(deleted)
  }
}, 20_000)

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

it('localizes world sharing, place deletion and geography review without rewriting author evidence', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const releaseHash = 'b'.repeat(64)
  const sharing = {
    authorName: '作者甲', attribution: '原作者保留说明', license: 'CC-BY-4.0', releaseHash,
    contentWarnings: ['作者警告'],
    allowedUses: { 'world-remix': true, ttrpg: false, 'character-interaction': true, 'ai-town': false,
      'text-adventure': false, avg: true, 'text-open-world': false },
  } satisfies NonNullable<McpApproval['sharing']>
  const place = {
    action: 'remove', name: '白石桥', removedLocations: [{ id: 7, name: '北岸' }],
    links: [{ table: 'characters', recordId: 12, locationId: 7, name: '阿澜' }],
  } satisfies NonNullable<McpApproval['location']>
  const geography = {
    action: 'overview', title: '原世界', groupName: null, original: '原始地理描述', revised: '作者修订内容',
  } satisfies NonNullable<McpApproval['geography']>
  const before = structuredClone({ sharing, place, geography })
  const originalUrl = location.href
  history.replaceState(null, '', '/')
  try {
    await act(async () => {
      await changeLanguage('zh-CN')
      root.render(<><WorldPackageConsent declaration={sharing} /><LocationChangeReview location={place} />
        <GeographyReview geography={geography} /></>)
    })
    const hashCell = host.querySelector('code')
    for (const [locale, releaseLabel, placeAction, editableOverview] of [
      ['zh-CN', '发布版本校验', '删除地点子树', '确认保存内容'],
      ['en', 'Release hash', 'Remove location subtree', 'Content to save'],
      ['fr', 'Empreinte de la version publiée', 'Supprimer le lieu et ses sous-lieux', 'Contenu à enregistrer'],
      ['de', 'Hash der veröffentlichten Version', 'Ort und untergeordnete Orte löschen', 'Zu speichernder Inhalt'],
      ['it', 'Hash della versione pubblicata', 'Elimina il luogo e i suoi sottoluoghi', 'Contenuto da salvare'],
      ['es', 'Hash de la versión publicada', 'Eliminar la ubicación y sus ubicaciones subordinadas', 'Contenido que se guardará'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.textContent).toContain(releaseLabel + ' ' + releaseHash)
      expect(host.textContent).toContain(placeAction + ' · ' + place.name)
      expect(host.textContent).toContain(editableOverview)
      expect(host.textContent).toContain(sharing.contentWarnings[0])
      expect(host.textContent).toContain('#7 · 北岸')
      expect(host.textContent).toContain('#12 · 阿澜')
      expect(host.querySelector('code')).toBe(hashCell)
      expect(Array.from(host.querySelectorAll('pre'), node => node.textContent)).toEqual(['原始地理描述', '作者修订内容'])
    }
    expect({ sharing, place, geography }).toEqual(before)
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
