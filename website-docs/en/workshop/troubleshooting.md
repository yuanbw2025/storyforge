---
title: Plugin Failures and Recovery
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugin-troubleshooting-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="plugin-failures-and-recovery" class="project-doc-anchor" aria-hidden="true"></span>Plugin Failures and Recovery {#插件故障与恢复}

First, preserve the work, the original installer, and the error message. Do not clear site data or delete IndexedDB, and do not try an unfamiliar migration directly on the actual work. For a full backup, see [Backup and restore](/en/guides/backup-restore).

| Symptom | Check first | Next step |
| --- | --- | --- |
| No Workshop entry | Does this app version include the preview, and did you open the correct app path? | Open `/workshop` in that app and turn on the developer preview. For older versions, see [Current status](/en/workshop/). |
| Features are missing after installation | Installation and activation are separate. Is the correct work or world selected? | In “Installed,” confirm that you trust the plugin and enable it, then go to the workspace or the relevant history page. |
| A content pack has no button of its own | It has no interface for running code. | Check “Saved plugin content.” A dedicated interface requires the corresponding feature plugin. |
| Missing dependency or version mismatch | The plugin requires an exact version, not just any newer version. | Install the dependencies declared by the author. Do not edit the manifest to make it look compatible. |
| The target is reported as already replaced | A replacement plugin is already active for the same module in the same scope. | Disable the existing replacement before enabling the new plugin. |
| Catalog download failed | Does the URL point to JSON or the raw package? Check HTTPS, CORS, redirects, and the digest. | Ask the author to fix distribution, or obtain the trusted original file and install from it. Do not turn off browser security settings. |
| Files conflict for the same version | The ID and version match, but the file bytes differ. | The author should publish a new version. Do not overwrite the existing version. |
| Conflict when saving | Another tab or action has already updated the record. | Copy the unsaved text first, reload the latest record, then merge manually. Do not force an overwrite. |
| Data is missing after switching browsers | Did the domain, port, browser, or configuration change? | Return to the original environment, export a full backup, and import it into the new environment. Data does not automatically sync across addresses. |
| AI did not generate a result or the result cannot be confirmed | Check the model configuration, whether the author started the task, and whether the candidate has expired. | Check “AI Task History.” If the candidate expired or the result is unknown, verify what happened before retrying. Do not repeatedly retry blindly. |
| MCP tools are unavailable | Is the service running? Check the address, protocol, tool name, authentication, and browser network restrictions. | Follow the plugin instructions to check the local bridge or external service. Unsupported capabilities such as Apps cannot be enabled by editing prompts. |

## <span id="a-plugin-breaks-the-page" class="project-doc-anchor" aria-hidden="true"></span><span id="a-plugin-causes-a-page-error" class="project-doc-anchor" aria-hidden="true"></span>A plugin causes a page error {#插件导致页面报错}

Start by using the Workshop’s **safe mode**. If the page doesn’t open normally, append `?safe-plugins=1` to the Workshop URL in your current app. If the URL already has query parameters, use `&safe-plugins=1` instead. For example, `http://localhost:5173/storyforge/workshop/installed?safe-plugins=1`. Replace this example with your own URL.

Safe startup skips plugins before module evaluation. After disabling the faulty plugin, exit safe mode and check trusted plugins one at a time. If a plugin has already frozen the page in an infinite loop, close that tab first and open the safe startup URL directly in a new tab. Safe startup cannot stop a main thread that is already hung.

## <span id="upgrade-failure-or-older-content" class="project-doc-anchor" aria-hidden="true"></span><span id="if-the-upgrade-fails-or-you-need-older-content" class="project-doc-anchor" aria-hidden="true"></span>If the upgrade fails or you need older content {#升级失败或需要旧内容}

1. Keep a full backup and both the old and new packages. Record the plugin ID, version, and error message.
2. If migration validation or the transaction fails, the original data generation should be retained. Do not bypass the error by deleting data or changing the schema version.
3. Under “Installed,” select an available older data generation in **Data recovery and activity log**. If the corresponding package is missing, reinstall that exact version.
4. Recovery copies the old content into a new data generation without deleting the newer edits made before recovery. After recovery, review the content and then decide whether to enable the plugin.
5. If the plugin is disabled or its package is missing, check the original records under “Plugin workbench → Saved plugin content.” Being able to see the records does not mean a dedicated editing interface is still available.

Imported historical AI candidates and tool results remain read-only history. Importing them does not restore permissions to write to, query, or cancel old tasks. To continue creating in the new work, explicitly start a new task.

## <span id="submit-useful-feedback" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-submit-useful-feedback" class="project-doc-anchor" aria-hidden="true"></span>How to submit useful feedback {#怎样提交有用的反馈}

Record the StoryForge version or commit, the plugin ID, version, and digest, the browser and operating system, which work or world is involved, the step where the problem begins, the expected and actual results, and whether the issue can be reproduced in a separate test work. Attach a screenshot with sensitive information removed or a minimal example.

Do not attach actual private drafts, an entire browser database, or API keys. For code issues, contact the plugin author first. Issues with the host interface, installation, or data recovery can be submitted through the [Feedback Center](/en/feedback/). After making a fix, the author should still increment the version so users are not asked to install replacement files from unknown sources.
