# Saving, backup, and recovery

## Restore through MCP

Authorize a new workspace import and have the Agent request the native full-JSON folder restore. Select the folder and exact files in StoryForge, review the preview, then restore independent copies. Preserve the returned recovery operation after interruption and reselect identical remaining files. Native workspace packages and bound folders use their own recovery entries; read back workspace identity and folder binding. Follow the [MCP steps](/en/guides/local-agent-mcp).

## Walkthrough: restore a complete backup as a checkable copy

1. Save current edits in the original environment. Open **Home → Data and backups**, verify the workspace and export complete project JSON. Confirm download completion and retain an untouched copy.
2. Open the same data entry in the target browser/client and choose full-backup import. **Do not use prose TXT, product-release JSON or a workspace package in this entry.**
3. Read format/reference validation before the “Import complete backup?” confirmation. This path creates a separate workspace copy and retains existing works. Do not edit version numbers or table lists to force validation.
4. Open the restored work from the library. Check first/last chapters, recent edits, characters, world references and key images, then candidates/runs you need to continue.
5. Plugin data can be restored, but executable plugin packages must be retained separately and reinstalled at matching versions. Check original attachments separately as described below.
6. Move regular work only after readback. **An import-success message does not replace inspecting prose and media.** Keep the original environment and backup rather than uninstalling or clearing data to test recovery.

Current main uses **database v22 / complete backup v20**. These are different version identifiers. Older numbers retained under dated history describe their historical versions.


## Deletion blocked by historical references

If local outline or prose deletion reports a historical run reference, retain the original content and run history, then export and inspect a backup. The local deletion is rejected atomically to prevent dangling targets in future complete backups. Unreferenced content and whole-work/project deletion follow their respective confirmation flows. Preserve an already damaged backup for separate investigation. The repair merged with [PR #301](https://github.com/yuanbw2025/storyforge/pull/301).

## Confirming deletion, import and export

Cancelling the backup also stops the associated project-deletion flow. Check the work and source before deletion. Preserve content and errors after a failed save or conflict, then inspect the original records. Import tasks stay bound to their original source, and late results cannot recreate that source after task deletion. Prose export retains root-level chapters in the work's canonical chapter order. Check the beginning, chapter order and end of the exported document. See [PR #255](https://github.com/yuanbw2025/storyforge/pull/255).

## Four different file types

| File | Purpose | Important distinction |
| --- | --- | --- |
| Markdown/TXT prose export | Reading, submission, external editing | Does not contain complete project relationships and run records |
| Product release JSON, such as a short-fiction release | Frozen delivery manifest for one product | Not a full project backup; do not use the project JSON import entry |
| Complete project JSON backup | Restore project data, registered records, and references | Use project JSON import in data management; the supported backup format must match |
| Local memory workspace / `.storyforge.json` package | Readable documents, recovery capsule, and validation information | Use workspace recovery or workspace-package import; not an ordinary prose ZIP |

The `.json` extension alone does not identify purpose. Short-fiction release JSON is a frozen work-version manifest. Data management exports full project backups. A workspace package is also JSON but has its own format and recovery entry.

## First backup

![Current data management: export/import and version history](/assets/current/data-current.png)

1. Open Home → Data and backups (首页 → 数据与备份) and select a workspace. Product-level Versions and export or General settings also provide backup entries.
2. Export complete project JSON and confirm the downloaded file exists.
3. Keep another copy elsewhere; include the work and date in the name.
4. Save important prose separately in a reading format.

## Are images, attachments, and runs included?

Complete project JSON exports registered data within the backup scope and makes registered shared media objects portable: it reads actual files, validates size and SHA-256, then embeds base64 content with its MIME type. Registered, ready media such as images are therefore not merely exported as local paths. Large media can make the JSON substantially larger.

This does not automatically bundle arbitrary external URLs, unrelated disk files, or unfinished downloads. Unready media, missing bytes, or failed integrity checks can block a complete backup. Repair the files and export again; do not mistake a failed download for a valid backup.

Recovery capsules can preserve runs, candidates, author decisions, and adoption evidence. These may include private manuscripts and context; full backups are not suitable public sharing packages by default.

## Workspace packages versus disk folders

Export workspace package (导出工作区包) in data management generates readable documents and a full recovery capsule from the **current browser project**, downloading `.storyforge.json`. It does not automatically merge unadopted disk edits. If the newest edits are on disk, check differences and confirm adoption before exporting.

Disk access depends on browser folder authorization. Readable Markdown alone is not complete recovery material. When moving devices, keep the entire folder including `.storyforge/`, or use a workspace package—not just chapter files. Recovery validates identity, manifests, the capsule, and hashes. Do not delete or alter validation files to bypass errors.

## What to check after recovery

Keep the original backup and folder; do not delete the old environment before verifying recovery. Check:

- Current project, works, chapter counts, opening/ending prose, and recent edits.
- Characters, settings, world references, and active plans or versions.
- Whether key images and other assets actually open, not merely appear in a list.
- Candidates, run records, and releases you still need.
- Whether workspace binding and authorization need reestablishing; inspect differences before choosing sync direction.

Workspace import rebinds identities of local objects. Some historical run receipts may consequently become “Needs review.” This explicitly signals changed references; it does not mean historical evidence was deleted. Do not treat an old success status as current-project verification.

Current complete export uses **v20** with database **v22**. Import validates registered v14–v19 and current v20 formats before conversion. It only adds empty collections for newly introduced tables, not invented memories or author decisions. Arbitrary old JSON is unsupported. Preserve rejected originals and errors; see [compatibility](/en/updates/compatibility). Do not change versions, add tables or remove fields to force import.

## Changing browser, device, or address

The web app, localhost, another port, or another browser may use different storage. Export in the original environment, then restore through the supported target entry. Check works, chapters, and key media before retiring the old environment.

Private browsing, clearing site data, or losing a browser profile may make local works inaccessible.

## Disk workspaces

Bind a folder under Settings → Project storage workspace (设置 → 项目存储工作区), then inspect differences in data management. Binding does not automatically write to disk; completing a model task does not automatically synchronize it either.

See [Local memory workspace](/en/features/memory-workspace).

## Data suddenly missing

First check the address, port, browser, and browser profile against the original environment. Do not immediately clear site data or overwrite the original folder.

Restore JSON or workspace packages through their supported entries. If an old backup is rejected, preserve it, read [compatibility guidance](/en/updates/compatibility), and submit feedback.

## Large project backups

The October 4 mainline update improves large JSON file reading and writing, reducing failures caused by constructing one complete string in memory. Image-heavy backups still need sufficient storage and processing time. Confirm the downloaded file exists and verify recovery in an isolated environment before retiring the original environment. Large-file support does not guarantee every device can restore a backup of any size.

Evidence: [Large backups and pause recovery](https://github.com/yuanbw2025/storyforge/commit/3ad7d59d).

### Text-adventure production evidence and large backups

The October 14, 2026 main-branch review confirms that [PR #119](https://github.com/yuanbw2025/storyforge/pull/119) improves production-evidence rebinding after backup import, authorized image recovery, and indexed run-ledger export. Open the restored text-adventure production and check frozen sources, Builds, illustrations, and recovery notices. Evidence requiring review is not publication permission; keep the old environment if media is missing or verification fails.

These main-branch changes came after the fixed v4.0.0 archives and do not automatically enter existing downloads. See [Text adventure](/en/features/interactive/text-adventure) for image-preserving revisions and standalone web packages; complete-project backups still use the dedicated recovery entry described here.

## November 29: Actual persistence, original copies and retired categories

Local Saved requires the original record/field transaction and readback. Failures in prose, work information, creative rules, story core, character/outline, history, power/geography, reference notes, foreshadowing, state cards and notes retain corresponding drafts with explicit retry. Old receipts cannot mark newer input/composition tails as saved. Wait for current persistence before navigation/reload. Candidate persistence still differs from formal adoption (050 series: #707/#709/#712/#715/#727/#729/#731/#732/#739/#740/#742–#746/#749–#754/#756/#758/#761–#764/#767/#768/#773/#779/#793).

Mainline #860 removes only old trees exactly matching retired history definitions, field schema and World ownership through the existing reference lifecycle. Startup handles this first; backup restoration handles it atomically only in the new workspace. Modified, reused, foreign or ambiguous trees are retained with reasons. Formal history and frozen world bytes remain; input backups/original workspaces are unchanged. This does not clear every item named history.

Current database v16/backup v20 remain. Project JSON backups exclude import-original copies: keep disk originals separately. See [versions](/en/updates/compatibility) for import/rollback and formal-package scope.


## November 27 follow-up: cover-generation results and complete recovery

AI covers now connect work-card generation, unadopted previews, explicit adoption and local recovery of saved responses. Full backups preserve images, candidates and provenance through existing lifecycles without a new database/backup version. After import, inspect the current work, old cover and recoverable results before adoption; do not generate again to recover an existing image. Wrong identities and missing/replaced evidence remain rejected. Retain original files and errors. Based on #685; see [work covers](/en/features/longform/planning).


## November 27: inspiration configuration follows existing backup lifecycles

Fixed inspiration-template content snapshots/parameters follow the existing Work-owned inspiration-workspace lifecycle. Import validates configuration structure/content hash before writes. Legacy rows without configuration remain readable; corrupt configuration retains originals and rejects explicitly instead of substituting a global template with the same ID. Temporary text is a local UI draft, not a fixed template or formal backup configuration. Database remains v16/backup v20 without a new format migration. Based on #581/#682.

## November 25: large revision-draft recovery

Checkpoints may reference complete artifacts for large whole-chapter revisions; small drafts and historical tasks retain inline forms. Recovery verifies run registration, full hash and byte length. Missing, clipped or replaced artifacts fail explicitly instead of returning partial prose. Complete backup/import retains reference evidence through registered lifecycles; formats remain database v16/backup v20. Preserve backups/candidates/errors rather than editing hashes or clearing data. Based on #621/#622; #662 aligns a validation matrix, not another format upgrade.

## November 23: long-run and complete JSON round trips

Mainline removes default 32 MiB run/checkpoint content envelopes and the default single-record JSON-file read cap so valid complete originals survive consistent write/recovery/backup paths. Explicit caller resume limits remain checked. Formats stay database v16/backup v20 without a new migration. Non-string resume content and invalid identity/reference/hash are rejected; damaged imports remain atomic. Based on #572.

Real browser memory, disk quotas and read failures can still stop operations. Retain original backups/checkpoints and recover explicitly from the error; do not alter hashes or delete originals to bypass checks. Separate world-sharing outer/decode limits are not universally removed.

## November 21: mainline database v16 / backup v20

Cover-repair proof foundations add materialization indexes and same-work dual-source-run retention at database v16/backup v20, explicitly retaining v19 and existing legacy boundaries. Tasks referenced by cover assets/adoption history remain protected; full cover generation/UI is not delivered. Based on #508.

**Released v4.0.8's fixed source remains database v14/backup v18.** Do not infer installer formats from mainline versions. Keep old backups and avoid opening upgraded databases with older programs; verify rollback in isolated copies. Root1/Root2 review contracts have no production import writer and add no restore operation. Based on #562; see [compatibility](/en/updates/compatibility).

## November 19: mainline database v15 / backup v19

Mainline adds Work-owned cover draft, asset and adoption-history lifecycles: database v15 and complete backup export v19, accepting validated v14–v19 imports. Cover records/Blobs restore with their work; temporary response buffers are excluded. Source tasks referenced by cover history cannot be directly deleted. Explicit adoption remains required; this does not open a complete AI-cover feature. Based on #492.

Keep the old complete backup before upgrading. Older programs must not directly open upgraded databases; verify compatible backups in isolated copies before reverting. Released v4.0.7 remains database v14 / backup v18. View-local painted-map images require a separate base-map package; see [maps](/en/features/longform/worlds-maps).

## November 13: saving, recovery and usage checks

Current main uses database **v14** and complete project backup **v18**; fixed v4.0.5's v13/v17 details remain in [compatibility](/en/updates/compatibility). Imports strictly validate legacy v14–v17 formats and current v18; do not edit version numbers manually. Damaged trees, missing required references or source conflicts reject the whole import while preserving the original file. After recovery, check outline order, parent relationships, original tasks and images. Moved old outline nodes and forward parent-task references restore through the complete mapping.

External-folder snapshots distinguish stable workspace identities, preventing same-name workspaces from overwriting one another. Snapshot failures retain drafts and show retry information; permission/device errors are distinct from deliberate cancellation. If export reports uncertain local references, review the explanation rather than deleting history to obtain a file. Private/reference material remains within its own scope rather than entering other works. Sources: [#307](https://github.com/yuanbw2025/storyforge/pull/307), [#328](https://github.com/yuanbw2025/storyforge/pull/328), [#395](https://github.com/yuanbw2025/storyforge/pull/395), [#439](https://github.com/yuanbw2025/storyforge/pull/439)。


Works are primarily stored in the current browser's local database for the current site. Autosave helps daily editing but cannot replace an independent backup.
