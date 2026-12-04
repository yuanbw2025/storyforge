<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="project-references-work-analysis-and-retrieval" class="project-doc-anchor" aria-hidden="true"></span><span id="project-references-work-analysis-and-research" class="project-doc-anchor" aria-hidden="true"></span>Project References, Work Analysis, and Research {#项目参考、作品分析与资料检索}

## <span id="walkthrough-study-a-reference-work" class="project-doc-anchor" aria-hidden="true"></span><span id="follow-along-study-a-reference-work" class="project-doc-anchor" aria-hidden="true"></span>Follow along: Study a reference work {#跟着做-研究一份参考作品}

1. Under “Long fiction workbench → Inspiration and references → Project references and analysis”, add or select a source and enter its title, author, reference type and points of interest. For example, select “Story reference” and specify “Study the pacing of clue reveals without borrowing characters or plot.”
2. For references uploaded as original texts or imported from existing documents, first verify the original and the target work. If you see a notice about a matching name or original, review the existing record before deciding whether to continue. The notice does not trigger a merge.
3. On the analysis page, choose “Shallow · Save tokens” or “Deep · Close reading by chunk”. On your first pass, use shallow analysis to check chapter detection. Switch to deep analysis when you need to study every chunk, and budget for the cost and time.
4. Enter the source type, intended use and source notes. Review the declaration before checking the confirmation box. With “Research material / Source unconfirmed”, you cannot select restricted uses such as creative reference or writing a continuation. Changing a dropdown selection does not grant permission.
5. Once analysis starts, check the current stage and see which chunks succeeded or failed. If interrupted, first reopen the original run to resume it. If the outcome is unknown, keep the original and the record; do not repeatedly restart analysis of the whole book.
6. When analysis is complete, select the analysis version, read the report and “Changes before activation”, then explicitly set it as the version in use. Switching to a report to view it does not activate it.
7. Try a small, narrowly scoped writing task and check which references were actually used. If a reference was not used, first check the intended use and source selections rather than pasting the full reference into every prompt.

Analysis results are not facts about this work. To share publicly, generate a separate public preview and check the selected content and quotations word for word. Do not upload private originals, unselected notes, or an entire third-party novel as part of the report.


## <span id="sharing-novels-and-book-analysis-publicly" class="project-doc-anchor" aria-hidden="true"></span><span id="share-novels-and-analyses-of-works-publicly" class="project-doc-anchor" aria-hidden="true"></span>Share novels and analyses of works publicly {#公开分享小说与作品分析}

In the novel section, select the chapters to make public, or choose analysis content under “Document parsing → Project references → Work analysis.” Confirm the chapters, analysis items, synopsis, and genre separately. Check the actual content of “Generate public preview” word for word, then enter your public pen name and license and confirm that you have the right to publish. The email verification code is for signing in to your community account; you can continue writing locally without it.

Your submission is a fixed snapshot of the content selected at the time. After submitting, check the result in “My Submissions and Review Status.” Content is made public only after approval, and cases that are difficult to assess are referred for manual review. You can read in “Reading Space: Bookshelf, Messages, and Flower Baskets,” or go to “Manage Submissions and Work Updates” to view or withdraw a submission or file an appeal. Before withdrawing a submission, confirm which version you want to withdraw. Unselected chapters, notes, original files, prompts, and local settings stay on your device. You’re responsible for verifying that you have the right to publish quotations from analyses and third-party content. See [PR #234](https://github.com/yuanbw2025/storyforge/pull/234) for the related deliverables.

## <span id="choose-the-right-purpose" class="project-doc-anchor" aria-hidden="true"></span><span id="choose-a-suitable-use" class="project-doc-anchor" aria-hidden="true"></span>Choose a suitable use {#选择合适的用途}

| What you want to do | Where to go |
| --- | --- |
| Import the text of your own novel into a work | Document import |
| Study the structure, characters, or writing techniques of a reference work | Project references and analysis |
| Learn your writing habits from the text you’ve revised | Writing style learning |
| Manage material you need to look up while writing | Research materials and search |

Keeping these uses separate helps you avoid importing a reference novel’s characters and plot into your own work.

## <span id="analysis-depth-and-source-use" class="project-doc-anchor" aria-hidden="true"></span><span id="depth-of-analysis-and-source-use" class="project-doc-anchor" aria-hidden="true"></span>Depth of analysis and source use {#分析深度与来源用途}

Reference analysis offers different levels of depth; choose the one that suits your needs first. Long material may be processed in chunks, with progress and analysis versions recorded. A deeper analysis isn’t better for every task, and it means more model calls and more waiting.

Check the source type, permitted uses, and rights notice. Research materials and materials of unknown origin are subject to stricter limits on use. Permission to analyze material is not permission to copy it into a work presented as original.

## <span id="pending-active-and-historical-versions" class="project-doc-anchor" aria-hidden="true"></span><span id="versions-awaiting-confirmation-in-use-and-archived-in-history" class="project-doc-anchor" aria-hidden="true"></span>Versions awaiting confirmation, in use, and archived in history {#待确认、当前使用和历史版本}

Once an analysis is complete, it first awaits confirmation. Review the new report and how it differs from the current analysis, then set the appropriate analysis version as active. Older reports are kept in the history instead of being overwritten each time you run an analysis.

A failed or canceled analysis has not taken effect. After uploading again or rerunning the analysis, check which version is still in use.

## <span id="how-it-affects-writing" class="project-doc-anchor" aria-hidden="true"></span>How it affects writing {#怎样影响写作}

Reference analysis turns source materials into conclusions you can verify. Whether the model reads those conclusions in later generation tasks depends on the current task, the reference settings, and the context actually provided. Adding a file to the library does not mean the model reads it in full every time.

Historical facts, narrative techniques, and the original work’s fictional setting should be understood separately. When citing research materials, you still need to verify the evidence. Drawing on writing techniques does not mean copying the plot and characters.

## <span id="difference-from-longform-memory" class="project-doc-anchor" aria-hidden="true"></span><span id="how-it-differs-from-long-fiction-memory" class="project-doc-anchor" aria-hidden="true"></span>How it differs from long fiction memory {#与长篇记忆的区别}

Project references preserve external materials and analysis; the main text, confirmed facts, summaries, and chapter-end statuses of this work constitute its own continuity basis. External references cannot override facts already confirmed by this work.

Related: [Import](/en/guides/import) · [Style learning](/en/features/longform/style-learning) · [Continuity](/en/features/longform/continuity).

## <span id="november-29-read-large-reference-sources-on-demand" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-read-the-original-text-of-large-references-on-demand" class="project-doc-anchor" aria-hidden="true"></span>November 29: Read the original text of large references on demand {#_11月29日-大参考原文按需读取}

Both direct uploads in References and documents converted to references store the original text in chunks. Shallow and deep analyses read only the chunks they currently need and continue reading the same version after a refresh. Reading and saving show progress and can be canceled. After you cancel or leave, no new model requests start. If the source is damaged, a scope boundary is crossed, or storage fails, processing stops with the current state intact. Not every failure is treated as an author cancellation. Importing a large file in full does not mean the model has analyzed every character of the book (#737/#769/#770/#844/#857).

Check the analysis version, the original, and the current work separately. If saving a reference note fails, the input is retained. Wait for the save to finish before switching references, filtering, changing detail tabs, or deleting. An invalid fingerprint for the original or a source mismatch blocks analysis. Recovery resumes with the original candidate without repeating the request. Save the original separately. For what backups cover, see [Import](/en/guides/import) (#724/#744/#854).


## <span id="november-21-complete-reference-material-and-layered-continuation" class="project-doc-anchor" aria-hidden="true"></span><span id="november-21-complete-book-breakdown-materials-and-continued-work-on-layering" class="project-doc-anchor" aria-hidden="true"></span>November 21: Complete book breakdown materials and continued work on layering {#_11月21日-完整拆书资料与分层继续}

Close reading, synthesis, character consolidation, and original creative use retain complete source entries. Evidence from later passages is no longer hidden by limits to the first few blocks per dimension, fixed short-sentence lengths, or similarity between sentence openings. The synthesis shows how much has been read. Older reports are not rewritten automatically; review the candidates before selecting one for current use. Based on #521.

Book analysis is organized dynamically into batches and levels according to actual service capacity. The full source text, leaf-level analyses, original responses at every level, and source evidence are retained. Analysis can resume from known checkpoints; if it cannot be completed, it is clearly marked as incomplete. Removing this feature’s previous fixed limits on sources and outputs, chunk length, and version count, along with its automatic cleanup restrictions, does not mean service capacity is unlimited. Unknown requests, permission or balance issues, and expired results do not trigger silent resubmission. Based on #558.

**Book deconstruction is built into the code and does not require configuring prompts for it.** The four entry points for book deconstruction templates added in #534 were removed in #536. Legacy author templates are still retained and can be imported and exported for compatibility, but they are no longer involved in book deconstruction. Reverse-engineering inspiration and the five preparation actions still support templates. You still need to review the model’s results against your own materials; do not treat the synthesis report as original manuscript text.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

Document parsing first saves a recoverable candidate and writes it to the original work only after the author checks and confirms it. When reselecting a file, changing the source, or switching works, do not overwrite the new target with the old result. Reference analysis keeps its sources private and does not automatically merge existing characters. When refreshing or resuming a failed task, recover the original attempt, raw response, and usage first. If the balance is insufficient or the outcome is unknown, retain the state and do not automatically send another paid request. Based on [#307](https://github.com/yuanbw2025/storyforge/pull/307), [#386](https://github.com/yuanbw2025/storyforge/pull/386), and [#403](https://github.com/yuanbw2025/storyforge/pull/403).


Path: Long Fiction Workspace → Inspiration and References → Project References and Analysis. Reference materials are for learning and supporting your work. Uploading them does not make them part of the work’s canon.
