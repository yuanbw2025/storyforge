---
productId: upper.character-interaction
status: preview
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="character-chat" class="project-doc-anchor" aria-hidden="true"></span>Character chat {#角色聊天}

## <span id="from-production-tabs-to-a-conversation-you-can-resume" class="project-doc-anchor" aria-hidden="true"></span><span id="check-in-from-the-production-page-to-a-session-where-you-can-keep-chatting" class="project-doc-anchor" aria-hidden="true"></span>Check in from the production page to a session where you can keep chatting {#从制作页签到一段能接着聊的会话}

1. In “Interaction goal”, describe the experience clearly, for example: “Talk to the lighthouse keeper about a disappearance, earning their trust before getting close to the secret.” Start by choosing a frozen world and specifying who the player plays. Don’t assume the player knows everything in the source material.
2. In “Characters and scenes”, choose the cast, opening location and relationships. In “Memory and boundaries”, specify what may be remembered and which topics need limits. Character secrets are not background information shared with the player by default.
3. In “Plan discussion”, work through what’s missing. Review the plan in “Confirm production plan”, then explicitly start production. “Character snapshots”, “Scenes and rules” and “Character and scene assets” show what was actually produced, not what you asked for earlier.
4. In “Review and playtest”, check character identities, the opening and the available assets, then freeze the version in “Publishing and versions”. When you enter “Start conversation”, check the current version and session.
5. In the first round, ask just one clear question. See whether the character’s answer fits what they know and their relationships. Then check what has developed in “Relationships and memory”. In “Sessions and branches”, return to the original session or choose a branch.
6. Close and reopen the original session and check that the messages and relationships are still there. To try a different ending, use the product’s branch or new session option. Rewriting one save does not make it the shared history of all sessions.

When a character image or an illustration for a run is proposed, confirm it before using it in the experience. A missing image should not be reported as lost text dialogue. If the model fails, the session expires or the source changes, keep the original record and follow the recovery options available on the page.


## <span id="from-character-source-to-resumable-conversation" class="project-doc-anchor" aria-hidden="true"></span><span id="from-the-character-source-to-the-first-resumable-dialogue" class="project-doc-anchor" aria-hidden="true"></span>From the character source to the first resumable dialogue {#从角色来源到第一段可恢复对话}

1. Create a work in the character chat library, select an archived world version, and use the workbench to set the interaction goals, characters, scenes, memory and boundaries. First clarify what the characters can and cannot know.

2. Use the “Plan Consultation” to check the direction, then confirm the plan and explicitly start production. Review character snapshots, scenes, and rules. Check image and sound requirements separately; don’t treat the text connection as a service for all media assets.

3. Complete “Checks and Playtesting”. Once you’ve resolved any blockers, keep the exact version under “Publishing and Versions”, then go to “Play → Start Conversation”. Send your first message on the session page and wait for this turn to end before continuing.

4. In “Relationships and Memories,” review promises, secrets, and changes in relationships. In “Sessions and Branches,” select your own session or create a branch. Branches keep their own progress and do not automatically rewrite the characters in the original world.

5. If the outcome of a conversation or illustration is unknown, return to the original record for recovery guidance. Saved images can be retrieved. Only handle an issue in the corresponding slot if it actually failed. After switching sources, verify the new source first, and do not bring results from another save into the current session.

At the end of each step, check the actual result and whether it was saved. Generated candidates, committed changes, published versions and player saves are stored separately. See below for failure recovery and current experimental limitations.


## <span id="produce-and-start-a-conversation" class="project-doc-anchor" aria-hidden="true"></span><span id="create-and-start-a-conversation" class="project-doc-anchor" aria-hidden="true"></span>Create and start a conversation {#制作与开始对话}

1. In “Production Desk,” define the interaction goals, characters and scenes, memory, and boundaries.
2. Select the world version you need. Use “Planning Session” to organize the candidates and confirm the production plan.
3. Go to “Production Workflow” and check the character snapshots, scenes, and rules.
4. Run “Checks and Playtesting,” resolve any blockers, then proceed to “Publishing and Versions.”
5. Start a session under “Play → Start Conversation.”
6. Use “Relationships and Memory” and “Sessions and Branches” to review progress and history.

## <span id="how-characters-remember" class="project-doc-anchor" aria-hidden="true"></span><span id="why-characters-remember" class="project-doc-anchor" aria-hidden="true"></span>Why characters remember {#角色为什么会记得}

Sessions can track promises, secrets, conflicts, and changes in relationships. Characters can only use information they are allowed to know. Sessions and branches have independent state and do not automatically rewrite the original character profiles in the world.

These records help maintain continuity in the conversation, but they do not guarantee that the model will stay in character every time. If it strays, check the character snapshot, scene constraints, and relevant memories before deciding whether to branch or produce it again.

## <span id="important-boundaries" class="project-doc-anchor" aria-hidden="true"></span><span id="things-to-keep-in-mind" class="project-doc-anchor" aria-hidden="true"></span>Things to keep in mind {#需要注意}

A new world version does not automatically replace the source of existing sessions. Production drafts, published versions, and playthrough saves are managed separately. When switching works, first check which item you’re working on.

<span id="开发分支中的新流程-尚未发布"></span>

## <span id="single-character-technical-preview-and-experience-packages" class="project-doc-anchor" aria-hidden="true"></span><span id="single-character-technical-preview-and-experience-pack" class="project-doc-anchor" aria-hidden="true"></span>Single-character technical preview and experience pack {#单角色技术预览与体验包}

The single-character technical preview was merged into the main branch in [PR #172](https://github.com/yuanbw2025/storyforge/pull/172). It is hidden by default in production. To use it, explicitly turn on “Enable the new single-character story workflow (technical preview)” in the work library of a supported development environment. The legacy workflow and published works remain available. See the [development log](/en/updates/development-status) for the current acceptance scope.

### <span id="three-track-production-runtime-images-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="three-track-production-runtime-illustrations-and-recovery" class="project-doc-anchor" aria-hidden="true"></span>Three-track production, runtime illustrations, and recovery {#三线制作、运行配图与恢复}

1. Select a frozen world, review its characters, the information that can be known, and the situation, then save the production plan. Content, system configuration, and media assets come together in a single build. You can add appearance requirements, but you must explicitly start the image task.
2. Check the unified art direction and the original images returned by the service, verify their intended use and licenses, then confirm the images and the release. If no image service is configured or blockers remain, follow the instructions on the page. Do not use placeholders to pretend the actual media assets are complete.
3. If you enable “Generate scenes, expressions, and illustrations based on story events that have already happened,” only formally committed story events visible to the player drive image generation. The images belong to the current save and are not written back to the world or older releases. Each save can hold up to 60 images, and generation can be paused during play.
4. If an image fails, keep the record. The user can retry a slot with a confirmed failure, up to 3 times per slot. If the outcome is unknown, do not resend automatically. Recovering illustrations and resuming conversations awaiting recovery are handled separately. After refreshing, branching, or importing, check the existing results before continuing.
5. For device voice input, confirm the transcription before sending. You can stop read-aloud playback. Browser voice capabilities differ from what external services support.

Records of actual images do not establish character consistency across images or plot stability over multiple turns. There is currently no reference image input for conditioning, and failures due to rate limiting and domain validation rejections remain on record. No passing verdict has been reached for multi-turn dialogue, visual consistency, or the commercial experience.

### <span id="prepare-a-work-from-an-original-starter-or-character-card" class="project-doc-anchor" aria-hidden="true"></span><span id="prepare-your-work-from-an-original-draft-or-a-character-sheet" class="project-doc-anchor" aria-hidden="true"></span>Prepare your work from an original draft or a character sheet {#从原创起稿或角色卡准备作品}

Explicitly enable “View drafts for original experiences (experimental)” in the works library to preview three kinds of original seeds: single-character action, relationship development, and multi-person investigation. Confirming creates a new work without overwriting any existing work. These are still production drafts. You need to select a frozen world, check character profiles and who knows what, explicitly start production, then review and publish. The drafts cannot be used directly as playable experience packs.

In the private character settings, you can convert a local Character Card V2 JSON or PNG file into a character draft. First check the name, background, personality, and way of speaking. Then enter and confirm the character’s identity in this experience, and save the plan. System prompts, instructions from the history, world books, extensions, macros, and opening lines are not executed automatically, and the PNG image does not also become character art. Keep the original card and its license notice; giving credit does not mean you have permission to redistribute it.

### <span id="supply-authorship-and-usage-statements" class="project-doc-anchor" aria-hidden="true"></span><span id="enter-the-work-s-credits-and-usage-instructions" class="project-doc-anchor" aria-hidden="true"></span>Enter the work’s credits and usage instructions {#填写作品署名与使用说明}

In the experimental v3 production plan, explicitly select “Include credits and usage instructions for the work with the experience pack,” enter the work’s credits, optional asset attribution and acknowledgments, and any applicable license or usage restrictions, then save the plan. These details will be made public with the newly published version and cannot count as knowledge the characters have within the story. Editing the production draft will not change versions that are already published. If these details are left blank, “Not provided” is displayed. This does not grant permission to use or redistribute the work by default, nor does it mean the platform has verified the author’s identity or rights.

### <span id="install-and-export-experience-packages" class="project-doc-anchor" aria-hidden="true"></span><span id="installing-and-exporting-experience-packs" class="project-doc-anchor" aria-hidden="true"></span>Installing and exporting experience packs {#安装与导出体验包}

In “Install, Compare, and Export Experience Packs,” select the complete pack JSON, review the characters, opening, character action timing, images, and licensing information, then confirm installation. Installation itself doesn’t call AI. When you start chatting, StoryForge still uses the model service you configured, and service credentials and device voices aren’t transferred with the pack.

Release version numbers do not change with the installation order. If different content has the same release version number, select another work as the installation target. The original version and saved games will not be overwritten.

Different versions of the same work are kept side by side. A complete version with identical content can be reused, and a damaged local copy explicitly blocks overwriting. The exported full experience package includes published content and images, but **does not include chat archives or production drafts**. To save those, use a [full backup](/en/guides/backup-restore). If the system save is canceled or fails, follow the prompts to try again.

### <span id="continue-a-save-in-a-compatible-new-version" class="project-doc-anchor" aria-hidden="true"></span><span id="continue-a-saved-game-in-a-compatible-newer-version" class="project-doc-anchor" aria-hidden="true"></span>Continue a saved game in a compatible newer version {#在兼容新版本中继续存档}

After selecting the official save, open “Check for a new version for the current save,” select an installed version, and check compatibility. You can choose “Confirm creation of an upgraded copy” only for a direct successor version found to be compatible. The work’s description or images may change, but changes to character knowledge, the plot, permissions, or the world’s source require starting a new story from the new version.

If the author and usage information changes, the statements for both the original and target versions will be shown before you confirm. Upgrading keeps the original save and continues the conversation in a new copy. “Return to Original Save” takes you back to your original progress without merging new conversations from the two copies. Unsent drafts stay in the original save. To rewrite older messages inherited by the new copy, return to the original save as well. If generation is still in progress or any situations are pending, resolve them before checking for an upgrade.

Read more: [Works and worlds](/en/concepts/work-world) · [AI candidates](/en/guides/ai-workflow).

## <span id="november-27-follow-up-recover-original-responses-and-usage-evidence" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-addendum-restoring-the-original-response-and-usage-evidence" class="project-doc-anchor" aria-hidden="true"></span>November 27 addendum: Restoring the original response and usage evidence {#_11月27日追加-恢复原答与用量证据}

When restoring an action choice that has already been returned, recover usage from the original response and the reference manifest, and verify the sources again. Do not call the model again just to rebuild the display. The full set of selected references is no longer silently trimmed by the shared per-source or per-character ratio limits. Verified service windows, explicit authorization to consume, scene action units, versions, and character knowledge permissions still apply. If the outcome is unknown, retain the original task for now and do not resend it automatically. Do not treat this fix as acceptance of long-term interaction or of all historical contracts. Based on #681.


## <span id="november-25-dialogue-input-and-full-read-aloud-text" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-dialogue-input-and-full-read-aloud" class="project-doc-anchor" aria-hidden="true"></span>November 25: Dialogue input and full read-aloud {#_11月25日-对话输入与完整朗读}

Except for the action-selection family, which is subject to its own frozen-evidence constraints, the relevant dialogue skills size their inputs according to the verified capacity of the connection they are bound to. The old 16k window no longer applies across the board; a conservative reference value is retained where capacity is unknown. The original 16k evidence boundary for the action-selection family remains in place, as do limits on what characters can know, history isolation, explicit actions, and restoration from saves. Based on #636.

Cleanup for read-aloud keeps the full message instead of silently truncating it to the first 2000 characters. The actual per-request TTS limit may still cause long messages to be explicitly rejected. The dictation length limit and the limits on recording, image, and audio resources remain unchanged. If you get an explicit limit error, first check the full original message, then split it into sections to read aloud. Based on #642.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

If the illustration has already been saved and the subsequent final validation is interrupted, refresh to view the original image again. Explicitly completing the pending steps only finishes the remaining confirmations for the original task; it does not request the same image again. Actual generation failures are handled separately from unknown outcomes, and requests with unknown outcomes are not automatically resent. Production continues with the confirmed source plan. If you switch or edit sources, review them again. Material from other saves is not brought into the current conversation. Based on [#368](https://github.com/yuanbw2025/storyforge/pull/368) and [#381](https://github.com/yuanbw2025/storyforge/pull/381).


> Preview: The text chat and the technical workflow for text and images featuring a single character are now connected. Access to enhanced features is hidden by default. Stable multi-turn dialogue, character consistency across images, and long-term results still need to be verified.

Access: “Character Chat → Works Library”. Use it to let selected characters interact in a given setting and scene, and to save separate relationships and memories.
