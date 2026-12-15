import { useCharacterStore } from '../../stores/character'
import { useTranslation } from '../../i18n'
import { characterUiTranslator, characterUiFailureText } from '../../i18n/character-ui'
import MasterFailure from '../agent/MasterFailure'

export default function CharacterReadStatus({ projectId }: { projectId: number }) {
  const { lang } = useTranslation(), t = characterUiTranslator(lang)
  const { loading, loadError, loadFailure, loadAll } = useCharacterStore()
  if (!loadError) return loading ? <p role="status" className="px-6 py-2 text-sm text-text-muted">{t('reading')}</p> : null
  return <MasterFailure className="px-6 py-3 text-sm text-error" cause={loadFailure?.cause ?? loadError} message={characterUiFailureText(lang, loadFailure?.cause ?? loadError, 'errorLoad')}>
    <p>{t('retained')}</p>
    <button type="button" className="ml-2 underline" onClick={() => { void loadAll(projectId) }}>{t('retryRead')}</button>
  </MasterFailure>
}
