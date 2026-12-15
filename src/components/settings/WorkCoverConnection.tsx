import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"

import { useAIConfigStore } from '../../stores/ai-config'
import { workCoverAgnesBaseV1 } from '../../lib/work-cover/image-recipes'

export default function WorkCoverConnection() {
  const sfProjectCopy = useSfProjectCopy()

  const { presets, workCoverPresetId, activePresetId, setWorkCoverPresetId } = useAIConfigStore()
  const [error, setError] = useSfProjectMessageState('')
  const eligible = presets.filter(preset => { try { workCoverAgnesBaseV1(preset.config); return true } catch { return false } })
  return <div className="mb-4 rounded-lg border border-border bg-bg-base p-3">
    <label className="text-sm text-text-secondary flex flex-wrap items-center gap-2"><SfProjectMessage id="/source_88a644b940b266b99fafa8fa" params={{p0: (<select aria-label={sfProjectCopy.text("/source_78c1e09b414d1fc5224ca37e")} value={workCoverPresetId ?? ''} onChange={event => {
        try { setWorkCoverPresetId(event.target.value || null); setError('') } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
      }} className="min-w-0 max-w-full rounded border border-border bg-bg-surface px-2 py-1 text-sm">
        <option value=""><SfProjectMessage id="/source_0f352830549f1aec170f7423" params={{p0: (activePresetId ? '' : getSfHelperCopy().text("/source_d59add8ab99208cdf3e02832"))}} /></option>
        {eligible.map(preset => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
      </select>)}} /></label>
    <p className="text-xs text-text-muted mt-2"><SfProjectMessage id="/source_1cc6a35a8022ae8846d61b6b" /></p>
    {!eligible.length && <p className="text-xs text-text-muted mt-2"><SfProjectMessage id="/source_3f2f01b6dfffc95642758d2a" /></p>}
    {error && <p role="alert">{error}</p>}
  </div>
}
