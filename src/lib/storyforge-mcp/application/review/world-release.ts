import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, readAuthorizedWorkspace } from '../../authorization'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareWorldReleaseReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_world_narrative_query_options' || command.name === 'storyforge_world_narrative_query'
    || command.name === 'storyforge_world_narrative_query_read') {
    const { prepareMcpNarrativeQuery } = await import('../../world-narrative-query')
    const release = await prepareMcpNarrativeQuery(await readAuthorizedWorkspace(app.auth), app.auth, command.args)
    const { projection } = command.args
    const views = { canon: '已发生内容', 'author-plan': '作者计划', development: '发展与承诺', character: '角色认知' }
    const axes = { occurred: '发生时点', valid: '有效时点', acquired: '获知时点' }
    const filters = command.name === 'storyforge_world_narrative_query' ? command.args.filters : undefined
    pending.target = [pending.target, release.label].filter(Boolean).join(' / ')
    pending.authorText = { fields: [
      { label: '封存版本', value: `v${release.version}\n${release.contentHash}` },
      { label: '叙事视角', value: views[projection.kind] },
      ...(projection.kind === 'character' ? [
        { label: '角色', value: projection.characterKey },
        { label: '获知截止', value: `${projection.timelineKey} · ${projection.tick}` },
      ] : []),
      ...(filters ? [
        ...(filters.text ? [{ label: '关键词', value: filters.text }] : []),
        ...(filters.entityKey ? [{ label: '实体', value: filters.entityKey }] : []),
        ...(filters.storyArcKey ? [{ label: '故事线', value: filters.storyArcKey }] : []),
        ...(filters.time ? [{ label: axes[filters.time.axis], value: `${filters.time.timelineKey} · ${filters.time.tick}` }] : []),
        ...(filters.expandCausal ? [{ label: '因果展开', value: '沿已确认的因果展开一步' }] : []),
        ...(filters.cursor ? [{ label: '分页', value: '继续同一查询的下一页' }] : []),
      ] : []),
      ...(command.name === 'storyforge_world_narrative_query_options' && command.args.kind
        ? [{ label: '筛选项类型', value: command.args.kind }] : []),
      ...(command.name === 'storyforge_world_narrative_query_read' ? [
        { label: '原文条目', value: command.args.semanticId },
        { label: '条目修订校验值', value: command.args.revisionHash },
      ] : []),
    ] }
  }
  if (command.name === 'storyforge_world_narrative_compile_start' || command.name === 'storyforge_world_narrative_compile_control'
    || command.name === 'storyforge_world_narrative_compile_seal' || command.name === 'storyforge_world_narrative_compile_read') {
    const api = await import('../../narrative-compilation')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_world_narrative_compile_start') {
      const input = await api.previewMcpNarrativeCompilation(owner, app.auth, command.args)
      if (input.inputHash !== command.args.expectedInputHash) throw new McpActionError('conflict', new ProjectCopyText('/source_e8280e349ace4ccea69da459', 'Preview the current native compilation input again.'))
      pending.authorText = { fields: [
        { label: '捕获语义范围', value: input.sections.map(section => section.label).join('、') },
        { label: '作品来源', value: input.includeWorkSources ? owner.work.title : '仅世界草稿' },
        { label: '编译输入校验值', value: input.inputHash },
        { label: '编译记录数', value: String(input.recordCount) },
        ...(input.base ? [{ label: '比较基准', value: input.base.label + '\n' + input.base.revisionHash }] : []),
      ] }
    } else if (command.name === 'storyforge_world_narrative_compile_control') {
      const task = await api.prepareMcpNarrativeCompilationControl(owner, app.auth, command.args)
      pending.target = [pending.target, '#' + task.runId].filter(Boolean).join(' / ')
      pending.authorText = { field: { label: command.args.action === 'resume' ? '继续原编译任务' : '取消原编译任务',
        value: task.inputHash + '\n' + `${task.attempt}/${task.maxAttempts}` } }
    } else if (command.name === 'storyforge_world_narrative_compile_seal') {
      const plan = await api.prepareMcpNarrativeCompilationSeal(owner, app.auth, command.args)
      pending.narrativeCompileSealPlan = plan
      pending.authorText = { fields: [
        { label: '本机世界修订', proposed: command.args.label },
        { label: '已编译内容校验值', value: plan.contentHash },
        { label: '原编译回执', value: plan.receiptHash },
        ...(plan.parent ? [{ label: '父修订', value: plan.parent.label + '\n' + plan.parent.revisionHash }] : []),
      ] }
    } else {
      const part = await api.readMcpNarrativeCompilationPart(owner, app.auth, command.args)
      const partLabels = { receipt: '原编译回执', manifest: '原生叙事世界清单', update: '原生修改影响与分片复用报告' }
      pending.target = [pending.target, '#' + command.args.runId].filter(Boolean).join(' / ')
      pending.authorText = { field: { label: partLabels[part.kind], value: part.hash } }
    }
  }
  if (command.name === 'storyforge_world_revision_freeze') {
    const { previewMcpWorldRevision } = await import('../../world-release')
    const preview = await previewMcpWorldRevision(await readAuthorizedWorkspace(app.auth), command.args)
    if (preview.revisionHash !== command.args.revisionHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_0ce398af80e8c27ce751973e', 'The world draft changed. Preview it again before requesting a seal.'))
    }
    pending.target = [pending.target, command.args.label].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_world_release_publish') {
    const { checkMcpWorldRevision } = await import('../../world-release')
    const revision = await checkMcpWorldRevision(await readAuthorizedWorkspace(app.auth), app.auth, command.args)
    pending.target = [pending.target, command.args.label ?? revision.label].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_world_release_open_product') {
    const { prepareMcpWorldProductHandoff } = await import('../../world-release')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { productLabel, releaseLabel, releaseVersion, handoff } = await prepareMcpWorldProductHandoff(owner, app.auth, command.args)
    pending.target = `${owner.world.name} · v${releaseVersion} ${releaseLabel} · ${productLabel} · ${handoff.worldContentHash.slice(0, 12)}`
  }
  if (command.name === 'storyforge_world_release_export_package') {
    const { checkMcpWorldPackageRelease } = await import('../../world-sharing')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { release, attribution } = await checkMcpWorldPackageRelease(owner, app.auth, command.args)
    const { authorName, license, allowedUses, contentWarnings, releaseHash } = command.args
    pending.target = [release.identity.worldName, release.identity.releaseLabel].filter(Boolean).join(' / ')
    pending.sharing = { authorName, attribution, license, allowedUses, contentWarnings: contentWarnings ?? [], releaseHash }
  }
  if (command.name === 'storyforge_world_source_attach') {
    const { assertWorldDraft } = await import('../../world-release')
    assertWorldDraft(await readAuthorizedWorkspace(app.auth))
  }
  if (command.name === 'storyforge_world_source_export') {
    const { readMcpWorldSource } = await import('../../world-sharing')
    const { declaration } = await readMcpWorldSource(await readAuthorizedWorkspace(app.auth), command.args.declarationHash)
    pending.target = declaration.name
    pending.sharing = declaration
  }
}
