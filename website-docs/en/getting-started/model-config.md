# Models and APIs

## Current mainline: complete sources and actual service errors

New requests no longer use capacity metadata, old token reservations or an assumed 4k unknown-model window as software-side rejection, truncation, cumulative stopping or adoption limits. You still confirm selected sources, content length and spending/call authorization; token usage is recorded. Provider context/output limits, balance and rate limits can still reject requests. Actual errors remain visible without silently shortening sources or resending.

For large-document failures, inspect the original run and source range first. Adjust material or the connection after an explicit service rejection; preserve unknown-outcome runs. Image/audio formats, reference authorization and media-package constraints are distinct from text-token quotas and are not all removed. Dated entries below describe their historical behavior; see [compatibility](/en/updates/compatibility).

## Connect one text service, then route tasks

1. Open model configuration in **General settings**. Choose a provider you can access, or first ensure your local compatible service is running.
2. Check **API key, Base URL and model ID**. Use an API base, not a console webpage or `/models`/`/chat/completions` endpoint. Use an ID your account actually supports.
3. Save a preset and test the connection. After loading models, verify the current address/model; a failed model-list request does not prove every service operation is unavailable.
4. Under **Task model routing**, bind saved presets to creation, extraction, analysis, review or Agent roles. Unbound tasks generally use the global model; missing/deleted cloud presets may also fall back. Check the actual connection before running. Codex login/connection failure stops instead of falling back to a paid API.
5. Try a small non-private sample in the intended task. Inspect output, actual model and usage before long work. Connection testing does not establish structured-output, image or speech support.

| Setting | Supply/check |
| --- | --- |
| Base URL | Provider API base or the local service’s actual listening address |
| Model | An accessible exact ID; a preserved old value may be retired |
| Task preset | The saved connection for that task, not merely its display name |
| Context input profile | Controls task preparation, not the provider’s real window |
| Output | Explicit author consumption constraints and actual service limits apply; the old `maxTokens` slider is removed |
| Image/speech/embedding | Configure their own entries; text access does not grant them |

Inspect actual errors and the original task after authentication, permission, balance, rate-limit or unknown-outcome failures. Increasing numbers, cycling services or repeatedly generating is not diagnosis. Keep keys only in settings.


## Custom relay connections in the desktop client

After configuring a custom model service, check the original endpoint and parameters separately for model lists, streaming chat and embeddings. Mainline desktop clients now provide a restricted HTTP connection path for CORS-blocked requests in these three categories. Web clients follow browser connection restrictions. Authentication failures, cancellation and rejected redirects retain their actual results. Correct the configuration based on the error before explicitly retrying. New Doubao configurations also have an updated default model and official retirement notices; authors continue to review existing configurations. See [PR #301](https://github.com/yuanbw2025/storyforge/pull/301).

## Configuration identity and embedding results

Credentials follow the saved provider-configuration identity. Recheck the selected provider and model after switching or updating a configuration. Embedding responses with invalid indices or vector shapes are rejected before caching, with an error available for inspection. Check the embedding configuration and service response before continuing retrieval. See [#255](https://github.com/yuanbw2025/storyforge/pull/255) and [#256](https://github.com/yuanbw2025/storyforge/pull/256).

## First configuration

1. Open “Models and local settings” (模型与本地设置) at the top right of Home, or “General settings” (通用设置) within a product.
2. Select a provider. For API services, enter the API key, base URL, and model supported by your account; for local Codex, follow the subscription steps below.
3. Check automatically discovered capacity and current task settings; the old output-limit slider is removed.
4. Test the connection, then run a small generation task.
5. Inspect the actual model, output, and usage before starting long production tasks.

A successful connection test only confirms that particular test. Balance, permissions, model formats, and output limits can still cause failures.

## Codex with a local ChatGPT login

This local connection is in mainline; see [compatibility](/en/updates/compatibility) for package availability. It provides local text generation and cannot run directly on a hosted static site.

1. Install a Codex CLI that supports the isolation protocol (minimum 0.162.0; currently tested with 0.162.0-alpha.2), and sign in locally with ChatGPT. An existing login can usually be reused; opening the repository in Codex does not replace connection detection.
2. Run `npm run dev` in the StoryForge project directory, or run `npm run build` followed by `npm run preview`. The service must find `codex` on PATH. Otherwise install the CLI or set `STORYFORGE_CODEX_BIN` to its executable path.
3. Select **Codex（本机 ChatGPT 登录）** in settings and wait for the detected account status. No API key or base URL is required.
4. Select a model from the local catalog and run the minimal connection test. The test consumes a small amount of plan usage. Save a preset and assign it to writing, extraction, or other task routes as needed.
5. Only when no login is detected, choose “Sign in with ChatGPT” and open the official OpenAI login page, or run `codex login` in a local terminal. Click connection detection after signing in. Signing in may change the account currently used by local Codex.

Codex manages authentication; StoryForge does not save login tokens. API-key authentication is rejected. Quota exhaustion or connection failure never switches to a paid API automatically. Stopping the connection does not sign out of Codex; the next detection or generation can reconnect.

Subscriptions have usage limits and model permissions; they are not free or unlimited. This channel supports text and structured output only; evaluations that require API cost accounting are not supported yet. Images, audio, and embeddings require separate configuration. Temperature and API output-token limits do not apply; text is no longer truncated or rejected in advance by software capacity metadata; actual service limits still apply. Long tasks, batch production, and literary quality require separate validation, and subscription selection does not remove monetary budget requirements.

After a reload or disconnection, inspect recent requests before retrying. The local service retains at most 100 request statuses and returned texts for up to 24 hours, without input prompts or credentials. Copied text still requires review and the original adoption workflow. Unfinished requests become “result unknown” after a service restart and are never automatically resubmitted. Transport recovery records are not included in work backups.

Keep the original browser address and port. Changing addresses does not migrate data: IndexedDB manuscripts are separate across origins. Follow the [backup guide](/en/guides/backup-restore) before switching. This integration is limited to local personal/open-source applications, not commercial hosted APIs or shared subscription pools; see [OpenAI app-server documentation](https://learn.chatgpt.com/docs/app-server).

### Existing Codex global instructions

Isolation is checked by default. If the error explicitly identifies existing Codex global instructions, inspect whether you want that content inherited, then explicitly set `STORYFORGE_CODEX_USE_GLOBAL_INSTRUCTIONS=1` in the **local server startup environment** and restart that server. On macOS/Linux use `STORYFORGE_CODEX_USE_GLOBAL_INSTRUCTIONS=1 npm run dev`; in PowerShell run `$env:STORYFORGE_CODEX_USE_GLOBAL_INSTRUCTIONS='1'` followed by `npm run dev`.

This permits only the matching single Codex global instruction source, not arbitrary project instructions. Browser/request parameters cannot enable it. Actual model, provider and unexpected instruction sources are still checked independently; failures preserve the error rather than switch to paid APIs. Based on [#937](https://github.com/yuanbw2025/storyforge/pull/937).

## Qwen retirement plan: verify before switching {#qwen-retirement-plan}

Current mainline shows a retirement plan for **`qwen-max` on the official Qwen connection** under General settings → AI model configuration. At verification, [Alibaba Cloud’s official notice](https://help.aliyun.com/zh/model-studio/model-depreciation) lists **December 30, 2026 for stopping new purchases and March 1, 2027 for ending service**, subject to actual official changes. These are different milestones. The advisory does not disable the model early or change saved configurations.

![Actual settings: qwen-max retirement plan for the official Qwen connection](/images/tutorials/settings/qwen-retirement-plan.png)

The screenshot shows the actual Chinese settings page at mainline `b21280a5` in a separate empty browser, without entering a key or calling a model.

1. Open AI model configuration (AI 模型配置) and check the provider, Base URL and model ID. A matching name does not establish that a private relay is the official service.
2. When the official retirement plan (官方下线计划) appears, open the official notice (官方说明) and check your region, service and latest dates. Ask custom-relay operators about their own arrangements; an absent notice does not prove availability.
3. Keep the original preset and save a separate replacement connection. Enter an ID your account supports, explicitly test the connection, then try a small non-private sample in the intended task. Testing consumes service usage.
4. Once the result fits the task, change the global configuration and any task routes you intend to update. Saving a preset alone does not replace every task connection; check the actual model used.
5. Preserve errors and run records when an existing task fails. Check service status before deciding how to continue, rather than repeatedly resending or deleting works.

The advisory landed through [#978](https://github.com/yuanbw2025/storyforge/pull/978). See [version compatibility](/en/updates/compatibility) for package coverage.

## Local and custom services

A local model or custom OpenAI-compatible service requires a running endpoint and an available model. Try the settings page's model-list lookup; if it fails, enter the name provided by the service.

Local services without authentication and cloud providers have different key requirements. A cloud authentication error does not necessarily mean the software is unsupported. Do not expose a local service to unrelated visitors.

## Custom model IDs, retirement notices, and usage

A manually entered model ID outside the list is preserved across loading, saving, and list refreshes. A blank ID remains incomplete instead of silently becoming a preset. After applying a provider preset, check the exact model and task routing. Confirmed retired official model IDs display a notice; private endpoints do not automatically inherit official lifecycle judgments.

Older Poe requests sent a positive output limit or used service defaults for zero. Current new requests no longer use that old setting; service capacity applies, while historical runs retain their frozen parameters. Official Poe/Gemini streaming requests ask for usage, but missing usage remains unknown rather than zero. Check configuration after authentication, permission, or 400/404 failures instead of repeatedly resending. Source: [PR #217](https://github.com/yuanbw2025/storyforge/pull/217).

## Task models and media models

Configure writing, extraction, analysis, and review routes where offered in settings. Check the model used by the actual task, not only the global default.

Text settings do not automatically configure images, audio, or external video tools. See the relevant [product guide](/en/features/) for comic and motion-comic services.

## Cross-origin access and proxies

Browsers may restrict direct calls to third-party APIs. When running locally through `npm run dev` or the v4.0.0 portable launcher, supported providers can use a local proxy through settings. The launcher listens only on the local machine and limits supported routes in code. Ordinary hosted deployments do not include these proxies and do not show the switch-to-local-proxy button.

Semantic retrieval presets in deployed builds use the provider's direct endpoint, which still requires the provider to allow browser cross-origin requests. If your deployment supplies a same-origin reverse proxy, enter its Base URL manually. Saved proxy addresses are preserved, and you can explicitly switch back to direct access; opening settings never automatically rewrites saved configuration.

Never put API keys in work descriptions, Prompts, or public feedback. Your model provider determines billing.

Continue: [Costs and tokens](/en/guides/token-cost) · [Troubleshooting](/en/guides/troubleshooting).

## December 1: Legacy Sonnet notices follow the exact connection

Exact official legacy Sonnet 4.5 connections now show retirement notices, without applying the same status indiscriminately to private compatible endpoints, other providers or Bedrock. Saved models, addresses, credentials, defaults and transport are not automatically replaced. Check the actual service/original request rather than implicitly switching or regenerating. This #910 mainline follow-up is outside fixed v4.0.11 and does not establish availability of a real connection (#886/#910).


## November 29: New Kimi defaults and legacy-model notices

New Kimi connections default to `kimi-k3`; saved legacy models, addresses, credentials, presets and routes are not migrated automatically. Notices apply only to registered official endpoints/same-origin proxies, without assuming private compatible addresses share that lifecycle. K3 follows its fixed sampling protocol without sending the retained temperature. Explicit output constraints use the appropriate parameter; unknown independent output capability does not invent a cap. Reasoning/prose remain separate, with actual usage and request receipts checked (#882).

Legacy DeepSeek notices for official/registered Volcano endpoints are updated too, without automatic model changes or hidden retries. For authentication, balance or 400/404 errors, check the original connection and notice rather than repeatedly generating. Actual service availability and content quality still require verification (#735).


## November 27 follow-up: complete sources and unknown capacity

New tasks assemble all selected registered materials without silently clipping them by old per-source/role quotas or source proportions. Proven model capacity governs physical-window checks. Unknown capacity no longer pretends to be a 4k/8k window: a complete request may be attempted, but the service may still reject it. Actual overflow determines semantic compression; entering a larger number cannot bypass service limits.

Ordinary, streaming and domain requests remove additional fixed output caps. The subsequently merged #695 also makes new requests ignore old `maxTokens` saved globally, in connection presets or per call. Output follows verified service capacity; the service decides when independent output capability is unknown. Settings no longer offer the old cap slider. Specify a desired word count in the particular creative task. Field structure, source permissions, versions, balance, author authorization and actual usage remain checked. Historical tasks recover under their frozen contracts; unknown requests are not automatically resent. Based on #681/#695; see [usage](/en/guides/token-cost) for charges and resending.

Work covers use a separate Work cover image connection, currently a saved official Agnes preset with the `agnes-image-2.1-flash` recipe. A text connection does not automatically provide image permission. See [work covers](/en/features/longform/planning) for generation and local recovery.


## November 25: capacity follows the actual connection

Multiple longform, independent-creation and interactive-product paths now allocate input from evidenced capacity of the actual routed connection, reserving output/safety space. Some unknown-capacity paths retain old values only as conservative references. Full requests must pass admission; a large reference cannot force a request into a small window. Automatic output does not fabricate a small author limit. Explicit author/template overrides, Skill governance and service limits remain. Product-specific scope is in each guide.

World queries retain task-remaining and Provider record/byte/token boundaries. Semantic compression sizes output from actual overage while preserving source anchors. Historical runs restore under their own frozen contracts/tool identities; unknown requests are not resent. This does not remove every product/evaluation limit. Based on #605–#615/#625/#627/#629–#632/#636/#638/#639/#641/#643/#649/#650.

## November 23: service capacity and complete-content boundaries

New tasks using the admitted service-capacity policy no longer truncate plans/materials at old software call-count, item-count or candidate-length quotas. Necessary semantic compression no longer mistakes this policy's zero software quota for exhausted calls. Actual service windows/output capability, permissions, balance and author authorization remain; unknown capacity stays unknown, not unlimited or free. Explicit finite caller budgets, accumulated usage and frozen historical constraints still apply. Based on #566/#567/#569.

Applicable paths retain complete returned raw responses, author edits and structured evidence including their tails. Disconnected/incomplete responses keep their actual status without fabricated missing content. Independent products' explicit limits are not universally removed. See [settings](/en/features/longform/worlds-maps) and [imports](/en/guides/import) for length and recovery.

## November 19: automatic capacity and compact configuration

Context capacity is discovered from evidence for the actual selected connection; the manual window field is removed. Preview and dispatch share input/output allocations. If capacity is unknown or insufficient, check the connection and model rather than entering a larger number. Task routing, provider/key/endpoint fields and the main Agent's six roles use compact rows, stacking on narrow screens and wrapping long names while retaining saved choices. Based on #469/#470/#471/#472.

Expand / Rewrite / Polish selection is clearer across themes. Legacy Gemini descriptions now point to Google official API retirement/automatic-routing notices. Check official notices, parameters and costs; do not apply them to private compatible endpoints. Saved models are not automatically replaced. Based on #494/#502.

## November 13: saving, recovery and usage checks

After changing a service endpoint, a late model list from the old endpoint does not overwrite the current catalog. Check the current endpoint, model and capabilities when refreshing. Text and vision tasks use the provider/configuration actually authorized for that operation. Observed usage remains after interrupted/stopped streaming; estimates stay separate from provider measurements, and unknown usage is not shown as verified zero cost. Sources: [#340](https://github.com/yuanbw2025/storyforge/pull/340), [#358](https://github.com/yuanbw2025/storyforge/pull/358), [#402](https://github.com/yuanbw2025/storyforge/pull/402), [#314](https://github.com/yuanbw2025/storyforge/pull/314).


AI generation requires your own model service. You can begin with manual writing and built-in works that need no API.
