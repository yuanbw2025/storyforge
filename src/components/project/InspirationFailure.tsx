import { useTranslation } from '../../i18n'
import { isKnownAuthorSaveFailure } from '../../i18n/author-save'
import { inspirationUITranslator, type InspirationUIKey } from '../../i18n/inspiration-ui'
import MasterFailure from '../agent/MasterFailure'

export default function InspirationFailure({ cause, fallback = 'generateFailed', className }: {
  cause: unknown; fallback?: InspirationUIKey; className?: string
}) {
  const { lang } = useTranslation(), t = inspirationUITranslator(lang)
  return <MasterFailure cause={cause} message={isKnownAuthorSaveFailure(cause) ? undefined : t(fallback)} className={className} />
}
