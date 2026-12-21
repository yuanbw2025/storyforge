import { useProjectCopy as useSfDisplayCopy } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import type { McpApproval } from '../../../lib/storyforge-mcp/application'
import { ChatExperienceSummary } from './Production'
import { WorldPatchReview } from './World'

export function InteractiveWorkReviewDetails({ approval, zh }: { approval: McpApproval; zh: boolean }) {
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
      <p>{zh ? <SfProjectMessage2 id="/source_38c87384e1640b5c67ab2707" /> : 'Draft revision'} {approval.townAuthoring.revision}</p>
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
      {approval.townBuild.page && <p>{zh ? ({
        characters: '居民与初始关系', schedule: '居民日程与事件', media: sfDisplayCopy.text("/source_1086271cdb8de7c231330022"), 'media-all': sfDisplayCopy.text("/source_9eedd5faf6ec5ab0a79b6966"),
      })[approval.townBuild.page] : approval.townBuild.page}</p>}
      {approval.townBuild.asset && <p>{approval.townBuild.asset.name} · {approval.townBuild.asset.mimeType} · {approval.townBuild.asset.license}</p>}
      {approval.townBuild.lanes && <p>{approval.townBuild.lanes.join(' · ')}</p>}
      {approval.townBuild.instruction && <p>{approval.townBuild.instruction}</p>}
    </div>}
    {approval.townPlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.townPlayer.title}</p>
      <p>{zh ? `第 ${approval.townPlayer.day} 天` : `Day ${approval.townPlayer.day}`} · {approval.townPlayer.slot} · #{approval.townPlayer.baseSequence}</p>
      <p>{(zh && ({ enter: sfDisplayCopy.text("/source_3742e29ca7cea7035b4cb132"), move: '前往地点', act: sfDisplayCopy.text("/source_94b70b7dc118b2482883c8dd"), wait: '等待或休息', event: '触发生活事件',
        offline: '推进离线演化', 'major-change': '决定重大变化', history: '披露公开档案', checkpoint: sfDisplayCopy.text("/source_f045a6471e5971a886eca60d"),
        fork: '创建存档分支', send: '发送消息', integrate: '记录实际对话', 'reply-generate': '生成居民回复',
        'reply-candidate': '核对居民回复', 'reply-end': '结束回复运行', 'director-generate': '委托小镇导演',
        'director-candidate': '核对导演提议', 'director-response': '披露导演原答', 'director-end': '结束导演运行',
        'remove-save': sfDisplayCopy.text("/source_ffc60a648e8901ea21fb2c35"), media: '披露冻结媒资' } as Record<string, string>)[approval.townPlayer.action]) || approval.townPlayer.action}
        {approval.townPlayer.target && ` · ${approval.townPlayer.target}`}{approval.townPlayer.detail && ` · ${approval.townPlayer.detail}`}</p>
      {approval.townPlayer.days != null && <p>{zh ? `推进 ${approval.townPlayer.days} 个游戏日` : `Advance ${approval.townPlayer.days} in-game days`}</p>}
      {approval.townPlayer.branchCount != null && <p>{zh ? `删除存档后保留 ${approval.townPlayer.branchCount} 个独立分支` : `Keep ${approval.townPlayer.branchCount} independent branches after deleting the save`}</p>}
      {approval.townPlayer.note && <p>{approval.townPlayer.note}</p>}
      {approval.townPlayer.digestCount != null && <p>{zh ? `${approval.townPlayer.digestCount} 份日记 · ${approval.townPlayer.messageCount} 条可见消息` : `${approval.townPlayer.digestCount} daily records · ${approval.townPlayer.messageCount} visible messages`}</p>}
    </div>}
    {approval.chatPlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.chatPlayer.scene} · #{approval.chatPlayer.baseSequence}</p>
      {approval.chatPlayer.historyEdit && <>
        <p>{zh ? ({ retrieval: '对话检索', edit: '历史改写', continue: '保留原文续写', option: '历史候选改选', pending: '读取改写草稿',
          cancel: sfDisplayCopy.text("/source_215e853d69bb5f2b982b1335"), player: '写入分支中的玩家消息', generate: '生成角色改写候选并独立审查，采纳前不写入对话', adopt: '采纳这条候选及其后果',
          read: '读取候选', 'resume-review': '恢复原审查' })[approval.chatPlayer.historyEdit.kind] : approval.chatPlayer.historyEdit.kind}
          {' · '}{approval.chatPlayer.historyEdit.messageId} {approval.chatPlayer.historyEdit.optionKey}</p>
        {approval.chatPlayer.historyEdit.excluded !== undefined && <p>{approval.chatPlayer.historyEdit.excluded
          ? (sfDisplayCopy.text('/source_e60e43738fda8f441385496d')) : (sfDisplayCopy.text('/source_873246a6b461b8533073718d'))}</p>}
        {approval.chatPlayer.historyEdit.retained && <p>{sfDisplayCopy.text('/source_9033ed728fc317b042d0d352')}
          {' · '}{approval.chatPlayer.historyEdit.retained.join(' / ')}</p>}
        {approval.chatPlayer.historyEdit.removed !== undefined && <p>{sfDisplayCopy.text('/source_97e612cada769242f8838cba')} · {approval.chatPlayer.historyEdit.removed}</p>}
        {approval.chatPlayer.historyEdit.previous && <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.historyEdit.previous}</pre>}
        {approval.chatPlayer.text && <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.text}</pre>}
        {approval.chatPlayer.audience && <p>{sfDisplayCopy.text('/source_46f87c32f7ade2cc628a25ca')} · {approval.chatPlayer.audience.join('、')}</p>}
        {approval.chatPlayer.maxOutputTokens && <p>{sfDisplayCopy.text('/source_6efd3507332e6b9c6a1530e3')} · {approval.chatPlayer.maxOutputTokens} tokens</p>}
        {approval.chatPlayer.narrativeReviewer && <p>{sfDisplayCopy.text('/source_f268c4210a335d968e7b792d')} · {approval.chatPlayer.narrativeReviewer.model}
          {' · '}{approval.chatPlayer.narrativeReviewer.destination} · {approval.chatPlayer.narrativeReviewer.maxOutputTokens} tokens</p>}
      </>}
      {approval.chatPlayer.action === 'history' && <p>{sfDisplayCopy.text('/source_4ef571ef26a4a1b67c357c5d')} · {approval.chatPlayer.messageCount}</p>}
      {approval.chatPlayer.action === 'checkpoint' && <p>{zh ? <SfProjectMessage2 id="/source_a9ba27e74ab5a0b7374806b4" /> : 'Checkpoint name'} · {approval.chatPlayer.saveName}</p>}
      {approval.chatPlayer.action === 'fork' && <p>{sfDisplayCopy.text('/source_f08bae0792997561a5d6a5ee')} · {approval.chatPlayer.saveName}</p>}
      {approval.chatPlayer.action === 'remove-save' && <p>{approval.chatPlayer.saveName} · {zh
        ? `保留 ${approval.chatPlayer.branchCount ?? 0} 个独立分支` : `Keep ${approval.chatPlayer.branchCount ?? 0} independent branches`}</p>}
      {approval.chatPlayer.sceneChange && <>
        <p>{zh ? ({ start: '打开场景', end: '结束场景并跳过记忆整理', presence: approval.chatPlayer.sceneChange.present ? '让角色回归' : '让角色离场',
          choice: '选择剧情链接', fixed: '使用经典互动选项' })[approval.chatPlayer.sceneChange.kind] : ({ start: 'Open scene', end: 'End scene and skip memory curation',
          presence: approval.chatPlayer.sceneChange.present ? 'Bring character back' : 'Let character leave', choice: 'Choose narrative link',
          fixed: 'Use the classic interaction option' })[approval.chatPlayer.sceneChange.kind]}
          {' · '}{approval.chatPlayer.sceneChange.label}</p>
        {approval.chatPlayer.text && <p>{approval.chatPlayer.text}</p>}
      </>}
      {approval.chatPlayer.media && <>
        <p>{approval.chatPlayer.media.name} · {approval.chatPlayer.media.mimeType} · {approval.chatPlayer.media.byteSize} bytes</p>
        <p>{approval.chatPlayer.media.assetHash}</p>
      </>}
      {approval.chatPlayer.visuals?.slots && <>
        <p>{zh ? `本次新增 ${approval.chatPlayer.visuals.slots.length} 个图片请求` : `${approval.chatPlayer.visuals.slots.length} new image requests`}</p>
        {approval.chatPlayer.visuals.slots.map((slot, index) => <p key={`${slot.kind}-${index}`}>{zh ? ({ background: '背景', cg: '剧情画面', 'character-expression': sfDisplayCopy.text("/source_82d38587d720c0a1bb0e8823") })[slot.kind] : slot.kind} · {slot.label}</p>)}
        {approval.chatPlayer.visuals.retryFailed && <p>{sfDisplayCopy.text('/source_879157a48b9793932f4d7a3e')}</p>}
        {!!approval.chatPlayer.visuals.recoverable && <p>{zh ? `补齐 ${approval.chatPlayer.visuals.recoverable} 个原请求的回执` : `Finish ${approval.chatPlayer.visuals.recoverable} retained receipts`}</p>}
      </>}
      {approval.chatPlayer.visuals?.paused !== undefined && <p>{approval.chatPlayer.visuals.paused ? (sfDisplayCopy.text('/source_573327bbfe4e06b4bfcbb8e8')) :
        (sfDisplayCopy.text('/source_51995b85651355a9bb99cbac'))}</p>}
      {approval.chatPlayer.voice && <p>{approval.chatPlayer.voice.kind === 'volume'
        ? (sfDisplayCopy.text('/source_27f1bf6b03f37a7c88143113'))
        : (zh ? `仅此版本的 ${approval.chatPlayer.voice.role}` : `${approval.chatPlayer.voice.role} in this version`)} · {approval.chatPlayer.voice.label || (zh ? <SfProjectMessage2 id="/source_a270cc1e7c17356afb7e0738" /> : 'Default device voice')}
        {approval.chatPlayer.voice.local === false && ` · ${sfDisplayCopy.text('/source_7bea126f11b5917f0ac59a78')}`}</p>}
      {approval.chatPlayer.action === 'generate-reply' && <>
        <p>{sfDisplayCopy.text('/source_5bc816f25c4bc0b547cefe53')} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{sfDisplayCopy.text('/source_3d18b3d2836ea726b68a8dd8')} · {approval.chatPlayer.maxOutputTokens} tokens</p>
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
        {approval.chatPlayer.narrativeSource && <p>{zh ? ({ 'scene-start': '开场', 'player-response': '回复玩家消息', continue: '继续演绎',
          return: '返回会话', resume: '补齐原轮次' })[approval.chatPlayer.narrativeSource] : approval.chatPlayer.narrativeSource}</p>}
        <p>{sfDisplayCopy.text('/source_8d2b0aa43465cd316ecbefab')} · {approval.chatPlayer.audience?.join('、')}</p>
        {approval.chatPlayer.text && <p>{approval.chatPlayer.text}</p>}
        <p>{sfDisplayCopy.text('/source_6efd3507332e6b9c6a1530e3')} · {approval.chatPlayer.maxOutputTokens} tokens</p>
        {approval.chatPlayer.narrativeReviewer && <p>{sfDisplayCopy.text('/source_f268c4210a335d968e7b792d')} · {approval.chatPlayer.narrativeReviewer.model} · {approval.chatPlayer.narrativeReviewer.provider}
          {' · '}{approval.chatPlayer.narrativeReviewer.destination} · {approval.chatPlayer.narrativeReviewer.maxOutputTokens} tokens</p>}
      </>}
      {approval.chatPlayer.narrativeActor && approval.chatPlayer.narrativeOptions && <p>{approval.chatPlayer.narrativeActor}</p>}
      {approval.chatPlayer.narrativeOptions?.map(option => <p key={option.key}>{option.key} · {option.text}</p>)}
      {approval.chatPlayer.context && <>
        <p>{approval.chatPlayer.narrativeActor} · {approval.chatPlayer.context.inputTokens} tokens · {approval.chatPlayer.context.hash}</p>
        <details><summary>{sfDisplayCopy.text('/source_f8839560a059cd917707e9a7')}</summary>
          <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.context.preview}</pre>
        </details>
      </>}
      {approval.chatPlayer.narrativeRunId !== undefined && <p>{sfDisplayCopy.text('/source_20fde2df5948d74842ae239a')} #{approval.chatPlayer.narrativeRunId}</p>}
      {approval.chatPlayer.memoryRunId !== undefined && <p>{sfDisplayCopy.text('/source_20fde2df5948d74842ae239a')} #{approval.chatPlayer.memoryRunId}</p>}
      {approval.chatPlayer.action === 'memory-generate' && <>
        <p>{sfDisplayCopy.text('/source_e6fbe7d6cf659a0e2e32f38f')} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{sfDisplayCopy.text('/source_6efd3507332e6b9c6a1530e3')} · {approval.chatPlayer.maxOutputTokens} tokens</p>
        {approval.chatPlayer.narrativeReviewer && <p>{sfDisplayCopy.text('/source_f268c4210a335d968e7b792d')} · {approval.chatPlayer.narrativeReviewer.model} · {approval.chatPlayer.narrativeReviewer.provider}
          {' · '}{approval.chatPlayer.narrativeReviewer.destination} · {approval.chatPlayer.narrativeReviewer.maxOutputTokens} tokens</p>}
      </>}
      {(approval.chatPlayer.action === 'narrative-resume-review' || approval.chatPlayer.action === 'memory-resume-review') && <p>{approval.chatPlayer.maxOutputTokens
        ? `${sfDisplayCopy.text('/source_09ba81b87c48488c2faa195c')} · ${approval.chatPlayer.maxOutputTokens} tokens`
        : sfDisplayCopy.text('/source_fc88d7e985ec22d671376cdd')}</p>}
      {approval.chatPlayer.record && <>
        <p>{zh ? ({ memory: sfDisplayCopy.text("/source_6eb2ec895fcee2a02c45206a"), relationship: '关系', commitment: '约定' })[approval.chatPlayer.record.kind] : approval.chatPlayer.record.kind}
          {' · '}{approval.chatPlayer.record.label}{approval.chatPlayer.record.participant && ` · ${approval.chatPlayer.record.participant}`}
          {approval.chatPlayer.record.count !== undefined && ` · ${approval.chatPlayer.record.count}`}</p>
        <p>{approval.chatPlayer.record.identity}</p>
        {approval.chatPlayer.record.change && <p>{zh ? ({ accept: sfDisplayCopy.text("/source_6f6004072ae719c784673f59"), reject: '拒绝', disable: sfDisplayCopy.text("/source_4e6fd0e28c55860b8905d8ed"), enable: sfDisplayCopy.text("/source_03544575037057b0f94150ca"), revoke: '撤回',
          pin: '固定', unpin: sfDisplayCopy.text("/source_20590a6a7b9a6ab98794d0a3"), correct: '依据原话修正' })[approval.chatPlayer.record.change] : approval.chatPlayer.record.change}</p>}
        {approval.chatPlayer.record.text && <p>{approval.chatPlayer.record.text}</p>}
        {approval.chatPlayer.record.evidence && <p>{sfDisplayCopy.text('/source_a8852ade218d8940071d00f8')} · {approval.chatPlayer.record.evidence}</p>}
        {approval.chatPlayer.record.reason && <p>{zh ? <SfProjectMessage2 id="/source_2d7ddcf8d90eec83105323fa" /> : 'Correction reason'} · {approval.chatPlayer.record.reason}</p>}
        {approval.chatPlayer.record.sources?.map(source => <blockquote key={source.messageId}>{source.speaker} · {source.text}</blockquote>)}
      </>}
      {approval.chatPlayer.draftRevision !== undefined && <p>{sfDisplayCopy.text('/source_b5ad012d7893dd8b7f37e293')} #{approval.chatPlayer.draftRevision}</p>}
      {(approval.chatPlayer.action === 'send' || approval.chatPlayer.draftRevision !== undefined) && <>
        <p>{approval.chatPlayer.privateConversation ? (sfDisplayCopy.text('/source_f1358c818b55eba95288a516'))
          : (zh ? <SfProjectMessage2 id="/source_9f1b210fba9fb9d7af0a8773" /> : 'All participants present')} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{approval.chatPlayer.text}</p>
      </>}
    </div>}
    {approval.ttrpgCampaignProposal && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgCampaignProposal.title} · {zh ? <SfProjectMessage2 id="/source_38c87384e1640b5c67ab2707" /> : <SfProjectMessage2 id="/source_a792eec7e6871bb37925beb8" />} #{approval.ttrpgCampaignProposal.revision}</p>
      <p>{({ generate: ['生成所选未锁定分区的提案', 'Generate proposals for the selected unlocked sections'],
        brief: ['披露已保存提案', 'Disclose the saved design'], candidate: ['披露模型提案候选', 'Disclose the model candidate'],
        original: ['披露模型原答', 'Disclose the original response'], stage: ['把下列模型候选保存为待确认方案', 'Save this candidate for selection'],
        base: ['更换基底提案', 'Change the base proposal'], section: ['更换分区来源', 'Change a section source'],
        lock: ['保存分区锁定选择', 'Save the section lock'], notes: ['保存混合说明', 'Save selection notes'],
        confirm: ['保存下列确认状态', 'Save this confirmation state'] })[approval.ttrpgCampaignProposal.action][zh ? 0 : 1]}</p>
      {approval.ttrpgCampaignProposal.text && <p className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.ttrpgCampaignProposal.text}</p>}
      <p className="break-all font-mono text-xs">{approval.ttrpgCampaignProposal.hash}</p>
    </div>}
    {approval.ttrpgScripted && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgScripted.title} · #{approval.ttrpgScripted.sequence}</p>
      <p>{({ owner: ['本机作者', 'Local author'], host: ['真人主持席', 'Human host seat'],
        player: ['真人玩家席', 'Human player seat'], spectator: ['公开旁观', 'Public spectator'] })[approval.ttrpgScripted.role][zh ? 0 : 1]}
        {approval.ttrpgScripted.name && ` · ${approval.ttrpgScripted.name}`}</p>
      <p>{({ read: ['读取此席位的桌面', 'Read the tabletop for this seat'], 'configure-seat': ['配置指定席位', 'Configure the selected seat'],
        'session-zero': ['确认原生开团约定', 'Confirm the native opening agreement'], 'scene-open': ['进入指定场景', 'Open the selected scene'],
        'character-options': ['披露此角色的当前车卡资料', 'Disclose this character’s current builder data'],
        'character-build': ['保存下列角色卡内容', 'Save the character card shown below'],
        'character-grow': ['按冻结规则使用角色成长点', 'Spend the character’s growth points under the frozen rules'],
        'media-list': ['披露此席位可见的媒资槽位和请求', 'Disclose the media slots and requests visible to this seat'],
        'media-read': ['披露所选媒资槽位的原始图片', 'Disclose the original image for the selected media slot'],
        'media-generate': ['按冻结视觉设定生成此槽位图片', 'Generate an image for this slot under the frozen visual design'],
        'media-resume': ['继续原图片请求', 'Resume the original image request'],
        'media-retry': ['重试失败的原图片请求', 'Retry the failed original image request'],
        'media-cancel': ['取消原图片请求', 'Cancel the original image request'],
        action: ['按冻结规则提交此行动', 'Submit the action under the frozen rules'], respond: ['记入本人回应', 'Record this seat’s response'],
        'intent-disposition': ({ cancelled: ['撤回并记录这项行动', 'Withdraw and record this action'],
          'queued/deferred': ['延迟并记录这项行动', 'Defer and record this action'], interrupted: ['记录主持裁定打断', 'Record the host’s interruption'] })[approval.ttrpgScripted.disposition ?? 'cancelled'],
        'choose-consequence': ['确认指定后果', 'Choose the selected consequence'],
        'gm-effect-apply': ['一次提交下列行动后果', 'Commit the listed action consequences together'],
        'gm-effect-propose': ['向指定席位提出下列互斥后果', 'Offer the listed alternatives to the selected seat'],
        'gm-narration': approval.ttrpgScripted.narrationSource === 'human' ? ['提交真人叙述', 'Submit the human narration'] : ['使用规则旁白', 'Use narration from the rule result'],
        'gm-clue': ['按所选范围披露线索', 'Disclose the clue to the selected audience'],
        'gm-rest': ['为已确认的队伍完成规则化休息', 'Complete the rules-defined party rest'],
        'gm-campaign-start': ['宣布长期战役本场开始', 'Start this campaign session'],
        'gm-campaign-complete': ['结束本场并保存下列公开回顾', 'Complete this session and save the public recap below'],
        'gm-campaign-roster': ['调整下场的活动角色编组', 'Change the roster for the next session'],
        'gm-campaign-supplement': ['激活当前发布的补充包', 'Activate a supplement for this release'],
        'gm-campaign-world-candidate': ['提交世界引擎复审候选', 'Record a candidate for World Engine review'],
        'gm-campaign-world-decision': ['确认所选世界候选的复审决定', 'Confirm the review decision for the selected world candidate'],
        'gm-campaign-version-plan': ['冻结下一发布的续团计划', 'Record a continuation plan for the next release'],
        inventory: approval.ttrpgScripted.inventoryAction ? ({ grant: ['授予物品', 'Grant the item'], transfer: ['转移物品', 'Transfer the item'],
          use: ['使用一次', 'Use the item once'], equip: ['装备', 'Equip the item'], unequip: ['卸下装备', 'Unequip the item'],
          attune: ['绑定物品', 'Attune to the item'], repair: ['修理一点耐久', 'Repair one point of durability'],
          damage: ['扣除一点耐久', 'Remove one point of durability'], remove: ['移除整组物品', 'Remove the full stack'] })[approval.ttrpgScripted.inventoryAction]
          : ['更新指定物品', 'Update the selected item'],
        tabletop: ['更新当前棋盘', 'Update the current tabletop'],
        safety: approval.ttrpgScripted.detail === 'paused' ? ['使用安全暂停', 'Pause the tabletop'] : ['从安全暂停恢复', 'Resume the tabletop'],
        ending: ['采用可达结局', 'Complete the available ending'],
        'kp-generate': ['根据原生规则结果生成主持候选', 'Generate a narration candidate from the native rule result'],
        'kp-candidate': ['披露指定主持候选', 'Disclose the selected narration candidate'],
        'kp-original': ['披露指定模型原答', 'Disclose the selected original model response'],
        'kp-adopt': ['采用下列主持叙述', 'Adopt this narration'],
        'kp-reject': ['退回下列主持候选', 'Reject this narration candidate'],
        'decision-generate': ({ director: ['根据当前规则回执生成导演候选', 'Generate a director decision from the current rule receipt'],
          'private-guidance': ['为本人席位生成私密指引', 'Generate private guidance for this seat'],
          'npc-action': ['为当前 NPC 生成行动候选', 'Generate an action candidate for the current NPC'],
          'companion-action': ['为当前同伴生成行动候选', 'Generate an action candidate for the current companion'] })[approval.ttrpgScripted.decisionKind ?? 'director'],
        'decision-candidate': ['披露下列决策候选', 'Disclose the selected decision candidate'],
        'decision-original': ['披露指定决策的模型原答', 'Disclose the exact original decision response'],
        'decision-adopt': ['采用下列决策候选', 'Adopt the decision shown below'],
        'decision-reject': ['退回下列决策候选', 'Reject the decision shown below'],
        'continuation-preview': ['披露续团迁移计划', 'Disclose the continuation plan'],
        'continuation-create': ['确认迁移计划并创建独立存档', 'Confirm the plan and create an independent save'] })[approval.ttrpgScripted.action][zh ? 0 : 1]}</p>
      {approval.ttrpgScripted.action !== 'safety' && approval.ttrpgScripted.detail && <p>{approval.ttrpgScripted.detail}</p>}
      {approval.ttrpgScripted.tabletopOperation && <p>{(() => {
        const operation = approval.ttrpgScripted.tabletopOperation
        switch (operation.kind) {
          case 'move-token': return zh ? `移动棋子至 ${operation.x}, ${operation.y}` : `Move token to ${operation.x}, ${operation.y}`
          case 'set-token-hidden': return operation.hidden ? (sfDisplayCopy.text('/source_8c85690e6457274b84cdb083')) : (sfDisplayCopy.text('/source_e387e3e8a9cedbc96ef72e65'))
          case 'set-fog': return operation.revealed ? (sfDisplayCopy.text('/source_4455c75a2363b240a460a184')) : (sfDisplayCopy.text('/source_c2a3c0dba288519eec4738c4'))
          case 'set-layer': return operation.visible ? (sfDisplayCopy.text('/source_2f01aa1ddbaf3a879dcdccd7')) : (sfDisplayCopy.text('/source_ab57d66a1b98327ec6983b51'))
        }
      })()}</p>}
      {approval.ttrpgScripted.action === 'gm-campaign-start' && <p>{approval.ttrpgScripted.characters?.join('、')}</p>}
      {approval.ttrpgScripted.audience && <p>{({ 'gm-only': ['仅自己与主持可见', 'Visible only to you and the host'],
        'clue-recipient': ['仅指定玩家和主持可见', 'Visible to the selected player and the host'],
        party: ['全队可见', 'Visible to the party'] })[approval.ttrpgScripted.audience][zh ? 0 : 1]}</p>}
      {approval.ttrpgScripted.agreement && <div className="max-h-48 space-y-1 overflow-auto rounded bg-bg-base p-2">
        <p>{approval.ttrpgScripted.agreement.premise}</p>
        <p>{approval.ttrpgScripted.characters?.join('、')}</p>
        <ul className="list-disc pl-4">{approval.ttrpgScripted.agreement.consentChecklist.map(item => <li key={item}>{item}</li>)}</ul>
        <p>{sfDisplayCopy.text('/source_4cbc749c1520a784297847c7')} · {approval.ttrpgScripted.agreement.pauseSignal}</p>
        {approval.ttrpgScripted.agreement.lines.length > 0 && <p>{sfDisplayCopy.text('/source_802884350ff5ed2c8f4db9c5')} · {approval.ttrpgScripted.agreement.lines.join('、')}</p>}
        {approval.ttrpgScripted.agreement.veils.length > 0 && <p>{sfDisplayCopy.text('/source_0dade1ce5fe2857673a52ce4')} · {approval.ttrpgScripted.agreement.veils.join('、')}</p>}
        <p>{sfDisplayCopy.text('/source_8d4a713d585865026ee22281')} · {approval.ttrpgScripted.agreement.openDoor
          ? (zh ? '允许' : <SfProjectMessage2 id="/source_83063f6f9e718f4ecfdfd459" />) : (sfDisplayCopy.text('/source_bc372933ea39aaf793859dd6'))}</p>
      </div>}
      {approval.ttrpgScripted.text && <p className="max-h-40 overflow-auto whitespace-pre-wrap">{approval.ttrpgScripted.text}</p>}
      {approval.ttrpgScripted.campaignMemory && <div className="max-h-40 overflow-auto rounded bg-bg-base p-2">
        <p>{({ actor: zh ? `仅角色 ${approval.ttrpgScripted.campaignMemory.name}` : `Only ${approval.ttrpgScripted.campaignMemory.name}`,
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
          : approval.ttrpgOpen.part === 'hosting' ? (zh ? <SfProjectMessage2 id="/source_16d425257834daafca8bd33c" /> : 'Hosting for this turn')
            : approval.ttrpgOpen.part === 'finish-turn' ? (sfDisplayCopy.text('/source_0e1058ef4b44cb68d1dff0bc'))
              : approval.ttrpgOpen.part === 'safety' ? (approval.ttrpgOpen.safetyStatus === 'paused'
                ? (sfDisplayCopy.text('/source_922c64033ae54b789ec30898')) : (zh ? <SfProjectMessage2 id="/source_f3f22642098838161f38a077" /> : 'Resume play'))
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
        <p>{zh ? <SfProjectMessage2 id="/source_cb2b5363775fc373a0706551" /> : 'Opening situations'} · {approval.ttrpgOpen.continuation.openings.map(choice => choice.title).join('、')}</p>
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
        {approval.ttrpgOpen.intent.method && <p>{zh ? <SfProjectMessage2 id="/source_f2c5644f6ad84983237614c6" /> : 'Method'} · {approval.ttrpgOpen.intent.method}</p>}
        {!!approval.ttrpgOpen.intent.targets?.length && <p>{zh ? <SfProjectMessage2 id="/source_1b2c71b26e67049f8b7e27ca" /> : 'Targets'} · {approval.ttrpgOpen.intent.targets.join('、')}</p>}
        {approval.ttrpgOpen.intent.attempt !== undefined && <p>{zh ? <SfProjectMessage2 id="/source_c8744fd0b5b243bfeffe26f8" /> : 'Clarification attempt'} · {approval.ttrpgOpen.intent.attempt} / 3</p>}
        {approval.ttrpgOpen.intent.requestedOutcome && <p>{zh ? <SfProjectMessage2 id="/source_834bf2ae9b7b04e1cd1557a0" /> : 'Requested outcome'} · {approval.ttrpgOpen.intent.requestedOutcome}</p>}
        {approval.ttrpgOpen.intent.clarificationHash && <p>{sfDisplayCopy.text('/source_e309f6f56937b5ecd92e72fe')} · <code className="text-xs">{approval.ttrpgOpen.intent.clarificationHash}</code></p>}
      </div>}
      {approval.ttrpgOpen.kp && <div>
        <p>{zh ? <SfProjectMessage2 id="/source_253fb75906c692ba3b0a4ab7" /> : <SfProjectMessage2 id="/source_a49a9c5f38692f1d881fa86b" />} · <code>{approval.ttrpgOpen.kp.operationKey}</code></p>
        {approval.ttrpgOpen.kp.maximumCostUsd !== undefined && <p>{sfDisplayCopy.text('/source_69aae8dbefd9218133ea7e1b')} · USD {approval.ttrpgOpen.kp.maximumCostUsd}</p>}
        {approval.ttrpgOpen.kp.candidateHash && <code className="text-xs">{approval.ttrpgOpen.kp.candidateHash}</code>}
        {approval.ttrpgOpen.kp.rawResponseHash && <code className="text-xs">{approval.ttrpgOpen.kp.rawResponseHash}</code>}
      </div>}
      {approval.ttrpgOpen.hosting && <div>
        <p>{approval.ttrpgOpen.hosting.kind === 'delegate' ? (sfDisplayCopy.text('/source_630a12b46c44b4bf05348778'))
          : approval.ttrpgOpen.hosting.kind === 'resume' ? (sfDisplayCopy.text('/source_38bb822921f0d8eb65a68574'))
            : (zh ? <SfProjectMessage2 id="/source_3948c34b530b32a8238d6b91" /> : 'Stop hosting for this turn')} · <code>{approval.ttrpgOpen.hosting.epochKey}</code></p>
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
        {!!approval.ttrpgOpen.agreement.lines.length && <p>{zh ? <SfProjectMessage2 id="/source_ee8b8161b7d38e7d5b00349b" /> : 'Excluded topics'} · {approval.ttrpgOpen.agreement.lines.join('、')}</p>}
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
        <p>{approval.ttrpgOpen.modelCancellation.purpose} · Run #{approval.ttrpgOpen.modelCancellation.runId}</p>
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
          <p>{zh ? <SfProjectMessage2 id="/source_c5dd20c010cec5a04c719425" /> : 'Affected actors'} · {approval.ttrpgOpen.effect.draft.affectedNames.join('、')}</p>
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
