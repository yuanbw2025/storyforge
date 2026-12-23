<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-and-play-your-first-ttrpg-campaign" class="project-doc-anchor" aria-hidden="true"></span><span id="prepare-and-run-your-first-tabletop-rpg-session-from-start-to-finish" class="project-doc-anchor" aria-hidden="true"></span>Prepare and run your first tabletop RPG session from start to finish {#制作并跑完第一次跑团}

The screenshots below were taken on December 2, 2026, in the actual local development build, using an isolated fictional demo workspace and built-in works. Click an image to enlarge it and use the captions to find the corresponding buttons. The author’s plan, preflight checks, and play in the built-in works are labeled separately. Connection domain names have been masked.

This tutorial starts with your own world and takes you through campaign planning, production review, publication, the first round of actions, and resuming play, in that order. **Tabletop play is currently in preview**; start with a short campaign with few locations and a clear goal before expanding it. If you just want to try it out, choose a built-in adventure from the library and read the [example guide](/en/guides/examples) first. Progress in built-in works is separate from progress in campaigns you create.

## <span id="what-you-will-make" class="project-doc-anchor" aria-hidden="true"></span><span id="what-to-do-this-time" class="project-doc-anchor" aria-hidden="true"></span>What to do this time {#这次要做什么}

The example below, “Investigate why the lights went out at the harbor warehouse,” is an **example of author input**, not a module included with the system. The player is a night watchman who knows the warehouse manager. They have one night to find out what happened and decide whether to fix the lights or evacuate first. Start by preparing the harbor, the warehouse, the manager, and the background to the outage. There’s no need to write the world’s entire history first.

When you’re done, you should have four kinds of records: a saved production plan, a campaign version that has passed the checks, a play session that actually took place, and progress you can reopen. Ideas discussed in chat don’t automatically become campaign facts, and editing the production plan won’t change a published version.

## <span id="_1-prepare-the-source-model-and-backup" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-prepare-sources-models-and-backups" class="project-doc-anchor" aria-hidden="true"></span>1. Prepare sources, models, and backups {#_1-准备来源、模型和备份}

1. Go to “World Engine → My Worlds” to check the characters, locations, and rules. If you’re starting from a novel, the author must first explicitly derive a world draft from it, then review the draft. The original novel continues to be maintained separately.
2. In the world’s “Versions and freezing” section, freeze the version you will use and note its name and version number. If you only have a world draft, you can plan the campaign, but you cannot start formal production.
3. In [Model Settings](/en/getting-started/model-config), configure a text model and check task routing. Model calls in AI production, by the AI Keeper, and in open mode may incur charges. The ready-made example that uses no API doesn’t mean your own campaign can run without a model.
4. First, download a [full backup](/en/guides/backup-restore). Saving locally, publishing the game, and backing it up to a file are three separate actions.

[![In “Versions and Archiving,” first freeze the revision and publish a version of the world, then hand it off to a specific product from the right-hand side. This step does not create a game yet.](/images/tutorials/en/interactive/shared-world-release.png)](/images/tutorials/en/interactive/shared-world-release.png)

*Figure 1: In “Versions and archiving,” first freeze the revision and publish a world version, then hand it off to a specific product from the panel on the right. No game has been made at this point.*

## <span id="_2-create-a-campaign-and-select-the-exact-world" class="project-doc-anchor" aria-hidden="true"></span>2. Create a campaign and select the exact world {#_2-新建战役并选择准确世界}

Go to “Tabletop RPG → Work Library,” click “New Campaign,” and enter a campaign name. On the “World Engine” page, select the version you just sealed and check which resources it allows this campaign to read. If any required characters or locations are missing, fill the gaps in the source material first.

You can also click “Send to tabletop play” on the world version page, then click “Select this version” on the source page. This creates a campaign draft. Then go to the “Workbench” to continue without creating another draft.

For your first time, just follow the standard campaign workflow. **“Create an open tabletop RPG session (preview)” is a separate experimental workflow**; don’t open it just to see more buttons. Standard campaigns and open mode use different rule packs and different ways of creating and running games, so they can’t be mixed.

**Checkpoint:** The campaign shown at the top is the one just created. Its source is a specific sealed version, not a world draft with the same name or a record from another work.

[![In the “Works Library,” click “New Campaign.” If you already have a draft, click “Continue Building.” The Open Table switch is separate from regular campaigns.](/images/tutorials/en/interactive/ttrpg-library.png)](/images/tutorials/en/interactive/ttrpg-library.png)

*Figure 2: In the Works Library, click “New campaign”; if you already have a draft, click “Continue production.” The open tabletop RPG toggle is separate from standard campaigns.*


[![On the source page, verify the world name and version, click “Select this version”, then enter the production workspace.](/images/tutorials/en/interactive/ttrpg-world-selection.png)](/images/tutorials/en/interactive/ttrpg-world-selection.png)

*Figure 3: On the source page, verify the world name and version, click “Select this version,” then open the production workspace.*

## <span id="_3-save-the-production-plan-page-by-page" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-save-the-production-plan-one-page-at-a-time" class="project-doc-anchor" aria-hidden="true"></span>3. Save the production plan one page at a time {#_3-逐页保存制作方案}

Open the Production Desk and fill it out in the order below. The examples in the table show how to narrow the scope of a task; they don’t guarantee that the AI will generate acceptable content on the first try.

1. **Campaign vision:** “Find out in one night why the lights went out, focusing on investigation and negotiation, with further clues available even after failure.” Before saving, check who the players are, where the opening takes place, and what the goal is.

[![Enter the opening objective and player identities in “Campaign Vision.” “Save Production Plan” at the bottom saves only the configuration.](/images/tutorials/en/interactive/ttrpg-vision.png)](/images/tutorials/en/interactive/ttrpg-vision.png)

*Figure 4: Enter the opening objective and player identities under “Campaign Vision.” “Save Production Plan” at the bottom saves only the configuration.*


2. **Rules and house rules:** Choose rules that are offered in the interface and suit your group. Keep the default house rules the first time. Before saving, check that checks, resources, and advancement come from the selected rules. Descriptive text cannot create new rules.

[![Choose the “Basic Rules” here. Village rules have a separate allowlist. You can keep the defaults the first time.](/images/tutorials/en/interactive/ttrpg-rules.png)](/images/tutorials/en/interactive/ttrpg-rules.png)

*Figure 5: Choose the “Basic Rules” here. Village rules have a separate allowlist. You can keep the default the first time.*


3. **Keeper and seats:** Specify whether the table is run by an AI Keeper, a human Keeper, or a mix of both, and configure the actual player seats. Before saving, check which players are human, which are AI, and who owns each corresponding character.

[![In “Game Master and Seats,” choose how the game is run, then check each human or AI seat, its character source, and its private objectives.](/images/tutorials/en/interactive/ttrpg-seats.png)](/images/tutorials/en/interactive/ttrpg-seats.png)

*Figure 6: In “Game Master and Seats,” choose how the game is run, then check each human or AI seat, the character source, and the private objectives.*


4. **Character creation method:** Choose the method that fits: a character template from the world, a quick sheet, manual character creation, or AI generation. Before saving, check that the attributes, skills, and equipment match the selected rules. Don’t just read the character bio.

5. **Plot structure:** Start by choosing a short, clear structure and planning the investigation, conflict, and resolution. Before saving, check that you haven’t taken “open” to mean aimless or unlimited in scope.

6. **Information and agreements:** Spell out the secrets, conventions for hidden rolls, content boundaries, and conditions for pausing. Before saving, check that a truth known only to the KP isn’t also shared with every character.

7. **Media plan:** First decide whether you need maps, handouts and sound. Use material you have the right to use. Before saving, check that the assets exist and that the permissions and audience are correct. Don’t count assets that haven’t been generated as complete.

If you’re not sure how to organize the plan, share the vision above in “Plan Discussion,” compare the suggestions, then return to the form to revise it. Finally, go to “Confirm Production Plan” to check it and click “Save Production Plan,” then follow the on-page instructions to generate and compare the review plans.

**Saving the configuration, saving the plan for review, and actually starting production are separate actions.** Changing the configuration does not automatically replace the old review plan with a new one. If you see “Configuration changed,” update the plan before starting production.

[![The confirmation page summarizes the rules, seats, plot, and media assets. Read through the rights and boundaries, then save before generating or updating the review plan.](/images/tutorials/en/interactive/ttrpg-plan-confirmation.png)](/images/tutorials/en/interactive/ttrpg-plan-confirmation.png)

*Figure 7: The confirmation page summarizes the rules, seats, plot, and media assets. Read the rights and boundaries, then save before generating or updating the review plan.*

## <span id="_4-start-explicitly-and-inspect-actual-outputs" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-start-explicitly-and-check-the-actual-output" class="project-doc-anchor" aria-hidden="true"></span>4. Start explicitly and check the actual output {#_4-明确开始-检查实际产物}

1. In “Production workflow”, check the current proposal, read scope, model, scale and budget. Grant the authorization requested on the page, then explicitly start production. Chatting or browsing pages does not authorize an entire production round on your behalf.
2. Review the actual tasks and the items awaiting author action. When a candidate needs review, open the text or data and check it before confirming. A green indicator in the task list is not enough.
3. In “Campaigns and scenes”, check the opening, actionable objectives, connections between locations and how play continues after failure. In the example, you should be able to explain why the night watch can reach the warehouse, what they can investigate first and what they can still do if negotiations fail.
4. In “Character sheets”, check the seats, character identities, attributes and resources. In “Maps and handbooks” and “Asset management”, check the actual media assets and who can see them.
5. In “Checks and playtesting”, address anything missing from the current version. After changing rules, characters or scenes, recheck the affected content before proceeding with release.

If the model fails, keep the original task and the candidate. Check whether the author needs to make revisions, whether more configuration or budget is needed, or whether to continue the original task. If the outcome is unknown, check the original run record first. Do not repeatedly start new campaigns or resubmit the call for the same round.

## <span id="_5-publish-then-enter-your-session" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-publish-before-entering-your-own-game-session" class="project-doc-anchor" aria-hidden="true"></span>5. Publish before entering your own game session {#_5-发布后再进入自己的团局}

In “Publishing and Versions,” review the current check results and publishing requirements. Once the requirements are met, explicitly publish the campaign. Publishing freezes the campaign content for this version. Later edits should produce a new production or release version; don’t overwrite an old version to change player progress.

Next, enter “Play → Tabletop RPG Desktop”, select that version per the page prompts, create or join a session, and verify the seats and characters you control. Before starting, reconfirm the rules, character initial states, and information boundaries. The library, production version, sessions, and player progress are saved separately; entering another session does not continue the original one.

The presence of an “Online Rooms” page does not mean the public online multiplayer service is live. Public multiplayer deployment is still limited, so for now use the available option for local group play.

[![The character selection screen before a session of the built-in Fog Harbor: The Last Light. This shows a ready-made work, not the result of producing the sample draft above.](/images/tutorials/en/interactive/ttrpg-session-zero.png)](/images/tutorials/en/interactive/ttrpg-session-zero.png)

*Figure 8: The character selection screen before starting a session of the built-in Fog Harbor: The Last Light. This shows a ready-made work, not the result of creating the demo draft above.*


[![The “session agreement” for the same built-in adventure. Read the content boundaries and AI permissions before deciding whether to start. In the image, the AI is not authorized to run the game.](/images/tutorials/en/interactive/ttrpg-consensus.png)](/images/tutorials/en/interactive/ttrpg-consensus.png)

*Figure 9: The “Session Agreement” for the same built-in adventure. Read the content boundaries and AI permissions before deciding whether to start. The image shows that the AI has not been authorized to act as game master.*

## <span id="_6-complete-a-real-first-action" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-complete-the-first-round-of-actions-yourself" class="project-doc-anchor" aria-hidden="true"></span>6. Complete the first round of actions yourself {#_6-亲手完成第一轮行动}

Don’t enter “I’ve already found the mastermind.” Try entering:

> I want to check the warehouse keyhole for fresh scratches. I’ll look first, without forcing the door. If I need a tool, I’ll first check whether I have one on me.

This sentence specifies the **goal, method, target, and constraints**. Then proceed according to the current mode:

1. If clarification is needed, specify the target, method, or resources.
2. When an intent, a risk, or an action awaiting confirmation is shown, check that it still reflects what you mean and what it will cost before confirming or rejecting it. Standard campaigns and open mode may display different controls.
3. Check the actual rules adjudication, dice roll or outcome, resource changes, and narration. If the AI says “You get the key,” there must still be a corresponding result in the actual items or events.
4. Check the state in “Characters, Items, and Rules” and “Tabletop and Map.” Only information the character actually obtained is available to them later. Do not treat facts known to the Keeper as player knowledge.
5. Take a different action allowed by the rules and advance one more round to confirm that the previous round’s changes are still in effect.

## <span id="_7-stop-and-resume-the-original-progress" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-pick-up-where-you-left-off" class="project-doc-anchor" aria-hidden="true"></span>7. Pick up where you left off {#_7-停下后从原进度继续}

Wait for the current game-master turn to end, or use the stop control on the page. Then find the original game under “Games and Continuations” and use the save option to keep your progress. After leaving, reopen the same record and check the current scene, characters, items, and known clues.

**Resume in another language.** In the session recap, verify the session, characters, rulings and resources from the last round. System prompts can change language while previous narration and player messages keep their original wording. If the previous round needs attention, check its outcome before continuing. Avoid sending the same action twice.

If the page asks you to wait for the game master to finish before loading a save, deal with the current turn first. Don’t start a new action and load a save at the same time. After a timeout, first check whether the original turn has already been resolved. Don’t resubmit a resolved action. If the outcome of a call is unknown, use the original recovery entry point first. Keep the original campaign when switching releases. A new release does not guarantee that you can resume from an old save without restrictions.

## <span id="try-open-ttrpg-through-its-own-route" class="project-doc-anchor" aria-hidden="true"></span><span id="want-to-try-an-open-campaign-follow-this-path-instead" class="project-doc-anchor" aria-hidden="true"></span>Want to try an open campaign? Follow this path instead. {#想试开放跑团-再走这条路线}

1. In the library, check “Enable open tabletop RPG trial (experimental)”, then click “New open tabletop RPG (preview)”. This setting is saved only in the current browser.
2. Save the work first. Under “Rules and house rules”, prepare this work’s open-play rules package. Review the built-in rules preview or import a rules file, then confirm its use. Do not substitute an old-format rules package from a regular campaign.
3. Save and review the production plan, then separately authorize production to start. If production pauses for review of source facts or character attributes, inspect each fact, which characters know it, and the full character sheets. Checking boxes only drafts your selections on this page; click “Continue production with corrections” to submit them.
4. Complete your own checks, publish and start a session. Then describe an action in natural language instead of using a button, and check clarification, approval, resolution and whether facts carry over to the next round.
5. If using narration, listen to a sample under “Preview and select narration” before accepting it. Do not delete the session to resolve a voice failure. Local Qwen voice generation requires suitable equipment and services set up in advance; do not assume every computer has them.

An open preview, a single short session, and acceptance testing with a long play session of at least 30 consecutive rounds are distinct forms of evidence. Opening the trial does not mean that the long-term experience, actual voice quality, and public multiplayer are all complete.

## <span id="when-something-blocks-progress" class="project-doc-anchor" aria-hidden="true"></span><span id="what-to-check-first-if-you-get-stuck" class="project-doc-anchor" aria-hidden="true"></span>What to check first if you get stuck {#卡住时先查哪里}

| Symptom | Check and resolution |
| --- | --- |
| You can fill in the plan but cannot start | Check the sealed world, missing source material, rules, author confirmation and current budget |
| The configuration changed but the review is still outdated | Return to the confirmation page, save and update the plan for review; do not start using the old summary |
| Character biographies exist but there are no playable characters | Check the character creation policy, rule mapping, player seats and actual character sheets |
| Narration succeeded but the state did not change | Check the actual actions, rule results and events; do not edit saves manually to add rewards |
| After an interruption, billing or settlement is uncertain | Keep the original run; check its status and recovery guidance first, and do not resend blindly |
| Audio or online play is unavailable | Check device, service and deployment restrictions separately; keep the text and game session |

**Completion checklist:** You can identify the source version; the plan has been saved and the start has been made explicit; you’ve viewed the outputs; you can find your published version; you’ve actually completed at least one round of adjudication; and you can resume the same game after leaving. See the [tabletop RPG overview](/en/features/interactive/ttrpg) for the full feature list and version history.
