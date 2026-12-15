# StoryForge · 故事熔炉

**Write stories. Step inside them.**

<!-- readme-languages:start -->
[简体中文](./README.md) · [English](./README.en.md) · [Français](./README.fr.md) · [Deutsch](./README.de.md) · [Italiano](./README.it.md) · [Español](./README.es.md) · [Português](./README.pt.md) · [日本語](./README.ja.md) · [한국어](./README.ko.md)
<!-- readme-languages:end -->

**Chinese tutorials & community:** [Bilibili video](https://www.bilibili.com/video/BV1q37j6QExh/) · [Zhihu introduction](https://zhuanlan.zhihu.com/p/2038714210188780594) · **QQ group: 1082374587** · [More community links](#community-and-contributing)

[Start creating](#quick-start) · [Try Fog Harbor](#try-an-original-story) · [Explore the architecture](#shared-execution-and-data-architecture)

StoryForge is an open-source, local-first AI narrative creation and experience toolkit. Write long or short fiction, adapt a novel into a screenplay or comic, build reusable worlds, and explore character interaction and playable stories. You choose the workflow and approve AI candidates before they become part of your work.

> Long fiction, short fiction, screenplays, comics, motion-drama preproduction, and the world engine have released entries. Nodes and interactive products are previews. This README is available in nine languages; this does not imply matching coverage in the interface or linked documents. Screenshots and many guides are in Chinese.


**Run without a development setup:** [Download the latest portable release](https://github.com/yuanbw2025/storyforge/releases/latest). Extract the ZIP for Windows x64, Apple Silicon/Intel Mac or Linux x64 and launch `Start-StoryForge`. The built app, media and Node.js runtime are included; no npm installation is required. AI requires your own provider, and preview products keep their maturity labels. [Installation guide](https://docs.storyforge-lab.com/en/getting-started/install).

## First time here? Choose a download method and let a local AI help

**Choose the way you want to use StoryForge.**

- **Installer or portable package** — download the matching program from the official Release, then install or extract it.
- **Source code through Git** — convenient for keeping up with updates, reading code, fixing problems or developing features.

A desktop AI Agent such as ByteDance Trae, Tencent WorkBuddy, Alibaba Tongyi Lingma or Google Antigravity can help with installation. For routine installation, checking the app and basic troubleshooting, start with a free version or free allowance. **Fill in your device and folder details, then copy the appropriate prompt below.**

### Option 1 — Clone the repository with Git

> I want to **download the StoryForge source through Git and run it locally**. The repository is https://github.com/yuanbw2025/storyforge and the destination is “[enter your folder path]”. Check my environment, install Git as needed, read the README and development instructions, install the required runtime and dependencies, start the project, and tell me where to open it. **Inspect existing files first and preserve my works, configuration and local changes.** Tell me how to update the project afterward.

### Option 2 — Download an official Release package

> I want to **download a packaged StoryForge application from the official Release** for “[Windows, macOS, Linux or Android]” into “[folder path]”. The release page is https://github.com/yuanbw2025/storyforge/releases/latest . Check the latest formal stable release, select the installer or portable package for the target system and processor architecture, verify the supplied checksums, and help me install or extract and launch it. For a phone package, explain how to transfer and install it on the phone. **If StoryForge is already installed, help me back up my works and configuration before updating according to the official instructions.** Explain the available choices if there is no matching package.

**Guides, the knowledge base, and feedback for bugs, feature requests and documentation issues are available in the [official knowledge base](https://docs.storyforge-lab.com/en/).**

**Star the repository in the upper-right corner to find it again and follow updates.**

---

## Important — Use local agents (such as ByteDance’s Trae or Tencent’s WorkBuddy; download from their official websites and sign in to receive a free allowance) to investigate problems and submit feedback

StoryForge is still in development and **developed and maintained by one person**. With many features, bugs can occur. Feedback is welcome.

**A local desktop Agent can help whether you run the Git source or a downloaded client.** If a chapter fails to open, generation or saving fails, or the app exits, ask it to inspect the error and available diagnostics, organize the evidence and submit a bug report directly. **Copy this prompt and describe the problem.**

> My StoryForge has a problem: “[describe what happened]”. Check the current version, error messages and relevant diagnostics. Organize reproduction steps, expected and actual results, and relevant logs, then **submit a bug report directly through the project's official feedback entry**. Add evidence to an existing report if the same issue already exists. Remove API keys, account details and private manuscripts before submission, then give me the feedback ID or link. **Preserve my works, configuration and local changes, continue investigating, and propose a repair.**

The Agent can investigate, organize and submit the report together, giving the maintainer the version, steps and errors needed to address it. For a simple problem, it can also help you repair it while you continue using the app and wait for updates. **Back up before data operations and preserve original files and your works before editing.**

You can also use a local Agent to build features on this project, create your own project, or contribute improvements to StoryForge through a PR.

---

## Official website, preview, and knowledge base

Start with the website overview, explore the real interface in the isolated preview, then download the source and follow the knowledge base for full creation.

| Entry | Purpose |
|---|---|
| [Website](https://storyforge-lab.com/) | Project introduction, product overview, community Workshop, and contact information |
| [Project preview](https://storyforge-lab.com/storyforge/) | Browse real screens and examples, create trial copies, and edit manually; API settings, AI generation, and external services are disabled |
| [Community Workshop](https://storyforge-lab.com/workshop) | Discover plugins and content packs, review authors and dependencies, and download for local import |
| [Official knowledge base](https://docs.storyforge-lab.com/en/) | Installation, quick start, product workflows, model setup, backups, Prompt methods, plugin development, and troubleshooting |
| [Updates and development status](https://docs.storyforge-lab.com/en/updates/changelog) | Mainline user changes, unmerged development, and historical review evidence |

[Development status](https://docs.storyforge-lab.com/en/updates/development-status) · [GitHub Releases](https://github.com/yuanbw2025/storyforge/releases)

The knowledge base is available in Chinese and English. Preview data uses separate browser storage; manuscripts do not automatically move between the preview, the full local app, domains, or ports. Releases are fixed snapshots; mainline capabilities, app deployment, and documentation publication are separate states.

## Recent capabilities and how to use them

Reviewed against remote main on October 13, 2026. Long fiction, short fiction, screenplays, comics, motion-drama materials, and the world engine have released entries. Nodes and interactive products remain previews; plugin API 1 / SDK 0.1 is a developer preview.

### Motion-drama preproduction: story to shot packages

Start from an idea or novel and develop a series bible, episode plans, character/costume/location/prop/sound materials, episode scripts, storyboards, and reference frames. Image and motion prompts are separate. Review continuity, rights, and target-tool constraints, then export Seedance, Runway, LTX, or generic adapter packages. Materials and deliveries retain versions; revisions require checking affected shots. Video generation, editing, mixing, and final production happen in external tools. Packages do not guarantee every current third-party plan supports all options.

[Usage guide](https://docs.storyforge-lab.com/en/features/motion-drama)

### Plugins and Workshop: tools chosen per work

Install functional plugins, code-free content packs, or bundles with locked dependencies; enable them per work or world. Twelve reference packs cover notes, cards, calendars, timelines, story boards, node flows, AI tasks, and external tools. Dedicated replacement interfaces currently cover world history and story progression. Explicitly enable the developer preview at `/workshop/discover`, create a separate trial work/world, and confirm trust before enabling. Disabling or uninstalling retains plugin data. Developers can check and pack `.sfplugin` files with the public SDK or use the documented AI instructions and Skill kit. Native UI plugins run on the same origin: trust their authors and code; capability declarations are not a malicious-code sandbox. The public Workshop and local installation manager have distinct roles.

[Usage guide](https://docs.storyforge-lab.com/en/workshop/)

### Node preview: connect, revise, and recover

Add or search nodes on the canvas, drag from either input or output ports, select compatible nodes, and reconnect links. Select built-in or personal Prompt templates, bind variables, and attach temperature, output-token, or candidate-count controls. Edits stay with the graph instead of changing the global template. Run to a node processes only its required upstream path. Saved candidate edits and versions use the same longform adoption chain where permitted. Recover saved results after refresh; continuing generation is a separate action. Complete cross-mode acceptance remains ongoing.

[Usage guide](https://docs.storyforge-lab.com/en/features/nodes)

### Local Codex and task-specific model configuration

Alongside cloud APIs and local compatible services such as Ollama or LM Studio, local execution can reuse a signed-in ChatGPT account through Codex app-server. Detect the login, select available models, and assign task presets without entering an API key for this channel. It supports text and structured output, not a purely static hosted app; images, audio, and embeddings need separate configuration. Subscription limits and model permissions apply. Recent-request records help after disconnection; unknown outcomes are not automatically resent or switched to another paid API.

[Usage guide](https://docs.storyforge-lab.com/en/getting-started/model-config)

## Technical characteristics: what each layer does

| Technology or design | Implementation and value |
|---|---|
| React + TypeScript + Vite | Product interfaces, explicit domain types, and separate builds; Zustand manages interaction state, TipTap edits prose, and Three.js renders built-in 3D scenes |
| Dexie / IndexedDB and lifecycle | Works and saves remain in browser storage; PROJECT_TABLES governs backup, import, deletion, migration, and reference remapping; prose export differs from a full backup |
| Traceable context and adoption | CONTEXT_SOURCES + assembleContext() register reads; Context Gateway retrieves sources on demand; FIELD_REGISTRY + AdoptionSchema + adopt() govern official writes |
| Durable Harness and version checks | Skills, Run Contracts, events, checkpoints, candidates, and receipts link task inputs to results; scope/version checks protect adoption and persisted candidates support recovery |
| Independent products and frozen worlds | Work owns creative content; worlds seal versioned semantics; downstream products read their own SourcePlan and own media, releases, and saves rather than rewriting the source novel |

See the architecture and evidence below for implementation boundaries. Engineering checks preserve evidence and state; literary quality, character performance, and provider capabilities still require author judgment.

**Further reading:** [Motion-drama guide](https://docs.storyforge-lab.com/en/features/motion-drama) · [Workshop installation and development](https://docs.storyforge-lab.com/en/workshop/) · [Node guide](https://docs.storyforge-lab.com/en/features/nodes) · [Model configuration](https://docs.storyforge-lab.com/en/getting-started/model-config) · [Backup and recovery](https://docs.storyforge-lab.com/en/guides/backup-restore) · [Prompt methods](https://docs.storyforge-lab.com/en/prompts/) · [Feedback and support](https://docs.storyforge-lab.com/en/feedback/)

## Try an original story

### Fog Harbor: The Last Light — community TTRPG preview

Investigate an old shipwreck with two AI companions, protect your character's secrets and decide how tonight's ships will return. An AI KP hosts the adventure using original 2d6 rules, with seven scenes, six clues and three endings.

![Fog Harbor adventure entry](./docs/assets/readme/ttrpg-current.png)

The game bundle ships with the repository. Configure your own model API to begin; the screenshot shows the actual adventure entry.

**Play loop:** propose an action → resolve rules → read the KP response → inspect clues → save and continue.

[Setup and model configuration](#quick-start) · [Player guide](./examples/ttrpg/README.md) · [Production/playthrough evidence](./examples/ttrpg/fog-harbor/production-status.md)

<details>
<summary>How to play and current scope</summary>

Run current `main`, open **TTRPG** (`跑团`) and choose the adventure below the production section. The standalone route `/storyforge/play` also works. The game bundle, cover and included media ship with the repository. Configure your model API, choose a character and start.

Play solo with AI companions or use same-device handoff. Progress is local, with resume and checkpoints. Public online multiplayer is not deployed, and same-device secrets are not protected from the device owner. Read the [player guide](./examples/ttrpg/README.md) and [production/playthrough evidence](./examples/ttrpg/fog-harbor/production-status.md).

</details>

### Three 3D narrative games in Text open world

Run a current `main` checkout and open **Text open world → Built-in narrative games (内置叙事游戏)**. These three games have no homepage cards. No API, extra model, or external game engine is required.

| Game | Content | Local path |
|---|---|---|
| Tidemark: Between Two Bells (潮痕：两声之间) | A 4–5 minute story with investigation, tools, a sequenced sluice puzzle, and two rescue routes/endings | `/storyforge/play/tidemark-echo` |
| Tidemark: The Last Lamp (潮痕：最后一盏灯) | Ten chapters of coastal fantasy; over 30,000 Chinese characters of main story, over 500 distinct dialogue lines, four endings | `/storyforge/play/tidemark` |
| Aphelion: Dock Seven (远日点：第七码头) | Ten chapters of space science fiction, equipment puzzles, side routes, four endings; the same long-story content minimums | `/storyforge/play/aphelion` |

Start with Between Two Bells. Use WASD/arrow keys or click-to-move, and E to interact; phones have on-screen controls. Settings include text exploration, lighter graphics, and reading modes. An explicit first start prepares independent world and game releases. Saves stay in your browser; new journeys and checkpoint branches retain previous saves, and full project backups can restore progress. Installing npm dependencies requires a connection; the main stories work offline once loaded.

The games use frozen scripts without free-form AI dialogue or voice acting, and do not establish completion of general game-generation capabilities. Older Release archives do not automatically receive them; choose a `main` checkout containing this update or a later Release.

## Why StoryForge

- **Traceable long-form memory.** Original text, facts, summaries and retrieval help recover earlier clues; confirmed chapter changes feed later writing. [Long fiction](#long-fiction-and-nodes)
- **Dedicated production workflows.** Short fiction has length and completion gates; screenplays retain adaptation evidence; comics separate panels, images and lettering. [Creation products](#short-fiction-screenplays-and-comics)
- **Author control over AI output.** Formal authoring produces candidates for approval. Harness adds revision protection, execution evidence and recovery. [Architecture and regression evidence](#shared-execution-and-data-architecture)

[Quick start](#quick-start) · [Choose a product](#choose-your-starting-point) · [First session](#your-first-writing-session) · [Worlds and experiences](#worlds-and-interactive-products) · [Models and privacy](#models-storage-and-privacy) · [Community](#community-and-contributing)

## Quick start

> This introduction describes `main`, checked on October 13, 2026. Long-form writing, short fiction, screenplay adaptation, comic adaptation, motion-drama preproduction, and the world engine have released product entries. Nodes and interactive products are previews. Historical GitHub Releases do not include subsequent changes; the hosted site may lag behind `main`. Use current source for the features shown here. Screenshots are from an isolated local workspace, not an author's private manuscript.

Open the [web app](https://yuanbw.vercel.app/storyforge/) or run the source locally. Core local creation does not require a StoryForge account. AI generation uses your own provider credentials; cloud API charges are separate.

Use **Node.js 24** and npm, matching CI:

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

On Windows, use Git for Windows and a short folder path. The clone command enables long paths in this repository before checkout. If Git reports `Filename too long` or a fatal checkout error, stop before running npm. Keep the incomplete folder and any local edits; clone into a new folder instead of overwriting files. `npm run dev` now stops before Vite when essential source/configuration files are missing. This check does not certify every file in the checkout. See [Git clone configuration](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

Open the address printed by Vite, with the `/storyforge/` path. Keep the terminal running while using the app. A downloaded source ZIP needs the same commands after extraction; it is not a desktop installer.

On the home page, open the top-right model/settings button (`模型与本地设置`). For API providers, choose a provider, enter your API Key, Base URL and an accessible model, then test the connection. Test a small generation before a large task. A successful connection does not establish task quality, account balance or context capacity. For browser CORS errors, follow the settings panel's local proxy instructions.

### Connect Codex or an IDE to StoryForge

StoryForge MCP gives clients access to authoring projects. Open **Settings → StoryForge MCP** in the local development, desktop or portable app. Use general settings to authorize library access, workspace creation or import. For a specific project, open its settings and authorize that workspace. Copy the configuration for Codex, VS Code or another stdio MCP client into the client's user settings. In VS Code, use **MCP: Open User Configuration**.

The library includes your novels, adaptations, motion-drama projects, independent worlds, tabletop campaigns, character interactions, AI towns and AVG projects. Use `storyforge_workspace_create` for long or short fiction, independent worlds, tabletop campaigns, character interactions, AI towns and AVG projects. Text adventures and text open worlds use their native production flows and sources. Bundled works and their dedicated actions are excluded.

**Connect to the current project.** Keep the authorized browser tab or desktop window open. Check the project, world and work with `storyforge_workspace_get` and list its available sections with `storyforge_workspace_section_list`. Authorize again after switching works. Appearance, models, prompts and workflows, Workshop, cloud backup and accounts have separate grants. The appearance grant includes reading and resetting longform input sizes. The local memory workspace switch has its own grant. Read the revision with `storyforge_device_memory_workspace_get` before requesting `storyforge_device_memory_workspace_set`. This switch applies across projects on the device and does not access folders. Complete sign-in, credential entry, file selection and author approvals inside StoryForge.

**Use the prompt library.** Under the local prompt grant, inspect genre packs and the current revision with `storyforge_device_prompt_genres`. Use `storyforge_device_prompt_library_change` to switch packs or import a batch. `storyforge_device_prompt_export_all` returns the full template or workflow library. For large imports, pass a live export attachment from the same connection. Imports create personal copies and leave new templates inactive.

**Run a prompt experiment.** Obtain the workflow ID and revision with `storyforge_device_workflow_list`, then authorize the target long novel or independent world for authoring. Each `storyforge_node_workflow_experiment` request requires the author to enable one step and check any model input in the original window. Use `previousAttachmentId` to continue, edit, skip or repeat. Changing an earlier step invalidates later drafts. Save needed attachments before expiry. Experiments leave the Work unchanged.

**Create an interactive work.** Review the saved setup and the selected world version and usage rights. For a tabletop campaign, get the current revision with `storyforge_ttrpg_authoring_get`, request the form or save an edit, select the frozen world, review starting points and resources, then preview and save the Brief. Scripted proposals and open campaign designs have separate candidate reviews. Enabling workspace automation, authorizing a Build, running it and publishing are separate decisions. Enabling the setting does not send a model request.

**Submit your own release for review.** Where the experimental community is enabled, select your local Work on the creator submission panel and authorize that panel. Use `storyforge_community_creator_status` to list locally authored releases and matching account listings. Verify a package locally with `storyforge_community_creator_preview` and pass its bundle hash to `storyforge_community_creator_submit`. Revisions also need the returned listing ID and update time. The author reviews pricing, licensing, media and distribution rights before upload. `storyforge_community_creator_withdraw` requires separate confirmation. Without a configured service and credential, only local inspection and verification are available. Changing the Work, service or credential, or leaving this panel, disconnects access. After an interruption, check the original operation before submitting again.

**Review chapter outlines.** Get the volume ID and revision with `storyforge_work_outline_list`. With `storyforge_work_outline_review`, use `diagnose` for the report, `rewrite` with the report attachment and issue ID, then `apply` for selected change IDs. Each action needs separate approval. Keep the originating attachment in the same window and connection until the next action finishes. For chapter organization, `storyforge_work_chapter_organization_selection_save` saves or clears checkboxes. Adoption needs separate approval.

**Check the evidence behind a saved character chat plan.** Use `storyforge_chat_author_build_get` for the current revision and `brief` identifiers. Send `productionId`, `expectedStateRevision`, the three fields inside `brief` and a fresh `requestKey` to `storyforge_chat_author_consultation_evidence_read`. After author approval, the attachment contains the adopted fields, reasons and citations for the frozen plan. Compare `total` with `available` to identify missing records. Reading evidence never regenerates missing text.

**Inspect a character chat record.** List historical calls in one save with `storyforge_chat_player_narrative_context_list`. Use `storyforge_chat_player_run_progress` for the verified phase. Request the historical player view with `storyforge_chat_player_narrative_context_read`. If the original evidence is missing, the current state cannot stand in for it.

**Edit history in your own character project.** Get a visible message ID from `storyforge_chat_player_history`. Check its impact with `storyforge_chat_player_message_plan`, then use the same save revision and `planHash` with `storyforge_chat_player_message_change`. Exclusion changes dialogue retrieval only. Rewrites, continuations and alternate historical choices start a separate branch. Read the child’s `pending` plan before using `storyforge_chat_player_edit_apply`. For a character edit, check the original run with `storyforge_chat_player_edit_run_get`, read the reviewed expression with `storyforge_chat_player_edit_run_read` and confirm, cancel or resume the review with `storyforge_chat_player_edit_run_decide`. The original messages remain intact.

**Check text open world production.** Pass `productionId` and `buildId` to `storyforge_open_world_creator_tracks` for tasks, artifacts, blockers and usage across the three tracks. Add the returned `reportHash` and a fresh `requestKey` to request details with `storyforge_open_world_creator_tracks_read`. Refresh the summary after a state change.

**Recover text open world edit records.** Inspect `relatedRuns` from `storyforge_open_world_creator_edit_target`. Use `exactTarget` to distinguish the selected entry from other entries in the same group, then inspect a candidate or interrupted run by ID. Lookup never repairs or resends a request. Historical novel-source projects can read the original production plan, task evidence and production records. Find an archived save with `storyforge_product_runtime_list` and request its event prefix and checkpoints with `storyforge_open_world_player_archive_read`. New production still requires a frozen world.

**Review images in your own open world.** Select a slot with `storyforge_open_world_creator_media_workspace`. After `storyforge_open_world_creator_media_stage`, the author chooses and checks the original image and slot locally. Use the operation ID and content hash to prepare the replacement bundle. Importing an image, authorizing a replacement and reviewing each image require separate decisions. Open every original in the current approval dialog before confirming the review.

**After importing your own open world**, authorize the new workspace. Find the production and current Build with `storyforge_product_production_list` and `storyforge_product_production_get`. Check `storyforge_product_production_progress`. If `importedProofRecoveryRequired` is true, use the production’s `stateRevision` as `expectedStateRevision` in `storyforge_product_production_control` with action `revalidate-import`. The author approves the local verification. Read progress again. If usage is unresolved or the outcome is uncertain, check task usage in the original project before any further action. Do not restart production.

**Check publication requirements** with `storyforge_open_world_creator_quality`. Pass the returned `snapshotHash` to `storyforge_open_world_creator_quality_read` and request the author’s consent to inspect the report’s `blockers`. Image review and playtest judgments require personal sign-off. Once eligible, request the intent, package and quality receipt hashes from `storyforge_open_world_creator_release_preview`. For `storyforge_open_world_creator_publish`, the author must still confirm rights, Build and quality, immutability and immediate publication in the authorized window.

**Read an open world preview result.** The author confirms a specific option from an existing candidate for `storyforge_open_world_player_model_apply`. The receipt's `resultingSequence` and `resultingStateHash` identify that choice. Follow-up events can advance the save. `observedSaveHead` records the save version observed when the reply was assembled. Read `storyforge_open_world_player_view` before submitting the next action.

**Revise a self-authored AVG in the original version editor.** Pass the production ID to `storyforge_avg_revision_get` and use its `expectedRevision` for `storyforge_avg_revision_read`. Send the changed sections from the attachment’s `fields` in the `change` argument of `storyforge_avg_revision_save`. Each supplied array replaces the entire section. Call `get` again to check structure and refresh the revision. Use `draftRevision` for media imports. Submit the latest editor version with `storyforge_avg_revision_prepare`. Separate author confirmations for `storyforge_product_production_authorize` and `storyforge_product_production_run` produce a new version without model or media requests. Previous versions and saves remain available.

**Check AVG visual sources.** With the image workbench enabled, use `storyforge_avg_authoring_reference_list` to find images adopted in this Work. After the author views and confirms an image, `storyforge_avg_authoring_reference_read` returns its bytes and provenance. In the professional visual workbench, call `storyforge_avg_authoring_visual_history_read` for earlier proposals or images. Use `storyforge_avg_authoring_visual_plan_change` to choose the image model for a pending Brief or provide the complete list of `selection` or `reuseSource` objects. The new Build needs its own approval.

**Keep adopted AVG stage images from professional visual planning.** Read the Build revision and `previewHash` from `storyforge_product_production_get` and `expectedRevision` from `storyforge_avg_authoring_get`. For a stopped Build without a frozen preview, pass the returned `previewHash: null`. After author review, `storyforge_avg_authoring_visual_retain` preserves image provenance and prepares a Brief with zero generation calls. Starting production requires separate approval.

**Plan an AVG.** Use `storyforge_avg_authoring_consult_get` to inspect turns and revisions. Use the same prefix with `generate`, `read`, `adopt` and `archive` to ask a question, disclose a turn or original response, confirm a proposal or archive the conversation. Recover a lost reply using the original operation ID. When image production is enabled, `storyforge_avg_authoring_image_draft` saves requirements, processing plans or character variants. Authors confirm reference transmission and derivative rights in the window. Saving a draft sends no image request.

**Revise your own tabletop production.** Connect to the tabletop or World workspace that owns the production. Check the active Build with `storyforge_product_production_get`. Start original response recovery with `storyforge_ttrpg_production_original_options`. For a paused unpublished Build, use `storyforge_ttrpg_production_revision_options`, request the selected `revision_source`, inspect the impact and hash in `revision_preview`, then ask the author to confirm `revision_apply`. Referencing the same frozen World grants no access to another work’s production.

**Export an open tabletop diagnosis.** Pass the production ID to `storyforge_ttrpg_production_diagnostics` to list author-owned playtests. Include a session ID to get the diagnostic revision. Use `storyforge_ttrpg_production_diagnostics_read` to request the native JSON report or revision draft. A GM seat or installed copy alone grants no author access. Exporting leaves the session unchanged.

**Open tabletop campaigns** require the browser’s experimental preview preference. The author can approve this under the local appearance, reader and tabletop preview settings. With a separate creation grant use `tabletopFormat: "open"`. In your own campaign, obtain the actual seats and version from `storyforge_ttrpg_open_table_catalog`. Use your claimed seat with `storyforge_ttrpg_open_desk_read` to inspect a native panel and `storyforge_ttrpg_open_desk_change` to record a memory, consult an oracle, share a clue, confirm facts or create entities with separate approvals. World patch export creates a review file only. Bundled works are excluded.

Use the panel’s `reviewHash` with `storyforge_ttrpg_open_model_desk`. To review an earlier candidate, supply the same `nativeRequestKey` on both calls. New requests, recovery of saved responses and author decisions are separate actions. Check the original receipt before retrying an unknown outcome. With `storyforge_ttrpg_open_audio`, the author chooses files and listens locally. After preparing a track or pronunciation, check the recipients in the original authorized window and confirm with the returned temporary ticket. Audition audio stays on the device. The client receives the approved records and decisions.

**Retrieval and maps** use their respective permissions. Inspect the source and index revisions with `storyforge_work_retrieval_status`. Imported facts and accepted constitution scans still require author confirmation of each proposed fact. Narrative annotations retain the development preview gate. Native maps work directly. For image enhancement, use `atlas-image` under local model preferences to select a saved connection. Selecting it makes no image request and sends no credentials.

For a long novel or independent world, use `storyforge_work_storyline_progress_source` to select a saved chapter for native storyline mapping. The author can review the original model reply, revise the draft, and adopt or reject it in StoryForge. Use `storyforge_story_arc_read` to read back accepted progress, crossings and saved chapter evidence.
Search local projects by title or description, or use the world code shown in **My Worlds**. Set `destination: "versions"` in `storyforge_library_open` to open the native versions page after author approval.

StoryForge checks the workspace identity and active work before restoring a backup. A full author backup preserves the other works and data in its workspace. Import cannot grant access to a bundled workspace.

To import several full JSON backups from one folder, call `storyforge_project_import_backup_folder` with an import grant. In StoryForge, choose the folder and check the files to import. Each approved file becomes an independent workspace. If the import is interrupted, pass the returned `recoverOperationId` in a new request to select and approve the remaining unchanged files.

To create a screenplay or comic directly from original material, use `storyforge_workspace_create_adaptation_from_original` with a workspace creation grant. Supply text or ask the author to choose a TXT, Markdown, DOCX, or PDF in StoryForge. The author reviews the original and target settings before StoryForge saves the source novel and adaptation as separate works. If the source is saved and adaptation creation is interrupted, request fresh author confirmation with the returned `resumeOperationId` to finish the same adaptation. If the original has changed, open its workspace to review and approve it as a new adaptation source.

For **Copilot Global** in VS Code, use **Copy Copilot Global config** and merge `mcpServers.storyforge` into your Copilot user `mcp-config.json`. The default directory is `~/.copilot/`. [VS Code configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)

Keep the copied local credential in your client’s user settings. Access has no fixed time limit while the authorizing window remains open and connected. Authorize again if you close the window, revoke access or switch accounts. The client can discover actions for the granted scope and use operation IDs to check progress. Confirm files, model requests, disclosure and changes in StoryForge. Read the returned attachments to obtain the original bytes and verify their checksums.

If a response is lost before you receive an operation ID, call `storyforge_operation_find` with the full original `toolName` and its request key as `originalRequestKey`. This looks up the existing operation under the same authorization. After a Workshop upgrade, use the old tool name to find its receipt.

In character-driven planning, clients can list the current Work's plans and revisions, request the original plan, edit character arcs, or copy a new version. Clients can also request generation and separately ask to read the original model reply, revise the candidate or adopt it. When adding an adopted plan to the outline, review the selected volumes in StoryForge. The client can use the original operation ID to read back the volumes and chapters that were saved.

Character-change analysis uses the app's three revision options. StoryForge protects existing written chapters. The author can select changes to unwritten outlines from one option. If the update is interrupted, the client can retrieve the current candidate revision and reconfirm the saved choices.

Relationship extraction uses the workspace's native model task. Select a group in a multigroup workspace, then review, adopt or reject the candidates in StoryForge. If adoption is interrupted, the client can resume the reviewed choice with the original operation ID. The author can also share the selected group's native graph nodes, links and legend.

New-character generation uses StoryForge's native Prompt and dimension selection. The author can revise the candidate and approve adding the new character to the selected World group. For character supplementation, choose the dimensions and whether to include existing narrative evidence. StoryForge saves the reviewed fields on the selected character after confirmation.

Manuscript consistency checks use the chapter editor's Fast Guard and Deep Audit. Authors can read the original report with verified citations and the verbatim model reply. If report saving is interrupted, resume from the original run's checkpoint. Historical reports remain readable after the manuscript changes.

In a long novel or an independent world's narrative Work, use `storyforge_work_manuscript_replace_preview` to find text or preview replacement in one occurrence, one chapter, or the entire manuscript. Submit the original preview and parameters to request replacement. After author approval, StoryForge saves a snapshot before writing. Replacement history keeps the receipt and supports undo while the affected text still matches the saved result.

Smart rename supports characters, locations and codex entries. Request the native impact preview to review manuscript matches, structured references and items that need manual review. After the author confirms, StoryForge takes a snapshot and updates the World record and the affected fields in the active Work. Rename history keeps the receipt so you can request an undo after reconnecting.

Use `storyforge_extension_tool_stop_wait` to stop the local wait for a Workshop tool and read its saved status. With a remote task ID, request a separate task query or cancellation.

To delete a workspace or one of its works, choose **Authorize deletion in this workspace**. The client previews the deletion, and the author reviews the target and backup options in StoryForge. Keep the operation ID. For 24 hours after the original request, the same author can authorize a fresh library connection and retrieve the local receipt with that ID.

#### Connect from another device

On the data device, open **Settings → StoryForge MCP** and grant the required access. Pass `STORYFORGE_MCP_ENDPOINT` and `STORYFORGE_MCP_TOKEN` from the copied configuration to the remote service through the local process environment. Remote clients use the HTTPS MCP URL and sign in through your OAuth provider with the identity configured as `CLIENT_ID`. Closing the authorizing window or revoking access in it stops remote delivery.

From source, run `npm run mcp:serve-remote`. In the portable build, run `scripts/storyforge-mcp/serve-remote.mjs` with the bundled Node runtime. Set the following variables with the `STORYFORGE_MCP_REMOTE_` prefix.

| Suffix | Value |
| --- | --- |
| `URL`, `TLS_CERT`, `TLS_KEY` | The HTTPS MCP URL and paths to the hostname's PEM certificate and key. |
| `ISSUER`, `INTROSPECTION_URL` | The OAuth issuer and its HTTPS RFC 7662 endpoint. The service checks the token's issuer, audience and expiry. |
| `INTROSPECTION_CLIENT`, `INTROSPECTION_SECRET` | Credentials used by the resource server to authenticate to the introspection endpoint. |
| `SUBJECT`, `CLIENT_ID` | The OAuth user's `sub` and the editor's `client_id` authorized for this connection. Clients request `storyforge:connect`. |
| `BIND`, `PORT` | Optional. Defaults to `127.0.0.1` and the HTTPS URL's port. Choose the interface that suits your deployment. |

Use the authorized StoryForge window to approve operations. Check long-running work using its original operation ID. Requests return an unavailable state when the device is offline. If a token expires while a reply is pending, reauthorize and look up the original operation or retry using the original request key. [MCP transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)

##### Pair the HTTPS web app, PWA, or Android as a data device

In **Settings → StoryForge MCP** on the data device, enter the remote MCP URL and the one-time pairing code, then select the access scope. Configure your IDE or agent with the same HTTPS MCP URL and sign in through OAuth there. Enter the pairing code on the data device.

The self-hosted remote service uses the TLS and OAuth settings above. Set the OAuth audience to the complete MCP URL, and set these additional `STORYFORGE_MCP_REMOTE_` variables to pair the browser window.

| Suffix | Value |
| --- | --- |
| `BROWSER_ORIGIN` | The data device origin shown in Settings, such as `https://storyforge.example`. |
| `BROWSER_PAIRING_CODE` | Generate 32 random bytes and encode them as 43 unpadded Base64URL characters. Use the first 32 hexadecimal characters of the code’s SHA-256 digest as the last segment of the MCP URL. |
| `BROWSER_PAIRING_STATE_DIR` | A persistent private directory on the service host that records consumed pairing codes by digest. |

For browser pairing, remove `STORYFORGE_MCP_ENDPOINT` and `STORYFORGE_MCP_TOKEN` from the service environment. Pairing codes can be used within 15 minutes of service startup. Use a fresh code and URL for each new pairing. The existing connection remains bound to its original author window, which handles approvals, receipts, and project data.

In a multi-world project, use `storyforge_world_structure_generation_source` to inspect the world roster or a specific group before requesting native world suggestions or six-field expansion. The author can review the original candidate and model response, choose which suggested worlds to add, or approve the six fields for the selected group.

Project backup imports and the two types of world map use the native import, generation, adoption and export workflows. Atlas artwork candidates are shared with the map editor in the authorizing window. Use `storyforge_world_map_paint_state` to find candidates for the exact map view, then request author approval to read or adopt one. Authors can also preview and use a candidate prepared through MCP in the map editor. Legacy artwork stays in the current author window. Use its temporary artwork hash to export PNG or set `artworkState: "temporary"` to export the original basemap package.

Long novels and independent worlds can use the five-stage chapter outline workshop in the current chapter editor. Open the chapter with `storyforge_work_chapter_open`, then use `storyforge_work_scene_outline_workshop_get` to read its window state and revision. Authors can approve step generation, preview and edit its messages, disclose original results, select previous attempts, and adopt the final scene cards. Intermediate drafts stay in the workshop window. Adoption writes the scene cards and prohibitions to the original chapter outline.

In a source development session, add `narrative-preview=1` to the independent World’s MCP authorization page to expose its native narrative compilation tools. Use `storyforge_world_narrative_compile_preview` to review the semantic sections, Work sources and comparison baseline before the author approves compilation. Clients can find and resume the original task or read its receipt and impact report. Sealing the result as a local revision requires separate approval.

In the chapter editor of a long novel or independent world, use `storyforge_work_chapter_organization_focus_get` to check the editor’s matched and manually included focus cards. Use `storyforge_work_chapter_organization_focus_change` to request adding or removing one manual card in the same editor. Open a saved chapter and get its editor revision with `storyforge_work_chapter_organization_status`. An author can approve `storyforge_work_chapter_organization_start` to open the original candidate or organize the chapter with its current focus cards. The client can request the original candidate or model response, then propose selected rows with `storyforge_work_chapter_organization_adopt`. StoryForge shows the selection for author approval before applying it. If adoption is interrupted, use the original operation ID to request resumption and verify what StoryForge saved. Use `storyforge_operation_cancel` to withdraw a pending request or stop waiting for an organization run started by the same connection. If the model request entered dispatch and its result is unknown, the original run remains available for verification.

With the atlas open in a long novel or independent world, `storyforge_world_map_view_status` reports the current layout's offshore location count and revision. Use that revision with `storyforge_world_map_view_offshore_read` to read the same list shown in the atlas after author approval.

In a long novel, location extraction reads the saved manuscript and retains the original model reply. The author selects which locations to adopt and reviews the source evidence before confirming individual facts in the ledger.

Open a specific chapter of a long or short novel in the authorizing window. For a short novel, use the revision from the chapter list. After publication, reopen its draft on the Versions page to edit it. The client can read the active chapter, editor mode, and available history actions. Select text and approve its disclosure in StoryForge. The selection keeps its current draft or saved state. Approved undo and redo use the native editor history and follow the usual autosave. Use the original operation ID to verify the saved chapter revision.

The client can also request a replacement for the current selection. The author reviews the original and replacement in StoryForge. Use plain text in rich text mode and Markdown in either Markdown mode. The edit uses the usual chapter save flow and can be undone in the native editor.

With a writing grant for a long novel or an editable short novel, the author can share a saved selection. StoryForge checks the editor positions against the saved manuscript and returns a `savedTarget` for polishing, rewriting, or checking the verified passage. The author approves the model request and reviews any adoption separately.

The client can request a chapter status change using the revision from the chapter list. After author approval, StoryForge saves pending author edits and checks the revision again. A changed chapter needs a new approval. Style learning uses the status saved by the native editor.

In a long or short novel project, the client can ask the author to share the original text of a chapter author note or sticky note. It can also request an edit, a chapter or work-wide sticky note, a color or pin change, or deletion. The original operation ID retrieves the saved receipt. Authors reopen a frozen short novel’s draft on the Versions page before editing notes.

After reauthorizing the same workspace, find a registered text replacement by its original snapshot receipt. Review and approve the undo in StoryForge. The app checks the affected fields against the saved replacement and preserves unrelated later edits.

List power rules and cultivation paths in an authorized long novel or independent world. The author approves disclosure of the original record. In a long novel, request a candidate for a specific rule, stage field or whole path. StoryForge allocates identities for new stages, and the author reviews affected references before confirming a stage removal.

In a long novel or independent world, authors can approve manual changes to the power overview or rules, create and edit cultivation paths and stages, and review and remove stages or paths. StoryForge keeps a snapshot before the edit and returns the original record identity and affected references after saving.

Reality and Fiction lets authors edit real-world references, fictional adaptations, conflict priorities, global notes, and custom dimensions in the original World group. Authors can approve access to the saved rules, AI manifest, or current unsaved editor draft, and can retry or discard that draft.

After a long-novel correction, select a ready outline summary or timeline event from the original impact plan to generate a candidate. Authors can review the model answer and the saved target before adopting or rejecting it. If an approved adoption is interrupted, the client can continue the original task and read its native receipt.

In browsers with directory access, authors can select, change or remove a workspace folder binding in StoryForge. MCP can inspect the native difference plan and, after author approval, write a full snapshot or the verified project changes to the bound folder. The result includes the snapshot checksum or the native synchronization receipt. If the browser has dropped access, use `storyforge_project_folder_reauthorize` to ask the author to restore read or read-write access to the bound folder before making a separate backup or synchronization request.

Use `storyforge_comic_draft_export` to export the current Comic studio draft as storyboard Markdown or structure JSON. PNG ZIP, WebP ZIP, CBZ and native print HTML require visual QA to pass. The author reviews the filename and format in StoryForge before approving.

## Choose your starting point

![Current StoryForge product hub](./docs/assets/readme/home-current.png)

| Goal | Entry | Result and maturity |
|---|---|---|
| Write a novel | Long novel | Settings, characters, outlines, chapters, continuity and revision; current engineering workflow accepted |
| Finish short fiction | Short novel | Story design, chapter cards, drafting, review, frozen release, Markdown/TXT/JSON export |
| Adapt a novel into a screenplay | Novel to screenplay | Frozen source, adaptation decisions, beats, scene writing, review, Fountain/FDX/print export |
| Adapt a novel into a comic | Novel to comic | Pages, panels, visual references, lettering, storyboard/visual releases and PNG/WebP/CBZ/PDF export; visual output depends on supported image services or suitable author assets |
| Prepare an animated series | Motion-drama materials | Series bible, episodes, materials, storyboards, reference frames, and tool packages; video production remains external |
| Build a world | World engine | Semantic content, explicit derivation, frozen world versions and read access |
| Compose a visual workflow | Node authoring | Preview; shares the long-form backend and work data |
| Play an original adventure | TTRPG → Published adventures | Community preview of *Fog Harbor: The Last Light* |
| Create interactive experiences | Character chat / Afterstory town / Text games | Preview; each product has its own production and runtime lifecycle |

Novel writing does **not** require the world engine. Long and short fiction may optionally be derived into a world by their author. Screenplays and comics are independent adaptations. A published adventure can be played without creating a world first.

## Your first writing session

1. Open **Long form** (`长篇`) → **Library** (`作品库`) → **New novel** (`新建长篇`) and enter a title. A local folder can be configured here or later in settings.
2. Use project information, references and writing rules to record your intent. Fill only the settings needed for your story.
3. Plan the conflict and characters, then create volumes and chapters in the outline. Write manually or edit and approve AI candidates.
4. Open chapters, develop scene outlines and draft the text. Review before adopting results.
5. Check changes to facts, character states, relationships and foreshadowing before continuing.
6. Open **Data management** (`数据管理`) to export Markdown/TXT and a full JSON backup.

![Current long-form outline workspace in an isolated demonstration project](./docs/assets/readme/longform-outline-current.png)

## What the architecture does for your work

Long fiction needs evidence from earlier chapters. Adaptation needs traceable decisions. Comics need readable pages as well as images. Each StoryForge product has a dedicated production model, backed by shared context retrieval, candidate approval, version checks and recoverable execution.

<details>
<summary>Product mechanisms and practical benefits</summary>

| Product | Concrete engineering | Practical benefit |
|---|---|---|
| Long fiction | Original text, structured facts, layered summaries, retrieval and future-impact review | Revisit early clues and track what a new chapter changes |
| Nodes — preview | Official actions reuse long-form Skills, work data and adoption | Compose smaller steps while retaining the existing manuscript |
| Short fiction | Dedicated length/chapter constraints, evidence-based review and completion gates | See what remains to draft, revise and finalize |
| Screenplays | Frozen sources → facts/causality → adaptation decisions → beats/scenes → structured script | Trace creative changes and review fidelity separately from dramatic effect |
| Comics | Script/page/panel pipeline, visual subjects, explicit reading order and separate lettering | Revise a panel or its dialogue and inspect page readability |
| Worlds | Versioned semantic snapshots and product-specific source plans | Reuse a known version across multiple works |
| Interactive previews | Dedicated rules, character knowledge, event histories and runtime state | Preserve consequences and independent playthroughs |

See the [architecture and long-term consistency loop](#shared-execution-and-data-architecture) for diagrams, implementation links and regression evidence.

</details>

## Long fiction and nodes

The long-form workspace includes references, world settings, character profiles and relationships, storylines, outlines, chapter editing, foreshadowing, facts, inventories, style learning, prompt templates, usage records and version history.

**Memory has a traceable path back to the manuscript.** Original text provides evidence; facts, relationships, events and storylines hold structured state; chapter/volume/global summaries aid navigation; retrieval finds relevant passages. Context Gateway discovers resources before reading details and records actual sources. Derived indexes and summaries are checked against source hashes, with original-text fallback when indexes are missing or stale. Work scope and chapter boundaries filter retrieval.

For example, a recurring object late in the novel can lead back to its earlier appearance so the author can check its owner or associated promise. The source record makes the retrieved context inspectable; it does not guarantee perfect recall or literary consistency.

**New chapters have a follow-up workflow.** Chapter settlement proposes changes to facts, character states, relationships, inventory, timelines, foreshadowing and storylines for author confirmation. Impact analysis identifies future plans needing revision while preserving confirmed history. If you reveal a secret earlier than planned, you can inspect affected future outlines and decide what to change. Version checks block stale candidates from overwriting newer edits.

**Node mode exposes smaller building blocks.** Official node actions bind to the same long-form domain Skills and candidate/adoption chain. Authors can arrange intermediate artifacts and generation steps; improvements to a shared action serve both interfaces. Experimental node drafts cannot be adopted into canonical work. Complete cross-mode UI and lifecycle interoperability remains under validation.

Implementation: [narrative retrieval](./src/lib/context-gateway/narrative-retrieval.ts), [chapter settlement](./src/lib/ai/chapter-memory/run-chapter-memory.ts), [long-form and node contract](./docs/products/LONGFORM-AND-NODE.md).

Engineering tests cover 100,000 / 300,000 / 1,000,000-character workloads. These demonstrate storage and retrieval support, not a guarantee of literary quality or consistent million-word manuscripts. Model performance and author review still matter.

## Short fiction, screenplays and comics

### Short fiction: a visible route to completion

The dedicated workflow targets **5,000–25,000 Chinese characters across 3–8 chapters**: confirm the brief and story design, plan chapter cards, draft and approve chapters, review, rewrite and release.

- Completion checks inspect actual manuscript length, chapter structure, missing text and pending candidates, making unfinished work visible.
- Review issues point to chapters and supporting text. Reviews bind to the manuscript hash; edits require a current review before publication. Rewrites target specific chapters.
- Blocking issues prevent release. An accepted manuscript becomes a new frozen edition, preserving earlier releases while revision continues. Export Markdown, TXT or JSON.

Implementation: [production and completion gates](./src/lib/short-novel/service.ts), [dedicated durable AI runs](./src/lib/agent/run/short-novel-durable.ts).

### Screenplays: traceable adaptation, structured scenes

The pipeline freezes selected novel sources, then connects facts and causal relationships to adaptation decisions, beats, scene cards and script scenes.

- Source and decision mappings let authors inspect why an event was removed, merged or transformed into a scene.
- Scenes use an AST, a structured representation of script blocks. Code validates format and renders the same structure to Fountain, FDX or print.
- Source fidelity and dramatic structure have separate reviews. Revision patches name the scene, issues and expected revision; locked scenes must be unlocked first, and stale patches are blocked.
- Releases freeze sources, decisions and scenes. Later novel edits do not silently change a published screenplay.

When turning internal monologue into a confrontation, the author can inspect both the retained source information and the resulting dramatic scene. Implementation: [production and targeted revisions](./src/lib/screenplay/production.ts), [release snapshots](./src/lib/screenplay/release.ts), [renderers](./src/lib/screenplay/renderers.ts).

### Comics: script, visual assets and lettering as separate layers

Comic production first develops script beats, page plans and panels, then images and lettering. Authors can assess the visual narrative before spending on image generation.

- Stable page/panel identities and explicit reading order connect layout, shots, actions, dialogue and source evidence. Issues can target one page or panel.
- Visual subjects give characters, places and props stable identities and selected references. Image candidates record provenance and actual reference-transmission evidence for inspection and selection.
- Local SVG rendering adds editable bubbles, captions and sound effects above the images. Correcting dialogue does not require regenerating the panel. Checks flag lettering capacity, overlaps and unsafe boundaries; authors still inspect image occlusion.
- Storyboard and visual releases have distinct completion gates. Visual editions verify selected image bytes and retain strong Blob references so replacing working images does not alone remove old release media. Supported exports include PNG, WebP, CBZ and PDF.

**Current image adapter limit:** the built-in generic OpenAI-compatible adapter sends text only and declares no reference-image, fixed-seed or inpainting capability. The app reports these limits; naming a reference in a prompt is not recorded as transmitting an image. Visual production needs a configured image service or suitable author assets, with human selection and continuity review.

Implementation: [production](./src/lib/comic/production.ts), [media evidence](./src/lib/comic/media-service.ts), [lettering](./src/lib/comic/renderers.ts), [quality gates](./src/lib/comic/qa.ts).

All three have their current engineering workflows implemented on `main`. Provider performance and content quality continue to be evaluated. See the [capability baseline](./docs/roadmap/CAPABILITY-BASELINE.md) for evidence and limits.

## Worlds and interactive products

Create a world directly or explicitly derive one from confirmed long/short fiction. Freeze a version, then configure and start production inside the selected product. Published experiences own their media, save data and private evolution. Later edits to a novel do not automatically synchronize with a derived world, and gameplay does not automatically rewrite the shared world.

**The world engine preserves identity, provenance and immutable versions.** Derivation records the source work, revision, selected range and content hash. Only semantic content is sealed into the world; products own their images and runtime data. Product-specific adapters declare required, optional and forbidden resources and freeze a SourcePlan before production. Progressive `describe / search / read` access records per-run context and a final SourceManifest of actual reads.

An adventure can continue using world version one while its author edits version two. A new experience can explicitly select the newer version. Developers can consume the versioned semantic interface without traversing internal world tables. See the [world resource client](./src/lib/context-gateway/world-release-client.ts) and [world contract](./docs/products/WORLD-ENGINE.md).

Interactive products use dedicated runtime mechanisms. **All remain previews**; implemented mechanisms and complete experience validation are distinct:

| Product | Implemented mechanisms and their purpose | Current limit |
|---|---|---|
| [TTRPG / AI KP](./src/lib/ttrpg/information-boundary.ts) | Rules, dice/effect resolution, separate KP/player/NPC contexts, recipient-filtered secrets, events and checkpoints give actions inspectable consequences | Fog Harbor has real-model production/playthrough evidence; public online multiplayer is not deployed |
| [Character chat](./src/lib/character-interaction/runtime.ts) | Frozen profiles, voice rules, scene goals, commitments/secrets/conflicts as memory, and trust/closeness/wariness/respect state preserve conversation consequences | Long-term character quality remains under evaluation |
| [Afterstory AI town](./src/lib/ai-town/runtime.ts) | Six daily time slots, place access and travel, resident knowledge and memories, relationships, light management and offline-time catch-up organize life after the original ending | 14-day replay validation exists; longitudinal model and non-fixture media quality remain under evaluation |
| [Text adventure](./src/lib/adventure/runtime.ts) | Action prerequisites, inventory, resources, abilities, quests and code-resolved checks connect progress to available actions | Complete experiences require work-specific validation |
| [AVG](./src/lib/avg/runtime.ts) | Declarative cues bind story beats to layered backgrounds, actors and audio; asset checks and stage snapshots support presentation recovery | Full audiovisual delivery remains under validation |
| [Text open world](./src/lib/open-world/runtime.ts) | Regions, travel, resources, faction influence, actor schedules, task cards/templates and time-based regional changes support persistent exploration state | Full production and long-term play remain in development |

Online community and commercial services are later-stage work.

## Shared execution and data architecture

### Independent products, shared governed AI execution

Each product owns its domain services and artifacts. **Harness is the execution and validation system around model calls**: it records task contracts, actual inputs, candidates, versions, checkpoints and results, connecting that evidence to the work.

```mermaid
flowchart TB
  subgraph PRODUCTS["Products · domain services and separate ownership"]
    L["Long fiction / Nodes"]
    C["Short fiction / Screenplays / Comics"]
    W["World engine"]
    I["TTRPG / Character chat / AI town / Text games"]
  end
  L & C & W & I --> H["Shared Harness · Formal AI tasks<br/>Skill + Run Contract · Budget · Versions · Recovery"]
  H --> G["Context Gateway / Memory<br/>Registered sources · Retrieval · Original evidence"]
  H --> M["Model adapters<br/>Candidates and raw responses"]
  H --> A["Formal authoring adoption<br/>Author approval · Validation · adopt"]
  H -.-> E["Durable ledger<br/>Events · Checkpoints · Verification receipts"]
  G -->|"Scoped reads"| D["Local data and files<br/>IndexedDB / File and media storage<br/>PROJECT_TABLES governs lifecycles"]
  A -->|"Transactional writes and readback"| D
  E --> D
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  class H,M,E engine
  class A author
  class G,D data
```

Arrows show dependencies or data access, not execution order. Long and short fiction do not require the world engine. Interactive runtimes use product-specific commands and state machines; each product owns its media and saves. The next diagram follows formal long-fiction authoring.

### How Harness maintains long-term consistency

Consistency depends on a continuing cycle: **retrieve evidence, approve changes, and make the correct version available to the next task**. Chapter generation, memory settlement, review and future planning each contribute.

```mermaid
flowchart TB
  K["Confirmed records<br/>Text / Facts / State / Clues"]
  K --> R["1. Freeze task and retrieve<br/>Scope, time, versions and deficits"]
  R --> C["2. Generate and check candidate<br/>Structure, information boundaries<br/>Semantic review when configured"]
  C --> A["3. Author approval and version check<br/>Adopt → Read back → Receipt"]
  A --> P["4. Settlement and future impact<br/>Propose changes → Author approval"]
  P -->|"Update records and indexes for later chapters"| K
  R -. "Required evidence missing" .-> X["Pause / Reject writeback<br/>Preserve evidence for resolution"]
  A -. "Source or target is stale" .-> X
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  classDef paused fill:#f7eaea,stroke:#b27a7a,color:#6a3030
  class R,C engine
  class A,P author
  class K data
  class X paused
```

Each formal run also persists its ledger and checkpoints. Settlement and future revisions are separate, bounded runs with their own version checks and approvals; the loop can span multiple writing sessions.

| Consistency risk | Implemented control | Inspectable evidence |
|---|---|---|
| Forgotten early facts or clues | Structured facts, layered summaries and long-tail retrieval lead back to original text; required-source deficits block progress | Context Manifest with sources, hashes, actual reads and missing evidence |
| Wrong work or premature knowledge | Work/world scope and task time boundaries filter sources; information-boundary checks apply | Source scope and boundary evidence |
| Author edits while generation is running | Adoption rechecks relevant context and target revisions; stale candidates cannot overwrite newer work | Input versions, stale status and retained output |
| A saved chapter fails to carry forward | Readback verifies persisted state; settlement connects memory, retrieval and storylines; authors handle future-impact candidates | Adoption events, post-state, linked runs and receipts |
| Review no longer matches the manuscript | Explicit consistency audits bind to the text hash; edits invalidate old audit evidence | Recoverable audit candidates, sources and findings |
| Refresh or interruption breaks the process | Verified checkpoints restore saved candidates with version checks; unknown external outcomes are not blindly retried | Run, attempt, checkpoint and terminal records |

For example, chapter 8 establishes who holds a unique token. When chapter 80 needs it, retrieval supplies the original passage and confirmed ownership state. If the author changes ownership while a candidate is awaiting approval, revision checks block direct adoption of the stale result. After the new chapter is accepted, confirmed settlement updates become available to later chapters. This illustrates the mechanism; detecting every implicit contradiction still depends on review and author judgment.

### Evidence you can inspect

These existing regression tests cover concrete promises and failure cases:

| Claim | Regression evidence |
|---|---|
| Distant, middle and recent evidence at 100k / 300k / 1m characters; future/wrong-world isolation | [Long-form scale gate](./tests/regression/R-PHASE4-long-form-scale-gate.test.ts) |
| Missing required evidence blocks progress; exact edit targets cannot degrade to a prefix | [Gateway execution](./tests/regression/R-CTXG7-gateway-execution.test.ts) |
| Changed prose or upstream settings block stale adoption | [Prose adoption](./tests/regression/R-HARNESS7-prose-generation-durable.test.ts) |
| Saved chapter-settlement candidates recover without another model call | [Settlement recovery](./tests/regression/R-HARNESS20-chapter-post-adoption-durable.test.ts) |
| Text changes invalidate audits; unknown model outcomes do not auto-retry | [Explicit consistency audit](./tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts) |
| Written history is preserved and upstream changes invalidate future plans | [Future evolution boundaries](./tests/regression/R-FUTURE1-continuous-evolution.test.ts) |

Implementation: [formal prose runs](./src/lib/agent/run/prose-generation-durable.ts), [verification receipts](./src/lib/agent/run/verification-receipt.ts), [architecture](./docs/ARCHITECTURE.md), [Harness standard](./docs/HARNESS-QUALITY-STANDARD.md).

**Scope of assurance:** deterministic code checks versions, scope, structure, state transitions and writeback rules. Semantic review depends on task configuration or explicit author action. Subtext, metaphors, unregistered clues and literary quality still require model and human judgment. Scale fixtures demonstrate engineering behavior, not verified literary consistency across a million-word novel. Recovery covers persisted state; auxiliary and experimental entries retain their explicitly registered limits.

## Models, storage and privacy

- Bring your own cloud provider or use a compatible local model service such as Ollama or LM Studio. Provider presets are connection options, not certification that every model works equally well for every product.
- Cloud generation sends the task's selected context to your configured provider. Local-first does not mean every AI request is offline.
- Work and saves live in IndexedDB for the current browser profile and origin. Changing browser, hostname or port does not move your data.
- API Keys last for the current browser session by default. Explicitly choosing “remember on this device” stores them in localStorage.
- Export a **full JSON backup** before changing devices or clearing browser data. Markdown/TXT exports do not replace full backups; use the product/workspace export paths for media.
- Local folder access is user-authorized. See the [memory workspace guide](./docs/MEMORY-WORKSPACE-GUIDE.md).
- Optional GitHub Gist backup uploads full project JSON to your private Gist. It is not end-to-end encrypted storage.

## Community and contributing

- [Bilibili video guide](https://www.bilibili.com/video/BV1q37j6QExh/) and [Zhihu introduction](https://zhuanlan.zhihu.com/p/2038714210188780594): historical Chinese tutorials; menus may differ from current versions.
- QQ community: **1082374587**.
- [Developer's project site](https://yuanbw.vercel.app/) and [GitHub Issues](https://github.com/yuanbw2025/storyforge/issues).
- [Developer’s Zhihu profile](https://www.zhihu.com/people/dan-ran-xing-yuan-59).

For bugs, include the app version, browser/OS, steps, expected behavior and actual result. Remove secrets and private writing from screenshots and logs. Stars, tutorials, examples, translations and contributions are welcome.

StoryForge uses React, TypeScript, Vite, Zustand, TipTap and Dexie. Registered context sources, governed adoption and table lifecycle registries support the shared Agent/Harness infrastructure.

```bash
npm run ci
npm run ci:e2e
```

Read [AGENTS.md](./AGENTS.md), [CONTRIBUTING.md](./CONTRIBUTING.md) and the [collaboration workflow](./docs/COLLAB-WORKFLOW.md) before contributing. Product boundaries are defined in the [project charter](./docs/PROJECT-MASTER-CHARTER.md).

## Star history and support

[![StoryForge Star History](https://raw.githubusercontent.com/yuanbw2025/storyforge/readme-assets/storyforge-star-history.svg)](https://www.star-history.com/?repos=yuanbw2025%2Fstoryforge&type=date&legend=top-left)

Sponsorship is voluntary and does not change access to features or future updates. It supports model subscriptions and maintenance. See [sponsorship details](./README.md#自愿赞助).

Code is licensed under [MIT](./LICENSE). Original works, models, third-party media and outputs retain their respective terms. See the [TTRPG SRD license notice](./docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.md) where applicable.
