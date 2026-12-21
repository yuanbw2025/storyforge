import { useTranslation } from '../../../i18n'
import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { CREATE_PRODUCT_NAMES } from './labels'
import { LongformDraftApproval, LongformConversationApproval, LongformCandidateApproval, CharacterReferenceList } from './Manuscript'
import { NarrativeReviewDetails } from './Narrative'
import type { ApprovalView } from './use-approval'

export function WritingSection({
  approval, zh, characterAffectedLabel, otherCharacterWorkReferences, chapterExtraction,
}: ApprovalView['writing']) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  return <>
    {approval.longformDraft && <LongformDraftApproval review={approval.longformDraft} zh={zh} />}
    {approval.longformBook && <LongformDraftApproval review={approval.longformBook} zh={zh} />}
    {approval.longformConversation && <LongformConversationApproval review={approval.longformConversation} zh={zh} />}
    {approval.longformCandidate && <LongformCandidateApproval review={approval.longformCandidate} zh={zh} />}
    {approval.creation && <div className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{CREATE_PRODUCT_NAMES[approval.creation.product]?.(lang) ?? approval.creation.product}</p>
      {approval.creation.tabletopFormat && <p>{approval.creation.tabletopFormat === 'open'
        ? (consentCopy.text('/source_9be4566b24ad4183d9552673'))
        : (consentCopy.text('/source_a9209a79076efb5080b64577'))}</p>}
      {approval.creation.chatMode && <p>{approval.creation.chatMode === 'story-preview'
        ? (consentCopy.text('/source_d5d03843ffe8c23546cc5c98')) : (consentCopy.text('/source_b4a06ebb20e7cceb111f4d79'))}</p>}
      {approval.creation.targetWordCount != null && <p>{approval.creation.targetWordCount.toLocaleString()} {consentCopy.text('/source_f9f6d2c4a2a692f108cc1c9c')}</p>}
      {approval.creation.description && <p>{approval.creation.description}</p>}
    </div>}
    {approval.name === 'storyforge_world_map_generate' && <p className="mt-2 text-sm text-text-secondary">
      {consentCopy.text('/source_e6c300aaa95dadec0b0ebcaa')}
    </p>}
    {approval.name === 'storyforge_short_novel_candidate_generate' && <p className="mt-2 text-sm text-text-secondary">
      {consentCopy.text('/source_83fc765e17ae395318bb5764')}
    </p>}
    {approval.name === 'storyforge_worldview_field_generate' && <p className="mt-2 text-sm text-text-secondary">
      {consentCopy.text('/source_1e5b77133a1ffc3c69e4e535')}
    </p>}
    {approval.chunkedOutline && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{approval.chunkedOutline.volume} · {zh ? `${approval.chunkedOutline.chapters} 章 · 已完成 ${approval.chunkedOutline.completedBlocks}/${approval.chunkedOutline.blockCount} 块`
        : `${approval.chunkedOutline.chapters} chapters · ${approval.chunkedOutline.completedBlocks}/${approval.chunkedOutline.blockCount} blocks complete`}</p>
      <p>{({
        start: consentCopy.text('/source_a603e1d176e19b31eeb63885'),
        direction: consentCopy.text('/source_5f744b0a768ec3c1bb4843f6'),
        response: consentCopy.text('/source_ccf738fcc9c6c1ab067e78cd'),
        candidate: consentCopy.text('/source_b4e6f728b15801d764b91f76'),
        choose: consentCopy.text('/source_fbbbfa947f6d3284e0ab28cd'),
        favorite: approval.chunkedOutline.favorite ? (consentCopy.text('/source_e5fbd79f9db14b78a17f28aa')) : (consentCopy.text('/source_961fee6db31f776549ddcd79')),
        regenerate: consentCopy.text('/source_7a71fd334418674289175c4a'),
        resume: consentCopy.text('/source_0d88b1de2df110cad5a3a3bc'),
        stop: consentCopy.text('/source_344e55c4c52d5a4b852fe723'),
        adopt: consentCopy.text('/source_83d446e9129af03f904fc7cb'),
        dismiss: consentCopy.text('/source_97ec86d42aae38e117957c60'),
      })[approval.chunkedOutline.action]}</p>
      {approval.chunkedOutline.wordsPerChapter && <p>{zh ? `每章约 ${approval.chunkedOutline.wordsPerChapter} 字` : `Target ${approval.chunkedOutline.wordsPerChapter} words per chapter`}
        {approval.chunkedOutline.narrativeEngine && (consentCopy.text('/source_281cce991eadfe5442bd5968'))}</p>}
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
        {chapter.title || `#${chapter.nodeId}`}{chapter.hasOutline && (consentCopy.text('/source_466a9eca2dafd0f99bb0cb5f'))}
      </li>)}</ul>
      {approval.sceneOutlineBatch.candidate && <pre className="whitespace-pre-wrap">{approval.sceneOutlineBatch.candidate}</pre>}
    </div>}
    {approval.sceneGeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.sceneGeneration.mode === 'scenes' ? (consentCopy.text('/source_7ed59cf057c2e08904373c40')) : (zh ? <SfProjectMessage2 id="/source_0614fe5c7cfb82cac959a50d" /> : 'Enhance scene outline')}</p>
      {approval.model && <p>{consentCopy.text('/source_83c7ebc9cfd389675a24032d')}</p>}
      {approval.sceneGeneration.summary && <pre className="whitespace-pre-wrap">{approval.sceneGeneration.summary}</pre>}
      {approval.sceneGeneration.decision && <p>{approval.sceneGeneration.decision === 'adopt' ? (consentCopy.text('/source_a810a3d3fc2f00345e6a74bf')) : (consentCopy.text('/source_13098aaf27217723f33d05fc'))}</p>}
      {approval.sceneGeneration.draft && <div>
        {approval.sceneGeneration.revisedDraft && <p>{zh ? <SfProjectMessage2 id="/source_711193dea267612f9b62c0de" /> : 'Current candidate'}</p>}
        <pre className="whitespace-pre-wrap">{approval.sceneGeneration.draft}</pre>
      </div>}
      {approval.sceneGeneration.revisedDraft && <div><p>{consentCopy.text('/source_e214612a9b21f876f8448042')}</p>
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
      {approval.characterDriven.affected && <ul aria-label={consentCopy.text('/source_450f62e911fe154bcb510c2f')}>
        {approval.characterDriven.affected.map(ref => <li key={`${ref.id}:${ref.title}`}>{ref.title} · #{ref.id}</li>)}
      </ul>}
      {approval.characterDriven.before && <div><p>{consentCopy.text('/source_85d3c862bcbb3c893dc7a44a')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.characterDriven.before, null, 2)}</pre></div>}
      {approval.characterDriven.after && <div><p>{consentCopy.text('/source_118026f0d89543424d6072e6')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.characterDriven.after, null, 2)}</pre></div>}
      {approval.characterDriven.originalText !== undefined && <div><p>{zh ? '原文' : <SfProjectMessage2 id="/source_878da2a0e389865476f28268" />}</p>
        <pre className="whitespace-pre-wrap">{approval.characterDriven.originalText}</pre></div>}
      {approval.characterDriven.proposedText !== undefined && <div><p>{consentCopy.text('/source_067f053e6855295bf8ef8a4d')}</p>
        <pre className="whitespace-pre-wrap">{approval.characterDriven.proposedText}</pre></div>}
    </div>}
    {approval.character && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.character.label}</p>
      {approval.character.before && <div><p>{consentCopy.text('/source_940c960bea86cacc8181edbe')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.character.before, null, 2)}</pre></div>}
      {approval.character.after && <div><p>{consentCopy.text('/source_c068e6379e80ac209ff907a0')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.character.after, null, 2)}</pre></div>}
      {approval.character.originalText !== undefined && <div><p>{zh ? '原文' : <SfProjectMessage2 id="/source_878da2a0e389865476f28268" />}</p>
        <pre className="whitespace-pre-wrap">{approval.character.originalText}</pre></div>}
      {!!approval.character.links?.length && <ul>{approval.character.links.map(link =>
        <li key={link.field}>{link.field} · #{link.id} · {link.title}</li>)}</ul>}
      {approval.character.affected && <div>
        <p>{characterAffectedLabel} · {approval.character.affected.length}</p>
        <CharacterReferenceList records={approval.character.affected} zh={zh} />
      </div>}
      {otherCharacterWorkReferences && <section aria-label={consentCopy.text('/source_c72d2f5ac237d428c8a68570')}>
        <p className="font-medium">{consentCopy.text('/source_afce674c3635d3b261a1788a')}</p>
        {otherCharacterWorkReferences.map(work => <div key={work.workId}>
          <p>{work.title} · #{work.workId}</p>
          <CharacterReferenceList records={work.affected} zh={zh} />
        </div>)}
      </section>}
    </div>}
    {approval.storyArc && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.storyArc.label}</p>
      {approval.storyArc.worldGroup && <p>{consentCopy.text('/source_7e829d7f2c73d70efacf6b48')} · {approval.storyArc.worldGroup}</p>}
      {approval.storyArc.generation && <div>
        <p>{consentCopy.text('/source_a2700dd16a0f1f049cbb7851')} · {approval.storyArc.generation.operation}{approval.storyArc.generation.stage && ' · ' + approval.storyArc.generation.stage}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.generation.instruction}</pre>
      </div>}
      {approval.storyArc.decision && <p>{approval.storyArc.decision === 'adopt' ? (consentCopy.text('/source_e76794cf8e34745041c8ce23')) : (consentCopy.text('/source_5cdf62f15a20dd7de82c9644'))}</p>}
      {approval.storyArc.draft !== undefined && <div><p>{zh ? <SfProjectMessage2 id="/source_711193dea267612f9b62c0de" /> : 'Current candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.draft}</pre></div>}
      {approval.storyArc.revisedDraft !== undefined && <div><p>{consentCopy.text('/source_bbf115182ceb9a2cb4dcb454')}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.revisedDraft}</pre></div>}
      {approval.storyArc.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyArc.before, null, 2)}</pre></div>}
      {approval.storyArc.malformedStageJson !== undefined && <div><p>{consentCopy.text('/source_b75e0ed1f835ef48ae33151a')}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.malformedStageJson}</pre></div>}
      {approval.storyArc.after && <div><p>{consentCopy.text('/source_118026f0d89543424d6072e6')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyArc.after, null, 2)}</pre></div>}
      {approval.storyArc.removeProgressStage && <p>{consentCopy.text('/source_448ab4646ca5ad1983be97c1')}</p>}
      {approval.storyArc.affected && <div>
        <p>{consentCopy.text('/source_71b7cd58eaded12f13fae332')} · {approval.storyArc.affected.length}</p>
        <ul>{approval.storyArc.affected.map(item => <li key={`${item.table}:${item.id}`}>
          {item.action === 'delete' ? (<SfProjectMessage id="/source_8b419ccfd7946b7829bd38fb" />) : (consentCopy.text('/source_993307e7c45ab2d5721b422c'))} · {item.table} #{item.id} · {item.title}
        </li>)}</ul>
      </div>}
    </div>}
    {approval.nodeFlow && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.nodeFlow.label}</p>
      {approval.nodeFlow.action && <p>{<SfProjectMessage id="/source_a49a9c5f38692f1d881fa86b" />} · {approval.nodeFlow.action}</p>}
      {approval.nodeFlow.group && <p>{consentCopy.text('/source_7e829d7f2c73d70efacf6b48')} · {approval.nodeFlow.group}</p>}
      {!!approval.nodeFlow.models?.length && <ul>{approval.nodeFlow.models.map((entry, index) =>
        <li key={`${entry.node}:${index}`}>{entry.node} · {entry.provider} · {entry.model} · {entry.destination}</li>)}</ul>}
      {approval.nodeFlow.draft !== undefined && <div><p>{zh ? <SfProjectMessage2 id="/source_711193dea267612f9b62c0de" /> : 'Current candidate'}</p>
        <pre className="whitespace-pre-wrap">{approval.nodeFlow.draft}</pre></div>}
      {approval.nodeFlow.proposedDraft !== undefined && <div><p>{consentCopy.text('/source_e214612a9b21f876f8448042')}</p>
        <pre className="whitespace-pre-wrap">{approval.nodeFlow.proposedDraft}</pre></div>}
      {approval.nodeFlow.before !== undefined && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.nodeFlow.before, null, 2)}</pre></div>}
      {approval.nodeFlow.after !== undefined && <div><p>{consentCopy.text('/source_118026f0d89543424d6072e6')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.nodeFlow.after, null, 2)}</pre></div>}
      {approval.nodeFlow.affected && <div>
        <p>{consentCopy.text('/source_41dcf49774647da9e4dec347')} · {approval.nodeFlow.affected.length}</p>
        <ul>{approval.nodeFlow.affected.map(item => <li key={`${item.table}:${item.id}`}>
          {item.action === 'delete' ? (<SfProjectMessage id="/source_8b419ccfd7946b7829bd38fb" />) : (consentCopy.text('/source_993307e7c45ab2d5721b422c'))} · {item.table} #{item.id} · {item.title}
        </li>)}</ul>
      </div>}
    </div>}
    {approval.storyTimeline && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{approval.storyTimeline.title}</p>
      <p>{approval.storyTimeline.action === 'create' ? (consentCopy.text('/source_12b3db7de7ea4d59fb7450cb'))
        : approval.storyTimeline.action === 'edit' ? (consentCopy.text('/source_069b768b43016610ff95738a'))
          : approval.storyTimeline.action === 'remove' ? (consentCopy.text('/source_1df67e05de39d281caabca61'))
            : (consentCopy.text('/source_2553409e24e7489385d8f63b'))}</p>
      {approval.storyTimeline.chapter && <p>{<SfProjectMessage id="/source_ab49a7d391a5b87136607dbe" />} · {approval.storyTimeline.chapter.title} · #{approval.storyTimeline.chapter.id}</p>}
      {approval.storyTimeline.before && <div><p>{zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved content'}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyTimeline.before, null, 2)}</pre></div>}
      {approval.storyTimeline.after && <div><p>{consentCopy.text('/source_118026f0d89543424d6072e6')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyTimeline.after, null, 2)}</pre></div>}
      {!!approval.storyTimeline.affected?.length && <ul>{approval.storyTimeline.affected.map(item => <li key={`${item.table}:${item.id}`}>
        {item.title || item.table} · #{item.id} · {item.action === 'delete' ? (zh ? <SfProjectMessage2 id="/source_8b419ccfd7946b7829bd38fb" /> : 'Remove') : (consentCopy.text('/source_48f5b60b3e09fccbb3233070'))}
      </li>)}</ul>}
    </div>}
    {chapterExtraction && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{chapterExtraction.title}</p>
      {chapterExtraction.modelCalls !== undefined && <p>{consentCopy.text('/source_c1c22136eb91b0ac3bb690fa')} · {chapterExtraction.modelCalls}</p>}
      {chapterExtraction.revision && <p className="break-all">{consentCopy.text('/source_8c2807da56cf6006859ece05')} · {chapterExtraction.revision}</p>}
      {chapterExtraction.action === 'adopt' && <p>{approval.inventoryExtraction
        ? (consentCopy.text('/source_00bcedd1fe90cc95d224bb78'))
        : (consentCopy.text('/source_3ca8ebb7e6e9dbf2ee0074a4'))}</p>}
      {chapterExtraction.action === 'abandon' && <p>{consentCopy.text('/source_5aa73e73ee0668a022838fa9')}</p>}
      {chapterExtraction.chapters && <ul className="space-y-1">{chapterExtraction.chapters.map(chapter => <li key={chapter.id}>
        {chapter.title} · #{chapter.id}
        {!!chapter.replaced?.length && <ul className="list-disc pl-5">{chapter.replaced.map((title, index) => <li key={index}>{title}</li>)}</ul>}
      </li>)}</ul>}
      {chapterExtraction.rows && <pre className="whitespace-pre-wrap">{JSON.stringify(chapterExtraction.rows, null, 2)}</pre>}
    </div>}
    <NarrativeReviewDetails approval={approval} zh={zh} />
  </>
}
