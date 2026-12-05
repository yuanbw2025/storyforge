import type { McpAppearanceChange, McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { getLang, setLang } from '../../i18n'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { EDITOR_TYPOGRAPHY_OPTIONS, loadEditorTypography, saveEditorTypography } from '../editor-typography'
import {
  applyStoryForgeTheme, getStoryForgeTheme, getThemeWorkspaceOpacity, setThemeWorkspaceOpacity,
  supportsThemeWorkspaceOpacity, THEME_OPTIONS,
} from '../theme'
import { assertMcpAuthorization, McpActionError, type McpAuthorization } from './authorization'

const labels = { 'zh-CN': '简体中文', en: 'English' }
type AppearanceRequest = McpToolArguments['storyforge_device_appearance_set']

function readDeviceAppearance() {
  const theme = getStoryForgeTheme()
  return { language: getLang(), theme, workspaceOpacity: supportsThemeWorkspaceOpacity(theme) ? getThemeWorkspaceOpacity() : null,
    editorTypography: loadEditorTypography() }
}

export async function describeMcpAppearance() {
  const state = readDeviceAppearance()
  return {
    ...state, revision: await hashCanonicalValue(state),
    languages: Object.entries(labels).map(([id, name]) => ({ id, name })),
    themes: THEME_OPTIONS.map(({ id, name, group }) => ({ id, name, group, workspaceOpacity: supportsThemeWorkspaceOpacity(id) })),
    editorTypographyOptions: EDITOR_TYPOGRAPHY_OPTIONS,
  }
}

function appearanceValue(state: ReturnType<typeof readDeviceAppearance>, change: McpAppearanceChange) {
  switch (change.setting) {
    case 'theme': {
      const theme = THEME_OPTIONS.find(entry => entry.id === change.value)
      if (!theme) throw new McpActionError('invalid_input', 'Choose a theme from the connected StoryForge application.')
      return { current: THEME_OPTIONS.find(entry => entry.id === state.theme)?.name ?? state.theme, desired: theme.name, themeId: theme.id }
    }
    case 'language': return { current: labels[state.language], desired: labels[change.value] }
    case 'workspaceOpacity':
      if (state.workspaceOpacity == null) throw new McpActionError('not_available', 'The active theme does not support workspace opacity.')
      return { current: state.workspaceOpacity + '%', desired: change.value === null ? null : change.value + '%' }
    case 'editorTypography': {
      const options = EDITOR_TYPOGRAPHY_OPTIONS[change.property]
      const option = options.find(entry => entry.value === change.value)
      if (!option) throw new McpActionError('invalid_input', 'Choose a typography value from the native editor’s options.')
      const raw = state.editorTypography[change.property]
      return { typographyProperty: change.property, current: options.find(entry => entry.value === raw)?.label ?? raw, desired: option.label }
    }
  }
}

async function assertAppearanceRevision(state: ReturnType<typeof readDeviceAppearance>, expected: string) {
  if (await hashCanonicalValue(state) !== expected || canonicalStringify(readDeviceAppearance()) !== canonicalStringify(state)) {
    throw new McpActionError('conflict', 'StoryForge appearance changed. Read the current preferences before requesting another change.')
  }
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
    case 'language': setLang(change.value); break
    case 'theme':
      if (!choice.themeId) throw new McpActionError('invalid_input', 'Choose a known StoryForge theme.')
      applyStoryForgeTheme(choice.themeId)
      break
    case 'workspaceOpacity': setThemeWorkspaceOpacity(change.value); break
    case 'editorTypography': saveEditorTypography({ ...state.editorTypography, [change.property]: change.value }); break
  }
  const actual = readDeviceAppearance()
  const value = change.setting === 'editorTypography' ? actual.editorTypography[change.property] : actual[change.setting]
  if (change.value !== null && value !== change.value) {
    throw Error('The selected appearance preference could not be read back.')
  }
  return { ...actual, revision: await hashCanonicalValue(actual), setting: change.setting, typographyProperty: choice.typographyProperty, value }
}
