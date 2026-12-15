import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import UsageStatsPage from '../../src/components/settings/UsageStatsPage'
import CloudBackupCard from '../../src/components/data/CloudBackupCard'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { useAIUsageStore } from '../../src/stores/ai-usage'
import { useGistStore } from '../../src/stores/gist'
import { exportToGist, prepareGistUpload } from '../../src/lib/export/gist-export'
import type { ProjectExportData } from '../../src/lib/export/json-export'
import type { AIUsageEntry } from '../../src/lib/ai/usage-log'

const languages = ['en','fr','de','it','es','zh-CN'] as const
const initialUsage = useAIUsageStore.getState(), initialBackup = useGistStore.getState()
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
const request = vi.fn<typeof fetch>()
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', request.mockReset().mockRejectedValue(new Error('Unexpected request')))
  await changeLanguage('en')
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  useAIUsageStore.setState(initialUsage, true)
  useGistStore.setState(initialBackup, true)
  await changeLanguage('zh-CN')
  vi.unstubAllGlobals()
})

it('changes all usage category captions and monetary formats without reloading or changing entries', async () => {
  const categories = ["chapter.content","chapter.test","outline.test","detail.test","worldview.test","story.timeline","story.test","rules.test","character.test","foreshadow.test","storyArc","state.extract","fact.extract","retrieval.embed","inventory","relation","scene.verify","agent.test","review","codex","summary","inspiration","world-group","import","reference","test","unknown"]
  const loadAll = vi.fn(async () => {})
  const entries: AIUsageEntry[] = categories.map((category, id) => ({
    id, timestamp: 1700000000000, category, provider: 'custom', model: 'test-model', taskKind: null,
    inputTokens: 1234, outputTokens: 2345, costUsd: 1.2345,
  }))
  const before = JSON.stringify(entries)
  const clearAll = vi.fn()
  useAIUsageStore.setState({ entries, loadAll, clearAll, loading: false })
  await act(async () => root.render(<DialogProvider><UsageStatsPage /></DialogProvider>))
  const clear = getProjectCopy().text('/source_209f7587cbc285a9e6a8176c', { p0: '' }).trim()
  await act(async () => [...host.querySelectorAll('button')].find(button => button.textContent?.trim() === clear)!.click())
  const dialog = host.querySelector('[role="dialog"]')!
  for (const locale of languages) {
    await act(async () => { await changeLanguage(locale) })
    expect(dialog.textContent).toContain(getProjectCopy(locale).text('/source_a88f21eb57ae4aa91a6d3e70'))
    expect([...dialog.querySelectorAll('button')].map(button => button.textContent)).toContain(getProjectCopy(locale).text('/source_90ab1d50464dd61089765332'))
    const rows = [...host.querySelectorAll('tbody tr')]
    expect(rows).toHaveLength(categories.length)
    const labels = rows.map(row => row.children[1].textContent)
    expect(new Set(labels).size).toBe(categories.length)
    if (locale === 'zh-CN') expect(labels[0]).toBe('正文生成')
    else expect(labels.join(' ')).not.toMatch(/\p{Script=Han}|\/source_/u)
    const price = new Intl.NumberFormat(locale, { style:'currency', currency:'USD', minimumFractionDigits:4, maximumFractionDigits:4 })
    expect(rows[0].textContent).toContain(price.format(1.2345))
    expect(rows[0].textContent).toContain((1234).toLocaleString(locale))
  }
  await act(async () => dialog.querySelector<HTMLButtonElement>('button[aria-label]')!.click())
  expect(clearAll).not.toHaveBeenCalled()
  expect(loadAll).toHaveBeenCalledTimes(1)
  expect(request).not.toHaveBeenCalled()
  expect(JSON.stringify(entries)).toBe(before)
}, 30000)

it('reprojects a Gist connection error and leaves the private backup payload unchanged', async () => {
  useGistStore.setState({pat:null, username:null, error:null, errorCause:undefined})
  await act(async () => root.render(<DialogProvider><CloudBackupCard projectId={1} /></DialogProvider>))
  await act(async () => { await useGistStore.getState().backupProject(1) })
  for (const locale of languages) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.textContent).toContain(getProjectCopy().text('/source_38678f3729484b1be66ba6be'))
  }
  expect(request).not.toHaveBeenCalled()
  const project = {name: '作者原文 {p0} $&'}
  const data = {project, works:[{title:'作者书名'}]} as ProjectExportData
  request.mockResolvedValueOnce(Response.json({ id:'test', html_url:'mock' }))
  await exportToGist(prepareGistUpload(data), {pat:'test'}, 'en')
  const body = JSON.parse(String(request.mock.calls[0][1]?.body))
  expect(body.public).toBe(false)
  expect(body.description).toContain('StoryForge backup — ' + project.name)
  expect(body.files['storyforge-作者原文-{p0}-$&.json'].content).toBe(JSON.stringify(data, null, 2))
  request.mockResolvedValueOnce(new Response(null, {status:503}))
  await act(async () => { useGistStore.setState({pat:'test'}) })
  await act(async () => { await changeLanguage('en') })
  const restore = [...host.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Restore from the cloud')
  expect(restore).toBeDefined()
  await act(async () => restore!.click())
  expect(host.textContent).toContain('GitHub API error 503')
  await act(async () => { await changeLanguage('de') })
  expect(host.textContent).toContain(getProjectCopy().text('/source_ddfd8b80076a7d18a5eb2b09', {p0:'503'}))
  expect(request).toHaveBeenCalledTimes(2)
}, 30000)
