# Style learning and interactive calibration

## Choosing samples and evaluating the result

Prepare a short before-and-after pair for the same writing task. For example, change “She was furious and felt betrayed” to “She put the key on the corner of the table and did not look at him again,” with the note “Express emotion through action and pauses; preserve the event and add no new motive.” This illustrates a decision, not a required style for every work.

Check the current work, save representative chapters or edit pairs, then learn. If a pending profile turns “less explanation” into “no interior thought,” correct it before confirmation. Verify the formal profile and enable injection separately. Calibrate with comparable subject matter and length rather than judging a battle scene against dialogue samples.

When results disappoint, record specific deviations and improve samples before relearning. Disable injection to compare while preserving the profile. Deletion also removes this work’s samples and calibration feedback; retain a backup first.


## Run one learning and calibration cycle

1. Save representative polished chapters/edit pairs with reasons rather than unreviewed AI output.

2. Check available material in Style learning, then Learn/relearn my style. Wait for a pending profile; it has not replaced the formal profile.

3. Read/edit and explicitly confirm the profile. Enable injection where wanted; profile existence does not guarantee every call reads it.

4. Enter a short text in Interactive calibration, compare the rewrite and record closer/still needs adjustment with reasons. Save approved pairs and decide whether to relearn; calibration does not overwrite chapters.


Entry: Longform workbench → Style learning (文风学习). It summarizes writing habits you approve into a style profile for the current work, which later generation can reference. It does not train or fine-tune a model, and does not automatically rewrite completed prose.

## What it learns from

The corpus comes from polished chapters and saved before/after revision samples. Chapters must be marked Modified, Polished, or Final (已修改 / 已润色 / 定稿); a raw draft may not represent the style you want to retain.

Revision samples contain the before text, after text, and author notes. “Remove explanatory narration; express emotion through action” explains your choices better than two texts alone. Currently, up to eight sample pairs can be saved; samples with author notes are prioritized. Each learning run has count and length limits shown in the UI.

## The profile and its switch are separate

“Learn my style” or “Relearn my style” first produces a pending profile. Before confirmation, it neither replaces the official profile nor enables downstream injection.

After confirmation, edit My style profile (我的文风画像); edits save on blur. The Injecting/Off (注入中 / 已关闭) switch controls use in supported later generation. Turning it off preserves the profile; deleting it also deletes the current work's revision samples and calibration feedback.

A saved profile does not mean every AI call uses it. Task purpose and actual context still determine use.

## Test it with interactive calibration

Interactive calibration (互动校准) accepts a short passage, currently up to 1,600 characters. Generation rewrites only that passage to test the profile; it does not directly overwrite a chapter.

Compare the rewrite with the original, mark Closer or Needs adjustment, and explain why. Approved edits can be saved as revision samples for the next relearning run. Saving feedback does not itself regenerate the profile.

## Division of responsibilities

| Feature | Main purpose |
| --- | --- |
| Creative rules | Viewpoint, tone, prohibitions, and requirements for the work |
| Style profile | Approved language and expression habits |
| Project reference analysis | Structure, techniques, and research from a particular work |
| Current generation instructions | What this call may change and must preserve |

Resolve conflicting requirements before repeated test generations. Learning and calibration call models; a small representative corpus makes results easier to judge than indiscriminate repeated analysis.

Related: [Project references](/en/features/longform/references) · [Costs](/en/guides/token-cost).

## When sample statistics show “not recorded”

An existing profile without a recorded chapter or character count shows “未记录” (not recorded). You can still read and edit the profile; changes save on blur. Do not delete or relearn a profile merely to fill statistics. Missing counts do not mean the profile is absent and do not trigger automatic changes to work data. Existing zero and valid numeric counts retain their actual values. Reopen the page to verify the content, and use Enabled / Disabled (注入中 / 已关闭) to control later generation.

Repair reference: [PR #171](https://github.com/yuanbw2025/storyforge/pull/171).
