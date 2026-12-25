import { useTranslation } from '../../../i18n'
import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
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
      {approval.creation.targetWordCount != null && <p>{approval.creation.targetWordCount.toLocaleString(lang)} {consentCopy.text('/source_f9f6d2c4a2a692f108cc1c9c')}</p>}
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
      <p>{approval.chunkedOutline.volume} · {consentCopy.text('/source_a45c1a25336d98d19720f6b9', { p0: String(approval.chunkedOutline.chapters), p1: String(approval.chunkedOutline.completedBlocks), p2: String(approval.chunkedOutline.blockCount) })}</p>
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
      {approval.chunkedOutline.wordsPerChapter && <p>{consentCopy.text('/source_2d5bd7d5e5e83bfb4516d875', { p0: String(approval.chunkedOutline.wordsPerChapter) })}
        {approval.chunkedOutline.narrativeEngine && (consentCopy.text('/source_281cce991eadfe5442bd5968'))}</p>}
      {approval.chunkedOutline.instruction && <p className="whitespace-pre-wrap">{approval.chunkedOutline.instruction}</p>}
      {approval.chunkedOutline.content && <pre className="whitespace-pre-wrap">{approval.chunkedOutline.content}</pre>}
    </div>}
    {approval.sceneOutlineBatch && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{({
        start: consentCopy.text('/source_481c411323cf86e71ddc5e55'),
        candidate: consentCopy.text('/source_b4e4994f2f1e2cdf1955f1c4'),
        response: consentCopy.text('/source_028229da3caff02d7da2198b'),
        adopt: consentCopy.text('/source_ee0a0d2928bfe5bfd8e73deb'),
        reject: consentCopy.text('/source_8af07f168fb5febb9e059dec'),
        stop: consentCopy.text('/source_9bcb3c0f3af2a705974af31d'),
      })[approval.sceneOutlineBatch.action]}</p>
      <ul className="space-y-1">{approval.sceneOutlineBatch.chapters.map(chapter => <li key={chapter.nodeId}>
        {chapter.title || `#${chapter.nodeId}`}{chapter.hasOutline && (consentCopy.text('/source_466a9eca2dafd0f99bb0cb5f'))}
      </li>)}</ul>
      {approval.sceneOutlineBatch.candidate && <pre className="whitespace-pre-wrap">{approval.sceneOutlineBatch.candidate}</pre>}
    </div>}
    {approval.sceneGeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.sceneGeneration.mode === 'scenes' ? (consentCopy.text('/source_7ed59cf057c2e08904373c40')) : (consentCopy.text('/source_0614fe5c7cfb82cac959a50d'))}</p>
      {approval.model && <p>{consentCopy.text('/source_83c7ebc9cfd389675a24032d')}</p>}
      {approval.sceneGeneration.summary && <pre className="whitespace-pre-wrap">{approval.sceneGeneration.summary}</pre>}
      {approval.sceneGeneration.decision && <p>{approval.sceneGeneration.decision === 'adopt' ? (consentCopy.text('/source_a810a3d3fc2f00345e6a74bf')) : (consentCopy.text('/source_13098aaf27217723f33d05fc'))}</p>}
      {approval.sceneGeneration.draft && <div>
        {approval.sceneGeneration.revisedDraft && <p>{consentCopy.text('/source_711193dea267612f9b62c0de')}</p>}
        <pre className="whitespace-pre-wrap">{approval.sceneGeneration.draft}</pre>
      </div>}
      {approval.sceneGeneration.revisedDraft && <div><p>{consentCopy.text('/source_e214612a9b21f876f8448042')}</p>
        <pre className="whitespace-pre-wrap">{approval.sceneGeneration.revisedDraft}</pre>
      </div>}
    </div>}
    {approval.characterDriven && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p className="font-medium">{({
        read: consentCopy.text('/source_7f61608cac9decf72d062416'),
        create: consentCopy.text('/source_e08803d2b2686a3acc929e60'),
        copy: consentCopy.text('/source_f86370c528be244f437b07ed'),
        rename: consentCopy.text('/source_c5c01feaa99068279a47556b'),
        'set-active': consentCopy.text('/source_2390de46aa06e71d46ad1b51'),
        'set-note': consentCopy.text('/source_ae7ca96b3ce356189d7ed6c5'),
        'add-character': consentCopy.text('/source_f9f247b3c1ee73669969cee7'),
        'fill-arc': consentCopy.text('/source_13f1a31098c123c110e519fc'),
        'remove-arc': consentCopy.text('/source_4dd8e78e096dbdf5136f2450'),
        'set-arc': consentCopy.text('/source_f3218acbfcfb42b8dbc49bfb'),
        'remove-plan': consentCopy.text('/source_c8cfadebd28a98f4366cab71'),
        'adopt-volumes': consentCopy.text('/source_b37ce5074d4a028d146c5eb2'),
        generate: consentCopy.text('/source_a02da3183299516fd1481cf7'),
        'candidate-read': consentCopy.text('/source_d2b5a060352ac66964bc2484'),
        'response-read': consentCopy.text('/source_bbbab2eec1d267acda0258c9'),
        'revise-candidate': consentCopy.text('/source_19fc7e7615c98c599ec7bb79'),
        'adopt-candidate': consentCopy.text('/source_c44a42bdf73c9e1050bf5ba6'),
        'reject-candidate': consentCopy.text('/source_ea714234bdd9da31796f9918'),
        'analyze-revision': consentCopy.text('/source_e48bad62fbc162ff33a0a95f'),
        'read-revision': consentCopy.text('/source_88dd31f540895156f3a3a3af'),
        'copy-revision': consentCopy.text('/source_11779d05ea3b8cd4168a70f4'),
        'apply-revision': consentCopy.text('/source_2bfb61b38946036846e5025e'),
        'reject-revision': consentCopy.text('/source_1830c9490e9fc156708c50df'),
      })[approval.characterDriven.action]}{approval.characterDriven.title && ' · ' + approval.characterDriven.title}</p>
      {approval.characterDriven.affected && <ul aria-label={consentCopy.text('/source_450f62e911fe154bcb510c2f')}>
        {approval.characterDriven.affected.map(ref => <li key={`${ref.id}:${ref.title}`}>{ref.title} · #{ref.id}</li>)}
      </ul>}
      {approval.characterDriven.before && <div><p>{consentCopy.text('/source_85d3c862bcbb3c893dc7a44a')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.characterDriven.before, null, 2)}</pre></div>}
      {approval.characterDriven.after && <div><p>{consentCopy.text('/source_118026f0d89543424d6072e6')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.characterDriven.after, null, 2)}</pre></div>}
      {approval.characterDriven.originalText !== undefined && <div><p>{consentCopy.text('/source_878da2a0e389865476f28268')}</p>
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
      {approval.character.originalText !== undefined && <div><p>{consentCopy.text('/source_878da2a0e389865476f28268')}</p>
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
      {approval.storyArc.draft !== undefined && <div><p>{consentCopy.text('/source_711193dea267612f9b62c0de')}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.draft}</pre></div>}
      {approval.storyArc.revisedDraft !== undefined && <div><p>{consentCopy.text('/source_bbf115182ceb9a2cb4dcb454')}</p>
        <pre className="whitespace-pre-wrap">{approval.storyArc.revisedDraft}</pre></div>}
      {approval.storyArc.before && <div><p>{consentCopy.text('/source_d5c91ead0b22cd5aad6314a0')}</p>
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
      {approval.nodeFlow.draft !== undefined && <div><p>{consentCopy.text('/source_711193dea267612f9b62c0de')}</p>
        <pre className="whitespace-pre-wrap">{approval.nodeFlow.draft}</pre></div>}
      {approval.nodeFlow.proposedDraft !== undefined && <div><p>{consentCopy.text('/source_e214612a9b21f876f8448042')}</p>
        <pre className="whitespace-pre-wrap">{approval.nodeFlow.proposedDraft}</pre></div>}
      {approval.nodeFlow.before !== undefined && <div><p>{consentCopy.text('/source_d5c91ead0b22cd5aad6314a0')}</p>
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
      {approval.storyTimeline.before && <div><p>{consentCopy.text('/source_d5c91ead0b22cd5aad6314a0')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyTimeline.before, null, 2)}</pre></div>}
      {approval.storyTimeline.after && <div><p>{consentCopy.text('/source_118026f0d89543424d6072e6')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.storyTimeline.after, null, 2)}</pre></div>}
      {!!approval.storyTimeline.affected?.length && <ul>{approval.storyTimeline.affected.map(item => <li key={`${item.table}:${item.id}`}>
        {item.title || item.table} · #{item.id} · {item.action === 'delete' ? (consentCopy.text('/source_13aa0e381156415f9285ce5f')) : (consentCopy.text('/source_48f5b60b3e09fccbb3233070'))}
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
