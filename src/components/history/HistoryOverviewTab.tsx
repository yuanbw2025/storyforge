import { HistoryTextAIButton } from './HistoryTextAuthoring'
import { inputAreaLayoutV1 } from '../../lib/input-area-layout'
import { InlineTextarea, type InlineSave } from '../shared/InlineEdit'
import { useWorldSettingsLayout } from '../longform/WorldSettingsLayout'
import { useTranslation } from '../../i18n'
import { historyUITranslator, historyTextLabel } from '../../i18n/history-ui'

import type { LocalSaveContractV1 } from '../../lib/authoring/local-save-evidence'

interface Props {
  resizableInputs?: boolean
  overview: string
  eraSystem: string
  onSaveOverview: InlineSave
  onSaveEraSystem: InlineSave
  localSaves?: Partial<Record<'overview' | 'eraSystem', LocalSaveContractV1>>
}

export default function HistoryOverviewTab({
  resizableInputs = false, localSaves,
  overview,
  eraSystem,
  onSaveOverview,
  onSaveEraSystem,
}: Props) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const compact = useWorldSettingsLayout()
  return (
    <div className={compact ? 'lf-world-field space-y-4' : 'space-y-6 max-w-4xl'}>
      <div className="bg-bg-surface border border-border rounded-xl p-5 space-y-2">
        <label className="block text-sm font-medium text-text-primary">{historyTextLabel(lang, 'overview')}<HistoryTextAIButton field="overview"/></label>
        <p className="text-xs text-text-muted">{t('overviewDescription')}</p>
        <InlineTextarea markdownRead minRows={5}
          inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.overview')}
          localSave={localSaves?.overview}
          value={overview}
          onChange={onSaveOverview}
          placeholder={t('overviewExample')}
          className="w-full h-36 p-3 bg-bg-base border border-border rounded-lg text-text-primary text-sm resize-y focus:outline-none focus:border-accent"
        />
      </div>

      <div className="bg-bg-surface border border-border rounded-xl p-5 space-y-2">
        <label className="block text-sm font-medium text-text-primary">{historyTextLabel(lang, 'eraSystem')}<HistoryTextAIButton field="eraSystem"/></label>
        <p className="text-xs text-text-muted">{t('calendarDescription')}</p>
        <InlineTextarea markdownRead minRows={3}
          inputAreaLayout={inputAreaLayoutV1(resizableInputs, 'history.eraSystem')}
          localSave={localSaves?.eraSystem}
          value={eraSystem}
          onChange={onSaveEraSystem}
          placeholder={t('calendarExample')}
          className="w-full h-24 p-3 bg-bg-base border border-border rounded-lg text-text-primary text-sm resize-y focus:outline-none focus:border-accent"
        />
      </div>
    </div>
  )
}
