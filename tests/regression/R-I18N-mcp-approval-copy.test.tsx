import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { InteractiveWorkReviewDetails } from '../../src/components/settings/mcp-approval/Interactive'
import { DeviceSection } from '../../src/components/settings/mcp-approval/DeviceSection'
import { ExtensionToolApproval } from '../../src/components/settings/mcp-approval/Extensions'
import { NarrativeReviewDetails } from '../../src/components/settings/mcp-approval/Narrative'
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
  const workspace = { name: 'storyforge_workspace_open', title: 'Open the chosen workspace' } as const
  for (const [locale, generate, remove, openWorkspace] of [
    ['zh-CN', '生成世界地图候选', '移除已保存的本机地图底图', '打开工作区页面'],
    ['en', generation.title, removal.title, workspace.title],
    ['fr', 'Générer une proposition de carte du monde', 'Supprimer le fond de carte enregistré localement', 'Ouvrir la page de l’espace de travail'],
    ['de', 'Einen Entwurf für die Weltkarte erzeugen', 'Die lokal gespeicherte Basiskarte entfernen', 'Arbeitsbereich öffnen'],
    ['it', 'Genera una proposta di mappa del mondo', 'Rimuovi la mappa di base salvata in locale', 'Apri la pagina dell’area di lavoro'],
    ['es', 'Generar una propuesta de mapa del mundo', 'Eliminar el mapa base guardado localmente', 'Abrir la página del espacio de trabajo'],
  ] as const) {
    await prepareLocale(locale)
    expect(approvalTitle(generation, locale)).toBe(generate)
    expect(approvalTitle(removal, locale)).toBe(remove)
    expect(approvalTitle(workspace, locale)).toBe(openWorkspace)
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

it('renders character disclosure and adoption titles in the selected language', async () => {
  const generation = { name: 'storyforge_character_generation_read', title: 'Read the exact native result' } as const
  const adoption = { name: 'storyforge_character_generation_change', title: 'Review the exact native change' } as const
  const before = structuredClone({ generation, adoption })
  for (const [locale, disclosure, decision] of [
    ['zh-CN', '披露新角色候选或模型原答', '确认新角色候选的编辑、采纳或拒绝'],
    ['en', generation.title, adoption.title],
    ['fr', 'Communiquer la proposition de nouveau personnage ou la réponse originale du modèle', 'Confirmer la modification, l’adoption ou le rejet de la proposition de nouveau personnage'],
    ['de', 'Den Entwurf für die neue Figur oder die Originalantwort des Modells offenlegen', 'Bearbeitung, Übernahme oder Ablehnung des Entwurfs für die neue Figur bestätigen'],
    ['it', 'Condividi la proposta di un nuovo personaggio o la risposta originale del modello', 'Conferma la modifica, l’adozione o il rifiuto della proposta di un nuovo personaggio'],
    ['es', 'Compartir la propuesta de un personaje nuevo o la respuesta original del modelo', 'Confirmar la edición, la adopción o el rechazo de la propuesta de un personaje nuevo'],
  ] as const) {
    await prepareLocale(locale)
    expect(approvalTitle(generation, locale)).toBe(disclosure)
    expect(approvalTitle(adoption, locale)).toBe(decision)
  }
  expect({ generation, adoption }).toEqual(before)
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

it('rerenders save deletion consequences, counts and author notes without changing the request', async () => {
  const approval: McpApproval = {
    name: 'storyforge_town_player_save_delete',
    operationId: 'localized-town-delete',
    title: 'Remove a town save',
    townPlayer: { title: 'Town', action: 'remove-save', day: 23, slot: 'noon', baseSequence: 8,
      branchCount: 7, digestCount: 13, messageCount: 42, note: '作者原文 {p0} — α' },
  }
  const original = structuredClone(approval)
  const container = document.createElement('div')
  const root = createRoot(container)
  function View() {
    const { lang } = useTranslation()
    return <InteractiveWorkReviewDetails approval={approval} zh={lang === 'zh-CN'} />
  }
  try {
    await act(async () => { await changeLanguage('zh-CN'); root.render(<View />) })
    for (const [locale, day, keep] of [
      ['zh-CN', '第 23 天', '删除存档后保留 7 个独立分支'],
      ['en', 'Day 23', 'Keep 7 independent branches after deleting the save'],
      ['fr', 'Jour 23', 'branches indépendantes (7)'],
      ['de', 'Tag 23', 'unabhängigen Zweige (7)'],
      ['it', 'Giorno 23', 'rami indipendenti (7)'],
      ['es', 'Día 23', 'ramas independientes (7)'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      for (const value of [day, keep, 'α', '作者原文 {p0}', '13', '42']) expect(container.textContent).toContain(value)
      expect(container.textContent).not.toContain('remove-save')
      expect(approval).toEqual(original)
    }
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
  }
})
