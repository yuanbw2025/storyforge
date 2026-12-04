<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-your-first-avg-from-your-own-text-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="create-your-first-avg-with-your-own-text-and-assets" class="project-doc-anchor" aria-hidden="true"></span>Create your first AVG with your own text and assets {#用自己的文本和素材做第一个-avg}

## <span id="first-play-both-preset-paths-before-changing-them" class="project-doc-anchor" aria-hidden="true"></span><span id="before-editing-a-preset-for-the-first-time-play-through-both-of-these-routes" class="project-doc-anchor" aria-hidden="true"></span>Before editing a preset for the first time, play through both of these routes {#第一次改预设-先把这两条路线试玩通}

**“Linear Reading and Stage”:** Keep the default rules for the first assembly. The opening state is “Lights Off.” Select “Turn On the Lights” to enter “Lights On.” The Boolean variable `lit` changes from false to true, and the stage shifts from a nighttime palette to a daytime palette. Confirm this path before editing the dialogue, title, and background so you can tell whether any problems come from the rules or the new material.

**“Choices, knowledge and items”:** At the desk, open your backpack. First “Inspect envelope”, then “Show it to the custodian”, and finally “Confirm handover”. You cannot complete the handover before inspecting the envelope. Inspection lets the player learn about the seal; showing it lets the custodian learn about it too. Only then are the handover conditions met. There is also a “Keep it for safekeeping” ending. Play through both routes separately and check the changes to items, knowledge and relationships.

### <span id="change-rules-not-only-choice-labels" class="project-doc-anchor" aria-hidden="true"></span><span id="change-the-rules-not-just-the-button-label" class="project-doc-anchor" aria-hidden="true"></span>Change the rules, not just the button label {#修改规则而不是只改按钮文字}

In “System Rules,” you can change initial variable values, numeric limits, and scene titles. Initial values affect new games and do not automatically change existing saves. Editing an option’s text only changes what is displayed; transitions, conditions, and effects are still governed by the rules.

To add or remove scenes or change conditions, expand “Advanced configuration: full rules, scripts, and staging.” Make changes one at a time to the existing valid configuration, keeping schema, version, and the identifiers used for cross-references. Don’t change a scene’s key without also updating references to it in scripts, entry points, or actions. After applying the advanced configuration, save it first. If validation fails, stay in the draft and fix the issues without starting assembly.

### <span id="make-media-actually-appear-on-stage" class="project-doc-anchor" aria-hidden="true"></span><span id="make-images-and-sounds-appear-on-stage" class="project-doc-anchor" aria-hidden="true"></span>Make images and sounds appear on stage {#让图片和声音真的出现在舞台上}

First import your assets under “Assets” and enter their names, uses, sources and licenses. Then go to “Staging and voiceover” to add backgrounds, character sprites, CG illustrations or sound. For each cue, choose **the dialogue location, timing before, during or after the line, the asset and the duration**. Character sprites also need a character and a horizontal position. If there’s no asset of the required type, the button is disabled. Uploading an asset alone won’t make it appear automatically.

Start by assigning one background to the opening line. Assemble it, verify it in a playtest, then add presentation elements one at a time. If you need to generate voice-over, check the actual availability requirements in the [Image and Sound Guide](/en/guides/avg-ai-media). Don’t change data to enable a button or bypass an experiment that isn’t available yet.


This tutorial follows “System and Effect Assembly (Experimental)” to create a version you can playtest, save, and restore in StoryForge. Start with the author’s text and legally imported assets. You don’t need to enable the experimental image and audio factories. AVG is still in preview. This tutorial does not promise one-click generation of a commercial game or a standalone installer.

## <span id="expected-results" class="project-doc-anchor" aria-hidden="true"></span><span id="what-you-should-have-when-you-re-done" class="project-doc-anchor" aria-hidden="true"></span>What you should have when you’re done {#做完后应当得到什么}

You’ll have an editing draft, a production record confirmed item by item, a playable preview, and your own player save. These are separate records: changing the draft won’t automatically update an earlier preview, and saving game progress won’t save author edits that haven’t been submitted.

## <span id="_1-prepare-and-select-a-world-version" class="project-doc-anchor" aria-hidden="true"></span>1. Prepare and select a world version {#_1-准备并选择世界版本}

1. Go to “World engine → My worlds”, select or create a world, and fill in the characters, locations and background needed for this scene. There is no need to write an entire encyclopedia first.
2. Go to “Versions and archiving” to check and archive the version. Saving a world draft alone does not qualify it as a source for formal AVG production. For detailed steps, see [World engine](/en/features/world-engine).
3. Open “AVG → Work library → New AVG”. On the “World engine” page, select the exact version you just archived and click “Select this version”. If there are no options, return to the world page and finish archiving rather than repeatedly creating new AVGs.

## <span id="_2-save-the-creative-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-save-the-production-direction" class="project-doc-anchor" aria-hidden="true"></span>2. Save the production direction {#_2-保存制作方向}

Go to “Production Desk → Story and Experience” and enter the title, the player’s role or protagonist, the opening and main objective, the experience focus, the aspect ratio, and the target duration. To start, you can make a short scene: for example, the protagonist decides whether to hand the envelope to the custodian or keep it.

Open “Routes and Ending Goals” and define the limits on player choices and the goals for the endings. Click “Save Production Plan” or “Save and Continue.” The expected result is that the plan record has been saved; this does not automatically generate all dialogue, images, or audio. Use “Plan Discussion” only when you want the model’s help discussing the plan, and review the candidates before confirming. The outcome of the discussion is not the official version of the game either.

## <span id="_3-open-assembly-and-choose-a-preset" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-open-the-assembly-workbench-and-select-a-preset" class="project-doc-anchor" aria-hidden="true"></span>3. Open the assembly workbench and select a preset {#_3-打开组装工作台并选预设}

In “Production workflow”, go to “System and effect assembly (experimental)” and click “Open the system and effect workbench”. Authors do not need to select the adjacent “Enable automatic production for this work” option to assemble systems and effects this way.

In “Project Configuration,” select “Linear Reading and Stage” or “Choices, Knowledge, and Objects.” The first is useful for getting the dialogue working first; the second lets you see how objects and conditions affect the available choices. A preset is a starting point for your project, not your finished original work. Decide which preset to use before revising your draft. Switching presets repeatedly will replace the model you’re currently editing.

Click “Save Editing Draft” and wait for “Draft Saved.” “Load Saved Version” retrieves an existing draft and cannot be used to retain unsaved input.

## <span id="_4-edit-dialogue-choices-and-rules" class="project-doc-anchor" aria-hidden="true"></span>4. Edit dialogue, choices, and rules {#_4-修改对白、选项和规则}

1. Open “Dialogue and Choices,” select a scene, and edit the text and speaker for each line. For narration, select “Narrator.” Use “Add Line” to add dialogue and “Delete This Line” to remove a line you don’t need.
2. Edit the display text of existing choices. To change a branch target, condition, or effect, edit the relevant structure in “Advanced Configuration: Full Rules, Scripts, and Staging,” then click “Apply Advanced Configuration to Editing Draft.” This is not a field for entering executable code; invalid structures will be rejected.
3. Open “System Rules” and check the initial values and numeric ranges of the variables. If a choice requires a piece of knowledge, an item, or a condition, make sure the player can actually acquire the knowledge or item or meet the condition beforehand. Changing only the choice text does not automatically change its conditions.
4. Save the draft. Start by keeping the preset’s stable identifiers for scenes, characters, and lines, so you don’t leave dangling targets by changing only reference names. After changing the structure, follow the results of the full check in the interface. Do not manually edit credentials to bypass errors.

## <span id="_5-import-assets-and-configure-staging" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-import-assets-and-configure-the-staging" class="project-doc-anchor" aria-hidden="true"></span>5. Import assets and configure the staging {#_5-导入素材并配置演出}

Open “Assets,” select a file, enter the asset name, intended use, source and licensing details, and alt text, then use the panel’s import action. You can explicitly select an existing asset to replace. Uploading a file alone does not link it to the stage.

Open “Staging and voice acting” and check how the current scene and dialogue connect to backgrounds, characters and audio, including their timing. Images used only as references and images used in the actual staging serve different purposes; check audio playback positions and overlaps. For a first pass, you can finish a preset that does not depend on generated media, then add your own assets one at a time to make problems easier to locate. See [AVG graphics and sound](/en/guides/avg-ai-media) for the AI production steps.

## <span id="_6-prepare-start-and-adopt-individually" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-prepare-start-and-accept-items-one-by-one" class="project-doc-anchor" aria-hidden="true"></span>6. Prepare, start, and accept items one by one {#_6-准备、开始并逐项采用}

1. In “Production and Playtesting”, save all edits and confirm the world source and the list of scenes and assets. Fill out the “Author Input Declaration”.
2. Click “Prepare Production Plan” and review “Current Production Plan and Resource Limits”. If the button is unavailable, address any unsaved input, missing world, or active production record that has not been closed.
3. Click “Confirm Plan and Start Assembly”. Only this step authorizes this production run. It does not mean that all content has been accepted.
4. Work through “System Rules” first, then the script for each scene, and finally “Presentation and Media Assets”. For each item, click “Save Candidate”, expand it to see its exact contents, verify them, check the declaration box, and then click “Confirm Acceptance”. If a later button is unavailable because an earlier item has not been confirmed, go back and resolve the dependency rather than starting production again.
5. Once all required items have been accepted, click “Run Assembly and Generate New Preview”. Do not continue until you see “New preview is frozen. You can start playtesting.” If the operation fails, your original input remains available. Use the error message to address what is missing.

## <span id="_7-play-save-and-revise" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-playtesting-game-saves-and-rework" class="project-doc-anchor" aria-hidden="true"></span>7. Playtesting, game saves, and rework {#_7-试玩、存档和返修}

Click “Play this preview.” Check the order of the text, the characters and backgrounds, the conditions for each choice, the destination scenes, and the endings. Save your progress in “Play → Saves and Routes,” then load the save to make sure it restores the same version.

To change dialogue or assets, return to the production page and select “Start revising from this preview,” then save your changes and prepare a new version. The previous preview and saved game are kept. If you’ve already started but need to switch plans, use “Stop, keep the current assembly, and prepare a new version.” Don’t tamper directly with the run records.

## <span id="_8-preserve-results-and-understand-release-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-retaining-results-and-limits-on-publication" class="project-doc-anchor" aria-hidden="true"></span>8. Retaining Results and Limits on Publication {#_8-保留成果与发布边界}

Click “Export Full Backup” and save the file outside the browser. A backup is not a standalone player. When the requirements are met, continue with “Publishing and Versions” or “Local Prototype Version Acceptance.” Publishing local prototypes is not yet available for some professional visual and audio workflows; for those workflows, you can only playtest and back up your work. Follow the instructions currently shown.

## <span id="troubleshoot-by-symptom" class="project-doc-anchor" aria-hidden="true"></span><span id="troubleshoot-by-symptom-when-you-re-stuck" class="project-doc-anchor" aria-hidden="true"></span>Troubleshoot by symptom when you’re stuck {#卡住时按现象查}

| Symptom | What to check first | Next step |
| --- | --- | --- |
| No world version | Did you only save a draft? | Return to the world engine, seal the world, then select a version |
| Start button disabled | Draft, world, current production record and experimental feature notices | Save and address each notice without creating duplicate records |
| Candidate confirmation button disabled | Upstream acceptance and the author’s verification statement | Review the exact candidate, then explicitly accept it |
| Image exists but does not appear on stage | Intended performance use, scene and character bindings, and current preview version | Revise the bindings and generate a new preview |
| Old content still appears after refresh | Did you save a draft, a candidate or a frozen version? | Continue from the correct record without overwriting the old save |
| No standalone game export button | Does the current workflow only support local previews? | Keep a full backup; the project package is not an installer |
