<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-playtest-and-export-your-first-text-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="create-playtest-and-export-your-first-text-adventure" class="project-doc-anchor" aria-hidden="true"></span>Create, playtest, and export your first text adventure {#制作、试玩并导出第一款文字冒险}

The screenshots below were taken on December 2, 2026, in the actual local development build, using an isolated fictional demo workspace and built-in works. Click an image to enlarge it and use the captions to find the corresponding buttons. The author’s plan, preflight checks, and play in the built-in works are labeled separately. Connection domain names have been masked.

This tutorial is for authors: create a short adventure from a sealed world, complete with an opening, quests, actions, and an ending, then verify the saved games and delivery files. Text adventures are currently in preview; completing the technical workflow does not automatically make your adventure a community recommendation.

If you’d like to try a ready-made story first, see the [examples that don’t require an API](/en/guides/examples). One of them, “Fog Harbor: The Lost Tide Bell,” is an AVG. To play a text adventure, use an eligible published text-adventure game package. “Recover the lighthouse key before high tide” below is only an **example creation goal**. You’ll need to make it yourself; don’t mistake the local flagship development record for a finished, downloadable game that comes included.

## <span id="_1-prepare-a-world-that-supports-a-short-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-prepare-a-world-that-can-support-a-short-adventure" class="project-doc-anchor" aria-hidden="true"></span>1. Prepare a world that can support a short adventure {#_1-准备一个能支撑短冒险的世界}

Go to “World Engine → My Worlds” and prepare a few connected elements: a lamp repairer looking for a key, a custodian, a dock and a lighthouse, a rising tide as the backdrop, and a list of facts the AI must not rewrite. After checking everything, go to “Versions and Archiving” to archive it.

The author can explicitly derive a world draft from the novel, then review and seal it. A novel draft cannot be used directly as the formal source for a game. Deriving a world draft does not change what the original novel belongs to, and changes made in the game are not automatically written back to the world.

Check text model calls and task routing in [Model settings](/en/getting-started/model-config). If you choose to use illustrations, also check the current image service and the source of the usage rights. Create a [full backup](/en/guides/backup-restore) first and set aside a budget for calls that you’re comfortable with. Review model estimates and provider bills separately.

[![In “Versions and Archiving,” first freeze the revision and publish a version of the world, then hand it off to a specific product from the right-hand side. This step does not create a game yet.](/images/tutorials/en/interactive/shared-world-release.png)](/images/tutorials/en/interactive/shared-world-release.png)

*Figure 1: In “Versions and archiving,” first freeze the revision and publish a world version, then hand it off to a specific product from the panel on the right. No game has been made at this point.*

## <span id="_2-save-the-brief-under-product-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-open-product-direction-and-save-the-production-brief" class="project-doc-anchor" aria-hidden="true"></span>2. Open “Product direction” and save the production brief {#_2-进入-产品定向-保存制作简报}

On the world version page, click “Hand off to text adventure”, or go to “Text adventure → Product direction”. Check the “Authoring workspace” first. If you see “Automatic game production requires project authorization”, click “Explicitly enable for the current project”. This switch opens the production entry point for the current project; it does not replace authorization for this task. When starting a new production, select the correct “Frozen WorldRelease”, then enter the work’s goal, scope and asset requirements.

[![In “Product Direction,” enter the title, protagonist, and opening goal, then check the production quality, scope, and visual goals.](/images/tutorials/en/interactive/adventure-direction.png)](/images/tutorials/en/interactive/adventure-direction.png)

*Figure 2: In “Product Direction,” enter the title, protagonist, and opening objective, then check the production quality, scale, and visual goals.*


The first time, you can write your creative instructions like this:

> Create a small-scale harbor adventure. The player is a lamp repairer who must find the key before the tide comes in and decide what to do about the light being out. Preserve the keeper’s identity and the layout of the docks. Failure should still move the story into a new situation. Choices should have conditions that can be explained, resource costs, and different outcomes, not just a different closing line.

In “Text Adventure Product Contract,” use the “Quick Wizard.” Check that the default scope is suitable, then fill in the following:

| Setting | How to choose |
| --- | --- |
| Source handling | If material is scarce, choose “Expand sparse sources first”. If you already have detailed worldbuilding, choose “Preserve the depth of rich sources”. If you have a complete author’s outline, choose the corresponding option. |
| Narrative perspective | Choose first or second person and keep it consistent throughout. |
| Visibility of consequences | Start with “Show explicitly” to make conditions, costs and outcomes easy to understand. |
| Desired emotional experience | For example: “Feel urgency at first, earn trust through investigation, and take responsibility for your choices at the end.” |
| Illustration requirements | Start with a level you can manage. It should be possible to finish the game with text alone. |

When you need exact quantities, switch to “Advanced controls” and check each setting in turn: macro-regions, regions, locations, scenes, side quests, regional events, minimum viable routes, and choice density. Higher counts generally increase production and review costs; don’t max out every setting just for the sake of “completeness.”

[![Scroll down to “Text Adventure Product Contract” to configure source handling, point of view, consequence transparency, and emotional goals.](/images/tutorials/en/interactive/adventure-wizard.png)](/images/tutorials/en/interactive/adventure-wizard.png)

*Figure 3: Scroll down to “Text Adventure Product Contract” to configure source handling, point of view, consequence transparency, and emotional goals.*


1. Read and acknowledge the “Four Boundaries,” check the rules, the read-only status of the source, and the rights to the materials, then click “Analyze Playable Starting Point.” This reads the sealed world and offers traceable suggestions without creating a build or making any model calls to produce content.

[![After filling in and confirming all four boundaries, first click “Analyze playable starting point”. This does not start production yet.](/images/tutorials/en/interactive/adventure-analysis-entry.png)](/images/tutorials/en/interactive/adventure-analysis-entry.png)

*Figure 4: After filling in and confirming all four boundaries, first click “Analyze playable starting points”. This does not start production yet.*


2. In “Traceable Starting Point,” choose a main storyline, subplot, character, or custom starting point that suits this work. Check what will be read this time, what must be kept, and what must not be changed.

[![After analysis, review “Traceable starting points” and select the option that suits this work. The current selection is highlighted.](/images/tutorials/en/interactive/adventure-starting-points.png)](/images/tutorials/en/interactive/adventure-starting-points.png)

*Figure 5: After the analysis, review “Traceable starting points” and select the option that suits this work. The current option is highlighted.*


3. Click “Generate strict brief” and review the review summary, scale, media assets, and open items. Resolve the blockers, then click “Save brief revision”. These steps prepare the brief deterministically; they don’t produce content automatically. Before leaving, confirm that the production record has appeared. Unsaved form input does not count as a saved brief.

[![After analysis, “Generate strict brief” appears, followed by “Save brief revision”; check the review summary below before saving.](/images/tutorials/en/interactive/adventure-brief-save.png)](/images/tutorials/en/interactive/adventure-brief-save.png)

*Figure 6: After analysis, “Generate strict Brief” appears, followed by “Save Brief revision”; check the review summary below before saving.*

**Saving the brief hasn’t started automatic production yet.**

## <span id="_3-authorize-separately-and-follow-production" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-authorize-separately-and-track-automated-production" class="project-doc-anchor" aria-hidden="true"></span>3. Authorize separately and track automated production {#_3-单独授权-跟踪自动制作}

Go to “Automatic production” and check the selected production record, current brief, model and budget. Once confirmed, click “Authorize as author and start automatic production”.

[![After the brief is saved, a separate “Author authorizes and starts automatic production” action appears. The screenshot stops before production starts and shows no fabricated progress.](/images/tutorials/en/interactive/adventure-production-start.png)](/images/tutorials/en/interactive/adventure-production-start.png)

*Figure 7: After the brief is saved, a separate “Author authorizes and starts automated production” option appears. The figure stops before production begins and shows no fabricated progress.*


Production breaks the work into tasks for the story, characters, routes and endings, main plot and subplots, quests, scene prose, dialogue, media assets and more. Check task dependencies, original responses and actual artifacts. A single model response does not mean the entire game is finished.

- **Awaiting author action:** Open the relevant source, proposal or character visual anchor and verify it before submitting confirmation.
- **Failed:** Check the error for the specific task, then return to the original entry point to revise, rework or continue. Advanced JSON revision is only for failed text tasks explicitly supported by the page. Preserve their format and stable identifiers.
- **Insufficient budget:** Keep the previous round first, then revise the budget or brief to create a successor production. Don’t keep clicking Continue and hoping for the best.
- **Unknown result:** Check the original task and candidate first. Don’t resend a paid call that may already have completed.

When you return, select the original production record to continue. Don’t create another game with the same name to resume the task.

## <span id="_4-check-playability-not-just-readable-prose" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-review-the-content-to-make-sure-it-s-playable-not-just-readable" class="project-doc-anchor" aria-hidden="true"></span>4. Review the content to make sure it’s playable, not just readable {#_4-审查内容-确保-能玩-而不只是-能读}

In the artifact review workbench under “Automated Production,” open each item in the current build and check it against “Locations and Maps,” “Items, Abilities, and Actions,” and “Quests and Endings”:

1. **Start with action.** Players know who they are, what their current goal is, where they can go, and what to do first.
2. **Give quests clear causes and consequences.** Main quests, side quests, and regional events aren't just copies with different names. Side quests must be accepted before players can pursue them, and quest completion has real requirements.
3. **Make choices meaningfully different.** For example, negotiating for a key and finding an alternative must have different requirements or consequences; changing only the button labels isn't enough.
4. **Keep the character system consistent.** The attributes, skills, resources, equipment slots, and items required by the rules have corresponding data. Saying an item is present in the narrative doesn't mean it's already in the inventory.
5. **Make sure paths can reach a conclusion.** Check how the opening leads to the endings, how play progresses after failure, and whether the actual state determines which endings are available.

**If review flags a missing location**, open the scene identified in the message and check the exact place name in its title, summary or beats. If it is “Old Port” and the text only says “the pier”, try “the pier at Old Port” and review again. Use the original name for each message even after switching interface languages.

If revisions are needed, submit them through the current artifact’s revision entry point, then recheck the tasks and assembly results that depend on it. Do not directly modify frozen release packages or older archives.

## <span id="_5-review-images-under-quality-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-go-to-quality-and-assets-and-review-each-image" class="project-doc-anchor" aria-hidden="true"></span>5. Go to “Quality and Assets” and review each image {#_5-到-质量与素材-逐张审图}

If there are images, first check the visual direction and the character reference points, then review each actual image. Verify character identity, location, image content, text legibility, source, and usage rights. Send back any image that fails these checks and explain what’s wrong. Accept only images that pass.

As the author, confirm each image individually and complete the review acknowledgment required on the page. Passing an automated visual check does not mean the author has seen the image. Uploading, generating or accepting an image does not mean it is linked to the right scene either; check what actually appears during the playtest.

Review what’s blocking quality approval, make targeted fixes to the tasks that failed, and then recheck the affected downstream work. If the characters or maps have changed, do not use the previous version’s quality findings to clear the new version.

## <span id="_6-play-the-current-build-before-recording-real-acceptance" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-playtest-the-current-build-before-entering-actual-acceptance-results" class="project-doc-anchor" aria-hidden="true"></span>6. Playtest the current build before entering actual acceptance results {#_6-先试玩当前-build-再填真实验收}

Use the “Unreleased Playtest Build” from the current production record and verify that it is marked on screen as an unreleased playtest. First, play through one main route:

1. Read the opening, look around, talk to the characters present, and proceed using the actions currently available.
2. Check the quest log, accept a side quest, and verify that its stage changes. Try actions whose requirements aren’t met and make sure the messages are clear.
3. Open the character, inventory, and equipment panels, and check what actually happens when you acquire, consume, or equip items and improve skills.
4. Save before a key choice, continue to an ending, then verify a different route from an allowed branch or save.
5. Exit and reopen the same save, then check the location, quests, items, and current version. An ordinary refresh is not a full backup.

In a player that supports free-text input, describe what you want to do, to whom and how. Review the action your input was mapped to before confirming. AI narration cannot directly change the state governed by the rules. After switching saves, return to the original save to recover the original candidate. Do not apply late results to the new progress.

Return to “Quality and Assets” and complete the actual acceptance checks for this delivery tier. The author’s playtest of the main route must be linked to an actual session and its results. For “Human Playtest Coverage Acceptance,” you must also enter the identities of the actual playtesters, their sessions, and the corresponding declarations of independence. **Do not fill in records for human playtests that did not take place.** Commercial deliveries and formal community releases must also meet the requirements listed on the page for performance, the main route, human playtesting of both roles, and confirmation of each image. Automated play is not a substitute.

## <span id="_7-publish-and-choose-the-right-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-publishing-and-exporting-choose-the-right-deliverable-first" class="project-doc-anchor" aria-hidden="true"></span>7. Publishing and exporting: choose the right deliverable first {#_7-发布和导出-先选对交付物}

Go to “Publishing and Export” and verify the evidence for this version, its quality, and its media assets. Once the requirements are met, click “Revalidate and Publish Atomically”. Freezing creates a ProductRelease; editing the draft won’t change it. Choose the file that suits your purpose:

| What you want to do | What to use |
| --- | --- |
| Back up your own work, production data, and local progress | Make a full project backup and store it separately in a safe place |
| Let other StoryForge users install your work | Use a community or full-release game package that can be exported under the current conditions; use prototype packages only within their intended scope |
| Let players play directly in a browser without installing StoryForge | Once the standalone web export requirements are met, use “Export Standalone Web Game” |

The complete game package includes published storylines, characters, rules, and images. It does not include your player saves, API configuration, or full production records. Unpublished builds are not presented as official release packages. If the export button is unavailable, first read the notices about quality, rights, and delivery level.

**After exporting a community package**, the panel reports the result once. Check the file and version in your downloads before sharing. Exporting does not publish the work automatically. If it fails, use the panel message to check the requirements for that version before trying again.

Standalone web export requires a genuine release version, valid media assets, and the applicable human acceptance or community candidate eligibility. After downloading the ZIP, **extract the entire directory and host it using an HTTP/HTTPS server**; don’t send just an HTML file or treat double-clicking it to open it via `file://` as the standard way to run it. The player uses frozen content and rules, so players don’t need to enter your model key. It won’t upload the site for you automatically.

Before delivery, check the downloaded files yourself. Import the game package into an authorized separate workspace or open the web version at its hosted URL, play from the opening to the ending, and try restoring a saved game once. Changes to the web address, browser, or version may cause a different save storage area to be used, so keep the old package and the old address.

[![The product package and standalone web page buttons in “Publish and Export.” No formal release exists in the screenshot, so the buttons remain disabled. Complete the publishing and delivery gates described above before exporting.](/images/tutorials/en/interactive/adventure-export-gates.png)](/images/tutorials/en/interactive/adventure-export-gates.png)

*Figure 8: The product package and standalone web page buttons under “Publish and Export”. No official Release is shown yet, so the buttons remain disabled. Complete the publishing and delivery gate described above before exporting.*

## <span id="_8-revise-content-while-preserving-the-old-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-revise-one-part-and-keep-the-previous-version" class="project-doc-anchor" aria-hidden="true"></span>8. Revise one part and keep the previous version {#_8-修订一处内容-保留旧版}

Start a targeted revision from the confirmed content in the original production record. Specify what to change and the expected result, then generate a follow-up proposal for review. Once approved, redo only the affected parts, then repeat acceptance testing and publish again. Previous builds, releases, and saves are retained. Old saves do not switch to the new version automatically.

To make precise text changes while keeping the existing illustrations, expand “Revise the final draft and keep illustrations (advanced).” First, select “Download the editable current final draft.” Change only the permitted text, tasks, or choices, and keep the stable IDs and versions unchanged. After importing it back, review the differences and check which images are retained. Once you’ve confirmed, select “Create a revision and review it again.” If the source has changed, download the current final draft again. Do not manually change the version number to force the import.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="common-sticking-points" class="project-doc-anchor" aria-hidden="true"></span>Common sticking points {#常见卡点}

| Symptom | What to do first |
| --- | --- |
| No world available to select | Seal and select the exact version; verify which workspace it belongs to |
| The brief can be saved, but production won’t start | Check unresolved items, all four boundaries, the model and the budget |
| Production stops before the images | Check the visual direction and character anchors awaiting review, along with the specific task |
| There is text but no actionable choice | Check how quests, scenes and rules are assembled in the current build and look for blockers; don’t edit runtime data by hand |
| Playtesting succeeds, but final export is still unavailable | Check the formal release, human review, performance, media assets and delivery eligibility; passing preview doesn’t mean every check has passed |
| Web export says the player template hasn’t been built | Use the correct build or distribution containing the template. Keep the project; don’t edit data to bypass the check |

**Completion checklist:** Save the correct source and brief; explicitly start the process; open and review the actual output; complete the main path and recovery; meet the requirements of the selected delivery tier; make sure you can find the official version and the actual downloadable file. For more on current limitations and past improvements, see the [Text Adventure overview](/en/features/interactive/text-adventure).
