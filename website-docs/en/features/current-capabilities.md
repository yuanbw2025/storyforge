<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="current-capabilities-and-maturity" class="project-doc-anchor" aria-hidden="true"></span><span id="current-product-capabilities-and-maturity" class="project-doc-anchor" aria-hidden="true"></span>Current Product Capabilities and Maturity {#当前产品能力与成熟度}

## <span id="choose-an-entry-using-current-status" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-choose-a-starting-point-now" class="project-doc-anchor" aria-hidden="true"></span>How to choose a starting point now {#当前怎么选入口}

Verification baseline: 2026-12-02, main branch `b3676f7b`; status was checked against the [current product catalog](https://github.com/yuanbw2025/storyforge/blob/b3676f7bcbf882d390f6813717a0c715484be677/src/lib/product/product-catalog.ts). Start with the product table below, then follow the [task-based tutorials](/en/guides/tutorials) for the steps.

The catalog lists Long fiction, Short fiction, Screenplay, Comics, Motion comics, and the World Engine as released. Node-based and interactive products are in preview, and marketplace experiments are hidden by default. In AVG, assess separately whether historical media records are readable, whether manual assembly is available, and which production buttons are currently enabled. Seeing a panel does not mean the image, voice-over, or sound production experiments are enabled. Community account sign-in and submissions are also separate from experimental plugins and the commercial marketplace.


## <span id="examples-are-not-general-purpose-capability" class="project-doc-anchor" aria-hidden="true"></span><span id="consider-examples-and-general-capabilities-separately" class="project-doc-anchor" aria-hidden="true"></span>Consider examples and general capabilities separately {#示例与通用能力分开看}

[Fog Harbor: The Bells of the Lost Tide](/en/guides/examples) is a ready-to-play work that requires no API and features text adventure and AVG gameplay. It can be played from start to finish, but that doesn’t mean all general-purpose game creation features are complete.

| Product | Status | Current results and limitations |
| --- | --- | --- |
| [Step-by-step long fiction](/en/features/longform/) | Released | From setup to manuscript, with post-chapter organization, memory, and revision impact; literary quality still requires the author’s judgment |
| [Short fiction](/en/features/shortform) | Released | From creative intent to editorial review, with targeted rewriting, version freezing, and export |
| [Novel to screenplay](/en/features/screenplay) | Released | Source freezing, professional adaptation, dual review, and export in screenplay format |
| [Novel to comics](/en/features/comic) | Released | Scripts, page and panel layouts, lettering, visuals, and versions; image capabilities depend on the service in use |
| [Motion comic assets](/en/features/motion-drama) | Released | Episodes, storyboards, production assets, and shot-by-shot toolkits; does not include video generation or finished videos |
| [World engine](/en/features/world-engine) | Released | Standalone semantic editing, derivation, version archiving, and neutral read access |
| [Node-based writing](/en/features/nodes) | Preview | Reuses long fiction capabilities; full cross-mode interoperability is still being verified |
| [Tabletop role-playing](/en/features/interactive/ttrpg) | Preview | Creation, open playtesting, AI game mastering, rules, saves, and narration; public online multiplayer is not deployed |
| [Character chat](/en/features/interactive/character-chat) | Preview | Technical preview of text and images with one character, relationship memory, experience packs, and branches; stable multi-turn conversations and character consistency across images are pending validation |
| [AI town](/en/features/interactive/ai-town) | Preview | Resident life, schedules, relationships, and replay; long-term model performance and asset quality are pending verification |
| [Text adventure](/en/features/interactive/text-adventure) | Preview / In development | Professional production, asset review, publishing, and runtime are connected end to end; real models and the experience with human players still need validation |
| [AVG](/en/features/interactive/avg) | Preview | Manual assembly, staging, playtesting, and resuming; image, voice-over, and sound production are available via experimental toggles, and professional quality must be validated for each work |
| [Text-based open world](/en/features/interactive/open-world) | Preview / In development | Dedicated authoring, the player interface, runtime AI, and the Salt Ridge demo are integrated; calibration with real models and human playtesting of both endings still need to be completed |
| Community marketplace | Experimental | The marketplace is hidden by default and is separate from account sign-in and community submissions. Its existence does not imply cloud sync or commercial services |

## <span id="shared-boundaries" class="project-doc-anchor" aria-hidden="true"></span><span id="boundaries-common-to-all-products" class="project-doc-anchor" aria-hidden="true"></span>Boundaries common to all products {#所有产品共同的边界}

- Core creative data is kept primarily on your device. Back it up before switching environments.
- AI uses your own model service, which may incur charges. The author reviews and confirms candidates.
- References between worlds and works are explicitly versioned. Later changes are not automatically synchronized everywhere.
- There is currently no guarantee that AI will never forget, that works will be free of contradictions, or that a finished commercial-grade work will be produced automatically.

References for early checks: [Product catalog](https://github.com/yuanbw2025/storyforge/blob/c101170c/src/lib/product/product-catalog.ts) · [Capability baseline](https://github.com/yuanbw2025/storyforge/blob/c101170c/docs/roadmap/CAPABILITY-BASELINE.md).

All local branches were also checked in this round. For work that has not been merged, exists only locally or still needs its historical equivalence checked, see the [development records pending merge](/en/updates/development-status). It is not counted among the main-branch capabilities above.

## <span id="november-27-follow-up-covers-complete-materials-and-source-editing" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-update-cover-complete-materials-and-reading-and-editing" class="project-doc-anchor" aria-hidden="true"></span>November 27 update: Cover, complete materials, and reading and editing {#_11月27日追加-封面、完整资料与阅读编辑}

Long fiction project cards can now generate a single AI cover, let you preview and explicitly adopt it, and recover it from a returned image or a saved original response. See [Project covers](/en/features/longform/planning) for current image connections and cost limits. The old quotas for shared long-form content, nodes, and editorial review have been removed. Continue to check [Model configuration](/en/getting-started/model-config) for automatic output, unknown service capacity, and past tasks. Long fields for setting notes, references, and encyclopedia entries now offer broader support for safe Markdown viewing and source editing. Project reference imports now flag duplicates within the work, and “My Feedback” promptly updates its offline status. #695 removes the old API output settings and the remaining review caps. In #696, candidate viewing waits until the draft is actually saved (#681/#685/#688/#689/#691/#692/#693/#694/#695/#696).

This review covered changes through `27d3dffc`. No released, preview, or experimental status in the product catalog was promoted. Evidence of cover project recovery, actual online image generation, art quality, the full 037, and long-run quality are each subject to separate acceptance checks. See the [Development log](/en/updates/development-status) for the remaining local development work.


## <span id="november-13-current-capability-review" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-review-of-current-capabilities" class="project-doc-anchor" aria-hidden="true"></span>November 13: Review of current capabilities {#_11月13日-当前能力核对}

Experimental community and commerce entry points explicitly enabled locally remain subject to the existing access switches. After an account or service switch, the current relationship is read first; a late favorite status cannot submit a change on behalf of the new account. Retries of long Chinese forms reuse the original submission ID. For a repurchase after a refund, the currently valid entitlement is read and the refund history is retained. These experimental features are hidden by default; their status in the product catalog has not been upgraded. Based on [#313](https://github.com/yuanbw2025/storyforge/pull/313) and [#338](https://github.com/yuanbw2025/storyforge/pull/338).

This review went through `c101170c`: the batch of fixes did not raise the maturity levels in the product catalog. The corresponding guides now reflect saving, adoption, and recovery for long fiction and nodes, reference imports, world sources, backups, comics and motion comics, interactive products, and model configuration. The quality of model-generated content, performance over long runs, and manual acceptance checks for each work are still reviewed separately. Access through entry points follows the product catalog’s current channels and experiment toggles; navigating there manually cannot bypass source, author confirmation, or budget requirements.


> Date of the older verification records below: 2026-11-13 · Baseline for main at the time: c101170c. The official release, current main, and live deployment may differ; see the [version notes](/en/updates/compatibility).

“Released” follows the status in the current product catalog. It means the product’s stated main workflow is accessible, not that there’s a new semantic version number or any guarantee of model quality. “Preview” means a working implementation is available, but the full experience still needs verification. “Experimental” makes no promise of suitability for everyday use.
