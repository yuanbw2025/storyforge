import type { LangCode } from '../../i18n/catalog'
import { affirmativeAuthorActionsV1 } from './author-intent'

/** Recognition only. The complete original request still reaches the model. */
export const PROSE_NATIVE_INTENT_PATTERNS_V1 = {
  continue: /续写|接着写|继续写|承接.{0,6}正文|(?<![\p{L}\p{N}_])(?:continue|poursui\p{L}*|continuer|fortsetz\p{L}*|weiter(?:schreiben)?|continua\p{L}*|prosegui\p{L}*|continuar|contin[uú]a\p{L}*)(?![\p{L}\p{N}_])/iu,
  rewrite: /重写|改写|覆盖|替换.{0,6}正文|(?<![\p{L}\p{N}_])(?:rewrit\p{L}*|overwrite|réécri\p{L}*|remplacer|umschreib\p{L}*|überschreib\p{L}*|neu\s+schreiben|riscri\p{L}*|sovrascri\p{L}*|reescri\p{L}*|sobrescri\p{L}*)(?![\p{L}\p{N}_])/iu,
  action: /(?:写|生成|续写|改写)|(?<![\p{L}\p{N}_])(?:write|generate|continue|rédig\p{L}*|génér\p{L}*|poursui\p{L}*|écri\p{L}*|schreib\p{L}*|erstell\p{L}*|fortsetz\p{L}*|weiter\p{L}*|scriv\p{L}*|genera\p{L}*|continua\p{L}*|prosegui\p{L}*|escrib\p{L}*|escri\p{L}*|contin[uú]a\p{L}*)(?![\p{L}\p{N}_])/iu,
  negative: /(?<![\p{L}\p{N}_])(?:do\s+not|don['’]t|never|without|not(?!\s+only)|ne\s+(?!que\b)|sans|pas(?!\s+seulement)|nicht(?!\s+nur)|kein\p{L}*|ohne|non(?!\s+solo)|senza|no(?!\s+solo)|sin)(?![\p{L}\p{N}_])/iu,
  ordinal: /(?<![\p{L}\p{N}_])(?:chapter|chapitre|kapitel|capitolo|cap[ií]tulo)\s*(?:n[°º.]?\s*)?(\d+)(?![\p{L}\p{N}_])/iu,
  quoted: /[“"«„]([^”"»“]+)[”"»“]/u,
}
export function proseAuthorControlTextV1(request: string): string {
  return request.replace(new RegExp(PROSE_NATIVE_INTENT_PATTERNS_V1.quoted.source, 'gu'), value => ' '.repeat(value.length))
}
export function affirmativeProseAuthorActionsV1(request: string, locale: LangCode): string {
  if (locale === 'zh-CN') return affirmativeAuthorActionsV1(request)
  return affirmativeAuthorActionsV1(request).split(/(?:[，。；！？\n,;!?]|\.(?:\s|$))/u).map(clause => {
    const denied = PROSE_NATIVE_INTENT_PATTERNS_V1.negative.exec(proseAuthorControlTextV1(clause))
    if (!denied) return clause
    const before = clause.slice(0, denied.index)
    return PROSE_NATIVE_INTENT_PATTERNS_V1.action.test(before) ? before : ''
  }).filter(Boolean).join('\n')
}
