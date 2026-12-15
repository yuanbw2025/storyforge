import { useState } from 'react'
import { LEGACY_SETTING_HISTORY_KEY, claimLegacySettingHistoryV1, parseLegacySettingHistory } from '../../lib/agent/legacy-setting-history'
import { useDialog } from '../shared/Dialog'
import { resolveScope } from '../../lib/workspace/scope'
import { getLang, useTranslation } from '../../i18n'
import { masterUITranslator } from '../../i18n/master-ui'
import MasterFailure from './MasterFailure'

export default function LegacySettingHistory({ projectId, worldGroupId, onClaimed }: { projectId: number; worldGroupId: number | null; onClaimed: () => void }) {
  const dialog = useDialog()
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  const [opened, setOpened] = useState(false)
  const [raw, setRaw] = useState<string | null>(null)
  const [error, setError] = useState<{ cause: unknown; unreadable?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const inspect = () => {
    setError(null)
    try { setRaw(localStorage.getItem(LEGACY_SETTING_HISTORY_KEY)); setOpened(true) } catch (cause) { setError({ cause, unreadable: true }) }
  }
  const download = () => {
    if (!raw) return
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
    const link = document.createElement('a'); link.href = url; link.download = 'storyforge-unclaimed-setting-history.json'; link.click(); URL.revokeObjectURL(url)
  }
  const claim = async () => {
    if (!raw || busy) return
    setBusy(true); setError(null)
    try {
      parseLegacySettingHistory(raw)
      const scope = await resolveScope({ projectId })
      if (!await dialog.confirm({ title: () => masterUITranslator(getLang())('legacyClaimTitle'), message: () => masterUITranslator(getLang())('legacyClaimHelp'), confirmText: () => masterUITranslator(getLang())('legacyClaimCopy'), cancelText: () => masterUITranslator(getLang())('cancel'), tone: 'info' })) return
      await claimLegacySettingHistoryV1(projectId, worldGroupId, raw, scope)
      onClaimed()
    } catch (cause) { setError({ cause }) }
    finally { setBusy(false) }
  }
  return <div className="space-y-2 text-xs">
    <button type="button" onClick={inspect} className="text-text-muted underline">{t('legacyInspect')}</button>
    {opened && <div className="rounded border border-border p-3">
      <p>{t('legacyUnclaimedHelp')}</p>
      {raw ? <><pre data-i18n-original-content="legacy-history" className="my-2 max-h-48 overflow-auto whitespace-pre-wrap break-all">{raw}</pre><div className="flex gap-3"><button type="button" onClick={download}>{t('legacyExport')}</button><button type="button" disabled={busy} onClick={() => void claim()} className="text-accent">{t('legacyClaimCurrent')}</button></div></> : <p>{t('legacyNothingToClaim')}</p>}
    </div>}
    {error && <MasterFailure cause={error.cause} message={error.unreadable ? t('legacyUnreadable') : undefined} />}
  </div>
}
