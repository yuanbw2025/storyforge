<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="models-and-apis" class="project-doc-anchor" aria-hidden="true"></span><span id="model-and-api-configuration" class="project-doc-anchor" aria-hidden="true"></span>Model and API configuration {#模型与-api-配置}

## <span id="fix-a-cross-origin-error-in-glm-chat" class="project-doc-anchor" aria-hidden="true"></span>Fix a cross-origin error in GLM chat {#智谱聊天遇到跨域错误怎么办}

1. Keep your current preset. In General settings → AI model configuration, choose GLM as the text provider and check the model and Base URL. This changes chat only. Embeddings for semantic search have a separate connection.
2. When using the source development server or a portable build opened on `localhost` or `127.0.0.1`, click “Switch to the local proxy” below Base URL. Check that the address becomes `/glm-proxy/api/paas/v4`. Regular hosted sites lack this button. Do not paste that relative path into a hosted configuration.
3. Run one connection test. It may consume quota. After success, check the preset assigned to the task. To undo the change, click “Restore direct connection” and check for `https://open.bigmodel.cn/api/paas/v4`. For a previous custom address, select the original preset again.

![Switch to the local proxy below the direct GLM address](/images/tutorials/en/settings/glm-proxy.png)

## <span id="verify-a-different-preset" class="project-doc-anchor" aria-hidden="true"></span>Verify a different preset {#更换预设后怎样验证}

When choosing a provider, check that your account can use the suggested model. GLM suggests `glm-4.7-flash`, for example. Saved presets keep their values. Moving MiniMax to `https://api.minimax.cn/v1` does not copy keys across sites. Verify the address before entering a key. The connection test adapts reasoning parameters to the service and model. For 401 or 403, check credentials and access first. After a successful test, try one nonprivate sentence in the target task and check for actual output before sending a long draft.

## <span id="which-model-did-the-connection-test-check" class="project-doc-anchor" aria-hidden="true"></span>Which model did the connection test check? {#切换模型后-怎样确认测的是哪一个}

1. In General settings → AI model configuration, check the provider, base URL and model, then run a connection test. If you switch from A to B during the test, a late result for A will never appear under B. Test again even if you switch back to A.
2. When only the model changes, you can reuse the list for that service. The official Gemini list displays `models/gemini-…` as `gemini-…`. Select the model you want. Existing presets and custom services keep their saved IDs.

## <span id="opencode-go-reports-a-missing-session-id" class="project-doc-anchor" aria-hidden="true"></span>OpenCode Go reports a missing session ID {#opencode-go-提示缺少会话标识}

1. Select **OpenCode Go** as the text provider and check the Go endpoint and model. StoryForge adds a session ID automatically to supported Go chat requests and keeps conversations separate. Leave the ID out of the API key and prompt.
2. If the test returns `missing x-opencode-session`, check your StoryForge version. If you use a proxy, check that it forwards the `x-opencode-session` header, then test again. This message alone cannot tell you whether the key has expired.

## <span id="interrupted-streams-and-indexing-in-batches" class="project-doc-anchor" aria-hidden="true"></span>Interrupted streams and indexing in batches {#流式输出中断或索引分批处理}

- **Only part of the text appeared.** Keep the fragment and check the error, finish reason and usage for that request in model activity. A later `[DONE]` does not turn a stream error into a success. If the outcome is unknown or the quota is exhausted, check the provider’s records before risking another charge.
- **Indexing shows several requests.** With the official DashScope connection, `text-embedding-v3` and `text-embedding-v4` process up to 10 pending segments per batch. For example, 23 segments go in groups of 10, 10 and 3. Check completed batches and errors before continuing.

## <span id="follow-official-model-and-embedding-key-notices" class="project-doc-anchor" aria-hidden="true"></span>Follow official model and embedding-key notices {#按官方提醒更换模型或向量密钥}

For an official OpenAI connection, check the exact model ID and retirement notice in settings. OpenAI plans to shut down `gpt-4o`, `gpt-4o-mini`, `gpt-4.1`, `gpt-4.1-mini` and their listed snapshots on 2027-01-14; verify each ID in the [official deprecation table](https://developers.openai.com/api/docs/deprecations). Mainline settings and MCP notices do not change defaults, keys or saved presets. A similarly named custom service is not presumed to share that retirement.

If the separate embedding service uses a SiliconFlow China key created before 2026-12-09 20:00, follow the [official rotation guide](https://docs.siliconflow.cn/docs/userguide/quickstart) before its 2027-01-01 expiry. Create a new key in the provider console, replace and save it in the embedding configuration under General settings, verify retrieval with a small non-private sample, then delete the old provider key. The notice depends on the service address and cannot tell whether you already rotated the key; custom addresses and the international service are not presumed affected.

When changing a text model, retain the old preset, test the replacement separately, then inspect the actual task-model routing. Preserve ongoing or unknown-result tasks instead of automatically resending them through a different connection. For authentication or permission errors, check provider status first; a failed connection alone does not establish retirement.

## <span id="current-trunk-complete-reference-and-actual-service-error" class="project-doc-anchor" aria-hidden="true"></span>Current trunk: complete reference and actual service error {#当前主干-完整资料与实际服务错误}

New requests no longer use model capacity metadata, old Token reservations, or 4k default values of unknown capacity as grounds for software-side rejection, truncation, cumulative stopping, or candidate ineligibility. Material selection, content length, and authorization for this run's cost and invocations are still confirmed by you; Token metering continues to be logged. The provider's own context, output, balance, and rate limits may still reject requests; the interface retains actual errors, and does not silently shorten the original text or resend as a result.

When a large document fails, first check the errors and source scope of the original run. Adjust the current materials or connection only when a service rejection is explicit; when the result is unknown, retain the original task first. Image/voice format, reference image licensing, and media package limits are not the same as the text Token quota and will not be fully canceled by this change. The date entries below reflect behavior at that time; see the [compatibility notes](/en/updates/compatibility) for the current version scope.

## <span id="connect-one-text-service-then-route-tasks" class="project-doc-anchor" aria-hidden="true"></span><span id="set-up-a-text-connection-first-then-choose-a-model-for-the-task" class="project-doc-anchor" aria-hidden="true"></span>Set up a text connection first, then choose a model for the task {#先接通一条文本连接-再给任务选模型}

1. Open model configuration from “General settings” and choose a provider you already have access to. If you need a compatible local service, first check that it is running.
2. Check the **API key, base URL and model ID**. The base URL is the base address of the API, not the console webpage. Do not use `/models` or `/chat/completions` as the base address. Use a model ID actually available to your account.
3. Save the configuration as a preset, then run the connection test. If you fetch the model list, double-check the current address and model when you return. Failure to fetch the list does not mean the service is entirely unavailable.
4. In “Task model routing”, assign a saved preset to writing, extraction, analysis, review or the corresponding agent. Without an assignment, the global model is usually used. A dedicated cloud preset that lacks a key or has been deleted may also trigger a fallback, so check the actual connection before running the task. If Codex sign-in or connection fails, execution stops without falling back to a paid API.
5. Run the target task once with a short piece of non-private test material. Check the output, the model actually used and the usage record before using it for long tasks. A connection test does not replace tests of structured output, image or voice capabilities.

| Setting | What to fill in / How to judge |
| --- | --- |
| Base URL | The base address of the current provider's interface; local services use the address they actually listen on |
| Model | The exact model number callable by the account; the interface retaining an old value does not mean the model is still available |
| Task Preset | The saved connection intended for this type of task, not just changing the dropdown display name |
| Context Input Tier | Affects how the task prepares materials; it does not expand the provider's actual window |
| Output | Executed according to the author's explicit consumption constraints and the service's actual limits; the old `maxTokens` slider has been removed |
| Images / Voice / Embeds | Configured separately via the respective entry points; text connections do not automatically grant these capabilities |

If there’s an authentication, permissions, balance, or rate-limit issue, or if the outcome is unknown, first check the actual error and the original task. Don’t troubleshoot by raising the limit, switching between multiple services, or repeatedly clicking Generate. Enter keys only in Settings, never in works or feedback.


## <span id="custom-relay-connections-in-the-desktop-client" class="project-doc-anchor" aria-hidden="true"></span><span id="custom-relay-connections-in-the-desktop-app" class="project-doc-anchor" aria-hidden="true"></span>Custom relay connections in the desktop app {#桌面客户端的自定义中转连接}

After configuring a custom model service, verify the original URLs and parameters used for the model list, streaming chat, and embeddings separately. The desktop client on the main branch now has a restricted HTTP connection route for these types of requests when CORS blocks them; ordinary web pages are still subject to browser connection restrictions. Authentication failures, cancellations, and redirect refusals preserve the actual outcome. Use the error to correct the configuration, then explicitly retry. The default model and official retirement notice for new Doubao configurations have also been updated. Authors still need to review existing configurations themselves. See [PR #301](https://github.com/yuanbw2025/storyforge/pull/301).

## <span id="configuration-identity-and-embedding-results" class="project-doc-anchor" aria-hidden="true"></span>Configuration identity and embedding results {#配置身份与嵌入结果}

The key is used in association with the identity of the saved provider configuration. After switching or updating configurations, check the current provider and model before starting a task. If the embedding service returns invalid indices or vector shapes, the response is rejected before caching and the error is retained for troubleshooting. If you encounter this kind of error, first check the embedding configuration and the service response. Do not treat failed results as valid retrieval data. See [#255](https://github.com/yuanbw2025/storyforge/pull/255) and [#256](https://github.com/yuanbw2025/storyforge/pull/256).

## <span id="first-configuration" class="project-doc-anchor" aria-hidden="true"></span><span id="initial-setup" class="project-doc-anchor" aria-hidden="true"></span>Initial setup {#第一次配置}

1. Open “Model and local settings” in the upper-right corner of the home page, or “General settings” in the product.
2. Choose a provider. For an API service, enter the API Key, Base URL and model name your account actually supports. For local Codex, follow the subscription connection steps below.
3. Check the automatically detected model capacity and the current task settings. Don’t look for the old output limit slider; it has been removed.
4. Run the connection test, then try a small generation task.
5. Check the model actually used, its output and usage before using it for a full-length production task.

A successful connection test only means this check passed. It does not guarantee that every task can run. The account balance, permissions, model format, and output limits can still cause failures.

## <span id="codex-with-a-local-chatgpt-login" class="project-doc-anchor" aria-hidden="true"></span><span id="local-chatgpt-sign-in-for-codex" class="project-doc-anchor" aria-hidden="true"></span>Local ChatGPT sign-in for Codex {#codex-本机-chatgpt-登录}

This local connection is now part of the main branch. See the [compatibility notes](/en/updates/compatibility) for the scope of the current package. It is a local text generation connection and cannot be used directly in the pure static online version.

1. Install a version of Codex CLI that supports the current isolation protocol (minimum: 0.162.0; currently tested: 0.162.0-alpha.2) and sign in locally with your ChatGPT account. If you're already signed in, you usually don't need to sign in again. Simply opening the project with Codex does not replace checking the connection.
2. Run `npm run dev` in the StoryForge project directory. You can also run `npm run build` followed by `npm run preview`. The service must be able to find `codex` on PATH. If it can't, install the CLI or set `STORYFORGE_CODEX_BIN` to the path of the executable.
3. In Settings, select **Codex (local ChatGPT sign-in)** and wait for the actual sign-in status to appear. You don't need to enter an API key or base URL.
4. Select a model from the local directory and click “Run minimal connection test.” The test uses a small amount of your plan allowance. You can save a preset and then assign it to tasks such as writing or extraction.
5. Only if no sign-in is detected, use “Sign in with ChatGPT” → “Open the official OpenAI sign-in page” in the panel, or run `codex login` in a local terminal. When you're done, click “Check connection.” Signing in may change the account currently used by the local Codex installation.

Login is managed by Codex; StoryForge does not store login tokens. API Key login mode will be rejected. Insufficient quota or connection failures will not automatically switch to another paid API. \"Stop Connection\" will not log out of the Codex account; it can reconnect on the next check or generation.

Subscriptions have quota and model access limits; they do not mean free or unlimited. This channel accepts only text and structured output; model evaluation with API cost statistics is not yet supported. Images, audio, and vector embeddings require separate configuration. Temperature and API output token limits do not apply to this channel. Text is no longer pre-trimmed or rejected based on software-side capacity metadata; actual service limits remain in effect. Long-running tasks, batch production, and literary quality require separate verification; cost budget requirements are not automatically waived by the subscription.

After refreshing or losing the connection, check the “Recent Requests” panel first. The local service retains the status and response text for up to 100 requests for up to 24 hours (it does not store input prompts or login credentials). Anything you copy still needs to be reviewed and accepted through the original workflow. If the service restarts, it marks unfinished requests as “Result Unknown” and does not resend them automatically. Recovery records are not included in work backups.

Keep the original browser address and port, and don’t mistake a change of address for a data migration. Manuscripts in IndexedDB are not shared across origins. Before switching, follow the [backup guide](/en/guides/backup-restore) to protect your work. Based on the [OpenAI app-server documentation](https://learn.chatgpt.com/docs/app-server), this feature is limited to connections from local personal or open-source apps and is not intended for use as a hosted commercial API or a shared subscription pool.

### <span id="check-the-connection-again-after-stopping-it-on-windows" class="project-doc-anchor" aria-hidden="true"></span>Check the connection again after stopping it on Windows {#windows-上停止连接后再检测}

Make sure no generation is running, then stop the connection. Return to the same local Codex preset, check the connection and verify the sign-in status and available models. The old process closes before its own temporary folder is cleaned up. You can leave that folder alone and stay signed in. If the check still fails, keep the original message and see whether it concerns sign-in, quota or connectivity.

### <span id="when-global-codex-instructions-exist" class="project-doc-anchor" aria-hidden="true"></span>When Global Codex Instructions Exist {#已有-codex-全局指令时}

The default connection still verifies isolation state. If an error explicitly points out that global Codex instructions already exist, first verify that this file indeed contains the content you want to inherit for this creative session, then explicitly set `STORYFORGE_CODEX_USE_GLOBAL_INSTRUCTIONS=1` in the **environment that starts the local service** and restart that service. For example, on macOS/Linux use `STORYFORGE_CODEX_USE_GLOBAL_INSTRUCTIONS=1 npm run dev`; in PowerShell, first run `$env:STORYFORGE_CODEX_USE_GLOBAL_INSTRUCTIONS='1'`, then run `npm run dev`.

This switch allows only a single matching Codex global instruction source; it does not open arbitrary instructions from the project directory, nor can it be enabled via web pages or request parameters. The actual model, provider, and unexpected instruction sources are verified separately; upon failure, the original error is retained rather than switching to a paid service. Reference [#937](https://github.com/yuanbw2025/storyforge/pull/937).

## Qwen Official Retirement Plan: Verify First, Then Switch on Your Own {#qwen-retirement-plan}

The current main branch, under “General Settings → AI Model Configuration,” displays a deprecation schedule for the **official Tongyi Qwen connection’s `qwen-max`**. Verification shows [Alibaba Cloud’s official statement](https://help.aliyun.com/zh/model-studio/model-depreciation) specifies: **new purchases stop on December 30, 2026, and service ceases on March 1, 2027**, subject to official actual changes. Stopping new purchases and stopping service are separate milestones; the deprecation notice will not disable the model early or modify your saved configurations.

![Actual model setting: qwen-max retirement plan for the official Qwen connection](/images/tutorials/en/settings/qwen-retirement-plan.png)

Screenshot of the actual settings page from trunk `b21280a5`, using a separate blank browser, with no keys filled in or models invoked.

1. Open “AI Model Configuration”, check the provider, Base URL, and model ID; having the same name does not prove that a private relay address is the official service.
2. Upon seeing the “Official Discontinuation Plan”, click “Official Notice” to verify your account's region, applicable service, and latest date. Arrangements for custom relay services must be confirmed with that service; lack of notification does not prove the model version is still available.
3. Keep the original preset and save a copy of the alternative connection. Fill in the alternative model according to the account's actual permissions, explicitly run a connection test, then verify the target task with a small amount of non-private material; the test will consume the corresponding service quota.
4. After confirming the output meets the task requirements, manually switch the global configuration and task routing that needs to be changed. Saving the new preset will not automatically replace all tasks; continue to verify which model the task is actually using.
5. When the original task reports an error, keep the error and execution logs, check the service status, and decide how to proceed; do not troubleshoot by repeatedly resending or deleting the work.

This reminder was merged into the main branch by [#978](https://github.com/yuanbw2025/storyforge/pull/978); see [Version compatibility](/en/updates/compatibility) for installer scope.

## <span id="local-and-custom-services" class="project-doc-anchor" aria-hidden="true"></span>Local and custom services {#本地与自定义服务}

To use a local model or a custom OpenAI-compatible service, you need the address of a running service and an available model. Use the Settings page to retrieve the model list. If that fails, enter the model name as specified by your service.

Local services without authentication and cloud services have different key requirements. Don’t mistake a cloud model’s authentication error for a lack of software support, and don’t expose local addresses to unrelated visitors.

## <span id="custom-model-ids-retirement-notices-and-usage" class="project-doc-anchor" aria-hidden="true"></span><span id="manual-model-entry-retirement-notices-and-actual-usage" class="project-doc-anchor" aria-hidden="true"></span>Manual model entry, retirement notices, and actual usage {#手填型号、退役提示与实际用量}

If you manually enter a model that isn’t on the list, loading, saving, or refreshing the list retains the original value. If the model field is blank, you still need to fill it in; it won’t be silently replaced with a preset. After applying a provider preset, check the specific model and the current task routing. A notice appears for models whose official retirement has been confirmed. Official lifecycle determinations do not apply directly to private endpoints.

The previous Poe integration sent positive output limits with requests and used the service default when the limit was 0. New requests no longer use that legacy setting and are handled according to the service’s actual capacity. Past tasks resume with their original frozen parameters. Streaming requests to the official Poe and Gemini services ask for usage data, but if the service does not return it, usage is recorded as unknown, not zero. For authentication errors, insufficient permissions, 400 or 404 errors, and the like, check the configuration first instead of repeatedly resending the request. Reference: [PR #217](https://github.com/yuanbw2025/storyforge/pull/217).

## <span id="task-models-and-media-models" class="project-doc-anchor" aria-hidden="true"></span><span id="task-and-media-asset-models" class="project-doc-anchor" aria-hidden="true"></span>Task and media asset models {#任务模型与媒资模型}

For tasks such as writing, extraction, analysis and review, you can configure routing using the options on the current settings page. Check which model the task actually uses, not just the global default.

Configuring text does not automatically configure images, audio, or external video tools. For details on service capabilities for comics and motion comics, see the relevant [product guide](/en/features/).

## <span id="cross-origin-access-and-proxies" class="project-doc-anchor" aria-hidden="true"></span>Cross-Origin Access and Proxies {#跨域与代理}

Your browser may restrict direct access to third-party APIs. When running locally with `npm run dev` or the v4.0.0 portable launcher, you can switch supported providers to the local proxy in Settings. The launcher listens only on the local machine, and the application determines which routes are supported. Standard online deployments do not include these proxies and do not show the toggle.

The online version’s semantic search preset connects directly to the provider’s URL. The provider still needs to allow cross-origin access from the browser. If the deployment operator provides a same-origin reverse proxy, enter its base URL manually. Any existing proxy URL is kept, and you can explicitly switch back to a direct connection. Opening Settings does not automatically change the saved configuration.

Do not put your API key in a work synopsis, prompts, or public feedback. The model provider determines the actual charges.

Further reading: [Costs and tokens](/en/guides/token-cost) · [Troubleshooting](/en/guides/troubleshooting).

## <span id="december-1-legacy-sonnet-notices-follow-the-exact-connection" class="project-doc-anchor" aria-hidden="true"></span><span id="december-1-accurate-connection-guidance-for-older-sonnet-models" class="project-doc-anchor" aria-hidden="true"></span>December 1: Accurate connection guidance for older Sonnet models {#_12月1日-旧-sonnet-型号按准确连接提示}

A retirement notice is added for connections that match the official legacy Sonnet 4.5 offering exactly; private compatible endpoints, other providers, and Bedrock are not all assigned the same status. Saved models, endpoints, credentials, default configurations, and transports are not replaced automatically. If you see the notice, first check the actual service and the original request. The app does not implicitly switch services or regenerate content. This fix is on the main branch after #910, is not included in the pinned v4.0.11 release, and does not establish that your actual connection works (#886/#910).


## <span id="november-29-new-kimi-defaults-and-legacy-model-notices" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-new-kimi-configuration-and-a-note-on-older-models" class="project-doc-anchor" aria-hidden="true"></span>November 29: New Kimi configuration and a note on older models {#_11月29日-kimi新配置与旧型号提示}

New Kimi connections select `kimi-k3` by default. Saved legacy models, addresses, credentials, presets, and routes are not migrated automatically. The interface shows notices about the retirement of the corresponding legacy models only for registered official addresses or same-origin proxies. The same conclusions do not apply to private compatible addresses. K3 follows its fixed sampling protocol, so the retained temperature value is not sent. Explicit output constraints use the corresponding parameters. If the standalone output capacity is unknown, no limit is made up. Reasoning and the main response are shown separately, and actual usage is checked against the request receipt (#882).

The notices about older DeepSeek models for the official Volcengine service and registered proxies have also been updated. This does not mean automatic model switching or hidden retries. If you encounter an authentication or balance issue, or a 400/404 error, first check the original connection and announcements instead of repeatedly clicking Generate. Connection availability and the quality of model output still need to be verified against the actual service (#735).


## <span id="november-27-follow-up-complete-sources-and-unknown-capacity" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-addendum-complete-materials-and-unknown-capacity" class="project-doc-anchor" aria-hidden="true"></span>November 27 addendum: Complete materials and unknown capacity {#_11月27日追加-完整资料与未知容量}

New tasks include all the selected registered material in full, without silently trimming it according to the old per-source or per-character quotas or source ratios. Verified model capacity is used to check the actual context window. If the capacity is unknown, the system no longer pretends the window is 4k or 8k. It lets you try the full request, but the service can still reject it. If the material really does not fit, semantic compression addresses the actual overflow instead of bypassing service limits by entering a large number.

The additional fixed output cap has been removed from standard, streaming, and domain requests. The subsequent merge of #695 also makes new requests ignore legacy `maxTokens` values saved globally, in connection presets, or for individual calls. Output is allocated according to verified service capacity. If the standalone output capacity is unknown, the service determines the allocation. The settings page no longer offers the old cap slider. To specify a character count for the content, set the length in the individual writing task. Field structure, source permissions, versions, balance, author authorization, and actual usage are still checked. Historical tasks are restored under their original frozen contracts, and requests with unknown outcomes are not resent automatically. Based on #681/#695; the [usage guide](/en/guides/token-cost) explains charges and how resending differs.

Work covers use a separate “Work Cover Image Connection.” The saved official Agnes preset and the `agnes-image-2.1-flash` recipe are currently selected. A text connection does not automatically grant image permissions. See [Work covers](/en/features/longform/planning) for generation and local recovery steps.


## <span id="november-25-capacity-follows-the-actual-connection" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-allocate-capacity-based-on-actual-connections" class="project-doc-anchor" aria-hidden="true"></span>November 25: Allocate capacity based on actual connections {#_11月25日-按实际连接分配容量}

Several pipelines for long fiction, standalone creative work and interactive products now budget input according to the verified capacity of the connection actually used by the route, reserving room for output and a safety margin. The old fixed values are retained only as conservative reference points on some paths with unknown capacity. The full request must still pass the admission check: a large reference value cannot force it into a small window. The “Auto” output setting will not pretend the author set a low cap. Explicit author or template overrides, skill governance and service limits still apply. See the relevant guide for each product’s scope.

World queries remain subject to the task’s remaining budget and to the provider contract’s limits on records, bytes, and tokens. Semantic compression adjusts output based on actual overflow without arbitrarily discarding source anchors. Past runs resume using their own frozen contracts and tool identities. Unknown requests are not automatically resent. These changes do not lift all product or evaluation limits. Based on #605–#615/#625/#627/#629–#632/#636/#638/#639/#641/#643/#649/#650.

## <span id="november-23-service-capacity-and-complete-content-boundaries" class="project-doc-anchor" aria-hidden="true"></span><span id="november-23-service-capacity-and-boundaries-of-full-content" class="project-doc-anchor" aria-hidden="true"></span>November 23: Service capacity and boundaries of full content {#_11月23日-服务容量与完整内容边界}

New tasks that use the service capacity policy no longer cut plans and materials short based on legacy quotas for total software calls, number of content items, or candidate length. When semantic compression is necessary, it no longer mistakes a zero software quota under that policy for an exhausted call budget. Actual service windows, output capabilities, permissions, balances, and author authorization still apply. Unknown capacity remains unknown and does not imply that the service is unlimited or free. Explicitly supplied finite budgets from callers, cumulative usage, and frozen constraints from past runs are still retained. Based on #566/#567/#569.

Where applicable, original answers that were returned in full, edited drafts, and structured evidence are retained in their entirety, including their endings. If the service stream is interrupted or an answer is incomplete, the actual status is shown without fabricating missing content. Explicit limits set by other standalone products or callers have not been lifted across the board. For length and candidate recovery, see [Worldbuilding](/en/features/longform/worlds-maps) and [Import](/en/guides/import).

## <span id="november-19-automatic-capacity-and-compact-configuration" class="project-doc-anchor" aria-hidden="true"></span>November 19: Automatic capacity and compact configuration {#_11月19日-自动容量与紧凑配置}

The model’s context capacity is detected automatically from capability evidence for the connection actually selected. You no longer enter the context window manually. Previewing and sending use the same input and output budgets. If capacity is unknown or insufficient, check the connection and model first. Entering a larger number cannot bypass the limit. Task routing, the provider, key and address fields, and the six-role configuration for the main agent now use a compact layout. They stack on narrow screens, long names can wrap, and your existing selections remain saved. Based on #469/#470/#471/#472.

The selected state for “Expand,” “Rewrite,” and “Polish” is clearer in every theme. The notes on older Gemini models now reflect the official Google API guidance on retirement and automatic routing. Check the official announcements, parameters, and fees, and do not apply the official guidance to private compatible endpoints. Saved models are not automatically replaced as a result. Based on #494/#502.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

After the service address changes, a model catalog returned late by the old address will not overwrite the current catalog. When reloading, verify the current address, model, and capabilities. Text and vision tasks are dispatched using the provider and configuration actually authorized for this run. If streaming generation is interrupted or stopped, the usage already observed is retained. When provider measurements are unavailable, distinguish estimates from measured values, and do not display unknown usage as a verified zero cost. Based on [#340](https://github.com/yuanbw2025/storyforge/pull/340), [#358](https://github.com/yuanbw2025/storyforge/pull/358), [#402](https://github.com/yuanbw2025/storyforge/pull/402), and [#314](https://github.com/yuanbw2025/storyforge/pull/314).


AI generation requires your own model service. You can get started with manual creation and built-in works that don’t require an API.
