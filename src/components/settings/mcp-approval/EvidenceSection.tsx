import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { TextAdventurePlaytestAssessmentFields } from '../../product/TextAdventurePlaytestAssessmentFields'
import { ATLAS_STYLES, ATLAS_SYMBOL_STYLES, ATLAS_DISPLAY_MODES } from './labels'
import { AtlasConsent, WorldPackageConsent } from './World'
import { ApprovalMediaPreview } from './Media'
import {
  ChatExperienceSummary, ProductPerformanceApproval, ProductMediaApproval,
  OpenWorldExperienceFeedbackApproval, TtrpgProductionOriginalReview, TtrpgProductionRevisionReview,
} from './Production'
import { DocumentImportSourceReview } from './Manuscript'
import { UNARCHIVED_TEXT_LAYER_NOTICE_V1 } from '../../../lib/doc-parser'
import type { ApprovalView } from './use-approval'

export function EvidenceSection({
  approval, zh, openWorldFeedbackDraft, setOpenWorldFeedbackDraft, productPlaytest, playtestParticipant,
  setPlaytestParticipant, playtestDraft, setPlaytestDraft, playtestConfirmed, setPlaytestConfirmed,
  pastedSource, reading, app, setError, setPastedSource, setReading, filePicker, choosingReferenceSource,
  setReferenceRightsConfirmed, attachingSource, archivingDocument, appending,
}: ApprovalView['evidence']) {
  return <>
    <ProductPerformanceApproval review={approval.productPerformance} zh={zh} />
    <ProductMediaApproval review={approval.productMedia} zh={zh} />
    <OpenWorldExperienceFeedbackApproval review={approval.openWorldExperienceFeedback} draft={openWorldFeedbackDraft}
      onChange={setOpenWorldFeedbackDraft} zh={zh} />
    {productPlaytest && <fieldset className="mt-3 space-y-3 rounded border border-border p-3 text-sm">
      <legend>{zh ? '试玩验收' : 'Playtest review'} · Build #{productPlaytest.buildNumber}</legend>
      <p>{zh ? '会话' : 'Session'} #{productPlaytest.route.sessionId} · {productPlaytest.route.endingKey}
        {' · '}{productPlaytest.route.choiceCount} {zh ? '次选择' : 'choices'}</p>
      {productPlaytest.review.kind === 'adventure-human' && <>
        <p>{zh ? '实测时长' : 'Recorded playtime'} · {Math.round(productPlaytest.route.elapsedMs / 60_000)} {zh ? '分钟' : 'minutes'}
          {' · '}{productPlaytest.route.meaningfulActionCount} {zh ? '个不同有效行动' : 'distinct effective actions'}</p>
        <label className="grid gap-1">
          <span>{zh ? '试玩者公开代号' : 'Playtester alias'}</span>
          <input value={playtestParticipant} onChange={event => setPlaytestParticipant(event.currentTarget.value)}
            maxLength={200} className="rounded border border-border bg-bg-base p-2" />
        </label>
        <TextAdventurePlaytestAssessmentFields draft={playtestDraft} onChange={setPlaytestDraft} zh={zh} />
      </>}
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={playtestConfirmed} onChange={event => setPlaytestConfirmed(event.currentTarget.checked)} />
        {productPlaytest.review.kind === 'adventure-human' && productPlaytest.review.participantRole === 'independent-player'
          ? (zh ? '我未参与该版本的制作，并亲自在此会话中完成试玩。' : 'I completed this session myself as a playtester independent of production.')
          : (zh ? '我是此版本的作者，并亲自在此会话中完成试玩。' : 'I am the author and completed this playtest session myself.')}
      </label>
    </fieldset>}
    <TtrpgProductionOriginalReview review={approval.ttrpgProductionOriginal} zh={zh} />
    <TtrpgProductionRevisionReview review={approval.ttrpgProductionRevision} zh={zh} />
    {approval.derivation && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? '新世界' : 'New world'} · {approval.derivation.worldName}</p>
      <p>{approval.derivation.publish
        ? (zh ? '复制已确认的语义内容、封存初始修订并发布到本机。' : 'Copy confirmed source content, seal its initial revision and publish it locally.')
        : (zh ? '复制已确认的语义内容并封存初始修订。' : 'Copy confirmed source content and seal its initial revision.')}</p>
      <p className="break-all"><code>{approval.derivation.sourcePreviewHash}</code></p>
    </div>}
    {approval.sharing && <WorldPackageConsent declaration={approval.sharing} zh={zh} />}
    {approval.atlas && <AtlasConsent atlas={approval.atlas} zh={zh} />}
    {approval.atlasPaint && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? ATLAS_STYLES[approval.atlasPaint.style] : approval.atlasPaint.style} · {zh ? ATLAS_SYMBOL_STYLES[approval.atlasPaint.symbols] : approval.atlasPaint.symbols}
        {' · '}{approval.atlasPaint.geometry === 'saved-reference' ? (zh ? '已保存的参考布局' : 'Saved reference') : (zh ? '程序地图布局' : 'Procedural layout')}</p>
      {approval.atlasPaint.modeChange && <p>{ATLAS_DISPLAY_MODES[approval.atlasPaint.modeChange.from][zh ? 'zh' : 'en']}
        {' → '}{ATLAS_DISPLAY_MODES[approval.atlasPaint.modeChange.to][zh ? 'zh' : 'en']}</p>}
      {approval.atlasPaint.candidateHash && <p className="break-all">{zh ? '候选校验' : 'Candidate hash'} <code>{approval.atlasPaint.candidateHash}</code></p>}
      {approval.atlasPaint.cacheDamage && <p>{approval.atlasPaint.cacheDamage === 'invalid-entry'
        ? (zh ? '这条本机底图记录格式无效。确认后清除当前地图与画风的损坏缓存。'
          : 'This local basemap record has an invalid format. Approval clears the damaged entry for the selected map and style.')
        : (zh ? '这张缓存的底图无法解码。确认后清除当前地图与画风的损坏缓存。'
          : 'This cached artwork could not be decoded. Approval clears the damaged entry for the selected map and style.')}</p>}
      {approval.name === 'storyforge_world_map_paint_generate' && <p>{zh
        ? '应用会向所列图片连接发送一张由选定布局渲染的地形参考图，可能产生费用。结果等待作者核对。'
        : 'The listed image provider receives a rendered terrain reference and may charge for one request. The result awaits author review.'}</p>}
      {approval.name === 'storyforge_world_map_paint_adopt' && (approval.atlasPaint.temporary
        ? <p>{zh ? '旧版底图只在当前作者窗口查看。' : 'The legacy artwork is shown in the current author window.'}</p>
        : approval.atlasPaint.oldArtHash && <p>{zh ? '当前画风已有底图，确认后会替换它。' : 'Approval replaces the cached artwork for this style.'}</p>)}
      {approval.atlasPaint.image && <img className="max-h-48 w-full object-contain"
        alt={zh ? '拟采纳的地图底图' : 'Proposed atlas artwork'} src={approval.atlasPaint.image} />}
    </div>}
    {(approval.name === 'storyforge_project_export_backup' || approval.name === 'storyforge_project_export_workspace_package') && <p className="mt-2 text-sm text-text-secondary">
      {zh ? '确认后，已连接的客户端可以读取导出的正文和项目资料。'
        : 'After approval, the connected client can read the manuscripts and project data in the export.'}
    </p>}
    {approval.pastedImport && <div className="mt-3 space-y-2 text-sm">
      <label className="block">
        {zh ? '粘贴 MCP 原文' : 'Paste the MCP source text'}
        <textarea className="mt-2 block w-full rounded border border-border bg-bg-base p-2" rows={6}
          value={pastedSource} disabled={reading} onChange={event => {
            app.clearPastedImport(approval.operationId)
            setError('')
            setPastedSource(event.currentTarget.value)
          }} />
      </label>
      <button type="button" className="lf-action" disabled={reading || !pastedSource.trim()} onClick={() => {
        setError('')
        setReading(true)
        void app.selectPastedImport(approval.operationId, pastedSource)
          .catch(reason => setError(reason instanceof Error ? reason.message : String(reason)))
          .finally(() => setReading(false))
      }}>{zh ? '预览粘贴内容' : 'Preview pasted text'}</button>
    </div>}
    {filePicker && <label className="mt-3 block text-sm">
      {filePicker[zh ? 'zh' : 'en'][0]}
      <input
        aria-label={filePicker[zh ? 'zh' : 'en'][1]}
        className="mt-2 block w-full text-sm"
        type="file" accept={filePicker.accept} disabled={reading}
        onChange={event => {
          const file = event.target.files?.[0]
          if (!file) return
          if (choosingReferenceSource) setReferenceRightsConfirmed(false)
          setReading(true)
          setError('')
          void app.selectImportFile(approval.operationId, file)
            .catch(reason => setError(reason instanceof Error ? reason.message : String(reason)))
            .finally(() => setReading(false))
        }}
      />
    </label>}
    {approval.file && <div className="mt-3 space-y-1 break-words text-sm">
      <p><strong>{approval.file.fileName}</strong></p>
      {'projectName' in approval.file.preview && approval.file.preview.projectName && <p>{approval.file.preview.projectName}</p>}
      {approval.file.kind === 'backup' ? <>
        <p>{approval.file.preview.recordCount.toLocaleString()} {zh ? '条记录' : 'records'}</p>
        <p>{zh ? '导入会创建独立工作区副本。' : 'The import creates a separate workspace copy.'}</p>
        {approval.file.preview.warnings.map((warning, index) => <p key={index}>{warning}</p>)}
      </> : approval.file.kind === 'workspace-package' ? <>
        <p>{approval.file.preview.fileCount.toLocaleString()} {zh ? '个文件' : 'files'} · {approval.file.preview.recordCount.toLocaleString()} {zh ? '份绑定文档' : 'bound documents'}</p>
        <p className="break-all">{zh ? '工作区身份' : 'Workspace identity'} · <code>{approval.file.preview.workspaceUid}</code></p>
        {approval.file.preview.resuming
          ? <p>{zh ? '续验上次导入的这个工作区。应用将核对原始文件及现有数据。'
            : 'Verify the interrupted restore against the original file and the existing workspace.'}</p>
          : approval.file.preview.alreadyExists && <p role="alert">{zh ? '此工作区已存在。可在工作区列表打开原作品。' : 'This workspace already exists. Open it from the workspace list.'}</p>}
      </> : approval.file.kind === 'world-package' ? <>
        <p>{attachingSource
          ? (zh ? '保存原始分享包和来源回执。' : 'Store the original package and its source receipt.')
          : (zh ? '导入后将创建独立的可编辑世界。' : 'Import creates a separate editable world.')}</p>
        <WorldPackageConsent declaration={approval.file.preview.declaration} zh={zh} />
      </> : approval.file.kind === 'atlas-reference' ? <>
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.features} {zh ? '个地图要素' : 'map features'}</p>
        <p className="break-all">{zh ? '布局校验' : 'Layout hash'} <code>{approval.file.preview.referenceHash}</code></p>
      </> : approval.file.kind === 'atlas-paint' ? <>
        <img className="max-h-48 w-full object-contain"
          alt={zh ? '从选定文件读取的底图' : 'Atlas artwork from the selected file'} src={approval.file.image} />
        <p className="break-all">{zh ? '当前地形校验' : 'Current terrain hash'} <code>{approval.file.preview.terrainHash}</code></p>
        {approval.file.preview.packageVersion === 1 && <p>{zh ? '旧版底图包可在地图页面临时查看。' : 'The map page can display this legacy package temporarily.'}</p>}
      </> : approval.file.kind === 'comic-media' ? <>
        <ApprovalMediaPreview media={approval.file.image} label={zh ? '本次确认所用漫画图片' : 'Comic image selected for this approval'} />
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'motion-media' ? <>
        <ApprovalMediaPreview media={approval.file.media} label={zh ? '本次确认所用漫剧参考素材' : 'Motion-drama reference selected for this approval'} />
        <p>{approval.file.preview.width != null && `${approval.file.preview.width} × ${approval.file.preview.height} · `}{approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'adaptation-original' ? <>
        <p>{approval.file.preview.characters.toLocaleString()} {zh ? '个字符' : 'characters'}</p>
        <details>
          <summary>{zh ? '核对提取的原作正文' : 'Review the extracted original manuscript'}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.file.preview.extractedText}</pre>
        </details>
      </> : approval.file.kind === 'motion-novel' ? <>
        <p>{approval.file.preview.words.toLocaleString()} {zh ? '字词' : 'words and characters'}</p>
        <details>
          <summary>{zh ? '核对提取的原著正文' : 'Review the extracted manuscript text'}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.file.preview.extractedText}</pre>
        </details>
      </> : approval.file.kind === 'avg-author-media' ? <>
        <p>{approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'chat-card' ? <>
        <p className="font-medium">{approval.file.card.name}</p>
        <p>{[approval.file.card.origin.creator, approval.file.card.origin.characterVersion].filter(Boolean).join(' · ')}</p>
        <dl className="max-h-56 space-y-1 overflow-auto whitespace-pre-wrap">
          <dt className="font-medium">{zh ? '经历与目标' : 'Background and goals'}</dt><dd>{approval.file.card.background}</dd>
          <dt className="font-medium">{zh ? '性格与顾虑' : 'Personality and concerns'}</dt><dd>{approval.file.card.personality}</dd>
          <dt className="font-medium">{zh ? '说话方式参考' : 'Voice examples'}</dt><dd>{approval.file.card.voice}</dd>
        </dl>
        {(approval.file.card.origin.creatorNotes || approval.file.card.scenario) && <details>
          <summary>{zh ? '原卡作者说明与场景' : 'Original notes and scenario'}</summary>
          <p className="whitespace-pre-wrap">{approval.file.card.origin.creatorNotes}</p><p className="whitespace-pre-wrap">{approval.file.card.scenario}</p>
        </details>}
        {!!approval.file.card.origin.unsupportedFields.length && <p>{zh ? '未转换字段' : 'Unmapped fields'} · {approval.file.card.origin.unsupportedFields.join(' · ')}</p>}
      </> : approval.file.kind === 'chat-experience' ? <div className="max-h-72 space-y-1 overflow-auto">
        <p className="font-medium">{approval.file.review.title} · {<SfProjectMessage id="/source_d929451f21796c6e070c05db" />} {approval.file.preview.releaseVersion}</p>
        <p className="whitespace-pre-wrap">{approval.file.review.description}</p>
        <ChatExperienceSummary summary={approval.file.review.summary} zh={zh} />
        {approval.file.review.existing.map(version => <p key={version.releaseId}>
          {zh ? '本机版本' : 'Local version'} {version.localVersion} · {version.error || (version.sameContent
            ? (zh ? '复用相同版本' : 'Reuse the identical version') : (zh ? '保留现有版本' : 'Keep the existing version'))}</p>)}
        {approval.file.preview.blocked && <p role="alert">{zh ? '该发行版本在当前作品中有冲突或已损坏。请选择另一份有效体验包。'
          : 'The existing release with this version is conflicting or damaged. Choose a different valid package.'}</p>}
      </div> : approval.file.kind === 'creator-media' ? <>
        <ApprovalMediaPreview media={approval.file.image} label={zh ? '本次选取的媒资原图' : 'Original image for this media slot'} />
        <p className="break-all">{approval.file.preview.slotKey} · {approval.file.preview.artifactKey}</p>
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'work-cover' ? <>
        <img className="max-h-48 w-full object-contain" src={approval.file.image} alt={zh ? '选取的封面' : 'Selected cover'} />
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'workshop-package' ? <>
        <p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (approval.file.preview.name), p1: (approval.file.preview.version), p2: (approval.file.preview.author)}} /></p>
        <p>{zh ? '声明的能力' : 'Declared capabilities'} · {approval.file.preview.permissions.join('、') || (zh ? '无' : 'None')}</p>
        <p>{zh ? '安装包保存在本机。启用时需要作者确认。' : 'Store the package locally. Activation requires author approval.'}</p>
      </> : approval.file.kind === 'reference-source' ? <>
        <p>{approval.file.preview.characters.toLocaleString()} {zh ? '字符' : 'characters'} · {approval.file.preview.chunks} {zh ? '块' : 'chunks'}</p>
        <p>{zh ? '保存用于续跑的本机原文。模型分析需要另行确认。' : 'Save the local source for resume. Model analysis requires a separate confirmation.'}</p>
      </> : approval.file.kind === 'document-original-restore' ? <>
        <p>{approval.file.preview.chunks > 0
          ? (zh ? `${approval.file.preview.chunks} 个分块已核对` : `${approval.file.preview.chunks} frozen ranges verified`)
          : (zh ? '此原件仅作本机存档' : 'This original is kept in the local archive')}</p>
        <p>{approval.file.preview.verification === 'original-bytes'
          ? (zh ? '原件字节摘要一致。' : 'The stored original digest matches.')
          : (zh ? '旧会话按已保存的分块及文本摘要核对。' : 'This older import was verified against its frozen text and ranges.')}</p>
      </> : approval.file.kind === 'adventure-package' ? <>
        <p><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (approval.file.preview.title), p1: (approval.file.preview.releaseVersion)}} /></p>
        <p>{approval.file.preview.mediaCount} {zh ? '份冻结媒资' : 'frozen media files'}</p>
        <p className="break-all">{zh ? '候选包校验' : 'Community package hash'} <code>{approval.file.preview.candidateHash}</code></p>
      </> : approval.file.kind === 'adventure-media-replacement' ? <>
        <ApprovalMediaPreview media={approval.file.image} label={zh ? '本次确认的替换原图' : 'Original replacement selected for this approval'} />
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'adventure-content-revision' ? null : approval.file.kind === 'document' ? <>
        <p>{approval.file.preview.characters.toLocaleString()} {zh ? '字符' : 'characters'}
          {approval.file.preview.pageCount !== undefined && <> · {approval.file.preview.pageCount} {zh ? '页' : 'pages'}</>}
          {approval.file.preview.sheetCount !== undefined && <> · {approval.file.preview.sheetCount} {zh ? '个工作表' : 'worksheets'}</>}</p>
        {approval.file.preview.notices?.map(notice => <p key={notice}>{notice}</p>)}
        {approval.file.preview.warnings?.includes('pdf-text-layer-sparse') && <p>{zh ? '部分页面文字极少' : 'Some pages have very little text.'}</p>}
        {archivingDocument
          ? <p role="status">{zh ? UNARCHIVED_TEXT_LAYER_NOTICE_V1
            : 'The native parser found no copyable text. You can keep the original or provide readable text for a new import.'}</p>
          : <DocumentImportSourceReview review={approval.file.review} zh={zh} />}
        {!archivingDocument && !approval.pastedImport && <details>
          <summary>{zh ? '查看开头的抽取结果' : 'Preview the extracted opening'}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.file.sourceSnippet}</pre>
        </details>}
      </> : <p>{zh
        ? `${appending ? '将追加一个新卷，写入' : '将创建独立长篇并写入'} ${approval.file.preview.chapterCount} 章，共 ${approval.file.preview.characters.toLocaleString()} 字符。`
        : `${appending ? 'Appends one new volume with' : 'Creates a new long novel with'} ${approval.file.preview.chapterCount} chapters and ${approval.file.preview.characters.toLocaleString()} source characters.`}</p>}
      <details><summary>SHA-256</summary><code className="break-all">{approval.file.digest}</code></details>
    </div>}
  </>
}
