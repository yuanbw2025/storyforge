import { EDITOR_TYPOGRAPHY_OPTIONS } from '../lib/editor-typography'
import { editorUiTextV1 } from './editor-ui'
import type { LangCode } from './catalog'

const FONT_FAMILY_OPTIONS_LABELS = (ownedLocale: LangCode) => [
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_8953927c'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_bcce34b0'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_4e7617fd'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_0e8f1514'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_bba1d780'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_f18e498d')
]

const LINE_HEIGHT_OPTIONS_LABELS = (ownedLocale: LangCode) => [
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_1074c015'),
  '1.0',
  '1.15',
  '1.5',
  '2.0',
  '2.5',
  '3.0'
]

const PARAGRAPH_SPACING_OPTIONS_LABELS = (ownedLocale: LangCode) => [
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_08d7621d'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_2bae1397'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_e1725e9c'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_c375f6c2'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_40406d09'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_6879e75f')
]

export const TEXT_COLOR_PRESETS_LABELS = (ownedLocale: LangCode) => [
  editorUiTextV1(ownedLocale, 'ChapterEditor_d661c3d9'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_5887640f'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_cee22052'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_e6da54c1'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_db3d0389'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_52f354ec'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_84b34ffb'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_72d6fb12'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_3d0158cb')
]

export const BACKGROUND_COLOR_PRESETS_LABELS = (ownedLocale: LangCode) => [
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_982f5fed'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_7370c4e2'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_40b931e4'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_cc0d3631'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_8ea1fcb0'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_696e9dca'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_dbe8bb74'),
  editorUiTextV1(ownedLocale, 'RichEditorToolbar_764ba6f6')
]


/** UI and device descriptions share labels. Persist only the original option values. */
export function editorTypographyOptions(locale: LangCode) {
  const family = FONT_FAMILY_OPTIONS_LABELS(locale)
  const height = LINE_HEIGHT_OPTIONS_LABELS(locale)
  const spacing = PARAGRAPH_SPACING_OPTIONS_LABELS(locale)
  return {
    fontFamily: EDITOR_TYPOGRAPHY_OPTIONS.fontFamily.map((option, i) => ({ ...option, label: family[i] })),
    fontSize: EDITOR_TYPOGRAPHY_OPTIONS.fontSize.map(option => option.value
      ? option : { ...option, label: editorUiTextV1(locale, 'RichEditorToolbar_844b8cc8') }),
    lineHeight: EDITOR_TYPOGRAPHY_OPTIONS.lineHeight.map((option, i) => ({ ...option, label: height[i] })),
    paragraphSpacing: EDITOR_TYPOGRAPHY_OPTIONS.paragraphSpacing.map((option, i) => ({ ...option, label: spacing[i] })),
  }
}
