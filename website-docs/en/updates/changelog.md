<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="changelog" class="project-doc-anchor" aria-hidden="true"></span>Changelog {#更新日志}

## <span id="_2027-01-02-·-version-history-feedback-and-post-chapter-review" class="project-doc-anchor" aria-hidden="true"></span>2027-01-02 · Version history, feedback and post-chapter review {#_2027-01-02-·-版本历史、反馈进展与章后整理}

- **[Version history](/en/guides/backup-restore)**. On the main branch, the list keeps only snapshot summaries in memory. To recover a large backup, select it and confirm “Restore as a new project” (#1344).
- **[My feedback](/en/feedback/bug)**. “Check progress” waits for an automatic check to finish. If stopping follow-up is unconfirmed, StoryForge retries later so other reports can still be checked (#1337).
- **[Local agent](/en/guides/local-agent-mcp)**. If post-chapter review finishes during a status check, the next check verifies the adoption result. Keep the original operation ID (#1335).
- **[Workshop](/en/guides/workspace#切换工作区后找不到刚才的插件)**. Switching workspaces quickly keeps the selected tab and avoids reusing a work from the previous workspace (#1328).
- **[AVG audio](/en/guides/avg-ai-media)**. Checking long original recordings during assembly and recovery uses less temporary memory and still verifies the original byte for byte (#1324).
- **[Downloads and upgrades](/en/updates/compatibility)**. Both v4.0.14 and v4.0.15 shipped on January 1. Check which fixes your package includes.

## <span id="_2026-12-31-·-novel-planning-android-writing-and-recovery" class="project-doc-anchor" aria-hidden="true"></span>2026-12-31 · Novel planning, Android writing and recovery {#_2026-12-31-·-长篇创作、安卓写作与保存恢复}

- **Novels**. [Character completion](/en/features/longform/planning) uses the selected template and fields. [Scene planning and prose](/en/features/longform/writing) focus on choices, actions and consequences. Use one scene or specify a count. Check the final action against the chapter outline (#1300).
- **Android**. Tap the chapter title to switch chapters and check a selection before editing. Saving after interrupted Chinese input and typing the first Pinyin syllable after a quick line break have been improved. In [short stories](/en/features/shortform), try an idea in chat, add a reply to your instructions and review drafts later (#1293, #1299).
- **[AI Town](/en/features/interactive/ai-town)**. New source selections survive a settings save. Save the source scope separately (#1311).
- **[Backups](/en/guides/backup-restore) and [troubleshooting](/en/guides/troubleshooting)**. The export page stops reading once it finds the latest valid automatic snapshot. Confirm closure if the desktop page process has exited. Refreshing models keeps the reason for a rejected address visible (#1284, #1286, #1292).
- **[Local agents](/en/guides/local-agent-mcp)**. Cancelling during startup now prevents recording or narration from starting later (#1281). [Tabletop play](/en/features/interactive/ttrpg) checks available actions against the same state within a single read (#1274).

## <span id="_2026-12-29-·-comic-panels-and-feedback-updates" class="project-doc-anchor" aria-hidden="true"></span>2026-12-29 · Comic panels and feedback updates {#_2026-12-29-·-漫画出图与反馈进展}

- [Novel to comic](/en/features/comic) now fills in an image model for the official OpenAI endpoint. Switching services preserves your edits, even an empty field. Check the model and try one panel first (#1265).
- In [My feedback](/en/feedback/bug), you can check for updates again after reconnecting. Marking an update as read only acknowledges the version you saw. A newer update received in another window stays unread. Stopping follow-up affects only the selected report (#1262, #1270).

## <span id="_2026-12-27-·-stable-release-v4-0-13" class="project-doc-anchor" aria-hidden="true"></span>2026-12-27 · Stable release v4.0.13 {#_2026-12-27-·-正式版-v4-0-13}

[v4.0.13](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.13) fixes an incorrect input length check that could block batch generation of volume outlines for long novels before sending the request (#936). After [upgrading](/en/getting-started/install), reload the source material and review it before confirming generation. The model provider’s context limit still applies. See [version compatibility](/en/updates/compatibility).

## <span id="_2026-12-27-·-paragraph-revisions-comic-forms-and-local-permissions" class="project-doc-anchor" aria-hidden="true"></span>2026-12-27 · Paragraph revisions, comic forms and local permissions {#_2026-12-27-·-逐段修订、漫画表单与本地授权}

- [Node-based authoring](/en/features/nodes) keeps the review panel open when the saved graph loads back unchanged. Select paragraphs, preview the revision and check the chapter after accepting it (#1241).
- [Novel-to-comics forms](/en/features/comic) now identify list inputs by their group and item number. Screen readers can distinguish the appearance fields of different characters (#1246).
- [Local Codex](/en/getting-started/model-config) fixes a Windows connection check that could be interrupted when a previous process still held its temporary folder open (#1237).
- [Local agent](/en/guides/local-agent-mcp) connection and permission messages follow the interface language. Node plans, prose adoption and language changes are checked against the current authorization (#1234, #1252).

## <span id="_2026-12-25-·-connection-tests-map-redrawing-and-task-recovery" class="project-doc-anchor" aria-hidden="true"></span>2026-12-25 · Connection tests, map redrawing and task recovery {#_2026-12-25-·-连接测试、地图重绘与中断恢复}

[AI Town](/en/features/interactive/ai-town) now keeps source checkboxes available when confirmation of the selected world version arrives late (#1232). Choose the starting point, select characters and locations, then save and reopen the draft to check. Note the original scope before selecting a world version again.

- [Model settings](/en/getting-started/model-config) clear previous test results when you switch services or models. OpenCode Go sends a session ID per conversation and suggests checking proxy forwarding if it is missing (#1208, #1210, #1218).
- **Responses and retrieval.** Fixed Gemini model prefixes, stream framing and error detection. Streaming retries are limited to explicit throttling or qualifying temporary outages. DashScope v3 and v4 embedding requests index up to 10 items per batch (#1216).
- [Map reference images](/en/features/longform/worlds-maps) use the selected direct or proxy connection for native Gemini redrawing. Compare the result with the original before applying the base map (#1217).
- [Writing assistant](/en/guides/assistant) stops an old task from starting if you stop or switch conversations during the recovery check. The [local agent guide](/en/guides/local-agent-mcp) explains how to check truncation receipts in all six interface languages (#1222, #1223).
- [Text adventure](/en/guides/text-adventure-first-game) now reports each package result once. Check the exported community package in your downloads before sharing (#1226).

## <span id="_2026-12-23-·-model-connections-startup-recovery-and-multilingual-receipts" class="project-doc-anchor" aria-hidden="true"></span>2026-12-23 · Model connections, startup recovery and multilingual receipts {#_2026-12-23-·-模型连接、启动恢复与多语言回执}

- [Model settings](/en/getting-started/model-config) update presets and reasoning model tests. GLM chat can switch to the local proxy and back on supported setups. See the screenshot (#1201, #1203).
- [Startup and diagnostics](/en/guides/troubleshooting) add manual reload when the entry file fails and retain out-of-order errors at least a second apart (#1197, #1199). [Portable builds](/en/getting-started/install) add startup guides in six languages (#1178).
- [Worldbuilding expansion](/en/features/longform/worlds-maps) preserves imported nonblank symbol strings (#1174). [Adoption and recovery](/en/guides/ai-workflow) improve chapter and character receipts and original diagnostics (#1191, #1194).
- Check original names and progress with localized prompts when [resuming a tabletop session](/en/guides/ttrpg-first-campaign), [reviewing adventure locations](/en/guides/text-adventure-first-game) or [loading an open-world save](/en/guides/open-world-first-game) (#1182, #1187–#1189).
- [MCP workflow experiments](/en/guides/local-agent-mcp) flag responses cut short by the model’s output limit. You can inspect any partial text, but it cannot feed the next step (#1205).

## <span id="_2026-12-21-·-six-languages-length-choices-and-task-recovery" class="project-doc-anchor" aria-hidden="true"></span>2026-12-21 · Six languages, length choices and task recovery {#_2026-12-21-·-六语言、篇幅选择与任务恢复}

- **Languages**: main now includes Simplified Chinese, English, French, German, Italian and Spanish interfaces and knowledge-base editions. Added [switching steps and an actual screenshot](/en/getting-started/install), including author-content and running-task boundaries (#993 and follow-ups).
- **Author-controlled length**: complete short drafts remain reviewable; longform defaults to one request. Shortform allocations show totals and differences, and eligible old budgets can return for editing. [Chapter writing](/en/features/longform/writing), [shortform](/en/features/shortform) and [whole-book drafting](/en/guides/assistant#one-click-book) explain expansion limits and recovery (#997/#1001).
- **Recovery**: added procedures for [outline confirmation conflicts](/en/features/longform/planning), [deleted node targets](/en/features/nodes) and [startup version errors](/en/getting-started/install), preserving settings, prior results and data (#1015/#1094/#1138).
- **Model settings**: explained official OpenAI retirement notices and SiliconFlow embedding-key rotation. Check the exact service and model, test manually and then switch; presets are not replaced automatically. See [steps](/en/getting-started/model-config) (#1011/#1144).
- **Development audit**: release verification, translation-source, type and regression-fixture changes are not each counted as new features. See [development records](/en/updates/development-status) for unmerged, unpushed and uncommitted work, and [compatibility](/en/updates/compatibility) for published packages.

## <span id="_2026-12-15-·-local-agents-operate-projects-through-mcp" class="project-doc-anchor" aria-hidden="true"></span>2026-12-15 · Local Agents operate projects through MCP {#_2026-12-15-·-本地agent通过mcp操作项目}

- **Connection and authorization**: a new [MCP walkthrough](/en/guides/local-agent-mcp), with actual Chinese/English screenshots, explains Codex/IDE configuration, separate library/workspace/settings/deletion grants, revocation and receipt recovery. An online authorization window has no fixed one-hour expiry; closing, revoking or switching accounts ends access (#991/#994).
- **Creation and import**: novels, nodes, worlds, adaptations and author-created interactive works follow native generation, review, adoption and readback. Original-to-adaptation creation, multi-JSON folder restoration and interruption recovery are documented. Bundled finished works are excluded by workspace identity.
- **Prose and saving**: chapter-order selection excludes future sources, and legacy retrieval distinguishes adjacent chapters. Character-save transaction and receipt wiring are fixed. See [writing/revision](/en/features/longform/writing), [imports](/en/guides/import) and [AI workflow](/en/guides/ai-workflow).
- **Upgrades and development**: mainline database v22/full-backup v20 boundaries are in [compatibility](/en/updates/compatibility). MCP fixes are merged; i18n is awaiting PR merge, while seated-companion/local follow-ups remain in [development records](/en/updates/development-status).

## <span id="_2026-12-13-·-project-mcp-and-i18n-development-records" class="project-doc-anchor" aria-hidden="true"></span>2026-12-13 · Project MCP and i18n development records {#_2026-12-13-·-更新项目mcp与国际化开发记录}

The [development record](/en/updates/development-status) now covers project MCP’s narrower creative scope, world/map and original/backup-restoration adapters, distinguishing its pushed state, the old branch’s dirty work and shared history. It also records local i18n follow-ups for panels, validation, task languages and built-in examples, plus a town-plan draft. These remain outside mainline and are not formal operating instructions. Mainline only adds traffic archives this round; existing guides and release facts are retained.

## <span id="_2026-12-11-·-qwen-discontinuation-notice-and-source-code-environment" class="project-doc-anchor" aria-hidden="true"></span>2026-12-11 · Qwen Discontinuation Notice and Source Code Environment {#_2026-12-11-·-qwen下线提醒与源码环境}

- **Model Settings**: Supplement with actual UI screenshots of the official `qwen-max` retirement plan, step by step: check the official date, retain the original preset, validate alternative models, and switch task routing. Remind that author configurations are not automatically replaced. See [Operation Steps](/en/getting-started/model-config#qwen-retirement-plan), main branch implementation [#978](https://github.com/yuanbw2025/storyforge/pull/978).
- **Source Installation**: After build dependency fixes, refine the Node requirement to 24.x patches at 24.15.0 or higher, and explain how to check the version and reinstall dependencies; installers and portable packages still start directly. See [Installation Guide](/en/getting-started/install), build fix [#982](https://github.com/yuanbw2025/storyforge/pull/982).
- **Development Status**: The [record](/en/updates/development-status) adds actual branch status for the town implementation, MCP project routing, and i18n/posture assistant follow-ups, distinguishing pushed, unpushed, uncommitted, and shared history; main branch sync does not double-count features for equivalent and zero net difference.

See [Version compatibility](/en/updates/compatibility) for the official package scope.

## <span id="_2026-12-07-·-additional-branch-development-status" class="project-doc-anchor" aria-hidden="true"></span>2026-12-07 · Additional branch development status {#_2026-12-07-·-补充分支开发状态}

[Development Log](/en/updates/development-status) supplements external MCP prototype node, editor, character chat, adaptation, and local and community adaptation scopes, updated to “pushed, workspace clean, not merged into main”; additionally registers 6 uncommitted contracts and routing drafts for AI Town. Old commits, main sync, equivalent patches, and uncommitted observations are retained respectively; they are not written as new release features. This round of main has only traffic archiving; existing operation guides and official version facts remain.

## <span id="_2026-12-05-·-furnace-maiden-full-manuscript-draft-login-recovery-and-complete-reference" class="project-doc-anchor" aria-hidden="true"></span>2026-12-05 · Furnace Maiden full manuscript draft, login recovery, and complete reference {#_2026-12-05-·-炉娘全书初稿、登录恢复与完整资料}

- **One-Click Long Fiction Writing by StoryForge companion**
: An agent conversation for independent long fiction can continuously prepare the entire book's settings, characters, volume and chapter and scene outlines, main text, and handoff memory from a single idea. The default is 1,000,000 characters of main text, divided into 21 volumes and 334 chapters, with adjustable length. Added step-by-step tutorials and actual interface screenshots explaining estimated call counts, pause, resume, preview, TXT export, and adoption of the whole book. See [StoryForge companion Tutorial](/en/guides/assistant#one-click-book) (#963/#965).
- **Local Login**
: Multi-port source, portable, and desktop local services share the account cache of the current system user; work and model settings remain independent per source address. Completed missing validation code buttons, same-tab refresh re-entry, logout status, and cache failure recovery. See [Installation and Login](/en/getting-started/install) (#939/#940/#956/#967).
- **Complete Profiles**
: Removed software Token capacity blocks for text requests and import and execution in each domain; retained explicit author consumption authorization, actual metering, source, and candidate confirmation. Complete written chapters will no longer cause volume and chapter outline preparation to fail due to exceeding 200 required resources. See [Model Configuration](/en/getting-started/model-config), [Import](/en/guides/import), [Cost](/en/guides/token-cost) (#934/#936/#945).
- **Local Codex**
: Clarified explicit compatibility switches and source checks for existing global instructions; preserved original requests and errors. See [Connection Steps](/en/getting-started/model-config#已有-codex-全局指令时) (#937).
- **Plugin Development Kit**
: Chinese and English download packages synchronized with current source summaries; operations continue to follow the [Plugin Development Guide](/en/workshop/develop) (#949).

See the [compatibility notes](/en/updates/compatibility) for the formal version scope. For unmerged development, cross-check with the [local branch record](/en/updates/development-status).

## <span id="_2026-12-02-·-screenshots-beside-the-interactive-tutorials" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-12-02-·-interactive-tutorial-with-screenshots-of-the-actual-interface" class="project-doc-anchor" aria-hidden="true"></span>2026-12-02 · Interactive tutorial with screenshots of the actual interface {#_2026-12-02-·-互动教程配实际界面截图}

Added 25 screenshots from real projects to the [tabletop role-playing](/en/guides/ttrpg-first-campaign), [text adventure](/en/guides/text-adventure-first-game), and [text-based open world](/en/guides/open-world-first-game) guides. They show step by step which buttons to click, where to enter information, and what results to expect. Click a screenshot to enlarge it. Both the Chinese and English versions were updated. The screenshots are based on mainline commit `ace5cebe`.

The walkthrough now also covers enabling the project and the missing steps “Analyze the playable starting point → Generate a strict brief → Save the brief revision”. It explains that handing the world off to a tabletop role-playing session creates a draft and corrects the classification of Fog Harbor: Chimes of the Lost Tide as an AVG. Separate images show play in built-in works and production by authors. The domain name used to connect to the model has been masked.


## <span id="_2026-12-02-·-three-complete-interactive-game-tutorials" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-12-02-·-complete-hands-on-tutorial-for-three-types-of-interactive-products" class="project-doc-anchor" aria-hidden="true"></span>2026-12-02 · Complete hands-on tutorial for three types of interactive products {#_2026-12-02-·-三类互动产品完整实操教程}

New standalone guides cover [tabletop role-playing](/en/guides/ttrpg-first-campaign), [text adventures](/en/guides/text-adventure-first-game) and [text-based open worlds](/en/guides/open-world-first-game). Each uses a narrowly scoped example objective to walk through preparation, where to start in the app, filling in fields, review, player saves, resuming and revision.

For tabletop role-playing, add separate paths for rules, seats, character creation, first-round adjudication, campaign continuation, and open preview. For text adventures, cover source processing, production artifacts, image-by-image confirmation, the main route and alternate routes, the release package, and standalone web export. For text open worlds, clarify the sequence: independent calibration and gray-box testing before release, then human playthroughs covering both endings after release. Then explain follow-up fix releases and validation of older saves. Sync the Chinese and English tables of contents, sidebars, and feature-page entry points. The procedures were checked against mainline commit `42bed2c7`.


## <span id="_2026-12-02-·-follow-up-review-of-installation-backups-and-model-settings" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-12-02-·-follow-up-review-of-the-installation-backup-and-model-settings-instructions" class="project-doc-anchor" aria-hidden="true"></span>2026-12-02 · Follow-up review of the installation, backup, and model settings instructions {#_2026-12-02-·-补查安装、备份与模型设置说明}

The [backup guide](/en/guides/backup-restore) corrects the current versions to database v16 and backup v20 and adds the missing steps for restoring to an independent copy and reading back each item. Older entries are still kept by date. The [model configuration guide](/en/getting-started/model-config) adds guidance on filling in fields, task presets, actual routing, and troubleshooting failures. It distinguishes the old output limits from current service capacity.

[Installation and Updates](/en/getting-started/install) explains how to choose between the installer, the portable package, and the source code, how to check checksums, and how to update with Git while keeping local changes. The examples page now covers opening, archiving, and working with copies. The privacy page corrects the guidance on reading agreements and on records of source code activity. The capability table puts the current status first, the AVG page highlights eligibility for experimental access, and the plugin guide clarifies which PRs have been merged and the facts about cloning the main branch. The Chinese and English versions are in sync, based on the actual mainline code at `b3676f7b` and the status of the PRs.


## <span id="_2026-12-02-·-detailed-panel-walkthroughs-and-shared-operations" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-12-02-·-fill-in-the-missing-practical-instructions-for-feature-panels-and-general-operations" class="project-doc-anchor" aria-hidden="true"></span>2026-12-02 · Fill in the missing practical instructions for feature panels and general operations {#_2026-12-02-·-补齐功能面板实操与通用操作}

Added [Home, tasks, and covers](/en/guides/workspace), [Forge Girl, discussion, and voice](/en/guides/assistant), and [Step-by-step guide to post-chapter tools](/en/guides/longform-tools). The guides walk through state extraction, item transaction logs, story timelines, cultivation events, scene fact-checking, reference searches, and reloading saved data.

Expanded the documentation for long fiction preparation, chapter writing, revision, character-driven storytelling, foreshadowing facts, reference analysis, writing style, multi-world maps, nodes, and local file synchronization. Added page-by-page instructions, input examples, checkpoints, and guidance for handling partial failures for short fiction, screenplays, comics, motion comics, and interactive products. The AVG documentation now covers the actual playthrough order for two presets, the distinction between rules and choices, asset binding, and staging cues. Added operating steps for importing, exporting, templates, usage, and three types of feedback forms.

Sync the tutorial contents and sidebars in Chinese and English, and correct the community submission instructions. Mark the old group bot guide as discontinued and keep its original text. Update the documentation site instructions with the current sign-in entry point and how to find tutorials.


## <span id="december-2-2026-·-task-based-operating-tutorials" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-12-02-·-task-based-how-to-guide" class="project-doc-anchor" aria-hidden="true"></span>2026-12-02 · Task-Based How-To Guide {#_2026-12-02-·-按任务操作教程}

Added the [Tutorial index](/en/guides/tutorials), [Your first AVG](/en/guides/avg-first-game), and [AVG images and sound](/en/guides/avg-ai-media). The AVG guides now also cover sealing the world, project presets, dialogue, rules and media assets, candidates for individual items, assembling and playtesting, returning saved work for revision, and what to do when experimental capabilities are disabled.

Add actionable steps and ways to verify the results for short fiction, screenplays, comics, comic dramas, tabletop role-playing, character chat, towns, long fiction, the world engine, writing style, and local memory. Put operating instructions first on feature pages and keep dated updates farther down. Make sure the tutorial index covers the existing guides on nodes, text games, import and export, models and candidates, backups, costs, and plugins. Distinguish drafts, candidates, finalized works, previews, publications, and archives. Do not describe preview or experimental entry points as finished features.


## <span id="_2026-12-02-·-v4-0-12-stable-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-12-02-·-official-release-of-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span>2026-12-02 · Official release of v4.0.12 {#_2026-12-02-·-v4-0-12-正式发行}

- **Getting started**: Sign in with an email verification code; you can use your existing community account. You can reopen existing local works from the sign-in page and work offline after signing in. Signing out or switching accounts does not delete your works.
- **Generation and recovery**: Fixed lazy loading for the prompts panel. The original text of candidates from older versions remains available to view and copy. To regenerate, explicitly start a new task. Current candidates are checked for integrity before display.
- **Appearance and connections**: Added a standalone copy of the Blue-Green Landscape theme and migrated the old Warm Xuan Paper Brush theme to Blue-Green Landscape. Added a reminder about the retirement of Sonnet 4.5 and updated security dependencies.
- **Downloads and upgrades**: See the [installation guide](/en/getting-started/install) for Windows, both Mac variants, Android, Arch, and portable packages. See the [compatibility notes](/en/updates/compatibility) for version, upgrade, and signing limits.

The source code is pinned to `b1fec6612a89024f98e651168248e5e108d8607d`. See the [official release](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) for downloads and full release notes.

## <span id="upcoming-clients-email-login" class="project-doc-anchor" aria-hidden="true"></span><span id="new-version-development-email-sign-in-in-the-client" class="project-doc-anchor" aria-hidden="true"></span>New version development: Email sign-in in the client {#新版开发-客户端邮箱登录}

On first use, sign up or log in with a verification code sent by email. After that, you stay signed in and can write offline. Existing works can still be reopened. Signing in does not upload manuscripts or model configurations. Client activity is tracked separately by account. Downloads and Git cloning remain public, and older packages are not retroactively modified. For instructions, see [Installation and sign-in](/en/getting-started/install) and [Privacy notice](/en/guides/privacy). Implementation commit: [e935fe0ec](https://github.com/yuanbw2025/storyforge/commit/e935fe0ec).


## <span id="december-1-scene-themes-long-text-and-formal-releases" class="project-doc-anchor" aria-hidden="true"></span><span id="december-1-scene-themes-long-form-text-and-formal-release" class="project-doc-anchor" aria-hidden="true"></span>December 1: Scene themes, long-form text, and formal release {#_12月1日-场景主题、长文本与正式发行}

- **Theme appearance**: Unified the Forge scene, completed the original blue-green artwork while keeping Emerald Waters and Mountains as a separate option, and completed the ink-wash artwork with Rainy Night and Morning Mist, seven ink-wash sets, and Warm Xuan Literary Kai. Forge is the default on first use. Of the 25 themes, 14 support a backdrop setting from 0–100%, currently defaulting to 100%, with existing preferences retained. The two Warm Xuan typefaces are clearly distinguished. See [Quick Start](/en/getting-started/quick-start) (#885/#888/#890/#891/#894/#895/#896/#898/#899/#901/#902/#907).
- **Display boundaries**: Transparent backdrops preserve toolbar text, overlays, work images on the home page, and high-contrast surfaces in the released game (#900/#906). Added safe Markdown support to natural resource overviews, supporting character bios, author notes, and sticky notes. Source text and the save workflow are unchanged. See [Worldbuilding](/en/features/longform/worlds-maps) and [Manuscript](/en/features/longform/writing) (#904/#905).
- **Manuscript and desktop**: Canceling a large paste before confirming no longer causes an unhandled rejection. Diagnostic logging retries a limited number of times when a temporary file is locked; undoing the action or entering a new context invalidates earlier retries. See [Troubleshooting](/en/guides/troubleshooting) (#892/#909).
- **Models and releases**: The official notice about older Sonnet versions applies only to the exact targets; saved connections aren’t replaced automatically (#910). For the official 4.0.10 and 4.0.11 releases, see [Compatibility](/en/updates/compatibility) and [Installation](/en/getting-started/install) for release timing, fixed tags, and upgrade scope.

Reviewed 26 merges into the main branch from the successful baseline `335e634c` through `b074eb64`. #884 and #903 count only as archival work; release preparation in #887 and #897 and corrections to engineering, baselines, and actual reading interactions in #889, #893, and #908 are not counted as separate new product features. Only existing product validation and release status were reviewed; product tests were not rerun. The [development log](/en/updates/development-status) retains the scope of work not yet merged.


## <span id="november-29-history-creation-power-systems-imports-and-real-persistence" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-historical-writing-power-systems-importing-and-actual-saving" class="project-doc-anchor" aria-hidden="true"></span>November 29: Historical writing, power systems, importing, and actual saving {#_11月29日-历史创作、力量体系、导入与真实保存}

- **Writing history**: Draft the overview and chronology separately or together using the current template. Create events from scratch, fill gaps or link events. Use the original event and keywords to refine only the selected fields. Select multiple recommendations → draft each separately → explicitly create new entries. Recovery and dismissal by keyboard are supported. See [Planning and history](/en/features/longform/planning) (#803/#808/#811/#812/#817/#821/#823/#825/#830/#835/#837/#839/#842/#853).
- **Power systems**: Select the exact record when rules share a name. Field-level AI and whole-path planning present candidates for the author to accept. Stages retain their stable identities and original lifecycles. See [Powers and worlds](/en/features/longform/worlds-maps) (#784/#792/#798).
- **Import and reference**: Bounded reading for TXT and MD files up to 512 MiB, with automatic chunking of complete requests. Shallow and in-depth reference analyses fetch original chunks as needed. Includes XLSX projection, Word structure comparison and PDF cancellation. Create a long fiction work from the source text or append a new volume; retain and download the original file. See [Import](/en/guides/import) and [References](/en/features/longform/references) (#721/#724/#737/#769/#770/#777/#800/#801/#802/#844/#846/#848/#854/#857).
- **Actual save status**: Basic information, rules, worlds, deities, resources, history, characters, relationships, outlines, detailed outlines, storylines, powers, cultivation, geography, multiple worlds, foreshadowing, status cards, sticky notes and author notes show their status based on what is read back after submission. On failure, the draft remains available for retry. Candidates also show “Saved · Not yet accepted.” Button clicks and the final character entered with an input method use the existing synchronization barrier. See [Backup and saving](/en/guides/backup-restore), [AI candidates](/en/guides/ai-workflow), [Characters](/en/features/longform/character-driven) and [Foreshadowing](/en/features/longform/facts-foreshadowing) (relevant save-related slices in series 050, #707–#793; #730/#773/#779).
- **Reading and manuscript text**: Extended safe Markdown support for history, characters, outlines, work-specific rules and world candidates. The source button, first click and recovery after failure retain the original write interface. Dense long texts require fewer index allocations. See [Manuscript text](/en/features/longform/writing) (#698/#699/#701/#702/#703/#712/#722/#725/#755/#810). In short fiction, reading back the same revision preserves the author’s draft ([#759](/en/features/shortform)).
- **Independent world histories and legacy data**: World-specific context, drafts, runs, author-initiated generation, research, brainstorming and field-level acceptance. Only legacy category trees specifically marked as retired are cleaned up, following their original lifecycle. See [World engine](/en/features/world-engine) and [Backup](/en/guides/backup-restore) (#847/#860/#865/#866/#869/#870/#871).
- **Connections, templates and desktop**: New Kimi defaults and protocol, notices for older Kimi and Volcengine models, and feedback when switching genre packs only partly succeeds. Windows diagnostics use a bounded clock wait; a stop-and-start issue in one built-in 3D bridge port has been fixed. See [Models](/en/getting-started/model-config), [Templates](/en/guides/using-prompts) and [Troubleshooting](/en/guides/troubleshooting) (#716/#735/#813/#867/#882).
- **Official v4.0.9**: Retains the actual release, installation information, feedback inbox and original-file notes already live with #879. See [Release notes](/en/updates/compatibility) for the pinned source and post-release improvements. No date is invented for the next version.

This round checked all 137 mainline merges in `22764e67…2d342326`. The remaining fixes to capacity assertions, current reading controls and save waits, strict typing, manuals and receipts, chunked bundles, and engineering checks are not counted as separate product features; #717/#828 are counted only in the archive. We did not rerun these product tests, erase historical failures, or treat engineering results as literary or device acceptance. For new development not yet delivered, see the [development log](/en/updates/development-status).


## <span id="_2026-11-29-·-v4-0-9-stable-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-29-·-official-v4-0-9-release" class="project-doc-anchor" aria-hidden="true"></span>2026-11-29 · Official v4.0.9 release {#_2026-11-29-·-v4-0-9-正式发行}

- **Feedback follow-up**: When submitting feedback, choose for each report whether to receive updates. In “My Feedback,” track whether it has been accepted, how the investigation is progressing, and which release contains the verified fix. Updates missed while offline are delivered when you reconnect, duplicate notifications and read statuses are handled, and you can stop following a report. Past reports without a subscription won’t be claimed automatically. See [Bug reports](/en/feedback/bug).
- **Editing and recovery**: Fixed specific paths for capturing input events, accessing the source code button, retaining candidate actions, and saving worldbuilding edits in succession. AI results still require explicit adoption by the author.
- **Import and connections**: Larger TXT and Markdown files use bounded reads and resumable chunk processing of decoded content. Actual device resources and model budgets still apply. Models officially retired by Ark are recognized without replacing the author’s existing configuration.
- **Upgrading**: Builds are available for Windows, two Mac variants, Android, and Arch x86_64, along with a portable version. Save your edits and export a backup before replacing the app. For the pinned source code, data formats, and procedures, see [Installation](/en/getting-started/install) and [Compatibility](/en/updates/compatibility). Hard crashes and unexpected interruptions whose root cause has not been confirmed remain open.

## <span id="november-27-2026-follow-up-·-ai-covers-complete-long-content-and-markdown-persistence" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-27-addendum-·-ai-covers-complete-long-form-content-and-saving-in-markdown" class="project-doc-anchor" aria-hidden="true"></span>2026-11-27 Addendum · AI covers, complete long-form content, and saving in Markdown {#_2026-11-27-追加-·-ai封面、完整长内容与-markdown-保存}

- **Work cover**: Enter a prompt on a Long fiction card to generate one image, then select “Use as cover” after previewing it. Local recovery is supported for images already returned and original responses already saved; requests with unknown outcomes are not automatically resent. See the [Planning guide](/en/features/longform/planning) for connection details, what gets sent, and costs (#685).
- **Complete materials and automatic output**: Removed the shared limits on single-source and character ratios, text and item counts, and the additional fixed output caps. Unknown capacities are no longer passed off as 4k or 8k. #695 then removed the old global, preset, and per-API-call output caps, as well as the remaining caps on long-body-text requirements and whole-chapter review. Content length targets and actual service limits remain in place. Node automatic output, Gateway reports, and recovery of usage accounting for original chat responses were corrected together. See [Models](/en/getting-started/model-config), [Nodes](/en/features/nodes), [Chat](/en/features/interactive/character-chat), [Review](/en/features/longform/continuity), and [Usage](/en/guides/token-cost) (#681/#695).
- **Reading and saving**: Safe Markdown and source editing are supported for world origins, cultures, the world engine, descriptions of resources, story cores and powers, relationships, reference highlights, and detailed encyclopedia descriptions and longtext. The first save preserves all whitespace, and editing can continue if saving reference material fails. After leaving exact comparison, a late update from a previous selection no longer overrides the new selection. Long candidates for story cores, characters, and outlines support Markdown. Returning to reading or accepting a candidate waits for the actual draft to sync. See [Worldbuilding](/en/features/longform/worlds-maps) and [Reading source](/en/guides/using-prompts) (#688/#692/#693/#694/#696).
- **Import and feedback**: Before importing reference material, the app flags items in the current work that share the same original or name. An earlier confirmation is rejected if the file or work changes. In “My feedback,” the offline button and notice update immediately. See [Import](/en/guides/import) and [Bug reports](/en/feedback/bug) (#689/#691).

This round reviewed the 13 main-branch merges in `0a447f38…27d3dffc`. #684/#687 concern on-demand loading of impact-analysis and reference baselines and receipt maintenance; #686 only tests platform undo and redo shortcuts. They are not listed as new product features. Database v16 and backup v20 remain unchanged; [stable releases](/en/updates/compatibility) and [unmerged development](/en/updates/development-status) are checked separately.


## <span id="november-27-2026-·-persistent-inspiration-templates-and-prose-fixes" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-27-·-persistent-inspiration-templates-and-main-text-fixes" class="project-doc-anchor" aria-hidden="true"></span>2026-11-27 · Persistent inspiration templates and main text fixes {#_2026-11-27-·-灵感模板持久化与正文修复}

- **Working Backward from Inspiration**: Single-world and multi-world modes each save template versions, parameters, and temperature for the work. You can follow the default, pin a version, save a copy and use it, restore the default, and keep pending text drafts. See [Inspiration and Planning](/en/features/longform/planning) and [Using Templates](/en/guides/using-prompts) (#581 foundation; #682 page and generation integration).
- **Manuscript**: If a reply contains repeated separators, the author can keep the latter section before accepting it. Markdown generation and continuation candidates are submitted before syncing. Input for long chapters reuses unchanged sections. See [Manuscript](/en/features/longform/writing) (#668/#671/#677).
- **Maps and Review**: Empty map sources confirmed by evidence can be registered, while genuinely missing or truncated sources are still rejected. Consistency review retains a snapshot of actual service capacity. See [World Maps](/en/features/longform/worlds-maps) and [Post-Chapter and Continuity](/en/features/longform/continuity) (#670/#672).

A check of the 17 mainline merges in `965a53a0…9ec67ee7` shows that the remaining merges #665/#666/#667/#669/#673/#674/#676/#678/#680 adjust project types, test wiring or generation instructions. #679 archives traffic. These do not count separately as new product capabilities. For released versions and subsequent work not yet merged, see the [compatibility page](/en/updates/compatibility) and [development log](/en/updates/development-status).

## <span id="november-25-2026-·-prose-editing-complete-material-and-import-review" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-25-·-main-text-editing-complete-materials-and-import-verification" class="project-doc-anchor" aria-hidden="true"></span>2026-11-25 · Main text editing, complete materials, and import verification {#_2026-11-25-·-正文编辑、完整材料与导入核对}

- **Manuscript editing**: Standalone long fiction now offers a live Markdown preview and source view. New blank chapters open in preview by default; existing chapters keep rich text. Both Markdown views share an undo history. Large pastes require confirmation first, externally committed manuscript text is synced, and AI suggestions for selected text still require explicit acceptance. See [Manuscript](/en/features/longform/writing) (#591/#603/#609/#612/#620); #594 was a preliminary prototype and #616 verified the workflow, so neither is counted again as a complete product.
- **Export and nodes**: Actual Markdown serialization preserves body text and lists, along with safe formatting boundaries. Manuscript nodes can jump to confirmed chapters in the same work. See [Export](/en/guides/export) and [Nodes](/en/features/nodes) (#593/#599).
- **Manuscript and post-chapter work**: The intended length, revisions that bring the draft closer to that length, the best draft, and unknown requests are retained. Post-chapter organization and memory now use V2, with complete state, reconciliation, and quotations preserved without truncation. See [Manuscript](/en/features/longform/writing) and [Post-chapter work](/en/features/longform/continuity) (#592/#595/#597/#598).
- **Cross-chapter recall**: The best excerpts from matching chapters are selected in an interleaved order, with later chapters taking priority on ties. Checks on sources, worlds, and future chapters are retained. See [Memory](/en/features/memory-workspace) (#600/#601).
- **Planning and copilot**: Outlines, whole-volume planning and replanning, characters, storylines and story core, inspiration, rules, and state evolution distinguish usage-accounting estimates from actual dispatch limits. Explicit constraints from the author, templates, and skills are retained. See [Planning](/en/features/longform/planning), [Characters](/en/features/longform/character-driven), and [Usage](/en/guides/token-cost) (#602/#604～#608/#611/#614/#632).
- **Worlds and comparison**: Worldbuilding candidates let you navigate directly to each change, copy the entire candidate, and locate the input. Expansions and maps are assembled and frozen according to the actual capacity of the creative connection. Incomplete sources block dispatch. Queries still respect the provider contract, and timeline reconstruction no longer imposes an extra reduction on the output recorded for it. See [Worldbuilding](/en/features/longform/worlds-maps) and [Facts](/en/features/longform/facts-foreshadowing) (#525/#610/#613/#643/#647/#649/#650).
- **Import**: If there is no text layer, the original is explicitly retained. CSV rows and columns have a read-only preview. Duplicate names are flagged for chapters, characters, and entries in the same category or world group, without changing the existing write rules. Chunk capacity is allocated based on the actual request. See [Import](/en/guides/import) (#617/#619/#624/#625/#628/#629/#633/#637/#644/#648).
- **Creation tools**: Short fiction retains long fields and review issues in full. Preproduction inputs for screenplays, comics, and motion dramas are organized according to verified capacity. Comics, motion dramas, AVG, text adventures, and open worlds use more compact workspaces; the last two add local title filtering. See [Short fiction](/en/features/shortform), [Screenplay](/en/features/screenplay), [Comics](/en/features/comic), [Motion drama](/en/features/motion-drama), [AVG](/en/features/interactive/avg), [Text adventure](/en/features/interactive/text-adventure), and [Open world](/en/features/interactive/open-world) (#585～#588/#590/#596/#627/#630/#631).
- **Interactive play and read-aloud**: Inputs for character dialogue, the town director, and text games follow their respective capacity and freezing rules. Tabletop role-playing retains the full meaning of player intent and clarifications without truncation. Read-aloud no longer silently cuts off the end, and actual TTS and resource limits are still checked. See [Character chat](/en/features/interactive/character-chat), [AI town](/en/features/interactive/ai-town), and [Tabletop role-playing](/en/features/interactive/ttrpg) (#636/#638/#639/#641/#642/#645).
- **Recovery for large tasks**: The native bridge, when it supports the new capability, assembles a single complete POST internally. Checkpoints for major revisions reference complete artifacts and verify the full text. Output is compressed when necessary based on actual overflow. See [AI recovery](/en/guides/ai-workflow), [Backup](/en/guides/backup-restore), and [Models](/en/getting-started/model-config) (#615/#618/#621/#622).

This review covered `77d1b1c7` through `a6362b7e`. #589 and #623 are traffic archives; #626, #640, and #653–#663 are corrections to tests, receipts, or check criteria; #651 is release notes; and #652 wraps up legacy unreachable files and standalone contract entry points. None count separately as new products. See the [development log](/en/updates/development-status) for the actual gaps in the #646 entity-completion integration and the remaining scope of 037, and the [compatibility page](/en/updates/compatibility) for the facts about official releases.

## <span id="november-23-2026-·-complete-content-setting-length-and-shortform-layout" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-23-·-full-content-setting-length-and-short-fiction-layout" class="project-doc-anchor" aria-hidden="true"></span>2026-11-23 · Full content, setting length and short fiction layout {#_2026-11-23-·-完整内容、设定篇幅与短篇布局}

- **Retention of long content**: Applicable workflows retain the full original responses already returned, the author’s revisions, plans, and the ends of structured candidates. The old shared content and count caps have been removed. Explicit finite budgets, identity, reference, and expiration checks, and the rule against resending requests with unknown outcomes remain in place. See [Model configuration](/en/getting-started/model-config) and [Planning](/en/features/longform/planning) (#565/#566/#569/#573).
- **Single setting field**: The workflow uses the complete source, captures the intended length and the actual count, and supports iterative improvement, recovery of the best draft, and explicit adoption. See [Settings and maps](/en/features/longform/worlds-maps) (#570 prerequisite, #578 product delivery).
- **Entries and tabletop role-playing**: Entry extraction from complete sources now uses V2 tasks, with finer distinctions based on actual evidence and recovery after a refresh without resending. The original tabletop role-playing intent draft retains its full ending; the downstream semantic entry points still need to be consolidated. See [Import](/en/guides/import) and [Tabletop role-playing](/en/features/interactive/ttrpg) (#567/#571; #574 is not counted as delivered).
- **Backups and world compilation**: The default caps on long JSON and checkpoint envelopes and on compiled content have been removed. Explicit caller limits, atomic imports, handling of actual resource failures, and separate rules for sharing packages still apply. The format is unchanged. See [Backups](/en/guides/backup-restore) and [World engine](/en/features/world-engine) (#572/#575).
- **Interface**: Header editing, tabs and second-level pages, and the chapter-by-chapter dropdown are more compact in Short fiction. The AI Town library search, production page, and mobile forms are more compact. Screenplay editing takes priority, with expandable access to versions and export. Access to reliability scoring has been retired; existing local records and access to bug reports and suggestions remain. See [Short fiction](/en/features/shortform), [Troubleshooting](/en/guides/troubleshooting), [AI Town](/en/features/interactive/ai-town), and [Screenplay](/en/features/screenplay) (#579/#580/#582/#583). Save acceptance checks for #576/#577 are based on the current behavior when focus moves outside and on the source editing controls; they are not counted as new features.

Check `cafb4359…e91a0955`; #564/#568 only archive traffic. For the official releases and what has not yet been delivered, see [Compatibility](/en/updates/compatibility) and the [Development Log](/en/updates/development-status).

## <span id="november-21-2026-·-save-read-workflows-preparation-and-reference-analysis" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-21-·-saving-reading-preparation-and-reference-analysis" class="project-doc-anchor" aria-hidden="true"></span>2026-11-21 · Saving reading, preparation, and reference analysis {#_2026-11-21-·-保存阅读、准备与参考分析}

- **Saving and reading**: The five natural-language fields show their locally saved values based on what was actually submitted and read back. They support safe Markdown rendering, viewing and copying the source, and explicit editing. State conflicts are left for the author to resolve. See [Natural-language fields](/en/features/longform/worlds-maps) (#510/#511/#515).
- **Preparation and story core**: Organizing, comparing, deepening, and positioning can be run independently, with templates tied to each action. The seven story core fields use the templates activated by the author for each operation; methods are no longer appended behind the scenes. See [Planning](/en/features/longform/planning) and [Using prompts](/en/guides/using-prompts) (#526/#531/#556).
- **Book analysis**: The complete source and evidence from later sections are retained. Analysis is split into layers dynamically according to the service actually used, with checkpoints and the original response from each layer retained. The final step uses the method built into the code, and the entry point for the intermediate book-analysis template has been removed. See [Reference analysis](/en/features/longform/references) (#521/#534/#536/#558).
- **Maps and towns**: All three visual styles can be rendered procedurally. You can independently choose to connect a reference image and compare enhanced images before accepting one. Accepted images support isolated local caching; for migration, save the base map package separately. Reading back a town’s source no longer overrides the selection just loaded. See [Maps](/en/features/longform/worlds-maps) and [Towns](/en/features/interactive/ai-town) (#507/#517/#519).
- **Entry points and feedback**: The sidebar is narrower, duplicate humanities and history navigation has been removed, the examples entry point has been renamed, and standard developer tools are hidden. Feedback follow-up, independent selection for each draft, and recovery for unknown requests are supported. The forge ember material has been updated. See [Planning](/en/features/longform/planning), [Troubleshooting](/en/guides/troubleshooting), and [Bug reports](/en/feedback/bug) (#527/#532/#535/#539/#540/#545/#550/#559/#560).
- **Releases and foundation**: The official v4.0.8 release adds an Arch desktop package; v4.0.9 is pending release. On main, the cover foundation uses database v16 and backup v20. Import capacity prechecks, destination conflicts, the legacy author API, and the workspace backup review contract are delivered only at the foundation level. See [Installation](/en/getting-started/install), [Backups](/en/guides/backup-restore), [Compatibility](/en/updates/compatibility), and [Development log](/en/updates/development-status) (#508/#538/#543/#561/#562).

Check `1040c4b6…b4f8bff0`. Release shards, strict typing, capacity fixtures, handbook initialization, and fixes to measurement receipts (#509/#512/#514/#516/#520/#522/#523/#524/#530/#533/#537/#542/#548/#552/#554/#555/#557) do not count separately as new product features.

## <span id="_2026-11-20-·-feedback-progress" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-20-·-progress-on-addressing-feedback" class="project-doc-anchor" aria-hidden="true"></span>2026-11-20 · Progress on addressing feedback {#_2026-11-20-·-反馈处理进展}

- When submitting feedback, you can opt in to progress updates for each item. In “My Feedback,” you can see when items are accepted, under investigation, or merged and awaiting release, as well as which releases have verified fixes. Duplicate notifications are filtered out, and you can explicitly mark notifications as read, catch up on notifications missed while offline, or stop following an item. See [Bug Reports](/en/feedback/bug) for available actions and retention limits, based on [#545](https://github.com/yuanbw2025/storyforge/pull/545).

## <span id="november-19-2026-·-optional-world-map-art-enhancement" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-19-·-optional-visual-enhancements-for-the-world-map" class="project-doc-anchor" aria-hidden="true"></span>2026-11-19 · Optional visual enhancements for the world map {#_2026-11-19-·-世界地图可选美术增强}

- For simple line drawings, picture-book illustrations, or continuous painting, you can use the procedurally generated map as is or select an image connection that supports reference images to generate an enhanced candidate. Image and writing connections can be selected separately. Connections that only handle text, only view images, or only generate images from text cannot redraw the map.
- The author compares the candidate with the original before deciding whether to use it. The software continues to handle text, towns, rivers, roads, and layer filtering. The enhancement is composited within the bounds of the original landforms, and model-generated details still need to be checked.
- Adopted enhancements can be restored on this device. Changing the terrain suspends use of the old image; changing place names does not require redrawing it. To back it up or switch devices, export the base map package separately. If saving fails, the current image is retained. Stopping the wait or encountering an API failure will not trigger an automatic resend. See [World maps](/en/features/longform/worlds-maps) for instructions, based on the [feature commit](https://github.com/yuanbw2025/storyforge/commit/8ef1cbe03).

## <span id="november-19-2026-·-maps-model-capacity-and-longform-editing" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-19-·-updates-to-maps-model-capacity-and-long-fiction-editing" class="project-doc-anchor" aria-hidden="true"></span>2026-11-19 · Updates to maps, model capacity, and long fiction editing {#_2026-11-19-·-地图、模型容量与长篇编辑更新}

- **World maps**: The 2D atlas offers simple line art, picture-book illustrations, and continuous painting. It supports 18 layers, adjustable text size, and PNG export in the current art style. Base map images are saved separately in a base map package. Fixed seams between adjacent land tiles. See [Maps](/en/features/longform/worlds-maps) (#493/#495/#501).
- **Models and retrieval**: Automatically detects the capacity of the selected connection and shares the budget between previewing and sending. The local index is maintained with the work, and vector settings have moved to advanced options. Task routing is locked before structured extraction. See [Model configuration](/en/getting-started/model-config), [Workspace retrieval](/en/features/memory-workspace), and [Import](/en/guides/import) (#472/#478/#503/#502).
- **Long fiction**: Reorganized work library cards and the existing entry point for manual covers. Parts of the worldbuilding layout are more compact, and input areas are resizable without changing the existing paths for saves and candidates. Fixed incorrect rejection of work-state compression and stalls when adopting item or timeline candidates. See [Planning](/en/features/longform/planning) and [Continuity](/en/features/longform/continuity) (#480/#504/#505/#485/#498).
- **Sources and interaction**: Original works are split into chapters by their actual titles, with prefaces retained. Long source titles in comics no longer overlap. The tabletop RPG library and world editor prioritize content. Deletion is available with safeguards for tabletop RPGs, visual novels, and adventure production drafts that have not been run. See [Import](/en/guides/import), [Comics](/en/features/comic), [Tabletop RPGs](/en/features/interactive/ttrpg), [World Engine](/en/features/world-engine), [Visual Novels](/en/features/interactive/avg), and [Adventures](/en/features/interactive/text-adventure) (#479/#473/#475/#482/#466).
- **Settings and feedback**: More compact layouts for themes, routing, providers, and the six roles. The selected state is clearer in modes such as expansion. The protocol can be viewed at the bottom of Settings. The feedback form supports screenshot drafts and explicit retries, and diagnostics for abnormal exits on Linux are now more complete. See [Installation](/en/getting-started/install), [Model configuration](/en/getting-started/model-config), and [Troubleshooting](/en/guides/troubleshooting) (#467–#471/#494/#488/#476/#487).
- **Data and preparation**: The groundwork for cover storage brings the main branch to database v15 and backup v19. Full AI cover generation and Markdown editing have not yet shipped. The Arch desktop package is being prepared with v4.0.8; the stable release remains v4.0.7. See [Backups](/en/guides/backup-restore), [Compatibility](/en/updates/compatibility), and [Development log](/en/updates/development-status) (#492/#489/#496).

The review covers `6b8e1e42…a06d83ba`; release fixtures, dated measurement receipts, and traffic archives are not counted as separate user features (#477/#481/#491/#497/#498/#499).

## <span id="november-17-2026-·-historical-deletion-feedback-and-folder-permissions" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-17-·-feedback-on-history-deletion-and-troubleshooting-directory-permissions" class="project-doc-anchor" aria-hidden="true"></span>2026-11-17 · Feedback on history deletion and troubleshooting directory permissions {#_2026-11-17-·-历史删除反馈与目录授权排查}

- Deleting historical events or keywords waits for the storage operation to return its result. If it fails, an error is shown, the original record is kept, and you can retry in the same panel. See [World and history planning](/en/features/longform/planning), based on [#463](https://github.com/yuanbw2025/storyforge/pull/463).
- Desktop folder requests now require author confirmation. If a location is protected, the author can choose another or cancel. For troubleshooting steps and what remains to be delivered in the official client, see [Troubleshooting](/en/guides/troubleshooting) and [Version compatibility](/en/updates/compatibility), based on [#462](https://github.com/yuanbw2025/storyforge/pull/462).
- The official website now lets you find the original ticket, read its comments, and add evidence after explicitly selecting the ticket. See the [Feedback Center](/en/feedback/). This review covered the already delivered [#460](https://github.com/yuanbw2025/storyforge/pull/460) and kept the existing options for creating tickets and adding attachments. For local development that has not been merged, see the [Development log](/en/updates/development-status).

## <span id="_2026-11-16-·-website-feedback-follow-ups" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-16-·-follow-up-on-feedback-from-the-official-website" class="project-doc-anchor" aria-hidden="true"></span>2026-11-16 · Follow-up on feedback from the official website {#_2026-11-16-·-官网反馈跟进}

- The feedback portal now lets you search existing issues, read their descriptions and comments, and add evidence and receipt links after explicitly selecting the original issue. The existing flows for creating issues and attaching files remain available. Reuse the same request ID to prevent duplicate writes. If the outcome is unknown, check the issue first. GitHub continues to manage GitHub identities and administrative permissions. See the [Feedback Center](/en/feedback/) for instructions and the agent interface.

## <span id="november-15-2026-·-v4-0-7-downloads-and-source-startup-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-15-·-v4-0-7-download-and-launch-from-source-checks" class="project-doc-anchor" aria-hidden="true"></span>2026-11-15 · v4.0.7 Download and launch-from-source checks {#_2026-11-15-·-v4-0-7-下载与源码启动检查}

- The official v4.0.7 release came out on November 13. The installation guide has updated file names and upgrade steps for Windows, Mac, and Android. See [Version compatibility](/en/updates/compatibility) for database v14, full backup v18, and the pinned source code.
- When downloading the source on Windows, use `git clone -c core.longpaths=true` to enable long paths for the repository before checkout. If key configuration or entry points are missing, `npm run dev` reports what’s missing up front. Keep the original directory and your local changes, and get a fresh copy in a new directory with a short path. The full source ZIP does not require `.git`. See [Installation and launch](/en/getting-started/install) for instructions, based on [#448](https://github.com/yuanbw2025/storyforge/pull/448).
- This review covered `ff30400a` through `7ccc1d10`. #447 and #449 adjust release regression checks; #450 and #451 archive traffic. None were counted as new product capabilities. See the [Development log](/en/updates/development-status) for the status of retained local branches.

## <span id="november-13-2026-·-adoption-backup-and-interactive-recovery-repairs" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-13-·-focused-fixes-for-author-acceptance-backups-and-interaction-recovery" class="project-doc-anchor" aria-hidden="true"></span>2026-11-13 · Focused fixes for author acceptance, backups, and interaction recovery {#_2026-11-13-·-创作采纳、备份与互动恢复集中修复}

- Local file sync checks the actual contents and keeps the external draft before writing back. The built-in works now include instructions on movement at low frame rates and asset verification. See [Workspace](/en/features/memory-workspace), [Built-in works](/en/guides/examples), and [Import](/en/guides/import).
- Long fiction and nodes: detailed outlines and character candidates are saved before the author accepts them. Chapter reconciliation no longer appends duplicates, switching chapters immediately isolates the previous chapter’s revision controls, and zero-width searches can advance past emoji. See [Manuscript](/en/features/longform/writing), [Continuity](/en/features/longform/continuity), and [Nodes](/en/features/nodes).
- Data and world sources: updates cover strict backup import, restoration of forward references to parents, isolation of snapshots for workspaces with the same name, and notifications when automatic backups fail. Reference parsing retains the original attempt for author confirmation. World sources and closed materials are read according to their actual use. See [Backups](/en/guides/backup-restore), [Reference analysis](/en/features/longform/references), and [World engine](/en/features/world-engine).
- Comics and motion comics: decoding stops on corrupt images, images are reviewed again after changes to the visual specifications, prompts cover every shot, concurrent episode switches are guarded, and frozen asset packs are verified. See [Comics](/en/features/comic) and [Motion comics](/en/features/motion-drama).
- Interactive production and play: confirmation can be completed for previously saved chat images. Long character replies and late-arriving memories stay with the original save. Updates also cover production checks on counts of protagonists, NPC goals, and endings; assignment of resumed campaigns; pausing and resuming; and retention of actual usage. See [Open world](/en/features/interactive/open-world), [Character chat](/en/features/interactive/character-chat), [Tabletop role-playing](/en/features/interactive/ttrpg), and [Text adventure](/en/features/interactive/text-adventure).
- Instructions now also cover Fountain dialogue export, saving AVG checkpoints, switching world drafts, late responses from the model catalog, and measured versus estimated usage. For database and backup versions, see [Compatibility notes](/en/updates/compatibility); for remaining uncommitted local integration changes, see [Development log](/en/updates/development-status).

This review checked the actual product changes on the mainline in `66dc20d7…c101170c`. Each guide lists the corresponding merged PRs, and its historical text is retained.





## <span id="november-11-2026-·-outline-review-batch-details-and-optional-diagnostics" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-11-·-chapter-outline-review-detailed-outlines-in-batches-and-optional-diagnostics" class="project-doc-anchor" aria-hidden="true"></span>2026-11-11 · Chapter outline review, detailed outlines in batches, and optional diagnostics {#_2026-11-11-·-章纲审校、批量细纲与可选诊断}

[PR #303](https://github.com/yuanbw2025/storyforge/pull/303) was merged in `5420f854`. Chapter outline diagnostics flag empty answers, invalid reports, and call errors while retaining the original responses. Selective rewriting checks the actual source text, the preview, and the final patch, leaving unselected content unchanged character for character. For instructions, see [Chapter outlines and body text](/en/features/longform/writing).

[PR #301](https://github.com/yuanbw2025/storyforge/pull/301) was merged into `bc18dc84`. It adds deletion protection for historical references, explicit adoption of detailed outline batches, desktop model connectivity, defaults and retirement notices for newly configured Doubao models, and a fix for the loop when selecting an empty tabletop RPG save. General Settings now includes a recent activity history option that is off by default. See [Troubleshooting](/en/guides/troubleshooting) for the preview, the toggle, and the fallback to the basic summary. For official installers and the status of subsequent branches, see [Version Compatibility](/en/updates/compatibility) and the [Development Log](/en/updates/development-status).

## <span id="november-10-2026-·-community-submissions-and-quality-repairs" class="project-doc-anchor" aria-hidden="true"></span><span id="november-10-2026-·-guide-to-community-submissions-and-quality-fixes" class="project-doc-anchor" aria-hidden="true"></span>November 10, 2026 · Guide to community submissions and quality fixes {#_2026-11-10-·-社区投稿与质量修复使用说明}

Community sharing [#234](https://github.com/yuanbw2025/storyforge/pull/234) was merged in `b1a4bf65`. Select content from a novel or an existing work analysis, preview the exact text, confirm you have the rights, and submit it. See the [sharing steps](/en/features/longform/references#公开分享小说与作品分析) for review status, withdrawal, and appeals.

[#255](https://github.com/yuanbw2025/storyforge/pull/255) and [#256](https://github.com/yuanbw2025/storyforge/pull/256) were merged as `924d3f37` and `79e30c69`. This completes support for resuming interrupted saves and candidate acceptances, versioning node fields, handling failed tasks for comics and animated comics, exporting root-level chapters, and protecting against deletion after a backup is canceled. When a text-based open world starts from a novel, a world draft is first derived and sealed. Updates also cover cancellation and timeouts in tabletop RPG rooms, validation of embedded results, duplicate prevention in history generation, map zoom precision, and protection of new edits while feedback is being submitted. See each product’s guide for the relevant steps and the [development log](/en/updates/development-status) for follow-up work awaiting merge.

## <span id="november-3-2026-·-formal-release-and-continuity-evidence" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-03-·-official-release-and-continuity-evidence-review" class="project-doc-anchor" aria-hidden="true"></span>2026-11-03 · Official release and continuity evidence review {#_2026-11-03-·-正式版本与连续性证据核对}

- The official v4.0.5 release went out on October 30. It includes edit recovery, chapter-by-chapter requirements, model configuration, and merged product improvements. For downloads, pinned source code, and data formats, see [Version compatibility](/en/updates/compatibility). Before upgrading, export a full backup, then install over the existing version in the same data environment.
- [PR #246](https://github.com/yuanbw2025/storyforge/pull/246) was merged on November 2 as `501e8548`: source reads are bound to frozen identities, continuity reports reject overlapping, duplicated quotations as the sole evidence, and two types of regression checks have been strengthened. See the [Continuity guide](/en/features/longform/continuity) for verification steps.
- Follow-up branches for quality fixes, community sharing, empty tabletop RPG sessions, model defaults, and other work have not yet been merged. See the [Development log](/en/updates/development-status) for details. Deduplicate by dependency and patch; do not count multiple validation branches as separate sets of features.

## <span id="october-30-2026-·-longform-save-acknowledgement-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-30-·-long-fiction-save-confirmation-and-error-recovery" class="project-doc-anchor" aria-hidden="true"></span>2026-10-30 · Long fiction save confirmation and error recovery {#_2026-10-30-·-长篇保存确认与异常恢复}

- [PR #215](https://github.com/yuanbw2025/storyforge/pull/215) was merged in `f73623b1`. When editing work details, characters, worldbuilding, or outlines, check the save notification. If saving fails, your input is retained and you can explicitly retry. Save manuscript candidates before refreshing; they still need to be adopted to become part of the manuscript. See [Planning](/en/features/longform/planning) and [Continuity](/en/features/longform/continuity) for instructions.
- Post-chapter cleanup retains the original response and any saved checkbox selections. If saving the selections fails, writing changes is paused. Unselected rows are not written back. If loading startup resources is interrupted, one bounded recovery attempt is available. If it still fails, the author must explicitly reload. See [Troubleshooting](/en/guides/troubleshooting).
- [PR #231](https://github.com/yuanbw2025/storyforge/pull/231) was merged in `33789191`. Problematic encyclopedia names or previews no longer block access to the manuscript, and the original encyclopedia records are not rewritten. See the [Manuscript guide](/en/features/longform/writing).
- v4.0.5 preparation #228 has been merged. The current public stable version remains v4.0.4. See [Version compatibility](/en/updates/compatibility). For the unmerged status of community work sharing, deletion protection for references to past runs, and the first round of quality fixes, see [Development status](/en/updates/development-status).


This page groups feature updates, fixes and usability improvements by what changes for users. For version information, see [Versions and compatibility](/en/updates/compatibility).



## <span id="october-28-2026-·-longform-recovery-and-interactive-production-instructions" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-28-·-updates-to-long-fiction-recovery-and-interactive-production-operations" class="project-doc-anchor" aria-hidden="true"></span>2026-10-28 · Updates to long fiction recovery and interactive production operations {#_2026-10-28-·-长篇恢复与互动制作操作更新}

- You can enter chapter requirements before generating or continuing the prose. Cancelling keeps your input without sending a request. If a formatting issue occurs at the storyline stage, the original text is retained, with options to back it up, inspect it, and explicitly save a repair. See [Prose and storyline recovery](/en/features/longform/writing), based on [#209](https://github.com/yuanbw2025/storyforge/pull/209) and [#226](https://github.com/yuanbw2025/storyforge/pull/226).
- In text adventures, moving between the editor, the work library, and saved games preserves the workspace and isolates stale reads. Manually entered model names are retained after saving. Output limits and streaming usage data for official services are passed through according to what each service actually supports. See [Text adventures](/en/features/interactive/text-adventure) and [Model configuration](/en/getting-started/model-config), based on [#208](https://github.com/yuanbw2025/storyforge/pull/208) and [#217](https://github.com/yuanbw2025/storyforge/pull/217).
- Open tabletop role-playing now includes steps for trying it out, resuming a session, and previewing narration. Character chat adds three-track production, original image confirmation, and restoration of illustrations from saves. AVG adds images, line-by-line voice acting, local processing, and prototype acceptance. All three remain in preview. See [Tabletop role-playing](/en/features/interactive/ttrpg), [Character chat](/en/features/interactive/character-chat), and [AVG](/en/features/interactive/avg), based on [#196](https://github.com/yuanbw2025/storyforge/pull/196), [#172](https://github.com/yuanbw2025/storyforge/pull/172), and [#219](https://github.com/yuanbw2025/storyforge/pull/219).
- The [Backup guide](/en/guides/backup-restore) has been corrected to reflect database v13 and backup v17 on the main branch, while retaining strict validation of legacy formats. See the [Compatibility notes](/en/updates/compatibility) for the current official version and release preparations. The [Development log](/en/updates/development-status) lists all existing branches and workspaces afresh, distinguishing merged chains, release candidates, and outstanding fixes for long fiction.

## <span id="_2026-10-27-·-step-mode-stability-development-build" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-27-·-development-build-stability-fixes-for-step-by-step-authoring" class="project-doc-anchor" aria-hidden="true"></span>2026-10-27 · Development build: stability fixes for step-by-step authoring {#_2026-10-27-·-分步骤稳定性修复开发版}

Corrupted state fields can be located and repaired individually, while the original record is kept. Manuscript candidates can now be saved independently, with a save barrier when switching pages. Once a candidate is saved, you can refresh the page and then adopt it. For instructions, see [Continuity and Repair](/en/features/longform/continuity#状态字段异常时如何恢复). This batch of changes is still in the unmerged [PR #215](https://github.com/yuanbw2025/storyforge/pull/215). For verification and release status, see the [Development Log](/en/updates/development-status).

Also fixes the fixed toolbar obscuring the candidate save control on narrow screens and rejects sparse arrays that would serialize into invalid fields.

## <span id="october-26-2026-·-open-world-production-and-repair-integration" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-26-·-open-world-production-and-revision-integration" class="project-doc-anchor" aria-hidden="true"></span>2026-10-26 · Open-world production and revision integration {#_2026-10-26-·-开放世界制作与返修整合}

The production workbench tracks progress and blockers across game content, product system configuration, and media asset production. Review and confirm each image individually before passing the release quality gate. Targeted rework creates a child Build and preserves older releases and save files. Players can use “More → Load local play records” to view and manually export local feedback. See the [Open World guide](/en/features/interactive/open-world#三线制作、图片确认与局部返修) for instructions. Reference: [PR #134](https://github.com/yuanbw2025/storyforge/pull/134). Independent model calibration for general production and human acceptance testing of both endings are still pending.

## <span id="october-26-2026-·-character-candidate-editing-and-knowledge-base-review" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-26-·-editing-character-candidates-and-checking-them-against-the-knowledge-base" class="project-doc-anchor" aria-hidden="true"></span>2026-10-26 · Editing character candidates and checking them against the knowledge base {#_2026-10-26-·-角色候选编辑与知识库核对}

If edits to a proposed character completion or state are invalid or unsaved, the reason is shown and acceptance is disabled. Once corrected, you can continue with the same candidate. Native error reporting avoids repeatedly queuing the same past error while retaining new errors separately. See [Editing character candidates](/en/features/longform/character-driven#角色候选修改后不能采纳) and [Troubleshooting](/en/guides/troubleshooting). Reference: [PR #201](https://github.com/yuanbw2025/storyforge/pull/201). The [Development log](/en/updates/development-status) is kept up to date with the status of all local branches and worktrees and the deduplication findings.

## <span id="october-25-2026-·-narrative-world-engineering-preview" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-25-·-narrative-world-engineering-preview" class="project-doc-anchor" aria-hidden="true"></span>2026-10-25 · Narrative world engineering preview {#_2026-10-25-·-叙事世界工程预览}

The local experimental preview adds narrative annotations, recoverable compilation archives, original-text queries by time and character viewpoint, and a checklist for assessing the impact of changes. The entry point for these enhancements is hidden by default, and query gaps and items pending review are explicitly kept visible. The semantic quality of change impact assessments, performance at scale, and the benefits for authors revising their drafts still need to be validated. For access and instructions, see [World Engine](/en/features/world-engine#叙事世界的本地实验预览). Based on [PR #197](https://github.com/yuanbw2025/storyforge/pull/197).

## <span id="october-24-2026-·-retrying-failed-module-loads" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-24-·-retrying-after-a-module-fails-to-load" class="project-doc-anchor" aria-hidden="true"></span>2026-10-24 · Retrying after a module fails to load {#_2026-10-24-·-模块加载失败后的重试}

If a module or CSS resource fails to load, “Retry” on the error page saves edits before reloading. If saving fails, the current page stays open and prompts you to address the issue instead of refreshing right away. See [recovery steps](/en/guides/troubleshooting#模块加载失败时怎样重试). Reference: [PR #195](https://github.com/yuanbw2025/storyforge/pull/195).

## <span id="october-23-2026-·-saving-and-restoring-large-run-contracts" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-23-·-saving-and-restoring-large-execution-contracts" class="project-doc-anchor" aria-hidden="true"></span>2026-10-23 · Saving and restoring large execution contracts {#_2026-10-23-·-大型运行合同的保存与恢复}

When there is a large amount of runtime data, valid runtime contracts can be saved in full, revised, and read again after a refresh or restoration from a full backup. They are no longer incorrectly rejected because of the smaller event-record limit. Records that exceed capacity are still explicitly rejected. Context snapshots are not truncated, and there are no changes to model call budgets, candidate adoption, permissions, or expiration checks. If you encounter a capacity error, keep the original work and backup, and do not manually delete any contract fields. Reference: [PR #185](https://github.com/yuanbw2025/storyforge/pull/185). For instructions, see [Backup and restore](/en/guides/backup-restore).

## <span id="october-22-2026-·-outline-recovery-and-style-statistics-instructions" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-22-·-guide-to-restoring-chapter-outlines-and-using-writing-style-statistics" class="project-doc-anchor" aria-hidden="true"></span>2026-10-22 · Guide to restoring chapter outlines and using writing style statistics {#_2026-10-22-·-章纲恢复与文风统计操作指引}

Added the [checks and retry steps after an interruption while generating a detailed chapter outline](/en/features/longform/writing#精细章纲中断后怎样继续) and clarified [what “Not recorded” means for sample statistics in the writing style profile and how those statistics are saved](/en/features/longform/style-learning#sample-statistics-not-recorded). The [development log](/en/updates/development-status) now reflects this round’s review of all branches and workspaces, listing merged work, draft PRs, local work not yet pushed, and uncommitted work.

## <span id="october-21-2026-·-detailed-outlines-style-profiles-and-scene-editing" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-21-·-detailed-chapter-outlines-writing-style-profiles-and-detailed-outline-editing" class="project-doc-anchor" aria-hidden="true"></span>2026-10-21 · Detailed Chapter Outlines, Writing Style Profiles, and Detailed Outline Editing {#_2026-10-21-·-精细章纲、文风画像与细纲编辑}

- Generating a detailed chapter outline in chunks now retains exact snapshots of the full original text of earlier candidates. This fixes an interruption caused by a missing exact snapshot after a candidate was truncated. After addressing the error, you can explicitly retry from the original entry point.
- When the sample character count is missing from a writing style profile, it now displays “Not recorded.” The page still supports viewing and manual editing, and recorded zero values and other valid statistics are displayed as recorded.
- Detailed scene outlines now retain manual input as you type, mitigating interruptions to Chinese text composition, cursor jumps to the end after deleting characters in the middle, and issues reloading saved content.
- Feedback from the official website and the app is now linked to issues in the same repository, so investigation, fixes, and release progress can be tracked publicly. For private feedback, only the necessary redacted technical summary is extracted.

For instructions, see [Outlines, detailed outlines and manuscript text](/en/features/longform/writing). Sources: [PR #141](https://github.com/yuanbw2025/storyforge/pull/141) and [PR #171](https://github.com/yuanbw2025/storyforge/pull/171). For follow-up, see [Issue #183](https://github.com/yuanbw2025/storyforge/issues/183).

## <span id="in-development-candidate-character-chat-flows-unreleased" class="project-doc-anchor" aria-hidden="true"></span><span id="in-development-character-chat-candidate-workflow-unreleased" class="project-doc-anchor" aria-hidden="true"></span>In development: Character chat candidate workflow (unreleased) {#开发中-角色聊天候选流程-未发布}

The Character Chat development branch is integrating character card conversion, installation and export of experience packs, upgraded copies of compatible saves, and three ways to start an original draft. The committed baseline is `a4f16fd9`. The later changes reviewed here have not yet been committed and do not count as released features. For procedures and limitations, see [Character Chat](/en/features/interactive/character-chat#开发分支中的新流程-尚未发布). For delivery status, see the [development log pending merge](/en/updates/development-status#character-chat-candidate).

The candidate incremental release also includes attributed works and usage instructions from the distributed freeze, and fixes an installation numbering issue where installing the new version first caused the complete backup to fail; full validation is still in progress.

## <span id="october-20-2026-·-system-fiction-planning-whole-chapter-review-and-scoped-revision" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-20-·-planning-system-based-fiction-whole-chapter-review-and-revision-scope" class="project-doc-anchor" aria-hidden="true"></span>2026-10-20 · Planning system-based fiction, whole-chapter review, and revision scope {#_2026-10-20-·-系统文规划、全章评审与范围修订}

[PR #141](https://github.com/yuanbw2025/storyforge/pull/141) was merged into the main branch at `1b96e80a`.

- Add optional system-fiction elements to the existing work’s records. A separate “Detailed Scene Outline” records goals, choices, consequences, and links between scenes. You can jump between the current chapter’s outline, detailed outline, and manuscript. See the [Planning Guide](/en/features/longform/planning).
- The full-chapter review supports additional requirements for the current round and can point to passages in the original text. After the author selects the issues, the paragraphs that may be changed, and the original sentences to protect, run one revision and one follow-up review, then confirm whether to adopt the revision. If it fails the follow-up review, the preview and the original draft are retained. The step-by-step and node-based views read from the same work. See [Writing and Review](/en/features/longform/writing).
- Fixed draft saving when switching chapters quickly, resuming interrupted post-chapter authorization preparation, structured chapter memory requests, and record retrieval for multiple transactions involving items with the same name. Requests are not silently resent when a source is stale or a model result is unknown.
- At engineering revision `fb682a28`, all 4,594 tests in the full CLI suite passed, and the full browser suite recorded 309 passes and 4 environment-dependent skips. Regular CI on the latest mainline merge tree also passed. Failures are retained in the evidence for the two ten-chapter workflows, the spot checks of new settings with two models, and the lifecycle checks. These results do not establish literary superiority.

Blind reviews by independent readers and timed revisions by independent authors have been deferred to later, voluntary research. This release requires no participant recruitment or questionnaire responses. Existing internal feedback is retained. The story’s appeal, time savings for independent authors during revision, and quality for securing a platform contract remain unverified.

## <span id="october-19-2026-·-continuation-preparation-errors-and-outline-dismissal-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-19-·-error-preparing-to-continue-writing-and-recovery-after-rejection-of-the-detailed-outline" class="project-doc-anchor" aria-hidden="true"></span>2026-10-19 · Error preparing to continue writing and recovery after rejection of the detailed outline {#_2026-10-19-·-续写准备报错与细纲拒绝恢复}

- If continuing the manuscript fails while saving current edits, preparing materials, or generating supporting information, the reason appears in the manuscript area so you can fix the issue and explicitly retry.
- If rejecting a detailed scene outline candidate or a batch of detailed outline candidates fails, the candidates are retained and an error is shown. A failed rejection is no longer treated as a success that clears them.

For instructions, see [Manuscript writing and revision](/en/features/longform/writing). References: [PR #166](https://github.com/yuanbw2025/storyforge/pull/166) · [Main branch commit b344cc0b](https://github.com/yuanbw2025/storyforge/commit/b344cc0b).

## <span id="_2026-10-19-·-longform-entry-consolidation-and-save-protection" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-19-·-unified-access-to-long-fiction-and-save-safeguards" class="project-doc-anchor" aria-hidden="true"></span>2026-10-19 · Unified access to Long fiction and save safeguards {#_2026-10-19-·-长篇入口整合与保存保护}

See [commit d32b2471](https://github.com/yuanbw2025/storyforge/commit/d32b2471d0d89e9ef09057e89e8f6fd15b27db91) and [PR #165](https://github.com/yuanbw2025/storyforge/pull/165) for the implementation.

- Find and replace now share the same implementation. Replacements across setting entries are previewed first, then a snapshot is saved before the entire batch is committed. Fixed issues where fields within the same entry overwrote each other and tags in the manuscript body were replaced by mistake. Neither stale previews nor undo operations overwrite later manuscript edits.
- Coordination between detailed outlines and emotional beats now waits for the save to complete instead of using a timer to report success. If it fails, the original content is retained and the operation can be retried.
- The Forge Assistant now offers distinct modes for free discussion and trial drafting, with room to leave ideas open. Useful replies are written into the setting only after confirmation through the existing setting-candidate workflow. Legacy setting queries remain searchable, and the author can view, export, and explicitly claim legacy questions and answers with no recorded ownership.
- Production nodes are now all in the long fiction workbench. Legacy prompt workflows are retained as experimental assets, with execution disabled by default. Compatible graphs can be previewed and then copied. Original workflows are not deleted, and incompatible configurations are not silently ignored.
- Location, geography, map, and walled-city entries now share a workspace. Old links remain accessible, and original source materials and record identities are retained. Generation previews and run details now show the actual prompts, the sources of writing styles, and which styles override others.

For instructions, see [Long fiction and the Forge Assistant](/en/features/longform/), [Replace and save](/en/features/longform/writing), [Node authoring](/en/features/nodes), and [Locations and maps](/en/features/longform/worlds-maps). This time, locations with the same name are not merged automatically, and actual works in authors’ browsers are not migrated. Engineering regression testing does not substitute for assessing and approving the literary quality of the model’s output.

## <span id="october-16-2026-·-v4-0-2-desktop-and-android-clients" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-16-·-v4-0-2-desktop-and-android-clients" class="project-doc-anchor" aria-hidden="true"></span>2026-10-16 · v4.0.2 Desktop and Android clients {#_2026-10-16-·-v4-0-2-桌面与-android-客户端}

This release provides installers for Windows and for Mac with Apple Silicon or Intel, as well as an Android APK. It adds a unified user agreement at first launch and a private in-app channel for issues and suggestions. iOS is on hold. “Issues and Suggestions” in General Settings lets you send private feedback in the app. For instructions, see [Troubleshooting](/en/guides/troubleshooting#下载版的问题与故障反馈). Download availability is determined by the public assets on the [release page](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.2). See the [installation instructions](/en/getting-started/install) and [privacy notice](/en/guides/privacy). Implementation reference: [PR #153](https://github.com/yuanbw2025/storyforge/pull/153).

## <span id="october-16-2026-·-outline-agent-candidate-adoption-fix" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-16-·-fix-for-accepting-candidates-from-the-outline-agent" class="project-doc-anchor" aria-hidden="true"></span>2026-10-16 · Fix for accepting candidates from the outline agent {#_2026-10-16-·-大纲-agent-候选采纳修复}

Fixed an issue in the automatic outlining of volumes and chapters: a mismatch between the strategy identifiers for generation and acceptance caused valid candidates to be incorrectly marked as stale and blocked from acceptance. Changes to sources, permissions, or content are still checked for actual staleness. Candidates are not accepted automatically. For instructions, see [Outlines, detailed outlines, and manuscript text](/en/features/longform/writing).

References: [Fix 5f59e4a4](https://github.com/yuanbw2025/storyforge/commit/5f59e4a4) · [PR #158](https://github.com/yuanbw2025/storyforge/pull/158), merged into main `ce49309b` (October 16, Beijing time).

## <span id="october-15-2026-·-v4-0-1-failure-feedback-builds" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-15-·-v4-0-1-build-for-issue-reporting" class="project-doc-anchor" aria-hidden="true"></span>2026-10-15 · v4.0.1 build for issue reporting {#_2026-10-15-·-v4-0-1-故障反馈构建}

General Settings, the rendering error page, and the startup failure page now include a summary preview and a link to the official feedback channel. Browser errors remain available after a refresh, and the portable launcher records limited information about startup failures and interruptions that need review. The information is transferred to the official website’s form only after the user reviews it. The form is not submitted automatically, and works, prompts, and keys are not uploaded automatically. See [Troubleshooting](/en/guides/troubleshooting#下载版的问题与故障反馈) for instructions and limitations. Applies to portable builds from v4.0.1 onward. Refer to the [latest release page](https://github.com/yuanbw2025/storyforge/releases/latest) for official release assets. The pinned v4.0.0 download remains unchanged.

References: [Issue reporting implementation 80e48bc9](https://github.com/yuanbw2025/storyforge/commit/80e48bc9) · [PR #144](https://github.com/yuanbw2025/storyforge/pull/144).

## <span id="_2026-10-15-·-client-candidate-implementation-unreleased" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-15-·-candidate-client-implementation-unreleased" class="project-doc-anchor" aria-hidden="true"></span>2026-10-15 · Candidate client implementation (unreleased) {#_2026-10-15-·-客户端候选实现-未发布}

Added development builds for Windows in a standalone window and for Android as an APK, along with an in-app workflow to check for updates, download them, and confirm installation. Full JSON backups on Android use the system save dialog. If saving is canceled or fails, operations that depend on the backup do not continue. These additions are still on the development branch. They have not been officially released, and in-place upgrade acceptance testing on physical devices has not been completed for both platforms. The existing v4.0.0 downloads do not include these features. See [Installation and launch](/en/getting-started/install#开发中的-windows-android-客户端).

## <span id="october-15-2026-·-longform-quality-development-instructions-unreleased" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-15-·-guide-to-using-the-long-fiction-quality-development-branch-unpublished" class="project-doc-anchor" aria-hidden="true"></span>2026-10-15 · Guide to using the long fiction quality development branch (unpublished) {#_2026-10-15-·-长篇质量开发分支使用说明-未发布}

The [draft PR #141](https://github.com/yuanbw2025/storyforge/pull/141) now has [instructions for trying out the features](/en/updates/development-status): system-fiction elements, optional scene tasks, full-chapter review, and revision of a selected range. The instructions also explain how to return HTML containing the answers. The product source at `c2836ba8` has not yet been merged or deployed, and both the full engineering work and independent acceptance testing by a person remain pending. This is a development documentation update; it does not change the v4.0.0 download package or the experience on the official website.

## <span id="october-14-2026-·-knowledge-base-scrolling" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-14-·-scroll-through-the-knowledge-base" class="project-doc-anchor" aria-hidden="true"></span>2026-10-14 · Scroll through the knowledge base {#_2026-10-14-·-知识库滚动阅读}

The top title bar and navigation now share an opaque background that switches with the light or dark theme, so scrolling body text no longer overlaps the navigation text. Tabs remain visible on both desktop and narrow screens.

## <span id="october-14-2026-·-text-adventure-image-preserving-revisions-recovery-and-web-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-14-·-map-preserving-revision-recovery-and-web-export-for-text-adventures" class="project-doc-anchor" aria-hidden="true"></span>2026-10-14 · Map-preserving revision, recovery, and web export for text adventures {#_2026-10-14-·-文字冒险保图修订、恢复与网页导出}

This review confirmed that [PR #119](https://github.com/yuanbw2025/storyforge/pull/119) was merged into main (`e40fadce`). This is a **mainline update after the pinned v4.0.0 release package**. It will not automatically appear in existing download packages or in the trial package on the official website. The product is still labeled as a preview.

- “Revise the final draft and keep illustrations (advanced)” lets you download the current final draft as JSON, import text edits, and explicitly confirm that the illustrations should be kept. This creates a new version for another editorial review and checks of continuity and the basis for the visuals. Previous builds, images, and saves are retained; publication is still blocked if the review is not passed.
- After importing a full backup, relink the production evidence to restore authorized images. Export of the runtime ledger is optimized for large backups. Missing, damaged, or unverifiable assets still explicitly block restoration; blank images are not substituted to make restoration appear successful.
- Quest completion and rewards are explicitly resolved under the frozen rules. Action feedback and generated prose are tied to the current scene, the submitted action, and the branch so that content from another route does not end up in the current save. The save screen shows the verified version of the work.
- Works that have been issued and meet the existing human acceptance and candidate eligibility requirements can use “Export standalone web game” to generate a static ZIP. Players do not need to install StoryForge or configure AI. Exporting does not automatically upload the game for public access, and unpublished playtests cannot bypass the eligibility check.

For instructions, see [Text Adventure](/en/features/interactive/text-adventure), [Backup and Restore](/en/guides/backup-restore), and [Versions and Compatibility](/en/updates/compatibility). Technical use cases and code delivery do not mean that specific works such as *The Tidebell Isles* have passed human acceptance testing or been publicly released.

## <span id="_2026-10-13-·-text-open-world-productization-branch-preview" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-13-·-preview-of-the-text-based-open-world-product-development-branch" class="project-doc-anchor" aria-hidden="true"></span>2026-10-13 · Preview of the text-based open-world product development branch {#_2026-10-13-·-文字开放世界产品化分支预览}

The development branch adds an overview of all three production tracks, tools for pinpointing missing assets and costs, updated snapshots of assembly sources, manual confirmation for each image, local logs of players’ experiences, and categorized feedback exports. See the [feature description](/en/features/interactive/open-world) and the [log of changes pending merge](/en/updates/development-status) for details.

Development baseline `45c541e9`, W0 audit commit `351bb52f`; implementation commits [614fe1ca](https://github.com/yuanbw2025/storyforge/commit/614fe1ca), [3216158f](https://github.com/yuanbw2025/storyforge/commit/3216158f), [ae1b3f3a](https://github.com/yuanbw2025/storyforge/commit/ae1b3f3a), [2505ef9d](https://github.com/yuanbw2025/storyforge/commit/2505ef9d), [404f5cf0](https://github.com/yuanbw2025/storyforge/commit/404f5cf0). This entry records development on the branch. It does not indicate that the changes have been merged or deployed to production, or that acceptance testing with real models or human participants has been completed.

## <span id="october-13-2026-·-v4-0-0-local-portable-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-13-·-v4-0-0-local-portable-edition" class="project-doc-anchor" aria-hidden="true"></span>2026-10-13 · v4.0.0 Local portable edition {#_2026-10-13-·-v4-0-0-本地便携版}

The [latest release page](https://github.com/yuanbw2025/storyforge/releases/latest) offers portable packages for Windows x64, Mac with Apple Silicon or Intel, and Linux x64. They include the interface as frozen at release, bundled media assets, and Node.js. Extract the package and launch it without installing npm dependencies. The fixed address is `http://localhost:1111/storyforge/`. The website and README download links both point to the latest release, and older releases remain available as a historical record.

The [installation guide](/en/getting-started/install) explains how to choose a platform, launch the app, configure models, and make backups when upgrading. You can try the built-in works first. To create with AI, configure the service yourself. Codex CLI must be installed separately and requires you to sign in. Preview features retain their original maturity labels.

## <span id="october-12-2026-·-website-appearance-and-knowledge-base-navigation" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-12-·-official-website-appearance-and-knowledge-base-navigation" class="project-doc-anchor" aria-hidden="true"></span>2026-10-12 · Official website appearance and knowledge base navigation {#_2026-10-12-·-官网外观与知识库导航}

The first screen of the official site uses the project’s default blue-green mountain-and-water landscape and color palette. Click “Try the project” to open the separate [project demo page](https://storyforge-lab.com/storyforge/), where you can explore the actual interface, read examples, and try editing. The demo page does not offer API configuration or AI generation. Download the project to do your own creative work.

The knowledge base tabs for Back to the official website, Home, Writing methods, Changelog, Feedback, and GitHub now appear at the top of the page and wrap onto multiple rows on narrow screens. They’re no longer tucked away in the upper-right menu. Search, language switching, and light and dark themes remain available.

This update only changes how the public website and knowledge base are presented. It does not change any work data or release a new project version. Source code review: [project PR #122](https://github.com/yuanbw2025/storyforge/pull/122) and [official website PR #2](https://github.com/yuanbw2025/storyforge-platform/pull/2). The official website deployment and the merge into the main branch are verified separately.

Include the navigation fix separately in the production deployment branch, and retain the tabs at the top in future knowledge base updates.

## <span id="october-12-2026-·-qq-group-bot-usage-guide" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-12-·-how-to-use-the-qq-group-bot" class="project-doc-anchor" aria-hidden="true"></span>2026-10-12 · How to use the QQ group bot {#_2026-10-12-·-qq-群机器人使用说明}

Added the [StoryForge bot guide](/en/guides/qqbot), covering project Q&A, public commands, text-to-image generation, automatic refinement, continuous queuing for fan works, how text and image results are attributed, uploads and follow-up uploads, update notifications, and privacy boundaries. Results are currently labeled with a nickname, task ID, and a short description. Native @ notifications and quotes of the original message are not guaranteed.

This is public documentation for an already configured group chat assistant. It does not add an image generation service to the StoryForge web app or indicate that a new version has been released. Reference: [documentation commit 0a2d7fc1](https://github.com/yuanbw2025/storyforge/commit/0a2d7fc1c2964bf4d5c0d37cf153ffbe2770308d); the group chat assistant runs independently of the app.

## <span id="october-10-2026-·-reading-unnamed-canon-records" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-10-·-fix-for-reading-unnamed-setting-records" class="project-doc-anchor" aria-hidden="true"></span>2026-10-10 · Fix for reading unnamed setting records {#_2026-10-10-·-未命名设定记录读取修复}

Fixed an issue that incorrectly flagged multiple unnamed records, such as story progression and travel through time or space, as conflicting because they shared a category title. The AI now distinguishes them by record identity when reading them. The existing rules for checking conflicts in records named by the author and for worldbuilding titles remain unchanged. No data migration is needed. See [Long fiction planning](/en/features/longform/planning) for instructions.

References: [fix commit 8ace5e6c](https://github.com/yuanbw2025/storyforge/commit/8ace5e6c) and [PR #118](https://github.com/yuanbw2025/storyforge/pull/118). The fix is now in main; availability in the online app depends on deployment.

## <span id="_2026-10-10-·-local-codex-subscription-provider" class="project-doc-anchor" aria-hidden="true"></span>2026-10-10 · Local Codex subscription provider {#_2026-10-10-·-codex-本机订阅提供商}

Basis: [implementation commit d492fe3e](https://github.com/yuanbw2025/storyforge/commit/d492fe3e) and [PR #120](https://github.com/yuanbw2025/storyforge/pull/120).

Added local sign-in reuse, model selection, task presets that require no API key, cancellation, disconnect logs, and separate tracking of subscription usage. For instructions, see [Model configuration](/en/getting-started/model-config). For delivery status, see [Development log](/en/updates/development-status). This entry does not announce a new stable release or imply that the hosted static site can use a local subscription.

## <span id="_2026-10-10-·-free-node-graph-editing-preview" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-10-·-preview-of-free-form-node-arrangement" class="project-doc-anchor" aria-hidden="true"></span>2026-10-10 · Preview of free-form node arrangement {#_2026-10-10-·-节点自由编排预览}

[PR #115](https://github.com/yuanbw2025/storyforge/pull/115) builds on existing node maintenance by adding bidirectional link dragging, compatible-node search, node creation on the canvas, reconnection of broken links, and prompt selection. This PR delivers node maintenance and free-form arrangement. Use the PR’s latest complete set of checks and its merge status to determine whether delivery is complete; verify online deployment separately. See [Node Authoring](/en/features/nodes) for instructions and limitations.

## <span id="development-preview-plugins-and-workshop" class="project-doc-anchor" aria-hidden="true"></span>Development Preview: Plugins and Workshop {#开发预览-插件与创意工坊}

[PR #113](https://github.com/yuanbw2025/storyforge/pull/113) provides a plugin preview, installation and development tutorials, a resource pack for AI development, and the release process. Start with the [Workshop guide](/en/workshop/) and [Development status](/en/updates/development-status). See [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) for the merge and deployment status. Access still requires explicitly enabling the development preview; this does not constitute a new official release.

## <span id="_2026-10-08-·-new-development-brief-in-the-knowledge-base" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-08-·-development-briefs-added-to-the-knowledge-base" class="project-doc-anchor" aria-hidden="true"></span>2026-10-08 · Development briefs added to the knowledge base {#_2026-10-08-·-知识库新增开发简报}

Added the [Plugins and Workshop 1.0 Preview Brief](/en/updates/plugin-workshop-v1), covering how to try it, project changes, data protection, acceptance results, and limitations. PR #113 had not been merged when checked on 2026-10-08. This entry preserves the knowledge base update from that time; see the Workshop guide above and the PR for the current status.

## <span id="unreleased-current-main" class="project-doc-anchor" aria-hidden="true"></span><span id="unreleased-current-main-branch" class="project-doc-anchor" aria-hidden="true"></span>Unreleased (current main branch) {#unreleased-当前主干}

### <span id="_2026-10-06-·-word-import-dependency-security-maintenance" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-06-·-security-maintenance-for-word-import-dependencies" class="project-doc-anchor" aria-hidden="true"></span>2026-10-06 · Security maintenance for Word import dependencies {#_2026-10-06-·-word-导入依赖安全维护}

- Removed components with known vulnerabilities from the Word import dependency chain while retaining existing `.docx` text extraction.
- Browser regression tests passed for extracting Chinese text, paragraph text, and table text, as well as for showing a clear error for corrupted files.

Reference: [dependency fix](https://github.com/yuanbw2025/storyforge/commit/f06caf0f), merged into the main branch as part of [PR #111](https://github.com/yuanbw2025/storyforge/pull/111). For instructions, see [Import and reference materials](/en/guides/import).

### <span id="_2026-10-06-·-three-ready-to-play-3d-narrative-games" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-06-·-three-3d-narrative-games-you-can-play-right-away" class="project-doc-anchor" aria-hidden="true"></span>2026-10-06 · Three 3D narrative games you can play right away {#_2026-10-06-·-三款可直接游玩的-3d-叙事游戏}

- Text Open World → Built-in Narrative Games includes Tide Marks: The Last Lamp, Aphelion: Pier Seven and Tide Marks: Between Two Sounds. No API setup or additional model download is needed.
- Both long stories retain ten chapters, a main storyline of over 30,000 Chinese characters, over 500 distinct lines of dialogue and four endings. Between Two Sounds is a short investigation and rescue story lasting about four to five minutes.
- Supports 3D and text exploration, interactions and branching, mobile controls, recovery after refresh and branching from checkpoints. Fixed pauses during continuous pathfinding at low frame rates.
- Content and procedural scenes ship with the source code. A separate version and save are prepared only when you explicitly start; browsing the introduction does not install content. Saves are stored in the current browser and can be restored from a full project backup.
- Uses fixed scripts, with no free-input AI dialogue or character voice acting. This does not advance the maturity of general game production capabilities. Previous release archives retain their original contents.

Where to start: [Text-based open world](/en/features/interactive/open-world) · [Built-in works](/en/guides/examples).
Reference: [The game itself and its entry-point integration](https://github.com/yuanbw2025/storyforge/commit/41f32066).

### <span id="_2026-10-06-·-home-layout-and-a-unified-power-system-entry" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-06-·-home-page-layout-and-unified-access-to-the-power-system" class="project-doc-anchor" aria-hidden="true"></span>2026-10-06 · Home page layout and unified access to the power system {#_2026-10-06-·-首页布局与力量体系统一入口}

- Fixed the home page layout and the display of sidebar text.
- The power systems in Long fiction and the world engine now share a single entry point under “World Origins → Power System.” Edit the overview, detailed rules, and level entries on the same page; old links still lead to the new entry point.
- Existing record identities and references are preserved. The overview and detailed rules do not automatically overwrite one another. When editing multiple worlds, edits are isolated to the current world.

Entry points: [Long fiction planning](/en/features/longform/planning) · [World engine](/en/features/world-engine).
Reference: [PR #109](https://github.com/yuanbw2025/storyforge/pull/109), main-branch merge commit `7b0ac619`. The date is when the changes were merged into the main branch; live availability depends on application deployment.

### <span id="_2026-10-06-·-the-last-letter-motion-comic-showcase" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-06-·-motion-comic-sample-a-letter-from-the-last-ride" class="project-doc-anchor" aria-hidden="true"></span>2026-10-06 · Motion comic sample “A Letter from the Last Ride” {#_2026-10-06-·-漫画动态样片《末班来信》}

- “Comics → Library” and “Home → Sample Works → Comics” now include a 50-second motion sample with sound, which plays in a separate tab. The four existing full sets of comic pages remain available to read and download.
- Supports full screen, pause, scrubbing, replay, volume control, and comparison with still frames. No model API is required, and no works by authors are created or modified.
- This independently produced, pre-made sample showcases limited motion, camera work, and audiovisual effects. It does not mean the current comics production workflow can automatically generate animation of the same caliber. The video loads on demand and is not precached by the app.

Access: [Novel to comic](/en/features/comic) · [Built-in works and examples](/en/guides/examples).
Reference: [Motion comic showcase integration](https://github.com/yuanbw2025/storyforge/commit/f18c2922). The showcase will be available online once deployment is complete.

### <span id="_2026-10-05-·-candidate-persistence-and-production-recovery-input-protection" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-05-·-saving-candidates-and-protecting-input-during-production-recovery" class="project-doc-anchor" aria-hidden="true"></span>2026-10-05 · Saving candidates and protecting input during production recovery {#_2026-10-05-·-候选保存与制作恢复输入保护}

- In Long fiction, “Split into scenes in one click” and “Refine detailed outline” explicitly wait for candidate validation and saving after generation finishes. Editing, accepting, dismissing, and retrying stay unavailable until a recoverable candidate is ready.
- When interactive product production first loads progress, any task revision draft the author has already entered remains available. Switching productions or a change to the runtime control version still resets the relevant input. Unsubmitted drafts are not guaranteed to survive a refresh.
- The update to the overarching guidelines for the game lifecycle and the division of production responsibilities defines development boundaries. It does not mean that individual game products have gained new completed features.

Start here: [Detailed scene outlines for long fiction](/en/features/longform/writing) · [AI candidates and failure recovery](/en/guides/ai-workflow).
References: [Protecting candidates on save](https://github.com/yuanbw2025/storyforge/commit/37451b15) · [Protecting input during recovery](https://github.com/yuanbw2025/storyforge/commit/36b74105); merged into the main branch via [PR #107](https://github.com/yuanbw2025/storyforge/pull/107) and [PR #108](https://github.com/yuanbw2025/storyforge/pull/108), respectively.

### <span id="_2026-10-04-·-adventure-presentation-local-revisions-and-large-backups" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-04-·-text-adventure-showcase-targeted-revisions-and-large-backups" class="project-doc-anchor" aria-hidden="true"></span>2026-10-04 · Text adventure showcase, targeted revisions, and large backups {#_2026-10-04-·-文字冒险作品展示、局部修订与大备份}

- The work library brings together covers, details, options to start or resume, and saved games. Unpublished playtests are clearly marked, older versions with the same title are grouped on the details page, and expired builds cannot be launched.
- The reading interface offers immersion and accessibility settings, and the toolbar remains usable on narrow screens. Choices show the actual unmet requirements, and characters appear according to the frozen appearance roster.
- Supports targeted revisions to stories, characters, scenes, dialogue, and routes. Improves handling of pausing and resuming, image replacement, rights declarations, and visual review dependencies. Older builds and saved games are retained.
- Improves performance when reading and writing JSON for large projects and validating the effects of open-world travel.
- Delivery of the Tidebell Archipelago code is separate from publication of the work itself: the local unpublished playtest, its images, and its saved games are not automatically included through Git or with a fresh installation.

Entry points: [Text adventure](/en/features/interactive/text-adventure) · [Large backups](/en/guides/backup-restore).
Reference: [PR #100 integration into the main branch](https://github.com/yuanbw2025/storyforge/commit/dd253f85).

### <span id="_2026-10-04-·-longform-context-fixes-and-luniang-naming" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-04-·-fixing-long-fiction-context-and-naming-the-forge-girl" class="project-doc-anchor" aria-hidden="true"></span>2026-10-04 · Fixing long fiction context and naming the Forge Girl {#_2026-10-04-·-长篇上下文修复与炉娘命名}

- Fixed an issue where existing materials were incorrectly flagged as missing required reading, blocking generation of outlines, detailed outlines, or prose.
- Fact-checking now distinguishes events that can coexist from conflicting claims about a single state. Genuine conflicts still block generation.
- The writing assistant is now called “Luniang” throughout the panel, settings, and appearance description. Existing works and voice configurations are unchanged.

Entry points: [Writing long fiction](/en/features/longform/) · [Outline and manuscript](/en/features/longform/writing).
References: [Context fix](https://github.com/yuanbw2025/storyforge/commit/0c602f2d) · [Assistant naming](https://github.com/yuanbw2025/storyforge/commit/db86b01a).

### <span id="october-3-2026-·-model-proxy-settings-in-deployed-builds" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-10-03-·-online-model-proxy-settings" class="project-doc-anchor" aria-hidden="true"></span>2026-10-03 · Online model proxy settings {#_2026-10-03-·-线上模型代理设置}

- The hosted version no longer offers the “Switch to local proxy” button, which only applies to the development server. This prevents users from saving a proxy address that does not exist in the hosted environment.
- The semantic search preset uses the local proxy in local development and the provider’s direct endpoint in the hosted version. Direct connections are still subject to the provider’s cross-origin rules.
- Saved proxy addresses remain unchanged. Users can still manually configure a self-hosted proxy or explicitly switch back to a direct connection.

Entry point: [Model and API configuration](/en/getting-started/model-config).
Reference: [Proxy settings fix](https://github.com/yuanbw2025/storyforge/commit/98f7e8a6).

### <span id="_2026-09-29-·-forge-writing-workshop-and-node-templates" class="project-doc-anchor" aria-hidden="true"></span>2026-09-29 · Forge Writing Workshop and Node Templates {#_2026-09-29-·-熔炉写作工坊与节点模板}

- Added 28 original, optional templates covering getting started, scenes, main text, targeted revisions, style analysis, end-of-chapter handoffs, and publication copy.
- Search the prompt library by workshop scope and keyword. Templates are inactive by default, preserving the author’s existing choices.
- Workflows can specify a template for the current node, link materials, and retain the author’s prompts. Handoff templates use brief excerpts from the original text to distinguish established events from speculation.

Start here: [Using prompts](/en/guides/using-prompts) · [Workshop catalog](/en/prompts/a/a-index) · [Writing with nodes](/en/features/nodes).
References: [Workshop template](https://github.com/yuanbw2025/storyforge/commit/8d3c1985) · [Handoff evidence](https://github.com/yuanbw2025/storyforge/commit/ac8c0be9). Dates indicate when changes entered the main branch.

### <span id="_2026-09-25–27-·-selective-longform-writing-saving-and-import-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="september-25–27-2026-·-selective-drafting-saving-and-recovery-by-import-for-long-fiction" class="project-doc-anchor" aria-hidden="true"></span>September 25–27, 2026 · Selective drafting, saving and recovery by import for long fiction {#_2026-09-25-27-·-长篇选写、保存与导入恢复}

- You can start from a minimal confirmed idea, or from specified volumes and chapters, excerpts, or character fields. The execution plan preserves the author's explicit scope and exclusions.
- Candidates can be edited, discussed, or rejected. Optional cleanup after the main text has been adopted can be resumed separately, and the works library gets its word count from the saved manuscripts.
- Added cancelable voice input and read-aloud. Transcribed text is first available for the author to edit and is not automatically sent or adopted. Automatic read-aloud is off by default.
- Fixed saving work information, streaming display, state when switching chapters, and candidate revision. The outline list can scroll when you drag an item to the edge.
- Fixed world background being mistaken for a request to write to the world, and fixed the handling of ambiguous chapter numbers.
- Document import can retry failed chunks and continue with unprocessed portions. It stops when JSON is incomplete or when authorization or the outcome is unknown. Only explicitly retryable 503 responses trigger a limited number of automatic retries.

Entry points: [Long fiction](/en/features/longform/) · [Saving the manuscript](/en/features/longform/writing) · [Document import](/en/guides/import).
References: [Writing from a selection and candidates](https://github.com/yuanbw2025/storyforge/commit/e082dcb0) · [Voice](https://github.com/yuanbw2025/storyforge/commit/eeda8bd7) · [Saving and switching chapters](https://github.com/yuanbw2025/storyforge/commit/2b6c8499) · [Restoring after acceptance](https://github.com/yuanbw2025/storyforge/commit/92a6f80b) · [Feedback fixes](https://github.com/yuanbw2025/storyforge/commit/3ea1c8e3) · [Explicit restoration](https://github.com/yuanbw2025/storyforge/commit/ab07dee3) · [Character count](https://github.com/yuanbw2025/storyforge/commit/ba275db2).

### <span id="_2026-09-22–26-·-text-open-world-production-and-salt-ridge-showcase" class="project-doc-anchor" aria-hidden="true"></span><span id="september-22–26-2026-·-text-based-open-world-production-and-the-salt-ridge-showcase" class="project-doc-anchor" aria-hidden="true"></span>September 22–26, 2026 · Text-based open-world production and the Salt Ridge showcase {#_2026-09-22-26-·-文字开放世界制作与盐脊展示作品}

- A dedicated production workflow connects frozen world or novel sources, goal confirmation, authorized production, output editing, targeted fixes, assets, quality, and version releases.
- The player interface offers a map, quests, characters, inventory, combat, crafting and trading, a world log, tutorials, and saved games. Runtime AI is constrained by the gameplay rules and game state.
- Existing saves remain tied to their original release. Upgrades require a compatibility check, and production previews are kept separate from the official game library.
- The showcase Salt Ridge: Night of the Broken Flow requires no model setup. You can start a standalone playthrough and save your progress right away.
- The product is still in preview. Engineering checks and the showcase do not replace calibration with real models and acceptance testing by people for general production.

Access: [Text-based open world](/en/features/interactive/open-world) · [Built-in works](/en/guides/examples).
References: [Main branch integration](https://github.com/yuanbw2025/storyforge/commit/8402d50b) · [Dedicated entry point](https://github.com/yuanbw2025/storyforge/commit/541c9d04) · [Salt Ridge showcase work](https://github.com/yuanbw2025/storyforge/commit/a4bc3f62).

### <span id="_2026-09-22-·-professional-text-adventure-production-assets-and-packages" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-09-22-·-professional-production-assets-and-product-packages-for-text-adventures" class="project-doc-anchor" aria-hidden="true"></span>2026-09-22 · Professional production, assets, and product packages for text adventures {#_2026-09-22-·-文字冒险专业生产、素材与产品包}

- The main workflow provides access to product direction, automated production, quality and assets, publishing and export, and running adventures.
- Professional production covers story, characters, quests, scenes, and dialogue, and checks the consequences of decisions and whether the endings resolve what was set up.
- Images are versioned and have a documented basis for their associations. Visual requirements and images need author confirmation, and independent visual review and targeted fixes are supported.
- Product packages can be validated, imported, and run independently. Budget recovery, task rollback, and checkpoint recovery retain existing valid outputs.
- This is still a preview. Passing automated checks does not count as human acceptance or mean that any specific flagship title has been published.

Entry point: [Text Adventure](/en/features/interactive/text-adventure).
References: [Mainline integration](https://github.com/yuanbw2025/storyforge/commit/58c5723c) · [Professional production](https://github.com/yuanbw2025/storyforge/commit/237f1912) · [Product package](https://github.com/yuanbw2025/storyforge/commit/ecc178b8) · [Mainline path](https://github.com/yuanbw2025/storyforge/commit/fdc5b87c).

### <span id="_2026-09-21-·-english-knowledge-base-and-return-to-site-navigation" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-09-21-·-english-language-knowledge-base-and-link-back-to-the-official-website" class="project-doc-anchor" aria-hidden="true"></span>2026-09-21 · English-language knowledge base and link back to the official website {#_2026-09-21-·-英文知识库与返回官网入口}

- Complete the English knowledge base, same-language links, and data recovery instructions. Chinese remains the authoritative source.
- Add “Back to the official website” to the navigation, keeping clear entry points for the knowledge base and the official product website.

Sources: [Bilingual knowledge base](https://github.com/yuanbw2025/storyforge/commit/6262e6ed) · [Back to the official website](https://github.com/yuanbw2025/storyforge/commit/0fcff237).

### <span id="september-18–19-2026-·-official-knowledge-base-and-feedback" class="project-doc-anchor" aria-hidden="true"></span><span id="september-18–19-2026-·-official-knowledge-base-and-feedback-portal" class="project-doc-anchor" aria-hidden="true"></span>September 18–19, 2026 · Official knowledge base and feedback portal {#_2026-09-18-19-·-官方知识库与反馈入口}

- Set up a standalone VitePress documentation site with a Chinese table of contents, local search, prompt resources, and an archive.
- Make the home page a knowledge base page that displays the sidebar immediately.
- Add forms for bug reports, feature suggestions, and documentation corrections. Support attachments and display submission IDs.
- Keep GitHub Issue Forms available as an optional feedback channel.

Access: [Knowledge Base Home](/en/) · [Feedback Center](/en/feedback/).
References: [Documentation site skeleton](https://github.com/yuanbw2025/storyforge/commit/a2fe8fee) · [Knowledge base and feedback form](https://github.com/yuanbw2025/storyforge/commit/58892a5b).

### <span id="september-14–16-2026-·-new-home-and-product-workbenches" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-09-14-16-·-new-home-page-and-workspaces-for-each-product" class="project-doc-anchor" aria-hidden="true"></span>2026-09-14～16 · New home page and workspaces for each product {#_2026-09-14-16-·-新版首页与各产品工作台}

- The home page now connects to real works, worlds, tasks, versions, and local search. Each product manages content in its own work library.
- The new interfaces for long fiction, short fiction, screenplays, worlds, comics, motion comics, character chat, tabletop role-playing, towns, and AVG now connect to actual workflows.
- Restored built-in examples and standalone trial copies, standardized brand icons, added 14 shared themes, and made more usable space available in the workspace.
- Fixed an issue where initializing the main text editor could trigger a save with an empty body, and an issue where background refreshes could affect screenplay planning edits.
- Text adventures and text-based open worlds are still explicitly labeled as in development. Connecting their interfaces does not raise the commitment regarding their maturity.

Entry points: [Choose a product](/en/getting-started/choose-product) · [Working with long fiction](/en/features/longform/).
References: [Official home page](https://github.com/yuanbw2025/storyforge/commit/62b53d35) · [Current UI foundation](https://github.com/yuanbw2025/storyforge/commit/2a5f6715) · [Theme](https://github.com/yuanbw2025/storyforge/commit/11a07816) · [Fix for saving manuscript text](https://github.com/yuanbw2025/storyforge/commit/758f0a5f).

### <span id="september-9–10-2026-·-motion-comic-preproduction-and-built-in-works" class="project-doc-anchor" aria-hidden="true"></span>September 9–10, 2026 · Motion comic preproduction and built-in works {#_2026-09-09-10-·-漫剧前期生产与内置作品}

- Start with a single sentence or a novel and take a motion comic through series development, episode breakdown, production assets, individual episode screenplays, storyboards, and reference frames.
- Add visual and motion prompts, a shot-by-shot Seedance execution package, and adaptation packages for other target tools. Delivery stops before external video generation.
- Restore the built-in text adventure and AVG experience for Mist Harbor: Bells of the Lost Tide, with no model API required. The fact that this title is playable does not mean the general-purpose game product is complete.

Go to: [Motion comic assets](/en/features/motion-drama) · [Built-in works](/en/guides/examples).
References: [Motion comic production](https://github.com/yuanbw2025/storyforge/commit/35d8ab99) · [Execution package](https://github.com/yuanbw2025/storyforge/commit/79ae680a) · [Built-in Fog Harbor](https://github.com/yuanbw2025/storyforge/commit/787f8f06).

### <span id="september-6–8-2026-·-independent-creation-and-interactive-previews" class="project-doc-anchor" aria-hidden="true"></span><span id="september-6–8-2026-·-independent-creation-and-interactive-preview" class="project-doc-anchor" aria-hidden="true"></span>September 6–8, 2026 · Independent creation and interactive preview {#_2026-09-06-08-·-独立创作与互动预览}

- Short fiction now covers creative intent, chapter planning, full text for each chapter, evidence-based review, targeted rewrites, and version export.
- Screenplay now covers source analysis, professional adaptation, full scene text, dual review, and delivery in Fountain, FDX, or print format.
- Comics now cover pages and panels, reading order, visual assets, independent lettering, review, and delivery in storyboard or visual editions.
- Added example works for short fiction, screenplay, and comics, along with access to the works library.
- Tabletop role-playing adds a community preview of Fog Harbor: The Last Light, an AI Keeper, and resumable play. Public online multiplayer has not been deployed.
- AI Town adds resident schedules, relationships, events, replays, and autonomous evolution. It remains in preview.

Entry points: [Short fiction](/en/features/shortform) · [Screenplay](/en/features/screenplay) · [Comics](/en/features/comic) · [Interactive products](/en/features/interactive/).
References: [Short fiction production](https://github.com/yuanbw2025/storyforge/commit/9a7e7a71) · [Screenplay production](https://github.com/yuanbw2025/storyforge/commit/3167f422) · [Comics production](https://github.com/yuanbw2025/storyforge/commit/39a01171) · [Small town](https://github.com/yuanbw2025/storyforge/commit/ee93e27e) · [TTRPG preview](https://github.com/yuanbw2025/storyforge/commit/cdf070b2).

### <span id="august-31–september-4-2026-·-work-world-and-product-version-boundaries" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-08-31-09-04-·-boundaries-between-works-worlds-and-product-versions" class="project-doc-anchor" aria-hidden="true"></span>2026-08-31～09-04 · Boundaries between works, worlds, and product versions {#_2026-08-31-09-04-·-作品、世界与产品版本边界}

- Workspaces, works, and worlds have separate identities and own their respective data. Long fiction and short fiction are developed independently.
- Authors can explicitly derive worlds and seal versions for specific products to read as needed.
- Every product derived from a world goes through the same stages: world sealing, product direction, and product execution. Product assets and runtime progress are not automatically written back to the world.
- The current architecture and backup format have explicit validation checks. Keep the original environment and a complete backup before upgrading, and do not assume that any historical JSON can be imported.

Start here: [Core concepts](/en/concepts/) · [Upgrade compatibility](/en/updates/compatibility).
References: [World identity separation](https://github.com/yuanbw2025/storyforge/commit/e32d0a56) · [Switching world versions](https://github.com/yuanbw2025/storyforge/commit/c5e2f56d) · [Switch to the current architecture](https://github.com/yuanbw2025/storyforge/commit/a0e0951a).

### <span id="august-26-2026-·-project-authority-and-documentation-rebuild" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-08-26-·-rebuilding-project-authority-and-the-documentation-system" class="project-doc-anchor" aria-hidden="true"></span>2026-08-26 · Rebuilding project authority and the documentation system {#_2026-08-26-·-项目权威与文档体系重建}

Clarify the boundaries between standalone authoring, the world engine and the products built on it, and organize the current engineering documentation and historical archives. Earlier overview materials remain available but do not define the current state of the product.

### <span id="august-17-2026-·-local-memory-workspace-and-unified-ai-execution" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-08-17-·-local-memory-workspace-and-unified-ai-execution" class="project-doc-anchor" aria-hidden="true"></span>2026-08-17 · Local memory workspace and unified AI execution {#_2026-08-17-·-本地记忆工作区与统一-ai-执行}

- Add human-readable disk images, diff checks, conflict handling, recovery capsules, and bidirectional sync with author confirmation.
- AI outputs start as candidates, with their source, version, usage, and execution evidence recorded. They become official content once the author confirms them.
- File synchronization and recovery run locally and use no model tokens. AI generation and semantic review are billed separately.

Start here: [Memory Workspace](/en/features/memory-workspace) · [AI Workflow](/en/guides/ai-workflow).

## <span id="tagged-releases" class="project-doc-anchor" aria-hidden="true"></span><span id="official-release-version" class="project-doc-anchor" aria-hidden="true"></span>Official release version {#正式发布版本}

### <span id="v3-9-1-·-august-4-2026" class="project-doc-anchor" aria-hidden="true"></span>v3.9.1 · 2026-08-04 {#v3-9-1-·-2026-08-04}

A fixed release of the traditional step-by-step mode that retains local authoring, JSON import and export, and the ability to launch from source with npm. It does not include the full set of standalone products or the updated interface from later versions of main.

### <span id="earlier-versions" class="project-doc-anchor" aria-hidden="true"></span>Earlier versions {#更早版本}

Descriptions of features in past versions retain their original context and should not be used to determine where to access current features. See [GitHub Releases](https://github.com/yuanbw2025/storyforge/releases), the [repository changelog](https://github.com/yuanbw2025/storyforge/blob/main/CHANGELOG.md), and the [full text of past feature updates](/en/updates/historical-feature-updates).

## <span id="documentation-maintenance" class="project-doc-anchor" aria-hidden="true"></span><span id="documentation-maintenance-log" class="project-doc-anchor" aria-hidden="true"></span>Documentation maintenance log {#文档维护记录}

September 20, 2026: Rebuilt the product guide, onboarding flow, and information on data and costs using the main baseline 58892a5b, and filled in the missing entries for the main-branch milestones above. This is a knowledge base maintenance date, not the release date of a new product version.

2026-10-04: Brought the record of mainline changes since late September up to date against remote main at `dd253f85`, checked all 86 local branches and their associated worktrees, and synchronized the Chinese and English documentation. Unmerged work is listed separately in the [Development Log for Unmerged Work](/en/updates/development-status) and is not counted as live functionality. Documentation deployment status is based on successful runs of the corresponding workflow.
