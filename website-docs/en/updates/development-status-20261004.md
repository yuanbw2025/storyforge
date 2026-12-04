---
search: false
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

> Historical snapshot: The original text from 2026-10-04 is preserved here. For the current status, see the [latest status check](/en/updates/development-status).

# <span id="pending-development-and-branch-review" class="project-doc-anchor" aria-hidden="true"></span><span id="development-log-pending-merge-and-branch-verification" class="project-doc-anchor" aria-hidden="true"></span>Development log pending merge and branch verification {#待合并开发记录与分支核对}

> Verification snapshot: 2026-10-04 · remote main `dd253f85`. This page records development evidence. It is not a list of released features and does not commit to merging every historical alternative.

After PR #100 was merged, all 86 local branches were checked again. Excluding the branch used for this knowledge base maintenance task, 67 branch heads are already ancestors of the main branch, while 18 branches still have commits outside it. In the table below, “local-only commits” means commits not contained in any fetched origin branch. Rebase, cherry-pick, and merge operations can all produce records with overlapping content but different SHAs. The numbers do not indicate how many features are missing. No other development branches were pushed or merged as part of this task.

[PR #100](https://github.com/yuanbw2025/storyforge/pull/100) was merged into the main branch on October 4. The tip commits of the flagship and render-cost branches are now in the main branch, and equivalent patches from several older revision branches have also been delivered. The corresponding features are now covered in the [Text Adventure Guide](/en/features/interactive/text-adventure) and the [Changelog](/en/updates/changelog). The Tidebell Archipelago itself remains an unpublished local demo, not an officially released work distributed with the application.

| Local branch | Commits not on main | Local-only commits | Contents and disposition |
| --- | ---: | ---: | --- |
| `codex/backup-text-open-world-before-main-sync-20260906-3f38495f` | 45 | 45 | Backup of the old open world; 43 patches have equivalents on main. Check the remaining patches individually and avoid merging the same changes twice. |
| `codex/backup-text-open-world-pre-main-rebase-20260906` | 38 | 38 | Backup of the old open world from before the rebase; it has the same head as the corresponding product architecture branch. Old SHAs alone are not evidence of missing features. |
| `feat/application-dossier` | 1 | 1 | Reuses frozen world media assets in the adventure game (AVG); the commit is identical to the one on fix/avg-production-world-media-reuse. Check whether later implementations already cover it. |
| `feat/builtin-3d-adventure` | 9 | 9 | Built-in titles Tide Marks: The Last Light and Aphelion: Pier Seven, and a short built-in rescue story, along with separate save files and display controls. The local commits have not been pushed. |
| `feat/game-product-production-lanes` | 4 | 4 | Rules for the game product lifecycle, division of production responsibilities, and routing within the master outline knowledge base; 4 documentation commits have not been pushed. |
| `feat/independent-creation-integration` | 2 | 2 | Only merge commits are unique to this branch. There are no file differences from the merge baseline, so do not count them as new features. |
| `feat/mist-harbor-builtin` | 1 | 1 | Sound effects, music, and recording scripts for the Mist Harbor AVG; the local branch is 1 commit ahead of the remote branch. |
| `feat/public-product-presentation` | 53 | 53 | Old open-world production branch; 45 patches have equivalents on main. The rest concern sources, rules, the protagonist, and story architecture; check them against later implementations. |
| `feat/text-adventure-content-revision` | 1 | 1 | The branch-specific patch for story and character revisions has an equivalent on main. Keep the old branch commit's identity, but do not list its changes again as undelivered features. |
| `feat/text-adventure-scene-plan-revision` | 12 | 12 | All 12 local-only patches have equivalents on main. Revisions to scenes, routes, and visuals were delivered with PR #100; the old commits have not yet been cleaned up. |
| `feat/text-open-world-product-architecture` | 38 | 38 | Old open-world architecture and gameplay implementation, with the same head as the pre-rebase backup. Some changes have equivalents on main; others need manual review. |
| `fix/avg-production-world-media-reuse` | 1 | 1 | Same commit as on feat/application-dossier. Keep the reuse of frozen media assets on the list of items to verify. |
| `fix/home-layout-font-preview` | 3 | 3 | Home page layout and sidebar text, plus consolidation of the power system under World Origin. The local commits have not been pushed; do not update the current guide on main to point to the new entry point ahead of time. |
| `fix/readme-community-links` | 1 | 1 | A merge commit unique to the branch. Do not cite it as evidence of new community features; a maintainer still needs to confirm the differences from the historical merge. |
| `fix/text-adventure-repair-baseline` | 1 | 1 | The branch-specific fix patch has an equivalent on main. Handling of the repair baseline after the upstream changes has already been delivered and is no longer considered a missing feature. |
| `fix/text-adventure-source-depth` | 1 | 1 | Main already has a later implementation for reading sources for dedicated tasks, but the old patch has no equivalent patch-id. Keep this only as a difference to check; do not claim on that basis that main lacks the capability. |
| `refactor/storyforge-bronze-ui` | 3 | 0 | The Bronze UI branch has been pushed but not merged. It is a historical alternative and does not replace the current instructions on the official website. |
| `refactor/storyforge-ui-rebuild` | 5 | 5 | Early UI rebuild and handoff, not pushed from the local branch. It overlaps with the later UI on main; check which changes are unique to the branch. |

## <span id="uncommitted-worktrees" class="project-doc-anchor" aria-hidden="true"></span><span id="workspace-with-uncommitted-changes" class="project-doc-anchor" aria-hidden="true"></span>Workspace with uncommitted changes {#尚未提交的工作区}

- `feat/builtin-games-release`: There are staged and unstaged changes to built-in games, entry points, assets, dependencies, and documentation, with some overlap with `feat/builtin-3d-adventure`. Uncommitted files still need to be checked separately and cannot be treated as a release-ready snapshot.
- `codex/wechat-articles-screenshots-20260922`: The CSS for the home page and workspace layout has not been committed. The author needs to determine whether these adjustments are specific to screenshots or are intended as product changes.
- `feat/character-chat-recording`: Only the untracked `.vite-e2e-cache/` was found. It is classified as a test cache, not as a missing feature.

This round did not modify the author’s original workspace, browser data, or media assets. Only local files and a branch exist; that does not prove that development is complete or has been accepted.

## <span id="next-reconciliation" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-check-next-time" class="project-doc-anchor" aria-hidden="true"></span>How to check next time {#下次如何核对}

List each local branch and its associated workspace again, refresh the remote references, and review branch ancestry, patch equivalence, the actual implementation, and PR status together. Then cross-check the affected guides and changelog. Keep confirmed but unmerged work listed on this page; do not add it to the description of delivered features ahead of time. Keep the Chinese and English versions in sync, record the last successfully processed mainline commit in the documentation maintenance log, and verify separately that the official website deployment succeeded.

Further reading: [Changelog](/en/updates/changelog) · [Versions and compatibility](/en/updates/compatibility).
