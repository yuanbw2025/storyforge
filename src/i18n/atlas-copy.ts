import type { AtlasLayers } from '../lib/world-map/atlas/layers'
import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'

export function atlasLayerLabels(locale: LangCode): Record<keyof AtlasLayers, string> {
  const copy = readPreparedProjectCopy(locale)
  return {
    terrain: copy.text('/source_385f69336f1d3365bc0c0a27'),
    coastlines: copy.text('/source_037369f94b5643be466b8d3a'),
    mountains: copy.text('/source_d19bb456981e03722f5c7c23'),
    forests: copy.text('/source_ebeb69e5919758d02205f8eb'),
    rivers: copy.text('/source_e28da30a4b861361688fae9c'),
    roads: copy.text('/source_a44c7ba211320a43e426a379'),
    borders: copy.text('/source_0ed7a68bdf78f3137ebbb840'),
    provinces: copy.text('/source_d3f458378bfae5dae87e0fb1'),
    burgIcons: copy.text('/source_edb43ddca9ff3decf4454d81'),
    fortresses: copy.text('/source_ba990a798fb5d514ea9df742'),
    walls: copy.text('/source_4f925571c92e5595a587fa3d'),
    passages: copy.text('/source_1f6bfe122f421cc192b291c8'),
    rifts: copy.text('/source_5866a31c54ff2d803ad6ef4c'),
    waterBodies: copy.text('/source_c2603db9ad14d0463d2956d2'),
    stateLabels: copy.text('/source_559301786f083a15a59a67ad'),
    burgLabels: copy.text('/source_c06084f228f8d86eebfb5f04'),
    scaleBar: copy.text('/source_3b308313144c1bbaf261e2ff'),
    vignette: copy.text('/source_da89443e202bc4778ed34de4'),
  }
}

export function atlasStyleLabels(locale: LangCode) {
  const copy = readPreparedProjectCopy(locale)
  return {
    sketch: copy.text('/source_b7dabfed31b6deca5233464e'),
    illustrated: copy.text('/source_5f408e73067b64a55b399ea0'),
    painted: copy.text('/source_021dc95517e57b5b2bb63c6c'),
  }
}

export function atlasSymbolLabels(locale: LangCode) {
  const copy = readPreparedProjectCopy(locale)
  return {
    watercolor: copy.text('/source_7fc8650c2eaaee604d8ce495'),
    ink: copy.text('/source_aa773f31b0ce1848b0489eb6'),
  }
}

export function atlasDisplayModeLabels(locale: LangCode) {
  const copy = readPreparedProjectCopy(locale)
  return {
    procedural: copy.text('/source_b8051b5651415185aef75a74'),
    artwork: copy.text('/source_ceb73a3a0d7cccbbc2848d5f'),
  }
}
