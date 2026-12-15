---
productId: upper.text-open-world
status: preview
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="text-open-world" class="project-doc-anchor" aria-hidden="true"></span><span id="text-based-open-world" class="project-doc-anchor" aria-hidden="true"></span>Text-based open world {#文字开放世界}

For your first production, start with the [complete hands-on tutorial for a text-based open world](/en/guides/open-world-first-game). Work through the stages in order: freeze the source, prepare the brief, carry out production on three tracks, run pre-release quality checks and greybox tests, publish the release, then have people perform acceptance testing after release.

## <span id="where-to-begin-checking-your-own-work" class="project-doc-anchor" aria-hidden="true"></span><span id="where-to-start-reviewing-your-own-work" class="project-doc-anchor" aria-hidden="true"></span>Where to start reviewing your own work {#自己的作品从哪里开始核对}

Start with a limited area, a small cast, and a defined goal. An “open world” does not mean the model will automatically generate unlimited content. Prepare your inputs in this order: explicitly derive a world from the novel → have the World Engine check and seal it → set its direction in this product. Specify the scope and authorize the start in the production workspace.

After production, first review the actual areas, relationships, rules and proposed quests, then check the images and runtime requirements. When you start a playtest, select the production version you reviewed. Use actions available to the player to verify movement, interactions and state changes. If an action is forbidden or unknown, read the message carefully rather than editing the save to force a resolution.

Run at least one interruption check: keep the save, exit to the works library, then reopen the same save and verify your location, quest progress, and items. Check new production builds, targeted rework, and player saves separately. Don’t assume that generating a new build upgrades an old save. Assess what the 3D example demonstrates and what your own general production workflow can handle separately, using the respective limits below.


## <span id="starting-production-from-a-novel" class="project-doc-anchor" aria-hidden="true"></span><span id="start-production-from-a-novel" class="project-doc-anchor" aria-hidden="true"></span>Start production from a novel {#从小说开始制作}

Open a standalone work of long or short fiction first, select “Derive a world draft from the fiction first,” check the scope, and explicitly confirm it. The current derivation scope covers all confirmed semantics. Then go to the world page to review, confirm, and seal the draft. Next, select WorldRelease to finalize the product direction and explicitly start. The original fiction and the derived world are maintained separately from then on; changes are not synced automatically.

Production records for legacy novel sources, older releases, and archives retain the original evidence and read-only inspection paths. If you see a source eligibility notice, check the source and version before continuing with new production. See [PR #255](https://github.com/yuanbw2025/storyforge/pull/255) for details.

## <span id="try-salt-ridge-night-of-the-cutoff-盐脊-断流之夜" class="project-doc-anchor" aria-hidden="true"></span><span id="try-salt-ridge-the-night-the-flow-stopped-first" class="project-doc-anchor" aria-hidden="true"></span>Try Salt Ridge: The Night the Flow Stopped first {#先试玩《盐脊-断流之夜》}

Open “Text-Based Open World” and click “Try Salt Ridge: The Night the Flow Stopped.” You don’t need to select a workspace or configure a model. The first time you start, a separate release and save will be created. Explore, interact with characters, take on quests, and discover endings. When you resume the game, it loads your own progress.

This is a prepared showcase work. It does not demonstrate that any input can automatically produce a game this complete. See [Built-in works and examples](/en/guides/examples).

## <span id="three-3d-narrative-games" class="project-doc-anchor" aria-hidden="true"></span>Three 3D narrative games {#三款-3d-叙事游戏}

Find “Built-in Narrative Games” on the player page for “Text-Based Open World.” You don’t need to create a workspace, configure an API, or install an external game engine first. The three games are not shown on the home page.

- **Tidemark: Between Two Sounds**: A standalone short story that takes about 4–5 minutes. Investigate the waterline, get the tools, and open the floodgates in order to carry out two rescue routes yourself.
- **Tidemark: The Last Light**: A ten-chapter seaside fantasy with a main storyline of at least 30,000 Chinese characters, at least 500 distinct lines of dialogue, and four endings.
- **Aphelion: Dock Seven**: A ten-chapter deep-space sci-fi story with a main storyline of at least 30,000 Chinese characters and at least 500 distinct lines of dialogue. Includes equipment puzzles, side paths, and four endings.

We recommend starting with “Between Two Sounds.” On desktop, use WASD or the arrow keys, click to move, or press E to interact with something nearby. On mobile, tap the on-screen buttons. Settings offers text exploration, lightweight visuals, and reading options. Standalone game content is prepared only when you explicitly start for the first time. You can continue after refreshing, and starting another journey or branching from a checkpoint keeps the original save. Use a full project backup to transfer your progress; browser data does not sync automatically across devices.

The main storyline follows the fixed plot bundled with the repository. There is no free-form dialogue with a model or character voice acting. Long fiction offers only optional procedural ambient audio, and short fiction has no audio yet. These works do not mean that general-purpose generation of text-based open worlds is complete. Download `main` with this update included or a later release; archives of older versions will not receive the new content automatically.

## <span id="produce-your-own-work" class="project-doc-anchor" aria-hidden="true"></span><span id="create-your-own-work" class="project-doc-anchor" aria-hidden="true"></span>Create your own work {#制作自己的作品}

1. Go to “Text Open World → Production” and select a workspace and a sealed world version.
2. Review the source preview and any gaps, then continue to the consultation with the lead agent. Selecting a source does not itself start production or trigger billing.
3. Confirm the work’s goals, gameplay, scale, budget, and production brief, and resolve any issues with required inputs or model configuration.
4. Explicitly authorize production to start, then review progress and outputs awaiting confirmation. After an interruption, follow the current task’s recovery prompts to resume.
5. Review the story, protagonist, maps, quests, gameplay, and assets. If changes are needed, edit or repair the corresponding outputs, then recheck the affected parts.
6. Meet the mandatory pre-release criteria, complete independent model calibration and graybox playtesting, and issue the final quality verdict. Once confirmed, freeze the product version, then use actual sessions on that release for human acceptance testing of both endings. Production previews are separate from the official game library.

Production may call your models and image services. Budget checks, failure handling, and quality gates cannot be bypassed by editing data.

## <span id="validate-your-own-production-version" class="project-doc-anchor" aria-hidden="true"></span>Validate your own production version {#验收自己的制作版本}

First, save a [full backup](/en/guides/backup-restore) of the work you’re actually producing, and note the current production version, the published version, and the save files to retest. Play progress in a showcase work cannot replace the acceptance records for your own production version.

1. In AI Settings, select an independent preset for “Review and Validation”. The provider–model combination must differ from the production generator’s; changing only the key does not count as using an independent model. In the production workspace, go to “Independent Model and Data Calibration” and verify both identities. Explicitly accept the cost of this call, then click “Run Independent Calibration Once and Freeze Receipt”. Review the scores, degree of repetition, playtime inventory, call volume, and costs. Record the frozen cost estimate and the actual amount paid to the provider separately.
2. For the first version, complete the pre-release quality and gray-box checks, then officially release it. Once calibration passes, the author must personally complete two to six routes in that release, reaching at least two different endings and covering action, exploration, combat, growth, and recovery. Actually use free-form input at least once and get a runtime AI response. In “Full Human Playtest with Two Endings”, select the corresponding saves, enter active play time excluding idle time, scores and observations for all ten criteria, costs, and wait details. Then confirm the four human-playtest declarations and freeze the receipt. If provider costs cannot be obtained, select “Provider did not report attributable costs”.
3. Update acceptance testing starts with issues actually found in the published release: log the issues, save the full playtest receipt that documents what needs fixing, then create a successor production version from the targeted fix entry point. After retesting the affected artifacts and release conditions, explicitly publish the direct successor to that source version. Keep the original release and saves.
4. Complete the two-ending playtest again in the fixed release, retesting each original issue and low-scoring item. Open “Human Update Verification for the Fixed Release”, enter notes on the retest, and link the routes actually completed. Open an old save and verify that it still runs the old release, or, if the system determines that migration is compatible, verify the explicitly created migrated child save. Complete the four update declarations, then freeze the update receipt.

The receipt is saved in the work and retained in the full backup. Images still need to be confirmed in accordance with the current version’s per-image review requirements. If calibration has not passed, issues remain unresolved, or an actual fix and retest of the old save have yet to take place, the corresponding acceptance checks remain pending. The author evaluation and confirmation are filled in by the person who actually playtested.

## <span id="player-controls-and-saves" class="project-doc-anchor" aria-hidden="true"></span><span id="player-actions-and-game-saves" class="project-doc-anchor" aria-hidden="true"></span>Player Actions and Game Saves {#玩家操作与存档}

The “Player” interface gives you access to scenes, maps, quests, characters, inventory, combat, crafting and trading, world records, and save settings. Check the requirements, costs, and outcomes of actions first. If an action is unavailable, follow the on-screen guidance.

A new game and each existing save are individually bound to an immutable release. Existing saves are not silently upgraded when a new version comes out; they can only be migrated via an upgrade path that passes compatibility checks. Before restoring, branching, or deleting a timeline, confirm the target. Deleting one timeline does not delete other saves or their frozen releases.

At runtime, AI can help interpret intent, handle character dialogue, and convey outcomes, but remains constrained by the game state and permissions. If the service fails, check the error and the available recovery options. Do not repeatedly resubmit an action whose outcome is unknown.

## <span id="three-track-production-image-review-and-partial-repair" class="project-doc-anchor" aria-hidden="true"></span><span id="three-track-production-image-confirmation-and-targeted-revisions" class="project-doc-anchor" aria-hidden="true"></span>Three-track production, image confirmation, and targeted revisions {#三线制作、图片确认与局部返修}

The production workbench shows dependencies between content, gameplay systems, and media assets in one place. Once the author confirms the images, complete the quality checks and publish. The following workflow was merged in [PR #134](https://github.com/yuanbw2025/storyforge/pull/134).

- The production workbench shows progress across **game content, product system configuration, and media production**. Expand each track to see missing deliverables, dependencies, blockers, call costs, and the original rework entry point. The three tracks work together to complete one game and retain their underlying execution lanes.
- A new Build freezes the input hashes for all three tracks during assembly. Rework creates a child Build and reruns only the affected dependencies. Historical Builds, Releases, and older save files remain tied to their original versions. Records in the new format must be opened with a version of the application that includes this update; older versions may refuse to read them.
- Each image must be opened and individually accepted or sent back, and the author must explicitly confirm having reviewed it personally. Character grouping uses only declared identities; automated checks do not assess visual similarity. Returned images go back to media production for rework. A new-format Build containing images needs this review receipt to pass the final release quality gate. Existing image generation and import options and the declared fallback to silence remain available.
- Players can select “Read Local Play Records” under “More” to see statistics for quests, combat, travel, free-form input, and repeated content. Main story time is the span between the first and last recorded progress events, including idle and offline time. Counts of matching sources or fingerprints are not measures of semantic similarity. Unverifiable AI records are counted separately.
- Select an issue category, enter a description without source text or personal information, and explicitly export the feedback file to your device. Unexported forms are not saved, and feedback is neither uploaded nor automatically sent to the author. Feedback and statistics do not generate a human playtest receipt.

The development environment did not yield historical browser evidence for Salt Ridge this time. Engineering checks and passing results with a simulated provider are no substitute for actual independent model calibration, human playthroughs of both endings, checks of actual image quality, or retesting old saves in a subsequent release.

## <span id="current-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="current-limitations" class="project-doc-anchor" aria-hidden="true"></span>Current limitations {#当前限制}

The product catalog is still in preview. Existing engineering checks, automated playthroughs, and showcases cannot replace calibration against real services, long-term play, and independent acceptance testing by real people. [Back up](/en/guides/backup-restore) any important creative work first.

Verification references: [Dedicated entry point](https://github.com/yuanbw2025/storyforge/commit/541c9d04) · [Salt Ridge showcase work](https://github.com/yuanbw2025/storyforge/commit/a4bc3f62).

## <span id="november-25-filtering-and-runtime-capacity" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-work-filtering-and-execution-capacity" class="project-doc-anchor" aria-hidden="true"></span>November 25: Work filtering and execution capacity {#_11月25日-作品筛选与运行容量}

The library of text-based open worlds can now be filtered by title, and the search can be cleared. The creation, source, launch, details, and saved-game sections are more compact. The currently selected work or its play area takes precedence over the standalone built-in examples, which are still available. Existing journeys, versions, saved games, and explicit launch rules are unchanged. Based on #590.

Inputs for execution and private-domain evolution are allocated according to verified connection capacity, with a conservative reference value for unknown capacity. Release calibration uses the registered skill’s output value without reducing it further. Calibration remains read-only and cannot substitute for actual play, model quality, or commercial acceptance. Based on #639/#641.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

Before production begins, verify the protagonist and number of endings selected by the author and locked in. Legacy single-ending plans can still be read and exported, and old tasks can still be stopped. Before starting any new editing, budgeting or media asset operation, bring the number of endings into the currently required range of 2–12 and confirm again. NPC edits match the target by its identity in the original request rather than guessing the character from its position in a list; saving is refused if the mapping is unclear. Long character replies can carry over into the next dialogue round and be explicitly saved to memory. After a switch to another save, late results do not interrupt input in the new save. Interrupted confirmed commands resume in their original save. Based on [#308](https://github.com/yuanbw2025/storyforge/pull/308), [#354](https://github.com/yuanbw2025/storyforge/pull/354), [#364](https://github.com/yuanbw2025/storyforge/pull/364), [#417](https://github.com/yuanbw2025/storyforge/pull/417) and [#431](https://github.com/yuanbw2025/storyforge/pull/431).


> This is a preview. The dedicated production workflow, player interface, and runtime AI are connected end to end. General production still requires calibration with real models and human acceptance testing of both endings.

The text-based open world revolves around exploring regions, character schedules, quests, combat, items, and ongoing change. New productions use a version of the world that the author has confirmed and sealed. Product assets and play outcomes belong to the product itself and are not automatically written back to the world or the original work.
