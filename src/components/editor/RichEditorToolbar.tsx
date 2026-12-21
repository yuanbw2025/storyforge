
import { editorUiTextV1 } from '../../i18n/editor-ui'
import { BACKGROUND_COLOR_PRESETS_LABELS, TEXT_COLOR_PRESETS_LABELS, editorTypographyOptions } from '../../i18n/editor-option-labels'
import { getLang, useTranslation } from '../../i18n'
import type { MouseEventHandler } from 'react'
import {
  Bold as BoldIcon,
  Heading2,
  Heading3,
  Italic as ItalicIcon,
  List as ListIcon,
  ListOrdered,
  Minus,
  PaintBucket,
  Palette,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
} from 'lucide-react'
import type { EditorTypography } from '../../lib/editor-typography'
import { BACKGROUND_COLOR_PRESETS, TEXT_COLOR_PRESETS } from '../../lib/editor/rich-editor-format'

interface Props {
  typography: EditorTypography
  colorInputValue: string
  backgroundColorInputValue: string
  wordCount: number
  active: {
    bold: boolean
    italic: boolean
    strike: boolean
    heading2: boolean
    heading3: boolean
    bulletList: boolean
    orderedList: boolean
    blockquote: boolean
  }
  canUndo: boolean
  canRedo: boolean
  onMouseDownCapture: MouseEventHandler<HTMLDivElement>
  onTypographyChange: (patch: Partial<EditorTypography>) => void
  onTextColorChange: (color: string) => void
  onClearTextColor: () => void
  onBackgroundColorChange: (color: string) => void
  onBold: () => void
  onItalic: () => void
  onStrike: () => void
  onHeading2: () => void
  onHeading3: () => void
  onBulletList: () => void
  onOrderedList: () => void
  onBlockquote: () => void
  onHorizontalRule: () => void
  onUndo: () => void
  onRedo: () => void
}

export default function RichEditorToolbar({
  typography,
  colorInputValue,
  backgroundColorInputValue,
  wordCount,
  active,
  canUndo,
  canRedo,
  onMouseDownCapture,
  onTypographyChange,
  onTextColorChange,
  onClearTextColor,
  onBackgroundColorChange,
  onBold,
  onItalic,
  onStrike,
  onHeading2,
  onHeading3,
  onBulletList,
  onOrderedList,
  onBlockquote,
  onHorizontalRule,
  onUndo,
  onRedo,
}: Props) {
  useTranslation()
  const options = editorTypographyOptions(getLang())
  const foreground = TEXT_COLOR_PRESETS_LABELS(getLang())
  const background = BACKGROUND_COLOR_PRESETS_LABELS(getLang())

  const selectCls = 'h-8 rounded-md border border-border bg-bg-surface px-2 text-xs text-text-secondary outline-none transition-colors hover:text-text-primary focus:border-accent'
  const buttonClass = (isActive: boolean) =>
    `p-1.5 rounded text-xs transition-colors ${isActive
      ? 'bg-accent/20 text-accent'
      : 'text-text-muted hover:text-text-primary hover:bg-bg-hover'}`

  return (
    <div
      className="flex items-center gap-1.5 px-2 py-2 border-b border-border bg-bg-elevated flex-wrap"
      onMouseDownCapture={onMouseDownCapture}
    >
      <select aria-label={editorUiTextV1(getLang(), 'RichEditorToolbar_078838da')} value={typography.fontFamily}
        onChange={event => onTypographyChange({ fontFamily: event.target.value })}
        className={`${selectCls} w-32`} title={editorUiTextV1(getLang(), 'RichEditorToolbar_6a7e2a0d')}>
        {options.fontFamily.map(option => (
          <option key={option.label} value={option.value} style={{ fontFamily: option.preview }}>{option.label}</option>
        ))}
      </select>
      <select aria-label={editorUiTextV1(getLang(), 'RichEditorToolbar_f71561b5')} value={typography.fontSize}
        onChange={event => onTypographyChange({ fontSize: event.target.value })}
        className={`${selectCls} w-20`} title={editorUiTextV1(getLang(), 'RichEditorToolbar_a607f10b')}>
        {options.fontSize.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <select aria-label={editorUiTextV1(getLang(), 'RichEditorToolbar_40026aad')} value={typography.lineHeight}
        onChange={event => onTypographyChange({ lineHeight: event.target.value })}
        className={`${selectCls} w-24`} title={editorUiTextV1(getLang(), 'RichEditorToolbar_394cf7c0')}>
        {options.lineHeight.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <select aria-label={editorUiTextV1(getLang(), 'RichEditorToolbar_84cf04d6')} value={typography.paragraphSpacing}
        onChange={event => onTypographyChange({ paragraphSpacing: event.target.value })}
        className={`${selectCls} w-24`} title={editorUiTextV1(getLang(), 'RichEditorToolbar_3bf544ab')}>
        {options.paragraphSpacing.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <div className="flex items-center gap-1 rounded-md border border-border bg-bg-surface px-1.5 py-1" title={editorUiTextV1(getLang(), 'RichEditorToolbar_02c08bf9')}>
        <Palette className="h-3.5 w-3.5 text-text-muted" />
        <input aria-label={editorUiTextV1(getLang(), 'RichEditorToolbar_02c08bf9')} type="color" value={colorInputValue}
          onChange={event => onTextColorChange(event.target.value)}
          className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0" />
        <div className="hidden items-center gap-0.5 md:flex">
          {TEXT_COLOR_PRESETS.map((option, index) => ({ ...option, label: foreground[index] })).map(color => (
            <button key={color.label} type="button" aria-label={editorUiTextV1(getLang(), 'RichEditorToolbar_5010383f', { p0: String(color.label) })}
              onClick={() => onTextColorChange(color.value)}
              className="h-4 w-4 rounded border border-border hover:border-accent"
              style={{ backgroundColor: color.value }} />
          ))}
        </div>
        <button type="button" onClick={onClearTextColor}
          className="px-1 text-[10px] text-text-muted hover:text-text-primary">{editorUiTextV1(getLang(), 'RichEditorToolbar_59854abf')}</button>
      </div>
      <div className="flex items-center gap-1 rounded-md border border-border bg-bg-surface px-1.5 py-1" title={editorUiTextV1(getLang(), 'RichEditorToolbar_3920844f')}>
        <PaintBucket className="h-3.5 w-3.5 text-text-muted" />
        <input aria-label={editorUiTextV1(getLang(), 'RichEditorToolbar_3920844f')} type="color" value={backgroundColorInputValue}
          onChange={event => onBackgroundColorChange(event.target.value)}
          className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0" />
        <div className="hidden items-center gap-0.5 md:flex">
          {BACKGROUND_COLOR_PRESETS.map((option, index) => ({ ...option, label: background[index] })).map(color => (
            <button key={color.label} type="button" aria-label={color.label}
              onClick={() => onBackgroundColorChange(color.value)}
              className="h-4 w-4 rounded border border-border hover:border-accent"
              style={{
                backgroundColor: color.value === '#00000000' ? 'transparent' : color.value,
                backgroundImage: color.value === '#00000000'
                  ? 'linear-gradient(135deg, transparent 45%, var(--error) 46%, var(--error) 54%, transparent 55%)'
                  : undefined,
              }} />
          ))}
        </div>
      </div>
      <div className="w-px h-5 bg-border mx-0.5" />
      <button type="button" onClick={onBold} className={buttonClass(active.bold)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_4d82b688')}><BoldIcon className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={onItalic} className={buttonClass(active.italic)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_9a69f93f')}><ItalicIcon className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={onStrike} className={buttonClass(active.strike)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_5b050892')}><Strikethrough className="w-3.5 h-3.5" /></button>
      <div className="w-px h-4 bg-border mx-1" />
      <button type="button" onClick={onHeading2} className={buttonClass(active.heading2)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_d69947f3')}><Heading2 className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={onHeading3} className={buttonClass(active.heading3)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_7d96cb13')}><Heading3 className="w-3.5 h-3.5" /></button>
      <div className="w-px h-4 bg-border mx-1" />
      <button type="button" onClick={onBulletList} className={buttonClass(active.bulletList)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_9ee5773e')}><ListIcon className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={onOrderedList} className={buttonClass(active.orderedList)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_5d0bb271')}><ListOrdered className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={onBlockquote} className={buttonClass(active.blockquote)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_e0ec651f')}><Quote className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={onHorizontalRule} className={buttonClass(false)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_55e1cba5')}><Minus className="w-3.5 h-3.5" /></button>
      <div className="flex-1" />
      <span className="text-[11px] text-text-muted font-mono px-1.5 tabular-nums select-none" title={editorUiTextV1(getLang(), 'RichEditorToolbar_02494bf0')}>
        {wordCount.toLocaleString(getLang())} {editorUiTextV1(getLang(), 'ChapterEditor_c55038b2')}</span>
      <div className="w-px h-4 bg-border mx-1" />
      <button type="button" onClick={onUndo} className={buttonClass(false)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_7f96b02b')} disabled={!canUndo}><Undo2 className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={onRedo} className={buttonClass(false)} title={editorUiTextV1(getLang(), 'RichEditorToolbar_ee781beb')} disabled={!canRedo}><Redo2 className="w-3.5 h-3.5" /></button>
    </div>
  )
}
