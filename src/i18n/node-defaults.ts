import type { LangCode } from './catalog'
import { isLangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import { NODE_CATALOG_MESSAGES } from './node-catalog'
import catalogBindings from './node-catalog-bindings.json'
import { AUTHORING_NODE_BY_ID } from '../lib/node-authoring/catalog'
import type { AuthoringNodeGraph, AuthoringNodeInstance } from '../lib/node-authoring/contracts'
import { parseAuthoringSystemTextRefV1, type AuthoringSystemTextRefV1 } from '../lib/node-authoring/system-text-contract'
import zh from './domains/node-defaults/zh-CN.json'
import en from './domains/node-defaults/en.json'
import fr from './domains/node-defaults/fr.json'
import de from './domains/node-defaults/de.json'
import it from './domains/node-defaults/it.json'
import es from './domains/node-defaults/es.json'

export const NODE_DEFAULT_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type NodeDefaultKey = keyof typeof zh
export const nodeDefaultsTranslator = (locale: LangCode) => (key: NodeDefaultKey, params?: MessageParams) => resolveCatalogMessage(NODE_DEFAULT_MESSAGES, locale, key, params)
export class NodeDefaultTextErrorV1 extends LocalizedDomainError {
  constructor(readonly key: 'errorChanged' | 'errorInvalid') { super(nodeDefaultsTranslator('zh-CN')(key)) }
  formatNative(locale: LangCode) { return nodeDefaultsTranslator(locale)(this.key) }
}
const catalogs = { 'node-defaults': NODE_DEFAULT_MESSAGES, 'node-catalog': NODE_CATALOG_MESSAGES }
const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key)
function sourceText(domain: AuthoringSystemTextRefV1['domain'], key: string): string {
  const source: Record<string, string> = catalogs[domain]['zh-CN']
  if (!own(source, key)) throw new NodeDefaultTextErrorV1('errorInvalid')
  return source[key]
}
function makeRef(domain: AuthoringSystemTextRefV1['domain'], key: string, locale: LangCode, value: string,
  params?: Record<string, string | number>, argumentRefs?: Record<string, AuthoringSystemTextRefV1>): AuthoringSystemTextRefV1 {
  return { version: 1, domain, key, locale, sourceHash: messageCatalogSourceHash(sourceText(domain, key)), valueHash: messageCatalogSourceHash(value),
    ...(params ? { params: structuredClone(params) } : {}), ...(argumentRefs ? { argumentRefs: structuredClone(argumentRefs) } : {}) }
}
function repeatedCopyTitle(locale: LangCode, title: string, count: number): string {
  let value = title
  for (let index = 0; index < count; index++) value = nodeDefaultsTranslator(locale)('copyTitle', { title: value })
  return value
}
/** An explicit author edit wins even when its new text resembles a default. */
export function authoringSystemTextValueV1(value: string, ref: AuthoringSystemTextRefV1 | undefined, locale: LangCode): string {
  const cache = new WeakMap<AuthoringSystemTextRefV1, Map<LangCode, string>>()
  const resolve = (original: string, source: AuthoringSystemTextRefV1 | undefined, target: LangCode): string => {
    if (!source || messageCatalogSourceHash(original) !== source.valueHash) return original
    try { parseAuthoringSystemTextRefV1(source) } catch { throw new NodeDefaultTextErrorV1('errorInvalid') }
    if (messageCatalogSourceHash(sourceText(source.domain, source.key)) !== source.sourceHash) throw new NodeDefaultTextErrorV1('errorChanged')
    // Every current copy pattern adds visible characters. A forged count must
    // not cause work beyond the already supplied title's length.
    if (source.repeatCount !== undefined && source.repeatCount > original.length) throw new NodeDefaultTextErrorV1('errorInvalid')
    if (target === source.locale) return original
    const cached = cache.get(source)?.get(target)
    if (cached !== undefined) return cached
    const parameters = (language: LangCode) => {
      const params = { ...source.params }
      for (const [key, argument] of Object.entries(source.argumentRefs ?? {})) params[key] = resolve(String(params[key]), argument, language)
      return params
    }
    // A caller-supplied digest alone cannot claim arbitrary author text as a
    // software default. Verify the actual source-language recipe as well.
    const render = (language: LangCode) => source.repeatCount === undefined
      ? resolveCatalogMessage(catalogs[source.domain], language, source.key, parameters(language))
      : repeatedCopyTitle(language, String(parameters(language).title), source.repeatCount)
    if (render(source.locale) !== original) return original
    const result = render(target)
    const translations = cache.get(source) ?? new Map<LangCode, string>()
    translations.set(target, result); cache.set(source, translations)
    return result
  }
  return resolve(value, ref, locale)
}
export const authoringNodeTitleV1 = (node: AuthoringNodeInstance, locale: LangCode) => authoringSystemTextValueV1(node.title, node.systemTextV1?.title, locale)
export const authoringNodeRequestV1 = (node: AuthoringNodeInstance, locale: LangCode) => typeof node.config.request === 'string'
  ? authoringSystemTextValueV1(node.config.request, node.systemTextV1?.config?.request, locale) : node.config.request
export function withNewCatalogNodeTitleV1(node: AuthoringNodeInstance, locale: LangCode): AuthoringNodeInstance {
  const template = AUTHORING_NODE_BY_ID.get(node.templateId), binding = (catalogBindings.templates as Record<string, { label: string }>)[node.templateId]
  if (!template || !binding || node.title !== template.label || sourceText('node-catalog', binding.label) !== template.label) throw new NodeDefaultTextErrorV1('errorChanged')
  const title = resolveCatalogMessage(NODE_CATALOG_MESSAGES, locale, binding.label)
  return { ...node, title, systemTextV1: { version: 1, title: makeRef('node-catalog', binding.label, locale, title) } }
}
function freshText(key: NodeDefaultKey, locale: LangCode, source: string) {
  if (zh[key] !== source) throw new NodeDefaultTextErrorV1('errorChanged')
  const value = nodeDefaultsTranslator(locale)(key)
  return { value, ref: makeRef('node-defaults', key, locale, value) }
}
const groupKeys: Record<string, NodeDefaultKey> = {
  'chain-world-story': 'groupWorldStory', 'chain-outline-prose': 'groupOutlineProse', 'chain-controls': 'groupControls',
  'world-natural': 'groupNatural', 'world-humanity': 'groupHumanity', 'world-rules': 'groupRules', 'multiline-arcs': 'groupMultiline',
  'continuation-evidence': 'groupContinuity', 'continuation-output': 'groupContinuation',
}
const chainRequests: Record<string, NodeDefaultKey> = { 'story.concept': 'requestConcept', 'story.conflict': 'requestConflict', 'character.profile': 'requestCharacter',
  'outline.volume': 'requestVolume', 'outline.chapter': 'requestChapter', 'outline.plan': 'requestDetail', 'chapter.prose': 'requestProse' }
const specialRequests: Record<string, NodeDefaultKey> = { 'character-story-arc': 'requestCharacterArc', 'character-relation': 'requestRelations',
  'multiline-arc-0': 'requestMainArc', 'multiline-arc-1': 'requestCharacterSubplot', 'multiline-arc-2': 'requestWorldSubplot',
  'multiline-volume': 'requestMultilineVolume', 'continuation-prose': 'requestContinuation' }
const specialTitles: Record<string, NodeDefaultKey> = { 'multiline-arc-0': 'titleMainArc', 'multiline-arc-1': 'titleCharacterArc', 'multiline-arc-2': 'titleWorldArc' }
/** Call only on a fresh official builder result, never on an imported/stored graph. */
export function withNewOfficialGraphDefaultsV1(graph: AuthoringNodeGraph, locale: LangCode): AuthoringNodeGraph {
  if (!isLangCode(locale)) throw new NodeDefaultTextErrorV1('errorInvalid')
  return { ...graph, nodes: graph.nodes.map(source => {
    let node: AuthoringNodeInstance
    if (specialTitles[source.id]) {
      const text = freshText(specialTitles[source.id], locale, source.title)
      node = { ...source, title: text.value, systemTextV1: { version: 1, title: text.ref } }
    } else node = withNewCatalogNodeTitleV1(source, locale)
    if (typeof source.config.request === 'string' && source.config.request) {
      const key = specialRequests[source.id] ?? (/^(?:(?:long|short|character)-)?chain-/.test(source.id) ? chainRequests[source.templateId] : undefined)
      if (!key) throw new NodeDefaultTextErrorV1('errorChanged')
      const text = freshText(key, locale, source.config.request)
      node = { ...node, config: { ...source.config, request: text.value }, systemTextV1: { ...node.systemTextV1!, config: { request: text.ref } } }
    }
    return node
  }), groups: graph.groups?.map(source => {
    const key = groupKeys[source.id]
    if (!key) throw new NodeDefaultTextErrorV1('errorChanged')
    const text = freshText(key, locale, source.title)
    return { ...source, title: text.value, systemTextV1: text.ref }
  }) }
}
export function newAuthoringGroupTextV1(locale: LangCode) {
  const title = nodeDefaultsTranslator(locale)('groupGeneric')
  return { title, systemTextV1: makeRef('node-defaults', 'groupGeneric', locale, title) }
}
export function copiedAuthoringNodeTitleV1(node: AuthoringNodeInstance, locale: LangCode) {
  let title = node.title, source = node.systemTextV1?.title, count = 1
  if (source && messageCatalogSourceHash(title) !== source.valueHash) source = undefined
  // Flatten only complete, source-owned copy recipes. Legacy nested copies
  // remain readable; an author edit or an unrecognized recipe stops unwrapping.
  while (source?.domain === 'node-defaults' && source.key === 'copyTitle') {
    try { parseAuthoringSystemTextRefV1(source) } catch { throw new NodeDefaultTextErrorV1('errorInvalid') }
    if (source.sourceHash !== messageCatalogSourceHash(sourceText('node-defaults', 'copyTitle'))) throw new NodeDefaultTextErrorV1('errorChanged')
    const repeats = source.repeatCount ?? 1
    if (repeats > title.length) throw new NodeDefaultTextErrorV1('errorInvalid')
    if (!source.params || Object.keys(source.params).join('|') !== 'title' || typeof source.params.title !== 'string'
      || Object.keys(source.argumentRefs ?? {}).some(key => key !== 'title')) break
    const argument = source.params.title, argumentRef = source.argumentRefs?.title
    const native = authoringSystemTextValueV1(argument, argumentRef, source.locale)
    if (repeatedCopyTitle(source.locale, native, repeats) !== title) break
    count += repeats
    title = argument; source = argumentRef
    if (source && messageCatalogSourceHash(title) !== source.valueHash) { source = undefined; break }
  }
  const params = { title }, argumentRefs = source ? { title: source } : undefined
  const ref = makeRef('node-defaults', 'copyTitle', locale, '', params, argumentRefs)
  if (count > 1) ref.repeatCount = count
  // Check the newly constructed shape before the caller can mutate a graph.
  try { parseAuthoringSystemTextRefV1(ref) } catch { throw new NodeDefaultTextErrorV1('errorInvalid') }
  const value = repeatedCopyTitle(locale, authoringSystemTextValueV1(title, source, locale), count)
  ref.valueHash = messageCatalogSourceHash(value)
  return { title: value, systemTextV1: { ...node.systemTextV1, version: 1 as const, title: ref } }
}

export interface NodeSystemTextLanguageV1 { version: 1; locale: LangCode; resourceVersion: string }
export function captureNodeSystemTextLanguageV1(locale: LangCode): NodeSystemTextLanguageV1 {
  if (!isLangCode(locale)) throw new NodeDefaultTextErrorV1('errorInvalid')
  return { version: 1, locale, resourceVersion: messageCatalogSourceHash({ defaults: NODE_DEFAULT_MESSAGES[locale], catalog: NODE_CATALOG_MESSAGES[locale] }) }
}
export function parseNodeSystemTextLanguageV1(value: unknown): NodeSystemTextLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new NodeDefaultTextErrorV1('errorInvalid')
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join('|') !== 'locale|resourceVersion|version' || row.version !== 1 || !isLangCode(row.locale)
    || typeof row.resourceVersion !== 'string' || !/^[a-f0-9]{64}$/.test(row.resourceVersion)) throw new NodeDefaultTextErrorV1('errorInvalid')
  return row as unknown as NodeSystemTextLanguageV1
}
export function assertNodeSystemTextLanguageCurrentV1(value: NodeSystemTextLanguageV1): void {
  const language = parseNodeSystemTextLanguageV1(value)
  if (captureNodeSystemTextLanguageV1(language.locale).resourceVersion !== language.resourceVersion) throw new NodeDefaultTextErrorV1('errorChanged')
}
