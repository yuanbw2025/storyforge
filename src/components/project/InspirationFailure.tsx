import { useTranslation } from '../../i18n'
import { isKnownAuthorSaveFailure } from '../../i18n/author-save'
import { inspirationUITranslator, type InspirationUIKey } from '../../i18n/inspiration-ui'
import MasterFailure from '../agent/MasterFailure'

export default function InspirationFailure({ cause, fallback = 'generateFailed', fallbackText, className }: {
  cause: unknown; fallback?: InspirationUIKey; fallbackText?: string; className?: string
}) {
  const { lang } = useTranslation(), t = inspirationUITranslator(lang)
  return <MasterFailure cause={cause} message={isKnownAuthorSaveFailure(cause) ? undefined : fallbackText ?? t(fallback)} className={className} />
}
