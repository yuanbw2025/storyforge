# Pending development and branch audit

## December 15: MCP merged; i18n pushed for review

From successful baseline `17ac5013` to `a22a49ef`, all 374 local branches and 38 worktrees were enumerated, including two detached checkouts; 14 had uncommitted state. Ancestry, stable patches, net files, implementation, remote reachability and PRs were checked. Commit counts are not feature or acceptance counts.

- **Project MCP is mainline**: `f5f75063` from `feat/storyforge-project-mcp-20261211` merged through [#991](https://github.com/yuanbw2025/storyforge/pull/991); `fix/storyforge-mcp-window-lifetime` merged through [#994](https://github.com/yuanbw2025/storyforge/pull/994). Shared prototype history is no longer counted as a complete pending implementation. Current scope excludes bundled works by author-workspace identity while retaining native production for author-created works of the same types. December 13’s narrowing description is a historical snapshot; use the [current MCP guide](/en/guides/local-agent-mcp). Dirty work in the old branch remains separate and was not automatically adopted with its commit history.
- **Internationalization is pushed**: `feat/i18n-implementation-20261127` was checked at `8293c2c8`, with open [#993](https://github.com/yuanbw2025/storyforge/pull/993), still unmerged. It adds 169 mainline-unique non-merge patches since the previous audit, totaling 824, covering six-language switching, public resource/source checks, built-in examples and frozen-language handoff in clients/model tasks. The former 247-path draft has changed commit state; six further uncommitted paths concern world-acceptance evidence and regression files. Only scope is recorded, without investigating or claiming those tests passed. Branch pages/PR titles do not enable new website languages.
- **Seated companion remains local**: `feat/luniang-3d-20261118` at `aceeb211` adds three unpushed study-preview/right-handed-writing/intermediate-pose planning and implementation commits. Fourteen local commits and 431 uncommitted art/project paths remain. Private assets are preserved without claiming a finished or released experience.
- **Other state**: town planning, AVG layout, original-source import, feedback and old extraction/release remnants retain their scope. Map [#915](https://github.com/yuanbw2025/storyforge/pull/915) remains an open draft; #574 is deduplicated against mainline tabletop consumers, and #675 only archives traffic. This task does not merge these product PRs or commit, push or clean other worktrees.

Formal MCP instructions and current format facts are in guides/compatibility. Historical text follows; old “unmerged” snapshots do not describe current delivery.

## December 13: project MCP narrows further; i18n remains local development

From successful baseline `128faf66` to mainline `6925edd5`, the audit enumerated all 372 local branches and 38 worktrees, including two detached checkouts; 14 had uncommitted state. New mainline merges only archive traffic. The product catalog, operating entries and latest stable v4.0.12 are unchanged. Ancestry, stable patches, net files, remote references and open PRs were checked; commit counts are not feature or acceptance counts.

### Project MCP: pushed, still unmerged

`feat/storyforge-project-mcp-20261211` is pushed at `bf4c972b` with a clean worktree. It is not a mainline ancestor, and no open PR was found. Since the previous closing snapshot `5843a821`, it adds 187 unmerged non-merge commits. This split inherits the external-MCP history; shared work is not counted as a second product.

The actual catalog, grant filters and source show:

- **Narrower scope**: grants are limited to library, creation, imports, workspace and lifecycle, with project eligibility based on creative works. Runtime-product production/play and the former community bridge are outside this split’s exposed MCP scope. Native runtime entries and MCP tool listings are checked separately; the old prototype’s broader adapter list does not describe this split.
- **World and maps**: adapters for the native world tree, procedural map edits, zoom and rendered map summaries. Narrative-world preview also requires the appropriate product and preview grant.
- **Originals and backups**: pasted/file-selected originals, native previews, chapter splitting/duplicate checks, Codex candidate review/adoption and adaptation creation from original works; independent restoration of author-selected full JSON backups from a folder, continuation using the original operation, and restoration eligibility based on the active work owner.
- **Connection and recovery**: local grants, client configuration, operation lookup and native folder-selection recovery. These are observed branch implementations, not proof that every client/platform passed acceptance or a reason to open formal MCP operating guides.

The old source branch `feat/storyforge-external-mcp-20261202` remains at `f19479c5` with 14 uncommitted paths concerning its tabletop proposals/grants, desktop updater and related work. Its state is distinct from the project split; neither is automatically merged or cleaned.

### Internationalization: additional bindings, still unpushed

`feat/i18n-implementation-20261127` was checked at `8c25cad2`. It adds 85 mainline-unique non-merge patches since the previous head, totaling 655. Local follow-ups remain unpushed, with no open PR found.

Source changes include fixed text in shared panels/players, model/embedding/evaluation explanations, parameterized validation and diagnostics, language handoff in frozen tasks/candidates, node/plugin catalogs, built-in adventure prose, game metadata/choices and runtime feedback. Another 247 uncommitted paths, including staged work, mostly concern language resources, with generators, source manifests, callers and fixtures as well. Drafts and committed work do not establish completed translations or a public launch.

The branch’s language guide still marks full internationalization incomplete and foreign languages unready. This maintenance does not enable new knowledge-base languages or infer whole-product acceptance from branch statistics, translation cells or test titles.

### Other retained state

- `feat/ai-town-development-20261204` retains six unpushed implementation commits and now has one uncommitted `docs/products/AI-TOWN.md` refinement covering staged work, map greyboxing and acceptance stops. The plan does not prove those steps are implemented.
- Map [#915](https://github.com/yuanbw2025/storyforge/pull/915) remains an open draft; #574 is deduplicated against merged tabletop consumers, and #675 only archives traffic. Other recorded AVG layout, original-source import, feedback, private seated-companion assets and historical remnants have no new commit heads and retain their existing scope.

Other worktrees were inspected read-only; this maintenance does not commit, push, merge or clean their development. Operating guides continue to follow mainline. Historical snapshots follow.

## December 11: town implementation, MCP split and local follow-ups

From successful baseline `7622444d` to mainline `b21280a5`, the audit enumerated all 371 local branches and 38 worktrees, including two detached checkouts; 14 had uncommitted state. Ancestry, stable patches, net file changes, remote reachability and open PRs were checked. Mainline model/build changes are in the [changelog](/en/updates/changelog); the latest stable package remains v4.0.12. The following is development outside mainline; commit counts are not feature or acceptance counts.

| Branch | Observed state and deduplication |
| --- | --- |
| `feat/ai-town-development-20261204` | Clean at `c5aa8c0e`, with six mainline-unique patches not pushed. The previous six contract drafts became branch commits, alongside pixel-town authoring/simulation, frozen-world selection/reading, AI suggestions for opening fields and world-aware prompts. Unmerged, with no open PR found; existing town operating guides are unchanged |
| `feat/storyforge-external-mcp-20261202` | Pushed at `f19479c5`, still unmerged, with 114 new unmerged non-merge commits since the last audit. Observed native adapters cover screenplay/comic/motion-comic, AVG media/production, text adventure, open world, tabletop characters/maps/sessions/decisions/media. Twelve further uncommitted paths concern tabletop proposals and approval wiring. No open PR; no formal MCP operating guide is inferred |
| `feat/storyforge-project-mcp-20261211` | New split pushed at `6615e789`, inheriting the MCP history with just one extra project-authoring scope filter commit; it is not counted as a second complete implementation. Four map-panel/node/authoring-command paths remain uncommitted. Unmerged, with no open PR found; the source branch’s broad tool list does not establish this split’s available scope |
| `feat/i18n-implementation-20261127` | `b82ac7ed`, with 570 mainline-unique non-merge patches, including 49 added since the previous audit. Observed changes cover full prompts, native errors/network validation, reference plugins and runtime-media instructions. Fifty-three uncommitted paths concern plugin catalogs, language resources and developer kits among others. Local follow-ups remain unpushed; they do not enable new documentation-site languages |
| `feat/luniang-3d-20261118` | `65e6380d`, with one new unpushed seated-study mirroring/stroke-legibility commit; 11 local commits and 430 uncommitted art/project paths remain. Private assets and test files do not establish a finished companion experience |
| `refactor/chat-content-development-plan-20261030` | Mainline synchronized, but the four historical patches still have zero net files against their merge base. Two uncommitted paths concern world-resource browsing and Character Chat. Large historical synchronization diffs are not new product features |

Map [#915](https://github.com/yuanbw2025/storyforge/pull/915) remains an open draft; local follow-ups and dirty state remain separate. #574 is deduplicated against merged tabletop consumers, and #675 only archives traffic. The new Android-layout worktree is clean at an already merged baseline; its branch name does not prove a layout fix. AVG layout, original-source import, feedback and old extraction/release/history remnants remain subject to prior snapshots and actual differences. This maintenance does not commit, push, merge or clean other development. Historical text follows.

## December 7: MCP pushed, town planning still uncommitted

This round enumerated 365 local branches and 36 worktrees (including two detached), with uncommitted state in 13. Mainline has only traffic archival merges since the last successful maintenance, with no new mainline product feature or package release. The latest stable version remains v4.0.12.

### External MCP branch: expanded prototype, still unmerged

`feat/storyforge-external-mcp-20261202` was checked at pushed commit `b63250bb`, with a clean worktree. The previous “53 unpushed commits and 12 uncommitted paths” describes December 5, not its current state. The branch remains outside mainline ancestry, with no open PR found this round.

After current-mainline ancestry and patch-equivalence checks, the branch has 321 unique non-merge patches. Since the previous closing snapshot, 74 new non-merge commits remain outside mainline. Neither count measures features or successful acceptance. Source, tool-catalog and commit differences show follow-up work in these areas:

- **Nodes and longform**: native adapters for canvas, templates/context selection, pause/cancel/recovery, outline/scene/prose and character/story-arc candidates, whole-chapter review, scoped revision and fact-ledger handoff.
- **Editors and creative panels**: prose selections, typography/history, inspiration templates/fragments, creative rules, relationships/character-driven planning, and power/cultivation editing adapters.
- **Character chat and adaptations**: drafts, character cards, memory, visual/voice preferences, experience bundles and save upgrades; screenplay scene editing and reopening published screenplay/comic content as drafts.
- **Local app and community**: account entry/sign-out, agreement state, redacted failure summaries, usage/clearing, updater receipts and public community reading; source-archive, independent-clone and installation-verification scripts also changed.

This records branch implementation scope only. It does not open MCP operating guides or treat branch scripts, test titles or existing native features as MCP entries in the current release. This maintenance read evidence without running its models, product tests or installation workflows.

### AI town: uncommitted contract and routing drafts

`feat/ai-town-development-20261204` remains at its original base. Six uncommitted paths add `docs/products/AI-TOWN.md` and edit the product directory, upper-product contract, context routing, document-authority registration and its checker. This records planning/document wiring only, not completed implementation or acceptance. The current [town guide](/en/features/interactive/ai-town) keeps its existing capability status.

Other recorded branches have no new commit-head changes. Internationalization, original imports, AVG layout, draft maps, private art and old residual work remain deduplicated in the dated snapshots below. The unchanged dirty-worktree count hides a real change: MCP is now clean while town planning gained uncommitted work. This task does not commit, push, merge or clean those developments. Historical text follows.

## December 5: new local prototypes and undelivered work

The initial audit enumerated 363 local branches and 36 worktrees (including two detached), with uncommitted state in 13. Mainline ancestry, patch equivalence, net files, remote reachability and PRs were checked; commit counts are not feature counts. Whole-book drafting (#963/#965) is merged and is not listed again as missing local work.

| Branch / worktree identifier | Observed status and deduplication |
| --- | --- |
| `feat/storyforge-external-mcp-20261202` | External MCP integration/recovery remains unmerged. A remote branch exists; 53 commits at the local head are unreachable from fetched remote refs, plus 12 uncommitted paths. It is not documented as an available official entry |
| `feat/document-import-whole-source-candidates-20261202`, `feat/longform-original-import-20261203` | The former's two local commits are patch-equivalent to the latter's first two. The latter adds a local original-upload-to-workbench commit. Five uncommitted paths also remain in the former. Neither is merged or part of the current import instructions |
| `feat/i18n-implementation-20261127` | 521 non-merge patches not equivalent to mainline, plus three uncommitted paths. Local language/production development does not enable more website languages. Separate internationalization planning is retained |
| `feat/world-atlas-skill` | [#915](https://github.com/yuanbw2025/storyforge/pull/915) remains an open draft. Three local commits are unreachable from remote refs, plus five uncommitted paths including import follow-ups. Unmerged work is not a live map capability |
| `fix/remove-warm-xuan-brush-20261201` | The production theme removal is merged. Two additional unpushed commits are ten green visual studies and notes, not released themes |
| `feat/luniang-3d-20261118` | Ten local commits and 430 uncommitted art/project paths include seated-animation follow-ups. Asset state, human review and product delivery remain distinct; private art is not published |
| `feat/avg-optimization-20261201` | Seven uncommitted AVG layout, navigation, contract and related-case paths; observed scope only, not completion |
| `refactor/chat-content-development-plan-20261030` | Four old commits have zero net file difference from mainline; two uncommitted paths affect world-resource browsing and character chat. Old planning is not counted again as a missing feature |

Other uncommitted state is retained: feedback six paths, 032 import three, old extraction nine, old release five, private tooling metadata two and history/backup contracts thirty. The 032 branch has mainline-external commits but zero net file difference; old save, Markdown and layout sources are deduplicated by patch equivalence. Academy research/handoff records on their original branch do not establish an academy release this round. #574 remains open and is deduplicated against existing TTRPG semantic consumers; #675 is traffic archival only. This task does not commit, push, merge or clean these developments. Dated snapshots below are historical.

## December 2: undelivered development observed during tutorial review

Read-only inventory covered 344 local branches and 34 worktrees, including detached trees. Ten trees had uncommitted state, including this documentation task. Ancestry, non-merge patch equivalence, net differences and PR state were checked; counts are not feature counts.

- `feat/i18n-implementation-20261127` has 338 non-equivalent non-merge commits absent from fetched remote refs and 12 observed uncommitted entries. Work includes frozen production locale, chat/AVG/tabletop instructions and native account surfaces. It is unmerged and does not enable additional knowledge-base languages.
- `feat/luniang-3d-20261118` has five local non-merge commits, including a seated companion-motion prototype in longform, and 71 uncommitted asset/project entries. Prototype, artistic acceptance and delivery remain separate; private assets are not published.
- `feat/world-atlas-skill` is pushed with open [PR #915](https://github.com/yuanbw2025/storyforge/pull/915), covering compact controls, geographic layout and import follow-up. It is not treated as integrated mainline capability.
- Previously recorded feedback/import/extraction/old-release/budget/history-contract residue remains preserved. Main merges, equivalent patches, caches and changing commit counts do not become separate missing features. This task does not commit, push, merge or clean those branches.

Published tutorials are checked against remote main. These entries record development status; older snapshots remain below.


## December 1: Branch review and local language/atlas follow-up

Reviewed successful baseline `335e634c` through `b074eb64`. The initial complete inventory has 323 branches, 37 worktrees including detached, 42 heads outside main ancestry and eight dirty worktrees. Deduplicate ancestry, stable patches, net changes and actual implementation; delivered theme/Markdown slices are not whole missing source-branch features.

- `feat/i18n-implementation-20261127` grew from 198 non-equivalent patches/767 net files to 309/1,579. Its previous ten dirty entries are committed and the worktree is clean. Still unmerged: local language/protocol/runtime error-chain coverage does not enable all website languages. Three internationalization planning commits remain separate.
- `feat/world-atlas-skill` grew from two to eight non-equivalent commits/54 net files. Independent Skill/atlas follow-up remains outside product main, not a new application entry or live integration.
- Five academy commits, four private-art commits/430 art entries and other existing dirty content are unchanged. Feedback 6, import 3, old extraction 9, old release 5, tool metadata 2, old budgets 31 and history/backup contracts 30 remain untouched: no committing, pushing, merging or cleaning them.
- The 032 source's 14 commits outside main still have zero net change. Old template/save/Markdown sources, merged power/history slices, validation variants and zero-net chat planning retain their deduplicated scope. Complete 037/physical IMEs/all-device acceptance remain incomplete; the session-to-view entity-completion parameter gap remains.

[#574](https://github.com/yuanbw2025/storyforge/pull/574) remains open and deduplicated against delivered consumers; [#675](https://github.com/yuanbw2025/storyforge/pull/675) only archives traffic. See [versions](/en/updates/compatibility) for formal 4.0.11 versus #910 follow-up. Full branch paths, commits and differences stay private. Older dated entries follow.


## November 29: Local development, source deduplication and pending scope

Reviewed 137 mainline merges from successful baseline `22764e67` through `2d342326`. The initial full inventory has 298 branches, 37 worktrees including detached, and 41 heads outside main ancestry. After correcting a transient Git observation during this task's checkout, nine other worktrees have uncommitted status. Deduplicate ancestry, stable patches, net differences and implementation rather than counting commits as features.

- History #698, power #784/#792/#798, import #737/#777/#800/#801/#846/#848/#854/#857 and World history #865–#871 are merged. Old sources are not whole undelivered features. The 032 source has zero net files across 14 commits outside main; preserve its three dirty import changes. Deduplicate template sources, Markdown prototypes and save slices against merged implementation. Complete 037, physical IMEs and all-device long-text acceptance remain incomplete; the session-to-view entity-completion parameter gap remains.
- `feat/i18n-implementation-20261127`: 198 non-equivalent patches, 767 net files and ten dirty Master UI/language-resource entries. No upstream; 205 commits absent from remote include historical integration and are not 205 features. Observed language catalogs and runtime/history error localization remain unmerged, not all languages enabled on the website. `feat/internationalization-20261127` separately retains three unpushed planning commits.
- `feat/workshop-marketplace-20261116`: five committed writing-academy/modern-webfiction library and handoff records, without an open PR. The previous six dirty planning entries are now committed, not still six uncommitted files. Hosted preview/pending two-site publication records remain; no academy delivery on main/the official site is claimed.
- `feat/world-atlas-skill`: two independent world-setting/atlas Skill packaging and label-documentation commits outside product main, not a new application map entry. `feat/luniang-3d-20261118` retains four local commits; dirty art entries changed from 6,308 to 430 without establishing art/content acceptance. Private materials are not published.
- Existing dirty feedback 6, old extraction 9, old release 5, tool metadata 2, old budgets 31 and history/backup contracts 30 remain. Historical producer, power/target contracts, validation variants and zero-net chat planning keep their original review scope without automatic adoption.

[#574](https://github.com/yuanbw2025/storyforge/pull/574) remains open and deduplicated against consumers such as #645; [#675](https://github.com/yuanbw2025/storyforge/pull/675) only archives traffic. See [compatibility](/en/updates/compatibility) for formal v4.0.9 versus later mainline. This task only changes the knowledge base, without committing, pushing, merging or cleaning that development. Full paths, commits and patch evidence stay private. Older dated entries below are historical snapshots.


## November 27, 2026 follow-up · covers/capacity merged; new local work needs review

Reviewed successful baseline `0a447f38` through `27d3dffc`. The initial inventory contains **218 local branches, 47 worktrees (including detached), 36 heads outside main ancestry and 10 worktrees with uncommitted status**. Stable patches, net file differences, PRs and actual consumers are deduplicated rather than counting commits as features. Original branch/worktree states are preserved.

### Deduplicating delivered scope

- **#681 merged:** shared complete materials/automatic output, nodes and original-response recovery enter main and are no longer pending. Existing finite contracts, explicit author/consumption authorization and real service limits remain.
- **#685 merged:** the 035 source now connects full work-card generation, preview/adoption and local saved-response recovery. The full runner/UI is no longer broadly listed as undelivered. Offline replay of a historical real PNG is not new online generation, visual-quality or release acceptance.
- #688/#692/#693/#694 add reading, first-save and selection fixes. Deduplicate the 037 prototype against merged slices; complete 037, physical IMEs and long-text performance on all devices remain unaccepted. This review still finds the session-to-view entity-completion parameter forwarding gap.
- The 032 source's 14 commits outside main still have zero net file changes. Preserve its three uncommitted import changes separately from merged #689 reference-duplicate hints, without counting them again as new features. Deduplicate old template sources through #581/#682 and historical producers through merged slices. Chat planning has zero net change; old validation variants are not missing product features.

A pre-commit mainline sync confirms #695 merged: the initial 57 capacity-worktree status entries became committed/pushed work. Output/prose/review follow-up is no longer undelivered. Candidate Markdown persistence barriers in #696 subsequently merged normally as well. Story-core/character/outline candidates switch to reading after actual draft persistence and are no longer pending.

### New local development and follow-up for its authors to inspect

| Branch | Observed scope | Status and boundary |
| --- | --- | --- |
| `feat/internationalization-20261127` | Three local commits, 15 net files: project internationalization inventory, acceptance matrix and multilingual-review rules | Unpushed, no PR, unmerged. Planning/governance is not completion of all languages; the knowledge base currently enables Chinese and English |
| `fix/ai-output-review-unbounded-20261127` | The initial 57 status entries across output settings, copilots, review, context and tests subsequently became committed/pushed work | #695 normally merged, reviewed as a separate stage from #681 and no longer pending |
| `fix/markdown-history-051-20261127` | Recheck finds seven new uncommitted history timeline/keyword/panel, store and test changes | Observed follow-up, incomplete/unmerged; #696 candidate reading does not establish history-page delivery |
| `feat/workshop-marketplace-20261116` | Six uncommitted entries: writing-academy construction/implementation plans and document-index/checker registration | Uncommitted, unpushed planning drafts, not an implemented academy or workshop |

At recheck, the capacity worktree retains only three test caches, not product changes. Eight other existing dirty states remain: feedback 6, import 3, old extraction 9, old release 5, tool metadata 2, private art 6,308, old budgets 31, and history/backup/contracts 30. Full paths, commits and differences remain in private evidence; private materials are not published.

[#574](https://github.com/yuanbw2025/storyforge/pull/574) remains open, deduplicated against merged semantic consumers such as #645. [#675](https://github.com/yuanbw2025/storyforge/pull/675) only archives traffic. This task does not commit, push, merge or clean that development or merge those product PRs. Power interaction, candidate-target policies, the formal history-import writer and private content production retain their own acceptance scope; engineering receipts do not establish literary, experience or commercial acceptance. Older dated sections below are snapshots from those dates.


## November 27, 2026 · Template wiring merged; capacity closeout pending

Review from successful baseline `965a53a0` through `9ec67ee7` initially enumerates **207 local branches, 46 worktrees (including detached), 37 heads outside main ancestry and nine worktrees with uncommitted status**. Stable patches, net files, actual implementation and PRs were compared. All nine status-path sets match the previous audit; one consists only of three test caches on the worktree now hosting capacity closeout.

- **#581/#682 normally merged:** template-governance foundations and single-/multiworld reverse-inspiration consumers now connect saved versions/parameters to actual requests. Different historical template-source commit shapes are not a wholly missing feature. Other preparation tasks keep their template rules.
- **[#681](https://github.com/yuanbw2025/storyforge/pull/681) awaits merge:** its source branch has 47 net files involving long requests, candidate/adoption and usage readback. Record its PR/observed scope without presenting branch-only behavior such as complete sending with unknown capacity as mainline capability. Its three uncommitted test caches are not three features.
- **[#574](https://github.com/yuanbw2025/storyforge/pull/574) remains open:** deduplicate callers against merged #645 and related work. [#675](https://github.com/yuanbw2025/storyforge/pull/675) is pending traffic archival, not product development.
- **037 scope:** #677 fixes repeated whole-chapter parsing. Recorded mounted-editor testing on 100k characters with dense formatting reported 57.3 ms input P95 and 577.4 ms full paste under those conditions. Session-to-view entity-reference forwarding is still absent on static readback; this does not establish physical IME, all-device/scale or complete 037 acceptance.
- **Other retained states:** import032 retains three uncommitted panel/confirmation/dedup files (14 outside-main commits, zero net files). Feedback 6, old extraction 9, budget drafts 31, old release 5, temporary metadata 2, private art 6,308 and history/backup/contracts 30 entries elsewhere are unchanged. Deduplicate integrated editor slices, validation variants, zero-net chat planning and equivalent patches. Full cover, power interaction, history writer and private work production retain their acceptance scope.

This task only edits documentation, without committing, pushing, merging or cleaning this development. Private evidence retains exact branches/worktrees; the previous per-branch table remains below.

## November 25, 2026 · Merged scope and development requiring review

The initial snapshot reviews successful baseline `77d1b1c7` through `71ecc33d`, then synchronizes test cleanup through `a6362b7e`. It enumerates **200 local branches and 46 worktrees (including detached)**: 37 heads outside main ancestry, nine worktrees with uncommitted status, including one with test caches only. Stable patches, net files, actual implementation and PRs were compared rather than counting commits as features.

### Previously pending work now on main

- Prose length/post-chapter V2 merged through #592/#595/#597/#598 and related work. The former prose worktree now has only three test-cache entries; its old 23 draft entries are not recounted as unfinished product work.
- #525 exact comparison actually merged, including the frozen-baseline V2 display bridge. Retain original red automation-injection measurements separately from subsequent application-window/trusted-paste attribution; do not erase the historical failures or claim all-device acceptance.
- 037 now includes headings, actual Markdown export, independent-longform mounting, node handoff, external synchronization, paste confirmation and selection AI. Deduplicate prototype branches against these slices rather than calling the editor entirely unmounted. Complete037, physical IME and full-scale performance acceptance remain unfinished.
- #646 entity decoration/@ completion has a merge record. Static readback found `ChapterEditor` passes `entityReferences` into the session, but the session constructor does not forward it when creating the view. This production wiring requires maintainer review and is not documented as a fully available feature. This task records it without product changes or new acceptance claims.

### Open PRs and local follow-ups

- [#581](https://github.com/yuanbw2025/storyforge/pull/581), inspiration-template governance059-F, remains unmerged groundwork.
- [#574](https://github.com/yuanbw2025/storyforge/pull/574) remains open, but main already fixes raw-response and remaining semantic-content paths, including #645. Deduplicate actual callers rather than interpreting open state as a wholly missing feature. This task does not close/merge it.
- 032 imports now include text-layer detection, CSV preview and same-name hints. Complete OCR, XLSX and carrying originals in portable backups are not delivered here. Its source branch has 14 outside-main commits but zero net files; review this alongside the three uncommitted files below rather than declaring 14 features.
- Complete cover runner/UI, power-interaction contracts, candidate-target policy, history import writer and private-art production retain their unfinished scope. Validation variants, equivalent old patches and zero-net chat planning are not extra features.

| Branch with uncommitted status | Observation | Deduplication |
| --- | --- | --- |
| `fix/bug032-multiformat-import-DSH-20261124` | Three import panel/confirmation/dedup files | Uncommitted observations; main slices merged separately, not adopted for the author |
| `fix/world-capacity-bound-route-20261125` | Three test-result caches | No new uncommitted product implementation |
| `fix/bug-audit-20261117` | Six feedback/attachment/test entries | Unchanged; old source deduplicated |
| `fix/codex-extraction-frontier-053-20261119` | Nine old extraction UI/contract/test entries | Deduplicate merged V2; retain remnants |
| `feat/codex-extraction-budget-v2-b01-20261121` | 31 budget/contract/manual entries | Old remnants; deduplicate against #567 and merged scope |
| `fix/client-release-4.0.8-20261117` | Five old release files | Not a new release/unpublished-version claim |
| `feat/community-works-library-20261029` | Two temporary/connection metadata entries | Private contents, not features |
| `feat/luniang-3d-20261118` | 6,308 art/project/documentation status entries | Unchanged; counts are not work acceptance |
| `fix/bug051-markdown-reader-naturalpanel-DSH-20261124` | Worktree retains 30 history/backup/contract changes | Reader evidence #626/#640 merged; old dirty work not automatically adopted |

This task does not commit, push, merge or clean this development. Private evidence retains worktree paths, commits and differences. Real-model whole-volume quality, real-device large-request transport, long-running interaction and commercial results require their own acceptance evidence.

## November 23, 2026 · Capacity fixes and follow-up work

Review from successful baseline `cafb4359` through `e91a0955` initially enumerated **138 branches, 36 worktrees (including detached), and 8 with uncommitted status**; 36 heads are outside main ancestry. Stable patches/net files were compared rather than equating commit counts with features.

### Open PRs at the snapshot

- [#525](https://github.com/yuanbw2025/storyforge/pull/525): exact candidate comparison pending performance acceptance, not delivered UI.
- [#574](https://github.com/yuanbw2025/storyforge/pull/574): complete TTRPG semantic intent; merged #571 only retains raw responses and is not the semantic loop.
- [#581](https://github.com/yuanbw2025/storyforge/pull/581): governed inspiration-template foundation 059-F, not a complete entry.
During pre-merge refreshes, #582 AI-town and #583 screenplay layouts merged. Their [AI-town](/en/features/interactive/ai-town) and [screenplay](/en/features/screenplay) guides are synchronized; local sources are not recounted as separate development.

#567 full-source extraction V2 and #578 setting-field V2 are merged; old extraction/budget/worldview foundations are not recounted as missing features. Complete cover runner/UI, unmounted Markdown editing, power contracts and exact-comparison follow-ups remain on their original branches. Validation variants such as `fix/ai-capacity-shared-validation-20261122` are not product features. Chat planning has no net files.

| Branch with uncommitted status | Observed scope | Deduplication/limits |
| --- | --- | --- |
| `fix/ai-capacity-prose-20261123` | 23 prose/streaming/contract/test entries | Prose/post-chapter follow-up observations, not B02 completion |
| `fix/codex-extraction-frontier-053-20261119` | Nine old extraction UI/contract/test entries | Separate from merged V2; remaining changes are not adopted |
| `feat/codex-extraction-budget-v2-b01-20261121` | 31 contract/budget/manual entries | Source state retained; do not recount merged #567 |
| `feat/history-world-archive-a0-061-20261121` | 30 history/export/contract entries | Merged pure contracts do not provide a production import writer |
| `fix/bug-audit-20261117` | Six feedback/attachment/test entries | Merged source deduplicated; working state retained |
| `fix/client-release-4.0.8-20261117` | Five old release-workflow/package/notes entries | Remnants are not a new release; compatibility records formal v4.0.8 |
| `feat/community-works-library-20261029` | Two tool temporary/connection metadata entries | Contents private, not features |
| `feat/luniang-3d-20261118` | 6,308 art/project/documentation status entries | Private assets unpublished; counts are not acceptance |

Layouts from `fix/bug022-screenplay-layout-DSH-20261123` and `fix/bug027-town-layout-DSH-20261123` are now merged through #583/#582 respectively and are no longer counted as unfinished. This task does not commit, push, merge or clean this development.

## November 21, 2026 · Merged scope and unfinished work

Review from successful baseline `1040c4b6` through `b4f8bff0` initially enumerated **120 branches, 30 worktrees (including detached), and 7 with uncommitted status**; 32 heads are outside main ancestry. Stable patches/net files were compared. Only [PR #525](https://github.com/yuanbw2025/storyforge/pull/525), exact candidate comparison pending performance acceptance, was open. This task does not merge it.

- Input sizing, natural-field saving, safe Markdown, retired history producers, developer-tool visibility and theme source branches have mainline patch equivalents and are not missing features. Chat planning has historical commits but no net files. Non-equivalent sources such as `fix/inspiration-template-config-059-20261120` require implementation review against #531/#556 rather than commit-count claims.
- `feat/worldview-exact-diff-common-main-054-20261120` and related comparison branches await #525; merged pure target-conflict contract #543 is not comparison UI. Local contracts/variants including `feat/worldview-expansion-contract-a1-20261119`, `feat/power-authoring-contract-048-a1-20261119` and `fix/candidate-target-policy-064-20261120` remain for review.
- `feat/work-cover-035-20261118` generation/recovery follow-ups remain unfinished; #508 only delivers repair proof/index/backup foundations. `feat/markdown-authoring-prototype-20261118` is not a mounted full editor; #515 covers five natural-field readers. `feat/luniang-3d-20261118` has four local commits and 6,303 untracked art/project entries: observations only, with no private assets published or acceptance claimed.

| Branch with uncommitted status | Observed scope | Handling/limits |
| --- | --- | --- |
| `fix/codex-extraction-frontier-053-20261119` | Nine extraction UI/contract/registry/test entries | Uncommitted, not a completed extraction protocol |
| `feat/codex-extraction-budget-v2-b01-20261121` | 31 extraction budget/contract/manual entries | Uncommitted; distinguish from merged capacity fixes |
| `feat/history-world-archive-a0-061-20261121` | 28 history/export/contract/test entries | Pure contracts at head are merged; follow-ups do not establish an import writer |
| `fix/bug-audit-20261117` | Six feedback/attachment/test entries | Merged source patches deduplicated; working state retained |
| `fix/client-release-4.0.8-20261117` | Five old release-workflow/package/notes entries | v4.0.8 is published; local remnants are not another release |
| `feat/community-works-library-20261029` | Two tool temporary/connection entries | Contents private, not features |
| `feat/luniang-3d-20261118` | 6,303 untracked entries | Scope only; not committed, uploaded or cleaned |

#561's partitioned history-author API and #562's workspace-backup-root/review contracts are merged foundations. Complete 061 UI/AI and production import writers remain future work. This task did not modify this development or author checkouts.

## 2026-11-20 · Feedback progress notifications (#541)

Implementation has started for in-app “My feedback”: per-report opt-in, reviewed public progress, verified repair versions, offline catch-up, and read receipts. The client is merged through [PR #545](https://github.com/yuanbw2025/storyforge/pull/545), and the platform is deployed with live readback verified. Formal client packages still await release acceptance. Older reports without opt-in are not claimed automatically, and immediate delivery while the app is closed is not guaranteed.

## November 19, 2026 · Integrated-source deduplication and unfinished work

Review from successful baseline `6b8e1e42` through `a06d83ba` initially enumerated **57 branches, 22 worktrees (including detached), and 5 with uncommitted status**. Fifteen heads are outside main ancestry; no PRs were open. Branch counts are not missing-feature counts. Other development was not committed, pushed, merged or cleaned.

### Integrated source branches

Input sizing, Markdown dependencies, `fix/bug-audit-20261117`, and source branches for feedback 012, world layout 018, import 020, TTRPG layout 026, library 034, mode selection 042 and longform layout 039 have stable-patch equivalents in main. They are not additional undelivered features. The chat-plan branch has four historical commits but no net files from its merge base. Delivery follows integration PRs; source branches remain intact.

### Items for their authors to review

| Branch/worktree | Observed scope/state | Deduplication/limits |
| --- | --- | --- |
| `feat/work-cover-035-20261118` | Local follow-up generation/recovery commits, unpushed or unmerged | #492 delivers storage foundations only; full providers, generation and card UI remain unfinished |
| `feat/markdown-authoring-prototype-20261118` | Local unmounted Markdown prototype and foundational reader changes | #489 dependencies/#496 HTML reading are separately merged, not a complete editor |
| `feat/power-authoring-contract-048-a1-20261119` | Two local pure-contract/numeric-validation commits | No delivered interaction; not a completed power-system redesign |
| `feat/luniang-3d-20261118` | Isolated character prototype/art direction; 131 untracked asset/project entries | Unintegrated; visual rejection evidence retained and private assets unpublished |
| `fix/world-map-painted-completion` | Ten uncommitted painting/media/test entries | Do not recount merged styles; additional continuous-painting files are observations only |
| `fix/bug-audit-20261117` | Six uncommitted feedback, screenshot-support and test entries | Deduplicate merged #488 source; remaining status is not a new completed feature |
| `fix/client-release-4.0.8-20261117` | Five uncommitted release-workflow/package/lock/notes entries | Separate from the remote v4.0.8 draft; not formal publication |
| `feat/community-works-library-20261029` | Two existing untracked tool temporary/connection metadata files | Not features/public configuration; original state retained |

These are observed source/files/commits, not acceptance of tests, experience or release on their authors' behalf. Older dated sections are historical snapshots.

## November 17, 2026 · Mainline fixes and local development snapshot

Review from successful baseline `ec9f8aed` through `35c38eab` enumerated **7 local branches, 11 registered worktrees (including detached), and 2 worktrees with uncommitted status**. Two branch heads are outside main ancestry; no PRs were open at the snapshot. Registration changes do not prove historical files were safely cleaned. This task neither cleaned nor restored other worktrees.

| Branch/worktree | Observed scope and state | Deduplication |
| --- | --- | --- |
| Author checkout `fix/bug-audit-20261117` | Local commit `4c1d62577`: geography IME input protection, product-draft deletion and related tests/contracts; unpushed and unmerged | No stable-patch equivalent in main; observed source changes only, not verified completion or delivery |
| `fix/client-release-4.0.8-20261117` | Five uncommitted entries: client/upgrade workflows, package/lock and v4.0.8 notes | Uncommitted release preparation, not a formal version or extra product capability |
| `refactor/chat-content-development-plan-20261030` | Pushed historical planning, head `62015359f` outside main ancestry | Four non-merge historical commits lack individual patch equivalence, but the branch has no net file difference from its merge base; not missing functionality |
| `feat/community-works-library-20261029` | Two existing untracked `supabase/.temp/` tool temporary/connection metadata files | Contents remain private; preserved, not a new feature |
| `feat/workshop-marketplace-20261116` | Head equals current main and worktree is clean | Its branch name does not establish new workshop functionality |

[#460](https://github.com/yuanbw2025/storyforge/pull/460) is merged and its website feedback service is delivered. [#462](https://github.com/yuanbw2025/storyforge/pull/462) and [#463](https://github.com/yuanbw2025/storyforge/pull/463) are merged into main. The original folder-permission case and formal client acceptance remain pending. Older dated sections retain historical states. This task does not commit, push or merge the local development above.

## November 16, 2026 · Desktop directory permission follow-up

[#458](https://github.com/yuanbw2025/storyforge/issues/458) adds v4.0.7 evidence to [#300](https://github.com/yuanbw2025/storyforge/issues/300): the picker opens, but confirmation does not bind the directory. The desktop permission callback rejects filesystem access and does not answer restricted-directory events. The correction requires the trusted current window and author confirmation; protected locations can only be reselected or cancelled. It does not write or move files automatically or change storage identity. Isolated Electron 44.10.0 verifies real directory permission denial and approval with controlled OS-confirmation answers; this is not acceptance of the reporter's native picker. Formal client delivery and original-environment recovery remain pending, and both issues stay open.

## November 15, 2026 · Release completion and local-state review

Review from successful baseline `ff30400a` through `7ccc1d10` enumerated **444 local branches, 9 currently registered worktrees (including detached), and 1 worktree with uncommitted status**; 236 heads remain outside main ancestry. Remote references were refreshed and no PRs were open at the snapshot. Current registration counts do not prove that historical directories absent from this list were safely cleaned.

- `869a9ba7` on `fix/client-release-407-browser-20261113` is a main ancestor and the formal v4.0.7 tag. `8e823201` on `fix/client-release-407-regressions-20261113` is also merged. They are revisions in one release chain, not two new capabilities. v4.0.7 is public; see [compatibility](/en/updates/compatibility).
- The `feat/community-works-library-20261029` worktree has only two observed untracked entries: `supabase/.temp/cli-latest` and `supabase/.temp/linked-project.json`. These are tool temporary/local connection metadata, not new product features. Their contents were not published, committed, uploaded or cleaned.
- The same 27 unique unpushed non-merge commits remain, with no newly unpushed development commit. Ancestry, file differences and stable-patch evidence were reviewed again. Equivalent patches are not reported as missing features; historical variants, probes and receipts remain for their authors to review without automatic merging.
- The author checkout retains its original branch and commit. This task uses a separate documentation branch. Older dated sections are historical snapshots, not assertions that their merge conflicts persist in currently registered worktrees.

## November 13, 2026 · Current merges and retained local work

Review from the last successfully delivered `66dc20d7` through `c101170c` enumerated **442 local branches, 102 worktrees (including detached), and 78 worktrees with working-file status**. 236 branch heads are outside main ancestry, including historical/experimental/integration branches; this is not a count of undelivered features. No PRs were open at the snapshot. Product guides now describe actual merged behavior. Older dated sections are historical snapshots; this current section takes precedence.

### Worktree deltas and retained work

These are observations only. No author development was committed, pushed, merged or cleaned:

| Branch/location | Observed scope | Deduplication/status |
| --- | --- | --- |
| Author checkout `main` | Nested `.worktrees/` and a separate quality checkout directory | Other-checkout entries, not new features |
| `fix/sfqa-058-chat-frozen-source-plan-standalone` | 35 README/source/production/test status entries | Head already in main; retained in-progress merge staging for its author |
| `fix/sfqa-077-consistency-evidence-dsh` | 21 consistency/revision/test entries, including conflicts | Head already in main; conflicts retained, not a second delivered repair |
| `fix/sfqa307-import-registry-migration` | 9 backup/registry/import-test entries | Head already in main; uncommitted scope only |
| `fix/sfqa-007008-acp-integrate-20261112` | 859 workflow/inherited source/test entries | Head already in main; merge staging is not 859 new features |
| `fix/sfqa-007008-coverage-audit-20261112` | 17 engineering/dependency/checker entries | One commit remains outside main ancestry plus an in-progress merge; its author must review |

### Unpushed patch review

There are 27 unique unpushed non-merge commits; **11 have exactly equivalent stable patches in reviewed main** and are not missing features. The remaining 16 include historical implementation variants, recovery probes, fixtures and receipts. Different patches alone do not prove missing product behavior. Concrete retained branches/commits follow for author review, with shared commits listed once. Other worktrees retain earlier observations without repeated claims of new development.

| Example retained branch | Commit | Status |
| --- | --- | --- |
| `fix/sfqa-096-join-gates-witness-20261112` | `0b49904e0` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa307-harness-world-fixtures-20261113` | `0d24fdd6e` | Stable-patch equivalent in main |
| `fix/sfqa307-gateway-paging-20261113` | `16406a3dc` | Stable-patch equivalent in main |
| `fix/sfqa-034039-standalone370-acp` | `20f5c8ccc` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa-backup-lifecycle-final-contract` | `28268294e` | Stable-patch equivalent in main |
| `fix/sfqa-096-097-021-integration-with-417` | `28f634aaf` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/quality-037-canon-read-prep-20261031` | `459ff25f0` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/quality-037-canon-read-prep-20261031` | `57acec982` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa-025-real-decoder-20261113` | `648c49cb4` | Stable-patch equivalent in main |
| `fix/quality-002-node-producers-20261031` | `6759f5544` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/quality-002-node-producers-20261031` | `695e38e38` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa021-world-publish-transaction-20261112` | `72816a85f` | Stable-patch equivalent in main |
| `fix/sfqa030-product-foreign-key-evidence-20261113` | `8c30bd0b1` | Stable-patch equivalent in main |
| `fix/quality-002-node-producers-20261031` | `9de2e88d7` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa-096-021-shared-validation-patch` | `a1fe9c023` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa370-downstream-contracts-20261112` | `aa09d8812` | Stable-patch equivalent in main |
| `fix/quality-linked34-runtime-media-red-tests-20261103` | `ab91d556a` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa-096-097-021-integration-with-417` | `ad7881834` | Stable-patch equivalent in main |
| `fix/sfqa370-domain-lifecycle-integration-20261112` | `b4af8f462` | Stable-patch equivalent in main |
| `fix/quality-linked34-runtime-media-20261103` | `c0e3eadc5` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/quality-002-node-producers-20261031` | `c884b475b` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa-010-merged-tree-20261112-independent370` | `cf6c54678` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/quality-002-node-producers-20261031` | `d0bf498dd` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa307-inventory-boundaries-20261113` | `d767d8467` | Stable-patch equivalent in main |
| `fix/quality-002-node-producers-20261031` | `e2c46b906` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |
| `fix/sfqa307-canon-evidence-20261113` | `ea0a44325` | Stable-patch equivalent in main |
| `fix/quality-037-history-delete-feedback-20261031` | `ed364a1ad` | Local variant/probe/receipt; unpushed, pending review; not counted as completed |





## November 11, 2026 · Merged repairs and development deltas

Reviewed main `5420f854` from `834718d1`. Enumerated 317 local branches and 89 registered worktrees including detached checkouts. 285 heads are outside main, with working-file entries in 72 worktrees. PR #301 is merged, incorporating the original #240/#275/#245 heads. Independent outline-review PR #303 is also merged. Older sections retain their dated snapshots.

### New or updated pending PRs

All rows below are open and unmerged. Paths identify observed source areas rather than completion or acceptance. Inherited integration changes are deduplicated using ancestry, identical heads and stable patch comparison. The remaining open PRs keep their preceding snapshot.

| PR / head | Observed source areas |
| --- | --- |
| [#391](https://github.com/yuanbw2025/storyforge/pull/391) · `e038588b` | `src/components/text-game/TextOpenWorldCreatorProductionStart.tsx`, `src/lib/agent/creative-execution.ts` |
| [#390](https://github.com/yuanbw2025/storyforge/pull/390) · `19002292` | `src/components/comic/ComicSource.tsx`, `src/components/geography/LocationTreeMap.tsx` |
| [#389](https://github.com/yuanbw2025/storyforge/pull/389) · `c1775938` | `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ChapterPostAdoptionSettingsPanel.tsx` |
| [#388](https://github.com/yuanbw2025/storyforge/pull/388) · `ecd0ba53` | `scripts/ai-call-meta.mjs`, `scripts/check-ai-entry-registry.mjs` |
| [#387](https://github.com/yuanbw2025/storyforge/pull/387) · `1374cc2f` | `src/components/product/ProductProductionStudio.tsx`, `src/components/product/TextAdventureMediaReview.tsx` |
| [#386](https://github.com/yuanbw2025/storyforge/pull/386) · `cec18d69` | `src/components/system/ImportDocPanel.tsx`, `src/components/system/import/ImportConfirmModal.tsx` |
| [#385](https://github.com/yuanbw2025/storyforge/pull/385) · `5c6b262e` | `src/lib/comic/qa.ts`, `src/lib/comic/release.ts` |
| [#384](https://github.com/yuanbw2025/storyforge/pull/384) · `bd7bdf92` | `src/lib/product-production/scheduler.ts` |
| [#383](https://github.com/yuanbw2025/storyforge/pull/383) · `b706f4f1` | `src/components/editor/ReviewPanel.tsx`, `src/lib/agent/consistency-agent.ts` |
| [#382](https://github.com/yuanbw2025/storyforge/pull/382) · `05860d6e` | `.github/workflows/deploy-docs.yml`, `scripts/deploy/verify-docs-ssh-host-key.mjs` |
| [#381](https://github.com/yuanbw2025/storyforge/pull/381) · `d2843b0e` | `src/lib/product-production/chat-media-tasks.ts`, `src/lib/product-production/chat-situation-tasks.ts` |
| [#380](https://github.com/yuanbw2025/storyforge/pull/380) · `66e08051` | `src/components/facts/FactLibraryPanel.tsx`, `src/lib/consistency/lifecycle-boundary.ts` |
| [#379](https://github.com/yuanbw2025/storyforge/pull/379) · `1cde5ac9` | `scripts/evaluate-narrative-reader-judge-local-codex.mjs`, `scripts/narrative-reader-judge-continuation.mjs` |
| [#378](https://github.com/yuanbw2025/storyforge/pull/378) · `f2ec7acf` | `src/components/comic/ComicSourcePanel.tsx`, `src/components/comic/ComicStudio.tsx` |
| [#377](https://github.com/yuanbw2025/storyforge/pull/377) · `3362bad5` | `src/lib/product/source-contracts.ts` |
| [#376](https://github.com/yuanbw2025/storyforge/pull/376) · `d46eb0c7` | `src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx`, `src/lib/open-world/creator-brief-persistence.ts` |
| [#375](https://github.com/yuanbw2025/storyforge/pull/375) · `dfb6c61b` | `src/lib/salt-ridge/production.ts`, `src/pages/SaltRidgePage.tsx` |
| [#374](https://github.com/yuanbw2025/storyforge/pull/374) · `94e65980` | `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ReconciliationTable.tsx` |
| [#373](https://github.com/yuanbw2025/storyforge/pull/373) · `772584c9` | `src/components/editor/ChapterContextPreview.tsx`, `src/components/editor/ChapterEditor.tsx` |
| [#372](https://github.com/yuanbw2025/storyforge/pull/372) · `32792ad7` | `src/components/text-game/TextOpenWorldCreatorProductionReadiness.tsx`, `src/lib/open-world/creator-brief.ts` |
| [#371](https://github.com/yuanbw2025/storyforge/pull/371) · `46e9ab7f` | `src/components/data/DataManagementPanel.tsx`, `src/components/home/HomeTools.tsx` |
| [#370](https://github.com/yuanbw2025/storyforge/pull/370) · `a1cccb2d` | `src/components/location/LocationPanel.tsx`, `src/components/location/LocationTreeView.tsx` |
| [#369](https://github.com/yuanbw2025/storyforge/pull/369) · `da90513e` | `src/components/node-authoring/NodeAuthoringWorkspace.tsx` |
| [#368](https://github.com/yuanbw2025/storyforge/pull/368) · `544078d4` | `src/components/character-interaction/useChatMedia.ts`, `src/lib/character-interaction/runtime-visuals.ts` |
| [#367](https://github.com/yuanbw2025/storyforge/pull/367) · `a92bec3c` | `src/components/worldview/WorldRulesPanel.tsx`, `src/stores/world-rules.ts` |
| [#366](https://github.com/yuanbw2025/storyforge/pull/366) · `d41da09c` | `src/components/settings/HarnessEvalPanel.tsx`, `src/lib/ai/client.ts` |
| [#365](https://github.com/yuanbw2025/storyforge/pull/365) · `54f04267` | `src/components/outline/OutlinePanel.tsx`, `src/components/outline/OutlineVolumeSidebar.tsx` |
| [#364](https://github.com/yuanbw2025/storyforge/pull/364) · `2a4d6997` | `src/components/text-game/TextOpenWorldScenePanel.tsx`, `src/components/text-game/TextOpenWorldVNextPlayer.tsx` |
| [#363](https://github.com/yuanbw2025/storyforge/pull/363) · `8d6416e6` | `src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx`, `src/lib/open-world/creator-brief.ts` |
| [#362](https://github.com/yuanbw2025/storyforge/pull/362) · `c071628b` | `src/components/text-game/AdventureGamePlayer.tsx`, `src/lib/adventure/harness.ts` |
| [#361](https://github.com/yuanbw2025/storyforge/pull/361) · `0238c7dd` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#360](https://github.com/yuanbw2025/storyforge/pull/360) · `27278756` | `src/components/settings/HarnessEvalPanel.tsx`, `src/lib/ai/client.ts` |
| [#359](https://github.com/yuanbw2025/storyforge/pull/359) · `b92975c6` | `src/lib/agent/character-copilot.ts`, `src/lib/agent/character-supplement-copilot.ts` |
| [#358](https://github.com/yuanbw2025/storyforge/pull/358) · `c7229971` | `src/lib/product-production/capabilities.ts`, `src/lib/product-production/production-executor.ts` |
| [#357](https://github.com/yuanbw2025/storyforge/pull/357) · `eefb698e` | `src/lib/agent/run/extraction-adoption.ts`, `src/lib/agent/run/inventory-extraction-durable.ts` |
| [#356](https://github.com/yuanbw2025/storyforge/pull/356) · `90c11cb3` | `src/lib/product/runtime-media-library.ts` |
| [#355](https://github.com/yuanbw2025/storyforge/pull/355) · `5fd27635` | `src/lib/node-authoring/bindings.ts`, `src/lib/node-authoring/chapter-source.ts` |
| [#354](https://github.com/yuanbw2025/storyforge/pull/354) · `1b6fdc02` | `src/lib/open-world/action-executor.ts`, `src/lib/open-world/runtime-intent-recovery.ts` |
| [#353](https://github.com/yuanbw2025/storyforge/pull/353) · `860a7ab6` | `src/components/agent/useMasterCopilot.ts`, `src/components/worldview/WorldviewAgentControls.tsx` |
| [#352](https://github.com/yuanbw2025/storyforge/pull/352) · `6aa9ada8` | `src/components/editor/EntityRenamePanel.tsx`, `src/lib/editor/entity-rename.ts` |
| [#351](https://github.com/yuanbw2025/storyforge/pull/351) · `eebed79b` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#350](https://github.com/yuanbw2025/storyforge/pull/350) · `6c480363` | `src/components/facts/FactLibraryPanel.tsx`, `src/lib/consistency/lifecycle-boundary.ts` |
| [#349](https://github.com/yuanbw2025/storyforge/pull/349) · `81cf761f` | `src/components/location/LocationPanel.tsx`, `src/components/location/LocationTreeView.tsx` |
| [#348](https://github.com/yuanbw2025/storyforge/pull/348) · `d618de1f` | `docs/ENGINEERING-QUALITY-STANDARD.md`, `package-lock.json` |
| [#347](https://github.com/yuanbw2025/storyforge/pull/347) · `0e59e8f9` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#346](https://github.com/yuanbw2025/storyforge/pull/346) · `1b4daada` | `src/lib/agent/orchestrator.ts` |
| [#345](https://github.com/yuanbw2025/storyforge/pull/345) · `0e22b609` | `src/components/comic/ComicStudio.tsx`, `src/components/comic/ComicVisualPanel.tsx` |
| [#344](https://github.com/yuanbw2025/storyforge/pull/344) · `84dd2c81` | `docs/ENGINEERING-QUALITY-STANDARD.md`, `scripts/quality/critical-coverage-scopes.json` |
| [#343](https://github.com/yuanbw2025/storyforge/pull/343) · `59e39ba1` | `scripts/avg-local-foreground/README.md`, `scripts/avg-local-foreground/runtime_guard.py` |
| [#342](https://github.com/yuanbw2025/storyforge/pull/342) · `2ac13a9e` | `src/lib/aphelion/scene.ts`, `src/lib/tidemark/scene.ts` |
| [#341](https://github.com/yuanbw2025/storyforge/pull/341) · `2801f1bc` | `src/lib/adventure/runtime.ts`, `src/lib/product-production/preview-manifest.ts` |
| [#340](https://github.com/yuanbw2025/storyforge/pull/340) · `63e283b8` | `src/components/settings/AIConfigPanel.tsx`, `src/lib/ai/model-list.ts` |
| [#339](https://github.com/yuanbw2025/storyforge/pull/339) · `85f9dbbd` | `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/ai-manual-context-sources.mjs` |
| [#338](https://github.com/yuanbw2025/storyforge/pull/338) · `56de9ba8` | `src/components/community/CommunityReviewPanel.tsx`, `src/components/community/CommunitySafetyPanel.tsx` |
| [#337](https://github.com/yuanbw2025/storyforge/pull/337) · `7d65daa9` | `src/components/text-game/AvgGamePlayer.tsx` |
| [#336](https://github.com/yuanbw2025/storyforge/pull/336) · `4c8f7520` | `src/components/character/CharacterDetailCard.tsx`, `src/components/character/CharacterStatusPanel.tsx` |
| [#335](https://github.com/yuanbw2025/storyforge/pull/335) · `aeda7d16` | `src/components/settings/CreativeReliabilityEvalPanel.tsx`, `src/components/settings/H86StoryArcEvalPanel.tsx` |
| [#334](https://github.com/yuanbw2025/storyforge/pull/334) · `a118cc01` | `src/lib/product-production/original-response-author-source.ts`, `src/lib/product-production/original-response-booking.ts` |
| [#333](https://github.com/yuanbw2025/storyforge/pull/333) · `29ba9061` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#332](https://github.com/yuanbw2025/storyforge/pull/332) · `c1994b1e` | `src/components/geography/GeographyPanel.tsx`, `src/components/world-group/ScopedWorldAuthoringBoundary.tsx` |
| [#331](https://github.com/yuanbw2025/storyforge/pull/331) · `9f93e983` | `src/components/outline/DetailedOutlinePanel.tsx`, `src/lib/agent/run/detailed-outline-batch-durable.ts` |
| [#330](https://github.com/yuanbw2025/storyforge/pull/330) · `e15540e9` | `src/lib/memory/workspace-projection.ts`, `src/lib/types/memory-engineering.ts` |
| [#329](https://github.com/yuanbw2025/storyforge/pull/329) · `12b3096c` | `src/components/location/LocationPanel.tsx`, `src/components/location/LocationTreeView.tsx` |
| [#328](https://github.com/yuanbw2025/storyforge/pull/328) · `fe69aa11` | `src/App.tsx`, `src/components/data/DataManagementPanel.tsx` |
| [#327](https://github.com/yuanbw2025/storyforge/pull/327) · `848c637c` | `src/components/product/WorldSharingPanel.tsx`, `src/lib/db/ensure-schema.ts` |
| [#326](https://github.com/yuanbw2025/storyforge/pull/326) · `9baf6e83` | `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/open-world/checkpoints.ts` |
| [#325](https://github.com/yuanbw2025/storyforge/pull/325) · `f84f28b3` | `src/components/product/WorldSharingPanel.tsx`, `src/lib/editor/find-replace.ts` |
| [#324](https://github.com/yuanbw2025/storyforge/pull/324) · `fdc4a38c` | `src/lib/extensions/domain.ts`, `src/lib/types/world-ownership.ts` |
| [#323](https://github.com/yuanbw2025/storyforge/pull/323) · `c10f3791` | `src/components/outline/OutlinePanel.tsx`, `src/components/outline/OutlineVolumeSidebar.tsx` |
| [#322](https://github.com/yuanbw2025/storyforge/pull/322) · `43c622ae` | `src/lib/product-production/media-blob-store.ts` |
| [#321](https://github.com/yuanbw2025/storyforge/pull/321) · `5ded129f` | `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/open-world/checkpoints.ts` |
| [#320](https://github.com/yuanbw2025/storyforge/pull/320) · `fd8c3052` | `src/lib/product-production/artifact-store.ts`, `src/lib/product-production/contracts.ts` |
| [#319](https://github.com/yuanbw2025/storyforge/pull/319) · `51ae322a` | `CLAUDE.md`, `docs/ARCHITECTURE.md` |
| [#318](https://github.com/yuanbw2025/storyforge/pull/318) · `39fe5b69` | `src/lib/editor/find-replace.ts` |
| [#317](https://github.com/yuanbw2025/storyforge/pull/317) · `03d235e5` | `src/lib/screenplay/renderers.ts` |
| [#316](https://github.com/yuanbw2025/storyforge/pull/316) · `0b79f7b2` | `src/lib/open-world/checkpoints.ts`, `src/lib/product/runtime-branch-lineage.ts` |
| [#315](https://github.com/yuanbw2025/storyforge/pull/315) · `dabb50eb` | `src/lib/open-world/player-preferences.ts` |
| [#314](https://github.com/yuanbw2025/storyforge/pull/314) · `ecc99701` | `src/components/editor/ChapterEditor.tsx`, `src/hooks/useAIStream.ts` |
| [#313](https://github.com/yuanbw2025/storyforge/pull/313) · `20f8fa0a` | `src/lib/commercial/authority.ts`, `src/lib/community/commercial-release-policy.ts` |
| [#312](https://github.com/yuanbw2025/storyforge/pull/312) · `9dbf6ad2` | `src/lib/motion-drama/contracts.ts`, `src/lib/motion-drama/delivery.ts` |
| [#311](https://github.com/yuanbw2025/storyforge/pull/311) · `5703deea` | `.github/workflows/traffic-archive.yml`, `data/traffic/README.md` |
| [#310](https://github.com/yuanbw2025/storyforge/pull/310) · `a1c42b7e` | `src/lib/context-gateway/canon-provider.ts` |
| [#309](https://github.com/yuanbw2025/storyforge/pull/309) · `765a4906` | `src/lib/open-world/runtime-ai-context-provider.ts`, `src/lib/registry/assemble-context.ts` |
| [#308](https://github.com/yuanbw2025/storyforge/pull/308) · `8371513e` | `src/lib/open-world/creator-artifact-edit-dispatch.ts`, `src/lib/open-world/creator-artifact-edit.ts` |
| [#307](https://github.com/yuanbw2025/storyforge/pull/307) · `d4d42acf` | `src/components/ai-town/Consultation.tsx`, `src/components/avg/Consultation.tsx` |
| [#306](https://github.com/yuanbw2025/storyforge/pull/306) · `8103cc53` | `src/components/comic/ComicSourcePanel.tsx`, `src/lib/comic/production.ts` |
| [#305](https://github.com/yuanbw2025/storyforge/pull/305) · `0bef1578` | `src/components/product/WorldSharingPanel.tsx`, `src/lib/world-engine/world-package.ts` |
| [#304](https://github.com/yuanbw2025/storyforge/pull/304) · `23a32a5a` | `src/lib/export/backup-trust.ts`, `src/lib/export/portable-table-structure.ts` |
| [#302](https://github.com/yuanbw2025/storyforge/pull/302) · `57945be8` | `src/lib/editor/find-replace.ts` |
| [#295](https://github.com/yuanbw2025/storyforge/pull/295) · `5145a169` | `src/App.tsx`, `src/components/agent/useMasterCopilot.ts` |

### Changed uncommitted observations

- `quality-secondline-closeout-20261111` · `fix/quality021-purpose-on-foundation-20261111` · 49 working/staged entries · `src/components/product/ProductProductionStudio.tsx`, `src/components/text-game/TextOpenWorldCreatorStudio.tsx`, `src/components/ttrpg/AuthorProposal.tsx`
- `quality028032021-final-20261104` · `fix/quality-shared-regression-closure-20261104` · 1 working/staged entries · `tests/e2e/quality004-product-entry-admission.spec.ts`
- `quality098099-split-20261111` · `fix/quality129-independent-20261111` · 19 working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `docs/ARCHITECTURE.md`, `docs/DATA-GOVERNANCE.md`

The earlier 11 unique unpushed non-merge commits retain their local differences. Three newly observed unpushed commits are merge-only history. Other working-file entries retain the preceding recorded scope. Full branch/worktree paths, changes and ancestry proofs remain in private evidence. These observations do not establish completed product delivery.

## November 10, 2026 · Current integration snapshot

Reviewed main `1304d29a` from successful baseline `79c022c5`. Enumerated 220 local branches and 79 registered worktrees including detached checkouts. 193 heads are outside main. #255 and #256 are merged, carrying #250–#254 and their original heads. #234 is merged. Old dated sections retain their snapshots.

### Pending PRs

| PR / head | Scope recorded by its owner |
| --- | --- |
| [#295](https://github.com/yuanbw2025/storyforge/pull/295) · `4c5ace3f` | AVG sound inheritance with recovered author sources |
| [#294](https://github.com/yuanbw2025/storyforge/pull/294) · `855f10ca` | Dependency audit and business coverage gates |
| [#293](https://github.com/yuanbw2025/storyforge/pull/293) · `e5bed6db` | Source-purpose, failure recovery and maintenance follow-ups |
| [#292](https://github.com/yuanbw2025/storyforge/pull/292) · `972f1d65` | Seven data and authoring repairs |
| [#291](https://github.com/yuanbw2025/storyforge/pull/291) · `870c9498` | Import, adoption recovery and frozen product sources |
| [#290](https://github.com/yuanbw2025/storyforge/pull/290) · `1d2e0b9f` | Node and world production repairs |
| [#289](https://github.com/yuanbw2025/storyforge/pull/289) · `cc6329d7` | Save, runtime media and evaluation evidence |
| [#288](https://github.com/yuanbw2025/storyforge/pull/288) · `5a394e51` | Runtime owners and AVG assembly compatibility |
| [#287](https://github.com/yuanbw2025/storyforge/pull/287) · `0ecb3dc2` | Production charges and stale-agent recovery |
| [#286](https://github.com/yuanbw2025/storyforge/pull/286) · `41786f24` | Runtime reads and visible saved candidates |
| [#285](https://github.com/yuanbw2025/storyforge/pull/285) · `2ed4a7bc` | Evaluation workspaces and checkpoint branches |
| [#284](https://github.com/yuanbw2025/storyforge/pull/284) · `ccef5349` | Authoring and runtime quality integration |
| [#283](https://github.com/yuanbw2025/storyforge/pull/283) · `c4e1362f` | Adventure dice admission and Canon catalog concurrency |
| [#282](https://github.com/yuanbw2025/storyforge/pull/282) · `cf23f644` | Low-frame-rate adventure movement |
| [#281](https://github.com/yuanbw2025/storyforge/pull/281) · `03c14ab3` | Automatic backup failure reporting |
| [#280](https://github.com/yuanbw2025/storyforge/pull/280) · `8cb0aee3` | Verified OPFS media read recovery |
| [#279](https://github.com/yuanbw2025/storyforge/pull/279) · `15be60a5` | Backup fields and explicit malformed location-tag repair |
| [#278](https://github.com/yuanbw2025/storyforge/pull/278) · `b3676c67` | Author recovery, sparse backups and CI validation |
| [#277](https://github.com/yuanbw2025/storyforge/pull/277) · `b3cbb470` | Model-list asynchronous response ownership |
| [#276](https://github.com/yuanbw2025/storyforge/pull/276) · `2f843cab` | Stream usage and prose recovery receipts |
| [#275](https://github.com/yuanbw2025/storyforge/pull/275) · `6f1acb8a` | Desktop provider, chat and embedding CORS |
| [#274](https://github.com/yuanbw2025/storyforge/pull/274) · `5cb30f87` | Fountain Chinese dialogue and literal-text export |
| [#273](https://github.com/yuanbw2025/storyforge/pull/273) · `4613d54a` | Product maturity at entry and formal writes |
| [#272](https://github.com/yuanbw2025/storyforge/pull/272) · `3806ee8f` | Comic visual identity and stale visual reviews |
| [#271](https://github.com/yuanbw2025/storyforge/pull/271) · `bbc9192d` | Cumulative backup, compatibility and delivery recovery |
| [#270](https://github.com/yuanbw2025/storyforge/pull/270) · `4f8fd009` | Source wire receipts and precise binding |
| [#269](https://github.com/yuanbw2025/storyforge/pull/269) · `1172b155` | TTRPG navigation until save acknowledgement |
| [#268](https://github.com/yuanbw2025/storyforge/pull/268) · `9212302c` | Android frozen source and measured APK release candidate |
| [#267](https://github.com/yuanbw2025/storyforge/pull/267) · `b1af4dea` | Provider routes and runtime media concurrency |
| [#265](https://github.com/yuanbw2025/storyforge/pull/265) · `5fa88fb3` | Frozen provider/config checks before dispatch |
| [#264](https://github.com/yuanbw2025/storyforge/pull/264) · `bd75de32` | Runtime recovery, content identity and AVG reading delay |
| [#259](https://github.com/yuanbw2025/storyforge/pull/259) · `d3426692` | Portable world-origin declaration foundation |
| [#258](https://github.com/yuanbw2025/storyforge/pull/258) · `3ac7ef74` | Mapped command authorization and recovery |
| [#257](https://github.com/yuanbw2025/storyforge/pull/257) · `26ece3ba` | Integrated cross-scope recovery repairs |
| [#245](https://github.com/yuanbw2025/storyforge/pull/245) · `1258a5c1` | Empty TTRPG selection-loop repair |
| [#244](https://github.com/yuanbw2025/storyforge/pull/244) · `eec8ad5e` | New Doubao defaults and lifecycle notices |
| [#240](https://github.com/yuanbw2025/storyforge/pull/240) · `55485908` | Batch outlines, provider defaults and backup references |
| [#238](https://github.com/yuanbw2025/storyforge/pull/238) · `4d295c81` | Character-chat content-production plan |
| [#236](https://github.com/yuanbw2025/storyforge/pull/236) · `5b52b35f` | Earlier manuscript/recovery/source integration |
| [#235](https://github.com/yuanbw2025/storyforge/pull/235) · `3a5b3722` | Quality audit and staged remediation plan |
| [#233](https://github.com/yuanbw2025/storyforge/pull/233) · `ca120a73` | History-bound deletion protection |

Dependent quality PRs inherit earlier repairs. Identical heads, ancestor topics and merge-only histories are deduplicated in the private audit. Eleven unique unpushed non-merge commits remain under patch review with no matching patch in the fetched origin-only comparison set. Each retained difference stays local until its owner delivers it.

### Uncommitted worktrees

- `ed9f` · `feat/community-works-library-20261029` — 2 observed working/staged entries · local CLI metadata
- `quality-002-semantic-raw` · `fix/quality-002-longform-semantic-raw-20261102` — 5 observed working/staged entries · `src/lib/agent/prose-semantic-review.ts`, `src/lib/agent/run/prose-generation-durable.ts`
- `quality-audit-baseline` · `fix/quality011-home-results-20261104` — 7 observed working/staged entries · `src/components/editor/ChapterEditor.tsx`, `src/components/ttrpg/TtrpgCampaignGuide.tsx`
- `quality-audit-plan` · `fix/quality-036-brief-atomic-20261102` — 26 observed working/staged entries · `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ChapterEditorToolbar.tsx`
- `quality-ci-complete-coverage-20261103` · `fix/quality-node-admission-scope-20261103` — 2 observed working/staged entries · `src/lib/node-authoring/executor.ts`, `tests/regression/R-SFQA-node-admission-transaction.test.ts`
- `quality-ci278-catalog-consistency-20261104` · `fix/quality-ci278-catalog-consistency-20261104` — 4 observed working/staged entries · `src/lib/context-gateway/canon-provider.ts`, `src/lib/context-gateway/provider-cache.ts`
- `quality-ci278-third-shard-20261104` · `fix/quality-ci278-third-shard-20261104` — 4 observed working/staged entries · `tests/helpers/sfqa105-creator-source-refs.ts`, `tests/regression/R-SFQA004-product-entry-admission.test.tsx`
- `quality-client-round1` · `fix/quality-048-original-counterfactual-20261031` — 1 observed working/staged entries · `tests/regression/R-SFQA048-foreshadow-delete-refs.test.ts`
- `quality-context-round1` · `fix/quality085-memory-session-guard-20261104` — 4 observed working/staged entries · `src/components/text-game/TextOpenWorldScenePanel.tsx`, `src/components/text-game/TextOpenWorldVNextPlayer.tsx`
- `quality-data-round1` · `fix/quality-037-canon-read-prep-20261031` — 6 observed working/staged entries · `scripts/check-architecture.mjs`, `src/lib/context-gateway/canon-provider.ts`
- `quality-extra-data9-20261102` · `fix/quality257-memory-roundtrip-20261103` — 2 observed working/staged entries · `src/lib/export/registry-import.ts`, `tests/regression/R-MEMORY-CLOSE3-longform-acceptance.test.ts`
- `quality-extra-runtime9-20261102` · `fix/quality257-canon-compat-20261103` — 3 observed working/staged entries · `src/lib/agent/run/narrative-annotation-durable.ts`, `tests/regression/R-NW-1C-target-state.test.ts`
- `quality-extra-web8-20261102` · `fix/quality143-auto-backup-status-20261103` — 10 observed working/staged entries · `docs/ARCHITECTURE.md`, `docs/DATA-GOVERNANCE.md`
- `quality-game-controls-20261103` · `fix/quality128-direct-movement-20261103` — 4 observed working/staged entries · `src/lib/aphelion/scene.ts`, `src/lib/tidemark/scene.ts`
- `quality-independent79-20261102` · `fix/quality141-context-manual-20261103` — 7 observed working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/ai-manual-context-sources.mjs`
- `quality-intent-round1` · `fix/quality-002-node-producers-20261031` — 20 observed working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `docs/ARCHITECTURE.md`
- `quality-linked34-20261102` · `fix/quality-world-source-library-ui-20261103` — 5 observed working/staged entries · `docs/ARCHITECTURE.md`, `docs/products/WORLD-ENGINE.md`
- `quality-main-docs-delta-20261103` · `fix/quality257-browser-causality-20261103` — 2 observed working/staged entries · `tests/e2e/core-workflow.spec.ts`, `tests/e2e/longform-chapter-review.spec.ts`
- `quality-next-three-20261104` · `fix/quality044-attempt-recovery-20261104` — 27 observed working/staged entries · `docs/DATA-GOVERNANCE.md`, `src/components/data/DataManagementPanel.tsx`
- `quality-node002-delivery` · `fix/quality-002-node-delivery-20261102` — 46 observed working/staged entries · `scripts/ai-call-meta.mjs`, `scripts/check-ai-entry-registry.mjs`
- `quality-round1-integration` · `fix/quality002-runtime-raw-evidence-20261102` — 8 observed working/staged entries · `src/lib/adventure/harness.ts`, `src/lib/agent/run/creation-response-evidence.ts`
- `quality-studio005-20261031` · `fix/quality144-tooling-gates-20261102` — 10 observed working/staged entries · `docs/ENGINEERING-QUALITY-STANDARD.md`, `package-lock.json`
- `quality002-master-raw` · `fix/quality002-master-raw-20261102` — 7 observed working/staged entries · `src/lib/agent/detailed-outline-authoring.ts`, `src/lib/agent/orchestrator.ts`
- `quality021-world-source-library-20261104` · `fix/quality021-purpose-admission-20261104` — 50 observed working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `docs/products/WORLD-ENGINE.md`
- `quality022-author-confirmed-import-20261104` · `fix/quality022-author-confirmed-import-20261104` — 35 observed working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/check-ai-entry-registry.mjs`
- `quality022-durable-import-candidate-20261104` · `fix/quality022-durable-import-candidate-20261104` — 25 observed working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/check-ai-entry-registry.mjs`
- `quality022-final-dispatch-r6` · `fix/quality022-final-dispatch-r6` — 27 observed working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/check-ai-entry-registry.mjs`
- `quality022-full-source-admission-r8` · `fix/quality022-full-source-admission-r8` — 18 observed working/staged entries · `src/components/system/ImportDocPanel.tsx`, `src/components/system/import/ImportConfirmModal.tsx`
- `quality022-legacy-import-admission-20261104` · `fix/quality022-legacy-import-admission-20261104` — 18 observed working/staged entries · `src/components/system/ImportDocPanel.tsx`, `src/components/system/import/ImportConfirmModal.tsx`
- `quality022-reference-start-r2` · `fix/quality044-reference-attempt-20261104` — 41 observed working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/check-ai-entry-registry.mjs`
- `quality028-ttrpg-continuation-20261104` · `fix/quality028-ttrpg-continuation-20261104` — 2 observed working/staged entries · `src/lib/product/runtime-instances.ts`, `tests/regression/R-SFQA028-ttrpg-continuation-group.test.ts`
- `quality028032021-final-20261104` · `fix/quality-shared-regression-closure-20261104` — 9 observed working/staged entries · `tests/registry/ai-manual.test.ts`, `tests/regression/R-CHAT-01-role-profile.test.ts`
- `quality030-portable-required-refs-20261104` · `fix/quality007-dev-dependency-report-20261104` — 32 observed working/staged entries · `scripts/ai-call-meta.mjs`, `scripts/check-ai-entry-registry.mjs`
- `quality031-runtime-branch-atomic-20261103` · `fix/quality066-detail-parser-consistency-20261103` — 2 observed working/staged entries · `src/lib/agent/orchestrator.ts`, `tests/regression/R-SFQA066-detail-parser-consistency.test.ts`
- `quality032-runtime-event-boundary-20261104` · `fix/quality032-runtime-event-boundary-20261104` — 2 observed working/staged entries · `src/lib/product/runtime-core.ts`, `tests/regression/R-SFQA032-runtime-event-boundary.test.ts`
- `quality033-traffic-assets-20261104` · `fix/quality133-docs-host-pin-20261104` — 8 observed working/staged entries · `.github/workflows/deploy-docs.yml`, `.github/workflows/traffic-archive.yml`
- `quality034039-comic-visual-20261103` · `fix/quality136-context-preview-20261103` — 5 observed working/staged entries · `src/components/editor/ChapterContextPreview.tsx`, `src/components/editor/ChapterEditor.tsx`
- `quality040-045-067-final-20261104` · `fix/quality018-source-plan-conditional-20261104` — 2 observed working/staged entries · `src/lib/product/source-contracts.ts`, `tests/regression/R-SFQA018-source-plan-conditional.test.ts`
- `quality040045-atomic-budget-seal-20261104` · `fix/quality040045-atomic-budget-seal-20261104` — 6 observed working/staged entries · `src/lib/product-production/artifact-store.ts`, `src/lib/product-production/contracts.ts`
- `quality040045-production-budget-ledger-20261104` · `fix/quality040045-production-budget-ledger-20261104` — 5 observed working/staged entries · `src/lib/product-production/artifact-store.ts`, `src/lib/product-production/contracts.ts`
- `quality041-118-final-20261104` · `fix/quality058-chat-frozen-plan-20261104` — 4 observed working/staged entries · `src/lib/product-production/chat-media-tasks.ts`, `src/lib/product-production/chat-situation-tasks.ts`
- `quality041-runtime-context-scope-20261104` · `fix/quality041-runtime-context-scope-20261104` — 4 observed working/staged entries · `src/lib/open-world/runtime-ai-context-provider.ts`, `src/lib/registry/assemble-context.ts`
- `quality051-node-resume-freshness-20261104` · `fix/quality051-node-resume-freshness-20261104` — 26 observed working/staged entries · `src/lib/agent/character-copilot.ts`, `src/lib/agent/character-supplement-copilot.ts`
- `quality052-node-source-fingerprint-20261104` · `fix/quality052-node-source-fingerprint-20261104` — 5 observed working/staged entries · `src/lib/node-authoring/bindings.ts`, `src/lib/node-authoring/domain-execution.ts`
- `quality064-adoption-recovery-stale-20261104` · `fix/quality064-adoption-recovery-stale-20261104` — 9 observed working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `src/lib/agent/character-revision-copilot.ts`
- `quality065-chat-visual-recovery-20261104` · `fix/quality065-chat-visual-recovery-20261104` — 4 observed working/staged entries · `src/components/character-interaction/useChatMedia.ts`, `src/lib/character-interaction/runtime-visuals.ts`
- `quality067-master-stale-policy-20261104` · `fix/quality067-master-stale-policy-20261104` — 3 observed working/staged entries · `src/lib/agent/run/master-adoption.ts`, `src/lib/agent/run/master-durable.ts`
- `quality068-character-cold-cas-20261104` · `fix/quality068-character-cold-cas-20261104` — 3 observed working/staged entries · `src/lib/agent/orchestrator.ts`, `tests/regression/R-SFQA066-detail-parser-consistency.test.ts`
- `quality069-parent-timeline-branch-20261104` · `fix/quality069-parent-timeline-branch-20261104` — 2 observed working/staged entries · `src/lib/open-world/checkpoints.ts`, `tests/regression/R-SFQA069-parent-timeline-branch.test.ts`
- `quality081-chapter-reconciliation-20261104` · `fix/quality081-chapter-reconciliation-20261104` — 6 observed working/staged entries · `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ReconciliationTable.tsx`
- `quality082083-cut-history-r10-20261104` · `fix/quality082083-cut-history-r10-20261104` — 11 observed working/staged entries · `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/product/runtime-core.ts`
- `quality082083-late-fee-cut-r11-20261104` · `fix/quality082083-late-fee-cut-r11-20261104` — 11 observed working/staged entries · `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/product/runtime-core.ts`
- `quality082083-runtime-media-attempts-20261104` · `fix/quality082083-runtime-media-attempts-20261104` — 11 observed working/staged entries · `src/components/ttrpg/TtrpgRuntimeMediaPanel.tsx`, `src/lib/product/runtime-core.ts`
- `quality084-dialogue-window-20261104` · `fix/quality084-dialogue-window-20261104` — 7 observed working/staged entries · `src/components/text-game/TextOpenWorldScenePanel.tsx`, `src/lib/open-world/runtime-ai-contract.ts`
- `quality089-creator-consultation-usage-20261104` · `fix/quality089-creator-consultation-usage-20261104` — 4 observed working/staged entries · `src/components/text-game/TextOpenWorldCreatorProductionReadiness.tsx`, `src/lib/open-world/creator-brief.ts`
- `quality096-creator-protagonist-handoff-20261104` · `fix/quality096-creator-protagonist-handoff-20261104` — 13 observed working/staged entries · `src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx`, `src/lib/open-world/creator-brief-persistence.ts`
- `quality096-creator-scheduler-admission-r10-20261104` · `fix/quality096-creator-scheduler-admission-r10-20261104` — 16 observed working/staged entries · `src/components/text-game/TextOpenWorldCreatorBriefStudio.tsx`, `src/lib/open-world/creator-brief-persistence.ts`
- `quality096-historical-start-proof-20261104` · `fix/quality096-historical-start-proof-20261104` — 1 observed working/staged entries · `tests/regression/R-SFQA096-historical-proof-only.test.ts`
- `quality103-ai-config-20261103` · `fix/quality129-missing-location-tags-probe-20261103` — 11 observed working/staged entries · `src/components/location/LocationPanel.tsx`, `src/components/location/LocationTreeView.tsx`
- `quality109-adventure-dice-20261103` · `fix/quality109-adventure-dice-admission-20261103` — 7 observed working/staged entries · `src/lib/adventure/runtime.ts`, `src/lib/product-production/preview-manifest.ts`
- `quality111-eval-cleanup-ownership-20261104` · `fix/quality111-eval-cleanup-ownership-20261104` — 18 observed working/staged entries · `src/components/settings/CreativeReliabilityEvalPanel.tsx`, `src/components/settings/H86StoryArcEvalPanel.tsx`
- `quality116-intent-session-guard-20261104` · `fix/quality116-intent-session-guard-20261104` — 6 observed working/staged entries · `docs/products/TEXT-ADVENTURE.md`, `src/components/text-game/AdventureGamePlayer.tsx`
- `quality118-visible-candidate-draft-20261104` · `fix/quality118-visible-candidate-draft-20261104` — 6 observed working/staged entries · `src/components/agent/useMasterCopilot.ts`, `src/components/worldview/WorldviewAgentControls.tsx`
- `quality120-h4-usage-provenance-20261104` · `fix/quality120-h4-usage-provenance-20261104` — 13 observed working/staged entries · `src/components/settings/HarnessEvalPanel.tsx`, `src/lib/ai/client.ts`
- `quality123-community-request-intents-20261104` · `fix/quality123-community-request-intents-20261104` — 8 observed working/staged entries · `src/components/community/CommunityReviewPanel.tsx`, `src/components/community/CommunitySafetyPanel.tsx`
- `quality129-backup-field-shapes-20261103` · `fix/quality131-svg-preview-isolation-20261103` — 4 observed working/staged entries · `src/components/geography/GeographyPanel.tsx`, `tests/e2e/quality131-svg-preview-isolation.spec.ts`
- `quality132-salt-ridge-resource-hashes-20261104` · `fix/quality132-salt-ridge-resource-hashes-20261104` — 5 observed working/staged entries · `src/lib/salt-ridge/production.ts`, `src/pages/SaltRidgePage.tsx`
- `quality135-sam-source-20261104` · `fix/quality135-sam-source-20261104` — 5 observed working/staged entries · `scripts/avg-local-foreground/README.md`, `scripts/avg-local-foreground/server.py`
- `quality137-judge-continuation-20261104` · `fix/quality137-judge-continuation-20261104` — 3 observed working/staged entries · `scripts/evaluate-narrative-reader-judge-local-codex.mjs`, `scripts/narrative-reader-judge-continuation.mjs`
- `quality271-browser-recovery-20261103` · `fix/quality009-domain-evidence-leaves-20261104` — 75 observed working/staged entries · `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/quality/coverage-shards.mjs`

These entries record file scope only. Some retain already-integrated or overlapping changes, test material or generated files. Full paths, hashes and differences stay in private evidence. Product owners retain their working content and delivery decisions.

## November 3, 2026 · Current development snapshot

Reviewed from `a3317feb` to remote main `054d8a06`: **110 local branches, 24 registered worktrees including detached checkouts, 103 heads outside main**. These are audit counts, not feature counts. Formal v4.0.5 is published; #246 is merged. Other open PRs below are not in main. Older dated sections remain historical snapshots.

| PR / branch / head | Observed scope and status |
| --- | --- |
| [#259](https://github.com/yuanbw2025/storyforge/pull/259) · `fix/quality-world-sharing-foundation-20261103` · `d3426692` | World-sharing origin declarations; purpose gates and formal wiring incomplete；open |
| [#258](https://github.com/yuanbw2025/storyforge/pull/258) · `fix/quality-mapped-recovery072-20261103` · `3ac7ef74` | Mapped open-world command recovery；open |
| [#257](https://github.com/yuanbw2025/storyforge/pull/257) · `fix/quality-ready24-integration-20261103` · `26ece3ba` | Editing ownership, delayed I/O, adoption, sharing and media integration；open |
| [#256](https://github.com/yuanbw2025/storyforge/pull/256) · `fix/quality-ready17-integration-20261103` · `2cd0e6eb` | 17 follow-up repairs dependent on #255；draft |
| [#255](https://github.com/yuanbw2025/storyforge/pull/255) · `fix/quality-priority31-final-20261102` · `23c3be69` | Integrated delivery of 27 remaining priority findings; full checks pending；open |
| [#254](https://github.com/yuanbw2025/storyforge/pull/254) · `fix/quality-036-completion-delivery-20261102` · `1496d2e9` | Atomic prose, scene-outline and impact adoption/recovery；open |
| [#253](https://github.com/yuanbw2025/storyforge/pull/253) · `fix/quality144-delivery-20261102` · `cc5508f3` | Engineering type/tooling checks；open |
| [#252](https://github.com/yuanbw2025/storyforge/pull/252) · `fix/quality-002-036-adoption-delivery-20261102` · `df9fa441` | Raw-response preservation and Brief adoption recovery；open |
| [#251](https://github.com/yuanbw2025/storyforge/pull/251) · `fix/quality-005-world-lineage-delivery-20261102` · `d17d2c42` | Sealed open-world sourcing and historical read-only boundaries；open |
| [#250](https://github.com/yuanbw2025/storyforge/pull/250) · `fix/quality-ready-delivery-20-20261102` · `44e86d4e` | Follow-up delivery within the priority repair chain；open |
| [#245](https://github.com/yuanbw2025/storyforge/pull/245) · `fix/ttrpg-empty-session-loop-20261102` · `1258a5c1` | Empty TTRPG session-loop repair；draft |
| [#244](https://github.com/yuanbw2025/storyforge/pull/244) · `fix/doubao-default-lifecycle-20261102` · `eec8ad5e` | New Doubao default and lifecycle notices；open |
| [#240](https://github.com/yuanbw2025/storyforge/pull/240) · `fix/batch-detail-confirmation-20261031` · `0b58a5c4` | Batch outline confirmation, Doubao and backup-reference protection；open |
| [#238](https://github.com/yuanbw2025/storyforge/pull/238) · `refactor/chat-content-development-plan-20261030` · `4d295c81` | Character-chat story-quality development plan; not feature delivery；draft |
| [#236](https://github.com/yuanbw2025/storyforge/pull/236) · `fix/quality-round1-integration-20261030` · `5b52b35f` | Earlier first-round quality integration；draft |
| [#235](https://github.com/yuanbw2025/storyforge/pull/235) · `feat/quality-audit-plan-20261029` · `3a5b3722` | Fixed-baseline audit and staged remediation plan；draft |
| [#234](https://github.com/yuanbw2025/storyforge/pull/234) · `feat/community-works-library-20261029` · `72a231b5` | Explicit author-selected community submission/reading; final delivery pending；draft |
| [#233](https://github.com/yuanbw2025/storyforge/pull/233) · `fix/issue-179-run-backup-lifecycle-20261029` · `ca120a73` | History-bound Run target deletion guard; not recovery of existing bad backups；open |

#255 → #256 → #257 → #258 is one dependency chain. #250–#254 and #236 contain earlier integration inputs; inherited commits, identical heads, merge-only history and equivalent patches are not counted again. #259 is a separate partial foundation, not public sharing permission or a new schema.

### Uncommitted worktrees

- `ed9f` · `feat/community-works-library-20261029`：Only two local Supabase CLI metadata files, not product features; contents stay private.
- `quality-002-semantic-raw` · `fix/quality-002-longform-semantic-raw-20261102`：5 working/staged entries, including `src/lib/agent/prose-semantic-review.ts`, `src/lib/agent/run/prose-generation-durable.ts`; observed scope only, not completed implementation.
- `quality-audit-plan` · `fix/quality-036-brief-atomic-20261102`：26 working/staged entries, including `src/components/editor/ChapterEditor.tsx`, `src/components/editor/ChapterEditorToolbar.tsx`; observed scope only, not completed implementation.
- `quality-client-round1` · `fix/quality-048-original-counterfactual-20261031`：1 working/staged entries, including `tests/regression/R-SFQA048-foreshadow-delete-refs.test.ts`; observed scope only, not completed implementation.
- `quality-data-round1` · `fix/quality-037-canon-read-prep-20261031`：6 working/staged entries, including `scripts/check-architecture.mjs`, `src/lib/context-gateway/canon-provider.ts`; observed scope only, not completed implementation.
- `quality-extra-runtime9-20261102` · `fix/quality056-runtime-media-concurrency-20261103`：4 working/staged entries, including `docs/ARCHITECTURE.md`, `src/lib/product/runtime-media-library.ts`; observed scope only, not completed implementation.
- `quality-extra-web8-20261102` · `fix/quality-ready-followups-20261103`：5 working/staged entries, including `docs/AI-FUNCTIONS-MANUAL.generated.md`, `scripts/quality/engineering-debt-baseline.json`; observed scope only, not completed implementation.
- `quality-independent79-20261102` · `fix/quality050-provider-dispatch-binding-20261103`：4 working/staged entries, including `src/lib/product-production/capabilities.ts`, `src/lib/product-production/production-executor.ts`; observed scope only, not completed implementation.
- `quality-intent-round1` · `fix/quality-002-node-producers-20261031`：20 working/staged entries, including `docs/AI-FUNCTIONS-MANUAL.generated.md`, `docs/ARCHITECTURE.md`; observed scope only, not completed implementation.
- `quality-linked34-20261102` · `fix/quality-world-source-receipts-20261103`：15 working/staged entries, including `docs/DATA-GOVERNANCE.md`, `src/lib/db/ensure-schema.ts`; observed scope only, not completed implementation.
- `quality-node002-delivery` · `fix/quality-002-node-delivery-20261102`：46 working/staged entries, including `scripts/ai-call-meta.mjs`, `scripts/check-ai-entry-registry.mjs`; observed scope only, not completed implementation.
- `quality-round1-integration` · `fix/quality002-runtime-raw-evidence-20261102`：8 working/staged entries, including `src/lib/adventure/harness.ts`, `src/lib/agent/run/creation-response-evidence.ts`; observed scope only, not completed implementation.
- `quality-studio005-20261031` · `fix/quality144-tooling-gates-20261102`：10 working/staged entries, including `docs/ENGINEERING-QUALITY-STANDARD.md`, `package-lock.json`; observed scope only, not completed implementation.
- `quality002-master-raw` · `fix/quality002-master-raw-20261102`：7 working/staged entries, including `src/lib/agent/detailed-outline-authoring.ts`, `src/lib/agent/orchestrator.ts`; observed scope only, not completed implementation.

Twelve branch heads contain commits absent from origin, but two commits on `fix/quality-ready-followups-20261103` are merge-only history. Across 11 unique unpushed non-merge commits, one has an equivalent origin patch; the others remain local evidence. The 037 read-frame/backup/reference chain, node-producer lifecycle chain and linked34 media/test branches overlap: preserve their ancestry and patch differences rather than treating each as independent delivery. Full paths and differences remain private. No product changes are committed, pushed, merged or cleaned by this task; no product tests are run.

## October 30, 2026 · Current branches and pending delivery

Reviewed from successful baseline `3b524e11` to remote main `8707bb8a`. Before editing, enumerated **12 local branches and 11 registered worktrees, including detached checkouts**. Nine heads are outside main; all committed work is reachable from origin references. Branch counts are not feature counts. Removed registrations are not recreated or treated as proof of lost content. Older dated sections retain their historical snapshots; this section records the current review.

### Merged

Longform saving, candidate adoption and startup recovery #215, chapter encyclopedia-reference protection #231, repository-external API discovery rules #232, and v4.0.5 preparation #228 are merged. #232 is an engineering governance contract, not a new user model service. #228 does not establish a public installer release; stable remains v4.0.4. The #215 matrix still has 72 in progress, 88 pending and zero fully accepted items out of 160; these repairs do not establish acceptance of every native crash or literary quality.

### Pending and uncommitted observations

| Branch / head | Scope and status | Deduplication and limits |
| --- | --- | --- |
| `fix/issue-179-run-backup-lifecycle-20261029` · `925323b0` | Open [PR #233](https://github.com/yuanbw2025/storyforge/pull/233): explicitly reject local outline/prose deletion while historical run contracts still reference it | Unmerged; prevents new dangling references without claiming lossless recovery of existing malformed backups. |
| `feat/community-works-library-20261029` · `78dba682` | Draft [PR #234](https://github.com/yuanbw2025/storyforge/pull/234): author-selected novel chapters and existing book-analysis results, exact public preview and sealed sharing | Unmerged and hidden by default, with public build configuration unset. Independent gallery, authentication, private uploads, access policy and moderation still need real-service acceptance. No public community launch is claimed. |
| `feat/quality-audit-plan-20261029` · `3a5b3722` | Draft [PR #235](https://github.com/yuanbw2025/storyforge/pull/235): fixed-baseline review, 144 staged remediation tasks and draft rules requiring novel-to-world derivation first | A plan and audit record, not 144 completed features or repairs. |
| `fix/quality-round1-integration-20261030` · `d9522134` | Draft [PR #236](https://github.com/yuanbw2025/storyforge/pull/236): native primary keys for owner deletion, frozen screenplay author-intent recovery, desktop runtime update | Unmerged, dependent on #235. Individual 006/014/017 branches are ancestors of this integration head, not four separate deliveries. All-platform, real upgrade and full-delivery acceptance remain pending. |
| `fix/quality-035-adoption-reference-validation-20261030`; worktree `quality-data-round1` | Three uncommitted entries covering detailed-outline authoring, adoption-reference validation and a regression file | Same committed head as #235. Observed scope only; implementation completion is not claimed. |
| `fix/quality-005-world-source-admission-20261030` · `38cbcd5f`; worktree `quality-intent-round1` | 45 uncommitted entries covering open-world source admission, novel-to-world drafts, production/runtime paths and test materials | Committed head is an ancestor of #236. Working files are not integrated; neither 45 completed repairs nor public direct-novel sourcing is claimed. |

Other local release/maintenance heads are main ancestors. Detached old-release/audit worktrees are frozen verification inputs. This task preserves working files and browser data and does not submit, push, merge or clean product development. Full paths, commits and differences stay in private maintenance evidence.




## October 28, 2026 · Merged chains and existing-branch review

Reviewed remote main `46a90c0b` from successful maintenance baseline `7b974fbf`. The inventory covers **127 local branches and 65 existing registered worktrees**, including this maintenance branch and detached checkouts. Heads of 30 branches are not ancestors of main. Existing content and earlier evidence are reviewed without recreating cleaned development directories; fewer branches do not establish lost functionality.

### Merged work and instructions

- Text-adventure [#208](https://github.com/yuanbw2025/storyforge/pull/208) (`69e2a928`), chapter instructions/themes [#209](https://github.com/yuanbw2025/storyforge/pull/209) (`ddd673eb`), and model configuration [#217](https://github.com/yuanbw2025/storyforge/pull/217) (`f9deb5e3`) are merged. Instructions cover [navigation](/en/features/interactive/text-adventure), [chapter requirements](/en/features/longform/writing), and [model IDs/usage](/en/getting-started/model-config). Custom IDs are no longer silently substituted, and missing usage remains unknown.
- TTRPG [#196](https://github.com/yuanbw2025/storyforge/pull/196) (`301d38ef`), character chat [#172](https://github.com/yuanbw2025/storyforge/pull/172) (`42e4fdf1`), and AVG [#219](https://github.com/yuanbw2025/storyforge/pull/219) (`d4f92c80`) are merged, not wholly pending branches. Guides cover experimental entry points, media adoption, prototypes/sessions, and recovery while retaining preview catalog status. Engineering success does not upgrade TTRPG long-session/listening, chat stable multi-turn/cross-image consistency, or AVG professional-story/commercial-art acceptance.
- Story-stage reading and explicit repair [#226](https://github.com/yuanbw2025/storyforge/pull/226) merged as `bcdf9463`; see [prose instructions](/en/features/longform/writing#recovering-malformed-story-arc-stages). Malformed-writing origins, native exits, and other longform issues remain separate.
- [#210](https://github.com/yuanbw2025/storyforge/pull/210) and [#220](https://github.com/yuanbw2025/storyforge/pull/220) contain phase handoff/delivery records; traffic archives contain statistics. None counts again as product functionality. Current schema is v13 and backup v17. See [compatibility](/en/updates/compatibility) for formal v4.0.4 and later candidate scope.

### Pending delivery or review

| Branch / head | Scope | State and deduplication |
| --- | --- | --- |
| `fix/longform-state-card-recovery-20261026` · `1d758d2f` | Longform malformed reads, editing, candidate saving/adoption, and startup recovery | [Draft PR #215](https://github.com/yuanbw2025/storyforge/pull/215) is pushed and unmerged, with a clean worktree. Original failures remain distinct from current-head evidence. Its 160-item matrix retains 72 in progress, 88 pending, and zero wholly accepted items, not resolution of all faults. |
| `fix/longform-step-stability-plan-20261026` · `6860b23d` | ST00–ST07 function-level repair and acceptance plan | [Draft PR #212](https://github.com/yuanbw2025/storyforge/pull/212) is unmerged. A plan is not implemented functionality or final validation of #215. |
| `fix/client-release-4.0.5-20261028` · `1b31536e` | Version-bound old/new client fixtures, backup conversion, and signed upgrade inputs | Open [PR #228](https://github.com/yuanbw2025/storyforge/pull/228) is pushed and unmerged. Candidate inputs are not a public formal release. They correspond to that PR's frozen source; later main changes are not automatically included, and older candidate platform results do not validate the final tree. |
| `fix/state-card-context-20261026` · `6ff319e2` | Earlier local malformed-state-card read guards | Two commits are not contained by origin, including one merge/metrics-only update. The maintenance theme overlaps #215, but file equivalence is unproven. Preserve source/differences without counting another delivered feature or pushing it. |

Of three worktrees with status entries, two contain working-file changes and one only test caches. `wechat-articles-screenshots` has two promotional UI style changes. Older `storyforge-builtin-games-release` retains unfinished historical integration: 47 of 72 entries match current main blobs, while 25 retain differences, not 72 new features. The archived character-recording directory's 78 entries are only test caches. Historical backups, built-in works, identical heads, merge-only commits, and equivalent patches remain deduplicated through evidence. This maintenance did not take over, clean, commit, or merge other product work or run product tests.

## 2026-10-27 · First step-mode stability repairs

[PR #215](https://github.com/yuanbw2025/storyforge/pull/215) depends on [plan #212](https://github.com/yuanbw2025/storyforge/pull/212); both remain unmerged. This batch adds explicit malformed-state repair, original export and concurrent-write protection; durable prose-candidate saves and a navigation barrier; and reachable candidate actions when the toolbar previously covered them at 320px. Invalid values and sparse arrays are rejected before formal writes.

Product source `82436e01` passed complete CI: 928 files, 5,649 tests passed and three skipped. The full isolated browser suite passed 347 with five skipped. Another 74 targeted regressions and six touch-viewport paths at 390/320px passed. Two real Agnes chains passed, including one on final source. A separate HTTP-200/no-candidate result and an unconfirmed transport failure remain recorded with unknown usage.

Windows/Android repair packages, upgrades, native Crash/OOM and release remain unverified. Engineering success does not complete all 158 full-scope cases. See [continuity and repair](/en/features/longform/continuity).

## October 26, 2026 · Follow-up development review

Reviewed remote main `63af1fba` from successful maintenance baseline `648b6746`. Main only adds traffic archives, so product guides retain the preceding delivered instructions. This round re-enumerates **196 local branches and 114 worktrees**, including the maintenance branch and detached checkouts; heads of 136 branches are not ancestors of main. The following is a snapshot of new progress. Older dated sections remain historical records.

| Branch / reviewed head | Progress | Current state and deduplication |
| --- | --- | --- |
| `fix/adventure-ui-integration-20261026` · `42caa40b` | Text adventure reuses the product shell, preserves workspace/save navigation, and prevents stale loads from replacing the current page | The earlier seven uncommitted files advanced into [draft PR #208](https://github.com/yuanbw2025/storyforge/pull/208), with a clean worktree; they are no longer reported as that same uncommitted batch. The occasional whole-window crash remains unreproduced. New-head checks await their terminal result; earlier failures or cancellations are not passes. |
| `fix/chapter-prompt-theme-20261026` · `0b1cbd51` | Multiline instruction confirmation before chapter generation/continuation; cancelling retains temporary input without a model call; improved themed helper-text contrast | Open [PR #209](https://github.com/yuanbw2025/storyforge/pull/209) is pushed and unmerged, with a clean worktree. It retains the candidate/author-adoption chain without a new model entry. Product checks follow that final head; this maintenance does not rerun or troubleshoot them. |
| `fix/chat-narrative-flow-20261023` · `86318826` | Content, system-settings, and media tracks assemble together; real production images and story-driven runtime pictures include failure recovery and save ownership | [Draft PR #172](https://github.com/yuanbw2025/storyforge/pull/172) is updated and pushed. Previously local `6ce48b22` is now its ancestor, not an unpushed feature. The worktree is clean. The technical path has real model/image records, while 429 responses, domain rejection, and cross-image consistency limits remain; this is not stable continuous-dialogue or human acceptance. |
| `feat/ttrpg-entity-ai-20261016` · `ff7fcb4e` | Integrates open-world #134 and knowledge-base #206 while retaining product-specific source, recovery, and runtime contracts | Open [PR #196](https://github.com/yuanbw2025/storyforge/pull/196) is unmerged; the head is pushed and its worktree clean. World implementation matches main. Historical failures and new receipts remain separate. More than 30 turns, independent human evaluation, and listening quality still await verification. |
| `feat/avg-media-integration-20261021` · `2d756dd5` | Bounded read-only audio-input calibration and a final integration acceptance objective; main integration in progress | The local head has one objective-document commit not contained by origin. `avg-extension-contracts-20261015` has `MERGE_HEAD=63af1fba`. Of 262 status entries, 243 working files match main blobs; the remaining 19 cover shared production, recovery, registries, package version, and regression integration differences, not 262 new features. [Draft PR #160](https://github.com/yuanbw2025/storyforge/pull/160) remains at `534b3812` and does not establish delivery of later integration work. |
| `fix/open-world-pr134-handoff-20261026` · `ab408ba4` | PR134 stage summary and continuation links for the completed central route and deferred acceptance | Open [PR #210](https://github.com/yuanbw2025/storyforge/pull/210) only updates internal handoff documents and remains unmerged. It is not a new player feature or a substitute for deferred calibration and two human-played endings. |

The 22 worktrees with status entries comprise **8 with working-file changes, 13 retired-static-asset validation copies, and 1 test-cache-only directory**. Every deletion in the 13 copies matches its retirement manifest and HEAD blob. The archived character-recording directory contains only test caches and is classified separately, not as new product development. The two AVG audio worktrees retain 31 and 33 entries, and the older media-recovery worktree retains 100. The original chat worktree retains three plan/acceptance entries. Shared heads, ancestry, historical backups, and confirmed equivalent patches remain deduplicated. No other development was committed, pushed, merged, or cleaned by this maintenance.


## October 26, 2026 · Complete review

Reviewed remote main `51688aee` from the last successful maintenance baseline `c5a1cab7`. The inventory covers **194 local branches, including this maintenance branch, and 114 associated worktrees**, including detached checkouts. Heads of 133 branches are not ancestors of main. Counts are not feature counts. Full branches, paths, commits, differences, and deduplication evidence remain in the maintenance record. Older dated sections retain their historical snapshots; this section provides the current review.

### Merged into main

- [PR #195](https://github.com/yuanbw2025/storyforge/pull/195) merged as `87eec76a`: module-load recovery saves edits before reloading and keeps the page open when saving fails. See [troubleshooting](/en/guides/troubleshooting#retrying-a-failed-module-load).
- [PR #197](https://github.com/yuanbw2025/storyforge/pull/197) merged as `7cfdf8d9`: narrative-world engineering, sources, querying, sealing, and impact checks are integrated. Enhanced entries remain explicit local-development previews. The original narrative-world chain is no longer wholly pending merge. Semantic accuracy, formal scale performance, reader completeness, and author revision/time acceptance remain incomplete. See the [world engine](/en/features/world-engine#local-experimental-narrative-world-preview).
- [PR #201](https://github.com/yuanbw2025/storyforge/pull/201) merged as `dc0f1e3a`: invalid character-candidate edits show an error and block adoption; native historical failures are deduplicated by occurrence. This does not close underlying native crashes, unexpected interruptions, or memory issues.
- The large-contract repair shipped in formal v4.0.4 through #185/#190, and bilingual release facts in #189/#191 are merged. The current formal release remains **v4.0.4**. See [compatibility](/en/updates/compatibility) for later main increments and database v12. Other traffic archives are not product features.

- Before committing, main advanced to `51688aee`: [PR #134](https://github.com/yuanbw2025/storyforge/pull/134) is normally merged. Open-world three-track production, per-image review, child-build repair, and local experience records are no longer pending merge. The [guide](/en/features/interactive/open-world) is synchronized. Build18 remains an unpublished preview; completing its central route on the same save does not replace two endings, independent-model calibration, or human acceptance.

### New or advancing work awaiting delivery

Unpushed status uses all origin refs fetched this round. Uncommitted entries describe observed scope, not completed work. This maintenance does not commit, push, or merge product branches.

| Branch / head / worktree | Observed scope | State and deduplication |
| --- | --- | --- |
| `feat/avg-media-integration-20261021` · `cd0865b6`; `avg-extension-contracts-20261015/storyforge` | Two-source image region editing, bounded local expression processing, composite adoption, and portrait playback | The integration head is pushed, but [draft PR #160](https://github.com/yuanbw2025/storyforge/pull/160) remains at `534b3812`; it does not establish review or integration of these increments. The worktree has 6 additional documentation, AVG style, and voice-regression changes. Older image/audio/foreground branches form related dependency or validation chains, with differences retained rather than counted as separate products. |
| `feat/avg-audio-consumption-20261022`, `feat/avg-audio-derived-production-20261022` · `17c9081f`; `avg-base00a-20261014`, `avg-base00b-20261014` | Voice production/review, audio processing/consumption, partial-recovery controls, and regression material | The same-head worktrees retain 31 and 33 uncommitted entries. These are not completed new features. Older `avg-media-recovery-20261016` retains 100 entries; `avg-media-harness-20261016` has 2 style/regression changes. Some older local branches still have unpushed commits; patch, dependency, and file comparisons deduplicate their scope without submitting it. |
| `fix/chat-narrative-flow-20261023` · `2bece4d0`; original character-chat branch `26fd6e29` | Single-character technical preview of opening-action attribution, evidence references, expression, and first-turn recovery | [Draft PR #172](https://github.com/yuanbw2025/storyforge/pull/172) advanced to `2bece4d0` and remains unmerged. Original chat and compatibility branches belong to the same successor chain. Real-model records retain budget stops, upstream failures, and domain rejection, without claiming multi-turn quality acceptance. The local narrative-flow head advanced to unpushed `6ce48b22`, concerning image binding and text-task routing. Its worktree has 5 additional uncommitted production-service/UI/media-regression changes; the original chat worktree has 3 plan/acceptance entries. |
| `feat/ttrpg-entity-ai-20261016` · `b372c41d` | Open TTRPG author design, production, release/session creation, private play, and local narration preview, speed, and voice selection | Pushed to open [PR #196](https://github.com/yuanbw2025/storyforge/pull/196), unmerged, with a clean worktree. The old snapshot's 12 unpushed commits and 18 uncommitted entries no longer describe it. Later database/backup bridging belongs to this PR. More than 30 turns, independent human evaluation, and listening quality remain unverified. Local Qwen synthesis requires an Apple Silicon Mac with its runtime configured. |
| `feat/project-governance-api-20261023` · `5f0ff1a5` | Development governance and local API reader contract documents | Two commits outside main are pushed but unmerged. These are engineering rules, not user product features; local API configuration remains private. |

`fix/adventure-ui-integration-20261026` is at main ancestor `dc0f1e3a`. Its `adventure-branch-transcript/storyforge` worktree has 7 uncommitted text-adventure player, product-frame, navigation, loading, and regression files. This records observed scope without claiming completion.

### Preservation and deduplication

Excluding this documentation worktree, of 24 worktrees with status entries, **11 contain working-file changes**. The other 13 are old TTRPG validation copies: every deletion matches `.codex-retired-assets.json` and its HEAD blob. Retired static assets are not missing product code. No copy was taken over or cleaned.

Historical backups, old UI, built-in works, merge-only commits, shared heads, and equivalent patches remain deduplicated. Narrative-world engineering and the large-contract repair already accepted by main are not requested again. Retained branches do not by themselves establish new features. This round runs only directly relevant documentation content, bilingual, link, and build checks, without product tests.

## October 23, 2026 · Large-contract repair formally delivered

This section updates release status only, without re-auditing the other development branches below. [PR #185](https://github.com/yuanbw2025/storyforge/pull/185) merged as `e4f2496d`, and [release preparation PR #190](https://github.com/yuanbw2025/storyforge/pull/190) merged as `8e82486a`. The independent [release workflow](https://github.com/yuanbw2025/storyforge/actions/runs/39873499281) passed every job, and formal **v4.0.4** is public at fixed source `d90961a2`. The large run-contract repair is no longer awaiting release and is not included in v4.0.3. Exact publication time, upgrade and data boundaries live in [version compatibility](/en/updates/compatibility). The complete October 22 branch review below remains a dated snapshot; this release does not establish completion of other issues or products.


## October 22, 2026 · Complete branch and worktree review

Reviewed from the last successful baseline `50062745` through remote main `463b6473`. The inventory covers **186 local branches, including this maintenance branch, and 115 related worktrees**, including detached checkouts; 136 development heads are not ancestors of main. Commit and file counts are not feature counts. This is a dated snapshot; full paths, hashes, ancestry, patches, and working-file evidence are retained in the maintenance record.

### Entered main

- [PR #171](https://github.com/yuanbw2025/storyforge/pull/171) merged as `47d2c665`, preserving predecessor snapshots during detailed-outline generation and handling missing style statistics. This update adds [outline recovery steps](/en/features/longform/writing#continuing-after-detailed-outline-generation-stops) and [style statistics guidance](/en/features/longform/style-learning#when-sample-statistics-show-not-recorded); these are no longer pending features.
- [PR #184](https://github.com/yuanbw2025/storyforge/pull/184) merged as `463b6473`, adding a sanitized public issue, repair, release, and writeback workflow and preparing v4.0.3. The stable release remains v4.0.2 while the [v4.0.3 release workflow](https://github.com/yuanbw2025/storyforge/actions/runs/39765160155) runs. Version facts live in [compatibility](/en/updates/compatibility).
- Other mainline changes concern delivery verification, verification dates, and traffic archives; they do not add product operations or raise maturity. Existing guides retain the merged #141/#165/#166 scope.

### New or advancing development

“Unpushed” means not contained in any fetched origin ref. Uncommitted observations establish scope only, not completion or acceptance.

| Branch / head / worktree | Observed scope | Status and deduplication |
| --- | --- | --- |
| `feat/avg-media-integration-20261021` · `88bfaea4`; `feat/avg-audio-consumption-20261022` and `feat/avg-audio-derived-production-20261022` · `17c9081f` | Foreground and PCM audio foundations, per-line gain drafts, adopted processed-voice consumption, portrait layout, and retained recovery | `88bfaea4` has 15 commits outside fetched origin refs, including 13 non-merge commits. Audio, foreground, and image branches share dependencies or validation history. Pushed [draft PR #160](https://github.com/yuanbw2025/storyforge/pull/160) remains at `534b3812` and does not deliver later local commits. |
| `avg-base00a-20261014/storyforge` and `avg-base00b-20261014/storyforge` · `17c9081f`; `avg-extension-contracts-20261015/storyforge` · `88bfaea4` | Voice production/review, audio processing/consumption, local repair controls, plans, and regression material | Respectively 31, 33, and 24 uncommitted entries include untracked or staged changes. Equal-head copies still contain different working files; preserve each. `avg-media-harness-20261016` has two additional style/regression changes; the earlier 100-entry `avg-media-recovery-20261016` observation remains. |
| `feat/character-chat-optimization-20261006` and `fix/chat-regression-compat-20261022` · `26fd6e29` | Grounded story actions, unanswered inquiries across turns, opening review, and recoverable production | Pushed [draft PR #172](https://github.com/yuanbw2025/storyforge/pull/172), not merged. Its 270 commits outside main are not 270 features. Both branches share one head; the author worktree has two plan/acceptance changes and the compatibility worktree has five history-reader/test changes. Uncommitted material is not declared complete. |
| `feat/ttrpg-entity-ai-20261016` · `34fc430a`; matching worktree | Explicit methods and versioned Oracle budgets, clue sharing, pending-stage policy, next stages in frozen releases, and compatible-session continuity | Of 216 commits outside main, 12 are not contained in fetched origin refs. Another 18 uncommitted entries concern open authoring/compatible openings and plans. Existing ownership and candidate boundaries remain; no unilateral commit, push, or merge. |
| `feat/text-open-world-productization-20261013` · `d330c653`; `open-world-productization/storyforge` | Three production lanes, image confirmation, web distribution, local feedback, and main synchronization | [PR #134](https://github.com/yuanbw2025/storyforge/pull/134) remains open. The one commit not contained in origin is a merge; there are no new unpushed non-merge commits. Actual `MERGE_HEAD=463b6473`; 16 of 22 status entries have exactly the same blob as main. Remaining changes include version, metrics, and both change logs. Synchronization files are not new open-world features. |
| `fix/agent-contract-event-size-20261021` · `9653011a` | One finite UTF-8 byte budget for valid contracts and accepted/revised event snapshots | [PR #185](https://github.com/yuanbw2025/storyforge/pull/185) merged normally on October 22, 2026 as `e4f2496d`. Final full CLI passed 4602 tests, browser passed 311 with 4 environment-dependent skips, and regular CI succeeded. [Issue #178](https://github.com/yuanbw2025/storyforge/issues/178) awaits formal v4.0.4 delivery; v4.0.3 does not include this repair. |
| `narrative-world-design`, `nw2e-retrieval-repair`, and `nw-mainline-refresh-20261016` | Existing narrative projection, provenance, retrieval, governance integration, and extensive acceptance material | The chain remains outside main. The actual merge parent of `nw-mainline-refresh` is `16b006fd`. Many untracked acceptance outputs and synchronization files do not establish new features. Equivalent design/backup patches, identical heads, and ancestry remain deduplicated; worktrees are not taken over or cleaned. |

### Preserved and deduplicated work

Of 28 worktrees with status entries, 14 contain working-file changes, 13 contain registered retired static assets in old TTRPG validation copies, and one contains only test cache. Each deletion in the thirteen copies was again matched to `.codex-retired-assets.json` and its Git blob; these are not pending code and are not automatically restored. Earlier deduplication of merged longform work, historical UI, built-in works, backups, merge-only history, and equivalent patches is retained.

This run maintains the knowledge base only, without product tests or changes to other development. Older dated sections below remain historical snapshots; current status is described above.



## October 20, 2026 complete review

This review covers successful maintenance baseline `9e480ac7` through remote main `38104e61`. It enumerated **175 local branches (including maintenance) and 112 associated worktrees**, including detached ones; 127 heads are not main ancestors. Branches, commits, and working-file entries are not feature-completion counts. Full paths, commits, patches, and differences are retained in the maintenance evidence.

### In main

- [PR #165](https://github.com/yuanbw2025/storyforge/pull/165) merged longform entry consolidation, replacement, and save protection as `a45cb1db`; [PR #141](https://github.com/yuanbw2025/storyforge/pull/141) merged system-fiction planning, whole-chapter review, and scoped revision as `1b96e80a`. These formerly pending capabilities have [longform](/en/features/longform/), [planning](/en/features/longform/planning), [prose/revision](/en/features/longform/writing), and [node](/en/features/nodes) guidance and are no longer listed as missing features.
- [PR #166](https://github.com/yuanbw2025/storyforge/pull/166) merged as `b344cc0b`. This run adds [handling steps](/en/features/longform/writing) and the [changelog](/en/updates/changelog) for continuation preparation errors and retained candidates after failed outline rejection.
- Longform delivery documentation in [PR #169](https://github.com/yuanbw2025/storyforge/pull/169) merged as `66763953` and deployed. Its independent evaluation status is retained; engineering checks do not establish literary benefit.
- The latest formal release remains [v4.0.2](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.2), fixed source `04de86d7`. Version facts are centralized in [compatibility](/en/updates/compatibility). Traffic CSV archives are not product capabilities.

### Active branches and worktrees

This is a review-time snapshot. “Unpushed” means absent from all fetched origin refs. Uncommitted content is observed scope, not completion, and is not committed, pushed, or merged for its author.

| Branch / head / worktree | Scope | State and deduplication |
| --- | --- | --- |
| `feat/avg-combined-stage-20261020`, `feat/avg-publisher-stage-release-20261020`, `feat/avg-v5-native-workbench-20261019`, `feat/avg-v5-review-validation-20261018` · `534b3812` | Image/audio production workbench, visual plans/local derivatives, fixed voices/local music, author configuration, prototype releases, successor sound versions, frozen recovery | Pushed to [draft PR #160](https://github.com/yuanbw2025/storyforge/pull/160), unmerged. V5 configuration/media/history/sound branches form a dependency chain; identical heads are not separate capabilities. |
| `feat/avg-combined-native-20261020`, `fix/avg-pending-voice-recovery-implementation-20261020`, `fix/avg-pending-voice-recovery-revision-20261020` · `f44bf5f8`; `feat/avg-foreground-processing-contract-20261020` · `d08d2610` | Ambient-audio source/license admission, generated-voice write scope, one-shot audio restoration, independent interrupted-channel recovery; foreground-processing work-package design | Six commits on the `f44bf5f8` chain are absent from origin refs. `d08d2610` inherits that chain and adds one design-document commit, not an implemented foreground-processing feature. Integration/verification branches `55ea0efa`, `f451b4d9`, `a8e8d961`, and `628f6f1f` retain their own differences/evidence; shared scope is deduplicated. |
| `avg-base00a-20261014/storyforge`, `avg-extension-contracts-20261015/storyforge`, `avg-media-harness-20261016/storyforge` · `f44bf5f8`; `avg-media-recovery-20261016/storyforge` · `4b40877b` | Audio-recovery controls, assembly/material, verification cases/CI/display styles; older media-processing/recovery work | Respectively 2, 9, 14, and 100 uncommitted entries. The first three share a commit baseline but different working files; copies are not overwritten or merged. The fourth retains its earlier observed scope. Entries are not accepted features. |
| `feat/character-chat-optimization-20261006` · `2a2aae10`; `character-chat-plan/storyforge` | Player media, package workflows, recoverable session navigation; working files also concern action choice/budgets, control handoff, opening continuation/repair, source observations | All 239 commits outside main are absent from origin refs, including 231 non-merge commits. No matching open PR. Another 252 uncommitted entries include implementation, design, cases, and verification material. Development has advanced since the previous review; its author still needs to reconcile completion. Temporary verification heads are ancestors of the same chain. |
| `feat/ttrpg-entity-ai-20261016` · `0c99f468`; `ttrpg-entity-ai-20261016/storyforge` | Open production, original-request/voice recovery, two local voices, restoring rejected author input without confirming it, purpose-bounded output | Pushed; [draft PR #128](https://github.com/yuanbw2025/storyforge/pull/128) unmerged. Memory/situation/recap/sound branches are a dependency chain. Thirty-five additional uncommitted entries concern action inputs, public situations, call evidence, and original-request recovery; observed scope only. |
| `feat/text-open-world-productization-20261013` · `aa8f6d2b`; `open-world-productization/storyforge` | Three-track production, image confirmation, human review, local feedback, production/budget recovery | Pushed; [PR #134](https://github.com/yuanbw2025/storyforge/pull/134) unmerged. Its worktree is merging main `fe87ece4`; 144 status entries include synchronization and product changes. Comparison with the actual merge parent is retained rather than counting every entry as a new feature. |
| `feat/narrative-domain-projection-20261014`, `feat/narrative-reader-provenance-20261015` · `16b006fd`; `feat/narrative-world-integration-20261016` · `8197579a` | Narrative projection, IR, semantic indexing, exact reads, provenance, adoption/lifecycle integration | Five commits outside main remain local only, including one merge. `narrative-world-design`, `nw2e-retrieval-repair`, and `nw-mainline-refresh-20261016` retain uncommitted development and substantial verification material. Their earlier undelivered state is unchanged; more outputs are not new features. Identical-head design copies/equivalent patches remain deduplicated. |

### Deduplicated and preserved work

Longform and Q01–Q10 development entered main through #141. `e95f188d`, `f44ef5c6`, and `3521a8d4` are patch-equivalent to main. Remaining old verification branches contain test synchronization, verification, or historical documents rather than another undelivered longform product. Existing AVG aliases `22bafcf4`, `a522a380`, `969d1928`, and `691154d0` have pushed equivalents. Production/test files in `023310fb` match later `e2a0ae36`; prior equivalence evidence is retained.

Of 26 worktrees with status entries, **12 contain working-file changes, 13 have retired static assets in old TTRPG verification copies, and one contains only test cache**. Every deletion in the thirteen copies was again matched to `.codex-retired-assets.json` and its Git blob; they are not unsubmitted code and are not automatically restored. Old built-in-game and promotional-CSS scopes retain earlier conclusions; #111 already delivered the built-in works. Historical Fog Harbor, world-media, old open-world, bronze UI, backup, and explicitly abandoned September 12 UI branches are not proposed for merging again.

This run only maintains the public knowledge base, without product tests or author-branch/worktree/browser-data changes or cleanup. Older dated sections below remain historical; current state is described above.

## October 20, 2026 · Longform quality changes entered main

[PR #141](https://github.com/yuanbw2025/storyforge/pull/141) merged as `1b96e80a` on October 20. System-fiction elements, scene tasks, whole-chapter review, and scoped revision are no longer pending development. Instructions now live in [planning](/en/features/longform/planning) and [prose and revision](/en/features/longform/writing); see the [change log](/en/updates/changelog) for version boundaries. Node mode as a whole remains a preview.

Head `fb682a28` passed complete CLI checks (824 files / 4594 tests), complete browser checks (309 passes / 4 environment-dependent skips), and regular CI on the latest main merge tree. Three settings with two ten-chapter workflows each, totaling 60 manuscripts / 30 pairs, plus 12 openings / 6 pairs from new settings and two service models have request, workflow, and lifecycle verification. Poor drafts and failures are retained. The user moved independent reader review and independent author timing to optional follow-up research, so this delivery requires no recruitment. Missing outcomes are not passes; independent quality and time benefits remain unverified. Exposed experiment labels and omitted optional review instructions in sampling limit interpretation; these are not strict blinded tests or platform-quality certification.

Older dated sections below retain their historical branch snapshots. This section supersedes statements that #141 remains unmerged and does not reassess other development branches.

## October 19, 2026 · Longform author-feedback iteration (development branch)

[PR #141](https://github.com/yuanbw2025/storyforge/pull/141) continues to address character reactions, responsive dialogue, and endings exposed by actual author repairs. Generation, whole-chapter review, scoped revision, and recheck share the existing strategy and explicit adoption chain. Reviews distinguish internal contradictions, omitted explicit task requirements, and optional expression preferences, so polishing does not silently remove important conditions. Four internal author micro-scene repairs have been returned; they do not establish independent formal literary benefit or lower repair cost.

In prose Quality review (质量审校), enter separate requirements in Review instructions (本轮评审补充要求) and Revision instructions (本轮修稿要求). Select actual issues, allowed paragraphs, and protected quotations before one revision and one recheck. Saved reports and comparisons show the instructions actually used and recover after refresh. Authors still judge model suggestions; failures, unknown outcomes, and older candidates retain their recovery and freshness boundaries.

Complete engineering checks passed for earlier source `1b854005` (4495 tests, 3 production-agent checks, 293 browser passes / 2 skips). New commits integrating main must be verified at their actual head; see PR evidence. This branch remains unmerged, undeployed, and absent from existing downloads. Older dated sections below remain historical snapshots.

## 2026-10-19: Candidate character-chat flows {#character-chat-candidate}

This section checks only `feat/character-chat-optimization-20261006`: its committed baseline is `a4f16fd9`, followed by observed uncommitted character-chat changes. They have not been merged into main, included in a fixed download, or publicly deployed. The October 16 “clean worktree” record below describes that earlier snapshot only.

Candidate interfaces add pictures and device speech, external character-card conversion, complete experience-package installation/export, save copies for compatible versions, and three original starter drafts hidden by default. Upgrades retain the original save; story or character-knowledge changes cannot be forced onto it. Starter drafts still require the author to review sources, produce, and publish; they are not delivered experience packages. See the candidate instructions in [Character chat](/en/features/interactive/character-chat#new-flows-in-the-development-branch-unreleased).

The previous integration candidate passed 402 browser cases with four environment-dependent skips. Full CI had five timeouts; those cases passed unchanged targeted diagnostics, but that does not complete full CI. The latest fetched main `d3df49a3` adds shared adoption and longform changes, so the combined version requires fresh engineering validation. Real-model story quality and independent playtesting remain unfinished. Passing engineering load tests does not establish story quality or commercial acceptance. This section does not reassess other product branches.

The candidate also includes authorship and usage statements frozen with each release, and fixes installation numbering that could break a complete backup when a newer version was installed first. Full validation remains in progress.

## October 18, 2026 review

This review covers successful maintenance baseline `404ee3bf` through latest remote main `9cc1f4cf`. It enumerated **136 local branches (including maintenance) and 112 associated worktrees**, including detached ones; 102 branch heads are not main ancestors. Git identities are not missing-feature counts. Full branch, path, commit, patch, and working-file differences are retained in this maintenance evidence.

### Delivered changes and instructions

- [PR #153](https://github.com/yuanbw2025/storyforge/pull/153) merged into main as `8197579a`. [v4.0.2](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.2) was published on October 16 at fixed source `04de86d7`, with Windows/Mac installers, an Android APK, and four portable ZIP targets. [Installation](/en/getting-started/install) covers platform selection, the first-run agreement, updating and backups.
- General settings → Problems and suggestions provides Report a problem and Feature suggestion, sent to a private maintainer inbox with optional previewed diagnostics. The fallback website form creates a public GitHub Issue. This run corrects outdated “in development” wording and completes the [steps](/en/guides/troubleshooting#problems-and-failure-reports-in-downloaded-builds) and [privacy information](/en/guides/privacy).
- The wording correction in [PR #162](https://github.com/yuanbw2025/storyforge/pull/162) is merged and deployed. Other main commits over these two days archive traffic data rather than add product features.

### Active and undelivered development

| Branch / reviewed head | Observed scope | State and deduplication |
| --- | --- | --- |
| `feat/avg-v5-formal-foundation-20261018`, `feat/avg-versioned-planning-validation-20261018`, `feat/avg-visual-recovery-20261017` · all `b5a2f629` | Professional media purposes and character/prop families, visual plans and request compilation, retained/imported/recovered originals, explicit reuse and new versions, read-only historical verification, cost/failure evidence and voice-production handoff | Pushed to [draft PR #160](https://github.com/yuanbw2025/storyforge/pull/160), unmerged. Visual/history/original/local-processing branches form a dependency chain; three identical heads count once. `avg-extension-contracts-20261015/storyforge` has 34 uncommitted entries concerning versioned visual plans, sources and assembly; observed scope only. |
| `feat/avg-media-recovery-20261016` · `4b40877b`; `avg-media-recovery-20261016/storyforge` | Media workbench, governed image processing, assembly, adoption and recovery | Head pushed but outside main; the worktree has 100 additional uncommitted code/test entries, not proof of a completed feature. Shared AVG foundations with the previous row are not counted repeatedly. |
| `feat/character-chat-optimization-20261006` · `a4f16fd9`; `character-chat-plan/storyforge` | Role direction, actions/history, relationships/private memory, consultations and sources; worktree changes also concern conversation scope, audience, opening review, private characters and runtime recovery | All 233 commits outside main are absent from origin refs, including 226 non-merge commits. No matching open PR. Development has advanced since the previous review and has 162 additional uncommitted entries. Temporary verification heads are ancestors, not separate implementations. |
| `feat/ttrpg-entity-ai-20261016` · `9e053308` | Entities within templates with individual confirmation, situation adoption, original voice jobs, review and playback; the latest commit completes original voice generation after explicit personal review | [Draft PR #128](https://github.com/yuanbw2025/storyforge/pull/128) is pushed through `9e053308` and remains unmerged. A fresh fetch before documentation submission confirmed that the latest voice-review commit is included. Memory, recap, situation and voice branches share the same chain. Plan [#124](https://github.com/yuanbw2025/storyforge/pull/124) and shared read foundation [#150](https://github.com/yuanbw2025/storyforge/pull/150) are also unmerged. |
| `feat/narrative-domain-projection-20261014`, `feat/narrative-reader-provenance-20261015` · `16b006fd`; `feat/narrative-world-integration-20261016` · `8197579a` | Committed NW-0B/1A/1B foundations; worktrees retain semantic indexing, projection, exact reads, provenance, candidate adoption, lifecycle and integration changes | Five commits outside main on the first two heads remain local only, including one merge. Same-head design branches and equivalent patches are deduplicated. Three related worktrees have uncommitted changes: `narrative-world-design`, `nw2e-retrieval-repair`, and `nw-mainline-refresh-20261016`. A mainline integration head does not deliver uncommitted development; verification materials and outputs are not feature counts. |
| `feat/text-open-world-productization-20261013` · `aa8f6d2b`; `open-world-productization/storyforge` | Three-track production, image confirmation, human review and local feedback; working changes also concern rules, catalog production, task budgets and recovery | Pushed; [PR #134](https://github.com/yuanbw2025/storyforge/pull/134) unmerged. Thirty-nine uncommitted entries: two working files match latest main, thirty-seven differ. Existing work, main synchronization and current changes are recorded separately without committing for the author. |
| `feat/longform-quality-m2-20261014` · `1b854005`; existing AVG system chain `36b3e55f` | Longform system-fiction requirements, quality review and scoped revision; AVG rules, player, author workbench, assembly and resource windows | Longform [#135](https://github.com/yuanbw2025/storyforge/pull/135), [#141](https://github.com/yuanbw2025/storyforge/pull/141), and AVG [#133](https://github.com/yuanbw2025/storyforge/pull/133), [#137](https://github.com/yuanbw2025/storyforge/pull/137), [#140](https://github.com/yuanbw2025/storyforge/pull/140), [#143](https://github.com/yuanbw2025/storyforge/pull/143) and later system branches remain unmerged, with the same reviewed heads as before. They are not repeated as new omissions. #156/#157 share one head. |

### Equivalent commits, older verification copies, and uncommitted work

These local commits have pushed equivalents: AVG `22bafcf4` → `336b3f6c`, `a522a380` → `537bb309`, `969d1928` → `c2d955db`, `691154d0` → `ad51277b`; longform `3521a8d4` → `ff257777`, `f44ef5c6` → `3ccb0acc`, `e95f188d` → `bcc2c908`. Production code and test files in `023310fb` and `e2a0ae36` are identical; only generated architecture metrics differ. They are not missing new product features.

Twenty-three worktrees have status entries: **nine contain working-file changes**, thirteen old TTRPG verification copies have static assets retired according to `.codex-retired-assets.json`, and one contains only `.vite-e2e-cache/`. Every deletion in those thirteen copies matches the manifest and Git blob; they are not missing product work and are not automatically restored. Among the nine, older built-in-game and promotional-CSS scopes match previous reviews. The old built-in works already entered main through #111 and are not new development.

Historical Fog Harbor, world-media, old open-world, bronze UI and backup branches retain prior conclusions. Merge-only provider history is not a feature; the explicitly abandoned September 12 UI is not proposed for merging again. This run did not commit, push, merge or clean other development, or run product tests. Older dated content below remains historical.

## October 16, 2026 · Client delivery update

The 4.0.2 clients in [PR #153](https://github.com/yuanbw2025/storyforge/pull/153) provide Windows, Mac and Android installers, in-app updates, and a problems-and-suggestions entry. iOS is deferred. First launch directly displays one offline-readable User Agreement containing the personal-information and privacy terms; accepting it opens the application. The agreement remains available in settings, and manual feedback requires review and explicit submission.

See [installation](/en/getting-started/install) for system limitations and use only files actually published on the [v4.0.2 release page](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.2). The review below is a historical branch snapshot; this update and the release page supersede its pending-client status.

## October 16, 2026 review

Incremental range: last successful maintenance baseline `1c6bb315` → remote main `451ac153`. This review enumerated **103 local branches (including maintenance) and 121 associated worktrees**, including detached ones. Seventy-four heads are not main ancestors; twenty worktrees have uncommitted status. These are Git snapshot counts, not features or completion claims. Full paths, commits, file differences, and patch-equivalence evidence are retained in the maintenance record. Author worktrees were read-only.

### Main, fixed packages, and the knowledge base

- The opaque documentation navigation in [PR #139](https://github.com/yuanbw2025/storyforge/pull/139) and explicit failure feedback in [PR #144](https://github.com/yuanbw2025/storyforge/pull/144) are merged and their documentation deployed. Existing bilingual guidance is retained without duplicate feature announcements.
- The latest formal download is [v4.0.1](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.1), fixed source `e8ce0a0d`, with four portable platform ZIPs. It includes local failure-summary previews and explicit author feedback, **not first-launch, daily-active, or retention analytics**.
- The outline adoption fix in [PR #158](https://github.com/yuanbw2025/storyforge/pull/158) merged as `ce49309b` on October 16 in China, after fixed v4.0.1. This run adds the [instructions](/en/features/longform/writing) and [changelog](/en/updates/changelog). Traffic CSV archives are not product features.

### Development outside main

“Local only” means not contained by any fetched origin branch, rather than ahead of an outdated upstream. The following describes observed branch implementations or documentation, not product acceptance by this run, merging, or release. Ancestor and identical-head branches are grouped; historical conclusions remain below.

| Branch / reviewed head | Observed scope | State and deduplication |
| --- | --- | --- |
| `feat/character-chat-optimization-20261006` · `35b5c545`; `character-chat-plan/storyforge` | Role direction, actions/history branches, consultation candidates, private-memory review, source selection, recovery, history reads and cache budgets | All 222 commits outside main are absent from origin refs, including merges/docs, not 222 features. No matching open PR. Worktree currently clean. Ten temporary detached verification heads are ancestors of this chain, not independent implementations. |
| `feat/longform-quality-m2-20261014` · `1b854005` | System-fiction author requirements, optional scene tasks, complete-prose review, scoped revisions/rechecks, prose-draft recovery, shared node flows, reader/author HTML forms | Pushed; [draft PR #141](https://github.com/yuanbw2025/storyforge/pull/141) unmerged. Q01 [#135](https://github.com/yuanbw2025/storyforge/pull/135), Q02–Q10, questionnaire, model-catalog calibration, and quality integration share the same chain, not separate products. This documentation review cannot prove literary quality or human acceptance. |
| `fix/longform-quality-final-docs-20261015` · `3521a8d4`; `fix/longform-chapter-clear-receipt-20261015` · `e95f188d` | Trial documentation, quality milestones, and test waiting adjustments | Respectively two and one commit records are absent from origin refs. Bilingual trial docs have later pushed version `ff257777`; chapter-clear waits have later `bcc2c908`. Review actual documentation/test differences instead of reporting three missing product features. Old copies are not committed or pushed for their authors. |
| `feat/avg-base00a-20261014` · `18218f73`, `feat/avg-base00b-20261014` · `13ce6792`, through `feat/avg-extension-contracts-20261015` · `36b3e55f` | Versioned AVG carriers/legacy compatibility, author rule adoption, deterministic compilation, player/inventory/history, audio barriers, author workbench, assembly, scene-resource windows, prototype release and stage effects | Pushed; [#133](https://github.com/yuanbw2025/storyforge/pull/133), [#137](https://github.com/yuanbw2025/storyforge/pull/137), [#140](https://github.com/yuanbw2025/storyforge/pull/140), [#143](https://github.com/yuanbw2025/storyforge/pull/143), [#145](https://github.com/yuanbw2025/storyforge/pull/145), [#146](https://github.com/yuanbw2025/storyforge/pull/146), [#148](https://github.com/yuanbw2025/storyforge/pull/148)–[#149](https://github.com/yuanbw2025/storyforge/pull/149), [#151](https://github.com/yuanbw2025/storyforge/pull/151)–[#152](https://github.com/yuanbw2025/storyforge/pull/152), and [#154](https://github.com/yuanbw2025/storyforge/pull/154)–[#157](https://github.com/yuanbw2025/storyforge/pull/157) remain unmerged. These are dependency branches; identical-head #156/#157 are not two implementations. |
| `feat/avg-media-production-20261016` · `eab861ce`, `feat/avg-media-harness-20261016` · `4d51e5eb`, `feat/avg-media-recovery-20261016` · `ada77ead` | Owner-scoped reference-image transfer, opt-in image workbench, explicit selection/draft configuration, recovery builds, character families and inherited stage images | Pushed; [draft PR #160](https://github.com/yuanbw2025/storyforge/pull/160) points at recovery chain `ada77ead` and is unmerged. Shared AVG foundations are not counted repeatedly or described as a complete mainline media-production capability. |
| `feat/ttrpg-open-main-integration-20261015`, `feat/ttrpg-public-situation-adoption-20261016`, `feat/ttrpg-public-situation-runtime-20261016` · all `8dc5d3cf` | Open-rule settlement/recovery, private memory/recall, stage recap candidates with explicit confirmation, session-situation catalog, situation generation/review, confirmed-fact handoff for world-author review | Pushed; [draft PR #128](https://github.com/yuanbw2025/storyforge/pull/128) unmerged. Read/memory/recap/situation branches form a dependency chain; identical heads count once. Plan [#124](https://github.com/yuanbw2025/storyforge/pull/124) shares docs; shared read foundation [#150](https://github.com/yuanbw2025/storyforge/pull/150) is also unmerged. The `public-situation-delegation` worktree has eleven uncommitted entries concerning authorization, candidates, adoption and situation checks; observed scope only. |
| `feat/narrative-domain-projection-20261014`, `feat/narrative-reader-provenance-20261015` · both `16b006fd`; `feat/narrative-world-integration-20261016` · `ce49309b` | Committed NW-0B baseline, NW-1A identity/time and IR, NW-1B narrative projection; worktree changes also concern semantic indexing, exact reads, provenance, adoption, lifecycle and integration | All five commits outside main on the first two heads are local only, including one merge. The integration head is in main but its development is uncommitted, so it is not delivered. Fifteen related worktrees, including detached ones, contain overlapping code, verification material and generated evidence; copies/file counts are not features. Design branches share a head and their design patch is equivalent to a chain commit. |
| `feat/client-feedback-metrics-20261015` · `04de86d7`; `feat/windows-android-clients-20261015` · `059cd745` | Windows/Mac/Android clients, in-app updates, first-run agreement, private feedback, user-controlled activity/error analytics, native saving and upgrade handoff | Pushed; [PR #153](https://github.com/yuanbw2025/storyforge/pull/153) and [draft PR #142](https://github.com/yuanbw2025/storyforge/pull/142) unmerged. The later branch's 4.0.2 version does not establish a formal release. Current downloads remain v4.0.1; installation/activity/retention collection cannot be claimed as shipped. |
| `feat/text-open-world-productization-20261013` · `7ebb2fe5` | Three-track production, image confirmation, assembly/publication human review and local feedback; current working changes also concern recovery and production checks | Pushed; [PR #134](https://github.com/yuanbw2025/storyforge/pull/134) unmerged. Of 64 status entries, 49 working files match latest main and are synchronization content; fifteen still differ. Neither all 64 new features nor full completion is established. |
| `fix/test-temp-lifecycle-20261015` · `707b30fd` | Disposable test-directory cleanup and protection for active runs | Pushed; [draft PR #147](https://github.com/yuanbw2025/storyforge/pull/147) unmerged. Engineering tooling, not a new user product. |

### Uncommitted work and historical copies

Of twenty worktrees with status entries, fifteen belong to narrative foundations and verification copies; open-world, TTRPG situations, old built-in games and promotional CSS each account for one, plus one pure `.vite-e2e-cache/` worktree. Verification outputs and repeatedly generated material are not product-development counts. Copies still differ; evidence is retained for their authors without overwriting or cleaning them.

Old built-in works entered main through #111. Historical Fog Harbor, world-media, open-world, bronze UI and backup branches retain the conclusions below. `feat/codex-provider-merge-20261010` has only a unique merge and no new ordinary patch. The September 12 UI was explicitly abandoned and is not proposed for merging again. A historical branch does not justify adopting an old architecture.

This run only updates the public knowledge base. None of the listed product work was committed, pushed, merged or cleaned up; no product tests, full CI or browser regression were run. All older dated content remains as historical snapshots and does not override this section.

## October 15, 2026 · Longform quality development trial {#longform-quality-trial}

This section reviews only system-fiction longform Q02–Q10; other products' snapshots below are unchanged. The product source in [draft PR #141](https://github.com/yuanbw2025/storyforge/pull/141) is `c2836ba8`, unmerged and undeployed. Existing v4.0.0 downloads and the hosted experience do not include these additions. The instructions below apply to that development branch. Node mode remains a preview.

### From elements to prose

1. Select the genre in Work information (作品概况). Open Story design → Creative rules → System-fiction elements (故事设计 → 创作规则 → 系统文元素) and enter the protagonist's situation and goal, system mechanism, rewards and growth, limits and costs, and opposition and relationships. Check Enable these system-fiction author requirements (启用这些系统文作者要求), click Save elements (保存元素), and confirm Elements saved (元素已保存). Fields may be blank. Disabling retains the text; planned rewards do not become acquired items, and your selected prompt template is retained.
2. Select the chapter in Outline and chapter plans (大纲与章纲), then open Scene beats (场景细纲). Expand Optional scene tasks (场景任务（可选，可留白）) to specify entry state, scene goal, key choice, consequences, exit state, and scene function/reader expectations as needed. Everyday, quiet, and ending scenes are supported; enemies and penalties are optional.
3. Use the links between this chapter's scene beats and prose. Wait for edits to save before moving to the same chapter. If saving fails, retain and retry the current input. Write or generate prose, inspect the content and candidate, then decide whether to adopt. A word-count target is not a guarantee of exact length.

### Whole-chapter review and scoped revision

1. Open Quality review (质量审校) in the prose toolbar, choose Review (审校), Expression and repetition (表达与重复), or Read-through appeal (追读力), then Start detection (开始检测). Reports cover the current saved prose and show full-input and quotation evidence. Detection is blocked when the complete input cannot be sent. Sending the full chapter does not guarantee that the model notices every issue.
2. Select issues for this revision. Only their paragraphs are editable by default. Expand Select other editable paragraphs (选择其它可改段落) when necessary; enter one exact sentence per line in Protected original sentences (保护原句).
3. Click Generate revision and recheck (生成修订并复核). This round allows one revision and one recheck: at most two additional model requests. Wait for the recheck, compare both texts, then Confirm adoption (确认采纳修订) or Abandon revision (放弃修订). A failed recheck retains a preview without writing to the prose.
4. Reopening reads saved reports and decisions without automatically resending requests. Changes to prose or relevant materials can make old reports and candidates stale. Resolve changes before explicitly starting another round. Suggestions, a clean report, or “the model considers this improved” do not replace author judgment.

### The same workflow in node mode

Connect Whole-chapter review and revision (全文评审与修订) to Scoped revision and recheck (定向修订与复核). Select issues and scope in the revision node; Prompt, temperature, output limit, and AI configuration can be connected. Wait for the actual candidate and full recheck, adopt or reject in the run results, then verify the same prose and formatting in step mode.

Continuing downstream after upstream adoption rereads current materials and reuses confirmed content that remains valid. Changes to materials, targets, or connections can still invalidate old candidates. Recovering after refresh does not automatically generate again.

### Returning formal reading files

The organizer assigns one formal HTML per reader and genre. Do not assign the same packet code to multiple people. Open it in a browser, select participation details and reading answers, click Save completed HTML (保存已填写 HTML), and return the new HTML with `result` in its filename. Answers are embedded: open the saved file offline or on another device to continue, without importing separate data. The original blank file is not overwritten automatically. If group-chat previews cannot operate the form, use a browser or computer.

You may return the first pair and finish later. The first pair is estimated at 19–37 minutes; all ten pairs take approximately 197–453 minutes depending on genre. These are text-length estimates. The actual author receives a separate repair HTML, edits four manuscripts, and saves the revisions and timing; the estimate is 66–137 minutes. Authors must edit prose, while readers need not type comments. Automatic website collection is not deployed.

### Evidence and remaining work

The formal comparison is frozen at 60 chapters / 30 pairs across three genres, with three additional pairs from another model. Evidence includes 1,900 exact main-study checks and backup, import, and deletion across six workspaces. [Four Linux review/revision paths](https://github.com/yuanbw2025/storyforge/actions/runs/38682424600) passed. Product source `c2836ba8` passed [core CI](https://github.com/yuanbw2025/storyforge/actions/runs/38682961173) and the [complete CLI checks](https://github.com/yuanbw2025/storyforge/actions/runs/38682961091/job/116251468491); core CI included the full browser suite with 288 passes, one pass after retry, and two skips. A separate full browser run retained one failure and two passes after retry: original traces show that automation had not actually cleared the text and combat operations were still settling. A three-file test synchronization patch preserves result assertions and overall deadlines; its five related paths passed locally. Linux and final-version full validation after that patch remain pending. Independent reader returns and actual author-repair results are still zero. Literary improvement, platform acceptance, and Q10 completion are not established.

## October 14, 2026 review

Incremental range: last successful baseline `ce1cfd6c` → latest remote main `cfc5ed3f`. This review enumerated **51 local branches (including this maintenance branch) and 68 associated worktrees**, including detached ones. Twenty-three branch heads are not main ancestors. These are Git identities, not 23 missing features. Author worktrees were inspected read-only; the following is a point-in-time snapshot and later commits or PR states may change.

### Delivered changes

- [PR #119](https://github.com/yuanbw2025/storyforge/pull/119) merged as `e40fadce`: image-preserving text revisions, production-evidence and backup recovery, quest settlement, branch/prose isolation, and standalone web-game export are in main. See the [guide](/en/features/interactive/text-adventure) and [changelog](/en/updates/changelog). Older statements that #119 is unmerged are obsolete.
- v4.0.0 was formally released on October 13, 2026 at fixed source `78416965`. [Installation](/en/getting-started/install), [model configuration](/en/getting-started/model-config), and [compatibility](/en/updates/compatibility) distinguish portable downloads, later main, and the hosted experience. #119 came after those archives; existing downloads do not automatically gain its changes.
- Main already documents the hosted experience, visible navigation, README, and public analytics privacy. These were reviewed and retained. Traffic CSV archives are not product features. The website graphic replacement belongs to the separate platform repository and does not add editor capabilities.

### New or active undelivered development

“Local only” means not contained by any fetched origin reference, rather than merely ahead of an outdated upstream. None of the following is in main; this table is not a guide to shipped functionality. Worktree names are relative to the local `.codex/worktrees/` directory; full paths, commits, and patch evidence are retained in this maintenance record.

| Branch / reviewed head | Observed scope | State and deduplication |
| --- | --- | --- |
| `feat/character-chat-optimization-20261006` · `b2aefa94`; `character-chat-plan/storyforge` | Role direction and situations, reviewed actions, history edits/branches, per-turn pacing, context evidence, consultation adoption, persistent drafts, failure and backup recovery | All 99 commits outside main are absent from origin refs, including documentation and merge history; no matching open PR. Seven additional uncommitted entries. All ten temporary detached verification heads are ancestors of this branch: one development chain, not ten separate features. |
| `feat/longform-system-quality-plan-20261013` · `e3499e6e` | Prose adoption and memory-freeze timing fixes, system-fiction Q01 baseline and issue list | Pushed; [draft PR #135](https://github.com/yuanbw2025/storyforge/pull/135) remains unmerged. Included in the Q02–Q10 chain below rather than a separate missing feature. |
| `feat/longform-quality-m2-20261014` and `feat/longform-system-quality-q02-q10-20261014` · both `744d84b9`; `longform-quality-m2/storyforge`, `longform-node-experience/storyforge` | System-fiction techniques/elements, scene tasks delivered to prose, context consistency, author intent/style, resumable single-page questionnaire | Same head, counted as one chain. Twelve of eighteen commits outside main are local only, not twelve features. The first worktree also has seventeen uncommitted entries concerning prose request evidence, length observations, and interruption handling; scope observed, not completion accepted. |
| `feat/avg-production-research-20261013-latest` · `8df94be1`; `feat/avg-base00a-20261014` · `18218f73` | AVG three-track production design and work packages; BASE-00A versioned carriers and legacy-package compatibility | Pushed to [draft PR #133](https://github.com/yuanbw2025/storyforge/pull/133) and [PR #137](https://github.com/yuanbw2025/storyforge/pull/137), both unmerged. BASE-00A contains the design chain; design documents do not prove a complete AVG implementation. |
| `feat/avg-base00b-20261014` · `1d64da10`; `avg-base00b-20261014/storyforge` | Subsequent private artifact/runtime contracts, settings, admission, and adoption rules | Its only local-only commit merges BASE-00A; there is no new ordinary commit. Twenty-one uncommitted entries are the observed new development, not a completed or pushed feature. |
| `feat/narrative-domain-projection-20261014` · `f52f5d4d`; `narrative-world-design/storyforge` | Narrative-domain design, NW-0B evaluation baseline, NW-1A identity/time and IR codecs; working changes also involve projection, adoption, lifecycle, and later semantic indexing | Four commits outside main are local only, including one merge; 116 uncommitted status entries are not a completion count. NW-0B and NW-1A heads are ancestors. Two design branches share `ab9e5ed0`, whose design patch is equivalent to chain commit `4861441b`. The detached `nw1b-verification/storyforge` copy has the same head and 86 uncommitted entries: overlapping scope deduplicated, remaining differences require review. |
| `feat/text-open-world-productization-20261013` · `2e9146a4`; `open-world-productization/storyforge` | W1–W3 production responsibilities/progress, individual image reviews, assembly evidence, publication human review, local feedback export | Pushed; [PR #134](https://github.com/yuanbw2025/storyforge/pull/134) remains unmerged, not shipped main-branch capability. |
| `feat/ttrpg-handoff-20261013` · `2bda43a7`; `ttrpg-handoff-20261013/storyforge` | Authorized open-rule settlement, causal recovery, frozen role context, durable model-call evidence | Pushed; [draft PR #128](https://github.com/yuanbw2025/storyforge/pull/128) remains unmerged. It shares documentation commit `a207227c` with plan [PR #124](https://github.com/yuanbw2025/storyforge/pull/124); these are not two independent implementations. |

Eight worktrees have uncommitted status: the five active worktrees above (including the detached verification copy), plus the older built-in-games worktree, promotional screenshot CSS worktree, and a historical recording worktree containing only `.vite-e2e-cache/`. Those last three scopes match the previous review. Caches are not features; PR #111 already brought the older built-in works into main, so they are not new development alerts. Historical Fog Harbor, world-media, older open-world, UI, and backup heads are unchanged; their deduplication conclusions below still apply. Nothing is automatically adopted, merged, or cleaned up.

This run maintains the knowledge base and performs only necessary documentation checks. Product-branch acceptance, model quality, and complete-game quality are outside this run's validation scope. All dated material below remains historical and does not override this section.

## 2026-10-13 · Text open world productization (pending merge)

Branch `feat/text-open-world-productization-20261013` starts at `45c541e9`; audit commit `351bb52f`. Implementation commits: `614fe1ca`, `3216158f`, `ae1b3f3a`, `2505ef9d`, `404f5cf0`. This work adds responsibility and blocker summaries to the existing workspace, versioned assembly reports with source hashes, explicit per-image human review, and local experience-feedback exports. See [Text open world](/en/features/interactive/open-world). There are no new business tables or migrations. Historical v1 reports and releases are preserved; new publication-quality evidence uses v2 to retain calibration and visual-review receipt references.

This is a development branch, not confirmation of a main merge, website deployment, or a new released version. G7-11 independent-model calibration, G7-13 human completion of two endings, and G7-14 a real issue-driven successor release with old-save retesting still require external evidence; G7-15 remains dependent on G7-14. The WPS cloud knowledge base is outside this synchronization.

## October 12, 2026 · Website experience and navigation delivery

[PR #122](https://github.com/yuanbw2025/storyforge/pull/122) delivers the source for the real website experience: a separate showcase build reuses the project interface, workspaces and examples while isolating browser storage and disabling model configuration and AI calls. The downloaded application retains its creation capabilities. No business tables, migrations or ownership changes are introduced. Website entry points, the teal landscape theme and the public Workshop platform are delivered to the main branch through [platform PR #2](https://github.com/yuanbw2025/storyforge-platform/pull/2).

The [website experience](https://storyforge-lab.com/storyforge/) is independently deployed. Always-visible navigation was merged through [PR #126](https://github.com/yuanbw2025/storyforge/pull/126) and automatically deployed. Main-branch source, the fixed online experience package and formal releases are verified separately; the public Workshop currently provides a catalog and downloads, while online submissions remain closed. The snapshot below predates this integration; its unmerged website-branch status does not replace the current state of the linked PRs.

## Pre-integration snapshot: October 12, 2026

Baseline: remote main `ce10e774`. All 31 local branches (including this maintenance branch) and 48 worktrees, including detached ones, were enumerated. The QQ bot guide was merged through [PR #123](https://github.com/yuanbw2025/storyforge/pull/123) and [deployed successfully](https://github.com/yuanbw2025/storyforge/actions/runs/38239411813). Its guide and changelog are already synchronized, so this round does not duplicate them.

- `feat/text-adventure-delivery-20261010`: 20 commits outside main, none local-only. [Draft PR #119](https://github.com/yuanbw2025/storyforge/pull/119) remains unmerged. In addition to the previously recorded image-preserving revision and task recovery, development adds indexed backup ledger export, frozen-scene transcript binding, branch-action feedback, ending hints, isolation of branch playback and generated prose, and preservation of rejected-parent recovery proof. [Remote checks passed](https://github.com/yuanbw2025/storyforge/actions/runs/38108748168) for the latest PR head `38c5e1c8`; this does not establish integration or online availability.
- `fix/adventure-branch-transcript` and `fix/flagship-backup-export-index` share head `5642c839` and are both ancestors of the text-adventure branch above. Backup indexing and branch transcript fixes are recorded once, not treated as two additional products to merge.
- `feat/website-experience-20261012`: four commits outside main, none local-only; pushed to [draft PR #122](https://github.com/yuanbw2025/storyforge/pull/122), still unmerged. Development covers the real interface in an isolated showcase build with AI calls restricted, showcase-only entry points, and top-level knowledge-base navigation. No PR check records were found this round; its entry-point descriptions are not published as available user-guide features.
- `/Users/qinyingying/.codex/worktrees/character-chat-plan/storyforge`: five observed uncommitted entries cover a character-chat development plan, document routing, authority listings, and checker changes.
- `/Users/qinyingying/.codex/worktrees/ttrpg-plan-20261012/storyforge`: eight observed uncommitted entries cover a TTRPG development plan, product contract, capability baseline, routing, and checker changes. These two worktrees are observations only; neither a finalized plan nor an implemented product is established.
- The two old home CSS modifications, 72 differences in the old built-in-game worktree, archived test cache, and other historical branches retain the deduplication conclusions below. This maintenance has not submitted, pushed, merged, or cleaned the authors' development work.


## Historical review: October 10, 2026

The baseline is remote main `6da4c2dc`. This round enumerated all 25 local branches (including this maintenance branch) and 44 worktrees. The October 8 snapshot below remains historical evidence.

- PRs #113 (plugins and Workshop), #115 (node maintenance and free graph editing), #118 (unnamed Canon record conflicts), and #120 (local Codex provider) are merged into main. The Workshop, node, and model-configuration guides were published by [site deployment](https://github.com/yuanbw2025/storyforge/actions/runs/38046659880). Integration does not establish a new formal release or application deployment status.
- `feat/text-adventure-delivery-20261010`: 12 commits outside main, none local-only; pushed to [draft PR #119](https://github.com/yuanbw2025/storyforge/pull/119), still unmerged. Development covers sealed production-proof recovery after backup import, actual task settlement, controlled final revisions, retaining authorized original images, durable failure when visual authority is missing, and verified work-version display in saves. Remote checks are still running; this round only reads their status and does not describe development as online functionality.
- The one local-only commit on `feat/codex-provider-merge-20261010` is a merge of traffic archives. It has no unique ordinary patch and is not a missing feature. The actual provider branch is integrated through #120.
- Other historical branch heads outside main are unchanged from the previous review. Existing deduplication conclusions for backups, migrated built-in games, and old open-world architecture still apply. Two development worktrees retain the same uncommitted scope, and one contains test cache only; this maintenance does not submit, push, or merge them again.

## Historical snapshot (October 8, 2026)

> Snapshot: 2026-10-08 15:07 (UTC+8) · Remote main `7629a7fa`. This page records development evidence, not a list of released features.

This audit covers all 19 local branches (including this documentation-maintenance branch) and 41 registered worktrees, including detached worktrees and those moved into archives. Excluding maintenance, 8 of the remaining 18 branch heads are outside main. “Local-only commits” means commits not contained in any fetched origin branch; the count is not the number of missing features.

## 2026-10-10 addition: local Codex provider

Implementation: [d492fe3e](https://github.com/yuanbw2025/storyforge/commit/d492fe3e); delivery and current checks: [PR #120](https://github.com/yuanbw2025/storyforge/pull/120).

Branch `feat/codex-provider-20261010` adds an optional local text transport using Codex app-server. It reuses the detected ChatGPT login without an API key and leaves candidate review/adoption with existing StoryForge workflows. See [configuration](/en/getting-started/model-config). Merge, CI, and hosted documentation deployment must be checked separately; this entry does not update the older branch inventory below.

## 2026-10-10 · Free node graph editing preview

[PR #115](https://github.com/yuanbw2025/storyforge/pull/115) extends node maintenance with bidirectional port dragging, compatible-node search, canvas creation, reconnecting and prompt selection. This PR delivers node maintenance and free graph editing; use its latest full checks and merge state to assess delivery, and verify online deployment separately. See [node authoring](/en/features/nodes) for steps and limits.

## October 8 · Historical longform node maintenance development record

At the October 8 review, `feat/longform-node-experience-20261008` was validating author requirements, durable candidate edits and rejection, local execution, fixed-character adoption, interrupted-run recovery, and narrow-screen views in an independent worktree. The branch was unmerged at that time; PR #115 provides the current delivery state, and this historical snapshot does not establish an online update. Isolated browser tests cover cross-mode operations, invalid connections, and backup/deletion paths; complete production acceptance of every official longform template remains pending. See [node authoring](/en/features/nodes).

## October 9 targeted update Plugins and Workshop

Plugin preview 1.0 is delivered through PR #113; the base implementation is [53c276f3](https://github.com/yuanbw2025/storyforge/commit/53c276f3). See [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) for delivery and review. New [Workshop guides](/en/workshop/) cover capabilities, installation, development, an AI prompt and Skill kit, publishing, maintenance and recovery, with in-app help/download entry points. Use the latest PR checks and merge state to assess delivery; verify website deployment separately. The branch snapshot below preserves the 2026-10-08 review, so its unmerged status and old CI result do not describe the current state.

## Now in main

- [PR #107](https://github.com/yuanbw2025/storyforge/pull/107): game-production responsibilities and lifecycle documentation, plus review protection until longform candidates are saved.
- [PR #108](https://github.com/yuanbw2025/storyforge/pull/108): preserving entered task-repair drafts during the initial production-progress load.
- [PR #109](https://github.com/yuanbw2025/storyforge/pull/109): home layout, text display, and a unified power-system editor within World origin. The earlier “local and unpushed” description is obsolete.
- [PR #110](https://github.com/yuanbw2025/storyforge/pull/110): the prepared Last Letter motion-comic sample. Its documentation has already passed [site deployment](https://github.com/yuanbw2025/storyforge/actions/runs/37356743763). The sample does not mean comic production can automatically create equivalent animation.
- [PR #111](https://github.com/yuanbw2025/storyforge/pull/111): the three built-in narrative games are now in main, including slow-frame travel and paused-scene fixes. Later commits supersede the earlier pending/failed-CI status and temporary uncommitted-worktree observations. The Word-import transitive-dependency security fix is also in main, whose latest [full CI](https://github.com/yuanbw2025/storyforge/actions/runs/37477830226) passed.

See the [changelog](/en/updates/changelog), [longform settings](/en/features/longform/planning), and [candidates and recovery](/en/guides/ai-workflow). Mainline integration, application deployment, and documentation deployment are checked separately; a merge date is not a version-release date.

## Branches outside main in the historical snapshot (not current status)

- `feat/plugin-workshop-v1-20261008`: 1 commit outside main, 0 local-only; clean worktree.

  `53c276f3` is pushed to [draft PR #113](https://github.com/yuanbw2025/storyforge/pull/113), still unmerged. A follow-up at 16:14 (UTC+8) confirmed [remote CI failure](https://github.com/yuanbw2025/storyforge/actions/runs/37734889246): 229 browser tests passed, 1 failed, and 2 were skipped. The complete text-open-world journey failed while waiting for the combat result; the cause needs investigation. The plugin and local Workshop trial includes 12 reference packages; local test success does not mean online availability. See the [trial brief](/en/updates/plugin-workshop-v1) for scope, trial steps, data protection, and validation limits.

- `feat/builtin-3d-adventure`: 9 commits outside main; 9 local-only.

  Earlier local development of the three built-in works; the works have now been migrated into main through PR #111. Old commit identities and implementation differ, so do not merge them again directly or list the three works as pending delivery.

- `feat/mist-harbor-builtin`: 1 commit outside main; 1 local-only.

  `6ddbdb8c`: Mist Harbor AVG effects, soundtrack, and recording copy. An unpushed commit in an archived worktree; continued relevance needs review.

- `fix/avg-production-world-media-reuse`: 1 commit outside main; 1 local-only.

  `618d388e`: frozen-world media reuse, also contained in the older open-world architecture branch. Retained as one review item.

- `codex/backup-text-open-world-before-main-sync-20260906-3f38495f`: 45 commits outside main; 45 local-only.

  Old backup with 43 ordinary patches equivalent to main. Remaining differences include historical documentation and generated metadata; do not merge again based on SHA counts.

- `feat/public-product-presentation`: 53 commits outside main; 53 local-only.

  Old open-world production branch with 45 ordinary patches equivalent to main. Remaining source, rules, protagonist, story-architecture, and documentation differences need comparison with later implementations.

- `feat/text-open-world-product-architecture`: 38 commits outside main; 38 local-only.

  Old open-world architecture, partly superseded by later implementation. Not 38 missing features; do not restore obsolete product boundaries.

- `refactor/storyforge-bronze-ui`: 3 commits outside main; 0 local-only.

  Pushed historical UI branch, with [PR #84](https://github.com/yuanbw2025/storyforge/pull/84) still open. It does not replace current interface instructions.

## Uncommitted work and archive deduplication

- `feat/builtin-games-release`: 72 status entries observed across built-in works, entry points, assets, dependencies, and documentation, related to the now-merged migration in PR #111. Retain these as old-worktree differences, not a file-count measure of missing features. Staged and unstaged files are not an accepted release snapshot.
- `codex/wechat-articles-screenshots-20260922`: two uncommitted home/workspace CSS files; screenshot adjustments still need to be distinguished from product changes.
- `feat/character-chat-recording`: all 78 untracked entries are under `.vite-e2e-cache/`, classified as test cache only.
- `feat/character-chat-optimization-20261006`: no independent feature commits or uncommitted files at audit time. A branch name does not prove completed optimization.

Earlier cleanup authorized by the maintainer removed 74 old branch references and moved 33 old worktrees into an archive directory. A remaining directory does not mean its branch is active. Archived detached `c5e04d3c` contains only unique merge history with no file difference against the merge base. The September 12 UI rebuild at detached `e08ffd7e` was explicitly retired by the maintainer and is no longer treated as pending delivery. Equivalent patches from old text-adventure revisions have been deduplicated and are not proposed for merging again.

This maintenance does not commit, push, merge, or clean up the development work above, or modify author browser data. The full historical record remains in the [2026-10-04 audit snapshot](/en/updates/development-status-20261004), excluded from local search and not a current to-do list.

## Synchronizing the baseline on every run

Each maintenance run fetches current remote references, then synchronizes its maintenance branch with the latest main and checks new changes. Fetching alone does not update the working branch. Recheck main before committing and merging; when it advances, inspect the added changes and repeat affected validation. Author worktrees are inspected read-only; maintenance runs in a separate worktree.

Continue: [Changelog](/en/updates/changelog) · [Compatibility](/en/updates/compatibility).
