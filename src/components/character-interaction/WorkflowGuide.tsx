import { useTranslation } from '../../i18n'
import { characterInteractionText, type CharacterInteractionKey } from '../../i18n/character-interaction'
import type {ChatAuthoringSettings} from '../../lib/character-interaction/authoring-contract'

/** Navigation over the existing draft/production flow; never authorizes a build. */
export default function WorkflowGuide({page, settings, worldSelected, hasProduction, hasRelease, busy, onNavigate}: {
  page: string
  settings: ChatAuthoringSettings
  worldSelected: boolean
  hasProduction: boolean
  hasRelease: boolean
  busy: boolean
  onNavigate: (page: string) => void
}) {
  const { lang } = useTranslation()
  const ct = (key: CharacterInteractionKey) => characterInteractionText(lang, key)
  if (settings.version !== 3 || settings.mode !== 'single' || ['play', 'history', 'memory-review', 'library'].includes(page)) return null
  const castCount = settings.characters.length + (settings.privateCharacters?.length ?? 0)
  const next = hasRelease
    ? {page: 'play', label: ct('chatPage92'), detail: ct('chatPage96')}
    : hasProduction
      ? {page: 'production', label: ct('chatPage97'), detail: ct('chatPage98')}
      : !settings.playerRole.trim() || !settings.openingSituation.trim()
        ? {page: 'vision', label: ct('chatPage99'), detail: ct('chatPage100')}
        : !worldSelected
          ? {page: 'source', label: ct('chatPage101'), detail: ct('chatPage102')}
          : castCount !== 1 || !settings.sourceReview
            ? {page: 'cast', label: ct('chatPage103'), detail: ct('chatPage104')}
            : {page: 'confirm', label: ct('chatPage105'), detail: ct('chatPage106')}
  return <section className="lf-paper space-y-2" aria-label={ct('chatPage107')}>
    <h3>{ct('chatPage108')}</h3>
    <p>{ct('chatPage109')}</p>
    <p>{next.detail}</p>
    <p className="text-sm text-text-muted">{ct('chatPage110')}</p>
    {page !== next.page && <button type="button" className="lf-action lf-action-primary" disabled={busy} onClick={() => onNavigate(next.page)}>{next.label}</button>}
  </section>
}
