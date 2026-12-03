# Multiple worlds, locations, and maps

## Walkthrough: define places before checking a map

1. Confirm the active world under **Work overview → Multiple worlds**. A single-world story does not need extra worlds just to draw a map.
2. Under **Locations and maps**, describe places needed for the scene with terrain, adjacency and travel constraints: “The old port is on the east bank at the river mouth; salt fields lie north; the lighthouse is reached along the causeway.” Adjectives such as “grand” do not specify geography.
3. Check each location’s world and name against the manuscript. Inspect records when names repeat across different planes.
4. Save settings before using map tools. Configure an image connection if generation requires it. Check rivers, routes, adjacency and scale in the resulting preview; attractive artwork alone does not establish correctness.
5. A map is a visual reference. Editing it does not automatically revise location entries, travel in prose or a frozen world. Update affected content explicitly, then save and back up.

For a shareable world, continue through **Derive world → Review in world engine → Seal**. A map image is not a world version, and a world’s semantic sharing scope is not a bundle of every product image.


## When multiple worlds help

If worlds, planes, or eras have different rules, locations, and character affiliations, manage their scopes and passages under Work overview → Multi-world settings (作品概况 → 多世界设置).

Check the current world before editing a module. Identical character names do not imply the same entity; different worlds' power rules must not be mixed automatically. A cross-world passage is an explicit relationship, not universal interoperability.

## Location library, geography, and maps

Open Worlds and settings → Locations and maps (世界与设定 → 地点与地图) to switch between the location library, geography, world map, city entries, and association preview. Old geography and map links still open their corresponding views. Location entities, geographic trees, and map layouts keep their original data; equal names do not trigger automatic merges. City entries can explicitly link to existing locations, and the preview distinguishes those references from unmapped records.

| Entry | Main content |
| --- | --- |
| Location library | Identifiable places and their narrative purpose |
| Geography settings | Environments, regions, and spatial relations |
| World map | Visual geography and entity positions |

A map does not replace location descriptions. Plausible travel also depends on distance, transport, rules, and story time.

## After generating a map

Generation produces a candidate first. Preview its configuration, named entities, and spatial relations. Only Confirm this map (确认使用此地图) replaces the official map; discarding the candidate preserves the original.

Check geography before generation and important locations, adjacency, and connectivity afterward—not just visual appeal. The 3D map remains a Labs feature marked unavailable in the UI.

## When to derive a world

To provide confirmed novel settings to other products, use Derive world (派生世界), specify scope, and inspect the result. Both sides are maintained separately afterward; map, character, or rule changes do not automatically synchronize back to the source work.

Related: [World engine](/en/features/world-engine) · [Sealing and references](/en/concepts/versions).

## December 1: Markdown reading for resource overviews

Saved overviews in Natural environment → Natural resources now render safe Markdown like the other long fields. Use Edit source and the original save flow before returning to reading. Reading does not rewrite source, line breaks or other resource categories and makes no model call (#904).


## November 29: Targeted power rules and growth-path creation

Open World origin → Power system and select the Rule-details record first; identical names do not default to the first record. Overview, rule details, growth paths and legacy level text keep separate provenance. Paths are not children of the selected rule record. Stage diagrams retain stable identities, prerequisite edges, branches and joins (#751/#754/#798).

Field AI actions fix the target for drafting/refinement. Whole-path planning also produces editable candidates, recoverable after saving/reload before explicit adoption. Only authorized fields change; changing page selection cannot redirect an old candidate to another record. Changed sources, deleted targets or failed writes retain candidates and reject overwriting. Review reference impact and confirm before deleting a path rather than rebuilding to bypass errors (#784/#792/#798).

New V2 Expand inserts additions at frozen original line anchors, preserving existing paragraphs, whitespace, CRLF and object switches. Review the complete candidate before adoption. Author edits remain possible; historical tasks recover with their original codec (#706). Geography, places, world groups/relations, rules and deity/resource leaves show save status from actual field commits/readback, with local retry. World-rule errors are no longer displaced by unrelated notices (#707/#709/#745/#749/#756/#763/#809). Ordinary worldview writes, such as toggling deities, reacquire actual field evidence so subsequent child fields remain editable through the original save flow, retaining conflict/cross-world protection (#738).


## November 27 follow-up: Markdown for more setting descriptions

World-origin, humanity and world-engine long fields, plus resource, story-core, power/cultivation descriptions, character relations and reference key points now use safe Markdown reading with explicit source editing. Codex detailed descriptions and custom fields declared as `longtext` also support reading/editing source. Names, single-line introductions, numbers, enums and JSON retain their original inputs. Reading or switching to source does not call AI. Based on #688/#693/#694.

Failed reference saves keep editing open; deleted records or records from another work cannot report successful persistence. First saves of world settings/story core preserve full raw text and whitespace and roll back together on failure. Save indicators follow actual persistence support; not every connected field has the same Saved receipt. Finish Chinese composition before leaving; retry failures without clearing the work.

After returning from precise comparison, you can immediately select all and replace. Delayed restoration of the old selection no longer overrides the author's new selection. Without a new action, original cursor/scroll restoration remains. Full copying, raw text and adoption rules remain; this does not establish long-text performance or physical-IME acceptance on all devices. Based on #692.


## November 27: maps admit verified empty sources

When geography, codex or location records do not yet exist, sources explicitly confirmed empty by the registered assembler may be omitted rather than mistaken for truncation. Missing nonempty sources, absent empty-source evidence and actual clipping still reject before model dispatch. Inspect material/errors rather than inventing records to bypass messages. Source, candidate and map-save flows remain. Based on #670.

## November 25: exact comparison and complete map sources

Worldview expansion/polish candidates offer Previous/Next change, Copy original/Copy candidate and Locate in candidate. Expand collapsed ranges before selecting, or copy a whole side. Exact comparison uses the frozen adoption baseline. Invalid sources, display limits or computation failures retain full drafts with an explicit fallback rather than truncating formal content. Text differences do not verify facts; development records retain bounded performance evidence rather than treating merge as all-device acceptance. Based on #525.

World expansion/map assembly use evidenced capacity of the actual routed creative model and freeze that budget for recovery. Evidenced small windows are not enlarged by old reference values. Missing or clipped registered map sources stop before the model request. Automatic map output stays automatic; explicit author limits are checked against the contract. Retain settings, candidates and checkpoints before recovery. Based on #610/#647/#649/#650.

## November 23: setting-field length and recovery

World-setting fields admitted to V2 use complete registered sources and support Automatic/task-based, Approximate, Exact or Range length intent. Expansion uses the counting-basis choices shown in the panel. Check actual panel counts rather than model-reported word counts.

When explicit intent is unmet, internal revisions must improve deviation. Complete rounds/the best draft remain with actual round/count indicators, without a fixed revision-count quota. No progress or unknown outcomes retain existing content; unknown requests are not automatically resent. Review/edit unmet drafts before explicit adoption or rejection. Recovery uses the original setting-task identity and preserves raw responses. Received text that failed candidate validation is view-only, not adoptable. Based on #578.

This scope covers setting fields, not a completed redesign of prose, post-chapter work, all products or every source limit. Historical runs/node compatibility remain, as do author confirmation, scope/version and stale checks.

## November 21: saving and reading five natural-world fields

Longform World structure, Territorial dimensions, Landform distribution, Mountains/rivers and Regional climate display actual local-save status. Saved locally appears only after a committed database write and matching readback. New drafts, IME tail events and late acknowledgements cannot falsely signal success; failed saves retain text for retry. Based on #511.

These five fields support safe Markdown reading with View source, Copy source and explicit source editing. Selection, double-click, links and horizontal scrolling remain reading actions. Raw HTML stays literal, images do not load, and code/tables scroll within the panel. Return to reading only after matching save acknowledgement. Other fields, chapter prose and a complete Markdown editor are outside this delivery. Based on #515.

Even when edited state text returns to its original value, external changes retain the conflict decision until explicit reload, replace, conflict-free save or discard; metadata refresh cannot silently close editing. Based on #510.

## November 19: 2D atlas and three visual styles

Choose Sketch map / Illustrated map / Continuous painting in the world map. Sketch uses paper and line symbols; Illustrated offers Chinese or European assets. Existing settings produce a bounded geometry candidate for review and explicit adoption. Styles share the layout without adding geographic facts. Based on #493/#495/#501.

Filter 18 layers, zoom/pan, return to the full map, adjust labels and export the current style as PNG. Lake holes/islands, shared coastlines and roads across water use shared geometry; authors must still review the image.

All three styles offer Procedural rendering or AI art enhancement. Procedural maps require no image API. Enhancement first presents the original and a candidate side by side; it is applied only after you choose “Use this base map”. Mountain and woodland materials are constrained to their existing footprints. The application continues to control coastlines, water, roads, rivers, settlements and labels; mountains and forests remain independently filterable. Review the model's internal details.

Under “Image connection and enhancement candidates”, choose a saved API preset, enter the image model, and select its image protocol and capability. The image connection can differ from the writing connection. Text-only, vision-only and text-to-image-only connections do not enable reference-image repainting. Adapters cover Agnes reference images, OpenAI-compatible image edits and Gemini native Interactions; actual availability depends on the service and account permissions. Each request produces one candidate and may consume the service's quota. Failure or cancellation never automatically resends a request or clears the current map.

Adopted images can be saved in the local viewing cache and restored on refresh or when returning to the same map without generating again. Switching the production method back to procedural rendering retains the saved enhancement. Changes to land, mountains, woods or the seed pause the old enhancement and offer export or regeneration. Renaming labels or editing settlements and roads does not require repainting.

**The local viewing cache is excluded from complete project backups. Export a base-map package before changing devices or clearing browser storage.** A failed save retains the current-session image and offers export. Package import checks terrain, style, image format and dimensions. Legacy whole-image packages remain importable in Continuous painting, but their baked-in natural features cannot be filtered separately. This is not a 3D or game-publication feature.

## November 13: saving, recovery and usage checks

Wait for worldview/geography drafts to save before switching worlds, works or groups. Failures retain the draft and offer retry; another group's successful save does not clear this draft's error. Empty groups do not show the preceding group's locations. Concept-map preview failures can retry local decoding without replacing the original image. World-rule save failures retain their current draft. Sources: [#332](https://github.com/yuanbw2025/storyforge/pull/332), [#367](https://github.com/yuanbw2025/storyforge/pull/367).


Longform settings serve the current work; independent worlds in the world engine support sealing and reuse. Editing longform settings does not require converting the novel into a separate world.
