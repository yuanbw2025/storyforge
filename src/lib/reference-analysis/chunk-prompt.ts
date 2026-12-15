import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { referenceDimensionLabel } from '../../i18n/reference-dimensions'
import { getLang } from '../../i18n'
import type { ChatMessage, Reference, ReferenceAnalysisDepth } from '../types'
import type { ChunkPlan } from '../import/chunker'
import { FICTION_DIMENSIONS, HISTORY_DIMENSIONS } from '../types/reference'

export type ReferenceChunkInput = {
  locale?: LangCode
  runId: number
  ref: Reference
  depth: ReferenceAnalysisDepth
  chunk: ChunkPlan
  totalChunks: number
  maxTokens: number
  signal?: AbortSignal
}

export function referenceChunkMessages(args: ReferenceChunkInput): ChatMessage[] {
  const { ref, depth, chunk, totalChunks } = args
  const locale = args.locale ?? getLang()
  const copy = readPreparedProjectCopy(locale)
  const unknown = copy.text('/source_f1632d9b47563ba85c183880')

  const dimensions = ref.type === 'historical' ? [
    ...FICTION_DIMENSIONS, ...HISTORY_DIMENSIONS,
  ] : [...FICTION_DIMENSIONS]
  const contract = Object.fromEntries(dimensions.map(key => [key,
    copy.text('/source_d62b5f4fbcf82dcc8cc8897c', { p0: referenceDimensionLabel(locale, key) }),
  ]))
  return [
    { role: 'system', content: copy.text('/source_bffa762cf3fc9ac0dd9665f3', { p0: copy.text('/source_c9dcb24cfcb5291eca4cf721'), p1: JSON.stringify({ ...contract, rawExcerpt: copy.text('/source_19fe6746e6431f197c19f735') }), p2: depth === 'deep' ? copy.text('/source_a8f2ea14d86e3a14680302b3') : copy.text('/source_b0c96a3787c0621bf0e40303') }) },
    { role: 'user', content: copy.text('/source_ade6f634e47d56a85bef598e', { p0: ref.title, p1: ref.author || unknown, p2: ref.type, p3: ref.genre || unknown, p4: chunk.index + 1, p5: totalChunks, p6: chunk.label || copy.text('/source_9054ed4fa3c3f54e59d613ac'), p7: chunk.startChar ?? unknown, p8: chunk.endChar ?? unknown, p9: chunk.text }) },
  ]
}
