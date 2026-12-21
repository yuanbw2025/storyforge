# Local memory workspace: use, recovery, and privacy

> Current status: ✅ Completed in PRs #66 and #71 and merged into `main`. This guide describes currently supported functionality, not a proposal for a future design.

The local memory workspace mirrors established content from the browser’s IndexedDB as readable files on the user’s hard drive. It is a verifiable mirror of the database, not a passive backup: the author can make changes in the project or edit supported files on disk. In either direction, the author must return to “Data Management” to manually start the check and confirm the changes.

## Project location

- When creating a project, you can choose its “Project storage location” right away. The folder you select is the project’s local root directory. For example, if you choose
  `D:\StoryForge\我的小说\`, the project’s readable content, memory, and recovery evidence are all in that folder.
- You can also create the project first, then go to “Settings → Project storage workspace” to select or switch to any folder on a local drive. Settings is the only place to manage the location.
  “Data management” is only for verification, synchronization, and recovery.
- Browser security rules require the author to confirm permission when selecting a location for the first time, changing it, or restoring expired permission. The browser does not expose the full path, including the drive letter, to the web page.
  Settings therefore shows the folder name, while the system picker shows the actual location.
- Selecting or changing the location only saves the permission handle. The number of file writes remains 0. The old folder is not deleted. Go to “Data management” to review the differences and confirm.
  Only then is an image of the current project created in the new location.
- If you haven’t selected a folder, you can still use the project, but it exists only in the current browser’s database. Settings clearly displays “No project folder set yet”.

A typical project root directory looks like this:

```text
我的小说/
├─ storyforge.workspace.json
├─ worlds/
├─ works/
│  └─ <WORK-CODE>/
│     ├─ chapters/
│     └─ memory/
│        ├─ story-core.yaml
│        └─ creative-rules.yaml
└─ .storyforge/
   ├─ manifest.json
   ├─ recovery/
   ├─ runs/
   ├─ history/
   └─ trash/
```

## Everyday Use

1. Choose a project folder when creating the project, or set its location in “Settings → Project Storage Workspace”. Neither linking the folder nor reauthorizing access writes any files.
2. Click “Check Memory and Local Files”. The system only reads, parses, hashes, and checks scope and dependencies locally. It does not call a model or change either side.
3. Review the classifications and impact: project changes, local changes, matching changes on both sides, conflicts between the two sides, and missing, extra, or corrupt items.
4. For project changes, select “Confirm Writing Project Changes”. For local changes, first generate candidate field changes and an impact plan, then select “Confirm Adoption of Local Changes”.
5. For conflicts, explicitly choose the project version or the local version. Old files go into `.storyforge/history` first. Missing chapters are deleted only after explicit confirmation, and are copied to `.storyforge/trash` before deletion.

The files you can edit directly are workspace, world, and work files, chapter Markdown files, and the two Chinese-language semantic files for each work:

- `works/<WORK-CODE>/memory/story-core.yaml`: one-sentence story, story concept, themes, central conflict, plot pattern, main plot and subplots;
- `works/<WORK-CODE>/memory/creative-rules.yaml`: writing style, narrative viewpoint, tone and atmosphere, prohibitions, consistency rules, and special requirements.

These YAML files do not expose local numeric IDs, timestamps or reference IDs. External edits first become proposals for registered fields; the author can accept them only after CAS, work-scope and impact-plan checks.
If the story core or creative rules are missing, the files can only be restored from the project. The “Delete chapter” action cannot be used to remove canonical meaning.
Other confirmed project data, along with the execution framework’s runs, candidates, author decisions and evidence of acceptance and verification, all go into a read-only recovery capsule.
Changes to read-only evidence are quarantined and cannot be written back to the project. Rebuildable retrieval chunks, temporary import state, statistics and local handles are not treated as long-term memory.

## Harness and Long-Term Consistency

Harness continues to record input versions, candidates, author decisions, adoptions, and verification for formal AI workflows. When a run succeeds, fails, or is canceled,
Harness appends an explicit memory settlement entry in the same browser database transaction: `settled` if the run succeeds and all required adoptions are in place, or `incomplete` if the run fails, is canceled, or lacks any required adoption.
This step only writes to the local event ledger and marks the workspace dirty; it does not write to disk without action by the author.
The memory index stores only references to the original ledger and formal records; it does not copy their contents. Candidates are not promoted to Canon without the author's confirmation.
Only after the author completes manual synchronization does the workspace index show the current on-disk state as clean.

The generation context prioritizes confirmed facts, what characters know, states, items, timelines, and dependencies. Local full-text keyword search only provides evidence that links back to its source. Embeddings are excluded from memory records by default and can never be used to decide what counts as fact. Generative semantic review requires separate permission from the author and must take place in a billable Harness Run.

Fast Guard / Deep Audit on the chapter review page also run as standard, durable Harness Runs: each click makes at most one model call. Reports serve only as candidate evidence and never modify the chapter text automatically. After the chapter text changes, old reports and historical events remain available, but the current final-state attestation is explicitly marked stale. Running another audit creates a distinct record without overwriting earlier evidence.

## Recovery

- Browser data is still present: Select the original folder again, check it first, then handle the results by category.
- The browser database is lost: Select “Restore browser data from workspace”. StoryForge first verifies the workspace identity, manifest, recovery capsule, and each file’s hash, then creates the project and remaps numeric references. If recovery fails, it rolls back creation of the new project.
- During recovery, if a completed receipt from an earlier Harness run is tied to a numeric primary key from the original browser database, StoryForge retains all events and proposals, adds an explicit
  “Pending review” status, and rebuilds the recovery capsule and memory index. Old files are first moved to `.storyforge/history`, and the page shows how many items are affected.
- The browser does not support the File System Access API: Export or import a self-verifying workspace bundle.
- Sync is interrupted or access is revoked: Grant access again and rerun the check. A pending transaction writes only the unfinished files, without repeating model calls or applying accepted items to the database again.
- We still recommend keeping a separate full JSON backup before any major migration or deletion. JSON, workspace folders, and workspace bundles are complementary recovery options.

## Privacy, costs, and limits

- Folder reading, diff checks, structural validation, impact planning, hashing, and sync all take place locally. No content is uploaded and no model calls are made, so none of the user's AI tokens are consumed.
- The registered context is sent to the model service configured by the user and counts toward token usage only if the author separately starts AI generation, writing style learning, or a semantic review.
- Fast Guard / Deep Audit incur charges only when the author clicks to run them, with at most one call per run. Finding an issue does not trigger further model calls or edits to the draft.
- Workspace scans are limited to 64 MiB per file and 256 MiB total per scan or workspace package. Files over the limit are isolated before their contents are read.
- Even if a file's size and modification time are unchanged, every check that can run reads the actual bytes within the budget. The system distinguishes project changes from file changes based on their meaning and binds the current confirmation to the SHA-256 hash of the original bytes. Before writing, it saves an unaltered historical copy (including the UTF-8 BOM) and rechecks the on-disk contents before and after staging the write. If it detects that the author has changed the file again, the write is aborted and a new check and confirmation are required.
- Cloud sync, multi-user collaboration, automatic Git commits, and server-side hosting are not included.

## Disabling and Rolling Back

You can “Disable” the memory workspace at any time from the data management page. While disabled, existing directories are not read, checked, restored, or rewritten; IndexedDB, full JSON, main-text export, and manual JSON snapshots remain available. Re-enabling does not sync anything automatically; the author still needs to check manually. A release rollback only closes the new entry point; it does not delete existing directories, the run ledger, official content, or recovery evidence.
