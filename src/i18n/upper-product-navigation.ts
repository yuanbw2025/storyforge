import { getProjectCopy } from './project-copy-browser'
import { AVG_PRIMARY_NAV } from '../components/avg/navigation'
import { TTRPG_PRIMARY } from '../components/ttrpg/author-navigation'
import { TOWN_PRIMARY } from '../components/ai-town/author-navigation'

export type UpperProductNavigation = 'avg' | 'ttrpg' | 'ai-town'

/** Only compiled display captions are translated; routes and phase identities stay canonical. */
export function getUpperProductNavigation(product: UpperProductNavigation) {
  const copy = getProjectCopy()
  const captions = ({
    "avg": () => ({
      pages: {
        "library": copy.text("/source_197e5c77e1772f15174523ba"),
        "source": copy.text("/source_dc56e026267bb90e51406c01"),
        "vision": copy.text("/source_7a593ee9ab4b90bfce2e4627"),
        "routes": copy.text("/source_77c1e837b2d4540a6c902fd1"),
        "agent": copy.text("/source_443cf6466103a01ce0a197c1"),
        "confirm": copy.text("/source_438e4478a1ab97c4b3a373df"),
        "production": copy.text("/source_302fec0986021a56f99b1e7f"),
        "narrative": copy.text("/source_35febc8faaac36b0bc3f61c2"),
        "variables": copy.text("/source_48a7123d1ee88cbac9ade46d"),
        "visual": copy.text("/source_836f47b1d1a720a03c2b697b"),
        "audio": copy.text("/source_eb29f635a6222afd1454f2a9"),
        "media-all": copy.text("/source_9eedd5faf6ec5ab0a79b6966"),
        "review": copy.text("/source_50da614d23927ffb5fa34b9c"),
        "release": copy.text("/source_c77c2f9499c90c0156947b22"),
        "play": copy.text("/source_d995b7916f430150dc8a33de"),
        "history": copy.text("/source_54de06422a8fc823754c8726"),
      },
      primary: {
        "library": copy.text("/source_197e5c77e1772f15174523ba"),
        "source": copy.text("/source_dc56e026267bb90e51406c01"),
        "workbench": copy.text("/source_2ec04d8e0c414b36c0a1ae69"),
        "release": copy.text("/source_c77c2f9499c90c0156947b22"),
        "player": copy.text("/source_d76bb5d96f507128202c36ea"),
      },
      groups: {
        "vision": copy.text("/source_eb2abcf36e3e4fdf9d567536"),
        "production": copy.text("/source_8d73294ecce98d31f02580f6"),
      },
    }),
    "ttrpg": () => ({
      pages: {
        "instruction": copy.text("/source_9ed2ebfd4b78fcd904ea9cd7"),
        "vision": copy.text("/source_5fbef4cd008dd454fe0218da"),
        "rules": copy.text("/source_c2c7692fccaf13c613b1ce39"),
        "seats": copy.text("/source_270940128935cd16b0dd917d"),
        "cards": copy.text("/source_f3bc96bee78375436c3fad8d"),
        "structure": copy.text("/source_50e0b4e250504ddfac129db4"),
        "boundaries": copy.text("/source_7a983f016da415f10436839c"),
        "media-plan": copy.text("/source_f54954080cbdbc9a6f0d38a5"),
        "confirm": copy.text("/source_438e4478a1ab97c4b3a373df"),
        "production": copy.text("/source_302fec0986021a56f99b1e7f"),
        "scenes": copy.text("/source_b4ab89b8f92895d4054a3ce0"),
        "characters": copy.text("/source_b2fc88ef97b305bd65f39e9f"),
        "media": copy.text("/source_4a8ae50866f1a4bc7dcb4d0e"),
        "media-all": copy.text("/source_9eedd5faf6ec5ab0a79b6966"),
        "review": copy.text("/source_50da614d23927ffb5fa34b9c"),
        "play": copy.text("/source_239eb704663bbd6795cb1a7a"),
        "inventory": copy.text("/source_84cad5338df6d796deee873c"),
        "tabletop": copy.text("/source_5346ea14c0c6a09f218ecee5"),
        "room": copy.text("/source_924aa19c8db46923b6235fe8"),
        "history": copy.text("/source_df1a07dbafc466b6c9400e25"),
        "library": copy.text("/source_197e5c77e1772f15174523ba"),
        "source": copy.text("/source_dc56e026267bb90e51406c01"),
        "agent": copy.text("/source_443cf6466103a01ce0a197c1"),
        "release": copy.text("/source_c77c2f9499c90c0156947b22"),
        "community": copy.text("/source_df25cf59118dac3beea80398"),
      },
      primary: {
        "library": copy.text("/source_197e5c77e1772f15174523ba"),
        "source": copy.text("/source_dc56e026267bb90e51406c01"),
        "workbench": copy.text("/source_2ec04d8e0c414b36c0a1ae69"),
        "release": copy.text("/source_c77c2f9499c90c0156947b22"),
        "player": copy.text("/source_d76bb5d96f507128202c36ea"),
        "community": copy.text("/source_df25cf59118dac3beea80398"),
      },
      groups: {
        "instruction": copy.text("/source_855b3d9e6dd8a86491f777b9"),
        "production": copy.text("/source_658781e6907a54731a250b06"),
        "play": copy.text("/source_8e96f1b27d421b6af13d1b3c"),
      },
    }),
    "ai-town": () => ({
      pages: {
        "vision": copy.text("/source_fa8755632a9d83c0f6da41df"),
        "residents": copy.text("/source_87a6b8962418e0c6329d4609"),
        "rhythm": copy.text("/source_e9f0d31a7bf65f60e34ac6be"),
        "media-plan": copy.text("/source_ad74d20ad75cf85e98e0701d"),
        "confirm": copy.text("/source_438e4478a1ab97c4b3a373df"),
        "production": copy.text("/source_302fec0986021a56f99b1e7f"),
        "characters": copy.text("/source_79d8fc556bade433788b9b54"),
        "schedule": copy.text("/source_080fe11e63f0dd9b0688c986"),
        "media": copy.text("/source_1086271cdb8de7c231330022"),
        "media-all": copy.text("/source_9eedd5faf6ec5ab0a79b6966"),
        "review": copy.text("/source_50da614d23927ffb5fa34b9c"),
        "play": copy.text("/source_3742e29ca7cea7035b4cb132"),
        "relationships": copy.text("/source_6f57645de2e0a54a2d916b26"),
        "history": copy.text("/source_9b815188d9694a471f66b067"),
        "library": copy.text("/source_197e5c77e1772f15174523ba"),
        "source": copy.text("/source_dc56e026267bb90e51406c01"),
        "agent": copy.text("/source_443cf6466103a01ce0a197c1"),
        "release": copy.text("/source_c77c2f9499c90c0156947b22"),
        "community": copy.text("/source_df25cf59118dac3beea80398"),
      },
      primary: {
        "library": copy.text("/source_197e5c77e1772f15174523ba"),
        "source": copy.text("/source_dc56e026267bb90e51406c01"),
        "workbench": copy.text("/source_2ec04d8e0c414b36c0a1ae69"),
        "release": copy.text("/source_c77c2f9499c90c0156947b22"),
        "player": copy.text("/source_d76bb5d96f507128202c36ea"),
        "community": copy.text("/source_df25cf59118dac3beea80398"),
      },
      groups: {
        "vision": copy.text("/source_855b3d9e6dd8a86491f777b9"),
        "production": copy.text("/source_658781e6907a54731a250b06"),
        "play": copy.text("/source_8e96f1b27d421b6af13d1b3c"),
      },
    }),
  })[product]()
  const requireCaption = (values: Record<string, string>, id: string): string => {
    if (!Object.prototype.hasOwnProperty.call(values, id)) throw new Error('I18N_PRODUCT_NAVIGATION_ID_MISSING:' + product + ':' + id)
    return values[id]
  }
  const primary = { avg: AVG_PRIMARY_NAV, ttrpg: TTRPG_PRIMARY, 'ai-town': TOWN_PRIMARY }[product]
  return {
    pageLabel: (id: string) => requireCaption(captions.pages, id),
    groupLabel: (firstPageId: string) => requireCaption(captions.groups, firstPageId),
    primary: primary.map(([id, , entry]) => [id, requireCaption(captions.primary, id), entry] as const),
  }
}
