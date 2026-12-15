import {
  deriveNovelToWorld,
  previewNovelWorldDerivationV1,
  verifyNovelWorldDerivationPreviewV1,
  type NovelWorldDerivationPreviewV1,
} from '../world-engine/derivation'

export type TextOpenWorldNovelWorldDraftPreviewV1 = NovelWorldDerivationPreviewV1
export const previewTextOpenWorldNovelWorldDraftV1 = previewNovelWorldDerivationV1

/** Text Open World starts at S1. Only the independent world draft is created. */
export async function deriveTextOpenWorldNovelWorldDraftV1(input: TextOpenWorldNovelWorldDraftPreviewV1) {
  const { sourceScope, sourceRevision } = await verifyNovelWorldDerivationPreviewV1(input)
  return deriveNovelToWorld({ sourceScope, publish: false, expectedSourceRevision: sourceRevision })
}
