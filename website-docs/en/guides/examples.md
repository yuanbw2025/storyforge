<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="built-in-works-and-examples" class="project-doc-anchor" aria-hidden="true"></span>Built-in works and examples {#内置作品与示例}

## <span id="try-an-example-step-by-step" class="project-doc-anchor" aria-hidden="true"></span><span id="follow-these-steps-to-get-started" class="project-doc-anchor" aria-hidden="true"></span>Follow these steps to get started {#第一次体验按这几步操作}

1. Open “Home → Example works”, choose a product type, then check whether the work needs a model. API-free examples don’t require you to enter a model key first. Signing in to the client by email for the first time is separate from configuring a model API.
2. To start reading, open the example. If the interface offers “Create a trial copy” or “Confirm start”, read the instructions before proceeding. Don’t assume every example will be copied to your library.
3. For an interactive work, play through a short stretch, save, exit, then continue from the same save. Check the clues you’ve collected and your location. Starting a separate journey is not the same as continuing a save.
4. To edit content, use a separate copy where permitted or create your own work. The example player is not a general-purpose editor. To transfer progress, use the full backup option.

You can start with Fog Harbor: The Bells of the Lost Tide, which requires no API. The tabletop role-playing adventure Fog Harbor: The Last Light features an AI Keeper, so you’ll need your own model connection. If an image fails to load, first check your network and the actual error message, keep your saved games, and don’t clear site data.


## <span id="movement-and-resources-in-bundled-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="movement-and-resource-checks-for-built-in-works" class="project-doc-anchor" aria-hidden="true"></span>Movement and resource checks for built-in works {#内置作品的移动与资源核对}

Movement in “Tide Marks” and “Aphelion” is based on actual elapsed time, so the per-frame cap no longer noticeably slows it down at low frame rates. Keyboard input, the touchscreen joystick, and click-to-move pathfinding still use the existing collision checks. Published assets for “Salt Ridge” are verified against their individual file hashes, and existing journeys stay on their original versions. If the game stutters or an asset error occurs, keep the save files and actual error details first; don’t clear browser data as a fix. Based on [#342](https://github.com/yuanbw2025/storyforge/pull/342) and [#375](https://github.com/yuanbw2025/storyforge/pull/375).


Open them from “Home → Example Works” or from the corresponding product’s library. The examples show what actual outputs look like and how to read and interact with them. They do not mean that every model can automatically produce the same results.

## <span id="fog-harbor-the-lost-tide-bells-雾港-失潮钟声" class="project-doc-anchor" aria-hidden="true"></span><span id="fog-harbor-bells-of-the-lost-tide" class="project-doc-anchor" aria-hidden="true"></span>Fog Harbor: Bells of the Lost Tide {#《雾港-失潮钟声》}

Two play modes are available: text adventure and AVG. Both are prewritten, built-in works and require no model API configuration. Once you explicitly start from the page, you enter a standalone experience with its own saves.

It has neither model-generated dialogue nor voice acting at runtime. Completing one built-in title does not mean the general-purpose text game editor is complete.

## <span id="fog-harbor-the-last-lamp-雾港-最后一盏灯" class="project-doc-anchor" aria-hidden="true"></span><span id="fog-harbor-the-last-light" class="project-doc-anchor" aria-hidden="true"></span>“Fog Harbor: The Last Light” {#《雾港-最后一盏灯》}

A preview for the tabletop role-playing community, featuring an AI Keeper, investigation, companions, secrets, and choices about the ending. The AI features require an available model service. Check your configuration and costs before entering.

The public online multiplayer service has not been deployed. Do not treat the work’s tabletop RPG workspace as a public multiplayer platform that is already live.

## <span id="salt-ridge-night-of-the-cutoff-盐脊-断流之夜" class="project-doc-anchor" aria-hidden="true"></span><span id="salt-ridge-the-night-the-flow-stopped" class="project-doc-anchor" aria-hidden="true"></span>Salt Ridge: The Night the Flow Stopped {#《盐脊-断流之夜》}

Go to “Text Open World → Try Salt Ridge: The Night the Flow Stopped First.” There’s no need to choose a workspace or configure a model. Starting for the first time creates a separate release and save file, so you can pick up where you left off later.

This open-world showcase is built into the main branch. It demonstrates exploration, quests, and endings using prepared content; it does not mean the general production workflow has passed all acceptance checks with real models and human reviewers. For your own work, follow the [text-based open-world production workflow](/en/features/interactive/open-world).

“The Tidebell Isles: The Last Light” is an unpublished demo kept locally by the author. The code for displaying and restoring it has been merged into the main branch, but the work itself, its images, and its save files are not automatically included with new installations and are not counted among the built-in works listed here. For other works in local development, see the [development log of pending merges](/en/updates/development-status).

## <span id="three-3d-narrative-games" class="project-doc-anchor" aria-hidden="true"></span>Three 3D narrative games {#三款-3d-叙事游戏}

Find “Built-in Narrative Games” on the player page for “Text-Based Open World.” You don’t need to create a workspace, configure an API, or install an external game engine first. The three games are not shown on the home page.

- **Tidemark: Between Two Sounds**: A standalone short story that takes about 4–5 minutes. Investigate the waterline, get the tools, and open the floodgates in order to carry out two rescue routes yourself.
- **Tidemark: The Last Light**: A ten-chapter seaside fantasy with a main storyline of at least 30,000 Chinese characters, at least 500 distinct lines of dialogue, and four endings.
- **Aphelion: Dock Seven**: A ten-chapter deep-space sci-fi story with a main storyline of at least 30,000 Chinese characters and at least 500 distinct lines of dialogue. Includes equipment puzzles, side paths, and four endings.

We recommend starting with “Between Two Sounds.” On desktop, use WASD or the arrow keys, click to move, or press E to interact with something nearby. On mobile, tap the on-screen buttons. Settings offers text exploration, lightweight visuals, and reading options. Standalone game content is prepared only when you explicitly start for the first time. You can continue after refreshing, and starting another journey or branching from a checkpoint keeps the original save. Use a full project backup to transfer your progress; browser data does not sync automatically across devices.

The main storyline follows the fixed plot bundled with the repository. There is no free-form dialogue with a model or character voice acting. Long fiction offers only optional procedural ambient audio, and short fiction has no audio yet. These works do not mean that general-purpose generation of text-based open worlds is complete. Download `main` with this update included or a later release; archives of older versions will not receive the new content automatically.

## <span id="the-last-letter-末班来信" class="project-doc-anchor" aria-hidden="true"></span><span id="the-last-letter" class="project-doc-anchor" aria-hidden="true"></span>“The Last Letter” {#《末班来信》}

Open the 50-second motion comic from “Comics → Works Library” or “Home → Sample Works → Comics”. You can watch it in full screen with sound and compare still frames. No API is required, and nothing is written to your works. The four existing page-based comics are still available to read page by page and download.

This is a preproduced demo and does not mean that the current product can automatically create animation of the same quality. For viewing instructions and limitations, see [Novel to Comics](/en/features/comic).

## <span id="creative-product-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="authoring-product-examples" class="project-doc-anchor" aria-hidden="true"></span>Authoring product examples {#创作产品示例}

The libraries for short fiction, screenplays, comics, and other works give you access to examples. As you read, look at how the finished work is structured, what criteria were used to review it, and what form it was delivered in. To make your own changes, use the separate practice copy provided in the interface or a work of your own, and first check which item is currently open.

Next: [Choose a product](/en/getting-started/choose-product) · [Get started in five minutes](/en/getting-started/quick-start).
