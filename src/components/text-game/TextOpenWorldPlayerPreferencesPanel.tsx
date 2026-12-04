import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useMemo, useSyncExternalStore } from 'react'
import { Accessibility, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import {
  createTextOpenWorldPlayerPreferencesStoreV1,
  TEXT_OPEN_WORLD_PLAYER_PREFERENCE_LIMITS_V1,
} from '../../lib/open-world/player-preferences'
import { createTextOpenWorldRuntimeAIPreferencesStoreV1 } from '../../lib/open-world/runtime-ai-preferences'

export interface TextOpenWorldPlayerPreferencesPanelProps {
  productionKey: string
  audioAvailable: boolean
}

export default function TextOpenWorldPlayerPreferencesPanel(
  props: TextOpenWorldPlayerPreferencesPanelProps,
) {
  const preferencesStore = useMemo(
    () => createTextOpenWorldPlayerPreferencesStoreV1({ productionKey: props.productionKey }),
    [props.productionKey],
  )
  const preferences = useSyncExternalStore(
    preferencesStore.subscribe,
    preferencesStore.getSnapshot,
    preferencesStore.getServerSnapshot,
  )
  const runtimeAIStore = useMemo(
    () => createTextOpenWorldRuntimeAIPreferencesStoreV1(props.productionKey),
    [props.productionKey],
  )
  const runtimeAI = useSyncExternalStore(
    runtimeAIStore.subscribe,
    runtimeAIStore.getSnapshot,
    runtimeAIStore.getServerSnapshot,
  )

  return <section
    className="open-world-save-settings-preferences"
    data-testid="text-open-world-player-preferences"
    aria-labelledby="text-open-world-preferences-heading"
  >
    <header>
      <span><Accessibility aria-hidden="true" /><strong id="text-open-world-preferences-heading"><SfProjectMessage id="/source_c6f3eff5883d192aa55be8a7" /></strong></span>
      <button type="button" onClick={() => { preferencesStore.reset(); runtimeAIStore.reset() }}><SfProjectMessage id="/source_8cd952ee130591f065b4fdf1" params={{p0: (<RotateCcw aria-hidden="true" />)}} /></button>
    </header>

    <div className="open-world-save-settings-fields">
      <label>
        <span><SfProjectMessage id="/source_eac5eed03faebcf7f183e4db" params={{p0: (<output><SfProjectMessage id="/source_56bc8ee71cbbde4157cba6c8" params={{p0: (preferences.fontSizePx)}} /></output>)}} /></span>
        <input
          type="range"
          min={TEXT_OPEN_WORLD_PLAYER_PREFERENCE_LIMITS_V1.fontSizePx.minimum}
          max={TEXT_OPEN_WORLD_PLAYER_PREFERENCE_LIMITS_V1.fontSizePx.maximum}
          step={1}
          value={preferences.fontSizePx}
          onChange={event => preferencesStore.write({ fontSizePx: Number(event.currentTarget.value) })}
        />
      </label>
      <label>
        <span><SfProjectMessage id="/source_4c33be39a67b05491f16b527" params={{p0: (<output>{preferences.lineHeight.toFixed(2)}</output>)}} /></span>
        <input
          type="range"
          min={TEXT_OPEN_WORLD_PLAYER_PREFERENCE_LIMITS_V1.lineHeight.minimum}
          max={TEXT_OPEN_WORLD_PLAYER_PREFERENCE_LIMITS_V1.lineHeight.maximum}
          step={0.05}
          value={preferences.lineHeight}
          onChange={event => preferencesStore.write({ lineHeight: Number(event.currentTarget.value) })}
        />
      </label>
      <label className="open-world-save-settings-toggle">
        <input
          type="checkbox"
          checked={preferences.highContrast}
          onChange={event => preferencesStore.write({ highContrast: event.currentTarget.checked })}
        />
        <span><SfProjectMessage id="/source_8cf6bfa065df549ab40fbba5" /></span>
      </label>
      <label className="open-world-save-settings-toggle">
        <input
          type="checkbox"
          checked={preferences.reducedMotion}
          onChange={event => preferencesStore.write({ reducedMotion: event.currentTarget.checked })}
        />
        <span><SfProjectMessage id="/source_5a481a1d637b2eb54d8a165b" /></span>
      </label>
      <label className="open-world-save-settings-toggle">
        <input
          type="checkbox"
          checked={preferences.muted}
          onChange={event => preferencesStore.write({ muted: event.currentTarget.checked })}
        />
        <span>{preferences.muted
          ? <><SfProjectMessage id="/source_d1e2904328bf3b45d525ba22" params={{p0: (<VolumeX aria-hidden="true" />)}} /></>
          : <><SfProjectMessage id="/source_4804e1b6c964114bf15ccfa1" params={{p0: (<Volume2 aria-hidden="true" />)}} /></>}</span>
      </label>
      <label className="open-world-save-settings-toggle">
        <input
          type="checkbox"
          checked={runtimeAI.directionEnabled}
          onChange={event => runtimeAIStore.write({ directionEnabled: event.currentTarget.checked })}
        />
        <span><SfProjectMessage id="/source_019a2dc2881da259b11b8594" /></span>
      </label>
      <label>
        <span><SfProjectMessage id="/source_9f44bbd1c7bfb6ef03fe9cbd" params={{p0: (<output>{Math.round(preferences.volume * 100)}%</output>)}} /></span>
        <input
          type="range"
          min={TEXT_OPEN_WORLD_PLAYER_PREFERENCE_LIMITS_V1.volume.minimum}
          max={TEXT_OPEN_WORLD_PLAYER_PREFERENCE_LIMITS_V1.volume.maximum}
          step={0.05}
          value={preferences.volume}
          disabled={preferences.muted}
          onChange={event => preferencesStore.write({ volume: Number(event.currentTarget.value) })}
        />
      </label>
    </div>

    <div className="open-world-save-settings-disclosure">
      <p><SfProjectMessage id="/source_14820357b1a3dec099bcdbcd" params={{p0: (<strong><SfProjectMessage id="/source_225e5d20c5cfe58de4f39f0d" /></strong>)}} /></p>
      <p><SfProjectMessage id="/source_986ba4f8df63284566af8f6d" params={{p0: (<strong><SfProjectMessage id="/source_f123ef59f57483afd074c6a9" /></strong>)}} /></p>
      <p><strong><SfProjectMessage id="/source_7b54e3746de983c99d154074" /></strong>{runtimeAI.directionEnabled
        ? <SfProjectMessage2 id="/source_072ce8cf35850d30e1556780" />
        : <SfProjectMessage2 id="/source_4f5909dab94bc04b028f2c6e" />}</p>
      <p>{props.audioAvailable
        ? <SfProjectMessage2 id="/source_08f03a32750bfa5dc7631943" />
        : <SfProjectMessage2 id="/source_032b0e06b6e64493bf7cc98c" />}</p>
      <small><SfProjectMessage id="/source_52d6c9810a08643847009771" /></small>
    </div>
  </section>
}
