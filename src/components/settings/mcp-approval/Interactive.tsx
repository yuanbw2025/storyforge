import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import type { LangCode } from '../../../i18n/catalog'
import { readPreparedProjectCopy } from '../../../i18n/project-copy-value'
import { useTranslation } from '../../../i18n'
import { useProjectCopy as useSfDisplayCopy } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import type { McpApproval } from '../../../lib/storyforge-mcp/application'
import { ChatExperienceSummary } from './Production'
import { WorldPatchReview } from './World'

export function InteractiveWorkReviewDetails({ approval, zh }: { approval: McpApproval; zh: boolean }) {
  const { lang } = useTranslation()
 const sfDisplayCopy=useSfDisplayCopy()


  return <>
    {approval.chatExperience && <div className="mt-2 max-h-60 space-y-1 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chatExperience.label} · {<SfProjectMessage id="/source_d929451f21796c6e070c05db" />} {approval.chatExperience.releaseVersion}</p>
      <code className="text-xs">{approval.chatExperience.releaseHash}</code>
      <ChatExperienceSummary summary={approval.chatExperience.summary} zh={zh} />
    </div>}
    {approval.chatUpgrade && <div className="mt-2 max-h-60 space-y-1 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.chatUpgrade.title}</p>
      <p>{sfDisplayCopy.text('/source_713ddeb7d89e7137ee349328')} · {approval.chatUpgrade.sourceTitle} · #{approval.chatUpgrade.sourceSequence}</p>
      <p>{sfDisplayCopy.text('/source_a2eab0c468570445bd123d2f')} · {approval.chatUpgrade.targetTitle}</p>
      <code className="text-xs">{approval.chatUpgrade.compatibility.targetReleaseHash}</code>
      {!!approval.chatUpgrade.compatibility.changes.length && <p>{approval.chatUpgrade.compatibility.changes.map(change => ({
        title: sfDisplayCopy.text('/source_991cc0b44fdd3a655d9e2165'), description: sfDisplayCopy.text('/source_001c55e3633c1b37ff68ff03'), pictures: sfDisplayCopy.text('/source_ab6c10d80445aadeda3eef57'),
        'release-metadata': sfDisplayCopy.text('/source_a596c619e4b803472668dcba'),
      })[change]).join(' · ')}</p>}
    </div>}
    {approval.townAuthoring && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.townAuthoring.title}</p>
      <p>{sfDisplayCopy.text('/source_38c87384e1640b5c67ab2707')} {approval.townAuthoring.revision}</p>
      {approval.townAuthoring.note && <p>{approval.townAuthoring.note}</p>}
      {approval.townAuthoring.turnCount != null && <p>{sfDisplayCopy.text('/source_756ef01dc1c29d8127249ba5')} {approval.townAuthoring.turnCount}</p>}
      {approval.townAuthoring.settings && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.townAuthoring.settings, null, 2)}</pre>}
      {approval.townAuthoring.source && <div>
        <p>{approval.townAuthoring.source.label}</p>
        <code className="text-xs">{approval.townAuthoring.source.hash}</code>
        <p>{[approval.townAuthoring.source.authorName, approval.townAuthoring.source.license].filter(Boolean).join(' · ')}</p>
        {approval.townAuthoring.source.attribution && <p>{approval.townAuthoring.source.attribution}</p>}
        {approval.townAuthoring.source.warnings?.map((warning, index) => <p key={index}>{warning}</p>)}
      </div>}
      {approval.townAuthoring.selection && <div>
        <p>{approval.townAuthoring.selection.label}</p>
        <ul>{approval.townAuthoring.selection.selectedLabels.map((label, index) => <li key={index}>{label}</li>)}</ul>
      </div>}
    </div>}
    {approval.townBuild && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.townBuild.title}</p>
      <p>{<SfProjectMessage id="/source_efdb5a3cd4d5216023e8bd86" />} {approval.townBuild.buildNumber}</p>
      <code className="text-xs">{approval.townBuild.previewHash}</code>
      {approval.townBuild.page && <p>{(({
        characters: sfDisplayCopy.text('/source_e9e36c02d707814b2c68a4f0'), schedule: sfDisplayCopy.text('/source_89738aa1775453dcca43a44c'), media: sfDisplayCopy.text("/source_1086271cdb8de7c231330022"), 'media-all': sfDisplayCopy.text("/source_9eedd5faf6ec5ab0a79b6966"),
      })[approval.townBuild.page] ?? approval.townBuild.page)}</p>}
      {approval.townBuild.asset && <p>{approval.townBuild.asset.name} · {approval.townBuild.asset.mimeType} · {approval.townBuild.asset.license}</p>}
      {approval.townBuild.lanes && <p>{approval.townBuild.lanes.join(' · ')}</p>}
      {approval.townBuild.instruction && <p>{approval.townBuild.instruction}</p>}
    </div>}
    {approval.townPlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.townPlayer.title}</p>
      <p>{sfDisplayCopy.text('/source_8b6d3b36503567cb0602ff59', { p0: String(approval.townPlayer.day) })} · {approval.townPlayer.slot} · #{approval.townPlayer.baseSequence}</p>
      <p>{(({ enter: sfDisplayCopy.text("/source_3742e29ca7cea7035b4cb132"), move: sfDisplayCopy.text('/source_345b0e425e25c814512cd176'), act: sfDisplayCopy.text("/source_94b70b7dc118b2482883c8dd"), wait: sfDisplayCopy.text('/source_8f013236fa38b26b89bb8e7b'), event: sfDisplayCopy.text('/source_e497651c8b373169ca863915'),
        offline: sfDisplayCopy.text('/source_09312c71fd0aec4838f37915'), 'major-change': sfDisplayCopy.text('/source_62dd6fcdef223164a3bb2bc3'), history: sfDisplayCopy.text('/source_4b0960db3ca20c2c1e2dcda9'), checkpoint: sfDisplayCopy.text("/source_f045a6471e5971a886eca60d"),
        fork: sfDisplayCopy.text('/source_48cf879a5832fc9ccd37de49'), send: sfDisplayCopy.text('/source_464b1be4f02bd4da3510727d'), integrate: sfDisplayCopy.text('/source_b4623ffe9e931025a15342a9'), 'reply-generate': sfDisplayCopy.text('/source_98feb36ccf56006b3054de0e'),
        'reply-candidate': sfDisplayCopy.text('/source_ace86b47b47e935b424af960'), 'reply-end': sfDisplayCopy.text('/source_fd2a0b4ed8389d673c89b253'), 'director-generate': sfDisplayCopy.text('/source_184540458331e2f65c9fb40c'),
        'director-candidate': sfDisplayCopy.text('/source_9b1184f42ae88fadebb62a25'), 'director-response': sfDisplayCopy.text('/source_53412a1127c58ae19a62712e'), 'director-end': sfDisplayCopy.text('/source_f7d1feb3d60fc39ca702315a'),
        'remove-save': sfDisplayCopy.text("/source_ffc60a648e8901ea21fb2c35"), media: sfDisplayCopy.text('/source_4d474183a2b45623269980e1') } as Record<string, string>)[approval.townPlayer.action]) || approval.townPlayer.action}
        {approval.townPlayer.target && ` · ${approval.townPlayer.target}`}{approval.townPlayer.detail && ` · ${approval.townPlayer.detail}`}</p>
      {approval.townPlayer.days != null && <p>{sfDisplayCopy.text('/source_b15a3c0c6fc1c108568204f0', { p0: String(approval.townPlayer.days) })}</p>}
      {approval.townPlayer.branchCount != null && <p>{sfDisplayCopy.text('/source_5da2f47001de2b206a310659', { p0: String(approval.townPlayer.branchCount) })}</p>}
      {approval.townPlayer.note && <p>{approval.townPlayer.note}</p>}
      {approval.townPlayer.digestCount != null && <p>{sfDisplayCopy.text('/source_414b7960f1f7c8a8c7f63d94', { p0: String(approval.townPlayer.digestCount), p1: String(approval.townPlayer.messageCount) })}</p>}
    </div>}
    {approval.chatPlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.chatPlayer.scene} · #{approval.chatPlayer.baseSequence}</p>
      {approval.chatPlayer.historyEdit && <>
        <p>{(({ retrieval: sfDisplayCopy.text('/source_b2a2512190921119c645b185'), edit: sfDisplayCopy.text('/source_1a856d8761f606d76e640166'), continue: sfDisplayCopy.text('/source_59e4e505398826f3db6ade9c'), option: sfDisplayCopy.text('/source_7eeb3050ca033daa88c84161'), pending: sfDisplayCopy.text('/source_4d192e30db917d66894cbbfc'),
          cancel: sfDisplayCopy.text("/source_215e853d69bb5f2b982b1335"), player: sfDisplayCopy.text('/source_d4c8221b237b2e4fefe8fd7c'), generate: sfDisplayCopy.text('/source_89c182a37aeda8af8df18984'), adopt: sfDisplayCopy.text('/source_7909d4c6293cb156932da5f2'),
          read: sfDisplayCopy.text('/source_72ad4e3ec56f286458e80b17'), 'resume-review': sfDisplayCopy.text('/source_fe5b517166e46f2c840eba9a') })[approval.chatPlayer.historyEdit.kind] ?? approval.chatPlayer.historyEdit.kind)}
          {' · '}{approval.chatPlayer.historyEdit.messageId} {approval.chatPlayer.historyEdit.optionKey}</p>
        {approval.chatPlayer.historyEdit.excluded !== undefined && <p>{approval.chatPlayer.historyEdit.excluded
          ? (sfDisplayCopy.text('/source_e60e43738fda8f441385496d')) : (sfDisplayCopy.text('/source_873246a6b461b8533073718d'))}</p>}
        {approval.chatPlayer.historyEdit.retained && <p>{sfDisplayCopy.text('/source_9033ed728fc317b042d0d352')}
          {' · '}{approval.chatPlayer.historyEdit.retained.join(' / ')}</p>}
        {approval.chatPlayer.historyEdit.removed !== undefined && <p>{sfDisplayCopy.text('/source_97e612cada769242f8838cba')} · {approval.chatPlayer.historyEdit.removed}</p>}
        {approval.chatPlayer.historyEdit.previous && <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.historyEdit.previous}</pre>}
        {approval.chatPlayer.text && <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.text}</pre>}
        {approval.chatPlayer.audience && <p>{sfDisplayCopy.text('/source_46f87c32f7ade2cc628a25ca')} · {approval.chatPlayer.audience.join('、')}</p>}
        {approval.chatPlayer.maxOutputTokens && <p><SfProjectMessage2 id="/source_1b11f72abea5c6580605e189" params={{p0: (sfDisplayCopy.text('/source_6efd3507332e6b9c6a1530e3')), p1: (approval.chatPlayer.maxOutputTokens)}} /></p>}
        {approval.chatPlayer.narrativeReviewer && <p><SfProjectMessage2 id="/source_81e504031fd19cabd03beea5" params={{p0: (sfDisplayCopy.text('/source_f268c4210a335d968e7b792d')), p1: (approval.chatPlayer.narrativeReviewer.model), p2: (' · '), p3: (approval.chatPlayer.narrativeReviewer.destination), p4: (approval.chatPlayer.narrativeReviewer.maxOutputTokens)}} /></p>}
      </>}
      {approval.chatPlayer.action === 'history' && <p>{sfDisplayCopy.text('/source_4ef571ef26a4a1b67c357c5d')} · {approval.chatPlayer.messageCount}</p>}
      {approval.chatPlayer.action === 'checkpoint' && <p>{sfDisplayCopy.text('/source_a9ba27e74ab5a0b7374806b4')} · {approval.chatPlayer.saveName}</p>}
      {approval.chatPlayer.action === 'fork' && <p>{sfDisplayCopy.text('/source_f08bae0792997561a5d6a5ee')} · {approval.chatPlayer.saveName}</p>}
      {approval.chatPlayer.action === 'remove-save' && <p>{approval.chatPlayer.saveName} · {sfDisplayCopy.text('/source_50510f5b94b6c414dc4ca163', { p0: String(approval.chatPlayer.branchCount ?? 0) })}</p>}
      {approval.chatPlayer.sceneChange && <>
        <p>{({
        start: sfDisplayCopy.text('/source_e131e08f4358baf0dba359c2'),
        end: sfDisplayCopy.text('/source_d6880fc5751fe0c171749f0b'),
        presence: (approval.chatPlayer.sceneChange.present ? sfDisplayCopy.text('/source_d844b8205d451b83bae4003b') : sfDisplayCopy.text('/source_49a26302780f2cd5fe505500')),
        choice: sfDisplayCopy.text('/source_bead9c7878b99ea481f5b471'),
        fixed: sfDisplayCopy.text('/source_48af7b7550c59d4fd6bfecd7'),
      })[approval.chatPlayer.sceneChange.kind]}
          {' · '}{approval.chatPlayer.sceneChange.label}</p>
        {approval.chatPlayer.text && <p>{approval.chatPlayer.text}</p>}
      </>}
      {approval.chatPlayer.media && <>
        <p><SfProjectMessage2 id="/source_a0aea72dea58763e64783002" params={{p0: (approval.chatPlayer.media.name), p1: (approval.chatPlayer.media.mimeType), p2: (approval.chatPlayer.media.byteSize)}} /></p>
        <p>{approval.chatPlayer.media.assetHash}</p>
      </>}
      {approval.chatPlayer.visuals?.slots && <>
        <p>{sfDisplayCopy.text('/source_474cf3573b51e2218bceb159', { p0: String(approval.chatPlayer.visuals.slots.length) })}</p>
        {approval.chatPlayer.visuals.slots.map((slot, index) => <p key={`${slot.kind}-${index}`}>{(({ background: sfDisplayCopy.text('/source_86e680b4050db8a4c104b5cd'), cg: sfDisplayCopy.text('/source_38ba5f554576cdfcf41a3bc9'), 'character-expression': sfDisplayCopy.text("/source_82d38587d720c0a1bb0e8823") })[slot.kind] ?? slot.kind)} · {slot.label}</p>)}
        {approval.chatPlayer.visuals.retryFailed && <p>{sfDisplayCopy.text('/source_879157a48b9793932f4d7a3e')}</p>}
        {!!approval.chatPlayer.visuals.recoverable && <p>{sfDisplayCopy.text('/source_5439aed2e3cea4466fa2dc87', { p0: String(approval.chatPlayer.visuals.recoverable) })}</p>}
      </>}
      {approval.chatPlayer.visuals?.paused !== undefined && <p>{approval.chatPlayer.visuals.paused ? (sfDisplayCopy.text('/source_573327bbfe4e06b4bfcbb8e8')) :
        (sfDisplayCopy.text('/source_51995b85651355a9bb99cbac'))}</p>}
      {approval.chatPlayer.voice && <p>{approval.chatPlayer.voice.kind === 'volume'
        ? (sfDisplayCopy.text('/source_27f1bf6b03f37a7c88143113'))
        : (sfDisplayCopy.text('/source_db3b43595f7b90701cb86873', { p0: String(approval.chatPlayer.voice.role) }))} · {approval.chatPlayer.voice.label || (sfDisplayCopy.text('/source_a270cc1e7c17356afb7e0738'))}
        {approval.chatPlayer.voice.local === false && ` · ${sfDisplayCopy.text('/source_7bea126f11b5917f0ac59a78')}`}</p>}
      {approval.chatPlayer.action === 'generate-reply' && <>
        <p>{sfDisplayCopy.text('/source_5bc816f25c4bc0b547cefe53')} · {approval.chatPlayer.audience?.join('、')}</p>
        <p><SfProjectMessage2 id="/source_1b11f72abea5c6580605e189" params={{p0: (sfDisplayCopy.text('/source_3d18b3d2836ea726b68a8dd8')), p1: (approval.chatPlayer.maxOutputTokens)}} /></p>
        <p>{approval.chatPlayer.text}</p>
      </>}
      {approval.chatPlayer.action === 'review-reply' && <>
        <p>{approval.chatPlayer.decision === 'adopt' ? (sfDisplayCopy.text('/source_bd1763b97a17de55bff67685'))
          : approval.chatPlayer.decision === 'discard' ? (sfDisplayCopy.text('/source_c50b174d244ab280663368e4'))
            : (sfDisplayCopy.text('/source_2015226b57826aa9af0c8a76'))} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{approval.chatPlayer.text}</p>
      </>}
      {approval.chatPlayer.action === 'narrative-compare' && <>
        <p>{sfDisplayCopy.text('/source_f5241d45d36716bc6d9d97d9')} · {approval.chatPlayer.narrativeActor}</p>
        {approval.chatPlayer.narrativeSource && <p>{(({ 'scene-start': sfDisplayCopy.text('/source_fd0d4b7258c28a997a702878'), 'player-response': sfDisplayCopy.text('/source_5ddd436460dd6aca32253985'), continue: sfDisplayCopy.text('/source_61d5b7f025793b281a747d74'),
          return: sfDisplayCopy.text('/source_ab8e5f3cf7934c5ae02296d2'), resume: sfDisplayCopy.text('/source_e2b7d6516e0baea7d9ba4c6c') })[approval.chatPlayer.narrativeSource] ?? approval.chatPlayer.narrativeSource)}</p>}
        <p>{sfDisplayCopy.text('/source_8d2b0aa43465cd316ecbefab')} · {approval.chatPlayer.audience?.join('、')}</p>
        {approval.chatPlayer.text && <p>{approval.chatPlayer.text}</p>}
        <p><SfProjectMessage2 id="/source_1b11f72abea5c6580605e189" params={{p0: (sfDisplayCopy.text('/source_6efd3507332e6b9c6a1530e3')), p1: (approval.chatPlayer.maxOutputTokens)}} /></p>
        {approval.chatPlayer.narrativeReviewer && <p><SfProjectMessage2 id="/source_d9670870800ab2bfdb55c08b" params={{p0: (sfDisplayCopy.text('/source_f268c4210a335d968e7b792d')), p1: (approval.chatPlayer.narrativeReviewer.model), p2: (approval.chatPlayer.narrativeReviewer.provider), p3: (' · '), p4: (approval.chatPlayer.narrativeReviewer.destination), p5: (approval.chatPlayer.narrativeReviewer.maxOutputTokens)}} /></p>}
      </>}
      {approval.chatPlayer.narrativeActor && approval.chatPlayer.narrativeOptions && <p>{approval.chatPlayer.narrativeActor}</p>}
      {approval.chatPlayer.narrativeOptions?.map(option => <p key={option.key}>{option.key} · {option.text}</p>)}
      {approval.chatPlayer.context && <>
        <p><SfProjectMessage2 id="/source_794443a0e1c88747d33c067b" params={{p0: (approval.chatPlayer.narrativeActor), p1: (approval.chatPlayer.context.inputTokens), p2: (approval.chatPlayer.context.hash)}} /></p>
        <details><summary>{sfDisplayCopy.text('/source_f8839560a059cd917707e9a7')}</summary>
          <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.context.preview}</pre>
        </details>
      </>}
      {approval.chatPlayer.narrativeRunId !== undefined && <p>{sfDisplayCopy.text('/source_20fde2df5948d74842ae239a')} #{approval.chatPlayer.narrativeRunId}</p>}
      {approval.chatPlayer.memoryRunId !== undefined && <p>{sfDisplayCopy.text('/source_20fde2df5948d74842ae239a')} #{approval.chatPlayer.memoryRunId}</p>}
      {approval.chatPlayer.action === 'memory-generate' && <>
        <p>{sfDisplayCopy.text('/source_e6fbe7d6cf659a0e2e32f38f')} · {approval.chatPlayer.audience?.join('、')}</p>
        <p><SfProjectMessage2 id="/source_1b11f72abea5c6580605e189" params={{p0: (sfDisplayCopy.text('/source_6efd3507332e6b9c6a1530e3')), p1: (approval.chatPlayer.maxOutputTokens)}} /></p>
        {approval.chatPlayer.narrativeReviewer && <p><SfProjectMessage2 id="/source_d9670870800ab2bfdb55c08b" params={{p0: (sfDisplayCopy.text('/source_f268c4210a335d968e7b792d')), p1: (approval.chatPlayer.narrativeReviewer.model), p2: (approval.chatPlayer.narrativeReviewer.provider), p3: (' · '), p4: (approval.chatPlayer.narrativeReviewer.destination), p5: (approval.chatPlayer.narrativeReviewer.maxOutputTokens)}} /></p>}
      </>}
      {(approval.chatPlayer.action === 'narrative-resume-review' || approval.chatPlayer.action === 'memory-resume-review') && <p>{approval.chatPlayer.maxOutputTokens
        ? `${sfDisplayCopy.text('/source_09ba81b87c48488c2faa195c')} · ${approval.chatPlayer.maxOutputTokens} tokens`
        : sfDisplayCopy.text('/source_fc88d7e985ec22d671376cdd')}</p>}
      {approval.chatPlayer.record && <>
        <p>{(({ memory: sfDisplayCopy.text("/source_6eb2ec895fcee2a02c45206a"), relationship: sfDisplayCopy.text('/source_e8cc6eb3765cc76f01d35eb9'), commitment: sfDisplayCopy.text('/source_3c853073ee0976a89261cda6') })[approval.chatPlayer.record.kind] ?? approval.chatPlayer.record.kind)}
          {' · '}{approval.chatPlayer.record.label}{approval.chatPlayer.record.participant && ` · ${approval.chatPlayer.record.participant}`}
          {approval.chatPlayer.record.count !== undefined && ` · ${approval.chatPlayer.record.count}`}</p>
        <p>{approval.chatPlayer.record.identity}</p>
        {approval.chatPlayer.record.change && <p>{(({ accept: sfDisplayCopy.text("/source_6f6004072ae719c784673f59"), reject: sfDisplayCopy.text('/source_94019b7718aff05139b06dcb'), disable: sfDisplayCopy.text("/source_4e6fd0e28c55860b8905d8ed"), enable: sfDisplayCopy.text("/source_03544575037057b0f94150ca"), revoke: sfDisplayCopy.text('/source_c2665fe045e83bc23f5e11a4'),
          pin: sfDisplayCopy.text('/source_0c8c856ba45ac1ebcf55861a'), unpin: sfDisplayCopy.text("/source_20590a6a7b9a6ab98794d0a3"), correct: sfDisplayCopy.text('/source_31f12bdbd2e8f6d22c612332') })[approval.chatPlayer.record.change] ?? approval.chatPlayer.record.change)}</p>}
        {approval.chatPlayer.record.text && <p>{approval.chatPlayer.record.text}</p>}
        {approval.chatPlayer.record.evidence && <p>{sfDisplayCopy.text('/source_a8852ade218d8940071d00f8')} · {approval.chatPlayer.record.evidence}</p>}
        {approval.chatPlayer.record.reason && <p>{sfDisplayCopy.text('/source_2d7ddcf8d90eec83105323fa')} · {approval.chatPlayer.record.reason}</p>}
        {approval.chatPlayer.record.sources?.map(source => <blockquote key={source.messageId}>{source.speaker} · {source.text}</blockquote>)}
      </>}
      {approval.chatPlayer.draftRevision !== undefined && <p>{sfDisplayCopy.text('/source_b5ad012d7893dd8b7f37e293')} #{approval.chatPlayer.draftRevision}</p>}
      {(approval.chatPlayer.action === 'send' || approval.chatPlayer.draftRevision !== undefined) && <>
        <p>{approval.chatPlayer.privateConversation ? (sfDisplayCopy.text('/source_f1358c818b55eba95288a516'))
          : (sfDisplayCopy.text('/source_9f1b210fba9fb9d7af0a8773'))} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{approval.chatPlayer.text}</p>
      </>}
    </div>}
    {approval.ttrpgCampaignProposal && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgCampaignProposal.title} · {sfDisplayCopy.text('/source_38c87384e1640b5c67ab2707')} #{approval.ttrpgCampaignProposal.revision}</p>
      <p>{({ generate: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8b8c9a567d9b894a56537a03'),
        brief: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d525c41a902a01bcb46e8c5c'), candidate: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_3196e2d28c5d44345ea481bc'),
        original: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_873f6fa2df09f6f0370952da'), stage: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_35837c14aa765bf295ad5024'),
        base: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_bc91366cc45904c9a2419980'), section: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f12bd1baa66336871bd8eb42'),
        lock: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_cfd5522e23692fcc6061d037'), notes: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_806e13b66bedf9aed88b7a95'),
        confirm: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_27b7a461a81f48beb1c5c17e') })[approval.ttrpgCampaignProposal.action](lang)}</p>
      {approval.ttrpgCampaignProposal.text && <p className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.ttrpgCampaignProposal.text}</p>}
      <p className="break-all font-mono text-xs">{approval.ttrpgCampaignProposal.hash}</p>
    </div>}
    {approval.ttrpgScripted && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgScripted.title} · #{approval.ttrpgScripted.sequence}</p>
      <p>{({ owner: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ad92aa394268ff94c3629fa1'), host: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1a9aa5e46809d290cf494a3f'),
        player: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_bb106cfee15b590b93a17696'), spectator: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5b7df5fd6982f617bcba9149') })[approval.ttrpgScripted.role](lang)}
        {approval.ttrpgScripted.name && ` · ${approval.ttrpgScripted.name}`}</p>
      <p>{({ read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_9bb8165ceec0315375c5b8d0'), 'configure-seat': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f947cc7867197ee1ad27d7c7'),
        'session-zero': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a1ba3887ba8bc3d8b091ddcc'), 'scene-open': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_578768cdccdd50c6ec8bba81'),
        'character-options': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_771be7fcaf9bee132843dbc5'),
        'character-build': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_aaafcdd4386b9faa6d336424'),
        'character-grow': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f7f02f4521d0a91142395b87'),
        'media-list': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_714b5aedb8c2118a23900562'),
        'media-read': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_35fe9074f11b698e4c0c07ff'),
        'media-generate': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_83c45fd721242e412cfd28fb'),
        'media-resume': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_3f966c4dbe03ca4be3c60a5a'),
        'media-retry': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_31e20861f7da59c28a8d6004'),
        'media-cancel': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6bca973a4575fd42efc1c629'),
        action: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2c286cc6993d4234dd4f498b'), respond: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_c755706e6744961433d91681'),
        'intent-disposition': ({ cancelled: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_12669eb28a1179495b7bc487'),
          'queued/deferred': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ad0e64fa06784554852d8481'), interrupted: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a43557bee1c83d4814e9a5fb') })[approval.ttrpgScripted.disposition ?? 'cancelled'],
        'choose-consequence': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_64b9096e23697a3cc0d73b1f'),
        'gm-effect-apply': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d33c4f4f575371ad0ec73718'),
        'gm-effect-propose': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_9e456c736c6905cf8d3e8b55'),
        'gm-narration': approval.ttrpgScripted.narrationSource === 'human' ? (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_0004d0e17713538f97d51e1f') : (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1b4eff1b04e2186d12017861'),
        'gm-clue': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_e59c0557344dd4e569bf6c2e'),
        'gm-rest': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5e76e51ecdf1157d8081057d'),
        'gm-campaign-start': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f6862a3dff03480f2dfad20f'),
        'gm-campaign-complete': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_fe5ec981a5173ab83756f800'),
        'gm-campaign-roster': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_0348f583210e83175af23243'),
        'gm-campaign-supplement': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_7ec125624cd2959d7ea97339'),
        'gm-campaign-world-candidate': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_3ed7ec88fe5508944a85a14b'),
        'gm-campaign-world-decision': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_10f0bcd5bfc3fa32e3e57e1f'),
        'gm-campaign-version-plan': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8484818b21b41779cc946878'),
        inventory: approval.ttrpgScripted.inventoryAction ? ({ grant: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8ba9fc74de21c26ad87340db'), transfer: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_9c8cfed848f74670be36bb20'),
          use: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_af91f2aab828826e41aaa72f'), equip: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_734d4c167eea4c730677653d'), unequip: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_869c7a02bb8b86e1dd129582'),
          attune: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_871246ba8cba25e979daaf2b'), repair: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_feb3be8a56efdb951a2a0d71'),
          damage: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d799eef35137228a043f1010'), remove: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5d70eb0a344b9a35011c1d7e') })[approval.ttrpgScripted.inventoryAction]
          : (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_326b0606f3284c6c9c967c11'),
        tabletop: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_446b2ec381a738701b39ac0e'),
        safety: approval.ttrpgScripted.detail === 'paused' ? (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6d53e8d37f03705a98ecf856') : (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_3f8c223ba3944e58891a18af'),
        ending: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_7bc25926eb33fbbb9b645aac'),
        'kp-generate': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f2d0c45b0604c8916a97119c'),
        'kp-candidate': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_12382470a7a9ef9f29ccbd13'),
        'kp-original': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6fe377a2924570c851a4092b'),
        'kp-adopt': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_e6c851850b607ca94598d454'),
        'kp-reject': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_beb345bc3658332542d0e2ec'),
        'decision-generate': ({ director: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_36d54543fb4af1874755f7b8'),
          'private-guidance': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5292eb0b85817c68804435d8'),
          'npc-action': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ce36586a78f2af5673f41b96'),
          'companion-action': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f04c6f15dc6f2637861bb8bd') })[approval.ttrpgScripted.decisionKind ?? 'director'],
        'decision-candidate': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ea15099a9c0cd71c76150f55'),
        'decision-original': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_bd371d45ed5c46837ec872c3'),
        'decision-adopt': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_e03dbf964a32c9919c312529'),
        'decision-reject': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6c4b38417b025ed2ee10b554'),
        'continuation-preview': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1f6178ea5ad9d31c80abe7ee'),
        'continuation-create': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_e49188e40bd73ec57f1135a5') })[approval.ttrpgScripted.action](lang)}</p>
      {approval.ttrpgScripted.action !== 'safety' && approval.ttrpgScripted.detail && <p>{approval.ttrpgScripted.detail}</p>}
      {approval.ttrpgScripted.tabletopOperation && <p>{(() => {
        const operation = approval.ttrpgScripted.tabletopOperation
        switch (operation.kind) {
          case 'move-token': return sfDisplayCopy.text('/source_8b04e1bf212ade5c9d1ab861', { p0: String(operation.x), p1: String(operation.y) })
          case 'set-token-hidden': return operation.hidden ? (sfDisplayCopy.text('/source_8c85690e6457274b84cdb083')) : (sfDisplayCopy.text('/source_e387e3e8a9cedbc96ef72e65'))
          case 'set-fog': return operation.revealed ? (sfDisplayCopy.text('/source_4455c75a2363b240a460a184')) : (sfDisplayCopy.text('/source_c2a3c0dba288519eec4738c4'))
          case 'set-layer': return operation.visible ? (sfDisplayCopy.text('/source_2f01aa1ddbaf3a879dcdccd7')) : (sfDisplayCopy.text('/source_ab57d66a1b98327ec6983b51'))
        }
      })()}</p>}
      {approval.ttrpgScripted.action === 'gm-campaign-start' && <p>{approval.ttrpgScripted.characters?.join('、')}</p>}
      {approval.ttrpgScripted.audience && <p>{({ 'gm-only': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6e72874ed5212c4d580716dc'),
        'clue-recipient': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f60a8f3b5590b89c39032f5f'),
        party: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_0c539ece727d83e48a215776') })[approval.ttrpgScripted.audience](lang)}</p>}
      {approval.ttrpgScripted.agreement && <div className="max-h-48 space-y-1 overflow-auto rounded bg-bg-base p-2">
        <p>{approval.ttrpgScripted.agreement.premise}</p>
        <p>{approval.ttrpgScripted.characters?.join('、')}</p>
        <ul className="list-disc pl-4">{approval.ttrpgScripted.agreement.consentChecklist.map(item => <li key={item}>{item}</li>)}</ul>
        <p>{sfDisplayCopy.text('/source_4cbc749c1520a784297847c7')} · {approval.ttrpgScripted.agreement.pauseSignal}</p>
        {approval.ttrpgScripted.agreement.lines.length > 0 && <p>{sfDisplayCopy.text('/source_802884350ff5ed2c8f4db9c5')} · {approval.ttrpgScripted.agreement.lines.join('、')}</p>}
        {approval.ttrpgScripted.agreement.veils.length > 0 && <p>{sfDisplayCopy.text('/source_0dade1ce5fe2857673a52ce4')} · {approval.ttrpgScripted.agreement.veils.join('、')}</p>}
        <p>{sfDisplayCopy.text('/source_8d4a713d585865026ee22281')} · {approval.ttrpgScripted.agreement.openDoor
          ? (sfDisplayCopy.text('/source_83063f6f9e718f4ecfdfd459')) : (sfDisplayCopy.text('/source_bc372933ea39aaf793859dd6'))}</p>
      </div>}
      {approval.ttrpgScripted.text && <p className="max-h-40 overflow-auto whitespace-pre-wrap">{approval.ttrpgScripted.text}</p>}
      {approval.ttrpgScripted.campaignMemory && <div className="max-h-40 overflow-auto rounded bg-bg-base p-2">
        <p>{({ actor: sfDisplayCopy.text('/source_eef0e86fde4414fb761ca0ee', { p0: String(approval.ttrpgScripted.campaignMemory.name) }),
          'gm-only': sfDisplayCopy.text('/source_0e3796e6ba2a106603e3c851'), party: sfDisplayCopy.text('/source_db7524a6b74cb60b042354e8') })[approval.ttrpgScripted.campaignMemory.audience]}</p>
        <p className="whitespace-pre-wrap">{approval.ttrpgScripted.campaignMemory.summary}</p>
      </div>}
    </div>}
    {approval.ttrpgOpen && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgOpen.title} · #{approval.ttrpgOpen.baseSequence}</p>
      <p>{approval.ttrpgOpen.role === 'host' ? (sfDisplayCopy.text('/source_1a9aa5e46809d290cf494a3f'))
        : (sfDisplayCopy.text('/source_bb106cfee15b590b93a17696'))} · {approval.ttrpgOpen.name}</p>
      <p>{approval.ttrpgOpen.part === 'discussion' ? (sfDisplayCopy.text('/source_e053328a8b66728e33a52343'))
        : approval.ttrpgOpen.part === 'table' ? (sfDisplayCopy.text('/source_aa2ffdd6f7d5cc5bcaafa4bf'))
          : approval.ttrpgOpen.part === 'claim-seat' ? (sfDisplayCopy.text('/source_bbebf149d7c98f8e46251244'))
            : approval.ttrpgOpen.part === 'start' ? (approval.ttrpgOpen.openingResume
              ? (sfDisplayCopy.text('/source_5282112023199730c0b6fc41'))
              : (sfDisplayCopy.text('/source_232511145b8345eda67c7092')))
          : approval.ttrpgOpen.part === 'host-narration' ? (sfDisplayCopy.text('/source_0cacf9c19a777fe7c8bfb6ff'))
          : approval.ttrpgOpen.part === 'kp-generate' ? (sfDisplayCopy.text('/source_1d5b7ecb4e07e973c453937c'))
          : approval.ttrpgOpen.part === 'kp-adopt' ? (sfDisplayCopy.text('/source_4fa022f25f6b1f06b406a72b'))
          : approval.ttrpgOpen.part === 'kp-response' ? (sfDisplayCopy.text('/source_5dc3f18aec3bf97596634a3f'))
          : approval.ttrpgOpen.part === 'continuation-options' ? (sfDisplayCopy.text('/source_dc19091d4fdc586b514268d1'))
          : approval.ttrpgOpen.part === 'continuation-start' ? (sfDisplayCopy.text('/source_df243bf594329cb6f49347e5'))
          : approval.ttrpgOpen.part === 'stage-options' ? (sfDisplayCopy.text('/source_af3a9b12e6f468a6f2c83c14'))
          : approval.ttrpgOpen.part === 'stage-change' ? (approval.ttrpgOpen.stage?.kind === 'open'
            ? (sfDisplayCopy.text('/source_a5c7478f00ec1d878f2b26b1'))
            : (sfDisplayCopy.text('/source_f5ede55bd87eadc7e737c285')))
          : approval.ttrpgOpen.part === 'hosting' ? (sfDisplayCopy.text('/source_16d425257834daafca8bd33c'))
            : approval.ttrpgOpen.part === 'finish-turn' ? (sfDisplayCopy.text('/source_0e1058ef4b44cb68d1dff0bc'))
              : approval.ttrpgOpen.part === 'safety' ? (approval.ttrpgOpen.safetyStatus === 'paused'
                ? (sfDisplayCopy.text('/source_922c64033ae54b789ec30898')) : (sfDisplayCopy.text('/source_f3f22642098838161f38a077')))
            : approval.ttrpgOpen.part === 'settle' ? (sfDisplayCopy.text('/source_90624b9b497225978edf2a01'))
            : approval.ttrpgOpen.part === 'risk-decision' ? (sfDisplayCopy.text('/source_156e14ee72e810d8683f6abf'))
            : approval.ttrpgOpen.part === 'private-choice-preview' ? (sfDisplayCopy.text('/source_310ddbc740ba831c5cf70a30'))
            : approval.ttrpgOpen.part === 'private-choice-disclose' ? (sfDisplayCopy.text('/source_47756375ebbfacca0f9b6e98'))
            : approval.ttrpgOpen.part === 'consequence-choose' ? (sfDisplayCopy.text('/source_92331125eeb5671480776d17'))
            : approval.ttrpgOpen.part === 'effect-review' ? (sfDisplayCopy.text('/source_38d9e55e3513bb9efb61f5cc'))
            : approval.ttrpgOpen.part === 'effect-propose' ? (sfDisplayCopy.text('/source_998d242863c4592347411dcd'))
            : approval.ttrpgOpen.part === 'effect-decide' ? (sfDisplayCopy.text('/source_a9a786fc249faca807b96a1a'))
            : approval.ttrpgOpen.part === 'manual-catalog' ? (sfDisplayCopy.text('/source_b2d5266ca4b1bded085916e2'))
            : approval.ttrpgOpen.part === 'manual-propose' ? (sfDisplayCopy.text('/source_e4ed134c344116c07fb1fdf2'))
            : approval.ttrpgOpen.part === 'manual-resume' ? (sfDisplayCopy.text('/source_5f8f7f31007d1ef4158322d8'))
            : approval.ttrpgOpen.part === 'intent-generate' ? (sfDisplayCopy.text('/source_978394f55e34fb989e243563'))
            : approval.ttrpgOpen.part === 'intent-review' ? (sfDisplayCopy.text('/source_f5288a9ddefcc718ea2a2e49'))
            : approval.ttrpgOpen.part === 'intent-clarify' ? (sfDisplayCopy.text('/source_4c47df2dbc8bdd89ff587f71'))
            : approval.ttrpgOpen.part === 'intent-adopt' ? (sfDisplayCopy.text('/source_65be9196d2665a60dc19f87e'))
            : approval.ttrpgOpen.part === 'intent-reject' ? (sfDisplayCopy.text('/source_201ff399f104e4f994fb9461'))
            : approval.ttrpgOpen.part === 'intent-reject-receipt' ? (sfDisplayCopy.text('/source_459a6793ef30518740536573'))
            : approval.ttrpgOpen.part === 'model-cancel' ? (approval.ttrpgOpen.modelCancellation?.receipt
              ? (sfDisplayCopy.text('/source_317c6e24647814595e3a669a'))
              : (sfDisplayCopy.text('/source_5699a44976a52c754dd4cf11')))
          : approval.ttrpgOpen.audience === 'host-private' ? (sfDisplayCopy.text('/source_cd44b19201bf3a37ef83a591'))
            : (sfDisplayCopy.text('/source_147bfe96fbe9db5c87d38013'))}
        {approval.ttrpgOpen.count !== undefined && ' · ' + approval.ttrpgOpen.count}</p>
      {approval.ttrpgOpen.question && <blockquote className="whitespace-pre-wrap">{approval.ttrpgOpen.question}</blockquote>}
      {approval.ttrpgOpen.worldPatch && <WorldPatchReview selection={approval.ttrpgOpen.worldPatch} zh={zh} />}
      {approval.ttrpgOpen.text && <p className="whitespace-pre-wrap">{approval.ttrpgOpen.text}</p>}
      {approval.ttrpgOpen.continuationOptions && <div className="max-h-48 space-y-1 overflow-auto">
        {approval.ttrpgOpen.continuationOptions.releases.map(release => <p key={release.id}>
          {release.label} · {<SfProjectMessage id="/source_d929451f21796c6e070c05db" />} {release.version}
        </p>)}
        {approval.ttrpgOpen.continuationOptions.choices?.pitch && <p>{approval.ttrpgOpen.continuationOptions.choices.pitch}</p>}
        {approval.ttrpgOpen.continuationOptions.choices?.choices.map(choice => <p key={choice.templateKey}>
          {choice.title} · <code>{choice.templateKey}</code>
        </p>)}
      </div>}
      {approval.ttrpgOpen.continuation && <div className="space-y-1">
        <p>{approval.ttrpgOpen.continuation.release.label} · {<SfProjectMessage id="/source_d929451f21796c6e070c05db" />} {approval.ttrpgOpen.continuation.release.version}</p>
        <p>{sfDisplayCopy.text('/source_cb2b5363775fc373a0706551')} · {approval.ttrpgOpen.continuation.openings.map(choice => choice.title).join('、')}</p>
        <p>{sfDisplayCopy.text('/source_8dcc2ece9bedc9d1fb70f60f')} · {approval.ttrpgOpen.continuation.worldTurn}</p>
        <p>{sfDisplayCopy.text('/source_32188c4b606508e6fef380bd')} · {approval.ttrpgOpen.continuation.interruptedCount} · {sfDisplayCopy.text('/source_4d71f3bc392159c4f79efed7')} · {approval.ttrpgOpen.continuation.unknownCallCount}</p>
        <p>{sfDisplayCopy.text('/source_d5f8b4609920729772a0244b')}</p>
        <code className="text-xs">{approval.ttrpgOpen.continuation.planHash}</code>
      </div>}
      {approval.ttrpgOpen.stage?.kind === 'open' && <div className="max-h-48 space-y-1 overflow-auto">
        <p>{sfDisplayCopy.text('/source_10dbdb6b5a73bd9fe5a48e3b')} · {approval.ttrpgOpen.stage.worldTurn} / {approval.ttrpgOpen.stage.maximumWorldTurns}</p>
        {approval.ttrpgOpen.stage.choices.map(choice => <p key={choice.templateKey}>{choice.title} · <code>{choice.templateKey}</code></p>)}
        {approval.ttrpgOpen.stage.checkedHumans !== undefined && <p>
          {sfDisplayCopy.text('/source_a9838924cb354817cc9e2329')} · {approval.ttrpgOpen.stage.checkedHumans}
        </p>}
        {approval.ttrpgOpen.stage.planHash && <code className="text-xs">{approval.ttrpgOpen.stage.planHash}</code>}
      </div>}
      {approval.ttrpgOpen.stage?.kind === 'close' && <div className="space-y-1">
        <p>{sfDisplayCopy.text('/source_97b036c176c9bb5bc27b2840')} · <code>{approval.ttrpgOpen.stage.operationKey}</code></p>
        {approval.ttrpgOpen.stage.prompt && <p>{approval.ttrpgOpen.stage.prompt}</p>}
        {approval.ttrpgOpen.stage.maximumReached && <p>{sfDisplayCopy.text('/source_b0f6b75be189cf886d80c5dc')}</p>}
      </div>}
      {approval.ttrpgOpen.intent && <div className="space-y-1">
        {approval.ttrpgOpen.intent.maximumCostUsd !== undefined && <p>
          {sfDisplayCopy.text('/source_69aae8dbefd9218133ea7e1b')} · USD {approval.ttrpgOpen.intent.maximumCostUsd}
        </p>}
        {approval.ttrpgOpen.intent.candidateHash && <code className="text-xs">{approval.ttrpgOpen.intent.candidateHash}</code>}
        {approval.ttrpgOpen.intent.rawResponseHash && <p className="break-all">
          {sfDisplayCopy.text('/source_f4d6b5ac0b93c721bf38f1e6')} · <code>{approval.ttrpgOpen.intent.rawResponseHash}</code></p>}
        {approval.ttrpgOpen.intent.rejectionSequence != null && <p>
          {sfDisplayCopy.text('/source_0b388a422744c0a9178683fa')} · #{approval.ttrpgOpen.intent.rejectionSequence}</p>}
        {approval.ttrpgOpen.intent.method && <p>{sfDisplayCopy.text('/source_f2c5644f6ad84983237614c6')} · {approval.ttrpgOpen.intent.method}</p>}
        {!!approval.ttrpgOpen.intent.targets?.length && <p>{sfDisplayCopy.text('/source_1b2c71b26e67049f8b7e27ca')} · {approval.ttrpgOpen.intent.targets.join('、')}</p>}
        {approval.ttrpgOpen.intent.attempt !== undefined && <p>{sfDisplayCopy.text('/source_c8744fd0b5b243bfeffe26f8')} · {approval.ttrpgOpen.intent.attempt} / 3</p>}
        {approval.ttrpgOpen.intent.requestedOutcome && <p>{sfDisplayCopy.text('/source_834bf2ae9b7b04e1cd1557a0')} · {approval.ttrpgOpen.intent.requestedOutcome}</p>}
        {approval.ttrpgOpen.intent.clarificationHash && <p>{sfDisplayCopy.text('/source_e309f6f56937b5ecd92e72fe')} · <code className="text-xs">{approval.ttrpgOpen.intent.clarificationHash}</code></p>}
      </div>}
      {approval.ttrpgOpen.kp && <div>
        <p>{sfDisplayCopy.text('/source_253fb75906c692ba3b0a4ab7')} · <code>{approval.ttrpgOpen.kp.operationKey}</code></p>
        {approval.ttrpgOpen.kp.maximumCostUsd !== undefined && <p>{sfDisplayCopy.text('/source_69aae8dbefd9218133ea7e1b')} · USD {approval.ttrpgOpen.kp.maximumCostUsd}</p>}
        {approval.ttrpgOpen.kp.candidateHash && <code className="text-xs">{approval.ttrpgOpen.kp.candidateHash}</code>}
        {approval.ttrpgOpen.kp.rawResponseHash && <code className="text-xs">{approval.ttrpgOpen.kp.rawResponseHash}</code>}
      </div>}
      {approval.ttrpgOpen.hosting && <div>
        <p>{approval.ttrpgOpen.hosting.kind === 'delegate' ? (sfDisplayCopy.text('/source_630a12b46c44b4bf05348778'))
          : approval.ttrpgOpen.hosting.kind === 'resume' ? (sfDisplayCopy.text('/source_38bb822921f0d8eb65a68574'))
            : (sfDisplayCopy.text('/source_3948c34b530b32a8238d6b91'))} · <code>{approval.ttrpgOpen.hosting.epochKey}</code></p>
        <p>{sfDisplayCopy.text('/source_efaa204b3260edb9bc8b6496')} · {approval.ttrpgOpen.hosting.remainingCalls} ·
          {' '}{sfDisplayCopy.text('/source_bd827aba116ac57c05ab416e')} USD {approval.ttrpgOpen.hosting.maximumCostUsdPerCall} ·
          {' '}{sfDisplayCopy.text('/source_8ccb7538664dc364404fcf81')} USD {approval.ttrpgOpen.hosting.maximumCostUsd}</p>
        {approval.ttrpgOpen.hosting.models?.map(model => <p key={model.category}>
          {model.category.endsWith('.kp') ? (sfDisplayCopy.text('/source_a6e99fd7ecf02110648c2ba6')) : (sfDisplayCopy.text('/source_0a1a3c488612e417b09e2d2b'))}
          {' · '}{model.model} · {model.destination}
        </p>)}
      </div>}
      {approval.ttrpgOpen.agreement && <div className="max-h-60 space-y-1 overflow-auto">
        <p>{approval.ttrpgOpen.agreement.premise}</p>
        <ul className="list-disc pl-5">{approval.ttrpgOpen.agreement.consentChecklist.map((item, index) => <li key={index}>{item}</li>)}</ul>
        {!!approval.ttrpgOpen.agreement.lines.length && <p>{sfDisplayCopy.text('/source_ee8b8161b7d38e7d5b00349b')} · {approval.ttrpgOpen.agreement.lines.join('、')}</p>}
        {!!approval.ttrpgOpen.agreement.veils.length && <p>{sfDisplayCopy.text('/source_99f766cde5d9c3462d3c8b34')} · {approval.ttrpgOpen.agreement.veils.join('、')}</p>}
        <p>{sfDisplayCopy.text('/source_4cbc749c1520a784297847c7')} · {approval.ttrpgOpen.agreement.pauseSignal}</p>
        {approval.ttrpgOpen.part === 'claim-seat' && approval.ttrpgOpen.role === 'player' && <p>{approval.ttrpgOpen.aiAdviceAllowed
          ? (sfDisplayCopy.text('/source_ea575facffbbc069cd9ba4d8'))
          : (sfDisplayCopy.text('/source_792b372fa786847535a2a9bf'))}</p>}
      </div>}
      {!!approval.ttrpgOpen.pendingOpenings && <p>{sfDisplayCopy.text('/source_abe751c31cdda561d58a515d')} · {approval.ttrpgOpen.pendingOpenings}</p>}
      {!!approval.ttrpgOpen.listeners?.length && <p>{sfDisplayCopy.text('/source_46f87c32f7ade2cc628a25ca')} · {approval.ttrpgOpen.listeners.join('、')}</p>}
      {!!approval.ttrpgOpen.unknownCalls && <p>{sfDisplayCopy.text('/source_3ee17920a2c08a1859da8a28')} · {approval.ttrpgOpen.unknownCalls}</p>}
      {approval.ttrpgOpen.action && <div>
        <p>{approval.ttrpgOpen.action.label} · {approval.ttrpgOpen.action.target}</p>
        <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.ttrpgOpen.action.bindings, null, 2)}</pre>
      </div>}
      {approval.ttrpgOpen.risk && <div>
        <p>{approval.ttrpgOpen.risk.decision === 'approve' ? (sfDisplayCopy.text('/source_5fcc8bf60955bffe82557edc'))
          : (sfDisplayCopy.text('/source_bf229885f0370b595c339fb9'))} · {approval.ttrpgOpen.risk.name} · {approval.ttrpgOpen.risk.rule}</p>
        <ul className="max-h-52 overflow-auto">{approval.ttrpgOpen.risk.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
      </div>}
      {approval.ttrpgOpen.consequenceChoice && <div className="max-h-52 space-y-1 overflow-auto">
        <p>{approval.ttrpgOpen.consequenceChoice.actorName} · <code>{approval.ttrpgOpen.consequenceChoice.templateKey}</code></p>
        {approval.ttrpgOpen.consequenceChoice.alternatives.map(option => <div key={option.alternativeKey}>
          <p className="font-semibold">{option.title}
            {option.alternativeKey === approval.ttrpgOpen?.consequenceChoice?.selectedAlternativeKey
              && (sfDisplayCopy.text('/source_5e30c0c514a2bbff807732f5'))}</p>
          <ul>{option.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </div>)}
      </div>}
      {approval.ttrpgOpen.modelCancellation && <div className="space-y-1 break-all">
        <p><SfProjectMessage2 id="/source_0ee238cf5b5d12a91f3e9087" params={{p0: (approval.ttrpgOpen.modelCancellation.purpose), p1: (approval.ttrpgOpen.modelCancellation.runId)}} /></p>
        <p>{sfDisplayCopy.text('/source_3d710e6b2d98adf248d65dfa')} · <code>{approval.ttrpgOpen.modelCancellation.requestHash}</code></p>
        {approval.ttrpgOpen.modelCancellation.receipt
          ? <p>{sfDisplayCopy.text('/source_a6af2bc5712de5940d42923a')} · #{approval.ttrpgOpen.modelCancellation.receipt.eventSequence}</p>
          : <p>{sfDisplayCopy.text('/source_2d3f20006c6e48b65d1a10de')} · USD {approval.ttrpgOpen.modelCancellation.reservedCostUsd}</p>}
      </div>}
      {approval.ttrpgOpen.effect && <div className="max-h-60 space-y-1 overflow-auto break-words">
        {approval.ttrpgOpen.effect.title && <p>{approval.ttrpgOpen.effect.title}</p>}
        {approval.ttrpgOpen.effect.options?.parameters.map(parameter => <p key={parameter.key}>
          {parameter.label} · {parameter.options.map(option => option.name).join('、')}
        </p>)}
        {approval.ttrpgOpen.effect.options?.alternatives.map(option => <p key={option.key}>{option.title}</p>)}
        {approval.ttrpgOpen.effect.draft && <>
          <p>{sfDisplayCopy.text('/source_c5dd20c010cec5a04c719425')} · {approval.ttrpgOpen.effect.draft.affectedNames.join('、')}</p>
          <ul>{approval.ttrpgOpen.effect.draft.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </>}
        {approval.ttrpgOpen.effect.decision && <>
          <p>{approval.ttrpgOpen.effect.decision.actorName} · {approval.ttrpgOpen.effect.decision.decision === 'approve'
            ? (sfDisplayCopy.text('/source_9470586fe44184d07533806f')) : (sfDisplayCopy.text('/source_77808d1ec7e1537b9f171937'))}</p>
          <ul>{approval.ttrpgOpen.effect.decision.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </>}
      </div>}
      {approval.ttrpgOpen.part === 'settle' && approval.ttrpgOpen.nextStep &&
        <p>{sfDisplayCopy.text('/source_a8cad3cde24babc46a0a601e')} · {approval.ttrpgOpen.nextStep}</p>}
    </div>}
  </>
}
