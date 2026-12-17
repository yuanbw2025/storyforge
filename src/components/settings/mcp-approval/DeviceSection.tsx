import { useTranslation } from '../../../i18n'
import { useProjectCopy as useSfDisplayCopy } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import {
  VIEW_NAMES, SEARCH_NAMES, PROMPT_ASSET_ACTIONS, PROMPT_WORKFLOW_ACTIONS, STYLE_LEARNING_ACTIONS,
  STYLE_PROFILE_ACTIONS, STYLE_CALIBRATION_ACTIONS, MODEL_SETTING_NAMES, APPEARANCE_NAMES,
} from './labels'
import type { ApprovalView } from './use-approval'

export function DeviceSection({
  approval, zh, experimentEnabled, setExperimentEnabled, referenceRightsConfirmed, setReferenceRightsConfirmed,
}: ApprovalView['device']) {
 const sfDisplayCopy=useSfDisplayCopy()
 const { lang } = useTranslation()


  return <>
    {approval.candidate && <p className="mt-2 break-all text-sm">
      <SfProjectMessage id="/source_a2344135aa5b4002beaa8741" params={{p0: approval.candidate.runId}} /> · <code>{approval.candidate.hash}</code>
    </p>}
    {approval.worldRevision && <div className="mt-2 break-all text-sm">
      {!!approval.worldRevision.sections?.length && <p>{approval.worldRevision.sections.join(' · ')}</p>}
      <p>{zh ? '修订校验' : 'Revision hash'} <code>{approval.worldRevision.hash}</code></p>
    </div>}
    {approval.format && <p className="mt-2 text-sm">{zh ? <SfProjectMessage2 id="/source_7a1260e05e2987ccd1b425f0" /> : 'Export format'} <strong>{approval.format}</strong></p>}
    {approval.view && <p className="mt-2 text-sm">{zh ? VIEW_NAMES[approval.view] : approval.view}</p>}
    {approval.search && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? <SfProjectMessage2 id="/source_7b656ed69c4053d6ec19aeb6" /> : 'Content type'} · {zh ? SEARCH_NAMES[approval.search.kind ?? 'all'] : approval.search.kind ?? 'all'}</p>
      <p>{zh ? '搜索词' : 'Search text'} · {approval.search.query}</p>
    </div>}
    {approval.metadata && <div className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words text-sm">
      {approval.metadata.title !== undefined && <p>{zh ? <SfProjectMessage2 id="/source_a2b4bc2c6b2ad58a9cd50a35" /> : 'New title'} · {approval.metadata.title}</p>}
      {approval.metadata.description !== undefined && <p>{approval.metadata.description || (zh ? '简介将被清空' : 'The description will be cleared')}</p>}
    </div>}
    {approval.appearance && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{APPEARANCE_NAMES[approval.appearance.typographyProperty ?? approval.appearance.setting][zh ? 'zh' : 'en']}</p>
      <p>{zh ? <SfProjectMessage2 id="/source_cb62ebd689ee8f2076e71579" /> : 'Current'} · {approval.appearance.current}</p>
      <p>{zh ? '将改为' : 'Change to'} · {approval.appearance.desired ?? (zh ? '当前主题默认' : 'Theme default')}</p>
    </div>}
    {approval.account && <p className="mt-2 text-sm">{({
      'open-login': zh ? '打开 StoryForge 邮箱验证界面。请在应用中填写邮箱和验证码。' : 'Open StoryForge email verification and enter your email and code in the app.',
      'open-existing-work': zh ? '从登录页进入本机已有作品。进入后请在工作台重新授权。' : 'Open existing work on this device. Authorize again in the workbench.',
      'sign-out': zh ? '退出当前本机账号。StoryForge 会撤销这个账号的连接并返回登录界面。' : 'Sign out locally. StoryForge revokes this account’s connections and opens the login screen.',
    })[approval.account.action]}</p>}
    {approval.clientUpdate && <div className="mt-2 space-y-1 text-sm">
      <p>{zh ? '运行版本' : 'Running version'} · {approval.clientUpdate.expected.currentVersion}</p>
      {approval.clientUpdate.expected.version && <p>{zh ? '更新版本' : 'Update version'} · {approval.clientUpdate.expected.version}</p>}
      <p>{({
        check: zh ? '通过客户端检查官方发行版本。' : 'Check official releases through the desktop client.',
        download: zh ? '在系统对话框中确认后，客户端会下载更新。' : 'The client downloads the update after you confirm in the system dialog.',
        install: zh ? '客户端将保存待写入的编辑。请先结束生成任务，再在系统对话框中确认退出并安装。重启后可重新授权并查询原操作。'
          : 'The client saves pending edits. Finish generation tasks before confirming the exit and install in the system dialog. Reauthorize after restart to check the original operation.',
      })[approval.clientUpdate.action]}</p>
    </div>}
    {approval.promptAsset && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{PROMPT_ASSET_ACTIONS[approval.promptAsset.kind](lang)} · {approval.promptAsset.target}</p>
      <p>{zh ? '模板模块' : 'Template module'} · {approval.promptAsset.moduleKey}</p>
      {'nextName' in approval.promptAsset && approval.promptAsset.nextName && <p>{zh ? '副本名称' : 'Copy name'} · {approval.promptAsset.nextName}</p>}
      {(approval.promptAsset.kind === 'activate' || approval.promptAsset.kind === 'restore-default') && approval.promptAsset.replacedActive &&
        <p>{zh ? '当前启用' : 'Currently active'} · {approval.promptAsset.replacedActive}</p>}
      {approval.promptAsset.kind === 'delete' && approval.promptAsset.active && <p>{zh
        ? '此模板当前已启用。删除后同模块将使用应用的默认选择。'
        : 'This template is active. The module will use the application’s default selection after deletion.'}</p>}
      {'content' in approval.promptAsset && approval.promptAsset.content && <details open>
        <summary>{zh ? '查看将保存的完整模板' : 'Review the complete template to save'}</summary>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.promptAsset.content, null, 2)}</pre>
      </details>}
    </div>}
    {approval.libraryChange && <div className="mt-2 space-y-2 break-words text-sm">
      {approval.libraryChange.kind === 'genre' ? <>
        <p>{zh ? '切换本机题材包，按下列顺序激活模板' : 'Switch the local genre and activate these templates in order'}
          {' · '}{approval.libraryChange.current} → {approval.libraryChange.genre}</p>
        <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{approval.libraryChange.targets.map(item =>
          item.moduleKey + ' · ' + item.name + ' (#' + item.templateId + ')').join('\n')}</pre>
      </> : <>
        <p>{approval.libraryChange.kind === 'templates' ? (zh ? '导入未激活的个人模板' : 'Import inactive personal templates')
          : (zh ? '新增个人工作流' : 'Import new personal workflows')} · {approval.libraryChange.count}</p>
        <details><summary>{zh ? '核对完整内容' : 'Inspect all entries'}</summary>
          <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.libraryChange.items, null, 2)}</pre>
        </details>
      </>}
    </div>}
    {approval.libraryExport && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.libraryExport.library === 'templates' ? (zh ? '全部提示词模板' : 'All prompt templates') : (zh ? '全部工作流' : 'All workflows')}
        {' · '}{approval.libraryExport.names.length}</p>
      <p>{zh ? '包含个人条目。确认后，客户端可下载下列条目的完整原生 JSON。'
        : 'Includes personal entries. The client can download the full native JSON of the following items.'}</p>
      <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{approval.libraryExport.names.join('\n')}</pre>
    </div>}
    {approval.experiment && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.experiment.name} · {approval.experiment.label} · {approval.experiment.group}</p>
      {approval.experiment.kind === 'run' ? <>
        <p>{zh ? '模型将接收下列内容，可能产生费用。本次仅生成一步。'
          : 'One model step sends the content below and may incur charges.'} {approval.experiment.template}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.experiment.messages, null, 2)}</pre>
      </> : <p>{approval.experiment.kind === 'skip' ? (<SfProjectMessage id="/source_67c3b774495af4bcf45fd176" />) : (zh ? '编辑实验草稿' : 'Edit the experiment draft')}</p>}
      {approval.experiment.original !== undefined && <pre className="max-h-36 overflow-auto whitespace-pre-wrap">
        {zh ? <SfProjectMessage2 id="/source_108f10396addd1f9d7572fd4" /> : 'Original'} · {approval.experiment.original}</pre>}
      {approval.experiment.edited !== undefined && <pre className="max-h-36 overflow-auto whitespace-pre-wrap">
        {zh ? '修改稿' : 'Edited'} · {approval.experiment.edited}</pre>}
      {!!approval.experiment.invalidated.length && <p>{zh ? '新草稿将丢弃后续步骤' : 'Later steps removed from the new draft'}
        {' · '}{approval.experiment.invalidated.join(', ')}</p>}
      <label className="flex items-start gap-2"><input type="checkbox" checked={experimentEnabled}
        onChange={event => setExperimentEnabled(event.target.checked)} />
        {zh ? '仅本次启用提示词实验，并向客户端返回此步草稿。不会写入作品。'
          : 'Enable this experiment step once and share its draft with the client. No changes to the Work.'}</label>
    </div>}
    {approval.promptWorkflow && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{PROMPT_WORKFLOW_ACTIONS[approval.promptWorkflow.kind](lang)} · {approval.promptWorkflow.target}</p>
      <p>{zh ? '步骤数' : 'Steps'} · {approval.promptWorkflow.stepCount}</p>
      {'nextName' in approval.promptWorkflow && approval.promptWorkflow.nextName && <p>{zh ? '副本名称' : 'Copy name'} · {approval.promptWorkflow.nextName}</p>}
      {'content' in approval.promptWorkflow && approval.promptWorkflow.content && <details open>
        <summary>{zh ? '查看将保存的完整工作流' : 'Review the complete workflow to save'}</summary>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.promptWorkflow.content, null, 2)}</pre>
      </details>}
    </div>}
    {approval.styleLearning && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{STYLE_LEARNING_ACTIONS[approval.styleLearning.action](lang)}</p>
      {!!approval.styleLearning.chapters?.length && <ul className="max-h-32 overflow-auto">
        {approval.styleLearning.chapters.map((chapter, index) => <li key={index}>{chapter}</li>)}
      </ul>}
      {approval.styleLearning.sourcePairCount !== undefined && <p>{approval.styleLearning.sourcePairCount} {zh ? '组已保存改稿对照' : 'saved before-and-after revisions'}</p>}
      {approval.styleLearning.runId !== undefined && <p>{zh ? '文风学习运行' : 'Style-learning run'} #{approval.styleLearning.runId}</p>}
      <p className="break-all"><code>{approval.styleLearning.digest}</code></p>
      {approval.styleLearning.profile && <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{approval.styleLearning.profile}</pre>}
      {approval.styleLearning.action === 'abandon' && <p>{zh
        ? '若已发送模型请求，可能仍会消耗服务额度。'
        : 'A request already sent to the provider may still consume quota.'}</p>}
    </div>}
    {approval.styleProfile && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{STYLE_PROFILE_ACTIONS[approval.styleProfile.action](lang)}</p>
      <p className="break-all"><code>{approval.styleProfile.digest}</code></p>
      {approval.styleProfile.current !== undefined && <div>
        <p>{zh ? <SfProjectMessage2 id="/source_cb62ebd689ee8f2076e71579" /> : 'Current'}</p>
        <pre className="max-h-32 overflow-auto whitespace-pre-wrap">{approval.styleProfile.current}</pre>
      </div>}
      {approval.styleProfile.proposed !== undefined && <div>
        <p>{zh ? '修改后' : 'Proposed'}</p>
        <pre className="max-h-32 overflow-auto whitespace-pre-wrap">{approval.styleProfile.proposed}</pre>
      </div>}
      {approval.styleProfile.discardedSamples && <p>{zh
        ? `将同时清除 ${approval.styleProfile.discardedSamples.revisions} 组改稿样本和 ${approval.styleProfile.discardedSamples.feedback} 条校准反馈。`
        : `This also clears ${approval.styleProfile.discardedSamples.revisions} revision samples and ${approval.styleProfile.discardedSamples.feedback} calibration records.`}</p>}
    </div>}
    {(approval.name === 'storyforge_document_reference_remove' || approval.name === 'storyforge_document_reference_analysis_discard') &&
      <p className="mt-2 text-sm text-text-secondary">{zh ? '项目备份保存可导出的记录。此操作会删除选中的分析分块和对应的本机原文。'
        : 'The project backup preserves exportable records. This action deletes the selected analysis chunks and their local source copies.'}</p>}
    {approval.referenceAnalysis && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.referenceAnalysis.title} · v{approval.referenceAnalysis.version} · {approval.referenceAnalysis.depth === 'deep'
        ? (zh ? <SfProjectMessage2 id="/source_d94c1ab9bb5845d0906fa358" /> : 'Deep') : (<SfProjectMessage id="/source_ee59c2bb4b341e728added36" />)} · {approval.referenceAnalysis.completedChunks}/{approval.referenceAnalysis.expectedChunks} <SfProjectMessage2 id="/source_6e436861f8ebc92a9e69f8e0" /></p>
      <p>{approval.referenceAnalysis.action === 'resume'
        ? (zh ? '应用将用所列模型分析原文未完成的范围，可能消耗服务额度。结果在书架等待作者激活。'
          : 'The listed model will analyze unread source ranges and may consume quota. The result awaits activation in the bookshelf.')
        : approval.referenceAnalysis.action === 'read'
        ? (zh ? '确认后，客户端可读取此版本的报告和已保存的分块分析。' : 'Approval discloses this version’s report and stored chunk analyses to the client.')
        : (zh ? '确认后，当前作品会使用此版本提供创作参考。' : 'Approval makes this version available to the current work as a writing reference.')}</p>
      <p className="break-all"><code>{approval.referenceAnalysis.action === 'activate'
        ? approval.referenceAnalysis.activationRevision : approval.referenceAnalysis.reportRevision}</code></p>
      {approval.referenceAnalysis.summary && <details>
        <summary>{zh ? '查看此版本的实际总结' : 'View this version’s stored summary'}</summary>
        <pre className="max-h-36 overflow-auto whitespace-pre-wrap">{approval.referenceAnalysis.summary}</pre>
      </details>}
    </div>}
    {approval.referenceSource && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.referenceSource.title} · {approval.referenceSource.depth === 'deep' ? (zh ? <SfProjectMessage2 id="/source_d94c1ab9bb5845d0906fa358" /> : 'Deep') : (<SfProjectMessage id="/source_ee59c2bb4b341e728added36" />)}</p>
      <p>{zh ? {
        'own-work': sfDisplayCopy.text("/source_c5a9f92c470ab2d372156fe0"), authorized: sfDisplayCopy.text("/source_e2a7b494b5790730a4145adb"), 'public-domain': sfDisplayCopy.text("/source_71a5d9b9b1df966088f81647"), research: sfDisplayCopy.text("/source_e7a8dc093f5a7e726c9e04f9"), unknown: sfDisplayCopy.text("/source_980ad8407d16e07b1fa00cb6"),
      }[approval.referenceSource.sourceKind] : approval.referenceSource.sourceKind} · {zh ? {
        'analysis-only': sfDisplayCopy.text("/source_d9b405017f108017c83edf41"), 'creative-reference': sfDisplayCopy.text("/source_756c9966a8498e36069bf69f"), 'continuation-authorized': sfDisplayCopy.text("/source_e834c765d2ed0b17bb4b3a74"),
      }[approval.referenceSource.usageScope] : approval.referenceSource.usageScope}</p>
      {approval.referenceSource.rightsNote && <p className="whitespace-pre-wrap">{approval.referenceSource.rightsNote}</p>}
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-1" disabled={!approval.file} checked={referenceRightsConfirmed}
          onChange={event => setReferenceRightsConfirmed(event.target.checked)} />
        {zh ? '我确认此文件的来源和使用范围。' : 'I confirm the source and intended use of this file.'}
      </label>
    </div>}
    {approval.styleCalibration && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{STYLE_CALIBRATION_ACTIONS[approval.styleCalibration.action](lang)}</p>
      <p className="break-all"><code>{approval.styleCalibration.digest}</code></p>
      {approval.styleCalibration.source && <div>
        <p>{zh ? '原文' : 'Source text'}</p>
        <pre className="max-h-36 overflow-auto whitespace-pre-wrap">{approval.styleCalibration.source}</pre>
      </div>}
      {approval.styleCalibration.result && <div>
        <p>{zh ? '将保存的校准稿' : 'Calibration draft to save'}</p>
        <pre className="max-h-36 overflow-auto whitespace-pre-wrap">{approval.styleCalibration.result}</pre>
      </div>}
      {approval.styleCalibration.verdict && <p>{approval.styleCalibration.verdict === 'closer'
        ? (zh ? '更接近当前文风' : 'Closer to the intended style')
        : (zh ? <SfProjectMessage2 id="/source_e6be460bdae9fecad8ff9980" /> : 'Needs adjustment')}</p>}
      {approval.styleCalibration.note && <p className="whitespace-pre-wrap">{approval.styleCalibration.note}</p>}
    </div>}
    {approval.modelSettings && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{MODEL_SETTING_NAMES[approval.modelSettings.kind][zh ? 'zh' : 'en']} · {approval.modelSettings.target}</p>
      {approval.modelSettings.current && <p>{zh ? <SfProjectMessage2 id="/source_cb62ebd689ee8f2076e71579" /> : 'Current'} · {approval.modelSettings.current}</p>}
      {approval.modelSettings.next && <p>{zh ? '将改为' : 'Change to'} · {approval.modelSettings.next}</p>}
      {approval.modelSettings.destination && <p>{zh ? '连接目标' : 'Connection destination'} · {approval.modelSettings.destination}</p>}
      {approval.modelSettings.kind === 'connection-test' && <>
        <p>{zh ? '实际发送的固定文本' : 'Fixed text to send'} · {approval.modelSettings.prompt}</p>
        <p>{zh ? '可能消耗少量模型额度。' : 'This may consume a small amount of model quota.'}</p>
      </>}
      {approval.modelSettings.kind === 'metadata-refresh' && <p>{approval.modelSettings.metadata === 'models'
        ? (zh ? '请求模型列表' : 'Request model list')
        : (zh ? '读取所选模型的容量证据' : 'Request capacity evidence for the selected model')}</p>}
      {approval.modelSettings.kind === 'remember-credential' && <p>{zh
        ? '此选项决定聊天和语义检索密钥保存在浏览器本地，还是只保存到当前会话结束。'
        : 'This setting keeps chat and embedding credentials in this browser or limits them to the current session.'}</p>}
      {approval.modelSettings.kind === 'codex-control' && <p>{approval.modelSettings.action === 'login'
        ? (zh ? '准备登录链接，由你在模型设置中打开。' : 'Prepare a sign-in link for you to open in model settings.')
        : (zh ? `停止此连接，并中止当前 ${approval.modelSettings.activeRequestCount} 个请求。`
          : `Stop this connection and interrupt its ${approval.modelSettings.activeRequestCount} active requests.`)}</p>}
      {!!approval.modelSettings.affectedRoutes.length && <p>{zh ? '受影响的任务路由' : 'Affected task routes'} · {approval.modelSettings.affectedRoutes.join(' · ')}</p>}
      {approval.modelSettings.affectsCover && <p>{zh ? '此预设用于作品封面。' : 'This preset is used for work covers.'}</p>}
    </div>}
  </>
}
