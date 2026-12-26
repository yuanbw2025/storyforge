import { editorTypographyOptions } from '../../i18n/editor-option-labels'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import directory from '../../i18n/catalog.json'
import type { McpAppearanceChange, McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readTtrpgOpenPreviewEnabledV1, saveTtrpgOpenPreviewEnabledV1 } from '../ttrpg/open-preview-preferences'
import { readTtrpgNarratorVoiceV1, readTtrpgNarrationRateV1, saveTtrpgNarratorVoiceV1, saveTtrpgNarrationRateV1,
  TTRPG_NARRATOR_VOICES_V1, TTRPG_NARRATION_RATES_V1 } from '../ttrpg/narration-listening-preferences'
import { loadAvgReaderPreferencesV1, saveAvgReaderPreferencesV1 } from '../avg/reader-preferences'
import { INPUT_AREA_FIELDS_V1, INPUT_AREA_ROLES_V1, isInputAreaLayoutKeyV1, readInputAreaPreferencesV1,
  saveInputAreaBoxV1, type InputAreaDesiredBoxV1 } from '../input-area-layout'
import { isMemoryEngineeringRuntimeEnabledV1, setMemoryEngineeringRuntimeEnabledV1 } from '../memory/runtime'
import { changeLanguage, getLang } from '../../i18n'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { EDITOR_TYPOGRAPHY_OPTIONS, loadEditorTypography, saveEditorTypography } from '../editor-typography'
import {
  applyStoryForgeTheme, getStoryForgeTheme, getThemeWorkspaceOpacity, setThemeWorkspaceOpacity,
  supportsThemeWorkspaceOpacity, THEME_OPTIONS,
} from '../theme'
import { assertMcpAuthorization, McpActionError, type McpAuthorization } from './authorization'

const labels = { 'zh-CN': directory['zh-CN'].name, en: 'English' }
type AppearanceRequest = McpToolArguments['storyforge_device_appearance_set']

function readDeviceAppearance() {
  const theme = getStoryForgeTheme()
  return { language: getLang(), theme, workspaceOpacity: supportsThemeWorkspaceOpacity(theme) ? getThemeWorkspaceOpacity() : null,
    editorTypography: loadEditorTypography(), inputArea: readInputAreaPreferencesV1(), openTablePreview: readTtrpgOpenPreviewEnabledV1(),
    openTablePreviewForced: import.meta.env.VITE_ENABLE_TTRPG_OPEN_PREVIEW === '1',
    narratorVoice: readTtrpgNarratorVoiceV1(), narrationRate: readTtrpgNarrationRateV1(), avgReader: loadAvgReaderPreferencesV1() }
}

export async function describeMcpAppearance() {
  const state = readDeviceAppearance()
  return {
    ...state, revision: await hashCanonicalValue(state),
    inputAreaKeys: INPUT_AREA_FIELDS_V1.flatMap(field => INPUT_AREA_ROLES_V1.map(role => field + '/' + role)),
    languages: Object.entries(labels).map(([id, name]) => ({ id, name })),
    themes: THEME_OPTIONS.map(({ id, name, group }) => ({ id, name, group, workspaceOpacity: supportsThemeWorkspaceOpacity(id) })),
    narratorVoices: TTRPG_NARRATOR_VOICES_V1, narrationRates: TTRPG_NARRATION_RATES_V1,
    editorTypographyOptions: editorTypographyOptions(state.language),
  }
}

function appearanceValue(state: ReturnType<typeof readDeviceAppearance>, change: McpAppearanceChange) {
  switch (change.setting) {
    case 'inputArea': {
      const { key, value } = change
      if (!isInputAreaLayoutKeyV1(key)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_dbe47dd33a291bbf3186cdbb', 'Select a registered input area field and role.'))
      if (!state.inputArea.persistable) throw new McpActionError('not_available', new ProjectCopyText('/source_eee97777b011f0fa9864ff08', 'The current input preference store cannot be updated.'))
      const size = (box?: InputAreaDesiredBoxV1 | null) => key + ' · ' + (box ? box.width + ' × ' + box.height : 'auto')
      return { current: size(state.inputArea.boxes[key]), desired: size(value) }
    }
    case 'openTablePreview':
      if (state.openTablePreviewForced) throw new McpActionError('not_available', new ProjectCopyText('/source_2a2332b46269f2129dbe190f', 'The preview is enabled by this build.'))
      return { current: String(state.openTablePreview), desired: String(change.value) }
    case 'narrationRate':
      if (!TTRPG_NARRATION_RATES_V1.some(rate => rate === change.value)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_b50ec7e66716dc9ba808af65', 'Select a listed rate.'))
      return { current: String(state.narrationRate), desired: String(change.value) }
    case 'narratorVoice': return { current: state.narratorVoice, desired: change.value }
    case 'avgReader': {
      const { property, value } = change
      const valid = typeof state.avgReader[property] === 'boolean' ? typeof value === 'boolean'
        : property === 'autoDelayMs' ? value === null || typeof value === 'number' && value >= 0 && value <= 5000
          : typeof value === 'number' && (property === 'textSpeed' ? value >= 1 && value <= 200 : value >= 0 && value <= 1)
      if (!valid) throw new McpActionError('invalid_input', new ProjectCopyText('/source_0f6e7529bfe5fbbc6fe21dac', 'Select a valid native reader preference.'))
      return { current: property + ' · ' + String(state.avgReader[property]), desired: property + ' · ' + String(value) }
    }
    case 'theme': {
      const theme = THEME_OPTIONS.find(entry => entry.id === change.value)
      if (!theme) throw new McpActionError('invalid_input', new ProjectCopyText('/source_6c5e46981883896f9d8cb378', 'Choose a theme from the connected StoryForge application.'))
      return { current: THEME_OPTIONS.find(entry => entry.id === state.theme)?.name ?? state.theme, desired: theme.name, themeId: theme.id }
    }
    case 'language': return { current: directory[state.language].name, desired: labels[change.value] }
    case 'workspaceOpacity':
      if (state.workspaceOpacity == null) throw new McpActionError('not_available', new ProjectCopyText('/source_af514b3476e8a58c099648ea', 'The active theme does not support workspace opacity.'))
      return { current: state.workspaceOpacity + '%', desired: change.value === null ? null : change.value + '%' }
    case 'editorTypography': {
      const options = EDITOR_TYPOGRAPHY_OPTIONS[change.property]
      const option = options.find(entry => entry.value === change.value)
      if (!option) throw new McpActionError('invalid_input', new ProjectCopyText('/source_d68611f6468f41b3f8e6d211', 'Choose a typography value from the native editor’s options.'))
      const raw = state.editorTypography[change.property]
      return { typographyProperty: change.property, current: options.find(entry => entry.value === raw)?.label ?? raw, desired: option.label }
    }
  }
}

function appearanceConflict() {
  return new McpActionError('conflict', new ProjectCopyText('/source_252c6f504ca926b9de0a5e6e', 'StoryForge appearance changed. Read the current preferences before requesting another change.'))
}

async function assertAppearanceRevision(state: ReturnType<typeof readDeviceAppearance>, expected: string) {
  if (await hashCanonicalValue(state) !== expected || canonicalStringify(readDeviceAppearance()) !== canonicalStringify(state)) {
    throw appearanceConflict()
  }
}

type MemoryPreference = McpToolArguments['storyforge_device_memory_workspace_set']
export async function readMcpMemoryPreference() {
  const enabled = isMemoryEngineeringRuntimeEnabledV1()
  return { enabled, revision: await hashCanonicalValue({ enabled }) }
}
export async function previewMcpMemoryPreference(input: MemoryPreference) {
  const before = await readMcpMemoryPreference()
  if (before.revision !== input.expectedRevision || before.enabled !== isMemoryEngineeringRuntimeEnabledV1()) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_092fe22d981fa8bd7e5ef8f8', 'Read the current memory workspace switch again.'))
  }
  return { current: String(before.enabled), desired: String(input.enabled), setting: 'memoryWorkspace' as const, typographyProperty: undefined }
}
export async function setMcpMemoryPreference(auth: McpAuthorization, input: MemoryPreference) {
  const { current } = await previewMcpMemoryPreference(input)
  assertMcpAuthorization(auth)
  if (auth.capability !== 'device-memory-workspace' || current !== String(isMemoryEngineeringRuntimeEnabledV1())) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_7e4aa25776cc721e914862cb', 'Check the current grant and memory workspace switch.'))
  }
  setMemoryEngineeringRuntimeEnabledV1(input.enabled)
  const actual = await readMcpMemoryPreference()
  if (actual.enabled !== input.enabled) throw new McpActionError('not_available', new ProjectCopyText('/source_82f9ecaaadad161ab7b139a2', 'The memory workspace preference could not be saved.'))
  return actual
}

export async function previewMcpAppearance(input: AppearanceRequest) {
  const state = readDeviceAppearance()
  await assertAppearanceRevision(state, input.expectedRevision)
  const { current, desired, typographyProperty } = appearanceValue(state, input.change)
  return { setting: input.change.setting, current, desired, typographyProperty }
}

export async function setMcpAppearance(auth: McpAuthorization, input: AppearanceRequest) {
  const state = readDeviceAppearance()
  await assertAppearanceRevision(state, input.expectedRevision)
  const change = input.change
  const choice = appearanceValue(state, change)
  assertMcpAuthorization(auth)
  switch (change.setting) {
    case 'inputArea':
      if (!isInputAreaLayoutKeyV1(change.key)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_3b2e5968ca238e95a6782da0', 'Select a registered input area.'))
      saveInputAreaBoxV1(change.key, change.value)
      break
    case 'openTablePreview': saveTtrpgOpenPreviewEnabledV1(change.value); break
    case 'narratorVoice': saveTtrpgNarratorVoiceV1(change.value); break
    case 'narrationRate': saveTtrpgNarrationRateV1(change.value); break
    case 'avgReader': saveAvgReaderPreferencesV1({ ...state.avgReader, [change.property]: change.value }); break
    case 'language': {
      // Loading a locale crosses both a dictionary and a native-client boundary.
      const approved = canonicalStringify(state)
      const switched = await changeLanguage(change.value, () => {
        try { assertMcpAuthorization(auth) } catch { return false }
        return canonicalStringify(readDeviceAppearance()) === approved
      })
      if (!switched) {
        assertMcpAuthorization(auth)
        throw appearanceConflict()
      }
      break
    }
    case 'theme':
      if (!choice.themeId) throw new McpActionError('invalid_input', new ProjectCopyText('/source_df79970a7d7e821658945698', 'Choose a known StoryForge theme.'))
      applyStoryForgeTheme(choice.themeId)
      break
    case 'workspaceOpacity': setThemeWorkspaceOpacity(change.value); break
    case 'editorTypography': saveEditorTypography({ ...state.editorTypography, [change.property]: change.value }); break
  }
  const actual = readDeviceAppearance()
  const value = change.setting === 'editorTypography' ? actual.editorTypography[change.property]
    : change.setting === 'avgReader' ? actual.avgReader[change.property]
      : change.setting === 'inputArea' ? (isInputAreaLayoutKeyV1(change.key) ? actual.inputArea.boxes[change.key] ?? null : undefined)
        : actual[change.setting]
  if ((change.setting !== 'workspaceOpacity' || change.value !== null) && (canonicalStringify(value) !== canonicalStringify(change.value) || (change.setting === 'inputArea' && !actual.inputArea.persistable))) {
    throw new ProjectCopyError('/source_1f3200b06d7f376e94a790c1', 'The selected appearance preference could not be read back.')
  }
  return { ...actual, revision: await hashCanonicalValue(actual), setting: change.setting, typographyProperty: choice.typographyProperty, value }
}
