---
productId: upper.ttrpg
status: preview
lastVerified: 2026-12-02
---

# TTRPGs and AI game mastering

For your first campaign, follow the [complete TTRPG walkthrough](/en/guides/ttrpg-first-campaign): rules/seats, production review, publication, actions and continuation.

## Take and verify the first turn

Define rules, host and seats during direction. At the table, verify the player character and its knowledge, then describe **goal + method + target**: “Inspect the warehouse lock for recent tampering; observe without breaking in.” Do not submit “the investigation succeeds” as an accomplished outcome.

Answer clarification with missing targets, resources or assumptions. Review proposed intent, allowed action and cost before confirming through the UI. Inspect narration, rule judgment and effects, then check actual character/items/rules state. Planning suggestions are not events that already occurred in the session.

Resume through **Sessions and continuation**, selecting the original record and checking role/seat, instead of creating another campaign. After cancellation or timeout, inspect the original turn and receipt: do not repeat settled actions; investigate unknown results first. Troubleshoot narration audio separately rather than deleting a session.


## Start a first campaign session

1. Create in the TTRPG library and select a sealed world; planning can precede selection but a world draft is not a formal source.

2. Complete campaign vision, rules/house rules, host/seats, character creation, structure, information/consensus and media plan. Define secrets, hosting and player characters before plan consultation.

3. Confirm/start production and inspect campaign/scenes, character sheets and maps/handbooks. Review candidates, resolve missing items and complete Check and playtest.

4. Preserve an eligible version under Release, then Play → Tabletop. Verify session/seat, enter the turn’s action and inspect adjudication/effects; free description is not automatic success.

5. Inspect state under Characters, items and rules/Tabletop and maps and resume through Sessions. Check the original turn after service failure rather than resending unknown actions.

6. An Online room page does not establish public multiplayer availability. Audio/local generation depends on device and enabled capabilities. Preserve the session and follow current limits when unavailable.

At each step inspect the actual result and save state. Candidates, formal content, releases and player saves remain distinct; recovery and experimental limits are documented below.


## Room operations and timeout recovery

After a failed room operation, inspect its original operation and current state. Cancellation and timeout apply through response-body reading. Definitively rejected commands release waiting while retaining author drafts. Unknown-result operations keep their receipts for inspection before the next action. Existing saves are checked against their original seats and player authorization, and runtime media follow the current viewer and instance. See [PR #256](https://github.com/yuanbw2025/storyforge/pull/256).

## Try an existing campaign

Open TTRPG → Library / Play (跑团 → 作品库 / 游玩) and select Fog Harbor: The Last Lamp (雾港：最后一盏灯). AI game-master experiences require a working model configuration. Do not confuse this with the no-API Fog Harbor: The Lost-Tide Bells (雾港：失潮钟声).

Check the work's requirements, start a session, and follow the host's prompts. After pausing, find progress under Sessions and resume (团局与续团).

## Create a campaign

1. Create or select a work in the library and open Production (制作台).
2. Configure world/instructions, campaign vision, rules/house rules, host/seats, character-creation policy, plot structure, information/consensus, and media plans.
3. Optionally organize candidates through Planning conversation (方案会谈); review and confirm the production plan.
4. Start Production flow (制作流程), checking campaign/scenes, character sheets, maps, and handbooks.
5. Resolve blocking issues under Checks and playtest (检查与试玩), then open Publishing and versions (发布与版本).
6. Play from a definite product version using the tabletop, character inventory, and session records.

## Open TTRPG trial and narration

In the development-preview library, enable Open TTRPG trial (启用开放跑团试用（实验性）), then choose New open TTRPG (preview) (新建开放跑团（预览）). This preference is saved only in the current browser. Existing scripted works and saves remain.

1. Review the frozen world, goals, rules, and budget in the production workspace. Use author design and consultation to prepare requirements. Saving a draft does not generate content; explicitly start after reviewing the plan.
2. Review campaign, character, and situation candidates, freeze a release, and start a session. Shared facts, clue sharing, Oracle, and action consequences retain their authorization and confirmation steps. Host, companion, and player knowledge stay separate.
3. After interruption, inspect session records and pending results, then use recovery for the original run. Do not repeatedly resend unknown-result calls or edit saves to bypass settlement.
4. Use Narration preview and selection (旁白试听与选择) before starting to audition voices and adjust speed. Newly generated narration uses the selected voice; existing audio retains its original voice, with playback speed adjustable separately. Generated tracks still require listening and confirmation; playing is not adoption.

Local Qwen synthesis requires an Apple Silicon Mac with its runtime configured; it does not establish local generation on every device. More than 30 effective turns, independent full human play, and listening quality still require acceptance. Public online multiplayer remains unavailable. Source: [PR #196](https://github.com/yuanbw2025/storyforge/pull/196).

## Rules, secrets, and saves

The system distinguishes information available to the host, players, and NPCs. Adjudication and effects are recorded in events and saves. Authors must still check secret distribution and whether rulings match the group's agreement.

An Online room page does not mean public multiplayer is available. Complete media, field-by-field output editing, and multiplayer services still have boundaries.

Continue: [Sealing and release](/en/concepts/versions) · [Model configuration](/en/getting-started/model-config).

## November 25: complete semantic intent and clarification

Open-TTRPG goals, methods, outcomes, target references, resources and assumptions retain tails beyond old text/count caps; clarification is no longer limited to 2,000 characters. Duplicate references, unknown fields, wrong types and invalid rules are still rejected. Full descriptions grant no execution authority: review candidates/permitted actions and explicitly confirm. Original-response, recovery and single-dispatch rules remain. Based on #645. PR #574 is still open but other commits cover parts of it, so open status is not a complete missing-feature list.

## November 23: full intent-candidate responses

New open-TTRPG intent candidates retain complete returned original/editable text instead of only the first 120k characters. Historical bytes/hashes stay unchanged. Invalid long replies remain reviewable, reload does not redispatch, and manual clarification preserves the model original. Restoring full backup content grants no execution authority; semantic parsing, rules and author confirmation still apply. Based on #571; broader semantic-intent follow-up #574 remains unmerged and is not counted here.

## November 19: draft deletion and libraries

TTRPG and AVG libraries provide confirmed deletion; text-adventure production permits deletion only of unexecuted drafts. Back up and check the target first: confirmation is irreversible. Original worlds/novels and other works are retained. Executed, changed or out-of-scope targets are rejected; refreshing does not bypass those checks. Based on #466.

TTRPG library creation, search and trial controls are compact, keeping works/examples visible. Help expands on demand and narrow screens retain controls. Production, frozen versions, saves and start confirmation are unchanged. Based on #475.

## November 13: saving, recovery and usage checks

A continuation session inherits its parent campaign's workspace and world group; different groups cannot be mixed. Repeated/concurrent confirmation creates one valid child save, and failure to save initial events rolls back the operation. Wait for save confirmation before leaving; the leave action stays unavailable during saving. Resuming paused production retains completed results rather than resending old requests. Sources: [#326](https://github.com/yuanbw2025/storyforge/pull/326), [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#429](https://github.com/yuanbw2025/storyforge/pull/429).


> Preview: production, rule adjudication, AI hosting, and saves exist. The complete multiplayer experience is unfinished; public online multiplayer is not deployed.
