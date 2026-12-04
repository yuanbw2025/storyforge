<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop-1-0-trial-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="plugins-and-workshop-1-0-preview-briefing" class="project-doc-anchor" aria-hidden="true"></span>Plugins and Workshop 1.0 Preview Briefing {#插件与创意工坊-1-0-体验版简报}

> Verification date: 2026-10-08 · Development commit `53c276f3` · API 1 / SDK 0.1 (developer preview).

::: warning 2026-10-08 Historical acceptance snapshot
This page preserves the verification record from 2026-10-08. See the [workshop guide](/en/workshop/) for the current workflow and the PR for the latest delivery and check status.

At the time of the check, [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) was still an unmerged draft. Follow-up check at 16:14 (Beijing time): [remote CI](https://github.com/yuanbw2025/storyforge/actions/runs/37734889246) had failed. In the browser regression suite, 229 tests passed, 1 failed, and 2 were skipped. The full text-based open-world journey did not get the expected combat result and still failed on retry. The cause has yet to be identified, so this cannot be attributed directly to the plugin. The description below covers the implementation and local verification on this branch; it does not mean that these features are already available on the current main branch, in an official release, or in the online app. “1.0” identifies the preview edition of the plugin and Workshop, not a new official StoryForge version number.
:::

Plugins let community authors bundle interfaces, processing logic, their own data, AI tasks, and external tools into standalone feature packages that users can enable for each work or world. The Workshop supports discovery, search, installation from files, trust confirmation, enabling and disabling, uninstallation, and version management, reducing the need to bring every community feature into the core project. This release uses local management and distribution through a static HTTPS catalog, so no online authoring server is needed.

## <span id="implemented-trial-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="scope-of-the-implemented-experience" class="project-doc-anchor" aria-hidden="true"></span>Scope of the implemented experience {#已实现的体验范围}

The plugin framework handles feature integration, exact combinations of dependencies, data storage, upgrades and recovery. The Workshop handles discovery and management. The first modules open to replacement are **World history** and **Story progression**. The history workbench can call an independent calendar service to verify that multiple plugins work together. Other authoring products provide a general-purpose plugin workbench; this does not mean that every product’s specialized algorithms are replaceable.

The delivery includes **12 reference packages** covering uses such as calendar services, notes, timelines, plot flows, content cards, bundles, AI inspiration, world festivals, tabletop role-playing rules, and MCP tools. The reference packages demonstrate interfaces and validate extension types. They neither limit the community to developing these features nor constitute stable third-party dependencies.

## <span id="how-to-try-it" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-try-it-out" class="project-doc-anchor" aria-hidden="true"></span>How to try it out {#如何试用}

The following steps apply to development builds that include the commits above.

1. Open `/workshop/discover` under the development app’s own base path. For example, if the app is deployed under `/storyforge/`, use `/storyforge/workshop/discover`. The entry is hidden by default. Click “Enable Workshop Development Preview” to show the entry on the home page.
2. In the Workshop, select “Create a Sample Work” or “Create a Sample World”. After you confirm, separate test content is created and the reference plugin is enabled. Creating this sample does not call AI or consume any model quota.
3. Try adding a history entry, editing a note, and refreshing. Then, in “Installed”, try disabling the plugin, restarting, or uninstalling and reinstalling it, and check whether the interface and data recover. For a regular installation, install from an `.sfplugin` file or directory, choose a work or world, and explicitly confirm that you trust the plugin before enabling it. Installation itself does not execute plugin code.
4. Before using AI features, configure your own model. The author must explicitly start the operation, review the candidates, and then confirm the write. External tools run only after confirmation through the host. If a local program is needed, configure the optional local bridge separately.

Plugin installation packages are stored in the current browser’s site data. They won’t transfer automatically if you change browsers, ports, or site addresses. For standard plugin use, you don’t need to install Node or Python. The optional local stdio bridge requires Node.js 22+, allowlists for origins and commands, and a temporary pairing token.

## <span id="how-developers-deliver-a-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="how-developers-deliver" class="project-doc-anchor" aria-hidden="true"></span>How developers deliver {#开发者如何交付}

Developers create plugins using the public SDK, declare their interfaces, data structures, dependencies, and required capabilities, and package them as `.sfplugin` files after verification. The code and dependencies ship with the package. Installation does not run npm install or fetch runtime dependencies from a CDN. The development environment uses the Node version and dependencies specified by the repository.

In this development repository, the basic workflow is:

```sh
node tools/plugin-sdk/cli.mjs create ../my-plugin
node tools/plugin-sdk/cli.mjs check ../my-plugin
node tools/plugin-sdk/cli.mjs pack ../my-plugin ../my-plugin.sfplugin
```

The community can distribute files or maintain a static HTTPS directory. Entries are added to the official directory through PRs. Replacing specialized modules still requires designing an interface for each one. Plugins must not depend directly on the host’s private components, Store, database, or internal AI modules. See the version-pinned development guide at the end of this document for interface details and complete examples.

## <span id="changes-to-the-existing-project" class="project-doc-anchor" aria-hidden="true"></span>Changes to the existing project {#对现有项目的改动}

This extends the shared technical foundation and covers installation, data, the interface, and execution workflows, not just the download page. The existing data ownership boundaries for works, worlds, media assets, and product releases remain in place. Plugins do not bypass the workflows for archiving worlds, targeting products, or executing products.

| Area | Changes and impact in the development branch |
| --- | --- |
| Database and backups | Adds 5 plugin-related tables. Database version: 10 → 11; backup version: 14 → 15. The database change only adds tables, and complete version 14 backups have a defined conversion path. This does not establish compatibility for damaged backups or other older formats. |
| Plugin infrastructure | SDK, package loading, declaration validation, dependency management, version locking, migration, and recovery. Plugins’ own data is isolated by work or world. |
| Product UI | A workshop hidden by default, an extensions entry point that can be disabled, initial replacements for history and story progression, and a shared workbench for authoring products. |
| AI and data governance | Reuses three registries: context, writable fields, and table lifecycle. AI generates candidates first; they are written only after author confirmation. Execution continues to use the existing Harness records. |
| Worlds and product releases | Plugin semantics become world entries after author confirmation; later changes are not synced automatically. Tabletop role-playing rules are frozen with the product version through the existing RulePack interface. Older releases and sessions retain their original versions. |
| External capabilities | MCP client, task lookup and cancellation, and an optional local stdio bridge. No accounts, payments, or online authoring services are added. |

## <span id="data-retention-and-recovery" class="project-doc-anchor" aria-hidden="true"></span>Data retention and recovery {#数据保留与恢复}

Disabling or uninstalling a plugin preserves creative data. Work backups include configuration, data, contracts, and operation logs, but **do not include executable installation packages**. Plugins are disabled by default after import and run only once the matching version has been reinstalled and confirmed. Past AI candidates, author edits, and tool results are retained as read-only records. Write permissions for the original work and control of external tasks are not restored automatically.

The installation identity includes the exact version and SHA-256 hash. Dependencies are pinned by version, and content with different bytes cannot overwrite an installation of the same version. Migration writes to a new data generation and switches over only after successful validation. If validation fails, the old data is retained. Recovery also preserves newer edits instead of overwriting them with an older state. If a plugin is missing, the work and its data are retained, but the interactions specific to that plugin can only be restored with the corresponding plugin.

Safe startup skips plugin loading before execution. To enter it, use “Safe Mode” in the Workshop or add `?safe-plugins=1` to the app URL, then disable the faulty plugin. It cannot stop an infinite loop already running on the main thread.

## <span id="current-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="current-limitations" class="project-doc-anchor" aria-hidden="true"></span>Current limitations {#当前限制}

- Native UI plugins run with the same origin as the host and are treated as trusted code. Capability declarations are an interface contract, **not a security sandbox that protects against malicious code**. Install plugins only from trusted sources.
- The SDK is still a developer preview, with no commitment yet to long-term compatibility across major versions. A general-purpose workbench does not mean that the internals of every specialized module are already open to replacement.
- This release does not include MCP Apps, sampling, roots, a standard Worker plugin protocol, automatic background updates, online accounts, payments, ratings, or uploads to a server.
- AI and HTTP regression tests use repeatable simulations and did not call the author’s paid models. Passing these tests does not guarantee the quality of real models or the availability of external services.
- Long-term memory durability, performance across devices, and delivery on Windows and Linux still need to be verified.

## <span id="validation-and-evidence-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="verification-results-and-limits-of-the-evidence" class="project-doc-anchor" aria-hidden="true"></span>Verification Results and Limits of the Evidence {#验证结果与证据边界}

The following are the **local results for development commit `53c276f3`** recorded in the delivery brief and corresponding logs. They are not plugin tests rerun for this knowledge base edit and cannot replace final remote acceptance of the PR.

| Verification | Recorded results |
| --- | --- |
| Full local CI | 784 test files and 4,252 tests passed; architecture, registry, documentation, type, build, and size checks passed. |
| Full browser regression suite | 230 passed, 2 skipped; the CSP and offline PWA cases passed separately in the production build. |
| Production plugin acceptance testing for the final commit | 14 passed, 1 skipped; this development-only product fixture was verified with the full suite in the development environment. |
| Development and data workflows | SDK creation, checking, and packaging, plus rejection of out-of-scope imports; regression coverage for plugin composition, recovery, import isolation, and version migration. |
| External capabilities | AI and HTTP were mocked; a local stdio subprocess was verified on macOS. |

Performance figures are samples from a single development machine: 2 warm-up sets and 12 measurement sets of alternating cold starts. With plugins disabled, median time to DOM readiness on the home page went from 463.7 to 470.6 ms (+1.49%), and first contentful paint from 176 to 184 ms (+4.55%); the Workshop runtime was not loaded. With the standard plugin set, the body-text input sample comprised 59 events, with a p95 response time of about 16.3 ms. No main-thread task longer than 50 ms was observed. These results do not guarantee performance on all devices.

Next, use independent hands-on data to check installation, use, deactivation, upgrades and recovery. Then use feedback to improve the workshop, specialist module interfaces, long-running operation and cross-platform validation, and clarify the compatibility policy. Pull requests and deployment results remain the authority on merges into the main branch and go-live status.

## <span id="pinned-references" class="project-doc-anchor" aria-hidden="true"></span><span id="fixed-version-materials" class="project-doc-anchor" aria-hidden="true"></span>Fixed-version materials {#固定版本资料}

- [PR #113: Code and current check status](https://github.com/yuanbw2025/storyforge/pull/113)
- [Delivery commit 53c276f3](https://github.com/yuanbw2025/storyforge/commit/53c276f350e66e58a9e83fc3a3f7b4826b5632d7)
- [Plugin development guide](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/guides/PLUGIN-DEVELOPMENT.md)
- [Plugins and Workshop: Phase 1 roadmap](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/roadmap/PLUGIN-WORKSHOP-V1.md)

Read more: [Development notes pending merge](/en/updates/development-status) · [Changelog](/en/updates/changelog) · [Backup and restore](/en/guides/backup-restore).
