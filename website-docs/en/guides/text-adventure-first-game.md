# Make, playtest and export your first text adventure

Screenshots were captured in the actual local app on 2 December 2026, using an isolated fictional workspace and bundled games. The UI shown is Simplified Chinese; captions identify the controls. Click an image for full size. Author forms, preflight checks and bundled player sessions are labeled separately. Model endpoint information is redacted where shown.

This author tutorial takes a sealed world through a short adventure with an opening, quests, actions and endings, then verifies saves and delivery files. Text adventure is currently a preview. Completing its engineering workflow does not automatically qualify a work for community recommendation.

For supplied stories, see the [no-API examples](/en/guides/examples). Mist Harbor: Tide Bells is an AVG example. For text adventure play, use an eligible released text-adventure game package. “Recover the lighthouse key before the tide rises” below is a **sample creative objective**, not a bundled game. Local flagship development records are not proof of an included downloadable release.

## 1. Prepare a world that supports a short adventure

In **World Engine → My worlds**, prepare a small connected set: a lighthouse repairer seeking a key, a keeper, the dock and lighthouse, the rising tide, and facts AI must not rewrite. Review it, then seal it under **Versions and sealing**.

A novel can first be explicitly derived into a world draft, inspected and sealed. A novel draft is not a formal game source. Derivation preserves the original novel’s ownership, and gameplay does not automatically write back to the world.

Check text requests and task routing in [model settings](/en/getting-started/model-config). If using illustrations, also verify the current image service and asset rights. Download a [complete backup](/en/guides/backup-restore), set an acceptable call budget, and distinguish estimates from provider billing.

[![In Versions and sealing, freeze a revision and publish its world version, then hand it to a product on the right. This has not produced a game.](/images/tutorials/interactive/shared-world-release.webp)](/images/tutorials/interactive/shared-world-release.webp)

*Figure 1: In Versions and sealing, freeze a revision and publish its world version, then hand it to a product on the right. This has not produced a game.*

## 2. Save the brief under Product direction

From the world version page, choose **Hand to text adventure (交给文字冒险)**, or open **Text adventure → Product direction**. Check **Creation workspace (创作工作区)** first. If the page requests project authorization, choose **Enable explicitly for this project (为当前项目显式启用)**. This opens production controls without authorizing a run. For a new production, select the exact **Frozen WorldRelease**, then fill objective, scale and media requirements.

[![In Product direction (产品定向), fill title, protagonist and opening objective; review quality tier, scale and visual goals.](/images/tutorials/interactive/adventure-direction.webp)](/images/tutorials/interactive/adventure-direction.webp)

*Figure 2: In Product direction (产品定向), fill title, protagonist and opening objective; review quality tier, scale and visual goals.*


An initial instruction could be:

> Make a bounded harbor adventure. The player is a lighthouse repairer who must find a key before the tide rises and decide how to handle the blackout. Preserve the keeper’s identity and dock geography. Failure should lead to a new situation. Choices need explainable conditions, resource costs and different outcomes, not merely different closing sentences.

In **Text adventure product contract**, use **Quick wizard**, inspect the default scale and complete:

| Setting | How to choose |
| --- | --- |
| Source treatment | Expand sparse sources, preserve rich-source depth, or follow the author’s outline as appropriate |
| Perspective | First or second person, consistently |
| Consequence visibility | Explicit display initially makes conditions, costs and outcomes easier to check |
| Emotional target | For example: urgency, trust earned through investigation, and responsibility for the final choice |
| Illustration requirement | Choose an affordable level; text-only play must still support a complete playthrough |

For precise counts, use **Advanced control** to inspect regions, areas, locations, scenes, side quests, ambient events, minimum distinct routes and choice density. Larger counts generally increase production and review costs; maximizing everything does not establish completeness.

[![Scroll to Text adventure product contract (文字冒险产品契约) for source treatment, perspective, consequence visibility and emotional goals.](/images/tutorials/interactive/adventure-wizard.webp)](/images/tutorials/interactive/adventure-wizard.webp)

*Figure 3: Scroll to Text adventure product contract (文字冒险产品契约) for source treatment, perspective, consequence visibility and emotional goals.*


1. Read and confirm the four boundaries. Choose **Analyze playable starting points (分析可玩起点)**. This reads registered sealed-world sources and produces traceable suggestions; it creates no Build and makes no production-model call.

[![After completing and confirming the four boundaries, choose Analyze playable starting points. This is not the production start.](/images/tutorials/interactive/adventure-analysis-entry.webp)](/images/tutorials/interactive/adventure-analysis-entry.webp)

*Figure 4: After completing and confirming the four boundaries, choose Analyze playable starting points. This is not the production start.*


2. In **Traceable starting points (可追溯起点)**, choose the mainline, side story, character or custom start that fits your objective. Inspect reading scope and keep/forbid constraints.

[![Review Traceable starting points and select the appropriate option; highlighting marks the current selection.](/images/tutorials/interactive/adventure-starting-points.webp)](/images/tutorials/interactive/adventure-starting-points.webp)

*Figure 5: Review Traceable starting points and select the appropriate option; highlighting marks the current selection.*


3. Choose **Generate strict Brief (生成严格 Brief)** and review its summary, scale, media and unresolved decisions. Correct blockers, regenerate if needed, then **Save Brief revision (保存 Brief revision)**. This is deterministic brief preparation, not automatic content production. Verify that the saved production record appears before leaving; unsaved form input is not a saved Brief.

[![Analyze first to reveal Generate strict Brief and Save Brief revision. Inspect the review summary below before saving.](/images/tutorials/interactive/adventure-brief-save.webp)](/images/tutorials/interactive/adventure-brief-save.webp)

*Figure 6: Analyze first to reveal Generate strict Brief and Save Brief revision. Inspect the review summary below before saving.*

**Saving the Brief does not start automatic production.**

## 3. Authorize separately and follow production

Under **Automatic production**, check the selected production, current brief, model and budget, then choose **Authorize and start automatic production**.

[![A saved Brief exposes the separate Authorize and start automatic production control. The screenshot stops before starting; it does not depict completed production.](/images/tutorials/interactive/adventure-production-start.webp)](/images/tutorials/interactive/adventure-production-start.webp)

*Figure 7: A saved Brief exposes the separate Authorize and start automatic production control. The screenshot stops before starting; it does not depict completed production.*


Production separates story, characters, routes/endings, main/side quests, task scripts, scene prose, dialogue and media tasks. Inspect dependencies, original responses and actual artifacts; one model response is not a completed game.

- **Waiting for author action:** open the relevant source, plan or character visual anchors, inspect them and submit confirmation.
- **Failure:** read the task-specific error, then revise, repair or continue through its original control. Advanced JSON correction applies only to explicitly supported failed text tasks; preserve the required format and stable identifiers.
- **Insufficient budget:** preserve the original cycle, then revise the budget/brief for a successor production. Do not repeatedly click Continue hoping to bypass the limit.
- **Unknown result:** inspect the original task and candidates before resending a potentially completed paid call.

After leaving, select the original production record to continue. Do not create another game with the same name as a recovery method.

## 4. Check playability, not just readable prose

Open the current Build’s artifacts in the review area under **Automatic production**. Use **Locations and map**, **Items, abilities and actions**, and **Quests and endings** to check:

1. **An actionable opening:** player identity, objective, available destinations and first action are clear.
2. **Causal quests:** main quests, side quests and ambient events are not renamed duplicates. Side quests are accepted before progress; completion has real conditions.
3. **Meaningful choices:** negotiating for the key and finding an alternative need different conditions or consequences, beyond button wording.
4. **Matching character systems:** required stats, skills, resources, equipment slots and items exist in data. A mention in prose does not put an item in inventory.
5. **Reachable closure:** inspect opening-to-ending transitions, progress after failure and state-based ending eligibility.

Submit revisions through the current artifact’s controls and recheck dependent tasks and assembly. Do not edit frozen releases or old saves directly.

## 5. Review images under Quality and assets

For illustrated work, check visual direction and character anchors, then open every actual image. Inspect identity, location, composition, legibility, source and license. Reject unsuitable images with a specific explanation; accept suitable ones.

Complete the required author visual confirmations and review receipt. Automated visual review does not mean the author has viewed an image. Uploading, generating or accepting an image does not establish correct scene binding; inspect its actual display during play.

Read quality blockers, repair the affected task and recheck its downstream dependencies. Changed characters or maps invalidate reliance on an older version’s quality conclusion.

## 6. Play the current Build before recording real acceptance

Use **Play unpublished Build** from the current production record and verify its unpublished-preview label. Complete a main route first:

1. Read the opening, observe the scene, talk to present characters and use currently available actions.
2. Inspect the quest log, accept a side quest and verify stage changes. Try an unmet-condition action and check its explanation.
3. Inspect character, inventory and equipment screens for actual gains, consumption, equipment effects and skill growth.
4. Save before a critical choice, reach an ending, then use permitted branches/saves to test another distinct route.
5. Leave and reopen the same save. Check location, quests, inventory and version. Refreshing is not a complete backup.

Where free input is supported, describe your goal, target and method, then inspect the mapped action before confirming. AI narration cannot directly change rule state. After switching saves, return to the original save to recover its candidate; do not apply a late response to new progress.

Back under **Quality and assets**, complete real acceptance appropriate to the delivery tier. Author main-route playtesting must reference actual sessions and outcomes. **Human playtest coverage acceptance** also requires the real tester’s role, session and relevant independence declaration. **Do not fill in playtests that never happened.** Commercial/formal community delivery has additional performance, main-route, dual-role human playtest and image-review requirements shown by the page; automatic play does not replace them.

## 7. Publish and choose the right export

Under **Release and export**, check version, quality and media evidence. Once eligible, choose **Revalidate and publish atomically**. This creates a frozen ProductRelease; draft edits do not alter it. Select the delivery file by purpose:

| Purpose | File/path |
| --- | --- |
| Preserve your work, production and local progress | A complete project backup, kept separately |
| Let other StoryForge users install the game | The currently eligible community/formal game package; prototypes retain their limited scope |
| Let players use a browser without StoryForge | **Export standalone web game**, once its requirements are met |

A complete game package includes published story, characters, rules and images, not your player saves, API configuration or full production history. An unpublished Build is not a formal release package. If export is disabled, read quality, rights and delivery-tier requirements first.

Standalone web export requires a real formal release, valid media and the corresponding human acceptance/community-candidate eligibility. **Extract the entire ZIP and serve it through HTTP/HTTPS.** Do not distribute only one HTML file or treat double-clicked `file://` as the standard launch method. The player runs frozen content and rules and does not need your model key. Export does not upload a website automatically.

Inspect the actual downloaded file before delivery. In an appropriate separate workspace, import the game package; or open its hosted web version. Play opening to ending and test save recovery. Different URLs, browsers or versions may use separate save storage; preserve the old package and address.

[![Product-package and standalone-web controls in Release and export (发布与导出). No formal Release exists in this image, so export remains unavailable until its gates are met.](/images/tutorials/interactive/adventure-export-gates.webp)](/images/tutorials/interactive/adventure-export-gates.webp)

*Figure 8: Product-package and standalone-web controls in Release and export (发布与导出). No formal Release exists in this image, so export remains unavailable until its gates are met.*

## 8. Revise content while preserving the old release

From confirmed content in the original production, request a local revision identifying the target and expected result. This creates a reviewable successor brief. After approval, rebuild affected parts, repeat acceptance and publish. Old Builds, releases and saves remain; saves do not automatically switch versions.

To edit text precisely while retaining illustrations, expand **Revise final content and keep illustrations (advanced)**. First **Download editable current final content**, change only permitted text, tasks or choices, and preserve stable IDs and version. Import it back, compare changes and retained images, confirm, then **Create revision and review again**. If the source changed, download the current content again; do not edit a version number to force import.

## Common blockers

| Symptom | First response |
| --- | --- |
| No world to select | Seal/select the exact version and verify workspace ownership |
| Brief saves but production cannot start | Review unresolved items, four boundaries, model and budget |
| Production pauses before images | Inspect pending visual direction/character anchors and the specific task |
| Prose exists without playable choices | Check current Build quest/scene/rule assembly and blockers; do not edit runtime data |
| Preview works but formal export is blocked | Check publication, human/performance/media evidence and delivery eligibility |
| Web export says the player template is not built | Use a correct build/release containing the template; preserve the project and do not bypass through data edits |

**Completion checklist:** exact source and saved Brief; explicit start; actual artifact review; main-route play and recovery; selected delivery-tier requirements; formal release and real downloaded files. See the [text adventure overview](/en/features/interactive/text-adventure) for current limitations and history.
