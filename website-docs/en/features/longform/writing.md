<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="longform-outlines-scene-beats-and-prose" class="project-doc-anchor" aria-hidden="true"></span><span id="long-fiction-outline-detailed-outline-and-main-text" class="project-doc-anchor" aria-hidden="true"></span>Long fiction: Outline, detailed outline, and main text {#长篇-大纲、细纲与正文}

## <span id="from-chapter-outline-to-final-action" class="project-doc-anchor" aria-hidden="true"></span>From chapter outline to final action {#从章纲写到最后一个动作}

1. In the chapter outline, give the character two options, record the choice and who bears the consequences. For example, “She gives up her chance to escape and hands her brother the only key. End when he takes it.”
2. Open “Scene planning” for the same chapter. With the scene count unset, one conversation can fill the chapter. For two scenes, separate the decision to stay from the handover. Check that the outline stops before he opens the door.
3. Generate a draft in the chapter editor. Check who offered the key, who took it and who now has it. Fix missing actions before adoption. Let the brother decide whether to open the door in the next chapter.

## <span id="switch-chapters-edit-and-resume-on-android" class="project-doc-anchor" aria-hidden="true"></span>Switch chapters, edit and resume on Android {#android-上怎样换章、修改和续写}

1. Open the manuscript and tap the chapter title at the top. Select a chapter from the list or, with at least five chapters, use “Find chapters” and check the work and chapter names. Tap “Tools and formatting” to format text or “AI” for writing tools.
2. Select the passage first. When the range preview opens, check both ends before choosing the action. Cancel and reselect if needed. Review the proposal before replacing text.
3. With a Pinyin keyboard, confirm the characters before saving. Check the first character after a line break. On returning to the app, check the last sentence and save status. If prompted, finish composing and save again.
4. Reopen the work on the same device and check the chapter. Tap “Resume” if shown to return to the recorded position. If the chapter is unavailable, choose one from the list. Keep a separate [backup](/en/guides/backup-restore).

## <span id="handling-a-draft-below-the-requested-length" class="project-doc-anchor" aria-hidden="true"></span>Handling a draft below the requested length {#正文篇幅不足时怎样处理}

Generation and continuation now make one request by default. Complete, valid prose remains a reviewable candidate even when short. Compare its actual length, target and narrative completeness, then edit, adopt or continue. Continuation counts only the appended text, not the existing chapter again. A length warning does not change your work target or automatically add prose.

If you explicitly enable automatic revision or expansion, it allows at most 3 extra calls and stops when the text no longer grows. These calls add usage and cost; inspect the original result first. Empty content, repeated scaffolding, changed sources, incomplete output and save conflicts still require attention. Meeting a length target alone does not make a candidate adoptable. For the separate whole-book option, see [one-click longform](/en/guides/assistant#one-click-book).

## <span id="chapter-sources-and-agent-assisted-editing" class="project-doc-anchor" aria-hidden="true"></span>Chapter sources and Agent-assisted editing {#章节资料与agent协作编辑}

Mainline #991 corrects prose source selection by canonical chapter order: future chapter plans/details and nested future material are excluded, while required, pinned and relevant sources retain their rules. Legacy retrieval distinguishes adjacent chapters from earlier prose. Check the selected chapter and source evidence before generation. Native selection sharing, replacement previews, candidate revision/adoption and editor history are available through the [MCP workflow](/en/guides/local-agent-mcp) with the appropriate workspace grant; verify saved prose afterward.

## <span id="write-the-first-chapter-in-this-order" class="project-doc-anchor" aria-hidden="true"></span><span id="writing-a-chapter-for-the-first-time-check-each-item-in-this-order" class="project-doc-anchor" aria-hidden="true"></span>Writing a chapter for the first time: check each item in this order {#第一次写章-按这条顺序逐项检查}

1. In “Outline and Chapter Outlines → Volume and Chapter Outlines,” create or select the current volume and chapter. Start with one sentence about what changes by the end of the chapter. A chapter title is not an outline: make at least the goal, obstacle, and turning point clear.
2. In “Detailed Scene Outlines,” select the same chapter and break it into scenes in the order they occur. Check the characters, locations, actions, and end states. When generating in batches, review each candidate individually. Don’t adopt a candidate for chapter one in another chapter.
3. In “Manuscript → Chapters and Manuscript Text,” check the chapter title again. You can write by hand. If you need a model, check the current model, reference materials, and any extra requirements for this chapter before generating.
4. Read the manuscript candidate: are the characters still the same people, does the timeline follow on from what came before, and does the ending actually meet the outline’s goal? After editing the candidate, wait for it to save, explicitly accept it, then check the actual content in the manuscript area.
5. Before continuing or rewriting part of the text, select the range and give specific instructions, such as “Change only the dialogue; don’t add characters.” For a full-chapter review or targeted revision, first check the evidence for the issues and the range that will be replaced this time.
6. After saving, complete the post-chapter cleanup. Confirm statuses, items, facts, and timeline entries one by one. See the [post-chapter tools](/en/guides/longform-tools) for instructions. Finally, download a backup; don’t rely on the browser cache in place of an external backup.

If you can’t find a chapter, first check the current work, volume, and filters. If a button is grayed out, first check for a missing chapter outline, unsaved changes, pending candidates, or an unexpected status. **Keep a copy of your draft before troubleshooting, and avoid repeatedly creating chapters or resubmitting generation requests.**


## <span id="outline-diagnosis-and-selective-rewriting" class="project-doc-anchor" aria-hidden="true"></span><span id="chapter-outline-review-and-selective-rewriting" class="project-doc-anchor" aria-hidden="true"></span>Chapter outline review and selective rewriting {#章纲诊断与选择性改写}

Open “AI Chapter Outline Diagnosis” and click “Start diagnosis.” Expand an issue and choose to fix it with AI, edit it manually, or ignore it. If the issue list is valid and empty, “No issues found in this diagnosis” appears, and you can still review the original draft. An empty response, an invalid report, or a failed call displays a specific error. If a raw response was received, you can expand it to inspect it. The author can then explicitly choose to run the diagnosis again or redo the edits.

Check the selected chapter outline before rewriting, then review the “Preview after applying” before confirming. The preview and final application are based on the actual frozen chapter outline and a patch that can be located unambiguously. Unselected content is preserved verbatim. If the model’s restatement differs from the original, the target location is ambiguous, or the source has changed, resolve the error first and keep the current candidate. See [PR #303](https://github.com/yuanbw2025/storyforge/pull/303).

## <span id="confirming-batch-detailed-outlines-individually" class="project-doc-anchor" aria-hidden="true"></span><span id="confirm-detailed-outlines-in-the-batch-one-by-one" class="project-doc-anchor" aria-hidden="true"></span>Confirm detailed outlines in the batch one by one {#批量细纲逐项确认}

After batch generation, review the current candidate and explicitly accept it before continuing. After refreshing, you can return to a chapter awaiting confirmation to recover its saved candidate. If the candidate or target has changed, refresh and check before confirming again. If acceptance fails, the error is retained. The write is not complete until the full result has been read back. Chapter outlines and manuscript text still referenced by past runs are protected before partial deletion, preserving history and backup references. See [PR #301](https://github.com/yuanbw2025/storyforge/pull/301).

## <span id="completing-previously-confirmed-content-after-interruption" class="project-doc-anchor" aria-hidden="true"></span><span id="resume-and-finish-the-confirmed-content-after-an-interruption" class="project-doc-anchor" aria-hidden="true"></span>Resume and finish the confirmed content after an interruption {#中断后继续完成已经确认的内容}

If an interruption occurs after you confirm the use of narrative text, a detailed outline, or an impact patch, first check the current candidate, the task, and the recovery guidance. The system verifies the author’s original decision, the source, and the target before resuming the same confirmation. When you see “Continue completing confirmed content”, use that option instead of starting a new generation. If writing the content or saving the completion event fails, the entire operation is rolled back and the candidate remains available for confirmation again. If proof of completion already exists for the same confirmation, the original result is reused. See [#255](https://github.com/yuanbw2025/storyforge/pull/255) for the fix on the main branch.

## <span id="malformed-encyclopedia-references-and-chapter-entry" class="project-doc-anchor" aria-hidden="true"></span><span id="encyclopedia-reference-issues-and-access-to-the-main-text" class="project-doc-anchor" aria-hidden="true"></span>Encyclopedia reference issues and access to the main text {#百科引用异常与正文入口}

Encyclopedia entry names and summaries in the manuscript are used for read-only reference previews. [PR #231](https://github.com/yuanbw2025/storyforge/pull/231) fixed an issue where malformed encyclopedia entry names or preview values blocked access to the manuscript. Invalid names are excluded from references, non-text preview values are treated as empty, and the original encyclopedia records remain unchanged. After opening the chapter, you can continue editing, save, and refresh to check the manuscript. If the error persists, keep the original records and provide the version, error text, and steps you took. This fix did not determine where the anomalous values came from when they were written, nor does it mean that other native exits have been resolved.


![Overall outline and chapter outlines in the current long fiction workspace: select a writing step on the left and edit the volume and chapter structure on the right](/assets/current/en/longform-outline-current.png)

## <span id="three-levels" class="project-doc-anchor" aria-hidden="true"></span><span id="first-distinguish-the-three-levels" class="project-doc-anchor" aria-hidden="true"></span>First, distinguish the three levels {#先分清三个层次}

| Level | Question it answers | Recommended content |
| --- | --- | --- |
| Volume and chapter outlines | How does the story move forward? | Goals for this volume, events in this chapter, turning points, and transitions |
| Detailed scene outline | How does this chapter unfold? | Character actions, conflict, changes in the scene, and the state at its end |
| Manuscript text | What does the reader actually read? | Narration, action, dialogue, and concrete details |

## <span id="recommended-sequence" class="project-doc-anchor" aria-hidden="true"></span><span id="recommended-order-of-steps" class="project-doc-anchor" aria-hidden="true"></span>Recommended order of steps {#推荐操作顺序}

The optional scene tasks, full-chapter review, and scope revisions below apply to source code versions that include [PR #141](https://github.com/yuanbw2025/storyforge/pull/141), which was merged into main on 2026-10-20.

1. In “Outline and Chapter Outlines,” select a volume or chapter to set the current level.
2. Write an outline by hand or generate a candidate. Check that it follows on from what you’ve already written, then confirm it.
3. Go to “Detailed Scene Outlines” and check the characters, locations, conflicts, turning points, and chapter ending.
4. Go to “Manuscript” and select the correct chapter. Before generating, check the requirements for this round and the visible material the generation will draw on.
5. Review the candidate, revise any passages that don’t fit, then confirm that it should be written to the manuscript.
6. Check the actual manuscript and its save status, then complete the [post-chapter cleanup](/en/features/longform/continuity).

## <span id="add-chapter-instructions-before-generating-prose" class="project-doc-anchor" aria-hidden="true"></span><span id="add-requirements-for-this-chapter-before-generating-the-main-text" class="project-doc-anchor" aria-hidden="true"></span>Add requirements for this chapter before generating the main text {#正文生成前补充本章要求}

After clicking Generate Prose or Continue Writing, specify the chapter’s focus, pacing, point of view, or length in “Prose Generation Prompt.” Your input is kept in sync with the chapter’s custom instructions. Leave it blank to use the existing materials. The existing save, budget, and generation workflow starts only after you confirm. Canceling keeps your temporary input for this chapter available without sending a request to the model.

After switching chapters, first check the chapter title and requirements in the dialog. Generated results still need to be reviewed and explicitly adopted. The requirements for this run will be sent even if the custom template omits the prompt variable. Reference: [PR #209](https://github.com/yuanbw2025/storyforge/pull/209).

## <span id="scene-outlines-and-chapter-tasks" class="project-doc-anchor" aria-hidden="true"></span><span id="detailed-outline-and-tasks-for-this-chapter" class="project-doc-anchor" aria-hidden="true"></span>Detailed outline and tasks for this chapter {#细纲与本章任务}

Select this chapter in “Outline and Chapter Outlines,” then open its dedicated “Detailed Scene Outline.” Expand “Scene Tasks (optional, can be left blank)” and record the entry state, scene goal, key choices, consequences of actions, exit state, scene function, and reader expectations as needed. This also works for everyday scenes, breathing room, and wrap-ups. Not every scene needs penalties, enemies, or rewards.

Use “Edit Chapter Outline,” “Write Chapter Text,” and “View Chapter Outline” to switch between views of the same chapter. First, wait for your current input to be saved. Before generating, review the requirements for this round, the reference materials, and the target character count. The target is not a guarantee of exact length.

## <span id="whole-chapter-review-and-scoped-revision" class="project-doc-anchor" aria-hidden="true"></span><span id="full-chapter-review-and-targeted-revision" class="project-doc-anchor" aria-hidden="true"></span>Full-chapter review and targeted revision {#全章评审与定向修订}

1. Save the main text, open “Quality Review” in the toolbar, and select “Review,” “Wording and Repetition,” or “Reader Engagement.” Fill in “Additional Requirements for This Review” if needed, then click “Start Check.” The check is blocked if the full text cannot be submitted for review. Even with the full text, the check may miss or misidentify issues.
2. Verify the passages cited for each issue and select the issues you want to fix in this round. By default, only the paragraphs containing those issues may be edited. To allow other paragraphs to be edited, expand “Choose Other Editable Paragraphs.” Under “Protect Original Sentences,” enter one sentence from the original per line. Each must match exactly and occur only once in the original draft.
3. Fill in “Revision Requirements for This Round” if needed, specifying any actions, character expressions, or endings to preserve. Click “Generate and Recheck Revision.” Each round allows at most one revision and one recheck, with no more than two additional model requests.
4. Wait for the formal revision candidate and the completed recheck, compare the original and revised drafts, then choose “Confirm and Adopt Revision” or “Discard Revision.” If the revision fails the recheck, only a read-only preview is retained, and the original draft is not overwritten. Even if the model considers the revision an improvement, the author still needs to make that judgment.
5. After refreshing, you can revisit the report, requirements, and decision; nothing is automatically resubmitted. If the main text or related material changes, the old report and candidate may be out of date. Check what changed before explicitly starting a new round.

Node mode runs the same workflow: connect “Full-Text Review and Revision” and “Targeted Revision and Recheck,” select the issues, scope, prompt, temperature, output limit, and AI configuration, wait for the formal output, then confirm whether to adopt or reject it. Return to step-by-step mode to check the same main text and formatting. Once you confirm the upstream step, proceeding downstream reloads the current materials. Changing the target, materials, or connections still causes earlier candidates to expire. Node mode as a whole remains in preview.

These actions improve the handoff of materials and give authors more control. They do not guarantee a more engaging story or compliance with platform standards. This round’s blind reviews by independent readers and author timing are deferred to optional follow-up evaluations. No questionnaire is required to use the feature.

## <span id="continuation-and-rewriting" class="project-doc-anchor" aria-hidden="true"></span><span id="continuing-and-rewriting" class="project-doc-anchor" aria-hidden="true"></span>Continuing and Rewriting {#续写与改写}

A continuation should pick up where the existing text ends. Polishing focuses on the wording, while rewriting may change events and how characters are portrayed. Before invoking the feature, define the scope and keep the original draft or a version history.

If you change an important fact, don’t just check whether this passage reads smoothly. Check the impact on later chapter outlines, foreshadowing and character states as well.

## <span id="when-continuation-preparation-or-outline-dismissal-fails" class="project-doc-anchor" aria-hidden="true"></span><span id="could-not-prepare-to-continue-writing-or-reject-the-detailed-outline" class="project-doc-anchor" aria-hidden="true"></span>Could not prepare to continue writing or reject the detailed outline {#续写准备或拒绝细纲失败}

After you click Continue Writing, the main text area will show the specific reason if saving your current edits, preparing continuity material, or assembling the context for generation fails. Keep the current text first, follow the guidance to resolve the save, material, or configuration issue, and then explicitly retry. If generation never started, don’t assume anything was saved or completed.

When you reject a candidate for a detailed scene outline or a batch of detailed outlines, if the rejection cannot be saved, the interface displays an error and keeps the candidate pending confirmation so you can review it and try again. The candidate is cleared only after the rejection succeeds. A failed attempt is not treated as a rejection. If you see this message, keep the content for now; there is no need to clear the work.

See [PR #166](https://github.com/yuanbw2025/storyforge/pull/166) for these two fixes.

## <span id="recovering-malformed-story-arc-stages" class="project-doc-anchor" aria-hidden="true"></span><span id="invalid-data-format-in-the-storyline-prompt-stage" class="project-doc-anchor" aria-hidden="true"></span>Invalid data format in the storyline prompt stage {#故事线提示阶段数据格式异常}

If you see “Invalid stage data format,” the original data is retained. First, pause AI generation for that storyline and export a full backup. Switch to the affected storyline, expand “Check and repair stage data,” and compare each stage and key event with the original JSON.

Keep valid stage IDs, existing events, and other content. Use an empty array only if there were no key events to begin with; do not clear events to get rid of errors. After confirming that the content is correct, click “Confirm and save stage repair”. If saving fails or the original text has changed, check again as directed by the error message. Do not treat the stage as repaired. “Discard edits” returns you to the original content. Deleting a stage will unlink the associated progress references, so confirm the impact first. If you cannot determine the format, keep the original before sending feedback.

This fix handles anomalous reads and explicit recovery by the author. The original source that wrote the invalid value has not yet been identified, and the fix does not mean that native exit issues or all long fiction failures have been resolved. Based on [PR #226](https://github.com/yuanbw2025/storyforge/pull/226).

## <span id="after-outline-changes" class="project-doc-anchor" aria-hidden="true"></span><span id="what-to-check-after-revising-the-outline" class="project-doc-anchor" aria-hidden="true"></span>What to check after revising the outline {#大纲调整后检查什么}

After moving or editing chapters, check their order, which manuscript text belongs to each chapter, how foreshadowing ties in, and the story timeline. The existing manuscript is an important reference: regenerating the outline shouldn’t make you overlook the story you’ve already written.

## <span id="why-generation-was-not-saved-directly" class="project-doc-anchor" aria-hidden="true"></span><span id="why-the-generated-output-wasn-t-saved-directly" class="project-doc-anchor" aria-hidden="true"></span>Why the generated output wasn’t saved directly {#为什么生成没有直接保存}

AI results intended for the project usually go through candidate confirmation first. The end of streamed output only means generation is complete. Whether the result becomes part of the project’s accepted content depends on whether the author accepts it. If you see a failure or expiration notice, first keep any usable text and read the reason.

See also: [AI candidates and recovery](/en/guides/ai-workflow) · [Export and delivery](/en/guides/export).

## <span id="scene-generation-has-ended-but-the-candidate-is-still-being-saved" class="project-doc-anchor" aria-hidden="true"></span><span id="the-candidate-is-still-being-saved-after-the-detailed-scene-outline-was-generated" class="project-doc-anchor" aria-hidden="true"></span>The candidate is still being saved after the detailed scene outline was generated {#场景细纲生成后仍在保存候选}

After “Split into Scenes in One Click” or “Refine Detailed Outline” finishes generating text, the interface may still show “Validating and saving candidate” or “Creating a recoverable candidate.” Wait: the options to edit, adopt, ignore, or retry are not available yet. Review and confirm the candidate once it has been saved successfully. Don’t take the full text appearing on screen as proof that it has been saved and you can close the page.

This safeguard for the waiting period was merged into the main branch on 2026-10-05 with [PR #107](https://github.com/yuanbw2025/storyforge/pull/107). It does not automatically accept a candidate on the author’s behalf.

## <span id="saving-dragging-and-switching-chapters" class="project-doc-anchor" aria-hidden="true"></span><span id="tips-for-saving-dragging-and-switching-chapters" class="project-doc-anchor" aria-hidden="true"></span>Tips for saving, dragging, and switching chapters {#保存、拖动和切章提示}

Editing the work overview and story core keeps the current draft available. Use the interface to save, then check the official content. Dragging a chapter near the edge of the list can scroll it automatically. After moving a chapter between volumes, still check which volume it belongs to. When switching chapters quickly, the generation status and the candidate available for recovery should match the current chapter so that the previous chapter’s result is not mistaken for this chapter’s content.

You can read streamed output as it arrives. You can edit proposed text before accepting it, and the basis for the revisions is retained. Generation complete, acceptance complete, and data saved are distinct states. Check the save notification before exiting or refreshing.

On October 4, 2026, the main branch fixed an issue that incorrectly flagged required reading material as missing when it was already present. It also reduced cases where events that can coexist were wrongly flagged as conflicts over a single state. Actual omissions or conflicts still need to be addressed. Do not delete factual records to bypass the block.

## <span id="adopting-outline-agent-candidates-and-stale-notices" class="project-doc-anchor" aria-hidden="true"></span><span id="accepting-outline-agent-proposals-and-expiry-notices" class="project-doc-anchor" aria-hidden="true"></span>Accepting outline agent proposals and expiry notices {#大纲-agent-候选的采纳与过期提示}

Enter the outline goal in the main agent. Select “Discuss and Plan” first, review the plan awaiting confirmation, then select “Confirm Plan and Start.” Once generation is complete, review the title and content. They are written into the project only when you click “Adopt.” After refreshing, you should return to the candidate still awaiting confirmation; it will not be generated again or adopted automatically.

[PR #158](https://github.com/yuanbw2025/storyforge/pull/158) on October 16, 2026 fixed an issue in automatic volume and chapter outlining: generation and acceptance used different strategy identities, causing valid candidates to be incorrectly flagged as stale. Actual changes to sources, permissions, or content still make candidates stale. If you see a notice, keep any usable text and check the cause first. Don’t bypass the check by clearing the work or disabling the staleness check.


## <span id="search-bulk-replacement-and-saving" class="project-doc-anchor" aria-hidden="true"></span><span id="find-bulk-replace-and-save" class="project-doc-anchor" aria-hidden="true"></span>Find, bulk replace, and save {#查找、批量替换与保存}

Find and Replace in the manuscript and Global Replace in Tools use the same interface: “Text Replacement” works on the current chapter or the whole book, “Smart Entity Rename” keeps references to characters, locations, and entries in sync, and “Across Setting Fields” handles descriptive text within the selected scope.

When replacing text across setting entries, first preview the before-and-after content of each record, then confirm to create a snapshot and apply the replacement. Body text tags, entity names, entry references, and numeric and option fields are not changed as plain text. Multiple text fields in the same entry are saved together. If the material changes after the preview, the replacement stops. Simply run the preview again. Undoing the replacement does not overwrite newer edits. After closing the page, you can find the pre-replacement snapshot in the version history.

The operation to align the detailed scene outline with the emotional beats depends on the actual save result: do not show success while waiting. On failure, the operation can be retried and the original draft is retained.

In the pre-generation preview and run details, expand “Prompt and writing style sources and override order” to see whether templates, parameters, writing rules, writing style profiles, and other inputs were actually included in this run. If you see “No evidence provided for this run,” that does not mean the source was read.

## <span id="continuing-after-detailed-outline-generation-stops" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-resume-a-detailed-chapter-outline-after-an-interruption" class="project-doc-anchor" aria-hidden="true"></span>How to resume a detailed chapter outline after an interruption {#精细章纲中断后怎样继续}

When generating detailed chapter outlines in chunks in “Outline and Chapter Outlines,” first keep the candidates already generated. If you see a message about an earlier candidate’s snapshot or source, read the error, check the target chapter and the related content, address the cause, then explicitly retry from the same entry point. Do not clear the work or disable validation to continue. Once generation is complete, you still need to review the candidates and confirm which to adopt.

[PR #171](https://github.com/yuanbw2025/storyforge/pull/171) retains the original text from earlier candidates needed for generation in chunks, fixing an interruption caused by missing snapshots after content was truncated. If the candidate content or source actually changes, generation is still blocked. Check again after making changes.

## <span id="december-1-read-character-introductions-author-notes-and-notes" class="project-doc-anchor" aria-hidden="true"></span><span id="december-1-reading-character-bios-author-s-notes-and-sticky-notes" class="project-doc-anchor" aria-hidden="true"></span>December 1: Reading character bios, author’s notes, and sticky notes {#_12月1日-人物简介、作者笔记和便签阅读}

Safe Markdown rendering is now available when reading supporting character bios, chapter author notes, and sticky notes. Editing still uses the full original source and the existing save workflow for each type of content. Names, numbers, enum values, and text while it is being typed are not rendered automatically. If saving fails, the draft remains available (#905). Canceling a large paste before confirmation ends the operation normally without changing the main text or the database. Actual parsing failures are still reported, and drafts that fail are not treated as results eligible for adoption (#892).


## <span id="november-29-confirm-prose-note-and-summary-persistence" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-confirmation-that-the-main-text-notes-and-summary-were-saved" class="project-doc-anchor" aria-hidden="true"></span>November 29: Confirmation that the main text, notes, and summary were saved {#_11月29日-正文、笔记与摘要保存确认}

Automatic drafts of the main text, manual saves, and state saves now verify the current chapter and what was actually updated. They no longer report success if the chapter is missing, belongs to another work, or the write affects zero rows. New input entered while a save is pending and the final characters from the input method are retained. If the save fails, the draft isn’t cleared; follow the prompt to retry first. Volume and chapter summaries, outline previews, author notes, detailed scene outlines, and storylines and phases also show the actual save status in their existing fields. Wait for saving to finish before closing (#732/#740/#743/#758/#767).

Support for safe Markdown reading and raw source editing continues to expand across long descriptions of characters, outlines and scenes, work synopses, writing rules and world candidates. Names, numbers, enumerations and JSON are not automatically converted to Markdown. A normal redraw of the same field no longer cancels editing started with the first click; double-click text selection is still protected. Intensive typing in long chapters now causes fewer unnecessary index allocations. Test performance is not representative of all devices (#699/#701/#702/#703/#725/#810).


## <span id="november-27-follow-up-long-prose-instructions-and-automatic-output" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-addendum-requirements-for-long-form-body-text-and-automatic-output" class="project-doc-anchor" aria-hidden="true"></span>November 27 addendum: requirements for long-form body text and automatic output {#_11月27日追加-长正文要求与自动输出}

The drafting copilot accepts long instructions in full. You no longer need to trim the end to fit the old fixed length cap. New requests do not inherit the old API output cap from global settings, presets, or per-request settings. Output is based on the service’s verified capabilities; when those are unknown, the service determines the output length. To control the work’s character count, set a length target for the task and then check the actual draft. The target does not guarantee that the service can finish in one go.

Full-chapter quality editing and review retain the complete, detailed report and the lists of strengths and issues. The report structure, quote locations, work permissions, and author acceptance are still checked. If the original request is unknown, it is not resent automatically; older tasks are restored from saved evidence. Per #695, see [Usage guide](/en/guides/token-cost) for costs.


## <span id="november-27-duplicated-prose-review-and-markdown-adoption" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-duplicate-body-text-review-and-markdown-adoption" class="project-doc-anchor" aria-hidden="true"></span>November 27: Duplicate body text review and Markdown adoption {#_11月27日-重复正文审阅与-markdown-采纳}

When the model repeats the main text before and after the reasoning delimiter, the full response is now retained as a candidate for review. Do not adopt the duplicated text as-is: review both passages, use the option in the interface to keep the latter passage and create an author-revised candidate, then explicitly adopt it. The original response remains available after refreshing and resuming; selecting the passage does not make another model request. Incomplete content or content that fails other checks is still handled according to its actual state. Based on #668.

In Markdown live preview and source modes, candidates for generated text and continuations are first written through the existing version check and adoption transaction, then synced to the current session. The action still responds when no rich-text reference is available. If it fails, the original draft and candidate are retained; address the issue shown before retrying. When typing in long chapters, unchanged segments are cached to avoid reparsing the entire text on every keystroke. Saving, undo and redo, and body formatting follow the existing rules. Based on #671/#677.

## <span id="november-25-three-editing-modes-and-prose-length" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-three-editing-modes-and-main-text-length" class="project-doc-anchor" aria-hidden="true"></span>November 25: Three editing modes and main text length {#_11月25日-三种编辑模式与正文篇幅}

The body text editor for standalone long fiction offers “Rich Text”, “Live Preview”, and “Markdown Source”. New blank chapters open in Live Preview by default, while existing chapters with content stay in Rich Text. Mode switching is not available for short fiction, in-world narratives, or chapters whose parent work has not been confirmed. Markdown Source and Live Preview share the same undo history. Switching to Rich Text saves the draft first and starts a new undo segment. If saving fails, keep the draft and address the issue shown instead of forcing the switch. Heading levels one through six are supported.

For large pastes, first display the character count and "Confirm paste / Cancel paste"; only proceed to the original draft and save workflow after confirmation. If cancelled, switching chapters, or leaving, do not leave a half-finished manuscript. In Markdown mode, AI selection still follows the original candidate review and explicit adoption; unsupported ranges will reject preview. When external submitted text syncs back to the same session, handle conflicts by preserving unsaved drafts and processing prompts first. Based on #591/#603/#609/#612/#620; #616 is an actual path verification, not another feature.

Standard generation and continuation use length controls and check the actual character count of the main text or newly added passage. If an explicit requirement is not met, revisions must bring the draft closer to it. All complete rounds and the best draft can be recovered. Requests with an unknown outcome are not resent automatically; the author explicitly accepts the draft after editing it. The main-text copilot, full-volume planning, and outline dispatch use the capabilities actually available through the connection, and explicit author-set limits still apply. Based on #592/#597/#602/#604. For more on how budgets are measured, see [Model configuration](/en/getting-started/model-config).

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

Before renaming an entity, preview the impact on the work where the rename was initiated, then explicitly confirm. Preview again after switching works or changing the proposed name. Check the main text, state and undo records against the original work and the stable identity so that chapters from another work do not appear in the current result. Based on [#352](https://github.com/yuanbw2025/storyforge/pull/352).

When the body text contains emoji, a zero-width search no longer gets stuck repeatedly matching at the same character. After review or revision generation resumes, switching to another chapter or workspace immediately hides the previous chapter’s original draft, candidates, and controls for accepting a candidate or ending the process. Return to the original chapter to continue viewing its saved candidates. Each chapter’s review input stays with that chapter, and late results do not refresh another chapter. The context preview shows exactly what was locked in for this operation; check it before proceeding. Based on [#302](https://github.com/yuanbw2025/storyforge/pull/302), [#404](https://github.com/yuanbw2025/storyforge/pull/404), and [#442](https://github.com/yuanbw2025/storyforge/pull/442).
