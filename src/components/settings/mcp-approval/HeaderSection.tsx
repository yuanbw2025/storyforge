import { useTranslation } from '../../../i18n'
import { useProjectCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyError } from '../../../i18n/project-copy-value'
import { ensureFolderPermission, isFSASupported, pickFolder } from '../../../lib/storage/folder-backup'
import { CoverImageApproval } from './Media'
import type { ApprovalView } from './use-approval'

export function HeaderSection({
  title, approval, zh, choosingFolder, reading, setReading, setError, restoringFolder, app,
  importingBackupFolder, setSelectedBackups, backupFolder, selectedBackups,
}: ApprovalView['header']) {
  const { lang } = useTranslation()
  const copy = useProjectCopy()
  const showFolderError = (reason: unknown) => setError(reason instanceof ProjectCopyError
    ? reason : reason instanceof Error ? reason.message : String(reason))
  return <>
    <h2 className="text-lg font-semibold">{title}</h2>
    {approval.target && <p className="mt-2 break-words text-sm text-text-secondary">{approval.target}</p>}
    {approval.libraryOpen?.destination === 'versions' && <p className="mt-2 text-sm">{copy.text('/source_e2d2ffb6a2e3764726385a1e')}</p>}
    {approval.libraryOpen?.activeWorkTitle && <p className="mt-2 break-words text-sm">{copy.text('/source_b19281b32590175f820b04a9')} · {approval.libraryOpen.activeWorkTitle}</p>}
    {approval.folderChapterDeletion && <div className="mt-2 max-h-60 space-y-2 overflow-auto break-words text-sm">
      <p>{approval.folderChapterDeletion.resuming
        ? copy.text('/source_46303063597bb8431dd11d99')
        : copy.text('/source_258adddb2c62873ecec027c5')}</p>
      <ul>{approval.folderChapterDeletion.chapters.map(chapter => <li key={chapter.relativePath} className="mt-1">
        <span className="font-medium">{chapter.workTitle} · {chapter.title}</span><br />
        <span className="text-text-muted">{chapter.relativePath}</span>
      </li>)}</ul>
      {!!approval.folderChapterDeletion.syncPaths.length && <details>
        <summary>{copy.text('/source_1e4734543193ad6846726d8a')}</summary>
        <ul>{approval.folderChapterDeletion.syncPaths.map(path => <li key={path}>{path}</li>)}</ul>
      </details>}
    </div>}
    {approval.folderReviewPaths && <div className="mt-2 max-h-48 overflow-auto break-words text-sm">
      <p>{copy.text('/source_8e5ed0140675d14fc49bbd59')} · {approval.folderReviewPaths.length}</p>
      <ul>{approval.folderReviewPaths.map(path => <li key={path}>{path}</li>)}</ul>
      {approval.folderProposedText && <details>
        <summary>{copy.text('/source_a8f79b882d958c56279aae08')}</summary>
        <pre className="whitespace-pre-wrap">{approval.folderProposedText}</pre>
      </details>}
    </div>}
    {approval.folderBinding && <div className="mt-2 space-y-2 break-words text-sm">
      {approval.folderBinding.currentName !== undefined && <p>{copy.text('/source_257f4442af73762d1fa15b23')} · {approval.folderBinding.currentName}</p>}
      {approval.folderBinding.permissionMode && <p>{approval.folderBinding.permissionMode === 'read'
        ? copy.text('/source_986399d95354daa340565345')
        : copy.text('/source_f366725742454f3feda55801')}</p>}
      {choosingFolder && (isFSASupported()
        ? <button type="button" className="lf-action" disabled={reading} onClick={() => {
          setReading(true)
          setError('')
          void pickFolder({ id: restoringFolder ? 'storyforge-workspace-recovery' : 'storyforge-project-location' }).then(async selected => {
            if (!selected) return
            if (!await ensureFolderPermission(selected, !restoringFolder)) throw new ProjectCopyError('/source_fbb6f11f33ddea2bafbd64c0', "未获得此文件夹的访问权限。")
            await app.selectFolderBinding(approval.operationId, selected)
          }).catch(showFolderError).finally(() => setReading(false))
        }}>{copy.text('/source_8a3b6ae3b2d0a35df66e1ed0')}</button>
        : <p>{copy.text('/source_d316362098154711648ddedb')}</p>)}
      {approval.folderBinding.selectedName !== undefined && <p>{copy.text('/source_488aa01c67425a78258e43b4')} · {approval.folderBinding.selectedName}</p>}
    </div>}
    {approval.folderRestore && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.folderRestore.projectName} · {copy.text('/source_9c43407ae50183b691bcdc9b', { p0: approval.folderRestore.fileCount.toLocaleString(lang) })}</p>
      <p className="break-all">{copy.text('/source_aa3b0c2a7407abde2ffdf9f5')} · <code>{approval.folderRestore.workspaceUid}</code></p>
      {approval.folderRestore.resumePhase === 'directory-binding' && <p role="status">{copy.text('/source_7936a732dd2426a6604fa566')}</p>}
      {approval.folderRestore.resumePhase === 'restoring-database' && <p role="status">{copy.text('/source_ed358e910d71a95ec21c4523')}</p>}
      {approval.folderRestore.alreadyExists && !approval.folderRestore.resumePhase && <p role="status">{copy.text('/source_f84336211282e9b39bb2d808')}</p>}
    </div>}
    {importingBackupFolder && <div className="mt-2 space-y-2 break-words text-sm">
      {isFSASupported() && <button type="button" className="lf-action" disabled={reading} onClick={() => {
        setReading(true)
        setError('')
        void pickFolder({ id: 'storyforge-json-backup-import', mode: 'read' }).then(async selected => {
          if (!selected) return
          if (!await ensureFolderPermission(selected, false)) {
            throw new ProjectCopyError('/source_63bd1b7db249599c9929b78c', "未获得此文件夹的读取权限。")
          }
          setSelectedBackups([])
          await app.selectBackupFolder(approval.operationId, selected)
        }).catch(showFolderError).finally(() => setReading(false))
      }}>{copy.text('/source_1924a04e9a0f027fac52e642')}</button>}
      {backupFolder && <>
        <p>{copy.text('/source_488aa01c67425a78258e43b4')} · {backupFolder.directory}</p>
        <p>{backupFolder.resuming
          ? copy.text('/source_7adfc25b2a4a9aa6c71056a2')
          : copy.text('/source_5bdb92a320adc4bc0cbf68d6')}</p>
        {!!backupFolder.skipped && <p>{copy.text('/source_e92c63173e698d5e33eebedc')} · {backupFolder.skipped}</p>}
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
              <summary>{copy.text('/source_8999adef747ce54b08fdb36d')}</summary>
              <p>{copy.text('/source_82506ba8d849e13ab6dce73b', { p0: entry.version ?? '', p1: entry.recordCount.toLocaleString(lang), p2: entry.byteSize.toLocaleString(lang) })}</p>
              <code className="break-all">{entry.sourceSha256}</code>
              {entry.warnings.map(warning => <p key={warning}>{warning}</p>)}
            </details>
          </li>)}
        </ul> : <p role="status">{copy.text('/source_d1d27d9e713bc73bb48d9619')}</p>}
      </>}
    </div>}
    {approval.workCoverImage && <img className="mt-2 max-h-48 w-full object-contain" src={approval.workCoverImage}
      alt={copy.text('/source_2182e9bc93f4c652bd96db53')} />}
    {approval.coverImageReview && <CoverImageApproval review={approval.coverImageReview} zh={zh} />}
    {approval.shortNovelExpansion && <div className="mt-2 space-y-1 text-sm">
      <p>{copy.text('/source_78cf2f0fc4316fd25d083409')}</p>
      <p>{copy.text('/source_bdd53170cc06298190e5402a', { p0: approval.shortNovelExpansion.chapters.toLocaleString(lang), p1: approval.shortNovelExpansion.targetWordCount.toLocaleString(lang) })}</p>
    </div>}
    {approval.workspaceDeletion && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.workspaceDeletion.deleted === 'workspace'
        ? copy.text('/source_8049e137c846634912e2a95c')
        : copy.text('/source_3a3b98132dffb82390db5d2d')}</p>
      <p>{copy.text('/source_26ffc28d1ab59978f6a947cc')} · <code>{approval.workspaceDeletion.workspaceUid}</code></p>
      {approval.workspaceDeletion.workCode && <p>{copy.text('/source_dcaac95cc3eda978b812277b')} · <code>{approval.workspaceDeletion.workCode}</code></p>}
      <p>{copy.text('/source_e03304a8e3878c425ab3c412', { p0: approval.workspaceDeletion.affectedWorks.toLocaleString(lang), p1: approval.workspaceDeletion.affectedWorlds.toLocaleString(lang) })}</p>
      {approval.workspaceDeletion.linkedAdaptations.length > 0 && <>
        <p>{copy.text('/source_d9df2f994eb3291714f088d3')}</p>
        <ul className="max-h-36 overflow-auto">
          {approval.workspaceDeletion.linkedAdaptations.map(work => <li key={work.workId}>{work.title} · <code>{work.code}</code></li>)}
        </ul>
      </>}
    </div>}
    {approval.worldWorkSelection && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.worldWorkSelection.worldName} · <code>{approval.worldWorkSelection.worldCode}</code></p>
      <p>{copy.text('/source_3affe56c87ba204f25e52534')} · {approval.worldWorkSelection.previousWorkTitle}</p>
      <p>{approval.worldWorkSelection.selection.kind === 'create'
        ? copy.text('/source_5b30c97a8a85a88b70972d58') : copy.text('/source_69bbc493494b45bb0264ae20')} · {approval.worldWorkSelection.targetTitle}</p>
    </div>}
  </>
}
