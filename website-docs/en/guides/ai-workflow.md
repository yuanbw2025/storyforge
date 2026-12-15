# AI generation, candidate confirmation, and recovery

## When a local MCP Agent initiates the task

The client asks for an operation; StoryForge checks work identity, source/revision and authorization. Generation, sharing a raw response, revision, adoption and publication retain native review. Inspect and approve in the window, then query the same operation and reopen saved content. After an unknown outcome, preserve the ID and check the original receipt instead of automatically generating again. See [the walkthrough](/en/guides/local-agent-mcp).

## Track one concrete operation through its states

For “Revise only chapter-one dialogue; preserve events,” save the manuscript, select the correct chapter and specify the dialogue range, characters and facts to preserve. Generate, inspect the candidate, edit incorrect lines and wait for “Candidate saved locally · not adopted.” Explicitly adopt, then return to chapter one to verify the formal text and retain a backup.

| Visible state | What it proves | What to do |
| --- | --- | --- |
| Running / receiving text | Processing is ongoing | Wait or explicitly stop; do not duplicate the task |
| Candidate unsaved / saving | Refresh recovery is not assured | Wait for actual save feedback |
| Candidate saved · not adopted | Draft output is recoverable | Review, edit or reject |
| Awaiting author confirmation | A decision is required | Check scope before confirming |
| Adopted | The decision executed | Verify the actual target field |
| Failed / unknown / stale | This run cannot be treated as success | Inspect stage, original response and cause before recovery |

Recovering a saved response is not regeneration. “Continue” may also run later, unexecuted model steps; read the action description first. Only actions explicitly restoring existing responses avoid a new request. Resolve authentication, balance, permissions or unknown outcomes before retrying.


## A normal generation cycle

1. Select the correct work, chapter, or scene and define this task.
2. Check inputs, existing material, model, and task parameters.
3. Start generation; wait for a result or an explicit error.
4. Read the candidate and check facts and scope. Edit, reject, or adopt through permitted actions.
5. Check that official content was written and handle downstream effects.

Formal flows preserve run records and version evidence to explain failures and support recovery. Recovery capabilities differ by entry; follow the current page's guidance.

## Candidate states

| Notice | Suggested action |
| --- | --- |
| Ready for adoption | Still read it and confirm it matches your intent |
| Usable with warnings | Inspect warnings; edit or accept where permitted |
| Manual repair required | Preserve usable text and fix the specific problem |
| Blocked or stale | Resolve source, scope, permission, or version issues first |

A complete model response does not mean saving conditions passed. If you edit the source while a candidate is pending, the old candidate may be blocked from adoption.

## After a failure

Preserve the current result, inspect the failure stage and reason, then decide whether to recover or retry. Balance, authentication, permissions, or an unknown network outcome are not reasons to repeatedly resend.

If the page offers recovery of the same run, first check for existing results and pending candidates. Rerunning the entire flow is not necessarily recovery.

## Wait for candidate persistence and preserve recovery input

Longform scene-outline generation validates and saves a recoverable candidate after streaming ends. While saving is shown, wait for review actions before editing, adopting, or dismissing; do not start another generation.

After an interactive-production failure, read the reason before entering a repair draft if the page offers that input. The initial asynchronous progress load no longer clears an already typed draft. Changing the production or its run-control version can still reset the input. This protection does not automatically restore unsubmitted input after refresh: submit through the available action or keep a separate draft before leaving.

## Effective instructions

State the goal, scope, required preservation, permitted changes, and output form. “Polish only this dialogue, preserving decisions and event order” is easier to check than “improve everything.”

The [Prompt library](/en/prompts/) offers methods. External Prompts do not automatically gain whole-project read access or permission to write official content.

## Literary quality still needs the author

Rule and structure checks catch some problems, but cannot guarantee motivation, causality, voice, or literary effect. Validate the model with a small task before scaling up.

Continue: [Cost control](/en/guides/token-cost) · [Troubleshooting](/en/guides/troubleshooting).

## November 29: Distinguish saved candidates from formal adoption

Copilot, worldview, story-core, character and specialized candidates now show Unsaved/Saving/Failed/Candidate saved locally, not adopted from actual records. Reading mode is not proof of formal writes. Source edits wait for real candidate persistence; finish composition before deciding. Adopt/Reject preserves the click target and executes the original decision flow. World-candidate JSON repair retains the original queue and field checks (#702/#715/#730/#755/#764).

Recover unknown outcomes from the original task without calling again merely to read results. Proven service capacity, actual usage and frozen receipts are checked separately; correcting old test quotas does not establish better model quality. Changed sources, scope or field preimages retain candidates for review before adoption.


## November 25: complete transport and bounded recovery

Desktop/Android bridges advertising the new capability can assemble large bodies internally while sending one complete model POST. Older bridges use their existing path; segments do not authorize multiple model requests. Cancellation, incomplete segments or hash mismatch prevent dispatch. Real network/device/service limits can still fail. For unknown results inspect tasks/original responses before clicking again. This describes merged implementation; real-device/provider large-request performance remains a separate acceptance task. Based on #618.
