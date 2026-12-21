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
      <p>{sfDisplayCopy.text('/source_587f686ab753c916644f462c')} <code>{approval.worldRevision.hash}</code></p>
    </div>}
    {approval.format && <p className="mt-2 text-sm">{zh ? <SfProjectMessage2 id="/source_7a1260e05e2987ccd1b425f0" /> : 'Export format'} <strong>{approval.format}</strong></p>}
    {approval.view && <p className="mt-2 text-sm">{zh ? VIEW_NAMES[approval.view] : approval.view}</p>}
    {approval.search && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? <SfProjectMessage2 id="/source_7b656ed69c4053d6ec19aeb6" /> : 'Content type'} · {zh ? SEARCH_NAMES[approval.search.kind ?? 'all'] : approval.search.kind ?? 'all'}</p>
      <p>{sfDisplayCopy.text('/source_18dc0e3e89cd19334f211ebc')} · {approval.search.query}</p>
    </div>}
    {approval.metadata && <div className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words text-sm">
      {approval.metadata.title !== undefined && <p>{zh ? <SfProjectMessage2 id="/source_a2b4bc2c6b2ad58a9cd50a35" /> : 'New title'} · {approval.metadata.title}</p>}
      {approval.metadata.description !== undefined && <p>{approval.metadata.description || (sfDisplayCopy.text('/source_ba9962d8b2d182fcff5f6311'))}</p>}
    </div>}
    {approval.appearance && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{APPEARANCE_NAMES[approval.appearance.typographyProperty ?? approval.appearance.setting][zh ? 'zh' : 'en']}</p>
      <p>{zh ? <SfProjectMessage2 id="/source_cb62ebd689ee8f2076e71579" /> : 'Current'} · {approval.appearance.current}</p>
      <p>{sfDisplayCopy.text('/source_cba20898b637e45270bd6415')} · {approval.appearance.desired ?? (sfDisplayCopy.text('/source_203a2cc01ca692e1b4afa0d1'))}</p>
    </div>}
    {approval.account && <p className="mt-2 text-sm">{({
      'open-login': sfDisplayCopy.text('/source_0f3d9734bbf23b1eec0b3719'),
      'open-existing-work': sfDisplayCopy.text('/source_4f212ef7af261dcbe6f48ce7'),
      'sign-out': sfDisplayCopy.text('/source_3981b543c0deea49ccbff67c'),
    })[approval.account.action]}</p>}
    {approval.clientUpdate && <div className="mt-2 space-y-1 text-sm">
      <p>{sfDisplayCopy.text('/source_cc7fac3f753168f9151e26db')} · {approval.clientUpdate.expected.currentVersion}</p>
      {approval.clientUpdate.expected.version && <p>{sfDisplayCopy.text('/source_88d1fc1e1f872521df0cb4b5')} · {approval.clientUpdate.expected.version}</p>}
      <p>{({
        check: sfDisplayCopy.text('/source_f37a46c68508123cbba2792a'),
        download: sfDisplayCopy.text('/source_bc8375dd74aa72b9caf9d4f3'),
        install: sfDisplayCopy.text('/source_2a97e99660079f6955aa3c7f'),
      })[approval.clientUpdate.action]}</p>
    </div>}
    {approval.promptAsset && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{PROMPT_ASSET_ACTIONS[approval.promptAsset.kind](lang)} · {approval.promptAsset.target}</p>
      <p>{sfDisplayCopy.text('/source_2c515782a76cac0aacf397a2')} · {approval.promptAsset.moduleKey}</p>
      {'nextName' in approval.promptAsset && approval.promptAsset.nextName && <p>{sfDisplayCopy.text('/source_c89d45162d08c92e6bfc38e1')} · {approval.promptAsset.nextName}</p>}
      {(approval.promptAsset.kind === 'activate' || approval.promptAsset.kind === 'restore-default') && approval.promptAsset.replacedActive &&
        <p>{sfDisplayCopy.text('/source_5d94cfc651bc7e743cedfe7b')} · {approval.promptAsset.replacedActive}</p>}
      {approval.promptAsset.kind === 'delete' && approval.promptAsset.active && <p>{sfDisplayCopy.text('/source_68039ebaa5d2966b9a9eac4c')}</p>}
      {'content' in approval.promptAsset && approval.promptAsset.content && <details open>
        <summary>{sfDisplayCopy.text('/source_d3151de79dc03333830c3273')}</summary>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.promptAsset.content, null, 2)}</pre>
      </details>}
    </div>}
    {approval.libraryChange && <div className="mt-2 space-y-2 break-words text-sm">
      {approval.libraryChange.kind === 'genre' ? <>
        <p>{sfDisplayCopy.text('/source_3735820ee850358ff34d14d9')}
          {' · '}{approval.libraryChange.current} → {approval.libraryChange.genre}</p>
        <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{approval.libraryChange.targets.map(item =>
          item.moduleKey + ' · ' + item.name + ' (#' + item.templateId + ')').join('\n')}</pre>
      </> : <>
        <p>{approval.libraryChange.kind === 'templates' ? (sfDisplayCopy.text('/source_74ee69aa598dbea4b98c465d'))
          : (sfDisplayCopy.text('/source_7401ca18b6531f13df3f36b5'))} · {approval.libraryChange.count}</p>
        <details><summary>{sfDisplayCopy.text('/source_f7bb3c523214336d5c830983')}</summary>
          <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.libraryChange.items, null, 2)}</pre>
        </details>
      </>}
    </div>}
    {approval.libraryExport && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.libraryExport.library === 'templates' ? (sfDisplayCopy.text('/source_1d861fbfddde5eeab1864783')) : (sfDisplayCopy.text('/source_fb8f4acfab2fd4e5ee847770'))}
        {' · '}{approval.libraryExport.names.length}</p>
      <p>{sfDisplayCopy.text('/source_2799acb549e85b2d8d4416b0')}</p>
      <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{approval.libraryExport.names.join('\n')}</pre>
    </div>}
    {approval.experiment && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.experiment.name} · {approval.experiment.label} · {approval.experiment.group}</p>
      {approval.experiment.kind === 'run' ? <>
        <p>{sfDisplayCopy.text('/source_7110cf89b44e80680f91485f')} {approval.experiment.template}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.experiment.messages, null, 2)}</pre>
      </> : <p>{approval.experiment.kind === 'skip' ? (<SfProjectMessage id="/source_67c3b774495af4bcf45fd176" />) : (sfDisplayCopy.text('/source_00ac40410ef4a484095ca44d'))}</p>}
      {approval.experiment.original !== undefined && <pre className="max-h-36 overflow-auto whitespace-pre-wrap">
        {zh ? <SfProjectMessage2 id="/source_108f10396addd1f9d7572fd4" /> : 'Original'} · {approval.experiment.original}</pre>}
      {approval.experiment.edited !== undefined && <pre className="max-h-36 overflow-auto whitespace-pre-wrap">
        {sfDisplayCopy.text('/source_df7dc01c2f31a0b11c1826f1')} · {approval.experiment.edited}</pre>}
      {!!approval.experiment.invalidated.length && <p>{sfDisplayCopy.text('/source_5097ee5ccced15ea6d0c6a88')}
        {' · '}{approval.experiment.invalidated.join(', ')}</p>}
      <label className="flex items-start gap-2"><input type="checkbox" checked={experimentEnabled}
        onChange={event => setExperimentEnabled(event.target.checked)} />
        {sfDisplayCopy.text('/source_295b43944f5d175946a2ef61')}</label>
    </div>}
    {approval.promptWorkflow && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{PROMPT_WORKFLOW_ACTIONS[approval.promptWorkflow.kind](lang)} · {approval.promptWorkflow.target}</p>
      <p>{sfDisplayCopy.text('/source_adfb1cf2e239efe7994eee27')} · {approval.promptWorkflow.stepCount}</p>
      {'nextName' in approval.promptWorkflow && approval.promptWorkflow.nextName && <p>{sfDisplayCopy.text('/source_c89d45162d08c92e6bfc38e1')} · {approval.promptWorkflow.nextName}</p>}
      {'content' in approval.promptWorkflow && approval.promptWorkflow.content && <details open>
        <summary>{sfDisplayCopy.text('/source_94923e692d01356352d551c6')}</summary>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.promptWorkflow.content, null, 2)}</pre>
      </details>}
    </div>}
    {approval.styleLearning && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{STYLE_LEARNING_ACTIONS[approval.styleLearning.action](lang)}</p>
      {!!approval.styleLearning.chapters?.length && <ul className="max-h-32 overflow-auto">
        {approval.styleLearning.chapters.map((chapter, index) => <li key={index}>{chapter}</li>)}
      </ul>}
      {approval.styleLearning.sourcePairCount !== undefined && <p>{approval.styleLearning.sourcePairCount} {sfDisplayCopy.text('/source_42b805effc115dfe54f09de1')}</p>}
      {approval.styleLearning.runId !== undefined && <p>{sfDisplayCopy.text('/source_91821f72a81634204b6c1cb1')} #{approval.styleLearning.runId}</p>}
      <p className="break-all"><code>{approval.styleLearning.digest}</code></p>
      {approval.styleLearning.profile && <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{approval.styleLearning.profile}</pre>}
      {approval.styleLearning.action === 'abandon' && <p>{sfDisplayCopy.text('/source_911ac3033936fab473aed6c8')}</p>}
    </div>}
    {approval.styleProfile && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{STYLE_PROFILE_ACTIONS[approval.styleProfile.action](lang)}</p>
      <p className="break-all"><code>{approval.styleProfile.digest}</code></p>
      {approval.styleProfile.current !== undefined && <div>
        <p>{zh ? <SfProjectMessage2 id="/source_cb62ebd689ee8f2076e71579" /> : 'Current'}</p>
        <pre className="max-h-32 overflow-auto whitespace-pre-wrap">{approval.styleProfile.current}</pre>
      </div>}
      {approval.styleProfile.proposed !== undefined && <div>
        <p>{sfDisplayCopy.text('/source_6486461133a80d402429dabd')}</p>
        <pre className="max-h-32 overflow-auto whitespace-pre-wrap">{approval.styleProfile.proposed}</pre>
      </div>}
      {approval.styleProfile.discardedSamples && <p>{zh
        ? `将同时清除 ${approval.styleProfile.discardedSamples.revisions} 组改稿样本和 ${approval.styleProfile.discardedSamples.feedback} 条校准反馈。`
        : `This also clears ${approval.styleProfile.discardedSamples.revisions} revision samples and ${approval.styleProfile.discardedSamples.feedback} calibration records.`}</p>}
    </div>}
    {(approval.name === 'storyforge_document_reference_remove' || approval.name === 'storyforge_document_reference_analysis_discard') &&
      <p className="mt-2 text-sm text-text-secondary">{sfDisplayCopy.text('/source_c6828d8688639d9b24100c37')}</p>}
    {approval.referenceAnalysis && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.referenceAnalysis.title} · v{approval.referenceAnalysis.version} · {approval.referenceAnalysis.depth === 'deep'
        ? (zh ? <SfProjectMessage2 id="/source_d94c1ab9bb5845d0906fa358" /> : 'Deep') : (<SfProjectMessage id="/source_ee59c2bb4b341e728added36" />)} · {approval.referenceAnalysis.completedChunks}/{approval.referenceAnalysis.expectedChunks} <SfProjectMessage2 id="/source_6e436861f8ebc92a9e69f8e0" /></p>
      <p>{approval.referenceAnalysis.action === 'resume'
        ? (sfDisplayCopy.text('/source_19842108528b42218f815f90'))
        : approval.referenceAnalysis.action === 'read'
        ? (sfDisplayCopy.text('/source_28c915afcd0291222d11b96d'))
        : (sfDisplayCopy.text('/source_2c90183bf86f0dade21b4b47'))}</p>
      <p className="break-all"><code>{approval.referenceAnalysis.action === 'activate'
        ? approval.referenceAnalysis.activationRevision : approval.referenceAnalysis.reportRevision}</code></p>
      {approval.referenceAnalysis.summary && <details>
        <summary>{sfDisplayCopy.text('/source_de907a89868615c9f52dec18')}</summary>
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
        {sfDisplayCopy.text('/source_b1732a00a3478039853d00df')}
      </label>
    </div>}
    {approval.styleCalibration && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{STYLE_CALIBRATION_ACTIONS[approval.styleCalibration.action](lang)}</p>
      <p className="break-all"><code>{approval.styleCalibration.digest}</code></p>
      {approval.styleCalibration.source && <div>
        <p>{sfDisplayCopy.text('/source_c7b1e2cdd58fff24145c0340')}</p>
        <pre className="max-h-36 overflow-auto whitespace-pre-wrap">{approval.styleCalibration.source}</pre>
      </div>}
      {approval.styleCalibration.result && <div>
        <p>{sfDisplayCopy.text('/source_45a1e0af1c9af91e49d0794f')}</p>
        <pre className="max-h-36 overflow-auto whitespace-pre-wrap">{approval.styleCalibration.result}</pre>
      </div>}
      {approval.styleCalibration.verdict && <p>{approval.styleCalibration.verdict === 'closer'
        ? (sfDisplayCopy.text('/source_95188fd53c17583fbe504eff'))
        : (zh ? <SfProjectMessage2 id="/source_e6be460bdae9fecad8ff9980" /> : 'Needs adjustment')}</p>}
      {approval.styleCalibration.note && <p className="whitespace-pre-wrap">{approval.styleCalibration.note}</p>}
    </div>}
    {approval.modelSettings && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{MODEL_SETTING_NAMES[approval.modelSettings.kind][zh ? 'zh' : 'en']} · {approval.modelSettings.target}</p>
      {approval.modelSettings.current && <p>{zh ? <SfProjectMessage2 id="/source_cb62ebd689ee8f2076e71579" /> : 'Current'} · {approval.modelSettings.current}</p>}
      {approval.modelSettings.next && <p>{sfDisplayCopy.text('/source_cba20898b637e45270bd6415')} · {approval.modelSettings.next}</p>}
      {approval.modelSettings.destination && <p>{sfDisplayCopy.text('/source_09db8820bf53db8306c8459b')} · {approval.modelSettings.destination}</p>}
      {approval.modelSettings.kind === 'connection-test' && <>
        <p>{sfDisplayCopy.text('/source_1fa3bd7b74870f0e943f710c')} · {approval.modelSettings.prompt}</p>
        <p>{sfDisplayCopy.text('/source_65860004ee418a081ec2a279')}</p>
      </>}
      {approval.modelSettings.kind === 'metadata-refresh' && <p>{approval.modelSettings.metadata === 'models'
        ? (sfDisplayCopy.text('/source_65dd481db96665760f376105'))
        : (sfDisplayCopy.text('/source_ca9c60ffdf5f606e09093206'))}</p>}
      {approval.modelSettings.kind === 'remember-credential' && <p>{sfDisplayCopy.text('/source_eb01b6b1148c063ce4945e6d')}</p>}
      {approval.modelSettings.kind === 'codex-control' && <p>{approval.modelSettings.action === 'login'
        ? (sfDisplayCopy.text('/source_b976c3df06a8eda47c4c6116'))
        : (zh ? `停止此连接，并中止当前 ${approval.modelSettings.activeRequestCount} 个请求。`
          : `Stop this connection and interrupt its ${approval.modelSettings.activeRequestCount} active requests.`)}</p>}
      {!!approval.modelSettings.affectedRoutes.length && <p>{sfDisplayCopy.text('/source_494d4e20181a566c32efe820')} · {approval.modelSettings.affectedRoutes.join(' · ')}</p>}
      {approval.modelSettings.affectsCover && <p>{sfDisplayCopy.text('/source_eaf8b5d02c3d3ff620ce2a9e')}</p>}
    </div>}
  </>
}
