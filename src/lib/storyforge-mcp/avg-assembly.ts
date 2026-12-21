import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { prepareAvgAssemblyBriefV1, startAvgAssemblyV1 } from '../avg/assembly-service'
import { avgVoiceProductionEnabledV3 } from '../avg/assembly-contract'
import { avgAudioProcessingExecutionReadyV1 } from '../avg/audio-production-brief'
import { parseAvgAuthorWorkspaceV1 } from '../avg/author-workspace-contract'
import { avgSoundProductionExecutionReadyV1 } from '../avg/sound-production-brief'
import { readAvgVoiceDraftV1 } from '../avg/voice-draft-contract'
import { avgVisualPlanningExecutionReadyV4 } from '../avg/visual-planning-brief'
import { parseAvgVisualPlanningScopeV1 } from '../avg/visual-planning-contract'
import { parseAvgVisualPlanningScopeV2 } from '../avg/visual-planning-contract-v2'
import { db } from '../db/schema'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { readProductProductionDetailsV1 } from '../product-production/service'
import { parseProductProductionSourcePlanV1 } from '../product-production/source-contracts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpAvgDraft, type AvgAuthoringConsent } from './avg-authoring'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { recoverMcpProductionStart } from './production'

type Owner = WorkspaceOwnershipResolution
type Prepare = McpToolArguments['storyforge_avg_authoring_assembly_prepare']
type ReadBrief = McpToolArguments['storyforge_avg_authoring_assembly_brief_read']
type Start = McpToolArguments['storyforge_avg_authoring_assembly_start']

export async function previewMcpAvgAssemblyPreparation(owner: Owner, input: Prepare) {
  const current = await readMcpAvgDraft(owner, input)
  if (!current.draft.editorJson || !current.summary.editorHash || !current.summary.worldReleaseHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_5250b1122be413262ba31ff4', 'Save the native AVG workbench configuration and select a frozen source world before preparing production.'))
  }
  let workspace
  try { workspace = parseAvgAuthorWorkspaceV1(current.draft.editorJson) }
  catch { throw new McpActionError('conflict', new ProjectCopyText('/source_24cd308970a2b3f454efb7f5', 'The saved configuration is not a native AVG workbench draft.')) }
  const visualPlanning = input.visualPlanning ? readAvgVisualPlanningForm(input.visualPlanning, workspace.presentation.aspectRatio) : undefined
  const soundDraft: AvgAuthoringConsent['soundDraft'] = workspace.soundProduction ? { change: 'requirements',
    requirements: workspace.soundProduction.scope, processing: workspace.soundProcessing } : undefined
  if ((soundDraft || workspace.soundLocalRepair) && !avgSoundProductionExecutionReadyV1()) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_d366251729d44463545cfa05', 'Formal AVG sound production is disabled in this application build. The saved requirements are available in the workbench.'))
  }
  if ((workspace.voiceProduction || workspace.voiceLocalRepair) && !avgVoiceProductionEnabledV3()
    || workspace.voiceProcessing && !avgAudioProcessingExecutionReadyV1()) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_dff825840cbeee906ef85c62', 'The saved AVG voice requirements need a build with the corresponding voice or audio processing enabled.'))
  }
  const voiceDraft: AvgAuthoringConsent['voiceDraft'] = workspace.voiceProduction ? { change: 'requirements',
    requirements: readAvgVoiceDraftV1(workspace.voiceProduction).voice, processing: workspace.voiceProcessing } : undefined
  return { ...current, visualPlanning, review: { ...current.review, soundDraft, voiceDraft, assembly: { scenes: workspace.systemPlan.scenes.map(scene => scene.title),
    sourceHash: current.summary.worldReleaseHash, editorHash: current.summary.editorHash, productionId: current.draft.productionId, visualPlanning } } }
}

function readAvgVisualPlanningForm(value: Record<string, unknown>, aspectRatio: '16:9' | '4:3') {
  if (!avgVisualPlanningExecutionReadyV4()) throw mcpUnavailable()
  if ('sourceInputHash' in value || 'aspectRatio' in value) throw new McpActionError('invalid_input', new ProjectCopyText('/source_1194bd72ca126eecdfa153d1', 'The native visual form takes its source and aspect ratio from this saved AVG draft.'))
  try {
    const scoped = { ...value, aspectRatio, sourceInputHash: '0'.repeat(64) }
    if (value.version === 2) {
      const { sourceInputHash: _hash, aspectRatio: _ratio, ...form } = parseAvgVisualPlanningScopeV2(scoped)
      return form
    }
    const { sourceInputHash: _hash, aspectRatio: _ratio, ...form } = parseAvgVisualPlanningScopeV1(scoped)
    return form
  } catch {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_29ce397668ac7505ed65054f', 'The submitted form did not match the native versioned AVG visual planning contract.'))
  }
}

export async function recoverMcpAvgAssemblyPreparation(owner: Owner, operationId: string) {
  const commands = await db.productProductionCommands.where('workId').equals(owner.scope.workId)
    .filter(row => row.commandId === operationId && row.type === 'save-brief-revision' && row.status === 'succeeded').limit(2).toArray()
  const [command] = commands
  if (commands.length !== 1 || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const { productionId } = command
  const { briefRevision, briefHash } = JSON.parse(command.resultJson)
  const [brief, production] = await Promise.all([
    db.productProductionBriefs.where('[productionId+revision]').equals([productionId, briefRevision]).first(), db.productProductions.get(productionId),
  ])
  if (!brief || !brief.sourcePlanHash || brief.briefHash !== briefHash || production?.productType !== 'avg' ||
    !await assertRecordInScope(owner.scope, 'productProductionBriefs', brief, { owner: 'work' }) ||
    !await assertRecordInScope(owner.scope, 'productProductions', production, { owner: 'work' })) return undefined
  const content = parseProductProductionBriefV3(brief.briefJson)
  if ((!content.avgAssembly && !content.avgVisualPlanning && !content.avgSoundPlanning) || await hashProductProductionValueV2(content) !== briefHash) return undefined
  const plan = await parseProductProductionSourcePlanV1(brief).catch(() => undefined)
  if (!plan || plan.productType !== 'avg' || plan.worldReference.releaseHash !== brief.sourceWorldContentHash) return undefined
  return { productionId, briefRevision, briefHash, sourcePlanHash: brief.sourcePlanHash,
    sourceWorldHash: brief.sourceWorldContentHash, nativeCommandId: command.commandId }
}

export async function prepareMcpAvgAssembly(owner: Owner, auth: McpAuthorization, input: Prepare, operationId: string) {
  const { draft, visualPlanning } = await previewMcpAvgAssemblyPreparation(owner, input)
  const native = await prepareAvgAssemblyBriefV1({ scope: owner.scope, expectedDraftRevision: draft.revision, visualPlanning }, {
    operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth),
  })
  const result = await recoverMcpAvgAssemblyPreparation(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.productionId !== native.production.id || result.briefHash !== native.brief?.briefHash) {
    throw new ProjectCopyError('/source_289ca24c8b9a48f6f80dc256', 'The original AVG workbench Brief and SourcePlan could not be verified.')
  }
  return result
}

export async function readMcpAvgAssemblyBrief(owner: Owner, input: ReadBrief) {
  const current = await readMcpAvgDraft(owner)
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['avg']).catch(() => { throw mcpUnavailable() })
  const brief = details.briefHistory.find(row => row.revision === input.briefRevision)
  if (!brief || brief.briefHash !== input.briefHash || brief.sourcePlanHash !== input.sourcePlanHash) throw mcpUnavailable()
  const native = parseProductProductionBriefV3(brief.briefJson)
  const assembly = native.avgAssembly ?? native.avgVisualPlanning?.assembly ?? native.avgSoundPlanning?.assembly
  const plan = await parseProductProductionSourcePlanV1(brief)
  if (!assembly || plan.productType !== 'avg' || plan.worldReference.releaseHash !== brief.sourceWorldContentHash ||
    await hashProductProductionValueV2(native) !== input.briefHash) throw mcpUnavailable()
  const review: AvgAuthoringConsent = { ...current.review, assembly: { scenes: assembly.sceneKeys, productionId: input.productionId,
    sourceHash: brief.sourceWorldContentHash, briefHash: brief.briefHash, sourcePlanHash: plan.planHash } }
  return { review, details, brief, plan }
}

export async function previewMcpAvgAssemblyStart(owner: Owner, input: Start) {
  const { draft, review: current } = await previewMcpAvgAssemblyPreparation(owner, input)
  if (draft.productionId !== input.productionId) throw mcpUnavailable()
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['avg'])
  if (details.production.status !== 'brief-ready' || details.production.stateRevision !== input.expectedStateRevision ||
    !details.brief || details.brief.status !== 'draft' || details.brief.briefHash !== input.briefHash || details.brief.sourcePlanHash !== input.sourcePlanHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_3c4da0eb9ca72e3eeab62551', 'Read the current native AVG Brief revision and SourcePlan before starting production.'))
  }
  const original = await readMcpAvgAssemblyBrief(owner, { ...input, briefRevision: details.brief.revision })
  const review: AvgAuthoringConsent = { ...current, assembly: { ...current.assembly, ...original.review.assembly,
    scenes: current.assembly.scenes, editorHash: current.assembly.editorHash } }
  return { draft, review }
}

export async function recoverMcpAvgAssemblyStart(owner: Owner, productionId: number, operationId: string) {
  const current = await recoverMcpProductionStart(owner, productionId, operationId)
  if (!current || current.state !== 'committed') return current
  const { build, verifiedBriefHash, sourcePlanHash, confirmedBriefHash, nativeCommandId } = current.result
  return { state: build.planHash ? 'committed' as const : 'needs_verification' as const, result: { productionId, buildId: build.buildId,
    buildNumber: build.buildNumber, verifiedBriefHash, sourcePlanHash, confirmedBriefHash, nativeCommandId, currentPlanHash: build.planHash } }
}

export async function startMcpAvgAssembly(owner: Owner, auth: McpAuthorization, input: Start, operationId: string) {
  const { draft } = await previewMcpAvgAssemblyStart(owner, input)
  const native = await startAvgAssemblyV1({ scope: owner.scope, productionId: input.productionId, expectedBriefHash: input.briefHash }, {
    operationId, expectedDraftRevision: draft.revision, expectedProductionRevision: input.expectedStateRevision, signal: auth.signal,
    assertMayCommit: () => assertWorkspaceCommitAuthority(auth),
  })
  const result = await recoverMcpAvgAssemblyStart(await readAuthorizedWorkspace(auth), input.productionId, operationId)
  if (!result || result.state !== 'committed' || native.build?.id !== result.result.buildId) {
    throw new ProjectCopyError('/source_55537bbcdca83f42bf3bf6a0', 'The original AVG workbench authorization or plan could not be verified.')
  }
  return result
}
