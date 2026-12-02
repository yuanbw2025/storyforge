# Longform: settings, characters, and story design

## A minimal preparation you can fill in

For “A daughter returns to the old platform before the storm,” make these inputs support one another before expanding the world:

1. **Work overview:** set title, description, genre and target length; verify the active work rather than the folder name.
2. **Inspiration and positioning:** distinguish exploratory ideas from chosen direction. Use organize/compare/deepen actions for a specific gap, then explicitly adopt useful candidates.
3. **Story core:** state whom she seeks, why she must return now, the obstacle, cost of failure and final choice.
4. **Creative rules:** use checkable constraints: “Third-person limited; only the daughter’s knowledge; do not reveal the father’s location in chapter one.” Rules constrain writing, not replace plot.
5. **Characters:** create the cast, then inspect names, motives and history in main/supporting/NPC/extra categories. Select only fields intended for enrichment.
6. **Relationship network:** select the correct pair and describe actual tension, such as “No contact, but both kept the other’s key.” Check direction and description.
7. **World/settings:** add only relevant geography, society and background history: trains, tide, platform and earlier broken promise. Background history and the prose-event timeline are different.
8. **Outline:** turn these conditions into chapter-one goals, then scene detail and prose. Repair specific gaps without generating a whole encyclopedia first.

Wait for formal fields to save; inspect AI candidates before adoption. Reopen the relevant character or story core to verify persistence. Add power systems, maps and multiple worlds only when needed.


## Confirming that edits were saved

Fields using save acknowledgement in work details, characters, world settings and outlines retain your current input and show a saving indicator. Finish IME composition before switching away. If saving fails, keep the page and input, retry saving that field, and confirm the error clears. Inspect the newer record before resolving a concurrent-edit conflict. Malformed source fields retain their data and pause editing until recovery.

Outline and detailed-outline candidates still require explicit author save or adoption. Formal fields, candidates and raw model responses remain separate. Check saving before reload and reopen the original work to confirm persistence; text appearing in an input is not proof of a completed write. See [PR #215](https://github.com/yuanbw2025/storyforge/pull/215).


This page covers Inspiration and references, Worlds and settings, Story design, and Characters and relationships in the longform workbench.

## Start with what drives the story

In Story core (故事核心), specify the protagonist, goal, resistance, cost, and main plot. Settings serve the story; a background encyclopedia without character action can also lead generation to merely describe the setting.

In Creative rules (创作规则), add viewpoint, style, tone, prohibitions, and consistency requirements. “Do not change the protagonist's identity” is more testable than “write better.”

Source versions containing [PR #141](https://github.com/yuanbw2025/storyforge/pull/141) offer optional system-fiction elements. Open Story design → Creative rules → System-fiction elements (故事设计 → 创作规则 → 系统文元素) to enter the protagonist’s situation and goal, system mechanism, rewards and growth, limits and costs, and opposing forces and relationships. Select the genre in Work information. Enable the requirements, choose Save elements (保存元素), and check the acknowledgment. Fields may remain blank; disabling preserves their text. Planned rewards do not become acquired items, and your selected prompt template is preserved.


## Start from an idea or existing material

Short ideas suit Inspiration reverse-building (灵感反推); a novel manuscript suits Document import (文档导入); a reference work suits Project references and analysis (项目参考与分析). See [import and references](/en/guides/import).

Check AI-proposed settings before adoption. Do not treat proprietary characters or plots from a reference work as your original setting.

## Worlds and locations

Maintain real or fictional rules, world origins, natural and cultural environments, power systems, and historical timelines as needed. The location library and maps express spatial relations; the story timeline records when plot events actually happen.

For multiple worlds, define each world's scope and connecting passages. Misfiled records affect later retrieval; check the current world before editing.

When multiple story-progress or crossing records have no name yet, retrieval distinguishes them by record identity instead of treating a shared category as a content conflict. Named records retain their existing conflict checks. Review the corresponding records before continuing generation when an actual duplicate or contradiction is reported.

## Where to edit power systems

In the longform workspace, open World and settings → World origin → Power system (世界与设定 → 世界起源 → 力量体系). Maintain the overview, structured rules, and level entries on one page. Structured rules include the system name, description, level list, and cultivation constraints. World settings in the world engine uses the same entry.

The separate Power system navigation item has been removed; old links open the power tab within World origin. Existing overviews, structured rules, and record identities are preserved without automatically overwriting each other. Review inconsistencies before editing. For multiple worlds, select the current world before changing its rules.

## Characters and relationships

Manage protagonists, supporting characters, NPCs, and passersby by category. Record action-relevant motivations, personality, goals, weaknesses, history, and relationships. When completing a character with AI, check the selected fields and preserve established details.

The relationship graph explains connections. After prose introduces a new relationship or knowledge change, review the relevant candidates; editing a profile alone does not update all history.

## A practical preparation checklist

- The chapter has a goal that can become action.
- Key characters' goals conflict or constrain one another.
- Required locations and rules are clear.
- Creative rules do not contradict one another.
- This round's AI candidates have been confirmed.

Next: [Outlines, scene beats, and prose](/en/features/longform/writing).

## November 29: History overview, timeline and independent keyword drafts

In Worlds and settings → Historical timeline, select the current world/partition. Overview is read-only; even a single multiworld partition is selected explicitly instead of carrying the previous work's selection. Overview, calendar, event final text/impact/creative intent and keyword long text support safe Markdown and source editing. Return to reading only after actual persistence; failures retain input (#698/#739/#803).

Draft overview/calendar separately and expand each Current template to adjust the method. More history drafting → Jointly draft overview and calendar produces two candidates in one request, both initially unselected. Edit/adopt independently: selecting only overview leaves the calendar unchanged, and calendars do not automatically convert timeline events. Reload recovers original candidates; changed sources require review (#808/#811/#837).

Draft timeline events from scratch or supplement existing history, then edit/select individual candidates to add. Bridge two events requires distinct start/end records and adds selected new events without changing endpoints. AI refine this event fixes the original record and updates only selected fields. Blank numeric years mean unspecified; explicit zero means the origin. Relative/fictional dates retain text without inferred years or ordering (#812/#817/#839/#842).

Recommend keywords first allows multiple suggestions to enter Organize keyword drafts. Recommendation reasons do not become your creative opinions automatically. Each draft has independent name, category, period, time, place, content and creative direction. Deselecting retains text; deletion can be undone; identical names do not merge. Batch/single-field generation first enters selected fields into drafts, then explicitly create selected formal keywords. Existing keywords can separately refine content, direction, time range, place and brainstorming, leaving unselected fields unchanged (#823/#825/#830/#835/#853).

Tab cycles inside candidate dialogs. Esc saves before closing and is ignored during Chinese composition. Draft persistence and formal adoption have separate feedback. Retry failed saves instead of repeatedly generating. See [world engine](/en/features/world-engine) for the independent World entry; these slices do not establish full history-program acceptance.


## November 27 follow-up: generate and adopt a work cover

In settings, select a saved official Agnes connection under Work cover image connection; the current recipe uses `agnes-image-2.1-flash`. In the longform library, expand AI cover on the work card, enter a prompt (up to 8,000 characters), inspect What information will be sent, then select Generate. Only the current work title, synopsis, genres and this prompt are sent, without reading or sending chapter prose. A successful text connection test does not prove image permission; generation may incur charges. Manual image upload remains available.

The returned image is initially Not adopted. Inspect it and select Use as cover to write it to this work; Keep old cover leaves the current image unchanged. Adoptable images must meet the 5 MiB, 20-million-pixel and encoding limits. Failure retains the old cover and input. Stop waiting does not establish server-side cancellation.

Use Recover returned image or Recover image from saved raw response when those records exist; local recovery does not generate again. A late image from earlier inputs first requires View saved image before adoption. When the outcome is unknown, Generate a new image is a separate request with possible charges. Full backups include cover images, candidates and provenance. Based on [#685](https://github.com/yuanbw2025/storyforge/pull/685); the reviewed offline recovery of a historical real image does not establish new online generation or visual-quality acceptance.

Registered long text in story-core, character and outline candidates also supports safe Markdown reading. Click to edit through the original candidate editor. Returning to reading waits for actual candidate persistence; failure retains source with retry. Input is synchronized before switching raw structure, removing entries, adopting or rejecting. Finish Chinese composition first. A readable candidate still requires explicit adoption to enter the work; returning to reading is not adoption. Based on #696.


## November 27: save inspiration-template versions per work

In single- or multiworld reverse inspiration, expand the initially collapsed Current template panel. Choose a built-in or personal Template version, adjust parameters/Temperature, and wait for Saving to finish before generating. Singleworld, multiworld and separate works save independently. The displayed fixed version enters the actual generation request and survives reload. Based on #581/#682.

Follow latest default template tracks the module default; the first modification fixes the displayed version. Save as my version saves and uses the current content; Restore follow default returns to default selection. Temporary System/User edits are drafts for this work/module. If switching templates leaves a draft from another version unapplied, inspect it and explicitly Apply to current template or Clear text draft. This persistence covers single-/multiworld reverse inspiration; organization, comparison, deepening and other preparation actions retain their own configurations.

Conflicts/corrupt configuration retain original records. Copy needed temporary text before Reload, discard unsaved configuration and inspect current records rather than repeatedly saving/overwriting. Editing, deleting or reusing a global template ID does not replace an already fixed content version. Historical tasks retain their frozen requests.

## November 25: outline, story-core and inspiration capacity

Outline, whole-volume planning, replanning, story-arc, story-core, inspiration and creative-rule copilots no longer automatically turn old small output forecasts into dispatch caps. Explicit author/template limits and existing Skill checks remain. Batch scene outlines persist chapter candidates individually; on recovery, verify completed chapters and continue unfinished ones without resending completed work. Longer plans do not establish whole-volume production or literary-quality acceptance. Based on #602/#604/#605/#606/#607/#611; see [usage](/en/guides/token-cost).

## November 23: complete plans and long candidates

New Master plans, dependencies, long instructions and summaries no longer lose later material to old fixed-count limits. Missing-dependency, cycle, authorization and field checks remain. Complete returned long-prose candidates retain matching raw responses, author edits, reload recovery and adoption without former 120k/200k character caps. Larger length hints must remain reliably representable positive integers; they do not guarantee service output capability or literary quality. Historical finite budgets and independent review/revision settings retain their contracts. Based on #565/#569/#573.

Size controls remain inside the editing area; tabbing to them does not leave/save it. Click an outside heading/navigation and check actual save status. In natural-field reading views, use Edit source to edit again. Failed saves retain drafts for explicit retry, not data clearing. Based on the current interaction checks in #576/#577.

## November 21: preparation actions and story core

Choose organization, direction comparison, focused deepening or uncertain/defined creative positioning instead of always running full reverse planning. Edit and confirm a preparation version for the same work; it does not automatically rewrite worlds, characters, story core or synopsis. Full reverse planning retains single-/multi-world modes. Based on #526/#531.

The seven story-core fields preview methods by field/operation. Panel, copilot and default calls use the same prompt-library configuration. Active author templates and per-run System/User edits enter actual requests; edited built-ins and user templates are retained. Old fixed requirement/candidate lengths are removed for story core, while actual service capacity, author output preferences and source permissions remain. This is not removal of budgets across all modules. Based on #556.

The humanity page no longer duplicates history navigation. Use Worlds and settings → Historical timeline for formal history. Existing records/manual compatibility reads remain without automatic deletion. Outer longform navigation is narrower; the mobile drawer keeps its behavior. Based on #539/#540/#559.

## November 19: library, setting layout and input sizes

The library displays an existing cover or placeholder, wraps long titles and groups secondary actions under More actions. Cover uploads are previews until explicitly saved for the current work; a complete AI-cover generation UI is not delivered here. Based on #480.

Step-based longform rules, origin, natural/human settings and history use compact headings/toolbars and wider candidates. Resize setting text, source, candidate and raw-structure fields by their handle, keyboard or size controls, or restore automatic sizing. Local preferences store numeric sizes; narrow viewports constrain display. Switching works isolates old layouts; IME drafts, failed-save retention and adoption keep their original paths. Based on #504/#505.

Creative-rule and worldview suggestions with many outlines no longer fail because their work-status compression declaration was missing. Source checks and author confirmation remain. Based on #485.

## November 17: deletion feedback for historical events and keywords

In Worlds and settings → Historical timeline (历史年表), check the event or keyword before confirming deletion. If storage deletion fails, the panel shows an error and retains the original record. Read the error, confirm the record remains, and retry from the same panel. Treat the record as removed only after successful deletion; do not clear site data to resolve this. Based on [PR #463](https://github.com/yuanbw2025/storyforge/pull/463).

## November 13: saving, recovery and usage checks

Review the actual volume/chapter candidates before adopting selected multi-volume outlines. Rejection or interruption returns to the existing candidate rather than starting another generation. Detailed-outline adoption keeps current author edits both immediately and after reload. Save character/worldview candidate edits before adoption; failed saves retain input, and concurrent confirmations of the same character name allow only one valid write. Sources: [#346](https://github.com/yuanbw2025/storyforge/pull/346), [#399](https://github.com/yuanbw2025/storyforge/pull/399), [#411](https://github.com/yuanbw2025/storyforge/pull/411).
