---
productId: upper.text-adventure
status: preview
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="text-adventure" class="project-doc-anchor" aria-hidden="true"></span>Text adventure {#文字冒险}

For your first game, start with the [complete hands-on text adventure tutorial](/en/guides/text-adventure-first-game) and work through the sources, brief, production, image review, playtesting, publishing, and both types of game export step by step.

## <span id="distinguish-four-objects-before-starting" class="project-doc-anchor" aria-hidden="true"></span><span id="new-to-this-check-these-four-objects-first" class="project-doc-anchor" aria-hidden="true"></span>New to this? Check these four objects first {#新手先核对这四个对象}

| Object | How to use it |
| --- | --- |
| Production draft | Save the world source, direction, rules, and content not yet delivered |
| Production candidate | Review the text, rules, and illustrations; they enter the corresponding production output only after confirmation |
| Product version | Freeze the version after it passes the checks; verify playtests and exports against it |
| Player save | Record choices, state, and progress under that version and resume from the original save |

Start by creating a short objective, such as “Find the lighthouse key before the tide comes in”. Plan the reachable locations, key characters, actions and ending conditions. Playtest one route from the opening to the end, checking that disallowed actions are actually rejected and that valid actions change the state as expected. Save partway through, exit and resume from the same save. Check the inventory and known clues.

To revise published content, select the correct version from the work library, open the targeted revision view, and check the affected content. Don’t regenerate previously accepted illustrations without a reason. To export a standalone web page, use the entry point described later on this page. After exporting, verify the opening and check that saving and loading work in a fresh environment. A backup bundle is not a standalone web game.


## <span id="choose-play-or-production" class="project-doc-anchor" aria-hidden="true"></span><span id="choose-whether-to-play-or-create" class="project-doc-anchor" aria-hidden="true"></span>Choose whether to play or create {#选择体验或制作}

To try a built-in work first, open the [example catalog](/en/guides/examples) from “Home → Example works”. It includes *Fog Harbor: Bells of the Lost Tide*, an adventure game that requires no model API. Text adventures use their published game packages and a dedicated player.

Open “Text Adventure” to access production. It includes “Works and Playtesting,” “Product Direction,” “Automated Production,” “Quality and Assets,” “Publishing and Export,” and “Start Adventure.” Select the correct workspace and work first. Formal production requires explicit authorization and a valid world source. If an older release only offers a development preview, check the [version](/en/updates/compatibility) first.

## <span id="from-sources-to-a-playable-version" class="project-doc-anchor" aria-hidden="true"></span><span id="from-source-to-playable-version" class="project-doc-anchor" aria-hidden="true"></span>From source to playable version {#从来源到可玩版本}

1. In Product Direction, select a world version and describe the intended experience, story scope, scale, and budget.
2. Check whether the sources are sufficient. If there are gaps, add material or make explicit decisions in the permitted way before starting production.
3. In Automated Production, review outputs such as story and character plans, quests, scenes, and dialogue, and address anything awaiting confirmation.
4. In Quality and Assets, review the visual direction and the character and scene images. The author confirms the visual requirements and images, and the images can be included in the deliverable only after they pass an independent review.
5. Check the quest routes, decision consequences, and endings, and complete both automated playthroughs and hands-on playtesting. When making fixes, prioritize failed items and affected dependencies. If the budget runs out, follow the prompts to grant additional authorization.
6. In Release and Export, check the frozen version and the product package, then start the adventure from the corresponding version. After importing the product package, check the sources, assets, and new save. The package serves a different purpose from the JSON backup of the entire project.

## <span id="workspace-library-and-save-navigation" class="project-doc-anchor" aria-hidden="true"></span><span id="navigating-the-workspace-work-library-and-archives" class="project-doc-anchor" aria-hidden="true"></span>Navigating the workspace, work library and archives {#工作区、作品库与存档导航}

When you use the “Text Adventure” tab at the top to move between the work library, the workbench, and play mode, the current workspace is retained and revalidated. An invalid Work or one that does not belong to the current work will not load the player. If the target does not exist, go back to the work library and select again. You do not need to clear your browser data.

When you switch saves or create a branch within the same work, the route follows the save you actually selected, and the player panel stays in place. After a quick switch or after you leave the page, earlier asynchronous reads no longer overwrite the new list. If part of the data fails to load, use the recovery option in the error area and check the work and save names before continuing. This fix does not confirm the root cause of the occasional closure of the entire window. Reference: [PR #208](https://github.com/yuanbw2025/storyforge/pull/208).

## <span id="play-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="playing-and-resuming" class="project-doc-anchor" aria-hidden="true"></span>Playing and resuming {#游玩与恢复}

Quest completion and rewards are resolved explicitly under the frozen rules. Each branch continues only from its own committed actions and narrative text, and action prompts must not present an unfinished ending as complete. The save panel shows the verified version of the work and does not silently switch versions when you refresh or resume play.

The quest log shows objectives by category. Your inventory, equipment, skill points, and action hints help you decide what to do next. Choices depend on prerequisites and available resources. The ending is determined by what actually happens in play; generated text alone cannot establish that an objective has been completed.

Play progress is tied to the frozen version. When refreshing or restoring, check the current version and the saved game. If you see a corruption warning, use a supported recovery path rather than editing the frozen data by hand. If production fails or pauses, also check the current run and its retained outputs before attempting to redo the entire work.

Task revision input is now protected during the initial progress load, so the first background load won’t clear a revision the author is still typing. Switching production tasks or a change in the run control version will still reset the related input. Unsubmitted drafts are not guaranteed to survive a refresh. See [Candidates and recovery input](/en/guides/ai-workflow) for details.

## <span id="library-playtests-and-local-revisions" class="project-doc-anchor" aria-hidden="true"></span><span id="works-library-playtesting-and-targeted-revisions" class="project-doc-anchor" aria-hidden="true"></span>Works library, playtesting, and targeted revisions {#作品库、试玩与局部修订}

“Works and Playtests” now shows a cover for each work. Open its details to start, continue, or select a saved game. Earlier versions with the same name are grouped there. A build with a valid source that has not been officially released is clearly marked “Unreleased Playtest” and must not be treated as an authorized product release. If the selected build changes before you start, refresh the library and confirm your selection again.

While reading, you can use immersive mode and adjust font, contrast, and reduced motion settings. Starting, continuing, branching, and restoring after a refresh each use their own corresponding save. Characters appear in scenes according to the frozen appearance list. Restricted choices tell you which objectives, items, or resources are missing, and completed actions give clear feedback.

During production, you can make targeted, version-constrained revisions to the confirmed story, characters, scene plans, main text, dialogue, and routes. After checking the impact, rerun only the dependencies that need updating. Pausing and resuming, uploading replacement images, and visual review still follow the existing production workflow, which retains previous builds and saves. When changing the time allowance, you can only raise the cap; you cannot reduce the time available in previous versions.

The features above were merged into the main branch with [PR #100](https://github.com/yuanbw2025/storyforge/pull/100) on October 4, 2026. *The Tidebell Archipelago: The Last Light* is still an unpublished local demo. Merging the project code does not mean the work has been approved for official release or is directly available in a fresh installation. The author’s local images and browser saves are not synced through Git either. For other pending branches, see the [development log for pending merges](/en/updates/development-status).

## <span id="revise-final-text-while-retaining-illustrations" class="project-doc-anchor" aria-hidden="true"></span><span id="revising-the-final-draft-while-retaining-illustrations" class="project-doc-anchor" aria-hidden="true"></span>Revising the final draft while retaining illustrations {#保留插图的定稿修订}

The operations below were merged into main with [PR #119](https://github.com/yuanbw2025/storyforge/pull/119), after the v4.0.0 release package. First, check the build you’re using against the [compatibility notes](/en/updates/compatibility).

1. In the current text adventure production, expand “Revise the final draft and keep the illustrations (advanced)” and click “Download the current final draft for editing”.
2. Keep the version and original draft identifiers in the JSON unchanged. Edit only the permitted text, tasks, or choices. This is not a backup of the entire project or a way to change characters, locations, or art direction.
3. Import the revision file, check what changed and how many images will be retained, then tick the boxes confirming that the original images will be kept and that they still require independent review and human acceptance.
4. Click “Create revised version and review again”. The system generates a new build and rechecks the main text, dialogue, continuity, visual references, and automated playthrough. The old version and its saved games are retained and will not be migrated to the new version automatically.

If the original draft has changed, download the current version again before editing. Do not manually change the version number to bypass validation. When retrying the review or restoring from a backup, continue checking image permissions, content, and frozen sources. Missing or invalid evidence will block progress; keeping the images does not allow publication without review. After completing the revisions, the corresponding human acceptance review is still required.

## <span id="export-a-standalone-web-game" class="project-doc-anchor" aria-hidden="true"></span>Export a standalone web game {#导出独立网页游戏}

The same main-branch update adds “Export Standalone Web Game” to the product package section of “Publish and Export.” The option appears alongside the existing full product package and requires an approved ProductRelease, valid assets, completed human acceptance testing, and community candidate eligibility. A playtest Build that has not been signed off cannot be exported directly as a release-ready web work.

1. Select a release version that has passed the eligibility review and click “Export standalone web game”.
2. Download and unzip the ZIP file. Put the entire directory on an HTTPS site that serves static files, or open it through a local HTTP server. Do not double-click `index.html` directly. You can deploy it in a site subdirectory.
3. Players can open the directory’s entry page to play the work with its frozen story and rules. They don’t need to install StoryForge, and the game does not connect to AI services. The package includes the assets and licenses needed to run the game, but not the full authoring workspace, private settings, or production history.
4. Exporting does not upload the work or make it public. Before publishing, separately verify the rights to the content and assets. If the work is to be made public, the author chooses how to host it.

Web saves remain in the current browser’s storage for the site and are kept separate by work package identity. Changing the address or browser, or re-exporting a new version, does not automatically migrate old saves. Keep the old package to continue using the previous version. If a message says the player template hasn’t been built, use the current build that includes the template rather than modifying the package to bypass the check. Technical delivery of this feature does not establish that any particular work has passed quality checks with a real model or acceptance testing with human playtesters.

Verification references: [production workflow](https://github.com/yuanbw2025/storyforge/commit/237f1912) · [product package](https://github.com/yuanbw2025/storyforge/commit/ecc178b8) · [production path on the main branch](https://github.com/yuanbw2025/storyforge/commit/fdc5b87c).

## <span id="november-25-search-layout-and-runtime-input" class="project-doc-anchor" aria-hidden="true"></span>November 25: Search, Layout, and Runtime Input {#_11月25日-搜索、布局与运行输入}

You can filter the text adventure library locally by title, see how many titles match, get a notice when there are no matches, and clear the search. The settings, toolbar, cover and detail views, and save summaries are more compact, while long titles and descriptions are kept in full. Filtering does not modify works, versions, or sessions. The existing actions for starting, viewing details, and accessing saves are unchanged. Based on #588.

Input for runtime tasks involving intent, dialogue, and related content is sized according to verified connection capacity. 16k remains the reference when capacity is unknown. Request admission, role permissions, the world’s read-only status, and recovery rules are still checked. New actions are not carried out automatically on the player’s behalf. Based on #641.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-draft-deletion-and-the-works-library" class="project-doc-anchor" aria-hidden="true"></span>November 19: Draft deletion and the works library {#_11月19日-草稿删除与作品库}

The tabletop RPG and AVG libraries now offer deletion with confirmation. For text adventures, only production drafts that have not yet been executed can be deleted. Back up first and verify the target: deletion cannot be undone once confirmed. The original world, the original novel, and other works will not be deleted. Deletion is denied if the target has already been executed, its version has changed, or it does not belong to the expected record. Refreshing does not bypass these checks. Based on #466.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

If you initiate an operation in save A and then switch to B, any late-arriving intent from A still belongs to A. The interface does not switch back, and B’s input is not cleared. Resolve main-story location conflicts using the original task and the correct scope. Check the saved characters and locations before continuing. After you stop production or switch rounds, any usage already observed still counts toward the original task. If the outcome is unknown, keep it pending confirmation and do not resend automatically. If saving preferences fails, the current selections are retained. Based on [#315](https://github.com/yuanbw2025/storyforge/pull/315), [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#362](https://github.com/yuanbw2025/storyforge/pull/362), and [#384](https://github.com/yuanbw2025/storyforge/pull/384).


> This is currently a preview. Professional production, asset review, publishing, and deterministic execution are already implemented. Content quality with real models, human playtesting, and the first finished work recommended by the community still need dedicated acceptance checks.

Text adventures revolve around action choices, inventory resources, ability states, quests, and endings. Each work references a frozen version of the world and stores its own production assets, images, releases, and play progress.
