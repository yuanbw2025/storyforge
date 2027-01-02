<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="avg-produce-images-and-voice-and-bind-them-to-staging" class="project-doc-anchor" aria-hidden="true"></span><span id="avg-produce-images-and-voice-overs-and-integrate-them-into-the-presentation" class="project-doc-anchor" aria-hidden="true"></span>AVG: Produce images and voice-overs and integrate them into the presentation {#avg-生产图片、配音并接入演出}

## <span id="route-failures-to-the-right-control" class="project-doc-anchor" aria-hidden="true"></span><span id="where-to-go-back-first-to-resolve-each-type-of-failure" class="project-doc-anchor" aria-hidden="true"></span>Where to go back first to resolve each type of failure {#哪种失败先回哪里处理}

| What you see | What to check and do |
| --- | --- |
| The Generate button is missing or a message says the experiment is disabled | This entry point is not currently available. Keep existing outputs and do not manually change the toggle to bypass the restriction |
| An imported image does not appear in the playtest | In Stage Performance, bind an asset of the right type at the appropriate point in the dialogue and with the right timing, then generate a new preview |
| The character sprite button is unavailable | Check both the character list and the character sprite assets. A regular background image cannot be bound as a character sprite |
| A character’s appearance changes between shots | Check the character and costume references, the asset version actually accepted, and the shot requirements |
| The voice-over for a line does not match the text | Check the text associated with line and the accepted audio track. Editing the dialogue does not regenerate the existing track |
| The service reports an error or the outcome is unknown | Keep the original request or candidate. Check the service and the original run before deciding whether to send a new request |
| Existing audio plays but cannot be accepted or published | Read-only playback and eligibility for the current production are separate. Follow the availability conditions shown in the current interface |

When previewing audio, listen to at least the names, pauses, emotional delivery, and endings of long lines. Don’t accept assets in bulk after listening to only the first second. When reviewing images, check the characters, props, text, and whether the main subject is intact; don’t rely on thumbnails alone. Record exactly which asset and which preview passed review. After any revision, recheck the associated dialogue or shots.


First, finish preparing the draft, sources, and rules for [Your first AVG](/en/guides/avg-first-game). This tutorial covers an additional media asset workflow, not a separate story production process. Being able to review requirements or see files or a generation button does not mean the current environment allows you to run generation, adopt the output, or publish it. For experimental features, follow the prompts shown, and do not change local flags to bypass restrictions.

## <span id="prepare-three-things" class="project-doc-anchor" aria-hidden="true"></span><span id="prepare-three-things-first" class="project-doc-anchor" aria-hidden="true"></span>Prepare three things first {#先准备三件事}

- Save the text and dialogue first, then decide which scenes need backgrounds, which characters need sprites, and which lines need voice-over. If you change a line later, recheck the original voice-over.
- Check the text, image, and voice-over services separately. A successful text API test does not mean the image or audio APIs are available. Call the relevant service only after generation has been explicitly started; charges may apply.
- Document the source, intended use, and usage rights for each asset. Images provided only as generation references do not automatically become on-stage sprites, and the author must review the generated results.

## <span id="a-images-from-requirements-to-stage" class="project-doc-anchor" aria-hidden="true"></span><span id="a-images-from-requirements-to-the-stage" class="project-doc-anchor" aria-hidden="true"></span>A. Images: from requirements to the stage {#a-图片从需求到舞台}

1. In the assembly workbench, go to “Assets” and look for “Image Production” or “Professional Visual Planning (Experimental),” whichever is currently available. If the panel is hidden, disabled, or indicates that it cannot run, save your requirements first and use the import workflow with your own lawfully acquired assets. Clicking Generate repeatedly will not fix this.
2. Specify the purpose, references, targets, and image links for each character or scene. For a professional plan, first check the current visual scope and version. If an existing preview needs rework, return to the production page, choose “Start revision from this preview,” and save.
3. Review the requirements and resource limits for this batch, then explicitly run the currently confirmed plan or image task. Do not start another batch to overwrite a request that is still running.
4. Wait for the results and for production to finish, then check the original images, exact version, source, and usage. Handle failures and unknown outcomes separately: if the outcome is unknown, check the original task and recovery records first, and do not resubmit automatically.
5. Open Visual Review and check composition, character consistency, transparency and foreground use, dimensions, rights, and any blockers. Then explicitly select the image for use. A file’s existence does not mean it has passed review or been adopted.
6. If you need to composite regions from two images, process a foreground, or adjust an expression, verify the input images, recipe, output, and evidence of processing. If local tools or valid results are missing, stop that processing and keep the originals. Do not pass off an old image as a new processing result.
7. Return to “Performance and Voice-over” to check how scenes, characters, and lines are linked to the actual images. Then go to “Production and Playtesting,” reconfirm the affected candidates, and generate a new preview. Integration is complete only once you actually see the stage.

## <span id="b-per-line-voice-from-requirements-to-listening" class="project-doc-anchor" aria-hidden="true"></span><span id="b-line-by-line-voice-over-from-requirements-to-audio-review" class="project-doc-anchor" aria-hidden="true"></span>B. Line-by-line voice-over: from requirements to audio review {#b-逐句配音从需求到审听}

1. Open “Line-by-line voice-over requirements” and select 1–8 lines from the saved dialogue. Check the speaker, voice, service capabilities, and delivery. Enter settings for this run, such as speaking rate, if needed.
2. Save and check the requirements for this batch. If you see “Experimental voice-over production is not yet available” or “Voice-over prototype approval and publishing are disabled,” you can save the requirements and view past records, but don’t assume from the tutorial that new generation or the local prototype is available.
3. When the current environment allows it, explicitly run the confirmed voice-over tasks and wait for the entire batch to finish. “Stop waiting” keeps the records available; it does not prove that the server canceled the work or that no charges were incurred.
4. Play each line in the audio review panel. Compare the original and processed audio, check for missing lines, misreadings, character voices, clipped beginnings or endings, and volume, then explicitly adopt the results you approve. If audio files appear while production is still in progress, wait for it to finish first.
5. In the performance, verify which voice-over clips are linked to which lines. Separately check the timing of the background music, ambient sound, and sound effects. Adopting one audio clip does not voice all the dialogue. After editing dialogue, review the original voice-over again; don’t reuse it just because the filename is unchanged.
6. Generate a new preview and playtest it from the beginning. Check what actually happens to the audio when switching dialogue, pausing, and resuming from a saved game.

## <span id="c-accept-and-revise" class="project-doc-anchor" aria-hidden="true"></span><span id="c-check-the-result-and-continue-editing" class="project-doc-anchor" aria-hidden="true"></span>C. Check the result and continue editing {#c-验收和继续修改}

When “Local Prototype Version Acceptance” exists and is open, select a playtest save that was actually completed in this preview, verify the route, frozen media assets, and declarations, then save the prototype. Closed audio or visual factories should not prevent read-only playback of an existing qualifying version, but they may prevent new generation, adoption, or prototype acceptance this time.

A revision creates a new version without changing the old one. After importing a backup, if prompted to “Recheck imported visual evidence” or “Recheck imported audio evidence”, use that option first to review the existing results. This neither regenerates them nor grants new authorization. Before migrating, [export a full backup](/en/guides/backup-restore) and keep the original images, audio and versions.

## <span id="check-a-long-recording-after-restoring-a-backup" class="project-doc-anchor" aria-hidden="true"></span>Check a long recording after restoring a backup {#恢复后怎样核对长音频}

During assembly and recovery, verification uses less temporary memory and still requires an exact match for the original audio bytes. If prompted, choose “Revalidate imported audio proof”, then check the linked line in “Audio and staging”. Listen to the start and end and advance one line to check for overlap. If verification fails, keep the original audio and backup. Check the version before making changes and avoid replacing the original with a recompressed file.

## <span id="completion-checklist" class="project-doc-anchor" aria-hidden="true"></span>Completion checklist {#完成清单}

- Every accepted image has a concrete use, a source, and an exact version; it actually appears on the stage.
- Every accepted audio clip has been listened to and linked to the correct dialogue; background music and sound effects do not overlap where they shouldn’t.
- Key routes have been played and saves loaded; the checks were run on the current preview, not on an example or an older version.
- Keep a backup; let actual authors or players judge artistic quality rather than treating automated checks as aesthetic approval.
