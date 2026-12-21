import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { REFERENCE_DUPLICATE_RULE_V1 } from '../../../lib/import/dedup'
import type { PreparedMcpDocument } from '../../../lib/storyforge-mcp/document-import'
import type { McpApproval } from '../../../lib/storyforge-mcp/application'
import { CsvPreviewCardV1, DocxPreviewCardV1 } from '../../system/import/ImportDocOverview'

const STORY_GENERATION_MODE = { expand: ['扩展', 'Expand'], rewrite: ['重写', 'Rewrite'], polish: ['润色', 'Polish'] } as const

const RENAME_ENTITY_KIND = { character: ['角色', 'Character'], location: ['地点', 'Location'], codexEntry: ['词条', 'Codex entry'] } as const

export function AuthorTextReview({ edit, zh }: { edit: NonNullable<McpApproval['authorText']>; zh: boolean }) {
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
      <p>{STORY_GENERATION_MODE[edit.generation.mode][zh ? 0 : 1]}</p>
      {edit.generation.instruction && <pre className="whitespace-pre-wrap">{edit.generation.instruction}</pre>}
      <p>{consentCopy.text('/source_2f83639b99675a3ba93edf47')}</p>
    </div>}
    {edit.candidateDecision && <p>{edit.candidateDecision === 'adopt' ? (consentCopy.text('/source_27f50e426683b702913b2ffe'))
      : (consentCopy.text('/source_45f9820454fcb393c3b58c88'))}</p>}
    {rename && <div className="space-y-1">
      <p>{rename.workTitle} · {RENAME_ENTITY_KIND[rename.target.kind][zh ? 0 : 1]} #{rename.target.id}</p>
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
  add: ['新增节点', 'Add node'], edit: ['修改大纲', 'Edit outline'], move: ['移动章节', 'Move chapter'],
  reorder: ['调整同级顺序', 'Reorder siblings'], remove: ['删除节点及其下级内容', 'Remove node and its descendants'],
  'clear-volume-chapters': ['清空本卷章节', 'Clear chapters in this volume'],
} as const

export function OutlineChangeReview({ outline, zh }: { outline: NonNullable<McpApproval['outline']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p className="font-medium">{OUTLINE_ACTION_TITLES[outline.action][zh ? 0 : 1]}</p>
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
  const consentCopy = useConsentCopy()
  const actions = { add: ['新增场景', 'Add scene'], edit: ['编辑场景', 'Edit scene'], remove: ['删除场景', 'Remove scene'] } as const
  return <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
    <p>{scene.chapterTitle} · {actions[scene.action][zh ? 0 : 1]}{scene.sceneId && <> · {scene.sceneId}</>}</p>
    <p>{consentCopy.text('/source_f88ee7d4b3e5cb287b215bdd')}</p>
    {scene.before && <div><p>{zh ? <SfProjectMessage2 id="/source_60912cb15e307c53f6908a44" /> : 'Current scene'}</p>
      <pre className="whitespace-pre-wrap">{JSON.stringify(scene.before, null, 2)}</pre></div>}
    {scene.after && <div><p>{consentCopy.text('/source_a000e9d3d45763dd79752b4c')}</p>
      <pre className="whitespace-pre-wrap">{JSON.stringify(scene.after, null, 2)}</pre></div>}
  </div>
}

export const LONGFORM_DRAFT_APPROVAL_BUTTONS: Partial<Record<McpApproval['name'], { zh: string; en: string }>> = {
  storyforge_longform_draft_start: { zh: '确认开始写作', en: 'Authorize drafting' },
  storyforge_longform_draft_continue: { zh: '确认继续写作', en: 'Authorize continuation' },
  storyforge_longform_draft_read: { zh: '确认披露初稿原件', en: 'Disclose draft evidence' },
  storyforge_longform_draft_control: { zh: '确认初稿任务操作', en: 'Confirm draft action' },
  storyforge_longform_draft_adopt: { zh: '确认采纳为新卷', en: 'Adopt as a new volume' },
  storyforge_longform_book_start: { zh: '确认开始写全书', en: 'Authorize full-book drafting' },
  storyforge_longform_book_continue: { zh: '确认继续写全书', en: 'Continue the full-book draft' },
  storyforge_longform_book_read: { zh: '确认披露全书原件', en: 'Disclose full-book evidence' },
  storyforge_longform_book_control: { zh: '确认全书任务操作', en: 'Confirm full-book action' },
  storyforge_longform_book_adopt: { zh: '确认采纳全书', en: 'Adopt the full-book draft' },
  storyforge_longform_conversation_read: { zh: '确认披露会谈原件', en: 'Disclose conversation record' },
  storyforge_longform_voice_change: { zh: '确认语音操作', en: 'Confirm voice action' },
  storyforge_longform_voice_transcript_read: { zh: '共享本次识别文字', en: 'Share this transcript' },
  storyforge_chat_player_voice_session_control: { zh: '确认语音操作', en: 'Confirm voice action' },
  storyforge_chat_player_voice_transcript_read: { zh: '共享本次识别文字', en: 'Share this transcript' },
  storyforge_longform_conversation_send: { zh: '确认发送会谈请求', en: 'Send conversation request' },
  storyforge_longform_conversation_summary: { zh: '确认保存需求摘要', en: 'Save the requirements summary' },
  storyforge_longform_conversation_start: { zh: '确认计划并开始', en: 'Approve and start the plan' },
  storyforge_longform_conversation_stop: { zh: '确认停止当前请求', en: 'Stop the current request' },
  storyforge_longform_conversation_resume: { zh: '确认继续原执行', en: 'Continue the original run' },
}

const LONGFORM_DRAFT_CONTROL_LABELS = {
  'pause-after-step': { zh: '本步完成后暂停', en: 'Pause after the current step' },
  'stop-current-request': { zh: '停止等待当前请求', en: 'Stop waiting for the current request' },
  end: { zh: '结束初稿任务', en: 'End the draft' },
}

const LONGFORM_MODEL_LABELS = {
  plan: { zh: '章纲模型', en: 'Outline model' },
  chapter: { zh: '正文模型', en: 'Prose model' },
  foundation: { zh: '全书设定', en: 'Book foundation' },
  volumes: { zh: '全书卷纲', en: 'Volume plan' },
  outline: { zh: '卷内章纲和细纲', en: 'Chapter and scene outlines' },
  prose: { zh: '逐章正文', en: 'Chapter prose' },
  memory: { zh: '章节交接', en: 'Chapter handoffs' },
}

export function LongformDraftApproval({ review, zh }: { review: NonNullable<McpApproval['longformDraft'] | McpApproval['longformBook']>; zh: boolean }) {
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
      {LONGFORM_MODEL_LABELS[model.stage][zh ? 'zh' : 'en']} · {model.model} · {model.destination}
    </p>)}
    {'artifact' in review && review.artifact && <p>{review.artifact.filename} · {review.artifact.size} B</p>}
    {'control' in review && review.control && <p>{LONGFORM_DRAFT_CONTROL_LABELS[review.control][zh ? 'zh' : 'en']}</p>}
    {'candidateHash' in review && review.candidateHash && (book
      ? <p>{consentCopy.text('/source_f19f40b61b8df2c2b82d78cc')}</p>
      : <p>{consentCopy.text('/source_97d64f1d3e8910c6eb69671b')}</p>)}
  </div>
}

const LONGFORM_DISCUSSION_SOURCES = {
  none: { zh: '会谈与作品概况', en: 'Conversation and Work overview' },
  worldview: { zh: '世界观', en: 'Worldview' },
  characters: { zh: '角色资料', en: 'Characters' },
  'story-core': { zh: '故事核心', en: 'Story core' },
}

export function LongformConversationApproval({ review, zh }: { review: NonNullable<McpApproval['longformConversation']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.conversationId == null ? (consentCopy.text('/source_5c2b9d30ab475ebf5d774ae5')) : `${consentCopy.text('/source_cc75b7ea82972891bb5476fc')} #${review.conversationId}`}</p>
    {'text' in review && <p className="max-h-32 overflow-auto whitespace-pre-wrap">{review.text}</p>}
    {'mode' in review && <p>{review.mode === 'plan' ? (zh ? <SfProjectMessage2 id="/source_6f1a5e201448782bdf753703" /> : 'Discussion and planning') : (consentCopy.text('/source_ffc6de3fbbd4ec0ead4f0e0c'))}
      {review.source && <> · {LONGFORM_DISCUSSION_SOURCES[review.source][zh ? 'zh' : 'en']}</>}</p>}
    {'artifact' in review && review.artifact && <p>{review.artifact.filename} · {review.artifact.size} B</p>}
    {'runId' in review && review.runId && <p>{consentCopy.text('/source_51c09a0e0c7c12dff0a2f3b2')} #{review.runId}</p>}
    {'tasks' in review && review.tasks && <ol className="max-h-44 list-decimal overflow-auto pl-6">
      {review.tasks.map((task, index) => <li key={index}><span className="font-medium">{task.skillId}</span> · {task.instruction}</li>)}
    </ol>}
    {'models' in review && review.models?.map(model => <p key={model.category}>{model.model} · {model.destination}</p>)}
  </div>
}

export const LONGFORM_CANDIDATE_BUTTONS = {
  edit: { zh: '确认保存候选修改', en: 'Save the candidate revision' },
  adopt: { zh: '确认采纳候选', en: 'Adopt the candidate' },
  reject: { zh: '确认拒绝候选', en: 'Reject the candidate' },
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
  richtext: { zh: '富文本', en: 'Rich text' },
  preview: { zh: '实时预览', en: 'Live preview' },
  source: { zh: 'Markdown 源码', en: 'Markdown source' },
}

export const CHAPTER_CONTEXT_LABELS = {
  generate: { zh: '生成正文', en: 'Generate prose' },
  continue: { zh: '续写正文', en: 'Continue prose' },
  review: { zh: '评审基础材料', en: 'Review materials' },
}

export const EDITOR_POSITION_LABELS = {
  start: { zh: '将光标移到章首', en: 'Move the caret to the start of the chapter' },
  end: { zh: '将光标移到章末', en: 'Move the caret to the end of the chapter' },
  before: { zh: '将光标移到这段文字前', en: 'Move the caret before this quote' },
  after: { zh: '将光标移到这段文字后', en: 'Move the caret after this quote' },
  select: { zh: '选择下方标出的文字', en: 'Select the marked text below' },
}

export const EDITOR_FORMAT_LABELS = {
  bold: { zh: '切换加粗', en: 'Toggle bold' },
  italic: { zh: '切换斜体', en: 'Toggle italic' },
  strike: { zh: '切换删除线', en: 'Toggle strikethrough' },
  'inline-code': { zh: '切换行内代码', en: 'Toggle inline code' },
  paragraph: { zh: '设为普通段落', en: 'Set as paragraph' },
  heading: { zh: '切换标题级别', en: 'Toggle heading level' },
  'bullet-list': { zh: '切换无序列表', en: 'Toggle bulleted list' },
  'ordered-list': { zh: '切换有序列表', en: 'Toggle numbered list' },
  blockquote: { zh: '切换引用', en: 'Toggle block quote' },
  'code-block': { zh: '切换代码块', en: 'Toggle code block' },
  'horizontal-rule': { zh: '插入分割线', en: 'Insert divider' },
  'hard-break': { zh: '插入段内换行', en: 'Insert line break' },
  'indent-list': { zh: '增加列表缩进', en: 'Indent list item' },
  'outdent-list': { zh: '减少列表缩进', en: 'Outdent list item' },
  'text-color': { zh: '字色', en: 'Text color' },
  'background-color': { zh: '文字背景色', en: 'Text background color' },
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
