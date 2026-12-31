<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="troubleshooting" class="project-doc-anchor" aria-hidden="true"></span>Troubleshooting {#故障排查}

## <span id="rejected-model-addresses-and-a-desktop-window-that-will-not-close" class="project-doc-anchor" aria-hidden="true"></span>Rejected model addresses and a desktop window that will not close {#刷新模型列表时地址被拒-或桌面窗口崩溃后关不掉}

- **Address rejected on refresh**. Check the protocol and host in [model settings](/en/getting-started/model-config). Use HTTPS on Android. Keep usernames and passwords out of URLs and put the key in its own field. Fix the address before refreshing. A local rejection happens before the provider receives the request.
- **Desktop window crashed**. Save first if possible. If the page process has exited, close the window and confirm exit. Reopen and check the last passage. Closing cannot confirm unsaved edits. Install updates separately.

## <span id="desktop-folder-selection-does-not-create-a-binding" class="project-doc-anchor" aria-hidden="true"></span><span id="the-folder-isn-t-linked-after-selection-in-the-desktop-app" class="project-doc-anchor" aria-hidden="true"></span>The folder isn’t linked after selection in the desktop app {#桌面版选择文件夹后没有绑定}

First, note the version, operating system, selected location, and error message, and keep the original binding and a full backup. Do not clear the app’s data or automatically move works. With the folder permissions fix on the main branch [#462](https://github.com/yuanbw2025/storyforge/pull/462), valid folder requests from the current trusted desktop window show “Project folder permissions.” Check the folder and select “Allow,” or cancel if you do not want to grant access. For protected locations, you can only use “Choose again” to select a regular project subfolder or cancel; system protections are not bypassed. After granting access, you still need to verify the first write in Data Management.

The official v4.0.7 release does not include this fix. The directory panel and binding restoration on the original machine still need to be verified, as does the subsequent official client release. Follow-up continues in [#300](https://github.com/yuanbw2025/storyforge/issues/300) and [#458](https://github.com/yuanbw2025/storyforge/issues/458). Please add details to the original ticket through the [Feedback Center](/en/feedback/) instead of opening a duplicate.

## <span id="recent-operation-traces-and-failure-summaries" class="project-doc-anchor" aria-hidden="true"></span><span id="recent-activity-and-error-summary" class="project-doc-anchor" aria-hidden="true"></span>Recent activity and error summary {#最近操作轨迹与故障摘要}

**If an error repeats**, list the steps in time order. Consecutive native errors with the same source, name and stack less than a second apart may appear once. Errors at least a second apart remain separate even if the earlier one arrives later. Review the summary and remove private information before sending it.

By default, the current main branch logs up to 20 local entries from the last 5 minutes, covering page categories, operation codes, and technical error categories. The old enhanced diagnostics toggle has been removed. An existing preference that explicitly disables logging remains in effect. Nothing is logged if the stored value is invalid or cannot be read. Fault summaries may include the native process, reason, and numeric exit code for the applicable platform. This does not enable automatic fault reporting. See [PR #535](https://github.com/yuanbw2025/storyforge/pull/535).

Check the preview first, then choose whether to send it through the existing error reporting flow. Continue using the basic summary if the backend is older or capability negotiation fails. The public feedback link does not include the extended trace. The trace does not record entered text, button text, work titles, manuscripts, model replies, web addresses, or secret keys. See [PR #301](https://github.com/yuanbw2025/storyforge/pull/301) for the scope of delivery and the backend integration status.

## <span id="interrupted-resource-loading-at-startup" class="project-doc-anchor" aria-hidden="true"></span><span id="resource-loading-interrupted-at-startup" class="project-doc-anchor" aria-hidden="true"></span>Resource loading interrupted at startup {#启动时资源加载中断}

**Loading failed before the home page appeared.** Check the network and the local launcher window. If the service stopped, restart it in the original folder, return to the same address and click “Reload application”. The startup page provides this button if the entry file fails to download. If it still fails, record the time, version and error, keep the original browser data and [report the problem](/en/feedback/bug). For a database version mismatch, follow the [version instructions](/en/getting-started/install) first.

Before the app opens, a recognized module or stylesheet loading failure triggers at most one automatic reload. If the failure persists, the error stays visible with an explicit reload option instead of reloading in a loop. Ordinary errors do not trigger this automatic recovery. Module failures after the app opens are still handled by the save barrier described below. The author must explicitly click to retry; no model tasks are started automatically, and work data is not cleared. The recovery safeguards in [PR #215](https://github.com/yuanbw2025/storyforge/pull/215) do not mean that all crashes or memory issues have been resolved.


First, note the current version, URL, product, steps you took, and full error message. The checks below are ordered to preserve your work and candidates as much as possible.

| Symptom | Check first | Next step |
| --- | --- | --- |
| Older works aren’t visible | Whether the address, port, browser, or browser profile has changed | Return to the original environment and export a backup |
| AI authentication or permission error | API key, provider, and model permissions | Confirm with the provider and avoid sending repeat requests |
| Insufficient balance or rate limiting | Account quota, concurrency, and the rate-limit message returned | Wait or adjust the account, then try again |
| Connection test succeeds but generation fails | Model capabilities, input length, and output limits | Test with a small task and keep the error text |
| Browser reports a cross-origin error | Base URL and proxy configuration | Follow the instructions on the Settings page to use a local proxy |
| Output is interrupted or empty | Current run status, model response, and network | First check whether there is already a recoverable result |
| Candidate has expired and cannot be accepted | Whether the source content changed while you were waiting | Check the current version, then regenerate or edit the candidate |
| Cannot publish | Missing chapters, unaccepted candidates, serious issues, and assets | Work through the checklist item by item |
| Cannot select a folder on disk | Browser capabilities, permissions, and runtime environment | Grant access again or use a workspace package |
| Older JSON import is rejected | Backup format and currently supported range | Keep the original and check the compatibility notes |
| Interface differs from the documentation | Pinned release, online deployment, and current main branch | Check the version notes and changelog |

## <span id="retrying-a-failed-module-load" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-retry-when-a-module-fails-to-load" class="project-doc-anchor" aria-hidden="true"></span>How to retry when a module fails to load {#模块加载失败时怎样重试}

If the error includes `Failed to fetch dynamically imported module`, `Importing a module script failed`, or a CSS preload failure, first check your connection and the address you’re visiting, then click “Retry” on the error page. The app will save pending edits before reloading the page. Running tasks may be interrupted. When you return, check the original run and its candidates first; don’t click Generate repeatedly.

If you see “Changes couldn’t be saved; the page wasn’t reloaded,” keep the current page open, resolve the save error, and try again. Don’t clear site data or assume it’s safe to refresh after a failed save. For other rendering errors, retry from the error page.

## <span id="do-not-start-by-clearing-data" class="project-doc-anchor" aria-hidden="true"></span><span id="don-t-start-by-clearing-data" class="project-doc-anchor" aria-hidden="true"></span>Don’t start by clearing data {#不要用清空数据作为第一步}

Refreshing, clearing the cache, and clearing site data are different actions. Clearing site data may delete the local database. Check the backup and the original environment first. Don’t delete the stored works just to fix the UI.

## <span id="a-useful-bug-report" class="project-doc-anchor" aria-hidden="true"></span><span id="submit-useful-bug-reports" class="project-doc-anchor" aria-hidden="true"></span>Submit useful bug reports {#提交有用的-bug-报告}

Use the [bug report](/en/feedback/bug) to provide the version, operating system, browser, module, steps, and expected and actual results. You can attach screenshots and sanitized logs. Do not upload API keys or private drafts.

If you can’t reliably reproduce the issue, it’s more helpful to say that it happened once and describe the conditions at the time than to guess at the cause.

Read on: [Upgrades and compatibility](/en/updates/compatibility).

## <span id="problems-and-failure-reports-in-downloaded-builds" class="project-doc-anchor" aria-hidden="true"></span><span id="reporting-issues-and-errors-in-the-downloadable-version" class="project-doc-anchor" aria-hidden="true"></span>Reporting issues and errors in the downloadable version {#下载版的问题与故障反馈}

In v4.0.2, go to “Home → General Settings → Issues and Suggestions”. If the page fails to render or startup is blocked, there is also a way to send feedback that does not depend on the project database.

### <span id="submit-a-problem-or-suggestion-inside-the-application" class="project-doc-anchor" aria-hidden="true"></span><span id="report-issues-or-send-suggestions-in-the-app" class="project-doc-anchor" aria-hidden="true"></span>Report issues or send suggestions in the app {#在应用内提交问题或建议}

1. Select “Report a problem” or “Suggest a feature.” The app doesn’t have to crash first: you can report unresponsive buttons, display errors, or anything you’d like improved.
2. Enter a title and describe the issue. For bugs, you can add steps to reproduce the issue and the expected result. The app will include its version, operating system category, and client type.
3. If you need diagnostic information, first click “View fault summary and send feedback,” review the contents, then select “Include the redacted error logs previewed below.” This is optional; you can submit feedback without error logs.
4. Select “I’ve reviewed what I entered and confirm that I want to send it to the maintainers,” then click “Submit feedback” and wait for the result. In-app feedback goes to the maintainers’ private inbox and isn’t automatically published on GitHub. If submission fails, your input remains available; follow the prompts to retry.

### <span id="use-the-fallback-web-form" class="project-doc-anchor" aria-hidden="true"></span>Use the fallback web form {#使用备用网页表单}

“Report an issue directly” and “Open the official feedback form with a summary” both open the feedback page in your browser. Feedback with a summary in v4.0.1 uses the same route. The summary is passed in the browser’s URL fragment, which is removed after it is read. The form is not submitted automatically.

Add a title, a description of the issue, and steps to reproduce it. Check “Additional information” before submitting. **The web form creates a public GitHub Issue**, so don’t attach manuscripts, credentials, or screenshots you don’t want to make public. You can go directly to [Bug report](/en/feedback/bug) or [Feature request](/en/feedback/feature).

The summary contains only the app build number, the operating system and browser categories, the error type and code location, and the type and time of any launcher failure whose details can be read. It does not include error message text, manuscripts, prompts, API keys, full URLs, disk paths, or the entire contents of the database.

The browser retains at most 20 errors from the last 7 days. The summary can include up to the 5 most recent errors, with up to 3 locations per error. The errors remain viewable after refreshing. The standard panel no longer offers a clear option; internal retention limits and expiration cleanup still apply. The full diagnostics JSON under “Data and Backups” is still downloaded separately and is not uploaded automatically.

If you have opted in to error reporting, the same native crash will not be queued for reporting again just because the local summary rotates or refreshes. New crashes at different times are still recorded separately. Turning off error reporting or performing a deletion clears the corresponding local deduplication records. This improvement addresses duplicate records; it does not mean the cause of native crashes has been fixed.

The portable launcher keeps a record of the latest failure and session status in `.storyforge/diagnostics/` in your home directory. If startup fails, you can manually open the official feedback page and choose to attach `last-failure.json`. Only certain types of issues are recorded, including ports in use, permission errors and process exceptions that can be caught. If the launcher detects on restart that the previous session did not end normally, it only marks it as “Unexpected interruption — needs verification”. Forced termination, power loss, a crash of the browser itself or failure before the diagnostic code loads may go undetected. Not every interruption is an application crash. Diagnostics are not a substitute for backing up your work.

## <span id="december-1-background-readability-and-desktop-diagnostics" class="project-doc-anchor" aria-hidden="true"></span><span id="december-1-background-readability-and-desktop-diagnostics-boundaries" class="project-doc-anchor" aria-hidden="true"></span>December 1: Background readability and desktop diagnostics boundaries {#_12月1日-背景可读性与桌面诊断边界}

If the background makes reading difficult, set the panel opacity to 100% in “General Settings → Theme Appearance” or switch back to the original theme. You don’t need to restore any work data. Transparent panels should not hide cover images on the home page, remove overlay background colors, or erase the high-contrast surfaces of the formal gameplay tutorial. These issues have been fixed (#891/#900/#906). For theme and font controls, see [Quick Start](/en/getting-started/quick-start).

Temporary permission or lock conflicts affecting local desktop diagnostic files trigger a limited number of asynchronous retries. A new context, withdrawal of consent, exiting the app, or a new session invalidates earlier retries. Neither the set of fields collected nor the scope of uploads has expanded. This fixes diagnostic operation logging; it does not mean that every cause of user crashes or every previously lost event has been addressed (#909).


## <span id="november-29-handling-failed-saves-and-desktop-faults" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-handling-save-failures-and-desktop-issues" class="project-doc-anchor" aria-hidden="true"></span>November 29: Handling Save Failures and Desktop Issues {#_11月29日-保存失败和桌面异常的处理}

If you see “Not saved” or “Save failed,” keep the source text and stay on the current page. Finish composing the Chinese text, then explicitly retry and wait for “Saved on this device.” Page switching is blocked to protect your draft; do not clear site data to bypass the block. In reading mode, use “Edit source.” Selecting text or double-clicking does not start editing.

Native Windows diagnostics use a bounded wait for very small differences between the renderer and main process clocks and still follow the existing authorization, field redaction, withdrawal, and exit procedures (#813). This does not establish that all crashes or gaps in historical traces had the same cause and have been resolved. A valid route through a bridge entrance in the shared built-in 3D environment where movement could stall during a floating-point substep has been fixed (#867). Continue reporting other intermittent movement stalls with the details of the scene where they occur. (renderer/main)


## <span id="november-23-ordinary-feedback-remains-available" class="project-doc-anchor" aria-hidden="true"></span><span id="november-23-the-standard-feedback-option-remains-available" class="project-doc-anchor" aria-hidden="true"></span>November 23: The standard feedback option remains available {#_11月23日-普通反馈入口保留}

Settings no longer includes “Feedback on your experience with writing reliability” or its controls for rating, saving, exporting, and clearing. This is not a request to rate again or erase your history. Existing local ratings remain unchanged; opening Settings neither reads nor modifies them. Bug reports, feature suggestions, formal quality checks, and the execution framework each retain their own entry point and scope. If you encounter a problem, continue to submit it with the issue summary, version, and reproduction steps below. Based on #579.

## <span id="november-21-feedback-drafts-diagnostics-and-entry-points" class="project-doc-anchor" aria-hidden="true"></span>November 21: Feedback drafts, diagnostics, and entry points {#_11月21日-反馈草稿、诊断与入口}

Bug reports and feature suggestions each retain their own follow-up selection and requests with unknown outcomes in the drafts on this page. A successful submission clears only the current draft, and the next feedback item starts with no follow-up option selected. Successfully submitting a feature suggestion does not clear the diagnostic preview for a separate bug report awaiting confirmation. Returning to retry still uses the original number, credentials, and request content. Based on #550.

For progress notifications, catching up on updates missed while offline, and unfollowing in “My Feedback,” see [Bug reports](/en/feedback/bug). Any existing preference that explicitly disables tracing still applies. Limited local diagnostics are on by default, but are not automatically reported. Standard settings hide development logs and Harness tools. Connection testing, proxy, feedback, and storage remain accessible. The “Getting Started” entry is now called “Sample Works Library” and still leads to the same place. The Forge Embers theme adds matching glowing coal and engraved textures without changing any work data. Based on #527/#532/#535/#545/#560.

## <span id="november-19-feedback-forms-and-screenshot-drafts" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-feedback-form-and-screenshot-draft" class="project-doc-anchor" aria-hidden="true"></span>November 19: Feedback form and screenshot draft {#_11月19日-反馈表单与截图草稿}

“Issues and suggestions” provides a full form for reporting bugs and suggesting features. You can select or paste screenshots, preview them, and remove them. You can attach up to three screenshots, with a limit of 2 MiB each and 4 MiB in total. Check the screenshots for private drafts, keys, and account information first. Canceling keeps the draft on this page. If submission definitively fails or the outcome is unknown, the reference number, message, and images are retained. Check the receipt first, then have the author explicitly retry. Nothing is automatically resent under a new number. If the old backend does not support the new fields or images, it will block submission. Do not treat a blocked submission as successfully received. Based on #488.

“Clear local error records” has been removed from the standard panel. Internal retention limits and cleanup on expiry still apply. Linux diagnostics now also record abnormal-exit and the exit code for abnormal exits; normal exits and deliberate terminations are not counted indiscriminately as crashes. References: #476/#487. For the versions covered by the official release, see the [compatibility notes](/en/updates/compatibility).
