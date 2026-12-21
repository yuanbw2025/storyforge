import { useTranslation } from '../../../i18n'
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
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  return <>
    {approval.comparisonClipboard && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.comparisonClipboard.label}</p>
      <p>{approval.comparisonClipboard.side === 'original'
        ? (sfProjectCopy.text('/source_503e8e3407c37af37d2ec9db'))
        : (sfProjectCopy.text('/source_09e75d89b1376c376c6ba3e5'))} · {approval.comparisonClipboard.bytes.toLocaleString()} <SfProjectMessage id="/source_277089d91c0bdf4f2e6862ba" /></p>
    </div>}
    {approval.liveEditor && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.liveEditor.title} · {EDITOR_MODE_LABELS[approval.liveEditor.mode](lang)}</p>
      {chapterContext ? <>
        <p>{CHAPTER_CONTEXT_LABELS[chapterContext.operation](lang)} · {zh
          ? `包含 ${chapterContext.packet.sourceRefs.length} 条来源引用`
          : `${chapterContext.packet.sourceRefs.length} source references`}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={sfProjectCopy.text('/source_a02f676f76364405e9d426e2')}>{chapterContext.packet.content}</pre>
      </> : approval.liveEditor.targetMode ? <>
        <p>{sfProjectCopy.text('/source_69bbc493494b45bb0264ae20')} · {EDITOR_MODE_LABELS[approval.liveEditor.targetMode](lang)}</p>
        <p>{sfProjectCopy.text('/source_90d4c24dc582e4ed005e7385')}</p>
        {(approval.liveEditor.mode === 'richtext' || approval.liveEditor.targetMode === 'richtext') &&
          <p>{sfProjectCopy.text('/source_cef138d0d6785a8d2b870497')}</p>}
      </> : editorPosition ? <>
        <p>{editorPosition.kind === 'chapter' && editorPosition.placement === 'select'
          ? (sfProjectCopy.text('/source_73c868aedd2af11125e1e6db'))
          : EDITOR_POSITION_LABELS[editorPosition.placement](lang)}</p>
        {editorPosition.quote && <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={sfProjectCopy.text('/source_6d67eb98835aac9fb0ca19eb')}>{editorPosition.quote.before}<mark
            className="bg-accent/20 text-text-primary">{editorPosition.quote.text}</mark>{editorPosition.quote.after}</pre>}
      </> : editorInsertion ? <>
        <p>{approval.liveEditor.mode === 'richtext' ? (sfProjectCopy.text('/source_e4dcd32dc3ce148ba3c53a2d'))
          : (sfProjectCopy.text('/source_a35bca653b5be5c8c399e0d6'))}</p>
        <pre className="whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={sfProjectCopy.text('/source_9a044b6bdadedfc4c9cd0ef0')}>{editorInsertion.before}<span className="font-bold text-accent"
            aria-label={sfProjectCopy.text('/source_eb3b503db0f8c1ec1b0e20c3')}>│</span>{editorInsertion.after}</pre>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={sfProjectCopy.text('/source_8387a1757c1aeef940949d37')}>{editorInsertion.text}</pre>
      </> : editorFormat ? <>
        <p>{EDITOR_FORMAT_LABELS[editorFormat.command.kind](lang)}
          {editorFormat.command.kind === 'heading' && <> · H{editorFormat.command.level}</>}
          {'color' in editorFormat.command && <> · {editorFormat.command.color === null
            ? (zh ? <SfProjectMessage id="/source_f3de6398b1c81c67417e9b78" /> : 'Clear')
            : <><span aria-hidden="true" className="inline-block size-3 rounded border border-border"
              style={{ backgroundColor: editorFormat.command.color }} /> <code>{editorFormat.command.color}</code></>}</>}
        </p>
        <p>{editorFormat.target === 'selection' ? (sfProjectCopy.text('/source_b0eaf0261cc2dc374218b1a8'))
          : (sfProjectCopy.text('/source_56be582f485f322d237789e8'))}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={sfProjectCopy.text('/source_3e22e936916fc2dded897cc4')}>{editorFormat.text || (sfProjectCopy.text('/source_0d6036ee9d2e2b7c2d81b87f'))}</pre>
        {editorFormat.replacesText && <p>{sfProjectCopy.text('/source_7b5a7b29d1143d3a9fd95cc2')}</p>}
      </> : approval.liveEditor.selection ? <>
        <p>{approval.liveEditor.saved ? (sfProjectCopy.text('/source_8d0f3d0662bb9a8feed1468e')) : (sfProjectCopy.text('/source_00f31db278e513332aca493b'))}</p>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
          aria-label={approval.liveEditor.action === 'replace' ? (sfProjectCopy.text('/source_7009f470f0f114d82a8049d8'))
            : (sfProjectCopy.text('/source_5d7414510349e5a9322f7078'))}>{approval.liveEditor.selection.text}</pre>
        {approval.liveEditor.replacement !== undefined && <>
          <p>{approval.liveEditor.replacement === '' ? (sfProjectCopy.text('/source_b9ce1ebbc8efc9020074e7b6'))
            : approval.liveEditor.mode === 'richtext' ? (sfProjectCopy.text('/source_231de7bed5d9f89abd4f318b'))
            : (sfProjectCopy.text('/source_961e96cda2884ebb2aa70d00'))}</p>
          {approval.liveEditor.replacement !== '' && <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
            aria-label={zh ? sfProjectCopy.text("/source_94cd111fd9c51ce9d379bb69") : 'Replacement text'}>{approval.liveEditor.replacement}</pre>}
        </>}
      </> : <p>{approval.liveEditor.action === 'undo'
        ? (sfProjectCopy.text('/source_812162b4c11b69a153265023'))
        : (sfProjectCopy.text('/source_040947bc43e4d1056020d08a'))}</p>}
    </div>}
    {approval.usageClear && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.usageClear.target.kind === 'device' ? (sfProjectCopy.text('/source_6a035c1943d35505e828011a'))
        : `${approval.usageClear.title ?? (sfProjectCopy.text('/source_b7b0a17bf387a0a5daa84834'))} · ${approval.usageClear.target.workspaceUid}`}</p>
      <p>{zh ? `将清空 ${approval.usageClear.recordCount.toLocaleString()} 条消耗记录。此操作不可撤销。`
        : `${approval.usageClear.recordCount.toLocaleString()} usage records will be cleared. This action cannot be undone.`}</p>
    </div>}
    {connectionEdit && modelConnectionDraft && <div className="mt-3 grid gap-2 text-sm">
      <label className="grid gap-1">
        {sfProjectCopy.text('/source_552625e51702f6d9597c6150')}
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
        {sfProjectCopy.text('/source_f2cc2239743b64eb03346fca')}
        <input value={modelConnectionDraft.baseUrl} autoComplete="off" spellCheck={false} onChange={event =>
          setModelConnectionDraft({ ...modelConnectionDraft, baseUrl: event.target.value })} />
      </label>}
      <label className="grid gap-1">
        {sfProjectCopy.text('/source_766b0ce09cc8f7eceb8cf435')}
        <input value={modelConnectionDraft.model} autoComplete="off" spellCheck={false} onChange={event =>
          setModelConnectionDraft({ ...modelConnectionDraft, model: event.target.value })} />
      </label>
      {modelConnectionDraft.provider !== 'codex' && <label className="grid gap-1">
        {sfProjectCopy.text('/source_53df64932d1b9cb34567dee3')}
        <select value={modelConnectionDraft.credential} onChange={event => {
          const credential = event.target.value
          if (credential === 'keep' || credential === 'replace' || credential === 'clear') {
            setModelConnectionDraft({ ...modelConnectionDraft, credential, apiKey: '' })
          }
        }}>
          <option value="keep">{sfProjectCopy.text('/source_85f2e70ebb518e9667b23cff')}</option>
          <option value="replace">{sfProjectCopy.text('/source_5247d659bd592f46fb34628b')}</option>
          <option value="clear">{sfProjectCopy.text('/source_498e19eb0a4c96624f1712db')}</option>
        </select>
        {connectionEdit.hasKey && modelConnectionDraft.credential === 'keep' && <span>{sfProjectCopy.text('/source_cd7ead0f956231437539acde')}</span>}
      </label>}
      {modelConnectionDraft.provider !== 'codex' && modelConnectionDraft.credential === 'replace' && <label className="grid gap-1">
        {sfProjectCopy.text('/source_98429c6207c74bea55fbb7d0')}
        <input type="password" value={modelConnectionDraft.apiKey} autoComplete="off" onChange={event =>
          setModelConnectionDraft({ ...modelConnectionDraft, apiKey: event.target.value })} />
      </label>}
    </div>}
    {approval.importedAdaptation && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{zh ? ADAPTATION_PRODUCTS[approval.importedAdaptation.target.medium] : approval.importedAdaptation.target.medium}
        {' · '}{approval.importedAdaptation.title}</p>
      <p>{approval.importedAdaptation.sourceTitle ?? (approval.importedAdaptation.title + ' · 原作')}</p>
      <details>
        <summary>{sfProjectCopy.text('/source_00bd509f13dba730b1969f5e')}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.importedAdaptation.target.targetSpec, null, 2)}</pre>
      </details>
      {approval.importedAdaptation.original && <details>
        <summary>{sfProjectCopy.text('/source_e00cc143227b3414d0405a19')}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.importedAdaptation.original.text}</pre>
      </details>}
    </div>}
    {approval.adaptation && <div className="mt-2 max-h-56 space-y-1 overflow-auto break-words text-sm">
      <p>{zh ? ADAPTATION_PRODUCTS[approval.adaptation.medium] : approval.adaptation.medium}
        {approval.adaptation.title && <> · {approval.adaptation.title}</>}</p>
      <p>{approval.adaptation.unitCount} {sfProjectCopy.text('/source_50fbcd2197e68de40e503135')}
        {approval.adaptation.writtenChapterCount !== undefined && <> · {approval.adaptation.writtenChapterCount} {sfProjectCopy.text('/source_decd6901817507df1b7fcedb')}</>}</p>
      <ul>{approval.adaptation.labels.map((label, index) => <li key={index}>{label}</li>)}</ul>
      <p className="break-all">{sfProjectCopy.text('/source_d1d233a309b36cec02a66ef0')} <code>{approval.adaptation.hash}</code></p>
      {approval.adaptation.targetSpec && <details>
        <summary>{sfProjectCopy.text('/source_a989d45283f36b1ea6053432')}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.adaptation.targetSpec, null, 2)}</pre>
      </details>}
    </div>}
    {approval.document && <div className="mt-2 space-y-1 break-words text-sm">
      {approval.document.filename && <p>{approval.document.filename}</p>}
      {archivingDocument ? <p>{sfProjectCopy.text('/source_896fa41c98594e5cc1f2156c')}</p>
        : approval.document.target && <p>{approval.document.target === 'reference'
        ? (sfProjectCopy.text('/source_168c4e98d532267ef14bbdd5'))
        : (sfProjectCopy.text('/source_4203d175f319f0112e981b82'))}
      {approval.document.worldGroupName && <> · {approval.document.worldGroupName}</>}
      {approval.document.depth && <> · {zh ? (approval.document.depth === 'deep' ? '深度分析' : '浅层分析') : approval.document.depth}</>}</p>}
      {approval.document.chunkIndex !== undefined && <p>{sfProjectCopy.text('/source_a3354eb1c36846d14c41080c')} {approval.document.chunkIndex + 1}
        {approval.document.charCount != null && <> · {approval.document.charCount.toLocaleString()} {zh ? <SfProjectMessage id="/source_556c52be5c7e6ebbfd76bedd" /> : 'characters'}</>}</p>}
      {choosingDocument && !archivingDocument && <p>{approval.document.manualChunkChars === undefined
        ? (zh ? <SfProjectMessage id="/source_862c53e4aa7d0063b95ba57a" /> : 'Automatic chunking')
        : (zh ? `手动分块，每块目标 ${approval.document.manualChunkChars.toLocaleString()} 字符`
          : `Manual chunking, aiming for ${approval.document.manualChunkChars.toLocaleString()} characters per chunk`)}</p>}
      {restoringDocumentOriginal && <p>{sfProjectCopy.text('/source_cae8ffe59fc4de43b73ceb3e')}</p>}
      {approval.document.hash && <p className="break-all">SHA-256 <code>{approval.document.hash}</code></p>}
      {approval.name === 'storyforge_document_import_parse_next' && <p>{sfProjectCopy.text('/source_d3c692070774aed8096d6421')}</p>}
      {approval.document.hasReviewedEdits && <p>{sfProjectCopy.text('/source_94314f33795f5a3dc30cbd4e')}</p>}
      {approval.name === 'storyforge_document_import_reference_analysis_start' && <p>{approval.document.depth === 'deep'
        ? (sfProjectCopy.text('/source_63b807c51164aba6968d5355'))
        : (sfProjectCopy.text('/source_5710bd99b34887087dc5b26c'))}</p>}
      {approval.name === 'storyforge_document_import_apply_to_project' && <p>{sfProjectCopy.text('/source_f8f11469908b33a558b66be4')}</p>}
      {approval.name === 'storyforge_document_import_codex_review' && <p>{sfProjectCopy.text('/source_a3cd8b0650f2083bc2940b96')}</p>}
      {approval.name === 'storyforge_document_import_codex_adopt' && <p>{sfProjectCopy.text('/source_1a07ed2b7eeaf138f6c99a74')}</p>}
      {approval.name === 'storyforge_document_import_apply_to_reference' && <p>{approval.document.depth === 'deep'
        ? (sfProjectCopy.text('/source_35c1c8022ba7718fa939b0c4'))
        : (sfProjectCopy.text('/source_ee57f6421d6d637af346f3c3'))}</p>}
      {approval.document.cleanup && <p>{zh
        ? `将删除此会话与 ${approval.document.cleanup.logCount} 条本机日志${approval.document.cleanup.originalBytes == null ? '' : `及原文件（${approval.document.cleanup.originalBytes.toLocaleString()} 字节）`}。保留已入库的项目内容。`
        : `Delete this session and ${approval.document.cleanup.logCount} local logs${approval.document.cleanup.originalBytes == null ? '' : `, along with the original file (${approval.document.cleanup.originalBytes.toLocaleString()} bytes)`}. Adopted project content is retained.`}</p>}
      {approval.document.responseExcerpt !== undefined && <details open>
        <summary>{sfProjectCopy.text('/source_9f0d29d7cf5a7431ac08574b')}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.document.responseExcerpt}</pre>
      </details>}
      {!!approval.document.characterMatches?.length && <div>
        <p>{sfProjectCopy.text('/source_3275c2cd730d3393ebbcedf1')}</p>
        <ul>{approval.document.characterMatches.map(character => <li key={character.id}>#{character.id} · {character.name}</li>)}</ul>
      </div>}
      {approval.document.candidateResult && <details open>
        <summary>{sfProjectCopy.text('/source_b2c278f6dd34b63f1d8a8563')}</summary>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.document.candidateResult, null, 2)}</pre>
      </details>}
    </div>}
    {approval.chapterOpening && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.chapterOpening.title} · {zh ? <SfProjectMessage id="/source_28f55b4b28b4776cd4e9aae1" /> : 'Outline'} #{approval.chapterOpening.outlineNodeId}</p>
      {approval.chapterOpening.chapterId == null
        ? <p>{sfProjectCopy.text('/source_05ebc34479a404340406b702')}</p>
        : <p>{sfProjectCopy.text('/source_9c399ea62c11509ad4f05ca6')} #{approval.chapterOpening.chapterId}</p>}
      {approval.chapterOpening.openEditor && <p>{sfProjectCopy.text('/source_cb4f81fcdf2d252684e465e0')}</p>}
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
      {approval.outlineGeneration.prompt && <details><summary>{sfProjectCopy.text('/source_cf67b8cb16cc02242f436d61')}</summary>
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
      {approval.outlineBatch.prompt && <details><summary>{sfProjectCopy.text('/source_cf67b8cb16cc02242f436d61')}</summary>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.outlineBatch.prompt, null, 2)}</pre></details>}
    </div>}
    {approval.detailedScene && <DetailedSceneChangeReview scene={approval.detailedScene} zh={zh} />}
    {approval.cloudBackupRestore && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{sfProjectCopy.text('/source_f8d633a95eb5ce6df33b1bff')}</p>
      <p>{approval.cloudBackupRestore.projectName ?? approval.cloudBackupRestore.filename} · GitHub @{approval.cloudBackupRestore.account}</p>
      <p>{approval.cloudBackupRestore.filename} · {approval.cloudBackupRestore.size.toLocaleString()} <SfProjectMessage id="/source_277089d91c0bdf4f2e6862ba" /></p>
      <p className="break-all">{zh ? <SfProjectMessage id="/source_71fa2ce89be16bee46b03e88" /> : 'Revision'} <code>{approval.cloudBackupRestore.revision}</code></p>
      <p className="break-all">SHA-256 <code>{approval.cloudBackupRestore.sourceSha256}</code></p>
      {approval.cloudBackupRestore.warnings.map(warning => <p key={warning} className="text-warning">{warning}</p>)}
    </div>}
  </>
}
