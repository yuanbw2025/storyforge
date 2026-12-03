---
title: Bug report
description: Submit a StoryForge bug report
---
# Bug report

## Provide reproducible information, not only “it does not work”

1. Search first. Add to an existing issue only when symptom, version and trigger match; explain differences when the cause is uncertain.
2. Name the entry and symptom: “Saving fails after adopting longform chapter two.” Supply version, OS, run method and module. For model problems name service type/model, never the key.
3. List actions in click order and separate expected from actual behavior. Do not present a guessed cause as fact.
4. Redact accounts, credentials and private manuscript text from screenshots/logs. Do not upload the only backup.
5. Review and submit the form, then retain the issue URL. For timeout/unknown outcomes inspect the original issue/receipt before retrying the same draft.

This webpage creates a **public GitHub issue**; in-app Problems and suggestions go to the maintainer’s private inbox. A local Agent can check duplicates, redact and submit through official feedback, then return the issue number/link without a separate group report.


## November 27 follow-up: My feedback network state

The Check progress button and offline notice in My feedback now update as connectivity changes. Offline mode retains existing records without sending check requests; reconnection resumes the existing bounded catch-up policy. Read state, reminder deduplication, stopping follow-up and retention periods remain unchanged. Check the network when the offline notice appears rather than submitting the same bug repeatedly. Based on #691.


Provide a reproducible description, steps, and expected result where possible. Remove API keys, tokens, passwords, and other sensitive information before attaching screenshots or logs.

In v4.0.2, use General settings → Problems and suggestions → Report a problem (报告问题), fill in the details, and confirm sending. In-app feedback enters a private maintainer inbox. Feature suggestions can also be submitted without a crash. Preview the failure summary and choose whether to attach it; see the [instructions](/en/guides/troubleshooting#problems-and-failure-reports-in-downloaded-builds).

Feedback follow-up: opt in separately when submitting a report, then open “My feedback” (我的反馈) to see acknowledgment, investigation, merge awaiting release, and a verified repair version. The app checks within limits on startup, foregrounding, or reconnection. Dismissing a notice does not repeatedly show the same update; marking it read is recorded separately. Immediate delivery while the app is closed is not guaranteed. Open General settings → Problems and suggestions → My feedback (我的反馈). Available versions and safe upgrade steps are listed in [compatibility](/en/updates/compatibility).

Follow-up credentials stay in the current browser or client for up to 90 days; clearing browser data loses them. You can stop follow-up, with withdrawal queued while offline. Expiration or unavailability does not mean the bug is fixed. Older reports without opt-in cannot be claimed automatically.

**The web form below creates a public GitHub Issue.** When using “Open official feedback form with summary”, inspect Additional information and remove anything you do not want public before submitting. See the [client User Agreement](/en/guides/privacy#in-app-feedback-and-usage-reporting-in-development) for privacy information.

<FeedbackForm type="bug" />
