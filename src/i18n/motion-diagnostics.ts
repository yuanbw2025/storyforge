import type { LangCode } from './catalog'
import { MOTION_PACK_MESSAGES, motionPackTextV1, type MotionPackKeyV1 } from './motion-pack'
import { motionChoiceTextV1 } from './motion-choice-labels'
import type { MessageParams } from './types'
import { LocalizedDomainError } from './domain-error'
import { resolveCatalogMessage } from './core'
import zh from './domains/motion-diagnostics/zh-CN.json'
import en from './domains/motion-diagnostics/en.json'
import fr from './domains/motion-diagnostics/fr.json'
import de from './domains/motion-diagnostics/de.json'
import it from './domains/motion-diagnostics/it.json'
import es from './domains/motion-diagnostics/es.json'

export const MOTION_DIAGNOSTICS = { 'zh-CN': zh, en, fr, de, it, es }
export type MotionDiagnosticKeyV1 = keyof typeof zh
export type MotionDiagnosticParamV1 = string | number | ((locale: LangCode) => string)
export type MotionDiagnosticParamsV1 = Readonly<Record<string, MotionDiagnosticParamV1>>
const diagnosticSources = Object.entries(zh).map(([key, text]) => [key as MotionDiagnosticKeyV1, text.replace(/\{\{/g, '{').replace(/\}\}/g, '}')] as const)
const sourceKeys = new Map(diagnosticSources.map(([key, text]) => [text, key]))
export const motionDiagnosticTextV1 = (locale: LangCode, key: MotionDiagnosticKeyV1, params?: MessageParams) =>
  resolveCatalogMessage(MOTION_DIAGNOSTICS, locale, key, params)
/** This channel accepts compiled validator labels, never manuscript fields. */
export const motionDiagnosticLabelV1 = (source: string) => (locale: LangCode): string => {
  const key = sourceKeys.get(source)
  return key ? motionDiagnosticTextV1(locale, key) : source
}
export class MotionMessageErrorV1 extends LocalizedDomainError {
  declare readonly key: MotionDiagnosticKeyV1
  declare readonly params: MotionDiagnosticParamsV1 | undefined
  constructor(key: MotionDiagnosticKeyV1, params?: MotionDiagnosticParamsV1) {
    const resolve = (locale: LangCode) => Object.fromEntries(Object.entries(params ?? {}).map(([key, value]) => [key, typeof value === 'function' ? value(locale) : value]))
    super(motionDiagnosticTextV1('zh-CN', key, resolve('zh-CN')))
    Object.defineProperties(this, { key: { value: key }, params: { value: params } })
  }
  formatNative(locale: LangCode): string {
    return motionDiagnosticTextV1(locale, this.key, Object.fromEntries(Object.entries(this.params ?? {}).map(([key, value]) => [key, typeof value === 'function' ? value(locale) : value])))
  }
}
/** A deterministic validation report owns these messages. Captured values are
 * preserved; only the exact registered wrapper and declared field labels change. */
const ownedMessages = [
  ...diagnosticSources.map(([key, source]) => ({ key, source, format: (locale: LangCode, params?: MessageParams) => motionDiagnosticTextV1(locale, key, params) })),
  ...Object.entries(MOTION_PACK_MESSAGES['zh-CN']).map(([key, text]) => ({ key, source: text.replace(/\{\{/g, '{').replace(/\}\}/g, '}'), format: (locale: LangCode, params?: MessageParams) => motionPackTextV1(locale, key as MotionPackKeyV1, params) })),
]
const wrapperKeys=new Set(['msg_55517347a7','msg_25f00c801f','msg_efaca878bf','msg_4afdbf5ddb'])
const patterns = ownedMessages.map(row => {
  const params: string[] = []
  const escaped = row.source.split(/(\{p\d+\})/g).map(part => {
    const match = part.match(/^\{(p\d+)\}$/)
    if (match) { params.push(match[1]); return '([\\s\\S]*?)' }
    return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }).join('')
  return { ...row, params, match: new RegExp('^' + escaped + '$') }
}).sort((a,b)=>Number(wrapperKeys.has(b.key))-Number(wrapperKeys.has(a.key)) || (b.source.length-b.params.length*4)-(a.source.length-a.params.length*4))
const nestedDiagnosticSlots: Readonly<Record<string, readonly string[]>> = {
  msg_55517347a7: ['p0'], msg_25f00c801f: ['p1'], msg_efaca878bf: ['p0'], msg_4afdbf5ddb: ['p0','p1'],
}
const finiteLabelSlots: Readonly<Record<string, readonly string[]>> = {
  msg_83d7a1306e:['p0'],msg_0abdda51cd:['p0','p1','p2'],msg_8ae3cb1104:['p0','p1'],msg_5ccf8a852a:['p0'],msg_c34b80f8dd:['p0'],msg_8fa9cdb3e3:['p0','p1'],msg_29eadaa492:['p0'],msg_1ad6e8574a:['p0'],msg_caae2aef7f:['p0'],msg_a6d5adeaee:['p1'],msg_43610884d4:['p1'],
}
function projectDiagnostic(locale: LangCode, source: string, depth: number): string {
  if (locale === 'zh-CN') return source
  if (depth > 8) return motionDiagnosticTextV1(locale,'validationFailure')
  const exact = ownedMessages.find(row => row.source===source)
  if (exact) return exact.format(locale)
  for (const row of patterns) {
    const match = source.match(row.match)
    if (!match) continue
    const params=Object.fromEntries(row.params.map((key,index) => {
      const value=match[index+1]
      if (nestedDiagnosticSlots[row.key]?.includes(key)) return [key,value.split('；').map(part=>projectDiagnostic(locale,part,depth+1)).join('; ')]
      if (finiteLabelSlots[row.key]?.includes(key)) {
        const label=ownedMessages.find(item=>item.source===value)
        return [key,label ? label.format(locale) : motionChoiceTextV1(locale,value)]
      }
      return [key,value]
    }))
    return row.format(locale,params)
  }
  const block=source.match(/^(\[[A-Za-z0-9._-]+\] )(.*)$/s)
  if(block)return block[1]+projectDiagnostic(locale,block[2],depth+1)
  // The unmodified original remains available in task evidence.
  return motionDiagnosticTextV1(locale,'validationFailure')
}
export function motionOwnedDiagnosticTextV1(locale: LangCode, source: string): string {
  return projectDiagnostic(locale,source,0)
}
export function motionOwnedDiagnosticParamV1(source: string): (locale: LangCode) => string {
  return locale => locale === 'zh-CN' ? source : source.split('；').map(part => motionOwnedDiagnosticTextV1(locale, part)).join('; ')
}

export class MotionValidationErrorV1 extends LocalizedDomainError {
  declare readonly issues: readonly { message: string }[]
  constructor(issues: readonly { message: string }[]) {
    super(issues.map(issue => issue.message).join('；'))
    Object.defineProperty(this, 'issues', { value: issues.map(issue => ({ message: issue.message })) })
  }
  formatNative(locale: LangCode): string {
    return this.issues.map(issue => motionOwnedDiagnosticTextV1(locale, issue.message)).join(locale === 'zh-CN' ? '；' : '; ')
  }
}
