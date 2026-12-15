import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { startInteractionScene } from '../character-interaction/runtime-api'
import { readProductRuntimeState, readProductRuntimeStateVersion } from '../product/runtime-api'
import type { ProductRuntimeSession } from '../types'

export const aiTownPreviewSceneCommandId = (sessionId: number) => `product-preview:ai-town-scene:${sessionId}`

/**
 * Product-owned launch hook for a newly-created AI town session. Build previews
 * and formal Release sessions must enter the same first frozen interaction
 * scene; otherwise the map is visible but resident conversation cannot start.
 */
export async function startAiTownInitialSceneV1(input: {
  sessionId: number
  commandId: string
  authority?: { baseSequence: number; baseStateHash: string; assertCommitAuthority: (session: ProductRuntimeSession) => Promise<void> }
}): Promise<void> {
  const state = await readProductRuntimeState(input.sessionId)
  if (!state.town || !state.interaction) throw new SfProjectCopyError("/source_bafbf4b5a189d7dec9817807", '[ai-town] 新存档缺少冻结小镇互动状态')
  if (state.interaction.activeScene) return
  const firstScene = state.interaction.sceneTemplates[0]
  if (!firstScene) throw new SfProjectCopyError("/source_9964e7bd302e207a0725ab37", '[ai-town] 新存档缺少首个冻结互动场景')
  const base = input.authority ? { sequence: input.authority.baseSequence, stateHash: input.authority.baseStateHash }
    : await readProductRuntimeStateVersion(input.sessionId)
  await startInteractionScene({
    sessionId: input.sessionId,
    commandId: input.commandId,
    baseSequence: base.sequence,
    baseStateHash: base.stateHash,
    sceneId: `town-scene:${firstScene.sceneKey}:${input.authority ? input.commandId : crypto.randomUUID()}`,
    sceneKey: firstScene.sceneKey,
  }, input.authority?.assertCommitAuthority)
}
