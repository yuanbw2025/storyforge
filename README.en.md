<!-- Generated from README.md and i18n/translations.json; do not edit this language file directly. -->
<a id="storyforge-·-故事熔炉"></a>

<p align="center">
  <img src="./public/brand/storyforge-icon.png" alt="StoryForge logo" width="80" />
</p>

<h1 align="center">StoryForge · The Story Forge</h1>

<p align="center"><strong>Write the story, then step into it.</strong></p>

<!-- readme-languages:start -->
[Simplified Chinese](./README.md) · [English](./README.en.md) · [French](./README.fr.md) · [German](./README.de.md) · [Italian](./README.it.md) · [Spanish](./README.es.md) · [Portuguese](./README.pt.md) · [Japanese](./README.ja.md) · [Korean](./README.ko.md)
<!-- readme-languages:end -->

**Tutorials and community:** [Bilibili video tutorial](https://www.bilibili.com/video/BV1q37j6QExh/) · [Zhihu column](https://zhuanlan.zhihu.com/p/2038714210188780594) · **QQ discussion group: 1082374587** · [More ways to get in touch](#section-b87573b8d1fb68c0)

<p align="center">An open-source, local-first AI tool for creating and experiencing stories. Write long and short fiction and adapt it into screenplays, comics, and material for motion comics. Combine plugins to build your own tools, derive new worlds, and create interactive experiences such as tabletop role-playing sessions.</p>

<p align="center">
  <a href="https://storyforge-lab.com/">Official website</a> ·
  <a href="https://docs.storyforge-lab.com/en/">Official knowledge base</a> ·
  <a href="https://github.com/yuanbw2025/storyforge/releases/latest">Download the latest release</a> ·
  <a href="#section-334c20e1a48091b9">Start creating</a> ·
  <a href="#section-44af4a889131bb95">Experience “Mist Harbor”</a> ·
  <a href="#section-28fbf09dfe7c9c53">View the technical architecture</a>
</p>

<p align="center">
  <a href="https://github.com/yuanbw2025/storyforge/stargazers"><img src="https://img.shields.io/github/stars/yuanbw2025/storyforge?style=flat" alt="GitHub Stars" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Local--first-IndexedDB-967453" alt="Local-first with IndexedDB" />
  <img src="https://img.shields.io/badge/AI-API_or_Local_Codex-32776B" alt="Model API of your choice or local Codex" />
</p>

> Long fiction, short fiction, screenplays, comics, comic drama assets, and the world engine have standard entry points; nodes and interactive products are available in preview. The README is available in nine languages. Check the interface and linked documentation directly to see which languages they cover.

<a id="section-5114455606b969cc"></a>
<a id="first-time-here-choose-a-download-method-and-let-a-local-ai-help"></a>

## First time here? Choose a download method, then let your local AI help you install

**StoryForge offers two ways to use it. Choose the one that suits your needs:**

- **Download the client or portable package**: Download the program for your device from the official Release, then install or extract it before use.
- **Download the source code via Git**: This makes it easy to keep up with project updates and is also useful if you want to inspect the code, fix issues yourself, or develop new features.

If you’re not sure how to install it, you can use a desktop AI agent such as ByteDance’s Trae, Tencent’s WorkBuddy, Alibaba’s Tongyi Lingma, or Google Antigravity. For routine installation, checking how things are running, and basic troubleshooting, you can start with a free version or a free usage allowance.

**Choose the appropriate prompt below, fill in your device and folder details, then copy it to the agent.**

<a id="section-b963b2df79cf0cc2"></a>
<a id="option-1-—-clone-the-repository-with-git"></a>

### Method 1: Download the project repository with Git

> I want to **download the StoryForge source code with Git and run it locally**. The project repository is https://github.com/yuanbw2025/storyforge and the destination is “enter the path to the folder you created”. Please check my local environment first, install Git if needed, read the project README and development instructions, set up the required runtime and dependencies, start the project, and tell me where to open it. **Check existing files before making any changes, and preserve my works, settings, and local changes.** When you’re done, tell me how to update the project in the future.

<a id="section-0c41214cbdceab41"></a>
<a id="option-2-—-download-an-official-release-package"></a>

### Method 2: Download the official release installer or portable package

> I’d like to **download the packaged StoryForge application from an official release** to use on “enter Windows, macOS, Linux, or Android”. The download location is “enter folder path”. The official release page is https://github.com/yuanbw2025/storyforge/releases/latest . Confirm which release is the latest official stable version and choose an installer or portable package that matches the target device’s operating system and processor architecture. After downloading it, verify it against the official verification information and help me install it or extract and launch it. If the package is for a phone, tell me how to transfer it to the phone and install it. **If I already have StoryForge, first guide me through backing up my works and settings, then update it according to the official instructions.** If there’s no package compatible with my device, explain the available options.

**User guide, project knowledge base, and where to report bugs, suggest features, or flag documentation issues:**

[Official StoryForge knowledge base](https://docs.storyforge-lab.com/en/)

**Feel free to click Star in the upper-right corner of the repository to bookmark the project, so you can easily find it later, follow it, and get updates.**

---

<a id="section-46b6ede200b47127"></a>
<a id="important-—-use-local-agents-such-as-bytedance-s-trae-or-tencent-s-workbuddy-download-from-their-official-websites-and-sign-in-to-receive-a-free-allowance-to-investigate-problems-and-submit-feedback"></a>

## Important: The project is still in development. Use a local agent to troubleshoot issues and submit feedback. Examples include ByteDance’s Trae and Tencent’s WorkBuddy; download either from its official website and sign in for a free quota.

StoryForge is still in development and is **developed and maintained by one person**. It has quite a few features, so you’re bound to run into bugs. Bug reports are welcome.

**Whether you run StoryForge via Git or use the downloaded client, the local desktop agent can help troubleshoot.** If a chapter won’t open, generation fails, saving behaves unexpectedly, or the app quits, ask the agent to check error messages and available diagnostics, then organize the findings and submit a bug report directly.

**Copy the passage below to the agent and fill in what you observed:**

> Something went wrong with my StoryForge: “Describe what you’re experiencing.” Please check the current version, the error message, and any relevant diagnostic information. Gather the steps to reproduce the issue, the expected and actual results, and any relevant logs, then **submit a bug report directly through the project’s official feedback channel**. If the same issue has already been reported, add the details to the existing ticket. Remove API keys, account information, and private manuscripts before submitting, then give me the report number or link. **Keep my works, configuration, and local changes intact, and continue investigating to propose a fix.**

The agent can investigate the issue, organize the findings and submit feedback in one go. The version, reproduction steps and error information also help maintainers address the issue faster.

If the issue is fairly simple, you can also ask your local agent to help fix it and keep using the app while you wait for future updates. **Back up your data before processing it, and keep the original files and your own work before making changes.**

If you’d like to develop new features, you’re welcome to use a local agent to build on this project, turn it into a project of your own, or contribute improvements to StoryForge through a PR.

---

<a id="section-645c5aebee859beb"></a>
<a id="official-website-preview-and-knowledge-base"></a>

## Official website, product trial, and official knowledge base

If you’re new to the project, start with the overview on the official website. To see the actual interface, visit the standalone demo page. When you’re ready to start creating, download the latest portable version and configure it using the knowledge base.

| Link | What you can do |
|---|---|
| [Official website](https://storyforge-lab.com/) | Learn about the project and product, visit the Community Workshop, and find contact information |
| [Project demo](https://storyforge-lab.com/storyforge/) | Explore the actual interface, read examples, and create and manually edit a demo copy; API configuration, AI generation, and external services are disabled |
| [Community Workshop](https://storyforge-lab.com/workshop) | Discover community plugins and content packs, check their authors, dependencies, and capabilities, then download and import them into the local app |
| [Official knowledge base](https://docs.storyforge-lab.com/en/) | Find installation instructions, a five-minute quick start, guides to using the product, model configuration, backup and recovery, prompt techniques, plugin development, and troubleshooting |
| [Updates and development status](https://docs.storyforge-lab.com/en/updates/changelog) | View user-facing changes on the main branch, unmerged development work, and historical verification evidence separately |

[Development status](https://docs.storyforge-lab.com/en/updates/development-status) · [GitHub Releases](https://github.com/yuanbw2025/storyforge/releases)

The knowledge base is currently available in Chinese and English. The trial version uses separate browser storage; it does not automatically share manuscripts with the full local version or with other domains or ports. Older releases are fixed historical versions. Check the main branch’s features, the app deployment, and the knowledge base publication separately.

<a id="section-01955288eac37256"></a>
<a id="recent-capabilities-and-how-to-use-them"></a>

## Recent features and how to use them

The following was checked against remote main on 2026-10-13. Long fiction, short fiction, screenplay, comics, motion comic assets, and the world engine offer production entry points. Nodes and interactive products remain in preview, and plugin API 1 / SDK 0.1 are in developer preview.

<a id="section-3f2180ec270ff361"></a>
<a id="motion-drama-preproduction-story-to-shot-packages"></a>

### Motion comic preproduction: from story to shot-by-shot delivery package

Start in “Motion Comic Assets” with a single sentence or a novel as source material. Build out a series bible, episode plans, assets for characters, costumes, scenes, props, and sound, then develop each episode’s beats and screenplay, along with storyboards and reference frames. Visual and motion prompts are maintained separately. Quality review checks continuity, asset rights, and the constraints of the target tool before generating an adapter package for Seedance, Runway, LTX, or general-purpose tools. Assets and deliverables retain their versions, and affected shots are checked after revisions. Delivery stops before external video generation. Video generation, editing, dubbing, audio mixing, and final video production must be completed in downstream tools. Adapter packages do not guarantee that current third-party plans support every capability.

[Detailed user guide](https://docs.storyforge-lab.com/en/features/motion-drama)

<a id="section-3946a5a61771d2ee"></a>
<a id="plugins-and-workshop-tools-chosen-per-work"></a>

### Plugins and Workshop: Combine tools for each work

Installable feature plugins, no-code content packs, and bundles with locked dependencies can be enabled per work or world. Twelve reference packs showcase notes, cards, calendars, timelines, plot boards, node-based workflows, custom AI, and external tools. The first dedicated replacement interfaces are for world history and story progression.

After opening `/workshop/discover` in the app and explicitly enabling the developer preview, you can first create a standalone work or world to try it out, then confirm that you trust the plugin and want to install it. Disabling or uninstalling the plugin retains its data. Reinstalling the corresponding version restores its dedicated interactions.

Developers can use the public SDK to check and package `.sfplugin` files, or give their own AI the instructions and skill materials from the knowledge base to write the plugin. Native UI plugins run on the same origin, so you must trust both the author and the code. A capability declaration is not a sandbox for malicious code. The Workshop on the official website and local installation management in the app serve different purposes.

[Detailed user guide](https://docs.storyforge-lab.com/en/workshop/)

<a id="section-a9132ce257411938"></a>
<a id="node-preview-connect-revise-and-recover"></a>

### Node preview: Break down, connect, revise, and restore

Add a node by clicking or dragging it from the node library, or search on the canvas to create one. Drag a connection from an input or output port, select a compatible node, and reconnect after disconnecting. In a generation node, you can choose a built-in or custom prompt template, bind variables, add requirements, and adjust settings such as temperature, output tokens, and candidate count.

Template adjustments are saved with the current graph and do not change the global template. “Run to this node” processes only the target and the necessary upstream nodes; other branches can remain drafts. Once candidate edits and version selections are saved, authorized official nodes write changes back through the same long fiction adoption chain. After refreshing, you can restore saved results first, but continuing generation still requires a separate action. Full cross-mode acceptance testing is ongoing.

[Detailed user guide](https://docs.storyforge-lab.com/en/features/nodes)

<a id="section-2b8268254e27fd65"></a>
<a id="local-codex-and-task-specific-model-configuration"></a>

### Local Codex and multi-model task configuration

In addition to cloud APIs and compatible services such as Ollama and LM Studio, the local version can use Codex app-server to connect to a ChatGPT account you’re already signed in to. In Settings, you can check your sign-in status, select from the models actually available to you, and assign task presets without entering an API key for this connection. This connection supports only text and structured output and is unavailable in the purely static online version. Images, audio, and embeddings still require separate configuration. Your subscription is subject to model access and usage limits; it does not mean free, unlimited use. After a disconnection, you can check recent requests. Requests with an unknown outcome are not automatically resent, and the app does not automatically switch to another paid API.

[Detailed user guide](https://docs.storyforge-lab.com/en/getting-started/model-config)

<a id="section-ffaac3a963f605b8"></a>
<a id="technical-characteristics-what-each-layer-does"></a>

## Technical highlights: What problem does each layer solve?

| Technology and design | Implementation and benefits |
|---|---|
| React + TypeScript + Vite | Product UI, explicit domain types, and independent builds; Zustand manages interaction state, TipTap supports body text editing, and Three.js powers the built-in 3D scenes |
| Dexie and IndexedDB with data lifecycle management | Works and save data are stored locally in the browser; PROJECT_TABLES standardizes table backup, import, deletion, migration, and reference remapping, with distinct roles for body text exports and full backups |
| Traceable context and adoption | CONTEXT_SOURCES and assembleContext() register read access; the context gateway retrieves material on demand and retains its sources; FIELD_REGISTRY, AdoptionSchema, and adopt() constrain formal writeback |
| Durable execution framework and version protection | Skills, run contracts, events, checkpoints, candidates, and receipts connect the inputs and results of a single task; scope and version are checked before adoption, and saved candidates can be recovered |
| Independent products and frozen worlds | The work record owns the work’s content; sealing a world captures semantics that can be versioned. Derived products read according to their own SourcePlan and independently own their media assets, releases, and save data, so a play session cannot rewrite the original work |

For the source code entry points and boundaries, see the architecture, product catalog, and regression evidence below. Engineering constraints help preserve the basis for decisions and restore state, but the author still needs to judge the literary effect, character portrayal, and capabilities of third-party models.

**Further reading:** [Motion Drama guide](https://docs.storyforge-lab.com/en/features/motion-drama) · [Workshop installation and development](https://docs.storyforge-lab.com/en/workshop/) · [Node guide](https://docs.storyforge-lab.com/en/features/nodes) · [Model configuration](https://docs.storyforge-lab.com/en/getting-started/model-config) · [Backup and restore](https://docs.storyforge-lab.com/en/guides/backup-restore) · [Prompts and creative methods](https://docs.storyforge-lab.com/en/prompts/) · [Feedback and support](https://docs.storyforge-lab.com/en/feedback/)

<a id="section-44af4a889131bb95"></a>
<a id="try-an-original-story"></a>

## Try a story first

<a id="section-1a5858f95f233788"></a>

### Fog Harbor: Bells of the Lost Tide · A built-in work that requires no API

After starting the project, click **Mist Harbor: Bells of the Lost Tide** on the home page or open `/storyforge/play/mist-harbor` on the local site. Choose visual novel or text adventure, then click “Start Story” to play. No model API is required.

Restored from the original showcase story, this edition includes 18 narrative nodes, 158 beats, three endings, and 17 original assets spanning backgrounds, character sprites, and CG illustrations. In the text adventure, you can look around, talk, and gather evidence. In the visual novel, you can read line by line, choose branches, and save your progress on the stage. Starting for the first time creates a separate Fog Harbor world and product release without changing any existing projects. “Continue Playing” resumes your progress; “Start Over” creates a separate save. A full project backup includes the screenplay, product media assets, and saves.

This is a prewritten work included with the app. It has no model-generated dialogue at runtime and no voice acting. It does not mean the general-purpose text game generation feature is complete. From the work’s page, you can open the world workspace to view the original manuscript. Changes to the manuscript do not automatically update the published game.

<a id="section-c6a10ce14a2aa84f"></a>
<a id="fog-harbor-the-last-light-—-community-ttrpg-preview"></a>

### Fog Harbor: The Last Light · Community preview of an original tabletop RPG

> Tonight’s homeward voyage, the truth from ten years ago. The last tide lantern is about to go out. You and your companions must investigate an old shipwreck and choose a way forward for those sailing home tonight.

![Tabletop adventures page: where to start Fog Harbor: The Last Light](./website-docs/public/assets/current/en/ttrpg-current.png)

With an AI Keeper running the game, you and your companions investigate an old shipwreck, look for clues, and decide how it ends. The game package comes with the repository. Configure your own model API to get started. The image above shows where to launch the playable demo.

**How play works:** Propose an action → resolve it using the rules → receive the Keeper’s response → review the clues → save and continue.

[Running the app and configuring models](#section-334c20e1a48091b9) · [Player guide](./examples/ttrpg/README.md) · [Actual production and playtest notes](./examples/ttrpg/fog-harbor/production-status.md)

<details>
<summary>How to play and what’s currently available</summary>

- **Run by an AI Keeper**: play solo with two AI companions, or pass the same device between multiple players.
- Original **2d6 rules** with investigations, clues, character secrets, and ending choices that come at a cost.
- 7 scenes, 6 clues, and 3 endings. Pause, refresh and resume, or load a checkpoint.
- The game package, cover, and bundled media are already in the repository. No need to look for another module.

**Getting started:** Run the latest main branch → “Tabletop RPG” on the home page → “Tabletop RPG works” below → “Start a new adventure”. You can also open `/storyforge/play` on this site. Configure your own model API, then choose your character and how you want to participate to get started.

This work is a local community preview. Public online multiplayer has not yet been deployed. Passing play between people on the same device does not protect secrets from the device owner either. See the [player guide](./examples/ttrpg/README.md) and the [record of actual production and playtesting](./examples/ttrpg/fog-harbor/production-status.md) for details.

</details>

<a id="section-1a0d2bc408a8322a"></a>
<a id="three-3d-narrative-games-in-text-open-world"></a>

### Three 3D narrative games · Experience them in a text-based open world

After launching the latest source from `main`, go to **Text-Based Open World → Built-In Narrative Games**. No API, additional model, or external game engine is required. The home page does not show cards for these three games.

| Work | Content | Local path |
|---|---|---|
| Tidemark: Between Two Sounds | About 4–5 minutes; investigation, tools, opening the gates in order, two rescue routes, and an ending | `/storyforge/play/tidemark-echo` |
| Tidemark: The Last Light | Ten chapters of coastal fantasy, a main storyline of at least 30,000 Chinese characters, at least 500 distinct lines of dialogue, and four endings | `/storyforge/play/tidemark` |
| Aphelion: Dock Seven | Ten chapters of deep-space science fiction, equipment puzzles, side stories, and four endings; also meets the minimum content requirement for a long-form work | `/storyforge/play/aphelion` |

We recommend starting with “Between Two Sounds.” On desktop, use WASD, the arrow keys, or click to move; press E to interact with what’s nearby. On mobile, use the on-screen buttons. Settings offer text-based exploration, lightweight graphics, and reading options. The first time you explicitly start, a separate world version and game release will be prepared. Progress is saved in the current browser. New journeys and checkpoint branches keep the original save intact, and a full project backup can restore game progress. Installing npm dependencies requires an internet connection. Once loading is complete, you can play the main storyline offline.

All three works use frozen scripts, with no free-form AI chat or character voice acting. This does not mean that all general-purpose game production capabilities are complete. Older release archives will not automatically receive this content. We recommend downloading the [latest portable version](https://github.com/yuanbw2025/storyforge/releases/latest); you can also run the latest `main`.

<a id="section-905473a352159370"></a>
<a id="why-storyforge"></a>

## Why choose StoryForge

- **Long fiction has a traceable memory.** Original text, facts, summaries, and on-demand retrieval help you rediscover early foreshadowing. Post-chapter organization brings confirmed changes into subsequent writing. [Learn about long fiction](#section-6c687a867b51f1f4)
- **Each type of work has a dedicated production workflow.** Short fiction has length and finished-draft checks, screenplays retain the basis for adaptation, and comics manage panels, artwork, and lettering separately. [Explore standalone authoring products](#section-0fdaff4e29d42c06)
- **You control AI generation.** The formal authoring workflow first produces candidates and writes them back only after the author confirms them. Harness provides version protection, execution evidence, and recovery mechanisms. [See the architecture and test evidence](#section-28fbf09dfe7c9c53)

**On this page:** [Quick start](#section-334c20e1a48091b9) · [Choose a product](#section-e66f1d8f253abd43) · [Your first creation](#section-8672f5bebf7c9963) · [Long fiction and nodes](#section-6c687a867b51f1f4) · [Short screenplays and comics](#section-0fdaff4e29d42c06) · [Worlds and interactive experiences](#section-584ea2621d0d15bb) · [Harness](#section-28fbf09dfe7c9c53) · [Models and costs](#section-b3344a94fa0a17e0) · [Backups and privacy](#section-b6e483e47b929ed0) · [Community and support](#section-b87573b8d1fb68c0)

<a id="section-334c20e1a48091b9"></a>
<a id="quick-start"></a>

## Quick start

> **Version note**: This article was checked against main as of 2026-10-13. The existing screenshots still show the teal UI from 2026-09-15. Long fiction, short fiction, screenplays, comics, comic drama assets, and the world engine now have dedicated, officially available entry points. Text adventures and text-based open worlds are still in development. For online services and product-specific capabilities, refer to the descriptions on the relevant pages. Older releases are fixed versions and do not include every feature added to the main branch since then. The live site may lag behind due to deployment timing. To try the new features in this article, use the latest source from the main branch.

<a id="section-0526f026473214d6"></a>

### Try the project on the official website

[Open the demo on the official site](https://storyforge-lab.com/storyforge/): Explore the real product interface, built-in works, and sample copies, and try editing manually. API configuration, AI generation, and external services are disabled. Demo data is stored in a separate space in the current browser. It isn’t uploaded, and the demo doesn’t read manuscripts or keys from the local version. For your own writing, use the full version below and make your own backups.

Developers can use `npm run build:showcase` to generate a standalone static demo package in `dist-showcase/` for deployment at `/storyforge/`. It shares pages and domain logic with the regular `npm run build` but uses a separate database and storage prefix. Do not substitute the regular build for the official website demo build. Deployment also requires read-only static routes and a CSP; see `docs/WEBSITE-EXPERIENCE.md` in the platform repository.

<a id="section-8f2fd22ffd6cf2de"></a>

### Open online

Visit **[StoryForge Online](https://yuanbw.vercel.app/storyforge/)**. In the current source code, the new teal UI is the official entry point. Each product has its own page for creating and managing works. The “Sample works” section on the home page lets you read and try existing works. Text adventures and text-based open worlds are still marked as in development and not officially released.

Core local writing features don’t require a StoryForge account. To generate content with AI, you’ll need to configure a model service. When you first get started, you can create a work and fill in its settings by hand before connecting AI.

If the online interface differs from the one described here, or if the browser’s cross-origin restrictions affect the model API, use the local method below. The website and the local address have separate browser data, so export a backup before switching.

<a id="section-3929f5867ab6844b"></a>

### Run locally

We recommend **Node.js 24** (to match CI) and npm. You can run from source on Windows, macOS, and Linux.

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

On Windows, use Git for Windows and choose a shorter directory path. The clone command above enables long paths for this repository before checkout. If you see `Filename too long` or a fatal checkout error, stop and do not proceed to run npm. Keep the incomplete directory and any local changes it contains, and clone into a new directory to avoid overwriting files. `npm run dev` now refuses to start Vite if essential source files or configuration are missing; this check does not guarantee that all files are intact. See the [Git clone configuration documentation](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

Open the address shown in the terminal. The application path is `/storyforge/`. The default configuration uses `http://localhost:1111/storyforge/`. If startup fails, check the terminal for errors first. Keep the terminal running while using the application, and press `Ctrl+C` to exit.

**Don’t want to install a development environment?** Open the [latest release download page](https://github.com/yuanbw2025/storyforge/releases/latest), choose the latest portable ZIP for your computer, extract the entire folder, then launch `Start-StoryForge`. The package includes the current interface, built-in media assets, and Node.js; there are no npm dependencies to install. On Windows, double-click `.cmd`; on Mac, double-click `.command`; on Linux, run `.sh`. See the [installation guide](https://docs.storyforge-lab.com/en/getting-started/install) for detailed steps. To create with AI, configure your own model service. Preview products retain their preview label.

You can also [download the latest source code from main as a ZIP file](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip) without using Git. Extract it, then run `npm ci` and `npm run dev` in the project directory.

[Latest release and downloads](https://github.com/yuanbw2025/storyforge/releases/latest) provides the current portable package; [All previous releases](https://github.com/yuanbw2025/storyforge/releases) keeps older releases available. **The Source code ZIP still contains source code and requires the commands above; do not confuse it with the portable ZIP.**

<a id="section-c296531927f707a2"></a>

### Connect Codex or an IDE to StoryForge

StoryForge MCP gives clients access to authoring projects. Open **Settings → StoryForge MCP** in the local development, desktop or portable app. Use general settings to authorize library access, workspace creation or import. For a specific project, open its settings and authorize that workspace. Copy the configuration for Codex, VS Code or another stdio MCP client into the client's user settings. In VS Code, use MCP: Open User Configuration.

The MCP library includes your novels, adaptations, motion-drama projects, independent worlds, tabletop campaigns, character interactions, AI towns and AVG projects. Use `storyforge_workspace_create` for long or short fiction, independent worlds, tabletop campaigns, character interactions, AI towns and AVG projects. Text adventures and text open worlds use their native production flows and sources. Bundled works and their dedicated actions are excluded.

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

**Recover text open world edit records.** Call `storyforge_open_world_creator_edit_target` and inspect `relatedRuns`. Use `exactTarget` to distinguish the selected entry from other entries in the same group, then inspect a candidate or interrupted run by ID. Lookup never repairs or resends a request. Historical novel-source projects can read the original production plan, task evidence and production records. Find an archived save with `storyforge_product_runtime_list` and request its event prefix and checkpoints with `storyforge_open_world_player_archive_read`. New production still requires a frozen world.

**Review images in your own open world.** Select a slot with `storyforge_open_world_creator_media_workspace`. After `storyforge_open_world_creator_media_stage`, the author chooses and checks the original image and slot locally. Use the operation ID and content hash to prepare the replacement bundle. Importing an image, authorizing a replacement and reviewing each image require separate decisions. Open every original in the current approval dialog before confirming the review.

**After importing your own open world**, authorize the new workspace. Find the production and current Build with `storyforge_product_production_list` and `storyforge_product_production_get`. Check `storyforge_product_production_progress`. If `importedProofRecoveryRequired` is true, use the production’s `stateRevision` as `expectedStateRevision` in `storyforge_product_production_control` with action `revalidate-import`. The author approves the local verification. Read progress again. If usage is unresolved or the outcome is uncertain, check task usage in the original project before any further action. Do not restart production.

**Check publication requirements** with `storyforge_open_world_creator_quality`. Pass the returned `snapshotHash` to `storyforge_open_world_creator_quality_read` and request the author’s consent to inspect the report’s `blockers`. Image review and playtest judgments require personal sign-off. Once eligible, request the intent, package and quality receipt hashes from `storyforge_open_world_creator_release_preview`. For `storyforge_open_world_creator_publish`, the author must still confirm rights, Build and quality, immutability and immediate publication in the authorized window.

**Read an open world preview result.** The author confirms a specific option from an existing candidate for `storyforge_open_world_player_model_apply`. The receipt's `resultingSequence` and `resultingStateHash` identify that choice. Follow-up events can advance the save. `observedSaveHead` records the save version observed when the reply was assembled. Read `storyforge_open_world_player_view` before submitting the next action.

**Revise a self-authored AVG in the original version editor.** Pass the production ID to `storyforge_avg_revision_get` and use its `expectedRevision` for `storyforge_avg_revision_read`. Send the changed sections from the attachment’s `fields` to `storyforge_avg_revision_save` in the `change` argument. Each supplied array replaces the entire section. Call `get` again to check structure and refresh the revision. Use `draftRevision` for media imports. Submit the latest editor version with `storyforge_avg_revision_prepare`. Separate author confirmations for `storyforge_product_production_authorize` and `storyforge_product_production_run` produce a new version without model or media requests. Previous versions and saves remain available.

**Check AVG visual sources.** With the image workbench enabled, use `storyforge_avg_authoring_reference_list` to find images adopted in this Work. After the author views and confirms an image, `storyforge_avg_authoring_reference_read` returns its bytes and provenance. In the professional visual workbench, call `storyforge_avg_authoring_visual_history_read` for earlier proposals or images. Use `storyforge_avg_authoring_visual_plan_change` to choose the image model for a pending Brief or provide the complete list of `selection` or `reuseSource` objects. The new Build needs its own approval.

**Keep adopted AVG stage images from professional visual planning.** Use `storyforge_product_production_get` to read the Build revision and `previewHash`, then use `storyforge_avg_authoring_get` to read `expectedRevision`. For a stopped Build without a frozen preview, pass the returned `previewHash: null`. After author review, `storyforge_avg_authoring_visual_retain` preserves image provenance and prepares a Brief with zero generation calls. Starting production requires separate approval.

**Plan an AVG.** Use `storyforge_avg_authoring_consult_get` to inspect turns and revisions. Use the same prefix with `generate`, `read`, `adopt` and `archive` to ask a question, disclose a turn or original response, confirm a proposal or archive the conversation. Recover a lost reply using the original operation ID. When image production is enabled, `storyforge_avg_authoring_image_draft` saves requirements, processing plans or character variants. Authors confirm reference transmission and derivative rights in the window. Saving a draft sends no image request.

**Revise your own tabletop production.** Connect to the tabletop or World workspace that owns the production. Check the active Build with `storyforge_product_production_get`. Start original response recovery with `storyforge_ttrpg_production_original_options`. For a paused unpublished Build, use `storyforge_ttrpg_production_revision_options`, request the selected `revision_source`, inspect the impact and hash in `revision_preview`, then ask the author to confirm `revision_apply`. Referencing the same frozen World grants no access to another work’s production.

**Export an open tabletop diagnosis.** Pass the production ID to `storyforge_ttrpg_production_diagnostics` to list author-owned playtests. Include a session ID to get the diagnostic revision. Use `storyforge_ttrpg_production_diagnostics_read` to request the native JSON report or revision draft. A GM seat or installed copy alone grants no author access. Exporting leaves the session unchanged.

**Open tabletop campaigns** require the browser’s experimental preview preference. The author can approve this under the local appearance, reader and tabletop preview settings. With a separate creation grant use `tabletopFormat: "open"`. In your own campaign, obtain the actual seats and version from `storyforge_ttrpg_open_table_catalog`. Use your claimed seat with `storyforge_ttrpg_open_desk_read` to inspect a native panel and `storyforge_ttrpg_open_desk_change` to record a memory, consult an oracle, share a clue, confirm facts or create entities with separate approvals. World patch export creates a review file only. Bundled works are excluded.

Call `storyforge_ttrpg_open_model_desk` with the panel’s `reviewHash`. To review an earlier candidate, supply the same `nativeRequestKey` on both calls. New requests, recovery of saved responses and author decisions are separate actions. Check the original receipt before retrying an unknown outcome. With `storyforge_ttrpg_open_audio`, the author chooses files and listens locally. After preparing a track or pronunciation, check the recipients in the original authorized window and confirm with the returned temporary ticket. Audition audio stays on the device. The client receives the approved records and decisions.

**Retrieval and maps** use their respective permissions. Inspect the source and index revisions with `storyforge_work_retrieval_status`. Imported facts and accepted constitution scans still require author confirmation of each proposed fact. Narrative annotations retain the development preview gate. Native maps work directly. For image enhancement, use `atlas-image` under local model preferences to select a saved connection. Selecting it makes no image request and sends no credentials.

Search local projects by title or description, or use the world code shown in My Worlds. Call `storyforge_library_open` with `destination: "versions"` to open the native versions page after author approval.

StoryForge checks the workspace identity and active work before restoring a backup. A full author backup preserves the other works and data in its workspace. Import cannot grant access to a bundled workspace.

To import several full JSON backups from one folder, call `storyforge_project_import_backup_folder` with an import grant. In StoryForge, choose the folder and check the files to import. Each approved file becomes an independent workspace. If the import is interrupted, pass the returned `recoverOperationId` in a new request to select and approve the remaining unchanged files.

To create a screenplay or comic directly from original material, use `storyforge_workspace_create_adaptation_from_original` with a workspace creation grant. Supply text or ask the author to choose a TXT, Markdown, DOCX, or PDF in StoryForge. The author reviews the original and target settings before StoryForge saves the source novel and adaptation as separate works. If the source is saved and adaptation creation is interrupted, request fresh author confirmation with the returned `resumeOperationId` to finish the same adaptation. If the original has changed, open its workspace to review and approve it as a new adaptation source.

- **Codex** Select **Copy Codex configuration** and paste it into your Codex user settings.
- **VS Code** Select **Copy VS Code configuration**, then open **MCP: Open User Configuration** from the command palette. If you already have a configuration, merge the `storyforge` entry.
- For **Copilot Global** in VS Code, select **Copy Copilot Global config** and merge `mcpServers.storyforge` into your Copilot user file `mcp-config.json`. The default directory is `~/.copilot/`. [VS Code configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)
- **Other MCP clients** Select **Copy MCP JSON** and register the stdio command in the format your client uses for user settings.

Keep the copied local credential in your client’s user settings. Access has no fixed time limit while the authorizing window remains open and connected. Authorize again if you close the window, revoke access or switch accounts. The client can discover actions for the granted scope and use operation IDs to check progress. Confirm files, model requests, disclosure and changes in StoryForge. Read the returned attachments to obtain the original bytes and verify their checksums. The GitHub source ZIP and a Git clone use the same commands, `npm ci` and `npm run dev`.

If a response is lost before you receive an operation ID, call `storyforge_operation_find` with the full original `toolName` and its request key as `originalRequestKey`. This looks up the existing operation under the same authorization. After a Workshop upgrade, use the old tool name to find its receipt.

In character-driven planning, clients can list the current Work's plans and revisions, request the original plan, edit character arcs, or copy a new version. Clients can also request generation and separately ask to read the original model reply, revise the candidate or adopt it. When adding an adopted plan to the outline, review the selected volumes in StoryForge. The client can use the original operation ID to read back the volumes and chapters that were saved.

For a long novel or independent world, use `storyforge_work_storyline_progress_source` to select a saved chapter for native storyline mapping. The author can review the original model reply, revise the draft, and adopt or reject it in StoryForge. Use `storyforge_story_arc_read` to read back accepted progress, crossings and saved chapter evidence.

Character-change analysis uses the app's three revision options. StoryForge protects existing written chapters. The author can select changes to unwritten outlines from one option. If the update is interrupted, the client can retrieve the current candidate revision and reconfirm the saved choices.

Relationship extraction uses the workspace's native model task. Select a group in a multigroup workspace, then review, adopt or reject the candidates in StoryForge. If adoption is interrupted, the client can resume the reviewed choice with the original operation ID. The author can also share the selected group's native graph nodes, links and legend.

New-character generation uses StoryForge's native Prompt and dimension selection. The author can revise the candidate and approve adding the new character to the selected World group. For character supplementation, choose the dimensions and whether to include existing narrative evidence. StoryForge saves the reviewed fields on the selected character after confirmation.

Manuscript consistency checks use the chapter editor's Fast Guard and Deep Audit. Authors can read the original report with verified citations and the verbatim model reply. If report saving is interrupted, resume from the original run's checkpoint. Historical reports remain readable after the manuscript changes.

In a long novel or an independent world's narrative Work, use `storyforge_work_manuscript_replace_preview` to find text or preview replacement in one occurrence, one chapter, or the entire manuscript. Submit the original preview and parameters to request replacement. After author approval, StoryForge saves a snapshot before writing. Replacement history keeps the receipt and supports undo while the affected text still matches the saved result.

Smart rename supports characters, locations and codex entries. Request the native impact preview to review manuscript matches, structured references and items that need manual review. After the author confirms, StoryForge takes a snapshot and updates the World record and the affected fields in the active Work. Rename history keeps the receipt so you can request an undo after reconnecting.

Use `storyforge_extension_tool_stop_wait` to stop the local wait for a Workshop tool and read its saved status. With a remote task ID, request a separate task query or cancellation.

To delete a workspace or one of its works, choose **Authorize deletion in this workspace**. The client previews the deletion, and the author reviews the target and backup options in StoryForge. Keep the operation ID returned by MCP. For 24 hours after the original request, the same author can authorize a fresh library connection and retrieve the local receipt with that ID.

<a id="section-2e0c064cdc86f916"></a>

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

<a id="section-f0a6e527b7f5bd51"></a>

##### Pair the HTTPS web app, PWA, or Android as a data device

In **Settings → StoryForge MCP** on the data device, enter the remote MCP URL and the one-time pairing code, then select the access scope. Configure your IDE or agent with the same HTTPS MCP URL and sign in through OAuth there. Enter the pairing code on the data device.

The self-hosted remote service uses the TLS and OAuth settings above. Set the OAuth audience to the complete MCP URL, and set these additional `STORYFORGE_MCP_REMOTE_` variables to pair the browser window.

| Suffix | Value |
| --- | --- |
| `BROWSER_ORIGIN` | The data device origin shown in Settings, such as `https://storyforge.example`. |
| `BROWSER_PAIRING_CODE` | Generate 32 random bytes and encode them as 43 unpadded Base64URL characters. Use the first 32 hexadecimal characters of the code’s SHA-256 digest as the last segment of the MCP URL. |
| `BROWSER_PAIRING_STATE_DIR` | A persistent private directory on the service host that records consumed pairing codes by digest. |

For browser pairing, remove `STORYFORGE_MCP_ENDPOINT` and `STORYFORGE_MCP_TOKEN` from the service environment. Pairing codes can be used within 15 minutes of service startup. Use a fresh code and URL for each new pairing. The existing connection remains bound to its original author window, which handles approvals, receipts, and project data.

To import a full backup, select the original JSON in StoryForge, review the file and preflight results, then confirm. When you create or extend a long novel from TXT or Markdown, the app first shows the number of chapters it detected. After choosing a workspace you can search the manuscript, read chapters, export the workspace package and check the status of writing tasks in the app.

Open a specific chapter of a long or short novel in the authorizing window. For a short novel, use the revision from the chapter list. After publication, reopen its draft on the Versions page to edit it. The client can read the active chapter, editor mode, and available history actions. Select text and approve its disclosure in StoryForge. The selection keeps its current draft or saved state. Approved undo and redo use the native editor history and follow the usual autosave. Use the original operation ID to verify the saved chapter revision.

The client can also request a replacement for the current selection. The author reviews the original and replacement in StoryForge. Use plain text in rich text mode and Markdown in either Markdown mode. The edit uses the usual chapter save flow and can be undone in the native editor.

With a writing grant for a long novel or an editable short novel, the author can share a saved selection. StoryForge checks the editor positions against the saved manuscript and returns a `savedTarget` for polishing, rewriting, or checking the verified passage. The author approves the model request and reviews any adoption separately.

The client can request a chapter status change using the revision from the chapter list. After author approval, StoryForge saves pending author edits and checks the revision again. A changed chapter needs a new approval. Style learning uses the status saved by the native editor.

In a long or short novel project, the client can ask the author to share the original text of a chapter author note or sticky note. It can also request an edit, a chapter or work-wide sticky note, a color or pin change, or deletion. The original operation ID retrieves the saved receipt. Authors reopen a frozen short novel’s draft on the Versions page before editing notes.

To restore a workspace package, the app checks the file digest, recovery capsule and document binding. It recreates a missing project under its original workspace identity. If the project already exists, open it from the library.

In browsers with directory access, authors can select, change or remove a workspace folder binding in StoryForge. MCP can inspect the native difference plan and, after author approval, write a full snapshot or the verified project changes to the bound folder. The result includes the snapshot checksum or the native synchronization receipt. If the browser has dropped access, use `storyforge_project_folder_reauthorize` to ask the author to restore read or read-write access to the bound folder before making a separate backup or synchronization request.

Document analysis for long novels accepts TXT, Markdown, CSV, PDF, Word and XLSX. StoryForge checks the extracted text, saves the original and prepares analysis for the current work or a project reference. Confirm each chunk sent, each candidate shared, adoption and export of the original separately. Saved import progress and original files remain accessible after reloading.

In a long novel, compare the manuscript with the proposed replacement in the app, then confirm to replace the text using plain text or StoryForge Markdown. Bulk replacement uses the same eligible fields and preview and writes only the confirmed changes. StoryForge takes a local backup snapshot before either operation.

After reauthorizing the same workspace, find a registered text replacement by its original snapshot receipt. Review and approve the undo in StoryForge. The app checks the affected fields against the saved replacement and preserves unrelated later edits.

In a multi-world project, use `storyforge_world_structure_generation_source` to inspect the world roster or a specific group before requesting native world suggestions or six-field expansion. The author can review the original candidate and model response, choose which suggested worlds to add, or approve the six fields for the selected group.

List power rules and cultivation paths in an authorized long novel or independent world. The author approves disclosure of the original record. In a long novel, request a candidate for a specific rule, stage field or whole path. StoryForge allocates identities for new stages, and the author reviews affected references before confirming a stage removal.

In a long novel or independent world, authors can approve manual changes to the power overview or rules, create and edit cultivation paths and stages, and review and remove stages or paths. StoryForge keeps a snapshot before the edit and returns the original record identity and affected references after saving.

Reality and Fiction lets authors edit real-world references, fictional adaptations, conflict priorities, global notes, and custom dimensions in the original World group. Authors can approve access to the saved rules, AI manifest, or current unsaved editor draft, and can retry or discard that draft.

After a long-novel correction, select a ready outline summary or timeline event from the original impact plan to generate a candidate. Authors can review the model answer and the saved target before adopting or rejecting it. If an approved adoption is interrupted, the client can continue the original task and read its native receipt.

Version history lets you take manual snapshots, check original file digests, export snapshots and restore them in a separate workspace. Deleting a selected snapshot also requires confirmation in the app.

Confirm manuscript sharing, changes to work or world data, map generation, adoption and original file exports in the app. Check progress with the returned operation ID. Use the attachment reference to read the original in chunks and verify its digest. After saving the file, call `storyforge_attachment_release` to release the temporary reference.

In the chapter editor of a long novel or independent world, use `storyforge_work_chapter_organization_focus_get` to check the editor’s matched and manually included focus cards. Use `storyforge_work_chapter_organization_focus_change` to request adding or removing one manual card in the same editor. Open a saved chapter and get its editor revision with `storyforge_work_chapter_organization_status`. An author can approve `storyforge_work_chapter_organization_start` to open the original candidate or organize the chapter with its current focus cards. The client can request the original candidate or model response, then propose selected rows with `storyforge_work_chapter_organization_adopt`. StoryForge shows the selection for author approval before applying it. If adoption is interrupted, use the original operation ID to request resumption and verify what StoryForge saved. Use `storyforge_operation_cancel` to withdraw a pending request or stop waiting for an organization run started by the same connection. If the model request entered dispatch and its result is unknown, the original run remains available for verification.

Choose a reference layout JSON file and check the layout and current map revision before importing. For an atlas PNG export, choose the style, reference terrain, layers and text size. Export the original procedural map and the adopted basemap separately. Basemap packages use the current terrain and basemap checksums.

With the atlas open in a long novel or independent world, `storyforge_world_map_view_status` reports the current layout's offshore location count and revision. Use that revision with `storyforge_world_map_view_offshore_read` to read the same list shown in the atlas after author approval.

Project backup imports and the two types of world map use the native import, generation, adoption and export workflows. Atlas artwork candidates are shared with the map editor in the authorizing window. Use `storyforge_world_map_paint_state` to find candidates for the exact map view, then request author approval to read or adopt one. Authors can also preview and use a candidate prepared through MCP in the map editor. Legacy artwork stays in the current author window. Use its temporary artwork hash to export PNG or set `artworkState: "temporary"` to export the original basemap package.

You can read, edit and move location records. Before deletion, the app lists the subtree and affected direct references. In a long novel, location extraction reads the saved manuscript and retains the original model reply. The author selects which locations to adopt and reviews the source evidence before confirming individual facts in the ledger. Confirm the model call, disclosure of its original reply and adoption of individual locations separately. Facts identified after a chapter enter the work ledger first. Approval and rejection both preserve the source evidence.

Long novels and independent worlds can use the five-stage chapter outline workshop in the current chapter editor. Open the chapter with `storyforge_work_chapter_open`, then use `storyforge_work_scene_outline_workshop_get` to read its window state and revision. Authors can approve step generation, preview and edit its messages, disclose original results, select previous attempts, and adopt the final scene cards. Intermediate drafts stay in the workshop window. Adoption writes the scene cards and prohibitions to the original chapter outline.

After reviewing the source revision, you can derive an independent world from a long or short novel. Preview the material to freeze for an independent world and confirm to publish a frozen local version. Use the version ID and content checksum to locate frozen resources. Confirm access to the original in the app. Once a short novel passes the in-app review, its author can also approve publication of a local version.

In a source development session, add `narrative-preview=1` to the independent World’s MCP authorization page to expose its native narrative compilation tools. Use `storyforge_world_narrative_compile_preview` to review the semantic sections, Work sources and comparison baseline before the author approves compilation. Clients can find and resume the original task or read its receipt and impact report. Sealing the result as a local revision requires separate approval.

Before exporting a world sharing package, review attribution, license and permitted uses for each item. Select a local package, then confirm to save a read-only source or, if the package permits adaptation, create a separate editable world. Saved sources can be exported unchanged as declared.

In the short novel workspace, MCP can request candidates for writing intent, story design, chapter cards, prose, review and targeted rewriting. Confirm model calls, access to original candidates and adoption or rejection separately in StoryForge. If the manuscript or the author’s candidate draft changes, check it again in the short novel workspace.

In a novel workspace, preview the source range and confirm to create a screenplay, comic or motion comic production project. Read back its source revision and actual adaptation settings. In the adaptation workspace, request source evidence for a specific revision. Published comics support PDF, PNG, WebP, CBZ, JSON, script and print HTML exports. Confirm the original image import and image adoption separately.

Use `storyforge_comic_draft_export` to export the current Comic studio draft as storyboard Markdown or structure JSON. PNG ZIP, WebP ZIP, CBZ and native print HTML require visual QA to pass. The author reviews the filename and format in StoryForge before approving.

<a id="section-c9d595f176898f8a"></a>

### Connect AI for the first time

1. Click **“Models and Local Settings”** at the top right of the home page, or open **“Settings”** on the left side of the Long fiction workspace.
2. Choose a provider. For the API channel, enter your own API key, base URL, and model name. The local Codex channel detects your ChatGPT sign-in and lets you select a model without entering a key. The model must be available to call from your account.
3. Run the connection test to check the configuration, then try a small generation to verify that the task works as expected. A successful connection does not guarantee sufficient balance, sufficient output length, or support for every task capability.
4. If you encounter a cross-origin error, follow the instructions on the settings page to use the local proxy. Do not put your API key in a work description, a prompt, or public feedback.

See [Models and costs](#section-b3344a94fa0a17e0) below for details.

<a id="section-e66f1d8f253abd43"></a>
<a id="choose-your-starting-point"></a>

## Start with your goal

![Current StoryForge home page: access to standalone works, the world engine, and interactive experiences](./website-docs/public/assets/current/en/home-current.png)

| What you want to do | Where to start | What you get |
|---|---|---|
| Write a novel, web novel, or story series | Long fiction → Works library → New long fiction | Develop settings, characters, and volume and chapter outlines through to the manuscript, while keeping track of foreshadowing, facts, and character states |
| Finish a tightly structured story | Short fiction → Works library → New short fiction | Story design, chapter cards, chapter-by-chapter writing, review and editing, and final draft export |
| Adapt an existing novel into a screenplay | Screenplay → Works library | Source analysis, adaptation planning, scene writing, and export to Fountain or FDX or for print |
| Adapt an existing novel into comics | Comics → Works library | Page layouts, storyboards, character visuals, images and lettering, and export of the storyboard or visual edition |
| Prepare video production assets for motion comics or short-form dramas | Motion comic assets → Works library → Motion comic production studio | Series settings, episode scripts, versioned assets, storyboards, reference frames, and input packages for external tools |
| Build a reusable story world | World engine → My worlds → New world | Standalone setting details, characters, and rules; once confirmed, seal them into a world version that can be referenced |
| Combine steps in your long fiction workflow freely | Long fiction → Long fiction workspace → Node-based creation | Connect source material and generation actions in a visual node graph, reusing long fiction data and features |
| Play through part of a ready-made story first | Tabletop role-playing → Works library or Play | Fog Harbor: The Last Light, with an AI Keeper, investigation, companions, secrets, and choices that shape the ending |
| Create character interactions or text games | Character chat, AI Town, or AVG; text adventures and open worlds are in development | Build your own standalone experience from a sealed world and try each product according to its stage of development |

**If you’re only writing fiction, you don’t need to build a world engine first.** A world can be derived from long or short fiction once the author confirms. Screenplays and comics have their own separate adaptation workflows. You also don’t need to build a world before playing an included tabletop role-playing title.

<a id="section-8672f5bebf7c9963"></a>
<a id="your-first-writing-session"></a>

## Your first creation

![Long fiction library: Create a work on the product’s own page](./website-docs/public/assets/current/en/longform-create-current.png)

Using long-form as an example, you can complete the first round like this:

1. **Create a work**: Open “Long fiction” at the top, click “New long fiction” in the library, and enter a name. You can set the project folder later.
2. **Describe what you want to write**: Organize your goals, references, and requirements under “Work overview”, “Inspiration and references”, and “Story design” in the long fiction workspace. Fill in only what you need for this work; you don’t have to define everything up front.
3. **Build the story framework**: Establish the conflict, characters, and motivations in “Story design” and “Character design”, then open “Outline” to arrange volumes and chapters. You can write the outline yourself or ask the AI for suggestions, then revise and confirm them.
4. **Write the first chapter**: Open “Chapters” and develop the prose from the outline and detailed chapter plan using the generation, continuation, or editing tools. Review each suggestion before deciding whether to accept it.
5. **Track what changes**: Check how this chapter changes the facts, character states, relationships, and foreshadowing. Confirm what to keep as a basis for the next chapter.
6. **Take your work with you**: Open “Versions and export” to export the prose as Markdown or TXT and save a full backup as JSON.

The screenshots use the isolated work “Letters from the Lighthouse · UI Demo” to show the current interface as it actually appears. The built-in works you can read are under “Home → Sample Works.”

<a id="section-f12c714325396bed"></a>
<a id="what-the-architecture-does-for-your-work"></a>

## What else StoryForge does to support your creative work

As a story grows longer, you need to find what you foreshadowed long ago. When a novel becomes a screenplay, conflicts and scenes need to be rearranged. Even a comic with beautiful art still needs the right reading order, dialogue, and continuity. StoryForge has built distinct production workflows for different products around these specific needs, all sharing a traceable, recoverable AI execution framework.

<details>
<summary>Show key design choices and practical benefits for each product</summary>

| Product | Key design features we implemented | Value to users |
|---|---|---|
| Long fiction | Source text, structured facts, layered summaries, and on-demand retrieval; post-chapter organization and analysis of downstream impact | Retrieve evidence from earlier chapters so new chapters carry forward characters, foreshadowing, and main and secondary plotlines; see what a revision affects |
| Nodes (preview) | Visual nodes are bound to formal Long fiction actions and share the work, memory, and candidate adoption workflow | Break generation into steps, combine intermediate outputs, and continue creating from an existing work |
| Short fiction | Dedicated length and chapter contracts, chapter-by-chapter confirmation, review backed by source evidence, and final manuscript checks | Take an idea to a short work with a manageable length, issues that can be pinpointed, and versions that can be exported |
| Screenplay | Freeze the source text and link facts and causal relationships, adaptation decisions, beats, scenes, and structured script text | Find the rationale for each cut or change and assess fidelity to the original separately from dramatic effect |
| Comics | Staged production from script to panels, visual character profiles, explicit reading order, and a separate lettering layer | Adjust story, visuals, and dialogue separately; redo an individual panel and check whether the whole page reads clearly |
| World Engine | Semantic snapshots with provenance, immutable world versions, and access tailored to each product’s needs | Reference the same world from multiple works and know exactly which version of the setting each production used |
| Interactive products (preview) | Separate rules, character knowledge, events, saves, and performance state | Give actions consequences that can be recorded, and give different players and branches independent experiences |

The sections below cover these mechanisms, where to access them, and their current limitations for each product. You can also go straight to [Harness architecture and the feedback loop for long-term consistency](#section-28fbf09dfe7c9c53) and verify the implementation against the source code and regression tests.

</details>

<a id="section-6c687a867b51f1f4"></a>
<a id="long-fiction-and-nodes"></a>

## Long fiction and nodes

<a id="section-8faf3df0b8a9d806"></a>

### Writing step by step, from setting to prose

![Long fiction step by step: setting navigation, volume and chapter structure, and editable outline](./website-docs/public/assets/current/en/longform-outline-current.png)

The long fiction workspace brings together the material you need to refer to throughout the writing process:

| Creative stage | Main tools | How they help authors |
|---|---|---|
| Ideas and research | Working backward from inspiration, project references, document parsing, research and retrieval library | Turn scattered ideas and references into a basis for later writing |
| World and setting | World origins, natural and cultural environments, historical timeline, world map, key locations | Manage the setting and spatial relationships within the work |
| Story and characters | Story design, main plot and subplots, character generation and profiles, relationship network, character-driven storytelling | Connect character motivations, conflicts and plot planning |
| Outlining and writing | Volume outlines, chapter outlines, detailed outlines, chapter editing, continuation, expansion, rewriting and polishing | Move between the overall plan and chapter-by-chapter writing, adjusting each as needed |
| Continuity management | Foreshadowing, fact library, state tables, inventory, story timeline, post-chapter review | Track established facts and changes to reduce omissions and contradictions in long fiction |
| Style and control | Style learning, writing rules, prompt library, context viewer, conversational AI copilot | Define your writing requirements and review and decide what goes into the AI and what comes out |
| Saving and recovery | Autosave, version history, full backups, local memory workspace | Preserve the work and the creative process for easy backup and continued writing |

<a id="section-924ef27efaf6d686"></a>

### Memory for long fiction: early clues stay grounded, later changes can be traced

**Build a four-layer reference system to maintain continuity across chapters.** The manuscript retains the original evidence; facts, character relationships, events, and main and side plots are tracked as structured state; chapter, volume, and work-wide summaries help locate information; and the retrieval index finds relevant passages. For generation tasks, Context Gateway checks the catalog first, reads details as needed, and records the sources actually used. Summaries and indexes are checked against fingerprints of the original text. If they are stale or missing, the original text can still be consulted.

For example, if an old object reappears in the second half of a work, the retrieval process can locate the earlier passage and read the original text to verify who held it, what was agreed, and when it appeared. Results are also filtered by work and by the chapter’s place in the timeline, reducing the risk of including material from another work or revealing later events too soon. The author can check which supporting passages were found and what is still missing.

**Set up a review and confirmation process for what happens after you finish writing a chapter.** Once the author has accepted the chapter text, the post-chapter review proposes changes to facts, character states, relationships, items, timelines, foreshadowing, and main and side storylines, among other things. The author then confirms the changes. Deviations in main and side storylines and changes to the setting are analyzed for their impact on future chapters: confirmed history remains unchanged, future plans that need adjustment are marked as pending, and the author decides how to revise them.

For example, if you reveal a secret early, you can check which outlines for upcoming chapters and which pieces of foreshadowing need adjusting, then address them one by one. Versions are checked when generating, modifying, and applying changes to the original. If the original text changes while confirmation is pending, the outdated candidate is blocked so it cannot overwrite your latest edits.

Implementation entry points: [Long fiction retrieval](./src/lib/context-gateway/narrative-retrieval.ts), [Post-chapter organization](./src/lib/ai/chapter-memory/run-chapter-memory.ts), and [Long fiction product contract and acceptance boundaries](./docs/products/LONGFORM-AND-NODE.md).

Long fiction has completed validation of the current core engineering pipeline and validation at scales of 100,000, 300,000, and 1,000,000 characters. This confirms that the data and retrieval pipelines have the technical foundation to scale. Actual literary quality, long-range consistency, and costs still depend on the work, the model, and the author’s review and editing. It does not mean “generate a high-quality million-character work in one click.”

<a id="section-2c8c7ee9ed5062ba"></a>

### Writing with nodes: Lay out your long fiction workflow on the canvas

Node mode lets you inspect, break down, and combine intermediate outputs: connect source materials, generation steps, and downstream processing, and check each step’s inputs and outputs. Official node actions are tied to the formal domain Skill for Long fiction and use the same work, context, and mechanism for explicitly accepting candidates. Developers extending nodes follow those same boundaries.

This architecture lets “Standard Steps” and “Freeform Orchestration” share capabilities: authors can build more granular workflows around characters, scenes, or chapters, and both entry points can reuse quality improvements to a formal generation action. Drafts from experimental nodes cannot be adopted directly into the official work.

This is a **preview**. Full interoperability between modes is still being tested. For everyday writing, start with step-by-step mode, then explore node-based workflows once you’re comfortable.

<a id="section-0fdaff4e29d42c06"></a>
<a id="short-fiction-screenplays-and-comics"></a>

## Short fiction, screenplays, and comics

Each of the three product types has its own entry under “New,” with its own structure for works and its own ways to review and export them.

<a id="section-8725d1357522a2ed"></a>
<a id="short-fiction-a-visible-route-to-completion"></a>

### Short fiction

Short fiction has a dedicated production workflow for standalone stories of **5,000–25,000 characters in 3–8 chapters**. It covers creative requirements, story design, chapter planning, manuscript writing, whole-story review, and targeted rewriting.

- **Make the length target a completion requirement.** Confirm the writing requirements and story design first, then generate, edit, and explicitly accept each chapter in turn. The completion check reads the actual length of the manuscript text and checks that the chapter cards and manuscript text are complete. It shows the difference from the target character count to help authors manage the length of their short fiction.
- **Tie editorial feedback to the original text.** Each issue comes with a chapter reference and evidence, and rewrites target specific chapters. The review record is linked to the content fingerprint of this manuscript. Review the manuscript again after changing the text so that an old report does not sign off on a new draft.
- **Keep a final draft ready to deliver.** Missing chapters, pending candidates, and unresolved serious issues block publication. Once the checks pass, a new frozen version of the work is added. You can keep that version intact while continuing to revise, and export in **Markdown, TXT, or JSON**.

For authors, the workspace continually answers three questions: Which chapter is still missing? What needs revising? Is this version finished? Implementation entry points: [Short fiction production and completion checks](./src/lib/short-novel/service.ts), [Independent AI execution pipeline](./src/lib/agent/run/short-novel-durable.ts).

<a id="section-9661902c51dc1677"></a>
<a id="screenplays-traceable-adaptation-structured-scenes"></a>

### Adapting a novel into a screenplay

Once you select a source from a local novel, the system freezes the content and scope of this adaptation, then organizes the original text into traceable facts, causal relationships, and adaptation decisions, progressing step by step to story beats, scene cards, and the full scene text.

- **Save adaptation choices as separate records.** Link key facts, character motivations, and causal relationships to the source text, and keep decisions about cuts and changes linked to the beats and scenes that follow. Authors can review the reasoning behind a character merger or an event cut before deciding whether to accept it.
- **Organize scenes in a structured screenplay.** Scene text uses an AST (abstract syntax tree) to represent screenplay blocks, with scene cards for managing action and dialogue. The format is validated by code, and the same structure can be exported as **Fountain, FDX, or a print version** for further screenwriting work.
- **Review fidelity and dramatic structure separately.** The source fidelity review and the dramatic structure review record issues separately. Revision patches specify the scene, the issue, and the expected version. Locked scenes must be unlocked first, and outdated revisions cannot be applied directly, so authors can improve one scene at a time while leaving the rest intact.

For example, when turning a novel’s inner monologue into a confrontation, the author can follow the mapping from source to scene to check that the information is still there, then review whether the action, conflict, and pacing work. Publication freezes the source, adaptation decisions, and scenes, so later edits to the novel won’t silently change an exported screenplay.

Implementation entry points: [Screenplay production and targeted revision](./src/lib/screenplay/production.ts), [Version archiving](./src/lib/screenplay/release.ts), and [Format rendering](./src/lib/screenplay/renderers.ts).

<a id="section-854f5bfea3f80f9a"></a>
<a id="comics-script-visual-assets-and-lettering-as-separate-layers"></a>

### Adapt a novel into a comic

Comics are produced in stages: first, the novel is adapted into a comic script with story beats, a page breakdown, and panels. Then the visual assets and lettering are created. This lets the author check whether the storyboard works for the story before paying for image generation.

- **Encode reading order in the data structure.** Pages and panels have stable identifiers, layouts, and an explicit reading sequence. They store shots, actions, dialogue, and links to sources. The system checks reading order and page and panel structure, then the narrative review checks pacing and how information is conveyed. Issues can be traced to a specific page or panel.
- **Create visual profiles for characters and scenes.** Characters, locations, and props have stable identities, traits, and selected reference materials. Image candidates record the provider, the request, and evidence of which reference images were actually transmitted. Authors can trace an image’s origin and select or generate a replacement for a panel whose image doesn’t fit.
- **Produce artwork and text in separate layers.** Image generation requests leave room for dialogue. Speech balloons, captions, and sound effects are rendered in a local SVG lettering layer, so text, fonts, and positions can be edited independently. A typo in the dialogue doesn’t require redrawing the whole panel. The checker flags text capacity, overlap, and boundary issues; authors still need to review whether the artwork is obscured.
- **Deliver storyboard and visual editions separately.** Each edition has its own completion checks. The visual edition also verifies the selected images and their actual binary content. Published editions retain strong references to image Blobs so that replacing an image in the draft doesn’t cause older editions to lose their media assets. Once the relevant checks pass, you can export to **PNG, WebP, CBZ, or PDF**.

**Current limits of image integration:** The built-in generic OpenAI-compatible image adapter currently sends only text and declares no support for reference images, a fixed seed, or inpainting. The system will flag these limitations. Mentioning a reference image in a prompt does not count as evidence that the image was sent. Visual production requires a separately configured image service or author-provided assets that meet the requirements. Keeping characters visually consistent still requires manual image selection and review.

Implementation entry points: [Comics production](./src/lib/comic/production.ts), [Media assets and generation evidence](./src/lib/comic/media-service.ts), [Local lettering](./src/lib/comic/renderers.ts), [Quality checks for both versions](./src/lib/comic/qa.ts).

The three products above now have complete end-to-end engineering workflows on the main branch. Evaluation of content quality and actual results across providers is ongoing. Consult the product workbench for the specific conditions under which each format applies.

<a id="section-584ea2621d0d15bb"></a>
<a id="worlds-and-interactive-products"></a>

## Worlds and interactive experiences

The World Engine brings settings, characters, relationships, and rules together in a world you can reference repeatedly. You can build a world from scratch or explicitly derive one from a work of long or short fiction. Once the world is sealed, interactive products use a fixed version of it.

```mermaid
flowchart LR
  A[Long fiction] -->|Author chooses to derive a world| W[World draft]
  B[Short fiction] -->|Author chooses to derive a world| W
  C[Build a world from scratch] --> W
  W -->|Confirm and seal| V[World version]
  V --> P[Configure in a specific product and start production]
  P --> R[Publish the work and play]
  N[Source fiction] --> S[Standalone screenplay adaptation]
  N --> M[Standalone comics adaptation]
```

The novel is a complete work in its own right; creating a derived world is an optional next step. Later changes to the original work will not automatically sync to the derived world, and game progress will not automatically rewrite the shared world.

<a id="section-599e54d004ec0116"></a>

### World engine: reliably reuse story assets

**We gave worlds their own identities, provenance records, and immutable versions.** When deriving a world from a novel, the app saves the scope of content chosen by the author, the work’s version, and a content fingerprint. When sealing a version, it collects only semantic content such as setting details, characters, and relationships. Each product manages its own images, finished screenplays, and game saves.

**Different products read world data according to their needs.** Tabletop role-playing needs rules and secrets, character chat needs characters and relationships, and a small town needs residents and locations. Each product declares what it must read, what it may read, and what it must not read, and freezes its source plan (SourcePlan) before production starts. It reads incrementally using `describe / search / read`, leaving a record of each read and a final source manifest (SourceManifest). These records link “what was planned for use” to “what was actually used.”

This lets an author publish a tabletop role-playing session using the first version of a world while continuing to edit the setting for the second version. Existing games still reference the first version, while another work can explicitly choose the new one. Developers can also integrate a new narrative product without letting it traverse the world engine’s internal database directly.

Implementation entry points: [world version read interface](./src/lib/context-gateway/world-release-client.ts) and [world engine contract](./docs/products/WORLD-ENGINE.md).

<a id="section-9e0336b565da6a87"></a>

### Interactive products: Build dedicated runtime mechanisms for different experiences

The following mechanisms are now implemented on the main branch. **All products are still in preview.** Acceptance progress is listed separately for the engineering structure and the full product experience.

| Product | Mechanics already implemented | What they enable and current limits |
|---|---|---|
| Tabletop role-playing / AI Keeper | Rule packs, dice rolls, and effect resolution; separate contexts for the Keeper, players, and NPCs; secrets filtered by recipient; event logs, checkpoints, and branches | Rulings are backed by evidence, characters act on information they can know, and play can resume after a pause. Mist Harbor has records of actual model-assisted production and playtesting; public online multiplayer has not been deployed |
| Character chat | Frozen character profiles and voice rules; scene objectives; categorized memories for promises, secrets, conflicts, and more; relationship states such as trust, closeness, wariness, and respect | Conversations can leave memories and relationship changes available for later use, and each session is saved separately. Long-term character behavior still needs ongoing validation |
| AI epilogue town | Schedules with six time slots, location opening hours, and movement rules; individual knowledge, conversation memories, and relationships for residents; light management gameplay, offline time catch-up, event replay, and checkpoints | Authors can see where characters live after the original ending, who they meet, and what happens. A 14-day replay has been validated; long-term model performance and the quality of non-test media assets are still being evaluated |
| Text adventure | Action prerequisites, inventory and resources, abilities and states, and quest objectives; checks based on thresholds, chance, or spending resources; effect and reward resolution | Getting a key, spending resources, or completing an objective can change which actions become available. The full experience continues to be validated work by work |
| AVG | Story beats tied to declarative presentation instructions; separate background, character, and audio layers; media reference validation and stage snapshots | Authors can link a line of dialogue to a character sprite, a background, and sound, and reconstruct the presentation state when restoring. Full audiovisual delivery still needs validation |
| Text-based open world | Regions and travel routes, resources and faction influence, character schedules, quest cards and templates, time progression, and propagation of regional changes | Exploration and quests can be tied to an evolving regional state. The full production workflow and quality of long-term play are still in development |

Take secrets in a tabletop role-playing session: the system distinguishes facts known to the game master from information the players have already learned, and organizes context for each recipient. State changes allowed by the rules are then written to the save through events. In the town, daily life unfolds according to residents’ schedules and the information available to them. These mechanisms give you a way to check why a character knows something and what changed as a result of an action.

Implementation entry points: [Tabletop RPG information boundaries](./src/lib/ttrpg/information-boundary.ts), [Character interaction](./src/lib/character-interaction/runtime.ts), [Town](./src/lib/ai-town/runtime.ts), [Text adventure](./src/lib/adventure/runtime.ts), [AVG presentation](./src/lib/avg/runtime.ts), and [Open world](./src/lib/open-world/runtime.ts).

<details>
<summary>View product entry points and maturity levels</summary>

| Product | Experience focus | Current stage |
|---|---|---|
| World Engine | Setting editing, independent world identities, explicit derivation by the author, sealed versions and queries | Live entry point; the engineering baseline for semantics and versioning is complete |
| Tabletop role-playing | Campaign creation, AI game mastering, rules adjudication, clues and saved games | Preview; try *Fog Harbor* first while validation of the full multiplayer experience continues |
| Character chat | Talk with established characters in a defined world setting, with separate conversations and branches | Preview; acceptance testing continues for long-term memory, character portrayal and the full experience |
| Epilogue AI Town | Let characters keep living and meeting after the original story ends, developing relationships and new stories | Preview; schedules, relationships, light management and recovery workflows are in place; long-term model performance and media asset quality are still being validated |
| Text adventure | Advance the plot, rules and endings through actions and choices | Preview; the full workflow is being validated on a title-by-title basis |
| AVG | Stage the story with text, backgrounds, character sprites and sound | Preview; validation of full audiovisual delivery continues |
| Text open world | Explore regions, characters and quests and advance the story in separate saved games | Preview; the full production and long-term play experience is still under development |

</details>

Online communities, trading and commercial services across all platforms remain future directions. See the [capability baseline](./docs/roadmap/CAPABILITY-BASELINE.md) for the latest status of each item; the [product catalog](./src/lib/product/product-catalog.ts) controls interface entry points and preview labels.

<a id="section-28fbf09dfe7c9c53"></a>
<a id="shared-execution-and-data-architecture"></a>

## Shared technical foundation

<a id="section-310adc02bc1ed6d4"></a>
<a id="independent-products-shared-governed-ai-execution"></a>

### Project Architecture: Independent Product with Shared Governed AI Execution Capabilities

Different products have their own domain services, chapters, scenes, pages and panels, or runtime state. **The Harness is the execution and validation system around model calls**: it records the task’s agreed terms, actual inputs, candidates, versions, checkpoints, and results, then links that evidence to the work’s data.

```mermaid
flowchart TB
  subgraph PRODUCTS["Product layer · Each product has its own domain services and owns its data"]
    L["Long fiction and nodes"]
    C["Short fiction, screenplays, comics, and motion comic assets"]
    W["World engine"]
    I["Tabletop role-playing, character chat, small towns, and text games"]
  end
  L & C & W & I --> H["Shared Harness · Formal AI tasks<br/>Skill + Run Contract · Budget · Version · Recovery"]
  H --> G["Context Gateway and memory<br/>Source registration · On-demand reads · Traceability to the original text"]
  H --> M["Model adapter<br/>Generate candidates · Return raw responses"]
  H --> A["Formal adoption into the creative work<br/>Author confirmation · Validation · adopt"]
  H -.-> E["Persistent run ledger<br/>Events · Checkpoints · Acceptance receipts"]
  G -->|"Read within scope"| D["Local data and files<br/>IndexedDB and storage for files and media assets<br/>PROJECT_TABLES governs the lifecycle"]
  A -->|"Transactional write and read-back"| D
  E --> D
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  class H,M,E engine
  class A author
  class G,D data
```

The arrows in the diagram indicate dependencies or data access; the modules below the Harness are not arranged in execution order. Long fiction and short fiction are authored independently and do not require the world engine. Interactive runs progress according to product commands and state machines, and each product owns its media assets and saved games. The execution order is illustrated below using the formal long fiction authoring workflow.

<a id="section-1c89ece64e99e282"></a>
<a id="how-harness-maintains-long-term-consistency"></a>

### How the harness maintains long-term consistency

**Long-term consistency depends on an ongoing cycle: the basis for decisions can be traced, changes are confirmed, and the next step reads the correct version.** Generating a chapter is just one run in that cycle. Cross-chapter memory, review, writeback, and planning ahead close the loop.

```mermaid
flowchart TB
  K["Confirmed material<br/>Source text, facts, states, and foreshadowing"]
  K --> R["1. Freeze the task and read as needed<br/>Record scope, time, version, and missing information"]
  R --> C["2. Generate and check the candidate<br/>Structure, information boundaries, and semantic review as needed"]
  C --> A["3. Author confirmation and version check<br/>Accept → Read back → Issue an acceptance receipt"]
  A --> P["4. Post-chapter consolidation and future impact<br/>Propose changes → Author confirms"]
  P -->|"Update material and indexes · For use in later chapters"| K
  R -. "Insufficient required evidence" .-> X["Pause or refuse to write back<br/>Retain evidence and await resolution"]
  A -. "The source or target is out of date" .-> X
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  classDef paused fill:#f7eaea,stroke:#b27a7a,color:#6a3030
  class R,C engine
  class A,P author
  class K data
  class X paused
```

Each formal run also has its own persistent ledger and checkpoints. Post-chapter organization and future revisions are handled by separate, bounded runs, each with its own version checks and confirmation. The loop shown in the diagram can span multiple writing sessions.

| Consistency issue | How the execution framework and domain mechanisms handle it | Evidence retained for the author |
|---|---|---|
| Early facts or foreshadowing are forgotten | Structured facts, layered summaries, and long-tail retrieval locate evidence, which is then checked against the original text; progress is blocked if required sources are insufficient | The context manifest records sources, content fingerprints, what was actually read, and what was missing |
| The wrong work is brought in, or later events become known too early | Sources are filtered by work or world scope and the task’s time boundary; information boundaries are also checked | Inspectable source scope and evidence of the boundaries |
| The author changes the setting during generation | Key context and the target revision are rechecked before adoption; old candidates are marked stale and cannot overwrite the target directly | The input versions bound to each candidate, the reason it became stale, and the original output |
| The write succeeds, but nothing carries it forward | After `adopt()`, the actual state is read back; post-chapter processing links memory, retrieval, and storylines, while the author handles candidates for future effects | Write-back events, post-state, links to subsequent runs, and acceptance receipts |
| Review findings lag behind the manuscript | An explicit consistency audit is bound to the prose hash; changes to the prose invalidate the old audit evidence | Recoverable audit candidates, sources used, and issue records |
| A refresh or interruption breaks the authoring workflow | Resume from a verified checkpoint and recheck versions; saved candidates can be reused, and external requests with unknown outcomes are not blindly resent | run / attempt / checkpoint and records of failure or completion |

For example, Chapter 8 establishes that only one person can hold a certain token, and Chapter 80 needs it again. Retrieval provides the original text and the confirmed holder, and the current task records that evidence. If you change who holds the token after a candidate is generated, the version check prevents you from accepting the old candidate as is. Once you accept the new chapter, the change in who holds the token is included in post-chapter processing and, after confirmation, becomes available for later chapters to read. This is an example of how the mechanism works; whether it can catch every implicit contradiction still depends on the quality of the review and the author’s judgment.

<a id="section-597666346ce43792"></a>
<a id="evidence-you-can-inspect"></a>

### What evidence can be checked

The architecture diagram shows how responsibilities are divided across the code, while regression tests verify specific commitments. The entry points below cover successful paths and failure cases. You can inspect and run them in the repository:

| Guarantee to verify | Source code or regression test |
|---|---|
| At 100,000, 300,000, and 1,000,000 characters, retrieve distant, intermediate, and nearby evidence while isolating future material and material from the wrong world | [Long fiction scale gate](./tests/regression/R-PHASE4-long-form-scale-gate.test.ts) |
| Stop when required evidence is missing; precise edit targeting must not fall back to truncating the text to a prefix | [Gateway execution and missing-evidence checks](./tests/regression/R-CTXG7-gateway-execution.test.ts) |
| After the prose or upstream setting details change, an old candidate cannot overwrite the author’s edits | [Prose adoption and versioning counterexamples](./tests/regression/R-HARNESS7-prose-generation-durable.test.ts) |
| Resume post-chapter candidate processing after an interruption; existing candidates do not require another model call | [Post-chapter organization and recovery](./tests/regression/R-HARNESS20-chapter-post-adoption-durable.test.ts) |
| Changes to the prose invalidate the consistency audit; do not retry automatically when the result is unknown | [Explicit consistency audit](./tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts) |
| Already-written history remains stable; upstream changes invalidate old plans for the future | [Boundaries of future evolution](./tests/regression/R-FUTURE1-continuous-evolution.test.ts) |

Implementation details: [Production prose run](./src/lib/agent/run/prose-generation-durable.ts), [Acceptance receipt structure](./src/lib/agent/run/verification-receipt.ts), [Architecture overview](./docs/ARCHITECTURE.md), [Quality standard for the durable execution framework](./docs/HARNESS-QUALITY-STANDARD.md).

**Scope of guarantees:** Deterministic code checks versions, scope, structure, state transitions, and write-back rules. Semantic review runs according to task settings or at the author's request; metaphors, subtext, unregistered foreshadowing, and literary effects still require the judgment of the model and the author. Scale tests use engineering fixtures and do not establish that an actual million-character novel achieves literary coherence. Recovery covers persisted state. Auxiliary or experimental entry points operate within their own registered boundaries and do not automatically have access to the full workflow shown in the diagram.

<a id="section-b3344a94fa0a17e0"></a>
<a id="models-storage-and-privacy"></a>

## Models and costs

StoryForge uses your own model service, and the provider charges the API fees. Open-source code and local data management do not mean that cloud generation is free.

| Connection method | Options available in Settings |
|---|---|
| Cloud text services | DeepSeek, Tongyi Qianwen, Doubao, MiniMax, Zhipu, Wenxin, Kimi, OpenAI, Claude, Gemini, and others |
| Aggregators and compatible APIs | Presets such as Poe, NVIDIA NIM, and ModelScope, plus a custom Base URL |
| Local models | Compatible local services such as Ollama and LM Studio |
| Subscription connection on this device | Codex app-server reuses the local ChatGPT sign-in for text and structured output; subscription limits still apply |
| Images and other media assets | Configure the appropriate provider in the specific product and verify it separately from text generation |

These are the current integration options. **Not every model has passed effectiveness tests for every product.** Model names, available quotas, and capabilities depend on your provider account. For the full settings implementation, see [AIConfigPanel](./src/components/settings/AIConfigPanel.tsx).

- **Prompts can be viewed and adjusted**: Use the prompt library, creative rules, and additional requirements to control the task.
- **Context is organized by task**: It is selected from sources such as the work’s setting, characters, outline, main text, and memory. You can inspect both the context and the run evidence.
- **Costs can be monitored**: Use usage statistics to track calls. Validate with a small task before increasing the length.
- **Local models depend on your device and the model’s capabilities**: You do not need to purchase any particular cloud service, but complex planning, structured output, and generation speed may vary.

<a id="section-b6e483e47b929ed0"></a>

## Backups and privacy

![Data management: full backup, manuscript export, and local workspace](./website-docs/public/assets/current/en/data-current.png)

| Data and actions | Storage location or destination |
|---|---|
| Works, setting material, and local saves | The browser’s IndexedDB for the current site address |
| Model API key | By default, kept only for the current browser session; written to localStorage only if you explicitly select “Remember on this device” |
| Cloud AI requests | The content needed for the current task is sent to the model service you configured |
| Local model requests | Sent to the local service address you configured |
| JSON backups and manuscript exports | Downloaded to the location you choose; exporting the manuscript is not a substitute for a full backup |
| Local memory workspace | A folder you authorize; manually review and confirm reads and writes in the interface |
| Optional GitHub Gist backup | The full project JSON is uploaded to your own private Gist; this is not end-to-end encrypted storage |

**Make a JSON backup after your first writing session.** In the long fiction workspace, open “Data Management → Export / Import → Export JSON”. Before changing computers, domains, or local ports, or clearing browser data, make sure the backup has been saved. The app’s autosave is not the same as cross-device sync.

For local folder setup and recovery, see the [Local memory workspace guide](./docs/MEMORY-WORKSPACE-GUIDE.md). For media assets such as comics, use the full export provided by the corresponding product and workspace. Backing up the text alone is not enough.

<a id="section-45a6d115fdfb29bf"></a>

## Frequently asked questions

**Do I need to know how to code to use it?**

You can open the online version directly. To run locally from source, you’ll need to install Node.js and run a few commands. Most creative work happens in the interface. Menus in older videos may differ from those in the current version; refer to “Your first creation” on this page.

**Why don’t I see the new features shown here after downloading the release?**

Please use the portable ZIP from the [latest release](https://github.com/yuanbw2025/storyforge/releases/latest) whenever possible. Older releases do not receive new features automatically. Each release is pinned to the commit it was published from. Later development is available in the latest source code on main. When sending feedback, please include the release version and commit ID.

**Why does the model connection fail, or why does generation fail even though the test succeeds?**

Check the API Key, account quota, Base URL, model access permissions, and context limits. For cross-origin issues, use a local proxy as directed on the Settings page. A connection test is not the same as an actual creative task. Read the error details first, correct the configuration, and then explicitly choose to continue.

**Why did my work disappear when I switched browsers?**

Local data is tied to a specific browser profile and site address. Data is not shared between `localhost` and `127.0.0.1` or across different ports. Return to the original address to view your data, and use a full backup to migrate it.

**Can I just write novels without using the world engine or the game features?**

Yes. Long fiction, short fiction, and both adaptation products work independently. Worlds and interactive routes are optional features.

**Will the AI automatically overwrite my manuscript or worldbuilding?**

The formal authoring workflow generates proposals first, which the author can edit, accept, or reject. Older proposals affected by changes to their sources are checked to see whether they are out of date. A full backup is still recommended before major changes.

**Can I use it commercially?**

The repository code is licensed under MIT. Model services, third-party assets, rights to the original work, and generated content are each subject to their own terms. The open-source code license does not replace permission to use the original work or assets.

<a id="section-b87573b8d1fb68c0"></a>
<a id="community-and-contributing"></a>

## Discussion and support

| Resource | Purpose |
|---|---|
| [Bilibili project video guide](https://www.bilibili.com/video/BV1q37j6QExh/) | An older video tutorial explaining the step-by-step writing process; use the current interface to find where these features are now |
| [Project introduction on Zhihu](https://zhuanlan.zhihu.com/p/2038714210188780594) | Overview of earlier features and the approach to writing |
| [Developer’s Zhihu profile](https://www.zhihu.com/people/dan-ran-xing-yuan-59) | Content about the project and its development |
| [Xuanxiang · Developer’s project homepage](https://yuanbw.vercel.app/) | Links to StoryForge and other works |
| **QQ discussion group: 1082374587** | Exchange tips, report problems, and share your work |
| [GitHub Issues](https://github.com/yuanbw2025/storyforge/issues) | Reproducible issues, feature requests, and suggestions for improvement |

When sending feedback, please include the version you’re using, your browser and operating system, the exact steps you took, and the expected and actual results. For model issues, you can also include the provider and model name. Before sharing screenshots or logs, remove API keys, private source text, and personal information. You’re also welcome to show excerpts of your work that you’re comfortable making public and how you used the app.

If you find this project helpful, feel free to **give it a star, share tutorials, file issues, or contribute**.

<a id="section-f5e8a3b9a264b434"></a>

## For developers

StoryForge uses React, TypeScript, Vite, Zustand, TipTap, and Dexie with IndexedDB. For formal AI tasks, Agent Skill, run contracts, and the durable Harness manage context, candidates, recovery, and author acceptance.

| Engineering entry point | Responsibility |
|---|---|
| `CONTEXT_SOURCES` + `assembleContext()` | Which registered sources the AI reads content from |
| `FIELD_REGISTRY` + `AdoptionSchema` + `adopt()` | How candidates are validated and accepted into the official work |
| `PROJECT_TABLES` | Data export, import, deletion, scope, and lifecycle |

The world stores only versionable semantic content. Tabletop campaigns, chats, and games reference frozen versions and each maintain their own media assets, publishing data, and runtime data. An individual game does not automatically rewrite the shared world.

```bash
npm run ci       # Registry, architecture, documentation, types, coverage, and production build
npm run ci:e2e   # Browser user journeys in an isolated snapshot
```

Build and preview separately:

```bash
npm run build
npm run preview
```

We welcome improvements to the product experience, model compatibility, regression tests, documentation, translations, and sample works. Before contributing, read [AGENTS.md](./AGENTS.md), the [Contribution Guide](./CONTRIBUTING.md), and the [Collaboration Workflow](./docs/COLLAB-WORKFLOW.md). Work on a separate branch and submit your changes via a PR.

<details>
<summary>Architecture, product contracts, and maintenance documentation</summary>

| Document | Purpose |
|---|---|
| [Project charter](./docs/PROJECT-MASTER-CHARTER.md) | Product relationships and long-term direction |
| [Capability baseline](./docs/roadmap/CAPABILITY-BASELINE.md) and [roadmap](./docs/roadmap/README.md) | Current implementation and next steps |
| [Architecture overview](./docs/ARCHITECTURE.md) | Code, data, and execution architecture |
| [Data governance](./docs/DATA-GOVERNANCE.md) | The three registries and the data lifecycle |
| [Harness standard](./docs/HARNESS-QUALITY-STANDARD.md) | Agents, candidates, recovery, and long-horizon context |
| [Engineering quality standard](./docs/ENGINEERING-QUALITY-STANDARD.md) | Testing, data, and release quality |
| [Product contracts](./docs/products/README.md) | Boundaries of each standalone product |
| [AI behavior inventory](./docs/AI-FUNCTIONS-MANUAL.generated.en.md) | Factual inventory of AI behavior generated from the code |
| [Documentation authority](./docs/DOCUMENT-AUTHORITY.md) | Current documents and historical archives |
| [Multilingual UI maintenance](./docs/guides/I18N.md) | Translation and maintenance rules |

</details>

<a id="section-16d1e3ccb1480727"></a>
<a id="star-history-and-support"></a>

## Favorites trend

[![StoryForge Star History](https://raw.githubusercontent.com/yuanbw2025/storyforge/readme-assets/storyforge-star-history.svg)](https://www.star-history.com/?repos=yuanbw2025%2Fstoryforge&type=date&legend=top-left)

The chart is generated from GitHub stargazer timestamps and updated every 15 minutes on the separate `readme-assets` branch. See [star-history.yml](./.github/workflows/star-history.yml) for maintenance details.

<a id="section-d24b0ae060826274"></a>

## Voluntary sponsorship

All StoryForge features and future updates are available on the same terms whether or not you sponsor the project. Sponsorship mainly helps cover the developer’s large language model subscriptions and project maintenance costs, and supports continued development.

Thank you for every bit of support. We hope StoryForge helps more people turn the ideas in their heads into finished works, and gives the worlds within those works a life of their own: to be read about, played in, created together, and continually evolved.

[View the StoryForge support QR code on Afdian (original Chinese card)](./docs/assets/support/afdian-aloneone.jpeg)

<a id="section-310c625425f014d8"></a>

## License

The code is licensed under the [MIT License](./LICENSE). Third-party models, assets, and outputs must comply with their respective licenses. For TTRPG SRD citations, see the [SRD licensing notes](./docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.md).
