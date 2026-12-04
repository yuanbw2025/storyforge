---
productId: world-engine
status: released
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="world-engine" class="project-doc-anchor" aria-hidden="true"></span>World engine {#世界引擎}

## <span id="fill-a-world-and-decide-whether-it-is-ready-to-seal" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-flesh-out-a-world-and-tell-when-it-s-ready-to-archive" class="project-doc-anchor" aria-hidden="true"></span>How to flesh out a world and tell when it’s ready to archive {#怎样填世界-怎样判断可以封存}

You can start with a small world just for a short tabletop adventure: “A town at the river mouth. High tide cuts off the causeway every night. The lighthouse keeper is covering up an accident.” There’s no need to fill out the encyclopedia first.

| Category | Concrete details to enter first | What to check |
| --- | --- | --- |
| Rules and origins | What can happen, what it costs and what is impossible | The limits actually constrain the story rather than merely describing it |
| Nature and geography | Places, distances, terrain and transport | Can the characters arrive in the time the plot allows? |
| Culture and society | Factions, institutions, customs and how resources link them | Who can make decisions, and who pays the price? |
| Characters and relationships | Characters’ identities, motives, relationships and secrets | Distinguish public information from what each character can know |
| History and facts | Events that have happened, when they happened and the evidence | Keep rumors, author plans and confirmed facts distinct |

Before editing, verify the world and section. Wait until the fields have been saved successfully before switching. In “Versions and archiving”, review the check results first. Return to the original entries to fix missing sources, invalid references, or scope issues, then confirm archiving. **You’re done when a finalized version is available to select, not when text appears on the editing page.**

Next, in “Data Export,” select the version you just sealed and spot-check the original text for characters, locations, and rules. In the specific product, select the same version, then complete that product’s own direction-setting, production, and checks. You can’t use a draft directly from the world page as the source for a formal run. To share the world with others, use the world sharing package and check the attribution, license, and scope of the content. Verify the import in an isolated workspace first, without overwriting the only copy of the original.


## <span id="from-world-draft-to-a-usable-source-version" class="project-doc-anchor" aria-hidden="true"></span><span id="from-a-world-draft-to-a-version-products-can-reference" class="project-doc-anchor" aria-hidden="true"></span>From a world draft to a version products can reference {#从世界草稿到可供产品引用的版本}

1. In “My Worlds”, select or create the target world. You can also explicitly derive it from a work of long or short fiction. After deriving it, come back here to check it. Later changes to the fiction won’t sync automatically.

2. Open the relevant category in “Worldbuilding” and enter the rules, characters, locations, history, and any other details the current work actually needs. After saving, check the current world and section as well as the actual content before switching categories.

3. Go to “Versions and Sealing” or “Review and Seal” to check the source, scope, and missing items. Resolve any blockers, then confirm sealing. Only a source with an immutable version number is available for future reference. Saving a regular draft does not seal it.

4. In “Data Export,” select that version to view its catalog and original text, then select it in the specific interactive product. After you change the world, you need a new sealed version. Existing games and saves won’t automatically switch to the new world version.

5. To share externally, use “Share and Import” and check attribution, licensing, intended use, and the scope of the content. A project backup, a world sharing package, and a runnable game are distinct deliverables and cannot substitute for one another.


## <span id="sources-of-a-world" class="project-doc-anchor" aria-hidden="true"></span><span id="where-to-get-a-world" class="project-doc-anchor" aria-hidden="true"></span>Where to get a world {#从哪里获得世界}

You can edit from scratch or explicitly derive from long or short fiction. Derivation retains the selected scope and source version. The original content remains part of the original work, and later edits do not sync automatically.

Screenplays, comics, and motion comic assets do not offer a way to package them as a world.

## <span id="editing-and-sealing" class="project-doc-anchor" aria-hidden="true"></span><span id="editing-and-archiving" class="project-doc-anchor" aria-hidden="true"></span>Editing and archiving {#编辑与封存}

1. Select the target world in “My Worlds”.
2. Open “World Settings” and edit rules and origins, nature and geography, culture and society, characters and relationships, and history and facts as needed.
3. If you work with multiple worlds, maintain world collections, planes, and passages.
4. In “Versions and Archiving”, check the scope, omissions, and sources. Confirm to generate an immutable world version.
5. In “Data Export”, view the capabilities, resources, and evidence for the specified version.
6. To share a file, go to “Sharing and Import” and check attribution, licensing, and intended use.

“Community and Publishing” is currently used to prepare shareable versions and licenses. This does not mean a public marketplace is already live.

## <span id="where-to-edit-power-systems" class="project-doc-anchor" aria-hidden="true"></span><span id="where-to-edit-the-power-system" class="project-doc-anchor" aria-hidden="true"></span>Where to edit the power system {#力量体系在哪里编辑}

In the Long fiction workspace, go to “World and Setting → World Origins → Power System”. Maintain the system overview, rule details, and rank entries on the same page. The rule details include the system name, description, list of ranks, and cultivation constraints. The World Engine’s “World Setting” also uses this entry point.

The old standalone “Power System” navigation entry has been hidden. Old links now take you to the Powers page under World Origin. Existing overviews, rule details, and record identities are retained and do not automatically overwrite one another. If the overview and details disagree, check them before making changes. For works with multiple worlds, select the current world before editing its rules.

## <span id="from-world-to-interactive-work" class="project-doc-anchor" aria-hidden="true"></span><span id="how-a-world-becomes-an-interactive-work" class="project-doc-anchor" aria-hidden="true"></span>How a world becomes an interactive work {#世界如何变成互动作品}

Archive the world first. Then open a specific product, such as tabletop role-playing, character chat, AI Town, or a text game, choose a version, complete the configuration for that product, and explicitly start production. The world page will not turn a draft directly into a full-fledged game.

Each product reads the world content it needs and then has its own production data, assets, releases, and saves.

## <span id="local-experimental-narrative-world-preview" class="project-doc-anchor" aria-hidden="true"></span><span id="local-experimental-preview-of-the-narrative-world" class="project-doc-anchor" aria-hidden="true"></span>Local experimental preview of the narrative world {#叙事世界的本地实验预览}

The narrative annotation, compilation, viewpoint query, and change impact tools have been merged into the main branch. Access to the enhanced features still appears only in local development mode when you explicitly add `?narrative-preview=1`; it is hidden by default in production builds. Try it out on isolated test works and use backups.

1. In the Fact Library, select “Narrative Annotations (Experimental)”. Check the record, the evidence in the original text, the timing, who can see it, and whether it is a fact, something a character knows, or part of the author’s plan. Save model suggestions as candidates first and confirm them after review rather than overwriting the original text directly.
2. In “Versions and Archiving”, choose the semantic scope. You can also select “Include confirmed manuscript text and narrative from works in the current workspace”, then click “Capture and Compile Selected Content”. This step verifies the snapshot without calling a model or publishing automatically. If you leave, you can return and select the saved task to resume. If the sources change, follow the prompts to check them again.
3. After compilation, confirm the freeze, then publish the world version. In the experimental query in “Data Export”, choose an entity, storyline, time, or character perspective. Use index summaries to find what you’re looking for, and click “View Full Evidence from the Original Text” to check the frozen text. Unknown times and unannotated manuscript passages remain gaps. An empty query result does not mean that what you searched for is absent from the story.
4. When compiling after changes, you can select an existing revision as a baseline to see direct changes, dependencies that need to be revalidated, and items awaiting author review. This is a checklist; it does not automatically rewrite the manuscript, locked content, or earlier world versions.

The semantic accuracy of the change impact, performance at production scale, completeness for readers, and time savings for authors during revision still need to be validated. The list cannot be treated as complete proof of causation. The world provides only semantic content; product images, releases, and sessions are still owned by the respective product records. Source: [PR #197](https://github.com/yuanbw2025/storyforge/pull/197).

## <span id="why-versions-matter" class="project-doc-anchor" aria-hidden="true"></span>Why versions matter {#版本的意义}

You can use the first version of the world in a tabletop role-playing session while you keep editing the second. Existing works and saves won’t automatically upgrade to the second version; whether to adopt the new version must be handled explicitly in the relevant product.

World versions store semantic data and do not include images or runtime state from higher-level products, or changes in players’ private domains.

Read next: [Projects, works, and worlds](/en/concepts/work-world) · [Archiving, production, and publishing](/en/concepts/versions).

## <span id="november-29-world-history-without-borrowing-a-longform-identity" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-world-history-no-longer-borrows-the-identity-of-long-fiction" class="project-doc-anchor" aria-hidden="true"></span>November 29: World history no longer borrows the identity of Long fiction {#_11月29日-世界历史不再借用长篇身份}

The world draft’s History page can now independently read the official sources for the current world or section, save the author’s keyword drafts, draft an overview, a chronology, events and keywords, and support historical research, brainstorming, restoration and field-by-field adoption. Verify the world and section before starting a specific action; the overview listing remains read-only. World runs and candidates are tied to an actual world. They do not use long-fiction works, chapters, run instances or archived versions as substitutes, nor do they read sources from a work’s private area (#803/#865/#866/#869/#870/#871).

New content starts as a draft or candidate. Only the author’s explicit confirmation updates the selected history field. Writes are rejected if the source changes, a partition boundary is crossed, or identities are mixed. Restoring the original request does not resend it. Backup imports continue to rebind identities according to the registered lifecycle; old receipts for terminal states are not current verification. For instructions, see [History operations](/en/features/longform/planning). These standalone AI extensions for worlds came after the fixed v4.0.9 release; they do not mark all of 061 or the higher-level game runtime as complete.


## <span id="november-23-compiling-long-sealed-world-sources" class="project-doc-anchor" aria-hidden="true"></span><span id="november-23-compilation-of-long-sources-into-a-sealed-archive" class="project-doc-anchor" aria-hidden="true"></span>November 23: Compilation of long sources into a sealed archive {#_11月23日-长来源封存编译}

Compilation for sealing the mainline world no longer uses the old 32 MiB content cap to reject complete sources, incremental baselines, or result checkpoints. The author still explicitly seals or publishes the version. If a transfer, storage, or compilation operation actually fails, the checkpoint and previous release are retained and the existing cancellation and explicit recovery process applies. Nothing is resent implicitly, and execution methods are not silently switched after a dispatched Worker fails.

This is deterministic compilation with no model use. Source and result hashes, versions, and final write validation are preserved. The original work, the world’s owning record (owner), and media assets are not modified. The world sharing package’s independent size and structure rules still apply within their respective scopes. Engineering validation for large packages does not constitute memory or performance acceptance for all devices. Based on #575.

## <span id="november-19-prioritize-the-editor" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-editor-first" class="project-doc-anchor" aria-hidden="true"></span>November 19: Editor first {#_11月19日-编辑区优先}

The world library and editor interface cut down on repeated explanations, badges, and empty tool areas. Draft statistics move to an expandable section of the overview, while the AI copilot stays in the header. Nested navigation is more compact on mobile, and the standalone Long fiction properties entry is unaffected by the embedded world layout. Save confirmation, version archiving, and copying for sharing still follow the existing workflows. Based on #482. For the new map art style and how to save the base map separately, see the [Map Guide](/en/features/longform/worlds-maps).

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

When deriving a world from a novel, only chapter links that can be shown to belong to the same work and scope are rebound in the new workspace. Uncertain references retain their original values and a note for review. Historical archives are not altered by derivation. The read-only world cache in the source library is not the current author’s local archive. Before formal production, verify the source’s intended use and version and check the required materials. If materials are insufficient or do not match, follow the prompts. Materials disabled by the author are no longer included in the formal context. Based on [#307](https://github.com/yuanbw2025/storyforge/pull/307), [#377](https://github.com/yuanbw2025/storyforge/pull/377), [#380](https://github.com/yuanbw2025/storyforge/pull/380), and [#429](https://github.com/yuanbw2025/storyforge/pull/429).


Use this to build reusable settings, characters, relationships, and rules, and seal them as a fixed version that other products can reference. Go to “World Engine → My Worlds → New World”.
