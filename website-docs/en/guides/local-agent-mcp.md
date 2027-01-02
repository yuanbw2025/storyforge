<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="connect-a-local-agent-to-storyforge" class="project-doc-anchor" aria-hidden="true"></span>Connect a local Agent to StoryForge {#用本地agent连接并操作storyforge}

Use Codex, an IDE or another MCP client to operate an open, authorized StoryForge window. Start with a read-only request, then grant editing, generation, import or export as needed. Source builds need [#991](https://github.com/yuanbw2025/storyforge/pull/991) and [#994](https://github.com/yuanbw2025/storyforge/pull/994); see [version compatibility](/en/updates/compatibility) for fixed packages.

## <span id="prepare" class="project-doc-anchor" aria-hidden="true"></span>Prepare {#开始前准备}

1. Start local StoryForge following [installation](/en/getting-started/install), keeping the original browser address and data directory. After source dependency changes, run `npm ci`, then `npm run dev`.
2. Save edits and export a [full backup](/en/guides/backup-restore). Use your own small test work while learning.
3. Prepare an MCP client on the same computer. It interprets your goal and calls tools; works remain in their original StoryForge workspace. AI content production continues through model connections configured in StoryForge.
4. Open **General settings → StoryForge MCP**. Home settings grant library, creation, import and device-setting access. For an existing work, enter its workspace first and open that workspace’s settings.

![Actual settings: choose the required authorization scope](/images/tutorials/en/mcp/authorization.png)

The screenshots show the StoryForge permission buttons in an isolated browser. No connections were opened, models called or author data used.

## <span id="first-connection-list-works" class="project-doc-anchor" aria-hidden="true"></span>First connection: list works {#第一次连接-先列出作品}

1. Choose **Authorize local library access**. The panel shows an authorized connection, configuration-copy buttons and **Revoke connection**.
2. Choose the format matching your client:

| Client | Copy and place the configuration |
| --- | --- |
| Codex | **Copy Codex config**, then merge the generated entry into your `~/.codex/config.toml`, preserving existing settings; see [official MCP documentation](https://developers.openai.com/codex/mcp/) |
| VS Code editor-managed MCP | **Copy VS Code config**, open `MCP: Open User Configuration` in the command palette, and merge into that user configuration; see [the reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) |
| Copilot Global | **Copy Copilot Global config**, merging `mcpServers.storyforge` into Copilot’s personal `mcp-config.json`; this differs from the editor’s user `mcp.json` |
| Other local MCP clients | **Copy MCP JSON**, preserving the generated stdio command, arguments and environment entries in that client’s user-level configuration |

3. The configuration contains local access credentials. Keep it in your private client settings, outside Git, public feedback and screenshots. Use this computer’s generated values.
4. Reload the connection as required by your client. In Codex CLI, `codex mcp list` shows registered servers and `/mcp` shows connection state in the terminal session. **Still make an actual request after the server appears.**
5. Keep the StoryForge authorization window open and ask:

> Through StoryForge MCP, list my authorized local works with names, types and identifiers. Do not read prose, create, edit, delete or call a model yet.

6. Compare with the StoryForge library. Distinguish same-named works by identifier. Listing works does not grant prose or editing access.

## <span id="authorize-a-specific-work" class="project-doc-anchor" aria-hidden="true"></span>Authorize a specific work {#进入具体作品并授权}

Enter the target workspace and choose its scope in settings. After changing scope, use the newly generated client configuration.

| Goal | Grant and subsequent review |
| --- | --- |
| Inspect a work, chapter or world | **Authorize workspace reads**; sharing originals, prompts, model responses or attachments may require another confirmation in the window |
| Edit, generate, revise or adopt | **Authorize workspace actions**; review target, original values, candidates and revisions in native confirmations |
| Create a copy from originals/backups | **Authorize a new workspace import**; select files/folders and review previews in StoryForge |
| Create a workspace | **Authorize workspace creation**; confirm product, name and sources |
| Delete a workspace or a work inside it | Separately authorize deletion; review scope and preserve a backup |
| Change models, appearance, prompts, Workshop, account, community or usage | Choose that device/category grant on the corresponding page; project-read access does not grant settings access |

Author-created novels, nodes, independent worlds, screenplays, comics, motion-comic materials and interactive works are supported through their own workflows. Bundled finished works are excluded by their reserved workspace identity; your own works of the same product types remain eligible. World handoffs, production, individual-image approval and publication retain their source, permission and quality checks.

## <span id="read-a-chapter" class="project-doc-anchor" aria-hidden="true"></span>Read a chapter {#一次只读操作-查某章与正文}

1. Open your novel, authorize workspace reads and update the client configuration.
2. Ask the Agent to locate the exact work identifier and chapter list, then select a chapter. Avoid ambiguous descriptions such as “the first work” across duplicate names or branches.
3. If an original or model response requires sharing approval, review its scope in StoryForge and approve or decline.
4. Check the returned beginning/end, chapter identity and version. A summary, status or temporary attachment is not automatically the complete original; follow the tool’s returned reading method.

Example

> Read the chapter named “Night Crossing” in my authorized work. First verify the work and chapter identifiers, then request my approval in StoryForge to share the prose. Analyze its chronology with quoted evidence. Do not edit, adopt or start a generation task.

## <span id="produce-a-candidate-revise-adopt-and-read-back" class="project-doc-anchor" aria-hidden="true"></span>Produce a candidate, revise, adopt and read back {#一次创作操作-候选、修改、采纳和读回}

1. Authorize workspace actions for the target and use the matching configuration.
2. Specify goal, material and limits: for example, two motivation candidates for a character, without immediately changing the profile.
3. In StoryForge, review the work, selected world/chapter, model connection and proposed execution before starting. Model calls can incur charges; viewing or selecting a connection does not itself authorize generation.
4. Wait for the native task. Raw responses, candidates, revisions and formal work are separate states; sharing a response can require separate approval.
5. Inspect and edit the candidate in the window, then explicitly adopt or reject it. Check versions after stale-source or revision conflicts instead of overwriting newer content.
6. Ask the Agent to query the original operation, then reopen the saved work to confirm the adopted revision matches your decision.

Example

> Prepare two motivation candidates for this character using StoryForge’s existing model and sources. Show them for my revision and approval; do not adopt automatically. Keep the operation ID and read back the fields I ultimately adopt.

## <span id="check-whether-a-post-chapter-review-still-marked-as-running-was-adopted" class="project-doc-anchor" aria-hidden="true"></span>Check whether a post-chapter review still marked as running was adopted {#章后整理还显示运行中-怎样核对是否已采纳}

Ask the agent to keep the adoption `operationId` and call `storyforge_operation_get` in the original workspace. If the operation finishes during the query, the first result may still say `running`. Check again later with the same ID, then open the chapter to verify the result. If it remains unclear, keep the receipt and error message and avoid submitting the adoption again.

## <span id="ask-the-agent-to-page-through-earlier-snapshots" class="project-doc-anchor" aria-hidden="true"></span>Ask the agent to page through earlier snapshots {#请-agent-逐页查找旧快照}

For older snapshots, ask the agent to call `storyforge_project_snapshot_list` for up to 25 entries at a time. Pass `nextBeforeSnapshotId` as `beforeSnapshotId` on the next call until you find the entry or get `null`. Check the label and time before deciding whether to [restore](/en/guides/backup-restore).

## <span id="confirm-that-recording-or-reading-aloud-was-cancelled" class="project-doc-anchor" aria-hidden="true"></span>Confirm that recording or reading aloud was cancelled {#怎样确认录音或朗读已经取消}

Ask the agent to keep the operation ID. To stop a character chat recording or long-form narration, cancel the original request by ID, even while the device is starting up. Check the receipt for that ID for `cancelled`. If the workspace or authorization changed, check recording or playback in the original window before sending another task.

## <span id="check-a-pending-request-after-switching-languages" class="project-doc-anchor" aria-hidden="true"></span>Check a pending request after switching languages {#切换语言后-怎样核对待确认的请求}

Pairing, disconnection and configuration copy messages follow the interface language. The pairing details you entered and your manuscript keep their original text. Return to the same dialog and identify the request by the work, action and proposed text. Do not have the agent resubmit just to translate the message.

- **Changing the interface language through the agent**. Check permission to change appearance settings. Revoking access or choosing other settings while the language loads can invalidate the request. Have the agent read the current settings and request another change only if needed.
- **Running nodes**. Check the work, graph and execution scope. If the plan does not match at startup, check the original operation and preview the current graph before authorizing another run. Avoid rerunning the whole graph by default.
- **Adopting prose**. Check the chapter and the last edit of the candidate. Click “Adopt the candidate”. If you revoke access or see no success confirmation, look up the receipt with the original operation ID and reopen the chapter. A visible candidate alone does not prove the text was saved.

## <span id="follow-each-native-workflow" class="project-doc-anchor" aria-hidden="true"></span>Follow each native workflow {#各类任务怎样接回原生流程}

| Task | Sequence and detailed guide |
| --- | --- |
| Novels, nodes and post-chapter tools | Select work/volume/chapter → prepare/edit → response/candidate → adoption → read back prose and follow-up results; [novels](/en/features/longform/), [nodes](/en/features/nodes), [post-chapter tools](/en/guides/longform-tools) |
| Prose replacement and entity renaming | Preview matches/impact → review original and target → approve snapshot/write → inspect history or undo when allowed; query receipts before resending |
| Worlds, sources and maps | Select world/group → inspect source → edit/adopt → save → read back map/version. Image enhancement has separate model selection; [world engine](/en/features/world-engine), [maps](/en/features/longform/worlds-maps) |
| Short fiction and adaptations | Freeze sources → product production → review → explicit adoption/publication; follow [product guides](/en/features/), retaining media rights and individual-image review |
| Author-created tabletop, chat, town, AVG and text games | Choose a frozen world or work → configuration/proposal → explicit production start → preview → publication/save. Tabletop production enablement, world selection, proposal approval and start are separate; [interactive tutorials](/en/guides/tutorials) |
| Exports, Workshop and community | Review scope and native preview, then approve export, installation or submission. Community submissions require the author’s rights confirmation and review request |

## <span id="import-originals-and-restore-backups" class="project-doc-anchor" aria-hidden="true"></span>Import originals and restore backups {#原件导入与整份备份恢复}

- **Original to novel:** import grant → request file/pasted text → select and review native chapter splitting → confirm new workspace → inspect first/last chapters. Reference extraction, Codex candidates and adoption follow the [import guide](/en/guides/import).
- **Original to screenplay/comic:** creation grant → request adaptation from original → provide text or select TXT, Markdown, DOCX or PDF → review source/target → confirm. If source saving succeeded but adaptation creation stopped, continue using the returned `resumeOperationId`; changed originals require renewed source review.
- **Multiple full JSON backups:** import grant → request `storyforge_project_import_backup_folder` → select folder/files in StoryForge → review → restore each as an independent workspace. Preserve `recoverOperationId` after interruption and reselect identical remaining files rather than duplicate completed copies.
- **Workspace package/local folder:** use the native recovery entry requested by the tool, then check workspace identity and folder binding. Prose, full backups and workspace packages remain distinct formats; see [backup/recovery](/en/guides/backup-restore).

## <span id="lifetime-and-revocation" class="project-doc-anchor" aria-hidden="true"></span>Lifetime and revocation {#连接多久有效-怎样停止}

In versions containing #994, an online authorization window has no fixed one-hour expiry. **Closing/losing the window, revoking the connection or switching accounts ends access.** Client polling does not replace an online window. Explicit expiry returned by an older service is still enforced.

Save work and required operation IDs before revoking. After reopening, authorize again and update client configuration. One-time pairing codes and remote OAuth have independent lifetimes.

## <span id="another-device-or-browser-pairing" class="project-doc-anchor" aria-hidden="true"></span>Another device or browser pairing {#另一台设备或网页配对}

Local stdio configuration is for the same computer. A pairing form needs an already configured relay and pairing details; a loopback address is not a public service. Another device requires the original data window’s authorization, an HTTPS MCP service and matching OAuth identity. Maintainers configure this through the [repository’s remote-connection instructions](https://github.com/yuanbw2025/storyforge#从另一台设备连接). Closing or revoking the original window still stops forwarding. Complete the local read-only path before extending to remote access.

## <span id="a-workflow-experiment-returned-only-part-of-the-text" class="project-doc-anchor" aria-hidden="true"></span>A workflow experiment returned only part of the text {#工作流实验只返回了半段文字}

1. Ask the agent for the original `storyforge_node_workflow_experiment` receipt. If the state is `needs_verification` and `truncated` is `true`, check `finishReason`. For example, `length` or `MAX_TOKENS` indicates that the model reached its output limit.
2. If there is an attachment, ask the agent to read the ending with `storyforge_attachment_read`. An empty response may have no attachment. A truncated attachment cannot serve as the next step’s `previousAttachmentId`.
3. Check the model activity and usage for this request in StoryForge. If a retry is needed, narrow the scope of the step and confirm the new run. After receiving a `completed` receipt, continue only if it includes a `nextStepId` value.

The message `Check native model activity before requesting another experiment.` stays in English in the original receipt and on replay, even if you change the interface language. Check model activity first. Compare the `operationId` in both receipts to confirm the same operation. There is no need to rerun it just because the language stayed the same.

## <span id="recover-the-original-operation" class="project-doc-anchor" aria-hidden="true"></span>Recover the original operation {#失败时按原操作恢复}

| Symptom | Next step |
| --- | --- |
| StoryForge absent from MCP listing | Check client-specific format, executable path and user settings; reload appropriately without sharing credential-bearing configuration |
| Library visible but prose/edit tools absent | Enter the target workspace, grant reads/actions and update configuration; verify ownership and whether the current page supports the operation |
| Waiting for author approval | Return to the original StoryForge window and approve/decline after review; the Agent cannot complete author confirmations for you |
| Window/account change invalidated access | Reopen the correct window and authorize again; recovery still checks original work and permissions |
| Submission returned no operation ID | Call `storyforge_operation_find` with the original `toolName` and `originalRequestKey`, then inspect the receipt before retrying |
| Unknown result, partial import or interrupted generation | Preserve operation ID/error; distinguish committed, pending approval, explicit failure and unknown, then use the original recovery path |
| Source, revision or permission conflict | Stop expanding the operation, check current work/candidate and retain originals; do not delete data or hand-edit hashes |

Include version, platform, steps and redacted errors in [bug feedback](/en/feedback/bug), excluding manuscripts, model keys and MCP credentials.