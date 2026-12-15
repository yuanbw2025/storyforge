<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="local-memory-workspace" class="project-doc-anchor" aria-hidden="true"></span>Local Memory Workspace {#本地记忆工作区}

## <span id="let-an-agent-use-native-project-operations" class="project-doc-anchor" aria-hidden="true"></span>Let an Agent use native project operations {#让agent使用原生项目操作}

For chapter reading, native editing, candidates or folder recovery, use the [MCP walkthrough](/en/guides/local-agent-mcp) and grant the target workspace. MCP operates through the open StoryForge window. Directly editing synchronized Markdown remains the file workflow below; avoid having both paths overwrite the same chapter simultaneously, and verify the saved result.

## <span id="a-safe-external-edit-example" class="project-doc-anchor" aria-hidden="true"></span><span id="example-of-a-safe-external-modification" class="project-doc-anchor" aria-hidden="true"></span>Example of a safe external modification {#一次安全的外部修改示例}

Before asking a local agent to help revise a chapter, export a full backup, run “Check Memory and Local Files” once, and confirm that the project content has been written to the selected directory. Have the agent **edit only the chapter Markdown files for that work**, preserving the filenames, workspace identity, manifest, and recovery evidence. Do not let it make bulk changes to `.storyforge`, the run ledger, or hashes.

When you finish editing, return to the app and check again. If you see local changes, open the diff and confirm that it’s the original chapter and the correct work. Then review the candidate and the impact plan before accepting the candidate. Reopen the chapter text to verify it. If the same chapter was changed both in the app and on disk, there’s a conflict between the two versions. Keep both drafts before deliberately choosing or reconciling the content. Don’t use “the file on disk is newer” as a reason to overwrite with one click.

| Check result | Next step |
| --- | --- |
| Project changes only | Verify the changes, then confirm writing them to disk |
| Local changes only | Review the candidate and the impact plan, then adopt the candidate into the project |
| Changes on both sides conflict | Keep both copies and explicitly reconcile them or choose which side to keep |
| File missing or damaged | Check the original folder and recovery history; don’t start by syncing the deletion |
| No access to the folder | Grant access to the original folder again, then check the differences |

Finishing the check does not mean synchronization is complete. This round is only complete when **you can read back the content decided on this round from both the main text in the app and the file on disk**.


## <span id="identify-the-changed-side-before-synchronizing" class="project-doc-anchor" aria-hidden="true"></span><span id="before-syncing-identify-which-side-changed" class="project-doc-anchor" aria-hidden="true"></span>Before syncing, identify which side changed {#同步前先分清哪一边发生变化}

1. Export a full backup first, then link the local project folder. When the browser asks for permission, select the directory that actually belongs to the current work. Do not overwrite it with another work’s folder.

2. Click “Check memory and local files”. This only runs a check and does not automatically call the model. Review project changes, local changes, conflicts between the two, missing items, and corrupted items separately.

3. Changes made inside the project are written to disk only after you confirm them. Changes to local files first become candidates with impact plans; review their scope before adopting them into the work. For conflicts, explicitly decide which side takes precedence.

4. Once the operation is complete, check again and open the original work to verify its contents. If authorization has expired, renew it first. If saving was interrupted, use the recovery option first. Do not try to fix the issue by manually editing the version or hash or by clearing the directory.


## <span id="external-edits-and-interrupted-writes" class="project-doc-anchor" aria-hidden="true"></span>External edits and interrupted writes {#外部编辑与中断写入}

In Data Management, the actual file contents are checked before an external file is inspected or adopted, or before a write-back is confirmed. An unchanged size and modification time don’t mean the contents haven’t changed. When the project version wins, the original bytes of the draft on disk are preserved before the project version is written and read back for verification. If another editor modifies the file at the same time or an interruption leaves behind a nonempty partial draft, the file and its original binding are kept. Resolve the differences first instead of forcing an overwrite. Operations that exceed the read budget of 64 MiB per file or 256 MiB per pass are still explicitly rejected. Based on [#330](https://github.com/yuanbw2025/storyforge/pull/330).


The local memory workspace mirrors specific content from the browser’s IndexedDB in readable files on the user’s hard drive. The mirror can be checked against the source, and the author can edit supported content from either the project or the hard drive within safety limits.

## <span id="project-location" class="project-doc-anchor" aria-hidden="true"></span>Project location {#项目位置}

- You can choose where to store a project when you create it. You can also link or change its folder, or grant access again, later in “Settings → Project Storage Workspace”.
- Selecting a folder does not write any files immediately; the author reviews and confirms synchronization.
- If no folder is linked, the project can still be used in the browser database.

Typical directory:

```text
My Novel/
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

## <span id="routine-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="routine-sync" class="project-doc-anchor" aria-hidden="true"></span>Routine sync {#日常同步}

1. Link the project folder or grant access to it again.
2. Click “Check memory and local files.” The check only reads, parses, and hashes data locally and checks scope and dependencies. It does not call the model.
3. Review project changes, local changes, conflicts between the two, and missing, extra, or corrupted items.
4. The author confirms that changes made in the project can be written to disk. Local changes first produce candidates and an impact plan, and the author then confirms their adoption.
5. For conflicts, the author must explicitly choose which side takes precedence. Keep recovery evidence before overwriting or deleting anything.

## <span id="editable-and-read-only-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="what-s-editable-and-what-s-read-only" class="project-doc-anchor" aria-hidden="true"></span>What’s editable and what’s read-only {#可编辑与只读范围}

You can currently edit workspaces, worlds, works and chapter Markdown directly, as well as `story-core.yaml` and `creative-rules.yaml` in each work. The recovery capsule includes execution framework run records, candidates, author decisions, acceptances and verification evidence. High-risk ledgers and receipts in the capsule remain read-only.

## <span id="recovery" class="project-doc-anchor" aria-hidden="true"></span>Recovery {#恢复}

- If browser data is still present, reauthorize access to the original directory. Check the differences before syncing.
- If the browser database is lost, you can verify identity, manifest, the recovery capsule, and file hashes from the workspace, then rebuild the canonical content and references.
- In environments without the File System Access API, use workspace package export and import.
- Keeping a full JSON backup is still recommended before a major migration or deletion.

## <span id="privacy-and-cost" class="project-doc-anchor" aria-hidden="true"></span><span id="privacy-and-costs" class="project-doc-anchor" aria-hidden="true"></span>Privacy and costs {#隐私与费用}

File scanning, diff checks, structure validation, impact planning, hashing, synchronization, and recovery all run locally. They require no model calls and therefore use no AI tokens. The model service configured by the user is called only when the author separately starts AI generation, writing style learning, or semantic review.

Cloud sync, multiplayer collaboration, automatic Git commits, and StoryForge server-side hosting are not currently included.

## <span id="november-25-chapter-diverse-recall-and-source-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-cross-chapter-recall-and-source-verification" class="project-doc-anchor" aria-hidden="true"></span>November 25: Cross-chapter recall and source verification {#_11月25日-跨章召回与来源校验}

For long fiction, retrieval first interleaves the best passages from the chapters with matches, then fills the remaining slots with other passages from those chapters. This prevents one chapter with many matches from taking all the slots. When actual scores are tied, later chapters take precedence; the recency bonus cannot override a real score difference. Content that does not match cannot appear in the results on recency alone. Checks for current and future chapters, world isolation, and expired sources still apply. Retrieval selects a limited set of evidence; it does not mean the model receives the entire original text every time. Based on #600/#601.

## <span id="november-19-automatic-local-retrieval-maintenance" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-automatic-maintenance-for-local-search" class="project-doc-anchor" aria-hidden="true"></span>November 19: Automatic maintenance for local search {#_11月19日-自动维护本机检索}

When reading long fiction context, the system fills in missing keyword blocks and chapter and volume summaries from the current work and validates them. You do not need to build an index manually. The separate vector service is under advanced options, which are collapsed by default. Only when you enable it are the current query and selected historical passages sent. Changes to the text, source or connection credentials invalidate the old vectors. This does not automatically rewrite the author’s text or use the live work to reconstruct missing sources for a frozen world or game run. Based on [#478](https://github.com/yuanbw2025/storyforge/pull/478).
