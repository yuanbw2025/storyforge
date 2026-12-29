import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../../i18n/project-copy-value'
import type { ProjectCopyFragment } from '../../../i18n/project-copy-value'
import { isProjectMcpTool, listMcpTools, type McpToolArguments, type ParsedMcpTool } from '../../../../scripts/storyforge-mcp/catalog.mjs'
import type { ClientAccountWindow } from '../../account/client-account'
import type { McpVoiceTranscript } from '../longform-voice'
import type { observeMcpVoice } from '../native-voice'
import { allowsMcpWorkshopTools, isMcpWorkshopToolName, workshopToolInputSchema } from '../../../../scripts/storyforge-mcp/workshop-tools.mjs'
import { hashCanonicalValue } from '../../agent/run/hash'
import type { McpAuthorWindow } from '../author-window'
import type { CommunityGalleryReader } from '../community-gallery'
import type { McpStyleCalibrationDrafts } from '../style-calibration'
import type { McpAtlasPaintCandidates } from '../atlas-paint'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from '../authorization'
import { hashMcpFile, McpAttachments } from '../attachments'
import { workspaceReceiptOutsideScope } from '../workspace-receipt-scope'
import {
  mcpReceiptResult, readMcpReceipt, readMcpReceiptByRequest, readMcpOnlineRoomSetupReceipt,
  readMcpReceiptForStatus, supportsMcpReceipt, updateMcpReceipt, type McpReceipt, type McpResult,
} from '../receipts'
import type { UseAIStreamReturn } from '../../../hooks/useAIStream'
import type { McpOpenWorldCreatorPreflight } from '../open-world-creator-plan'
import type { ProductPerformanceConsent, ProductMediaConsent, PendingRequest, McpApproval, McpPerformanceLabActivity } from './requests'
import { presentApprovals } from './present-approvals'
import { inspectReceipt } from './inspect'

// One authorized window owns these handles. No session state is shared by the route tables.
export class McpSession {
  readonly pending = new Map<string, PendingRequest>()
  readonly creatorPreflights = new Map<string, McpOpenWorldCreatorPreflight>()
  readonly creatorCalibrationFailures = new Map<string, { productionId: number; buildId: number;
    diagnostic: import('../../open-world/creator-quality-calibration').TextOpenWorldCreatorCalibrationOutputFailureV1 }>()
  readonly executing = new Set<string>()
  private readonly extensionToolWaits = new Map<string, { controller: AbortController; done: Promise<McpResult> }>()
  readonly voiceActivities = new Map<string, Pick<ReturnType<typeof observeMcpVoice>, 'read' | 'stop'> & { done: Promise<void> }>()
  longformVoiceCapture?: { transcript?: McpVoiceTranscript }
  performanceLab?: { activity: McpPerformanceLabActivity; controller: AbortController; done: Promise<McpResult> }
  readonly productMediaScans = new Map<string, { controller: AbortController; done: Promise<McpResult>;
    progress: { completed: number; total: number } }>()
  readonly attachments = new McpAttachments()
  readonly cancellableRequests = new Map<string, { controller: AbortController; settled: Promise<void> }>()
  readonly coverImageRequests = new Map<number, { controller: AbortController; settled: Promise<void> }>()
  private proseStreamActive = false
  chapterAfterActive = false

  async recordLiveVoice(id: string, activity: ReturnType<typeof observeMcpVoice>,
    update: (outcome: McpResult) => Promise<McpReceipt | undefined>,
    onTranscript: (text: string) => Promise<Record<string, unknown> | undefined>,
    source: Record<string, unknown> | undefined) {
    const finish = async (): Promise<McpResult> => {
      const outcome = await activity.done
      const { identity } = activity
      if (outcome.kind === 'cancelled' || this.auth.signal.aborted) return { state: 'cancelled', result: identity }
      if (outcome.kind === 'failed') return { state: 'failed', message: 'Review the native voice status in StoryForge.' }
      if (outcome.kind === 'played') return { state: 'completed', result: { ...identity, played: true, source } }
      const transcript = await onTranscript(outcome.text)
      if (!transcript || this.auth.signal.aborted) return { state: 'cancelled', result: identity }
      return { state: 'completed', result: { ...identity, ...transcript } }
    }
    const done = finish().then(async outcome => {
      if (!await update(outcome)) throw new ProjectCopyError('/source_565ca9659f837454bf75c6fa', 'The original voice receipt could not be written.')
    })
    this.voiceActivities.set(id, { read: activity.read, stop: activity.stop, done })
    try { await done } finally { this.voiceActivities.delete(id) }
  }

  approvedCreatorPreflight(operationId: string) {
    const reviewed = this.creatorPreflights.get(operationId)
    if (!reviewed) throw new McpActionError('conflict', new ProjectCopyText('/source_9a41181e1ab82820357c103a', 'Confirm the native model and budget in this authorized window before previewing a Build.'))
    return reviewed
  }

  async readCreatorCalibrationFailure(owner: Awaited<ReturnType<typeof readAuthorizedWorkspace>>,
    input: McpToolArguments['storyforge_open_world_creator_calibration_failure_read']) {
    const retained = this.creatorCalibrationFailures.get(input.calibrationOperationId)
    if (!retained || retained.productionId !== input.productionId || retained.buildId !== input.buildId
      || retained.diagnostic.outputHash !== input.outputHash) throw mcpUnavailable()
    const { requireOwnedCreatorBuild } = await import('../open-world-creator-build')
    const build = await requireOwnedCreatorBuild(owner, input)
    if (build.packageHash !== retained.diagnostic.buildPackageHash) throw mcpUnavailable()
    const { serializeTextOpenWorldCreatorCalibrationFailuresV1 } = await import('../../open-world/creator-quality-calibration')
    const blob = new Blob([serializeTextOpenWorldCreatorCalibrationFailuresV1([retained.diagnostic])], { type: 'application/json;charset=utf-8' })
    return { blob, buildNumber: build.buildNumber, contentHash: await hashMcpFile(blob, this.auth.signal) }
  }

  async withProseStream(action: (stream: Pick<UseAIStreamReturn, 'start'>) => Promise<McpResult>) {
    if (this.proseStreamActive) throw new McpActionError('conflict', new ProjectCopyText('/source_350f12e7bdae0f206b35f207', 'This authorized window already has an active model stream.'))
    this.proseStreamActive = true
    try { return await action(this.proseStream) }
    finally { this.proseStreamActive = false }
  }

  async withProductPerformanceLab(owner: Awaited<ReturnType<typeof readAuthorizedWorkspace>>,
    input: McpToolArguments['storyforge_product_production_performance_start'], reviewed: ProductPerformanceConsent, operationId: string) {
    if (this.performanceLab) throw new McpActionError('conflict', new ProjectCopyText('/source_56b6774b07306f58702e7ade', 'This window already has an active browser performance lab.'))
    const host = this.performanceSurface?.getHost()
    if (!host?.isConnected) throw mcpUnavailable()
    if (this.auth.expiresAt !== null && Date.now() + reviewed.durationMs >= this.auth.expiresAt) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_8867a3c72e0fb099d7bf9ef2', 'Authorize the StoryForge window again to give the full browser measurement time to finish.'))
    }
    const controller = new AbortController()
    const revoke = () => controller.abort()
    this.auth.signal.addEventListener('abort', revoke, { once: true })
    if (this.auth.signal.aborted) revoke()
    const activity: McpPerformanceLabActivity = { operationId, title: reviewed.title, buildNumber: reviewed.buildNumber,
      durationMs: reviewed.durationMs, progress: null, stopping: false }
    const done: Promise<McpResult> = Promise.resolve().then(async () => {
      const { runMcpProductionPerformance, recoverMcpProductionPerformance } = await import('../production-quality')
      try {
        return await runMcpProductionPerformance(owner, { ...this.auth, signal: controller.signal }, input, reviewed, operationId, host, progress => {
          active.activity = { ...active.activity, progress }
          this.performanceSurface?.onActivity(active.activity)
        })
      } catch (error) {
        if (!controller.signal.aborted || this.auth.signal.aborted) throw error
        const actual = await recoverMcpProductionPerformance(await readAuthorizedWorkspace(this.auth), input, operationId)
        return actual ? { state: 'committed', result: actual } : { state: 'cancelled' }
      }
    })
    const active = { activity, controller, done }
    this.performanceLab = active
    this.performanceSurface?.onActivity(active.activity)
    try { return await done }
    finally {
      this.auth.signal.removeEventListener('abort', revoke)
      if (this.performanceLab === active) {
        this.performanceLab = undefined
        this.performanceSurface?.onActivity(null)
      }
    }
  }

  async withProductMediaScan(owner: Awaited<ReturnType<typeof readAuthorizedWorkspace>>,
    input: McpToolArguments['storyforge_product_production_media_verify'], reviewed: ProductMediaConsent, operationId: string) {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, this.auth.signal])
    const progress = { completed: 0, total: reviewed.assetCount }
    const done = (async (): Promise<McpResult> => {
      const { verifyMcpProductionMedia, recoverMcpProductionMedia } = await import('../production-quality')
      try {
        const result = await verifyMcpProductionMedia(owner, { ...this.auth, signal }, input, reviewed, operationId, completed => {
          progress.completed = completed
        })
        return { state: 'committed', result }
      } catch (error) {
        if (!controller.signal.aborted || this.auth.signal.aborted) throw error
        const actual = await recoverMcpProductionMedia(await readAuthorizedWorkspace(this.auth), input, operationId)
        return actual ? { state: 'committed', result: actual } : { state: 'cancelled' }
      }
    })()
    this.productMediaScans.set(operationId, { controller, done, progress })
    try { return await done }
    finally { this.productMediaScans.delete(operationId) }
  }

  atlasPaintCandidates?: McpAtlasPaintCandidates
  styleCalibrationDrafts?: McpStyleCalibrationDrafts

  async calibrationSession() {
    const { McpStyleCalibrationDrafts } = await import('../style-calibration')
    return this.styleCalibrationDrafts ??= new McpStyleCalibrationDrafts()
  }

  async atlasPaintSession() {
    const { McpAtlasPaintCandidates } = await import('../atlas-paint')
    return this.atlasPaintCandidates ??= new McpAtlasPaintCandidates()
  }

  constructor(
    readonly auth: McpAuthorization,
    readonly window: McpAuthorWindow,
    private readonly onApprovals: (approvals: McpApproval[]) => void,
    readonly onFailure: (message: string, localized?: ProjectCopyFragment) => void,
    private readonly navigate: (path: string, options?: { state: { onlineHandoffKey: string } }) => void | Promise<void>,
    readonly proseStream: Pick<UseAIStreamReturn, 'start'> & Partial<Pick<UseAIStreamReturn, 'stop'>>,
    readonly communityGallery?: CommunityGalleryReader,
    readonly accountWindow?: ClientAccountWindow | null,
    readonly updateBrowserToken?: string,
    private readonly performanceSurface?: {
      getHost: () => HTMLElement | null
      onActivity: (activity: McpPerformanceLabActivity | null) => void
    },
  ) {}

  dispose() {
    this.performanceLab?.controller.abort()
    this.longformVoiceCapture = undefined
    for (const voice of this.voiceActivities.values()) voice.stop()
    for (const scan of this.productMediaScans.values()) scan.controller.abort()
    this.pending.clear()
    this.creatorCalibrationFailures.clear()
    this.attachments.clear()
    for (const request of this.cancellableRequests.values()) request.controller.abort()
    this.atlasPaintCandidates?.clear()
    this.styleCalibrationDrafts?.clear()
    this.publishApprovals()
  }

  async getOperation(id: string): Promise<McpResult> {
    const row = await this.findOperation(id)
    if (row) return this.inspect(row)
    if (this.auth.capability === 'device-usage-maintenance') {
      const { findMcpUsageClear } = await import('../usage-clear')
      const native = await findMcpUsageClear(this.auth, id)
      if (native) return { state: 'committed', operationId: id, result: native }
    }
    if (!this.auth.onlineRoom?.memberId) throw mcpUnavailable()
    const { readMcpOnlineRoomSetupScope, recoverMcpOnlineOperation } = await import('../online-room')
    const owner = await readMcpOnlineRoomSetupScope(this.auth)
    const setup = owner && await readMcpOnlineRoomSetupReceipt(id, owner)
    if (!setup || setup.nativeOnlineRoom?.kind !== 'setup') throw mcpUnavailable()
    const actual = await recoverMcpOnlineOperation(this.auth, setup.nativeOnlineRoom).catch(() => undefined)
    if (!actual) throw mcpUnavailable()
    if (setup.state !== 'committed') await updateMcpReceipt({ id, scopeKey: setup.scopeKey, expectedState: setup.state,
      patch: { state: 'committed', result: actual, message: undefined } })
    return { state: 'committed', operationId: id, result: actual }
  }

  async findOperationIdByRequest({ toolName, originalRequestKey }: McpToolArguments['storyforge_operation_find']) {
    const isWorkshop = isMcpWorkshopToolName(toolName)
    const workshopCopy = 'storyforge_extension_workflow_copy'
    if (isWorkshop) {
      if (!allowsMcpWorkshopTools(this.auth.capability, this.auth.product)) throw mcpUnavailable()
    } else if (toolName === workshopCopy || !this.receiptActionDefinition(toolName)) {
      throw mcpUnavailable()
    }

    const name = isWorkshop ? workshopCopy : toolName
    let scopeKey = this.auth.scopeKey
    if (this.auth.onlineRoom && (name === 'storyforge_ttrpg_online_room_command' || name === 'storyforge_ttrpg_online_room_manage')) {
      const { readMcpOnlineRoomJournalScope } = await import('../online-room')
      scopeKey = await readMcpOnlineRoomJournalScope(this.auth, undefined, true) ?? scopeKey
    }
    const row = await readMcpReceiptByRequest(scopeKey, name, originalRequestKey)
    if (!row || (isWorkshop && row.inputHash !== await hashCanonicalValue({ requestKey: originalRequestKey, toolName }))) {
      throw mcpUnavailable()
    }
    return row.id
  }

  async findOperation(id: string) {
    const inWindow = await readMcpReceiptForStatus(this.auth.scopeKey, id)
    if (inWindow && !isProjectMcpTool(inWindow.name)) return undefined
    if (!this.auth.onlineRoom || (inWindow?.name === 'storyforge_ttrpg_online_room_connection' &&
      inWindow.state === 'completed' && (inWindow.result as { state?: string } | undefined)?.state === 'left')) return inWindow
    const { isMcpRoomAcceptance, readMcpOnlineRoomJournalScope } = await import('../online-room')
    const seatKey = inWindow ? undefined : await readMcpOnlineRoomJournalScope(this.auth, undefined, true)
    const row = inWindow ?? (seatKey ? await readMcpReceiptForStatus(seatKey, id) : undefined)
    if (row && !isProjectMcpTool(row.name)) return undefined
    if (row) await readMcpOnlineRoomJournalScope(this.auth, undefined, isMcpRoomAcceptance(row.nativeOnlineRoom))
    return row
  }

  async readTransitionReceipt(command: Extract<ParsedMcpTool, { name: 'storyforge_operation_get' | 'storyforge_short_novel_expand' }>) {
    const row = command.name === 'storyforge_operation_get' ? await readMcpReceipt(this.auth.scopeKey, command.args.operationId)
      : await readMcpReceiptByRequest(this.auth.scopeKey, command.name, command.args.requestKey)
    if (row?.name !== 'storyforge_short_novel_expand' || row.state === 'awaiting_author') return undefined
    const access = 'short-novel-expansion-receipt'
    await readAuthorizedWorkspace(this.auth, access)
    if (command.name === 'storyforge_short_novel_expand' && row.inputHash !== await hashCanonicalValue(command.args)) {
      return { state: 'conflict', message: 'This request key is already bound to different input.' } as const
    }
    const result = await this.inspect(row)
    await readAuthorizedWorkspace(this.auth, access)
    return result
  }

  async readWorldWorkTransitionReceipt(
    command: Extract<ParsedMcpTool, { name: 'storyforge_operation_get' | 'storyforge_world_work_select' }>,
  ): Promise<McpResult | undefined> {
    const row = command.name === 'storyforge_operation_get' ? await readMcpReceipt(this.auth.scopeKey, command.args.operationId)
      : await readMcpReceiptByRequest(this.auth.scopeKey, command.name, command.args.requestKey)
    if (row?.name !== 'storyforge_world_work_select' || row.state === 'awaiting_author') return undefined
    const result = await this.inspect(row)
    if (result.state !== 'committed') return undefined
    if (command.name === 'storyforge_world_work_select' && row.inputHash !== await hashCanonicalValue(command.args)) {
      return { state: 'conflict', message: 'This request key is already bound to different input.' }
    }
    assertMcpAuthorization(this.auth)
    return result
  }

  receiptActionDefinition(name: string) {
    if (name === 'storyforge_extension_workflow_copy') {
      return { title: getProjectCopy().text('/source_56339d5fc36d402031470dd6'), inputSchema: workshopToolInputSchema }
    }
    return listMcpTools(this.auth.capability, this.auth.product, this.auth.narrativePreview).find(tool => tool.name === name)
  }

  async cancel(id: string): Promise<McpResult> {
    assertMcpAuthorization(this.auth)
    const target = await this.findOperation(id)
    if (!target || workspaceReceiptOutsideScope(target)) throw mcpUnavailable()
    if (!supportsMcpReceipt(target)) return mcpReceiptResult(target)
    const active = this.cancellableRequests.get(id)
    if (active || this.voiceActivities.has(id)) {
      await readAuthorizedWorkspace(this.auth)
      // The device may have started while the workspace authority was checked.
      const voice = this.voiceActivities.get(id)
      if (voice) {
        voice.stop()
        await voice.done.catch(() => undefined)
      } else if (active) {
        active.controller.abort()
        await active.settled
      }
      return this.getOperation(id)
    }
    const lab = this.performanceLab
    if (target.name === 'storyforge_product_production_performance_start' && lab?.activity.operationId === id) {
      await readAuthorizedWorkspace(this.auth)
      lab.activity = { ...lab.activity, stopping: true }
      this.performanceSurface?.onActivity(lab.activity)
      lab.controller.abort()
      const result = await lab.done.catch(() => undefined)
      await readAuthorizedWorkspace(this.auth)
      return result ? { ...result, operationId: id } : this.getOperation(id)
    }
    const mediaScan = this.productMediaScans.get(id)
    if (mediaScan) {
      await readAuthorizedWorkspace(this.auth)
      mediaScan.controller.abort()
      const result = await mediaScan.done.catch(() => undefined)
      await readAuthorizedWorkspace(this.auth)
      return result ? { ...result, operationId: id } : this.getOperation(id)
    }
    const row = await updateMcpReceipt({
      id, scopeKey: target.scopeKey, expectedState: 'awaiting_author', patch: { state: 'cancelled' },
    })
    if (!row) return this.getOperation(id)
    this.pending.delete(id)
    this.publishApprovals()
    return mcpReceiptResult(row)
  }

  async withExtensionToolWait(id: string, execute: (signal: AbortSignal) => Promise<McpResult>) {
    const controller = new AbortController()
    const done = execute(controller.signal)
    this.extensionToolWaits.set(id, { controller, done })
    try { return await done }
    finally { this.extensionToolWaits.delete(id) }
  }

  async stopExtensionToolWait(id: string): Promise<McpResult> {
    const row = await this.findOperation(id)
    if (!row || (row.name !== 'storyforge_extension_tool_start' && row.name !== 'storyforge_extension_tool_task')) throw mcpUnavailable()
    await readAuthorizedWorkspace(this.auth)
    if (!supportsMcpReceipt(row)) return mcpReceiptResult(row)
    const active = this.extensionToolWaits.get(id)
    if (!active) return this.getOperation(id)
    active.controller.abort()
    const result = await active.done.catch(() => undefined)
    await readAuthorizedWorkspace(this.auth)
    return result ? { ...result, operationId: id } : this.getOperation(id)
  }

  isNativeViewOpen(path: string) {
    const basePath = import.meta.env.BASE_URL.replace(/\/$/, '')
    return location.pathname + location.search === basePath + path
  }

  async navigateToNativeView(path: string, options?: { state: { onlineHandoffKey: string } }) {
    assertMcpAuthorization(this.auth)
    await this.navigate(path, options)
    if (!this.isNativeViewOpen(path)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_2cce94e117a518e5cf78bb87', 'The connected window did not open the requested application view.'))
    }
  }

  publishApprovals() {
    this.onApprovals(presentApprovals(this.pending))
  }

  inspect(row: McpReceipt) {
    return inspectReceipt(this, row)
  }
}
