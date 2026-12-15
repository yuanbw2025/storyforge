import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'
import type { CanonAssertionSourceTable } from '../lib/registry/canon-assertion-source-registry'

/** Project metadata only; identities, source bytes and author names stay outside this map. */
export function constitutionSourceLabels(locale: LangCode): Record<CanonAssertionSourceTable, { label: string; fields: Record<string, string> }> {
  const copy = readPreparedProjectCopy(locale)
  return {
    worldviews: { label: copy.text("/source_9a4cf893935802e75d4e96c3"), fields: {
      worldOrigin: copy.text("/source_c3ad043725064e47ed8a95ee"),
      powerHierarchy: copy.text("/source_8eecc89015d00ec9c0b5522c"),
      divineDesign: copy.text("/source_6c5a9a9693bb2245e6043e08"),
      worldStructure: copy.text("/source_7a7207bc4944699e5efe2e56"),
      politicsOverview: copy.text("/source_50a425376c717e4f66acc4cb"),
      economyOverview: copy.text("/source_b5661e44d5b369e3323434fd"),
      cultureOverview: copy.text("/source_2b41a6917c707a9ab2f20609"),
    } },
    powerSystems: { label: copy.text("/source_c10c4cc8fb71a911005248a6"), fields: {
      description: copy.text("/source_449dac9d9570ab010c6e201c"),
      levels: copy.text("/source_eca75d54e4ad332a98994a05"),
      rules: copy.text("/source_e708bb676e3f13aa0735c391"),
    } },
    cultivationSystems: { label: copy.text("/source_2c58a73584c7eb49922eb96b"), fields: {
      description: copy.text("/source_4ca81e352ee4d417a352b828"),
      stages: copy.text("/source_bbaca7e8a7e8c1db3321e3ce"),
    } },
    storyCores: { label: copy.text("/source_d6a46897afa83acc4a2219e3"), fields: {
      logline: copy.text("/source_f863968b6dcf07e9649d2979"),
      concept: copy.text("/source_1de956e1ca3a088d97fd50e2"),
      mainPlot: copy.text("/source_dbb9b99f5810be2b42fd0a9c"),
    } },
    characters: { label: copy.text("/source_ac2626c0ed7826cca048d8b9"), fields: {
      background: copy.text("/source_88a888ed185fb87041203c2f"),
      relationships: copy.text("/source_3f379e38f98b9c6865c4c38c"),
      identity: copy.text("/source_51126a9c196e1ced015f3f9f"),
    } },
  }
}
