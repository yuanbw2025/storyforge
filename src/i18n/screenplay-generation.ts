import { prepareProjectCopyLocale } from "./project-copy"
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { createMessageDomainLocaleService } from './message-domain'
import manifest from './catalog-source-hashes.json'
import zh from './domains/screenplay-generation/zh-CN.json'
const DOMAIN = 'domain:screenplay-generation'
const service = createMessageDomainLocaleService(DOMAIN, zh,
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } },
  async () => (await import('./screenplay-generation-catalogs')).SCREENPLAY_GENERATION_MESSAGES)
export async function prepareScreenplayGenerationLocaleV1(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareProjectCopyLocale(locale)])
}
export type ScreenplayGenerationKeyV1 = keyof typeof zh
export const screenplayGenerationTextV1 = (locale: LangCode, key: ScreenplayGenerationKeyV1, params?: MessageParams): string => service.translator(locale)(key, params)

const roleKeys: Readonly<Record<string, ScreenplayGenerationKeyV1>> = {
  'source-analysis': 'roleSource', 'causal-graph': 'roleAnalyst', 'adaptation-brief': 'roleAdaptation',
  'decision-pass': 'roleAdaptation', 'beat-sheet': 'roleStructure', 'scene-card': 'roleSceneDesigner',
  'scene-draft': 'roleSceneWriter', 'grounding-review': 'roleContinuity', 'dramaturgy-review': 'roleEditor', 'targeted-rewrite': 'roleRevision',
}
export const screenplayRoleLabelV1 = (locale: LangCode, stage: string): string => screenplayGenerationTextV1(locale, roleKeys[stage])
export async function screenplayContextTranslatorV1(locale: LangCode) {
  await prepareScreenplayGenerationLocaleV1(locale)
  return (key: ScreenplayGenerationKeyV1, params?: MessageParams) => screenplayGenerationTextV1(locale, key, params)
}
