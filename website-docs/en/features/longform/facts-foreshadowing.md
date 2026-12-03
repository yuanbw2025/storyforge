# Foreshadowing, facts, knowledge, and states

## Walkthrough: maintain one foreshadowing thread

Open **Longform workbench → Foreshadowing board**. Create the relevant outline chapters first so chapter selectors have valid targets.

1. Add a thread with a name, type and description. For example, “The witness’s red umbrella”: seen in chapter one, its owner identified in chapter three, and false testimony revealed in chapter six.
2. Select a planting chapter, one or more echo chapters and a payoff chapter. Record what must remain unrevealed in notes.
3. Wait for saved feedback before generating, continuing or revising a target chapter. Assigning a thread does not change existing prose; explicitly edit the manuscript when needed.
4. Read the actual prose before marking the thread planted, echoed or resolved. Board and list views show the same records.
5. Review AI suggestions individually, select those to keep and confirm them. Repair invalid chapter references against current chapters rather than deleting prose to remove a warning.

## Walkthrough: confirm facts and character knowledge

1. Save a prose chapter and run “Extract facts” from its tools. For “Lin handed the key to An,” check subject, action or property, value, evidence and effective time.
2. Open **Facts and knowledge → Fact library**, inspect evidence under pending candidates, then use the confirmation icon to create confirmed Canon. Reject incorrect items instead of confirming everything to clear the queue.
3. Separate objective events from a character’s beliefs. “An thought the key was lost” does not prove it was lost, nor that every character knows about the handover.
4. Check the confirmed list. After changing the source prose, inspect exceptions awaiting review and reassess the evidence. Invalidated evidence is not a reliable current fact.

**Done means:** the actual prose contains the thread, its chapter assignments and status agree, and confirmed facts have supporting evidence. Check quantities, dynamic state and cultivation history through the [post-chapter tools](/en/guides/longform-tools).


## Foreshadowing in writing

Maintain content, status, and chapter links so later tasks can see what needs setup, response, or payoff. Planning a payoff does not mean the prose has delivered it; verify the status after actually writing it.

Changing a foreshadowing record does not rewrite completed prose. When moving a reveal, check related chapters and future plans so an old plan does not continue misleading generation.

## Fact candidates need confirmation

Extract facts (提取事实) proposes candidates. The fact library distinguishes Pending candidates, Confirmed Canon, and Exceptions requiring review. Canon means official facts confirmed by the author.

Check subject, assertion, prose evidence, and validity period. Guesses, lies, and rumors must not become objective facts automatically; check who knows what separately.

After prose edits or deletion of chapters/characters, evidence may be stale, missing, or outside a valid time range. Abnormal entries are not injected into generation as valid facts; they require review, not dismissal of the warning.

## Why inventory and states still need checking

“The profile says the character has a sword” may conflict with “the inventory ledger says it was lost this chapter.” Check where acquisition, handover, consumption, or loss occurred, and whether later tasks read the right evidence.

The story timeline describes when events happen, not when you edited files. Cross-chapter and multi-thread narratives especially need chronology checks.

## After edits

Correct the prose first, then check related facts, states, foreshadowing, and summaries. Impact analysis locates affected downstream content; the author decides what to revise. It does not automatically rewrite the book.

Related: [Continuity and post-chapter review](/en/features/longform/continuity) · [Works and worlds](/en/concepts/work-world).

## November 29: Retain failed foreshadowing, note and state-card drafts

Foreshadowing names/descriptions/notes, note content and state-card persistence require the current work, record and actual field write. Changing items, filters/views, collapsing or deleting first waits for draft barriers. Failures stay in the original edit session for explicit retry. Foreshadowing descriptions/notes support safe Markdown; reading is not proof that a candidate was formally adopted (#746/#750/#761).


## November 25: story-timeline regeneration output

Impact-driven story-timeline regeneration uses the registered Skill output limit without halving it again. Existing candidate, source and downstream checks remain; a larger output window does not replace author review of facts and chronology. Based on #643.

## November 13: saving, recovery and usage checks

Concurrent confirmation of conflicting facts preserves the first valid save and requires review of the other result, rather than creating contradictory current facts. If prose changes after inventory/timeline extraction, adoption rechecks the original text; repeated confirmation keeps the first valid receipt. Unrelated session records no longer reset Canon pagination, while real source edits still require rereading. Sources: [#350](https://github.com/yuanbw2025/storyforge/pull/350), [#357](https://github.com/yuanbw2025/storyforge/pull/357), [#429](https://github.com/yuanbw2025/storyforge/pull/429).


Use Foreshadowing board (伏笔看板), Facts and knowledge (事实与认知), States and inventory (状态与物品), and Story timeline (故事年表) in the longform workbench. They answer different questions and do not replace each other.

| Record | Question |
| --- | --- |
| Foreshadowing | What has been planted; when should it be echoed or paid off? |
| Facts | What does prose evidence support, and during which time range? |
| Character knowledge | Which character already knows what? |
| States and inventory | Current states, possessions, acquisition, and consumption |
| Story timeline | In what order did plot events occur? |
