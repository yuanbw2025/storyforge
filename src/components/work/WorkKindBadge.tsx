import { getLang, useTranslation, type LangCode } from '../../i18n'
import { displayWorkKind } from '../../i18n/work-kind'
import type { Work } from '../../lib/types'
import { effectiveNovelProfile, effectiveWorkKind } from '../../lib/workspace/work-kind'

export function workKindLabel(work: Pick<Work, 'kind' | 'novelProfile'>, locale: LangCode = getLang()): string {
  const kind = effectiveWorkKind(work)
  if (kind === 'screenplay') return displayWorkKind(locale, 'screenplay')
  if (kind === 'comic') return displayWorkKind(locale, 'comic')
  if (kind === 'motion-drama') return displayWorkKind(locale, 'motionDrama')
  return effectiveNovelProfile(work) === 'short' ? displayWorkKind(locale, 'shortNovel') : displayWorkKind(locale, 'longNovel')
}

export default function WorkKindBadge({ work }: { work: Pick<Work, 'kind' | 'novelProfile'> }) {
  const { lang } = useTranslation()
  return (
    <span className="inline-flex items-center rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
      {workKindLabel(work, lang)}
    </span>
  )
}
