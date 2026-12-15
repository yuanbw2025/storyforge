# Versions, upgrades, and data compatibility

## 2026-12-15 · MCP mainline and database v22

The latest stable package remains [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12), pinned to `b1fec661` with the publication time recorded below. Project MCP ([#991](https://github.com/yuanbw2025/storyforge/pull/991)) and online-window authorization ([#994](https://github.com/yuanbw2025/storyforge/pull/994)) landed afterward and are outside that fixed package. No new release date is announced.

At checked mainline `a22a49ef`, the **database is v22 and full backup v20**. New migrations store local operation receipts; database and backup formats have separate numbering. Save edits, retain a pre-upgrade full backup and keep the original environment. Do not open an upgraded database with an older app or clear data/edit version numbers to roll back. Follow [backup instructions](/en/guides/backup-restore) for readback; an unchanged backup format number alone does not establish every cross-version behavior.

The [MCP guide](/en/guides/local-agent-mcp) follows current source entries. Source, desktop/portable bridges and client-configuration fixes are merged; earlier per-commit platform checks do not replace a future formal package release. Online-window grants have no fixed one-hour cutoff; explicit expiry returned by older services still applies, and pairing codes/remote OAuth expire independently.

## 2026-12-11 · Model notices and source-build requirements

The latest stable package remains **v4.0.12** below, with the same pinned source and publication time. The official `qwen-max` retirement advisory ([#978](https://github.com/yuanbw2025/storyforge/pull/978)) and build-dependency fix ([#982](https://github.com/yuanbw2025/storyforge/pull/982)) landed later in mainline and are outside that fixed release.

The current source route uses **Node.js 24.15.0 or a later 24.x patch**. Check `node --version` and run `npm ci` when updating dependencies. Installers and portable packages do not require a separate Node installation. The build fix is limited to node-gyp and two packaging tools’ tar dependencies, without changing work data, signing identity, database v16 or full-backup v20. The model advisory preserves connections and task presets; authors verify and select their own replacements. Follow [source installation](/en/getting-started/install) and [model settings](/en/getting-started/model-config#qwen-retirement-plan).

## 2026-12-05 · Mainline after v4.0.12

The latest stable package remains **v4.0.12** below. Complete text requests (#934/#936), local Codex global-instruction compatibility (#937), shared local login/recovery (#939/#940/#956/#967), all-written-chapter planning (#945) and companion whole-book drafting (#963/#965) landed afterward in mainline. Follow their guides after updating source; no new package date is announced here.

The million-character draft target is configurable. Engineering scale evidence used a simulated service to generate and adopt over one million prose characters. Real-model checks reached book settings/volume plans, first-volume chapter plans and two chapters totaling 7,237 counted characters, with explicit continuation after HTTP 503. Simulated scale success does not establish real-model whole-book literary quality, cost or long-term reliability.

This round adds no work-table migration; the current database is v16 and full backup v20. Whole-book draft backups support reading/export but do not transfer original-machine generation/adoption authorization. Shared identity does not move work databases between origins. Retain old backups and follow [backup instructions](/en/guides/backup-restore) when moving works.

## 2026-12-02 · Stable v4.0.12

The latest stable release [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) was published at **2026-12-02 10:38:38 Beijing time**, pinned to source `b1fec6612a89024f98e651168248e5e108d8607d`. The [formal release acceptance](https://github.com/yuanbw2025/storyforge/actions/runs/46782756066) passed. Downloads include Windows x64, macOS Apple Silicon / Intel, Android and Arch x86_64 installers, plus four portable ZIPs and checksums.

This release adds email-code sign-in, prompt-panel loading fixes, readable history and recovery guidance for old candidates, integrity checks for current candidates, a separate green-landscape theme copy and migration from the retired brush theme, Sonnet 4.5 retirement guidance, and security dependency fixes. Verifying a new email creates an account. Signed-in users can write offline; existing local works can be reopened from the sign-in page. Signing out does not delete works.

Database v16 and complete-backup v20 remain unchanged. Overwrite upgrades and backup restoration from stable v4.0.11 were verified. Save edits and export a full backup first, retain the existing user directory, and do not uninstall or clear data. Android retains the permanent signing identity. macOS uses ad-hoc signing without Apple notarization. Automated acceptance does not replace manual testing on every device.

## December 1: Formal v4.0.11 and v4.0.10

Latest stable [v4.0.11](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.11) was published **November 30, 2026 at 19:48:48 UTC** (December 1 at 03:48 Beijing). Its tag fixes source `d9bc8d7c280f39a8d5b87170d8b5087afdac3909`; the independent [formal release run](https://github.com/yuanbw2025/storyforge/actions/runs/46477105082) succeeded. Database v16/full-backup v20 remain.

[v4.0.10](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.10) was published November 30 at 07:57:19 UTC, fixed at `f645f138ad1e01f0a2344693b27826dc3030345c`. v4.0.11 adds scene/font themes, opacity defaults/image preservation, long-text Markdown, paste and diagnostic-write fixes. Cancelled/older failed release runs are not passing evidence.

This review reaches mainline `b074eb64`; #910 official legacy-Sonnet notices postdate the fixed release, so version 4.0.11 alone does not establish inclusion. Choose Windows, either Mac architecture, Android, Arch or portable packages from the formal release and verify checksums. Save edits/export a full backup before replacing the application while retaining user directories; do not uninstall/clear data. Existing Mac ad-hoc signing/no notarization, permanent Android identity and legacy online-mirror boundaries remain documented below.


## November 29: Mainline follow-up and formal 4.0.9

This review covers `22764e67` through `2d342326`. The actual formal v4.0.9 release, fixed `717e6a0b`, signing and upgrade facts retain the verified records below; database v16/backup v20 remain. #860 retired-category cleanup, #865–#871 independent World history and #882 Kimi protocol/default updates postdate the fixed release. Use their guides without inventing a new version date.

#879 already synchronized installation/feedback instructions with successful website deployment; this update preserves that content and the legacy online-mirror/unconfirmed-crash boundaries.


## 2026-11-29 · Released v4.0.9

The current stable release is [v4.0.9](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.9), published at **2026-11-28T22:42:55Z**, fixed at source `717e6a0be2fb6759cb1a504486c192d4c23f3748`, **database v16 / complete backup v20**. The release includes the feedback inbox and progress notices across source, portable, and installed clients. Windows, both Macs, Android, Arch x86_64, four portable ZIPs and checksum/update metadata are on the release page.

Before replacing v4.0.8 (database v14 / backup v18), save edits and export a complete backup from the original app. Keep its user directory; do not uninstall or clear storage. Old-format backups pass through the registered import converter; keep the original backup. An older program must not directly open the upgraded database. Arch v4.0.8 → v4.0.9 was tested with the actual public old package and the exact current release package, preserving synthetic production exports, OPFS and restored work across restarts. This is not acceptance of every device, GPU or author manuscript.

For feedback follow-up, opt in separately when submitting and open [My feedback](/en/feedback/bug). Existing reports without follow-up consent are not automatically claimed; unknown local builds do not imply that a fix is present. Unresolved crash/interruption causes remain separate open investigations.

**Online mirror, checked November 28:** `yuanbw.vercel.app/storyforge/` still serves `v3.9.1+87d3807` from the separate host repository. It does not track this fixed release automatically. Its `storyforge` database and the current `storyforge-core` database have no verified transfer path yet; keep the old data and backups. Follow [#829](https://github.com/yuanbw2025/storyforge/issues/829) before replacing that old online app. Source, portable and installed delivery above remains separate.

**Package signing:** the Mac packages use the existing ad-hoc signature and are not notarized by Apple. Android uses the existing permanent certificate.

**Original import files:** the import report provides Download original file. Closing a completed report or restarting releases decoded working text while retaining the local original-file copy. Project JSON backups exclude that original copy, so keep the disk source separately. Explicit cleanup, workspace deletion or clearing client storage remain separate lifecycle actions.

**Included import/history improvements:** append original text to the current work (PR848), refine only selected historical-keyword fields (PR853), retain/download import originals (PR854), readable bounded reference uploads after reload (PR857), and the confirmed builtin 3D bridge-boundary walking stall (#864). The 256 MiB system-Chrome check is synthetic engineering evidence, not acceptance of every device or model.

**Later main:** retired-history data cleanup (PR860 / #859) and the World-only history catalog, drafts and AI editing extensions (PR865/866/869/870/871) remain outside this fixed release. These features will be verified and released separately.

**The dated entries below are historical snapshots, not the current release status.**

## November 27, 2026 follow-up · cover and capacity closeout merged

This review reaches mainline `27d3dffc`: #681 capacity closeout, #685 full cover generation/recovery and #688/#693/#694 reading/persistence, #695 output/review closeout and #696 candidate persistence are merged. Database v16 and full-backup v20 remain, without another migration. Historical tasks read their frozen contracts; cover recovery retains Work identity, images and provenance.

The latest public formal release remains [v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8), published November 19, 2026 at 16:02 UTC, fixed at `41a6e865`, database v14/backup v18. v4.0.9 remains an unpublished draft without a formal date. Keep the original backup before upgrading; old programs must not open the newer database directly. See the guides for operations and [development records](/en/updates/development-status) for remaining acceptance/local work.


## November 27, 2026 · Mainline template configuration and prose fixes

The latest public formal release remains [v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) (`41a6e865`, November 19 at 16:02 UTC; database v14/backup v18). v4.0.9 remains an unpublished draft. Reviewed mainline `9ec67ee7` retains database v16/backup v20; inspiration configuration reuses existing tables/lifecycles without a migration.

Historical tasks read frozen requests; fixed template content is verified. Keep original backups before upgrading; older programs must not directly open newer databases. See [development](/en/updates/development-status) for unmerged capacity closeout and remaining acceptance.

## November 25, 2026 · Mainline editing and capacity fixes

The latest public formal release remains [v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) (`41a6e865`, November 19 at 16:02 UTC, database v14/backup v18). v4.0.9 is still an unpublished draft without a formal date. Reviewed mainline `a6362b7e` uses database v16/backup v20; aligning matrices/fixtures is not another format upgrade.

Use editing modes, import hints, exact comparison and capacity fixes through each guide's actual entries; historical tasks restore under frozen identities. Keep original backups before upgrading; older programs must not directly open newer databases. See [development](/en/updates/development-status) for remaining037 editor/032 import and real-device/provider long-task acceptance.

## November 23, 2026 · Mainline complete-content fixes

The latest formal release remains v4.0.8 (`41a6e865`, database v14/backup v18); v4.0.9 is still an unpublished draft. Mainline `e91a0955` uses database v16/backup v20. This round's JSON/candidate/compilation-envelope fixes do not add schema or backup-format versions.

Setting V2/extraction, shared complete-content handling and shortform layout are bounded by their actual merged scope. This is not removal of every product, sharing-package, prose/post-chapter or model-service limit. Historical finite budgets and explicit caller resume limits remain. Keep original backups; older programs must not directly open newer databases. See individual guides and [development](/en/updates/development-status) for unmerged follow-ups.

## November 21, 2026 · Released v4.0.8 and later mainline

[v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) was published at **16:02 UTC on November 19, 2026 (00:02 Beijing time on November 20)**, tagged at `41a6e8652499e0805f44798fbd54ca39d3c51234`, using **database v14 / complete backup v18**. Twelve assets include the new Arch x86_64 desktop package, Windows, both Macs, Android, four portable ZIPs and checksum/update metadata. v4.0.9 remains an unpublished draft with no formal publication date.

Mainline review reaches `b4f8bff0`; cover foundations now use **database v16 / backup v20**, not the fixed package formats above. Five-field saving/safe Markdown, preparation/story-core methods, reference capacity, feedback follow-up and pure history/workspace contracts are bounded by their actual merged scopes. Complete cover runner/UI, chapter-wide Markdown and exact candidate comparison remain unfinished.

Keep original complete backups before upgrading. Older programs must not directly open upgraded databases. Reverting newer mainline requires isolated copies/compatible backups; map enhancement images need separate base-map packages. Older dated sections retain their historical facts.

## November 19, 2026 · Mainline v15/v19 and the v4.0.8 draft

The latest formal public release remains v4.0.7 (fixed `869a9ba7`, database v14, backup v18). v4.0.8 and v4.0.6 are unpublished drafts with no formal publication dates. Mainline `a06d83ba` adds cover-storage foundations at database v15/backup v19, validating v14–v19 imports. Keep original-environment backups; older programs must not directly open upgraded databases.

This round's capacity/retrieval, maps, editor layouts, screenshot feedback and agreement changes are later than v4.0.7. Arch x86_64 desktop packaging is still release preparation. Complete AI covers, Markdown editing and new power-system interactions have only partial foundations/local prototypes, not released functionality. See [development](/en/updates/development-status).

## November 17, 2026 · Fixes after v4.0.7

The latest formal stable release remains v4.0.7; its fixed source and data formats are listed below. Mainline `35c38eab` includes desktop folder permissions in [#462](https://github.com/yuanbw2025/storyforge/pull/462) and historical deletion-failure feedback in [#463](https://github.com/yuanbw2025/storyforge/pull/463), both after that release tag. Public feedback follow-ups in [#460](https://github.com/yuanbw2025/storyforge/pull/460) are delivered on the website.

Local v4.0.8 preparation currently has observed uncommitted files, with no verified formal release. Do not assign a publication date or assume the desktop fix is already in an installer. See [development status](/en/updates/development-status).

## November 15, 2026 · Released v4.0.7

[**v4.0.7**](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.7) was published on **November 13, 2026 at 13:49 UTC (21:49 Beijing time)**, with tagged source `869a9ba79457da10d787c78165173b95e71d2825`. It uses **database v14** and **complete backup v18**. The 11 release assets include the Windows installer, Apple Silicon and Intel Mac DMGs, Android APK, four portable ZIPs, update metadata, blockmap and `SHA256SUMS.txt`. v4.0.6 remains an unpublished draft.

This release includes merged improvements to longform saving and reference reading, chapter references in novel-derived worlds, Fountain dialogue exports, restored folder positions, community submission previews and optional fault diagnostics. The [independent release run](https://github.com/yuanbw2025/storyforge/actions/runs/43395169912) succeeded for CLI, browser, clients, signed APK upgrades, four portable targets and publication. This maintenance read those records without rerunning product acceptance.

Before upgrading from v4.0.5, save edits and export a complete JSON backup. Install over the existing Windows or Android app; on Mac, choose the DMG for your chip and replace the app while retaining its user directory. Do not uninstall or clear data. Older programs must not directly open the upgraded v14 database; verify compatible backups in an isolated copy before reverting. See [installation](/en/getting-started/install) and [backup and restore](/en/guides/backup-restore).

This review covers source through `7ccc1d10`. Incomplete-checkout startup protection in [#448](https://github.com/yuanbw2025/storyforge/pull/448) is merged and included in this tagged source; it does not establish that all Windows long-path issues are solved. Older dated sections below retain their historical version snapshots.

## November 13: released versions and current data formats

Reviewed source is `c101170c`, package metadata 4.0.7, database v14 and complete backup v18. The latest public stable release remains **v4.0.5 (October 30, 2026, 13:15 UTC)** with tag `4dd8a4a1`. Both v4.0.6 and v4.0.7 were unpublished drafts at this review, with no formal publication date. Release preparation/validation [#427](https://github.com/yuanbw2025/storyforge/pull/427), [#441](https://github.com/yuanbw2025/storyforge/pull/441), [#443](https://github.com/yuanbw2025/storyforge/pull/443) has merged; public assets follow the actual release page. Old #268 is closed, not a pending release branch.

Mainline backup import validates v14–v18 and exports v18. Database upgrades and backup import are separate checks. Export and retain an original complete backup before updating. Do not open an upgraded v14 database directly with older software; verify rollback with a compatible backup in an isolated copy.





## Mainline repairs reviewed November 11

Reviewed from successful maintenance baseline `834718d1` to `5420f854`. Desktop connections, enhanced diagnostics and related fixes in #301, plus outline review in #303, are merged into main. The formal release remains the fixed v4.0.5 listed below. Deployment of the enhanced-diagnostic backend protocol requires its own live-service verification.

## Historical snapshot: main after v4.0.5 on November 10

The formal stable release remains v4.0.5. Quality repairs #255/#256 and community sharing #234 are merged into main after the v4.0.5 tag `4dd8a4a1`. Database v13 and complete backup v17 still apply. The v4.0.6 release candidate [#268](https://github.com/yuanbw2025/storyforge/pull/268) remains pending merge. Publication dates follow actual formal releases.

## Formal v4.0.5

[**v4.0.5**](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.5) was formally published on **October 30, 2026 at 13:15 UTC**, at tagged source `4dd8a4a1c9b6ef49924520c65cff5fb652f123c5` (the Release target field is `ae765da8`; both have the same code tree). It includes longform saving/load recovery #215, chapter encyclopedia-reference protection #231 and merged model-configuration, chapter-instruction and interactive-product changes. Product preview labels remain. Database v13 and complete backup v17 apply. Export complete JSON from the original environment before upgrading; do not uninstall or clear data. Choose Windows EXE, Mac ARM/Intel DMG, the formal Android APK or one of four portable ZIP targets. The release has 11 assets including update metadata, a blockmap and SHA256SUMS.txt.

Source-capability binding, repeated-quote detection and checker repairs in [#246](https://github.com/yuanbw2025/storyforge/pull/246), merged November 2 as `501e8548`, are later than this fixed source. Other quality work remains individually tracked in [development status](/en/updates/development-status); branch checks do not establish a formal release.

## Which version these docs describe

This incremental review covers **November 10, 2026, main baseline 1304d29a**, checking user-visible changes since successful maintenance baseline `79c022c5`. Product status follows each product guide.

The historical formal release [**v4.0.4**](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.4), published on **October 23, 2026 at 03:17 UTC**, at fixed source `d90961a2`. It delivers the large run-contract save and recovery repair in [PR #185](https://github.com/yuanbw2025/storyforge/pull/185), with [release preparation PR #190](https://github.com/yuanbw2025/storyforge/pull/190) merged. Contracts and event snapshots share a finite 32 MiB UTF-8 record budget and retain full snapshots. Oversized records are still explicitly rejected; model budgets, candidate adoption, permissions and stale checks remain, with no database migration. The independent release passed full production/browser checks, all clients and four portable startup targets, plus upgrades from formal v4.0.3. Android retains four-stage verification including the old-package restart baseline, new-package restore and final restart. Export a complete backup before upgrading, as described below.

An earlier formal release, [**v4.0.3**](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.3), published on **October 22, 2026 at 14:16 UTC**, at fixed source `eb1fb49d`. [PR #184](https://github.com/yuanbw2025/storyforge/pull/184) is merged. The release includes fixes for detailed-outline source snapshots, missing style statistics, scene-outline input, and error recovery, with client startup, upgrade and full browser checks passed. The [latest release page](https://github.com/yuanbw2025/storyforge/releases/latest) provides a Windows EXE, two Mac DMGs, an Android APK, four portable ZIP targets, update metadata and `SHA256SUMS.txt`. Version 4.0.2 adds Windows, Mac and Android installers, in-app updates and the unified User Agreement; see [installation](/en/getting-started/install). Builds of v4.0.1 include explicit failure feedback and the text-adventure recovery, image-preserving revisions, and standalone web export from [PR #119](https://github.com/yuanbw2025/storyforge/pull/119). See [troubleshooting and capture limits](/en/guides/troubleshooting#problems-and-failure-reports-in-downloaded-builds).

v4.0.2 was formally published on October 16, 2026 at fixed source `04de86d7`. Its release page provides a Windows EXE, Apple Silicon/Intel Mac DMGs, an Android APK, four Windows/Mac/Linux portable ZIP targets, and `SHA256SUMS.txt`. In-app problems and suggestions go to a private maintainer inbox; the fallback web form creates a public Issue. See [troubleshooting](/en/guides/troubleshooting#problems-and-failure-reports-in-downloaded-builds).

The historical [formal v4.0.0 release](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.0) was published on October 13, 2026 at fixed commit `78416965`; it does not include those later changes. Include the version, build commit, address, and date when reporting issues.

Live sites may lag deployment. [Tagged releases](https://github.com/yuanbw2025/storyforge/releases) do not automatically gain later main-branch features.

The outline candidate adoption fix in [PR #158](https://github.com/yuanbw2025/storyforge/pull/158) came after fixed v4.0.1 source `e8ce0a0d` and is included in the 4.0.2 client source. Use the release page to confirm published downloads; see [development status](/en/updates/development-status) for other pending work.

Current main includes longform entry consolidation in [PR #165](https://github.com/yuanbw2025/storyforge/pull/165), continuation/outline error handling in [PR #166](https://github.com/yuanbw2025/storyforge/pull/166), and system-fiction planning/whole-chapter review in [PR #141](https://github.com/yuanbw2025/storyforge/pull/141). These increments merged as `a45cb1db`, `b344cc0b`, and `1b96e80a`, respectively. See the [longform guide](/en/features/longform/). Fixed v4.0.2 source remains `04de86d7`, listed above.

## Main-branch changes after v4.0.4

Module-load recovery in [PR #195](https://github.com/yuanbw2025/storyforge/pull/195), narrative-world engineering work in [PR #197](https://github.com/yuanbw2025/storyforge/pull/197), open-world production and repair in [PR #134](https://github.com/yuanbw2025/storyforge/pull/134), and character-candidate editing protection and native-failure deduplication in [PR #201](https://github.com/yuanbw2025/storyforge/pull/201) are included in the fixed v4.0.5 source.

After narrative-index v12, [PR #196](https://github.com/yuanbw2025/storyforge/pull/196) advances main to database **v13 and complete backup format v17**, retaining a union bridge for both historical v12 databases and strict compatibility for v14/v15/v16 backups. Original world/work records remain the content source; rebuildable caches stay outside complete backups. Do not hand upgraded databases to software supporting only older schemas. Retain a v13-compatible environment and check pre-upgrade backups in an isolated copy before rollback. See [backup and recovery](/en/guides/backup-restore).

Newly reviewed text-adventure navigation [#208](https://github.com/yuanbw2025/storyforge/pull/208), chapter instructions/themes [#209](https://github.com/yuanbw2025/storyforge/pull/209), model configuration [#217](https://github.com/yuanbw2025/storyforge/pull/217), TTRPG [#196](https://github.com/yuanbw2025/storyforge/pull/196), character chat [#172](https://github.com/yuanbw2025/storyforge/pull/172), story-stage recovery [#226](https://github.com/yuanbw2025/storyforge/pull/226), and AVG [#219](https://github.com/yuanbw2025/storyforge/pull/219) are merged into main. Formal downloads are now v4.0.5. Its [preparation PR #228](https://github.com/yuanbw2025/storyforge/pull/228) merged as `ae765da8` on October 29, 2026; publication time and assets are listed at the start of this page. Longform saving/adoption and load recovery #215, plus chapter encyclopedia-reference protection #231, are also merged into main; see their guides.

## Before upgrading

1. Export complete JSON in the original environment, and save important prose separately.
2. Preserve original files. If using a disk workspace, explicitly check differences and synchronize.
3. Read data-compatibility notes in the changelog.
4. After updating, check works, chapters, assets, and saving.

With no personal source changes, update following Git's guidance, then run `npm ci` and `npm run dev`. Preserve local changes and resolve conflicts first if present; do not upgrade using forced-overwrite commands.

## Not every old backup can be imported

Current backup validation accepts only the supported current format. Database migration and external-backup import are separate paths. Support for some database migrations does not imply arbitrary old JSON can be imported.

If an old file is rejected:

- Preserve the original backup and the environment that can still open it.
- Record the version and error text.
- If the original environment can read it, export prose separately so you are not left with only one format.
- Submit [feedback](/en/feedback/bug) and wait for an evidence-based compatibility solution.

Do not alter backup version numbers, delete validation fields, or clear the original browser database to bypass an error.

## Rolling back

Reverting source or opening an old release does not guarantee the old program can read newer data. Original pre-upgrade backups and a separate environment provide the recovery basis.

Continue: [Backup and recovery](/en/guides/backup-restore) · [Changelog](/en/updates/changelog).

Implemented on a branch, merged into remote main, and successfully deployed are three separate states. [Pending development](/en/updates/development-status) records work not yet delivered. A documentation review date is not a product release date.

[PR #171](https://github.com/yuanbw2025/storyforge/pull/171), merged on October 21, fixes missing detailed-outline snapshots and profile reading when style counts are absent. See [prose and chapter plans](/en/features/longform/writing) and [style learning](/en/features/longform/style-learning). The contract-snapshot budget repair in [PR #185](https://github.com/yuanbw2025/storyforge/pull/185) merged into main on October 22, 2026. It is now included in formal **v4.0.4**; this repair is not in v4.0.3.
