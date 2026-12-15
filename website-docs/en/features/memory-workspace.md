# Local memory workspace

## Let an Agent use native project operations

For chapter reading, native editing, candidates or folder recovery, use the [MCP walkthrough](/en/guides/local-agent-mcp) and grant the target workspace. MCP operates through the open StoryForge window. Directly editing synchronized Markdown remains the file workflow below; avoid having both paths overwrite the same chapter simultaneously, and verify the saved result.

## A safe external-edit example

To ask a local Agent to revise a chapter, first export a complete backup, run “Check memory and local files” and confirm that project content has been written to the chosen folder. Ask the Agent to edit **only the relevant work’s chapter Markdown**. Preserve filenames, workspace identity, manifests and recovery evidence; do not bulk-edit `.storyforge`, run ledgers or hashes.

Check again in the app after editing. Inspect the difference and target work, review the candidate and impact plan, then adopt the change and reopen the prose. If both the app and disk changed the chapter, preserve both drafts and explicitly reconcile or choose between them. A newer file timestamp is not permission to overwrite.

| Result | Next step |
| --- | --- |
| Project-only change | Review and confirm writing to disk |
| Disk-only change | Review candidate and impact plan, then adopt |
| Both sides changed | Preserve both and explicitly reconcile or choose |
| Missing or damaged file | Inspect the original folder and recovery evidence first |
| Folder permission missing | Reauthorize the original folder, then recheck |

Inspection is not synchronization. **Read back the intended content in both the app and the disk file** to confirm completion.


## Identify the changed side before synchronizing

1. Export a full backup, then bind the current work’s local folder. Grant access only to the correct directory instead of overwriting with another work.

2. Select Check memory and local files. Inspection does not call models. Review project/local changes, conflicts, missing and damaged files separately.

3. Confirm project changes before disk writes. Local edits first become candidates/impact plans for scoped review/adoption. Explicitly resolve which side wins conflicts.

4. Recheck and open the original work afterward. Reauthorize expired permissions; recover interrupted writes through the recovery entry, not modified versions/hashes or cleared folders.


## External edits and interrupted writes

Data management checks actual bytes before adopting external files or confirming writes; unchanged size and modification time do not prove unchanged content. If the project version wins, original disk bytes are preserved before writing and readback. Concurrent external edits or a nonempty partial file after interruption retain the file and binding for conflict review instead of forced overwrite. The existing 64 MiB per-file and 256 MiB per-check read budgets reject oversized operations explicitly. Source: [#330](https://github.com/yuanbw2025/storyforge/pull/330).


The local memory workspace projects confirmed browser IndexedDB content into readable files on your disk. It is both an inspectable representation and a way for authors to edit supported content from the project or disk within safety boundaries.

## Project location

- Choose a storage location when creating a project, or bind, change, or reauthorize it later under Settings → Project storage workspace (设置 → 项目存储工作区).
- Selecting a folder does not immediately write files. The author initiates checks and confirms synchronization.
- Without a bound folder, the project still works in the browser database.

Typical layout:

```text
My novel/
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

## Routine synchronization

1. Bind or reauthorize the project folder.
2. Click Check memory and local files (检查记忆与本地文件). This performs local reads, parsing, hashes, scope, and dependency checks; it does not call models.
3. Inspect project changes, local changes, conflicts, missing/extra files, and damage.
4. Confirm project changes to write them to disk. Local changes first become candidates and impact plans, then require author adoption.
5. Explicitly choose which side wins conflicts. Preserve recovery evidence before overwriting or deleting.

## Editable and read-only scope

Workspace, World, Work, chapter Markdown, and each Work's `story-core.yaml` and `creative-rules.yaml` are directly editable. Harness runs, candidates, author decisions, adoption, and verification evidence enter the recovery capsule; high-risk ledgers and receipts remain read-only.

## Recovery

- Browser data still exists: reauthorize the original folder, check differences, then synchronize.
- Browser database lost: validate identity, manifest, recovery capsule, and file hashes before reconstructing official content and references.
- File System Access API unsupported: use workspace-package export/import.
- Keep a full JSON backup before major migration or deletion.

## Privacy and cost

File scans, difference checks, structural validation, impact plans, hashing, synchronization, and recovery run locally without model calls, so they consume no AI tokens. Only separately authorized AI generation, style learning, or semantic review calls your configured provider.

This currently does not include cloud synchronization, collaboration, automatic Git commits, or StoryForge server hosting.

## November 25: chapter-diverse recall and source checks

Longform recall interleaves the best fragment from each matching chapter before additional fragments from the same chapter, preventing one frequent chapter from occupying every slot. Later chapters win actual score ties without overriding real score differences. Nonmatches do not enter by recency alone; current/future-chapter, world-isolation and stale-source checks remain. This is bounded evidence selection, not sending the entire book on every call. Based on #600/#601.

## November 19: automatic local retrieval maintenance

Longform context reads maintain keyword blocks and chapter/volume summaries for the current work without a manual indexing button. Independent embedding services are in collapsed advanced options. Only an enabled service receives the query and selected historical passages. Changed text, sources or connection credentials invalidate old vectors. This does not rewrite author prose or rebuild frozen-world/game-runtime sources from a live work. Based on [#478](https://github.com/yuanbw2025/storyforge/pull/478).
