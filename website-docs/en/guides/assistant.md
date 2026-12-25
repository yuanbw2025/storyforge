<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="companion-discussion-and-voice-controls" class="project-doc-anchor" aria-hidden="true"></span><span id="luniang-open-discussion-and-voice-controls" class="project-doc-anchor" aria-hidden="true"></span>Luniang, open discussion and voice controls {#炉娘、自由讨论与语音操作}

## <span id="discuss-first-then-decide-whether-to-write" class="project-doc-anchor" aria-hidden="true"></span><span id="discuss-first-then-decide-whether-to-write-it-in" class="project-doc-anchor" aria-hidden="true"></span>Discuss first, then decide whether to write it in {#先讨论-再决定是否写入}

Open the writing assistant in the Long fiction workspace and first confirm the current work and task. You can ask it to discuss questions like “Why doesn’t the protagonist just call the police?” or “Where does this dialogue feel repetitive?” Its replies don’t automatically become part of the manuscript or establish facts about characters or the world.

1. State the specific question and its limits, for example: “Just compare the two endings; don’t edit the main text yet.” Don’t let a vague request to “improve the whole book” change several levels at once.
2. Read the suggestions. If you’re ready to proceed, check which items will be handled, the sources, and the scope of the plan. Then explicitly start as directed on the page.
3. After generation, review the candidate and the evidence. If you make edits, wait for them to be saved before deciding whether to accept or reject the candidate. Even if the assistant says “Done,” go back to the target field to verify the actual content.
4. After an interruption, resume the original task rather than resending the entire set of instructions. If you can’t find the task, check the [task center on the home page](/en/guides/workspace) first and keep the existing results.

The creative assistant is different from the [character chat product](/en/features/interactive/character-chat): the former helps authors with their current work, while the latter is for creating playable character-interaction works with separate saved games.

## <span id="resume-a-task-in-its-original-conversation" class="project-doc-anchor" aria-hidden="true"></span>Resume a task in its original conversation {#在原会谈恢复中断的任务}

1. Open the writing assistant in the original work and return to the interrupted conversation. Review pending candidates first. When you see the unfinished task notice, click “Resume from interruption” once and wait for the saved results to be checked.
2. If you chose the wrong task, click “Stop” or switch conversations during the check. A late lookup will not start the old task. If the request has already gone out, check model activity and usage first.
3. If the check fails, keep the error message and see whether the task is still resumable in the original conversation. Review existing candidates before sending the same instruction again.

## Generate a full book first draft from a single idea {#one-click-book}

This entry point is located in **Standalone Long fiction Workbench → Agent → Forge Maiden Dialogue**. It sequentially prepares settings, characters, main and sub plots, volume outlines, chapter outlines, scene detailed outlines, main text, and inter-chapter handover memory; the generated content remains in the draft initially, and you decide whether to adopt it at the end. If you only want to review and proceed chapter by chapter, continue using the [Step-by-step Long fiction](/en/features/longform/) process.

New interactive whole-book tasks treat length as guidance by default, so a complete but short chapter can proceed to review. Explicitly selecting “Automatically expand short chapters for this run” below the start button permits at most 2 extra calls per chapter, sharing that allowance with truncation continuation. A complete short draft takes precedence over a longer unfinished one. Incomplete chapters or missing valid handoff memory cannot be presented as a complete book candidate. Historical and externally authorized tasks retain their original authorization when resumed; settings changes do not silently rewrite it.

### <span id="do-a-small-scale-exercise-first" class="project-doc-anchor" aria-hidden="true"></span>Do a small-scale exercise first {#先做一次小规模练习}

1. In the long fiction library, select "New Long Fiction", enter the book title, and click "Create and Open Workbench". For first-time practice, it is recommended to create a new empty work to avoid confusion between existing settings and the new draft.
2. Switch to the **Agent** creation mode in the Workbench, write a brief idea in the "Tell the Main Agent your goal" input box, or discuss with the assistant first and then add the requirements for this session. For example:

   > A harbor that retreats one minute every day. A clock-repair apprentice discovers his mother's disappearance is linked to the last ship. Write it as a suspenseful adventure with a definitive ending; the protagonist must actively pay a price, and the ending must resolve the disappearance clues.

3. In "Long Fiction First Draft", click "Length Settings" and fill in "Total Target characters" and "Target characters Per Chapter". The current default is **1,000,000 characters, 3,000 characters per chapter, planned for 21 volumes and 334 chapters**; for the first run, change it to **12,000 characters, 2,000 characters per chapter** to verify the workflow for 6 chapters.
4. Check the number of volumes and chapters and the estimated model calls below the button, and prepare the actual connection according to [Model Configuration](/en/getting-started/model-config). The default one-million-character target displays an estimate of 691 calls; format corrections or content completion may increase the number; the estimate is not a cost cap or a time guarantee.
5. Click "One-Click Long Fiction" to start calling the model. Keep the page open to view the "Generating" stage, generated chapter count, and "Validated" character count. Do not modify settings, templates, or connections that this run depends on while writing.

![Button for one-click long fiction writing, default volume and chapter planning, estimated call count and length settings](/images/tutorials/en/longform/one-click-book.png)

The screenshot shows a blank sample work in the actual local interface. It only shows length settings; no model generation was started.

### <span id="pausing-resuming-and-failure-handling" class="project-doc-anchor" aria-hidden="true"></span>Pausing, Resuming and Failure Handling {#暂停、继续与失败处理}

| Operation or Status | How to handle |
| --- | --- |
| "Pause after this step completes" | Wait for the current step to end before stopping; suitable for continuing later |
| "Stop current request" | Stops local waiting; does not necessarily mean the server has stopped or no billing occurred; check the original task status first |
| Refresh or close page | Writing will not continue in the background after closing; return to the original work and session, verify the draft, then click "Continue writing" |
| Explicit service error or recoverable pause | Check the original error; when the UI allows, continue the same round without starting a new entire book task |
| "This round was interrupted" / Unknown result | Retain evidence; first preview and export generated content; do not resend requests of uncertain completion |
| "Historical drafts" | Switch between old drafts in the same session; old "Adopt as new volume" and new "Adopt entire book" are handled at their respective entry points |
| Draft restored from backup | Can be read and exported; backup does not carry the original machine's generation and adoption authorization |

### <span id="check-the-draft-then-adopt-it-to-the-workshop" class="project-doc-anchor" aria-hidden="true"></span>Check the draft, then adopt it to the workshop {#检查初稿-再采纳到工作台}

1. Expand “View Full Book Settings and Outline,” and check the world-building and history, characters, story core, and main/subplots. Switch to “Volume Outline,” and read the chapter outlines and scenes volume by volume.
2. Expand “Preview Draft,” and use the chapter dropdown to check the main text, especially the opening, cross-volume handoffs, and ending. You can use “Export Draft” at any time to save the current available main text as TXT; this is not a complete project backup.
3. After everything is completed and the adopt button is displayed, verify the current work, then click “Adopt Full Book.” This adds new volumes, chapters, and main text in a single transaction, and fills in the settings that are permitted for writing. Existing non-empty settings and characters with the same name are not directly overwritten by the candidate.
4. After “Full Book Adopted” is displayed, click “Open Main Text,” check chapter outlines, scenes, and main text volume by volume, then export a complete project backup. Write failures will roll back; partial adoption is not treated as a full book success.
5. Use “End Task” when no longer continuing the current run; export the draft you wish to retain first, rather than relying on repeatedly creating new tasks to clear interruptions.

A one-million-character count is a creative target; full structural and character-count checks do not guarantee literary quality. First check short samples for characters, causality, repetition, and endings, then decide whether to invest in long tasks. See [Compatibility Notes](/en/updates/compatibility) for version applicability.

## <span id="appearance" class="project-doc-anchor" aria-hidden="true"></span><span id="adjust-appearance" class="project-doc-anchor" aria-hidden="true"></span>Adjust appearance {#调整形象}

Open “Luniang · Assistant settings”. “Show original assistant artwork” controls visibility. Use “Change portrait” to select a PNG, JPG or WebP image, or “Restore original Luniang artwork” to return to the built-in image. The portrait and preferences are saved only in the current browser. They do not change your work’s character sheets or replace artwork for game characters.

## <span id="voice-input-inspect-the-transcription-before-sending" class="project-doc-anchor" aria-hidden="true"></span><span id="voice-input-still-check-the-text-after-recognition" class="project-doc-anchor" aria-hidden="true"></span>Voice input: still check the text after recognition {#语音输入-识别后仍要检查文字}

1. In “Listen to You,” choose browser-based speech recognition or configure a speech recognition service. The browser option depends on device support, and the browser vendor may process the audio online.
2. For the service option, enter the service address, model, and required credentials, and select a microphone. Click “Grant permission and refresh microphone list,” then grant the system permission. The service must actually provide a compatible speech recognition interface; you can’t simply enter the name of a text-writing model.
3. Start recording, then wait for recognition after you stop. With the service option, each recording is limited to 60 seconds. Audio is sent to the service you configured and is not saved to the work.
4. The recognized text goes into the input box first. Check names, numbers, and negations before sending. Voice input won’t confirm plans or adopt candidates on your behalf.

## <span id="reading-aloud" class="project-doc-anchor" aria-hidden="true"></span><span id="read-aloud-choose-a-voice-first-then-decide-whether-to-play-automatically" class="project-doc-anchor" aria-hidden="true"></span>Read aloud: choose a voice first, then decide whether to play automatically {#朗读-先选声音-再决定是否自动播放}

In “Listen to Her”, choose a voice available through your browser and system, or configure a text-to-speech service. If you use a service, also enter a valid voice ID. If you need speech in Chinese, make sure both the server-side model and the voice support Chinese.

Choose a playback device and grant permission. If the device isn't supported, playback uses the system's default output. You can start reading aloud manually and stop playback at any time. Automatically reading the start of new replies is off by default. When enabled, it reads up to 400 characters; manual read-aloud is limited to 2,000 characters each time. Playback stops when you start speaking. The browser uses voices provided by your device, so the same female Chinese voice may not be available on every device.

## <span id="troubleshooting" class="project-doc-anchor" aria-hidden="true"></span><span id="what-to-check-when-something-goes-wrong-and-in-what-order" class="project-doc-anchor" aria-hidden="true"></span>What to check when something goes wrong, and in what order {#出错时检查顺序}

| Symptom | Check first |
| --- | --- |
| No microphone list | Check browser permissions and system input devices, then refresh |
| Recording succeeds but recognition fails | Check the service address, model, credentials, cross-origin settings and service status |
| Text but no sound | Check the output mode, voice, system volume and output device |
| Voice disappears after switching devices | Select a locally available voice again or use the system default |
| The assistant replied but the work hasn’t changed | Check whether this was only a discussion and whether the candidate was saved and explicitly accepted |

Audio to be recognized and text to be read aloud are sent to the selected service. These functions do not automatically reuse the creative model’s API key. Do not clear work data to troubleshoot audio. For models and costs, see [Configuration](/en/getting-started/model-config) and [Usage history](/en/guides/token-cost).
