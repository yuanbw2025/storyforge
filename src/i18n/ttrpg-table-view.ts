import type { LangCode } from './catalog'
import { ProjectCopyFragment } from './project-copy-value'
import { productProductionText } from './product-production'

type Original<T> = T extends ProjectCopyFragment ? string : T
type TableRow<T> = { [K in keyof T]: Original<T[K]> }

// Only software-provided parts of the visible row are tagged. The stored
// values, including the text used for review and hashes, stay plain strings.
const labels = new WeakMap<object, Map<string, ProjectCopyFragment>>()

export function tableRow<T extends object>(row: T): TableRow<T> {
  const parts = new Map<string, ProjectCopyFragment>()
  const result = Array.isArray(row) ? [...row] : { ...row }
  for (const [field, value] of Object.entries(row)) {
    if (!(value instanceof ProjectCopyFragment)) continue
    parts.set(field, value)
    Reflect.set(result, field, value.original)
  }
  if (parts.size) labels.set(result, parts)
  return result as TableRow<T>
}

export function tableDisplay<T extends object>(row: T, locale: LangCode): T {
  const parts = labels.get(row)
  if (!parts || locale === 'zh-CN') return row
  const result = Array.isArray(row) ? [...row] : { ...row }
  for (const [field, message] of parts) {
    if (Reflect.get(row, field) === message.original) Reflect.set(result, field, message.formatNative(locale))
  }
  return result as T
}

export function tableValue(row: object, field: string, original: string): string | ProjectCopyFragment {
  const copy = labels.get(row)?.get(field)
  return copy?.original === original ? copy : original
}

class TablePunctuation extends ProjectCopyFragment {
  constructor(private readonly kind: 'labelSeparator' | 'listSeparator' | 'space') {
    super(kind === 'space' ? '' : kind === 'labelSeparator' ? '：' : '、')
  }
  formatNative(locale: LangCode): string {
    return this.kind === 'space' ? (locale === 'zh-CN' ? '' : ' ') : productProductionText(locale, this.kind)
  }
}
export const tableColon = new TablePunctuation('labelSeparator')
export const tableComma = new TablePunctuation('listSeparator')
export const tableSpace = new TablePunctuation('space')
