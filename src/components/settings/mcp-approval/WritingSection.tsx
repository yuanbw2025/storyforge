import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { CREATE_PRODUCT_NAMES } from './labels'
import { LongformDraftApproval, LongformConversationApproval, LongformCandidateApproval, CharacterReferenceList } from './Manuscript'
import { NarrativeReviewDetails } from './Narrative'
import type { ApprovalView } from './use-approval'

export function WritingSection({
  approval, zh, characterAffectedLabel, otherCharacterWorkReferences, chapterExtraction,
}: ApprovalView['writing']) {
  return <>
    {approval.longformDraft && <LongformDraftApproval review={approval.longformDraft} zh={zh} />}
    {approval.longformBook && <LongformDraftApproval review={approval.longformBook} zh={zh} />}
    {approval.longformConversation && <LongformConversationApproval review={approval.longformConversation} zh={zh} />}
    {approval.longformCandidate && <LongformCandidateApproval review={approval.longformCandidate} zh={zh} />}
    {approval.creation && <div className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{zh ? CREATE_PRODUCT_NAMES[approval.creation.product] : approval.creation.product}</p>
      {approval.creation.tabletopFormat && <p>{approval.creation.tabletopFormat === 'open'
        ? (zh ? '新建开放跑团（试用）' : 'Create an open campaign (preview)')
        : (zh ? '新建剧本跑团' : 'Create a scripted campaign')}</p>}
      {approval.creation.chatMode && <p>{approval.creation.chatMode === 'story-preview'
        ? (zh ? '单角色故事（技术预览）' : 'Single-character story (technical preview)') : (zh ? '经典角色聊天' : 'Classic character chat')}</p>}
      {approval.creation.targetWordCount != null && <p>{approval.creation.targetWordCount.toLocaleString()} {zh ? '目标字数' : 'target words'}</p>}
      {approval.creation.description && <p>{approval.creation.description}</p>}
    </div>}
    {approval.name === 'storyforge_world_map_generate' && <p className="mt-2 text-sm text-text-secondary">
      {zh ? '应用会使用此工作区当前配置的模型和地图资料，可能产生模型费用。生成结果会保留为待采纳的候选。'
        : 'This uses the workspace’s configured model and map sources and may incur model charges. The output awaits adoption.'}
    </p>}
    {approval.name === 'storyforge_short_novel_candidate_generate' && <p className="mt-2 text-sm text-text-secondary">
      {zh ? '应用会使用所列模型读取已保存的短篇资料，可能产生模型费用。生成的候选等待作者采纳。'
        : 'The listed model will receive saved short-novel material and may incur model charges. The result awaits author adoption.'}
    </p>}
    {approval.name === 'storyforge_worldview_field_generate' && <p className="mt-2 text-sm text-text-secondary">
      {zh ? '应用会将当前长篇的已保存设定交给所列模型。生成和按篇幅要求的修订可能产生模型费用，结果等待作者采纳。'
        : 'The listed model receives the novel’s saved settings. Generation and native length revisions may incur model charges. The result awaits adoption.'}
    </p>}
    {approval.chunkedOutline && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{approval.chunkedOutline.volume} · {zh ? `${approval.chunkedOutline.chapters} 章 · 已完成 ${approval.chunkedOutline.completedBlocks}/${approval.chunkedOutline.blockCount} 块`
        : `${approval.chunkedOutline.chapters} chapters · ${approval.chunkedOutline.completedBlocks}/${approval.chunkedOutline.blockCount} blocks complete`}</p>
      <p>{({
        start: zh ? '生成首块剧情走向' : 'Generate the first story direction',
        direction: zh ? '披露所选走向的原答' : 'Disclose the selected direction response',
        response: zh ? '披露所选块的章纲模型原答' : 'Disclose the selected block response',
        candidate: zh ? '披露截至所选块的累积章纲' : 'Disclose the candidate through the selected block',
        choose: zh ? '选定此走向并生成本块章纲' : 'Select this direction and generate its chapter outlines',
        favorite: approval.chunkedOutline.favorite ? (zh ? '收藏此剧情走向' : 'Favorite this direction') : (zh ? '取消收藏此剧情走向' : 'Unfavorite this direction'),
        regenerate: zh ? '为当前块生成一个备选走向' : 'Generate another direction for the current block',
        resume: zh ? '继续原精细章纲会话' : 'Continue the original fine-grained outline session',
        stop: zh ? '停止当前模型请求并保留进度' : 'Stop the current request and keep saved progress',
        adopt: zh ? '确认将完整章纲写入所示卷' : 'Adopt the complete outline into this volume',
        dismiss: zh ? '关闭本次会话并保留历史' : 'Close the session and keep its history',
      })[approval.chunkedOutline.action]}</p>
      {approval.chunkedOutline.wordsPerChapter && <p>{zh ? `每章约 ${approval.chunkedOutline.wordsPerChapter} 字` : `Target ${approval.chunkedOutline.wordsPerChapter} words per chapter`}
        {approval.chunkedOutline.narrativeEngine && (zh ? ' · 启用五轨叙事引擎' : ' · Five-track narrative engine enabled')}</p>}
      {approval.chunkedOutline.instruction && <p className="whitespace-pre-wrap">{approval.chunkedOutline.instruction}</p>}
      {approval.chunkedOutline.content && <pre className="whitespace-pre-wrap">{approval.chunkedOutline.content}</pre>}
    </div>}
    {approval.sceneOutlineBatch && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{(zh ? { start: '逐章生成并等待确认', candidate: '披露当前候选', response: '披露模型原答',
        adopt: '采纳此章的细纲', reject: '拒绝此章候选并暂停批次', stop: '停止当前批次' } : {
        start: 'Generate and review one chapter at a time', candidate: 'Disclose the candidate', response: 'Disclose the original model response',
        adopt: 'Adopt this chapter’s outline', reject: 'Reject this candidate and pause the batch', stop: 'Stop the current batch',
      })[approval.sceneOutlineBatch.action]}</p>
      <ul className="space-y-1">{approval.sceneOutlineBatch.chapters.map(chapter => <li key={chapter.nodeId}>
        {chapter.title || `#${chapter.nodeId}`}{chapter.hasOutline && (zh ? ' · 已有细纲，本次跳过' : ' · Existing outline, skipped')}
      </li>)}</ul>
      {approval.sceneOutlineBatch.candidate && <pre className="whitespace-pre-wrap">{approval.sceneOutlineBatch.candidate}</pre>}
    </div>}
    {approval.sceneGeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.sceneGeneration.mode === 'scenes' ? (zh ? '拆分场景' : 'Split into scenes') : (zh ? <SfProjectMessage2 id="/source_0614fe5c7cfb82cac959a50d" /> : 'Enhance scene outline')}</p>
      {approval.model && <p>{zh ? '所列模型会接收该章已保存的创作资料，可能产生费用。结果等待作者采纳。'
        : 'The listed model receives saved material for this chapter and may incur charges. The result awaits adoption.'}</p>}
      {approval.sceneGeneration.summary && <pre className="whitespace-pre-wrap">{approval.sceneGeneration.summary}</pre>}
      {approval.sceneGeneration.decision && <p>{approval.sceneGeneration.decision === 'adopt' ? (zh ? '采纳此候选' : 'Adopt this candidate') : (zh ? '拒绝此候选' : 'Reject this candidate')}</p>}
      {approval.sceneGeneration.draft && <div>
        {approval.sceneGeneration.revisedDraft && <p>{zh ? <SfProjectMessage2 id="/source_711193dea267612f9b62c0de" /> : 'Current candidate'}</p>}
        <pre className="whitespace-pre-wrap">{approval.sceneGeneration.draft}</pre>
      </div>}
      {approval.sceneGeneration.revisedDraft && <div><p>{zh ? '拟保存候选' : 'Proposed candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.sceneGeneration.revisedDraft}</pre>
      </div>}
    </div>}
    {approval.characterDriven && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{(zh ? {
        read: '披露方案', create: '创建方案', copy: '复制为新版本', rename: '重命名方案', 'set-active': '设置当前作品的活动方案',
        'set-note': '保存作者要求', 'add-character': '加入角色', 'fill-arc': '从原档案预填弧光', 'remove-arc': '移除弧光',
        'set-arc': '编辑角色弧光', 'remove-plan': '删除原方案', 'adopt-volumes': '将选中卷章写入原大纲',
        generate: '为原方案生成卷章候选', 'candidate-read': '披露角色驱动候选', 'response-read': '披露角色驱动模型原答',
        'revise-candidate': '修订角色驱动候选', 'adopt-candidate': '采纳候选到原方案', 'reject-candidate': '拒绝角色驱动候选',
        'analyze-revision': '分析角色变更对故事的影响', 'read-revision': '披露原生角色变更分析', 'copy-revision': '复制原生角色重规划方案',
        'apply-revision': '应用选中的未写章纲修改', 'reject-revision': '拒绝角色变更候选',
      } : {
        read: 'Disclose the plan', create: 'Create a plan', copy: 'Copy as a new version', rename: 'Rename the plan', 'set-active': 'Set the active plan in this Work',
        'set-note': 'Save the author’s notes', 'add-character': 'Add the character', 'fill-arc': 'Fill the arc from the original character', 'remove-arc': 'Remove the arc',
        'set-arc': 'Edit the character arc', 'remove-plan': 'Delete the original plan', 'adopt-volumes': 'Write the selected volumes to the original outline',
        generate: 'Generate volumes and chapters for the saved plan', 'candidate-read': 'Disclose the character-driven candidate',
        'response-read': 'Disclose the original model response', 'revise-candidate': 'Revise the character-driven candidate',
        'adopt-candidate': 'Adopt the candidate into the original plan', 'reject-candidate': 'Reject the character-driven candidate',
        'analyze-revision': 'Analyze how a character change affects the story', 'read-revision': 'Disclose the native character-revision analysis',
        'copy-revision': 'Copy the native character-revision plan',
        'apply-revision': 'Apply the selected unwritten outline changes', 'reject-revision': 'Reject the character-revision candidate',
      })[approval.characterDriven.action]}{approval.characterDriven.title && ' · ' + approval.characterDriven.title}</p>
      {approval.characterDriven.affected && <ul aria-label={zh ? '受影响的方案引用' : 'Affected plan references'}>
        {approval.characterDriven.affected.map(ref => <li key={`${ref.id}:${ref.title}`}>{ref.title} · #{ref.id}</li>)}
      </ul>}
      {approval.characterDriven.before && <div><p>{zh ? '原记录' : 'Original record'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.characterDriven.before, null, 2)}</pre></div>}
      {approval.characterDriven.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.characterDriven.after, null, 2)}</pre></div>}
      {approval.characterDriven.originalText !== undefined && <div><p>{zh ? '原文' : <SfProjectMessage2 id="/source_878da2a0e389865476f28268" />}</p>
        <pre className="whitespace-pre-wrap">{approval.characterDriven.originalText}</pre></div>}
      {approval.characterDriven.proposedText !== undefined && <div><p>{zh ? '作者要求或修订' : 'Author instruction or revision'}</p>
        <pre className="whitespace-pre-wrap">{approval.characterDriven.proposedText}</pre></div>}
    </div>}
    {approval.character && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.character.label}</p>
      {approval.character.before && <div><p>{zh ? '已保存字段' : 'Saved fields'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.character.before, null, 2)}</pre></div>}
      {approval.character.after && <div><p>{zh ? '拟保存字段' : 'Proposed fields'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.character.after, null, 2)}</pre></div>}
      {approval.character.originalText !== undefined && <div><p>{zh ? '原文' : <SfProjectMessage2 id="/source_878da2a0e389865476f28268" />}</p>
        <pre className="whitespace-pre-wrap">{approval.character.originalText}</pre></div>}
      {!!approval.character.links?.length && <ul>{approval.character.links.map(link =>
        <li key={link.field}>{link.field} · #{link.id} · {link.title}</li>)}</ul>}
      {approval.character.affected && <div>
        <p>{characterAffectedLabel} · {approval.character.affected.length}</p>
        <CharacterReferenceList records={approval.character.affected} zh={zh} />
      </div>}
      {otherCharacterWorkReferences && <section aria-label={zh ? '受影响的其他作品' : 'Other affected works'}>
        <p className="font-medium">{zh ? '同一世界中受影响的其他作品' : 'Other affected works in this World'}</p>
        {otherCharacterWorkReferences.map(work => <div key={work.workId}>
          <p>{work.title} · #{work.workId}</p>
          <CharacterReferenceList records={work.affected} zh={zh} />
        </div>)}
      </section>}
    </div>}
    {approval.storyArc && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.storyArc.label}</p>
      {approval.storyArc.worldGroup && <p>{zh ? '所属世界分组' : 'World group'} · {approval.storyArc.worldGroup}</p>}
      {approval.storyArc.generation && <div>
        <p>{zh ? '生成操作' : 'Generation action'} · {approval.storyArc.generation.operation}{approval.storyArc.generation.stage && ' · ' + approval.storyArc.generation.stage}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.generation.instruction}</pre>
      </div>}
      {approval.storyArc.decision && <p>{approval.storyArc.decision === 'adopt' ? (zh ? '采纳当前候选' : 'Adopt the current candidate') : (zh ? '拒绝当前候选' : 'Reject the current candidate')}</p>}
      {approval.storyArc.draft !== undefined && <div><p>{zh ? <SfProjectMessage2 id="/source_711193dea267612f9b62c0de" /> : 'Current candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.draft}</pre></div>}
      {approval.storyArc.revisedDraft !== undefined && <div><p>{zh ? '拟保存候选' : 'Proposed current candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.revisedDraft}</pre></div>}
      {approval.storyArc.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyArc.before, null, 2)}</pre></div>}
      {approval.storyArc.malformedStageJson !== undefined && <div><p>{zh ? '待修复的原始阶段数据' : 'Original stage data to repair'}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.malformedStageJson}</pre></div>}
      {approval.storyArc.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyArc.after, null, 2)}</pre></div>}
      {approval.storyArc.removeProgressStage && <p>{zh ? '保存时清除原进度的当前阶段引用。' : 'Saving clears the current stage reference from native progress.'}</p>}
      {approval.storyArc.affected && <div>
        <p>{zh ? '将随故事线变更的原生记录' : 'Native records affected by this removal'} · {approval.storyArc.affected.length}</p>
        <ul>{approval.storyArc.affected.map(item => <li key={`${item.table}:${item.id}`}>
          {item.action === 'delete' ? (<SfProjectMessage id="/source_8b419ccfd7946b7829bd38fb" />) : (zh ? '断开引用' : 'Detach')} · {item.table} #{item.id} · {item.title}
        </li>)}</ul>
      </div>}
    </div>}
    {approval.nodeFlow && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.nodeFlow.label}</p>
      {approval.nodeFlow.action && <p>{<SfProjectMessage id="/source_a49a9c5f38692f1d881fa86b" />} · {approval.nodeFlow.action}</p>}
      {approval.nodeFlow.group && <p>{zh ? '所属世界分组' : 'World group'} · {approval.nodeFlow.group}</p>}
      {!!approval.nodeFlow.models?.length && <ul>{approval.nodeFlow.models.map((entry, index) =>
        <li key={`${entry.node}:${index}`}>{entry.node} · {entry.provider} · {entry.model} · {entry.destination}</li>)}</ul>}
      {approval.nodeFlow.draft !== undefined && <div><p>{zh ? <SfProjectMessage2 id="/source_711193dea267612f9b62c0de" /> : 'Current candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.nodeFlow.draft}</pre></div>}
      {approval.nodeFlow.proposedDraft !== undefined && <div><p>{zh ? '拟保存候选' : 'Proposed candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.nodeFlow.proposedDraft}</pre></div>}
      {approval.nodeFlow.before !== undefined && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.nodeFlow.before, null, 2)}</pre></div>}
      {approval.nodeFlow.after !== undefined && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.nodeFlow.after, null, 2)}</pre></div>}
      {approval.nodeFlow.affected && <div>
        <p>{zh ? '将随节点图变更的原生记录' : 'Native records affected by this removal'} · {approval.nodeFlow.affected.length}</p>
        <ul>{approval.nodeFlow.affected.map(item => <li key={`${item.table}:${item.id}`}>
          {item.action === 'delete' ? (<SfProjectMessage id="/source_8b419ccfd7946b7829bd38fb" />) : (zh ? '断开引用' : 'Detach')} · {item.table} #{item.id} · {item.title}
        </li>)}</ul>
      </div>}
    </div>}
    {approval.storyTimeline && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.storyTimeline.title}</p>
      <p>{approval.storyTimeline.action === 'create' ? (zh ? '新建故事年表事件' : 'Create story timeline event')
        : approval.storyTimeline.action === 'edit' ? (zh ? '保存故事年表事件修改' : 'Save story timeline edits')
          : approval.storyTimeline.action === 'remove' ? (zh ? '删除故事年表事件' : 'Remove story timeline event')
            : (zh ? '披露已保存的故事年表事件' : 'Disclose the saved story timeline event')}</p>
      {approval.storyTimeline.chapter && <p>{<SfProjectMessage id="/source_ab49a7d391a5b87136607dbe" />} · {approval.storyTimeline.chapter.title} · #{approval.storyTimeline.chapter.id}</p>}
      {approval.storyTimeline.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyTimeline.before, null, 2)}</pre></div>}
      {approval.storyTimeline.after && <div><p>{zh ? '拟保存内容' : 'Proposed content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyTimeline.after, null, 2)}</pre></div>}
      {!!approval.storyTimeline.affected?.length && <ul>{approval.storyTimeline.affected.map(item => <li key={`${item.table}:${item.id}`}>
        {item.title || item.table} · #{item.id} · {item.action === 'delete' ? (zh ? <SfProjectMessage2 id="/source_8b419ccfd7946b7829bd38fb" /> : 'Remove') : (zh ? '解除引用' : 'Detach')}
      </li>)}</ul>}
    </div>}
    {chapterExtraction && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{chapterExtraction.title}</p>
      {chapterExtraction.modelCalls !== undefined && <p>{zh ? '本次模型调用数' : 'Model calls in this request'} · {chapterExtraction.modelCalls}</p>}
      {chapterExtraction.revision && <p className="break-all">{zh ? '原件版本' : 'Original revision'} · {chapterExtraction.revision}</p>}
      {chapterExtraction.action === 'adopt' && <p>{approval.inventoryExtraction
        ? (zh ? '采纳会替换下列每一章的物品流水。某章没有所选候选时，会清除该章原有流水。'
          : 'Adoption replaces the inventory movements for every chapter below. A chapter with no selected candidates will have its previous movements removed.')
        : (zh ? '采纳会替换下列每一章的年表事件。某章没有所选候选时，会清除该章原有事件。'
          : 'Adoption replaces the timeline events for every chapter below. A chapter with no selected candidates will have its previous events removed.')}</p>}
      {chapterExtraction.action === 'abandon' && <p>{zh
        ? '放弃此次提取，保留已保存的模型原答和正式记录。已发出的模型调用仍可能计费。'
        : 'Abandon this extraction and retain saved model responses and formal records. Model calls already sent may still be billed.'}</p>}
      {chapterExtraction.chapters && <ul className="space-y-1">{chapterExtraction.chapters.map(chapter => <li key={chapter.id}>
        {chapter.title} · #{chapter.id}
        {!!chapter.replaced?.length && <ul className="list-disc pl-5">{chapter.replaced.map((title, index) => <li key={index}>{title}</li>)}</ul>}
      </li>)}</ul>}
      {chapterExtraction.rows && <pre className="whitespace-pre-wrap">{JSON.stringify(chapterExtraction.rows, null, 2)}</pre>}
    </div>}
    <NarrativeReviewDetails approval={approval} zh={zh} />
  </>
}
