---
productId: upper.ttrpg
status: preview
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="ttrpgs-and-ai-game-mastering" class="project-doc-anchor" aria-hidden="true"></span><span id="tabletop-roleplaying-and-ai-keepers" class="project-doc-anchor" aria-hidden="true"></span>Tabletop roleplaying and AI Keepers {#跑团与-ai-kp}

When creating your first campaign, start with the [complete hands-on tabletop role-playing tutorial](/en/guides/ttrpg-first-campaign). Work through the rules and seats, production review, publishing, actions, and campaign continuation in order.

## <span id="take-and-verify-the-first-turn" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-act-on-the-first-turn-and-check-the-results" class="project-doc-anchor" aria-hidden="true"></span>How to act on the first turn and check the results {#第一回合怎样行动-怎样核对结果}

When preparing the plan, establish the rules, who will run the game, and the player seats first. Once play begins, confirm the current player character and what they can know, then describe the **goal + method + target**. For example: “Check the warehouse door lock to see whether someone has just forced it open. Look first; don’t break down the door.” Don’t just write “The investigation succeeds,” and don’t treat a player’s request as an outcome that has already happened.

When the system asks for clarification, provide the missing goals, resources, or assumptions. When an intent is pending confirmation, check the permitted actions and their costs, then confirm as directed in the interface. Review the game master’s narration, rules rulings, and effects on the game state. If needed, go to “Characters, Items, and Rules” to see what actually changed. Only a confirmed round counts as progress in the current campaign. Don’t treat plot suggestions from the planning discussion as events that have already happened.

To continue the same tabletop session, select its original record under “Sessions and resumption” and check the characters and seats. Don’t create another campaign. After a stop or timeout, read the original turn and its receipt first. Don’t resubmit anything already resolved; if the outcome is unknown, resume and check it first. Troubleshoot the narrator’s voice and playback separately. Don’t delete a session to fix the sound.


## <span id="start-a-first-campaign-session" class="project-doc-anchor" aria-hidden="true"></span><span id="go-from-a-campaign-plan-to-a-tabletop-session-for-the-first-time" class="project-doc-anchor" aria-hidden="true"></span>Go from a campaign plan to a tabletop session for the first time {#第一次从战役方案进入团局}

1. Create a work in the tabletop RPG library and first select a frozen world version. You can start planning without a source, but you cannot use a world draft as the formal source.

2. In the production workbench, fill out these pages one by one: “Campaign Vision, Rules and House Rules, Game Mastering and Player Seats, Character Creation Strategy, Plot Structure, Information and Consensus, Media Asset Plan.” Specify who knows the secrets, who runs the game, and how player characters are determined, then verify these points in the planning discussion.

3. Confirm the production plan and explicitly start production. Check the actual outputs under “Campaigns and Scenes, Character Sheets, Maps and Handbooks”. Review candidates awaiting confirmation, address missing items, then complete “Check and Playtest”.

4. Keep the version that passed the checks in “Publishing and Versions,” then go to “Play → Tabletop.” Verify the current game session and seat, enter your action for this turn, and check the rule adjudication and its effects. A freeform description of what a character does does not automatically make the action succeed.

5. Check the current session status in “Characters, Items, and Rules” and “Table and Map,” and use “Sessions and Resuming Play” to pick up where you left off. If the service fails, check the status of the original turn first. If the outcome is unknown, don’t keep resending the action.

6. The presence of “Online room” does not mean a public multiplayer service is open. Sound and local generation depend on the device and the settings enabled. If a capability is missing, keep the current game session and continue within the limits shown in the interface.

At the end of each step, check the actual result and whether it was saved. Generated candidates, committed changes, published versions and player saves are stored separately. See below for failure recovery and current experimental limitations.


## <span id="room-operations-and-timeout-recovery" class="project-doc-anchor" aria-hidden="true"></span>Room operations and timeout recovery {#房间操作与超时恢复}

If a room operation fails, first check the original operation and the current state. Cancellation and timeouts continue to apply while the response body is being read. An explicit command rejection ends the wait, and the author’s draft is retained. If the outcome is unknown, keep the operation receipt and verify the outcome before deciding what to do next. When opening the original save, check authorization against the original seats and players. Runtime media assets are displayed according to the current player and instance. See [PR #256](https://github.com/yuanbw2025/storyforge/pull/256).

## <span id="try-an-existing-campaign" class="project-doc-anchor" aria-hidden="true"></span><span id="try-an-existing-campaign-first" class="project-doc-anchor" aria-hidden="true"></span>Try an existing campaign first {#先体验已有战役}

Go to “Tabletop RPG → Library and Play” and select the built-in adventure “Fog Harbor: The Last Light”. Experiences with an AI Keeper require a working model configuration. Don’t confuse this adventure with “Fog Harbor: The Bell of the Lost Tide”, which doesn’t require an API.

Review the work’s requirements first. Once the session starts, follow the game master’s prompts. After pausing, go to “Sessions and Resuming Play” to see your progress so far.

## <span id="create-a-campaign" class="project-doc-anchor" aria-hidden="true"></span><span id="create-your-own-campaign" class="project-doc-anchor" aria-hidden="true"></span>Create your own campaign {#制作自己的战役}

1. Create or select a work in the library and open the “Production Desk”.
2. Configure the world and instructions, campaign vision, rules and house rules, game master and seats, character creation strategy, plot structure, information and group agreements, and media plan.
3. Use “Planning Discussion” to organize candidates, then review them and confirm the production plan.
4. Start production in “Production Workflow” and check the campaign and scenes, character sheets, maps and manuals.
5. Resolve blocking issues in “Checks and Playtesting”, then open “Publishing and Versions”.
6. Open “Play” from the confirmed product version to use the virtual tabletop, character items and session records.

## <span id="open-ttrpg-trial-and-narration" class="project-doc-anchor" aria-hidden="true"></span><span id="open-tabletop-role-playing-trial-and-narration" class="project-doc-anchor" aria-hidden="true"></span>Open tabletop role-playing trial and narration {#开放跑团试用与旁白}

In the development preview’s work library, check “Enable open tabletop roleplaying trial (experimental)”, then select “New open tabletop roleplaying game (preview)”. The trial preference is saved only in the current browser. Existing scripted works and saved games are kept.

1. At the production desk, check the frozen world, goals, rules, and budget, then use author design and plan discussions to organize the requirements. Saving a draft does not start generation; review the plan, then explicitly start production.
2. Review the campaign content, characters, and proposed situations, then freeze the release and start the session. Handle shared facts, clue sharing, the Oracle, and action consequences through their respective authorization and confirmation controls. What the game master, teammates, and players can know remains separate.
3. After an interruption, first check the session log and any results awaiting confirmation, then resume using the original run’s recovery option. Do not repeatedly retry calls whose outcomes are unknown or edit the save to bypass resolution.
4. At the start of the session, use “Preview and select narration” to audition voices and adjust the speaking rate. Newly generated narration uses the selected voice; existing audio keeps its original voice, and playback speed can be adjusted separately. Generated audio tracks still need to be reviewed by listening and confirmed. Playing a track does not mean accepting it.

Local Qwen synthesis requires a Mac with Apple silicon and configured runtime libraries. This does not mean that all devices support local generation. Validation is still pending for 30+ valid rounds, a complete independent playthrough by a human, and how the audio sounds. This engineering integration does not make public online multiplayer available. Reference: [PR #196](https://github.com/yuanbw2025/storyforge/pull/196).

## <span id="rules-secrets-and-saves" class="project-doc-anchor" aria-hidden="true"></span>Rules, secrets, and saves {#规则、秘密与存档}

The system distinguishes what the game master, players, and NPCs can know. Rule adjudications and their effects are recorded in the events and save data. The author still needs to review whether secrets are assigned correctly and whether adjudications follow the group’s agreements.

The presence of the “Online Rooms” page does not mean public multiplayer services are available. Full media asset support, field-by-field editing of artifacts, and multiplayer services are still limited.

Further reading: [Archiving and publishing](/en/concepts/versions) · [Model configuration](/en/getting-started/model-config).

## <span id="november-25-complete-semantic-intent-and-clarification" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-full-semantic-intent-and-clarification" class="project-doc-anchor" aria-hidden="true"></span>November 25: Full semantic intent and clarification {#_11月25日-完整语义意图与澄清}

In open tabletop role-playing, goals, methods, expected outcomes, target references, resources and assumptions are no longer truncated by the old text and item-count limits. Clarification input is no longer capped at 2,000 characters either. Duplicate references, unknown fields, incorrect types and invalid rules are still rejected. A complete description does not automatically authorize execution; first review the candidate and the allowed actions, then confirm explicitly. The rules for the original answer, resumption and sending only once remain unchanged. Based on #645. PR #574 is still open, but other commits have already covered some of its changes, so its open status alone is not grounds for counting all of that work as still outstanding.

## <span id="november-23-full-intent-candidate-responses" class="project-doc-anchor" aria-hidden="true"></span><span id="november-23-original-responses-for-intent-candidates-retained" class="project-doc-anchor" aria-hidden="true"></span>November 23: Original responses for intent candidates retained {#_11月23日-意图候选原答保留}

New intent candidates in open tabletop role-playing retain the full original response returned by the model and the editable draft, rather than just the first 120,000 characters. Existing candidates retain their original bytes and hash. Invalid long responses are still retained for review. Restoring after a refresh does not resend the request, and manual clarification does not change the model’s original draft. Restoring the full content from a backup does not grant permission to execute it: semantic parsing, rule checks, and author confirmation are still required. Based on #571. The follow-up for full semantic intent, #574, has yet to be merged and does not count toward completion of this item.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-draft-deletion-and-the-works-library" class="project-doc-anchor" aria-hidden="true"></span>November 19: Draft deletion and the works library {#_11月19日-草稿删除与作品库}

The tabletop RPG and AVG libraries now offer deletion with confirmation. For text adventures, only production drafts that have not yet been executed can be deleted. Back up first and verify the target: deletion cannot be undone once confirmed. The original world, the original novel, and other works will not be deleted. Deletion is denied if the target has already been executed, its version has changed, or it does not belong to the expected record. Refreshing does not bypass these checks. Based on #466.

The TTRPG library groups the create and search controls and trial prompts in the tools area, giving examples and works more prominence. Help expands on demand, and controls remain usable on narrow screens. Production, version freezing, saves, and confirmation before starting play are unchanged. Based on #475.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

When you create a follow-up game from an earlier game, the new game inherits the parent game’s workspace and world group. Different groups cannot be mixed. Repeated or concurrent confirmations create only one valid child save, and if saving the initial event fails, the entire operation is rolled back. Wait for save confirmation before leaving the game. The button remains disabled while saving. Resuming production after a pause retains previously completed results; earlier requests are not resent on resume. Based on [#326](https://github.com/yuanbw2025/storyforge/pull/326), [#320](https://github.com/yuanbw2025/storyforge/pull/320), and [#429](https://github.com/yuanbw2025/storyforge/pull/429).


> Preview: Creation, rules adjudication, AI game mastering, and saving are already supported. The full multiplayer experience is not yet finalized, and public online multiplayer has not been deployed.
