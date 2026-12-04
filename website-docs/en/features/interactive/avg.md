---
productId: upper.avg
status: preview
lastVerified: 2026-11-25
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="avg-and-visual-novels" class="project-doc-anchor" aria-hidden="true"></span>AVG and Visual Novels {#avg-与视觉小说}

## <span id="choose-an-available-path-first" class="project-doc-anchor" aria-hidden="true"></span><span id="first-choose-a-path-that-is-available-now" class="project-doc-anchor" aria-hidden="true"></span>First choose a path that is available now {#先选择现在可用的路径}

- Want to finish a preview with your own dialogue and existing assets? Start with the [first game assembly tutorial](/en/guides/avg-first-game). Play through both presets, then edit the text, rules, and stage bindings.
- Want the model to create images or voice the dialogue line by line? First check the availability requirements in the [media assets tutorial](/en/guides/avg-ai-media). Generation, adoption, or prototype acceptance may be disabled. Being able to read old records or play existing audio does not mean new tasks can run.
- Want to continue an existing story? Find the original record under “Saves and Routes” and check the original product version first. Revising a new version does not automatically overwrite old saves.

The experimental steps below apply only in environments where the relevant production capabilities are enabled. If those capabilities are disabled, keep the drafts and existing media assets first; do not force execution by modifying backups, rule versions, or run records.


If this is your first project, follow [Create your first AVG with your own text and assets](/en/guides/avg-first-game) to build a playable preview, then follow [AVG images and sound](/en/guides/avg-ai-media) to add media assets. This page retains the feature overview and the history of fixes. See the two hands-on guides for the buttons to use, the order in which to accept candidates, and where you might get stuck.


## <span id="recommended-workflow" class="project-doc-anchor" aria-hidden="true"></span>Recommended workflow {#推荐流程}

1. Set your goals in “Production Desk → Story and Experience” and plan the branches in “Routes and Ending Goals”.
2. Select a world version and use “Plan Discussion” to confirm the candidates and the production plan.
3. Start the “Production Workflow” and review “Narrative Graph and Dialogue” and “Variables and Endings”.
4. Check assets and staging references in “Backgrounds and Character Sprites”, “Audio and Staging”, and “Asset Management”.
5. Run “Checks and Playtesting”, resolve any issues, and keep the release version.
6. Play it in “Play → Player Stage” and manage your progress in “Saved Games and Routes”.

## <span id="text-and-presentation" class="project-doc-anchor" aria-hidden="true"></span><span id="how-text-and-presentation-relate" class="project-doc-anchor" aria-hidden="true"></span>How text and presentation relate {#文本与演出怎样关联}

Story beats can be linked to staging details such as backgrounds, characters, and audio. Missing assets or incorrect references affect the staging. Successful text generation does not mean the audiovisual delivery is complete.

Check that each key route can reach its intended ending, and verify the state of the stage after loading a saved game.

## <span id="experimental-images-voice-and-local-prototypes" class="project-doc-anchor" aria-hidden="true"></span><span id="experimental-workflow-for-images-voice-over-and-local-prototypes" class="project-doc-anchor" aria-hidden="true"></span>Experimental workflow for images, voice-over and local prototypes {#图片、配音与本地原型的实验流程}

In an available development preview, open the relevant media assets panel from the author workspace. First establish what you need, the intended use, the source, and the usage rights. Image and audio services are configured separately. Saving a requirement does not automatically send a request.

1. In “Image Production,” you can manage backgrounds, character families, reference images, and candidate originals. Images used only as references for generation are not automatically added to the performance. After generation, first check the originals, their exact sources, and the cost records. Then review the intended use and usage rights and explicitly select the images to use.
2. When local editing is needed, verify the input images, the recipe, and the output version. Local operations such as compositing regions from two images and editing foregrounds or expressions retain their sources and receipts. Do not adopt the results directly if processing is incomplete, the review has flagged a blocking issue, or the source has expired. Being able to view existing requests does not mean that new image calls are enabled in the current environment.
3. In “Line-by-Line Voiceover Requests,” select 1～8 lines from saved dialogue. Verify the speakers, service capabilities, permitted voices, and delivery, then explicitly start production. Wait for the entire batch to finish before listening to each line, comparing the originals with the processed results, and confirming which to adopt. Do not assume production is complete just because audio files have already appeared.
4. In the performance, check how voiceover, BGM, ambient sound, and sound effects are linked and layered during playback. Adopting an audio item does not mean that all dialogue has been voiced. If production fails or is interrupted, resume in the original slots; the originals and previous versions are retained.
5. After playtesting, select a completed playtest save in “Local Prototype Version Acceptance,” check the routes and frozen media assets, and explicitly save the local prototype. Start a separate save from that version. Create a new Build for any changes; the old version is not overwritten.

Use a [full backup](/en/guides/backup-restore) when migrating, then verify media assets, sources, and frozen versions after restoring. The combinations of the nine types of media assets and the restore checks in the project do not replace each work’s narrative, visual, audio, or commercial acceptance checks. Reference: [PR #219](https://github.com/yuanbw2025/storyforge/pull/219).

## <span id="current-boundaries" class="project-doc-anchor" aria-hidden="true"></span>Current boundaries {#当前边界}

The built-in works use hand-prepared plots and assets to show a playable result. This does not mean that works of the same quality can be generated automatically from any world. Audio and visual assets require lawful sources and actual service support.

Further reading: [Shared workflow for interactive products](/en/features/interactive/) · [Backup and restore](/en/guides/backup-restore).

## <span id="november-25-compact-library-and-production-pages" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-compact-work-library-and-production-page" class="project-doc-anchor" aria-hidden="true"></span>November 25: Compact work library and production page {#_11月25日-紧凑作品库与制作页}

The work library now has a compact toolbar for creating and searching works, a no-results message, and an option to clear the search. Long titles wrap so they remain fully visible, the production and assembly areas have less redundant whitespace, and examples use the product’s own compact shell. The player stage and main text dimensions, save conflict handling, explicit start, candidate confirmation, and publishing flow all work as before. Based on #585.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-draft-deletion-and-the-works-library" class="project-doc-anchor" aria-hidden="true"></span>November 19: Draft deletion and the works library {#_11月19日-草稿删除与作品库}

The tabletop RPG and AVG libraries now offer deletion with confirmation. For text adventures, only production drafts that have not yet been executed can be deleted. Back up first and verify the target: deletion cannot be undone once confirmed. The original world, the original novel, and other works will not be deleted. Deletion is denied if the target has already been executed, its version has changed, or it does not belong to the expected record. Refreshing does not bypass these checks. Based on #466.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

Quick save reports completion only after the checkpoint has actually been written. You can still save while the sound status is updating. Restoring or continuing the original task does not regenerate saved results. After changing assets, revalidate against the original version. For local foreground processing, verify the tools actually installed and the processing result. Without a valid result, do not treat an old image or placeholder content as completed work. Based on [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#401](https://github.com/yuanbw2025/storyforge/pull/401), and [#429](https://github.com/yuanbw2025/storyforge/pull/429).


> Preview: The author workspace, production revisions, publishing, and player saves are now integrated. The literary and audiovisual quality of general-purpose generation still needs to be validated for each work.

Go to “AVG → Works Library”. You can start with the [built-in works that don’t require an API](/en/guides/examples) to get familiar with the setting and choices.
