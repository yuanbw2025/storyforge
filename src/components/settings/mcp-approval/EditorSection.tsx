import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../../i18n/project-copy-react"
import { PROVIDER_PRESETS } from '../../../lib/types'
import { ADAPTATION_PRODUCTS } from './labels'
import {
  AuthorTextReview, OutlineChangeReview, DetailedSceneChangeReview, EDITOR_MODE_LABELS,
  CHAPTER_CONTEXT_LABELS, EDITOR_POSITION_LABELS, EDITOR_FORMAT_LABELS,
} from './Manuscript'
import type { ApprovalView } from './use-approval'

export function EditorSection({
  approval, zh, chapterContext, editorPosition, editorInsertion, editorFormat, connectionEdit,
  modelConnectionDraft, setModelConnectionDraft, archivingDocument, choosingDocument,
  restoringDocumentOriginal,
}: ApprovalView['editor']) {
  const sfProjectCopy = useSfProjectCopy()

  return <>
    {approval.comparisonClipboard && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.comparisonClipboard.label}</p>
      <p>{approval.comparisonClipboard.side === 'original'
        ? (zh ? '复制完整原文' : 'Copy the entire original')
        : (zh ? '复制完整候选正文' : 'Copy the entire candidate')} · {approval.comparisonClipboard.bytes.toLocaleString()} <SfProjectMessage id="/source_277089d91c0bdf4f2e6862ba" /></p>
    </div>}
    {approval.liveEditor && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.liveEditor.title} · {EDITOR_MODE_LABELS[approval.liveEditor.mode][zh ? 'zh' : 'en']}</p>
      {chapterContext ? <>
        <p>{CHAPTER_CONTEXT_LABELS[chapterContext.operation][zh ? 'zh' : 'en']} · {zh
          ? `包含 ${chapterContext.packet.sourceRefs.length} 条来源引用`
          : `${chapterContext.packet.sourceRefs.length} source references`}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '将共享的上下文原文' : 'Context text to share'}>{chapterContext.packet.content}</pre>
      </> : approval.liveEditor.targetMode ? <>
        <p>{zh ? '切换到' : 'Switch to'} · {EDITOR_MODE_LABELS[approval.liveEditor.targetMode][zh ? 'zh' : 'en']}</p>
        <p>{zh ? '先保存当前章节草稿，再切换此窗口的编辑模式。' : 'Save the current chapter draft before changing the editor mode in this window.'}</p>
        {(approval.liveEditor.mode === 'richtext' || approval.liveEditor.targetMode === 'richtext') &&
          <p>{zh ? '在富文本与 Markdown 之间切换会开始新的撤销历史。'
            : 'Switching between rich text and Markdown starts a new undo history.'}</p>}
      </> : editorPosition ? <>
        <p>{editorPosition.kind === 'chapter' && editorPosition.placement === 'select'
          ? (zh ? '选择整章正文' : 'Select the entire chapter')
          : EDITOR_POSITION_LABELS[editorPosition.placement][zh ? 'zh' : 'en']}</p>
        {editorPosition.quote && <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '定位的原文' : 'Quote location'}>{editorPosition.quote.before}<mark
            className="bg-accent/20 text-text-primary">{editorPosition.quote.text}</mark>{editorPosition.quote.after}</pre>}
      </> : editorInsertion ? <>
        <p>{approval.liveEditor.mode === 'richtext' ? (zh ? '在光标处插入纯文本' : 'Insert plain text at the caret')
          : (zh ? '在光标处插入 Markdown' : 'Insert Markdown at the caret')}</p>
        <pre className="whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '光标位置' : 'Caret location'}>{editorInsertion.before}<span className="font-bold text-accent"
            aria-label={zh ? '光标' : 'Caret'}>│</span>{editorInsertion.after}</pre>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '将插入的文字' : 'Text to insert'}>{editorInsertion.text}</pre>
      </> : editorFormat ? <>
        <p>{EDITOR_FORMAT_LABELS[editorFormat.command.kind][zh ? 'zh' : 'en']}
          {editorFormat.command.kind === 'heading' && <> · H{editorFormat.command.level}</>}
          {'color' in editorFormat.command && <> · {editorFormat.command.color === null
            ? (zh ? <SfProjectMessage id="/source_f3de6398b1c81c67417e9b78" /> : 'Clear')
            : <><span aria-hidden="true" className="inline-block size-3 rounded border border-border"
              style={{ backgroundColor: editorFormat.command.color }} /> <code>{editorFormat.command.color}</code></>}</>}
        </p>
        <p>{editorFormat.target === 'selection' ? (zh ? '当前选中文字' : 'Current text selection')
          : (zh ? '当前段落范围' : 'Current paragraph range')}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={zh ? '排版作用范围' : 'Formatting scope'}>{editorFormat.text || (zh ? '空段落' : 'Empty paragraph')}</pre>
        {editorFormat.replacesText && <p>{zh ? '插入操作会替换选中的文字。' : 'Insertion replaces the selected text.'}</p>}
      </> : approval.liveEditor.selection ? <>
        <p>{approval.liveEditor.saved ? (zh ? '已保存正文的选区' : 'Selection from the saved chapter') : (zh ? '编辑中草稿的选区' : 'Selection from the live draft')}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={approval.liveEditor.action === 'replace' ? (zh ? '将替换的原文' : 'Original text to replace')
            : (zh ? '将共享的选中文字' : 'Selected text to share')}>{approval.liveEditor.selection.text}</pre>
        {approval.liveEditor.replacement !== undefined && <>
          <p>{approval.liveEditor.replacement === '' ? (zh ? '删除这段选中的正文。' : 'Delete the selected text.')
            : approval.liveEditor.mode === 'richtext' ? (zh ? '以纯文本替换' : 'Replace with plain text')
            : (zh ? '以 Markdown 替换' : 'Replace with Markdown')}</p>
          {approval.liveEditor.replacement !== '' && <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
            aria-label={zh ? sfProjectCopy.text("/source_94cd111fd9c51ce9d379bb69") : 'Replacement text'}>{approval.liveEditor.replacement}</pre>}
        </>}
      </> : <p>{approval.liveEditor.action === 'undo'
        ? (zh ? '在当前编辑器撤销一步，结果进入正文的自动保存流程。' : 'Undo one step in this editor. The chapter’s normal autosave handles the result.')
        : (zh ? '在当前编辑器重做一步，结果进入正文的自动保存流程。' : 'Redo one step in this editor. The chapter’s normal autosave handles the result.')}</p>}
    </div>}
    {approval.usageClear && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.usageClear.target.kind === 'device' ? (zh ? '本机此浏览器配置的全部消耗记录' : 'All usage records in this browser profile')
        : `${approval.usageClear.title ?? (zh ? '所选本机工作区' : 'Selected local workspace')} · ${approval.usageClear.target.workspaceUid}`}</p>
      <p>{zh ? `将清空 ${approval.usageClear.recordCount.toLocaleString()} 条消耗记录。此操作不可撤销。`
        : `${approval.usageClear.recordCount.toLocaleString()} usage records will be cleared. This action cannot be undone.`}</p>
    </div>}
    {connectionEdit && modelConnectionDraft && <div className="mt-3 grid gap-2 text-sm">
      <label className="grid gap-1">
        {zh ? '模型服务提供商' : 'Model provider'}
        <select value={modelConnectionDraft.provider} onChange={event => {
          const provider = connectionEdit.providers.find(option => option === event.target.value)
          if (!provider) return
          const defaults = PROVIDER_PRESETS[provider]
          setModelConnectionDraft({ provider, baseUrl: defaults?.baseUrl ?? '', model: defaults?.model ?? '',
            credential: 'keep', apiKey: '' })
        }}>
          {connectionEdit.providers.map(provider => <option key={provider} value={provider}>{provider}</option>)}
        </select>
      </label>
      {modelConnectionDraft.provider !== 'codex' && <label className="grid gap-1">
        {zh ? '模型服务地址' : 'Service base URL'}
        <input value={modelConnectionDraft.baseUrl} autoComplete="off" spellCheck={false} onChange={event =>
          setModelConnectionDraft({ ...modelConnectionDraft, baseUrl: event.target.value })} />
      </label>}
      <label className="grid gap-1">
        {zh ? '模型标识' : 'Model identifier'}
        <input value={modelConnectionDraft.model} autoComplete="off" spellCheck={false} onChange={event =>
          setModelConnectionDraft({ ...modelConnectionDraft, model: event.target.value })} />
      </label>
      {modelConnectionDraft.provider !== 'codex' && <label className="grid gap-1">
        {zh ? '连接密钥' : 'Connection credential'}
        <select value={modelConnectionDraft.credential} onChange={event => {
          const credential = event.target.value
          if (credential === 'keep' || credential === 'replace' || credential === 'clear') {
            setModelConnectionDraft({ ...modelConnectionDraft, credential, apiKey: '' })
          }
        }}>
          <option value="keep">{zh ? '沿用匹配此连接的密钥' : 'Keep the credential if it matches this connection'}</option>
          <option value="replace">{zh ? '填写新密钥' : 'Enter a new credential'}</option>
          <option value="clear">{zh ? '清空密钥' : 'Clear the credential'}</option>
        </select>
        {connectionEdit.hasKey && modelConnectionDraft.credential === 'keep' && <span>{zh
          ? '更换到其他连接后需配置该连接的密钥。' : 'A different connection needs its own credential.'}</span>}
      </label>}
      {modelConnectionDraft.provider !== 'codex' && modelConnectionDraft.credential === 'replace' && <label className="grid gap-1">
        {zh ? '新密钥，仅在本机填写' : 'New credential, entered locally'}
        <input type="password" value={modelConnectionDraft.apiKey} autoComplete="off" onChange={event =>
          setModelConnectionDraft({ ...modelConnectionDraft, apiKey: event.target.value })} />
      </label>}
    </div>}
    {approval.importedAdaptation && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{zh ? ADAPTATION_PRODUCTS[approval.importedAdaptation.target.medium] : approval.importedAdaptation.target.medium}
        {' · '}{approval.importedAdaptation.title}</p>
      <p>{approval.importedAdaptation.sourceTitle ?? (approval.importedAdaptation.title + ' · 原作')}</p>
      <details>
        <summary>{zh ? '核对改编目标' : 'Review adaptation settings'}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.importedAdaptation.target.targetSpec, null, 2)}</pre>
      </details>
      {approval.importedAdaptation.original && <details>
        <summary>{zh ? '核对原作正文' : 'Review the original manuscript'}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.importedAdaptation.original.text}</pre>
      </details>}
    </div>}
    {approval.adaptation && <div className="mt-2 max-h-56 space-y-1 overflow-auto break-words text-sm">
      <p>{zh ? ADAPTATION_PRODUCTS[approval.adaptation.medium] : approval.adaptation.medium}
        {approval.adaptation.title && <> · {approval.adaptation.title}</>}</p>
      <p>{approval.adaptation.unitCount} {zh ? '个来源单元' : 'source units'}
        {approval.adaptation.writtenChapterCount !== undefined && <> · {approval.adaptation.writtenChapterCount} {zh ? '个有正文的章节' : 'chapters with text'}</>}</p>
      <ul>{approval.adaptation.labels.map((label, index) => <li key={index}>{label}</li>)}</ul>
      <p className="break-all">{zh ? '来源校验' : 'Source hash'} <code>{approval.adaptation.hash}</code></p>
      {approval.adaptation.targetSpec && <details>
        <summary>{zh ? '查看实际改编设置' : 'View adaptation settings'}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.adaptation.targetSpec, null, 2)}</pre>
      </details>}
    </div>}
    {approval.document && <div className="mt-2 space-y-1 break-words text-sm">
      {approval.document.filename && <p>{approval.document.filename}</p>}
      {archivingDocument ? <p>{zh ? '原件将存档在当前作品' : 'The original stays in this work’s local archive'}</p>
        : approval.document.target && <p>{approval.document.target === 'reference'
        ? (zh ? '当前作品的项目参考' : 'Reference in the current work')
        : (zh ? '当前作品与世界' : 'Current work and world')}
      {approval.document.worldGroupName && <> · {approval.document.worldGroupName}</>}
      {approval.document.depth && <> · {zh ? (approval.document.depth === 'deep' ? '深度分析' : '浅层分析') : approval.document.depth}</>}</p>}
      {approval.document.chunkIndex !== undefined && <p>{zh ? '分块' : 'Chunk'} {approval.document.chunkIndex + 1}
        {approval.document.charCount != null && <> · {approval.document.charCount.toLocaleString()} {zh ? <SfProjectMessage id="/source_556c52be5c7e6ebbfd76bedd" /> : 'characters'}</>}</p>}
      {choosingDocument && !archivingDocument && <p>{approval.document.manualChunkChars === undefined
        ? (zh ? <SfProjectMessage id="/source_862c53e4aa7d0063b95ba57a" /> : 'Automatic chunking')
        : (zh ? `手动分块，每块目标 ${approval.document.manualChunkChars.toLocaleString()} 字符`
          : `Manual chunking, aiming for ${approval.document.manualChunkChars.toLocaleString()} characters per chunk`)}</p>}
      {restoringDocumentOriginal && <p>{zh
        ? '确认后将原件存回这个导入会话。'
        : 'Restore the original file to this import session.'}</p>}
      {approval.document.hash && <p className="break-all">SHA-256 <code>{approval.document.hash}</code></p>}
      {approval.name === 'storyforge_document_import_parse_next' && <p>{zh
        ? '应用会将这个原文分块发送给所列模型，可能产生费用。结果会保留为待采纳的候选。'
        : 'The listed model receives this source chunk and may incur charges. The result awaits adoption.'}</p>}
      {approval.document.hasReviewedEdits && <p>{zh
        ? '本次确认会保存预览中的修订内容。词条候选保留原有出处，等导入完成后单独审查。'
        : 'This approval saves the edited result shown below. Setting entries keep their original evidence for a separate review when the import finishes.'}</p>}
      {approval.name === 'storyforge_document_import_reference_analysis_start' && <p>{approval.document.depth === 'deep'
        ? (zh ? '原生深层分析会把原分块发送给所列模型。结果等待另行激活。' : 'Deep analysis sends the original chunks to the listed model. Activation requires a separate decision.')
        : (zh ? '沿用已确认的写作技法。如果产出分析，项目参考会激活这个浅层版本。' : 'The app uses the reviewed techniques and activates the shallow version when analysis is available.')}</p>}
      {approval.name === 'storyforge_document_import_apply_to_project' && <p>{zh
        ? '将预览中的世界观、角色与大纲按原生导入规则写入目标设定库。'
        : 'StoryForge applies the reviewed setting, characters and outline to this destination through the native importer.'}</p>}
      {approval.name === 'storyforge_document_import_codex_review' && <p>{zh
        ? '向连接客户端披露此报告的词条候选、支持引文、可用分类及同名匹配。'
        : 'Share the report’s proposed entries, supporting quotes, categories, and same-name matches with the connected client.'}</p>}
      {approval.name === 'storyforge_document_import_codex_adopt' && <p>{zh
        ? '将列出的候选写入所选世界。对同一分类下的同名词条，只补空字段并合并标签。'
        : 'Adopt the listed candidates into this world. Same-name entries in the same category receive missing fields and additional tags.'}</p>}
      {approval.name === 'storyforge_document_import_apply_to_reference' && <p>{approval.document.depth === 'deep'
        ? (zh ? '沿用已采纳的原文分块，在该参考上启动深层分析。结果等待另行激活。'
          : 'Reuse the approved source chunks for deep analysis of this reference. Activation requires a separate decision.')
        : (zh ? '沿用已确认的写作技法，在该参考上生成浅层分析。'
          : 'Create a shallow analysis for this reference using the reviewed techniques.')}</p>}
      {approval.document.cleanup && <p>{zh
        ? `将删除此会话与 ${approval.document.cleanup.logCount} 条本机日志${approval.document.cleanup.originalBytes == null ? '' : `及原文件（${approval.document.cleanup.originalBytes.toLocaleString()} 字节）`}。保留已入库的项目内容。`
        : `Delete this session and ${approval.document.cleanup.logCount} local logs${approval.document.cleanup.originalBytes == null ? '' : `, along with the original file (${approval.document.cleanup.originalBytes.toLocaleString()} bytes)`}. Adopted project content is retained.`}</p>}
      {approval.document.responseExcerpt !== undefined && <details open>
        <summary>{zh ? '查看原始答复开头' : 'Preview the start of the original response'}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.document.responseExcerpt}</pre>
      </details>}
      {!!approval.document.characterMatches?.length && <div>
        <p>{zh ? '以下同名角色将按原生规则追加文字' : 'Import will append text to these same-name characters'}</p>
        <ul>{approval.document.characterMatches.map(character => <li key={character.id}>#{character.id} · {character.name}</li>)}</ul>
      </div>}
      {approval.document.candidateResult && <details open>
        <summary>{zh ? '查看本次采纳的完整候选' : 'Review the exact candidate'}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.document.candidateResult, null, 2)}</pre>
      </details>}
    </div>}
    {approval.chapterOpening && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.chapterOpening.title} · {zh ? <SfProjectMessage id="/source_28f55b4b28b4776cd4e9aae1" /> : 'Outline'} #{approval.chapterOpening.outlineNodeId}</p>
      {approval.chapterOpening.chapterId == null
        ? <p>{zh ? '将为此章纲建立所属作品的空白正文。' : 'An empty manuscript will be created for this outline in the authorized work.'}</p>
        : <p>{zh ? '使用已保存正文' : 'Use the saved manuscript'} #{approval.chapterOpening.chapterId}</p>}
      {approval.chapterOpening.openEditor && <p>{zh ? '在此窗口打开章节编辑器。' : 'Open the chapter editor in this window.'}</p>}
    </div>}
    {approval.authorText && <AuthorTextReview edit={approval.authorText} zh={zh} />}
    {approval.outline && <OutlineChangeReview outline={approval.outline} zh={zh} />}
    {approval.outlineGeneration && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{(zh ? { start: '生成待确认候选', candidate: '披露原候选', response: '披露模型原答',
        adopt: '写入以下大纲', reject: '拒绝本次候选', stop: '停止本次大纲生成' } : {
        start: 'Generate an outline for review', candidate: 'Disclose the original candidate', response: 'Disclose the original model response',
        adopt: 'Save the outline below', reject: 'Reject this candidate', stop: 'Stop this outline run',
      })[approval.outlineGeneration.action]}</p>
      <p className="font-medium">{(zh ? { volumes: '新增卷纲', 'single-volume': '指定卷的摘要',
        chapters: '指定卷的章纲', 'single-chapter': '指定章的摘要' } : {
        volumes: 'New volume outlines', 'single-volume': 'Selected volume summary',
        chapters: 'Chapter outlines for the selected volume', 'single-chapter': 'Selected chapter summary',
      })[approval.outlineGeneration.kind]}{approval.outlineGeneration.target && ' · ' + approval.outlineGeneration.target}
      {approval.outlineGeneration.template && ' · ' + approval.outlineGeneration.template}</p>
      {approval.outlineGeneration.items?.map((item, index) => <details key={index} open={approval.outlineGeneration?.items?.length === 1}>
        <summary>{item.title}</summary><p className="whitespace-pre-wrap">{item.summary}</p>
      </details>)}
      {approval.outlineGeneration.instruction && <p className="whitespace-pre-wrap">{approval.outlineGeneration.instruction}</p>}
      {approval.outlineGeneration.prompt && <details><summary>{zh ? '本次提示词参数和改写' : 'Prompt parameters and overrides'}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.outlineGeneration.prompt, null, 2)}</pre></details>}
    </div>}
    {approval.outlineBatch && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{(zh ? { start: '生成待确认候选', candidate: '披露原候选', response: '披露模型原答', adopt: '按原卷顺序写入所列章纲',
        reject: '拒绝本次待确认章纲', stop: '停止本次跨卷生成' } : {
        start: 'Generate candidates for review', candidate: 'Disclose the original candidate', response: 'Disclose the original model response',
        adopt: 'Save the listed outlines in volume order', reject: 'Reject the pending outlines', stop: 'Stop this batch',
      })[approval.outlineBatch.action]}{approval.outlineBatch.template && ' · ' + approval.outlineBatch.template}</p>
      {approval.outlineBatch.volumes.map(volume => <section key={volume.volumeId}>
        <p className="font-medium">#{volume.volumeId} · {volume.title}
          {volume.chapterCount !== undefined && (zh ? ` · ${volume.chapterCount} 章` : ` · ${volume.chapterCount} chapters`)}</p>
        {volume.chapters?.map((chapter, index) => <details key={index}><summary>{chapter.title}</summary>
          <p className="whitespace-pre-wrap">{chapter.summary}</p></details>)}
      </section>)}
      {approval.outlineBatch.instruction && <p className="whitespace-pre-wrap">{approval.outlineBatch.instruction}</p>}
      {approval.outlineBatch.prompt && <details><summary>{zh ? '本次提示词参数和改写' : 'Prompt parameters and overrides'}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.outlineBatch.prompt, null, 2)}</pre></details>}
    </div>}
    {approval.detailedScene && <DetailedSceneChangeReview scene={approval.detailedScene} zh={zh} />}
    {approval.cloudBackupRestore && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? '将使用以下 GitHub 备份创建独立工作区。' : 'StoryForge will restore this GitHub backup into a separate workspace.'}</p>
      <p>{approval.cloudBackupRestore.projectName ?? approval.cloudBackupRestore.filename} · GitHub @{approval.cloudBackupRestore.account}</p>
      <p>{approval.cloudBackupRestore.filename} · {approval.cloudBackupRestore.size.toLocaleString()} <SfProjectMessage id="/source_277089d91c0bdf4f2e6862ba" /></p>
      <p className="break-all">{zh ? <SfProjectMessage id="/source_71fa2ce89be16bee46b03e88" /> : 'Revision'} <code>{approval.cloudBackupRestore.revision}</code></p>
      <p className="break-all">SHA-256 <code>{approval.cloudBackupRestore.sourceSha256}</code></p>
      {approval.cloudBackupRestore.warnings.map(warning => <p key={warning} className="text-warning">{warning}</p>)}
    </div>}
  </>
}
