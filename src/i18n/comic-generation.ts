import { prepareProjectCopyLocale } from "./project-copy"
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { createMessageDomainLocaleService } from './message-domain'
import manifest from './catalog-source-hashes.json'
import zh from './domains/comic-generation/zh-CN.json'
const DOMAIN='domain:comic-generation'
const service=createMessageDomainLocaleService(DOMAIN,zh,{version:1,catalogs:{[DOMAIN]:manifest.catalogs[DOMAIN]}},async()=>(await import('./comic-generation-catalogs')).COMIC_GENERATION_MESSAGES)
export async function prepareComicGenerationLocaleV1(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareProjectCopyLocale(locale)])
}
export type ComicGenerationKeyV1=keyof typeof zh
export const comicGenerationTextV1=(locale:LangCode,key:ComicGenerationKeyV1,params?:MessageParams)=>service.translator(locale)(key,params)
const roles:Readonly<Record<string,ComicGenerationKeyV1>>={"source-analysis":"msg_ebb010ed82","causal-graph":"msg_75a957727b","adaptation-brief":"msg_cac1f76bb1","decision-pass":"msg_cac1f76bb1","script-adaptation":"msg_3a210770e1","page-rhythm":"msg_c2927ff861","panel-plan":"msg_5161af015a","visual-bible":"msg_88a823d140","image-request":"msg_28f4165da2","visual-continuity-review":"msg_f2a50bbead","targeted-repair":"msg_fa1d0d76d1","page-review":"msg_d6e0e52c5d"}
export const comicRoleLabelV1=(locale:LangCode,stage:string)=>comicGenerationTextV1(locale,roles[stage])
