import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { TextAdventurePlaytestAssessmentFields } from '../../product/TextAdventurePlaytestAssessmentFields'
import { atlasDisplayModeLabels, atlasStyleLabels, atlasSymbolLabels } from '../../../i18n/atlas-copy'
import { useTranslation } from '../../../i18n'
import { projectCopyTranslator } from '../../../i18n/project-copy'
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
  const { lang } = useTranslation()
  const t = projectCopyTranslator(lang)
  return <>
    <ProductPerformanceApproval review={approval.productPerformance} zh={zh} />
    <ProductMediaApproval review={approval.productMedia} zh={zh} />
    <OpenWorldExperienceFeedbackApproval review={approval.openWorldExperienceFeedback} draft={openWorldFeedbackDraft}
      onChange={setOpenWorldFeedbackDraft} zh={zh} />
    {productPlaytest && <fieldset className="mt-3 space-y-3 rounded border border-border p-3 text-sm">
      <legend>{t.text("/source_5dce573eb912b7d7f61125ea")} · Build #{productPlaytest.buildNumber}</legend>
      <p>{t.text("/source_f439c1700bd848576966a4f2")} #{productPlaytest.route.sessionId} · {productPlaytest.route.endingKey}
        {' · '}{productPlaytest.route.choiceCount} {t.text("/source_949f627f264f46915d775549")}</p>
      {productPlaytest.review.kind === 'adventure-human' && <>
        <p>{t.text("/source_9a88e619d0648213af67c6d2")} · {Math.round(productPlaytest.route.elapsedMs / 60_000)} {t.text("/source_c0a6680bddbf3738b68c8711")}
          {' · '}{productPlaytest.route.meaningfulActionCount} {t.text("/source_fe529a3dbfd21ebde708d59e")}</p>
        <label className="grid gap-1">
          <span>{t.text("/source_8101ba979a34dea3469a2de4")}</span>
          <input value={playtestParticipant} onChange={event => setPlaytestParticipant(event.currentTarget.value)}
            maxLength={200} className="rounded border border-border bg-bg-base p-2" />
        </label>
        <TextAdventurePlaytestAssessmentFields draft={playtestDraft} onChange={setPlaytestDraft} />
      </>}
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={playtestConfirmed} onChange={event => setPlaytestConfirmed(event.currentTarget.checked)} />
        {productPlaytest.review.kind === 'adventure-human' && productPlaytest.review.participantRole === 'independent-player'
          ? (t.text("/source_8e39452cbc96069a0db270bd"))
          : (t.text("/source_132889b2d521bcb61b957e05"))}
      </label>
    </fieldset>}
    <TtrpgProductionOriginalReview review={approval.ttrpgProductionOriginal} zh={zh} />
    <TtrpgProductionRevisionReview review={approval.ttrpgProductionRevision} zh={zh} />
    {approval.derivation && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{t.text("/source_f98a0d9ceb51322b025fb376")} · {approval.derivation.worldName}</p>
      <p>{approval.derivation.publish
        ? (t.text("/source_c0befefc093f7301b63374ea"))
        : (t.text("/source_b2243270aee6d9cbeb0ade44"))}</p>
      <p className="break-all"><code>{approval.derivation.sourcePreviewHash}</code></p>
    </div>}
    {approval.sharing && <WorldPackageConsent declaration={approval.sharing} zh={zh} />}
    {approval.atlas && <AtlasConsent atlas={approval.atlas} />}
    {approval.atlasPaint && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{atlasStyleLabels(lang)[approval.atlasPaint.style]} · {atlasSymbolLabels(lang)[approval.atlasPaint.symbols]}
        {' · '}{approval.atlasPaint.geometry === 'saved-reference' ? (t.text("/source_279c29a8337c00e2f90a50d5")) : (t.text("/source_2ce09f5c4301c8d429fa95fc"))}</p>
      {approval.atlasPaint.modeChange && <p>{atlasDisplayModeLabels(lang)[approval.atlasPaint.modeChange.from]}
        {' → '}{atlasDisplayModeLabels(lang)[approval.atlasPaint.modeChange.to]}</p>}
      {approval.atlasPaint.candidateHash && <p className="break-all">{t.text("/source_98b84fcd0b4191e8ebddc02d")} <code>{approval.atlasPaint.candidateHash}</code></p>}
      {approval.atlasPaint.cacheDamage && <p>{approval.atlasPaint.cacheDamage === 'invalid-entry'
        ? (t.text("/source_1af549dc79a507b54ad35123"))
        : (t.text("/source_ab7aa2b8ea9b0a7a21de6dab"))}</p>}
      {approval.name === 'storyforge_world_map_paint_generate' && <p>{t.text("/source_3707bcb0f9a398b6d3b70941")}</p>}
      {approval.name === 'storyforge_world_map_paint_adopt' && (approval.atlasPaint.temporary
        ? <p>{t.text("/source_3cd2de1246ae1bd1dbf98735")}</p>
        : approval.atlasPaint.oldArtHash && <p>{t.text("/source_8e486ac14dc33d1c42f8a3fc")}</p>)}
      {approval.atlasPaint.image && <img className="max-h-48 w-full object-contain"
        alt={t.text("/source_818a122c3bb21f9dfd44492d")} src={approval.atlasPaint.image} />}
    </div>}
    {(approval.name === 'storyforge_project_export_backup' || approval.name === 'storyforge_project_export_workspace_package') && <p className="mt-2 text-sm text-text-secondary">
      {t.text("/source_705621f7c2128959c7277da6")}
    </p>}
    {approval.pastedImport && <div className="mt-3 space-y-2 text-sm">
      <label className="block">
        {t.text("/source_83077d306c488f2d823a2db6")}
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
      }}>{t.text("/source_1a886fa72d44397cb1b82398")}</button>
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
        <p>{approval.file.preview.recordCount.toLocaleString()} {t.text("/source_86eb3e0ec9f3456e9572dda3")}</p>
        <p>{t.text("/source_b4be79b4757a64968851ef91")}</p>
        {approval.file.preview.warnings.map((warning, index) => <p key={index}>{warning}</p>)}
      </> : approval.file.kind === 'workspace-package' ? <>
        <p>{approval.file.preview.fileCount.toLocaleString()} {t.text("/source_b1efdcbcf497edb4cd06823c")} · {approval.file.preview.recordCount.toLocaleString()} {t.text("/source_fc3a93535516a97196eab64d")}</p>
        <p className="break-all">{t.text("/source_123b32602aae713ef0de3432")} · <code>{approval.file.preview.workspaceUid}</code></p>
        {approval.file.preview.resuming
          ? <p>{t.text("/source_8038df8da50523542eccf72c")}</p>
          : approval.file.preview.alreadyExists && <p role="alert">{t.text("/source_068891773c723a1c2f1cb7db")}</p>}
      </> : approval.file.kind === 'world-package' ? <>
        <p>{attachingSource
          ? (t.text("/source_590cbe028cdfce4937c6a8e3"))
          : (t.text("/source_11735e3b0beefe4a96421403"))}</p>
        <WorldPackageConsent declaration={approval.file.preview.declaration} zh={zh} />
      </> : approval.file.kind === 'atlas-reference' ? <>
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.features} {t.text("/source_9ec1b3e9cb08886c32e00ce3")}</p>
        <p className="break-all">{t.text("/source_696abada7b2b35089c0cdd4c")} <code>{approval.file.preview.referenceHash}</code></p>
      </> : approval.file.kind === 'atlas-paint' ? <>
        <img className="max-h-48 w-full object-contain"
          alt={t.text("/source_ab8066cb0493a73b57dbb489")} src={approval.file.image} />
        <p className="break-all">{t.text("/source_849ec7a1fc877eacde7fb71c")} <code>{approval.file.preview.terrainHash}</code></p>
        {approval.file.preview.packageVersion === 1 && <p>{t.text("/source_7aea233eedd34d069f45a675")}</p>}
      </> : approval.file.kind === 'comic-media' ? <>
        <ApprovalMediaPreview media={approval.file.image} label={t.text("/source_cebbe9e4597cbc2f2ad9224f")} />
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'motion-media' ? <>
        <ApprovalMediaPreview media={approval.file.media} label={t.text("/source_842b2c8ed63043707ab80e44")} />
        <p>{approval.file.preview.width != null && `${approval.file.preview.width} × ${approval.file.preview.height} · `}{approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'adaptation-original' ? <>
        <p>{approval.file.preview.characters.toLocaleString()} {t.text("/source_111c49fb013fcff6e5d07109")}</p>
        <details>
          <summary>{t.text("/source_49af219ec626618b29ce949f")}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.file.preview.extractedText}</pre>
        </details>
      </> : approval.file.kind === 'motion-novel' ? <>
        <p>{approval.file.preview.words.toLocaleString()} {t.text("/source_a94b0a7aac4419b05d1ac42f")}</p>
        <details>
          <summary>{t.text("/source_11669a0b8032f2662e82f1f0")}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.file.preview.extractedText}</pre>
        </details>
      </> : approval.file.kind === 'avg-author-media' ? <>
        <p>{approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'chat-card' ? <>
        <p className="font-medium">{approval.file.card.name}</p>
        <p>{[approval.file.card.origin.creator, approval.file.card.origin.characterVersion].filter(Boolean).join(' · ')}</p>
        <dl className="max-h-56 space-y-1 overflow-auto whitespace-pre-wrap">
          <dt className="font-medium">{t.text("/source_1c109b764517d581ff560052")}</dt><dd>{approval.file.card.background}</dd>
          <dt className="font-medium">{t.text("/source_164febf0ce847b838174d15b")}</dt><dd>{approval.file.card.personality}</dd>
          <dt className="font-medium">{t.text("/source_876486fa9b2186708c4a15db")}</dt><dd>{approval.file.card.voice}</dd>
        </dl>
        {(approval.file.card.origin.creatorNotes || approval.file.card.scenario) && <details>
          <summary>{t.text("/source_b4001805e0e9dd37ae4c726d")}</summary>
          <p className="whitespace-pre-wrap">{approval.file.card.origin.creatorNotes}</p><p className="whitespace-pre-wrap">{approval.file.card.scenario}</p>
        </details>}
        {!!approval.file.card.origin.unsupportedFields.length && <p>{t.text("/source_f7904fafc410f2ad1a2588eb")} · {approval.file.card.origin.unsupportedFields.join(' · ')}</p>}
      </> : approval.file.kind === 'chat-experience' ? <div className="max-h-72 space-y-1 overflow-auto">
        <p className="font-medium">{approval.file.review.title} · {<SfProjectMessage id="/source_d929451f21796c6e070c05db" />} {approval.file.preview.releaseVersion}</p>
        <p className="whitespace-pre-wrap">{approval.file.review.description}</p>
        <ChatExperienceSummary summary={approval.file.review.summary} zh={zh} />
        {approval.file.review.existing.map(version => <p key={version.releaseId}>
          {t.text("/source_b058210d4f49c57ac0cc2461")} {version.localVersion} · {version.error || (version.sameContent
            ? (t.text("/source_8e5a797937dd34f85c1c693c")) : (t.text("/source_573c52293ba7f1ea34d5885e")))}</p>)}
        {approval.file.preview.blocked && <p role="alert">{t.text("/source_2a9e73647d42e586f21ec3e8")}</p>}
      </div> : approval.file.kind === 'creator-media' ? <>
        <ApprovalMediaPreview media={approval.file.image} label={t.text("/source_faafd06e4e16464e19ba0b55")} />
        <p className="break-all">{approval.file.preview.slotKey} · {approval.file.preview.artifactKey}</p>
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'work-cover' ? <>
        <img className="max-h-48 w-full object-contain" src={approval.file.image} alt={t.text("/source_4e4c848c2573f76ff71e8b10")} />
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'workshop-package' ? <>
        <p><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (approval.file.preview.name), p1: (approval.file.preview.version), p2: (approval.file.preview.author)}} /></p>
        <p>{t.text("/source_99d1d43b58600e8da5bfe689")} · {approval.file.preview.permissions.join('、') || (t.text("/source_a854d44f5c7510b24a06471a"))}</p>
        <p>{t.text("/source_c85fb15db8548c5d7a05b989")}</p>
      </> : approval.file.kind === 'reference-source' ? <>
        <p>{approval.file.preview.characters.toLocaleString()} {t.text("/source_19165ca63ad32429f91303a3")} · {approval.file.preview.chunks} {t.text("/source_6e436861f8ebc92a9e69f8e0")}</p>
        <p>{t.text("/source_86495f820fa5da5ece4dcf5e")}</p>
      </> : approval.file.kind === 'document-original-restore' ? <>
        <p>{approval.file.preview.chunks > 0
          ? (zh ? `${approval.file.preview.chunks} 个分块已核对` : `${approval.file.preview.chunks} frozen ranges verified`)
          : (t.text("/source_6614da8bc1b44594a15fe52f"))}</p>
        <p>{approval.file.preview.verification === 'original-bytes'
          ? (t.text("/source_0c9a4d8d5a4be29d1ce7338d"))
          : (t.text("/source_175174569a15bb2b36043a10"))}</p>
      </> : approval.file.kind === 'adventure-package' ? <>
        <p><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (approval.file.preview.title), p1: (approval.file.preview.releaseVersion)}} /></p>
        <p>{approval.file.preview.mediaCount} {t.text("/source_69127c02e44b078502dcbc52")}</p>
        <p className="break-all">{t.text("/source_58c71da84f410e74e02e630a")} <code>{approval.file.preview.candidateHash}</code></p>
      </> : approval.file.kind === 'adventure-media-replacement' ? <>
        <ApprovalMediaPreview media={approval.file.image} label={t.text("/source_9fbce7c7138ca73dfdcaf3b6")} />
        <p>{approval.file.preview.width} × {approval.file.preview.height} · {approval.file.preview.mimeType}</p>
      </> : approval.file.kind === 'adventure-content-revision' ? null : approval.file.kind === 'document' ? <>
        <p>{approval.file.preview.characters.toLocaleString()} {t.text("/source_19165ca63ad32429f91303a3")}
          {approval.file.preview.pageCount !== undefined && <> · {approval.file.preview.pageCount} {t.text("/source_2620191c9f95246f8c71ade4")}</>}
          {approval.file.preview.sheetCount !== undefined && <> · {approval.file.preview.sheetCount} {t.text("/source_d54c67ebfbbaeef5dea73991")}</>}</p>
        {approval.file.preview.notices?.map(notice => <p key={notice}>{notice}</p>)}
        {approval.file.preview.warnings?.includes('pdf-text-layer-sparse') && <p>{t.text("/source_a42994b9c24750c300d44e12")}</p>}
        {archivingDocument
          ? <p role="status">{zh ? UNARCHIVED_TEXT_LAYER_NOTICE_V1
            : 'The native parser found no copyable text. You can keep the original or provide readable text for a new import.'}</p>
          : <DocumentImportSourceReview review={approval.file.review} zh={zh} />}
        {!archivingDocument && !approval.pastedImport && <details>
          <summary>{t.text("/source_4307c1c1f20f2e830c505ce7")}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{approval.file.sourceSnippet}</pre>
        </details>}
      </> : <p>{zh
        ? `${appending ? '将追加一个新卷，写入' : '将创建独立长篇并写入'} ${approval.file.preview.chapterCount} 章，共 ${approval.file.preview.characters.toLocaleString()} 字符。`
        : `${appending ? 'Appends one new volume with' : 'Creates a new long novel with'} ${approval.file.preview.chapterCount} chapters and ${approval.file.preview.characters.toLocaleString()} source characters.`}</p>}
      <details><summary>SHA-256</summary><code className="break-all">{approval.file.digest}</code></details>
    </div>}
  </>
}
