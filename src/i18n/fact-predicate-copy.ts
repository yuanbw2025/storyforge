import type { LangCode } from './catalog'
import { getLang } from './index'
import { getProjectCopy } from './project-copy-browser'
import { canonContextSourceLabel } from './canon-context'
import { getFactPredicate } from '../lib/registry/fact-predicate-registry'

// Resource addresses only. All six translations remain in the sole master table.
const captions: Readonly<Record<string, (locale: LangCode) => string>> = {
  "location": locale => getProjectCopy(locale).text("/source_64e718504949539c3a39e24c"),
  "aliveStatus": locale => getProjectCopy(locale).text("/source_8f36bf090cc0f54f533f123d"),
  "healthStatus": locale => getProjectCopy(locale).text("/source_21e811fb02edf89e0035d445"),
  "powerStage": locale => getProjectCopy(locale).text("/source_532d9f5d201f875cb9ce0a02"),
  "goal": locale => getProjectCopy(locale).text("/source_51323f328a34ed5d6b30403b"),
  "owns": locale => getProjectCopy(locale).text("/source_2e471fc670ab136961bba1a2"),
  "knows": locale => getProjectCopy(locale).text("/source_6acecbb74cf82faf87b23d05"),
  "relation": locale => getProjectCopy(locale).text("/source_a55f0fa9010ad40c6a53778f"),
  "magicSource": locale => getProjectCopy(locale).text("/source_ffa2653075bb3a8fd80964fa"),
  "creationOrigin": locale => getProjectCopy(locale).text("/source_2e34aa87c84f32aaa4f240b1"),
  "deityAuthority": locale => getProjectCopy(locale).text("/source_908adef484aec215ef9ed4f4"),
  "technologyLevel": locale => getProjectCopy(locale).text("/source_d27747513a08db1697462b49"),
  "powerCeiling": locale => getProjectCopy(locale).text("/source_eda97a6bba0dcd12e3086da9"),
  "parentStatus": locale => getProjectCopy(locale).text("/source_03feb6d6cbde7a42db5d358e"),
  "characterOrigin": locale => getProjectCopy(locale).text("/source_3772797a5d7ecf20211bcb54"),
  "trueIdentity": locale => getProjectCopy(locale).text("/source_e31b7afc09c5e3d716a96914"),
}

/** Translate only the registry-owned caption; unknown predicate IDs stay exact. */
export function factPredicateLabel(key: string, locale: LangCode = getLang()): string {
  const spec = getFactPredicate(key)
  if (!spec) return key
  canonContextSourceLabel('predicate_' + key, spec.label)
  const render = captions[key]
  if (!render) throw Error('I18N_FACT_PREDICATE_CAPTION_MISSING')
  return render(locale)
}
