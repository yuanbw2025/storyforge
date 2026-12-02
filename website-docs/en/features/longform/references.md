# Project references, work analysis, and retrieval

## Walkthrough: study a reference work

1. Open **Longform workbench → Inspiration and references → Project references and analysis**. Create or select an entry, then fill title, author, reference type and notes. For a story reference, state “Study the timing of clues; do not reuse characters or plot.”
2. Upload source text or use a reference prepared through document import. Check the original and target work. Inspect matching-name or matching-file warnings before continuing; they do not merge records.
3. Choose shallow analysis for an initial chapter-recognition check or deep, block-by-block reading for more detailed study. Deep analysis can require more time and paid requests.
4. Set source type, intended use and provenance notes, then confirm the declaration. Research material and unknown sources cannot select restricted creative-reference or continuation uses. A dropdown choice does not create permission.
5. Track stages and successful or failed blocks. Resume the original run after interruption. Preserve the file and run when the outcome is unknown rather than repeatedly restarting whole-book analysis.
6. Select the completed analysis version, read the report and pre-activation differences, then explicitly make it current. Viewing a report alone does not activate it.
7. Try a narrowly scoped writing task and inspect its actual references. If a reference was not used, check purpose and source selection rather than pasting the whole reference into every prompt.

An analysis report is not Canon for your manuscript. Public sharing requires a separate preview and review of selected text and quotations; do not upload private originals, unselected notes or an entire third-party novel with the report.


## Sharing novels and book analysis publicly

Select public chapters at the novel entry, or select analysis content under Document parsing → Project references → Work analysis. Confirm chapters, analysis entries, description and genres separately. Inspect the exact generated public preview, enter a public pen name and license, and confirm publication rights. Email OTP signs into the community account while local writing remains independently available.

Submission creates a fixed snapshot of the selected content. Check My submissions and review status after submission. Content becomes public after approval, with uncertain cases sent for human review. Open Reading space for the bookshelf, messages and flower baskets, or Manage submissions and updates to inspect, withdraw or appeal a submission. Confirm the version before withdrawal. Unselected chapters, notes, source files, prompts and local settings stay on the device. Verify rights for quotations and third-party content in analysis. See [PR #234](https://github.com/yuanbw2025/storyforge/pull/234).

## Choose the right purpose

| Need | Appropriate entry |
| --- | --- |
| Import your own novel manuscript | Document import |
| Study a reference work's structure, characters, or techniques | Project references and analysis |
| Learn your own revised language habits | Style learning |
| Manage searchable creative research | Materials and retrieval |

Keeping these purposes separate prevents importing a reference novel's characters and plot as your own work.

## Analysis depth and source use

Choose the analysis depth needed. Long materials may be processed in chunks, with progress and analysis versions recorded. Deeper analysis is not always more suitable; it also means more model calls and waiting.

Check source type, usage scope, and rights notes. Research materials or unknown sources have stricter usage scope. Permission to analyze does not mean permission to copy into original work.

## Pending, active, and historical versions

Completed analysis starts pending confirmation. Review the new report and differences from the active analysis before activating an appropriate version. Older reports remain historical rather than being overwritten by every analysis.

A failed or cancelled analysis is not active. After re-uploading or reanalyzing, check which version is still in use.

## How it affects writing

Reference analysis turns materials into reviewable conclusions. Whether later generation reads them depends on the task, reference settings, and actual context. Putting a file in the library does not make the model read it in full every time.

Distinguish historical facts, narrative techniques, and fictional settings. Research still needs evidence checks; using a technique is not copying a plot or character.

## Difference from longform memory

Project references store external materials and analyses. Your own prose, confirmed facts, summaries, and post-chapter states provide continuity evidence. External references cannot override confirmed facts of your work.

Related: [Import](/en/guides/import) · [Style learning](/en/features/longform/style-learning) · [Continuity](/en/features/longform/continuity).

## November 29: Read large reference sources on demand

Direct reference uploads and document-to-reference imports store originals in chunks. Shallow/deep analysis reads the currently needed chunks and continues from the same version after reload. Reading/saving offers progress and cancellation; cancellation or leaving starts no new model request. Corrupt sources, wrong scope and storage failures stop with evidence retained instead of all being reported as author cancellation. Importing a large file does not establish that a model analyzed every word (#737/#769/#770/#844/#857).

Check the analysis version, original and current work separately. Failed reference-note saves retain input; changing reference, filter, detail tab or deleting waits for persistence. Invalid original fingerprints/inconsistent sources prevent analysis; recovery reuses candidates without resending. Keep originals separately; see [import](/en/guides/import) for backup boundaries (#724/#744/#854).


## November 21: complete reference material and layered continuation

Close reading, synthesis, character consolidation and original application retain complete source entries instead of hiding later evidence by early-block counts, short-string limits or similar sentence openings. Synthesis states its read scope. Old reports are not rewritten automatically; review candidates before choosing the active version. Based on #521.

Reference analysis batches/layers dynamically against actual service capacity, preserving complete originals, leaf analyses, raw responses at each layer and source evidence. Known checkpoints can continue; incomplete work is explicitly marked. Former fixed source/output/chunk/version-count and automatic-reclamation limits are removed for this feature, not service-capacity limits. Unknown requests, permission/balance failures and stale results are not silently resent. Based on #558.

**Reference analysis uses built-in code instructions and requires no reference-prompt setup.** The four templates introduced by #534 were withdrawn by #536. Historical author templates remain compatible with import/export but no longer drive reference analysis. Inspiration and the five preparation actions retain configurable templates. Review results against your own material; synthesis is not original prose.

## November 13: saving, recovery and usage checks

Document parsing first saves a recoverable candidate; only author confirmation writes to its original work. Replacing a file, changing its source or switching works prevents old results from overwriting a new target. Reference analysis keeps private sources separate and does not automatically merge existing characters. Reloading/continuing a failed task restores its original attempt, raw reply and usage; insufficient balance or an unknown outcome does not trigger another paid send. Sources: [#307](https://github.com/yuanbw2025/storyforge/pull/307), [#386](https://github.com/yuanbw2025/storyforge/pull/386), [#403](https://github.com/yuanbw2025/storyforge/pull/403).


Entry: Longform workbench → Inspiration and references → Project references and analysis (灵感与参考 → 项目参考与分析). References support learning and evidence; uploading a file does not make it an official setting of your work.
