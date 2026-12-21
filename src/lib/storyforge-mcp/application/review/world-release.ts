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
    const views = { canon: new ProjectCopyText('/source_88fdc93f6fcc29f5c57972ec', '已发生内容'), 'author-plan': new ProjectCopyText('/source_cf24d3f6a34ac228dcc4658b', '作者计划'), development: new ProjectCopyText('/source_c5a1e90765dc6529681f7163', '发展与承诺'), character: new ProjectCopyText('/source_23dd6d70cba84555630e86a6', '角色认知') }
    const axes = { occurred: new ProjectCopyText('/source_b1bb5d67c4f52b65409c606d', '发生时点'), valid: new ProjectCopyText('/source_6e7a9e403353aafbf9da0e72', '有效时点'), acquired: new ProjectCopyText('/source_75a9ddda75c9fc82139025d1', '获知时点') }
    const filters = command.name === 'storyforge_world_narrative_query' ? command.args.filters : undefined
    pending.target = [pending.target, release.label].filter(Boolean).join(' / ')
    pending.authorText = { fields: [
      { label: new ProjectCopyText('/source_c4246b10ea52829401e1190d', '封存版本'), value: `v${release.version}\n${release.contentHash}` },
      { label: new ProjectCopyText('/source_3be6a150041d3a50321cfe2e', '叙事视角'), value: views[projection.kind] },
      ...(projection.kind === 'character' ? [
        { label: new ProjectCopyText('/source_acae74bd42b4e88a0af84292', '角色'), value: projection.characterKey },
        { label: new ProjectCopyText('/source_6a4cb3865ad9e1a51f23a8b9', '获知截止'), value: `${projection.timelineKey} · ${projection.tick}` },
      ] : []),
      ...(filters ? [
        ...(filters.text ? [{ label: new ProjectCopyText('/source_1f7f0db90f932dfa22f12b72', '关键词'), value: filters.text }] : []),
        ...(filters.entityKey ? [{ label: new ProjectCopyText('/source_622e37bcf1ae7f5d1b9d45f7', '实体'), value: filters.entityKey }] : []),
        ...(filters.storyArcKey ? [{ label: new ProjectCopyText('/source_e8968d4c3efe641c08dc456a', '故事线'), value: filters.storyArcKey }] : []),
        ...(filters.time ? [{ label: axes[filters.time.axis], value: `${filters.time.timelineKey} · ${filters.time.tick}` }] : []),
        ...(filters.expandCausal ? [{ label: new ProjectCopyText('/source_6bfb609b3c17960d58e1ecb9', '因果展开'), value: new ProjectCopyText('/source_5cc86e7e854542e40290ba10', '沿已确认的因果展开一步') }] : []),
        ...(filters.cursor ? [{ label: new ProjectCopyText('/source_41299d9be86670e712cd1384', '分页'), value: new ProjectCopyText('/source_ee81d075d478485c9899cb2b', '继续同一查询的下一页') }] : []),
      ] : []),
      ...(command.name === 'storyforge_world_narrative_query_options' && command.args.kind
        ? [{ label: new ProjectCopyText('/source_0d117dbc3df49a41ef12d68b', '筛选项类型'), value: command.args.kind }] : []),
      ...(command.name === 'storyforge_world_narrative_query_read' ? [
        { label: new ProjectCopyText('/source_d9e354c9e769535c328cb901', '原文条目'), value: command.args.semanticId },
        { label: new ProjectCopyText('/source_7eea5d9f1a61098489be2f62', '条目修订校验值'), value: command.args.revisionHash },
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
        { label: new ProjectCopyText('/source_677b684d797e30f18411873d', '捕获语义范围'), value: input.sections.map(section => section.label).join('、') },
        { label: new ProjectCopyText('/source_478d55a73914f06142a2eba9', '作品来源'), value: input.includeWorkSources ? owner.work.title : new ProjectCopyText('/source_25dec1673b1e5106cb5144a7', '仅世界草稿') },
        { label: new ProjectCopyText('/source_ecb36fbc95caa9b3f9b55250', '编译输入校验值'), value: input.inputHash },
        { label: new ProjectCopyText('/source_a8fd1a7c9b24f93530ae1e4c', '编译记录数'), value: String(input.recordCount) },
        ...(input.base ? [{ label: new ProjectCopyText('/source_b328899441c17de48fea64b0', '比较基准'), value: input.base.label + '\n' + input.base.revisionHash }] : []),
      ] }
    } else if (command.name === 'storyforge_world_narrative_compile_control') {
      const task = await api.prepareMcpNarrativeCompilationControl(owner, app.auth, command.args)
      pending.target = [pending.target, '#' + task.runId].filter(Boolean).join(' / ')
      pending.authorText = { field: { label: command.args.action === 'resume' ? new ProjectCopyText('/source_0c14b1cd8b257203fcba5edf', '继续原编译任务') : new ProjectCopyText('/source_c0cf6caea117a2339e2896c0', '取消原编译任务'),
        value: task.inputHash + '\n' + `${task.attempt}/${task.maxAttempts}` } }
    } else if (command.name === 'storyforge_world_narrative_compile_seal') {
      const plan = await api.prepareMcpNarrativeCompilationSeal(owner, app.auth, command.args)
      pending.narrativeCompileSealPlan = plan
      pending.authorText = { fields: [
        { label: new ProjectCopyText('/source_e62290e1f85be133e2d5e379', '本机世界修订'), proposed: command.args.label },
        { label: new ProjectCopyText('/source_f9afa4122d4ab88d19d2dc00', '已编译内容校验值'), value: plan.contentHash },
        { label: new ProjectCopyText('/source_d9fb27ca891bf30655bb219d', '原编译回执'), value: plan.receiptHash },
        ...(plan.parent ? [{ label: new ProjectCopyText('/source_9e536e077d3710f9bfa49602', '父修订'), value: plan.parent.label + '\n' + plan.parent.revisionHash }] : []),
      ] }
    } else {
      const part = await api.readMcpNarrativeCompilationPart(owner, app.auth, command.args)
      const partLabels = { receipt: new ProjectCopyText('/source_d9fb27ca891bf30655bb219d', '原编译回执'), manifest: new ProjectCopyText('/source_b1c07bf20be70e3c56fd48b5', '原生叙事世界清单'), update: new ProjectCopyText('/source_b698f0f6d93c9ca917480250', '原生修改影响与分片复用报告') }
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
