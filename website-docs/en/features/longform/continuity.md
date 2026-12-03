# Longform: continuity, post-chapter review, and revision

## Practice: revise chapter one and safely continue chapter two

1. Retain a complete backup or recoverable version and identify the changed fact: “Move custody of the key from An to Lin.”
2. Edit chapter one and verify saving. Editing an unadopted candidate does not change formal prose.
3. Under **Revision impact → Chapter revision and impact checks**, inspect related chapter-two outline/detail, state, items, facts, foreshadowing and summaries.
4. Correct content that truly depends on custody of the key; preserve unrelated material. Reassess stale reports or evidence rather than relying on an old clean result.
5. Before generating chapter two, check that current sources include revised prose and confirmed records. Try a small continuation and inspect it before proceeding.

Not every dependency needs regeneration. Make accurate manual corrections where appropriate and review model suggestions. See the [state/items/timeline/cultivation walkthrough](/en/guides/longform-tools) for individual tools.


## When a continuity report cannot locate a quote uniquely

Check a report against the cited chapter prose. A quote occurring more than once, including overlapping repetitions, cannot establish a unique evidence span. Use a longer verbatim sentence containing a name, number or surrounding context; if it remains ambiguous, do not adopt that issue conclusion. [PR #246](https://github.com/yuanbw2025/storyforge/pull/246) strengthens this evidence check and binds source-reading capabilities to the original scope, policy and resource identity. It does not automatically edit prose or establish acceptance of literary quality.

## Post-chapter review: save selections before confirming writes

Open post-chapter review, check each candidate against the prose, and select only what should be written this time. Wait for confirmation that candidates and saved selections can recover after reload before leaving. Unsaved selections pause confirmation: retry saving the selection, or explicitly discard the unsaved selection and select again. Unchecked rows are not written. The original model response remains available for inspection; malformed output is not adopted by guessing row positions. If the source changed, inspect the current chapter and candidate; no hidden model resend occurs.


Longform continuity combines original prose, confirmed facts, summaries, and retrieval. Models can still miss or misinterpret details, so each chapter needs author review.

## After a chapter

Check proposed changes to relationships and states, inventory, event timing, foreshadowing, facts, and plot/subplot progress. Confirm only content supported by the prose that should guide future writing.

A character's guess is not necessarily an objective fact; a secret known to the author is not necessarily known to every character.

## How the tools fit together

| Tool | What to check |
| --- | --- |
| Foreshadowing board | Setup, responses, payoff, and chapter links |
| Fact library and knowledge | Evidence, who knows what, abnormal or stale records |
| States and inventory | Continuity of character states, acquisition, and consumption |
| Story timeline | Chronological order of plot events |
| Plots and progress | Whether the chapter advances established storylines |
| Revision and impact checks | Which future plans and records an edit affects |

## Recovering malformed state fields

The step-mode stability repair now merged into main identifies malformed state cards in the prose editor while keeping manual editing and saving available. Related generation pauses to avoid writing with incomplete state; damaged records are not cleared or rewritten automatically. See [development status](/en/updates/development-status) for mainline and release availability.

1. Choose “Repair state fields” to open “States and inventory”.
2. Optionally export the original fields before opening the affected card.
3. Enter each field name and text value. Explicitly remove unwanted malformed items. The original-content editor is available when the underlying format needs inspection.
4. Save the repair. Validation or storage failure preserves the original record and current input so it can be corrected and retried.
5. Reload to confirm persistence, then return to prose generation.

If another window has changed the card, the older repair is rejected. Keep your input and reopen the card to compare the new state before proceeding. Use [backup and restore](/en/guides/backup-restore) for complete backups; a state-text export is not a full backup.

## Save candidate edits before reloading

A prose candidate can be saved with “Save candidate edits” before reloading or editing further. Saving updates the candidate only; changing formal prose still requires explicit adoption. Switching steps first attempts to save candidate edits; failure blocks navigation and retains the input. Before a direct reload or close, confirm that the candidate has been saved and has not yet been adopted. On narrow screens, the prose toolbar scrolls with the page so candidate save and adoption controls remain reachable.

Clearing a candidate keeps its editor available for new input. A blank candidate cannot be saved or adopted. Candidate draft saving and state repair merged into main with [PR #215](https://github.com/yuanbw2025/storyforge/pull/215). See [version compatibility](/en/updates/compatibility) for installer availability.

## Revising an early chapter

1. Save a version or complete backup.
2. Edit the prose and confirm it actually saved.
3. Check whether old summaries, facts, or reviews are stale.
4. Read the impact list; decide individually how to adjust later plans, foreshadowing, and settings.
5. Update affected content before generating the next chapter.

One revision does not automatically rewrite the whole novel. Confirmed history, current candidates, and future plans must be handled separately.

## When AI misses an earlier detail

Check whether the detail belongs to this work, is confirmed, precedes this chapter, and still has valid prose/summary evidence. Inspect the current generation's sources; explicitly mention the relevant event in this round's requirements if needed.

Repeated generation may not fix an omission and adds cost. Submit the issue and relevant chapters as [feedback](/en/feedback/bug).

For checking memory files on disk, see the [local memory workspace](/en/features/memory-workspace).

## November 27 follow-up: complete review content and automatic output

Prose review and consistency Fast/Deep Audit remove remaining text-length and issue-count quotas, retaining complete valid results. Automatic output in shared requests follows actual service capability. #695 additionally removes old API output settings and remaining limits on long prose-copilot instructions and whole-chapter quality review/recheck lengths and counts, retaining complete long reports for saving and recovery. More output does not prove correct conclusions: inspect sources, quotations and proposed edits before deciding what to adopt. Physical-window, permission, version and original-response recovery checks remain. Based on #681/#695; new tasks and historical frozen contracts are checked separately. See [usage](/en/guides/token-cost) for cost.


## November 27: consistency review retains actual connection capacity

Explicit consistency review retains service-address/prepared-capacity evidence from the current model configuration, using one snapshot for input assembly and dispatch. Custom/local connections no longer fall back to a small unknown-model window merely because the address was lost. Truly insufficient windows still reject full material. Check connection, material and errors; failed/interrupted requests are not automatically resent. Authors still assess review reports. Based on #672.

## November 25: post-chapter processing and full handoff

New organization/memory tasks size input/output from chapter material and actual model capacity. Valid states, reconciliations and citations retain full results; direct handoff no longer takes only six citations, and summaries scale with information. Check authorization and usage; explicit finite budgets may still block a task before dispatch. New tasks use V2, while historical tasks restore under their frozen identities. Adoption, version and no-resend rules remain. Based on #595/#598.

## November 19: inventory/timeline adoption stalls

A shared digest-ordering path that could leave inventory or story-timeline adoption waiting indefinitely is fixed. Atomic writes/rollback, source checks and author confirmation remain. For unknown outcomes, inspect the original task's candidate and receipt rather than dispatching another model request over the evidence. This does not establish one cause for every historical stall. Based on #498.

## November 13: saving, recovery and usage checks

Re-saving chapter reconciliation no longer appends entries already synchronized to the outline. Reload to continue remaining choices; changed prose, outline or report requires another review. Consistency citations are checked against original content, position and source; repeated or untraceable quotations cannot confirm a finding. Recovered character/setting/inventory adoption uses the existing candidate and saved receipt. Changed sources pause for review instead of resending an old request. Sources: [#374](https://github.com/yuanbw2025/storyforge/pull/374), [#385](https://github.com/yuanbw2025/storyforge/pull/385), [#405](https://github.com/yuanbw2025/storyforge/pull/405).
