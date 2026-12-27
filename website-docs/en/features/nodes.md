---
productId: authoring.nodes
status: preview
lastVerified: 2026-12-27
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="node-authoring" class="project-doc-anchor" aria-hidden="true"></span><span id="node-based-authoring" class="project-doc-anchor" aria-hidden="true"></span>Node-based authoring {#节点创作}

## <span id="revise-one-paragraph-and-check-the-original" class="project-doc-anchor" aria-hidden="true"></span>Revise one paragraph and check the original {#只修一段-如何确认原稿有没有变}

1. Select the full chapter review node for the chapter you want and click “Run to this node”. When the read-only report appears in the candidate output, click “View issues and revise this chapter”. If the button is disabled, check whether the report for this chapter is ready.
2. Select only the paragraphs to fix. In “Revision requirements”, specify what must stay. For example, “Remove only the writing instruction at the end of paragraph two. Keep the signatory and the amount.” Click “Generate revision and recheck”.
3. Compare the preview with the original. The chapter text is still unchanged. Click “Confirm revision adoption” if the changes are right. Once the read-only acceptance record appears, open the same chapter in step-by-step mode to verify the signatory and the amount.

The review panel stays open when the saved graph loads back unchanged. If the inputs or sources have changed, check the chapter and node connections before deciding whether to run again.

## <span id="when-a-paused-run-s-target-was-deleted" class="project-doc-anchor" aria-hidden="true"></span>When a paused run’s target was deleted {#断点目标被删除时}

If the original target node was deleted after a pause or failure, Continue run is disabled with a reason, while prior results remain viewable. Inspect the current graph and saved run first. To restart using the current graph, explicitly choose Run all: this creates a new run and may call the model again. Recovery never silently becomes a full-graph rerun, and old runs are retained. Handle source, graph identity and save conflicts as reported.

## <span id="walkthrough-generate-one-field-and-verify-it-in-step-mode" class="project-doc-anchor" aria-hidden="true"></span><span id="follow-along-generate-just-one-field-then-go-back-and-check-it-step-by-step" class="project-doc-anchor" aria-hidden="true"></span>Follow along: Generate just one field, then go back and check it step by step {#跟着做-只生成一个字段-再回分步骤核对}

1. Open “Node authoring” for the same long fiction work. Start with a narrowly scoped built-in field node, such as a single story core field. Check the target work and field rather than trying to build the whole book on a blank canvas.
2. Select the node to view its settings. If material is missing, connect a registered source node through a compatible input port. Verify that the input actually comes from this work; do not rely on the color of the connection.
3. Under “Generation requirements,” specify what to retain and what gap to fill this time. If you need your own template, connect a “Prompt template” node to the prompt input, choose a template, fill in the required variables and save the current graph. Changing the template here does not change the global default.
4. Use “Run to this node” and inspect the actual input and output first. Complete connections only show that the structure can run; they do not prove that it accurately represents the world, the characters or the meaning of the narrative.
5. Read and edit the candidate in the candidate and evidence area, wait for saving to finish, then explicitly accept it. Switch back to the same field in the step-by-step workflow to check the authoritative content. The presence of canvas output is not proof that the content was committed.
6. If the source or field has changed, stop accepting the old candidate and check the out-of-date notice. Edits that do not affect the input, such as changes to coordinates or display titles alone, are not a reason to rewrite the manuscript.

**Common blockers:** If no port is available, first check the node semantics. If template variables are missing, add them first. If a recovery task already exists, open the original result first. If you encounter an incompatible manifest when importing an old prompt workflow, keep the original workflow and rebuild it manually. Unsupported parts will not be skipped automatically.


## <span id="field-versions-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="field-versioning-and-recovery" class="project-doc-anchor" aria-hidden="true"></span>Field versioning and recovery {#字段版本与恢复}

Formal generation of worldbuilding and story core fields retains candidate versions, author drafts, and records of explicit acceptance. Check the candidate and its actual sources before explicitly accepting it. If you only adjust display properties such as node positions or titles, still verify recovery against the original execution inputs. If you change the execution graph, configuration, or sources, check again whether the result is out of date. If you confirm an already confirmed result again, the original receipt is reused. For other node families, follow the recovery instructions shown at their respective entry points. See [PR #255](https://github.com/yuanbw2025/storyforge/pull/255).

## <span id="when-to-use-it" class="project-doc-anchor" aria-hidden="true"></span>When to use it {#适合什么时候使用}

If you’re already familiar with step-by-step long fiction and want to break down a generation run, reuse intermediate materials, or inspect upstream and downstream inputs, try a small-scope workflow.

For everyday writing, you can still use [Step-by-step long fiction](/en/features/longform/).

## <span id="recommended-trial" class="project-doc-anchor" aria-hidden="true"></span><span id="recommended-ways-to-try-it" class="project-doc-anchor" aria-hidden="true"></span>Recommended ways to try it {#推荐试用方式}

1. Save a complete backup first, then choose a small task.
2. Check the input requirements for the official node or template and connect the required materials.
3. Run it step by step and verify the actual inputs and outputs at each step.
4. To write to the official work, use an authorized option for confirming the candidate.
5. Return to the step-by-step view to check the official result.

Official nodes reuse the capabilities, works, and memory of the long fiction domain. Drafts from experimental nodes cannot directly become canon.

## <span id="current-limitations" class="project-doc-anchor" aria-hidden="true"></span>Current limitations {#当前限制}

Connecting any two nodes does not make the connection semantically valid, and the preview canvas is not a second, independent database for the work. If a connection is invalid, an input is outdated, or permissions are missing, follow the prompts to fix the issue before running again.

Read on: [AI candidates and recovery](/en/guides/ai-workflow).

## <span id="continuing-with-old-prompt-workflows" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-keep-using-the-old-prompt-workflow" class="project-doc-anchor" aria-hidden="true"></span>How to keep using the old prompt workflow {#旧提示词工作流怎样继续使用}

All production nodes for long fiction are in “Long Fiction Workbench → Node Authoring.” The old workflows from the prompt library remain in “Prompt Experiments,” where they can still be edited, copied, imported, and exported. Running experiments is disabled by default; enabling it manually applies only until you close the current view. Results can be copied or exported but cannot be written directly to the production work. For useful content, use setting extraction to generate candidates, then confirm saving them.

Select “Convert to formal nodes” for the legacy workflow to preview how its steps and connections will be mapped. If it’s compatible, click “Confirm copy as formal nodes” to create a copy for the current work. The original workflow and its configuration are kept. Fixed templates, custom variables, and unsupported targets or connections are flagged individually and block conversion. Keep the original workflow and configure these parts manually on the formal canvas. A partial conversion will not be reported as successful.

## <span id="node-maintenance-and-recovery" class="project-doc-anchor" aria-hidden="true"></span>Node maintenance and recovery {#节点维护与恢复}

The following improvements were delivered in [PR #115](https://github.com/yuanbw2025/storyforge/pull/115). Consult the PR for the full checks and merge status; verify the live deployment separately:

- For single-field nodes, you can enter “Generation requirements”. The node library is searchable, and experimental drafts are hidden by default.
- “Run to this node” processes only that node and its required upstream nodes. Other unfinished branches can remain as drafts.
- Candidate edits and version selections are saved automatically. The app waits for saving to finish before switching modes and keeps your input if saving fails. Rejecting a candidate does not write it into the work. Accepted and rejected results remain read-only.
- You can confirm acceptance of a candidate from a node with a fixed target character, then return to the step-by-step page to check that same character. If the original draft or the target changes, an outdated candidate cannot overwrite it.
- After a reload interrupts work, saved results are restored first. Recovery itself does not call the model. Resuming production requires a separate action.
- On phones, the node library, canvas, node settings, and candidates and evidence are shown in separate views. Switching views keeps your changes.

This round of automated tests used isolated model responses and does not reflect actual literary quality. Full cross-mode acceptance testing for all official long fiction templates is still pending. See what’s [in development](/en/updates/development-status).

## <span id="free-graph-editing-and-prompt-selection" class="project-doc-anchor" aria-hidden="true"></span><span id="free-arrangement-and-prompt-selection" class="project-doc-anchor" aria-hidden="true"></span>Free arrangement and prompt selection {#自由编排与提示词选择}

The following actions are part of the node preview improvements in PR #115. For the online version, refer to the corresponding deployment.

1. Click or drag a node from the node library, or right-click or double-click a blank area of the canvas and search for a node to create.
2. Drag upstream from an input port or downstream from an output port. Release over a blank area, search for a compatible node, and select it. The system creates the node and connects the selected port. You can also drag directly to a compatible port on an existing node.
3. Select a node, then disconnect and reconnect it under “Connected lines.” Press Escape to dismiss the picker. Use the canvas toolbar to zoom in, zoom out, or reset the zoom to 100%.
4. Drag from the generation node’s Prompt input to bring up “Prompt template,” then look for a built-in template or one of your own. After selecting a template, you can adjust its parameters, fill in the required variables and “Additional instructions for this run,” or expand the node’s prompt to edit it.
5. The template version and your adjustments are saved with the current graph and do not change the global template. Click “Save” and confirm that “Saved” appears before refreshing. Fill in any missing required inputs first; the model won’t guess them for you.
6. Control nodes for temperature, output tokens, number of candidates, and similar settings take effect when connected to their corresponding ports. Run the graph again after changing upstream settings. You can’t adopt an old candidate to overwrite the new draft.

Connection selections only display semantically compatible registration nodes; experimental drafts still need to be explicitly enabled and cannot be written directly into formal works.

## <span id="november-27-follow-up-automatic-node-output-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-addendum-automatic-node-output-and-recovery" class="project-doc-anchor" aria-hidden="true"></span>November 27 addendum: automatic node output and recovery {#_11月27日追加-节点自动输出与恢复}

Node output can remain set to “Automatic”; an additional legacy fixed output value no longer causes it to be rejected. The complete candidate must still pass field, work scope, source, and version checks, and the author must explicitly accept it. When verified sources and permissions are unchanged, a change in the amount of material alone no longer causes the gateway report to be incorrectly marked stale. Actual changes to sources, hashes, or permissions still require rechecking. Recovery uses the original request and candidate evidence without generating again. Based on #681; for capacity and costs, see [Model configuration](/en/getting-started/model-config).


## <span id="november-25-open-a-chapter-from-a-prose-node" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-open-a-chapter-from-a-main-text-node" class="project-doc-anchor" aria-hidden="true"></span>November 25: Open a chapter from a main text node {#_11月25日-从正文节点打开章节}

In standalone long fiction, use “Open in Manuscript Editor” to open the manuscript editor for the same work from a node that has been adopted as the official manuscript text or has exactly one valid chapter binding. The current input is saved first, then the target chapter is checked. Dangling, cross-work, or non-unique bindings prevent navigation: the target is not guessed, and nothing is regenerated or adopted. See the [Manuscript Guide](/en/features/longform/writing) for requirements and instructions for Markdown mode. Nodes and substeps continue to share the official manuscript text, candidates, and recovery evidence. Based on #599.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

Domain candidates in nodes are still adopted only after the author explicitly confirms them. Refreshing or resuming after an interruption does not replace author confirmation. Facts, post-chapter organization and chapter source checks share the fingerprint of the actual source. If the original text or source version changes, pause the old operation and review the new content first; do not bypass validation to resume from the old checkpoint. Nodes and individual steps continue to share work data. Based on [#355](https://github.com/yuanbw2025/storyforge/pull/355), [#369](https://github.com/yuanbw2025/storyforge/pull/369) and [#307](https://github.com/yuanbw2025/storyforge/pull/307).


> This is a preview. Full interoperability across modes and real-world user workflows are still being validated.

See the [manuscript guide](/en/features/longform/writing) for how to review the full text, revise a scope independently, and proceed to the next steps after confirmation. See the [development log](/en/updates/development-status) for what has not yet been delivered.

Go to “Long fiction → Long fiction workbench → Node-based writing”. Nodes lay out inputs, generation steps, and intermediate results on the canvas so authors can review and combine them.
