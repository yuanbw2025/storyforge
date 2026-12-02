# Make your first AVG from your own text and assets

Use System and effects assembly (experimental) to create a preview you can play, save and resume in StoryForge. Start with author text and legitimately imported assets; experimental image/audio factories are not prerequisites. AVG remains preview software, without a promise of one-click commercial games or standalone installers.

## Expected results

You will have an editing draft, individually adopted production records, a playable preview and player saves. These are distinct: editing a draft does not rewrite old previews, and saving gameplay does not save uncommitted author edits.

## 1. Prepare and select a world version

1. In World engine → My worlds, choose/create a world and prepare the characters, places and background needed for this scene; a complete encyclopedia is unnecessary.
2. Inspect and seal it under Versions and sealing. A saved world draft is not yet a formal AVG source. See [world engine](/en/features/world-engine).
3. Open AVG → Library → New AVG. In its World engine page choose the exact sealed version and Select this version. If the list is empty, seal the world first instead of repeatedly creating AVG works.

## 2. Save the creative direction

In Workbench → Story and experience, enter the title, player role/protagonist, opening/core goal, experience focus, aspect ratio and target duration. Start with a short scene, such as choosing whether to hand an envelope to its keeper.

Set choice boundaries and ending targets under Routes and ending goals. Save production plan or Save and continue persists a plan, not all dialogue/images/audio. Use Plan consultation only when you want model assistance; inspect and confirm its candidate. Discussion is not a released game.

## 3. Open assembly and choose a preset

In Production flow → System and effects assembly (experimental), select Open system and effects workbench. The adjacent Enable automatic production is not a prerequisite for this author-input assembly path.

Choose Linear reading and stage or Choices, knowledge and objects under Engineering configuration. The former helps establish dialogue playback; the latter demonstrates objects and conditional choices. Presets are engineering starting points, not your original finished work. Choose before editing: switching presets replaces the current editing model.

Select Save editing draft and wait for Draft saved. Read saved version reloads an existing draft rather than preserving unsaved input.

## 4. Edit dialogue, choices and rules

1. In Dialogue and choices select a scene and edit each line/speaker. Choose Narrator for narration; Add a line and Delete this line manage lines.
2. Edit existing choice labels. To change branch destinations, conditions or effects, expand Advanced configuration: complete rules, scripts and staging, edit the corresponding structure and Apply advanced configuration to editing draft. This accepts configuration, not executable code; invalid structures are rejected.
3. In System rules check variable initial values and numeric bounds. If a choice requires knowledge, an object or a condition, ensure the player can obtain it first. Changing a choice label does not change its condition.
4. Save. Initially preserve preset scene/character/line identities to avoid dangling references. Follow full structural checks after edits instead of altering evidence to bypass errors.

## 5. Import assets and configure staging

In Assets choose a file, supply name, purpose, provenance/license and alternative text, then use the panel's import action. Explicitly select an existing replacement target where appropriate. Uploading is not stage binding.

In Staging and voice check the scene/line bindings and timing for backgrounds, characters and audio. Reference-only images differ from performance assets; audio needs correct playback positions/mixing. First complete a preset without generated media, then add assets individually to isolate problems. See [AVG images and audio](/en/guides/avg-ai-media).

## 6. Prepare, start and adopt individually

1. In Production and preview save all edits, verify the world/scene/asset inventory and fill Author input declaration.
2. Select Prepare production plan and inspect Current plan and investment boundary. If disabled, resolve unsaved input, missing world or an unfinished production record first.
3. Select Confirm plan and start assembly. This authorizes production but does not adopt every item.
4. Handle System rules, then scene scripts, then Staging and media. For each, Save candidate, expand its exact content, review/check the declaration and Confirm adoption. Resolve upstream dependencies instead of starting again when downstream buttons are unavailable.
5. After all required items are adopted, select Execute assembly and generate new preview. Continue once New preview frozen, ready to play appears. Failures retain inputs for correction.

## 7. Play, save and revise

Select Play this preview. Check reading order, characters/backgrounds, each choice condition, destination and ending. Save under Play → Saves and routes and actually load it once, verifying the same version.

To edit dialogue/assets, return and choose Start revision from this preview. Save changes and prepare a new version; old previews/saves remain. To replace an already-started plan use Stop and retain current assembly, prepare new version rather than modifying runtime records.

## 8. Preserve results and understand release limits

Export full backup outside the browser. A backup is not a standalone player. Where eligible continue in Release and versions or Local prototype version acceptance. Some professional image/audio paths have not opened local prototype release and allow only preview/backup; follow the current notice.

## Troubleshoot by symptom

| Symptom | Check first | Next action |
| --- | --- | --- |
| No world version | Was only the draft saved? | Seal in world engine, then select |
| Start unavailable | Draft, world, current run and experimental notices | Save/resolve each notice, do not recreate repeatedly |
| Adoption unavailable | Upstream adoption and author declaration | Inspect the exact candidate and explicitly adopt |
| Image exists but is absent on stage | Purpose, scene/character binding and preview version | Revise binding and generate a new preview |
| Reload shows older content | Draft, candidate or frozen version? | Resume the correct record without overwriting old saves |
| No standalone export | Is this path preview-only? | Keep a full backup; an engineering package is not an installer |
