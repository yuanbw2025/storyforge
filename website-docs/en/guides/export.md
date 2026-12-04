<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="export-delivery-and-sharing" class="project-doc-anchor" aria-hidden="true"></span>Export, delivery, and sharing {#导出、交付与分享}

## <span id="choose-the-entry-and-file-for-your-delivery-goal" class="project-doc-anchor" aria-hidden="true"></span><span id="choose-where-to-start-and-which-files-to-use-based-on-what-you-need-to-deliver" class="project-doc-anchor" aria-hidden="true"></span>Choose where to start and which files to use based on what you need to deliver {#按交付目标选择入口与文件}

| What I want to do | How to do it | What to check after export |
| --- | --- | --- |
| Give someone a long fiction work to read | Go to Long fiction → Versions and export, then select the main text in Markdown or TXT | Volume and chapter order, opening and ending, paragraphs, and formatting |
| Restore an entire workspace | Go to Home → Data and backups, select the workspace, then export the full project as JSON | The file downloads successfully; restoring it creates a separate copy |
| Share a final short fiction draft | Publish the short fiction work after completing the checks, then select the corresponding version to export | Version number, main text, editorial review, and delivery checklist |
| Hand off to screenwriting software | Publish an immutable screenplay version first, then choose Fountain, FDX, or PDF printing | Scenes, characters, dialogue, and page breaks |
| Deliver a comic | Decide whether to deliver the storyboard or visual version, then choose a format supported by that version | Page order, missing images, dialogue, and fonts |
| Make a motion comic in an external tool | Use the tool integration package to copy prompts shot by shot and organize reference assets | Slots, asset versions, duration, and start and end states |
| Share or playtest an interactive work | On the relevant product’s publishing page, select a version that has passed the checks | Confirm that the version actually supports a playable package or standalone export; check saved games separately |

Each time, check the current work and the version selector before clicking the format button. If the button is unavailable, check for missing items or an unpublished status. Do not rename a backup’s file extension to pass it off as a playable package. Before your first delivery, open a copy in another reader or a permitted target tool to make sure the recipient can read the file.

**Don’t send your only backup to a public group.** The reading copy, release JSON, world sharing package, workspace package, and full JSON contain different things. If you need to be able to restore your work, keep a [full backup](/en/guides/backup-restore) as well.


## <span id="recommended-delivery-sequence" class="project-doc-anchor" aria-hidden="true"></span><span id="recommended-delivery-order" class="project-doc-anchor" aria-hidden="true"></span>Recommended delivery order {#推荐交付顺序}

1. Check the currently selected work and version.
2. Address unconfirmed candidates, missing content, and blocking issues.
3. Save the release versions or history records you need.
4. After exporting, open the file and spot-check the beginning, ending, and key content.
5. Keep a separate full backup.

“Publish” usually means retaining an immutable local version. It does not mean the work automatically appears on a public website.

The publication JSON for short fiction stores the frozen delivery manifest. It is not the same as the full project JSON exported from Data Management or the `.storyforge.json` workspace package. For file formats, which media assets are included, and where to start a restore, see [Saving, Backup, and Restore](/en/guides/backup-restore).

## <span id="before-sharing" class="project-doc-anchor" aria-hidden="true"></span>Before sharing {#分享之前}

Check the rights to use the original text, images, audio, and reference materials. A full backup may contain private drafts, candidates, and run records. Files suitable for recovery may not be suitable for public sharing.

The animated comic adaptation package still needs to go into an external video tool. Completing the comic storyboard does not mean the visual version already has all its images.

Read more: [What versions mean](/en/concepts/versions) · [Privacy](/en/guides/privacy).

## <span id="november-25-actual-markdown-export" class="project-doc-anchor" aria-hidden="true"></span>November 25: Actual Markdown export {#_11月25日-实际-markdown-导出}

Markdown export for long fiction serializes the actual chapter content, preserving headings, lists and body text. Safe formatting with no Markdown equivalent may be retained as HTML fragments, with a note in the file: “To restore all formatting, use a full project backup.” Export is explicitly refused for unsafe legacy HTML or legacy HTML that cannot be represented safely. The manuscript remains unchanged; you can use a TXT reading copy or a full project backup instead. After exporting, open the file and check the beginning, end, lists and important formatting. A Markdown file is not a substitute for a full recovery package. Based on #593.

First decide whether you want to “share it with others to read,” “keep working on it in other tools,” or “restore the entire project later.”

| Product | Main delivery methods | Pre-delivery checks |
| --- | --- | --- |
| Long fiction | Main text in Markdown or TXT, JSON backup | Chapter order and actual text |
| Short fiction | Markdown, TXT, or JSON | Completion check, main text, editorial review, and versions |
| Screenplay | Fountain, FDX, or print | Scenes, formatting, sources, and both reviews |
| Comics | PNG, WebP, CBZ, or PDF, depending on the version | Storyboard or visual version, images, and lettering |
| Motion comic assets | Toolkit-specific packages of prompts and reference assets | Shots, asset versions, and constraints of the target tools |
| World | World sharing package | Semantic scope, sources, attribution, and license |
| Interactive work | In-app published versions and saves | Production completion requirements and actual play state |