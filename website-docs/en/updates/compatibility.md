<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="versions-upgrades-and-data-compatibility" class="project-doc-anchor" aria-hidden="true"></span>Versions, upgrades, and data compatibility {#版本、升级与数据兼容}

## <span id="_2027-01-01-·-choosing-between-the-two-releases" class="project-doc-anchor" aria-hidden="true"></span>2027-01-01 · Choosing between the two releases {#_2027-01-01-·-两次正式发行-如何选择安装包}

1. [v4.0.15](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.15) was released at 17:05 UTC (`de62ee31`). Choose it for a fresh install or an upgrade. It queues feedback checks and verifies post-chapter adoption results over MCP.
2. [v4.0.14](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.14) was released at 07:57 UTC (`0f14a4d3`). It already improves Workshop navigation and original AVG audio checks. Upgrade directly to v4.0.15 for the two fixes above.

[Export a full backup](/en/guides/backup-restore) before upgrading and keep the original. You can upgrade from v4.0.14 without uninstalling or clearing data. Choose your platform in the [installation guide](/en/getting-started/install) and check the file against `SHA256SUMS.txt` on the same release page. Both use database v22 and full backup v20. The version history memory improvement (#1344) reached main after v4.0.15.

## <span id="_2026-12-29-·-source-version-and-stable-download" class="project-doc-anchor" aria-hidden="true"></span>2026-12-29 · Source version and stable download {#_2026-12-29-·-源码版本与稳定下载}

Version `4.0.14` on main at `c7821648` was still in preparation (#1266). The [stable download](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.13) at the time of review was v4.0.13. When reporting comic image or reconnection issues, include the installed version. For a Git checkout, include the output of `git rev-parse --short HEAD`.

## <span id="_2026-12-27-·-stable-release-v4-0-13" class="project-doc-anchor" aria-hidden="true"></span>2026-12-27 · Stable release v4.0.13 {#_2026-12-27-·-正式版-v4-0-13}

[v4.0.13](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.13) was released on 2026-12-27 at 13:11 UTC from commit [5352f2a38](https://github.com/yuanbw2025/storyforge/commit/5352f2a385210682fc0073735abc4fe9c910e1d4). It includes installers for Windows x64, both Mac architectures, Arch x86_64 and Android, plus four portable ZIPs. For other releases, use `SHA256SUMS.txt` from the corresponding release page.

This release uses database v22 and full backup format v20. [Export a full backup](/en/guides/backup-restore) in your original environment before upgrading and keep the original copy. Do not open an upgraded database with older software. Entries below describe the release status on their respective dates.

## <span id="_2026-12-23-·-source-and-download-versions" class="project-doc-anchor" aria-hidden="true"></span>2026-12-23 · Source and download versions {#_2026-12-23-·-源码与下载包的版本号}

The package version on main at `9d273db2` is `4.0.13`, still in preparation. The latest public stable release is [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) (`b1fec661`). Include your package version or source commit when reporting proxy button or startup issues. Main still uses database v22 and full backup v20. Save your work and [export a full backup](/en/guides/backup-restore) in the original environment before upgrading.

## <span id="_2026-12-21-·-six-language-mainline-and-release-preparation" class="project-doc-anchor" aria-hidden="true"></span>2026-12-21 · Six-language mainline and release preparation {#_2026-12-21-·-六语言主干与发行准备}

The latest public stable package remains [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12), published at 2026-12-02T02:38:38Z from fixed source `b1fec6612a89024f98e651168248e5e108d8607d`. v4.0.13 remains in preparation without a new official publication date. Six languages, length guidance, node recovery, database startup and model notices belong to later mainline changes. Check the [changelog](/en/updates/changelog), rather than assuming the old package contains them.

At mainline `f3f1bde0`, the database remains v22 and full backups v20. Save edits and retain a complete backup from the original environment before upgrading. Do not open a newer database directly in an older application. The startup fix does not downgrade databases or change work identity, import/export or author adoption.

## <span id="_2026-12-15-·-mcp-mainline-and-database-v22" class="project-doc-anchor" aria-hidden="true"></span>2026-12-15 · MCP mainline and database v22 {#_2026-12-15-·-mcp主干与数据库v22}

The latest stable package remains [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12), pinned to `b1fec661` with the publication time recorded below. Project MCP ([#991](https://github.com/yuanbw2025/storyforge/pull/991)) and online-window authorization ([#994](https://github.com/yuanbw2025/storyforge/pull/994)) landed afterward and are outside that fixed package. No new release date is announced.

At checked mainline `a22a49ef`, the **database is v22 and full backup v20**. New migrations store local operation receipts; database and backup formats have separate numbering. Save edits, retain a pre-upgrade full backup and keep the original environment. Do not open an upgraded database with an older app or clear data/edit version numbers to roll back. Follow [backup instructions](/en/guides/backup-restore) for readback; an unchanged backup format number alone does not establish every cross-version behavior.

The [MCP guide](/en/guides/local-agent-mcp) follows current source entries. Source, desktop/portable bridges and client-configuration fixes are merged; earlier per-commit platform checks do not replace a future formal package release. Online-window grants have no fixed one-hour cutoff; explicit expiry returned by older services still applies, and pairing codes/remote OAuth expire independently.

## <span id="_2026-12-11-·-model-reminders-and-source-code-build-requirements" class="project-doc-anchor" aria-hidden="true"></span>2026-12-11 · Model Reminders and Source Code Build Requirements {#_2026-12-11-·-模型提醒与源码构建要求}

The latest stable package remains the official **v4.0.12** below, with unchanged fixed source code and release time. The official `qwen-max` deprecation notice in [#978](https://github.com/yuanbw2025/storyforge/pull/978) and the build dependency fix in [#982](https://github.com/yuanbw2025/storyforge/pull/982) have been merged into subsequent main branches but are not included in this fixed release.

The current source code path uses **Node.js 24.15.0 or a higher 24.x patch version**. First check with `node --version`, and run `npm ci` when updating dependencies; using the installer or portable package directly means no need to install Node yourself. Build fixes are converged on node-gyp and the tar dependencies of two packaging tools, without changing work data, signing identity, or database v16 / full backup v20. Model reminders retain the original connection and task presets; substitute models are chosen by the author after verification. See [Source Installation](/en/getting-started/install) and [Model Settings](/en/getting-started/model-config#qwen-retirement-plan) for specific operations.

## <span id="_2026-12-05-·-trunk-after-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span>2026-12-05 · Trunk After v4.0.12 {#_2026-12-05-·-v4-0-12之后的主干}

The latest stable installer remains the official **v4.0.12** below. Subsequent merges of #934/#936 full text request, #937 local Codex global command compatibility, #939/#940/#956/#967 local login sharing and recovery, #945 plan all written chapters, and #963/#965 furnace-maid full book first draft belong to later main branches; use the corresponding guides after source code updates, with no separate announcement of a new official package date.

The one-click long-form feature’s default target of one million characters is configurable. Existing engineering evidence generated and adopted more than one million body-text characters using a simulated service. Real-model checks covered only book design, volume outlines, the first volume’s chapter outlines and two chapters totaling 7237 characters, with an explicit continuation after a 503. Passing the simulated scale check does not establish the literary quality, cost or long-term stability of a complete million-character book written by a real model.

No new work-table migrations in this round; current database v16, full backup v20. The full-draft backup can be restored for reading and export but does not carry over the original machine's generation and adoption authorizations; shared accounts do not migrate work libraries at different addresses. Keep old backups, and migrate works according to the [Backup Tutorial](/en/guides/backup-restore).

## <span id="_2026-12-02-·-stable-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-12-02-·-stable-release-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span>2026-12-02 · Stable release v4.0.12 {#_2026-12-02-·-正式-v4-0-12}

The latest stable release, [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12), was made public on **2026-12-02 at 10:38:38 (Beijing time)**. The source code is pinned to `b1fec6612a89024f98e651168248e5e108d8607d`. The [formal release acceptance checks](https://github.com/yuanbw2025/storyforge/actions/runs/46782756066) passed. Installers are available for Windows x64, macOS (Apple Silicon and Intel), Android, and Arch x86_64, along with portable ZIPs for all four platforms. Verification information is provided with the packages.

This release includes sign-in with an email verification code, a fix for prompt panel loading, access to the original text of older candidates and guidance on restoring them, integrity checks for current candidates, migration of the Teal Copy and Warm Xuan Paper Brush themes, a Sonnet 4.5 retirement notice, and dependency security fixes. Verifying a new email address for the first time automatically creates an account. Once signed in, you can write offline. You can reopen existing local works from the sign-in page, and signing out does not delete your works.

The database remains at v16 and full backups remain at v20. An in-place upgrade from the official v4.0.11 release and restoration from backup have been verified. Before updating, save your edits and export a full backup. Keep the existing user directory; do not uninstall and clear the database. Android retains its original permanent signature. The macOS build is signed ad hoc and has not been notarized by Apple. The scope of automated acceptance testing does not replace manual acceptance testing on all devices.

## <span id="december-1-formal-v4-0-11-and-v4-0-10" class="project-doc-anchor" aria-hidden="true"></span><span id="december-1-official-releases-v4-0-11-and-v4-0-10" class="project-doc-anchor" aria-hidden="true"></span>December 1: Official releases v4.0.11 and v4.0.10 {#_12月1日-正式-v4-0-11-与-v4-0-10}

The latest stable version, [v4.0.11](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.11), was made public on **2026-11-30 at 19:48:48 UTC** (December 1 at 03:48 Beijing time). The tag pins the source code to `d9bc8d7c280f39a8d5b87170d8b5087afdac3909`. The separate [official release](https://github.com/yuanbw2025/storyforge/actions/runs/46477105082) succeeded. The database remains at v16 and the full backup at v20.

[v4.0.10](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.10) was made public on November 30, 2026, at 07:57:19 UTC and pinned to `f645f138ad1e01f0a2344693b27826dc3030345c`. Version 4.0.11 builds on it with fixes for scene and font themes, default opacity and image retention, long-form Markdown, pasting, diagnostic writes, and more. Canceled release runs and earlier failed ones do not count as passing.

This round’s check used the main branch at `b074eb64`. The official notice about the older Sonnet in #910 came after that pinned release, so the 4.0.11 version number alone does not establish that it is included. On the official release page, select the package for your platform or preferred format—Windows, either Mac variant, Android, Arch, or portable—and verify its checksum. Before upgrading, save your edits and export a full backup. Replace the existing installation in place and keep the user directory; do not uninstall the app or clear the database. The known limitations concerning temporary signing and lack of notarization on Mac, Android’s permanent identity, and the old online mirror still apply as described below.


## <span id="november-29-mainline-follow-up-and-formal-4-0-9" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-main-branch-follow-up-and-the-official-4-0-9-release" class="project-doc-anchor" aria-hidden="true"></span>November 29: Main branch follow-up and the official 4.0.9 release {#_11月29日-主干后续与正式4-0-9}

This review covered `22764e67` through `2d342326`. The verified record below still applies to the official release of v4.0.9, its pinned commit `717e6a0b`, its signing, and its upgrade details. Database v16 and backup v20 are unchanged. The cleanup of retired categories (#860), independent world history (#865–#871), and the new Kimi protocol default (#882) are mainline changes made after the pinned release. Follow the corresponding guides without inventing a new release date.

#879 already synced the installation and feedback instructions and was successfully deployed to the official website. This round retains that content and keeps the limitations concerning the old online mirror and the unconfirmed crash.


## <span id="_2026-11-29-·-released-v4-0-9" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-29-·-stable-release-v4-0-9" class="project-doc-anchor" aria-hidden="true"></span>2026-11-29 · Stable release v4.0.9 {#_2026-11-29-·-正式-v4-0-9}

The current stable release is [v4.0.9](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.9), published at **2026-11-28T22:42:55Z**, with source pinned to `717e6a0be2fb6759cb1a504486c192d4c23f3748`, **database v16 and full backup v20**. This release provides a feedback inbox and progress notifications, accessible from the same place in the app whether you run it from source, use the portable version, or install it. The release page includes builds for Windows, two Mac variants, Android, and Arch x86_64, portable ZIPs for four platforms, and verification and update metadata.

Before updating from v4.0.8 (database v14 and backup v18), save your edits and export a full backup using the original application. Replace the installation in place and keep the user directory; do not uninstall the application and wipe the database. Import old-format backups using the registered conversion and keep the originals. The old application cannot open the upgraded database directly. On Arch, the actual official v4.0.8 package and the exact v4.0.9 package were used to verify replacement across versions, full export of a synthetic work, OPFS, backup restoration, and restart. This does not mean that every device, GPU, or author manuscript has passed validation.

When submitting feedback, you can opt in to updates for each item, then check [My feedback](/en/feedback/bug). Earlier feedback you didn’t opt to follow won’t be claimed automatically. For an unknown local build, the version number alone isn’t enough to tell whether it includes the fix. Crashes and unexpected interruptions whose root causes have not been confirmed will continue to be tracked separately.

**Online mirror (checked November 28)**: `yuanbw.vercel.app/storyforge/` still serves `v3.9.1+87d3807` from a separate hosting repository and will not update automatically with this pinned release. There is not yet a verified migration path from its `storyforge` database to the new `storyforge-core` database. Keep the old data and backups, and follow up on [#829](https://github.com/yuanbw2025/storyforge/issues/829) before replacing the old web page. Verify the source code, portable build, and installer listed above separately.

**Installer signing**: This release’s Mac package uses the current temporary signature and has not been notarized by Apple; Android continues to use the existing permanent certificate.

**Scope for imported originals**: Click “Download original file” in the import report. Closing the completion report or starting over only releases the decoded working text; the local copy of the original is kept. The project JSON backup does not include copies of the originals, so keep the source files on disk separately. Explicit cleanup, workspace deletion, and clearing client data still follow their respective lifecycles.

**Import and history improvements in this version**: appending source text to the current work (PR848), using history keywords to refine only the selected fields (PR853), retaining and downloading originals (PR854), keeping reference source text readable after refreshing following a size-limited upload (PR857), and the confirmed built-in 3D stop-and-go path by the bridge (#864). The 256 MiB test case in system Chrome is synthetic engineering evidence; it does not mean that all devices and models have passed acceptance testing.

**Upcoming mainline work**: Cleanup of data from retired historical categories (PR860 / #859) and enhancements for in-world history catalogs, author drafts, and AI editing (PR865/866/869/870/871) are not included in this fixed release. These features will undergo acceptance and be released separately.

**The dated entries below are historical snapshots and do not reflect the current release status.**

## <span id="november-27-2026-follow-up-·-cover-and-capacity-closeout-merged" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-27-update-·-final-cover-and-capacity-changes-merged" class="project-doc-anchor" aria-hidden="true"></span>2026-11-27 update · Final cover and capacity changes merged {#_2026-11-27-追加-·-封面与容量收尾已合入}

The main branch was verified through `27d3dffc`: #681 capacity wrap-up, #685 full cover generation and recovery, #688/#693/#694 saving in reading mode, #695 output and review wrap-up, and #696 candidate saving have been merged. The database remains at v16 and full backups at v20, with no new migrations. Older tasks read their original frozen contracts. Cover recovery preserves the Work identity, images, and source evidence.

The latest official public release is still [v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8), released on 2026-11-19 at 16:02 UTC and pinned to `41a6e865`, with database v14 and backup v18. v4.0.9 remains an unpublished draft with no official date. Keep your original backup before upgrading, and do not open a new database directly with an older version of the app. See the relevant guides for instructions and the [development log](/en/updates/development-status) for pending acceptance checks and local follow-up.


## <span id="november-27-2026-·-mainline-template-configuration-and-prose-fixes" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-27-·-mainline-template-configuration-and-body-text-fixes" class="project-doc-anchor" aria-hidden="true"></span>2026-11-27 · Mainline template configuration and body text fixes {#_2026-11-27-·-主干模板配置与正文修复}

The latest public stable release is still [v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) (`41a6e865`, 2026-11-19 16:02 UTC; database v14 and backup v18). v4.0.9 remains an unpublished draft. This round checked main at `9ec67ee7`: database v16 and backup v20 are unchanged. Inspiration template configuration reuses the existing tables and lifecycle and adds no migration.

Existing tasks continue to read frozen requests, and fixed template configurations are validated by content. Keep the original backup before updating, and do not open the new database directly with the old application. See the [development log](/en/updates/development-status) for unmerged capacity work and outstanding acceptance checks.

## <span id="november-25-2026-·-mainline-editing-and-capacity-fixes" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-25-·-scope-of-editing-and-capacity-fixes-on-the-main-branch" class="project-doc-anchor" aria-hidden="true"></span>2026-11-25 · Scope of editing and capacity fixes on the main branch {#_2026-11-25-·-编辑与容量修复的主干范围}

The latest official public release remains [v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) (`41a6e865`, 2026-11-19 16:02 UTC, database v14 and backup v18). v4.0.9 remains an unpublished draft with no official release date. The main branch for this round, `a6362b7e`, uses database v16 and backup v20. Aligning the check matrix and fixtures is not another upgrade to the data format.

Use this round’s main text editing mode, import hints, exact comparison, and capacity correction through the actual entry points documented in each guide. Older tasks still resume under their frozen identities. Keep the original backup before upgrading, and do not open the new database directly with the old application. See the [development log](/en/updates/development-status) for the remaining acceptance checks for editor 037, multi-format import 032, and long-running tasks on real devices or services.

## <span id="november-23-2026-·-mainline-complete-content-fixes" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-23-·-correction-of-the-full-mainline-content" class="project-doc-anchor" aria-hidden="true"></span>2026-11-23 · Correction of the full mainline content {#_2026-11-23-·-主干完整内容修正}

The latest official release is still v4.0.8 (`41a6e865`, database v14 and backup v18). v4.0.9 is still an unpublished draft. Mainline commit `e91a0955` uses database v16 and backup v20. The fixes in this round for complete JSON, candidates, and compilation envelopes did not bump the schema or backup format version.

The new setting system V2, entry extraction, full-content sharing, and short fiction layout are delivered only to the extent that they were merged. Not all restrictions on products, sharing packages, main-text and post-chapter workflows, or model services have been lifted. Existing finite budgets and caps explicitly restored by callers remain in effect. Upgrading preserves the original backup, and older versions of the application do not open the new database directly. See the respective guides for instructions and the [development log](/en/updates/development-status) for follow-up work that has not been merged.

## <span id="november-21-2026-·-released-v4-0-8-and-later-mainline" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-21-·-stable-v4-0-8-and-subsequent-main-branch-development" class="project-doc-anchor" aria-hidden="true"></span>2026-11-21 · Stable v4.0.8 and subsequent main-branch development {#_2026-11-21-·-正式-v4-0-8-与后续主干}

[v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) was released on **November 19, 2026 at 16:02 UTC (November 20 at 00:02 Beijing time)**. The tag pins source revision `41a6e8652499e0805f44798fbd54ca39d3c51234`; the database is **v14** and the full backup is **v18**. The 12 attachments include the new Arch x86_64 desktop package, builds for Windows, two Mac variants, and Android, portable ZIPs for four platforms, and verification and update metadata. v4.0.9 is currently an unpublished draft with no official release date.

In this round, the main branch was checked through `b4f8bff0`. The cover foundation is already in the database **v16 / backup v20** and cannot be applied to the fixed package above. Five areas were checked against their respective merge scopes: saving natural-language fields and safe Markdown, preparation and core story methods, reference analysis capacity, feedback follow-up, and contract-only work for history and workspaces. The full cover runner and UI, whole-chapter Markdown, and exact candidate comparisons are still incomplete. Passing the foundation checks does not make them official product capabilities.

Keep the original full backup before upgrading. Do not open the upgraded database directly with the old application. Rolling back the new main branch requires an isolated copy and a compatible backup. Save map enhancement images separately in a base map package. Keep the facts as they stood at the time in text dated earlier.

## <span id="november-19-2026-·-mainline-v15-v19-and-the-v4-0-8-draft" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-19-·-mainline-v15-and-v19-and-the-v4-0-8-draft" class="project-doc-anchor" aria-hidden="true"></span>2026-11-19 · Mainline v15 and v19, and the v4.0.8 draft {#_2026-11-19-·-主干-v15-v19-与-v4-0-8-草稿}

The latest public release is still v4.0.7 (pinned to `869a9ba7`, database v14, backup v18). v4.0.8 and v4.0.6 are currently unpublished drafts with no official release dates. The main branch at `a06d83ba` has moved to database v15 and backup v19 to lay the groundwork for cover storage, with validation for imports from v14 through v19. Keep a backup of the original environment before upgrading; older versions of the application cannot open the new database directly.

This round of improvements to model capacity and retrieval, maps, the editing layout, feedback screenshots and protocol entry points came after v4.0.7. The Arch x86_64 desktop package is still being prepared for release. Full AI cover creation, the Markdown editor and the new power-system interactions exist only as partial foundations or local prototypes, not released features. See the [development log](/en/updates/development-status).

## <span id="november-17-2026-·-fixes-after-v4-0-7" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-17-·-scope-of-fixes-after-v4-0-7" class="project-doc-anchor" aria-hidden="true"></span>2026-11-17 · Scope of fixes after v4.0.7 {#_2026-11-17-·-v4-0-7-后的修复范围}

The latest official stable release is still v4.0.7. See below for the pinned source revision and data formats. Mainline commit `35c38eab` includes desktop directory authorization from [#462](https://github.com/yuanbw2025/storyforge/pull/462) and a message when history deletion fails from [#463](https://github.com/yuanbw2025/storyforge/pull/463), both after that official tag. The public feedback follow-up in [#460](https://github.com/yuanbw2025/storyforge/pull/460) is already live on the official website.

Only uncommitted files have been observed in the local preparations for v4.0.8, and there is no official release that can be verified yet. Do not use this as a basis for entering a release date or assuming that the desktop fixes above are included in the installer. See the [development log](/en/updates/development-status) for the actual state of preparation.

## <span id="november-15-2026-·-released-v4-0-7" class="project-doc-anchor" aria-hidden="true"></span><span id="_2026-11-15-·-stable-release-v4-0-7" class="project-doc-anchor" aria-hidden="true"></span>2026-11-15 · Stable release v4.0.7 {#_2026-11-15-·-正式-v4-0-7}

[**v4.0.7**](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.7) was officially released at **13:49 UTC on 2026-11-13 (21:49 Beijing time)**. The tag pins source revision `869a9ba79457da10d787c78165173b95e71d2825`. The database is **v14**, and the full backup is **v18**. The release page has 11 attachments in all: a Windows installer, Mac DMGs for two chip architectures, an Android APK, portable ZIPs for four platforms, update metadata, a blockmap, and `SHA256SUMS.txt`. v4.0.6 remains an unpublished draft.

This version includes merged improvements to saving long fiction and reading reference material, chapter references in novel-derived worlds, Fountain dialogue export, backup directory recovery, community submission previews, and optional diagnostics. The CLI, browser, client, signed APK upgrade, portable builds for four platforms, and publishing jobs in the [independent release check](https://github.com/yuanbw2025/storyforge/actions/runs/43395169912) all succeeded. Only the release records were reviewed this round; product acceptance tests were not rerun.

Before upgrading from v4.0.5, save your edits and export a full JSON backup. On Windows and Android, install over the existing version. On Mac, replace the app using the DMG for your chip and keep the user directory. Do not uninstall or clear the database. Do not open an upgraded v14 database directly with an older version of the app. Before rolling back, verify a compatible backup in an isolated copy. See [Installation instructions](/en/getting-started/install) and [Backup and restore](/en/guides/backup-restore).

This source review goes through `7ccc1d10`. The startup safeguard for incomplete source checkouts from [#448](https://github.com/yuanbw2025/storyforge/pull/448) has been merged and is included in the pinned source for this release. That does not mean all Windows long-path issues have been resolved. The dated sections below retain the version snapshots from those dates.

## <span id="november-13-released-versions-and-current-data-formats" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-official-release-and-current-data-format" class="project-doc-anchor" aria-hidden="true"></span>November 13: Official Release and Current Data Format {#_11月13日-正式版本与当前数据格式}

The source code checked in this review is at `c101170c`, the package metadata indicates 4.0.7, the database is at v14, and the full backup is at v18. The latest public stable release is still **v4.0.5 (2026-10-30 13:15 UTC)**, with fixed tag `4dd8a4a1`. At the time of this review, v4.0.6 and v4.0.7 were both unpublished drafts with no official release dates. The release preparation and validation work in [#427](https://github.com/yuanbw2025/storyforge/pull/427), [#441](https://github.com/yuanbw2025/storyforge/pull/441), and [#443](https://github.com/yuanbw2025/storyforge/pull/443) has been merged; the official release page remains the authoritative source for public attachments. The older #268 has been closed and is not a release branch still awaiting merge.

The main branch validates backup imports from v14 to v18 and currently exports v18. Database upgrades and backup imports are verified separately. Before updating, export a complete backup of the original environment and keep the original copy. Do not use an older version of the application to open an upgraded v14 database directly. To verify a rollback, use a backup compatible with that version of the application in an isolated copy.





## <span id="mainline-repairs-reviewed-november-11" class="project-doc-anchor" aria-hidden="true"></span><span id="main-branch-fixes-verified-on-november-11" class="project-doc-anchor" aria-hidden="true"></span>Main branch fixes verified on November 11 {#_11月11日核对的主干修复}

The review covers the successful maintenance baseline `834718d1` through `5420f854`. The desktop connection, enhanced diagnostics, and related fixes from #301, along with the chapter outline review from #303, have been merged into main. Use the pinned v4.0.5 below to verify the current official release. The status of the protocol deployment for enhanced backend diagnostics must also be checked separately against the actual service state.

## <span id="historical-snapshot-main-after-v4-0-5-on-november-10" class="project-doc-anchor" aria-hidden="true"></span><span id="historical-snapshot-the-main-branch-on-november-10-after-v4-0-5" class="project-doc-anchor" aria-hidden="true"></span>Historical snapshot: the main branch on November 10, after v4.0.5 {#历史快照-11月10日的-v4-0-5-后主干}

The current official stable release is still v4.0.5. Quality fixes #255/#256 and community sharing #234 were merged into the main branch after the v4.0.5 tag `4dd8a4a1`. The database is still at v13, and the full backup format is still at v17. The v4.0.6 release candidate [#268](https://github.com/yuanbw2025/storyforge/pull/268) is still awaiting merge. Verify the release date against the actual official release.

## <span id="formal-v4-0-5" class="project-doc-anchor" aria-hidden="true"></span><span id="stable-release-v4-0-5" class="project-doc-anchor" aria-hidden="true"></span>Stable release v4.0.5 {#正式-v4-0-5}

[**v4.0.5**](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.5) was officially released on **2026-10-30 at 13:15 UTC**. The tag pins source commit `4dd8a4a1c9b6ef49924520c65cff5fb652f123c5` (the Release target field is `ae765da8`; both have the same code tree). It includes saving and recovery on load for long fiction (#215), protection for encyclopedia references in the main text (#231), and merged updates for model configuration, chapter-by-chapter requirements, interactive products, and more. The product preview label remains in place. The database is at v13 and the full backup format is at v17. Before upgrading, export a full JSON backup of your existing environment. Do not uninstall or clear the database. Choose the Windows EXE, the Mac ARM/Intel DMG, the official Android APK, or a portable ZIP for one of the four platforms. The release page has 11 attachments in all, including update metadata, blockmaps, and SHA256SUMS.txt.

The fixes for binding source capabilities, detecting duplicate citations, and running checks in [#246](https://github.com/yuanbw2025/storyforge/pull/246) (`501e8548`) were merged on November 2, after this source revision was pinned. The remaining quality fixes are still being verified individually against the [development log](/en/updates/development-status). Passing branch checks does not constitute an official release.

## <span id="which-version-these-docs-describe" class="project-doc-anchor" aria-hidden="true"></span><span id="which-version-does-this-document-describe" class="project-doc-anchor" aria-hidden="true"></span>Which version does this document describe? {#当前文档描述哪个版本}

This incremental review covers changes through **2026-11-10, main baseline 1304d29a**. User-visible changes were checked against the last successful maintenance baseline, `79c022c5`. Refer to the status indicated in each guide for the corresponding product feature.

Previous stable release [**v4.0.4**](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.4), published on **2026-10-23 at 03:17 UTC**, with source pinned to `d90961a2`. This release delivers the fix from [PR #185](https://github.com/yuanbw2025/storyforge/pull/185) for saving and restoring large runtime contracts. [Release preparation PR #190](https://github.com/yuanbw2025/storyforge/pull/190) has been merged. Contracts and event snapshots share a 32 MiB UTF-8 record limit, and snapshots are retained in full. Records over the limit are still explicitly rejected. Model budgets, candidate adoption, permissions, and expiry checks are unchanged, and there is no database migration. The standalone release passed all production and browser checks, checks on all clients, portable launch checks on all four platforms, and an in-place upgrade from stable v4.0.3. Android retains four-stage verification covering the old package’s restart baseline, recovery with the new package, and the final restart. Before upgrading, still export a full backup using the steps below.

The earlier official release [**v4.0.3**](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.3) was published on **2026-10-22 at 14:16 UTC**, with the source pinned to `eb1fb49d`. [PR #184](https://github.com/yuanbw2025/storyforge/pull/184) was merged. The release includes fixes for original-text snapshots of detailed chapter outlines, missing writing style statistics, detailed scene outline input, and error recovery. It passed client startup, in-place upgrade, and full browser checks. The [latest release page](https://github.com/yuanbw2025/storyforge/releases/latest) provides a Windows EXE, two Mac DMGs, an Android APK, portable ZIPs for four platforms, update metadata, and `SHA256SUMS.txt`. Version 4.0.2 added Windows, Mac, and Android installers, in-app updates, and a unified user agreement; see the [installation instructions](/en/getting-started/install). The v4.0.1 build includes proactive issue reporting, as well as text adventure recovery, revisions that preserve images, and standalone web page export from [PR #119](https://github.com/yuanbw2025/storyforge/pull/119). For instructions and capture limitations, see [Troubleshooting](/en/guides/troubleshooting#下载版的问题与故障反馈).

v4.0.2 was officially released on October 16, 2026, with the source pinned to `04de86d7`. The release page provides a Windows EXE, DMGs for Mac with Apple Silicon or Intel, an Android APK, portable ZIPs for four platforms across Windows, Mac, and Linux, and `SHA256SUMS.txt`. Issues and suggestions submitted in the app go to the maintainers’ private inbox. The fallback web form creates a public issue. See [Troubleshooting](/en/guides/troubleshooting#下载版的问题与故障反馈) for details.

The earlier [official v4.0.0 release](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.0) came out on October 13, 2026. It is pinned to `78416965` and does not include the later changes mentioned above. When troubleshooting, provide the version, build commit, access URL, and date together.

Deployment to the live site may lag; [fixed releases](https://github.com/yuanbw2025/storyforge/releases) do not automatically include features added later to main.

The fix for accepting an outline candidate in [PR #158](https://github.com/yuanbw2025/storyforge/pull/158) came after v4.0.1 was pinned to source commit `e8ce0a0d` and is included in the 4.0.2 client source. Check the release page for official download availability. For other work awaiting merge, see the [development log](/en/updates/development-status).

Main currently includes the consolidation of Long fiction entry points from [PR #165](https://github.com/yuanbw2025/storyforge/pull/165), error handling for continuation writing and detailed outlining from [PR #166](https://github.com/yuanbw2025/storyforge/pull/166), and planning for system-based fiction and full-chapter review from [PR #141](https://github.com/yuanbw2025/storyforge/pull/141). These changes were merged in `a45cb1db`, `b344cc0b`, and `1b96e80a`, respectively. For instructions, see the [Long fiction guide](/en/features/longform/). The source for the pinned v4.0.2 release remains `04de86d7`, as listed above.

## <span id="main-branch-changes-after-v4-0-4" class="project-doc-anchor" aria-hidden="true"></span><span id="changes-on-the-main-branch-since-v4-0-4" class="project-doc-anchor" aria-hidden="true"></span>Changes on the main branch since v4.0.4 {#v4-0-4-之后的主干变化}

The module loading retries from [PR #195](https://github.com/yuanbw2025/storyforge/pull/195), the narrative world engineering work from [PR #197](https://github.com/yuanbw2025/storyforge/pull/197), the three-track open-world production and revisions from [PR #134](https://github.com/yuanbw2025/storyforge/pull/134), and the character candidate editing and native failure deduplication from [PR #201](https://github.com/yuanbw2025/storyforge/pull/201) are now part of the pinned source code for v4.0.5.

Building on World Narrative Index v12, the main branch moved to database **v13 and full backup format v17** through [PR #196](https://github.com/yuanbw2025/storyforge/pull/196). It retains the union bridge for the two historical v12 database variants and a strict compatibility path for v14/v15/v16 backups. The original world and work records remain the source of content; rebuildable caches are excluded from full backups. Do not open an upgraded database directly with software that supports only an older schema. Before rolling back, keep a v13-compatible environment and use the pre-upgrade backup to verify the rollback on an isolated copy. See [Backup and restore](/en/guides/backup-restore).

All the additions in this round have been merged into the main branch: text adventure navigation [#208](https://github.com/yuanbw2025/storyforge/pull/208), chapter-by-chapter prompts and themes [#209](https://github.com/yuanbw2025/storyforge/pull/209), model configuration [#217](https://github.com/yuanbw2025/storyforge/pull/217), tabletop role-playing [#196](https://github.com/yuanbw2025/storyforge/pull/196), character chat [#172](https://github.com/yuanbw2025/storyforge/pull/172), storyline stage recovery [#226](https://github.com/yuanbw2025/storyforge/pull/226), and AVG [#219](https://github.com/yuanbw2025/storyforge/pull/219). The current download is v4.0.5; its [release preparation PR #228](https://github.com/yuanbw2025/storyforge/pull/228) was merged into `ae765da8` on 2026-10-29. See the first section of this page for the official release time and attachments. Saving and adopting long fiction content, along with recovery on load (#215), and protection for encyclopedia references in the main text (#231) have also been merged into the main branch; see the respective guides.

## <span id="before-upgrading" class="project-doc-anchor" aria-hidden="true"></span>Before upgrading {#升级前}

1. Export the complete JSON from the original environment and save a separate copy of important manuscript text.
2. Keep the original files. If you use a disk-based workspace, explicitly check the differences and sync once.
3. Read the data compatibility notes in the changelog.
4. After updating, check your works, chapters, assets and save results.

If you haven’t made any changes to the local source code, you can follow Git’s instructions to update it, then run `npm ci` and `npm run dev`. If you have local changes, preserve them and resolve any conflicts first. Don’t use commands that force an overwrite to upgrade.

## <span id="not-every-old-backup-can-be-imported" class="project-doc-anchor" aria-hidden="true"></span><span id="not-all-older-backups-can-be-imported" class="project-doc-anchor" aria-hidden="true"></span>Not all older backups can be imported {#旧备份不是一律可导入}

Backup validation currently accepts only supported current formats. Database version migration and external backup import are separate paths; support for some database migrations does not mean that any old JSON can be imported.

When an old file is rejected:

- Keep the original backup and the original environment that can still open it.
- Record the version and the error text.
- If the original environment can read the backup, export the main text separately so it isn’t left in just one format.
- Submit [feedback](/en/feedback/bug) and wait for a compatibility solution backed by evidence.

Do not manually change the backup version number, remove validation fields, or clear the original browser database to bypass errors.

## <span id="rolling-back" class="project-doc-anchor" aria-hidden="true"></span><span id="rollback" class="project-doc-anchor" aria-hidden="true"></span>Rollback {#回退}

Reverting the source code or opening an older release does not guarantee that the older application can read the new data. Use the original backup and the separate environment kept before the update as the basis for recovery.

Further reading: [Backup and restore](/en/guides/backup-restore) · [Changelog](/en/updates/changelog).

Implementation on a branch, integration into the remote main branch and successful deployment to the official website are three distinct states. The [development notes pending merge](/en/updates/development-status) describe undelivered work separately. The knowledge base maintenance date is not the product release date.

[PR #171](https://github.com/yuanbw2025/storyforge/pull/171), merged on 2026-10-21, fixes page loading when detailed chapter outline snapshots or writing style statistics are missing. For instructions, see [Manuscript and chapter outlines](/en/features/longform/writing) and [Writing style learning](/en/features/longform/style-learning). The contract snapshot budget fix in [PR #185](https://github.com/yuanbw2025/storyforge/pull/185) was merged into main on 2026-10-22 and is now included in the official **v4.0.4** release; this fix is not in v4.0.3.
