<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="longform-continuity-post-chapter-review-and-revision" class="project-doc-anchor" aria-hidden="true"></span><span id="long-fiction-continuity-post-chapter-organization-and-revision" class="project-doc-anchor" aria-hidden="true"></span>Long fiction: Continuity, post-chapter organization, and revision {#长篇-连续性、章后整理与改稿}

## <span id="practice-revise-chapter-one-and-safely-continue-chapter-two" class="project-doc-anchor" aria-hidden="true"></span><span id="walkthrough-how-to-continue-with-chapter-two-safely-after-editing-chapter-one" class="project-doc-anchor" aria-hidden="true"></span>Walkthrough: How to continue with chapter two safely after editing chapter one {#实操-修改第一章后-怎样安全继续第二章}

1. First, keep a full backup or a version you can revert to, and write down the fact you want to change, for example: “The key is in A Ning’s keeping; change it so that Lin Zhou keeps it.”
2. Open Chapter 1, make the edit, and confirm the save. If you only edit the candidate without accepting it, the official chapter text remains unchanged.
3. Go to “Revision Impact → Chapter Revisions and Impact Checks” to see the issues related to this edit. Check them one by one against Chapter 2’s outline, detailed outline, character states, items, facts, foreshadowing, and summary.
4. Start by updating the parts that actually depend on who keeps the key, leaving unrelated parts intact. If you see an outdated report or old evidence, check again. Don’t skip a check just because the old report found no issues.
5. Before generating Chapter 2, check the sources for this run and confirm that they reference the revised chapter text and confirmed records. Start by continuing the story in a small section, then read the result before proceeding with the full chapter.

Not every linked item needs to be regenerated. If you can correct an item accurately by hand, do that first. Treat model suggestions only as material for review. For each operation in the post-chapter tools, see [Status, items, timeline, and cultivation](/en/guides/longform-tools).


## <span id="when-a-continuity-report-cannot-locate-a-quote-uniquely" class="project-doc-anchor" aria-hidden="true"></span><span id="the-quotation-in-the-continuity-report-cannot-be-traced-to-a-unique-location" class="project-doc-anchor" aria-hidden="true"></span>The quotation in the continuity report cannot be traced to a unique location {#连续性报告的引文无法唯一定位}

When checking the report, go back to the original text of the chapter cited. If the same quotation occurs more than once, including in overlapping occurrences, it cannot serve as uniquely identifiable evidence. Use a more complete sentence from the original that includes a character name, a number, or nearby context. If you still can’t pinpoint a unique occurrence, don’t adopt that finding. [PR #246](https://github.com/yuanbw2025/storyforge/pull/246) strengthened this kind of evidence validation and tied the ability to read a source to its original scope, policy, and resource identity. It doesn’t automatically edit the manuscript or mean that the literary quality of the long fiction has been signed off on.

## <span id="post-chapter-review-save-selections-before-confirming-writes" class="project-doc-anchor" aria-hidden="true"></span><span id="post-chapter-wrap-up-save-your-choices-first-then-confirm-the-write" class="project-doc-anchor" aria-hidden="true"></span>Post-chapter wrap-up: save your choices first, then confirm the write {#章后整理-先保存选择-再确认写入}

Open Post-Chapter Review, check the supporting passages in the chapter for each candidate, and select only the items you want to write in this time. Before leaving, wait until you see “Candidates and saved selections can be restored after refreshing.” If you’re told your selections haven’t been saved yet, confirmation of the write will be paused. Choose “Retry saving selections” first, or explicitly discard the unsaved selections before selecting again. Unchecked rows won’t be written, and the original model response remains available for review. Incorrectly formatted items aren’t automatically accepted by guessing row numbers. If the source has changed, review the current chapter and candidates first; the model request won’t be resent behind the scenes.


Continuity in long fiction is maintained using the original text, confirmed facts, summaries, and retrieval together. The model may still miss or misinterpret details, so the author needs to review every chapter.

## <span id="after-a-chapter" class="project-doc-anchor" aria-hidden="true"></span><span id="after-finishing-a-chapter" class="project-doc-anchor" aria-hidden="true"></span>After finishing a chapter {#写完一章之后}

Review the candidates proposed during the post-chapter wrap-up: character relationships and states, item changes, event timing, foreshadowing, facts, and progress on main plots and subplots. Confirm only what is supported by the manuscript text and should guide future writing.

A character’s suspicions are not necessarily objective facts, and a secret known to the author is not necessarily known to every character.

## <span id="how-the-tools-fit-together" class="project-doc-anchor" aria-hidden="true"></span><span id="how-the-tools-work-together" class="project-doc-anchor" aria-hidden="true"></span>How the tools work together {#各工具怎样配合}

| Tool | What to check |
| --- | --- |
| Foreshadowing board | Whether setups have been planted, followed up on, and paid off; whether the linked chapters are correct |
| Fact base and character knowledge | Evidence for facts, what characters know, and anomalous or outdated records |
| State table and inventory | Continuity of character states and of item acquisition and consumption |
| Story timeline | Chronological order of plot events |
| Main plots, subplots, and progress | Whether the current chapter advances established storylines |
| Revisions and impact check | Which future plans and reference materials the changes affect |

## <span id="recovering-malformed-state-fields" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-recover-when-a-state-field-is-invalid" class="project-doc-anchor" aria-hidden="true"></span>How to recover when a state field is invalid {#状态字段异常时如何恢复}

The step-by-step stability fixes merged into the main branch flag anomalous state cards on the manuscript page. You can still edit and save the manuscript manually. Related generation is paused first to avoid continuing without accounting for the affected state; anomalous records are not automatically cleared or rewritten. See the [development log](/en/updates/development-status) for the current status of the main branch and releases.

1. Click “Repair State Fields” to open “State and Items”.
2. You can first select “Export Original Fields” to keep a copy, then expand the card that needs repair.
3. Enter the field name and text value for each entry. You can explicitly remove any invalid entries you don’t need. Use “Edit Original Content” if you need to check the original format.
4. Click “Save Repairs”. If validation or writing fails, the original record and your current input are retained. Make the necessary corrections and try again.
5. Refresh to confirm that the fields are still there, then return to the main text to continue generating.

If another window has already changed the same card, the outdated fix will be rejected. Keep your current input, then reopen the card and compare it with the new state to avoid overwriting someone else’s changes. Full backups are still available under [Backup and Restore](/en/guides/backup-restore); a text export of the state is no substitute for a full backup.

## <span id="save-candidate-edits-before-reloading" class="project-doc-anchor" aria-hidden="true"></span><span id="save-the-proposed-changes-before-refreshing" class="project-doc-anchor" aria-hidden="true"></span>Save the proposed changes before refreshing {#保存候选修改后再刷新}

For a main-text candidate, you can select “Save candidate changes” before refreshing or continuing to edit. Saving updates only the candidate; to make it the official text, you still need to explicitly select “Adopt”. When you switch steps, StoryForge tries to save your candidate changes. If saving fails, you’ll stay on the current step and your input will remain available. Before refreshing or closing the page directly, check for “Candidate saved, not yet adopted”. On narrow phone screens, the main-text toolbar scrolls with the page. You can scroll to the candidate area to save and adopt it, then return to the main text to save it.

You can enter content again after clearing a candidate. A blank candidate cannot be saved or accepted. Candidate saving and the state fix were merged into the main branch in [PR #215](https://github.com/yuanbw2025/storyforge/pull/215). For the installer packages covered, see the [version compatibility notes](/en/updates/compatibility).

## <span id="revising-an-early-chapter" class="project-doc-anchor" aria-hidden="true"></span><span id="recommended-order-for-revising-early-chapters" class="project-doc-anchor" aria-hidden="true"></span>Recommended order for revising early chapters {#修改早期章节的推荐顺序}

1. Save a version or a full backup.
2. Edit the body text and check what was actually saved.
3. Check whether earlier summaries, facts, or editorial reviews are out of date.
4. Read the list of impacts and decide, item by item, how to adjust later chapter outlines, foreshadowing, and setting details.
5. Update what needs attention, then continue by generating the next chapter.

The system won’t automatically rewrite the entire novel after a single revision. Confirmed story history, current candidates, and future plans must be handled separately.

## <span id="when-ai-misses-an-earlier-detail" class="project-doc-anchor" aria-hidden="true"></span><span id="when-the-ai-forgets-earlier-details" class="project-doc-anchor" aria-hidden="true"></span>When the AI forgets earlier details {#ai-没想起早期细节时}

First check whether the detail appears in the current work, has been confirmed, and belongs before this chapter, and whether the original text and its summary are still valid. Review what this generation was based on and, if needed, explicitly mention the relevant event in your instructions for this round.

Generating again may not fill in what’s missing and will increase costs. Gather the issues and the relevant chapters and submit them via [Feedback](/en/feedback/bug).

For instructions on how to check the memory files on disk, see [Local Memory Workspace](/en/features/memory-workspace).

## <span id="november-27-follow-up-complete-review-content-and-automatic-output" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-addition-full-editorial-review-content-and-automatic-output" class="project-doc-anchor" aria-hidden="true"></span>November 27 addition: Full editorial review content and automatic output {#_11月27日追加-完整审校内容与自动输出}

Manuscript review and fast and deep consistency audits no longer impose the remaining limits on text length and the number of issues, and retain all valid results. Automatic output for shared requests follows the service’s actual capabilities. #695 also removes the legacy API output settings and the remaining length and item-count caps on long manuscript copilot requests and on full-chapter quality editing and re-review. Full-length reports continue to be saved and restored. More output does not make the conclusions correct: verify sources, citations, and suggested edits one by one before the author decides what to adopt. Checks of the actual context window, permissions, versions, and original-response recovery remain in place. Based on #681 and #695. Check new tasks and previously frozen contracts separately. For costs, see the [usage guide](/en/guides/token-cost).


## <span id="november-27-consistency-review-retains-actual-connection-capacity" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-consistency-review-continues-to-use-actual-connection-capacity" class="project-doc-anchor" aria-hidden="true"></span>November 27: Consistency review continues to use actual connection capacity {#_11月27日-一致性审校沿用实际连接容量}

An explicit consistency review retains the service address and the capacity evidence already prepared in the current model configuration. The input assembly and the final request use the same snapshot. Custom or local connections do not fall back to the small context window used for unknown models just because the address is missing. The request is still rejected if the context window really is too small to fit all the material. Check the actual connection, material and error first. Requests that result in errors or interruptions are not automatically resent. The author must still assess the review report. Based on #672.

## <span id="november-25-post-chapter-processing-and-full-handoff" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-post-chapter-wrap-up-and-full-handoff" class="project-doc-anchor" aria-hidden="true"></span>November 25: Post-chapter wrap-up and full handoff {#_11月25日-章后整理与完整交接}

The new post-chapter organization and memory tasks structure their inputs and outputs around the chapter material and the model’s actual capabilities. Status, reconciliation, and verified quotations retain their full results. Direct handoffs are no longer limited to the first six entries, and summaries scale with the amount of information. Author authorization and actual usage are checked first; an explicitly limited budget can still prevent a task from starting. New tasks use V2. Existing tasks are read and resumed using their original frozen identities. The rules for adoption, versioning, and not resending unknown requests remain in place. Based on #595/#598.

## <span id="november-19-inventory-timeline-adoption-stalls" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-item-and-timeline-adoption-interrupted" class="project-doc-anchor" aria-hidden="true"></span>November 19: Item and timeline adoption interrupted {#_11月19日-物品与年表采纳中断}

Fixed a shared code path that could wait indefinitely if summary generation completed in parallel while adopting inventory or story timeline candidates. The original transactional writes and rollback on failure, source validation, and author confirmation remain unchanged. If the result is unknown, first return to the original task and check the candidate and receipt. Do not launch a new model task that would overwrite the existing state. This does not mean all previous stalls had the same cause. Based on #498.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

Items already synced to the chapter outline during chapter reconciliation won’t be added again the next time you save. After refreshing, continue working through the remaining selections. If the chapter text, outline, or report changes, review it again before saving. Verify citations in the consistency review against the original content, location, and source. Do not use duplicate or unsourced quotations to confirm conclusions. When resuming adoption of a character, setting, or item, use the original candidate and the saved receipts. If the source has changed, pause for review instead of resubmitting the old request. Based on [#374](https://github.com/yuanbw2025/storyforge/pull/374), [#385](https://github.com/yuanbw2025/storyforge/pull/385), and [#405](https://github.com/yuanbw2025/storyforge/pull/405).
