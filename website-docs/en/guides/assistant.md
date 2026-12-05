# Companion, discussion and voice controls

## Discuss first, then decide whether to write

Open the creative assistant in the longform workbench and check the current work and task. Ask concrete questions such as why a protagonist avoids calling the police or where dialogue repeats. Discussion replies do not automatically become prose, character facts or world settings.

1. State a specific scope: “Compare these two endings without changing prose.” Avoid letting “improve the whole book” alter many layers at once.
2. Read suggestions. Before execution, inspect targets, sources and plan scope, then explicitly start through the page’s controls.
3. Inspect candidates and evidence, wait for edits to save, then adopt or reject. Verify formal fields even when the assistant says it finished.
4. Resume the original task after interruption. Inspect the [Home task center](/en/guides/workspace) before resending a whole instruction sequence.

The creative assistant differs from the [character-chat product](/en/features/interactive/character-chat), which produces playable character experiences and their own saves.

## Draft a whole book from one idea {#one-click-book}

Open **an independent longform workbench → Agent → the companion conversation**. This entry prepares settings, characters, main/subplots, volume and chapter outlines, scene plans, prose and evidence-backed chapter handoff memories. Results remain a draft until you adopt them. Use the [staged longform workflow](/en/features/longform/) if you prefer reviewing each chapter before advancing.

### Start with a small practice work

1. Create a new longform work in the library, enter a title and open its workbench. An empty practice work makes it easier to distinguish existing settings from new draft material.
2. Select **Agent** and enter an idea in the main Agent goal box. You may discuss it first and add requirements for this run. For example:

   > In a port that loses one minute every day, a clockmaker's apprentice discovers that her mother's disappearance is tied to the last departing ship. Write a mystery adventure with a definite ending, an active costly choice and a resolution of the disappearance.

3. In the longform draft panel, open **篇幅设置 (Length settings)**. Set the whole-book and per-chapter character goals. Defaults are **1,000,000 characters and 3,000 per chapter, planned as 21 volumes and 334 chapters**. For practice, use **12,000 and 2,000**, then inspect the six-chapter process.
4. Check the planned volumes/chapters and estimated model calls beneath the button, and prepare your actual [model connection](/en/getting-started/model-config). The default million-character plan estimates 691 calls; format repair or prose expansion can add calls. This is neither a spending cap nor a time guarantee.
5. **一键写长篇 (Draft longform)** starts model calls. Keep the page open and watch the stage, generated chapter count and verified character count. Avoid changing this run's source settings, templates or connection concurrently.

![Actual companion controls showing the whole-book button, default volume/chapter plan, estimated calls and length settings](/images/tutorials/longform/one-click-book.png)

The screenshot uses an empty example work in the actual local app. It shows controls only; no model generation was started.

### Pause, resume and handle failures

| Control or state | What to do |
| --- | --- |
| 本步完成后暂停 — pause after this step | Let the current step finish before pausing |
| 停止当前请求 — stop this request | Stops local waiting; it does not prove the remote service stopped or charged nothing. Inspect the original run |
| Reload or close the page | Writing does not continue in the background after closure. Return to the same work/conversation, inspect the draft and choose 继续写作 (Continue writing) |
| Explicit service error or recoverable pause | Inspect the error and resume the same run when allowed, rather than starting the whole book again |
| Interrupted / unknown outcome | Preserve evidence, preview/export saved prose and avoid resending a request with an uncertain outcome |
| 历史初稿 — previous drafts | Select a previous draft in the same conversation. Legacy “adopt as new volume” and current “adopt whole book” retain their own controls |
| Draft restored from backup | Read or export it; backups do not transfer the original machine's generation/adoption authorization |

### Inspect the draft before adopting

1. Expand **查看全书设定与大纲 (Book settings and outlines)**. Inspect world/history, characters, story core and arcs. Select each volume to inspect chapter and scene plans.
2. Expand **预览初稿 (Draft preview)** and select chapters, especially the opening, volume transitions and ending. **导出初稿 (Export draft)** saves the available prose as TXT; it is not a full project backup.
3. When the book is complete and adoption is available, check the target work and choose **采纳全书 (Adopt whole book)**. One transaction adds volumes, chapters and prose and fills eligible setting fields. Existing nonempty settings and same-name characters are not directly overwritten by candidates.
4. After **全书已采纳 (Whole book adopted)**, choose **打开正文 (Open prose)**, check the outlines/scenes/prose and export a full project backup. Failed writes roll back rather than count as partial whole-book success.
5. Use **结束任务 (End task)** when abandoning a run. Export prose you want to retain first; repeatedly starting new runs is not recovery.

The million-character target and structural/length checks do not establish literary quality. Inspect characterization, causality, repetition and the ending in a short sample before committing to long production. See [version compatibility](/en/updates/compatibility) for availability.

## Appearance

Open Companion assistant settings. Toggle the original assistant image, upload PNG/JPG/WebP artwork, or restore the original. Artwork and preferences stay in the current browser; they do not change character cards or game assets.

## Voice input: inspect the transcription before sending

1. Under listening/input, choose browser recognition or a configured speech-recognition service. Browser support varies and recognition may be processed online by its vendor.
2. For a service, provide its address, model and required credential, select the microphone and authorize/refresh devices. The service must actually implement compatible transcription; a prose-model name is insufficient.
3. Record, stop and wait for transcription. Service recordings are limited to 60 seconds per attempt, sent to the selected service and not saved as work content.
4. Text first enters the input box. Check names, numbers and negation before sending. Speech never confirms plans or adopts candidates automatically.

## Reading aloud

Choose a browser/system voice or configure speech synthesis under output settings. Service synthesis requires a supported voice ID; verify Chinese model/voice support where needed.

Select and authorize an output device, falling back to system default when unsupported. Manual reading can be stopped. Automatic reading is off by default and reads at most the first 400 characters of new replies; manual reading is limited to 2,000 characters per action. Starting speech stops playback. Device-provided voices cannot guarantee the same Chinese female voice everywhere.

## Troubleshooting

| Symptom | Check first |
| --- | --- |
| No microphone list | Browser permission, OS input device, then refresh |
| Recording works but transcription fails | Service address, model, credential, CORS and service health |
| Text appears but no sound | Output mode, voice, system volume and device |
| Voice missing after changing devices | Choose an available local voice or default |
| Assistant replied but work did not change | Discussion-only state, candidate saving and explicit adoption |

Audio and reading text go to the chosen speech service; prose-model keys are not automatically reused. Do not clear work data to troubleshoot sound. See [configuration](/en/getting-started/model-config) and [usage records](/en/guides/token-cost).
