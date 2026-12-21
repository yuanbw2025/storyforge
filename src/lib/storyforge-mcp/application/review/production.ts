import { getProjectCopy } from '../../../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareProductionReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_product_production_consult' || command.name === 'storyforge_product_production_brief_preview'
    || command.name === 'storyforge_product_production_brief_save') {
    const api = await import('../../production')
    const owner = await readAuthorizedWorkspace(app.auth)
    const draft = command.name === 'storyforge_product_production_brief_save'
      ? (await api.checkMcpProductionBriefSave(owner, app.auth, command.args)).draft
      : command.name === 'storyforge_product_production_brief_preview'
        ? await api.previewMcpProductionBrief(owner, app.auth, command.args) : undefined
    const selected = draft?.selected ?? (await api.checkMcpProductSource(owner, app.auth, command.args)).selected
    pending.productBrief = {
      productType: command.args.productType, source: selected.label, releaseHash: selected.hash, license: selected.license,
      authorName: selected.authorName, attribution: selected.attribution, contentWarnings: selected.contentWarnings,
      brief: draft?.brief, previewHash: draft?.previewHash,
    }
    if ('title' in command.args) pending.target = command.args.title
  }
  if (command.name === 'storyforge_product_permissions_set') {
    const { reviewMcpProductPermission } = await import('../../product-permissions')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.target = owner.work.title
    pending.authorText = { field: reviewMcpProductPermission(owner, command.args) }
  }
  if (command.name === 'storyforge_product_production_authorize') {
    const { checkMcpProductionStart } = await import('../../production')
    const { details, start } = await checkMcpProductionStart(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = details.production.title
    if (!details.executionBrief?.avgRevision) pending.model = await captureMcpModel('product-production')
    pending.productStart = {
      briefHash: command.args.briefHash, sourcePlanHash: command.args.sourcePlanHash,
      revisionBaseHash: details.executionBrief?.avgRevision?.basePackageHash,
      budget: 'productionBudget' in start ? start.productionBudget : undefined,
    }
  }
  if (command.name === 'storyforge_product_production_run') {
    const { checkMcpProductionRun } = await import('../../production')
    const owner = await readAuthorizedWorkspace(app.auth)
    const proposal = await checkMcpProductionRun(owner, command.args)
    pending.target = proposal.title
    if (!proposal.revisionBuild) pending.model = await captureMcpModel('product-production', proposal.avgBuild ? owner.scope.projectId : undefined)
    pending.productProviderHash = proposal.providerHash
    const { briefHash, sourcePlanHash, budget, publicProviders, avgBuild } = proposal
    pending.productStart = { briefHash, sourcePlanHash, budget, publicProviders, avgBuild, revisionBaseHash: proposal.revisionBuild?.basePackageHash }
  }
  if (command.name === 'storyforge_product_production_publish') {
    const { checkMcpProductPublication } = await import('../../production')
    const preview = await checkMcpProductPublication(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = preview.title
    const { buildNumber, releaseVersion, packageHash, adoptionIntentHash } = preview
    pending.productPublish = { buildNumber, releaseVersion, packageHash, adoptionIntentHash, label: command.args.label }
  }
  if (command.name === 'storyforge_product_runtime_create') {
    const { checkMcpRuntimeCreation } = await import('../../runtime')
    const { release, runtimeSourceHash } = await checkMcpRuntimeCreation(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = command.args.title
    pending.productRuntime = { kind: 'release', productType: release.productType, label: release.label, sourceHash: release.contentHash,
      runtimeSourceHash, worldGroupId: command.args.worldGroupId }
  }
  if (command.name === 'storyforge_product_production_preview_open') {
    const { checkMcpProductPreview } = await import('../../runtime')
    const preview = await checkMcpProductPreview(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = preview.title
    pending.productRuntime = { kind: 'preview', productType: preview.productType, label: getProjectCopy().text('/source_6af06334a966e1e6e415cf55', { p0: preview.buildNumber }),
      sourceHash: preview.previewHash, runtimeSourceHash: preview.packageHash, worldGroupId: preview.worldGroupId }
  }
  if (command.name === 'storyforge_avg_authoring_consult_generate' || command.name === 'storyforge_avg_authoring_consult_read'
    || command.name === 'storyforge_avg_authoring_consult_archive' || command.name === 'storyforge_avg_authoring_consult_adopt') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../avg-consultation')
    pending.target = owner.work.title
    if (command.name === 'storyforge_avg_authoring_consult_adopt') {
      pending.avgAuthoring = (await native.reviewMcpAvgChoice(owner, command.args)).review
    } else if (command.name === 'storyforge_avg_authoring_consult_read') {
      const source = await native.readMcpAvgConsultation(owner, command.args)
      pending.authorText = { field: { label: source.label, value: source.turnId, proposed: new ProjectCopyText('/source_bf550f3064b6fdebab6b6dd7', '仅分享这条记录的原文') } }
    } else {
      const { turns, review } = await native.avgConversation(owner, command.args)
      const active = turns.filter(turn => !turn.archived)
      pending.avgAuthoring = review
      if (command.name === 'storyforge_avg_authoring_consult_generate') {
        pending.model = await captureMcpModel(native.AVG_CONSULT_CATEGORY, owner.scope.projectId)
        pending.authorText = { field: { label: new ProjectCopyText('/source_6d1c0559f28612fec5744480', 'AVG 方案会谈'), value: ((p0) => new ProjectCopyText('/source_25e397940a0d0ca13b0aaddf', `发送当前方案与 ${p0} 条未归档记录`, { p0 }))(active.length),
          proposed: command.args.question } }
      } else {
        if (!active.length) throw new McpActionError('conflict', new ProjectCopyText('/source_4b22e2cca9567e8822a4eafc', 'There are no active AVG turns to archive.'))
        pending.authorText = { field: { label: new ProjectCopyText('/source_057f52198c87df272f821c12', '归档会谈'), value: ((p0) => new ProjectCopyText('/source_bda0bef853d1f426030758b6', `${p0} 条未归档记录`, { p0 }))(active.length), proposed: new ProjectCopyText('/source_213f52244c338abcddc8910d', '移入会谈历史，保留已保存的方案') } }
      }
    }
  }
  if (command.name === 'storyforge_avg_revision_read' || command.name === 'storyforge_avg_revision_save' || command.name === 'storyforge_avg_revision_prepare') {
    const { inspectMcpAvgRevision } = await import('../../avg-revision')
    const { review } = await inspectMcpAvgRevision(await readAuthorizedWorkspace(app.auth), command.args, command.name === 'storyforge_avg_revision_prepare')
    pending.target = review.title
    pending.avgAuthoring = review
  }
  if (command.name === 'storyforge_avg_authoring_read' || command.name === 'storyforge_avg_authoring_save' ||
    command.name === 'storyforge_avg_authoring_world_choices' || command.name === 'storyforge_avg_authoring_world_select' ||
    command.name === 'storyforge_avg_authoring_editor_read' || command.name === 'storyforge_avg_authoring_editor_save') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../avg-authoring')
    switch (command.name) {
      case 'storyforge_avg_authoring_read': pending.avgAuthoring = (await native.readMcpAvgDraft(owner, command.args)).review; break
      case 'storyforge_avg_authoring_save': pending.avgAuthoring = (await native.previewMcpAvgDraftSave(owner, command.args)).review; break
      case 'storyforge_avg_authoring_world_choices': pending.avgAuthoring = (await native.readMcpAvgWorldChoices(owner, command.args)).review; break
      case 'storyforge_avg_authoring_world_select': pending.avgAuthoring = (await native.previewMcpAvgWorldSelection(owner, command.args)).review; break
      case 'storyforge_avg_authoring_editor_read': pending.avgAuthoring = (await native.readMcpAvgEditor(owner, command.args)).review; break
      case 'storyforge_avg_authoring_editor_save': pending.avgAuthoring = (await native.previewMcpAvgEditorSave(owner, command.args)).review; break
    }
  }
  if (command.name === 'storyforge_avg_authoring_sound_change') {
    const { previewMcpAvgSoundDraft } = await import('../../avg-authoring')
    pending.avgAuthoring = (await previewMcpAvgSoundDraft(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_voice_change') {
    const { previewMcpAvgVoiceDraft } = await import('../../avg-authoring')
    pending.avgAuthoring = (await previewMcpAvgVoiceDraft(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_avg_authoring_voice_recovery_prepare' || command.name === 'storyforge_avg_authoring_image_recovery_prepare') {
    const { previewMcpAvgVoiceRecovery, previewMcpAvgImageRecovery } = await import('../../avg-media-recovery')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review, expectedRecoveryHash } = command.name === 'storyforge_avg_authoring_image_recovery_prepare'
      ? await previewMcpAvgImageRecovery(owner, command.args) : await previewMcpAvgVoiceRecovery(owner, command.args)
    pending.avgAuthoring = review
    pending.avgMediaRecovery = { expectedRecoveryHash, openedImages: new Set(), viewed: new Set() }
  }
  if (command.name === 'storyforge_avg_authoring_image_draft') {
    const { previewMcpAvgImageDraft } = await import('../../avg-authoring')
    pending.avgAuthoring = (await previewMcpAvgImageDraft(await readAuthorizedWorkspace(app.auth), command.args)).review
    pending.target = pending.avgAuthoring.title
  }
  if (command.name === 'storyforge_avg_authoring_reference_read') {
    const { inspectMcpAvgReference } = await import('../../avg-visual-sources')
    pending.avgAuthoring = await inspectMcpAvgReference(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = pending.avgAuthoring.title
  }
  if (command.name === 'storyforge_avg_authoring_visual_history_read' || command.name === 'storyforge_avg_authoring_visual_plan_change') {
    const { inspectMcpAvgVisualChange, inspectMcpAvgVisualHistory } = await import('../../avg-visual-sources')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review, hash } = command.name === 'storyforge_avg_authoring_visual_history_read'
      ? await inspectMcpAvgVisualHistory(owner, command.args) : await inspectMcpAvgVisualChange(owner, command.args)
    pending.target = review.title
    pending.avgAuthoring = review
    pending.avgVisualPreparationHash = hash
  }
  if (command.name === 'storyforge_avg_authoring_visual_processing_save' || command.name === 'storyforge_avg_authoring_visual_restart_prepare') {
    const { previewMcpAvgVisualProcessing, previewMcpAvgVisualRestart } = await import('../../avg-visual-preparation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review, expectedHash } = command.name === 'storyforge_avg_authoring_visual_processing_save'
      ? await previewMcpAvgVisualProcessing(owner, command.args) : await previewMcpAvgVisualRestart(owner, command.args)
    pending.avgAuthoring = review
    pending.avgVisualPreparationHash = expectedHash
  }
  if (command.name === 'storyforge_avg_authoring_image_retain' || command.name === 'storyforge_avg_authoring_visual_retain') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review, expectedHash } = command.name === 'storyforge_avg_authoring_image_retain'
      ? await (await import('../../avg-authoring')).previewMcpAvgImageRetention(owner, command.args)
      : await (await import('../../avg-visual-preparation')).previewMcpAvgVisualRetention(owner, command.args)
    pending.avgAuthoring = review
    pending.avgImageRetentionHash = expectedHash
  }
  if (command.name === 'storyforge_avg_authoring_assembly_prepare') {
    const { previewMcpAvgAssemblyPreparation } = await import('../../avg-assembly')
    pending.avgAuthoring = (await previewMcpAvgAssemblyPreparation(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
}
