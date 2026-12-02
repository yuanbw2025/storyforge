# Export, delivery, and sharing

## Choose the entry and file for your delivery goal

| Goal | Operation | Check after export |
| --- | --- | --- |
| Share longform prose for reading | Longform → Versions and export → Markdown or TXT | Volume/chapter order, beginning/end, paragraphs and formatting |
| Restore the whole workspace | Home → Data and backups → choose workspace → full project JSON | Download exists; import creates a separate copy |
| Share a finished short story | Complete checks, publish, then export the selected version | Version, prose, review and delivery manifest |
| Use screenplay software | Publish an immutable screenplay version, then Fountain / FDX / PDF print | Scenes, characters, dialogue and pagination |
| Deliver a comic | Choose storyboard or visual edition and its supported format | Page order, missing art, lettering and fonts |
| Make video externally | Copy per-shot prompts and organize references from the tool-adaptation pack | Slots, asset revisions, duration and start/end states |
| Share/play interactive work | Select a checked version in that product’s release page | Whether an experience package or standalone export is actually supported; check saves separately |

Check the work and version selectors before clicking a format. If disabled, inspect missing requirements or unpublished status. Renaming an extension cannot turn a backup into a game. Open a copy in another reader or supported target tool before delivery.

Do not publish your only backup. Reading files, release JSON, world packages, workspace packages and complete project JSON serve different purposes. Keep a [complete backup](/en/guides/backup-restore) for recovery.


## Recommended delivery sequence

1. Check the selected work and version.
2. Handle unconfirmed candidates, missing content, and blockers.
3. Save the required release or history record.
4. Open the exported file and spot-check its beginning, end, and key content.
5. Keep a separate complete backup.

“Publish” usually preserves a local immutable version; it does not automatically post the work to a public website.

Short-fiction release JSON stores a frozen delivery manifest. It is neither the complete project JSON exported by data management nor a `.storyforge.json` workspace package. For formats, media inclusion, and recovery entries, see [Saving, backup, and recovery](/en/guides/backup-restore).

## Before sharing

Check rights to source text, images, audio, and references. Full backups may contain private manuscripts, candidates, and run records; a recovery file is not necessarily suitable for public sharing.

Motion-comic packages still require an external video tool. Finished comic storyboards do not mean all visual-edition images are present.

Continue: [Version meanings](/en/concepts/versions) · [Privacy](/en/guides/privacy).

## November 25: actual Markdown export

Longform Markdown export serializes actual chapter content, retaining headings, lists and prose. Safe formatting without an equivalent Markdown representation may remain as HTML fragments, with a file notice to use full project backup for complete-format recovery. Unsafe/unrepresentable legacy HTML explicitly rejects export without changing originals; use a TXT reading copy or full backup. Open exports and check tails, lists and key formatting. Markdown files do not replace complete recovery packages. Based on #593.

First decide whether the goal is reading, further work in another tool, or future recovery of the entire project.

| Product | Main delivery | Check before delivery |
| --- | --- | --- |
| Longform | Markdown/TXT prose, JSON backup | Chapter order and actual prose |
| Short fiction | Markdown/TXT/JSON | Completion, prose, review, and version |
| Screenplay | Fountain/FDX/print | Scenes, formatting, sources, and dual review |
| Comic | PNG/WebP/CBZ/PDF, subject to version conditions | Storyboard or visual edition, images, and lettering |
| Motion-comic materials | Prompt/reference tool-adaptation package | Shots, asset versions, target-tool constraints |
| World | World sharing package | Semantic scope, provenance, attribution, license |
| Interactive work | Product releases and saves | Production completeness and actual play state |
