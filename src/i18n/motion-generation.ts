import { prepareProjectCopyLocale } from "./project-copy"
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { createMessageDomainLocaleService } from './message-domain'
import manifest from './catalog-source-hashes.json'
import zh from './domains/motion-generation/zh-CN.json'
const DOMAIN='domain:motion-generation'
const service=createMessageDomainLocaleService(DOMAIN,zh,{version:1,catalogs:{[DOMAIN]:manifest.catalogs[DOMAIN]}},async()=>(await import('./motion-generation-catalogs')).MOTION_GENERATION_MESSAGES)
export async function prepareMotionGenerationLocaleV1(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareProjectCopyLocale(locale)])
}
export type MotionGenerationKeyV1=keyof typeof zh
export const motionGenerationTextV1=(locale:LangCode,key:MotionGenerationKeyV1,params?:MessageParams)=>service.translator(locale)(key,params)

/** The old field is compatibility metadata. New foreign instructions do not turn it into an output-language command. */
export function motionModelTargetV1(target:unknown,locale:LangCode):unknown {
  if(locale==='zh-CN'||!target||typeof target!=='object'||Array.isArray(target))return target
  const {language:_language,...rest}=target as Record<string,unknown>
  return rest
}
