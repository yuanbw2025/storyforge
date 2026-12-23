<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="ai-generation-candidate-confirmation-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="ai-generation-candidate-confirmation-and-failure-recovery" class="project-doc-anchor" aria-hidden="true"></span>AI generation, candidate confirmation and failure recovery {#ai-生成、候选确认与失败恢复}

## <span id="when-a-local-mcp-agent-initiates-the-task" class="project-doc-anchor" aria-hidden="true"></span>When a local MCP Agent initiates the task {#本地mcp-agent发起任务时}

The client asks for an operation; StoryForge checks work identity, source/revision and authorization. Generation, sharing a raw response, revision, adoption and publication retain native review. Inspect and approve in the window, then query the same operation and reopen saved content. After an unknown outcome, preserve the ID and check the original receipt instead of automatically generating again. See [the walkthrough](/en/guides/local-agent-mcp).

## <span id="check-a-previous-task-after-changing-language" class="project-doc-anchor" aria-hidden="true"></span>Check a previous task after changing language {#切换语言后确认旧任务是否已保存}

Open the original work and task, check the chapter or character name, then read the adoption receipt. Standard messages can follow the interface language. Author text, original replies and historical diagnostics may remain in their original language. After applying a character status change, reopen the character and check the fields. If you see only a candidate, check its save status. If the receipt disagrees with the saved content, keep both and report the discrepancy before applying again.

## <span id="track-one-concrete-operation-through-its-states" class="project-doc-anchor" aria-hidden="true"></span><span id="walk-through-a-real-operation-to-see-which-step-you-ve-reached" class="project-doc-anchor" aria-hidden="true"></span>Walk through a real operation to see which step you’ve reached {#对照一次真实操作检查自己走到了哪一步}

For example, to “revise only the dialogue in chapter 1 without changing the events,” first save the original draft and select the correct chapter. Specify the characters, the dialogue in scope, and the facts that must not change, then start generation. The output is initially a candidate. In the candidate panel, check the scope, revise any problematic sentences, and wait for “Candidate saved locally · Not yet accepted.” Then explicitly accept the candidate. Finally, return to the manuscript to confirm that chapter 1 is indeed the chapter that changed, and keep any backups you need.

| Status shown | What it confirms | What to do now |
| --- | --- | --- |
| Running or receiving text | The request is being processed and is not complete | Wait or explicitly stop it; do not start a duplicate of the same task |
| Candidate not saved or saving in progress | Recovery after refreshing is not yet guaranteed | Stay on the page until you get feedback on the actual save outcome |
| Candidate saved but not yet adopted | The draft result can be recovered | Review, revise, or reject it |
| Awaiting author confirmation | Your decision is required | Check what will be affected before confirming |
| Adopted | The decision has been carried out | Return to the target field to verify the final result |
| Failed, outcome unknown, or expired | Do not proceed as if this run succeeded | Check the stage, original response, and reason, then choose an available recovery action |

Restoring the saved original answer is not the same as generating it again. “Continue” can also mean proceeding with later model steps that haven’t run yet, so read the task description carefully before clicking. Only an action that explicitly restores an existing answer avoids making a new request. If authentication, balance, permissions, or the result are unclear, resolve the original issue first instead of retrying repeatedly.


## <span id="a-normal-generation-cycle" class="project-doc-anchor" aria-hidden="true"></span><span id="how-a-generation-run-normally-works" class="project-doc-anchor" aria-hidden="true"></span>How a generation run normally works {#一次生成的正常过程}

1. Select the correct work, chapter, or scene, and clarify what you want to do this time.
2. Check the input, existing materials, model, and task parameters.
3. Start generation and wait for a result or a clear error message.
4. Read the candidate and check the facts and scope. You can edit it, reject it, or explicitly accept it in a permitted way.
5. Check whether the official content has been written, and address any downstream effects.

The standard workflow keeps run records and version information to help explain failures and recovery. Recovery options vary by entry point; follow the guidance on the current page.

## <span id="candidate-states" class="project-doc-anchor" aria-hidden="true"></span><span id="what-candidate-statuses-mean" class="project-doc-anchor" aria-hidden="true"></span>What candidate statuses mean {#候选状态怎样理解}

| Status | Recommended action |
| --- | --- |
| Can be adopted | Read it first to make sure the content matches your intent |
| Usable with warnings | Review the warnings, then edit or accept as allowed by the interface |
| Manual fix required | Keep the usable text and fix the specific issues |
| Blocked or outdated version | Resolve source, scope, permission, or version issues first |

The model returning the full text does not mean the conditions for saving have been met. If the source text was edited while the candidate was pending, you may no longer be able to accept that candidate.

## <span id="after-a-failure" class="project-doc-anchor" aria-hidden="true"></span><span id="what-to-do-first-if-it-fails" class="project-doc-anchor" aria-hidden="true"></span>What to do first if it fails {#失败后先做什么}

Keep the current result and check where and why the failure occurred before deciding whether to resume or retry. Avoid repeatedly clicking to resend when there are issues with the balance, authentication, permissions, or an unknown outcome due to the network.

If the page offers a way to resume the same run, first check whether it already has results or anything awaiting confirmation. Don’t assume that rerunning the entire workflow is the same as resuming it.

## <span id="wait-for-candidate-persistence-and-preserve-recovery-input" class="project-doc-anchor" aria-hidden="true"></span><span id="wait-for-the-candidate-to-be-saved-and-keep-the-recovery-input-available" class="project-doc-anchor" aria-hidden="true"></span>Wait for the candidate to be saved and keep the recovery input available {#等待候选保存与保留恢复输入}

After the output is complete, the detailed scene outline for long fiction is still validated and saved as a recoverable candidate. If you see a message that saving is in progress, wait for the review actions to become available before editing, accepting, or ignoring the candidate. Don’t start generation again.

If production of an interactive product fails and the page provides a field for revising the task, you can read the reason for the failure before entering your revision. The initial asynchronous loading of progress no longer clears revision text you’ve already entered. Your input may still reset if you switch production tasks or the runtime control version changes. This protection does not automatically restore unsubmitted input after a refresh. Before leaving, submit it using the option provided in the interface or keep your own copy of the draft.

## <span id="effective-instructions" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-write-effective-requirements" class="project-doc-anchor" aria-hidden="true"></span>How to write effective requirements {#怎样写有效要求}

State the goal, scope, what must be kept, what may change, and the output format. For example, “Polish only this passage of dialogue, keeping the characters’ decisions and the order of events” is easier to verify than “Optimize the entire text.”

The [Prompt Library](/en/prompts/) provides guidance on methods. External prompts are not automatically granted permission to read the entire project or write changes back to its canonical content.

## <span id="literary-quality-still-needs-the-author" class="project-doc-anchor" aria-hidden="true"></span><span id="literary-quality-still-requires-the-author-s-judgment" class="project-doc-anchor" aria-hidden="true"></span>Literary quality still requires the author’s judgment {#文学质量仍需作者判断}

Rule and structure checks can catch some issues, but they cannot guarantee sound character motivations, clear cause and effect, the right tone, or the intended literary effect. Test the model on small tasks before increasing the workload.

Read on: [Cost control](/en/guides/token-cost) · [Troubleshooting](/en/guides/troubleshooting).

## <span id="november-29-distinguish-saved-candidates-from-formal-adoption" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-separate-confirmations-for-a-saved-candidate-and-its-formal-adoption" class="project-doc-anchor" aria-hidden="true"></span>November 29: Separate confirmations for a saved candidate and its formal adoption {#_11月29日-候选已保存与正式采纳分别确认}

Copilot, worldbuilding, story core, characters, and specialized candidates now show the status from the actual records: “Unsaved,” “Saving,” “Failed,” or “Candidate saved locally · Not yet adopted.” Read mode is not proof of a committed write. Source edits wait until the candidate has actually been saved; wait until input method composition is complete before deciding. When you click Adopt or Reject, the clicked target is retained and the original decision workflow is followed. JSON repair for world candidates still goes through the original queue and does not bypass field validation (#702/#715/#730/#755/#764).

If the outcome is unknown, recover the original task first. Do not make another call just to read back the result. Verify known service capacity, actual usage, and the frozen receipt separately. Correcting an old test quota does not mean the model’s quality has improved. If the source, scope, or prior field state changes, retain the candidate and accept it only after checking it again.


## <span id="november-25-complete-transport-and-bounded-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-complete-transfer-and-bounded-recovery" class="project-doc-anchor" aria-hidden="true"></span>November 25: Complete transfer and bounded recovery {#_11月25日-完整传输与有界恢复}

Desktop and Android bridges that support the new capability probe can assemble large requests internally, but the model still receives one complete POST. Older bridges use the original path and do not treat segmentation as authorization to send multiple requests. Cancellation, incomplete fragments, or a hash mismatch prevent dispatch, and real network, device, or service limits can still cause failure. If the outcome is unknown, check the task and the original response first instead of clicking again. This describes the implementation that has been merged. Performance for large requests on physical devices and live services still needs dedicated acceptance testing. Based on #618.
