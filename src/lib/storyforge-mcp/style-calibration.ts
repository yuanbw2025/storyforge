import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { prepareStyleCalibrationPreviewV1, runStyleCalibrationPreviewV1 } from '../style/calibration-preview'
import { createStyleCalibrationFeedback, createStyleRevisionPair } from '../style/style-learning'
import type { WorkspaceScope } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { commitMcpStyleProfileEdit, currentStyleProfile } from './style-profile'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_work_style_calibration_preview']
type Start = McpToolArguments['storyforge_work_style_calibration_start']
type Read = McpToolArguments['storyforge_work_style_calibration_read']
type Save = McpToolArguments['storyforge_work_style_calibration_save']
type Draft = { scope: WorkspaceScope; sourceText: string; raw: string; draft: string; draftHash: string; originalHash: string }

export interface McpStyleCalibrationReview {
  action: 'start' | 'draft' | 'original' | 'feedback' | 'pair'
  digest: string
  source?: string
  result?: string
  note?: string
  verdict?: 'closer' | 'needs-adjustment'
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_b0e0aedb09e454a485a0cef4', 'The reviewed style calibration or its active profile changed.'))

async function calibrationPlan(owner: Owner, input: Preview) {
  const profile = await currentStyleProfile(owner, input.profileRevision)
  const sourceText = input.sourceText.trim()
  const messages = prepareStyleCalibrationPreviewV1(profile, sourceText)
  const inputHash = await sha256Text(JSON.stringify([input.profileRevision, sourceText, messages]))
  return { inputHash, messages, sourceText }
}

export async function previewMcpStyleCalibration(owner: Owner, input: Preview) {
  const { inputHash, sourceText } = await calibrationPlan(owner, input)
  return { inputHash, characters: sourceText.length, profileRevision: input.profileRevision }
}

export async function reviewMcpStyleCalibrationStart(owner: Owner, input: Start): Promise<McpStyleCalibrationReview> {
  const preview = await calibrationPlan(owner, input)
  if (preview.inputHash !== input.inputHash) throw changed()
  return { action: 'start', digest: preview.inputHash, source: preview.sourceText }
}

export class McpStyleCalibrationDrafts {
  private readonly drafts = new Map<string, Draft>()

  clear() { this.drafts.clear() }
  has(draftId: string) { return this.drafts.has(draftId) }

  private read(owner: Owner, input: Pick<Read, 'draftId' | 'draftHash'>) {
    const draft = this.drafts.get(input.draftId)
    if (!draft || draft.scope.projectId !== owner.scope.projectId || draft.scope.worldId !== owner.scope.worldId ||
      draft.scope.workId !== owner.scope.workId) throw mcpUnavailable()
    if (draft.draftHash !== input.draftHash) throw changed()
    return draft
  }

  async start(owner: Owner, auth: McpAuthorization, input: Start, draftId: string, model: Awaited<ReturnType<typeof captureMcpModel>> | undefined) {
    const before = await calibrationPlan(owner, input)
    if (before.inputHash !== input.inputHash) throw changed()
    const reply = await runStyleCalibrationPreviewV1({
      projectId: owner.scope.projectId, messages: before.messages, config: useAIConfigStore.getState().config, signal: auth.signal,
      assertConnection: async config => {
        await readAuthorizedWorkspace(auth)
        await assertMcpModelUnchanged(model)
        if (await hashMcpModelConfig(config) !== model?.hash) throw changed()
      },
    })
    const readback = await readAuthorizedWorkspace(auth)
    const originalHash = await sha256Text(reply.raw)
    const draftHash = await sha256Text(JSON.stringify([input.inputHash, originalHash, reply.draft]))
    this.drafts.set(draftId, { ...reply, scope: readback.scope, sourceText: before.sourceText, originalHash, draftHash })
    return { draftId, draftHash, originalHash, characterCount: reply.draft.length }
  }

  reviewRead(owner: Owner, input: Read): McpStyleCalibrationReview {
    const draft = this.read(owner, input)
    return { action: input.part, digest: input.part === 'original' ? draft.originalHash : draft.draftHash }
  }

  readArtifact(owner: Owner, input: Read) {
    const draft = this.read(owner, input)
    return { text: input.part === 'original' ? draft.raw : draft.draft,
      filename: 'storyforge-style-calibration-' + input.part + '.txt' }
  }

  async reviewSave(owner: Owner, input: Save): Promise<McpStyleCalibrationReview> {
    const draft = this.read(owner, input)
    await currentStyleProfile(owner, input.profileRevision)
    const result = (input.resultText ?? draft.draft).trim()
    if (!result) throw new McpActionError('invalid_input', new ProjectCopyText('/source_de6f87c1c3f8a13a08cc222c', 'Enter a calibration result before saving.'))
    return { action: input.save.kind, digest: draft.draftHash, source: draft.sourceText, result,
      note: input.save.note, ...(input.save.kind === 'feedback' && { verdict: input.save.verdict }) }
  }

  async save(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
    const review = await this.reviewSave(owner, input)
    const profile = await currentStyleProfile(owner, input.profileRevision)
    if (input.save.kind === 'feedback') {
      const feedback = createStyleCalibrationFeedback({ verdict: input.save.verdict, note: input.save.note,
        sourceText: review.source!, resultText: review.result! })
      return commitMcpStyleProfileEdit(owner, auth, profile, { kind: 'record-feedback', feedback }, operationId)
    }
    const pair = createStyleRevisionPair({ chapterTitle: getProjectCopy().text('/source_9903e9e34093e3ff15be6422'), beforeText: review.source!,
      afterText: review.result!, authorNote: input.save.note })
    if (!pair) throw new McpActionError('invalid_input', new ProjectCopyText('/source_addb682503ccd62c1301eba1', 'Choose a result that differs from the original source before saving a sample.'))
    return commitMcpStyleProfileEdit(owner, auth, profile, { kind: 'capture-pair', pair }, operationId)
  }
}
