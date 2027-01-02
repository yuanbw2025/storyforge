<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="saving-backup-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="saving-backups-and-restoration" class="project-doc-anchor" aria-hidden="true"></span>Saving, backups, and restoration {#保存、备份与恢复}

## <span id="recover-a-chapter-as-it-was-before-editing" class="project-doc-anchor" aria-hidden="true"></span>Recover a chapter as it was before editing {#找回改稿前的一章}

1. Save your current draft. In the original workspace, open “Data management → Version history”. Use dates and labels to find a snapshot from before the edit. Automatic cleanup keeps the latest 20 automatic snapshots per workspace and leaves manual ones alone.
2. Check the name in the dialog and choose “Restore as a new project”. This restores the entire snapshot. Open the new project and check the chapter title and last paragraph. If you only need one chapter, copy the passages you want back into your draft.
3. If the list fails to load, keep your draft and reopen version history. The list retains summaries only. Recovery reads the full snapshot you selected, so check the restored text itself.

## <span id="read-the-automatic-backup-time-before-exporting" class="project-doc-anchor" aria-hidden="true"></span>Read the automatic backup time before exporting {#导出前怎样读自动备份时间}

Open data management for the current workspace and check the automatic backup status. It shows the latest valid automatic snapshot. A manual export in the afternoon can leave the morning timestamp unchanged. To take the afternoon edits with you, confirm the manuscript is saved, export a full backup and check the file time. If backup fails, keep the original and retry as prompted. Leave older snapshots intact.

## <span id="restore-through-mcp" class="project-doc-anchor" aria-hidden="true"></span>Restore through MCP {#通过mcp恢复备份}

Authorize a new workspace import and have the Agent request the native full-JSON folder restore. Select the folder and exact files in StoryForge, review the preview, then restore independent copies. Preserve the returned recovery operation after interruption and reselect identical remaining files. Native workspace packages and bound folders use their own recovery entries; read back workspace identity and folder binding. Follow the [MCP steps](/en/guides/local-agent-mcp).

## <span id="walkthrough-restore-a-complete-backup-as-a-checkable-copy" class="project-doc-anchor" aria-hidden="true"></span><span id="walkthrough-restore-a-full-backup-as-a-copy-you-can-verify" class="project-doc-anchor" aria-hidden="true"></span>Walkthrough: restore a full backup as a copy you can verify {#跟着做-把完整备份恢复成可核对的副本}

1. In the original environment, save what you’re editing, open “Home → Data and Backups,” check the selected workspace, and export the full project JSON. Make sure the download has finished and keep a separate copy of the original file.
2. In the destination browser or client, open the same data page and select the full backup import option. **Do not use this option for manuscript TXT files, product release JSON files, or workspace packages.**
3. After selecting the file, check the format and reference validation results first. If validation passes, read the “Import full backup?” confirmation dialog. This option creates a separate copy of the workspace and preserves existing works. Do not manually edit the version or table list to get past validation.
4. After the import finishes, find the copy in the works overview. Check the first chapter, last chapter, recent edits, characters, world references, and key images, in that order. Also open and check any candidates or runs you need to continue with.
5. Plugin data can be restored from the backup, but executable plugin packages must be kept separately and reinstalled in matching versions. Check whether each type of original attachment is included in the package, as described below.
6. Resume day-to-day writing in the new environment only after confirming that the restored copy is usable. **The import success message only confirms that the import finished. It does not replace opening and checking the restored text and assets.** Keep the old environment and backup for now. Do not uninstall the app or clear the database to test the restore.

Current main uses **database v22 / complete backup v20**. These are different version identifiers. Older numbers retained under dated history describe their historical versions.


## <span id="deletion-blocked-by-historical-references" class="project-doc-anchor" aria-hidden="true"></span><span id="deletion-notice-the-history-still-references-this-content" class="project-doc-anchor" aria-hidden="true"></span>Deletion notice: the history still references this content {#删除提示历史仍在引用内容}

If you try to delete just a chapter outline or manuscript text and are told that a past run still references it, keep the original record and run history, then export a separate backup and verify it. The system rejects the partial deletion atomically so that subsequent full backups do not contain dangling references. Deletion of unreferenced content and deletion of an entire work or project still follow their respective confirmation processes. For an existing faulty backup, keep the original file and investigate it separately. The related fix was merged in [PR #301](https://github.com/yuanbw2025/storyforge/pull/301).

## <span id="confirming-deletion-import-and-export" class="project-doc-anchor" aria-hidden="true"></span><span id="confirmation-when-deleting-importing-and-exporting" class="project-doc-anchor" aria-hidden="true"></span>Confirmation when deleting, importing, and exporting {#删除、导入与导出时的确认}

Canceling the backup also stops the deletion process for the related project. Before deleting, verify the work and its source. If saving fails or there is a conflict, keep the current content and the error, then check the original record again. An import task is tied to its original source. Once the task is deleted, a late result will not recreate the source record. The main text export retains top-level chapters and outputs them in the work’s formal chapter order. After exporting, check the opening, chapter order, and ending content. See [PR #255](https://github.com/yuanbw2025/storyforge/pull/255) for the related fixes.

## <span id="four-different-file-types" class="project-doc-anchor" aria-hidden="true"></span><span id="first-distinguish-the-four-types-of-files" class="project-doc-anchor" aria-hidden="true"></span>First, distinguish the four types of files {#先分清四种文件}

| File | Purpose | Notes |
| --- | --- | --- |
| Main text export (Markdown, TXT, etc.) | Reading, submission, and external editing | Does not include the full set of project relationships or run records |
| Product release JSON (e.g., a short fiction release) | Retains the frozen deliverables manifest for a product | Not a full project backup; cannot be imported directly through the project JSON import option |
| Full project JSON backup | Restores the project, registered data, and their references | Use the project JSON import option in Data Management; the backup must match a currently supported format |
| Local memory workspace / `.storyforge.json` workspace package | Readable documents, recovery capsules, and verification information | Use workspace recovery or workspace package import; this is not a standard main text ZIP |

The `.json` extension alone does not tell you what a file is for. The publication JSON for short fiction is a frozen manifest of the work’s version. Full project backups are exported from data management. Workspace packages are also JSON, but have their own package format and their own restore entry point.

## <span id="first-backup" class="project-doc-anchor" aria-hidden="true"></span>First backup {#第一次备份}

![Current data management interface: export, import, and version history](/assets/current/en/data-current.png)

1. Open “Home → Data & Backups” and select a workspace. You can also access backups from “Versions & Export” or “General Settings” in the relevant product.
2. Choose the full project JSON export and verify that the downloaded file is present.
3. Keep a copy in another location, with the work and date in the filename.
4. Save a separate copy of important prose in a reading format.

## <span id="are-images-attachments-and-runs-included" class="project-doc-anchor" aria-hidden="true"></span><span id="are-images-attachments-and-run-records-included" class="project-doc-anchor" aria-hidden="true"></span>Are images, attachments, and run records included? {#图片、附件与运行记录是否包含}

The full project JSON exports registered data covered by the project backup and converts registered shared media objects into portable data: it reads the actual files, verifies their size and SHA-256, then embeds them as base64 content with a MIME type. This means that properly registered media such as images that are ready to use are exported as more than just local paths. Large files will make the backup JSON noticeably larger.

This does not mean that arbitrary external URLs, files on disk that have not been added to the project, or incomplete downloads will be packaged automatically. A full backup may be rejected if media assets are not ready, content is missing, or validation fails. Fix the files first, then export again. Do not treat a failed download as a successful backup.

Recovery capsules can retain run records, candidates, author decisions, and evidence of adoption. They may contain private drafts and context, so a full backup should not be used as a package for public sharing.

## <span id="workspace-packages-versus-disk-folders" class="project-doc-anchor" aria-hidden="true"></span><span id="workspace-packages-vs-folders-on-disk" class="project-doc-anchor" aria-hidden="true"></span>Workspace packages vs. folders on disk {#工作区包与硬盘目录的区别}

“Export workspace bundle” in Data Management generates readable documents and a complete recovery capsule from the **current browser project** and downloads them as a `.storyforge.json` file. It does not automatically merge edits on disk that have not yet been adopted. If there are newer edits on disk, review the differences and confirm their adoption before exporting the bundle.

Access to an on-disk directory depends on the browser having permission for that directory. Readable Markdown alone does not constitute a complete set of recovery materials. When moving between devices, keep the entire directory, including `.storyforge/`, or use a workspace bundle instead of copying only the chapter files. Workspace recovery verifies identity, the manifest, the recovery capsule, and file hashes. Do not manually delete or edit verification files to bypass errors.

## <span id="what-to-check-after-recovery" class="project-doc-anchor" aria-hidden="true"></span>What to check after recovery {#恢复之后核对什么}

Keep the original backup and directory for now. Do not delete the old environment until you have verified the restore. Once the restore is complete, check the following:

- Current counts of projects, works, and chapters, plus the opening, ending, and latest edits to the main text.
- Characters, setting details, world references, and the plan or version currently in use.
- Whether key images and other assets can actually be opened, rather than just appearing by name in the list.
- Whether the candidates, run records, and released versions you still need are present.
- Whether workspace bindings and authorizations need to be reestablished; check the differences before deciding which way to sync.

Importing a workspace rebinds identities for local objects. As a result, some past run receipts may be marked “Pending review.” This explicitly flags a change in references; it does not mean historical evidence was deleted. Do not treat a past success status as proof that the current project has been verified.

Current complete export uses **v20** with database **v22**. Import validates registered v14–v19 and current v20 formats before conversion. It only adds empty collections for newly introduced tables, not invented memories or author decisions. Arbitrary old JSON is unsupported. Preserve rejected originals and errors; see [compatibility](/en/updates/compatibility). Do not change versions, add tables or remove fields to force import.

## <span id="changing-browser-device-or-address" class="project-doc-anchor" aria-hidden="true"></span><span id="switching-browsers-devices-or-the-address-where-the-app-runs" class="project-doc-anchor" aria-hidden="true"></span>Switching browsers, devices, or the address where the app runs {#换浏览器、设备或运行地址}

The online version, local localhost, a different port, and a different browser may use separate storage. Export from the original environment first, then follow the import prompts to restore your data in the target environment. After restoring, check your works, chapters, and key materials before dealing with the old environment.

Using private browsing mode, clearing site data, or losing your browser configuration may make local works inaccessible.

## <span id="disk-workspaces" class="project-doc-anchor" aria-hidden="true"></span><span id="using-a-workspace-on-disk" class="project-doc-anchor" aria-hidden="true"></span>Using a Workspace on Disk {#使用硬盘工作区}

Link a directory under “Settings → Project Storage Workspace,” then go to Data Management to check the differences. Linking a folder does not automatically write to disk, and completing a model task does not automatically sync to disk either.

For details, see [Local Memory Workspace](/en/features/memory-workspace).

## <span id="data-suddenly-missing" class="project-doc-anchor" aria-hidden="true"></span><span id="data-is-suddenly-no-longer-visible" class="project-doc-anchor" aria-hidden="true"></span>Data is suddenly no longer visible {#数据突然看不见}

First, check whether the address, port, browser, and browser profile are the same as before. Don’t immediately clear the site data or overwrite the original directory.

If you have JSON or a workspace package, use the supported recovery option. If an old backup is rejected, keep the original, read the [compatibility notes](/en/updates/compatibility), and submit feedback.

## <span id="large-project-backups" class="project-doc-anchor" aria-hidden="true"></span><span id="backing-up-large-projects" class="project-doc-anchor" aria-hidden="true"></span>Backing Up Large Projects {#大型项目备份}

On 2026-10-04, the main branch improved how large JSON files are read and written, reducing the risk of failure from building the entire string at once. Files with many images still need enough storage space and processing time. After the download finishes, confirm that the file actually exists and verify that it can be restored in an isolated environment before making changes to the old environment. Support for large files does not mean every device can restore a backup of any size.

Reference: [Large backups and pause recovery](https://github.com/yuanbw2025/storyforge/commit/3ad7d59d).

### <span id="text-adventure-production-evidence-and-large-backups" class="project-doc-anchor" aria-hidden="true"></span>Text adventure production evidence and large backups {#文字冒险生产证据与大备份}

A check of the main branch on 2026-10-14 confirmed that [PR #119](https://github.com/yuanbw2025/storyforge/pull/119) improves the reassociation of production evidence, the restoration of authorized images, and the run ledger’s export index after a backup import. After restoring, first open the target text adventure project and check the frozen sources, the build, the illustrations, and the restoration notices. Evidence that still needs review cannot be used directly as authorization to publish. If assets are missing or validation fails, do not clear the old environment.

This is an update to main made after the fixed v4.0.0 archive. It won’t be added to existing downloads automatically. See [Text Adventure](/en/features/interactive/text-adventure) for what map-preserving revisions and standalone web packages are for. For full project backups, continue to use the dedicated restore option on this page.

## <span id="november-29-actual-persistence-original-copies-and-retired-categories" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-actual-saving-copies-of-originals-and-retirement-categories" class="project-doc-anchor" aria-hidden="true"></span>November 29: Actual saving, copies of originals, and retirement categories {#_11月29日-实际保存、原件副本与退役分类}

The local “Saved” status is based on the actual transaction and readback for the original record or field. If saving fails for chapter text, basic information, writing rules, the story core, characters or outlines, history, powers or geography, reference notes, foreshadowing, status cards, or sticky notes, the corresponding draft remains available and you can explicitly retry. An earlier save confirmation must not mark new input or the final character from an input method as saved. Wait for the current save to finish before switching pages or refreshing. Saving a candidate still does not mean formally adopting it (050 series: #707/#709/#712/#715/#727/#729/#731/#732/#739/#740/#742–#746/#749–#754/#756/#758/#761–#764/#767/#768/#773/#779/#793).

Mainline #860 cleans up only legacy trees that exactly match the original definitions, field structures, and world ownership of the retired history categories, reusing the existing reference lifecycle. Cleanup is handled first at startup; during backup import it is performed atomically, only in the new workspace. Rewritten, repurposed, external, or ambiguous trees are kept, and the reason is logged. Canonical history and the original text of frozen world versions are preserved; the original backup and workspace are unchanged. This does not wipe all content named “History.”

Current versions: database v16/backup v20. The original imported files are not included in the project JSON backup; save the source files separately on disk. See the [version notes](/en/updates/compatibility) for import and rollback in the current format and for the scope of release packages.


## <span id="november-27-follow-up-cover-generation-results-and-complete-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-update-cover-generation-results-and-full-recovery" class="project-doc-anchor" aria-hidden="true"></span>November 27 update: Cover generation results and full recovery {#_11月27日追加-封面生成结果与完整恢复}

AI covers now support generation from the work card, preview before adoption, explicit adoption, and local recovery of the original response. Full backups use the existing lifecycle to save images, candidates, and proof of provenance; no new database or backup version is needed. After importing, check the current work, the original cover, and the recoverable results before deciding whether to adopt one. Do not generate a new image to recover an existing one. Recovery is still rejected if the identity is incorrect or the evidence is missing or has been replaced; the originals and error details are retained. Based on #685. For the steps, see [Work Cover](/en/features/longform/planning).


## <span id="november-27-inspiration-configuration-follows-existing-backup-lifecycles" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-inspiration-settings-are-verified-as-part-of-the-original-lifecycle" class="project-doc-anchor" aria-hidden="true"></span>November 27: Inspiration settings are verified as part of the original lifecycle {#_11月27日-灵感配置随原生命周期核对}

The content snapshot and parameters of the inspiration template pinned to the work are saved as part of the existing inspiration workspace lifecycle. Before writing any data, the import checks the configuration structure and the content hash. Older records can still be read without this configuration. If the configuration is corrupted, the import explicitly rejects it and keeps the original data, rather than substituting a global template with the same ID. Temporary text is a local UI draft and cannot be treated as a pinned template or as an official configuration in a full backup. The database remains at v16 and backups remain at v20, with no new format migrations. Based on #581/#682.

## <span id="november-25-large-revision-draft-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-recovery-of-the-major-revision-draft" class="project-doc-anchor" aria-hidden="true"></span>November 25: Recovery of the major revision draft {#_11月25日-大型修订草稿恢复}

For large drafts that revise an entire chapter, the checkpoint can reference the complete artifact. Small drafts and older tasks keep their original inline form. On resume, the current task’s registration, the hash of the full text, and the byte count are checked. If the artifact is missing, truncated, or replaced, resumption fails explicitly and returns no partial text. Full backup and import preserve evidence of the reference throughout the same registered lifecycle. The formats remain database v16 and backup v20. Keep the original backup, the candidate, and the error information before taking any other action. Do not attempt recovery by manually editing the hash or clearing data. Based on #621 and #622; #662 only aligns the validation matrix and is not another format upgrade.

## <span id="november-23-long-run-and-complete-json-round-trips" class="project-doc-anchor" aria-hidden="true"></span><span id="november-23-long-running-tasks-and-a-complete-json-round-trip" class="project-doc-anchor" aria-hidden="true"></span>November 23: Long-running tasks and a complete JSON round trip {#_11月23日-长任务与完整-json-往返}

The main branch removes the long-task contract, the default 32 MiB checkpoint payload limit, and the default per-record read cap for JSON files. This keeps complete, valid originals intact across writes, restores, and backup reads and writes. Restore capacity explicitly specified by the caller is still checked. The formats remain database v16 and backup v20; no migration was added for this change. Non-string restore content and incorrect identities, references, or hashes are still rejected. Invalid packages are not partially imported. Based on #572.

Actual browser memory limits, disk quotas, and read failures can still cause operations to fail. Keep the original backup and checkpoints, and follow the recovery steps indicated by the error. Do not bypass checks by tampering with the hash or deleting originals. This change does not lift all the separate rules governing the outer format and decoding of world-sharing packages.

## <span id="november-21-mainline-database-v16-backup-v20" class="project-doc-anchor" aria-hidden="true"></span><span id="november-21-mainline-database-v16-and-backup-v20" class="project-doc-anchor" aria-hidden="true"></span>November 21: Mainline database v16 and backup v20 {#_11月21日-主干数据库-v16-备份-v20}

The foundation for cover repair verification now includes a materialized source index and retains jobs from two sources for the same work. The mainline database is at v16 and full backups are at v20, with explicit compatibility for v19 and the existing limits for older versions still in place. Jobs referenced by cover assets or adoption history are retained. Full cover generation and the UI have not yet shipped. Based on #508.

**The pinned source code for the official v4.0.8 release still uses database v14 and backup v18.** Do not infer the installer’s data formats from the version on the main branch. Keep old backups when upgrading, and do not open an upgraded database directly with an older version of the application. Verify rollback on an isolated copy. The workspace Root1/Root2 review contract does not yet have an official writer for imports, so no restore operation is being added. Per #562, see the [compatibility notes](/en/updates/compatibility) for versions.

## <span id="november-19-mainline-database-v15-backup-v19" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-mainline-database-v15-and-backup-v19" class="project-doc-anchor" aria-hidden="true"></span>November 19: Mainline database v15 and backup v19 {#_11月19日-主干数据库-v15-备份-v19}

The main branch adds lifecycle management for cover drafts, finished covers and adoption history, all owned exclusively by the work record. The database is now v15 and full backup exports are v19; import boundary checks cover v14–v19. Cover records and Blob ownership are restored with the work. Temporary response buffers are not exported. Source tasks referenced by cover history cannot be deleted directly. Both original images and candidates still require explicit author acceptance; this does not mean the full AI cover feature is available. Based on #492.

Keep a full pre-upgrade backup before upgrading. Do not open the upgraded database directly with the old application. To roll back, use an isolated copy to check backup compatibility. The v4.0.7 release still uses database v14 and backup v18. Map images drawn in memory are not included in project backups. Save the base map package separately; see [Maps](/en/features/longform/worlds-maps).

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

The current main-branch database is **v14**, and full project backups are **v18**. Information on v13/v17, pinned to v4.0.5, remains available under [Version compatibility](/en/updates/compatibility). Import strictly validates the legacy formats v14–v17 and the current v18 format. Do not edit version numbers by hand. If the tree structure is damaged, required relationships are missing, or sources conflict, the entire import is rejected and the original file is retained. After restoring, check the outline order, parent-child relationships, original tasks, and images. Moved legacy outline nodes and forward references to parent tasks are restored using the complete mapping.

Snapshots in external directories are distinguished by stable workspace identity, so two workspaces with the same name will not overwrite each other. If an automatic snapshot fails, check the message, keep the original draft and retry. Directory permission and device errors are shown separately from deliberate cancellation. If export reports a local association that cannot be confirmed, read the review notes first; do not delete history just to obtain the file. Handle private materials and shared content in backups according to their respective scopes. Do not mix original reference texts into other works. Based on [#307](https://github.com/yuanbw2025/storyforge/pull/307), [#328](https://github.com/yuanbw2025/storyforge/pull/328), [#395](https://github.com/yuanbw2025/storyforge/pull/395) and [#439](https://github.com/yuanbw2025/storyforge/pull/439).


Works are stored primarily in the local database for this site in the current browser. Autosave makes everyday editing easier, but it isn’t a substitute for a separate backup.
