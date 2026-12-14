import { getLang, type LangCode } from '../../i18n'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import type { ProjectCopyKey } from '../../i18n/project-copy-core.mjs'

export type FieldGenerationMode = 'expand' | 'rewrite' | 'polish'

const MODES = {
  expand: { label: '/source_5c94dd1d60d2ab7586566d1d', instruction: '/source_ca3674ea70ff26df6022addc' },
  rewrite: { label: '/source_73f8cb3c7f7222b39a90e4c5', instruction: '/source_111fbbe8516e1a8aab4fae35' },
  polish: { label: '/source_a62e3ad5a91033929c349d25', instruction: '/source_6f86b36d54f1b7d1e9ca3ac2' },
} as const satisfies Record<FieldGenerationMode, { label: ProjectCopyKey; instruction: ProjectCopyKey }>

export function composeFieldGenerationHint(
  userHint: string | undefined,
  currentValue: string | undefined,
  mode: FieldGenerationMode = 'expand',
  locale: LangCode = getLang(),
): string {
  const copy = readPreparedProjectCopy(locale)
  const parts: string[] = []
  const current = mode === 'rewrite' ? '' : currentValue?.trim()
  if (current) parts.push(copy.text('/source_9bedb293f6e2d18083901cc1', { p0: current }))
  parts.push(copy.text('/source_036af9de042f9f56d45ccb18', { p0: copy.text(MODES[mode].label) }))
  parts.push(copy.text('/source_699c8a4e8f12e1883e8baf51', { p0: copy.text(MODES[mode].instruction) }))
  if (userHint?.trim()) parts.push(copy.text('/source_d137262734e1a6682bc1354c', { p0: userHint.trim() }))
  return parts.join('\n\n')
}
