<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="style-learning-and-interactive-calibration" class="project-doc-anchor" aria-hidden="true"></span><span id="writing-style-learning-and-interaction-calibration" class="project-doc-anchor" aria-hidden="true"></span>Writing Style Learning and Interaction Calibration {#文风学习与互动校准}

## <span id="choosing-samples-and-evaluating-the-result" class="project-doc-anchor" aria-hidden="true"></span><span id="which-samples-to-choose-and-how-to-check-the-results-afterward" class="project-doc-anchor" aria-hidden="true"></span>Which samples to choose and how to check the results afterward {#选什么样的样本-以及学完怎样验收}

Prepare a short before-and-after example of the same writing task. For instance, change “She was furious and felt betrayed” to “She put the key back on the corner of the table and didn’t look at him again,” and explain: “Use actions and pauses to convey emotion, keep the events intact, and don’t add new motives.” This illustrates an editorial choice; it doesn’t mean every work has to use this style.

Before starting learning, check that you’re in the right work and save the chapters or comparisons you approve of. If the profile awaiting confirmation says “no descriptions of thoughts or feelings” when it should say “use fewer explanations,” edit the profile before confirming it. After confirmation, check the finalized profile and enable injection. For interactive calibration, also use short passages of similar subject matter and length. Don’t use a dialogue sample to judge a long war scene.

If the results aren’t what you want, note the specific discrepancies, adjust the samples, and then decide whether to retrain. You can turn off injection while keeping the profile for comparison; don’t delete all the samples first. Deletion removes the profile for this work, its samples, and its calibration feedback together, so keep a backup before deciding.


## <span id="run-one-learning-and-calibration-cycle" class="project-doc-anchor" aria-hidden="true"></span><span id="run-a-hands-on-learning-and-calibration-session" class="project-doc-anchor" aria-hidden="true"></span>Run a hands-on learning and calibration session {#实际做一次学习与校准}

1. First, save polished chapters or before-and-after revisions that reflect your writing style. Explain why you made the changes; don't just pick unreviewed AI drafts.

2. Check the available writing samples on the Style Learning page, then click “Learn My Writing Style in One Click” or “Relearn My Writing Style.” Wait for the model to return a style profile for confirmation. The official profile has not yet been overwritten.

3. Review and edit the profile, then explicitly confirm it. Turn on “Injection active” only when the profile is needed downstream. Having a profile does not guarantee that every call will read it.

4. Enter a short text in “Interactive Calibration”. Once the result is generated, compare it with the original and note whether it comes closer or still needs adjustment, and why. You can save an approved revision as a sample, then decide whether to run style learning again. Calibration does not directly overwrite chapters.


Go to Long Fiction Workspace → Style Learning. This brings together the writing habits you approve into a style profile for the current work, which serves as a reference for future generation. It does not train or fine-tune the model, and it does not automatically rewrite any finished manuscript text.

## <span id="what-it-learns-from" class="project-doc-anchor" aria-hidden="true"></span><span id="what-you-ll-learn" class="project-doc-anchor" aria-hidden="true"></span>What you’ll learn {#学习什么}

The corpus draws on chapters you’ve already refined and saved samples comparing drafts before and after revision. Chapters must have the status “Revised”, “Polished”, or “Final”; a first draft alone may not reflect the style you want to preserve.

A revision sample includes the before and after versions and an author’s note. A note like “Remove the explanatory narration and let the action convey the emotion” makes your choices clearer than saving the two versions alone. You can currently save 8 sets of samples. Samples with author notes are given priority as references. The number and length of samples actually included in each round are limited; see the guidance in the interface.

## <span id="the-profile-and-its-switch-are-separate" class="project-doc-anchor" aria-hidden="true"></span><span id="profiles-and-toggles-are-separate" class="project-doc-anchor" aria-hidden="true"></span>Profiles and toggles are separate {#画像与开关是两回事}

Click “Learn my writing style in one click” or “Relearn my writing style” to first get a “Writing style profile pending confirmation”. Until you confirm it, the confirmed profile will not be overwritten and downstream injection will not be enabled.

After confirming, you can edit the profile under “My Writing Style Profile”. Changes are saved when the field loses focus. “Injection on” and “Off” control whether the profile is used in later generations that support it. Turning it off keeps the profile; deleting it also removes the current work’s profile, revision samples, and calibration feedback.

Don’t assume every AI call will refer to the profile just because it exists. Whether it’s used still depends on the purpose of the task and the actual context.

## <span id="test-it-with-interactive-calibration" class="project-doc-anchor" aria-hidden="true"></span><span id="assessing-results-with-interactive-calibration" class="project-doc-anchor" aria-hidden="true"></span>Assessing Results with Interactive Calibration {#用互动校准判断效果}

“Interactive Calibration” accepts a short passage, currently limited to 1,600 characters. Generation rewrites only that passage to test the profile; it does not directly overwrite the chapter.

Compare the rewrite with the original, record “Closer” or “Still needs adjustment,” and explain why. You can save changes you genuinely approve of as before-and-after revision samples to inform the next round of learning. Saving feedback does not mean the profile has already been regenerated.

## <span id="division-of-responsibilities" class="project-doc-anchor" aria-hidden="true"></span><span id="how-responsibilities-are-divided-among-features" class="project-doc-anchor" aria-hidden="true"></span>How responsibilities are divided among features {#与其他功能的分工}

| Feature | Main purpose |
| --- | --- |
| Writing rules | Define the point of view, tone, restrictions, and requirements for this work |
| Writing style profile | Summarize the language and stylistic habits you approve of |
| Project reference analysis | Study the structure and techniques of specific works and examine research materials |
| Requirements for this generation | Specify what may change this time and what must be kept |

If the three conflict with each other, organize the requirements first to avoid repeated trial generation. Learning and calibration both invoke models; selecting a small amount of representative corpus is easier to judge the effect than indiscriminate repetitive analysis.

Related: [Project references](/en/features/longform/references) · [Costs](/en/guides/token-cost).

## <span id="when-sample-statistics-show-not-recorded" class="project-doc-anchor" aria-hidden="true"></span>Sample statistics show “Not recorded” {#sample-statistics-not-recorded}

If an existing style profile is missing its sample chapter count or character count, the corresponding statistic shows “Not recorded.” You can still read and edit the profile, and edits are saved when the field loses focus. You don’t need to delete the profile or repeat the style analysis just to fill in the statistics. “Not recorded” does not mean the profile is missing, and it will not automatically fill in the work’s data. Existing zeroes and other valid numeric values are shown as they are. Reopen the page to check the content, then use “Injection active” or “Off” to decide whether to include the profile in future generations.

Basis for the fix: [PR #171](https://github.com/yuanbw2025/storyforge/pull/171).
