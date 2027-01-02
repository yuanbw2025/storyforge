<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="home-tasks-covers-and-general-settings" class="project-doc-anchor" aria-hidden="true"></span>Home, tasks, covers, and general settings {#首页、任务、封面与通用设置}

## <span id="find-and-open-the-intended-work" class="project-doc-anchor" aria-hidden="true"></span><span id="find-and-open-the-correct-work" class="project-doc-anchor" aria-hidden="true"></span>Find and open the correct work {#找到并打开正确作品}

1. Go to “Home → Works Overview” and search by name or synopsis. You can filter by work type or status and adjust the sort order. If there are no results, clear the filters first rather than immediately creating a work with the same name.
2. Select a work to open “Work Details”. Check the title, synopsis, type, and character count, then click “Open Workbench”. Use “Recent Outputs” to view existing outputs. Opening a card does not automatically publish anything.
3. Use “Search → Search Local Content” to find manuscript text, characters, or setting details by text, type, and work. The results reflect content visible on this device. To search the original text of a frozen world version, go to “Data Exports” in the World Engine.
4. If the content differs after you switch browsers, domains, or clients, check the original environment and your backups first. Signing in does not automatically download your local works.

## <span id="find-a-plugin-after-switching-workspaces" class="project-doc-anchor" aria-hidden="true"></span>Find a plugin after switching workspaces {#切换工作区后找不到刚才的插件}

Follow [Installing and using plugins](/en/workshop/install) to enable the Workshop developer preview, then open the Workshop from the home page.

1. Open “Installed” and switch workspaces using the selector at the top. Even if you switch immediately, the tab stays on “Installed”.
2. Switching clears the previous work selection. For a work plugin, check the title in the new workspace. For a world plugin, select the current world.
3. To find a note written yesterday, return to yesterday’s workspace and work, then open the plugin. A missing note in another work is no reason to reinstall it.

## <span id="inspect-unfinished-tasks-without-duplicating-generation" class="project-doc-anchor" aria-hidden="true"></span><span id="check-unfinished-tasks-to-avoid-generating-duplicates" class="project-doc-anchor" aria-hidden="true"></span>Check unfinished tasks to avoid generating duplicates {#查看未完成任务-避免重复生成}

Open “Home → Task Center.” Check “Pending” first, then “In Progress,” “Ended,” and “All.” Open the task details to check its status, recent events, and whether there’s already a receipt for a final state. Then return to the product the task belongs to to review candidates, confirm, or resume. Home won’t accept candidates on your behalf or call the model again just because you opened a task.

For “Awaiting confirmation”, review the candidate first. If something failed, check which stage failed first. If the outcome is unknown, check the original request record first. Document import records separately indicate whether an import is being parsed, awaiting confirmation, imported or failed. Look up gameplay turns in the corresponding product save; don’t restart them from the authoring task list.

## <span id="upload-and-save-a-cover" class="project-doc-anchor" aria-hidden="true"></span><span id="upload-and-save-the-work-s-cover" class="project-doc-anchor" aria-hidden="true"></span>Upload and save the work’s cover {#上传并保存作品封面}

1. In the work details, click “Change work cover”, or select the work and open “Work cover”. Check the work’s title on the page first.
2. Click “Choose cover” and select a **PNG, JPEG or WebP image no larger than 5 MB and no more than 20 megapixels**. Choosing an image only updates the preview.
3. Check the composition and text, then click “Save cover”. Once you see “Cover saved”, return to the work overview and check it. Removing a cover also requires saving to take effect.
4. To discard the preview, click “Reload saved cover”. If there’s a version conflict, keep the image you intend to use, then load the current cover rather than overwriting it repeatedly.

Upload your front cover here. This option does not provide a spine, back cover, or print binding. The cover is included in the backup of the complete work. AI cover generation on other pages is a separate task. If you don’t know the result, check the original task first rather than paying to generate the cover again.

## <span id="theme-fonts-and-workspace-background" class="project-doc-anchor" aria-hidden="true"></span><span id="themes-fonts-and-workspace-backgrounds" class="project-doc-anchor" aria-hidden="true"></span>Themes, fonts, and workspace backgrounds {#主题、字体和工作区底板}

Open “General settings → Theme appearance”, choose a theme and check that body text, input fields and dialogs are readable. If the theme supports adjusting the workspace backing, drag the “Workspace backing opacity” slider. At 0% the background shows through; at 100% the backing is solid. Restoring the default sets it to 100%. Each theme remembers its own local preference. This changes the appearance of the interface, not the manuscript’s font files or the content of the work.

If the body text already uses a custom font, continue checking it with the body-text settings. The old “Warm Xuan Light Ink” has been removed; “Warm Xuan WenKai” is still available. Local preferences may differ when you switch devices.

## <span id="account-backup-and-feedback" class="project-doc-anchor" aria-hidden="true"></span><span id="account-backups-and-feedback" class="project-doc-anchor" aria-hidden="true"></span>Account, backups, and feedback {#账号、备份与反馈}

- In the new client, go to “StoryForge Account” to check your sign-in status, switch accounts, or sign out. Switching accounts does not isolate or delete local works. Use separate operating system accounts on shared computers.
- Under “Home → Data & Backups,” select a workspace before proceeding. Save a full backup before switching devices. See [Backup and restore](/en/guides/backup-restore) for the steps.
- Under “General Settings → Issues & Suggestions,” report an issue, suggest a feature, or view “My Feedback.” See the [Feedback Center](/en/feedback/) for how to access it and what is publicly visible.
- For models, usage, and prompts, see [Model configuration](/en/getting-started/model-config), [Costs](/en/guides/token-cost), and [Using prompts](/en/guides/using-prompts), respectively.
