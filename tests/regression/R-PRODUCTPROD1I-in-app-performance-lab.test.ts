import { describe, expect, it, vi } from 'vitest'
import { changeLanguage, getLang, setLang } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { collectBrowserPerformanceSamplesV1, runInAppBrowserPerformanceLabV1 } from '../../src/lib/product-production/in-app-browser-performance-lab'

vi.mock('../../src/lib/workspace/scope', () => ({
  resolveScope: ({ scope }: { scope: unknown }) => scope, assertRecordInScope: () => true,
}))
vi.mock('../../src/lib/db/schema', () => ({
  db: {
    productBuilds: { get: () => ({ id: 1, status: 'preview-ready', packageHash: 'p', previewHash: 'h' }) },
    productBuildArtifacts: { where: () => ({ equals: () => ({ toArray: () => [] }) }) },
  },
}))
vi.mock('../../src/lib/product-production/preview-manifest', () => ({
  verifyProductBuildPreviewManifestV1: () => ({
    packageHash: 'p', previewHash: 'h',
    runtimePackage: { narrative: { nodes: [{}, { title: '场景 {p0} / café' }] } },
  }),
}))
vi.mock('../../src/lib/product-production/first-interactive-resources', () => ({
  createProductFirstInteractiveResourcePlanV1: () => ({}),
}))
vi.mock('../../src/lib/product-production/media-resolver', () => ({
  createBuildProductMediaResolver: () => ({ preload: () => ({ failures: [] }), dispose: () => {} }),
}))

describe('R-PRODUCTPROD-1I · in-app browser performance lab', () => {
  it('switches only the software labels during warmup, without advancing the scene', async () => {
    const original = getLang()
    const locales = ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const
    const host = document.createElement('div')
    const controller = new AbortController()
    let reachedStage = false
    try {
      for (const locale of locales) await changeLanguage(locale)
      await expect(runInAppBrowserPerformanceLabV1({
        scope: { projectId: 1, worldId: 1, workId: 1 }, productBuildId: 1,
        host, signal: controller.signal,
        onProgress: progress => {
          if (progress.phase !== 'warmup') return
          reachedStage = true
          const stage = host.querySelector('section')!
          const button = stage.querySelector('button')!
          const label = stage.querySelector('strong')!
          for (const locale of locales) {
            setLang(locale)
            const copy = getProjectCopy(locale)
            expect(stage.getAttribute('aria-label')).toBe(copy.text('/source_e62b0c974cd12fbd6880dfcb'))
            expect(button.textContent).toBe(copy.text('/source_598577b4d418741be7c90c6a'))
            expect(stage.dataset.sceneIndex).toBe('1')
            expect(label.textContent).toBe('场景 {p0} / café')
            button.click()
            expect(label.textContent).toBe(copy.text('/source_9b786f6033bdc4892eab34e5', { p0: 1 }))
            button.click()
          }
          controller.abort()
        },
      })).rejects.toMatchObject({ name: 'AbortError' })
      expect(reachedStage).toBe(true)
      expect(host.childElementCount).toBe(0)
    } finally {
      await changeLanguage(original)
    }
  }, 30000)

  it('先满足最小延迟样本，再按真实经过时间采集长期内存序列', async () => {
    let now = 0
    let transition = 0
    const result = await collectBrowserPerformanceSamplesV1({
      durationMs: 100, latencySampleIntervalMs: 25, memorySampleIntervalMs: 40,
      minimumLatencySamples: 2, signal: new AbortController().signal,
      now: () => now,
      wait: async durationMs => { now += durationMs },
      measureTransition: async () => ({ sceneLatencyMs: 30 + transition++, inputLatencyMs: 10 }),
      readHeapBytes: async () => 1024 + now,
    })
    expect(result.cachedSceneLatenciesMs.length).toBeGreaterThanOrEqual(6)
    expect(result.choiceInputLatenciesMs).toHaveLength(result.cachedSceneLatenciesMs.length)
    expect(result.memorySamples.map(sample => sample.elapsedMs)).toEqual([0, 50, 100])
  })

  it('用户停止后立即 fail closed，不返回可写入的测量', async () => {
    const controller = new AbortController()
    controller.abort('author-stop')
    await expect(collectBrowserPerformanceSamplesV1({
      durationMs: 100, latencySampleIntervalMs: 25, memorySampleIntervalMs: 40,
      minimumLatencySamples: 2, signal: controller.signal,
      now: () => 0, wait: async () => undefined,
      measureTransition: async () => ({ sceneLatencyMs: 1, inputLatencyMs: 1 }),
      readHeapBytes: async () => 1,
    })).rejects.toMatchObject({ name: 'AbortError' })
  })
})
