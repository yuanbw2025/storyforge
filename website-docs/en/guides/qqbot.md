---
title: StoryForge bot user guide
description: Historical record of how to use the now-retired QQ group bot
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="storyforge-qq-bot-guide" class="project-doc-anchor" aria-hidden="true"></span><span id="storyforge-bot-user-guide" class="project-doc-anchor" aria-hidden="true"></span>StoryForge bot user guide {#故事熔炉-bot-使用说明}

::: warning Discontinued: the information below is for historical reference only
The QQ group bot was removed on November 28, 2026, by decision of the maintainers. It no longer answers questions, generates images, or sends update notifications. Do not follow the instructions below to look for the bot or wait in the queue. For project issues, use the [official feedback channel](/en/feedback/). For updates, see the [changelog](/en/updates/changelog). The October 12 instructions are retained below to help identify older records.
:::


The following describes a discontinued feature. The StoryForge bot was the StoryForge project assistant in QQ groups, offering **answers to project questions, update notifications, and text-to-image generation**. This article applies to groups where the bot had been added and configured by maintainers. It was checked against the features in operation on **October 12, 2026**.

This group assistant runs independently. Group members do not need to enter a model API key, and the assistant cannot read or interact with works you have saved in the StoryForge app. For in-app model settings, see [Model and API Configuration](/en/getting-started/model-config).

## <span id="_1-mention-the-bot" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-how-to-call-the-bot" class="project-doc-anchor" aria-hidden="true"></span>1. How to call the bot {#_1-怎么叫机器人}

Type `@` in the QQ message box and select **“故事熔炉bot”** from the member list. You can also search for keywords such as “故事” or “熔炉” and then select the bot. Then enter a question or command.

**You must actually select the bot.** Simply copying the text `@故事熔炉bot` from the examples below may not trigger it. The bot won’t chime in during ordinary chat. Mention it with @ before asking a question or using a command.

## <span id="_2-project-q-a" class="project-doc-anchor" aria-hidden="true"></span>2. Project Q&A {#_2-项目答疑}

Ask your question by @mentioning the bot directly. No extra commands are needed. For example:

```text
@故事熔炉bot What is StoryForge? How do I get started as a beginner?
@故事熔炉bot How do I configure a model?
@故事熔炉bot How do I back up and export my work?
@故事熔炉bot Which features have been updated recently?
```

We answer questions about the project, its features and limitations, getting started, installation, model configuration, backup and export, common issues, and development progress. If you run into a problem, please include **the specific feature, the steps you took, and the error message**.

General Q&A currently processes only the first **1,000 characters** of each question. For long troubleshooting logs, summarize the problem first, then provide the necessary details in separate messages. This limit does not apply to image generation descriptions.

The bot can use **relevant group chat messages from the past 10 minutes** to understand the context, but it does not remember the entire discussion and has no long-term chat memory. Its answers are based on the public knowledge base and GitHub materials. Claims by group members cannot substitute for verified project facts.

Information may take time to sync, and answers can be wrong. An update to the main code branch, a new version release, and deployment to the official website are separate states. An answer is not a promise that a feature is already live.

## <span id="_3-public-commands" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-public-instructions" class="project-doc-anchor" aria-hidden="true"></span>3. Public instructions {#_3-公开指令}

Start every command by @mentioning the bot.

| Command | Purpose |
| --- | --- |
| `/帮助` | View instructions and commands for regular members |
| `/状态` | Check whether Q&A is enabled and view the status of update subscriptions and knowledge base sync |
| `/最新` | View the latest synced updates from the GitHub main branch, release packages, and the official website |
| `/生图` description | Generate an image from a complete text description |

For example: `@故事熔炉bot /最新`.

## <span id="_4-text-to-image-generation" class="project-doc-anchor" aria-hidden="true"></span>4. Text-to-image generation {#_4-文字生图}

### <span id="basic-use-and-resolution" class="project-doc-anchor" aria-hidden="true"></span><span id="basic-usage-and-dimensions" class="project-doc-anchor" aria-hidden="true"></span>Basic usage and dimensions {#基本用法与尺寸}

```text
@故事熔炉bot /生图 A ginger cat sits by a window looking at the starry sky, picture book style, no text
@故事熔炉bot /生图 16:9 A floating city above a sea of clouds, morning light, cinematic look
@故事熔炉bot /生图 4K 2:3 An adult wearing a dark blue trench coat, full-body shot, both feet and shoes fully in frame, realistic photography
```

- Generate **one image** at a time and send the image itself, not a link.
- If unspecified, **the aspect ratio is chosen automatically from the description and the size defaults to 2K**. You can specify `1K、2K、3K、4K`; the size and aspect ratio can be given in either order.
- Supported aspect ratios: `1:1、16:9、9:16、3:4、4:3、2:3、3:2、21:9`. These are the aspect ratios and size tiers the model supports; arbitrary exact pixel dimensions are not guaranteed.
- **The bot sets no character limit on prompts and does not truncate image descriptions itself**. QQ’s single-message limit and the model service’s own limits still apply. If the description gets too long, prioritize the essential requirements and avoid repetition or contradictions.
- `/生图，` description and `/生图：` description are both accepted. You still need to use the `/生图` command; just saying “Draw me a picture” won’t start generation.
- Currently, only **text-to-image generation** is supported. You can’t upload a reference image to edit it, and the bot won’t automatically include group chat context or images from the chat in the description. State all your requirements in each command.

### <span id="automatic-prompt-refinement" class="project-doc-anchor" aria-hidden="true"></span>Automatic prompt refinement {#自动细化提示词}

Before generation, the bot fills in any unspecified requirements for composition, proportions, style, background, lighting, and image quality while preserving the full original description. **The user’s explicit requirements take precedence**.

For example, if a character description mentions high heels, shoes and socks, or showing the legs without specifying the framing, a full-body composition is preferred. If you explicitly write “half-length portrait,” the half-length framing is kept. If the shoes must be visible, write “full body, with both feet and shoes entirely in frame,” and do not also write “half-length portrait.”

If the refinement service fails, generation will continue using the basic template, and this will be noted in the result description. Both refinement and image generation are handled by the Agnes model service, so not every image is guaranteed to reproduce every detail accurately.

### <span id="queue-and-result-attribution" class="project-doc-anchor" aria-hidden="true"></span><span id="queuing-and-result-ownership" class="project-doc-anchor" aria-hidden="true"></span>Queuing and result ownership {#排队与结果归属}

The task has been accepted only when you receive “**Added to the image generation queue**” with a task number. The notice shows how many tasks are ahead of yours.

- The same person can submit **different descriptions** in succession, such as separate requests for an orange cat, a yellow cat and a black cat, without waiting for the previous image to finish.
- Only one image is generated at a time across all groups, and requests are processed in the order received. **The limits for unfinished tasks are 5 per person in the same group, 10 in this group and 20 across all groups**.
- An identical description from the same member will not be accepted while it is queued or being generated, or within 60 seconds of acceptance. Different descriptions are not subject to this interval, and different members can each submit the same description.
- If a request is a duplicate or the queue is full, the bot will explain why and say “**This request was not queued**.” These requests will not be queued automatically later. Submit them again once the conditions are met. Each person can receive at most one notice explaining the reason every 30 seconds; repeatedly sending the same request will not trigger a notice each time.
- When generation finishes, **the image, task number, description summary and submitter’s nickname (when provided by QQ) are combined into a single image-and-text result**. Currently, attribution uses a plain nickname. There is no reliable native QQ @ notification or quoting of the original message. Check the task number and description to identify the image.

Queue time is separate. Refinement and generation can take tens of seconds or longer, so results are not immediate. Do not resubmit the same task just because the image is not ready yet. A long queue may also exceed QQ’s time limit for replying to the original command. Whether the result can be delivered ultimately depends on the platform’s permissions and restrictions.

### <span id="upload-and-delivery-failures" class="project-doc-anchor" aria-hidden="true"></span><span id="what-if-uploading-or-sending-fails" class="project-doc-anchor" aria-hidden="true"></span>What if uploading or sending fails? {#上传与发送失败怎么办}

| Message or situation | Meaning and what to do |
| --- | --- |
| Retrying upload once | The image was generated, but a temporary network error interrupted the upload to QQ. The bot will retry once with the same image. Please wait. |
| Image generated, but upload to QQ failed | The upload still hasn’t succeeded. The image was not sent to the group and the task has ended. You can resubmit later. |
| QQ refused to send, with an error code | Generation and upload succeeded, but the platform refused the final send to the group. The task has ended. Revise the description and resubmit, or give the maintainer the task ID and error code. |
| Image generation result uncertain | A step such as the image generation API call did not return a verifiable result. The image will not be regenerated automatically. Check the group messages later before deciding whether to resubmit. |
| No reply | Make sure you actually @mentioned the bot and used `/生图`. Check for queue or rejection notices, wait a little, then use `/状态`. Avoid sending the same request repeatedly. |

If an upload fails temporarily, it can be retried at most once, with a wait of no more than 60 seconds per attempt. The retry uses only the image already generated and **does not generate a new one**. There is no automatic retry for permission issues, quota limits, or explicit rejection. If it is unclear whether the final post to the group went through, it will not be sent again without confirmation. Once failure is confirmed, the duplicate-prevention restriction on this description is lifted and processing continues with the rest of the queue. If a maintainer pauses the service or it restarts while generation is in progress, some jobs may stop and will not automatically be run again.

## <span id="_5-updates-and-knowledge-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-update-notifications-and-material-syncing" class="project-doc-anchor" aria-hidden="true"></span>5. Update notifications and material syncing {#_5-更新通知与资料同步}

Once the maintainer enables the update subscription for this group:

- The knowledge base changelog is checked daily at **20:00 Beijing time**. Notifications are sent only when there are new entries.
- Updates to the main branch on GitHub and to release packages are checked separately, normally about every **5 minutes**.
- Updates from before you subscribed are not sent retroactively. Editing only the text of an existing entry does not trigger a new-entry notification.
- On QQ, the bot must be allowed to send messages proactively. Delivery also depends on platform permissions and sending limits. If you don’t receive a notification, mention the bot with @ and use `/最新` to check on demand.

The help materials are fully synced about every **30 minutes**, and the changelog page normally refreshes about every **5 minutes**. If the network fails, the previous materials remain available. If the delay is significant, you’ll see a warning that the materials may be out of date. Newly uploaded documentation in the knowledge base may not appear in the help index right away.

## <span id="_6-flood-protection-and-privacy" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-flood-prevention-and-privacy" class="project-doc-anchor" aria-hidden="true"></span>6. Flood prevention and privacy {#_6-防刷屏与隐私}

- There is no daily limit on questions. For standard Q&A, **requests must be at least 10 seconds apart in the same group and 15 seconds apart for the same member**. Queueing and send rate limits are also in place; requests that come in too quickly may simply be ignored.
- Image generation follows the separate queueing and duplicate protection rules above. Retrying an upload does not call the image generation model again.
- None of the bot’s text messages in groups contain links. Sources are shown by document name only. The web links on this page are intended for use when reading in the knowledge base.
- Regular group chat messages from the last 10 minutes are held temporarily in server memory. They are removed when they expire and cleared on restart. No long-term group chat history is kept. Pending questions that @mention the bot and image descriptions are held briefly in the server’s private task queue. The original text is deleted once the task is completed or otherwise ends. Operational records such as task IDs, statuses, delivery logs, and submitter nicknames for some tasks are retained.
- For Q&A, **the current question, relevant group chat excerpts, and public reference materials are sent to Agnes**. For image generation, the text description is sent to Agnes for refinement and generation. Generated images are handled in memory and uploaded to QQ for posting in the group. They are not written to the official website or the project knowledge base. To keep an image long term, save the copy you received in QQ.

**Do not send API keys, passwords, private manuscripts, or other sensitive information.** The bot cannot operate servers, modify projects, or perform administrative tasks on anyone’s behalf, nor can it directly access personal works or local files. The group assistant’s ability to generate images does not mean the StoryForge web app automatically gets the same service.
