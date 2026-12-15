import { getLang, type LangCode } from '../../i18n'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'

export type FieldGenerationMode = 'expand' | 'rewrite' | 'polish'

const MODES = {
  expand: (locale: LangCode) => ({
    label: readPreparedProjectCopy(locale).text('/source_5c94dd1d60d2ab7586566d1d'),
    instruction: readPreparedProjectCopy(locale).text('/source_ca3674ea70ff26df6022addc'),
  }),
  rewrite: (locale: LangCode) => ({
    label: readPreparedProjectCopy(locale).text('/source_73f8cb3c7f7222b39a90e4c5'),
    instruction: readPreparedProjectCopy(locale).text('/source_111fbbe8516e1a8aab4fae35'),
  }),
  polish: (locale: LangCode) => ({
    label: readPreparedProjectCopy(locale).text('/source_a62e3ad5a91033929c349d25'),
    instruction: readPreparedProjectCopy(locale).text('/source_6f86b36d54f1b7d1e9ca3ac2'),
  }),
} as const satisfies Record<FieldGenerationMode, (locale: LangCode) => { label: string; instruction: string }>

export function composeFieldGenerationHint(
  userHint: string | undefined,
  currentValue: string | undefined,
  mode: FieldGenerationMode = 'expand',
  locale: LangCode = getLang(),
): string {
  const copy = readPreparedProjectCopy(locale)
  const parts: string[] = []
  const { label, instruction } = MODES[mode](locale)
  const current = mode === 'rewrite' ? '' : currentValue?.trim()
  if (current) parts.push(copy.text('/source_9bedb293f6e2d18083901cc1', { p0: current }))
  parts.push(copy.text('/source_036af9de042f9f56d45ccb18', { p0: label }))
  parts.push(copy.text('/source_699c8a4e8f12e1883e8baf51', { p0: instruction }))
  if (userHint?.trim()) parts.push(copy.text('/source_d137262734e1a6682bc1354c', { p0: userHint.trim() }))
  return parts.join('\n\n')
}
