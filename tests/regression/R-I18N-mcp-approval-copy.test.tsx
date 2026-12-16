import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { DeviceSection } from '../../src/components/settings/mcp-approval/DeviceSection'
import { changeLanguage, useTranslation } from '../../src/i18n'
import type { McpApproval } from '../../src/lib/storyforge-mcp/application'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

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

  function View() {
    const { lang } = useTranslation()
    return <DeviceSection approval={approval} zh={lang === 'zh-CN'} experimentEnabled={false}
      setExperimentEnabled={setExperimentEnabled} referenceRightsConfirmed={false}
      setReferenceRightsConfirmed={setReferenceRightsConfirmed} />
  }

  history.replaceState(null, '', '/')
  try {
    await act(async () => { await changeLanguage('zh-CN'); root.render(<View />) })
    const hashCell = host.querySelector('code')
    expect(hashCell?.textContent).toBe(operationHash)
    for (const [locale, label] of [
      ['zh-CN', '运行 #42'], ['en', 'Run #42'], ['fr', 'Exécution nº 42'],
      ['de', 'Ausführung Nr. 42'], ['it', 'Esecuzione n. 42'], ['es', 'Ejecución n.º 42'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.textContent).toBe(label + ' · ' + operationHash)
      expect(host.querySelector('code')).toBe(hashCell)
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
