<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="foreshadowing-facts-knowledge-and-states" class="project-doc-anchor" aria-hidden="true"></span><span id="foreshadowing-facts-knowledge-and-state" class="project-doc-anchor" aria-hidden="true"></span>Foreshadowing, facts, knowledge, and state {#伏笔、事实、认知与状态}

## <span id="walkthrough-maintain-one-foreshadowing-thread" class="project-doc-anchor" aria-hidden="true"></span><span id="follow-along-tracking-a-hint-of-what-s-to-come" class="project-doc-anchor" aria-hidden="true"></span>Follow along: tracking a hint of what’s to come {#跟着做-维护一条伏笔}

Go to “Long fiction workbench → Foreshadowing board”. Create the relevant chapters in the outline first; otherwise the chapter picker will have nothing to link to.

1. Add a foreshadowing entry and fill in its name, type, and description. For example, “The witness’s red umbrella”: Chapter 1 shows only the umbrella, Chapter 3 confirms who owns it, and Chapter 6 reveals the false testimony.
2. Select the “Planting chapter,” check the chapters in “Echo chapters” where the foreshadowing should recur, then select the “Payoff chapter.” In the notes, specify which information must not be revealed at this point.
3. Wait until the fields show that saving is complete, then open the target chapter to generate, continue, or revise it. Setting up foreshadowing does not automatically change prose you’ve already written; return to the manuscript and make the additions explicitly.
4. Change the status to “Planted,” “Echoed,” or “Paid off” only after you’ve actually read the prose. The board and the list are two views of the same records, not separate progress trackers.
5. When using AI suggestions, review each candidate individually, check the items you want to keep, and confirm. If a chapter reference is no longer valid, first check the current chapters, then remove or relink the reference. Do not delete manuscript text to get rid of the warning.

## <span id="walkthrough-confirm-facts-and-character-knowledge" class="project-doc-anchor" aria-hidden="true"></span><span id="follow-along-confirm-facts-in-the-text-and-what-the-characters-know" class="project-doc-anchor" aria-hidden="true"></span>Follow along: confirm facts in the text and what the characters know {#跟着做-确认正文事实和人物认知}

1. Save a chapter’s prose, then select “Extract facts” in the chapter tools. For example, if the text says “Lin Zhou gives the key to A-Ning,” check the subject, action or attribute, value, evidence, and when it takes effect.
2. Open “Facts and Knowledge → Fact Library” and read the evidence under “Candidates Pending Confirmation.” A candidate only becomes “Confirmed Canon” when you click the confirmation icon. Use “Reject” for incorrect items; don’t confirm everything just to clear the queue.
3. Keep objective facts separate from what characters know. If the text says “A-Ning thought the key was lost,” you cannot confirm that “the key was actually lost.” Likewise, don’t assume every character knows that the key changed hands.
4. Return to “Confirmed Canon” to check the results. If you edit the original text, go to “Issues Pending Review” and check the entries again against the new text. Entries whose old evidence is no longer valid can no longer be relied on.

**Completion check:** The foreshadowing actually appears in the text, and its links match its status. The fact appears in the confirmation list and is supported by evidence. For item quantities, changing states and cultivation progress, also check the [hands-on guide to post-chapter tools](/en/guides/longform-tools).


## <span id="foreshadowing-in-writing" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-weave-foreshadowing-into-your-writing" class="project-doc-anchor" aria-hidden="true"></span>How to weave foreshadowing into your writing {#伏笔怎样进入写作}

Keep each piece of foreshadowing, its status, and its linked chapters up to date so later tasks know what to plant, revisit, or pay off. Planning a payoff does not mean it has appeared in the manuscript; check the status once the payoff is actually written.

Editing a foreshadowing record does not automatically rewrite completed prose. If you change when the reveal happens, check the related chapters and the outlines for later chapters so the old plan doesn’t keep steering generation in the wrong direction.

## <span id="fact-candidates-need-confirmation" class="project-doc-anchor" aria-hidden="true"></span><span id="proposed-facts-need-confirmation" class="project-doc-anchor" aria-hidden="true"></span>Proposed facts need confirmation {#事实候选需要确认}

The chapter’s “Extract facts” action proposes candidates. The fact library distinguishes between “Candidates awaiting confirmation,” “Confirmed canon,” and “Anomalies awaiting review.” Here, canon means official facts confirmed by the author.

When confirming a fact, check the subject, what is being asserted, the evidence in the original text, and when the fact is valid. Do not treat a character’s guesses, lies, or rumors as objective facts without verification. Check separately what the character knows.

After you edit the main text or delete a chapter or character, evidence may be out of date, go missing, or no longer have a valid time range. Entries with these issues will no longer be fed into generation as valid facts. The author needs to review them rather than simply dismiss the warning.

## <span id="why-inventory-and-states-still-need-checking" class="project-doc-anchor" aria-hidden="true"></span><span id="why-items-and-conditions-still-need-to-be-checked" class="project-doc-anchor" aria-hidden="true"></span>Why items and conditions still need to be checked {#物品与状态为什么仍要查}

“The character profile says they have a sword” may conflict with “The item log shows the sword was already lost in this chapter.” Check the chapters in which items were acquired, handed over, used up, or lost, and verify that later tasks are reading from the correct source.

Likewise, the story timeline shows when events happen in the plot, not when you edit your files. Checking the order is especially important when events span chapters or follow multiple storylines.

## <span id="after-edits" class="project-doc-anchor" aria-hidden="true"></span><span id="what-to-do-after-editing" class="project-doc-anchor" aria-hidden="true"></span>What to do after editing {#修改后的处理}

Correct the manuscript first, then check the related facts, states, foreshadowing and summaries. Impact analysis helps identify later material that needs attention. The author decides whether to revise it; the book is not automatically rewritten from start to finish.

Related: [Continuity and post-chapter review](/en/features/longform/continuity) · [Works and worlds](/en/concepts/work-world).

## <span id="november-29-retain-failed-foreshadowing-note-and-state-card-drafts" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-foreshadowing-sticky-notes-and-status-cards-retain-drafts-on-failure" class="project-doc-anchor" aria-hidden="true"></span>November 29: Foreshadowing, sticky notes, and status cards retain drafts on failure {#_11月29日-伏笔、便签与状态卡保留失败草稿}

Foreshadowing names, descriptions, and notes, sticky note contents, and status cards count as saved only once they’ve actually been written to disk for the current work, record, and field. Wait for the draft barrier before switching entries, filters, or views, or before collapsing or deleting. If it fails, stay in the current editing session and explicitly retry before leaving. Foreshadowing descriptions and notes support safe Markdown. Reading mode does not mean the candidate has been formally adopted (#746/#750/#761).


## <span id="november-25-story-timeline-regeneration-output" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-reconstructed-story-timeline" class="project-doc-anchor" aria-hidden="true"></span>November 25: Reconstructed story timeline {#_11月25日-故事年表重建输出}

When rebuilding the story timeline in Revision Impact, the output limit of the registered skill now applies without being cut in half. The rebuilt timeline still goes through the existing candidate, source, and downstream checks. A larger output window does not replace the author’s review of facts and chronological order. Based on #643.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

When conflicting facts are confirmed concurrently, the valid result saved first remains in effect. The other result must be checked again; mutually contradictory facts cannot both be current. If you edit the main text after extracting items or a story timeline and then return to adopt the old result, the original text will be checked again. Repeated confirmations reuse the first valid receipt. Adding unrelated session records does not disrupt pagination in the canon list, but if the source itself changes, it must be read again. Based on [#350](https://github.com/yuanbw2025/storyforge/pull/350), [#357](https://github.com/yuanbw2025/storyforge/pull/357), and [#429](https://github.com/yuanbw2025/storyforge/pull/429).


These tools are grouped in the Long fiction workspace: “Foreshadowing Board,” “Facts and Knowledge,” “States and Items,” and “Story Timeline.” They answer different questions and should not be used in place of one another.

| Reference material | Questions it answers |
| --- | --- |
| Foreshadowing | What information has already been planted and when to address it or pay it off |
| Facts | What the evidence in the manuscript supports and what time span it holds true for |
| Character knowledge | Which characters already know what |
| Status and items | Current status, items held, and how they are acquired and used up |
| Story timeline | The order in which plot events occur |
