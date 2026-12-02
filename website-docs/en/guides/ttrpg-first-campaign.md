# Make and play your first TTRPG campaign

Screenshots were captured in the actual local app on 2 December 2026, using an isolated fictional workspace and bundled games. The UI shown is Simplified Chinese; captions identify the controls. Click an image for full size. Author forms, preflight checks and bundled player sessions are labeled separately. Model endpoint information is redacted where shown.

This tutorial takes your own world through campaign planning, production review, publication, a first action and session continuation. **TTRPG is currently a preview.** Start with a short campaign and a clear objective before expanding. To try an existing adventure first, choose one in the library and read the [examples guide](/en/guides/examples); its progress is separate from your authored campaign.

## What you will make

Our **sample author input**, not a bundled module, is “investigate why the harbor warehouse lights went out.” The player is a night watch officer who knows the warehouse keeper. Within one night, discover the cause and choose between repairing the light and evacuating people first. Prepare the harbor, warehouse, keeper and blackout background; a complete world history is unnecessary.

You should finish with four kinds of records: a saved production plan, a checked campaign release, an actual session and progress you can reopen. Ideas discussed in chat do not automatically become campaign facts. Editing a plan does not alter a published release.

## 1. Prepare the source, model and backup

1. In **World Engine → My worlds**, review characters, locations and rules. If starting with a novel, explicitly derive a world draft and inspect it first; the original novel remains independently maintained.
2. Under **Versions and sealing**, seal the version for this campaign and note its name and version. A world draft permits planning, but not formal production.
3. Configure the text model and task routing in [model settings](/en/getting-started/model-config). AI production, AI game mastering and open-mode requests may cost money. A supplied no-API example does not make your own campaign model-free.
4. Download a [complete backup](/en/guides/backup-restore). Local saving, publishing a game and saving a backup file are separate operations.

[![In Versions and sealing, freeze a revision and publish its world version, then hand it to a product on the right. This has not produced a game.](/images/tutorials/interactive/shared-world-release.webp)](/images/tutorials/interactive/shared-world-release.webp)

*Figure 1: In Versions and sealing, freeze a revision and publish its world version, then hand it to a product on the right. This has not produced a game.*

## 2. Create a campaign and select the exact world

Open **TTRPG → Library**, choose **New campaign** and enter its name. On the **World Engine** page, select the sealed version and inspect the resources this campaign may read. Resolve missing required characters or locations first.

You can also hand the sealed version to TTRPG from the world page and select it in the source page. Selecting it creates a campaign draft; continue that draft in Workbench rather than creating a duplicate.

Use the ordinary campaign route for your first attempt. **New open TTRPG (preview)** is a separate experimental route, not a way to reveal more buttons. Ordinary and open campaigns use different rule-pack, production and runtime paths; do not mix their formats.

**Checkpoint:** the selected campaign is your new record, and the source is the exact sealed version—not a similarly named world draft or another work’s record.

[![In Library, use New campaign (新建战役), or Continue production (继续制作) for an existing draft. The open-trial switch is separate.](/images/tutorials/interactive/ttrpg-library.webp)](/images/tutorials/interactive/ttrpg-library.webp)

*Figure 2: In Library, use New campaign (新建战役), or Continue production (继续制作) for an existing draft. The open-trial switch is separate.*


[![Verify world name/version on the source page, choose Select this version (选择此版本), then enter Workbench.](/images/tutorials/interactive/ttrpg-world-selection.webp)](/images/tutorials/interactive/ttrpg-world-selection.webp)

*Figure 3: Verify world name/version on the source page, choose Select this version (选择此版本), then enter Workbench.*

## 3. Save the production plan page by page

In **Workbench**, complete the pages below. These examples keep scope manageable; they do not guarantee acceptable content from one model request.

1. **Campaign vision:** One night investigating the blackout, emphasizing investigation and negotiation, with leads after failure. Check before saving: Player identity, opening location and objective.

[![Fill opening objective and player identity in Campaign vision. Save production plan (保存制作方案) saves configuration.](/images/tutorials/interactive/ttrpg-vision.webp)](/images/tutorials/interactive/ttrpg-vision.webp)

*Figure 4: Fill opening objective and player identity in Campaign vision. Save production plan (保存制作方案) saves configuration.*


2. **Rules and house rules:** A suitable rule set offered by the UI; initially keep default house rules. Check before saving: Checks, resources and advancement come from the selected rules, not invented prose.

[![Choose Base rules (基础规则) here; house-rule changes have their own whitelist. Keep defaults for a first attempt.](/images/tutorials/interactive/ttrpg-rules.webp)](/images/tutorials/interactive/ttrpg-rules.webp)

*Figure 5: Choose Base rules (基础规则) here; house-rule changes have their own whitelist. Keep defaults for a first attempt.*


3. **Host and seats:** AI GM, human GM or hybrid host, plus actual player seats. Check before saving: Which seats are human or AI and who controls each character.

[![In Host and seats (主持与席位), choose the host and inspect each human/AI seat, character source and private goal.](/images/tutorials/interactive/ttrpg-seats.webp)](/images/tutorials/interactive/ttrpg-seats.webp)

*Figure 6: In Host and seats (主持与席位), choose the host and inspect each human/AI seat, character source and private goal.*


4. **Character creation:** An applicable world template, quick sheet, manual sheet or AI-generated sheet. Check before saving: Stats, skills and equipment match the rules, beyond the character biography.

5. **Story structure:** A short structure with investigation, conflict and closure. Check before saving: Open play still needs purpose and bounded content.

6. **Information and consensus:** Secrets, hidden-roll agreements, content boundaries and pause conditions. Check before saving: GM-only truth is not distributed to every character.

7. **Media plan:** Decide whether maps, handbooks and audio are needed; use authorized assets. Check before saving: Actual availability, rights and audience; planned assets are not completed assets.

If you need help organizing the plan, use **Plan consultation**, compare suggestions, then revise the form. At **Confirm production plan**, review and **Save production plan**, then generate or compare the review plan as prompted.

**Saving configuration, saving a review plan and starting production are separate actions.** After configuration changes, the old review plan remains old. If configuration is marked changed, update the plan before starting.

[![The confirmation page summarizes rules, seats, story and media. Review rights/boundaries, save, then generate/update the review plan.](/images/tutorials/interactive/ttrpg-plan-confirmation.webp)](/images/tutorials/interactive/ttrpg-plan-confirmation.webp)

*Figure 7: The confirmation page summarizes rules, seats, story and media. Review rights/boundaries, save, then generate/update the review plan.*

## 4. Start explicitly and inspect actual outputs

1. In **Production workflow**, check the plan, reading scope, model, scale and budget. Complete the required authorization and explicitly start. Consultation or browsing does not authorize the entire production run.
2. Inspect tasks and items waiting for author action. Open the actual text or data before confirming a candidate; a green task list is insufficient.
3. Under **Campaign and scenes**, check the opening, actionable objectives, location transitions and progression after failure. In our example: why can the officer enter the warehouse, what can they investigate first, and what remains possible after failed negotiation?
4. Under **Character sheets**, check seats, identities, stats and resources. Inspect actual media and audience restrictions in **Maps and handbooks** and **Asset management**.
5. Resolve current-version omissions in **Check and playtest**. After changing rules, characters or scenes, recheck affected content before publication.

On model failure, preserve the original task and candidates. Identify whether it needs author revision, configuration, budget or continuation. For unknown results, inspect the original run first instead of repeatedly creating campaigns or resubmitting the same request.

## 5. Publish, then enter your session

In **Release and versions**, inspect checks and publication requirements, then publish explicitly once eligible. Publication freezes this campaign’s content. Later edits create new production/release versions; do not overwrite a release to change player progress.

Open **Play → TTRPG tabletop**, select that release and create or enter a session as prompted. Verify your controlled seat and character. Before play, review rules, initial state and information boundaries. Library entries, production versions, sessions and progress are separate records; entering another session is not resuming the original.

An **Online room** page does not establish public multiplayer availability. Public deployment remains limited; use the local session route actually available.

[![Pre-session character selection in the bundled Mist Harbor TTRPG. This is an existing game, not a production result for the tutorial draft.](/images/tutorials/interactive/ttrpg-session-zero.webp)](/images/tutorials/interactive/ttrpg-session-zero.webp)

*Figure 8: Pre-session character selection in the bundled Mist Harbor TTRPG. This is an existing game, not a production result for the tutorial draft.*


[![The same bundled adventure’s Session agreements (开团约定). Read boundaries/AI authorization before starting; AI hosting has not been authorized in this image.](/images/tutorials/interactive/ttrpg-consensus.webp)](/images/tutorials/interactive/ttrpg-consensus.webp)

*Figure 9: The same bundled adventure’s Session agreements (开团约定). Read boundaries/AI authorization before starting; AI hosting has not been authorized in this image.*

## 6. Complete a real first action

Do not write “I have already found the culprit.” Try:

> I want to inspect the warehouse lock for fresh scratches, observing before breaking in. If a tool is needed, check whether I have it first.

This specifies **goal, method, target and limits**. Then follow the current mode:

1. Answer clarification with missing targets, methods or resources.
2. Review proposed intent, risk or pending actions. Confirm or reject after checking meaning and cost. Ordinary and open campaigns may present different controls.
3. Inspect actual rule adjudication, rolls/results, resource changes and narration. If the AI says you received a key, actual inventory/events must support that outcome.
4. Check state under **Characters, items and rules** and **Tabletop and maps**. A character may use knowledge it actually received, not GM-only truth.
5. Take another legal action and verify that the previous turn’s changes persisted.

## 7. Stop and resume the original progress

Wait for hosting to finish, or use the provided stop control. Find the original session under **Sessions and continuation** and preserve progress through its save controls. Leave, reopen the same record and check scene, character, inventory and known clues.

If loading requires the current hosting turn to finish, resolve it first; do not load and submit new actions simultaneously. After timeout, inspect whether the original action settled. Do not resubmit a settled action; resolve unknown requests through the original recovery path. Preserve the original session when selecting a newer release: a new version does not guarantee compatible continuation.

## Try open TTRPG through its own route

1. In the library, enable **Open TTRPG trial (experimental)**, then choose **New open TTRPG (preview)**. The switch is saved only in this browser.
2. Save the work first. Prepare its open rule pack under **Rules and house rules**, inspect a built-in rule preview or imported rule file, and confirm use. Do not substitute an ordinary campaign’s old-format rule pack.
3. Save and review the plan, then authorize production separately. When paused for source facts or character attributes, inspect facts, knowledge audiences and complete sheets individually. Checkbox edits remain a page draft until **Continue production with corrections** submits them.
4. Complete your checks, publication and session setup. Try a natural-language action beyond fixed buttons, checking clarification, approval, adjudication and persistence into the next turn.
5. For narration, actually listen in **Narration audition and selection** before adoption. Audio failure is not a reason to delete a session. Local Qwen voice requires suitable prepared hardware and services; do not assume every computer provides it.

An open preview, one short session and a real run of more than 30 turns are distinct evidence. Enabling the trial does not complete long-session, voice-quality or public-multiplayer acceptance.

## When something blocks progress

| Symptom | Check and resolve |
| --- | --- |
| Planning works but starting does not | Sealed world, source gaps, rules, author confirmations and budget |
| Configuration changed but review did not | Save and update the review plan before starting |
| Biography exists but no playable character | Character-creation policy, rule mapping, seat and actual sheet |
| Narration says success but state is unchanged | Actual action, adjudication and events; do not edit saves to award rewards |
| Interrupted request has uncertain cost or settlement | Preserve the run and inspect status/recovery before retrying |
| Audio or multiplayer unavailable | Check device, services and deployment separately; preserve text and session |

**Completion checklist:** identify the source version; save and explicitly start the plan; inspect outputs; locate your release; complete at least one adjudicated action; leave and resume the original session. See the [TTRPG overview](/en/features/interactive/ttrpg) for current capabilities and history.
