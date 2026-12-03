# Companion, discussion and voice controls

## Discuss first, then decide whether to write

Open the creative assistant in the longform workbench and check the current work and task. Ask concrete questions such as why a protagonist avoids calling the police or where dialogue repeats. Discussion replies do not automatically become prose, character facts or world settings.

1. State a specific scope: “Compare these two endings without changing prose.” Avoid letting “improve the whole book” alter many layers at once.
2. Read suggestions. Before execution, inspect targets, sources and plan scope, then explicitly start through the page’s controls.
3. Inspect candidates and evidence, wait for edits to save, then adopt or reject. Verify formal fields even when the assistant says it finished.
4. Resume the original task after interruption. Inspect the [Home task center](/en/guides/workspace) before resending a whole instruction sequence.

The creative assistant differs from the [character-chat product](/en/features/interactive/character-chat), which produces playable character experiences and their own saves.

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
