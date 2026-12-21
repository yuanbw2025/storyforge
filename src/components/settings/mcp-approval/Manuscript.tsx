import type { LangCode } from '../../../i18n/catalog'
import { readPreparedProjectCopy } from '../../../i18n/project-copy-value'
import { useTranslation } from '../../../i18n'
import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { REFERENCE_DUPLICATE_RULE_V1 } from '../../../lib/import/dedup'
import type { PreparedMcpDocument } from '../../../lib/storyforge-mcp/document-import'
import type { McpApproval } from '../../../lib/storyforge-mcp/application'
import { CsvPreviewCardV1, DocxPreviewCardV1 } from '../../system/import/ImportDocOverview'

const STORY_GENERATION_MODE = { expand: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_312809a248ac997516bc7019'), rewrite: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_79f96fc8c1d719768808982d'), polish: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f7784012e897b531d004a7c4') } as const

const RENAME_ENTITY_KIND = { character: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_dc05d0db78fb1ad51a4751d8'), location: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f26d7488b31d60e97c6f3e50'), codexEntry: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d59f2754b721ab9a45789115') } as const

export function AuthorTextReview({ edit, zh }: { edit: NonNullable<McpApproval['authorText']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  const fields = edit.field ? [edit.field] : edit.fields ?? []
  const rename = edit.entityRename
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    {edit.markdownMode === 'source' && <p>{consentCopy.text('/source_11f8a9d864d3059badbaba14')}</p>}
    {edit.markdownMode === 'reading' && <p>{consentCopy.text('/source_62d4a1090cda8eb2228efbd6')}</p>}
    {edit.markdownMode === 'editing' && <p>{consentCopy.text('/source_3e292b8a759e046f3632d634')}</p>}
    {fields.map(field => <div key={field.label}>
      <p className="font-medium">{field.label}</p>
      <p>{field.currentView ? (zh ? '当前状态' : <SfProjectMessage2 id="/source_04bb0a1ed38b4ff148d37cd8" />) : (zh ? <SfProjectMessage2 id="/source_d5c91ead0b22cd5aad6314a0" /> : 'Saved text')}</p>
      <pre className="whitespace-pre-wrap">{field.value ?? (consentCopy.text('/source_500b710b1d13ff6f1a884f9e'))}</pre>
      {field.remove && <p>{consentCopy.text('/source_a7dad5c5181c7e2d1f332377')}</p>}
      {field.proposed !== undefined && <div>
        <p>{field.currentView ? (consentCopy.text('/source_051b8e8973aa185c3eaa1eb3')) : (consentCopy.text('/source_ce4777781fc09fe80536bf62'))}</p>
        <pre className="whitespace-pre-wrap">{field.proposed || (consentCopy.text('/source_48264f0770b1c43ebc82e4c5'))}</pre>
      </div>}
    </div>)}
    {edit.generation && <div>
      <p>{STORY_GENERATION_MODE[edit.generation.mode](lang)}</p>
      {edit.generation.instruction && <pre className="whitespace-pre-wrap">{edit.generation.instruction}</pre>}
      <p>{consentCopy.text('/source_2f83639b99675a3ba93edf47')}</p>
    </div>}
    {edit.candidateDecision && <p>{edit.candidateDecision === 'adopt' ? (consentCopy.text('/source_27f50e426683b702913b2ffe'))
      : (consentCopy.text('/source_45f9820454fcb393c3b58c88'))}</p>}
    {rename && <div className="space-y-1">
      <p>{rename.workTitle} · {RENAME_ENTITY_KIND[rename.target.kind](lang)} #{rename.target.id}</p>
      <p>{rename.oldName} → {rename.newName}</p>
      {rename.impact && <>
        <p>{zh ? `正文命中 ${rename.impact.chapterReplacementCount} 处` : `${rename.impact.chapterReplacementCount} manuscript matches`}</p>
        <ul>{rename.impact.structuredCounts.map(item => <li key={item.label}>{item.label} · {item.count}</li>)}</ul>
        {!!rename.impact.manualReview.length && <details>
          <summary>{zh ? `需人工复核 ${rename.impact.manualReview.length} 条` : `${rename.impact.manualReview.length} items need manual review`}</summary>
          <ul>{rename.impact.manualReview.map(item => <li key={item.source + item.label + item.detail}>{item.source} · {item.label} · {item.detail}</li>)}</ul>
        </details>}
        {rename.impact.warnings.map(warning => <p key={warning}>{warning}</p>)}
      </>}
    </div>}
    {edit.query !== undefined && <dl className="space-y-1">
      <div><dt className="inline font-medium">{zh ? <SfProjectMessage2 id="/source_30765909b56c8b784a352ffe" /> : 'Find'} · </dt><dd className="inline whitespace-pre-wrap">{edit.query}</dd></div>
      {edit.replacement !== undefined && <div><dt className="inline font-medium">{zh ? <SfProjectMessage2 id="/source_94cd111fd9c51ce9d379bb69" /> : 'Replace with'} · </dt>
        <dd className="inline whitespace-pre-wrap">{edit.replacement || (consentCopy.text('/source_07c6b7df93200b1827e23480'))}</dd></div>}
      <div><dt className="inline font-medium">{zh ? <SfProjectMessage2 id="/source_c1ef0406bbcdc2c335c112d3" /> : 'Scope'} · </dt>
        <dd className="inline">{edit.manuscript
          ? <>{edit.manuscript.workTitle} · {edit.manuscript.kind === 'book' ? (zh ? <SfProjectMessage2 id="/source_dfa682163b6370edafb3aa99" /> : 'Entire manuscript') : edit.manuscript.chapterTitle}
            {edit.manuscript.kind === 'occurrence' && (zh ? ` · 第 ${edit.manuscript.occurrenceIndex + 1} 处命中`
              : ` · Match ${edit.manuscript.occurrenceIndex + 1}`)}</>
          : edit.targets?.join(' · ')}{edit.worldGroupName && <> · {edit.worldGroupName}</>}</dd></div>
      {edit.caseSensitive && <div>{zh ? <SfProjectMessage2 id="/source_0e5868a77dd0344c6a319370" /> : 'Case sensitive'}</div>}
      {edit.wholeWord && <div>{zh ? <SfProjectMessage2 id="/source_6e455e346c96c31cf3f157ff" /> : 'Whole words'}</div>}
      {edit.useRegex && <div>{zh ? '正则匹配' : <SfProjectMessage2 id="/source_1f2e45cfcede40ea2650e4f5" />}</div>}
    </dl>}
    {edit.unchanged && <p>{consentCopy.text('/source_2fe52e726401b0112f7c4080')}</p>}
    {edit.comparePolish && <div>
      <p>{consentCopy.text('/source_41582132813ca16b566d0f95')}</p>
      {edit.comparePolish.warnings.length > 0 && <ul className="mt-1 list-disc space-y-1 pl-4">
        {edit.comparePolish.warnings.map(({ quote, reason }, index) => <li key={index}>{quote} · {reason}</li>)}
      </ul>}
    </div>}
    {rename?.snapshotId ? <p>{zh ? `按原快照 #${rename.snapshotId} 恢复以下字段。相关字段或引用变化时，应用会保留后续编辑。`
      : `Restore the fields below from snapshot #${rename.snapshotId}. StoryForge preserves later edits if the fields or references have changed.`}</p>
      : edit.replacementUndo ? <p>{zh ? `按原快照 #${edit.replacementUndo.snapshotId} 恢复以下字段。替换后相关字段发生变化时，应用会停止撤销。`
      : `Restore the fields below from the original replacement receipt for snapshot #${edit.replacementUndo.snapshotId}. StoryForge stops if an affected field has changed.`}</p>
      : edit.changes && <p>{consentCopy.text('/source_6182d0b38be20b58dbbc91ff')}</p>}
    {edit.changes?.map((change, index) => <details key={change.target + ':' + change.id} open={index === 0}>
      <summary>{change.label} · {change.fields.join(' · ')}</summary>
      <div className="grid gap-2 sm:grid-cols-2">
        <div><p>{zh ? <SfProjectMessage2 id="/source_df492b6fdd3b8de31d32f97f" /> : 'Current text'}</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(change.before, null, 2)}</pre></div>
        <div><p>{consentCopy.text('/source_ce4777781fc09fe80536bf62')}</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(change.after, null, 2)}</pre></div>
      </div>
    </details>)}
    {!!edit.protectedNames?.length && <ul>{edit.protectedNames.map(name => <li key={name}>{name}</li>)}</ul>}
  </div>
}

const OUTLINE_ACTION_TITLES = {
  add: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5aea742a11943b953aa5d6fb'), edit: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_689f82e96eeaa6925ea34d0b'), move: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_996e811debd0a9d797baf71e'),
  reorder: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_0088fe6355753ebee865f79a'), remove: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ec8198f87bafde36fd2fd55f'),
  'clear-volume-chapters': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1b7846e650dd3572e2977217'),
} as const

export function OutlineChangeReview({ outline, zh }: { outline: NonNullable<McpApproval['outline']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{OUTLINE_ACTION_TITLES[outline.action](lang)}</p>
    <p>{consentCopy.text('/source_861ad3124e2a8b7be1e93abc')}</p>
    {outline.volume && <p>{consentCopy.text('/source_a76b71b09dcd35e680a23483')} · {outline.volume.title} · #{outline.volume.nodeId}</p>}
    {outline.parent && <p>{consentCopy.text('/source_dd358c4636524a3850edcea0')} · {outline.parent}</p>}
    {outline.worldGroup && <p>{zh ? <SfProjectMessage2 id="/source_5558b33b1d0f006313f90730" /> : 'World group'} · {outline.worldGroup}</p>}
    {outline.position !== undefined && <p>{consentCopy.text('/source_31e3578a3eb9a254162be3ee')} · {outline.position + 1}</p>}
    {outline.chapterCount !== undefined && <p>
      {consentCopy.text('/source_273a78df2708c4de9b5c6dd0')} · {outline.chapterCount} / {outline.detailedOutlineCount}
    </p>}
    {!!outline.entries.length && <ol className="list-decimal pl-5">
      {outline.entries.map(entry => <li key={entry.nodeId}>{entry.title} · #{entry.nodeId}</li>)}
    </ol>}
    {outline.before && <div><p>{consentCopy.text('/source_ddff8c17e6749b24a63aa56b')}</p>
      <p className="font-medium">{outline.before.title}</p><pre className="whitespace-pre-wrap">{outline.before.summary}</pre>
    </div>}
    {outline.after && <div><p>{consentCopy.text('/source_c26a8933701513f8fc7d160e')}</p>
      <p className="font-medium">{outline.after.title}</p><pre className="whitespace-pre-wrap">{outline.after.summary}</pre>
    </div>}
  </div>
}

export function DetailedSceneChangeReview({ scene, zh }: { scene: NonNullable<McpApproval['detailedScene']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  const actions = { add: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_4625e09fb88ce1623f96067f'), edit: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_594ba2446dfc02494cb8a322'), remove: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_416f3ff63209a5aaed44a167') } as const
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p>{scene.chapterTitle} · {actions[scene.action](lang)}{scene.sceneId && <> · {scene.sceneId}</>}</p>
    <p>{consentCopy.text('/source_f88ee7d4b3e5cb287b215bdd')}</p>
    {scene.before && <div><p>{zh ? <SfProjectMessage2 id="/source_60912cb15e307c53f6908a44" /> : 'Current scene'}</p>
      <pre className="whitespace-pre-wrap">{JSON.stringify(scene.before, null, 2)}</pre></div>}
    {scene.after && <div><p>{consentCopy.text('/source_a000e9d3d45763dd79752b4c')}</p>
      <pre className="whitespace-pre-wrap">{JSON.stringify(scene.after, null, 2)}</pre></div>}
  </div>
}

export const LONGFORM_DRAFT_APPROVAL_BUTTONS: Partial<Record<McpApproval['name'], (locale: LangCode) => string>> = {
  storyforge_longform_draft_start: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2527bec7cb799dc74ea80326'),
  storyforge_longform_draft_continue: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6a42934d7594f9bf5c7c7f07'),
  storyforge_longform_draft_read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_885ab86cffe7d1a704eff6f1'),
  storyforge_longform_draft_control: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5740780dc2e9681fb12a1fd6'),
  storyforge_longform_draft_adopt: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_28a0454a170910546df77b67'),
  storyforge_longform_book_start: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5f86fe9101da688119fe52f7'),
  storyforge_longform_book_continue: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_06465b83b55907a8e5cf1b9c'),
  storyforge_longform_book_read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_3be05edd3b210cab053bdf4e'),
  storyforge_longform_book_control: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1e42e5a1dead604c02ab79a7'),
  storyforge_longform_book_adopt: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_0512f3347bdfa4f23e869121'),
  storyforge_longform_conversation_read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_eb70a08bfaee3b3d1e0f58e0'),
  storyforge_longform_voice_change: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_81de08981c7140bb7201c962'),
  storyforge_longform_voice_transcript_read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_c10c783cd3aadc2b95f5a86e'),
  storyforge_chat_player_voice_session_control: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_81de08981c7140bb7201c962'),
  storyforge_chat_player_voice_transcript_read: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_c10c783cd3aadc2b95f5a86e'),
  storyforge_longform_conversation_send: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_b2a234cd4ac1d62f2661008c'),
  storyforge_longform_conversation_summary: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f30b9311cddcd3b6f52e4a92'),
  storyforge_longform_conversation_start: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_45e01607366105161ea9d5bf'),
  storyforge_longform_conversation_stop: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_fb6886d0878510f852d5770a'),
  storyforge_longform_conversation_resume: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_be78be44a27c3d59105ba0c3'),
}

const LONGFORM_DRAFT_CONTROL_LABELS = {
  'pause-after-step': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_cc6059dda5e4e0d5005a38aa'),
  'stop-current-request': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6a428da7f645a79509cde683'),
  end: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_9d56c951ff578154e2f82b68'),
}

const LONGFORM_MODEL_LABELS = {
  plan: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_21033f7c9d8f63ecbdc83b67'),
  chapter: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a02131a4bf001e4f03a5e1b4'),
  foundation: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_0cd713c9123d761745e02feb'),
  volumes: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_f027d599106c796a36908493'),
  outline: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_4f88b2ff9f2b46fd548d1f0e'),
  prose: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_9274707214c93de23d1c85bf'),
  memory: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1cf9a7396f0472d275a31c85'),
}

export function LongformDraftApproval({ review, zh }: { review: NonNullable<McpApproval['longformDraft'] | McpApproval['longformBook']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  const book = 'targetWords' in review ? review : undefined
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{'runId' in review && review.runId != null && <>{consentCopy.text('/source_5d4e3c67d9cd2b3949f417d1')} {review.runId} · </>}
      {review.chapterCount} {zh ? <SfProjectMessage2 id="/source_bbcee9b8bc257bb34248d1bb" /> : 'chapters'}
      {'readyCount' in review && review.readyCount != null && <> · {zh ? '已完成' : <SfProjectMessage2 id="/source_287a0ccae820588a489070eb" />} {review.readyCount}</>}
      {'wordsPerChapter' in review && review.wordsPerChapter != null && <> · {consentCopy.text('/source_1697968b504c744dc9822256')} {review.wordsPerChapter}</>}
    </p>
    {book && <p>{book.volumeCount} {zh ? <SfProjectMessage2 id="/source_eb14af94a71d5341116e918e" /> : 'volumes'} · {consentCopy.text('/source_92e6494dd68fcf8b980e4019')} {book.targetWords.toLocaleString()}
      {'savedWords' in book && <> · {zh ? '已校验' : <SfProjectMessage2 id="/source_f81a24e054a8f6627be46123" />} {book.savedWords.toLocaleString()}</>}</p>}
    {review.conversationId != null && <p>{consentCopy.text('/source_f0ef7e963ba2330f29f12c00')} {review.conversationId}</p>}
    {'plannedCalls' in review && review.plannedCalls != null && <p>{consentCopy.text('/source_11b6f325a33e49ff39a29989')} {review.plannedCalls}
      {' · '}{consentCopy.text('/source_e86b58f34d94c59cad9e5ae5')} {review.maxModelCalls}</p>}
    {'instruction' in review && review.instruction && <p className="max-h-32 overflow-auto whitespace-pre-wrap">{review.instruction}</p>}
    {'models' in review && review.models?.map(model => <p key={model.stage}>
      {LONGFORM_MODEL_LABELS[model.stage](lang)} · {model.model} · {model.destination}
    </p>)}
    {'artifact' in review && review.artifact && <p>{review.artifact.filename} · {review.artifact.size} B</p>}
    {'control' in review && review.control && <p>{LONGFORM_DRAFT_CONTROL_LABELS[review.control](lang)}</p>}
    {'candidateHash' in review && review.candidateHash && (book
      ? <p>{consentCopy.text('/source_f19f40b61b8df2c2b82d78cc')}</p>
      : <p>{consentCopy.text('/source_97d64f1d3e8910c6eb69671b')}</p>)}
  </div>
}

const LONGFORM_DISCUSSION_SOURCES = {
  none: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_7753cd30dd9a8bec9e4882d3'),
  worldview: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5fe0576d381dde2efb8c0ceb'),
  characters: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_378a060168c110528a26b733'),
  'story-core': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a4a58c9540e37de957ee30d4'),
}

export function LongformConversationApproval({ review, zh }: { review: NonNullable<McpApproval['longformConversation']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.conversationId == null ? (consentCopy.text('/source_5c2b9d30ab475ebf5d774ae5')) : `${consentCopy.text('/source_cc75b7ea82972891bb5476fc')} #${review.conversationId}`}</p>
    {'text' in review && <p className="max-h-32 overflow-auto whitespace-pre-wrap">{review.text}</p>}
    {'mode' in review && <p>{review.mode === 'plan' ? (zh ? <SfProjectMessage2 id="/source_6f1a5e201448782bdf753703" /> : 'Discussion and planning') : (consentCopy.text('/source_ffc6de3fbbd4ec0ead4f0e0c'))}
      {review.source && <> · {LONGFORM_DISCUSSION_SOURCES[review.source](lang)}</>}</p>}
    {'artifact' in review && review.artifact && <p>{review.artifact.filename} · {review.artifact.size} B</p>}
    {'runId' in review && review.runId && <p>{consentCopy.text('/source_51c09a0e0c7c12dff0a2f3b2')} #{review.runId}</p>}
    {'tasks' in review && review.tasks && <ol className="max-h-44 list-decimal overflow-auto pl-6">
      {review.tasks.map((task, index) => <li key={index}><span className="font-medium">{task.skillId}</span> · {task.instruction}</li>)}
    </ol>}
    {'models' in review && review.models?.map(model => <p key={model.category}>{model.model} · {model.destination}</p>)}
  </div>
}

export const LONGFORM_CANDIDATE_BUTTONS = {
  edit: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_13b8064b78d430a9ae0b63bc'),
  adopt: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_727156ab0dd927c2af1d85de'),
  reject: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_263ab8e31da0d660626fdd1b'),
}

export function LongformCandidateApproval({ review }: { review: NonNullable<McpApproval['longformCandidate']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  return <div className="mt-2 space-y-2 break-words text-sm">
    <p>{review.label} · {review.skillId}</p>
    <p><SfProjectMessage id="/source_a2344135aa5b4002beaa8741" params={{p0: review.runId}} /> · <SfProjectMessage2 id="/source_81a94c80a57b05213ab735d0" /> #{review.candidateEventId}</p>
    {review.action === 'adopt' && <p>{consentCopy.text('/source_c79bbd2f95233dc1d1feea6a')}</p>}
    {review.reason && <p>{review.reason}</p>}
    <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{review.text}</pre>
  </div>
}

export const EDITOR_MODE_LABELS = {
  richtext: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8a3aa1bb105094c9effafa12'),
  preview: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_61bb35fe5bf6412c42ec762d'),
  source: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_3bb1fb1b2619641ee57a7574'),
}

export const CHAPTER_CONTEXT_LABELS = {
  generate: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8e42d1b16393d76a3cfcc9f0'),
  continue: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a8801067049db1f48e42b97b'),
  review: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_95a4cb58410974fdace37a94'),
}

export const EDITOR_POSITION_LABELS = {
  start: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5123f175f574d8cbf7b465a0'),
  end: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a6e5b560a655f4ef6219b807'),
  before: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_b159243f17f83f63af28c25a'),
  after: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_754d8b6d0b12ac75b0ede899'),
  select: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_590bd2f5ac2e642e40bc6781'),
}

export const EDITOR_FORMAT_LABELS = {
  bold: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_afce0b635d5821dc41748075'),
  italic: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2b30305ffeb5661e3e344836'),
  strike: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8e0f4faec83607c0b6b90843'),
  'inline-code': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_2fe0e3a311fbbaed9c02062d'),
  paragraph: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_97326cb503019648fc7f89ab'),
  heading: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a003b408d0a420d5f7505c29'),
  'bullet-list': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_b9b6532492aece6adcfc2886'),
  'ordered-list': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a7ecd7db12f1621db06aff78'),
  blockquote: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1a8c093d8e6853b0ced5e6f3'),
  'code-block': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_8fcf87269e4a31311c6e1376'),
  'horizontal-rule': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_c9d0c15cb33a56932aea7738'),
  'hard-break': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_24609081957c5cb104b4dc39'),
  'indent-list': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d460f7be4da413302ed04b28'),
  'outdent-list': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_5d3f6d88260ce523aea2a534'),
  'text-color': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_e934475a22771b45ea4509db'),
  'background-color': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_cdb1f7fb74640817d05e0f37'),
}

export function CharacterReferenceList({ records, zh }: { records: NonNullable<NonNullable<McpApproval['character']>['affected']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  return <ul>{records.map(item => <li key={item.table + ':' + item.id}>
    {item.action && (item.action === 'delete' ? (zh ? <SfProjectMessage2 id="/source_8b419ccfd7946b7829bd38fb" /> : 'Remove') : (consentCopy.text('/source_48f5b60b3e09fccbb3233070')))}
    {item.action && ' · '}{item.table} · #{item.id}{item.title && ' · ' + item.title}
    {!!item.fields?.length && ' · ' + item.fields.join('、')}
  </li>)}</ul>
}

export function DocumentImportSourceReview({ review, zh }: { review: PreparedMcpDocument['review']; zh: boolean }) {
  const consentCopy = useConsentCopy()
  const { csvGrid, docxStructure, volumes, matches } = review
  return <>
    {csvGrid && <CsvPreviewCardV1 grid={csvGrid} />}
    {docxStructure && <DocxPreviewCardV1 structure={docxStructure} />}
    {volumes && (volumes.hasVolumes || volumes.totalChapters > 0) && <details>
      <summary>{consentCopy.text('/source_df97a8abeb3308781dee76f0')} · {volumes.totalVolumes} {zh ? <SfProjectMessage2 id="/source_eb14af94a71d5341116e918e" /> : 'volumes'} · {volumes.totalChapters} {zh ? <SfProjectMessage2 id="/source_bbcee9b8bc257bb34248d1bb" /> : 'chapters'}</summary>
      <ul className="my-1 max-h-48 overflow-auto pl-4">
        {volumes.orphanChapters.map(chapter => <li key={chapter.offset}>{chapter.title}</li>)}
        {volumes.volumes.map(volume => <li key={volume.offset}>{volume.title}
          <ul className="pl-4">{volume.chapters.map(chapter => <li key={chapter.offset}>{chapter.title}</li>)}</ul>
        </li>)}
      </ul>
    </details>}
    {!!matches?.rows.length && <div role="status" className="mt-2 rounded border border-warning/30 bg-warning/10 p-2">
      {matches.kind === 'reference' ? <>
        <p className="font-medium">{consentCopy.text('/source_c792277ebbfeb13b25f0643f')} · {matches.rows.length}</p>
        <ul className="my-1 max-h-40 overflow-auto">
          {matches.rows.map((row, index) => <li key={row.existingId ?? index}>
            {row.reason === 'same-file' ? (consentCopy.text('/source_521bad34713f46ff9ee84340')) : (consentCopy.text('/source_f3f78e86ef14f1c3415e35ff'))} · {row.existingTitle}
          </li>)}
        </ul>
        <p>{zh ? REFERENCE_DUPLICATE_RULE_V1 : 'Confirm only if you want to import another copy.'}</p>
      </> : <>
        <p className="font-medium">{consentCopy.text('/source_9095695a97f53136372f7710')} · {matches.rows.length}</p>
        <ul className="my-1 max-h-40 overflow-auto">
          {matches.rows.map((row, index) => <li key={index}>{row.incomingName}</li>)}
        </ul>
        <p>{consentCopy.text('/source_b831fb802b39c0665e176ba9')}</p>
      </>}
    </div>}
  </>
}
