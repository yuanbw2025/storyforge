import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { DeviceSection } from '../../src/components/settings/mcp-approval/DeviceSection'
import { ExtensionToolApproval } from '../../src/components/settings/mcp-approval/Extensions'
import { approvalTitle } from '../../src/components/settings/mcp-approval/titles'
import { changeLanguage, prepareLocale, useTranslation } from '../../src/i18n'
import type { McpApproval } from '../../src/lib/storyforge-mcp/application'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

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
  const approval: McpApproval = {
    name: 'storyforge_worldview_candidate_adopt',
    operationId: 'localized-approval-fixture',
    title: 'Candidate',
    candidate: { runId: 42, hash: operationHash },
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
    for (const [locale, label, size] of [
      ['zh-CN', '运行 #42', '8 字节'], ['en', 'Run #42', '8 bytes'], ['fr', 'Exécution nº 42', '8 octets'],
      ['de', 'Ausführung Nr. 42', '8 Byte'], ['it', 'Esecuzione n. 42', '8 byte'], ['es', 'Ejecución n.º 42', '8 bytes'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(device?.textContent).toBe(label + ' · ' + operationHash)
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
