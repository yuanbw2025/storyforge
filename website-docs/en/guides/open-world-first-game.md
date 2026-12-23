<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-and-verify-your-first-text-open-world" class="project-doc-anchor" aria-hidden="true"></span><span id="create-and-validate-your-first-text-based-open-world" class="project-doc-anchor" aria-hidden="true"></span>Create and validate your first text-based open world {#制作并验证第一个文字开放世界}

The screenshots below were taken on December 2, 2026, in the actual local development build, using an isolated fictional demo workspace and built-in works. Click an image to enlarge it and use the captions to find the corresponding buttons. The author’s plan, preflight checks, and play in the built-in works are labeled separately. Connection domain names have been masked.

This tutorial starts with a world and objectives of limited scope, then walks you through production, checks, publishing, player saves, and human acceptance after release. Text-based open worlds are currently in preview. “Open” does not mean unlimited generation, nor does it mean the AI can bypass the rules to change player state.

If you just want to get familiar with the player interface, go to the player page in “Text-based open world” and choose “Try Salt Ridge: The Night the Water Stopped” or “Built-in narrative games.” These ready-to-play works do not require you to configure a model first, and their progress is saved separately. They do not mean that your own work has been completed or accepted.

## <span id="_1-limit-the-goal-to-one-checkable-region" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-first-narrow-the-goal-to-an-area-you-can-check" class="project-doc-anchor" aria-hidden="true"></span>1. First, narrow the goal to an area you can check {#_1-先把目标缩到一个可检查的区域}

The following is **example input**, not a built-in finished product: “The player repairs lamps at the harbor and must get the lighthouse working again before the tide comes in. They can investigate the docks, negotiate with the custodian, or look for substitute materials. The ending depends on what they actually choose: keep the shipping channel open or evacuate the residents first.”

Start with a few locations and characters and a complete core gameplay loop. You need to know why players act, what they can do first, how exploration and negotiation change the quest, what happens after failure, and how to reach different endings. No amount of unrelated lore can replace these inputs.

First download a [full backup](/en/guides/backup-restore), prepare your text model and image service, and read the [cost guide](/en/guides/token-cost). Check AI calls for production, media assets and runtime separately. An estimate is not the actual bill.

## <span id="_2-select-a-sealed-world-derive-novels-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-select-a-sealed-world-derive-it-first-if-starting-from-a-novel" class="project-doc-anchor" aria-hidden="true"></span>2. Select a sealed world; derive it first if starting from a novel {#_2-选择封存世界-小说先派生}

### <span id="existing-world" class="project-doc-anchor" aria-hidden="true"></span><span id="existing-worlds" class="project-doc-anchor" aria-hidden="true"></span>Existing worlds {#已有世界}

Go to “World Engine → My Worlds” to review the characters, locations, background, and rules, then complete “Versioning and Archiving”. Go to “Text Open World → Production”, select the current workspace and this WorldRelease, and review the source preview and any gaps.

### <span id="starting-with-a-novel" class="project-doc-anchor" aria-hidden="true"></span><span id="the-novel-comes-first" class="project-doc-anchor" aria-hidden="true"></span>The novel comes first {#先有小说}

Open a standalone work of long or short fiction and select “Derive a world draft from the novel first.” Review the derivation scope, which includes all semantic content confirmed so far, and explicitly confirm it. On the world page, check the generated draft, then seal it and select a version. The source novel and the world are maintained separately from then on and do not sync automatically.

Selecting a source does not start production. Legacy records that use a novel directly as their source can be kept for inspection and traceability. Do not use them to start a new production that bypasses the current requirement for a sealed world.

[![In “Versions and Archiving,” first freeze the revision and publish a version of the world, then hand it off to a specific product from the right-hand side. This step does not create a game yet.](/images/tutorials/en/interactive/shared-world-release.png)](/images/tutorials/en/interactive/shared-world-release.png)

*Figure 1: In “Versions and archiving,” first freeze the revision and publish a world version, then hand it off to a specific product from the panel on the right. No game has been made at this point.*


[![Check the version and any gaps on the source confirmation page. “Continue to the main agent conversation” at the bottom opens the briefing; it does not start production.](/images/tutorials/en/interactive/openworld-source.png)](/images/tutorials/en/interactive/openworld-source.png)

*Figure 2: Check the version and any gaps on the source confirmation page. “Continue to the main agent discussion” at the bottom opens the briefing; it does not start production.*

## <span id="_3-complete-and-confirm-the-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-fill-out-the-brief-item-by-item-and-confirm-it" class="project-doc-anchor" aria-hidden="true"></span>3. Fill out the Brief item by item and confirm it {#_3-逐项填写并确认-brief}

Open the main agent’s conversation and brief page. Even without a key, you can fill in, save, and confirm the brief manually. Requesting suggestions from the agent makes an additional call, and you can still edit the suggestions after adding them to the form.

1. **Core experience and protagonist:** The player takes on the role of a light repairer. The main goal is to restore the navigation channel, and the opening task is to inspect the site where the light went out. Avoid: offering backstory without a first actionable task.

2. **Source use and creative limits:** Keep the custodian’s identity and the geography intact. You may flesh out minor characters, but you must not rewrite confirmed core facts. Avoid letting the AI present conjecture as fact already established in the source.

3. **Scale, media assets and completion criteria:** Keep targets for regions, locations and the main storyline small. Set distinct endings and a target for actual playtime. Avoid inflating counts or using total character count as a substitute for playable content.

4. **Lead agent’s understanding and open items:** Check how it understands the goal, then answer any open questions or explicitly accept its assumptions. Avoid starting long-running production before addressing the open questions.

5. **Current hard product limits:** Verify the declarations about source identity, rights, and the publication process. Do not treat checking a declaration box as completing a playtest.

If you choose a character from an archived world as the source for your protagonist, explicitly select that character’s record. If the source has no available characters, switch to an original protagonist or choose a different source. Don’t guess based on a name match. The current “Number of core endings” requirement is **2–12**. Older records with a single ending can still be read, but revise and reconfirm them before starting any new related operation.

Depending on the available options, “Audio for the first release” can be set to not required or optional. The fixed minimum media requirements include procedurally generated maps, character portraits, and scene backgrounds. Don’t assume that choosing no audio means there’s no need to check the images.

First select “Save draft,” then reopen it to verify it’s still there, and complete “Confirm brief.” Successful confirmation only moves it to the pending authorization state; **no new build has been created, and the full billable production run has not started automatically**.

[![Core experience section of the brief: enter the protagonist, goal, conflict, and opening mission, then save the draft at the bottom right.](/images/tutorials/en/interactive/openworld-brief.png)](/images/tutorials/en/interactive/openworld-brief.png)

*Figure 3: Core experience area of the briefing: fill in protagonist, objective, conflict and opening task, then save the draft in the lower-right corner.*


[![“Scale, Media Assets, and Completion Conditions” lets you configure regions, locations, the main storyline, and endings in one place; the image shows 2 core endings.](/images/tutorials/en/interactive/openworld-scale.png)](/images/tutorials/en/interactive/openworld-scale.png)

*Figure 4: “Scale, media assets and completion criteria” is where you set up regions, locations, main storylines and endings together. The figure shows 2 core endings.*


[![The product’s current hard limits and the author confirmation are at the end of the brief. After confirmation, “Check model and budget” appears. Production has not started yet.](/images/tutorials/en/interactive/openworld-confirmation.png)](/images/tutorials/en/interactive/openworld-confirmation.png)

*Figure 5: The current hard product limits and author confirmation are at the end of the brief. After confirmation, “Check Model and Budget” appears. Production has not started yet.*


## <span id="_4-review-model-prices-and-budget-then-start" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-check-the-model-pricing-and-budget-before-authorizing-the-start" class="project-doc-anchor" aria-hidden="true"></span>4. Check the model, pricing, and budget before authorizing the start {#_4-核对模型、价格与预算-再授权开始}

1. Go to “Review models, credentials and production budget” to check the actual provider, model, task assignments and available configurations. Make any changes in Settings, then return and recheck readiness for this run.
2. Review the pricing snapshot and budget. If there’s no matching quote, follow the instructions on the page. Don’t substitute pricing for a model with the same name or from another platform.
3. Check the call count, input and output allowances, estimated cost and reserve for repairs. These are authorization limits, not a promise that the full amounts will be used or a statement of actual charges.
4. Continue to “Freeze sources, production plan and author authorization” and review what will be read for this run, the task dependencies and the rights information.
5. To confirm the start of this run, use the page’s designated start button. Only after revalidating the sources, brief, model and budget does the system freeze the inputs and create the production tasks.

If a source is missing, the configuration is out of date, or the budget is invalid, address the relevant message and then prepare again. Do not edit the database directly or click Start repeatedly.

[![Model and budget precheck page. The connection domain is obscured, and the credentials shown are not yet complete. Address the configuration and pricing prompts before confirming the budget.](/images/tutorials/en/interactive/openworld-model-budget.png)](/images/tutorials/en/interactive/openworld-model-budget.png)

*Figure 6: Model and budget preflight page. The connection domain is masked, and some credentials are still missing in the image. Address the configuration and pricing notices before confirming the budget.*

## <span id="_5-review-all-three-production-lines" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-review-the-current-production-along-three-lines" class="project-doc-anchor" aria-hidden="true"></span>5. Review the current production along three lines {#_5-按三条线审查当前制作}

The workspace is divided into “Game Content”, “Product System Configuration”, and “Media Asset Production”. Together, they make up a single work:

- **Game content:** Review the story, protagonist, characters, quests, dialogue, and endings. In the example, explain how the reason the lights went out is discovered and how things move forward if negotiations fail.
- **Product system configuration:** Review the maps, actions, combat, progression, crafting and trading, and conditions. Writing a passage in which a reward is received does not mean the rules have granted it.
- **Media asset production:** Check character portraits, scene backgrounds, maps, and how they are actually linked. Open each image individually, accept it or send it back, and explicitly confirm that you have actually viewed it. Grouping characters or running automated checks cannot replace visual judgment.

Expand a task to see its dependencies, blockers, costs, and where to start a fix. If a workstream is not yet complete, do not borrow results from another build or a built-in work. Revisions or rework create a child build, then reassemble and check the affected downstream work. The original version and saves are retained.

After an interruption, first return to the original task and check its status. If the system already has a completed output, resume the original workflow. If the outcome is unknown, follow the original instructions to check it. Do not resubmit without making it visible or recreate a work with the same name to erase previous charges.

## <span id="_6-complete-quality-gates-and-graybox-play-before-publication" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-complete-the-quality-gate-and-gray-box-playtest-before-release" class="project-doc-anchor" aria-hidden="true"></span>6. Complete the quality gate and gray-box playtest before release {#_6-发布前完成质量门和灰盒试玩}

Open “Quality, Live Playtest, Issues & Update Validation” and follow the actual page flow:

1. **Mandatory gates that cannot be waived:** Fix actual blockers first, including those involving sources, assembly, rules, and required media assets.
2. **Balance and narrative reviews:** Check the current model’s feedback. Give a reason for each recommendation you waive where an exception is allowed. Mandatory gates cannot be waived.
3. **Independent model and data calibration:** Under “Review Verification” in Settings, select a **provider and model combination** different from the one used for generation. Changing only the key does not make it independent. Confirm the cost authorization, then click “Run Independent Calibration Once and Freeze the Receipt” and inspect the actual results. Raw text from a failed parse is not a passing receipt.
4. **Isolated graybox playtest:** Click “Playtest Current Build” and use the player interface to play through the core loops this work requires, such as exploration, quests, combat, progression, and recovery. You can combine up to 6 sessions of the current build as indicated on the page, but at least one must actually reach an ending.
5. **Issue receipts:** Log any issues you find, fix the blockers, and retest the affected content.
6. **Freeze the release quality verdict:** Personally spot-check the narrative and guidance, differences among regional quests, what characters know in dialogue, media assets, and accessibility. Confirm the issue list, then select “Reverify All Evidence and Freeze the Quality Verdict”.

The graybox playtest here is not the same as the later acceptance test of both endings with human players. Before release, you need real calibration, graybox playtest and quality evidence for the current build. Do not enter claims about human play experiences that have not yet taken place.

## <span id="_7-publish-an-immutable-version-then-start-a-formal-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-publish-an-immutable-version-then-start-an-official-save" class="project-doc-anchor" aria-hidden="true"></span>7. Publish an immutable version, then start an official save {#_7-发布不可变版本-再开正式存档}

Open “Publish ProductRelease,” enter a release name, review the sources and rights, the Build and quality evidence, the immutable version rules, and authorization to publish immediately, then click “Revalidate and publish v… atomically.” Once publication succeeds, record the actual version.

Go to “Player” and select your own release, then explicitly choose whether to start a new game or continue from an existing save. The production preview, built-in example, and official release each have a distinct identity. Do not submit progress from one as evidence for acceptance of another.

Regular draft edits do not change published content, and existing saves are not upgraded automatically. Later fixes require a new build and a new release.

## <span id="_8-play-and-resume" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-how-players-play-and-resume-a-game" class="project-doc-anchor" aria-hidden="true"></span>8. How players play and resume a game {#_8-玩家怎样操作和继续}

1. **Scene and map:** First look at your current objective, location, and available actions. Check the requirements and cost of moving before you go.
2. **Characters and free-form input:** Choose a target first, then describe what you want to do. Read the information about intent, risk, or confirmation, and check the actual state after submitting. The runtime AI provides limited assistance and isn’t authorized to change state arbitrarily.
3. **Quests, character, and inventory:** After each step, check the quest stage, resources, equipment, and progression. A message saying you succeeded is no substitute for the actual outcome under the rules.
4. **Combat, crafting, and trading:** Check materials, action requirements, costs, and resolution. If a requirement isn’t met, follow the prompts to meet it; don’t edit the save to unlock anything.
5. **World records:** Check what actually happened in this timeline. Don’t mix in other saves or truths known to the author.
6. **Save settings:** Keep your current progress, then select the same save to resume after leaving. Check your location, quests, and items. Make sure you have the right save before deleting it or creating a branch. Download a full backup separately.

**Find a save after changing languages.** Under More → Saves, branches and settings, find the release and the name you chose. Check the parent save, quest progress and availability. Status and branch relationship labels can change language. If two names match, compare locations and completed events before resuming. Keep the original save.

If the model service fails, keep the current turn and task and first check whether the result has already been submitted. A response that arrives after you switch saves should not be treated as a result for the new save. Return to the original save and use its original recovery option.

[![Select “Try Salt Ridge: The Night the Flow Stopped First” to open the built-in work’s overview, then click “Install and Start.” All player-view images below are from this ready-made showcase.](/images/tutorials/en/interactive/openworld-showcase-start.png)](/images/tutorials/en/interactive/openworld-showcase-start.png)

*Figure 7: Select “Try Salt Ridge: The Night the Water Stopped” to open the introduction to the built-in work, then click “Install and start”. All player-view images below are from this ready-made showcase.*


[![Actual player view: The published version is pinned at the top. Use the left side to switch between scenes, maps, quests, and characters. First, read the actions currently available.](/images/tutorials/en/interactive/openworld-player-scene.png)](/images/tutorials/en/interactive/openworld-player-scene.png)

*Figure 8: The actual player view. The published version is pinned at the top. Use the left side to switch between the scene, map, quests and characters. First, read the actions currently available.*


[![Select “Map” to see your current location, connected locations, and travel actions. Check the requirements and costs first.](/images/tutorials/en/interactive/openworld-player-map.png)](/images/tutorials/en/interactive/openworld-player-map.png)

*Figure 9: Click “Map” to see your current location, connected locations, and travel actions. Check the conditions and costs first.*


[![In “More”, scroll down to “Saves, Branches, and Settings”, fill in “Name current progress”, and save. This screenshot shows the actual save “Tutorial demo: Before setting out”.](/images/tutorials/en/interactive/openworld-player-saves.png)](/images/tutorials/en/interactive/openworld-player-saves.png)

*Figure 10: Under “More,” scroll down to “Saves, Branches, and Settings,” fill in “Name your current progress,” and save. The save “Tutorial demo: Before departure” was actually created in this example.*

## <span id="_9-complete-human-dual-ending-acceptance-after-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-complete-human-acceptance-testing-for-both-endings-after-publication" class="project-doc-anchor" aria-hidden="true"></span>9. Complete human acceptance testing for both endings after publication {#_9-发布后完成真人双结局验收}

After the first official release, use real player sessions from that release to validate the player experience:

1. Personally complete **2–6 routes and at least two different endings**, covering the work’s core loop and recovery. At least one free-form input must actually receive a response from the runtime AI; a demo work without an API cannot substitute for this.
2. Return to “Full human playtest with two endings” and select the corresponding save. This requires a passing independent calibration receipt.
3. Enter the actual time spent playing, excluding idle time, the ten scores and observations, and the cost and wait times. If you cannot obtain the provider’s costs, select “Provider did not supply attributable costs.” Do not report estimates as billed amounts.
4. The person who actually played must confirm each of the four human attestations, then select “Reverify both routes and freeze the full human playtest receipt.” If there are problems, record them accurately so they can be fixed. Do not have a model or an automated script sign on the playtester’s behalf.

This step takes place after publication. **Users do not have to fill out a human receipt before they can create the first release**. Engineering tests, completing built-in examples, and automated play cannot replace this step.

## <span id="_10-repair-and-verify-the-new-version-and-old-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-fix-the-issues-then-verify-the-new-version-and-old-saves" class="project-doc-anchor" aria-hidden="true"></span>10. Fix the issues, then verify the new version and old saves {#_10-修复问题-再验证新版本和旧档}

Log a real issue against the published version, link the complete playtest record, and create a follow-up production from the targeted repair entry point. Review the changes, rerun the affected quality steps, then publish the direct successor to the source version.

Play through both endings again in the fixed version. Retest each original issue and each low-scoring item, then enter your observations in “Human Playtest Verification of the Fixed Version” and link the routes actually taken. Open the old save and check that it still runs the old release. Verify an explicitly created migrated child save only if the system determines it is compatible. Once you have completed the declaration of the actual update, freeze the receipt and keep the old release and save.

Players can use “More → Read local play log” to view statistics on quests, travel, combat, and repeated content. The time between the first and last entries includes idle and offline time, so it cannot be treated as active play time. Matching fingerprints do not necessarily mean the content is semantically repetitive. Feedback files you choose to export are stored on this device. They are not uploaded automatically, and no human acceptance receipt is generated automatically.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="common-sticking-points" class="project-doc-anchor" aria-hidden="true"></span>Common sticking points {#常见卡点}

| Symptom | What to do first |
| --- | --- |
| The novel is finished, but production cannot start directly | Explicitly derive a world first, check that it is sealed, then select that version |
| The brief is confirmed, but production is not progressing | Continue checking the model and budget, and separately authorize the formal start of production |
| Calibration cannot start | Check the review validation routes, the distinct provider–model pairings, and the authorization for this run |
| All images are present, but the quality gate is still blocking progress | Review and confirm each image, then check its bindings and the current build receipt |
| The first version has not been released, so human validation receipts for both endings cannot be issued | Complete the mandatory pre-release gates, calibration, gray-box testing, and the final quality verdict first; conduct human acceptance testing after release |
| The new version is complete, but the old save is unchanged | This is normal version binding. Use an allowed explicit compatibility migration without overwriting the old save |

**Completion checklist:** Select the sealed source; confirm the brief and authorization to begin; inspect the deliverables from all three tracks and the images; pass the current quality gate and graybox checks; publish the actual release; verify that formal saves can be resumed; complete the post-release human playthrough and verify any necessary fixes, reporting the results accurately. For current capabilities and historical records, see the [Text-Based Open World Overview](/en/features/interactive/open-world).
