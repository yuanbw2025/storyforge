import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { getAIConfigPresetApiKeyV1, readPersistedAIConfigPresetV1, useAIConfigStore, WORK_COVER_PRESET_KEY_V1 } from '../../stores/ai-config'
import { workCoverAgnesBaseV1 } from './image-recipes'
import type { CoverImageConnectionV1 } from './run'

/** Reuse only the selected preset's own paired credential. A writing model or
 * an unrelated current key never supplies the image model or permission. */
export function readWorkCoverConnectionV1(): CoverImageConnectionV1 {
  const state = useAIConfigStore.getState()
  const presetId = localStorage.getItem(WORK_COVER_PRESET_KEY_V1) ?? state.activePresetId
  const preset = presetId ? readPersistedAIConfigPresetV1(presetId) : null
  if (!preset) throw new SfProjectCopyError("/source_4611a620814046edcf3d110e", '请先在设置中选择一个图片连接预设。')
  workCoverAgnesBaseV1(preset.config)
  const apiKey = getAIConfigPresetApiKeyV1(preset).trim()
  if (!apiKey) throw new SfProjectCopyError("/source_f3b3a90efc0b75349db758e9", '图片连接没有可用凭据，请在设置中重新填写。')
  return { presetId: preset.id, imageModel: 'agnes-image-2.1-flash', config: { ...preset.config, apiKey } }
}

export function workCoverConnectionLabelV1(): string {
  const connection = readWorkCoverConnectionV1()
  const name = readPersistedAIConfigPresetV1(connection.presetId)?.name ?? getProjectCopy().text('/source_b4f34a3faa8e4f7f03397629')
  return getProjectCopy().text('/source_e77dbf0c94b82fab9b517658', { p0: `${(name)}`, p1: `${(connection.imageModel)}` })
}
