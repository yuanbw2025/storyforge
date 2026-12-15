import { expect, it } from 'vitest'
import legacy from '../fixtures/i18n/motion-drama-legacy-prompts-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { defaultMotionTargetSpec } from '../../src/pages/MotionMaterialsPage'
import { assertMotionDramaTargetSpecV1 } from '../../src/lib/adaptation/contracts'
import { MOTION_DRAMA_PROMPT_STAGES_V1 } from '../../src/lib/types'
import { getMotionDramaPromptDefinitionV1 } from '../../src/lib/motion-drama/prompts'
import { motionDramaProtocolV1 } from '../../src/lib/motion-drama/durable-production'
import { motionModelTargetV1 } from '../../src/i18n/motion-generation'
import { MotionMessageErrorV1, motionDiagnosticTextV1, motionOwnedDiagnosticTextV1 } from '../../src/i18n/motion-diagnostics'
import { motionPackTextV1 } from '../../src/i18n/motion-pack'

it('retains all eight complete legacy instructions and output protocols byte for byte', () => {
  for(const stage of MOTION_DRAMA_PROMPT_STAGES_V1){
    expect(getMotionDramaPromptDefinitionV1(stage)).toEqual(legacy.definitions[stage])
    expect(motionDramaProtocolV1(stage)).toBe(legacy.protocols[stage])
  }
})

it.each(SUPPORTED_LOCALES)('%s: admits the single locale, preserves authored target fields and leaves legacy target objects intact', locale => {
  const target={...defaultMotionTargetSpec(),language:locale}
  expect(target.language).toBe(locale)
  expect(()=>assertMotionDramaTargetSpecV1(target)).not.toThrow()
  expect(()=>assertMotionDramaTargetSpecV1({...target,language:'pt'} as unknown as typeof target)).toThrow()
  const authored={...target,audience:'作者保留的受众',artDirection:'A precise artistic direction'}
  const before=structuredClone(authored)
  const presented=motionModelTargetV1(authored,locale)
  expect(authored).toEqual(before)
  if(locale==='zh-CN')expect(presented).toBe(authored)
  else expect(presented).toEqual(Object.fromEntries(Object.entries(authored).filter(([key])=>key!=='language')))
})

it.each(['en','fr','it'] as const)('%s: new form defaults use the selected locale',locale=>{
  const target=defaultMotionTargetSpec(locale)
  expect(target.language).toBe(locale)
  expect(target.audience+target.artDirection).not.toMatch(/\p{Script=Han}/u)
})

it.each(['en','fr','it'] as const)('%s: projects prefixed, nested and pack diagnostics while retaining author names and original evidence', locale => {
  const failure=new MotionMessageErrorV1('msg_83d7a1306e',{p0:'seriesBible'})
  const original=failure.message
  expect(failure.formatNative(locale)).not.toMatch(/\p{Script=Han}/u)
  expect(motionOwnedDiagnosticTextV1(locale,original)).toBe(failure.formatNative(locale))
  expect(failure.message).toBe(original)
  const blocker=motionDiagnosticTextV1('zh-CN','msg_8d31cbf7af',{p0:4})
  const nested=motionDiagnosticTextV1('zh-CN','msg_25f00c801f',{p0:4,p1:blocker})
  expect(motionOwnedDiagnosticTextV1(locale,nested)).toBe(motionDiagnosticTextV1(locale,'msg_25f00c801f',{p0:4,p1:motionDiagnosticTextV1(locale,'msg_8d31cbf7af',{p0:4})}))
  const maturity=motionPackTextV1('zh-CN','msg_a6d5adeaee',{p0:'作者原名',p1:motionPackTextV1('zh-CN','msg_e8a1ec9934')})
  const native=motionOwnedDiagnosticTextV1(locale,maturity)
  expect(native).toContain('作者原名')
  expect(native.replace('作者原名','')).not.toMatch(/\p{Script=Han}/u)
  expect(motionOwnedDiagnosticTextV1(locale,'未知供应商原始错误')).not.toMatch(/\p{Script=Han}/u)
})
