import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { createTextOpenWorldExperienceFeedbackV1, readTextOpenWorldExperienceV1,
  textOpenWorldExperienceFeedbackFileV1 } from '../open-world/experience-feedback'
import { isTextOpenWorldExperienceFeedbackConfirmedV1, type TextOpenWorldExperienceFeedbackDraftV1 } from '../open-world/experience-feedback-form'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { assertInstanceBinding } from '../product/runtime-instances'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_open_world_player_experience']
type Export = McpToolArguments['storyforge_open_world_player_experience_feedback_export']
type ExampleTarget = McpToolArguments['storyforge_device_example_experience']

export async function readAuthorizedOpenWorldExperienceOwner(auth: McpAuthorization, input: Target | ExampleTarget) {
  if (!('exampleId' in input)) return readAuthorizedWorkspace(auth)
  const { readBuiltinExampleSession } = await import('./builtin-examples')
  return (await readBuiltinExampleSession(auth, input.exampleId, input.sessionId)).owner
}

export async function readMcpOpenWorldExperience(owner: Owner, { sessionId }: Target) {
  const session = await assertInstanceBinding(sessionId, owner.scope).catch(() => { throw mcpUnavailable() })
  if (session.kind !== 'text-open-world') throw mcpUnavailable()
  const summary = await readTextOpenWorldExperienceV1({ scope: owner.scope, sessionId }).catch(() => {
    throw new McpActionError('conflict', 'The current save has no verified player experience summary. Refresh the save and try again.')
  })
  return { sessionId, title: session.title, summaryHash: await hashProductProductionValueV2(summary), summary }
}

async function currentFeedback(owner: Owner, input: Export) {
  const { summary, summaryHash, title, sessionId } = await readMcpOpenWorldExperience(owner, input)
  if (summaryHash !== input.summaryHash) throw new McpActionError('conflict', 'Read and select the current player experience summary again.')
  return { summary, review: { sessionId, title, summaryHash, throughSequence: summary.throughSequence } }
}

export async function previewMcpOpenWorldExperienceFeedback(owner: Owner, input: Export) {
  return (await currentFeedback(owner, input)).review
}

export type McpOpenWorldExperienceFeedbackReview = Awaited<ReturnType<typeof previewMcpOpenWorldExperienceFeedback>>

export async function exportMcpOpenWorldExperienceFeedback(owner: Owner, input: Export, draft?: TextOpenWorldExperienceFeedbackDraftV1) {
  if (!isTextOpenWorldExperienceFeedbackConfirmedV1(draft)) throw mcpUnavailable()
  const { summary } = await currentFeedback(owner, input)
  const value = await createTextOpenWorldExperienceFeedbackV1({ ...draft, summary })
  const file = textOpenWorldExperienceFeedbackFileV1(value)
  return { blob: new Blob([file.content], { type: 'application/json;charset=utf-8' }), filename: file.filename,
    feedbackHash: value.feedbackHash, throughSequence: summary.throughSequence }
}
