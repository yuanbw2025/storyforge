import { isLangCode, type LangCode } from './catalog'
import { formatMessage } from './message-contract.mjs'
import { LocalizedDomainError } from './domain-error'
import type { MessageParams } from './types'
import zh from './domains/story-arc-generation/zh-CN.json'
import en from './domains/story-arc-generation/en.json'
import fr from './domains/story-arc-generation/fr.json'
import de from './domains/story-arc-generation/de.json'
import it from './domains/story-arc-generation/it.json'
import es from './domains/story-arc-generation/es.json'

export const STORY_ARC_GENERATION_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type StoryArcGenerationMessagesV1 = Readonly<typeof zh>
export type StoryArcGenerationKey = keyof typeof zh
export const storyArcGenerationTranslatorV1 = (locale: LangCode, messages: StoryArcGenerationMessagesV1 = STORY_ARC_GENERATION_CATALOGS[locale]) =>
  (key: StoryArcGenerationKey, params?: MessageParams): string => formatMessage(locale, key, messages[key], params)

export class StoryArcInstructionErrorV1 extends LocalizedDomainError {
  constructor(readonly key: 'errorInvalid' | 'errorChanged' | 'errorRequest') { super(storyArcGenerationTranslatorV1('zh-CN')(key)) }
  formatNative(locale: LangCode): string { return storyArcGenerationTranslatorV1(locale)(this.key) }
}
export interface StoryArcInstructionLanguageV1 { version: 1; locale: LangCode; resourceVersion: string }
export function parseStoryArcInstructionLanguageV1(value: unknown): StoryArcInstructionLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new StoryArcInstructionErrorV1('errorInvalid')
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join('|') !== 'locale|resourceVersion|version' || row.version !== 1 || !isLangCode(row.locale)
    || typeof row.resourceVersion !== 'string' || !/^[a-f0-9]{64}$/.test(row.resourceVersion)) throw new StoryArcInstructionErrorV1('errorInvalid')
  return { version: 1, locale: row.locale, resourceVersion: row.resourceVersion }
}

/** Recognition never changes operation, scope or write authority. Omitted
 * language records keep the original Chinese recognizer in the caller. */
export const STORY_ARC_NATIVE_KIND_PATTERNS_V1 = {
  sourceFields: /\b(?:(?:storyCore|storyCores)\.)?(?:mainPlot|subPlots)\b/g,
  main: /主线|\bmain(?:\s+(?:plot|story\s*arc|storyline))?\b|\b(?:intrigues?|arcs?)\s+princip(?:al|ale|ales|aux)\b|\bhaupt(?:handl\w*|strang\w*|geschicht\w*)|\btram[ae]\s+principal[ei]\b|\barc[oi]\s+principal[ei]\b|\b(?:tramas?|arcos?)\s+principal(?:es)?\b/iu,
  sub: /支线|复线|\bsub(?:[ -]?(?:plots?|storylines?|arcs?))?\b|\bsecondary\s+(?:plots?|storylines?|story[ -]?arcs?)\b|\b(?:intrigues?|arcs?)\s+secondaires?\b|\b(?:figuren|charakter|welt)?neben(?:handl\w*|strang\w*|geschicht\w*)|\bsottotram[ae]\b|\b(?:tram[ae]|arc[oi])\s+secondari[aeo]\b|\bsubtramas?\b|\b(?:tramas?|arcos?)\s+secundari[oa]s?\b/iu,
  deniedEnglish: /\b(?:no|not(?!\s+only\b)|never|without|avoid|don't)\b(?:\s+(?:create|generate|generating|plan|planning|add|adding|include|including|output|return|produce|design|make|start|any|new|a|an|the|one|more|another|either|existing|additional|main|sub|plot|plots|story|arc|and|or))*\s*$/iu,
  deniedFrench: /\b(?:pas(?!\s+(?:seulement|uniquement)\b)|sans|aucune?|éviter)\b(?:[ \t’']+(?:de|d|des|du|un|une|nouveau|nouveaux|nouvelle|nouvelles|autre|intrigue|arc|principal|principale|et|ou|secondaire))*[ \t’']*$/iu,
  deniedGerman: /\b(?:kein(?:e|en|er|es)?|nicht(?!\s+nur\b)|ohne|vermeide?)\b(?:\s+(?:neu(?:e|en|er|es)?|zusätzlich(?:e|en|er|es)?|ein(?:e|en|er|es)?|die|der|den|das|weiter(?:e|en|er|es)?|erstellen|generieren|planen|hinzufügen|haupthandlung|nebenhandlung|und|oder))*\s*$/iu,
  deniedItalian: /\b(?:non(?!\s+solo\b)|senza|nessun[oa]?|evita)\b(?:\s+(?:creare|generare|pianificare|aggiungere|includere|una?|nuov[aeoi]|altr[aeoi]|trama|arco|principale|secondaria|e|o))*\s*$/iu,
  deniedSpanish: /\b(?:no(?!\s+solo\b)|sin|ning[uú]na?|evita)\b(?:\s+(?:crear|generar|generes|crees|planificar|planifiques|añadir|añadas|incluir|incluyas|una?|nuev[oa]s?|otr[oa]s?|trama|arco|principal|secundari[oa]|y|o))*\s*$/iu,
  deniedChinese: /(?:不要|不(?:要|需要|生成|规划|创建|输出|设计|添加|重写|润色)|避免|禁止)(?:再|新|新增|生成|规划|创建|输出|设计|添加|重写|润色|任何|新的|一条|一个|和|或|主线|支线|复线)*$/u,
}

/** Read-only presentation from the registered candidate identity. */
export function storyArcCandidateLabelV1(locale: LangCode, kind: unknown, operation: unknown = 'create', eventKind?: unknown): string | null {
  if (kind !== 'main' && kind !== 'sub' && kind !== 'mixed') return null
  const t = storyArcGenerationTranslatorV1(locale)
  if (eventKind !== undefined) return eventKind === 'append' && operation === 'expand' ? t('labelAppend')
    : eventKind === 'sort' && operation === 'replan' ? t('labelSort') : null
  switch (operation) {
    case 'create': return t(kind === 'main' ? 'labelMain' : kind === 'sub' ? 'labelSub' : 'labelMixed')
    case 'expand': return t('labelExpand')
    case 'rewrite': return t('labelRewrite')
    case 'polish': return t('labelPolish')
    case 'replan': return t('labelReplan')
    default: return null
  }
}
