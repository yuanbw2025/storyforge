---
title: Bug report
description: Submit a StoryForge bug report
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="bug-report" class="project-doc-anchor" aria-hidden="true"></span>Bug report {#bug-报告}

## <span id="provide-reproducible-information-not-only-it-does-not-work" class="project-doc-anchor" aria-hidden="true"></span><span id="give-enough-detail-to-reproduce-the-issue-rather-than-just-saying-it-doesn-t-work" class="project-doc-anchor" aria-hidden="true"></span>Give enough detail to reproduce the issue rather than just saying “it doesn’t work” {#填写到可以复现-而不是只写-不能用}

1. Search for the same issue first. If the symptom, version, and trigger conditions match, you can add to the original ticket. If you’re unsure whether the root cause is the same, explain the differences.
2. Give the entry point and the symptom in the title, for example, “Save failed message after adoption in Chapter 2 of Long fiction.” Enter the version, operating system, how the app is running, and the relevant modules. For model-related issues, enter the service type and model name, but not the key.
3. List the steps to reproduce the issue in click order: which test work you open, which page you go to, what action you take, and when the error occurs. Give the expected and actual results separately, and don’t present suspected causes as facts.
4. Keep the error message and necessary context in screenshots or logs, but remove accounts, keys, private manuscripts, and anything you don’t want to make public. Don’t upload your only backup.
5. Review the form below before submitting it and keep the ticket link returned on success. If the request times out or the outcome is unknown, check the receipt and the original ticket before retrying with the same draft to avoid duplicate submissions.

This webpage creates a **public GitHub Issue**. In the app, “Issues and Suggestions” sends feedback to the maintainers’ private inbox, so the two have different visibility. When asking a local agent for help, you can have it check for duplicates, remove sensitive information, submit your feedback directly through the official channel, and give you the issue number or link. There’s no need to relay it in the group chat.


## <span id="check-progress-after-reconnecting-and-understand-unread-updates" class="project-doc-anchor" aria-hidden="true"></span>Check progress after reconnecting and understand unread updates {#断网后怎样查看进展-为什么标为已读后还有未读}

1. When submitting in the app, select “Receive progress updates for this feedback”. In the original browser or client, open “General settings → Problems and suggestions → My feedback”. Find the report by title and receipt ID. You can also click “View my feedback” in a notification.
2. While offline, read the saved entries. After reconnecting, wait for “Check progress” to become available and click it if needed. An inbox opened from a notification stays visible even if a background page fails to load. There is no need to submit again.
3. “Later” only dismisses the notification. “Mark as read” acknowledges the update you saw for that report. If you read an investigation notice while another window received a newer result, the new message stays unread. Read it, then mark it as read.
4. To stop receiving updates for that report, click “Stop follow-up and remove” on its entry. If offline, the action completes after reconnecting. Marking an update as read and stopping follow-up each query only the selected entry. You can handle the others separately.

## <span id="why-checking-progress-can-take-a-moment" class="project-doc-anchor" aria-hidden="true"></span>Why checking progress can take a moment {#点了检查进展-为什么还要等}

In “My feedback”, click “Check progress” once. If another window or a background check is already querying reports, the manual check waits and then checks entries that still need attention, including those with automatic checks paused. Find the latest update by receipt number instead of filing a duplicate.

After “Stop follow-up and remove”, the entry may remain in the list until the server confirms. Stay online for a later retry. Other reports can still be checked. A failed request does not confirm that follow-up has stopped.

## <span id="november-27-follow-up-my-feedback-network-state" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-update-my-feedback-connection-status" class="project-doc-anchor" aria-hidden="true"></span>November 27 update: “My Feedback” connection status {#_11月27日追加-我的反馈-联网状态}

The “Check Progress” button and the offline notice in “My Feedback” update immediately when the connection is lost or restored. While offline, existing records remain available and no check requests are sent. When the connection returns, the existing bounded catch-up process resumes. Read status, reminder deduplication, stopping follow-up, and retention periods are unchanged. If you see an offline notice, check your connection first rather than submitting the same bug repeatedly. Based on #691.


Whenever possible, describe the issue so it can be reproduced, include the steps to reproduce it, and state the expected result. Before submitting screenshots or logs, remove sensitive information such as API keys, tokens, and passwords.

In v4.0.2, go to “General Settings → Issues and Suggestions → Report an Issue” to fill out the form and confirm sending it. In-app feedback goes to the maintainer’s private inbox. You can also submit a feature suggestion directly via “Suggest a Feature”, even if the app hasn’t crashed. You can preview the crash summary before deciding whether to include it. See the [instructions](/en/guides/troubleshooting#下载版的问题与故障反馈).

Feedback tracking: When submitting feedback, you can select “Receive progress updates for this feedback” for each item. Then use “My Feedback” to see which items have been accepted, are under investigation, or have been merged and are awaiting release, as well as the verified versions containing fixes. The app runs a bounded check when it starts, returns to the foreground, or connects to the internet. Choosing “View Later” prevents the same update from popping up again; “Mark as Read” is tracked separately. Immediate delivery is not guaranteed while the app is closed. Go to “General Settings → Issues and Suggestions → My Feedback.” For available versions and safe upgrade steps, see [Version Compatibility](/en/updates/compatibility).

Follow-up records are stored only in the current browser or client for up to 90 days. Clearing browser data will remove your credentials. You can stop following up; if you’re offline, the withdrawal will remain queued. Expiration or unavailability does not mean the issue has been resolved. Feedback you previously chose not to follow will not be claimed automatically.

**The web form below creates a public GitHub issue.** When using “Open the official feedback form with summary,” review “Additional information” before submitting and remove anything you do not want to make public. For privacy details, see the [client user agreement](/en/guides/privacy#开发中的应用内反馈与使用统计).

<FeedbackForm type="bug" />
