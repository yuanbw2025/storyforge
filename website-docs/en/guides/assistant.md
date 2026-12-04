<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="companion-discussion-and-voice-controls" class="project-doc-anchor" aria-hidden="true"></span><span id="luniang-open-discussion-and-voice-controls" class="project-doc-anchor" aria-hidden="true"></span>Luniang, open discussion and voice controls {#炉娘、自由讨论与语音操作}

## <span id="discuss-first-then-decide-whether-to-write" class="project-doc-anchor" aria-hidden="true"></span><span id="discuss-first-then-decide-whether-to-write-it-in" class="project-doc-anchor" aria-hidden="true"></span>Discuss first, then decide whether to write it in {#先讨论-再决定是否写入}

Open the writing assistant in the Long fiction workspace and first confirm the current work and task. You can ask it to discuss questions like “Why doesn’t the protagonist just call the police?” or “Where does this dialogue feel repetitive?” Its replies don’t automatically become part of the manuscript or establish facts about characters or the world.

1. State the specific question and its limits, for example: “Just compare the two endings; don’t edit the main text yet.” Don’t let a vague request to “improve the whole book” change several levels at once.
2. Read the suggestions. If you’re ready to proceed, check which items will be handled, the sources, and the scope of the plan. Then explicitly start as directed on the page.
3. After generation, review the candidate and the evidence. If you make edits, wait for them to be saved before deciding whether to accept or reject the candidate. Even if the assistant says “Done,” go back to the target field to verify the actual content.
4. After an interruption, resume the original task rather than resending the entire set of instructions. If you can’t find the task, check the [task center on the home page](/en/guides/workspace) first and keep the existing results.

The creative assistant is different from the [character chat product](/en/features/interactive/character-chat): the former helps authors with their current work, while the latter is for creating playable character-interaction works with separate saved games.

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
