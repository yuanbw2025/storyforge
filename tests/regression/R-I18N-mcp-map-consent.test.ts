import { expect, it, vi } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { ProjectCopyFragment } from '../../src/i18n/project-copy-value'
import { atlasLayerLabels } from '../../src/i18n/atlas-copy'
import { ATLAS_LAYER_COPY } from '../../src/lib/world-map/atlas/layers'
import { readMcpMapView, reviewMcpMapViewChange } from '../../src/lib/storyforge-mcp/world-map-view'

const panel = vi.hoisted(() => {
  const apply = vi.fn()
  const renderer = {
    identity: {}, source: {}, prepare: () => apply,
    read: () => ({
      ready: true, kind: 'atlas', geometry: 'automatic', style: 'sketch', textScale: 1,
      symbols: 'ink', symbolsLoaded: true, artworkVisible: false, panels: {},
      availableLayers: ['terrain', 'roads'], layers: { terrain: true, roads: false },
      viewport: { x: 0, y: 0, zoom: 1, height: 720, width: 1280 },
    }),
  }
  return { apply, identity: {}, read: () => ({ nodeId: 12, mode: 'atlas', mapRevision: 'same', renderer }) }
})
vi.mock('../../src/lib/world-map/mounted-map-view', () => ({ findMountedMapView: () => panel }))
vi.mock('../../src/lib/storyforge-mcp/world-map', () => ({
  mapMcpRevision: () => 'same',
  readMcpMapNode: () => ({ id: 12, name: '地形底色 / {p0}' }),
}))
vi.mock('../../src/lib/storyforge-mcp/authorization', () => ({ assertMcpAuthorization: vi.fn() }))

it('renders the pending map changes in each language without acting or translating the map name', async () => {
  const auth = {} as Parameters<typeof readMcpMapView>[0]
  const owner = { scope: {} } as Parameters<typeof readMcpMapView>[1]
  const current = await readMcpMapView(auth, owner)
  const input = { requestKey: 'map-test', worldNodeId: 12, expectedViewRevision: current.viewRevision }
  const review = await reviewMcpMapViewChange(auth, owner, {
    ...input, change: { action: 'layer', layer: 'roads', visible: true },
  })
  const label = review.label
  const value = review.value
  if (!(value instanceof ProjectCopyFragment)) throw Error('Missing review message')
  const labels = new Set<string>()
  for (const lang of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(lang)
    const layers = atlasLayerLabels(lang)
    for (const [key, text] of Object.entries(ATLAS_LAYER_COPY)) {
      expect(text.formatNative(lang)).toBe(layers[key as keyof typeof layers])
    }
    labels.add(label.formatNative(lang))
    expect(review.proposed.formatNative(lang)).toContain(layers.roads)
    const display = value.formatNative(lang)
    expect(display.startsWith('地形底色 / {p0} · ')).toBe(true)
    expect(display).toContain(layers.terrain)
    expect(String(review.proposed)).toBe('显示图层 · 道路')
    expect((await readMcpMapView(auth, owner)).viewRevision).toBe(current.viewRevision)
  }
  expect(labels.size).toBe(6)
  expect(panel.apply).not.toHaveBeenCalled()
})
