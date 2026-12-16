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
      <p>{zh ? '原存档' : 'Original save'} · {approval.chatUpgrade.sourceTitle} · #{approval.chatUpgrade.sourceSequence}</p>
      <p>{zh ? '目标发行' : 'Target release'} · {approval.chatUpgrade.targetTitle}</p>
      <code className="text-xs">{approval.chatUpgrade.compatibility.targetReleaseHash}</code>
      {!!approval.chatUpgrade.compatibility.changes.length && <p>{approval.chatUpgrade.compatibility.changes.map(change => ({
        title: zh ? '作品名称' : 'Title', description: zh ? '作品介绍' : 'Description', pictures: zh ? '图片' : 'Pictures',
        'release-metadata': zh ? '版本说明' : 'Release notes',
      })[change]).join(' · ')}</p>}
    </div>}
    {approval.townAuthoring && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.townAuthoring.title}</p>
      <p>{zh ? <SfProjectMessage2 id="/source_38c87384e1640b5c67ab2707" /> : 'Draft revision'} {approval.townAuthoring.revision}</p>
      {approval.townAuthoring.note && <p>{approval.townAuthoring.note}</p>}
      {approval.townAuthoring.turnCount != null && <p>{zh ? '会谈轮数' : 'Conversation turns'} {approval.townAuthoring.turnCount}</p>}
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
          ? (zh ? '排除这条对话' : 'Exclude from retrieval') : (zh ? '保留在对话检索中' : 'Include in retrieval')}</p>}
        {approval.chatPlayer.historyEdit.retained && <p>{zh ? '保留事实、线索、记忆和关系' : 'Facts, threads, memories and relationships retained'}
          {' · '}{approval.chatPlayer.historyEdit.retained.join(' / ')}</p>}
        {approval.chatPlayer.historyEdit.removed !== undefined && <p>{zh ? '原存档保留，分支从这条消息之前开始。分支不继承的消息数' :
          'The original is preserved. Messages omitted from the new branch'} · {approval.chatPlayer.historyEdit.removed}</p>}
        {approval.chatPlayer.historyEdit.previous && <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.historyEdit.previous}</pre>}
        {approval.chatPlayer.text && <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.text}</pre>}
        {approval.chatPlayer.audience && <p>{zh ? '听众' : 'Audience'} · {approval.chatPlayer.audience.join('、')}</p>}
        {approval.chatPlayer.maxOutputTokens && <p>{zh ? '生成上限' : 'Generation limit'} · {approval.chatPlayer.maxOutputTokens} tokens</p>}
        {approval.chatPlayer.narrativeReviewer && <p>{zh ? '独立审查模型' : 'Independent review model'} · {approval.chatPlayer.narrativeReviewer.model}
          {' · '}{approval.chatPlayer.narrativeReviewer.destination} · {approval.chatPlayer.narrativeReviewer.maxOutputTokens} tokens</p>}
      </>}
      {approval.chatPlayer.action === 'history' && <p>{zh ? '玩家可见消息' : 'Player-visible messages'} · {approval.chatPlayer.messageCount}</p>}
      {approval.chatPlayer.action === 'checkpoint' && <p>{zh ? <SfProjectMessage2 id="/source_a9ba27e74ab5a0b7374806b4" /> : 'Checkpoint name'} · {approval.chatPlayer.saveName}</p>}
      {approval.chatPlayer.action === 'fork' && <p>{zh ? '新存档名称' : 'New save title'} · {approval.chatPlayer.saveName}</p>}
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
        {approval.chatPlayer.visuals.retryFailed && <p>{zh ? '允许重新请求已确认失败的图片' : 'Retry confirmed image failures'}</p>}
        {!!approval.chatPlayer.visuals.recoverable && <p>{zh ? `补齐 ${approval.chatPlayer.visuals.recoverable} 个原请求的回执` : `Finish ${approval.chatPlayer.visuals.recoverable} retained receipts`}</p>}
      </>}
      {approval.chatPlayer.visuals?.paused !== undefined && <p>{approval.chatPlayer.visuals.paused ? (zh ? '暂停本存档的自动配图' : 'Pause automatic images for this save') :
        (zh ? '恢复本存档的自动配图' : 'Resume automatic images for this save')}</p>}
      {approval.chatPlayer.voice && <p>{approval.chatPlayer.voice.kind === 'volume'
        ? (zh ? '此设备所有角色聊天的音量' : 'Voice volume for all chats on this device')
        : (zh ? `仅此版本的 ${approval.chatPlayer.voice.role}` : `${approval.chatPlayer.voice.role} in this version`)} · {approval.chatPlayer.voice.label || (zh ? <SfProjectMessage2 id="/source_a270cc1e7c17356afb7e0738" /> : 'Default device voice')}
        {approval.chatPlayer.voice.local === false && ` · ${zh ? '网络音色' : 'Network voice'}`}</p>}
      {approval.chatPlayer.action === 'generate-reply' && <>
        <p>{zh ? '回复角色' : 'Speaking character'} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{zh ? '最多调用一次，输出上限' : 'One model call, output limit'} · {approval.chatPlayer.maxOutputTokens} tokens</p>
        <p>{approval.chatPlayer.text}</p>
      </>}
      {approval.chatPlayer.action === 'review-reply' && <>
        <p>{approval.chatPlayer.decision === 'adopt' ? (zh ? '采用此回复' : 'Adopt this reply')
          : approval.chatPlayer.decision === 'discard' ? (zh ? '放弃此回复' : 'Discard this reply')
            : (zh ? '读取此回复候选' : 'Read this reply candidate')} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{approval.chatPlayer.text}</p>
      </>}
      {approval.chatPlayer.action === 'narrative-compare' && <>
        <p>{zh ? '行动角色' : 'Acting character'} · {approval.chatPlayer.narrativeActor}</p>
        {approval.chatPlayer.narrativeSource && <p>{zh ? ({ 'scene-start': '开场', 'player-response': '回复玩家消息', continue: '继续演绎',
          return: '返回会话', resume: '补齐原轮次' })[approval.chatPlayer.narrativeSource] : approval.chatPlayer.narrativeSource}</p>}
        <p>{zh ? '对话角色' : 'Conversation participants'} · {approval.chatPlayer.audience?.join('、')}</p>
        {approval.chatPlayer.text && <p>{approval.chatPlayer.text}</p>}
        <p>{zh ? '生成上限' : 'Generation limit'} · {approval.chatPlayer.maxOutputTokens} tokens</p>
        {approval.chatPlayer.narrativeReviewer && <p>{zh ? '独立审查模型' : 'Independent review model'} · {approval.chatPlayer.narrativeReviewer.model} · {approval.chatPlayer.narrativeReviewer.provider}
          {' · '}{approval.chatPlayer.narrativeReviewer.destination} · {approval.chatPlayer.narrativeReviewer.maxOutputTokens} tokens</p>}
      </>}
      {approval.chatPlayer.narrativeActor && approval.chatPlayer.narrativeOptions && <p>{approval.chatPlayer.narrativeActor}</p>}
      {approval.chatPlayer.narrativeOptions?.map(option => <p key={option.key}>{option.key} · {option.text}</p>)}
      {approval.chatPlayer.context && <>
        <p>{approval.chatPlayer.narrativeActor} · {approval.chatPlayer.context.inputTokens} tokens · {approval.chatPlayer.context.hash}</p>
        <details><summary>{zh ? '核对玩家可见的历史上下文' : 'Review the historical player-visible context'}</summary>
          <pre className="whitespace-pre-wrap break-words">{approval.chatPlayer.context.preview}</pre>
        </details>
      </>}
      {approval.chatPlayer.narrativeRunId !== undefined && <p>{zh ? '原运行' : 'Original run'} #{approval.chatPlayer.narrativeRunId}</p>}
      {approval.chatPlayer.memoryRunId !== undefined && <p>{zh ? '原运行' : 'Original run'} #{approval.chatPlayer.memoryRunId}</p>}
      {approval.chatPlayer.action === 'memory-generate' && <>
        <p>{zh ? '整理记忆的角色' : 'Character whose memory is reviewed'} · {approval.chatPlayer.audience?.join('、')}</p>
        <p>{zh ? '生成上限' : 'Generation limit'} · {approval.chatPlayer.maxOutputTokens} tokens</p>
        {approval.chatPlayer.narrativeReviewer && <p>{zh ? '独立审查模型' : 'Independent review model'} · {approval.chatPlayer.narrativeReviewer.model} · {approval.chatPlayer.narrativeReviewer.provider}
          {' · '}{approval.chatPlayer.narrativeReviewer.destination} · {approval.chatPlayer.narrativeReviewer.maxOutputTokens} tokens</p>}
      </>}
      {(approval.chatPlayer.action === 'narrative-resume-review' || approval.chatPlayer.action === 'memory-resume-review') && <p>{approval.chatPlayer.maxOutputTokens
        ? `${zh ? '剩余一次审查调用' : 'One review call remains'} · ${approval.chatPlayer.maxOutputTokens} tokens`
        : zh ? '使用已保存的审查答复' : 'Use the retained review response'}</p>}
      {approval.chatPlayer.record && <>
        <p>{zh ? ({ memory: sfDisplayCopy.text("/source_6eb2ec895fcee2a02c45206a"), relationship: '关系', commitment: '约定' })[approval.chatPlayer.record.kind] : approval.chatPlayer.record.kind}
          {' · '}{approval.chatPlayer.record.label}{approval.chatPlayer.record.participant && ` · ${approval.chatPlayer.record.participant}`}
          {approval.chatPlayer.record.count !== undefined && ` · ${approval.chatPlayer.record.count}`}</p>
        <p>{approval.chatPlayer.record.identity}</p>
        {approval.chatPlayer.record.change && <p>{zh ? ({ accept: sfDisplayCopy.text("/source_6f6004072ae719c784673f59"), reject: '拒绝', disable: sfDisplayCopy.text("/source_4e6fd0e28c55860b8905d8ed"), enable: sfDisplayCopy.text("/source_03544575037057b0f94150ca"), revoke: '撤回',
          pin: '固定', unpin: sfDisplayCopy.text("/source_20590a6a7b9a6ab98794d0a3"), correct: '依据原话修正' })[approval.chatPlayer.record.change] : approval.chatPlayer.record.change}</p>}
        {approval.chatPlayer.record.text && <p>{approval.chatPlayer.record.text}</p>}
        {approval.chatPlayer.record.evidence && <p>{zh ? '摘录' : 'Excerpt'} · {approval.chatPlayer.record.evidence}</p>}
        {approval.chatPlayer.record.reason && <p>{zh ? <SfProjectMessage2 id="/source_2d7ddcf8d90eec83105323fa" /> : 'Correction reason'} · {approval.chatPlayer.record.reason}</p>}
        {approval.chatPlayer.record.sources?.map(source => <blockquote key={source.messageId}>{source.speaker} · {source.text}</blockquote>)}
      </>}
      {approval.chatPlayer.draftRevision !== undefined && <p>{zh ? '原草稿修订' : 'Original draft revision'} #{approval.chatPlayer.draftRevision}</p>}
      {(approval.chatPlayer.action === 'send' || approval.chatPlayer.draftRevision !== undefined) && <>
        <p>{approval.chatPlayer.privateConversation ? (zh ? '指定在场角色' : 'Selected participants')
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
          case 'set-token-hidden': return operation.hidden ? (zh ? '隐藏棋子' : 'Hide token') : (zh ? '公开棋子' : 'Reveal token')
          case 'set-fog': return operation.revealed ? (zh ? '揭开迷雾' : 'Reveal fogged area') : (zh ? '恢复迷雾' : 'Restore fog')
          case 'set-layer': return operation.visible ? (zh ? '显示图层' : 'Show layer') : (zh ? '隐藏图层' : 'Hide layer')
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
        <p>{zh ? '暂停信号' : 'Pause signal'} · {approval.ttrpgScripted.agreement.pauseSignal}</p>
        {approval.ttrpgScripted.agreement.lines.length > 0 && <p>{zh ? '不出现' : 'Lines'} · {approval.ttrpgScripted.agreement.lines.join('、')}</p>}
        {approval.ttrpgScripted.agreement.veils.length > 0 && <p>{zh ? '淡出处理' : 'Veils'} · {approval.ttrpgScripted.agreement.veils.join('、')}</p>}
        <p>{zh ? '随时离场' : 'Open door'} · {approval.ttrpgScripted.agreement.openDoor
          ? (zh ? '允许' : <SfProjectMessage2 id="/source_83063f6f9e718f4ecfdfd459" />) : (zh ? '需主持确认' : 'Host confirmation required')}</p>
      </div>}
      {approval.ttrpgScripted.text && <p className="max-h-40 overflow-auto whitespace-pre-wrap">{approval.ttrpgScripted.text}</p>}
      {approval.ttrpgScripted.campaignMemory && <div className="max-h-40 overflow-auto rounded bg-bg-base p-2">
        <p>{({ actor: zh ? `仅角色 ${approval.ttrpgScripted.campaignMemory.name}` : `Only ${approval.ttrpgScripted.campaignMemory.name}`,
          'gm-only': zh ? '仅主持回忆' : 'Host-only memory', party: zh ? '全队回忆' : 'Party memory' })[approval.ttrpgScripted.campaignMemory.audience]}</p>
        <p className="whitespace-pre-wrap">{approval.ttrpgScripted.campaignMemory.summary}</p>
      </div>}
    </div>}
    {approval.ttrpgOpen && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgOpen.title} · #{approval.ttrpgOpen.baseSequence}</p>
      <p>{approval.ttrpgOpen.role === 'host' ? (zh ? '真人主持席' : 'Human host seat')
        : (zh ? '真人玩家席' : 'Human player seat')} · {approval.ttrpgOpen.name}</p>
      <p>{approval.ttrpgOpen.part === 'discussion' ? (zh ? '此席位可见的讨论消息' : 'Discussion visible to this seat')
        : approval.ttrpgOpen.part === 'table' ? (zh ? '此席位可见的桌面' : 'Table visible to this seat')
          : approval.ttrpgOpen.part === 'claim-seat' ? (zh ? '本人认领席位并确认安全约定及 AI 身份' : 'Claim your seat and confirm the safety agreement and AI identity')
            : approval.ttrpgOpen.part === 'start' ? (approval.ttrpgOpen.openingResume
              ? (zh ? '继续已确认的开局' : 'Continue the confirmed opening')
              : (zh ? '全体真人已分别确认，确认开局约定并开始冒险' : 'Every human seat has consented. Confirm the agreement and start the adventure'))
          : approval.ttrpgOpen.part === 'host-narration' ? (zh ? '记入主持叙述' : 'Record human host narration')
          : approval.ttrpgOpen.part === 'kp-generate' ? (zh ? '由 AI KP 起草本次行动的叙述' : 'Ask the AI game master for a narration candidate')
          : approval.ttrpgOpen.part === 'kp-adopt' ? (zh ? '将此叙述记入实际跑团存档' : 'Record this narration in the tabletop save')
          : approval.ttrpgOpen.part === 'kp-response' ? (zh ? '披露此席位的原始 AI KP 答复' : 'Disclose this seat’s original AI game master response')
          : approval.ttrpgOpen.part === 'continuation-options' ? (zh ? '披露此席位可见的续团选项' : 'Disclose continuation options visible to this seat')
          : approval.ttrpgOpen.part === 'continuation-start' ? (zh ? '建立绑定新发布的续团存档' : 'Create a continuation bound to the selected release')
          : approval.ttrpgOpen.part === 'stage-options' ? (zh ? '披露当前主持可用的阶段资料' : 'Disclose stage options available to the current host')
          : approval.ttrpgOpen.part === 'stage-change' ? (approval.ttrpgOpen.stage?.kind === 'open'
            ? (zh ? '沿当前团局进入下一阶段' : 'Open the next stage in this save')
            : (zh ? '保存只对主持可见的阶段收束摘要' : 'Record the host-only stage closure summary'))
          : approval.ttrpgOpen.part === 'hosting' ? (zh ? <SfProjectMessage2 id="/source_16d425257834daafca8bd33c" /> : 'Hosting for this turn')
            : approval.ttrpgOpen.part === 'finish-turn' ? (zh ? '结束本人开启的轮次' : 'Close the window opened by this seat')
              : approval.ttrpgOpen.part === 'safety' ? (approval.ttrpgOpen.safetyStatus === 'paused'
                ? (zh ? '安全暂停冒险' : 'Pause play for safety') : (zh ? <SfProjectMessage2 id="/source_f3f22642098838161f38a077" /> : 'Resume play'))
            : approval.ttrpgOpen.part === 'settle' ? (zh ? '继续已获确认的行动' : 'Continue the approved action')
            : approval.ttrpgOpen.part === 'risk-decision' ? (zh ? '此席位有权决定的风险' : 'Risk decision for this seat')
            : approval.ttrpgOpen.part === 'private-choice-preview' ? (zh ? '核对可告知的代价' : 'Review the necessary costs')
            : approval.ttrpgOpen.part === 'private-choice-disclose' ? (zh ? '将必要代价告知受影响角色' : 'Disclose the necessary costs to the affected actor')
            : approval.ttrpgOpen.part === 'consequence-choose' ? (zh ? '保存本人对行动后果的选择' : 'Save this seat’s consequence choice')
            : approval.ttrpgOpen.part === 'effect-review' ? (zh ? '披露此主持可查看的后果' : 'Disclose the effects visible to this host')
            : approval.ttrpgOpen.part === 'effect-propose' ? (zh ? '将主持裁定提交相关玩家' : 'Submit the host’s effect for player decisions')
            : approval.ttrpgOpen.part === 'effect-decide' ? (zh ? '记录本人对阶段后果的决定' : 'Record this player’s decision on the stage effect')
            : approval.ttrpgOpen.part === 'manual-catalog' ? (zh ? '玩家可见规则' : 'Player-visible rules')
            : approval.ttrpgOpen.part === 'manual-propose' ? (zh ? '提交至跑团风险审查' : 'Submit for native tabletop risk review')
            : approval.ttrpgOpen.part === 'manual-resume' ? (zh ? '继续原提案并进入风险审查' : 'Continue the original proposal to risk review')
            : approval.ttrpgOpen.part === 'intent-generate' ? (zh ? '以本人的输入起草行动建议' : 'Draft a suggestion from this player’s input')
            : approval.ttrpgOpen.part === 'intent-review' ? (zh ? '披露此席位的行动裁定选项' : 'Disclose the rules and choices visible to this player')
            : approval.ttrpgOpen.part === 'intent-clarify' ? (zh ? '保存本人补充的行动意图' : 'Save this player’s clarification')
            : approval.ttrpgOpen.part === 'intent-adopt' ? (zh ? '将此行动建议提交风险审查' : 'Send this action suggestion to risk review')
            : approval.ttrpgOpen.part === 'intent-reject' ? (zh ? '放弃此行动建议' : 'Reject this action suggestion')
            : approval.ttrpgOpen.part === 'intent-reject-receipt' ? (zh ? '补齐原放弃记录' : 'Reconcile the original rejection receipt')
            : approval.ttrpgOpen.part === 'model-cancel' ? (approval.ttrpgOpen.modelCancellation?.receipt
              ? (zh ? '补齐原取消回执' : 'Reconcile the original cancellation receipt')
              : (zh ? '取消这次尚未发送的请求' : 'Cancel this unsent request'))
          : approval.ttrpgOpen.audience === 'host-private' ? (zh ? '仅提问者与主持可见' : 'Visible to the questioner and host')
            : (zh ? '本桌真人席位可见' : 'Visible to the human seats at this table')}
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
        <p>{zh ? '保留世界轮次' : 'Retained world turn'} · {approval.ttrpgOpen.continuation.worldTurn}</p>
        <p>{zh ? '中断行动' : 'Interrupted actions'} · {approval.ttrpgOpen.continuation.interruptedCount} · {zh ? '结果未知的请求' : 'Calls with unknown outcomes'} · {approval.ttrpgOpen.continuation.unknownCallCount}</p>
        <p>{zh ? '每位真人须在续团存档中重新确认席位和开团约定。' : 'Each human must confirm their seat and opening agreement in the continuation.'}</p>
        <code className="text-xs">{approval.ttrpgOpen.continuation.planHash}</code>
      </div>}
      {approval.ttrpgOpen.stage?.kind === 'open' && <div className="max-h-48 space-y-1 overflow-auto">
        <p>{zh ? '世界轮次' : 'World turn'} · {approval.ttrpgOpen.stage.worldTurn} / {approval.ttrpgOpen.stage.maximumWorldTurns}</p>
        {approval.ttrpgOpen.stage.choices.map(choice => <p key={choice.templateKey}>{choice.title} · <code>{choice.templateKey}</code></p>)}
        {approval.ttrpgOpen.stage.checkedHumans !== undefined && <p>
          {zh ? '开局条件已核对的真人席位' : 'Human seats checked for opening'} · {approval.ttrpgOpen.stage.checkedHumans}
        </p>}
        {approval.ttrpgOpen.stage.planHash && <code className="text-xs">{approval.ttrpgOpen.stage.planHash}</code>}
      </div>}
      {approval.ttrpgOpen.stage?.kind === 'close' && <div className="space-y-1">
        <p>{zh ? '原行动' : 'Original action'} · <code>{approval.ttrpgOpen.stage.operationKey}</code></p>
        {approval.ttrpgOpen.stage.prompt && <p>{approval.ttrpgOpen.stage.prompt}</p>}
        {approval.ttrpgOpen.stage.maximumReached && <p>{zh ? '已达到本局世界轮次上限' : 'This save reached its world turn limit'}</p>}
      </div>}
      {approval.ttrpgOpen.intent && <div className="space-y-1">
        {approval.ttrpgOpen.intent.maximumCostUsd !== undefined && <p>
          {zh ? '本次保留费用上限' : 'Reserved cost limit'} · USD {approval.ttrpgOpen.intent.maximumCostUsd}
        </p>}
        {approval.ttrpgOpen.intent.candidateHash && <code className="text-xs">{approval.ttrpgOpen.intent.candidateHash}</code>}
        {approval.ttrpgOpen.intent.rawResponseHash && <p className="break-all">
          {zh ? '原始答复' : 'Original response'} · <code>{approval.ttrpgOpen.intent.rawResponseHash}</code></p>}
        {approval.ttrpgOpen.intent.rejectionSequence != null && <p>
          {zh ? '原放弃事件' : 'Original rejection event'} · #{approval.ttrpgOpen.intent.rejectionSequence}</p>}
        {approval.ttrpgOpen.intent.method && <p>{zh ? <SfProjectMessage2 id="/source_f2c5644f6ad84983237614c6" /> : 'Method'} · {approval.ttrpgOpen.intent.method}</p>}
        {!!approval.ttrpgOpen.intent.targets?.length && <p>{zh ? <SfProjectMessage2 id="/source_1b2c71b26e67049f8b7e27ca" /> : 'Targets'} · {approval.ttrpgOpen.intent.targets.join('、')}</p>}
        {approval.ttrpgOpen.intent.attempt !== undefined && <p>{zh ? <SfProjectMessage2 id="/source_c8744fd0b5b243bfeffe26f8" /> : 'Clarification attempt'} · {approval.ttrpgOpen.intent.attempt} / 3</p>}
        {approval.ttrpgOpen.intent.requestedOutcome && <p>{zh ? <SfProjectMessage2 id="/source_834bf2ae9b7b04e1cd1557a0" /> : 'Requested outcome'} · {approval.ttrpgOpen.intent.requestedOutcome}</p>}
        {approval.ttrpgOpen.intent.clarificationHash && <p>{zh ? '补充说明版本' : 'Clarification revision'} · <code className="text-xs">{approval.ttrpgOpen.intent.clarificationHash}</code></p>}
      </div>}
      {approval.ttrpgOpen.kp && <div>
        <p>{zh ? <SfProjectMessage2 id="/source_253fb75906c692ba3b0a4ab7" /> : <SfProjectMessage2 id="/source_a49a9c5f38692f1d881fa86b" />} · <code>{approval.ttrpgOpen.kp.operationKey}</code></p>
        {approval.ttrpgOpen.kp.maximumCostUsd !== undefined && <p>{zh ? '本次保留费用上限' : 'Reserved cost limit'} · USD {approval.ttrpgOpen.kp.maximumCostUsd}</p>}
        {approval.ttrpgOpen.kp.candidateHash && <code className="text-xs">{approval.ttrpgOpen.kp.candidateHash}</code>}
        {approval.ttrpgOpen.kp.rawResponseHash && <code className="text-xs">{approval.ttrpgOpen.kp.rawResponseHash}</code>}
      </div>}
      {approval.ttrpgOpen.hosting && <div>
        <p>{approval.ttrpgOpen.hosting.kind === 'delegate' ? (zh ? '只授予当前轮次' : 'Grant hosting for this turn')
          : approval.ttrpgOpen.hosting.kind === 'resume' ? (zh ? '沿用本轮委托继续主持' : 'Continue under the current delegation')
            : (zh ? <SfProjectMessage2 id="/source_3948c34b530b32a8238d6b91" /> : 'Stop hosting for this turn')} · <code>{approval.ttrpgOpen.hosting.epochKey}</code></p>
        <p>{zh ? '剩余调用' : 'Remaining calls'} · {approval.ttrpgOpen.hosting.remainingCalls} ·
          {' '}{zh ? '单次保留上限' : 'Reserved per call'} USD {approval.ttrpgOpen.hosting.maximumCostUsdPerCall} ·
          {' '}{zh ? '本轮费用上限' : 'Turn limit'} USD {approval.ttrpgOpen.hosting.maximumCostUsd}</p>
        {approval.ttrpgOpen.hosting.models?.map(model => <p key={model.category}>
          {model.category.endsWith('.kp') ? (zh ? '主持模型' : 'Game master model') : (zh ? '队友模型' : 'Companion model')}
          {' · '}{model.model} · {model.destination}
        </p>)}
      </div>}
      {approval.ttrpgOpen.agreement && <div className="max-h-60 space-y-1 overflow-auto">
        <p>{approval.ttrpgOpen.agreement.premise}</p>
        <ul className="list-disc pl-5">{approval.ttrpgOpen.agreement.consentChecklist.map((item, index) => <li key={index}>{item}</li>)}</ul>
        {!!approval.ttrpgOpen.agreement.lines.length && <p>{zh ? <SfProjectMessage2 id="/source_ee8b8161b7d38e7d5b00349b" /> : 'Excluded topics'} · {approval.ttrpgOpen.agreement.lines.join('、')}</p>}
        {!!approval.ttrpgOpen.agreement.veils.length && <p>{zh ? '淡出处理' : 'Fade to black'} · {approval.ttrpgOpen.agreement.veils.join('、')}</p>}
        <p>{zh ? '暂停信号' : 'Pause signal'} · {approval.ttrpgOpen.agreement.pauseSignal}</p>
        {approval.ttrpgOpen.part === 'claim-seat' && approval.ttrpgOpen.role === 'player' && <p>{approval.ttrpgOpen.aiAdviceAllowed
          ? (zh ? '允许 AI 根据本人的角色资料提供建议' : 'Allow AI advice using this player’s character materials')
          : (zh ? '关闭基于本人角色资料的 AI 建议' : 'Keep AI advice based on this player’s materials disabled')}</p>}
      </div>}
      {!!approval.ttrpgOpen.pendingOpenings && <p>{zh ? '待启用的原生开局局势' : 'Pending native opening situations'} · {approval.ttrpgOpen.pendingOpenings}</p>}
      {!!approval.ttrpgOpen.listeners?.length && <p>{zh ? '听众' : 'Audience'} · {approval.ttrpgOpen.listeners.join('、')}</p>}
      {!!approval.ttrpgOpen.unknownCalls && <p>{zh ? '仍保留的结果未知调用' : 'Calls retained with unknown outcomes'} · {approval.ttrpgOpen.unknownCalls}</p>}
      {approval.ttrpgOpen.action && <div>
        <p>{approval.ttrpgOpen.action.label} · {approval.ttrpgOpen.action.target}</p>
        <pre className="max-h-52 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.ttrpgOpen.action.bindings, null, 2)}</pre>
      </div>}
      {approval.ttrpgOpen.risk && <div>
        <p>{approval.ttrpgOpen.risk.decision === 'approve' ? (zh ? '确认风险' : 'Approve risk')
          : (zh ? '拒绝风险' : 'Reject risk')} · {approval.ttrpgOpen.risk.name} · {approval.ttrpgOpen.risk.rule}</p>
        <ul className="max-h-52 overflow-auto">{approval.ttrpgOpen.risk.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
      </div>}
      {approval.ttrpgOpen.consequenceChoice && <div className="max-h-52 space-y-1 overflow-auto">
        <p>{approval.ttrpgOpen.consequenceChoice.actorName} · <code>{approval.ttrpgOpen.consequenceChoice.templateKey}</code></p>
        {approval.ttrpgOpen.consequenceChoice.alternatives.map(option => <div key={option.alternativeKey}>
          <p className="font-semibold">{option.title}
            {option.alternativeKey === approval.ttrpgOpen?.consequenceChoice?.selectedAlternativeKey
              && (zh ? '（本次选择）' : ' (selected)')}</p>
          <ul>{option.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </div>)}
      </div>}
      {approval.ttrpgOpen.modelCancellation && <div className="space-y-1 break-all">
        <p>{approval.ttrpgOpen.modelCancellation.purpose} · Run #{approval.ttrpgOpen.modelCancellation.runId}</p>
        <p>{zh ? '原请求' : 'Original request'} · <code>{approval.ttrpgOpen.modelCancellation.requestHash}</code></p>
        {approval.ttrpgOpen.modelCancellation.receipt
          ? <p>{zh ? '原取消事件' : 'Original cancellation event'} · #{approval.ttrpgOpen.modelCancellation.receipt.eventSequence}</p>
          : <p>{zh ? '冻结预留上限' : 'Frozen reservation limit'} · USD {approval.ttrpgOpen.modelCancellation.reservedCostUsd}</p>}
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
            ? (zh ? '接受后果' : 'Approve effect') : (zh ? '拒绝后果' : 'Reject effect')}</p>
          <ul>{approval.ttrpgOpen.effect.decision.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </>}
      </div>}
      {approval.ttrpgOpen.part === 'settle' && approval.ttrpgOpen.nextStep &&
        <p>{zh ? '待结算步骤' : 'Pending step'} · {approval.ttrpgOpen.nextStep}</p>}
    </div>}
  </>
}
