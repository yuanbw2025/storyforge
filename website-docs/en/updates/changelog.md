# Changelog

## 2026-12-15 · Local Agents operate projects through MCP

- **Connection and authorization**: a new [MCP walkthrough](/en/guides/local-agent-mcp), with actual Chinese/English screenshots, explains Codex/IDE configuration, separate library/workspace/settings/deletion grants, revocation and receipt recovery. An online authorization window has no fixed one-hour expiry; closing, revoking or switching accounts ends access (#991/#994).
- **Creation and import**: novels, nodes, worlds, adaptations and author-created interactive works follow native generation, review, adoption and readback. Original-to-adaptation creation, multi-JSON folder restoration and interruption recovery are documented. Bundled finished works are excluded by workspace identity.
- **Prose and saving**: chapter-order selection excludes future sources, and legacy retrieval distinguishes adjacent chapters. Character-save transaction and receipt wiring are fixed. See [writing/revision](/en/features/longform/writing), [imports](/en/guides/import) and [AI workflow](/en/guides/ai-workflow).
- **Upgrades and development**: mainline database v22/full-backup v20 boundaries are in [compatibility](/en/updates/compatibility). MCP fixes are merged; i18n is awaiting PR merge, while seated-companion/local follow-ups remain in [development records](/en/updates/development-status).

## 2026-12-13 · Project MCP and i18n development records

The [development record](/en/updates/development-status) now covers project MCP’s narrower creative scope, world/map and original/backup-restoration adapters, distinguishing its pushed state, the old branch’s dirty work and shared history. It also records local i18n follow-ups for panels, validation, task languages and built-in examples, plus a town-plan draft. These remain outside mainline and are not formal operating instructions. Mainline only adds traffic archives this round; existing guides and release facts are retained.

## 2026-12-11 · Qwen advisory and source environment

- **Model settings**: an actual `qwen-max` retirement-plan screenshot and steps for checking official dates, keeping the original preset, validating a replacement and switching task routes. The advisory does not replace author settings. See [instructions](/en/getting-started/model-config#qwen-retirement-plan) and mainline [#978](https://github.com/yuanbw2025/storyforge/pull/978).
- **Source installation**: after the build-dependency fix, specify Node 24.15.0 or a later 24.x patch and explain version checking/reinstalling dependencies. Installers/portable packages still launch directly. See [installation](/en/getting-started/install) and build fix [#982](https://github.com/yuanbw2025/storyforge/pull/982).
- **Development status**: [records](/en/updates/development-status) now cover town implementation, the project-MCP split and i18n/seated-companion follow-ups, distinguishing pushed, unpushed, uncommitted and shared history. Mainline synchronization and equivalent/zero-net changes are not counted again as features.

See [version compatibility](/en/updates/compatibility) for package coverage.

## 2026-12-07 · Updated branch development status

[Development status](/en/updates/development-status) records expanded external-MCP adapters for nodes, editors, character chat, adaptations and local/community operations, now marked pushed, clean and unmerged. It also records six uncommitted AI-town contract/routing drafts. Old commits, mainline synchronization, equivalent patches and uncommitted observations remain distinct rather than become newly released features. Mainline has only traffic archival changes this round; existing operating guides and release facts remain unchanged.

## 2026-12-05 · Whole-book drafts, login recovery and complete sources

- **Companion whole-book drafting**: an independent longform Agent conversation can turn one idea into settings, characters, volume/chapter/scene plans, prose and handoff memories. The adjustable default targets one million prose characters, 21 volumes and 334 chapters. A new illustrated walkthrough explains call estimates, pause/resume, preview, TXT export and whole-book adoption. See the [companion guide](/en/guides/assistant#one-click-book) (#963/#965).
- **Local login**: source ports, portable packages and desktop local runtimes share the current OS user's account cache; works and model settings remain separate by origin. Send-code controls, same-tab reload, signed-out state and cache failure recovery are improved. See [installation/login](/en/getting-started/install) (#939/#940/#956/#967).
- **Complete sources**: text requests, imports and domain execution no longer use software token-capacity rejection gates. Explicit consumption authorization, actual usage, sources and adoption remain checked. Volume/chapter/scene-outline preparation retains all written-chapter identities beyond the former 200-resource threshold. See [models](/en/getting-started/model-config), [imports](/en/guides/import) and [costs](/en/guides/token-cost) (#934/#936/#945).
- **Local Codex**: documented the explicit compatibility switch and source checks for existing global instructions, preserving request records and errors. See [connection steps](/en/getting-started/model-config#existing-codex-global-instructions) (#937).
- **Plugin author kit**: Chinese/English downloads and source digests match current sources. Continue with the [plugin development guide](/en/workshop/develop) (#949).

See [compatibility](/en/updates/compatibility) for released versions and [development status](/en/updates/development-status) for unmerged work.

## 2026-12-02 · Screenshots beside the interactive tutorials

Added 25 actual app screenshots to the [TTRPG](/en/guides/ttrpg-first-campaign), [text adventure](/en/guides/text-adventure-first-game) and [text open world](/en/guides/open-world-first-game) tutorials. Captions identify controls, sample states and expected results; full-size images open on click, with Chinese/English instructions synchronized. The source is main `ace5cebe`.

Actual UI operation also filled missing project enablement and Analyze starting points → Generate strict Brief → Save Brief revision steps. The world-to-TTRPG route now explains automatic draft creation. Corrected Mist Harbor: Tide Bells to AVG, kept built-in play distinct from authored production, and redacted the model endpoint domain.


## 2026-12-02 · Three complete interactive-game tutorials

Added dedicated walkthroughs for [TTRPG campaigns](/en/guides/ttrpg-first-campaign), [text adventures](/en/guides/text-adventure-first-game) and [text open worlds](/en/guides/open-world-first-game). Each follows a bounded sample objective through preparation, exact UI actions, review, player progress, recovery and revision.

TTRPG covers rules, seats, character creation, first adjudicated actions, continuation and the separate open preview. Text adventure covers source treatment, production artifacts, individual image review, main/alternate routes, formal packages and standalone web export. Text open world distinguishes pre-release independent calibration/graybox checks from post-release human dual-ending acceptance, then explains successor releases and old-save verification. Chinese and English navigation and feature-page links are synchronized; steps were checked against main `42bed2c7`.


## 2026-12-02 · Follow-up review of installation, backups and model settings

[Backup guidance](/en/guides/backup-restore) now consistently states database v16 / backup v20 and walks through restoring and inspecting a separate copy. Dated historical records remain. [Model configuration](/en/getting-started/model-config) explains fields, presets, routing, failure checks and the distinction between retired output settings and current service capacity.

[Installation/update](/en/getting-started/install) covers installers versus portable/source packages, checksums and Git updates that preserve local edits. Examples explain starts, saves and copies; privacy text corrects agreement reading and source-activity reporting. Current maturity appears before dated notes, AVG clarifies experiment admission, and plugin guides identify merged PR/main-checkout facts. Both languages were checked against actual main `b3676f7b` code and PR state.


## 2026-12-02 · Detailed panel walkthroughs and shared operations

Added [Home, tasks and covers](/en/guides/workspace), [companion/discussion/voice](/en/guides/assistant) and [post-chapter tools](/en/guides/longform-tools), covering state extraction, inventory history, timeline, cultivation, scene research, retrieval and saved-result verification.

Expanded longform preparation, prose, revision, character-driven planning, facts/foreshadowing, references, style, maps, nodes and disk synchronization. Creation and interactive guides now include page-specific actions, example inputs, checks and local recovery. AVG explains both preset paths, rules versus choice labels, asset binding and cue timing. Import/export, prompts, usage and feedback forms include operational steps.

Updated both languages and navigation, corrected community submission guidance, marked the discontinued group-bot guide as history, and explained knowledge-base sign-in and tutorial discovery.


## December 2, 2026 · Task-based operating tutorials

Added [tutorial directory](/en/guides/tutorials), [your first AVG](/en/guides/avg-first-game) and [AVG images/audio](/en/guides/avg-ai-media). AVG now explains world sealing, engineering presets, dialogue/rules/media, individual candidates, assembly/playtesting, saves/revision and closed experimental capabilities.

Short fiction, screenplay, comic, motion drama, TTRPG, character chat, town, longform, world engine, style and local memory gain actionable steps/result checks. Operating instructions precede retained dated updates. The directory connects existing node, text-game, import/export, model/candidate, backup, cost and plugin manuals. Drafts, candidates, formal works, previews, releases and saves remain distinct; preview/experimental entries are not claimed complete.


## 2026-12-02 · v4.0.12 stable release

- **Getting started**: Sign in with an email code or an existing community account. Reopen existing local works from the sign-in page and write offline after sign-in. Signing out or switching accounts does not delete works.
- **Generation and recovery**: Fix delayed prompt-panel loading. Old candidates retain their original text for reading and copying; generation requires explicitly starting a new task. Current candidates must pass integrity checks before editing.
- **Appearance and connections**: Add an independent green-landscape copy, migrate the retired brush theme to the standard green landscape, add Sonnet 4.5 retirement guidance, and update security dependencies.
- **Downloads and upgrades**: Windows, both Mac architectures, Android, Arch and portable packages are listed in [installation](/en/getting-started/install). See [compatibility](/en/updates/compatibility) for version, upgrade and signing details.

Pinned source: `b1fec6612a89024f98e651168248e5e108d8607d`. Downloads and full notes: [stable release](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12).

## Upcoming clients: email login

First use verifies an email to register or sign in. Login is remembered and offline writing remains available, with a recovery entry for existing local work. Login uploads no manuscripts or model settings; client activity is counted separately by account. Downloads and Git clones remain public, and older packages are unchanged. See [installation and login](/en/getting-started/install) and [privacy](/en/guides/privacy). Implementation: [e935fe0ec](https://github.com/yuanbw2025/storyforge/commit/e935fe0ec).


## December 1: Scene themes, long text and formal releases

- **Appearance:** unified Ember scene; restored Green original panorama with separate River mountains; completed Ink mountains; added Rainy study/Forest dawn, seven ink themes and Warm xuan Wenkai. First use defaults to Ember. Fourteen of 25 themes support 0–100% surface opacity, currently defaulting to 100% while retaining saved preferences. The two Warm xuan fonts are distinct. See [quick start](/en/getting-started/quick-start) (#885/#888/#890/#891/#894/#895/#896/#898/#899/#901/#902/#907).
- **Display boundaries:** transparent decoration retains toolbar text, overlays, home work images and formal game high-contrast surfaces (#900/#906). Resource overview, secondary-character introduction, author notes and notes gain safe Markdown without changing source/saving. See [world settings](/en/features/longform/worlds-maps), [prose](/en/features/longform/writing) (#904/#905).
- **Prose/desktop:** cancelling large paste before confirmation no longer causes an unhandled rejection. Diagnostic records retry transient file locks within bounds; withdrawal/new context invalidates old retries. See [troubleshooting](/en/guides/troubleshooting) (#892/#909).
- **Models/releases:** official legacy-Sonnet notices apply to exact targets without replacing saved connections (#910). See [compatibility](/en/updates/compatibility), [installation](/en/getting-started/install) for actual 4.0.10/4.0.11 times, fixed tags and upgrade scope.

Reviewed 26 mainline merges from successful baseline `335e634c` through `b074eb64`. #884/#903 only archive statistics; #887/#897 prepare versions; #889/#893/#908 correct engineering/baseline/current reading operations rather than adding product features. Existing product/release evidence was only read, not rerun. [Development records](/en/updates/development-status) preserve unmerged scope.


## November 29: History creation, power systems, imports and real persistence

- **History creation:** separate/joint overview/calendar drafting, current templates, new/supplemental/bridging events, selected-field refinement of original events/keywords, multiple recommendations → independent drafts → explicit formal creation, recovery and keyboard closing. See [planning/history](/en/features/longform/planning) (#803/#808/#811/#812/#817/#821/#823/#825/#830/#835/#837/#839/#842/#853).
- **Power systems:** choose the exact same-name rule record; field AI/whole-path planning produces candidates for explicit adoption, retaining stage identity/lifecycles. See [power/worlds](/en/features/longform/worlds-maps) (#784/#792/#798).
- **Import/reference:** bounded TXT/MD up to 512 MiB and complete-request automatic chunking; on-demand original chunks for shallow/deep reference analysis; XLSX projection, Word structure comparison and PDF cancellation; original chapters as a new work/new volume, retained/downloadable originals. See [import](/en/guides/import), [references](/en/features/longform/references) (#721/#724/#737/#769/#770/#777/#800/#801/#802/#844/#846/#848/#854/#857).
- **Actual persistence:** work info, rules, world/deity/resources, history, characters/relations, outlines/scenes/story arcs, power/cultivation, geography, multiworld, foreshadowing, state cards, notes and author notes show actual committed readback, retaining failed drafts for retry. Candidates separately show Saved, not adopted, with original click/composition barriers. See [backup/saving](/en/guides/backup-restore), [candidates](/en/guides/ai-workflow), [characters](/en/features/longform/character-driven), [foreshadowing](/en/features/longform/facts-foreshadowing) (relevant 050 save slices within #707–#793; #730/#773/#779).
- **Reading/prose:** safe Markdown expands to history, character/outline, work/rules and world candidates. Source buttons, first clicks and failed-save recovery retain original writers; dense input reduces index allocations. See [prose](/en/features/longform/writing) (#698/#699/#701/#702/#703/#712/#722/#725/#755/#810). Short-fiction same-revision refresh retains author drafts ([#759](/en/features/shortform)).
- **Independent World history/old data:** World-specific context, drafts, Runs, author generation, research/brainstorming and field adoption; exactly retired category trees use existing cleanup lifecycles. See [world engine](/en/features/world-engine), [backup](/en/guides/backup-restore) (#847/#860/#865/#866/#869/#870/#871).
- **Connections/templates/desktop:** new Kimi defaults/protocol and legacy-model notices, Volcano notices, partial genre-pack switch errors, bounded Windows diagnostic clock waits and one built-in 3D bridge-edge stall fix. See [models](/en/getting-started/model-config), [templates](/en/guides/using-prompts), [troubleshooting](/en/guides/troubleshooting) (#716/#735/#813/#867/#882).
- **Formal v4.0.9:** preserve #879's delivered release, install, feedback-inbox and original-file instructions. See [versions](/en/updates/compatibility) for fixed source and later changes without an invented next-release date.

This review covers all 137 mainline merges in `22764e67…2d342326`. Remaining capacity assertions, current read controls/save waits, strict typing, manuals/receipts, chunk budgets and engineering-check corrections are not additional product features; #717/#828 only archive statistics. Those product tests were not rerun here. Historical failures remain evidence; engineering results do not establish literary/device acceptance. See [development records](/en/updates/development-status) for new undelivered work.


## 2026-11-29 · v4.0.9 stable release

- **Feedback follow-up:** separately opt in when submitting, then open My feedback to see acknowledgment, investigation and verified repair versions. Offline catch-up, notice/read deduplication and stop-following are available. Old reports without consent are not automatically claimed. See [Bug reports](/en/feedback/bug).
- **Editing and recovery:** fixes include input-event capture, source-editor button access, candidate action preservation and repeated Worldview saves. AI output remains a candidate until explicit adoption.
- **Import and connections:** bounded large TXT/Markdown reads and recoverable chunk planning preserve the decoded input during processing; actual device resources and model budgets still apply. Official retired Ark models are identified without replacing existing author configuration.
- **Upgrade:** Windows, both Macs, Android, Arch x86_64 and portable targets are available. Save edits and export a backup before replacing the app; see [installation](/en/getting-started/install) and [compatibility](/en/updates/compatibility) for fixed source and format versions. Unconfirmed physical crash/interruption causes remain open.

## November 27, 2026 follow-up · AI covers, complete long content and Markdown persistence

- **Work covers:** generate one image from a prompt on a longform card, preview, then Use as cover. Recover returned images/saved responses locally; unknown outcomes are not automatically resent. See [planning](/en/features/longform/planning) for connection, sent materials and charges (#685).
- **Complete materials and automatic output:** remove shared per-source/role proportions, text/count quotas and additional fixed output caps. Unknown capacity no longer pretends to be 4k/8k; subsequent #695 removes old global/preset/per-call API output caps and remaining long-prose instruction/whole-chapter review limits, while content-length targets and real service limits remain. Node automatic output, Gateway reports and chat-response accounting recovery are updated. See [models](/en/getting-started/model-config), [nodes](/en/features/nodes), [chat](/en/features/interactive/character-chat), [review](/en/features/longform/continuity), [usage](/en/guides/token-cost) (#681/#695).
- **Reading and saving:** world-origin, humanity, world-engine, resource/story-core/power descriptions, relations, reference key points and Codex detailed descriptions/longtext support safe Markdown and source editing. First saves retain full whitespace; reference save failures keep editing open. Returning from precise comparison no longer lets a late old selection override a new one. Story-core/character/outline long candidates support Markdown, waiting for actual draft persistence before reading/adoption. See [settings](/en/features/longform/worlds-maps), [source reading](/en/guides/using-prompts) (#688/#692/#693/#694/#696).
- **Import and feedback:** reference import hints at same-original/same-name materials in the current work, rejecting stale confirmation after file/work changes. My feedback updates offline controls/notices immediately. See [import](/en/guides/import), [bug reports](/en/feedback/bug) (#689/#691).

This review covers 13 mainline merges in `0a447f38…27d3dffc`. #684/#687 maintain lazy impact/reference-baseline loading and receipts; #686 only changes platform undo/redo shortcut tests. They are not additional product capabilities. Database v16/backup v20 remain; [formal versions](/en/updates/compatibility) and [unmerged development](/en/updates/development-status) are checked separately.


## November 27, 2026 · Persistent inspiration templates and prose fixes

- **Reverse inspiration:** save separate single-/multiworld versions, parameters and temperature per work; follow defaults, fix versions, save-and-use, restore defaults and resolve unmatched text drafts. See [planning](/en/features/longform/planning), [templates](/en/guides/using-prompts) (#581 groundwork, #682 UI/request wiring).
- **Prose:** authors can keep the later duplicated portion before adoption; Markdown generation/continuation commits before session synchronization; long-chapter input reuses unchanged fragments. See [writing](/en/features/longform/writing) (#668/#671/#677).
- **Maps/review:** admit sources with registered empty evidence while rejecting missing/clipped content; consistency review retains the actual service-capacity snapshot. See [maps](/en/features/longform/worlds-maps), [continuity](/en/features/longform/continuity) (#670/#672).

Review covers 17 mainline merges from `965a53a0` through `9ec67ee7`. #665/#666/#667/#669/#673/#674/#676/#678/#680 align engineering types/tests/generated documentation; #679 archives traffic, not extra product capabilities. See [compatibility](/en/updates/compatibility) and [development](/en/updates/development-status) for releases/unmerged work.

## November 25, 2026 · Prose editing, complete material and import review

- **Prose editing:** independent longform gains Markdown preview/source; new empty chapters default to preview and existing chapters retain rich text. Markdown modes share undo history, large pastes require confirmation, committed external prose synchronizes and selection AI still requires adoption. See [writing](/en/features/longform/writing) (#591/#603/#609/#612/#620). #594 is prototype groundwork and #616 path evidence, not additional complete products.
- **Export/nodes:** actual Markdown serialization retains prose/lists and safe-format boundaries; prose nodes can open a verified chapter in the same work. See [export](/en/guides/export), [nodes](/en/features/nodes) (#593/#599).
- **Prose/post-chapter:** length intent, improving revisions, best drafts and unknown requests are retained. Organization/memory use V2 with full states/reconciliations/citations. See [writing](/en/features/longform/writing), [continuity](/en/features/longform/continuity) (#592/#595/#597/#598).
- **Recall:** interleave matching chapters' best fragments, prefer later chapters on ties and retain source/world/future-chapter checks. See [memory](/en/features/memory-workspace) (#600/#601).
- **Planning/copilots:** outlines, whole-volume planning/replanning, characters, story arcs/core, inspiration, rules and state evolution separate accounting forecasts from dispatch caps, preserving explicit author/template/Skill constraints. See [planning](/en/features/longform/planning), [characters](/en/features/longform/character-driven), [usage](/en/guides/token-cost) (#602/#604–#608/#611/#614/#632).
- **World/comparison:** worldview candidates provide exact change navigation, full copying and editor location. Expansion/maps freeze actual routed creative capacity; incomplete sources stop dispatch. Queries retain Provider boundaries and timeline regeneration uses registered output without an extra small cap. See [settings](/en/features/longform/worlds-maps), [facts](/en/features/longform/facts-foreshadowing) (#525/#610/#613/#643/#647/#649/#650).
- **Import:** absent text layers retain originals explicitly; CSV offers read-only grid previews. Chapter/character and same-category/world-group codex names show review hints while retaining write rules; parsing uses real request capacity. See [imports](/en/guides/import) (#617/#619/#624/#625/#628/#629/#633/#637/#644/#648).
- **Creation products:** short fiction retains full long fields/findings; screenplay/comic/motion-preproduction input follows evidenced capacity. Comic, motion, AVG, text-adventure and open-world workspaces are more compact; the last two add local title filtering. See [short fiction](/en/features/shortform), [screenplay](/en/features/screenplay), [comic](/en/features/comic), [motion](/en/features/motion-drama), [AVG](/en/features/interactive/avg), [adventure](/en/features/interactive/text-adventure), [open world](/en/features/interactive/open-world) (#585–#588/#590/#596/#627/#630/#631).
- **Runtime/voice:** character dialogue, town directors and text games use their own capacity/frozen rules. TTRPG semantic intent/clarification retains tails; read-aloud no longer silently clips text, while actual TTS/resource limits remain. See [chat](/en/features/interactive/character-chat), [AI town](/en/features/interactive/ai-town), [TTRPG](/en/features/interactive/ttrpg) (#636/#638/#639/#641/#642/#645).
- **Large-task recovery:** capable native bridges assemble one complete POST; large revision checkpoints reference verified complete artifacts. Required compression output follows actual overage. See [AI recovery](/en/guides/ai-workflow), [backup](/en/guides/backup-restore), [models](/en/getting-started/model-config) (#615/#618/#621/#622).

Review covers `77d1b1c7` through `a6362b7e`. #589/#623 archive traffic; #626/#640 and #653–#663 adjust tests/receipts/check expectations. #651 updates release notes; #652 removes unreachable legacy code/registers independent contract entries, not new products. See [development](/en/updates/development-status) for the actual #646 entity-wiring gap/remaining037 scope, and [compatibility](/en/updates/compatibility) for formal versions.

## November 23, 2026 · Complete content, setting length and shortform layout

- **Long content:** applicable paths retain complete returned responses, author edits, plans and structured-candidate tails without old shared content/count caps. Explicit finite budgets, identity/reference/stale checks and no resend of unknown requests remain. See [models](/en/getting-started/model-config), [planning](/en/features/longform/planning) (#565/#566/#569/#573).
- **Setting fields:** complete sources, length intent, actual counting, improving revisions and best-draft recovery/explicit adoption. See [settings/maps](/en/features/longform/worlds-maps) (#570 foundation, #578 product delivery).
- **Entries/TTRPG:** full-source extraction uses V2 with evidence-based splitting and no reload redispatch; intent originals retain their tails while semantic follow-ups remain unmerged. See [imports](/en/guides/import), [TTRPG](/en/features/interactive/ttrpg) (#567/#571, not #574).
- **Backups/world compilation:** remove default long-JSON/checkpoint/compilation content caps while retaining explicit caller limits, atomic import, real resource failures and separate sharing rules. Formats are unchanged. See [backups](/en/guides/backup-restore), [world engine](/en/features/world-engine) (#572/#575).
- **UI:** compact shortform header editing/tabs/secondary pages/chapter dropdown; compact AI-town library search/authoring/mobile forms and writing-first screenplay with expandable version/export tools; retire reliability scoring while retaining old local records and Bug/Feature feedback. See [shortform](/en/features/shortform), [troubleshooting](/en/guides/troubleshooting), [AI town](/en/features/interactive/ai-town) , [screenplay](/en/features/screenplay) (#579/#580/#582/#583). #576/#577 align save acceptance with whole-area leave/source editing, not additional features.

Review covers `cafb4359…e91a0955`; #564/#568 only archive traffic. See [compatibility](/en/updates/compatibility) and [development](/en/updates/development-status) for formal versions and unfinished scope.

## November 21, 2026 · Save/read workflows, preparation and reference analysis

- **Saving/reading:** five natural fields confirm committed local saves/readback and provide safe Markdown, view/copy source and explicit editing; state conflicts retain author decisions. See [natural fields](/en/features/longform/worlds-maps) (#510/#511/#515).
- **Preparation/story core:** organization/comparison/deepening/positioning run independently with action-specific templates; seven story-core fields use active author templates without hidden appended methods. See [planning](/en/features/longform/planning), [prompts](/en/guides/using-prompts) (#526/#531/#556).
- **References:** retain complete sources/later evidence, layer against actual service capacity and preserve checkpoints/raw responses. Final behavior uses built-in code methods; intermediate reference-template entries were withdrawn. See [references](/en/features/longform/references) (#521/#534/#536/#558).
- **Maps/town:** procedural styles support independently selected reference-image connections and explicit enhancement adoption; isolated local caches require separate base-map packages for transfer. Town hydration preserves newly loaded source selection. See [maps](/en/features/longform/worlds-maps), [town](/en/features/interactive/ai-town) (#507/#517/#519).
- **Entries/feedback:** narrower sidebar, retired duplicate humanity history, clearer example link and hidden ordinary developer tools; feedback follow-up and independent draft/unknown-request recovery; Ember materials. See [planning](/en/features/longform/planning), [troubleshooting](/en/guides/troubleshooting), [bugs](/en/feedback/bug) (#527/#532/#535/#539/#540/#545/#550/#559/#560).
- **Release/foundations:** released v4.0.8 adds Arch desktop; v4.0.9 remains pending. Mainline cover foundations use database v16/backup v20. Import preflight, target conflicts, history-author APIs and backup review contracts are foundations only. See [installation](/en/getting-started/install), [backups](/en/guides/backup-restore), [compatibility](/en/updates/compatibility), [development](/en/updates/development-status) (#508/#538/#543/#561/#562).

Review covers `1040c4b6…b4f8bff0`. Release sharding, strict types, capacity fixtures, manual initialization and measurement receipts are not additional product features (#509/#512/#514/#516/#520/#522/#523/#524/#530/#533/#537/#542/#548/#552/#554/#555/#557).

## 2026-11-20 · Feedback progress

- Opt in per report and use “My feedback” to view acknowledgment, investigation, merge awaiting release, and verified repair versions. Notices are deduplicated, with explicit read receipts, offline catch-up, and withdrawal. See [Bug report](/en/feedback/bug) for use and retention limits; source: [#545](https://github.com/yuanbw2025/storyforge/pull/545).

## November 19, 2026 · Optional world-map art enhancement

- Sketch, illustrated, and continuous-painting maps can use their native rendering directly or request an enhancement candidate through a reference-image connection. Image and writing connections can be selected separately; text-only, vision-only, and text-to-image-only connections cannot repaint the map.
- Compare the candidate with the original before choosing to use it. Labels, settlements, rivers, roads, and layer filters remain program-controlled. Enhancement is composited within the original terrain footprints; model details still require review.
- Adopted enhancements can be restored locally. Terrain changes suspend the old image, while renaming places does not require repainting. Export a separate paint package for backup or another device. Failed saves retain the current image; stopping the wait or receiving an API failure never resends automatically. See [world maps](/en/features/longform/worlds-maps), based on the [feature commit](https://github.com/yuanbw2025/storyforge/commit/8ef1cbe03).

## November 19, 2026 · Maps, model capacity and longform editing

- **Maps:** Sketch, Illustrated and Continuous painting atlas styles, 18 layers, label sizes and current-style PNG exports; painted images require separate base-map packages. Shared coastline seams are fixed. See [maps](/en/features/longform/worlds-maps) (#493/#495/#501).
- **Models/retrieval:** discover selected-connection capacity with shared preview/dispatch allocations; maintain work-local indexes automatically and place embeddings in advanced options; freeze routing before typed extraction. See [models](/en/getting-started/model-config), [retrieval](/en/features/memory-workspace), [imports](/en/guides/import) (#472/#478/#503/#502).
- **Longform:** organized library cards and existing manual covers; compact world-setting layouts and resizable fields preserve saving/candidate paths; work-status compression rejection and inventory/timeline adoption stalls are fixed. See [planning](/en/features/longform/planning), [continuity](/en/features/longform/continuity) (#480/#504/#505/#485/#498).
- **Sources/interactive products:** import real chapter headings and prefaces; comic titles no longer overlap; compact TTRPG/world editors prioritize content; constrained deletion supports TTRPG/AVG and unexecuted adventure drafts. See [imports](/en/guides/import), [comics](/en/features/comic), [TTRPG](/en/features/interactive/ttrpg), [worlds](/en/features/world-engine), [AVG](/en/features/interactive/avg), [adventures](/en/features/interactive/text-adventure) (#479/#473/#475/#482/#466).
- **Settings/feedback:** compact themes, routing, provider and six-role layouts; clearer AI modes; optional agreement footer; screenshot feedback drafts/explicit retries and Linux abnormal-exit diagnostics. See [installation](/en/getting-started/install), [models](/en/getting-started/model-config), [troubleshooting](/en/guides/troubleshooting) (#467–#471/#494/#488/#476/#487).
- **Data/preparation:** cover storage foundations bring mainline to database v15/backup v19. Complete AI covers and Markdown editing remain unfinished. Arch desktop packaging is in v4.0.8 preparation; v4.0.7 remains the formal release. See [backups](/en/guides/backup-restore), [compatibility](/en/updates/compatibility), [development](/en/updates/development-status) (#492/#489/#496).

Review covers `6b8e1e42…a06d83ba`. Release fixtures, dated measurement receipts and traffic archives are not counted as user features (#477/#481/#491/#497/#498/#499).

## November 17, 2026 · Historical deletion feedback and folder permissions

- Historical event and keyword deletion waits for storage completion. Failures show an error and retain the original record for retry in the same panel. See [world and history planning](/en/features/longform/planning), based on [#463](https://github.com/yuanbw2025/storyforge/pull/463).
- Desktop folder requests add author confirmation; protected locations allow reselection or cancellation. See [troubleshooting](/en/guides/troubleshooting) and [compatibility](/en/updates/compatibility) for steps and pending client delivery, based on [#462](https://github.com/yuanbw2025/storyforge/pull/462).
- The website supports finding existing issues, reading comments and explicitly choosing a target for additional evidence. See the [feedback center](/en/feedback/). This review rechecked delivered [#460](https://github.com/yuanbw2025/storyforge/pull/460); new submissions and attachments remain available. Unmerged local work is listed in [development status](/en/updates/development-status).

## 2026-11-16 · Website feedback follow-ups

- Feedback now supports searching existing issues, reading issue text and comments, explicitly appending evidence and opening receipts. Creation and attachments remain available. Request IDs prevent duplicate writes; check the issue after an unknown outcome. GitHub identity and management permissions remain on GitHub. See the [feedback center](/en/feedback/) for steps and Agent API details.

## November 15, 2026 · v4.0.7 downloads and source startup checks

- v4.0.7 was published on November 13. The installation guide now lists current Windows, Mac and Android filenames and upgrade steps. See [compatibility](/en/updates/compatibility) for database v14, backup v18 and the fixed source revision.
- On Windows, use `git clone -c core.longpaths=true` to enable repository long paths before checkout. If key configuration or entry files are missing, `npm run dev` stops and lists them. Retain the original folder and local edits, then download into a new short-path directory. Complete source ZIPs require no `.git`. See [installation](/en/getting-started/install), based on [#448](https://github.com/yuanbw2025/storyforge/pull/448).
- This review covers `ff30400a` through `7ccc1d10`. #447/#449 adjust release regression checks; #450/#451 archive traffic. They are not additional product capabilities. See [development status](/en/updates/development-status) for retained local branches.

## November 13, 2026 · Adoption, backup and interactive recovery repairs

- Local-file synchronization checks actual content and retains external bytes before writing back. Bundled examples cover low-frame-rate movement and resource checks. See [workspace](/en/features/memory-workspace), [examples](/en/guides/examples) and [import](/en/guides/import).
- Longform/nodes: saved detailed-outline and character adoption, no repeated outline appends during reconciliation, immediate isolation of old revision actions on chapter switches, and safe zero-width search through emoji. See [writing](/en/features/longform/writing), [continuity](/en/features/longform/continuity), [nodes](/en/features/nodes).
- Data/world sources: strict backup import, forward-parent recovery, same-name workspace snapshot isolation and visible automatic-backup failures. Reference parsing restores original attempts and requires author adoption; world sources and disabled material follow their actual intended use. See [backup](/en/guides/backup-restore), [references](/en/features/longform/references), [world engine](/en/features/world-engine).
- Comics/motion drama: damaged-image decoding checks, repeated visual review after substantive setting edits, complete shot-prompt coverage, concurrent episode protection and frozen reference-package validation. See [comics](/en/features/comic), [motion drama](/en/features/motion-drama).
- Interactive production/runtime: saved chat images can complete verification; long replies and late memories retain original saves. Protagonist/NPC target/ending-count checks, continuation ownership, pause recovery and observed usage are preserved. See [open world](/en/features/interactive/open-world), [character chat](/en/features/interactive/character-chat), [TTRPG](/en/features/interactive/ttrpg), [text adventure](/en/features/interactive/text-adventure).
- Guides also cover Fountain dialogue export, AVG checkpoint saving, world-draft switching, late model catalogs and measured versus estimated usage. Data formats are in [compatibility](/en/updates/compatibility), with uncommitted integration residues in [development status](/en/updates/development-status).

This review follows actual product changes in main `66dc20d7…c101170c`; each guide links its merged PRs and historical text remains.





## November 11, 2026 · Outline review, batch details and optional diagnostics

[PR #303](https://github.com/yuanbw2025/storyforge/pull/303) merged as `5420f854`. Outline diagnosis displays empty-response, invalid-report and call errors while retaining raw responses. Selective rewriting checks the real source, preview and final patch, preserving unselected content verbatim. See [outlines and prose](/en/features/longform/writing).

[PR #301](https://github.com/yuanbw2025/storyforge/pull/301) merged as `bc18dc84`, integrating history-bound deletion protection, explicit batch-outline adoption, desktop model connections, new Doubao defaults/retirement notices and the empty-save TTRPG selection-loop repair. General settings add an optional recent-operation trace that defaults to off. See [troubleshooting](/en/guides/troubleshooting) for preview, controls and basic-summary fallback. Formal installers and pending branches are tracked in [compatibility](/en/updates/compatibility) and [development status](/en/updates/development-status).

## November 10, 2026 · Community submissions and quality repairs

Community sharing [#234](https://github.com/yuanbw2025/storyforge/pull/234) merged as `b1a4bf65`. Select novel or existing work-analysis content, inspect the exact public preview, confirm rights and submit. See [sharing steps](/en/features/longform/references#sharing-novels-and-book-analysis-publicly) for review status, withdrawal and appeals.

[#255](https://github.com/yuanbw2025/storyforge/pull/255) and [#256](https://github.com/yuanbw2025/storyforge/pull/256) merged as `924d3f37` and `79e30c69`. They add interrupted-save/adoption recovery, node field versions, failed comic/motion-drama tasks, root-level chapter exports and deletion protection after cancelling backup. Open-world production from a novel first derives and seals a world draft. TTRPG room cancellation/timeouts, embedding-response validation, duplicate history-generation prevention, map zoom precision and preservation of newer feedback edits are also updated. Product guides cover the workflows. See [development status](/en/updates/development-status) for pending follow-ups.

## November 3, 2026 · Formal release and continuity evidence

- Formal v4.0.5 was published on October 30, including editing recovery, chapter instructions, model configuration and merged product updates. See [compatibility](/en/updates/compatibility) for downloads, fixed source and data formats. Export a complete backup before updating in the original data environment.
- [PR #246](https://github.com/yuanbw2025/storyforge/pull/246) merged November 2 as `501e8548`: source reads bind frozen identities, continuity reports reject overlapping repeated quotes as unique evidence, and two regression checks are strengthened. See [continuity](/en/features/longform/continuity).
- Further quality repairs, community sharing, empty TTRPG sessions and model-default branches remain unmerged; see [development status](/en/updates/development-status). Dependencies and equivalent patches are deduplicated rather than counted as separate features.

## October 30, 2026 · Longform save acknowledgement and recovery

- [PR #215](https://github.com/yuanbw2025/storyforge/pull/215) merged as `f73623b1`. Check saving indicators when editing work details, characters, settings and outlines; failed saves retain input for explicit retry. Save prose candidates before reload; formal prose still requires adoption. See [planning](/en/features/longform/planning) and [continuity](/en/features/longform/continuity).
- Post-chapter review retains raw responses and saved selections. A selection-save failure pauses writes; unchecked rows are not written. Interrupted startup resource loading has one bounded recovery, with explicit reload for persistent failure. See [troubleshooting](/en/guides/troubleshooting).
- [PR #231](https://github.com/yuanbw2025/storyforge/pull/231) merged as `33789191`: malformed encyclopedia names/previews no longer block chapter entry; original records remain unchanged. See the [prose guide](/en/features/longform/writing).
- v4.0.5 preparation #228 is merged; the public stable release remains v4.0.4. See [compatibility](/en/updates/compatibility). Pending community sharing, history-bound deletion protection and first-round quality repairs are recorded in [development status](/en/updates/development-status).




## October 28, 2026 · Longform recovery and interactive-production instructions

- Chapter generation/continuation accepts instructions before starting; cancellation retains input without a request. Malformed story stages preserve originals and provide explicit backup, inspection, and repair saving. See [prose and story-stage recovery](/en/features/longform/writing), from [#209](https://github.com/yuanbw2025/storyforge/pull/209) and [#226](https://github.com/yuanbw2025/storyforge/pull/226).
- Text-adventure navigation retains the workspace and isolates stale reads. Custom model IDs remain saved, with official-service output limits and streaming usage passed according to support. See [text adventure](/en/features/interactive/text-adventure) and [model configuration](/en/getting-started/model-config), from [#208](https://github.com/yuanbw2025/storyforge/pull/208) and [#217](https://github.com/yuanbw2025/storyforge/pull/217).
- Open TTRPG adds trial, session-recovery, and narration-preview instructions; character chat covers three-track production, original-image confirmation, and save-image recovery; AVG covers images, per-line voice, local processing, and prototype acceptance. All remain previews. See [TTRPG](/en/features/interactive/ttrpg), [character chat](/en/features/interactive/character-chat), and [AVG](/en/features/interactive/avg), from [#196](https://github.com/yuanbw2025/storyforge/pull/196), [#172](https://github.com/yuanbw2025/storyforge/pull/172), and [#219](https://github.com/yuanbw2025/storyforge/pull/219).
- [Backup instructions](/en/guides/backup-restore) now reflect main's database v13 and backup v17 while retaining strict older-format validation. See [compatibility](/en/updates/compatibility) for formal versions and release preparation. [Development status](/en/updates/development-status) re-enumerates all existing branches/worktrees, separating merged chains, candidate release work, and pending longform repairs.

## 2026-10-27 · Step-mode stability development build

Malformed state fields can be located and repaired individually while preserving their original records. Prose candidates gain separate draft saving and a navigation save barrier, allowing reload before adoption. See [continuity and recovery](/en/features/longform/continuity#recovering-malformed-state-fields). This work remains in unmerged [PR #215](https://github.com/yuanbw2025/storyforge/pull/215); see [development status](/en/updates/development-status) for validation and release progress.

Also fixes narrow-screen toolbar occlusion of candidate saving and rejects sparse arrays that serialize into malformed state fields.

## October 26, 2026 · Open-world production and repair integration

The workspace checks progress and blockers across game content, product systems, and media. Open and explicitly review each image before passing publication quality checks. Partial repair creates a child build while preserving older releases and saves. Players can use More → Read local experience records to inspect and explicitly export local feedback. See the [open-world guide](/en/features/interactive/open-world#three-track-production-image-review-and-partial-repair). Source: [PR #134](https://github.com/yuanbw2025/storyforge/pull/134). General production still requires independent-model calibration and two human-played endings.

## October 26, 2026 · Character-candidate editing and knowledge-base review

Invalid or unsaved edits to supplementation or lifecycle candidates now show a reason and block adoption; correct the text to continue with the original candidate. Native error reporting avoids requeuing the same historical occurrence while retaining independent new failures. See [candidate editing](/en/features/longform/character-driven#when-an-edited-character-candidate-cannot-be-adopted) and [troubleshooting](/en/guides/troubleshooting). Source: [PR #201](https://github.com/yuanbw2025/storyforge/pull/201). [Development status](/en/updates/development-status) records the full local branch/worktree review and deduplication.

## October 25, 2026 · Narrative-world engineering preview

The local experimental preview adds narrative annotations, resumable compilation and sealing, original-evidence queries by time and character perspective, and change-impact checklists. Enhanced entries remain hidden by default, with coverage gaps and review items explicit. Semantic impact quality, scale performance, and human revision benefits still require acceptance. See [world-engine steps](/en/features/world-engine#local-experimental-narrative-world-preview). Source: [PR #197](https://github.com/yuanbw2025/storyforge/pull/197).

## October 24, 2026 · Retrying failed module loads

For module or CSS resource-load failures, Retry on the error page saves edits before reloading. If saving fails, the page remains open with a recovery message. See [recovery steps](/en/guides/troubleshooting#retrying-a-failed-module-load). Source: [PR #195](https://github.com/yuanbw2025/storyforge/pull/195).

## October 23, 2026 · Saving and restoring large run contracts

With larger run inputs, valid run contracts can be saved and revised in full, then read after a reload or complete-backup restoration, without being rejected by a smaller event-record limit. Oversized records still fail explicitly. Context snapshots are never truncated; model-call budgets, candidate adoption, permissions and freshness checks remain unchanged. Preserve the original work and backup after a capacity error rather than deleting contract fields. Evidence: [PR #185](https://github.com/yuanbw2025/storyforge/pull/185). See [backup and recovery](/en/guides/backup-restore).

## October 22, 2026 · Outline recovery and style statistics instructions

Added [checks and retry steps after detailed-outline interruption](/en/features/longform/writing#continuing-after-detailed-outline-generation-stops) and [the meaning of missing style statistics and how edits save](/en/features/longform/style-learning#when-sample-statistics-show-not-recorded). The [development record](/en/updates/development-status) now covers the complete branch/worktree review, separating merged changes, draft PRs, local unpushed commits, and uncommitted development.

## October 21, 2026 · Detailed outlines, style profiles and scene editing

- Chunked chapter-outline generation retains the complete predecessor candidate snapshot, fixing interruption when truncated evidence lacked an exact snapshot. After handling an error, explicitly retry from the original entry.
- Style profiles with missing sample word counts display “Not recorded” and remain readable and editable; zero and valid counts retain their actual values.
- Scene-detail drafts retain edits immediately, improving Chinese composition, caret position after a middle deletion, and saved reload behavior.
- Website and in-app reports are linked to repository Issues for investigation, fixes and release progress. Private reports are reduced to necessary sanitized technical summaries.

See [outlines and writing](/en/features/longform/writing), [PR #141](https://github.com/yuanbw2025/storyforge/pull/141), [PR #171](https://github.com/yuanbw2025/storyforge/pull/171), and [Issue #183](https://github.com/yuanbw2025/storyforge/issues/183).

Feature updates, fixes, and workflow improvements are organized by user impact. See [compatibility](/en/updates/compatibility) for version information.

## In development: Candidate character-chat flows (unreleased)

The character-chat branch is integrating character-card conversion, experience-package installation/export, compatible save-upgrade copies, and three original starter drafts. The committed baseline is `a4f16fd9`; the subsequent changes observed here remain uncommitted and are not released features. See [Character chat](/en/features/interactive/character-chat#new-flows-in-the-development-branch-unreleased) for candidate instructions and limitations, and [pending development records](/en/updates/development-status#character-chat-candidate) for delivery status.

The candidate also includes authorship and usage statements frozen with each release, and fixes installation numbering that could break a complete backup when a newer version was installed first. Full validation remains in progress.

## October 20, 2026 · System-fiction planning, whole-chapter review, and scoped revision

[PR #141](https://github.com/yuanbw2025/storyforge/pull/141) merged into main as `1b96e80a`.

- Enter optional system-fiction elements in the original work’s material. The separate Scene beats page records goals, choices, consequences, and continuity, with links between the same chapter’s plan, scene outline, and prose. See [planning](/en/features/longform/planning).
- Whole-chapter review accepts round-specific instructions and locates issues in the source. Authors select issues, editable paragraphs, and protected quotations before one revision and one recheck, then confirm adoption. Failed rechecks retain the preview and original. Step and node modes read the same work. See [prose and revision](/en/features/longform/writing).
- Fixes protect drafts during rapid chapter changes, recover interrupted post-adoption authorization preparation, request structured chapter memory, and distinguish multiple same-named item events during retrieval. Stale sources and unknown model outcomes do not trigger hidden resends.
- Engineering head `fb682a28` passed 4594 CLI tests and 309 browser tests, with 4 environment-dependent skips. Regular CI also passed the latest main merge tree. Paired ten-chapter workflows, new-setting checks with two service models, and lifecycle evidence retain failures; they do not certify literary benefit.

Independent reader reviews and independent author repair timing are optional follow-up research. This delivery does not require recruitment or questionnaire completion. Existing internal feedback is retained; engagement, independently measured time savings, and platform acceptance remain unverified.

## October 19, 2026 · Continuation preparation errors and outline dismissal recovery

- If saving current edits, preparing material, or assembling context fails before prose continuation, the prose area displays the reason so you can address it and explicitly retry.
- Failed dismissal of scene-outline or batch-outline candidates retains the candidate and shows an error instead of clearing it as though rejection succeeded.

See [prose and revision](/en/features/longform/writing). Evidence: [PR #166](https://github.com/yuanbw2025/storyforge/pull/166) · [main commit b344cc0b](https://github.com/yuanbw2025/storyforge/commit/b344cc0b).

## 2026-10-19 · Longform entry consolidation and save protection

Implementation: [commit d32b2471](https://github.com/yuanbw2025/storyforge/commit/d32b2471d0d89e9ef09057e89e8f6fd15b27db91) and [PR #165](https://github.com/yuanbw2025/storyforge/pull/165).

- Search and replacement share one implementation. Cross-setting edits require a preview and snapshot before an atomic commit, fixing overwritten fields within one entry and accidental HTML-tag replacement. Stale previews and undo cannot overwrite later manuscript edits.
- Scene-outline and emotion-beat coordination waits for the actual save instead of a success timer. Failures preserve the original and allow retry.
- Luniang offers explicit free discussion and draft writing without completing every form. Useful replies enter the existing setting-candidate adoption flow. Setting lookup retains search; authors can inspect, export, and explicitly claim old history whose work ownership was never recorded.
- Formal nodes use the longform workbench. Old prompt workflows remain experimental assets with execution disabled by default. Compatible graphs can be previewed and copied; originals remain intact and incompatible configuration is not silently dropped.
- Locations, geography, maps, and city entries share a workspace. Old links remain usable and original data identities are retained. Generation previews and run details show actual prompt/style sources and overrides.

See [Longform and Luniang](/en/features/longform/), [replacement and saving](/en/features/longform/writing), [node authoring](/en/features/nodes), and [locations and maps](/en/features/longform/worlds-maps). This change does not automatically merge equal-name locations or migrate real works in the author's browser. Engineering regressions do not establish literary quality.

## October 16, 2026 · v4.0.2 desktop and Android clients

This release provides Windows, Apple Silicon/Intel macOS installers and an Android APK, plus a unified first-launch User Agreement and private in-app problems and suggestions. iOS is deferred. General settings → Problems and suggestions provides private in-app feedback; see [troubleshooting](/en/guides/troubleshooting#problems-and-failure-reports-in-downloaded-builds). Published attachments on the [release page](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.2) determine availability. See [installation](/en/getting-started/install) and [privacy](/en/guides/privacy). Implementation: [PR #153](https://github.com/yuanbw2025/storyforge/pull/153).

## October 16, 2026 · Outline Agent candidate adoption fix

Automatic volume/chapter outline composition no longer incorrectly rejects valid candidates as stale because generation and adoption used different policy identities. Real source, permission, and content freshness checks remain in place; candidates are not adopted automatically. See [outlines, scene beats, and prose](/en/features/longform/writing).

Evidence: [fix 5f59e4a4](https://github.com/yuanbw2025/storyforge/commit/5f59e4a4) · [PR #158](https://github.com/yuanbw2025/storyforge/pull/158), merged into main as `ce49309b` on October 16 in China.

## October 15, 2026 · v4.0.1 failure-feedback builds

General settings, rendering fallbacks, and blocked startup offer a summary preview and official feedback entry. Browser errors survive refresh; the portable launcher retains bounded startup failures and uncertain interruption records. Users inspect the summary before taking it to the official form, which never submits automatically. Works, Prompts, and credentials are not automatically uploaded. See [troubleshooting and capture limits](/en/guides/troubleshooting#problems-and-failure-reports-in-downloaded-builds). This applies to v4.0.1 and later portable builds; check the [latest release](https://github.com/yuanbw2025/storyforge/releases/latest) for published archives. Fixed v4.0.0 downloads remain unchanged.

Source: [failure-feedback implementation 80e48bc9](https://github.com/yuanbw2025/storyforge/commit/80e48bc9) · [PR #144](https://github.com/yuanbw2025/storyforge/pull/144).

## 2026-10-15 · Client candidate implementation (unreleased)

Development builds now cover a standalone Windows window and an Android APK, with in-app update checks, downloads and confirmed installation. Complete JSON backups on Android use the system file-saving dialog; cancellation or a failed save blocks operations that depend on that backup. This increment remains on a development branch, with no official release or real-device upgrade acceptance on either platform yet. Existing v4.0.0 downloads do not include these capabilities. See [Installation and startup](/en/getting-started/install#windows-android-clients-in-development).

## October 15, 2026 · Longform quality development instructions (unreleased)

[Draft PR #141](https://github.com/yuanbw2025/storyforge/pull/141) now has [trial instructions](/en/updates/development-status) for system-fiction elements, optional scene tasks, whole-chapter review, scoped revision, and returning HTML with embedded answers. Product source `c2836ba8` is unmerged and undeployed; complete engineering and independent human acceptance remain pending. This is a development-documentation update, not a change to v4.0.0 downloads or the hosted experience.

## October 14, 2026 · Knowledge-base scrolling

The header and navigation now share an opaque surface that follows light and dark themes, preventing scrolling document text from showing through navigation labels. Persistent tabs remain visible on desktop and narrow screens.

## October 14, 2026 · Text adventure image-preserving revisions, recovery, and web export

This review confirms that [PR #119](https://github.com/yuanbw2025/storyforge/pull/119) entered main (`e40fadce`). These are **main-branch changes after the fixed v4.0.0 release**, not automatic updates to existing downloads or the hosted experience. The product remains a preview.

- Revise final text and retain illustrations (advanced) exports the current draft as JSON, imports text edits, and requires explicit image-retention consent before creating a new version for narrative, dialogue, continuity, and visual checks. Older Builds, images, and saves remain; failed reviews still block publication.
- Complete backup import rebinds production evidence and restores authorized retained images. Run-ledger export is more efficient for large backups. Missing, corrupt, or unverifiable assets still block recovery rather than being silently replaced with blank images.
- Frozen rules explicitly settle quest completion and rewards. Feedback and generated prose bind to the current scene, committed actions, and branch, preventing another route's content from leaking into the current save. Saves display verified work versions.
- Formally released works meeting the existing human-playtest and candidate requirements can Export standalone web game as a static ZIP. Players need neither StoryForge nor an AI configuration. Export does not upload or publish the work, and unpublished playtests cannot bypass eligibility gates.

See [Text adventure](/en/features/interactive/text-adventure), [Backup and restore](/en/guides/backup-restore), and [Compatibility](/en/updates/compatibility). Technical cases and merged code do not establish human acceptance or public release of specific works such as Tidal Bell Isles.

## 2026-10-13 · Text open world productization branch preview

The development branch adds three production responsibility summaries, missing-artifact and usage details, versioned assembly source snapshots, per-image human review, and local player experience records with categorized feedback exports. See the [feature guide](/en/features/interactive/open-world) and [pending work](/en/updates/development-status).

Implementation baseline: `45c541e9`; W0 audit commit: `351bb52f`. Implementation: [614fe1ca](https://github.com/yuanbw2025/storyforge/commit/614fe1ca), [3216158f](https://github.com/yuanbw2025/storyforge/commit/3216158f), [ae1b3f3a](https://github.com/yuanbw2025/storyforge/commit/ae1b3f3a), [2505ef9d](https://github.com/yuanbw2025/storyforge/commit/2505ef9d), [404f5cf0](https://github.com/yuanbw2025/storyforge/commit/404f5cf0). This entry describes branch development, not a merge, deployment, real-model validation, or human acceptance.

## October 13, 2026 · v4.0.0 local portable release

The [latest release page](https://github.com/yuanbw2025/storyforge/releases/latest) provides Windows x64, Apple Silicon/Intel Mac and Linux x64 portable packages containing the interface, media and Node.js frozen for that release. Extract and launch without npm installation, at the fixed `http://localhost:1111/storyforge/` address. Website and README download links point to the latest release; older releases remain historical records.

The [installation guide](/en/getting-started/install) covers platform selection, launch, model configuration and upgrade backups. Built-in works are available for an initial trial; AI requires your own provider, Codex CLI requires separate installation/login, and preview features keep their maturity labels.

## October 12, 2026 · Website appearance and knowledge-base navigation

The website hero now shares the project's default teal mountain artwork and palette. The project experience button opens a [separate experience page](https://storyforge-lab.com/storyforge/) with the real interface, examples and manual editing. API configuration and AI generation are unavailable there; download the project for full authoring.

The website, knowledge-base home, prompts and methods, changelog, feedback and GitHub tabs remain visible at the top of the knowledge base. On narrow screens they wrap into rows instead of being hidden in the top-right menu. Search, language selection and the light/dark switch remain available.

These changes affect public presentation only, without changing work data or releasing a new project version. Source review: [project PR #122](https://github.com/yuanbw2025/storyforge/pull/122) and [website PR #2](https://github.com/yuanbw2025/storyforge-platform/pull/2). Website deployment and main-branch integration are verified separately.

The navigation fix is integrated separately into the deployment branch so routine knowledge-base updates preserve the visible tabs.

## October 12, 2026 · QQ group bot usage guide

Added the [StoryForge QQ bot guide](/en/guides/qqbot), covering project Q&A, public commands, text-to-image generation, prompt refinement, consecutive requests from one member, image-and-text attribution, upload retries, update notifications and privacy. Results identify a nickname, task number and description summary; native mention notifications and visible references to the original command are not promised.

This documents the configured group assistant. It does not add an image service to the StoryForge web app or mark a new release. Evidence: [documentation commit 0a2d7fc1](https://github.com/yuanbw2025/storyforge/commit/0a2d7fc1c2964bf4d5c0d37cf153ffbe2770308d). The group assistant runs independently from the app.

## October 10, 2026 · Reading unnamed Canon records

Fixed false conflicts when multiple unnamed story-progress or crossing records shared a category title. AI retrieval distinguishes them by record identity. Conflict checks for author-named records and worldview titles retain their existing rules; no data migration is needed. See [longform settings](/en/features/longform/planning).

Evidence: [fix 8ace5e6c](https://github.com/yuanbw2025/storyforge/commit/8ace5e6c) and [PR #118](https://github.com/yuanbw2025/storyforge/pull/118), integrated into main. Online application availability depends on deployment.

## 2026-10-10 · Local Codex subscription provider

Evidence: [implementation commit d492fe3e](https://github.com/yuanbw2025/storyforge/commit/d492fe3e), [PR #120](https://github.com/yuanbw2025/storyforge/pull/120).

Adds local login reuse, model selection, keyless task presets, cancellation, recovery records, and subscription usage accounting. See [setup](/en/getting-started/model-config) and [development status](/en/updates/development-status). This is not a new release or a claim that the hosted site can use local subscriptions.

## 2026-10-10 · Free node graph editing preview

[PR #115](https://github.com/yuanbw2025/storyforge/pull/115) extends node maintenance with bidirectional port dragging, compatible-node search, canvas creation, reconnecting and prompt selection. This PR delivers node maintenance and free graph editing; use its latest full checks and merge state to assess delivery, and verify online deployment separately. See [node authoring](/en/features/nodes) for steps and limits.

## Development preview Plugins and Workshop

[PR #113](https://github.com/yuanbw2025/storyforge/pull/113) delivers the plugin preview, installation/development tutorials, AI development kit and publication workflow. See [Workshop guides](/en/workshop/) and [development status](/en/updates/development-status). Check [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) for merge/deployment status; the feature still requires explicitly enabling the developer preview and is not a new tagged release.

## 2026-10-08 · New development brief in the knowledge base

The [Plugins and Workshop 1.0 trial brief](/en/updates/plugin-workshop-v1) documents trial steps, project changes, data protection, acceptance results, and limits. PR #113 was unmerged at the 2026-10-08 review. This entry preserves that documentation update; consult the guides and PR above for current status.

## Unreleased / current main

### 2026-10-06 · Word-import dependency security maintenance

- Removed a component with a known vulnerability from the Word-import dependency chain while preserving existing `.docx` text extraction.
- Browser regressions passed for Chinese text, paragraphs, table text, and explicit errors for damaged files.

Evidence: [Dependency fix](https://github.com/yuanbw2025/storyforge/commit/f06caf0f), merged through [PR #111](https://github.com/yuanbw2025/storyforge/pull/111). See [Import and references](/en/guides/import) for usage.

### 2026-10-06 · Three ready-to-play 3D narrative games

- Text open world → Built-in narrative games now offers Tidemark: The Last Lamp (潮痕：最后一盏灯), Aphelion: Dock Seven (远日点：第七码头), and Tidemark: Between Two Bells (潮痕：两声之间), with no API setup or extra model download.
- Each long story retains ten chapters, over 30,000 Chinese characters of main story, over 500 distinct dialogue lines, and four endings. Between Two Bells is a four-to-five-minute investigation and rescue story.
- Includes 3D/text exploration, interactions and branching choices, phone controls, refresh recovery, and checkpoint branches; fixed pauses during continuous pathfinding at low frame rates.
- Content and procedural scenes ship with the source. An explicit start prepares independent releases and saves; browsing introductions installs nothing. Saves stay in the current browser and can be restored from full project backups.
- Dialogue uses frozen scripts without free-form AI conversation or voice acting. This does not raise the maturity rating of general game production. Older Release archives retain their original content.

Guides: [Text open world](/en/features/interactive/open-world) · [Examples](/en/guides/examples).
Evidence: [Game content and entry integration](https://github.com/yuanbw2025/storyforge/commit/41f32066).

### 2026-10-06 · Home layout and a unified power-system entry

- Fixed home layout and sidebar text display.
- Longform and the world engine now edit power systems under World origin → Power system, with the overview, structured rules, and level entries on one page. Old links still reach the new entry.
- Existing data identities and references are preserved. Overviews and structured rules do not automatically overwrite each other, and multi-world editing remains scoped to the current world.

Guides: [Longform settings](/en/features/longform/planning) · [World engine](/en/features/world-engine).
Evidence: [PR #109](https://github.com/yuanbw2025/storyforge/pull/109), mainline merge `7b0ac619`. The date is the mainline integration date; live availability depends on application deployment.

### 2026-10-06 · The Last Letter motion-comic showcase

- Comic → Library and Home → Example works → Comic now offer a 50-second motion comic with sound in a separate tab. The four existing complete page comics remain readable and downloadable.
- Fullscreen, pause, seeking, replay, volume, and still-frame comparison work without a model API or changes to author works.
- This independently prepared sample demonstrates limited animation, camera movement, and audiovisual effects. It does not claim the current comic-production workflow automatically generates equivalent animation. Movie resources load on demand and stay outside the app precache.

Guides: [Novel to comic](/en/features/comic) · [Built-in works and examples](/en/guides/examples).
Evidence: [Motion-comic showcase integration](https://github.com/yuanbw2025/storyforge/commit/f18c2922). Live availability depends on deployment completion.

### 2026-10-05 · Candidate persistence and production-recovery input protection

- Longform “Split into scenes” and “Improve scene outline” now explicitly wait for candidate validation and persistence after streaming. Editing, adoption, dismissal, and retry are not exposed before a recoverable candidate is ready.
- The initial progress load in interactive production preserves task-repair text the author has already entered. Switching productions or changing the run-control version still resets the relevant input; unsubmitted drafts are not promised to survive refresh.
- Updates to the game-lifecycle and production-lane charter define development boundaries, not newly completed features in every game product.

Guides: [Longform scene outlines](/en/features/longform/writing) · [AI candidates and recovery](/en/guides/ai-workflow).
Evidence: [Candidate persistence protection](https://github.com/yuanbw2025/storyforge/commit/37451b15) · [Recovery-input protection](https://github.com/yuanbw2025/storyforge/commit/36b74105), merged through [PR #107](https://github.com/yuanbw2025/storyforge/pull/107) and [PR #108](https://github.com/yuanbw2025/storyforge/pull/108), respectively.

### 2026-10-04 · Adventure presentation, local revisions, and large backups

- Connected cover cards, details, start/continue, and saves. Unpublished playtests are labeled, historical versions are grouped under details, and stale Build starts are blocked.
- Reading includes immersion and accessibility controls, with usable narrow-screen toolbars. Choices show actual missing conditions and scene characters follow the frozen cast list.
- Added local story, cast, scene, dialogue, and route revisions; improved pause recovery, image replacement, rights declarations, and visual-review dependencies while retaining old Builds and saves.
- Improved large-project JSON reading/writing and open-world travel-effect validation performance.
- Engineering delivery for Tidal Bell Isles is separate from publishing the work: its local unpublished playtest, images, and saves do not arrive through Git or a fresh installation.

Guides: [Text adventure](/en/features/interactive/text-adventure) · [Large backups](/en/guides/backup-restore).
Evidence: [PR #100 mainline integration](https://github.com/yuanbw2025/storyforge/commit/dd253f85).

### 2026-10-04 · Longform context fixes and Luniang naming

- Corrected cases where existing material was incorrectly reported as a missing mandatory resource, blocking outline, detailed-outline, or prose generation.
- Fact checks distinguish events that can coexist from conflicting single states, retaining real-conflict blocks.
- Renamed the companion to Luniang (炉娘) across the panel, settings, and portrait descriptions without changing works or voice settings.

Guides: [Longform](/en/features/longform/) · [Outlines and prose](/en/features/longform/writing).
Evidence: [Context fix](https://github.com/yuanbw2025/storyforge/commit/0c602f2d) · [Companion naming](https://github.com/yuanbw2025/storyforge/commit/db86b01a).

### October 3, 2026 · Model proxy settings in deployed builds

- Deployed builds no longer offer the development-server-only local proxy button, preventing accidental use of unavailable proxy endpoints.
- Semantic retrieval presets use local proxies in development and direct provider endpoints in deployed builds. Direct requests still depend on the provider's cross-origin policy.
- Saved proxy addresses remain unchanged. Self-hosted proxies can still be configured manually, and direct access can be restored explicitly.

Entry: [Model and API configuration](/en/getting-started/model-config).
Evidence: [Proxy settings fix](https://github.com/yuanbw2025/storyforge/commit/98f7e8a6).

### 2026-09-29 · Forge Writing Workshop and node templates

- Added 28 optional original templates for starting, scenes, prose, local revision, style diagnosis, chapter handoff, and publication copy.
- Search by workshop scope or keyword in the Prompt library. Templates are inactive by default and preserve existing author selections.
- Workflows select per-node templates, bind materials, and preserve author hints. Handoff templates use short prose evidence to separate actual events from speculation.

Guides: [Prompt usage](/en/guides/using-prompts) · [Workshop index](/en/prompts/a/a-index) · [Nodes](/en/features/nodes).
Evidence: [Workshop templates](https://github.com/yuanbw2025/storyforge/commit/8d3c1985) · [Handoff evidence](https://github.com/yuanbw2025/storyforge/commit/ac8c0be9). The date is the mainline integration date.

### 2026-09-25–27 · Selective longform writing, saving, and import recovery

- Start from a minimal confirmed idea or a selected volume, chapter, passage, or character field; execution plans preserve explicit scope and negative instructions.
- Edit, discuss, or decline candidates. Recover optional post-adoption organization separately; library counts reflect saved manuscripts.
- Added cancellable speech input and reading. Recognized text is editable before sending; it never automatically sends or adopts. Automatic reading is off by default.
- Fixed work-information saving, streaming display, chapter-switch state, and candidate revision; outline dragging scrolls at list edges.
- Fixed world background being mistaken for an instruction to write world data, and handling of ambiguous chapter ordinals.
- Retry failed import chunks and continue unprocessed ones. Incomplete JSON, authorization failures, and unknown outcomes stop; only clearly retryable HTTP 503 responses receive bounded automatic retries.

Guides: [Longform](/en/features/longform/) · [Saving prose](/en/features/longform/writing) · [Import](/en/guides/import).
Evidence: [Selective writing and candidates](https://github.com/yuanbw2025/storyforge/commit/e082dcb0) · [Voice](https://github.com/yuanbw2025/storyforge/commit/eeda8bd7) · [Saving and switching](https://github.com/yuanbw2025/storyforge/commit/2b6c8499) · [Post-adoption recovery](https://github.com/yuanbw2025/storyforge/commit/92a6f80b) · [Feedback fixes](https://github.com/yuanbw2025/storyforge/commit/3ea1c8e3) · [Explicit recovery](https://github.com/yuanbw2025/storyforge/commit/ab07dee3) · [Counts](https://github.com/yuanbw2025/storyforge/commit/ba275db2).

### 2026-09-22–26 · Text open world production and Salt Ridge showcase

- Connected dedicated production from a frozen world or novel source through goal confirmation, authorized production, artifact editing, local repair, assets, quality, and release.
- Player views include maps, quests, characters, inventory, combat, crafting/trade, world records, tutorials, and saves. Runtime AI remains constrained by formal gameplay and state.
- Existing saves retain their release; upgrades require compatibility checks. Production previews remain separate from the formal game library.
- Added Salt Ridge: Night of the Cutoff (盐脊：断流之夜), a prepared showcase that starts independent play and saves without model configuration.
- The product remains a preview. Engineering checks and a showcase do not replace real-provider calibration and human acceptance of general production.

Guides: [Text open world](/en/features/interactive/open-world) · [Examples](/en/guides/examples).
Evidence: [Mainline integration](https://github.com/yuanbw2025/storyforge/commit/8402d50b) · [Dedicated entry](https://github.com/yuanbw2025/storyforge/commit/541c9d04) · [Salt Ridge](https://github.com/yuanbw2025/storyforge/commit/a4bc3f62).

### 2026-09-22 · Professional text-adventure production, assets, and packages

- Mainline entries connect product direction, automatic production, quality/assets, publishing/export, and adventure runtime.
- Professional production covers story, cast, quests, scenes, and dialogue, checking decision consequences and ending closure.
- Images have versioned binding evidence. Visual requirements and images require author confirmation, with independent visual review and targeted repairs.
- Product packages support validation, import, and independent play. Budget recovery, task rewind, and checkpoint recovery preserve valid existing artifacts.
- The product remains a preview. Automated checks do not prove human acceptance or publication of a particular flagship work.

Guide: [Text adventure](/en/features/interactive/text-adventure).
Evidence: [Mainline integration](https://github.com/yuanbw2025/storyforge/commit/58c5723c) · [Professional production](https://github.com/yuanbw2025/storyforge/commit/237f1912) · [Product packages](https://github.com/yuanbw2025/storyforge/commit/ecc178b8) · [Mainline path](https://github.com/yuanbw2025/storyforge/commit/fdc5b87c).

### 2026-09-21 · English knowledge base and return-to-site navigation

- Completed English pages, locale-specific links, and recovery guidance; Chinese remains the authoritative source.
- Added return-to-official-site navigation, keeping clear entries between the knowledge base and product website.

Evidence: [Bilingual knowledge base](https://github.com/yuanbw2025/storyforge/commit/6262e6ed) · [Return navigation](https://github.com/yuanbw2025/storyforge/commit/0fcff237).

### September 18–19, 2026 · Official knowledge base and feedback

- Added an independent VitePress documentation site with Chinese navigation, local search, Prompt materials, and historical archives.
- Replaced the landing page with a knowledge-base homepage showing the sidebar directly.
- Added bug, feature-request, and documentation-correction forms with attachments and submission numbers.
- Retained GitHub Issue Forms as an optional channel.

Entries: [Knowledge base](/en/) · [Feedback](/en/feedback/).
Evidence: [Site foundation](https://github.com/yuanbw2025/storyforge/commit/a2fe8fee) · [Knowledge base and forms](https://github.com/yuanbw2025/storyforge/commit/58892a5b).

### September 14–16, 2026 · New home and product workbenches

- Connected Home to actual works, worlds, tasks, versions, and local search; products manage content in their own libraries.
- Connected redesigned longform, short-fiction, screenplay, world, comic, motion-comic, chat, TTRPG, town, and AVG interfaces to real flows.
- Restored built-in examples and independent experience copies, unified brand icons, added 14 shared themes, and improved usable workspace area.
- Fixed prose-editor initialization potentially saving empty prose and background refresh disrupting screenplay planning edits.
- Text adventure and text open world remain explicitly in development; UI integration does not raise maturity commitments.

Entries: [Choose a product](/en/getting-started/choose-product) · [Longform](/en/features/longform/).
Evidence: [Home](https://github.com/yuanbw2025/storyforge/commit/62b53d35) · [Current UI foundation](https://github.com/yuanbw2025/storyforge/commit/2a5f6715) · [Themes](https://github.com/yuanbw2025/storyforge/commit/11a07816) · [Prose-save fix](https://github.com/yuanbw2025/storyforge/commit/758f0a5f).

### September 9–10, 2026 · Motion-comic preproduction and built-in works

- Motion-comic production now runs from a sentence or novel through series bible, episodes, assets, episode scripts, storyboards, and reference frames.
- Added image/motion Prompts, per-shot Seedance execution packages, and other target-tool packages; delivery stops before external video generation.
- Restored the no-model-API Fog Harbor: The Lost-Tide Bells text-adventure/AVG experience. Its playability does not mean all general-purpose game products are complete.

Entries: [Motion-comic materials](/en/features/motion-drama) · [Built-in works](/en/guides/examples).
Evidence: [Production](https://github.com/yuanbw2025/storyforge/commit/35d8ab99) · [Execution packages](https://github.com/yuanbw2025/storyforge/commit/79ae680a) · [Built-in Fog Harbor](https://github.com/yuanbw2025/storyforge/commit/787f8f06).

### September 6–8, 2026 · Independent creation and interactive previews

- Completed short-fiction intent, chapter plans, prose, evidence-based review, targeted rewriting, and version exports.
- Completed screenplay source analysis, professional adaptation, scenes, dual review, and Fountain/FDX/print delivery.
- Completed comic panels, reading flow, visuals, separate lettering, review, and storyboard/visual editions.
- Added short-fiction, screenplay, and comic examples and library entries.
- Added the Fog Harbor: The Last Lamp TTRPG community preview, AI hosting, and recoverable play; public online multiplayer is not deployed.
- Added town schedules, relationships, events, replay, and independent runtime evolution; it remains a preview.

Entries: [Short fiction](/en/features/shortform) · [Screenplay](/en/features/screenplay) · [Comic](/en/features/comic) · [Interactive products](/en/features/interactive/).
Evidence: [Short fiction](https://github.com/yuanbw2025/storyforge/commit/9a7e7a71) · [Screenplay](https://github.com/yuanbw2025/storyforge/commit/3167f422) · [Comic](https://github.com/yuanbw2025/storyforge/commit/39a01171) · [Town](https://github.com/yuanbw2025/storyforge/commit/ee93e27e) · [TTRPG preview](https://github.com/yuanbw2025/storyforge/commit/cdf070b2).

### August 31–September 4, 2026 · Work, world, and product-version boundaries

- Separated workspace, work, and world identities/ownership; longform and short fiction remain independent creation products.
- Authors can explicitly derive worlds and seal versions for product-specific reading.
- World-derived products follow world sealing, product direction, and product execution. Assets and runtime progress do not automatically write back to worlds.
- Current architecture and backup formats have explicit validation. Preserve the original environment and full backups before upgrading; arbitrary historical JSON is not assumed importable.

Entries: [Core concepts](/en/concepts/) · [Upgrade compatibility](/en/updates/compatibility).
Evidence: [World identity separation](https://github.com/yuanbw2025/storyforge/commit/e32d0a56) · [World-version transition](https://github.com/yuanbw2025/storyforge/commit/c5e2f56d) · [Current architecture transition](https://github.com/yuanbw2025/storyforge/commit/a0e0951a).

### August 26, 2026 · Project authority and documentation rebuild

Clarified boundaries of independent creation, the world engine, and upper-level products; organized current engineering documentation and historical archives. Old panoramic guides remain preserved but do not define current product status.

### August 17, 2026 · Local memory workspace and unified AI execution

- Added readable disk projections, difference checks, conflict handling, recovery capsules, and author-confirmed bidirectional synchronization.
- AI outputs first become candidates, recording sources, versions, usage, and run evidence; author confirmation promotes them to official content.
- File synchronization and recovery run locally without model tokens; AI generation and semantic review are separately billed.

Entries: [Memory workspace](/en/features/memory-workspace) · [AI workflow](/en/guides/ai-workflow).

## Tagged releases

### v3.9.1 · August 4, 2026

A fixed release of the traditional step-by-step mode, with local creation, JSON import/export, and source-based npm startup. It does not contain all later independent products and redesigned interfaces on main.

### Earlier versions

Historical capability descriptions belong to their original context and cannot identify current feature entries. See [GitHub Releases](https://github.com/yuanbw2025/storyforge/releases), the [repository changelog](https://github.com/yuanbw2025/storyforge/blob/main/CHANGELOG.md), and [historical feature updates](/en/updates/historical-feature-updates) (links to the Chinese original).

## Documentation maintenance

September 20, 2026: rebuilt product guides, onboarding, data/cost explanations, and main-branch milestone records against baseline 58892a5b. This is a knowledge-base maintenance date, not a new product release date.

2026-10-04: reconciled late-September onward mainline changes against remote main `dd253f85`, inspected all 86 local branches and associated worktrees, and synchronized Chinese and English guides. [Pending development](/en/updates/development-status) lists unmerged work separately, without claiming it is live. Documentation deployment requires a successful corresponding workflow run.
