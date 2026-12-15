import type { AdaptationFreshnessReport } from '../lib/adaptation/source-manifest'
import { screenplayOwnedDiagnosticTextV1 } from './screenplay-diagnostics'
import type { LangCode } from './catalog'
import { comicUiTextV1, type ComicUiKeyV1 } from './comic-ui-text'

type SourceChange = AdaptationFreshnessReport['changes'][number]
const changeLabels = {
  added: 'sourceAdded', removed: 'sourceRemoved', changed: 'sourceChanged',
  reordered: 'sourceReordered', missing: 'sourceMissing',
} as const satisfies Record<SourceChange['kind'], ComicUiKeyV1>

export function comicSourceChangeTextV1(locale: LangCode, change: SourceChange): string {
  // Only the two synthetic rows carry diagnostics. Unit labels belong to authors.
  if (change.kind === 'missing' && (change.sourceUnitKey === 'work' || change.sourceUnitKey === 'selection')) {
    return screenplayOwnedDiagnosticTextV1(locale, change.label)
  }
  return `${change.label} · ${comicUiTextV1(locale, changeLabels[change.kind])}`
}

const labels = (ownedLocale: LangCode): Record<string,string> => ({establish:comicUiTextV1(ownedLocale, 'msg_da34023b4b'),develop:comicUiTextV1(ownedLocale, 'msg_e0ff6ac57a'),reveal:comicUiTextV1(ownedLocale, 'msg_8fc24fdd45'),reaction:comicUiTextV1(ownedLocale, 'msg_ccc8f43267'),turn:comicUiTextV1(ownedLocale, 'msg_1545435365'),climax:comicUiTextV1(ownedLocale, 'msg_24d894eab1'),resolution:comicUiTextV1(ownedLocale, 'msg_16c15f5a54'),transition:comicUiTextV1(ownedLocale, 'msg_b5d8ead366'),none:comicUiTextV1(ownedLocale, 'msg_484d556139'),setup:comicUiTextV1(ownedLocale, 'msg_cfd0d58699'),'reveal-after-turn':comicUiTextV1(ownedLocale, 'msg_83e722c525'),question:comicUiTextV1(ownedLocale, 'msg_63dc59cbe6'),cliffhanger:comicUiTextV1(ownedLocale, 'msg_685f4eae72'),breath:comicUiTextV1(ownedLocale, 'msg_db55995d74'),location:comicUiTextV1(ownedLocale, 'msg_253ac66fb8'),object:comicUiTextV1(ownedLocale, 'msg_bf7991eeee'),motif:comicUiTextV1(ownedLocale, 'msg_eb637cda6e'),film:comicUiTextV1(ownedLocale, 'msg_03a3a327af'),series:comicUiTextV1(ownedLocale, 'msg_cb9a207762'),'short-drama':comicUiTextV1(ownedLocale, 'msg_fc43d4bf61'),act:comicUiTextV1(ownedLocale, 'msg_3d0768967f'),sequence:comicUiTextV1(ownedLocale, 'msg_7679497cde'),episode:comicUiTextV1(ownedLocale, 'msg_5bbadd8f8c'),low:comicUiTextV1(ownedLocale, 'msg_75fc0214e4'),balanced:comicUiTextV1(ownedLocale, 'msg_2588b5b9ba'),high:comicUiTextV1(ownedLocale, 'msg_638668bac9'),contained:comicUiTextV1(ownedLocale, 'msg_14cd13f897'),standard:comicUiTextV1(ownedLocale, 'msg_6bea77acef'),large:comicUiTextV1(ownedLocale, 'msg_8df887998f'),keep:comicUiTextV1(ownedLocale, 'msg_670ec25af8'),cut:comicUiTextV1(ownedLocale, 'msg_baadc69e4d'),merge:comicUiTextV1(ownedLocale, 'msg_b07ece2701'),reorder:comicUiTextV1(ownedLocale, 'msg_7db94c4227'),externalize:comicUiTextV1(ownedLocale, 'msg_e43e403a54'),add:comicUiTextV1(ownedLocale, 'msg_0006d696d8'),cause:comicUiTextV1(ownedLocale, 'msg_f76d864742'),enables:comicUiTextV1(ownedLocale, 'msg_f3d8ba55cf'),prevents:comicUiTextV1(ownedLocale, 'msg_2a366d097b'),motivates:comicUiTextV1(ownedLocale, 'msg_8d72392eda'),reveals:comicUiTextV1(ownedLocale, 'msg_8fc24fdd45'),event:comicUiTextV1(ownedLocale, 'msg_c560201b33'),'character-state':comicUiTextV1(ownedLocale, 'msg_fedb3a0663'),relationship:comicUiTextV1(ownedLocale, 'msg_253aaff19a'),setting:comicUiTextV1(ownedLocale, 'msg_904dd029c7'),constraint:comicUiTextV1(ownedLocale, 'msg_ba0934c977'),theme:comicUiTextV1(ownedLocale, 'msg_788db1cfec'),critical:comicUiTextV1(ownedLocale, 'msg_9059acb498'),major:comicUiTextV1(ownedLocale, 'msg_a8cd9642aa'),minor:comicUiTextV1(ownedLocale, 'msg_91e25f4ddc')})
const cache: Partial<Record<LangCode,Readonly<Record<string,string>>>> = {}
/** Only the closed contract enum fields enter this projection. */
export function comicChoiceLabelsV1(locale: LangCode): Readonly<Record<string,string>> {
  return cache[locale] ??= Object.freeze({ ...labels(locale),
    "extreme-wide": comicUiTextV1(locale, 'msg_6c8fdaea6b'),
    "wide": comicUiTextV1(locale, 'msg_813c670d5c'),
    "full": comicUiTextV1(locale, 'msg_bdd621401a'),
    "medium": comicUiTextV1(locale, 'msg_9f5579e35c'),
    "close-up": comicUiTextV1(locale, 'msg_4c5520c4cf'),
    "extreme-close-up": comicUiTextV1(locale, 'msg_1ea74a0fc8'),
    "insert": comicUiTextV1(locale, 'msg_edb664a1e6'),
    "eye-level": comicUiTextV1(locale, 'msg_3f2e434fee'),
    "high": comicUiTextV1(locale, 'msg_7d5f06405a'),
    "low": comicUiTextV1(locale, 'msg_7c58bdb093'),
    "overhead": comicUiTextV1(locale, 'msg_2462c4fc43'),
    "dutch": comicUiTextV1(locale, 'msg_8e0b3ae226'),
    "static": comicUiTextV1(locale, 'msg_2e925050b6'),
    "pan": comicUiTextV1(locale, 'msg_6420817cf7'),
    "tilt": comicUiTextV1(locale, 'msg_0fbe16da8a'),
    "track": comicUiTextV1(locale, 'msg_745f7356c7'),
    "zoom": comicUiTextV1(locale, 'msg_d5403ae39e'),
    "handheld": comicUiTextV1(locale, 'msg_11c81ff6f4'),
    "speech": comicUiTextV1(locale, 'msg_8b42c4b64e'),
    "thought": comicUiTextV1(locale, 'msg_307cbdffe0'),
    "caption": comicUiTextV1(locale, 'msg_101f6e6d60'),
    "sfx": comicUiTextV1(locale, 'msg_5069832bcf'),
    "establish": comicUiTextV1(locale, 'msg_1482f0f57e'),
    "develop": comicUiTextV1(locale, 'msg_e0ff6ac57a'),
    "reveal": comicUiTextV1(locale, 'msg_8fc24fdd45'),
    "reaction": comicUiTextV1(locale, 'msg_ccc8f43267'),
    "turn": comicUiTextV1(locale, 'msg_1545435365'),
    "climax": comicUiTextV1(locale, 'msg_24d894eab1'),
    "resolution": comicUiTextV1(locale, 'msg_16c15f5a54'),
    "transition": comicUiTextV1(locale, 'msg_b5d8ead366'),
    "character": comicUiTextV1(locale, 'msg_8d7aff5a59'),
    "location": comicUiTextV1(locale, 'msg_253ac66fb8'),
    "prop": comicUiTextV1(locale, 'msg_7483f8ec95'),
    "style": comicUiTextV1(locale, 'msg_1bfde6b7ea'),
    "narrative": comicUiTextV1(locale, 'enumNarrative'),
    "reading-order": comicUiTextV1(locale, 'enumReadingOrder'),
    "lettering": comicUiTextV1(locale, 'enumLettering'),
    "continuity": comicUiTextV1(locale, 'enumContinuity'),
    "rights": comicUiTextV1(locale, 'enumRights'),
    "media-integrity": comicUiTextV1(locale, 'enumMediaIntegrity'),
  })
}
export const comicChoiceTextV1 = (locale:LangCode,value:string):string => comicChoiceLabelsV1(locale)[value] ?? value
