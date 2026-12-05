/**
 * 正文编辑器排版偏好 · 单一事实源(全局持久)。
 *
 * 字体/字号/行距/段距是「阅读偏好」,应当全局生效、跨章保持、刷新不丢——
 * 因此存 localStorage + 写到 :root 的 CSS 变量(由 .tiptap-editor 消费),
 * 而不是写进每章正文(那样下一章就回默认了)。空值 = 用 CSS 内置默认。
 */
export interface EditorTypography {
  fontFamily: string
  fontSize: string
  lineHeight: string
  paragraphSpacing: string
}

const KEY = 'storyforge-editor-typography'
const CHANGE = 'storyforge-editor-typography-changed'

export const EDITOR_TYPOGRAPHY_OPTIONS = {
  fontFamily: [
    { label: '默认正文', value: '', preview: 'var(--font-serif)' },
    { label: '宋体', value: '"SimSun", "Songti SC", "Noto Serif CJK SC", serif', preview: '"SimSun", "Songti SC", serif' },
    { label: '黑体', value: '"SimHei", "Microsoft YaHei", "PingFang SC", "Heiti SC", sans-serif', preview: '"SimHei", "Microsoft YaHei", sans-serif' },
    { label: '仿宋', value: '"FangSong", "FangSong_GB2312", "STFangsong", serif', preview: '"FangSong", "STFangsong", serif' },
    { label: '楷体', value: '"KaiTi", "Kaiti SC", "STKaiti", serif', preview: '"KaiTi", "Kaiti SC", serif' },
    { label: '微软雅黑', value: '"Microsoft YaHei", "PingFang SC", sans-serif', preview: '"Microsoft YaHei", "PingFang SC", sans-serif' },
  ],
  fontSize: [{ label: '默认', value: '' }, ...[12, 14, 16, 18, 20, 22, 24, 28, 32].map(size => ({ label: String(size), value: size + 'px' }))],
  lineHeight: [
    { label: '默认行距', value: '' },
    { label: '1.0', value: '1' },
    { label: '1.15', value: '1.15' },
    { label: '1.5', value: '1.5' },
    { label: '2.0', value: '2' },
    { label: '2.5', value: '2.5' },
    { label: '3.0', value: '3' },
  ],
  paragraphSpacing: [
    { label: '默认段距', value: '' },
    { label: '无段距', value: '0' },
    { label: '0.5行', value: '0.5em' },
    { label: '1行', value: '1em' },
    { label: '1.5行', value: '1.5em' },
    { label: '2行', value: '2em' },
  ],
} as const

export const DEFAULT_TYPOGRAPHY: EditorTypography = {
  fontFamily: '',
  fontSize: '',
  lineHeight: '',
  paragraphSpacing: '',
}

export function loadEditorTypography(): EditorTypography {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const saved = JSON.parse(raw) as Partial<EditorTypography> | null
      if (saved && typeof saved === 'object') return {
        fontFamily: typeof saved.fontFamily === 'string' ? saved.fontFamily : '',
        fontSize: typeof saved.fontSize === 'string' ? saved.fontSize : '',
        lineHeight: typeof saved.lineHeight === 'string' ? saved.lineHeight : '',
        paragraphSpacing: typeof saved.paragraphSpacing === 'string' ? saved.paragraphSpacing : '',
      }
    }
  } catch { /* ignore */ }
  return { ...DEFAULT_TYPOGRAPHY }
}

/** 写到 :root 的 CSS 变量;空值则移除该变量(回落到 CSS 内置默认)。 */
export function applyEditorTypography(t: EditorTypography): void {
  const root = document.documentElement
  const set = (name: string, val: string) => {
    if (val) root.style.setProperty(name, val)
    else root.style.removeProperty(name)
  }
  set('--editor-user-font-family', t.fontFamily)
  set('--editor-user-font-size', t.fontSize)
  set('--editor-user-line-height', t.lineHeight)
  set('--editor-user-paragraph-spacing', t.paragraphSpacing)
}

export function saveEditorTypography(t: EditorTypography): void {
  localStorage.setItem(KEY, JSON.stringify(t))
  applyEditorTypography(t)
  window.dispatchEvent(new Event(CHANGE))
}

export function subscribeEditorTypography(update: () => void): () => void {
  const onStorage = (event: StorageEvent) => { if (event.key === KEY || event.key === null) update() }
  window.addEventListener(CHANGE, update)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(CHANGE, update)
    window.removeEventListener('storage', onStorage)
  }
}
