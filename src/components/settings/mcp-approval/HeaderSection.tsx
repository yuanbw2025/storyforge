import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { ensureFolderPermission, isFSASupported, pickFolder } from '../../../lib/storage/folder-backup'
import { CoverImageApproval } from './Media'
import type { ApprovalView } from './use-approval'

export function HeaderSection({
  title, approval, zh, choosingFolder, reading, setReading, setError, restoringFolder, app,
  importingBackupFolder, setSelectedBackups, backupFolder, selectedBackups,
}: ApprovalView['header']) {
  return <>
    <h2 className="text-lg font-semibold">{title}</h2>
    {approval.target && <p className="mt-2 break-words text-sm text-text-secondary">{approval.target}</p>}
    {approval.libraryOpen?.destination === 'versions' && <p className="mt-2 text-sm">{zh ? '打开版本页' : 'Open versions page'}</p>}
    {approval.libraryOpen?.activeWorkTitle && <p className="mt-2 break-words text-sm">{zh ? '当前活动作品' : 'Active work'} · {approval.libraryOpen.activeWorkTitle}</p>}
    {approval.folderChapterDeletion && <div className="mt-2 max-h-60 space-y-2 overflow-auto break-words text-sm">
      <p>{approval.folderChapterDeletion.resuming
        ? (zh ? '章节删除已保存。本次核对原回收副本，并完成目录同步。' : 'The chapter deletion was saved. Review the original archive and finish syncing this directory.')
        : (zh ? '确认后先保存下列章节的回收副本，再执行应用的章节删除与目录同步。' : 'StoryForge saves trash copies of these chapters before applying its native chapter deletion and syncing the directory.')}</p>
      <ul>{approval.folderChapterDeletion.chapters.map(chapter => <li key={chapter.relativePath} className="mt-1">
        <span className="font-medium">{chapter.workTitle} · {chapter.title}</span><br />
        <span className="text-text-muted">{chapter.relativePath}</span>
      </li>)}</ul>
      {!!approval.folderChapterDeletion.syncPaths.length && <details>
        <summary>{zh ? '一并核对和同步的其他文件' : 'Other files to verify and sync'}</summary>
        <ul>{approval.folderChapterDeletion.syncPaths.map(path => <li key={path}>{path}</li>)}</ul>
      </details>}
    </div>}
    {approval.folderReviewPaths && <div className="mt-2 max-h-48 overflow-auto break-words text-sm">
      <p>{zh ? '本次涉及的文档数' : 'Documents in this review'} · {approval.folderReviewPaths.length}</p>
      <ul>{approval.folderReviewPaths.map(path => <li key={path}>{path}</li>)}</ul>
      {approval.folderProposedText && <details>
        <summary>{zh ? '文件拟写入的字段' : 'Fields proposed by the files'}</summary>
        <pre className="whitespace-pre-wrap">{approval.folderProposedText}</pre>
      </details>}
    </div>}
    {approval.folderBinding && <div className="mt-2 space-y-2 break-words text-sm">
      {approval.folderBinding.currentName !== undefined && <p>{zh ? '当前目录' : 'Current directory'} · {approval.folderBinding.currentName}</p>}
      {approval.folderBinding.permissionMode && <p>{approval.folderBinding.permissionMode === 'read'
        ? (zh ? '本次申请读取权限' : 'Request read access')
        : (zh ? '本次申请读写权限' : 'Request read and write access')}</p>}
      {choosingFolder && (isFSASupported()
        ? <button type="button" className="lf-action" disabled={reading} onClick={() => {
          setReading(true)
          setError('')
          void pickFolder({ id: restoringFolder ? 'storyforge-workspace-recovery' : 'storyforge-project-location' }).then(async selected => {
            if (!selected) return
            if (!await ensureFolderPermission(selected, !restoringFolder)) throw new Error(zh ? '未获得此文件夹的访问权限。' : 'Access to this folder was not granted.')
            await app.selectFolderBinding(approval.operationId, selected)
          }).catch(reason => setError(reason instanceof Error ? reason.message : String(reason))).finally(() => setReading(false))
        }}>{zh ? '选择 MCP 工作区文件夹' : 'Choose the MCP workspace folder'}</button>
        : <p>{zh ? '当前浏览器可以通过工作区包管理备份。' : 'This browser can manage backups through workspace packages.'}</p>)}
      {approval.folderBinding.selectedName !== undefined && <p>{zh ? '选定目录' : 'Selected directory'} · {approval.folderBinding.selectedName}</p>}
    </div>}
    {approval.folderRestore && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.folderRestore.projectName} · {approval.folderRestore.fileCount} {zh ? '个已核对文件' : 'verified files'}</p>
      <p className="break-all">{zh ? '原工作区' : 'Original workspace'} · <code>{approval.folderRestore.workspaceUid}</code></p>
      {approval.folderRestore.resumePhase === 'directory-binding' && <p role="status">{zh
        ? '浏览器项目已恢复。确认后完成原目录绑定。' : 'The browser workspace was restored. Confirm to finish binding the original directory.'}</p>}
      {approval.folderRestore.resumePhase === 'restoring-database' && <p role="status">{zh
        ? '从上次核对的原目录继续恢复浏览器项目。' : 'Continue restoring the browser workspace from the previously reviewed directory.'}</p>}
      {approval.folderRestore.alreadyExists && !approval.folderRestore.resumePhase && <p role="status">{zh ? '此工作区已存在，可从原生作品库打开。' : 'This workspace is already available in the native library.'}</p>}
    </div>}
    {importingBackupFolder && <div className="mt-2 space-y-2 break-words text-sm">
      {isFSASupported() && <button type="button" className="lf-action" disabled={reading} onClick={() => {
        setReading(true)
        setError('')
        void pickFolder({ id: 'storyforge-json-backup-import', mode: 'read' }).then(async selected => {
          if (!selected) return
          if (!await ensureFolderPermission(selected, false)) {
            throw new Error(zh ? '未获得此文件夹的读取权限。' : 'Read access to this folder was not granted.')
          }
          setSelectedBackups([])
          await app.selectBackupFolder(approval.operationId, selected)
        }).catch(reason => setError(reason instanceof Error ? reason.message : String(reason))).finally(() => setReading(false))
      }}>{zh ? '选择备份文件夹' : 'Choose backup folder'}</button>}
      {backupFolder && <>
        <p>{zh ? '选定目录' : 'Selected directory'} · {backupFolder.directory}</p>
        <p>{backupFolder.resuming
          ? (zh ? '这里只显示原审批中尚未导入且内容仍一致的备份。' : 'Only the unchanged backups still pending in the original approval are shown.')
          : (zh ? '勾选要导入的备份。每份备份会创建一个独立工作区。' : 'Select the backups to import. Each creates an independent workspace.')}</p>
        {!!backupFolder.skipped && <p>{zh ? '跳过的文件' : 'Skipped files'} · {backupFolder.skipped}</p>}
        {backupFolder.entries.length ? <ul className="max-h-60 space-y-2 overflow-auto">
          {backupFolder.entries.map(entry => <li key={entry.fileName}>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={selectedBackups.includes(entry.fileName)} disabled={reading} onChange={event => {
                const checked = event.currentTarget.checked
                setSelectedBackups(files => checked ? [...files, entry.fileName] : files.filter(name => name !== entry.fileName))
              }} />
              <span>{entry.fileName} · {entry.projectName}</span>
            </label>
            <details className="ml-5">
              <summary>{zh ? '备份详情' : 'Backup details'}</summary>
              <p>v{entry.version} · {entry.recordCount.toLocaleString()} <SfProjectMessage2 id="/source_86eb3e0ec9f3456e9572dda3" /> · {entry.byteSize.toLocaleString()} B</p>
              <code className="break-all">{entry.sourceSha256}</code>
              {entry.warnings.map(warning => <p key={warning}>{warning}</p>)}
            </details>
          </li>)}
        </ul> : <p role="status">{zh ? '此目录没有可导入的备份。' : 'This folder has no eligible backups.'}</p>}
      </>}
    </div>}
    {approval.workCoverImage && <img className="mt-2 max-h-48 w-full object-contain" src={approval.workCoverImage}
      alt={zh ? '当前已保存的封面' : 'Current saved cover'} />}
    {approval.coverImageReview && <CoverImageApproval review={approval.coverImageReview} zh={zh} />}
    {approval.shortNovelExpansion && <div className="mt-2 space-y-1 text-sm">
      <p>{zh ? '原作品正文及短篇历史会保留。应用将下载转换前备份，再进入长篇工作台。'
        : 'The existing manuscript and short-fiction history stay with the Work. StoryForge downloads the pre-expansion backup before opening the longform workbench.'}</p>
      <p>{approval.shortNovelExpansion.chapters} {zh ? <SfProjectMessage2 id="/source_bbcee9b8bc257bb34248d1bb" /> : 'chapters'} · {zh ? '长篇目标' : 'Longform target'} {approval.shortNovelExpansion.targetWordCount.toLocaleString()} {zh ? '字' : 'words'}</p>
    </div>}
    {approval.workspaceDeletion && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.workspaceDeletion.deleted === 'workspace'
        ? (zh ? '这将删除整个工作区。' : 'This deletes the entire workspace.')
        : (zh ? '这将删除选定作品及其关联记录。' : 'This deletes the selected work and its dependent records.')}</p>
      <p>{<SfProjectMessage id="/source_26ffc28d1ab59978f6a947cc" />} · <code>{approval.workspaceDeletion.workspaceUid}</code></p>
      {approval.workspaceDeletion.workCode && <p>{zh ? '作品' : <SfProjectMessage2 id="/source_dcaac95cc3eda978b812277b" />} · <code>{approval.workspaceDeletion.workCode}</code></p>}
      <p>{approval.workspaceDeletion.affectedWorks} {zh ? '部作品' : 'works'} · {approval.workspaceDeletion.affectedWorlds} {zh ? '个世界' : 'worlds'}</p>
      {approval.workspaceDeletion.linkedAdaptations.length > 0 && <>
        <p>{zh ? '以下改编及其冻结的来源版本将保留，实时原作链接将解除。'
          : 'These adaptations retain their frozen source versions and lose the live links to the original work.'}</p>
        <ul className="max-h-36 overflow-auto">
          {approval.workspaceDeletion.linkedAdaptations.map(work => <li key={work.workId}>{work.title} · <code>{work.code}</code></li>)}
        </ul>
      </>}
    </div>}
    {approval.worldWorkSelection && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.worldWorkSelection.worldName} · <code>{approval.worldWorkSelection.worldCode}</code></p>
      <p>{<SfProjectMessage id="/source_3affe56c87ba204f25e52534" />} · {approval.worldWorkSelection.previousWorkTitle}</p>
      <p>{approval.worldWorkSelection.selection.kind === 'create'
        ? (zh ? '创建并切换到' : 'Create and switch to') : (zh ? '切换到' : 'Switch to')} · {approval.worldWorkSelection.targetTitle}</p>
    </div>}
  </>
}
