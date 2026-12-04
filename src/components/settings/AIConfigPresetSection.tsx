import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { Pencil, X } from 'lucide-react'
import type { AIConfigPreset } from '../../lib/types'

interface Props {
  presets: AIConfigPreset[]
  activePresetId: string | null
  editingPreset: AIConfigPreset | null
  savingPreset: boolean
  presetName: string
  onPresetNameChange: (name: string) => void
  onStartSaving: () => void
  onCancelSaving: () => void
  onSavePreset: () => void
  onApplyPreset: (id: string) => void
  onUpdatePreset: (id: string) => void
  onRenamePreset: (id: string, name: string) => void
  onDeletePreset: (id: string, name: string) => void
}

export default function AIConfigPresetSection({
  presets,
  activePresetId,
  editingPreset,
  savingPreset,
  presetName,
  onPresetNameChange,
  onStartSaving,
  onCancelSaving,
  onSavePreset,
  onApplyPreset,
  onUpdatePreset,
  onRenamePreset,
  onDeletePreset,
}: Props) {
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  return (
    <div className="mb-4 pb-4 border-b border-border/50">
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm text-text-secondary"><SfProjectMessage id="/source_cd9195dbe4e17ec646b0e534" /></label>
        {editingPreset && !savingPreset ? (
          <div className="flex items-center gap-1.5">
            <button onClick={() => onUpdatePreset(editingPreset.id)}
              title={sfProjectCopy2.text("/source_0a67bc3859f67320e590e2f0", {p0: (`${(editingPreset.name)}`)})}
              className="text-xs px-2.5 py-1 rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors"><SfProjectMessage id="/source_88db6b6e916c6b9a13629ac7" params={{p0: (editingPreset.name)}} /></button>
            <button onClick={onStartSaving}
              className="text-xs px-2.5 py-1 rounded-lg bg-bg-elevated text-text-secondary border border-border hover:text-accent hover:border-accent/50 transition-colors">
              <SfProjectMessage id="/source_e9b467f364767f680baad849" /></button>
          </div>
        ) : savingPreset ? (
          <div className="flex items-center gap-1.5">
            <input autoFocus value={presetName} onChange={event => onPresetNameChange(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') onSavePreset()
                if (event.key === 'Escape') onCancelSaving()
              }}
              placeholder={sfProjectCopy.text("/source_3a63df973d455e6eb2f2199a")}
              className="px-2 py-1 bg-bg-base border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent w-44" />
            <button onClick={onSavePreset} className="px-2 py-1 text-xs bg-accent text-white rounded hover:bg-accent-hover"><SfProjectMessage2 id="/source_ea7a13a92d8a6e484225ca53" /></button>
            <button onClick={onCancelSaving} className="px-2 py-1 text-xs text-text-muted hover:text-text-primary"><SfProjectMessage2 id="/source_215e853d69bb5f2b982b1335" /></button>
          </div>
        ) : (
          <button onClick={onStartSaving}
            className="text-xs px-2.5 py-1 rounded-lg bg-bg-elevated text-text-secondary border border-border hover:text-accent hover:border-accent/50 transition-colors">
            <SfProjectMessage id="/source_0843c1928a6e5d47bade6f02" /></button>
        )}
      </div>

      {presets.length === 0 ? (
        <p className="text-[13px] text-text-muted"><SfProjectMessage id="/source_71ddfe39e904706a74a0f7da" /></p>
      ) : (
        <div className="flex items-center gap-1.5 flex-wrap">
          {presets.map(preset => (
            <div key={preset.id}
              className={`group flex items-center gap-1 pl-2.5 pr-1 py-1 text-xs rounded-full border transition-colors ${
                activePresetId === preset.id
                  ? 'bg-accent text-white border-accent'
                  : 'bg-bg-base text-text-secondary border-border hover:border-accent/50'
              }`}>
              <button onClick={() => onApplyPreset(preset.id)} title={`${preset.config.provider} · ${preset.config.model}`}>{preset.name}</button>
              {activePresetId === preset.id && (
                <button onClick={() => onUpdatePreset(preset.id)} title={sfProjectCopy.text("/source_be114f9727d0651ceea61e76")} className="opacity-70 hover:opacity-100"><SfProjectMessage2 id="/source_ea7a13a92d8a6e484225ca53" /></button>
              )}
              <button onClick={() => onRenamePreset(preset.id, preset.name)} title={sfProjectCopy3.text("/source_dcaee84de60cd9aab46e165a")}
                className="opacity-0 group-hover:opacity-70 hover:opacity-100" aria-label={sfProjectCopy2.text("/source_2d73673f64ad35cdb19c9b53", {p0: (`${(preset.name)}`)})}>
                <Pencil className="h-3 w-3" />
              </button>
              <button onClick={() => onDeletePreset(preset.id, preset.name)} title={sfProjectCopy3.text("/source_8b419ccfd7946b7829bd38fb")}
                className="opacity-0 group-hover:opacity-70 hover:opacity-100 hover:text-red-400" aria-label={sfProjectCopy2.text("/source_3bba3d54059b02ca7d22152b", {p0: (`${(preset.name)}`)})}>
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      {presets.length > 0 && (
        <p className="mt-2 text-[11px] text-text-muted"><SfProjectMessage id="/source_bbad5fee9b96d831089d6752" /></p>
      )}
    </div>
  )
}
